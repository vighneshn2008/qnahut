# Physical buzzers

You can build a real buzzer from an ESP32, a button and a light. It talks to
QNAHUT the same way a team's phone does, so there is nothing to install or
switch on in the app.

- [What you need](#what-you-need)
- [Wiring](#wiring)
- [Set it up](#set-it-up)
- [The sketch](#the-sketch)
- [How it talks to QNAHUT](#how-it-talks-to-qnahut)
- [Try it without an ESP32](#try-it-without-an-esp32)
- [If it doesn't work](#if-it-doesnt-work)

## What you need

For each team: an ESP32 board, a push button, an LED, a 220 Ω resistor, and a
USB cable or power bank. The ESP32 must be on the same Wi-Fi as the quiz
computer, and most boards only see **2.4 GHz** networks.

## Wiring

| Part                                 | From    | To  |
| ------------------------------------ | ------- | --- |
| Button                               | GPIO 4  | GND |
| LED (long leg), through the resistor | GPIO 16 | GND |

The button needs no resistor, because the sketch uses the one inside the ESP32.
Some boards use GPIO 16 for memory. If yours does, pick another free pin and
change `LIGHT_PIN`.

## Set it up

1. Install the [Arduino IDE](https://www.arduino.cc/en/software) and add the
   **esp32** boards by Espressif in the Boards Manager. No other library is needed.
2. Start QNAHUT and open your quiz. **Invite** shows the address and the team codes.
3. Paste the sketch below and fill in the five lines at the top. For the address
   `http://192.168.1.20:3000/join`, the host is `192.168.1.20` and the port is `3000`.
4. Give each buzzer its own team code, then upload.

| Light          | Meaning                                         |
| -------------- | ----------------------------------------------- |
| Short blips    | Connecting                                      |
| On             | Buzzers are open                                |
| Quick blinking | Your team was first                             |
| Off            | Another team was first, or you are next in line |

The light also stays on during slides and spoken rounds, when QNAHUT ignores presses.

## The sketch

```cpp
#include <WiFi.h>

// ---- Fill these in ----
const char* WIFI_NAME = "Your Wi-Fi";
const char* WIFI_PASSWORD = "Your Wi-Fi password";
const char* QUIZ_HOST = "192.168.1.20";
const uint16_t QUIZ_PORT = 3000;
const char* TEAM_CODE = "1001";

const int BUTTON_PIN = 4;
const int LIGHT_PIN = 16;

// Bigger messages carry the quiz's look and pictures. A buzzer skips them.
const size_t BIGGEST_MESSAGE = 4096;

WiFiClient quiz;
String teamId;
bool isLocked = false;
bool isFirst = false;
bool hasBuzzed = false;

// Shared with the button interrupt, so a press is never missed.
volatile uint32_t epoch = 0;
volatile uint32_t pressEpoch = 0;
volatile bool wasPressed = false;

void IRAM_ATTR onPress() {
  if (wasPressed) return;
  pressEpoch = epoch;
  wasPressed = true;
}

// ---- Small helpers ----

/** The text after "name": in a JSON message, without its quotes. */
String field(const String& json, const char* name) {
  int start = json.indexOf(String("\"") + name + "\":");
  if (start < 0) return "";
  start += strlen(name) + 3;
  if (json[start] == '"') return json.substring(start + 1, json.indexOf('"', start + 1));
  int end = start;
  while (end < (int)json.length() && json[end] != ',' && json[end] != '}') end++;
  return json.substring(start, end);
}

bool readBytes(uint8_t* into, size_t count) {
  uint32_t since = millis();
  while (count > 0) {
    int got = quiz.available() ? quiz.read(into, count) : 0;
    if (got > 0) {
      into += got;
      count -= got;
      since = millis();
    } else if (!quiz.connected() || millis() - since > 5000) {
      quiz.stop();
      return false;
    } else {
      delay(1);
    }
  }
  return true;
}

/** Reads the top of an HTTP reply and returns its status, such as 200. */
int readHttpStatus() {
  String line;
  int status = 0;
  uint8_t letter;
  while (readBytes(&letter, 1)) {
    if (letter == '\r') continue;
    if (letter != '\n') {
      line += (char)letter;
      continue;
    }
    if (line.length() == 0) return status;
    if (status == 0) status = line.substring(9, 12).toInt();
    line = "";
  }
  return 0;
}

// ---- Talking to QNAHUT ----

/** One WebSocket frame. Everything a client sends has to be masked. */
void sendFrame(uint8_t kind, const String& text) {
  size_t length = text.length();
  uint8_t frame[8 + 512];
  if (length > 512) return;
  size_t at = 0;
  frame[at++] = 0x80 | kind;
  if (length < 126) {
    frame[at++] = 0x80 | length;
  } else {
    frame[at++] = 0x80 | 126;
    frame[at++] = length >> 8;
    frame[at++] = length & 0xFF;
  }
  uint8_t mask[4];
  for (int i = 0; i < 4; i++) mask[i] = frame[at++] = random(256);
  for (size_t i = 0; i < length; i++) frame[at++] = text[i] ^ mask[i % 4];
  quiz.write(frame, at);
}

/** Swaps the team code for a key, then opens the live connection. */
bool joinQuiz() {
  String host = String(QUIZ_HOST) + ":" + String(QUIZ_PORT);

  if (!quiz.connect(QUIZ_HOST, QUIZ_PORT)) return false;
  String body = String("{\"identifier\":\"") + TEAM_CODE + "\"}";
  quiz.print("POST /__qnahut-join HTTP/1.1\r\nHost: " + host +
             "\r\nContent-Type: application/json\r\nConnection: close\r\nContent-Length: " +
             String(body.length()) + "\r\n\r\n" + body);
  int status = readHttpStatus();
  String reply;
  uint8_t letter;
  while (reply.length() < 1024 && (quiz.connected() || quiz.available())) {
    if (!readBytes(&letter, 1)) break;
    reply += (char)letter;
    if (letter == '}') break;
  }
  quiz.stop();
  if (status != 200) {
    Serial.println("Could not join: " + reply);
    return false;
  }
  teamId = field(reply, "teamId");

  if (!quiz.connect(QUIZ_HOST, QUIZ_PORT)) return false;
  quiz.setNoDelay(true);
  quiz.print("GET /__qnahut-ws HTTP/1.1\r\nHost: " + host +
             "\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Version: 13\r\n"
             "Sec-WebSocket-Key: cW5haHV0LWJ1enplci0wMQ==\r\n\r\n");
  if (readHttpStatus() != 101) {
    quiz.stop();
    return false;
  }
  sendFrame(1, "{\"type\":\"SUBSCRIBE\",\"quizId\":\"" + field(reply, "quizId") +
                   "\",\"teamId\":\"" + teamId + "\",\"key\":\"" + field(reply, "teamKey") + "\"}");
  Serial.println("Joined the quiz");
  return true;
}

void handleMessage(const String& json) {
  if (field(json, "type") != "BUZZER") return;
  epoch = (uint32_t)field(json, "epoch").toInt();
  isLocked = field(json, "locked") == "true";
  hasBuzzed = json.indexOf("\"teamId\":\"" + teamId + "\"") >= 0;
  isFirst = field(json, "teamId") == teamId;
}

/** Reads one message from QNAHUT, if there is one. */
void readFrame() {
  if (!quiz.available()) return;
  uint8_t head[8];
  if (!readBytes(head, 2)) return;
  uint8_t kind = head[0] & 0x0F;
  uint32_t length = head[1] & 0x7F;
  if (length >= 126) {
    int size = length == 126 ? 2 : 8;
    if (!readBytes(head, size)) return;
    length = 0;
    for (int i = 0; i < size; i++) length = (length << 8) | head[i];
  }

  bool tooBig = length > BIGGEST_MESSAGE;
  String text;
  if (!tooBig) text.reserve(length);
  uint8_t piece[256];
  while (length > 0) {
    size_t count = length < sizeof(piece) ? length : sizeof(piece);
    if (!readBytes(piece, count)) return;
    for (size_t i = 0; !tooBig && i < count; i++) text += (char)piece[i];
    length -= count;
  }

  if (kind == 1 && !tooBig) handleMessage(text);
  if (kind == 8) quiz.stop();          // QNAHUT closed the connection
  if (kind == 9) sendFrame(10, text);  // "Are you there?" "Yes."
}

// ---- The buzzer ----

void setup() {
  Serial.begin(115200);
  pinMode(BUTTON_PIN, INPUT_PULLUP);
  pinMode(LIGHT_PIN, OUTPUT);
  attachInterrupt(digitalPinToInterrupt(BUTTON_PIN), onPress, FALLING);
  WiFi.begin(WIFI_NAME, WIFI_PASSWORD);
  WiFi.setSleep(false);  // Answers faster, uses more battery
}

void loop() {
  if (!quiz.connected() && !quiz.available()) {
    digitalWrite(LIGHT_PIN, HIGH);
    delay(50);
    digitalWrite(LIGHT_PIN, LOW);
    if (WiFi.status() != WL_CONNECTED) {
      delay(500);
      return;
    }
    // QNAHUT turns away an address after 10 wrong codes in a minute.
    if (!joinQuiz()) delay(8000);
    wasPressed = false;
    return;
  }

  readFrame();

  if (wasPressed) {
    sendFrame(1, "{\"type\":\"BUZZ\",\"epoch\":" + String((unsigned long)pressEpoch) + "}");
    wasPressed = false;
  }

  bool blink = (millis() / 120) % 2;
  digitalWrite(LIGHT_PIN, isFirst ? blink : !isLocked && !hasBuzzed);
}
```

## How it talks to QNAHUT

Use this to write your own version for another board or language.

**1. Join.** Send the team code over plain HTTP:

```http
POST /__qnahut-join
{"identifier":"1001"}
```

```json
{ "quizId": "…", "teamId": "…", "teamKey": "…" }
```

| Status | Meaning                                                      |
| ------ | ------------------------------------------------------------ |
| `401`  | No team has that code.                                       |
| `404`  | No quiz is running yet. Try again in a few seconds.          |
| `429`  | Ten wrong codes in a minute from this device. Wait a minute. |

**2. Connect.** Open a WebSocket to `ws://<host>:<port>/__qnahut-ws` and send:

```json
{ "type": "SUBSCRIBE", "quizId": "…", "teamId": "…", "key": "<teamKey>" }
```

**3. Listen.** Two kinds of message arrive, when you connect and whenever
something changes:

- `STATE` has the team's name, score and the quiz's look. It includes pictures,
  so it can be **tens of kilobytes or far more**. Many small WebSocket libraries
  disconnect on a message that big. The sketch reads past it without storing it.
- `BUZZER` is small and is all a buzzer needs:

```json
{
  "type": "BUZZER",
  "buzzer": {
    "epoch": 7,
    "order": [{ "teamId": "…", "time": 1766480000000 }],
    "answers": {},
    "locked": true
  },
  "serverTime": 1766480000005
}
```

`order` lists who buzzed, first to last. `locked` means no more buzzes are accepted.

**4. Buzz.** Send back the `epoch` from the latest `BUZZER` message:

```json
{ "type": "BUZZ", "epoch": 7 }
```

The epoch goes up with every question and every time the host clears the buzzes,
so a late press can't count for the next question. There is no error reply. If
the buzz counted, your team appears in `order` in the next `BUZZER` message.
QNAHUT sets the time and the order itself.

**5. Stay connected.** Answer WebSocket pings with pongs (most libraries do this
for you). They come every 15 seconds. If the connection closes, start again from
step 1. Close code `4003` means the team's code changed or the team was removed,
and `4004` means that quiz isn't running.

## Try it without an ESP32

This plays the part of a buzzer from the project folder. Start QNAHUT, open a
quiz, save this as `buzzer.mjs`, and run `node buzzer.mjs 1001`. Press Enter to buzz.

```js
import WebSocket from 'ws';

const [code = '1001', host = '127.0.0.1:3000'] = process.argv.slice(2);
const reply = await fetch(`http://${host}/__qnahut-join`, {
  method: 'POST',
  body: JSON.stringify({ identifier: code }),
});
const { quizId, teamId, teamKey, error } = await reply.json();
if (error) throw new Error(error);

let epoch = 0;
const socket = new WebSocket(`ws://${host}/__qnahut-ws`);
socket.on('open', () => {
  socket.send(JSON.stringify({ type: 'SUBSCRIBE', quizId, teamId, key: teamKey }));
});
socket.on('message', (data) => {
  const { type, buzzer } = JSON.parse(data);
  if (type !== 'BUZZER') return;
  epoch = buzzer.epoch;
  const place = buzzer.order.findIndex((entry) => entry.teamId === teamId) + 1;
  if (place) console.log(`You buzzed. Place: ${place}`);
  else console.log(buzzer.locked ? 'Another team was first' : 'Ready. Press Enter to buzz');
});
socket.on('close', () => process.exit());
process.stdin.on('data', () => socket.send(JSON.stringify({ type: 'BUZZ', epoch })));
```

## If it doesn't work

Open the Serial Monitor at 115200 to see what the buzzer says.

- **It never joins.** Check the address in **Invite**, that the board is on the
  same 2.4 GHz network, and that the firewall allows QNAHUT. Guest Wi-Fi often
  keeps devices apart.
- **"That code or email doesn't match a team."** Check `TEAM_CODE`.
- **It joined but presses do nothing.** Buzzers must be on in **Settings**, with
  text answers off. Presses are ignored on slides and in spoken rounds.
- **You opened a different quiz.** Restart the buzzers so they join the new one.
- **The address changed.** Give the quiz computer a fixed address in your router.

A phone and a physical buzzer can use the same code. The first press of either
one counts for the team. The connection isn't encrypted, so use a network you trust.
