# Tauri trial

A try-out of QNAHUT in a Tauri window instead of Electron, to compare the two. It is not a
release, installs beside the real app as "QNAHUT Tauri trial" and uses port 3300.

The screens and the room server are the ones of the real app. The server runs in a Node.js
that is packed with it, started and stopped by `src/main.rs`.

Not in it yet: quiz files, the letters on the big screen when a video has the focus, keeping
the computer awake, updates and the Mac.
