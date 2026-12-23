# A buzzer from an ESP32

A complete example of [connecting your own hardware](physical-buzzers.md): an ESP32
board, a button and a light. There is nothing to install or switch on in the app.

- [What you need](#what-you-need)
- [Wiring](#wiring)
- [Set it up](#set-it-up)
- [Settings](#settings)
- [What the light says](#what-the-light-says)
- [How it works](#how-it-works)
- [The sketch](#the-sketch)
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
2. Start QNAHUT and open your quiz. **Invite teams** shows the address and each
   team's code.
3. Paste the sketch below and fill in the five lines at the top. For the address
   `http://192.168.1.20:3000/join`, the host is `192.168.1.20` and the port is `3000`.
4. Give each buzzer its own team code, then upload.
5. Wait until the light stays on. Press the button, and the team appears on your desk.

## Settings

They are at the top of the sketch.

| Setting           | What it is                                                                     |
| ----------------- | ------------------------------------------------------------------------------ |
| `WIFI_NAME`       | The Wi-Fi the quiz computer is on. It has to be 2.4 GHz                        |
| `WIFI_PASSWORD`   | Its password                                                                   |
| `QUIZ_HOST`       | The address of the quiz computer, without `http://`                            |
| `QUIZ_PORT`       | The number after the colon, usually `3000`                                     |
| `TEAM_CODE`       | The team this buzzer belongs to                                                |
| `BUTTON_PIN`      | The pin of the button                                                          |
| `LIGHT_PIN`       | The pin of the light                                                           |
| `BIGGEST_MESSAGE` | Longer messages are skipped, so they can't fill the memory. Leave it at `4096` |

## What the light says

| Light          | Meaning                                         |
| -------------- | ----------------------------------------------- |
| Short blips    | Connecting                                      |
| On             | Buzzers are open                                |
| Quick blinking | Your team was first                             |
| Off            | Another team was first, or you are next in line |

The light also stays on during slides and spoken rounds, when QNAHUT ignores presses.

## How it works

| Part            | What it does                                                                |
| --------------- | --------------------------------------------------------------------------- |
| `onPress`       | Runs the moment the button goes down, so a press is never missed            |
| `joinQuiz`      | Swaps the team code for a key, then opens the live connection               |
| `readFrame`     | Reads one message, skips the big ones and answers QNAHUT's "are you there?" |
| `handleMessage` | Remembers the newest `epoch`, and whether your team was first               |
| `loop`          | Joins again when the connection is lost, sends a press and sets the light   |

Every message is explained in the [hardware guide](physical-buzzers.md#messages-you-get).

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

// Bigger messages carry the quiz's look. A buzzer skips them.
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

## If it doesn't work

Open the Serial Monitor at 115200 to see what the buzzer says. If it never joins, check
that the board is on the same **2.4 GHz** network as the quiz computer. "That code or
email doesn't match a team" means `TEAM_CODE` is wrong. The
[hardware guide](physical-buzzers.md#if-it-doesnt-work) covers the rest.
