<div align="center">

<img src="public/logo.png" alt="" width="96">

# QNAHUT

**Your quiz night deserves a studio.**

Questions on the projector, a buzzer on every phone, scores the moment you give them.
One app, on your own Wi-Fi, with no accounts and no internet.

[Download for Windows](https://github.com/vighneshn2008/qnahut/releases/latest) ·
[Run a quiz](#run-your-first-quiz) ·
[Guides](#guides) ·
[For developers](#for-developers)

</div>

![The first page: a 3D quiz studio with six teams](docs/screenshots/01-landing.png)

QNAHUT replaces the slides, the scoreboard, the buzzers and the remote with one
app that keeps every screen in step. It is made for clubs, colleges, schools and events.

## Get it

**Windows:** download the installer from the
[latest release](https://github.com/vighneshn2008/qnahut/releases/latest) and open it.
The app isn't signed yet, so Windows may warn you. Choose **More info**, then
**Run anyway**. If the firewall asks, choose **Allow**, or phones can't join.

**Any computer with [Node.js](https://nodejs.org) 18 or newer:**

```bash
git clone https://github.com/vighneshn2008/qnahut.git
cd qnahut
npm install
npm run dev
```

Then open `http://localhost:3000`.

## Run your first quiz

![The home page: a 3D studio above your quizzes](docs/screenshots/13-home.png)

Want a look first? Choose **Try the demo** for The Great India Quiz: 33 questions
in six rounds, using every kind of question.

1. **Create a quiz.** Name it, add the teams and build the questions.
2. **Open the big screen** from your desk. The desktop app puts it on the projector.
   For a separate computer or smart TV, use the code in **Screens and remote**.
3. **Invite the teams.** Codes are shown one team at a time, so nobody sees another
   team's. Each team scans its own and is in. Nothing to install.
4. **Play.** Start the timer, see who buzzed first, give the points, move on.
5. **Crown the winners** with a ceremony for the top three.

## What everyone sees

### The big screen

Every team sits at its own table, raises a hand when it buzzes and cheers when it scores.

|                                                                      |                                                                              |
| -------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| ![A picture question](docs/screenshots/04-projector-question.png)    | ![A team that buzzed first](docs/screenshots/08-projector-buzzer-buzzed.png) |
| ![Scores on a podium](docs/screenshots/05-projector-leaderboard.png) | ![The countdown](docs/screenshots/06-projector-timer.png)                    |

### The quiz master's desk

![The desk: question, answer, timer, buzzes and scores](docs/screenshots/03-host-dashboard.png)

Everything is on one page: your slides, the question and its answer, the timer, who
buzzed, and the points. A wrong tap can be undone. After a wrong answer, a question can
pass to the next team or open to the others.

| Key     | What it does             |
| ------- | ------------------------ |
| `Space` | Start or pause the timer |
| `N`     | Next question            |
| `P`     | Previous question        |
| `B`     | Clear the buzzes         |
| `L`     | Show the scores          |

### Phones

| Join                                       | Buzz                                           | You're first                                         | Quiz master's remote                              |
| ------------------------------------------ | ---------------------------------------------- | ---------------------------------------------------- | ------------------------------------------------- |
| ![Join](docs/screenshots/11-team-join.png) | ![Buzzer](docs/screenshots/09-team-buzzer.png) | ![Buzzed first](docs/screenshots/10-team-buzzed.png) | ![Remote](docs/screenshots/12-remote-control.png) |

The quiz computer decides who was first, never a phone's own clock. Phones never
receive the questions or the answers. The remote is locked with your password.

## What you can ask

Build questions like slides: type on them, drag to reorder, drop in pictures.

- **Text, pictures and video**, beside the question or filling the screen
- **Seven ready-made games:** Connect, Who am I?, Blurred picture, Guess the sound,
  Put in order, Rapid fire and Question grid
- **Slides** for rounds, information and full-screen pictures
- **Your own HTML**, for anything else

Each question has its own rules, timer and points, with negative marking and partial
credit if you want them. Teams can also type answers instead of buzzing.

## Make it yours

- **Themes:** pick a look or build one with a live preview. QNAHUT warns you when
  text is hard to read and can fix it.
- **Teams:** groups or individuals, with photos, a choice of players at the table
  and an About team text for the intro.

## Save it like any document

A whole quiz, with its pictures, theme and scores, is one `.qnahut` file. Press
`Ctrl` + `S` to save. Close with unsaved changes and QNAHUT asks: Save, Don't save or
Cancel. In the desktop app, double-click a file to open it. The password is never
stored in the file.

When you close a quiz, the teams see that it ended. Their phones wait three minutes,
so if you open it again they are back in with the same codes and nothing to scan.

## Guides

- [Make your own question type](docs/question-types.md), with a [full list](docs/html-questions.md) of what a question can do
- [Make your own theme](docs/themes.md)
- [Connect your own hardware](docs/physical-buzzers.md) as a buzzer, over WebSocket

## If something goes wrong

**Phones can't open the join page**

1. Put them on the same Wi-Fi as the quiz computer. Guest Wi-Fi often keeps devices apart.
2. Type the whole address from **Invite teams**, including `http://` and the number at the end.
3. Allow QNAHUT through the firewall (`node.exe` if you use `npm run dev`). An
   antivirus with its own firewall, such as Quick Heal, needs its own rule: allow
   the program, or incoming TCP port 3000.

**"Port 3000 is already in use"**

Another copy is still running, so close it. To find it, run
`netstat -ano | findstr :3000`. The last column is its process ID. The desktop app
can use another port if you set `QNAHUT_PORT`.

**Updates**

The desktop app looks for a new version when no quiz is open, and installs it only
when you say so. Version 2.0.0 can't do this yet, so download the next one by hand.

**Is it private?**

Quizzes stay on your computer. Only the desktop app uses the internet, to look for
updates on GitHub. Traffic on your Wi-Fi isn't encrypted, so use a network you trust.

## For developers

React 18, Redux Toolkit and Vite, with three.js for the studio, a small Node server
using `ws`, and Electron for the desktop app. There is no database.

| Command                | What it does                               |
| ---------------------- | ------------------------------------------ |
| `npm run dev`          | Start the app on port 3000                 |
| `npm test`             | Run the tests                              |
| `npm run lint`         | Check the code                             |
| `npm run format`       | Tidy the formatting                        |
| `npm run build`        | Build to `dist/`                           |
| `npm run desktop`      | Build, then open the desktop app           |
| `npm run desktop:dist` | Build the Windows installer in `release/`  |
| `npm run site`         | Open the website on port 5190              |
| `npm run site:build`   | Build the website to `site-dist/`          |
| `npm run demo:package` | Rebuild the demo quiz from `scripts/demo/` |

```
server/         who may join, buzzes, live updates
src/components/ the screens: home, landing, builder, host, projector, team, remote
src/live/       ready-made games and the sandbox for HTML questions
src/state/      the quiz and its rules
electron/       the desktop app
site/           the website on GitHub Pages
scripts/demo/   the demo quiz, its pictures and sounds
test/           tests
```

The host's browser saves the quiz and sends each change to the server, which passes
it on over a WebSocket. The host and the remote can change the quiz, the big screen
can only read it, and a team's phone sees only its own team and can only buzz or
answer. The server keeps the order of the buzzes and the clock.

Bug reports and pull requests are welcome. Start with [CONTRIBUTING.md](CONTRIBUTING.md),
and see what changed in the [changelog](CHANGELOG.md).

## License

[MIT](LICENSE)
