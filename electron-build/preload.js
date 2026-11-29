const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronWindow', {
  minimize: () => ipcRenderer.send('window:minimize'),
  maximize: () => ipcRenderer.send('window:maximize'),
  fullscreen: () => ipcRenderer.send('window:fullscreen'),
  close: () => ipcRenderer.send('window:close'),
});



contextBridge.exposeInMainWorld('arimaData', {
  read: (userId) => ipcRenderer.invoke('data:read', userId),
  write: (data, userId) => ipcRenderer.invoke('data:write', data, userId),
  writeNow: (data, userId) => ipcRenderer.send('data:write-now', data, userId),
  backupNow: (userId) => ipcRenderer.invoke('data:backup-now', userId),
  reset: (userId) => ipcRenderer.invoke('data:reset', userId),
  info: () => ipcRenderer.invoke('data:info'),
  openFolder: () => ipcRenderer.invoke('data:open-folder'),
});

contextBridge.exposeInMainWorld('timerOverlay', {
  open: (state) => ipcRenderer.send('timer:open', state),
  update: (state) => ipcRenderer.send('timer:update', state),
  requestState: () => ipcRenderer.send('timer:request-state'),
  toggle: () => ipcRenderer.send('timer:toggle'),
  togglePlanner: () => ipcRenderer.send('planner:toggle'),
  close: () => ipcRenderer.send('timer:close-overlay'),
  requestVisibility: () => ipcRenderer.send('timer:request-visibility'),
  onVisibility: (callback) => {
    if (typeof callback !== 'function') return () => {};
    const listener = (_event, visible) => callback(!!visible);
    ipcRenderer.on('timer:visibility', listener);
    return () => ipcRenderer.removeListener('timer:visibility', listener);
  },
  onCommand: (callback) => {
    if (typeof callback !== 'function') return () => {};
    const listener = (_event, command) => callback(command);
    ipcRenderer.on('timer:command', listener);
    return () => ipcRenderer.removeListener('timer:command', listener);
  },
  onState: (callback) => {
    if (typeof callback !== 'function') return () => {};
    const listener = (_event, state) => callback(state);
    ipcRenderer.on('timer:state', listener);
    return () => ipcRenderer.removeListener('timer:state', listener);
  },
});

window.addEventListener('DOMContentLoaded', () => {
  document.documentElement.classList.add('electron-shell');
});

contextBridge.exposeInMainWorld('arimaUpdater', { check: () => ipcRenderer.invoke('updates:check') });

