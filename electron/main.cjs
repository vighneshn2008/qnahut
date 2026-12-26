const { app, BrowserWindow, Menu, dialog, ipcMain, powerSaveBlocker } = require('electron');
const http = require('node:http');
const net = require('node:net');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { fileInArguments, linkTo, wireFiles } = require('./files.cjs');
const { wireUpdates } = require('./updates.cjs');
const { createWindows } = require('./windows.cjs');

const isDev = process.env.NODE_ENV === 'development';
const devUrl = process.env.QNAHUT_DEV_URL || 'http://127.0.0.1:5173';
const appPort = Number(process.env.QNAHUT_PORT || 3000);
const origin = isDev ? new URL(devUrl).origin : `http://127.0.0.1:${appPort}`;
let localServer;
let localName;
let windows;

/** Windows can let two programs share a port, so ask whether anyone answers. */
function isPortTaken() {
  return new Promise((resolve) => {
    const probe = net.connect(appPort, '127.0.0.1');
    probe.once('connect', () => {
      probe.destroy();
      resolve(true);
    });
    probe.once('error', () => resolve(false));
  });
}

async function startLocalServer() {
  if (await isPortTaken()) throw Object.assign(new Error('Port in use'), { code: 'EADDRINUSE' });

  // The room server is an ES module shared with the Vite dev server.
  const load = (name) => import(pathToFileURL(path.join(__dirname, '..', 'server', name)).href);
  const [{ createHub }, { localHostAddress }, { shareName }] = await Promise.all([
    load('hub.js'),
    load('network.js'),
    load('localName.js'),
  ]);
  const hub = createHub({ localName: () => localName?.address() ?? null });
  const distDirectory = path.join(__dirname, '..', 'dist');
  const indexFile = path.join(distDirectory, 'index.html');

  function serveStatic(request, response) {
    const { pathname } = new URL(request.url, 'http://localhost');
    const filePath = path.join(distDirectory, pathname);
    const relative = path.relative(distDirectory, filePath);
    const isFile =
      relative &&
      !relative.startsWith('..') &&
      !path.isAbsolute(relative) &&
      path.extname(relative);
    const target = isFile ? filePath : indexFile;
    fs.readFile(target, (error, content) => {
      if (error) {
        response.statusCode = 404;
        response.end('Not found');
        return;
      }
      response.setHeader('Content-Type', contentType(target));
      // Built files carry a hash in their name, so phones only fetch them once.
      const isHashed = isFile && relative.startsWith(`assets${path.sep}`);
      response.setHeader(
        'Cache-Control',
        isHashed ? 'public, max-age=31536000, immutable' : 'no-cache',
      );
      response.end(content);
    });
  }

  const createServer = () => {
    const server = http.createServer((request, response) => {
      hub.middleware(request, response, () => serveStatic(request, response));
    });
    hub.attach(server);
    return server;
  };
  localServer = createServer();

  await new Promise((resolve, reject) => {
    localServer.once('error', reject);
    // Every address, IPv6 too. With only '0.0.0.0', Windows refuses the port for a
    // minute or two after QNAHUT closes.
    localServer.listen(appPort, resolve);
  });
  localName = shareName({ port: appPort, createServer });
  console.log(`QNAHUT available on http://${localHostAddress()}:${appPort}`);
}

function contentType(filePath) {
  return (
    {
      '.css': 'text/css',
      '.js': 'text/javascript',
      '.html': 'text/html',
      '.json': 'application/json',
      '.svg': 'image/svg+xml',
      '.png': 'image/png',
      '.jpg': 'image/jpeg',
      '.ico': 'image/x-icon',
      '.woff2': 'font/woff2',
      '.zip': 'application/zip',
    }[path.extname(filePath)] || 'application/octet-stream'
  );
}

/** On a Mac, copy, paste and quit only work with a menu. Windows needs none. */
function setMenu() {
  const roles = ['appMenu', 'editMenu', 'windowMenu'].map((role) => ({ role }));
  Menu.setApplicationMenu(process.platform === 'darwin' ? Menu.buildFromTemplate(roles) : null);
}

