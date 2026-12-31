const { app, BrowserWindow, shell, ipcMain, Menu } = require('electron');
const path = require('path');
const fs = require('fs');

const APP_NAME = 'Photo 4x6 Print';
const APP_ID = 'com.photo4x6print.app';
const LIVE_APP_URL =
  process.env.ELECTRON_START_URL || 'https://heroic-meringue-5c8f93.netlify.app/';
const MAX_OFFLINE_MS = 15 * 24 * 60 * 60 * 1000;

let LIVE_ORIGIN = '';
try {
  LIVE_ORIGIN = new URL(LIVE_APP_URL).origin;
} catch {
  LIVE_ORIGIN = 'https://heroic-meringue-5c8f93.netlify.app';
}

// Hosts permitted to open auth popups inside Electron (Firebase Google Sign-In)
const AUTH_POPUP_HOSTS = [
  'accounts.google.com',
  'concrete-medley-t1w5c.firebaseapp.com',
];

function getOfflinePassFile() {
  return path.join(app.getPath('userData'), 'offline-pass.json');
}

function writeOfflineProPass(pass) {
  const filePath = getOfflinePassFile();
  try {
    if (!pass || typeof pass !== 'object' || pass.active !== true) {
      if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
      return { ok: true, active: false };
    }
    const expiresAtMs = Number(pass.expiresAtMs);
    const verifiedAtMs = Number(pass.verifiedAtMs) || Date.now();
    if (!Number.isFinite(expiresAtMs) || expiresAtMs <= Date.now()) {
      if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
      return { ok: true, active: false };
    }
    const safePass = {
      active: true,
      uid: String(pass.uid || '').slice(0, 128),
      email: String(pass.email || '').slice(0, 254),
      planName: String(pass.planName || 'Pro').slice(0, 80),
      expiresAtMs,
      verifiedAtMs,
    };
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    fs.writeFileSync(filePath, JSON.stringify(safePass), 'utf8');
    return { ok: true, active: true };
  } catch {
    return { ok: false, active: false };
  }
}

function hasValidOfflineProPass() {
  const filePath = getOfflinePassFile();
  try {
    if (!fs.existsSync(filePath)) return false;
    const raw = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    if (!raw || raw.active !== true) return false;
    const now = Date.now();
    const expiresAtMs = Number(raw.expiresAtMs);
    const verifiedAtMs = Number(raw.verifiedAtMs);
    if (!Number.isFinite(expiresAtMs) || !Number.isFinite(verifiedAtMs)) {
      return false;
    }
    if (expiresAtMs <= now) return false;
    if (verifiedAtMs > now + 5 * 60 * 1000) return false;
    if (now - verifiedAtMs > MAX_OFFLINE_MS) return false;
    return true;
  } catch {
    return false;
  }
}

function isAllowedExternalUrl(rawUrl) {
  try {
    const parsed = new URL(rawUrl);
    return ['https:', 'http:', 'mailto:'].includes(parsed.protocol);
  } catch {
    return false;
  }
}

function isAuthPopupUrl(rawUrl) {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    return (
      AUTH_POPUP_HOSTS.includes(host) ||
      host.endsWith('.firebaseapp.com') ||
      host === 'apis.google.com' ||
      host === 'ssl.gstatic.com'
    );
  } catch {
    return false;
  }
}

function isAllowedInAppNavigation(rawUrl) {
  try {
    if (rawUrl.startsWith('file://')) return true;
    const parsed = new URL(rawUrl);
    if (parsed.origin === LIVE_ORIGIN) return true;
    return isAuthPopupUrl(rawUrl);
  } catch {
    return false;
  }
}

// Set Windows Application User Model ID for proper taskbar grouping
if (process.platform === 'win32') {
  app.setAppUserModelId(APP_ID);
}

app.setName(APP_NAME);

let mainWindow = null;
let loadedFallback = false;

