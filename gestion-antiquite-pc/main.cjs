const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const net = require('node:net');
const http = require('node:http');
const { pathToFileURL } = require('node:url');
const { app, BrowserWindow, Menu, dialog, ipcMain, session, shell } = require('electron');

const APP_DISPLAY_NAME = 'gestion antiquite PC';
app.setName(APP_DISPLAY_NAME);

// Ephemeral per-launch secret shared only with the local embedded backend
const DESKTOP_APP_SECRET = crypto.randomBytes(32).toString('hex');

let mainWindow = null;
let localBaseUrl = '';

function findFreePort() {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.unref();
    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const address = server.address();
      const port = typeof address === 'object' && address ? address.port : 3000;
      server.close(() => resolve(port));
    });
  });
}

function waitForServer(url, timeoutMs = 15000) {
  const deadline = Date.now() + timeoutMs;
  return new Promise((resolve, reject) => {
    const ping = () => {
      const req = http.get(
        url,
        {
          headers: {
            'X-Desktop-Secret': DESKTOP_APP_SECRET,
          },
        },
        (res) => {
          res.resume();
          if (res.statusCode && res.statusCode < 500) {
            resolve();
          } else if (Date.now() < deadline) {
            setTimeout(ping, 120);
          } else {
            reject(new Error(`Server responded with status ${res.statusCode}`));
          }
        }
      );
      req.on('error', () => {
        if (Date.now() < deadline) {
          setTimeout(ping, 120);
        } else {
          reject(new Error('Local backend server did not start in time'));
        }
      });
    };
    ping();
  });
}

function getAppRoot() {
  if (app.isPackaged) {
    const unpacked = path.join(process.resourcesPath, 'app.asar.unpacked', 'app');
    if (fs.existsSync(unpacked)) {
      return unpacked;
    }
  }
  return path.join(__dirname, 'app');
}

function isAllowedExternalUrl(rawUrl) {
  try {
    const parsed = new URL(rawUrl);
    return (
      parsed.protocol === 'https:' ||
      parsed.protocol === 'http:' ||
      parsed.protocol === 'whatsapp:'
    );
  } catch {
    return false;
  }
}

function isAllowedMetaOAuthPopup(rawUrl, frameName) {
  if (frameName !== 'meta_oauth_popup') return false;
  try {
    const parsed = new URL(rawUrl);
    return (
      parsed.protocol === 'https:' &&
      parsed.hostname === 'www.facebook.com' &&
      /^\/v\d+\.\d+\/dialog\/oauth\/?$/i.test(parsed.pathname)
    );
  } catch {
    return false;
  }
}

function configureApplicationMenu() {
  if (process.platform === 'darwin') {
    const macMenu = Menu.buildFromTemplate([
      {
        label: APP_DISPLAY_NAME,
        submenu: [
          { role: 'about', label: `À propos de ${APP_DISPLAY_NAME}` },
          { type: 'separator' },
          { role: 'hide', label: 'Masquer' },
          { role: 'hideOthers', label: 'Masquer les autres' },
          { role: 'unhide', label: 'Tout afficher' },
          { type: 'separator' },
          { role: 'quit', label: 'Quitter' },
        ],
      },
      {
        label: 'Édition',
        submenu: [
          { role: 'undo', label: 'Annuler' },
          { role: 'redo', label: 'Rétablir' },
          { type: 'separator' },
          { role: 'cut', label: 'Couper' },
          { role: 'copy', label: 'Copier' },
          { role: 'paste', label: 'Coller' },
          { role: 'selectAll', label: 'Tout sélectionner' },
        ],
      },
      {
        label: 'Fenêtre',
        submenu: [
          { role: 'minimize', label: 'Réduire' },
          { role: 'zoom', label: 'Agrandir' },
          { role: 'close', label: 'Fermer' },
        ],
      },
    ]);
    Menu.setApplicationMenu(macMenu);
  } else {
    Menu.setApplicationMenu(null);
  }
}

