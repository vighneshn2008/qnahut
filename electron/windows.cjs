/** The desk's window and the big screen's window. */
const { app, BrowserWindow, dialog, screen, shell } = require('electron');
const fs = require('node:fs');
const path = require('node:path');

const appIcon = path.join(__dirname, '..', 'build', 'icon.ico');

/** Keys of the desk that also work while the big screen has the focus. */
const DESK_KEYS = { PageDown: 'PageDown', PageUp: 'PageUp' };
for (const key of ['t', 'n', 'p', 'b', 'l']) DESK_KEYS[key] = key;

/** Runs `show` once. With background throttling off, 'ready-to-show' may never come. */
function whenReady(window, show) {
  let isDone = false;
  const once = () => {
    if (isDone || window.isDestroyed()) return;
    isDone = true;
    show();
  };
  window.once('ready-to-show', once);
  window.webContents.once('did-finish-load', once);
  window.webContents.once('did-fail-load', once);
}

function createWindows({ origin }) {
  const boundsFile = path.join(app.getPath('userData'), 'window.json');
  let desk = null;
  let bigScreen = null;
  let mayClose = false;
  let quiz = { open: false, dirty: false };

  const isAlive = (window) => Boolean(window) && !window.isDestroyed();
  const send = (channel, value) => isAlive(desk) && desk.webContents.send(channel, value);

  function open(options, url) {
    const window = new BrowserWindow({
      minWidth: 960,
      minHeight: 640,
      backgroundColor: '#080b33',
      icon: fs.existsSync(appIcon) ? appIcon : undefined,
      show: false,
      autoHideMenuBar: true,
      frame: false,
      ...options,
      webPreferences: {
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true,
        // Behind another window the timer and the connection must keep up.
        backgroundThrottling: false,
        preload: path.join(__dirname, 'preload.cjs'),
      },
    });
    const { webContents } = window;
    window.on('maximize', () => webContents.send('window:maximized-changed', true));
    window.on('unmaximize', () => webContents.send('window:maximized-changed', false));

    webContents.setWindowOpenHandler(({ url: target }) => {
      if (target.startsWith(`${origin}/`) || target.startsWith(`${origin}?`)) {
        const { searchParams } = new URL(target);
        if (searchParams.get('view') === 'projector') openBigScreen(target);
      } else if (/^https?:\/\//.test(target)) shell.openExternal(target);
      return { action: 'deny' };
    });
    // A link must never replace the app inside its own window.
    webContents.on('will-navigate', (event, target) => {
      if (new URL(target).origin !== origin) event.preventDefault();
    });

    // The quiz is kept on disk and by the server, so loading again picks it up.
    let lastCrash = 0;
    webContents.on('render-process-gone', (_event, { reason }) => {
      if (reason === 'clean-exit' || window.isDestroyed()) return;
      const isRepeated = Date.now() - lastCrash < 10_000;
      lastCrash = Date.now();
      setTimeout(() => !window.isDestroyed() && webContents.reload(), isRepeated ? 3000 : 100);
    });
    let isAsking = false;
    window.on('unresponsive', async () => {
      if (isAsking) return;
      isAsking = true;
      const { response } = await dialog.showMessageBox(window, {
        type: 'warning',
        message: 'QNAHUT is taking longer than it should',
        detail: 'Reloading is safe. The quiz continues where it was.',
        buttons: ['Reload', 'Wait'],
      });
      isAsking = false;
      if (response === 0 && !window.isDestroyed()) {
        webContents.forcefullyCrashRenderer();
        webContents.reload();
      }
    });

    window.loadURL(url);
    return window;
  }

  /** Where the desk was last time, if that screen is still there. */
  function lastBounds() {
    try {
      const { bounds, maximized } = JSON.parse(fs.readFileSync(boundsFile, 'utf8'));
      const { workArea } = screen.getDisplayMatching(bounds);
      const isVisible =
        bounds.x < workArea.x + workArea.width - 100 &&
        bounds.x + bounds.width > workArea.x + 100 &&
        bounds.y >= workArea.y - 10 &&
        bounds.y < workArea.y + workArea.height - 100;
      return isVisible ? { bounds, maximized } : {};
    } catch {
      return {};
    }
  }

  function openDesk() {
    mayClose = false;
    const { bounds, maximized } = lastBounds();
    desk = open({ width: 1440, height: 900, ...bounds }, origin);
    whenReady(desk, () => {
      if (maximized) desk.maximize();
      desk.show();
    });

    desk.on('close', (event) => {
      try {
        const state = { bounds: desk.getNormalBounds(), maximized: desk.isMaximized() };
        fs.writeFileSync(boundsFile, JSON.stringify(state));
      } catch {
        // Only the window's place is lost.
      }
      // An open quiz asks first: Save, Don't save or Cancel.
      if (mayClose || !quiz.open || desk.webContents.isCrashed()) return;
      event.preventDefault();
      if (desk.isMinimized()) desk.restore();
      desk.focus();
      send('window:close-requested');
    });
    // Windows is shutting down. The quiz is already kept, so don't hold it up.
    desk.on('query-session-end', () => {
      mayClose = true;
    });
    desk.on('closed', () => {
      desk = null;
      quiz = { open: false, dirty: false };
      if (isAlive(bigScreen)) bigScreen.close();
    });
    return desk;
  }

  /** The projector: the first display the desk isn't on. */
  function projector() {
    const deskDisplay = isAlive(desk)
      ? screen.getDisplayMatching(desk.getBounds())
      : screen.getPrimaryDisplay();
    return screen.getAllDisplays().find(({ id }) => id !== deskDisplay.id) || null;
  }

  function fillProjector() {
    const display = projector();
    if (!display || !isAlive(bigScreen)) return;
    bigScreen.setFullScreen(false);
    bigScreen.setBounds(display.bounds);
    bigScreen.setFullScreen(true);
  }

  function openBigScreen(url) {
    if (isAlive(bigScreen)) {
      if (bigScreen.webContents.getURL() !== url) bigScreen.loadURL(url);
      bigScreen.show();
      return;
    }
    const display = projector();
    const place = display ? { ...display.bounds } : { width: 1440, height: 900 };
    bigScreen = open(place, url);
    whenReady(bigScreen, () => {
      bigScreen.show();
      fillProjector();
      // The keyboard stays with the quiz master.
      if (display) desk?.focus();
    });
    // A clicker or keyboard still runs the quiz when the big screen is in front, even
    // while a web video in it has the focus.
    bigScreen.webContents.on('before-input-event', (event, input) => {
      const key = DESK_KEYS[input.key.length === 1 ? input.key.toLowerCase() : input.key];
      const isPlain = !input.control && !input.alt && !input.meta && !input.isAutoRepeat;
      if (!key || input.type !== 'keyDown' || !isPlain) return;
      // The page would hand it on as well.
      event.preventDefault();
      send('desk:key', key);
    });
    bigScreen.on('closed', () => {
      bigScreen = null;
    });
  }

  // Plugging in the projector halfway moves the big screen onto it.
  screen.on('display-added', () => setTimeout(fillProjector, 1000));

  return {
    openDesk,
    send,
    getDesk: () => desk,
    isDesk: (webContents) => isAlive(desk) && desk.webContents === webContents,
    setQuiz: (state) => {
      // The big screen has nothing left to show once the quiz is closed.
      if (quiz.open && !state.open && isAlive(bigScreen)) bigScreen.close();
      quiz = state;
    },
    isQuizOpen: () => quiz.open,
    closeDesk: () => {
      mayClose = true;
      desk?.close();
    },
    focusDesk: () => {
      if (!isAlive(desk)) return;
      if (desk.isMinimized()) desk.restore();
      desk.focus();
    },
  };
}

module.exports = { createWindows };
