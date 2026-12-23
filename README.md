# ⚡ QNAHUT

**Running a quiz today means juggling four apps — PowerPoint for questions, a
separate scoreboard, a buzzer app, and a phone remote to run it all.**

QNAHUT is all of that in **one** app. Questions with timers and media, a live
scoreboard, server-fair team buzzers, and a remote control for the host — every
piece synced in real time on one screen, in sync on every device in the room.
No cloud, no accounts, no wiring apps together.

Run quiz nights for clubs, colleges, schools, and events straight from a
laptop: start the app, share a link or a QR code, and go. Everyone else just
opens the page on their phones.

<p>
  <img alt="node" src="https://img.shields.io/badge/node-%3E%3D18-brightgreen">
  <img alt="stack" src="https://img.shields.io/badge/stack-React%20%7C%20Vite%20%7C%20WebSocket%20%7C%20Electron-blue">
  <img alt="license" src="https://img.shields.io/badge/license-MIT-success">
  <img alt="status" src="https://img.shields.io/badge/status-active-success">
</p>

![Landing](docs/screenshots/01-landing.png)

---

## 🎯 One app. Every piece of the show.

| Instead of juggling…                  | QNAHUT does it                                                                                                                                         |
| ------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **PowerPoint** + a clicker            | A question deck with per-question timers, images, video and HTML, answer reveals, and a **big-screen projector view**. Driven from the host dashboard. |
| **A separate scoreboard app**         | A live, animated **leaderboard** with one-tap correct / partial / wrong scoring, custom points, undo, and confetti on the shared screen.               |
| **A buzzer app**                      | Real **team buzzers on phones**, timestamped by the server (not the phone) so the first press wins — even on flaky Wi-Fi.                              |
| **A phone remote / controller**       | A password-protected **phone remote** that runs the whole quiz: timer, next question, buzzer reset, reveal answer, and projector views.                |
| **Manual bookkeeping & moving files** | Everything — quiz, teams, scores, theme, and uploads — exports to **one `.zip`** and imports back in one step.                                         |

No other software needed. Open the app on the room's laptop, and the host desk,
the projector, every team's phone, and the host's own phone all stay in sync on
your Wi-Fi.

---

## Screenshot gallery

| Surface                       | Screenshot                                                                   |
| ----------------------------- | ---------------------------------------------------------------------------- |
| New-quiz wizard               | ![Setup wizard](docs/screenshots/02-wizard.png)                              |
| Host dashboard                | ![Host dashboard](docs/screenshots/03-host-dashboard.png)                    |
| Projector — question          | ![Projector question](docs/screenshots/04-projector-question.png)            |
| Projector — leaderboard       | ![Projector leaderboard](docs/screenshots/05-projector-leaderboard.png)      |
| Projector — timer             | ![Projector timer](docs/screenshots/06-projector-timer.png)                  |
| Projector — buzzer (idle)     | ![Projector buzzer](docs/screenshots/07-projector-buzzer.png)                |
| Projector — buzzer (locked)   | ![Projector buzzed](docs/screenshots/08-projector-buzzer-buzzed.png)         |
| Team phone — buzzer           | ![Team buzzer](docs/screenshots/09-team-buzzer.png)                          |
| Team phone — buzzed           | ![Team buzzed](docs/screenshots/10-team-buzzed.png)                          |
| Team phone — join screen      | ![Team join](docs/screenshots/11-team-join.png)                              |
| Phone remote control          | ![Remote control](docs/screenshots/12-remote-control.png)                    |
| Remote — full-screen question | ![Remote full-screen question](docs/screenshots/13-remote-question-full.png) |

---

## ✨ Features

- **One app replaces four** — questions (PowerPoint), scoreboard, buzzer, and
  remote controls all live in one synchronized app instead of four tools that
  don't talk to each other.
- **Four surfaces in sync** — a control dashboard for the host, a chrome-free
  projector screen, per-team phones with a thumb-sized buzzer, and a phone
  remote control for the host. All of them stay in sync in real time.
- **Zero setup** — no env vars, no cloud accounts, no databases. `npm install` + run.
- **Fair buzzing** — the server orders and timestamps buzzes, never the phone's
  own clock, so the first press to reach it wins.
- **Per-team buzzer lock** — once a team buzzes, their button locks until the
  host resets the buzzer; optionally let multiple teams buzz per question.
- **A question builder like a slide program** — slides down the side, type
  straight onto the slide, drag to reorder, drop in pictures.
- **Every kind of question** — text, picture, video, seven ready-made games
  (Connect, Who am I?, Blurred picture, Guess the sound, Put in order, Rapid
  fire, Question grid) and [your own HTML](docs/html-questions.md), which can
  reveal hints and change the score.
