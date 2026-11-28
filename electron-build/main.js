const { app, BrowserWindow, ipcMain, shell, screen, dialog } = require('electron');
const { autoUpdater } = require('electron-updater');
const path = require('path');
const fs = require('fs');

let mainWindow = null;
let timerWindow = null;
let latestTimerState = null;
let isQuitting = false;

const portableRoot = path.dirname(process.execPath);
const portableDataDir = path.join(portableRoot, 'ARIMA_DATA');
const portableDataFile = path.join(portableDataDir, 'arima.json');
const portableBackupDir = path.join(portableDataDir, 'backups');
let lastPortableBackupAt = 0;

function configureWindowsAutostart() {
  if (process.platform !== 'win32') return;
  try {
    app.setLoginItemSettings({
      openAtLogin: true,
      path: process.execPath,
      args: [],
    });
  } catch (error) {
    console.error('ARIMA autostart setup failed:', error);
  }
}

function ensurePortableDataDirs() {
  fs.mkdirSync(portableDataDir, { recursive: true });
  fs.mkdirSync(portableBackupDir, { recursive: true });
}

function rotatePortableBackups(limit = 8) {
  try {
    const files = fs.readdirSync(portableBackupDir)
      .filter((name) => /^arima-.*\.json$/i.test(name))
      .map((name) => ({ name, stat: fs.statSync(path.join(portableBackupDir, name)) }))
      .sort((a, b) => b.stat.mtimeMs - a.stat.mtimeMs);
    files.slice(limit).forEach((x) => fs.unlinkSync(path.join(portableBackupDir, x.name)));
  } catch {}
}

function backupPortableData(force = false) {
  try {
    ensurePortableDataDirs();
    if (!fs.existsSync(portableDataFile)) return;
    const now = Date.now();
    if (!force && now - lastPortableBackupAt < 5 * 60 * 1000) return;
    lastPortableBackupAt = now;
    const stamp = new Date(now).toISOString().replace(/[:.]/g, '-');
    fs.copyFileSync(portableDataFile, path.join(portableBackupDir, `arima-${stamp}.json`));
    rotatePortableBackups();
  } catch (error) {
    console.error('ARIMA backup failed:', error);
  }
}

function writePortableDataSync(data, forceBackup = false) {
  ensurePortableDataDirs();
  if (fs.existsSync(portableDataFile)) backupPortableData(forceBackup);
  const tempFile = `${portableDataFile}.tmp`;
  const payload = JSON.stringify(data && typeof data === 'object' ? data : {}, null, 2);
  fs.writeFileSync(tempFile, payload, 'utf8');
  fs.renameSync(tempFile, portableDataFile);
  return { ok: true, path: portableDataFile };
}

function readPortableData() {
  ensurePortableDataDirs();
  if (!fs.existsSync(portableDataFile)) return { ok: true, exists: false, data: null, path: portableDataFile };
  try {
    const raw = fs.readFileSync(portableDataFile, 'utf8');
    const data = JSON.parse(raw);
    return { ok: true, exists: true, data, path: portableDataFile, recovered: false };
  } catch (error) {
    console.error('ARIMA data read failed:', error);
    try {
      const backups = fs.readdirSync(portableBackupDir)
        .filter((name) => /^arima-.*\.json$/i.test(name))
        .map((name) => ({ name, stat: fs.statSync(path.join(portableBackupDir, name)) }))
        .sort((a, b) => b.stat.mtimeMs - a.stat.mtimeMs);
      for (const backup of backups) {
        try {
          const recovered = JSON.parse(fs.readFileSync(path.join(portableBackupDir, backup.name), 'utf8'));
          return { ok: true, exists: true, data: recovered, path: portableDataFile, recovered: true, recoveredFrom: backup.name };
        } catch {}
      }
    } catch {}
    return { ok: false, exists: true, data: null, path: portableDataFile, error: String(error.message || error) };
  }
}


function windowFromEvent(event) {
  return BrowserWindow.fromWebContents(event.sender) || mainWindow;
}

function plannerVisible() {
  return !!(mainWindow && !mainWindow.isDestroyed() && mainWindow.isVisible());
}

function timerStateForRenderer() {
  return {
    remainingSec: 0,
    dailyWorkedSec: 0,
    totalWorkedSec: 0,
    running: false,
    canStart: false,
    completed: false,
    ...(latestTimerState || {}),
    plannerVisible: plannerVisible(),
  };
}

function broadcastTimerState() {
  if (!timerWindow || timerWindow.isDestroyed()) return;
  timerWindow.webContents.send('timer:state', timerStateForRenderer());
}

function timerOverlayVisible() {
  return !!(timerWindow && !timerWindow.isDestroyed() && timerWindow.isVisible());
}

