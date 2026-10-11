const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('wynnApi', {
  updateDatabases: () => ipcRenderer.invoke('wynncraft:update-databases'),
  getDbStatus: () => ipcRenderer.invoke('wynncraft:get-db-status'),
  loadDatabases: () => ipcRenderer.invoke('wynncraft:load-databases'),

  exportDatabase: () => ipcRenderer.invoke('wynncraft:export-db'),
  importDatabase: (data) => ipcRenderer.invoke('wynncraft:import-db', data),

  // Per-file DB management
  exportDbFile: (fileKey) => ipcRenderer.invoke('wynncraft:export-db-file', fileKey),
  importDbFile: (fileKey, dataObj) => ipcRenderer.invoke('wynncraft:import-db-file', fileKey, dataObj),
  getDbFileList: () => ipcRenderer.invoke('wynncraft:get-db-file-list'),

  loadProfiles: () => ipcRenderer.invoke('wynncraft:load-profiles'),
  saveProfiles: (data) => ipcRenderer.invoke('wynncraft:save-profiles', data),

  getStoragePathInfo: () => ipcRenderer.invoke('wynncraft:get-storage-path-info'),
  openStorageFolder: () => ipcRenderer.invoke('wynncraft:open-storage-folder'),
  changeStoragePath: () => ipcRenderer.invoke('wynncraft:change-storage-path'),
  resetStoragePath: () => ipcRenderer.invoke('wynncraft:reset-storage-path'),

  // Saved builds
  loadSavedBuilds: () => ipcRenderer.invoke('wynncraft:load-saved-builds'),
  saveBuildFile: (buildData) => ipcRenderer.invoke('wynncraft:save-build-file', buildData),
  deleteBuildFile: (buildId, buildName) => ipcRenderer.invoke('wynncraft:delete-build-file', buildId, buildName),
  saveBuildToCustomPath: (buildData) => ipcRenderer.invoke('wynncraft:save-build-to-custom-path', buildData),
});