/* global IS_DESK */
/**
 * Gives the pages the same two objects as electron/preload.cjs, so they don't have to know
 * which app they are in. `IS_DESK` is put in front of this by windows.rs.
 */
(() => {
  if (location.hostname !== '127.0.0.1') return;
  const ask = async (command, ...rest) => {
    try {
      return await window.__TAURI_INTERNALS__.invoke(command, ...rest);
    } catch (error) {
      throw new Error(typeof error === 'string' ? error : error?.message || 'It didn’t work.');
    }
  };
  const tell = (command, ...rest) => {
    ask(command, ...rest).catch((error) => console.warn(command, error.message));
  };

  const listeners = new Map();
  const listen = (channel) => (callback) => {
    if (!listeners.has(channel)) listeners.set(channel, new Set());
    listeners.get(channel).add(callback);
    return () => listeners.get(channel).delete(callback);
  };
  window.__qnahutHear = (channel, value) =>
    listeners.get(channel)?.forEach((callback) => callback(value));

  window.qnahutWindowControls = {
    minimize: () => tell('window_minimize'),
    toggleMaximize: () => tell('window_toggle_maximize'),
    close: () => tell('window_close'),
    isMaximized: () => ask('window_is_maximized'),
    onMaximizedChange: listen('window:maximized-changed'),
  };

  // Only Windows' browser itself knows where a dropped file is kept, see pages.rs.
  let lastQuestion = 0;
  function pathOf(file) {
    const post = window.chrome?.webview?.postMessageWithAdditionalObjects;
    if (!post) return Promise.resolve(null);
    lastQuestion += 1;
    const question = lastQuestion;
    return new Promise((resolve) => {
      const stop = listen('files:path')(({ id, path }) => {
        if (id !== question) return;
        stop();
        resolve(path);
      });
      setTimeout(() => {
        stop();
        resolve(null);
      }, 1000);
      post.call(window.chrome.webview, `qnahutFile:${question}`, [file]);
    });
  }

  if (IS_DESK) {
    window.qnahutDesktop = {
      pickOpen: () => ask('files_pick_open'),
      pickSave: (name) => ask('files_pick_save', { name }),
      read: async (path) => {
        const modified = await ask('files_modified', { path });
        return { bytes: await ask('files_read', { path }), modified };
      },
      write: (path, bytes) =>
        ask('files_write', new Uint8Array(bytes), { headers: { path: encodeURIComponent(path) } }),
      modified: (path) => ask('files_modified', { path }),
      showInFolder: (path) => tell('files_show', { path }),
      saveCopy: (name, bytes) =>
        ask('files_save_copy', new Uint8Array(bytes), {
          headers: { name: encodeURIComponent(name) },
        }),
      pathOf,

      setQuizState: ({ open, dirty }) =>
        tell('quiz_state', { open: open === true, dirty: dirty === true }),
      onCloseRequest: listen('window:close-requested'),
      closeNow: () => tell('close_now'),
      onOpenFile: listen('files:open'),
      onDeskKey: listen('desk:key'),
      ready: () => tell('page_ready'),

      // The trial has no updates.
      updateStatus: async () => ({ state: 'none' }),
      onUpdate: listen('updates:status'),
      downloadUpdate: async () => {},
      installUpdate: async () => {},
    };
  }

  // The top bar moves the window, as `-webkit-app-region` does in Electron.
  const canDrag = (element) => {
    for (let node = element; node instanceof Element; node = node.parentElement) {
      const region = getComputedStyle(node).getPropertyValue('-webkit-app-region');
      if (region === 'drag') return true;
      if (region === 'no-drag') return false;
    }
    return false;
  };
  window.addEventListener('mousedown', (event) => {
    if (event.button !== 0 || !canDrag(event.target)) return;
    event.preventDefault();
    tell(event.detail === 2 ? 'window_toggle_maximize' : 'window_drag');
  });

  // Not a browser: no menu with Back and Print, and none of a browser's own keys.
  window.addEventListener('contextmenu', (event) => {
    if (!event.target.closest?.('input, textarea, [contenteditable]')) event.preventDefault();
  });
  window.addEventListener('keydown', (event) => {
    const isBrowserKey =
      ['F3', 'F5', 'F7'].includes(event.key) ||
      (event.altKey && ['ArrowLeft', 'ArrowRight'].includes(event.key)) ||
      (event.ctrlKey && 'fgjopru'.includes(event.key.toLowerCase()));
    if (isBrowserKey) event.preventDefault();
  });

  // Keys pressed while a web video on the big screen has the focus, see frames.js.
  if (!IS_DESK) {
    window.addEventListener('message', ({ data }) => {
      if (typeof data?.qnahutKey !== 'string') return;
      window.dispatchEvent(new KeyboardEvent('keydown', { key: data.qnahutKey, bubbles: true }));
    });
  }
})();
