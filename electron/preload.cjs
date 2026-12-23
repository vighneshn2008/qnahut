const { contextBridge, ipcRenderer, webUtils } = require('electron');

function listen(channel, callback) {
  const listener = (_event, value) => callback(value);
  ipcRenderer.on(channel, listener);
  return () => ipcRenderer.removeListener(channel, listener);
}

/** Problems come back as words, because errors lose theirs on the way here. */
async function ask(channel, ...args) {
  const { value, error } = await ipcRenderer.invoke(channel, ...args);
  if (error) throw new Error(error);
  return value;
}

contextBridge.exposeInMainWorld('qnahutWindowControls', {
  minimize: () => ipcRenderer.send('window:minimize'),
  toggleMaximize: () => ipcRenderer.send('window:toggle-maximize'),
  close: () => ipcRenderer.send('window:close'),
  isMaximized: () => ipcRenderer.invoke('window:is-maximized'),
  onMaximizedChange: (callback) => listen('window:maximized-changed', callback),
});

contextBridge.exposeInMainWorld('qnahutDesktop', {
  pickOpen: () => ask('files:pick-open'),
  pickSave: (name) => ask('files:pick-save', name),
  read: (path) => ask('files:read', path),
  write: (path, bytes) => ask('files:write', path, bytes),
  modified: (path) => ask('files:modified', path),
  showInFolder: (path) => ipcRenderer.send('files:show', path),
  pathOf: (file) => webUtils.getPathForFile(file) || null,

  setQuizState: (state) => ipcRenderer.send('quiz:state', state),
  onCloseRequest: (callback) => listen('window:close-requested', callback),
  closeNow: () => ipcRenderer.send('window:close-now'),
  onOpenFile: (callback) => listen('files:open', callback),
  onDeskKey: (callback) => listen('desk:key', callback),
  ready: () => ipcRenderer.send('page:ready'),

  updateStatus: () => ipcRenderer.invoke('updates:get'),
  onUpdate: (callback) => listen('updates:status', callback),
  downloadUpdate: () => ipcRenderer.invoke('updates:download'),
  installUpdate: () => ipcRenderer.invoke('updates:install'),
});