function configureSessionSecurity(baseUrl) {
  const baseOrigin = new URL(baseUrl).origin;
  const localPort = new URL(baseUrl).port;
  const allowedPermissions = new Set([
    'media',
    'mediaKeySystem',
    'clipboard-read',
    'clipboard-sanitized-write',
  ]);

  // Inject ephemeral local IPC secret ONLY on requests targeting the embedded local server
  session.defaultSession.webRequest.onBeforeSendHeaders(
    {
      urls: [`http://127.0.0.1:${localPort}/*`, `http://localhost:${localPort}/*`],
    },
    (details, callback) => {
      try {
        const parsed = new URL(details.url);
        if (parsed.origin === baseOrigin) {
          callback({
            requestHeaders: {
              ...details.requestHeaders,
              'X-Desktop-Secret': DESKTOP_APP_SECRET,
            },
          });
          return;
        }
      } catch {
        // fall through without modifying headers
      }
      callback({ requestHeaders: details.requestHeaders });
    }
  );

  session.defaultSession.setPermissionCheckHandler((_webContents, permission, requestingOrigin) => {
    return requestingOrigin === baseOrigin && allowedPermissions.has(permission);
  });

  session.defaultSession.setPermissionRequestHandler(
    (webContents, permission, callback, details) => {
      const origin =
        (details && details.requestingUrl ? (() => { try { return new URL(details.requestingUrl).origin; } catch { return ''; } })() : '') ||
        (() => { try { return new URL(webContents.getURL()).origin; } catch { return ''; } })();
      callback(origin === baseOrigin && allowedPermissions.has(permission));
    }
  );
}

async function startLocalBackend() {
  const port = await findFreePort();
  const dataDir = path.join(app.getPath('userData'), 'data');
  fs.mkdirSync(dataDir, { recursive: true, mode: 0o700 });
  try {
    fs.chmodSync(dataDir, 0o700);
  } catch {
    // Ignore chmod error on filesystems that do not enforce POSIX mode bits
  }

  const appRoot = getAppRoot();
  const serverMjs = path.join(__dirname, 'app', 'server.mjs');
  if (!fs.existsSync(serverMjs)) {
    throw new Error(`Bundled backend missing at ${serverMjs}`);
  }

  process.env.NODE_ENV = 'production';
  process.env.HOST = '127.0.0.1';
  process.env.PORT = String(port);
  process.env.DATA_DIR = dataDir;
  process.env.APP_ROOT = appRoot;
  process.env.APP_URL = `http://127.0.0.1:${port}`;
  process.env.DESKTOP_APP_SECRET = DESKTOP_APP_SECRET;

  await import(pathToFileURL(serverMjs).href);
  await waitForServer(`http://127.0.0.1:${port}/api/settings`);
  return `http://127.0.0.1:${port}`;
}

