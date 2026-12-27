import { app, BrowserWindow, ipcMain, protocol, net, shell } from 'electron';
import path from 'path';
import os from "os";
import fs from 'fs';
import { fileURLToPath, pathToFileURL } from 'url';
import {
  fetchAndSaveDatabases, getDatabaseStatus, loadDatabasesIntoMemory,
  loadProfiles, saveProfiles, exportDatabase, importDatabase,
  getStoragePathInfo, openStorageFolder, changeStoragePath, resetStoragePath,
  exportDbFile, importDbFile, getDbFileList, checkForUpdates,
  loadSavedBuilds, saveBuildFile, deleteBuildFile, saveBuildToCustomPath,
  getEngineDir
} from './src/backend/updater.js';
import {
  createFullBackup, inspectFullBackup, applyFullBackup, cancelRestore, getBackupScope
} from './src/backend/backup.js';
import {
  fetchPlayerData, fetchGuildData,
  fetchTerritoryList, fetchPlayerLocations, fetchMapMarkers, fetchWorldEvents,
  fetchMapPresence, fetchPlayerLocation
} from './src/backend/wynncraftApi.js';
import { getAuthStatus, setToken, clearToken, verifySession } from './src/backend/wynncraftAuth.js';
import { fetchMojangSkin } from './src/backend/mojangSkin.js';
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const isDev = !app.isPackaged;
// Windows toasts / taskbar grouping show the AppUserModelID when no shortcut
// registration resolves it. Use the friendly product name so notifications
// read "Wynncraft Toolbox" instead of "electron.app.Electron".
app.setName('Wynncraft Toolbox');
if (process.platform === 'win32') app.setAppUserModelId('Wynncraft Toolbox');
protocol.registerSchemesAsPrivileged([
  { scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true, corsEnabled: true } }
]);
function writeEnginePathHint() {
  if (app.isPackaged) return;
  try {
    fs.writeFileSync(path.join(__dirname, '.wb-engine-path.json'),
      JSON.stringify({ userData: app.getPath('userData') }, null, 2));
  } catch (e) { }
}
function safeJoin(root, rel) {
  const resolved = path.normalize(path.join(root, rel));
  const rootNorm = path.normalize(root + path.sep);
  if (resolved !== path.normalize(root) && !resolved.startsWith(rootNorm)) return null;
  return resolved;
}
function normalizeUrlPath(p) { return p.replace(/\/{2,}/g, '/'); }
function resolveEngineFile(engineRoot, urlPath) {
  let rel = urlPath.replace(/^\/+/, '');
  if (rel.startsWith('wb/')) rel = rel.slice(3);
  const parts = rel.split('/');
  const candidates = [rel, ...parts.slice(1).map((_, i) => parts.slice(i + 2).join('/'))];
  for (const c of candidates) {
    if (!c) continue;
    const f = safeJoin(engineRoot, c);
    if (f && fs.existsSync(f) && fs.statSync(f).isFile()) return f;
  }
  return null;
}
const ENGINE_PREFIXES = ['wb/', 'data/', 'thirdparty/', 'js/', 'css/', 'media/'];
let mainWindow = null;
let splashWindow = null;
let splashClosed = false;
let mainReady = false;
const DEV_ORIGIN = 'http://localhost:5173';
function isInternalUrl(url) {
  return url.startsWith('app://') || url.startsWith(DEV_ORIGIN) ||
    /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?\//i.test(url) ||
    url.startsWith('about:') || url.startsWith('data:') || url.startsWith('blob:');
}
app.on('web-contents-created', (_event, contents) => {
  contents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//i.test(url)) { try { shell.openExternal(url); } catch (e) { } }
    return { action: 'deny' };
  });
  contents.on('will-frame-navigate', (details) => {
    try {
      const url = String(details.url || '');
      if (isInternalUrl(url)) return;
      if (/^https?:\/\//i.test(url)) {
        details.preventDefault();
        if (details.isMainFrame) { try { shell.openExternal(url); } catch (e) { } }
      }
    } catch (e) { }
  });
  contents.on('will-prevent-unload', (event) => { event.preventDefault(); });
});
function blockDevtoolsShortcuts(webContents) {
  webContents.on('before-input-event', (event, input) => {
    if (input.type !== 'keyDown') return;
    const key = String(input.key || '').toLowerCase();
    const ctrl = input.control || input.meta;
    const shift = input.shift;
    const alt = input.alt;
    if (key === 'f12') { event.preventDefault(); return; }
    if (ctrl && shift && (key === 'i' || key === 'j' || key === 'c')) { event.preventDefault(); return; }
    if (ctrl && alt && (key === 'i' || key === 'j' || key === 'c')) { event.preventDefault(); return; }
    if (ctrl && !shift && key === 'u') { event.preventDefault(); }
  });
}

