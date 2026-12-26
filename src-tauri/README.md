# QNAHUT in Tauri

QNAHUT in a Tauri window instead of Electron. It is a trial, not a release: it installs beside
the real app as "QNAHUT Tauri trial". Both use port 3000, so only one can be open at a time.

The pages and the room server are the ones of the real app. The server runs in a Node.js that
is packed with it.

| File             | What it does                                                        |
| ---------------- | ------------------------------------------------------------------- |
| `src/server.rs`  | Starts the room server, and starts it again if it ever stops        |
| `src/windows.rs` | The desk, the big screen on the projector, closing, staying awake   |
| `src/files.rs`   | Opening and saving quiz files                                       |
| `src/pages.rs`   | Crashed and hanging pages, and the place of a dropped file          |
| `src/awake.rs`   | Keeps the computer awake during a quiz                              |
| `src/carry.rs`   | Brings over the quizzes of the Electron version, on the first start |
| `src/bridge.js`  | Gives the pages the same objects as `electron/preload.cjs`          |

Not in it yet: updates, and opening a `.qnahut` file with a double click. On a Mac, quizzes that
were only kept inside the Electron version don't come over; save them as files first.
