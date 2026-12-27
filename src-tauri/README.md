# QNAHUT in Tauri

The desktop app, in a Tauri window instead of Electron. It replaces version 2, up to
2.2.6, and brings over its quizzes.

The pages and the room server are the ones of the real app. The server runs in a Node.js that
is packed with it.

| File             | What it does                                                        |
| ---------------- | ------------------------------------------------------------------- |
| `src/server.rs`  | Starts the room server, and starts it again if it ever stops        |
| `src/windows.rs` | The desk, the big screen on the projector, closing, staying awake   |
| `src/files.rs`   | Opening and saving quiz files                                       |
| `src/pages.rs`   | Crashed and hanging pages, and the place of a dropped file          |
| `src/awake.rs`   | Keeps the computer awake during a quiz                              |
| `src/updates.rs` | Looks for new versions and installs them                            |
| `src/carry.rs`   | Brings over the quizzes of the Electron version, on the first start |
| `installer.nsh`  | Removes the Electron version on Windows, but not its quizzes        |
| `src/bridge.js`  | Gives the pages the same objects as `electron/preload.cjs`          |

## A release

Set the version in `package.json`, `tauri.conf.json` and `Cargo.toml`, and start the workflow
**Desktop app** on GitHub. It builds the app for Windows and Mac, tries it, updates 2.2.6 to it, and
puts the files in a draft release. Publish the draft once it is right.

Updates are signed with `TAURI_SIGNING_PRIVATE_KEY`, a secret of the repository. Keep a copy: without
that key, no installed QNAHUT takes an update any more.