app.commandLine.appendSwitch('disable-gpu-shader-disk-cache');

function wireWindowIpc() {
  ipcMain.on('window:minimize', (event) => {
    BrowserWindow.fromWebContents(event.sender)?.minimize();
  });
  ipcMain.on('window:toggle-maximize', (event) => {
    const window = BrowserWindow.fromWebContents(event.sender);
    if (!window) return;
    if (window.isMaximized()) window.unmaximize();
    else window.maximize();
  });
  ipcMain.on('window:close', (event) => {
    BrowserWindow.fromWebContents(event.sender)?.close();
  });
  ipcMain.handle('window:is-maximized', (event) => {
    return Boolean(BrowserWindow.fromWebContents(event.sender)?.isMaximized());
  });
}

/** Everything only the desk may ask for. The big screen and any other page can't. */
function wireDesk() {
  const isFromDesk = ({ sender, senderFrame }) =>
    windows.isDesk(sender) && senderFrame?.url.startsWith(origin);
  const handle = (channel, task) =>
    ipcMain.handle(channel, (event, ...args) => {
      if (!isFromDesk(event)) throw new Error('Not allowed.');
      return task(...args);
    });
  const on = (channel, task) =>
    ipcMain.on(channel, (event, ...args) => isFromDesk(event) && task(...args));

  wireFiles({ getWindow: windows.getDesk, handle });
  wireUpdates({ handle, send: windows.send, isQuizOpen: windows.isQuizOpen });

  // During a quiz the computer and the projector stay awake.
  let awake = null;
  on('quiz:state', ({ open, dirty }) => {
    windows.setQuiz({ open: open === true, dirty: dirty === true });
    if (open && awake === null) awake = powerSaveBlocker.start('prevent-display-sleep');
    if (!open && awake !== null) {
      powerSaveBlocker.stop(awake);
      awake = null;
    }
  });
  on('window:close-now', windows.closeDesk);

  // A quiz opened from its file in Windows waits until the page can take it.
  let waiting = fileInArguments(process.argv);
  let isReady = false;
  function openFile(file) {
    // On a Mac the app may still be running without its window.
    if (!windows.getDesk()) {
      isReady = false;
      windows.openDesk();
    }
    if (isReady) windows.send('files:open', linkTo(file));
    else waiting = file;
  }
  on('page:ready', () => {
    isReady = true;
    if (waiting) openFile(waiting);
    waiting = null;
  });
  return { openFile };
}

function launch() {
  let desk;

  // One bad request must never take the room server down in the middle of a quiz.
  process.on('uncaughtException', (error) => console.error(error));
  process.on('unhandledRejection', (error) => console.error(error));

  app.whenReady().then(async () => {
    setMenu();
    if (!isDev) {
      try {
        await startLocalServer();
      } catch (error) {
        dialog.showErrorBox(
          'QNAHUT could not start',
          {
            EADDRINUSE: `Port ${appPort} is already in use. Close the other copy of QNAHUT (or the "npm run dev" window), or set QNAHUT_PORT to a different number.`,
            EACCES: `Your computer or antivirus blocked port ${appPort}. Allow QNAHUT in your firewall or antivirus and open it again, or set QNAHUT_PORT to a different number.`,
          }[error.code] || error.message,
        );
        app.exit(1);
        return;
      }
    }
    windows = createWindows({ origin });
    wireWindowIpc();
    desk = wireDesk();
    windows.openDesk();
    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) windows.openDesk();
    });
  });

  app.on('second-instance', (_event, args) => {
    windows?.focusDesk();
    const file = fileInArguments(args);
    if (file) desk?.openFile(file);
  });
  // macOS hands files over this way.
  app.on('open-file', (event, file) => {
    event.preventDefault();
    if (desk) desk.openFile(file);
    else process.argv.push(file);
  });

  // macOS keeps the app (and the room server) running with no windows open.
  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit();
  });
  app.on('will-quit', () => {
    localName?.stop();
    localServer?.close();
  });
}

// Sounds and films on the big screen start without a click there first.
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');

if (app.requestSingleInstanceLock()) launch();
else app.quit();