function setSplash(pct, label) {
  if (!splashWindow || splashWindow.isDestroyed()) return;
  const p = Number(pct) || 0;
  const l = String(label || '').replace(/\\/g, '\\\\').replace(/'/g, "\\'");
  splashWindow.webContents.executeJavaScript(`window.__splash && window.__splash(${p}, '${l}');`, true).catch(() => { });
}

function closeSplash() {
  if (splashClosed) return;
  splashClosed = true;
  if (splashWindow && !splashWindow.isDestroyed()) splashWindow.close();
  splashWindow = null;
}

function revealMain() {
  if (mainReady) return;
  mainReady = true;
  setSplash(100, 'Ready');
  setTimeout(() => {
    closeSplash();
    if (mainWindow && !mainWindow.isDestroyed()) { mainWindow.show(); mainWindow.focus(); }
  }, 220);
}

function createSplash() {
  splashWindow = new BrowserWindow({
    width: 480, height: 330, frame: false, resizable: false, movable: true,
    show: false, alwaysOnTop: true, skipTaskbar: true, backgroundColor: '#080b14',
    webPreferences: { nodeIntegration: false, contextIsolation: true, devTools: false }
  });
  splashWindow.once('ready-to-show', () => { if (!splashClosed) splashWindow.show(); });
  if (isDev) splashWindow.loadURL('http://localhost:5173/splash.html');
  else splashWindow.loadURL('app://-/splash.html');
  setSplash(6, 'Starting up…');
}

const createWindow = () => {
  mainWindow = new BrowserWindow({
    width: 1280, height: 800, minWidth: 900, minHeight: 600,
    title: 'Wynncraft Toolbox', autoHideMenuBar: true, show: false, backgroundColor: '#020617',
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      // REQUIRED: lets preload.js run inside the hidden engine iframes too, so
      // their alert/confirm/prompt are replaced BEFORE the engine's own scripts
      // execute. Without this the old-link "update this build?" box is a real
      // OS modal and the calculator can never recover.
      nodeIntegrationInSubFrames: true,
      preload: path.join(__dirname, 'preload.js'),
      devTools: isDev
    },
  });
  // There is also Darwin for macOS
  if (os.type() == "Linux") {
    mainWindow.setIcon(path.join(__dirname, "public/icon.png"));
  } else if (os.type() == "Windows_NT") {
    mainWindow.setIcon(path.join(__dirname, "public/icon.ico"));
  }

  blockDevtoolsShortcuts(mainWindow.webContents);

  const failsafe = setTimeout(() => revealMain(), 30000);
  mainWindow.once('closed', () => { clearTimeout(failsafe); mainWindow = null; });

  if (isDev) { mainWindow.loadURL('http://localhost:5173'); mainWindow.webContents.openDevTools(); }
  else { mainWindow.loadURL('app://-/'); }
};

