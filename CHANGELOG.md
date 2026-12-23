# Changelog

This project follows [Semantic Versioning](https://semver.org/).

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
  ([guide](docs/html-questions.md)).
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