- **Fast scoring** — one-tap correct / partial / zero / wrong per team, custom
  score entry, and **undo last action** — with an animated score pop on the
  projector.
- **A 3D studio on the big screen** — every team sits at its own table, raises a
  hand when it buzzes, cheers when it scores, and the top three get a winner
  ceremony. Teams or individuals, with photos and an optional **About team** text
  for the intro.
- **Theme builder** — ready-made looks, live preview, a warning when text gets
  hard to read, your own backdrop, logo, letters and buzzer sound.
- **Quiz packages** — export everything (questions, slides, settings, theme,
  and every uploaded image/video) as one `.zip` to back up or move servers.
- **Cheat-resistant** — team phones never receive questions, answers or codes.
- **Real-time everywhere** — devices sync over WebSocket + a tiny built-in HTTP
  server; multiple quizzes can run from one server at once (unique quiz IDs).
- **Built-in demo** — The Great India Quiz: 33 questions in six rounds that use
  every feature. Open it instantly before building your own.
- **Desktop app** — the same app ships as a Windows desktop build (Electron)
  with the sync server embedded, or runs as a plain Vite dev/preview server.

---

## 🧰 Tech stack

- **React 18 + Redux Toolkit** — all UI lives in one SPA with a shared state store.
- **Vite 5** — dev server and production build. A small dev-only plugin serves
  the sync endpoints.
- **`ws` (WebSocket) + native HTTP** — the room server in `server/`.
- **`qrcode`** — QR codes for team join and phone remote links.
- **`three`** — the 3D studio, loaded only where it is shown.
- **`@dnd-kit`** — drag and drop in the question builder.
- **`jszip`** — quiz package export/import as `.zip`.
- **Electron + electron-builder** — optional desktop app / installer.

No backend database and no sign-ups: the quiz is saved in the host browser
(IndexedDB) and pushed to the room over the wire.

---

## 🚀 Getting started

**Requirements:** Node.js 18+

### 1. Install

```bash
cd qnahut
npm install
```

### 2. Run it

```bash
npm run dev
```

This starts the Vite dev server (default `http://localhost:3000` — use
`--port` to change it). Open it on the laptop controlling the quiz. Phones and
the projector join through the share links/QR codes shown in the host's
dashboard — the app auto-detects the machine's LAN address, so everything
works on the same Wi-Fi without configuration.

### 3. Desktop app (optional)

```bash
npm run desktop       # build once, then open in an Electron window
npm run desktop:dev   # dev mode: Vite + Electron with the sync server embedded
npm run desktop:dist  # produce a Windows installer (electron-builder, NSIS)
```

When running as the desktop app, the embedded server listens on port 3000
(`QNAHUT_PORT` to override).

---

## 🖥 The screens

### Landing (`/`) and the setup wizard

![Landing](docs/screenshots/01-landing.png)

Start a new quiz from the landing page. The wizard walks you through:

1. **Basics** — quiz name, description, default team count.
2. **Teams** — rename each team; identity + scores persist by 4-digit code.
3. **Running order** — every question/slide with its timer, round, and scoring.
4. **Review** — a final look, then **Create quiz** lands you on the dashboard.

![Wizard](docs/screenshots/02-wizard.png)

### Host dashboard (`/quiz`)

![Host dashboard](docs/screenshots/03-host-dashboard.png)

| Area                     | What it does                                                                                                                          |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------- |
| **Main panel**           | Current question, media, timer controls (Start / Pause / Reset), next / previous question, **reveal answer**.                         |
| **Scoring panel**        | One-tap scoring per team for the current question, a custom score field, and **Undo last**.                                           |
| **Sidebar**              | Per-question status, current index, team list with connection dots.                                                                   |
| **Share panel**          | LAN address + QR for the join page, and the team codes.                                                                               |
| **Projector view**       | Choose what the big screen shows, and open the projector window.                                                                      |
| **Manage running order** | Add, edit, delete, duplicate, or reorder questions and slides.                                                                        |
| **Settings**             | Modes (leaderboard, buzzer, text-answer, multiple buzzes, projector widgets), theme, logo, timer default, quiz package export/import. |
| **Remote panel**         | QR link to open the phone remote, which asks for the host password.                                                                   |

**Keyboard shortcuts** (host dashboard):

| Key     | Action                                  |
| ------- | --------------------------------------- |
| `Space` | Start / pause the timer                 |
| `N`     | Next question                           |
| `P`     | Previous question                       |
| `B`     | Reset the buzzer                        |
| `L`     | Switch the projector to the leaderboard |

### The projector

