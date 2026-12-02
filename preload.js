// preload.js
const { contextBridge, ipcRenderer, webFrame } = require('electron');

// ---------------------------------------------------------------------------
// SUBFRAMES (the hidden Wynnbuilder / WynnCrafter engines)
//
// This runs at document-start, BEFORE any engine script. With contextIsolation
// the preload lives in its own world, so webFrame.executeJavaScript is used to
// patch the PAGE world - that is the one the engine actually calls.
//
// Without this, an old build link makes the engine call window.confirm() while
// it is still loading. Electron renders that as a blocking white OS message
// box, the engine stalls mid-decode and the calculator can never recover.
//
// ?gear=  -> gear-only conversion: ACCEPT the migration so the gear loads.
//            The caller then throws the tree / tomes / aspects away.
// anything else -> DECLINE. The live engine must never migrate anything.
//
// window.open is left to the main process, which opens real links in the user's
// default browser as usual - only the in-page dialogs are neutralised here.
// ---------------------------------------------------------------------------
let nested = true;
try { nested = window.self !== window.top; } catch (e) { nested = true; }

if (nested) {
  let accept = false;
  try { accept = /[?&]gear=/.test(String(window.location.search || '')); } catch (e) {}

  const patch =
    'try{' +
    'window.alert=function(){};' +
    'window.confirm=function(){return ' + (accept ? 'true' : 'false') + ';};' +
    'window.prompt=function(){return null;};' +
    'window.showModalDialog=function(){return null;};' +
    '}catch(e){}';

  const run = () => { try { webFrame.executeJavaScript(patch, true); } catch (e) {} };
  run();
  try {
    window.addEventListener('DOMContentLoaded', run, true);
    window.addEventListener('load', run, true);
  } catch (e) {}

  // No toolbox API is ever exposed inside an engine frame.
  return;
}

contextBridge.exposeInMainWorld('wynnApi', {
  splashProgress: (pct, label) => ipcRenderer.invoke('wynncraft:splash-progress', pct, label),
  appReady: () => ipcRenderer.invoke('wynncraft:app-ready'),
  restartApp: () => ipcRenderer.invoke('wynncraft:restart-app'),
  updateDatabases: () => ipcRenderer.invoke('wynncraft:update-databases'),
  checkForUpdates: () => ipcRenderer.invoke('wynncraft:check-updates'),
  getDbStatus: () => ipcRenderer.invoke('wynncraft:get-db-status'),
  loadDatabases: () => ipcRenderer.invoke('wynncraft:load-databases'),
  exportDatabase: () => ipcRenderer.invoke('wynncraft:export-db'),
  importDatabase: (data) => ipcRenderer.invoke('wynncraft:import-db', data),
  exportDbFile: (fileKey) => ipcRenderer.invoke('wynncraft:export-db-file', fileKey),
  importDbFile: (fileKey, dataObj) => ipcRenderer.invoke('wynncraft:import-db-file', fileKey, dataObj),
  getDbFileList: () => ipcRenderer.invoke('wynncraft:get-db-file-list'),
  backupScope: () => ipcRenderer.invoke('wynncraft:backup-scope'),
  backupCreate: () => ipcRenderer.invoke('wynncraft:backup-create'),
  backupInspect: () => ipcRenderer.invoke('wynncraft:backup-inspect'),
  backupApply: () => ipcRenderer.invoke('wynncraft:backup-apply'),
  backupCancel: () => ipcRenderer.invoke('wynncraft:backup-cancel'),
  loadProfiles: () => ipcRenderer.invoke('wynncraft:load-profiles'),
  saveProfiles: (data) => ipcRenderer.invoke('wynncraft:save-profiles', data),
  getStoragePathInfo: () => ipcRenderer.invoke('wynncraft:get-storage-path-info'),
  openStorageFolder: () => ipcRenderer.invoke('wynncraft:open-storage-folder'),
  changeStoragePath: () => ipcRenderer.invoke('wynncraft:change-storage-path'),
  resetStoragePath: () => ipcRenderer.invoke('wynncraft:reset-storage-path'),
  loadSavedBuilds: () => ipcRenderer.invoke('wynncraft:load-saved-builds'),
  saveBuildFile: (buildData) => ipcRenderer.invoke('wynncraft:save-build-file', buildData),
  deleteBuildFile: (buildId, buildName) => ipcRenderer.invoke('wynncraft:delete-build-file', buildId, buildName),
  saveBuildToCustomPath: (buildData) => ipcRenderer.invoke('wynncraft:save-build-to-custom-path', buildData),
  fetchPlayer: (username) => ipcRenderer.invoke('wynncraft:fetch-player', username),
  fetchGuild: (guildName) => ipcRenderer.invoke('wynncraft:fetch-guild', guildName),

  // Wynncraft access-token login
  authStatus: () => ipcRenderer.invoke('wynncraft:auth-status'),
  authSetToken: (token) => ipcRenderer.invoke('wynncraft:auth-set-token', token),
  authLogout: () => ipcRenderer.invoke('wynncraft:auth-logout'),
  authVerify: () => ipcRenderer.invoke('wynncraft:auth-verify'),
});