function resolveIconPath() {
  const candidates = [
    path.join(__dirname, '..', 'build', 'icon.ico'),
    path.join(__dirname, '..', 'build', 'icon.png'),
    path.join(__dirname, '..', 'public', 'icon.svg'),
  ];
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) {
      return candidate;
    }
  }
  return undefined;
}

function createMainWindow() {
  loadedFallback = false;

  mainWindow = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 960,
    minHeight: 640,
    title: APP_NAME,
    backgroundColor: '#f1f5f9',
    show: false,
    autoHideMenuBar: true,
    icon: resolveIconPath(),
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false,
      devTools: !app.isPackaged,
    },
  });

  Menu.setApplicationMenu(null);
  mainWindow.setMenuBarVisibility(false);

  mainWindow.once('ready-to-show', () => {
    if (mainWindow) {
      mainWindow.show();
      mainWindow.focus();
    }
  });

  // Allow Firebase Google Sign-In popups; route Adsterra ad clicks & external links to default OS browser
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (isAuthPopupUrl(url)) {
      return {
        action: 'allow',
        overrideBrowserWindowOptions: {
          width: 500,
          height: 660,
          autoHideMenuBar: true,
          webPreferences: {
            contextIsolation: true,
            nodeIntegration: false,
            sandbox: true,
          },
        },
      };
    }

    if (isAllowedExternalUrl(url)) {
      shell.openExternal(url);
    }
    return { action: 'deny' };
  });

  // Prevent ads or external sites from hijacking the main desktop window
  mainWindow.webContents.on('will-navigate', (event, navigationUrl) => {
    if (!isAllowedInAppNavigation(navigationUrl)) {
      event.preventDefault();
      if (isAllowedExternalUrl(navigationUrl)) {
        shell.openExternal(navigationUrl);
      }
    }
  });

  // Offline handling: ONLY active Pro subscribers can open the local studio offline;
  // Free / expired users see the dedicated offline gate page requiring internet.
  mainWindow.webContents.on('did-fail-load', (_event, errorCode, _errorDesc, _validatedURL, isMainFrame) => {
    if (!isMainFrame || errorCode === -3 || loadedFallback) return;
    loadedFallback = true;

    const prodIndex = path.join(__dirname, '..', 'dist', 'index.html');
    const offlineGate = path.join(__dirname, 'offline.html');

    if (hasValidOfflineProPass() && fs.existsSync(prodIndex)) {
      mainWindow.loadFile(prodIndex);
    } else if (fs.existsSync(offlineGate)) {
      mainWindow.loadFile(offlineGate);
    }
  });

  // Load live Netlify HTTPS app so Adsterra banner ads & Firebase Auth run directly inside the .exe
  mainWindow.loadURL(LIVE_APP_URL);

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

const gotSingleInstanceLock = app.requestSingleInstanceLock();

if (!gotSingleInstanceLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });

  app.whenReady().then(() => {
    ipcMain.handle('portfolio:open-external', async (_event, targetUrl) => {
      if (typeof targetUrl === 'string' && isAllowedExternalUrl(targetUrl)) {
        await shell.openExternal(targetUrl);
        return { ok: true };
      }
      return { ok: false, error: 'Unsupported URL protocol' };
    });

    ipcMain.handle('portfolio:get-runtime-info', () => ({
      appName: app.getName(),
      appVersion: app.getVersion(),
      platform: process.platform,
      arch: process.arch,
      electronVersion: process.versions.electron,
      chromeVersion: process.versions.chrome,
      nodeVersion: process.versions.node,
      isPackaged: app.isPackaged,
      liveAppUrl: LIVE_APP_URL,
      offlineProAllowed: hasValidOfflineProPass(),
    }));

    ipcMain.handle('app:set-offline-pro-pass', (_event, pass) => {
      return writeOfflineProPass(pass);
    });

    ipcMain.handle('app:retry-online', () => {
      if (mainWindow) {
        loadedFallback = false;
        mainWindow.loadURL(LIVE_APP_URL);
      }
      return { ok: true };
    });

    createMainWindow();

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) {
        createMainWindow();
      }
    });
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
      app.quit();
    }
  });
}