Use **Open in new window** on the dashboard and drag it to the big screen. It's
chrome-free and built for large displays, always mirroring what the host has
selected. It can show:

- **Question** — large type plus media (or full-bleed, for image-only).
- **Timer** — a big synchronized countdown derived from the absolute deadline,
  so every window shows the same number.
- **Buzzer** — "NO BUZZ YET", then a **FIRST BUZZ** announcement with the full
  buzz order and a synthesized (or custom) sound.
- **Answers** — reveal the answer; on timer end the host can flash **TIME'S UP**.
- **Leaderboard** — ranked list with staggered entry animation and optional
  confetti.

![Projector question](docs/screenshots/04-projector-question.png)

![Projector leaderboard](docs/screenshots/05-projector-leaderboard.png)

### Team phones

![Team join](docs/screenshots/11-team-join.png)

Teams open the link (or scan the QR) from the Share panel and type their
4-digit code (or email) on `/join` — no account, no sign-up. They land on `/team`:

- A large, thumb-sized **BUZZ** button; the button locks once the team buzzes
  (`YOU BUZZED FIRST` / `BUZZER LOCKED` / `TOO LATE`).
- In text-answer mode, a text field replaces the buzzer button.
- A phone that drops off reconnects by itself, and stays joined after a reload.

![Team buzzer](docs/screenshots/09-team-buzzer.png)

![Team buzzed](docs/screenshots/10-team-buzzed.png)

### Phone remote control

![Remote control](docs/screenshots/12-remote-control.png)

The host can drive the whole quiz from their phone — no need to run back to the
laptop: open `/remote` (link/QR from the dashboard, password-protected) and you
get icon-only controls to

- start / pause / reset the timer,
- next / previous question,
- reset the buzzer and Reveal the answer,
- jump the projector to any view (buzzer, leaderboard, answers),
- and push the current question to full screen for the room.

![Remote full-screen question](docs/screenshots/13-remote-question-full.png)

---

## 📝 Question & slide types

| Type                            | Scored? | Notes                                                       |
| ------------------------------- | ------- | ----------------------------------------------------------- |
| Text question                   | ✅      | Text with optional media.                                   |
| Image question / Video question | ✅      | Uploaded file + optional text.                              |
| Image-only / Video-only         | ✅      | Full-bleed media, no question text.                         |
| Ready-made games                | ✅      | Seven games. Fill in the boxes; clues can lower the points. |
| Your own HTML                   | ✅      | Runs in a sandbox. See [the guide](docs/html-questions.md). |
| Round header (slide)            | ❌      | Title + body, e.g. "Round 2 — Picture round".               |
| Info slide                      | ❌      | Non-scored title + body.                                    |
| Full-screen image slide         | ❌      | A pure image interludes between rounds.                     |

Every scored question has its own timer, round number + round name, and
scoring (correct / partial / wrong / zero points, plus an **allow partial**
toggle). Images and HTML can also be flagged to display full screen on the projector.

---

## ⏱ Buzzer mode

1. The host enables **buzzer mode** in Settings (or leaves it on from the demo).
2. Each team gets their buzzer on `/team`.
3. Pressing **BUZZ** sends a request that the server/host device timestamps
   itself — never trusting the phone's clock.
4. The first accepted buzz locks everyone else's buzzer immediately and
   broadcasts the order: first buzz → green + sound, rest → locked.
5. **Per-team lock:** the team that buzzed can't buzz again until the host
   resets the buzzer (`B`) or moves on — even with **Allow multiple teams to
   buzz** enabled, so nobody double-buzzes.
6. The host reviews the buzz order and scores, then resets.

Optional toggle: **Require a text answer instead of a buzzer button** — teams
type their answer instead of buzzing.

---

## 🏆 Scoring

- One-tap **+correct**, **+partial** (when enabled), **0**, or **wrong** buttons
  per team — the points come straight from the question's settings.
- **Custom** score field for anything else (bonus, penalty, appeal).
- **Undo last** reverts the most recent scoring event in one click.
- Snippets of the leaderboard float on the projector, with a scale-and-color
  pop whenever a score changes, and **confetti** you can trigger when a team
  takes the lead.

---

## 🎨 Themes & branding

Open **Theme** in the top bar. Start from a ready-made look, or change the four
main colours and watch the preview. **Surprise me** makes a palette that is always
readable, and **Fix it** repairs one that isn't. Letters, corners, movement, a
background picture behind the teams and a buzzer sound are there too, and a theme
can be saved, shared, or written by an AI chat. It travels with the quiz package.

---

## 📦 Quiz packages

**Export** — the Settings panel downloads everything — questions, slides,
modes, theme, logo, and every uploaded image/video — as one `.zip`, so you can
back up or relocate a quiz. **Import** loads a package back in one step,
including its theme.

