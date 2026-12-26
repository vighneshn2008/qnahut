# Connect your own hardware

Anything that can open a WebSocket can be a buzzer: a Wi-Fi board with a big red button, a
Raspberry Pi, an old laptop, a foot pedal, a game controller. It joins the way a team's
phone does, so there is nothing to install or switch on in the app.

- [What you need](#what-you-need)
- [Your first buzzer](#your-first-buzzer)
- [How it works](#how-it-works)
- [Join](#join)
- [Connect](#connect)
- [Messages you send](#messages-you-send)
- [Messages you get](#messages-you-get)
- [What to show](#what-to-show)
- [When the connection closes](#when-the-connection-closes)
- [Limits](#limits)
- [Example in Python](#example-in-python)
- [Example in JavaScript](#example-in-javascript)
- [Example with a Wi-Fi board](#example-with-a-wi-fi-board)
- [If it doesn't work](#if-it-doesnt-work)

## What you need

- A device on the same Wi-Fi or network as the quiz computer. It has to send one HTTP
  request and keep one WebSocket open.
- The address and a team's code. In QNAHUT, open your quiz and choose **Invite teams**.

For `http://192.168.1.20:3000/join`, the host is `192.168.1.20` and the port is `3000`.
If your device can look up `.local` names (mDNS), `qnahut.local` is the host too, and it stays
the same on every network.

Give each device its own team's code. A phone and a device can share a code too, and then
the first press of either one counts for the team.

## Your first buzzer

Try it with a keyboard before you build anything:

1. Open a quiz, choose **Invite teams**, and note the address and one team's code.
2. Save the [Python example](#example-in-python) as `buzzer.py` on any computer in the
   room.
3. Run `python buzzer.py 1001 192.168.1.20:3000`, with your own code and address.
4. Start the quiz, and press Enter on that computer. The team appears on your desk.

Now replace "press Enter" with your own button, and the printed lines with your own light.

## How it works

1. **Join.** Your device sends the team's code and gets a key.
2. **Connect.** It opens a WebSocket and shows the key.
3. **Listen.** QNAHUT says when the buzzers are open and who was first.
4. **Buzz.** Your device sends one short message.

The quiz computer decides who was first, by the moment each press reaches it. Your device
sends no time, and its clock doesn't matter.

Every message is one JSON object, sent as text.

## Join

```http
POST /__qnahut-join
{"identifier":"1001"}
```

| You send     | Type | What it is                    |
| ------------ | ---- | ----------------------------- |
| `identifier` | Text | The team's code, or its email |

With status `200` you get:

| You get   | Type | What it is                                                      |
| --------- | ---- | --------------------------------------------------------------- |
| `quizId`  | Text | The quiz that is running                                        |
| `teamId`  | Text | Your team. Use it to find yourself in the messages              |
| `teamKey` | Text | Your key. It works until the team gets a new code or is removed |

Any other status comes with an `error` in words:

| Status | What it means                                                |
| ------ | ------------------------------------------------------------ |
| `400`  | The request isn't JSON.                                      |
| `401`  | No team has that code.                                       |
| `404`  | No quiz is running yet. Try again in a few seconds.          |
| `405`  | It wasn't a `POST`.                                          |
| `429`  | Ten wrong codes in a minute from this device. Wait a minute. |

## Connect

Open a WebSocket to `ws://<host>:<port>/__qnahut-ws`, and send `SUBSCRIBE` as the first
message:

```json
{ "type": "SUBSCRIBE", "quizId": "…", "teamId": "…", "key": "…" }
```

`STATE` and `BUZZER` arrive at once. If the key is wrong, the connection closes.

## Messages you send

| `type`      | With                      | What it does                                                      |
| ----------- | ------------------------- | ----------------------------------------------------------------- |
| `SUBSCRIBE` | `quizId`, `teamId`, `key` | Signs your device in as the team. `key` is the `teamKey` you got. |
| `BUZZ`      | `epoch`                   | Buzzes.                                                           |
| `ANSWER`    | `epoch`, `text`           | Sends a written answer, in questions where teams type one.        |
| `PING`      | `id`                      | Asks for a `PONG` with the same `id`, to check the connection.    |

```json
{ "type": "BUZZ", "epoch": 7 }
```

```json
{ "type": "ANSWER", "epoch": 7, "text": "Rome" }
```

**`epoch` is the number from the newest `BUZZER` message.** It goes up with every question
and every time the quiz master clears the buzzers, so a late press can't count for the
next question.

After the team intros, teams pick their tables. A `BUZZ` then takes any square that is left,
and doesn't count as a buzz.

There is no reply when a press is refused. If it counted, your team is in `order` in the
next `BUZZER` message.

## Messages you get

Every message also has `serverTime`, the quiz computer's clock in milliseconds.

### BUZZER

Arrives when you connect and whenever something about the buzzers changes. It is small,
and it is all a buzzer needs.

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

| In `buzzer` | Type          | What it is                                                                  |
| ----------- | ------------- | --------------------------------------------------------------------------- |
| `epoch`     | Number        | Send it back with `BUZZ` and `ANSWER`                                       |
| `order`     | List          | Who buzzed, first to last. Each has a `teamId` and a `time` in milliseconds |
| `answers`   | Object        | Your own written answer, by team id. You never see another team's           |
| `locked`    | True or false | `true` when your buzz would not be accepted                                 |

### STATE

The team's side of the quiz. Arrives when you connect and when any of it changes.

| In `quiz`                   | Type            | What it is                                                                                       |
| --------------------------- | --------------- | ------------------------------------------------------------------------------------------------ |
| `name`                      | Text            | The quiz's name                                                                                  |
| `teams`                     | List            | Only your team, with its `name`, `score` and `members`                                           |
| `theme`                     | Object          | The [look of the quiz](themes.md#values-in-the-theme-file), such as `theme.colors.accentPrimary` |
| `modes.buzzer`              | True or false   | `true` when this question uses buzzers                                                           |
| `modes.requireTextAnswer`   | True or false   | `true` when teams type an answer. Send `ANSWER`, because `BUZZ` is refused                       |
| `modes.allowMultipleBuzzes` | True or false   | `true` when more than one team can buzz                                                          |
| `currentIsSlide`            | True or false   | `true` on a slide without points. Presses are ignored                                            |
| `buzzersOff`                | True or false   | `true` in a game played out loud. Presses are ignored                                            |
| `isPassed`                  | True or false   | `true` after a wrong answer passed the question on                                               |
| `isOut`                     | True or false   | `true` when your team has had its go at this question                                            |
| `pouncing`                  | Object, or null | While teams can pounce: what it wins and costs, as `{ "right": 20, "wrong": -10 }`               |
| `hasPounced`                | True or false   | `true` when your team pounced on this question                                                   |

Questions and answers are never sent to a team.

`STATE` can be several kilobytes or more. Many small WebSocket libraries disconnect on a
message that big, so raise their limit, or read past it without storing it.

### ENDED

The quiz master closed the quiz. `waitMs` says how long your place is kept, at most three
minutes:

```json
{ "type": "ENDED", "waitMs": 180000 }
```

Stay connected. If the quiz opens again in that time, `STATE` and `BUZZER` arrive as usual.
If it doesn't, the connection closes with code `4005`.

### PONG

The answer to your `PING`, with the same `id`.

## What to show

`BUZZER` is enough to drive a light, a sound or a screen:

| In the message                          | What it means                              |
| --------------------------------------- | ------------------------------------------ |
| `locked` is `false`                     | Ready, press now                           |
| Your `teamId` is first in `order`       | Your team answers                          |
| Your `teamId` is later in `order`       | You are next in line                       |
| `locked` is `true` and you're not in it | Another team was first, or you had your go |

After a wrong answer the quiz master can pass a question on. Then your team may be first in
`order` without having pressed: it's your turn.

`locked` stays `false` on slides and in games played out loud. To switch your light off
there too, read `currentIsSlide` and `buzzersOff` from `STATE`.

## When the connection closes

| Code      | What it means                                | What to do                             |
| --------- | -------------------------------------------- | -------------------------------------- |
| `1003`    | Your message wasn't JSON                     | Fix the message                        |
| `1009`    | Your message was bigger than 4 KB            | Send less                              |
| `4003`    | The key is wrong, or the team's code changed | [Join](#join) again, with the new code |
| `4004`    | That quiz isn't running                      | Join again every few seconds           |
| `4005`    | The quiz is over                             | Join again every few seconds           |
| Any other | The Wi-Fi dropped or the computer restarted  | Join again                             |

QNAHUT sends a WebSocket ping every 10 seconds. Answer with a pong, which most libraries
do for you. After about 30 seconds of silence it hangs up.

## Limits

| What               | Limit                        |
| ------------------ | ---------------------------- |
| A message you send | 4 KB                         |
| A written answer   | 500 letters. The rest is cut |
| Wrong codes        | 10 a minute from one device  |
| Presses            | One counts for each question |

The connection isn't encrypted, so use a network you trust.

## Example in Python

Good for a Raspberry Pi or any computer. Install the one library it needs with
`pip install websockets`, save this as `buzzer.py`, and run
`python buzzer.py 1001 192.168.1.20:3000`. Press Enter to buzz.

| Change            | What it is                             |
| ----------------- | -------------------------------------- |
| `CODE`            | The team's code                        |
| `HOST`            | The address of the quiz, with its port |
| `watch_button`    | Wait for your own button here          |
| The `print` lines | Switch your own light or sound here    |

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

This one runs from the QNAHUT project folder, or anywhere after `npm install ws`. Save it
as `buzzer.mjs` and run `node buzzer.mjs 1001 192.168.1.20:3000`. Press Enter to buzz.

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

## Example with a Wi-Fi board

A button, a light and a small board: the
[finished example](esp32-buzzer.md) has the wiring and all of the code.

## If it doesn't work

- **It never joins.** Check the address in **Invite teams**, that the device is on the same
  network, and that the firewall allows QNAHUT. Guest Wi-Fi often keeps devices apart.
- **"That code or email doesn't match a team."** Check the team's code.
- **It connects, then drops at once.** Your library's message limit is too small for
  `STATE`. Raise it.
- **It joined but presses do nothing.** The question has to use **Buzzing** under **Teams
  answer by**. Presses are ignored on slides and in games played out loud. Also check that
  you send the newest `epoch`.
- **You opened a different quiz.** Restart the device so it joins the new one.
- **The address changed.** Use `qnahut.local`, or give the quiz computer a fixed address in
  your router.