function createMainWindow(baseUrl) {
  const baseOrigin = new URL(baseUrl).origin;
  const iconPath = path.join(__dirname, 'resources', 'icon.png');
  mainWindow = new BrowserWindow({
    title: APP_DISPLAY_NAME,
    width: 1280,
    height: 840,
    minWidth: 960,
    minHeight: 640,
    show: false,
    autoHideMenuBar: process.platform !== 'darwin',
    icon: fs.existsSync(iconPath) ? iconPath : undefined,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
      allowRunningInsecureContent: false,
      experimentalFeatures: false,
      devTools: !app.isPackaged,
      navigateOnDragDrop: false,
    },
  });

  mainWindow.once('ready-to-show', () => {
    mainWindow?.show();
  });

  mainWindow.webContents.on('will-attach-webview', (event) => {
    event.preventDefault();
  });

  mainWindow.webContents.on('will-navigate', (event, targetUrl) => {
    try {
      const parsed = new URL(targetUrl);
      if (parsed.origin === baseOrigin) return;
    } catch {
      // block malformed URLs
    }
    event.preventDefault();
  });

  mainWindow.webContents.setWindowOpenHandler(({ url, frameName }) => {
    try {
      const parsed = new URL(url);
      if (parsed.origin === baseOrigin || parsed.protocol === 'blob:') {
        return {
          action: 'allow',
          overrideBrowserWindowOptions: {
            webPreferences: {
              contextIsolation: true,
              nodeIntegration: false,
              sandbox: true,
              webSecurity: true,
              allowRunningInsecureContent: false,
            },
          },
        };
      }
      if (isAllowedMetaOAuthPopup(url, frameName)) {
        return {
          action: 'allow',
          overrideBrowserWindowOptions: {
            width: 600,
            height: 720,
            autoHideMenuBar: true,
            webPreferences: {
              contextIsolation: true,
              nodeIntegration: false,
              sandbox: true,
              webSecurity: true,
              allowRunningInsecureContent: false,
            },
          },
        };
      }
      if (isAllowedExternalUrl(url)) {
        void shell.openExternal(url);
      }
    } catch {
      // ignore invalid URLs
    }
    return { action: 'deny' };
  });

  mainWindow.webContents.on('did-create-window', (childWindow) => {
    childWindow.webContents.on('will-attach-webview', (event) => {
      event.preventDefault();
    });
    childWindow.webContents.on('will-navigate', (event, targetUrl) => {
      try {
        const parsed = new URL(targetUrl);
        if (parsed.origin === baseOrigin) return;
        if (
          parsed.protocol === 'https:' &&
          (parsed.hostname === 'www.facebook.com' || parsed.hostname.endsWith('.facebook.com'))
        ) {
          return;
        }
      } catch {
        // block invalid URLs
      }
      event.preventDefault();
    });
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  void mainWindow.loadURL(baseUrl);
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

  app.whenReady().then(async () => {
    configureApplicationMenu();

    ipcMain.handle('select-backup-folder', async () => {
      const result = await dialog.showOpenDialog(mainWindow || undefined, {
        properties: ['openDirectory', 'createDirectory'],
      });
      if (result.canceled || !Array.isArray(result.filePaths) || !result.filePaths[0]) {
        return null;
      }
      return result.filePaths[0];
    });

    ipcMain.handle('save-backup-to-folder', async (_event, payload) => {
      try {
        const folderPath = typeof payload?.folderPath === 'string' ? payload.folderPath.trim() : '';
        const rawFilename = typeof payload?.filename === 'string' ? payload.filename : '';
        const base64Data = typeof payload?.base64Data === 'string' ? payload.base64Data : '';
        if (!folderPath || !rawFilename || !base64Data) {
          return { ok: false, error: 'INVALID_PARAMS' };
        }
        const resolvedFolder = path.resolve(folderPath);
        if (!fs.existsSync(resolvedFolder) || !fs.statSync(resolvedFolder).isDirectory()) {
          return { ok: false, error: 'FOLDER_NOT_FOUND' };
        }
        const safeName = path.basename(rawFilename).replace(/[<>:"/\\|?*\x00-\x1f]/g, '_');
        if (!safeName || safeName === '.' || safeName === '..') {
          return { ok: false, error: 'INVALID_FILENAME' };
        }
        const targetPath = path.resolve(resolvedFolder, safeName);
        if (!targetPath.startsWith(resolvedFolder + path.sep)) {
          return { ok: false, error: 'INVALID_TARGET_PATH' };
        }
        const buffer = Buffer.from(base64Data, 'base64');
        fs.writeFileSync(targetPath, buffer);
        return { ok: true, filePath: targetPath };
      } catch (err) {
        return { ok: false, error: err instanceof Error ? err.message : 'WRITE_FAILED' };
      }
    });

    ipcMain.handle('get-app-version', () => app.getVersion());

    ipcMain.handle('open-external-url', async (_event, rawUrl) => {
      try {
        const candidate = typeof rawUrl === 'string' ? rawUrl.trim() : '';
        if (!candidate) return { ok: false, error: 'INVALID_URL' };
        const parsed = new URL(candidate);
        if (parsed.protocol !== 'https:') {
          return { ok: false, error: 'UNSUPPORTED_PROTOCOL' };
        }
        await shell.openExternal(parsed.toString());
        return { ok: true };
      } catch (err) {
        return { ok: false, error: err instanceof Error ? err.message : 'OPEN_FAILED' };
      }
    });

    try {
      localBaseUrl = await startLocalBackend();
      configureSessionSecurity(localBaseUrl);
      createMainWindow(localBaseUrl);
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      dialog.showErrorBox(APP_DISPLAY_NAME, `Impossible de démarrer le serveur local :\n${message}`);
      app.quit();
    }
  });

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0 && localBaseUrl) {
      createMainWindow(localBaseUrl);
    }
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
      app.quit();
    }
  });
}
