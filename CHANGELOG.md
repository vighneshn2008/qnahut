# Changelog

This project follows [Semantic Versioning](https://semver.org/).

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
