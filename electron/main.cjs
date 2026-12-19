const { app, BrowserWindow, shell, nativeTheme } = require('electron');
const path = require('path');

// Consistent QUADRA identity and dedicated Windows AppData directory
app.setName('QUADRA');
if (process.platform === 'win32') {
  app.setAppUserModelId('com.quadra.numerical');
}

const quadraDataDir = path.join(app.getPath('appData'), 'QUADRA');
app.setPath('userData', quadraDataDir);

// Prevent multiple conflicting instances
const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
  process.exit(0);
}

let mainWindow = null;

function createWindow() {
  const isDev = process.env.ELECTRON_DEV === 'true';

  mainWindow = new BrowserWindow({
    title: 'QUADRA',
    width: 1360,
    height: 860,
    minWidth: 1024,
    minHeight: 680,
    show: false,
    autoHideMenuBar: true,
    backgroundColor: nativeTheme.shouldUseDarkColors ? '#0B0E17' : '#F8FAFC',
    icon: path.join(__dirname, 'icon.png'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false,
    },
  });

  // Hide default menu bar cleanly on Windows
  mainWindow.setMenuBarVisibility(false);

  // Smooth reveal once rendered (avoids white flash on startup)
  mainWindow.once('ready-to-show', () => {
    if (mainWindow) mainWindow.show();
  });

  // Open external http/https links in the user's system browser
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('http://') || url.startsWith('https://')) {
      shell.openExternal(url);
    }
    return { action: 'deny' };
  });

  mainWindow.webContents.on('will-navigate', (event, url) => {
    const isLocalFile = url.startsWith('file://');
    const isLocalDev = isDev && url.startsWith('http://localhost:3000');
    if (!isLocalFile && !isLocalDev) {
      event.preventDefault();
      if (url.startsWith('http://') || url.startsWith('https://')) {
        shell.openExternal(url);
      }
    }
  });

  if (isDev) {
    mainWindow.loadURL('http://localhost:3000');
  } else {
    mainWindow.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
  }

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

app.on('second-instance', () => {
  if (mainWindow) {
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.focus();
  }
});

app.whenReady().then(() => {
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