function broadcastTimerVisibility() {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('timer:visibility', timerOverlayVisible());
  }
}

function createTimerWindow() {
  if (timerWindow && !timerWindow.isDestroyed()) return timerWindow;

  const area = screen.getPrimaryDisplay().workArea;
  timerWindow = new BrowserWindow({
    width: 318,
    height: 132,
    x: Math.max(area.x, area.x + area.width - 334),
    y: Math.max(area.y, area.y + 20),
    minWidth: 318,
    minHeight: 132,
    maxWidth: 318,
    maxHeight: 132,
    resizable: false,
    movable: true,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    frame: false,
    transparent: false,
    show: false,
    alwaysOnTop: true,
    skipTaskbar: true,
    closable: false,
    title: 'ARIMA — ПРОТОКОЛ НЕ ЖДЁТ',
    backgroundColor: '#070708',
    icon: path.join(__dirname, 'icon.ico'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      backgroundThrottling: false,
      spellcheck: false,
    },
  });

  timerWindow.setAlwaysOnTop(true, 'floating');
  timerWindow.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  timerWindow.setMenuBarVisibility(false);
  if (typeof timerWindow.setClosable === 'function') timerWindow.setClosable(false);
  timerWindow.loadFile(path.join(__dirname, 'timer.html'));

  timerWindow.once('ready-to-show', () => {
    timerWindow.show();
    timerWindow.setAlwaysOnTop(true, 'floating');
    broadcastTimerState();
    broadcastTimerVisibility();
  });

  timerWindow.webContents.on('did-finish-load', broadcastTimerState);
  timerWindow.on('show', broadcastTimerVisibility);
  timerWindow.on('hide', broadcastTimerVisibility);
  timerWindow.on('minimize', broadcastTimerVisibility);
  timerWindow.on('restore', broadcastTimerVisibility);
  timerWindow.on('close', (event) => {
    if (!isQuitting) {
      event.preventDefault();
      if (timerWindow.isMinimized()) timerWindow.restore();
      timerWindow.showInactive();
      timerWindow.setAlwaysOnTop(true, 'floating');
    }
  });
  timerWindow.on('closed', () => {
    timerWindow = null;
    broadcastTimerVisibility();
    if (!isQuitting && mainWindow && !mainWindow.isDestroyed() && !mainWindow.isVisible()) {
      mainWindow.show();
      mainWindow.focus();
    }
  });

  return timerWindow;
}

function showReminderOverlay() {
  const win = createTimerWindow();
  if (win.isMinimized()) win.restore();
  win.showInactive();
  win.setAlwaysOnTop(true, 'floating');
  broadcastTimerState();
  broadcastTimerVisibility();
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 920,
    minWidth: 860,
    minHeight: 620,
    show: false,
    frame: false,
    titleBarStyle: 'hidden',
    backgroundColor: '#000000',
    autoHideMenuBar: true,
    fullscreenable: true,
    maximizable: true,
    minimizable: true,
    icon: path.join(__dirname, 'icon.ico'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      backgroundThrottling: false,
      spellcheck: false,
    },
  });

  mainWindow.setMenuBarVisibility(false);
  mainWindow.loadFile(path.join(__dirname, 'app.html'));

  mainWindow.once('ready-to-show', () => {
    mainWindow.maximize();
    mainWindow.show();
    mainWindow.focus();
    broadcastTimerState();
  });

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:/i.test(url)) shell.openExternal(url).catch(() => {});
    return { action: 'deny' };
  });

  mainWindow.webContents.on('will-navigate', (event, url) => {
    const local = new URL(`file://${path.join(__dirname, 'app.html')}`).pathname;
    try {
      const next = new URL(url);
      if (next.protocol !== 'file:' || !decodeURIComponent(next.pathname).endsWith(local)) {
        event.preventDefault();
        if (/^https?:/i.test(url)) shell.openExternal(url).catch(() => {});
      }
    } catch {
      event.preventDefault();
    }
  });

  mainWindow.on('minimize', (event) => {
    if (!isQuitting) {
      event.preventDefault();
      mainWindow.hide();
      showReminderOverlay();
    }
  });

  mainWindow.on('close', (event) => {
    if (!isQuitting) {
      event.preventDefault();
      mainWindow.hide();
      showReminderOverlay();
    }
  });

  mainWindow.on('show', broadcastTimerState);
  mainWindow.on('hide', broadcastTimerState);
  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

