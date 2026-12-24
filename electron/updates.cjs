/**
 * New versions, from the releases on GitHub. QNAHUT only looks while no quiz is
 * open, only downloads when asked, and works the same without internet.
 */
const { readdir, rm } = require('node:fs/promises');
const path = require('node:path');
const { app, shell } = require('electron');

const LOOK_AGAIN_MS = 6 * 60 * 60_000;
const RELEASES_URL = 'https://github.com/vighneshn2008/qnahut/releases/latest';

/** Once a version runs, the installer that brought it is about 90 MB for nothing. */
async function dropUsedInstaller() {
  if (process.platform !== 'win32') return;
  const folder = path.join(process.env.LOCALAPPDATA, 'qnahut-updater', 'pending');
  const files = await readdir(folder);
  if (!files.includes(`QNAHUT-setup-${app.getVersion()}.exe`)) return;
  // The installer opens QNAHUT itself, so it can still be running for a moment.
  await rm(folder, { recursive: true, maxRetries: 5, retryDelay: 1000 });
}

function wireUpdates({ handle, send, isQuizOpen }) {
  let status = { state: 'none' };
  const tell = (next) => {
    status = next;
    send('updates:status', status);
  };
  handle('updates:get', () => status);

  // A copy run from its source code has nothing to update.
  if (!app.isPackaged) return;
  dropUsedInstaller().catch(() => {});

  const { autoUpdater } = require('electron-updater');
  autoUpdater.autoDownload = false;
  autoUpdater.autoInstallOnAppQuit = true;
  if (process.env.QNAHUT_UPDATE_URL) {
    autoUpdater.setFeedURL({ provider: 'generic', url: process.env.QNAHUT_UPDATE_URL });
  }

  autoUpdater.on('update-available', ({ version }) => tell({ state: 'available', version }));
  autoUpdater.on('download-progress', ({ percent }) =>
    tell({ ...status, state: 'downloading', percent: Math.round(percent) }),
  );
  autoUpdater.on('update-downloaded', ({ version }) => tell({ state: 'ready', version }));
  autoUpdater.on('error', (error) => {
    console.warn('Update:', error.message);
    // Being offline is normal at a quiz. Only a download that was asked for matters.
    if (status.state === 'downloading') tell({ ...status, state: 'failed' });
  });

  handle('updates:download', () => {
    // A Mac only lets signed apps replace themselves, so the page opens instead.
    if (process.platform === 'darwin') {
      shell.openExternal(RELEASES_URL);
      return;
    }
    tell({ ...status, state: 'downloading', percent: 0 });
    autoUpdater.downloadUpdate().catch(() => {});
  });
  handle('updates:install', () => {
    if (!isQuizOpen()) autoUpdater.quitAndInstall();
  });

  function look() {
    if (isQuizOpen() || status.state !== 'none') return;
    autoUpdater.checkForUpdates().catch(() => {});
  }
  setTimeout(look, 4000);
  setInterval(look, LOOK_AGAIN_MS);
}

module.exports = { wireUpdates };
