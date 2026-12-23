const { app, BrowserWindow, Menu, shell, ipcMain, dialog } = require('electron');
const http = require('node:http');
const net = require('node:net');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const isDev = process.env.NODE_ENV === 'development';
const devUrl = process.env.QNAHUT_DEV_URL || 'http://127.0.0.1:5173';
const appPort = Number(process.env.QNAHUT_PORT || 3000);
const appIcon = path.join(__dirname, '..', 'build', 'icon.ico');
let localServer;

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
  const [{ createHub }, { localHostAddress }] = await Promise.all([
    load('hub.js'),
    load('network.js'),
  ]);
  const hub = createHub();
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
      response.end(content);
    });
  }

  localServer = http.createServer((request, response) => {
    hub.middleware(request, response, () => serveStatic(request, response));
  });
  hub.attach(localServer);

  await new Promise((resolve, reject) => {
    localServer.once('error', reject);
    // Every address, IPv6 too. With only '0.0.0.0', Windows refuses the port for a
    // minute or two after QNAHUT closes.
    localServer.listen(appPort, resolve);
  });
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
    }[path.extname(filePath)] || 'application/octet-stream'
  );
}

app.commandLine.appendSwitch('disable-http-cache');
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

function createWindow(projectorSearch = '') {
  const window = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 960,
    minHeight: 640,
    backgroundColor: '#0a0c10',
    icon: fs.existsSync(appIcon) ? appIcon : undefined,
    show: false,
    autoHideMenuBar: true,
    frame: false,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      preload: path.join(__dirname, 'preload.cjs'),
    },
  });

  window.once('ready-to-show', () => window.show());
  window.on('maximize', () => window.webContents.send('window:maximized-changed', true));
  window.on('unmaximize', () => window.webContents.send('window:maximized-changed', false));
  window.webContents.setWindowOpenHandler(({ url }) => {
    if (isDev && url.startsWith(new URL(devUrl).origin)) return { action: 'allow' };

    const target = new URL(url);
    const isPackagedAppUrl = !isDev && target.origin === `http://127.0.0.1:${appPort}`;
    if ((!isDev && url.startsWith('file://')) || isPackagedAppUrl) {
      if (target.searchParams.get('view') === 'projector') {
        createWindow(target.search);
        return { action: 'deny' };
      }
    }

    if (url.startsWith('http://') || url.startsWith('https://')) shell.openExternal(url);
    return { action: 'deny' };
  });

  if (isDev) {
    window.loadURL(devUrl);
  } else {
    window.loadURL(`http://127.0.0.1:${appPort}${projectorSearch}`);
  }
}

function launch() {
  app.whenReady().then(async () => {
    Menu.setApplicationMenu(null);
    if (!isDev) {
      try {
        await startLocalServer();
      } catch (error) {
        dialog.showErrorBox(
          'QNAHUT could not start',
          {
            EADDRINUSE: `Port ${appPort} is already in use. Close the other copy of QNAHUT (or the "npm run dev" window), or set QNAHUT_PORT to a different number.`,
            EACCES: `Windows or your antivirus blocked port ${appPort}. Allow QNAHUT in your firewall or antivirus and open it again, or set QNAHUT_PORT to a different number.`,
          }[error.code] || error.message,
        );
        app.quit();
        return;
      }
    }
    wireWindowIpc();
    createWindow();
    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow();
    });
  });

  app.on('second-instance', () => {
    const [window] = BrowserWindow.getAllWindows();
    if (window?.isMinimized()) window.restore();
    window?.focus();
  });

  // macOS keeps the app (and the room server) running with no windows open.
  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit();
  });
  app.on('will-quit', () => localServer?.close());
}

if (app.requestSingleInstanceLock()) launch();
else app.quit();
