<div align="center">

<img src="public/logo.png" alt="" width="96">

# QNAHUT

**Your quiz night deserves a studio.**

Questions on the projector, a buzzer on every phone, scores the moment you give them.
One app, on your own Wi-Fi, with no accounts and no internet.

[Download for Windows or Mac](https://github.com/vighneshn2008/qnahut/releases/latest) ·
[Run a quiz](#run-your-first-quiz) ·
[Guides](#guides) ·
[For developers](#for-developers)

</div>

![The first page: a 3D quiz studio with six teams](docs/screenshots/landing.webp)

QNAHUT replaces the slides, the scoreboard, the buzzers and the remote with one
app that keeps every screen in step. It is made for clubs, colleges, schools and events.

**Watch a whole quiz in 4 minutes:**

[![Play the film: QNAHUT, run your quiz night from one laptop](docs/screenshots/film.jpg)](https://vighneshn2008.github.io/qnahut/#watch)

## Get it

**Windows:** download the installer from the
[latest release](https://github.com/vighneshn2008/qnahut/releases/latest) and open it.
The app isn't signed yet, so Windows may warn you. Choose **More info**, then
**Run anyway**. If the firewall asks, choose **Allow**, or phones can't join.

**Mac:** download the file ending in `-mac.dmg` from the same
[latest release](https://github.com/vighneshn2008/qnahut/releases/latest), open it and drag
QNAHUT to Applications. It runs on Intel and Apple chips. If the Mac refuses to open it,
go to **System Settings**, then **Privacy & Security**, and choose **Open Anyway**.

**Any computer with [Node.js](https://nodejs.org) 18 or newer:**

```bash
git clone https://github.com/vighneshn2008/qnahut.git
cd qnahut
npm install
npm run dev
```

Then open `http://localhost:3000`.

## Run your first quiz

![The home page: a 3D studio above your quizzes](docs/screenshots/home.webp)

Want a look first? Choose **Try the demo** for The Great India Quiz: 49 questions
in eleven rounds, with real photos and every kind of question.

1. **Create a quiz.** Name it, add the teams and build the questions.
2. **Open the big screen** from your desk. The desktop app puts it on the projector.
   For a separate computer or smart TV, use the code in **Screens and remote**.
3. **Invite the teams.** **Table cards (PDF)** prints a page with a QR code for every table.
   Or show the codes: they come one team at a time, so nobody sees another
   team's. Each team scans its own and is in. Nothing to install.
4. **Introduce the teams.** **Team intros** shows them one by one. Then every team picks a
   square on its phone, and its table is behind it.
5. **Play.** Start the timer, see who buzzed first, give the points, move on.
6. **Crown the winners** with a ceremony for the top three.

## What everyone sees

### The big screen

Every team has its own table on a 3D stage. A buzz brings lightning, a right answer brings
confetti and fireworks, and every round opens with a show of its own.

|                                                       |                                                           |
| ----------------------------------------------------- | --------------------------------------------------------- |
| ![A picture question](docs/screenshots/question.webp) | ![A team that buzzed first](docs/screenshots/buzzed.webp) |
| ![Scores on pillars](docs/screenshots/scores.webp)    | ![A new round](docs/screenshots/round.webp)               |
| ![The countdown](docs/screenshots/timer.webp)         | ![The winners](docs/screenshots/winners.webp)             |

- **Too much for your room?** Fire, smoke, confetti and seven more effects each have a
  switch, under **Theme**.
- **Is the question the star?** Any question can hide the tables and fill the whole screen.
  A team that buzzes still comes up out of the stage.
- **Sound:** buzzes, answers, rounds and the winners each have their own.
  They come from the big screen, so connect that computer to your speakers.

### The quiz master's desk

![The desk: question, answer, timer, buzzes and scores](docs/screenshots/desk.webp)

Everything is on one page: your slides, the question and its answer, the timer, who
buzzed, and the points. The team that buzzes comes up right under the question, with
**Right** and **Wrong** beside its name, and a wrong tap can be undone. After a wrong
answer, a question can pass to the next team or open to the others.

Every shortcut is one letter, and works on the desk and on the big screen. The space bar
does nothing, so a stray tap can't disturb the quiz.

| Key | What it does             |
| --- | ------------------------ |
| `T` | Start or pause the timer |
| `N` | Next question            |
| `P` | Previous question        |
| `B` | Clear the buzzes         |
| `L` | Show the scores          |

A team with a laptop instead of a phone can buzz with `B`.

### Phones

| Join                                      | Buzz                                        | You're first                                       | Quiz master's remote                    |
| ----------------------------------------- | ------------------------------------------- | -------------------------------------------------- | --------------------------------------- |
| ![Join](docs/screenshots/phone-join.webp) | ![Buzzer](docs/screenshots/phone-buzz.webp) | ![Buzzed first](docs/screenshots/phone-first.webp) | ![Remote](docs/screenshots/remote.webp) |

The buzzer goes off in the team's hand the moment it is pressed, with lightning, sparks and
sound. The quiz computer decides who was first, never a phone's own clock. Phones never
receive the questions or the answers. The remote moves the quiz on, gives points and
lets you look through every slide without changing the big screen. It is locked with your
password.

## What you can ask

Build questions like slides: type on them, drag to reorder, drop in pictures.

![Building questions: slides on the left, the question in the middle, its settings on the right](docs/screenshots/questions.webp)

- **Text, pictures and video**, beside the question or filling the screen. Paste a
  YouTube or Vimeo link and it plays on the big screen only.
- **Twenty ready-made games**, with no code to write:
  - **Words:** Multiple choice, Crossword, Unscramble, Match the pairs
  - **Clues:** Connect, Who am I?, Put in order
  - **Pictures, films and sounds:** Blurred picture, Zoom out, Behind the tiles, Guess
    the shadow, Memory test, Stop the film, Guess the sound
  - **Party:** Top answers, Closest number, Spin the wheel, Pick a box, Rapid fire,
    Question grid. The wheel can ask a question about the topic it stops at.
- **Slides** for rounds, information and full-screen pictures
- **Your own HTML**, for anything else, with settings to fill in beside the answer

Each question has its own rules, timer and points, with negative marking and partial
credit if you want them. **Teams answer by** decides how a question is played:

- **Buzzing:** the first team to press answers. After a wrong answer the question can
  pass to the next team, or open to the others for fewer points.
- **Typing:** every team writes an answer on its phone, and any number can be right.
- **Pounce, then bounce:** a team that is sure types a secret answer first, for bigger
  points and a bigger loss. The big screen shows who has pounced, never what they
  wrote. Then the question goes to the teams that waited.

### Turn a PPT into a quiz

Choose **From PPT** on the home page and copy the request. Give it to any AI
chat together with your slides, then paste the answer back. You get the questions,
answers, rounds and points, and a theme to match.

## Make it yours

- **Themes:** pick one of nine looks or build your own on a small live stage: colours,
  letters, the floor, the lights, the background, the frame of the board, the buzzer, the
  sounds and more, with at least six choices for each. Ten effects have a switch of their
  own. QNAHUT warns you when text is hard to read and can fix it.
- **Teams:** groups or individuals, with photos, a choice of players at the table
  and an About team text for the intro.

## Save it like any document

A whole quiz, with its pictures, theme and scores, is one `.qnahut` file. Press
`Ctrl` + `S` to save (`Cmd` + `S` on a Mac). Close with unsaved changes and QNAHUT asks: Save, Don't save or
Cancel. In the desktop app, double-click a file to open it. The password is never
stored in the file.

When you close a quiz, the teams see that it ended. Their phones wait three minutes,
so if you open it again they are back in with the same codes and nothing to scan.

## Guides

- [Question types](docs/question-types.md): every ready-made game, how to make your own, and 17 examples
- [Make your own theme](docs/themes.md)
- [Connect your own hardware](docs/physical-buzzers.md) as a buzzer, over WebSocket

## If something goes wrong

**Phones can't open the join page**

1. Put them on the same Wi-Fi as the quiz computer. Guest Wi-Fi often keeps devices apart.
2. Type the whole address from **Invite teams**, including `http://` and the number at the end.
   `qnahut.local` needs no numbers, but some Android phones and some Wi-Fi don't know such
   names. The number under it always leads to the same place.
3. Allow QNAHUT through the firewall (`node.exe` if you use `npm run dev`). An
   antivirus with its own firewall, such as Quick Heal, needs its own rule: allow
   the program, or incoming TCP ports 3000 and 80, and UDP port 5353 for the name.

**"Port 3000 is already in use"**

Another copy is still running, so close it. To find it, run
`netstat -ano | findstr :3000`. The last column is its process ID. The desktop app
can use another port if you set `QNAHUT_PORT`.

**The big screen has no 3D stage, or it is slow**

The stage needs a computer with a working graphics chip. Without one, the quiz runs the
same on a plain screen. If the stage is slow, set **Movement** to Calm under **Theme**.

**Updates**

The desktop app looks for a new version when no quiz is open. On Windows it installs it
when you say so. On a Mac it opens the download page. Version 2.0.0 can't do this yet, so download the next one by hand.

**Is it private?**

Quizzes stay on your computer. The desktop app uses the internet to look for updates on
GitHub, and so does a question that plays a video from YouTube or Vimeo. Traffic on your Wi-Fi isn't encrypted, so use a network you trust.

## For developers

React 18, Redux Toolkit and Vite, with three.js for the studio, a small Node server
using `ws`, and Electron for the desktop app. There is no database.

| Command                    | What it does                               |
| -------------------------- | ------------------------------------------ |
| `npm run dev`              | Start the app on port 3000                 |
| `npm test`                 | Run the tests                              |
| `npm run lint`             | Check the code                             |
| `npm run format`           | Tidy the formatting                        |
| `npm run build`            | Build to `dist/`                           |
| `npm run desktop`          | Build, then open the desktop app           |
| `npm run desktop:dist`     | Build the Windows installer in `release/`  |
| `npm run desktop:dist:mac` | Build the Mac app in `release/`, on a Mac  |
| `npm run site`             | Open the website on port 5190              |
| `npm run site:build`       | Build the website to `site-dist/`          |
| `npm run demo:package`     | Rebuild the demo quiz from `scripts/demo/` |

```
server/         who may join, buzzes, live updates
src/components/ the screens: home, landing, builder, host, projector, team, remote
                and the 3D stage they share
src/live/       ready-made games and the sandbox for HTML questions
src/state/      the quiz and its rules
electron/       the desktop app
site/           the website on GitHub Pages
scripts/demo/   the demo quiz, its photos (see photos/CREDITS.md) and sounds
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
