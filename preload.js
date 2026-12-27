const { contextBridge, ipcRenderer, webFrame } = require('electron');
let nested = true;
try { nested = window.self !== window.top; } catch (e) { nested = true; }
if (nested) {
	let accept = false;
	try { accept = /[?&]gear=/.test(String(window.location.search || '')); } catch (e) { }
	const patch =
		'try{' +
		'window.alert=function(){};' +
		'window.confirm=function(){return ' + (accept ? 'true' : 'false') + ';};' +
		'window.prompt=function(){return null;};' +
		'window.showModalDialog=function(){return null;};' +
		'}catch(e){}';
	const run = () => { try { webFrame.executeJavaScript(patch, true); } catch (e) { } };
	run();
	try {
		window.addEventListener('DOMContentLoaded', run, true);
		window.addEventListener('load', run, true);
	} catch (e) { }
	return;
}
const safeInvoke = (channel, ...args) =>
	ipcRenderer.invoke(channel, ...args).catch(err => ({
		success: false,
		error: String((err && err.message) || err || 'IPC failed')
	}));
const applyUiScale = (factor) => {
	const f = Math.min(2, Math.max(0.5, Number(factor) || 1));
	try { webFrame.setZoomFactor(f); } catch (e) { }
	try { return webFrame.getZoomFactor(); } catch (e) { return f; }
};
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
	// OFFICIAL MOJANG SKIN - name/uuid -> session server -> texture PNG (data URL)
	mojangSkin: (payload) => safeInvoke('wynncraft:mojang-skin', payload),
	// MAP MODULE
	mapTerritories: () => safeInvoke('wynncraft:map-territories'),
	mapPlayers: () => safeInvoke('wynncraft:map-players'),
	mapMarkers: () => safeInvoke('wynncraft:map-markers'),
	mapEvents: () => safeInvoke('wynncraft:map-events'),
	mapPresence: (opts) => safeInvoke('wynncraft:map-presence', opts),
	mapLocate: (name) => safeInvoke('wynncraft:map-locate', name),
	// Wynncraft access-token login
	authStatus: () => ipcRenderer.invoke('wynncraft:auth-status'),
	authSetToken: (token) => ipcRenderer.invoke('wynncraft:auth-set-token', token),
	authLogout: () => ipcRenderer.invoke('wynncraft:auth-logout'),
	authVerify: () => ipcRenderer.invoke('wynncraft:auth-verify'),
	// UI SCALE (whole-app zoom, works at every resolution / aspect ratio)
	setUiScale: (factor) => applyUiScale(factor),
	getUiScale: () => { try { return webFrame.getZoomFactor(); } catch (e) { return 1; } },
});