app.whenReady().then(() => {
  writeEnginePathHint();

  protocol.handle('app', async (request) => {
    const u = new URL(request.url);
    let pathname = normalizeUrlPath(decodeURIComponent(u.pathname));
    if (pathname === '/' || pathname === '') pathname = '/index.html';
    const clean = pathname.replace(/^\/+/, '');

    if (ENGINE_PREFIXES.some(p => clean.startsWith(p))) {
      const engineDir = await getEngineDir();
      const file = resolveEngineFile(engineDir, clean);
      if (!file) return new Response('Engine file missing: ' + pathname, { status: 404 });
      if (!path.extname(file)) {
        const data = await fs.promises.readFile(file);
        return new Response(data, { headers: { 'Content-Type': 'text/javascript' } });
      }
      return net.fetch(pathToFileURL(file).toString());
    }

    const file = safeJoin(path.join(__dirname, 'dist'), clean);
    if (!file || !fs.existsSync(file)) return new Response('Not found: ' + pathname, { status: 404 });
    return net.fetch(pathToFileURL(file).toString());
  });

  createSplash();
  createWindow();
});
// IPC
ipcMain.handle('wynncraft:splash-progress', (e, pct, label) => { setSplash(pct, label); return true; });
ipcMain.handle('wynncraft:app-ready', () => { revealMain(); return true; });
ipcMain.handle('wynncraft:restart-app', () => { app.relaunch(); app.exit(0); return true; });
ipcMain.handle('wynncraft:get-db-status', async () => await getDatabaseStatus());
ipcMain.handle('wynncraft:check-updates', async () => await checkForUpdates());
ipcMain.handle('wynncraft:update-databases', async () => { const r = await fetchAndSaveDatabases(); writeEnginePathHint(); return r; });
ipcMain.handle('wynncraft:load-databases', async () => await loadDatabasesIntoMemory());
ipcMain.handle('wynncraft:export-db', async () => await exportDatabase());
ipcMain.handle('wynncraft:import-db', async (event, data) => await importDatabase(data));
ipcMain.handle('wynncraft:export-db-file', async (event, fileKey) => await exportDbFile(fileKey));
ipcMain.handle('wynncraft:import-db-file', async (event, fileKey, dataObj) => await importDbFile(fileKey, dataObj));
ipcMain.handle('wynncraft:get-db-file-list', async () => await getDbFileList());
ipcMain.handle('wynncraft:backup-scope', async () => await getBackupScope());
ipcMain.handle('wynncraft:backup-create', async () => await createFullBackup(mainWindow));
ipcMain.handle('wynncraft:backup-inspect', async () => await inspectFullBackup(mainWindow));
ipcMain.handle('wynncraft:backup-apply', async () => await applyFullBackup());
ipcMain.handle('wynncraft:backup-cancel', () => cancelRestore());
ipcMain.handle('wynncraft:load-profiles', async () => await loadProfiles());
ipcMain.handle('wynncraft:save-profiles', async (event, data) => await saveProfiles(data));
ipcMain.handle('wynncraft:get-storage-path-info', async () => await getStoragePathInfo());
ipcMain.handle('wynncraft:open-storage-folder', async () => await openStorageFolder());
ipcMain.handle('wynncraft:change-storage-path', async () => { const r = await changeStoragePath(mainWindow); writeEnginePathHint(); return r; });
ipcMain.handle('wynncraft:reset-storage-path', async () => { const r = await resetStoragePath(); writeEnginePathHint(); return r; });
ipcMain.handle('wynncraft:load-saved-builds', async () => await loadSavedBuilds());
ipcMain.handle('wynncraft:save-build-file', async (event, buildData) => await saveBuildFile(buildData));
ipcMain.handle('wynncraft:delete-build-file', async (event, buildId, buildName) => await deleteBuildFile(buildId, buildName));
ipcMain.handle('wynncraft:save-build-to-custom-path', async (event, buildData) => await saveBuildToCustomPath(buildData));
ipcMain.handle('wynncraft:fetch-player', async (event, username) => await fetchPlayerData(username));
ipcMain.handle('wynncraft:fetch-guild', async (event, guildName) => await fetchGuildData(guildName));
// OFFICIAL MOJANG SKIN (main process - Mojang's API has no CORS headers)
ipcMain.handle('wynncraft:mojang-skin', async (event, payload) => await fetchMojangSkin(payload || {}));
// MAP MODULE
ipcMain.handle('wynncraft:map-territories', async () => await fetchTerritoryList());
ipcMain.handle('wynncraft:map-players', async () => await fetchPlayerLocations());
ipcMain.handle('wynncraft:map-markers', async () => await fetchMapMarkers());
ipcMain.handle('wynncraft:map-events', async () => await fetchWorldEvents());
ipcMain.handle('wynncraft:map-presence', async (event, opts) => {
  try {
    if (typeof fetchMapPresence === 'function') return await fetchMapPresence(opts || {});
  } catch (e) { return { success: false, error: e?.message || 'Presence failed.' }; }
  return { success: false, error: 'Presence route unavailable.' };
});
ipcMain.handle('wynncraft:map-locate', async (event, name) => {
  try {
    if (typeof fetchPlayerLocation === 'function') return await fetchPlayerLocation(name);
  } catch (e) { return { success: false, error: e?.message || 'Locate failed.' }; }
  return { success: false, error: 'Locate route unavailable.' };
});
// Wynncraft access-token login
ipcMain.handle('wynncraft:auth-status', async () => await getAuthStatus());
ipcMain.handle('wynncraft:auth-set-token', async (event, token) => await setToken(token));
ipcMain.handle('wynncraft:auth-logout', async () => await clearToken());
ipcMain.handle('wynncraft:auth-verify', async () => await verifySession());
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
app.on('activate', () => { if (mainWindow === null) createWindow(); });