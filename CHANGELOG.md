# Changelog

This project follows [Semantic Versioning](https://semver.org/).

## [3.0.0] - 2026-12-27

### Changed

- The desktop app is built with Tauri instead of Electron. It uses the browser that Windows and
  macOS already have, so the download and the installed app are smaller. On its first start it
  brings over the quizzes and settings of the version before. On Windows that version stays
  installed beside it, and only one of them can be open at a time.

### Fixed

- Opening a quiz while the home page was still drawing its stage caused an error behind the
  scenes.

## [2.2.6] - 2026-12-26

### Added

- After the team intros, every team picks a square on its phone, and its table is behind it.
  A square that is taken is gone for the others. The big screen shows who sits where, and the
  teams move to their tables. A team without a phone gets one of the tables that are left,
  and a hardware buzzer picks any square with a press. This happens only before the first
  points.

## [2.2.3] - 2026-12-26

### Added

- The website has a page to try QNAHUT on: the big screen, three team phones, the desk and
  the remote, all playing the same quiz.
- The website has a page to join from, which asks for the address of the quiz.
- After the intro, the first start shows you around the home page and the quiz master's desk,
  one button at a time. Show me around, on the home page, brings it back.
- Invite teams can make table cards: a PDF with an A4 page for every team, with its players,
  its name, its code and a QR code to join with.
- The list of slides on the remote has a button at every slide that puts it on the big
  screen.

### Changed

- The letters of the desk, such as `N` for next, also work on the big screen: in a browser,
  on another computer, and while the desk shows another page or an open window.

### Fixed

- A press on the remote is no longer lost when an HTML question has just come up. Before,
  Next sometimes did nothing there, and the question didn't come.

## [2.2.2] - 2026-12-25

### Added

- The remote can show every slide with its answer, to look something up. The big screen
  stays as it is.
- Spin the wheel can ask questions. Write them below a topic, and one comes up when the
  wheel stops there.
- A question of your own HTML can have settings beside its answer: numbers, texts, lists and
  yes or no. Its script reads them as `qnahut.data`.

### Changed

- The Great India Quiz, the demo, uses what is new: pictures and puzzles that fill the whole
  big screen, a round without buzzers in which the teams take turns, a stage of its own and
  a last question that every team answers in writing.
- The buzzer is round in every ready-made look, and in the demo. The other shapes are still
  there under Theme.
- The question of "Closest wins" is as big as any other.
- New pictures on the website and in the README.

### Fixed

- When every team writes an answer, the big screen doesn't announce the first one as if it
  had won a buzz. The question stays where everyone can read it.
- Pictures behind tiles and pictures that zoom out are shown whole, without dark edges.
- A long text in "Pick a box" doesn't squeeze the other boxes.
- Setting a password for the remote no longer locks your own desk now and then.
- "Fill in an example" on an empty wheel no longer asks if it may replace what you wrote.
- Delete and error messages can be read in every theme. Where the second colour is too dark
  for words, they take a lighter shade of it.

## [2.2.1] - 2026-12-24

### Added

- Many more choices for a theme, at least six for everything: the floor, the lights, the
  frame of the board, the colour of the confetti, the background, panels, the way questions
  appear, the buzzer, the movement and the sounds.
- Movement has steps between Calm and Full now. Medium is right in the middle, with half of
  the show.
- The theme window has a small live stage that shows every choice at once. Its buzzer plays a
  whole buzz with a right answer.
- Every ready-made look has a stage of its own, such as a starry night for Out of Galaxy.
- Glow, which only the theme file had, is in the window too and reaches the stage.
- A big screen without 3D shows the theme's background and frame as well.

### Changed

- Every light, background, rocket and set of confetti keeps to one colour, and the wheel to
  two tones of it. "Soft colours" is called "Soft glow" now.
- Another look leaves the movement and the sounds as you had them.
- Questions can fade in. That takes the place of sliding in.
- The requests for an AI chat list every choice there is.

### Removed

- The comet. Rounds open with a storm or a wall of fire, in turn.
- Everything special at the end of the timer: the ticking, the gong, the red clock and
  "Time's up!". It counts down to 0, and that is all.
- The switch for the spotlights. They are always there.

## [2.2.0] - 2026-12-24

### Added

- A new 3D stage behind the big screen, the phones, the home page and the website: a
  polished floor, a glowing board, confetti, sparks, flames, fireworks and an audience.
- Every round opens with a show of its own: a storm, a comet or a wall of fire. Teams come
  up out of the floor when they are introduced, and lightning strikes when one buzzes first.
- The three best teams rise on a podium one by one, and the winners get a trophy.
- Ten effects with a switch each, under Theme: fire, pyro sparks, smoke, fireworks,
  lightning, confetti, flashes of light, rings of light, moving spotlights and shaking.
- A question can hide the team tables and fill the whole big screen. Choose it under "Show
  on the big screen", beside the scores and the timer.
- Sounds for presses, buzzes, answers, new rounds, team introductions, the last seconds,
  the scores and the winners. The intro and the website have them too, with a button that
  turns them on and off.
- On the website you can play a round yourself: press the buzzer, against the clock.
- The website's part for makers looks like a code editor, with things to try on the page.
- A small QNAHUT mark in the corner of the big screen.
- The mouse pointer leaves the big screen when the mouse rests, and so do the two buttons
  of its window.
- A 4 minute film on the website that shows a whole quiz on all its screens, with a voice
  and subtitles.

### Changed

- The buzzer on a phone is bigger and goes off with lightning, fire, sparks and rings of
  light at every press. It also shows a first place, a turn and new points.
- On the desk, the team that buzzed comes up under the question, with Right and Wrong
  beside its name. The phone remote has the same, and fits small phones and phones held
  sideways.
- While you name the teams of a new quiz, they take their places on a stage.
- Without a graphics chip, every page shows a plain version at once instead of a slow stage.
- The website opens with a table where a quiz is held together with duct tape, until the
  tape gives way to the real show.
- Every shortcut is one letter: `T` starts and pauses the timer now. The space bar only
  writes, so a stray tap on it can't press a button or disturb the quiz.
- Players wear T-shirts.
- Scrollbars, empty tick boxes and the address bar of a phone take the theme's colours.
- Every question in the demo quiz has 30 seconds.
- On Windows the app takes 264 MB instead of 354 MB, and its download 80 MB instead of 92 MB.

### Removed

- The Surprise me button, from the theme window and the website.
- "Rounds and slides" from the opening story's list of what the board can show.
- The glow above the question on the desk.

### Fixed

- After an update, Windows no longer keeps the installer that brought it, about 90 MB.
- Links to a part of the website, such as `#watch`, open there instead of at the top.
- On narrow phones, the website's button to join a quiz is no longer cut off.
- The timer bar in the opening scene no longer starts wider than its board.

## [2.1.0] - 2026-12-23

### Added

- A Mac version, for both Intel and Apple chips, with its own download button on the website.
- The phone remote can give points: Right, Wrong and Undo for the team answering,
  or for any team you choose.
- Pounce, then bounce: sure teams secretly type an answer first, for bigger points
  and a bigger risk, then the question goes to the others. Choose it under
  "Teams answer by"; the big screen lists who has pounced.
- The big screen plays a sound for a right and a wrong answer.
- From PPT: copy a request for any AI chat, then paste its answer or open the file it
  makes to get the whole quiz. The website has the same request.
- Thirteen more ready-made games, with no code to write: Multiple choice, Crossword (it
  lays itself out), Unscramble, Match the pairs, Zoom out, Behind the tiles, Guess the
  shadow, Memory test, Stop the film, Top answers, Closest number, Spin the wheel and
  Pick a box.
- Video questions play YouTube and Vimeo links, on the big screen only.
- One [question types](docs/question-types.md) page explains every setting, value and
  command, with 17 examples. On the website, most of them can be tried on the page.

### Changed

- The demo quiz has real photos, a new theme, three teams, every ready-made game, and
  rounds for pounce and typed answers.
- Sounds and films on the big screen start without a click there first.
- Words on the big screen stay easy to read over any background picture.
- The guides to [themes](docs/themes.md) and [hardware](docs/physical-buzzers.md) explain
  every setting and every message, with more examples.
- Text pops into place instead of rising.

## [2.0.1] - 2026-12-23

### Security

- The host password is checked by the quiz computer and kept only as a hash. Changing
  it signs every remote out, and a phone remote can no longer change the quiz itself.

### Added

- A home page with your quizzes, ready-made games and the demo. The 3D tour plays the
  first time the app starts, and shows a quiz being made: type, pick a theme, invite, play.
- Quizzes are files: save, open, and choose Save, Don't save or Cancel when closing.
- When the quiz master closes a quiz, teams are told, and keep their place and code
  for three minutes in case it opens again.
- Invite teams one at a time, so no team sees another team's code.
- A page for screens and the remote, with a code for a separate projector computer.
- A bar of slides on the desk.
- Pass and bounce: after a wrong answer, a question can go to the next team or open to
  the others, for fewer points if you like. Off by default, and in the demo quiz.
- The desktop app updates itself, opens `.qnahut` files, puts the big screen on the
  projector, keeps the computer awake during a quiz and recovers from a crash.
- A website where scrolling tells that same story, with a stop to choose a theme,
  a round to play, and a try at making your own question type and theme.
- Guides to [making a question type](docs/question-types.md), [making a theme](docs/themes.md)
  and [connecting any hardware](docs/physical-buzzers.md) over WebSocket, also on the website.

### Changed

- Connections recover by themselves within seconds, and a press during a dropout
  still counts. Pictures and videos are sent once instead of with every change.
- Buzzer rules belong to each question instead of the whole quiz.
- New quizzes start with six teams.
- Questions such as "Delete this?" use QNAHUT's own boxes.

## [2.0.0] - 2026-12-23

### Security

- Updated `ws`, so a device on the network can no longer exhaust the server's memory.

### Added

- A 3D studio on the first page and behind every screen, with a camera intro,
  spotlights, team intros and a winner ceremony.
- A question builder laid out like a slide program, with drag and drop.
- Seven ready-made games: Connect, Who am I?, Blurred picture, Guess the sound,
  Put in order, Rapid fire and Question grid.
- HTML questions can reveal hints, change points, run the clock and add scores
  ([guide](docs/question-types.md)).
- Individuals as well as teams, with photos, a choice of players at the table and
  an optional About team text.
- The first player raises a hand when their team buzzes.
- A theme's background picture hangs behind the teams.
- A guide to building [physical buzzers](docs/physical-buzzers.md) with an ESP32.

### Changed

- The theme builder is new: live preview, Surprise me, and a warning with a fix
  when text can't be read. The default look is now Midnight.
- The lightning bolt logo is redrawn, with sharp facets and a black border.
- The demo is The Great India Quiz, opened from an ordinary quiz package.
- HTML questions run in a sandbox. Pages that reached into the app itself must
  use the `qnahut` link instead.

### Fixed

- Text beside a picture no longer spills off the board, and long team names fit
  on their tables.
- The desktop app opens again straight after it was closed.
- The desktop app says what to do when a firewall or antivirus blocks its port.

## [1.1.0] - 2026-12-23

### Security

- Team phones no longer receive questions, answers, team codes or the host password.
- Only the host, the phone remote and the projector can read a quiz, and only
  the host and remote can change it.
- Sign-in and join attempts are rate limited.
- Exported packages no longer contain the host password.

### Fixed

- Buzzes are ordered and timed by the server, and the single-buzz lock holds.
- The previous answer no longer stays on screen for the next question.
- Countdowns agree across devices whose clocks differ, and resetting a paused
  timer reaches the other screens.
- Quizzes with large media survive a reload.
- The projector no longer crashes on a quiz with no questions.
- Imported images and video keep their file type.
- Team names can contain spaces; codes can be retyped.
- The remote's "Team answers" button shows the team answers.
- Disconnected phones are noticed; `Ctrl` shortcuts no longer trigger quiz actions.
- Font sets load their fonts; new questions use the default timer.
- The demo quiz introduces each round in the right place.
- Opening the desktop app twice focuses the first window instead of failing on a
  busy port; `npm run dev` no longer moves to another port without saying.
- The numbered question chips are readable on dark themes.
- The Share panel says what to do when a firewall blocks phones.

### Changed

- Upgrading: team phones must join again, and the remote must sign in again.
- Importing a package creates a new quiz; you set its password again.
- A new quiz can only be started from the computer running the server.

## [1.0.1] - 2026-09-17

- Logo, custom title bar, Ocean theme and a rewritten README.