ipcMain.on('window:minimize', (event) => windowFromEvent(event)?.minimize());
ipcMain.on('window:maximize', (event) => {
  const win = windowFromEvent(event);
  if (!win) return;
  if (win.isMaximized()) win.unmaximize();
  else win.maximize();
});
ipcMain.on('window:fullscreen', (event) => {
  const win = windowFromEvent(event);
  if (win) win.setFullScreen(!win.isFullScreen());
});
ipcMain.on('window:close', (event) => windowFromEvent(event)?.close());
ipcMain.handle('updates:check', async () => {
  if (!app.isPackaged) return { ok: false, message: 'Проверка обновлений доступна в установленной версии.' };
  try { const result = await autoUpdater.checkForUpdates(); return { ok: true, version: result?.updateInfo?.version || null }; }
  catch (error) { console.error('ARIMA update check failed:', error); return { ok: false, message: String(error.message || error) }; }
});




ipcMain.handle('data:read', () => readPortableData());
ipcMain.handle('data:write', (_event, data) => {
  try {
    return writePortableDataSync(data, false);
  } catch (error) {
    console.error('ARIMA data write failed:', error);
    return { ok: false, path: portableDataFile, error: String(error.message || error) };
  }
});
ipcMain.on('data:write-now', (_event, data) => {
  try { writePortableDataSync(data, false); } catch (error) { console.error('ARIMA sync save failed:', error); }
});
ipcMain.handle('data:backup-now', () => {
  try {
    backupPortableData(true);
    return { ok: true, path: portableBackupDir };
  } catch (error) {
    return { ok: false, error: String(error.message || error) };
  }
});
ipcMain.handle('data:reset', () => {
  try {
    ensurePortableDataDirs();
    if (fs.existsSync(portableDataFile)) backupPortableData(true);
    if (fs.existsSync(portableDataFile)) fs.unlinkSync(portableDataFile);
    return { ok: true, path: portableDataFile };
  } catch (error) {
    return { ok: false, error: String(error.message || error) };
  }
});
ipcMain.handle('data:info', () => ({ dataFile: portableDataFile, backupDir: portableBackupDir }));
ipcMain.handle('data:open-folder', async () => { ensurePortableDataDirs(); const error = await shell.openPath(portableDataDir); return { ok: !error, error }; });

ipcMain.on('timer:open', (_event, state) => {
  latestTimerState = state && typeof state === 'object' ? state : latestTimerState;
  const win = createTimerWindow();
  if (win.isMinimized()) win.restore();
  win.showInactive();
  win.setAlwaysOnTop(true, 'floating');
  broadcastTimerState();
  broadcastTimerVisibility();
});

ipcMain.on('timer:update', (_event, state) => {
  if (state && typeof state === 'object') latestTimerState = state;
  broadcastTimerState();
});

ipcMain.on('timer:request-state', broadcastTimerState);
ipcMain.on('timer:request-visibility', broadcastTimerVisibility);

ipcMain.on('timer:toggle', () => {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('timer:command', 'toggle');
  }
});

ipcMain.on('planner:toggle', () => {
  if (!mainWindow || mainWindow.isDestroyed()) {
    createWindow();
    return;
  }
  if (mainWindow.isVisible()) {
    mainWindow.hide();
  } else {
    mainWindow.show();
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.focus();
  }
  broadcastTimerState();
});

ipcMain.on('timer:close-overlay', () => {
  showReminderOverlay();
});

function configureAutoUpdates() {
  if (!app.isPackaged || process.platform !== 'win32') return;
  autoUpdater.autoDownload = true;
  autoUpdater.autoInstallOnAppQuit = true;
  autoUpdater.on('error', (error) => console.error('ARIMA updater error:', error));
  autoUpdater.on('update-downloaded', async (info) => {
    const options = { type: 'info', title: 'ARIMA PROTOCOL', message: `Версия ${info.version} загружена`, detail: 'Установить обновление сейчас? Программа перезапустится.', buttons: ['Установить сейчас', 'Позже'], defaultId: 0, cancelId: 1 };
    try {
      const result = mainWindow && !mainWindow.isDestroyed() ? await dialog.showMessageBox(mainWindow, options) : await dialog.showMessageBox(options);
      if (result.response === 0) autoUpdater.quitAndInstall();
    } catch (error) { console.error('ARIMA update prompt failed:', error); }
  });
  setTimeout(() => autoUpdater.checkForUpdatesAndNotify().catch((error) => console.error('ARIMA update check failed:', error)), 12000);
}

app.whenReady().then(() => {
  configureWindowsAutostart();
  configureAutoUpdates();
  createWindow();
  app.on('activate', () => {
    if (!mainWindow || mainWindow.isDestroyed()) createWindow();
    else {
      mainWindow.show();
      mainWindow.focus();
    }
  });
});

app.on('before-quit', () => {
  isQuitting = true;
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});