The demo is an ordinary package. After editing `scripts/demo`, rebuild it with:

```bash
npm run demo:package
```

---

## 🎲 Demo quiz

Choose **Try the demo** on the first page. It opens **The Great India Quiz**:

- **Content:** 33 questions in six rounds, with all question types, slides and
  games, two short films, sounds, and a tiebreaker
- **Look:** its own Peacock theme with a skyline behind the teams
- **Teams:** `1001` Night Owls · `1002` Monsoon Crew · `1003` Chai Break ·
  `1004` Kabir, playing alone
- **Host password:** none
- **As a file:** `public/demo.qnahutpkg.zip`, which you can import like any other

---

## 🔌 Sync architecture

```
Host machine
  └─ the app (Vite dev server, or Electron desktop)
       └─ room server (server/, HTTP + WebSocket)
              ├─ /__qnahut-host        → the LAN address
              ├─ /__qnahut-active      → id and name of the running quiz
              ├─ /__qnahut-quiz/:id    → the host publishes changes here
              ├─ /__qnahut-join        → team code → team key
              ├─ /__qnahut-login       → host password → host key (remote)
              └─ /__qnahut-ws          → live updates, buzzes and answers
                     │
                     ├─ Host dashboard and phone remote (read + write)
                     ├─ Projector                        (read only)
                     └─ Team phones                      (own team only; buzz)
```

- The host browser saves the quiz and publishes each change. A write based on an
  out-of-date copy is refused, so the dashboard and remote cannot silently undo
  each other.
- The buzzer lives on the server, which sets the order and the timestamps.
- Timers are shared as a deadline on the server's clock.
- Several quizzes can run on one server, each with its own keys.

### Security notes

Traffic is plain HTTP, so use it on a network you trust. A quiz can only be
started from the computer running the server. HTML questions run in a sandbox and
can only reach the quiz through the `qnahut` link.

---

## 🛠 Troubleshooting

**Phones cannot open the join page**

1. Put the phones on the same router as the host computer. Guest Wi-Fi and
   "AP isolation" stop devices from reaching each other.
2. On the phone, type the address shown in the Share panel, including `http://`
   and the port.
3. Allow QNAHUT (or `node.exe` for `npm run dev`) through the firewall. Windows
   asks the first time. An antivirus with its own firewall, such as Quick Heal,
   needs its own rule: allow the program, or incoming TCP port 3000.

**"Port 3000 is already in use"**

Another copy is still running. Close it, or find it with
`netstat -ano | findstr :3000` (the last column is the process ID).

---

## 🗂 Project structure

```
qnahut/
├── package.json
├── vite.config.js              # dev and preview server, mounts the room server
├── server/                     # room server: roles, sync, buzzer
├── electron/
│   ├── main.cjs                # desktop shell, runs the room server
│   └── preload.cjs             # frameless window controls bridge
├── test/                       # node --test
├── scripts/
│   ├── demo/                   # the demo quiz, its pictures and sounds
│   └── make-demo-package.mjs   # demo quiz → public/demo.qnahutpkg.zip
├── docs/screenshots/           # README screenshots
└── src/
    ├── context/                # quiz, navigation and theme providers
    ├── state/, store/          # reducer and Redux store
    ├── utils/                  # sync, storage, packages, theme
    ├── data/                   # themes and screen names
    ├── live/                   # HTML questions: games, sandbox, qnahut link
    ├── hooks/                  # shortcuts, timer tick
    └── components/             # landing, stage, builder, wizard, host, projector, join, team, remote
```

---

## 🛠 npm scripts

| Script                 | What it does                                                    |
| ---------------------- | --------------------------------------------------------------- |
| `npm run dev`          | Vite dev server (default port 5173, add `--port <n>` to change) |
| `npm run build`        | Production build to `dist/`                                     |
| `npm run preview`      | Preview the production build                                    |
| `npm run desktop`      | `build` then launch the Electron app                            |
| `npm run desktop:dev`  | Vite + Electron together (hot, with embedded server)            |
| `npm run desktop:dist` | Build a Windows installer (`release/`)                          |
| `npm test`             | Server, reducer and package tests                               |
| `npm run demo:package` | Rebuild the demo quiz package                                   |
| `npm run lint`         | ESLint (warnings fail)                                          |
| `npm run format`       | Prettier write                                                  |
| `npm run format:check` | Prettier check                                                  |

---

## 🤝 Contributing

Issues and pull requests are welcome. If you spot a bug or have an idea for a
feature, open an issue on the [GitHub repo](https://github.com/vighneshn2008/qnahut).

## 📄 License

MIT.
