# Connect your own hardware

Anything that can open a WebSocket can be a buzzer: a Wi-Fi board with a big red
button, a Raspberry Pi, an old laptop, a foot pedal, a game controller. It joins the
way a team's phone does, so there is nothing to install or switch on in the app.

- [What you need](#what-you-need)
- [How it works](#how-it-works)
- [Example in Python](#example-in-python)
- [Example in JavaScript](#example-in-javascript)
- [If it doesn't work](#if-it-doesnt-work)

## What you need

- A device on the same Wi-Fi or network as the quiz computer. It has to send one HTTP
  request and keep one WebSocket open.
- The address and a team's code. In QNAHUT, open your quiz and choose **Invite teams**.
  For `http://192.168.1.20:3000/join` the host is `192.168.1.20` and the port is `3000`.

Give each device its own team's code. A phone and a device can share a code too, and
then the first press of either one counts for the team.

Building one from a small Wi-Fi board? Here is a
[finished example with wiring and code](esp32-buzzer.md).

## How it works

### 1. Join

Send the team code over plain HTTP:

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

### 2. Connect

Open a WebSocket to `ws://<host>:<port>/__qnahut-ws` and send:

```json
{ "type": "SUBSCRIBE", "quizId": "…", "teamId": "…", "key": "<teamKey>" }
```

### 3. Listen

Two kinds of message arrive, when you connect and whenever
something changes:

- `STATE` has the team's name, score and the quiz's look. Pictures come as links,
  but it can still be **several kilobytes or more**. Many small WebSocket libraries
  disconnect on a message that big, so raise their limit, or read past it without
  storing it.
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

`order` lists who buzzed, first to last. `locked` means your buzz would not be accepted.
That is all you need to drive a light, a sound or a screen:

| In the message                       | What to show                               |
| ------------------------------------ | ------------------------------------------ |
| `locked` is `false`                  | Ready, press now                           |
| Your `teamId` is first in `order`    | Your team answers                          |
| Your `teamId` is later in `order`    | You are next in line                       |
| `locked` is `true` and you're not in | Another team was first, or you had your go |

After a wrong answer the quiz master can pass a question on. Then your team may be
first in `order` without having pressed: it's your turn.

### 4. Buzz

Send back the `epoch` from the latest `BUZZER` message:

```json
{ "type": "BUZZ", "epoch": 7 }
```

The epoch goes up with every question and every time the host clears the buzzes,
so a late press can't count for the next question. There is no error reply. If
the buzz counted, your team appears in `order` in the next `BUZZER` message.
QNAHUT sets the time and the order itself.

### 5. Stay connected

Answer WebSocket pings with pongs (most libraries do this
for you). They come every 10 seconds. If the connection closes, start again from
step 1. Close code `4003` means the team's code changed or the team was removed,
and `4004` means that quiz isn't running.

When the host closes the quiz you get `{ "type": "ENDED", "waitMs": 180000 }`. Stay
connected: if the quiz opens again within that time, `STATE` and `BUZZER` arrive as
usual. If it doesn't, the connection closes with code `4005`. Then keep trying from
step 1.

## Example in Python

Good for a Raspberry Pi or any computer. Install the one library it needs with
`pip install websockets`, save this as `buzzer.py`, and run
`python buzzer.py 1001 192.168.1.20:3000`. Press Enter to buzz.

```python
import asyncio
import json
import sys
import urllib.request

import websockets

CODE = sys.argv[1] if len(sys.argv) > 1 else "1001"
HOST = sys.argv[2] if len(sys.argv) > 2 else "127.0.0.1:3000"


def join():
    body = json.dumps({"identifier": CODE}).encode()
    request = urllib.request.Request(f"http://{HOST}/__qnahut-join", data=body)
    with urllib.request.urlopen(request) as reply:
        return json.load(reply)


async def main():
    team = join()
    epoch = 0
    # max_size=None: the first message carries the quiz's look and can be big.
    async with websockets.connect(f"ws://{HOST}/__qnahut-ws", max_size=None) as quiz:
        hello = {"quizId": team["quizId"], "teamId": team["teamId"], "key": team["teamKey"]}
        await quiz.send(json.dumps({"type": "SUBSCRIBE", **hello}))

        async def watch_button():
            while True:
                await asyncio.to_thread(input)  # Wait for your own button here.
                await quiz.send(json.dumps({"type": "BUZZ", "epoch": epoch}))

        button = asyncio.create_task(watch_button())
        async for message in quiz:
            message = json.loads(message)
            if message["type"] != "BUZZER":
                continue
            buzzer = message["buzzer"]
            epoch = buzzer["epoch"]
            teams = [entry["teamId"] for entry in buzzer["order"]]
            # Switch your light or sound here.
            if teams and teams[0] == team["teamId"]:
                print("Your team answers!")
            elif team["teamId"] in teams:
                print("You are next in line")
            else:
                print("Closed" if buzzer["locked"] else "Ready. Press Enter to buzz")
        button.cancel()


asyncio.run(main())
```

## Example in JavaScript

This one runs from the QNAHUT project folder, or anywhere after `npm install ws`. Save
it as `buzzer.mjs` and run `node buzzer.mjs 1001`. Press Enter to buzz.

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

- **It never joins.** Check the address in **Invite teams**, that the device is on the
  same network, and that the firewall allows QNAHUT. Guest Wi-Fi often keeps devices
  apart.
- **"That code or email doesn't match a team."** Check the team's code.
- **It connects, then drops at once.** Your library's message limit is too small for
  `STATE`. Raise it.
- **It joined but presses do nothing.** The question has to use **Buzzing** under
  **Teams answer by**. Presses are ignored on slides and in spoken rounds. Also check
  that you send the newest `epoch`.
- **You opened a different quiz.** Restart the device so it joins the new one.
- **The address changed.** Give the quiz computer a fixed address in your router.

The connection isn't encrypted, so use a network you trust.
