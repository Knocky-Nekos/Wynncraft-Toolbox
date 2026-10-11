import { app, BrowserWindow, ipcMain } from "electron";
import path from "path";
import { fileURLToPath } from "url";
import serve from "electron-serve";
import {
	fetchAndSaveDatabases,
	getDatabaseStatus,
	loadDatabasesIntoMemory,
	loadProfiles,
	saveProfiles,
	exportDatabase,
	importDatabase,
	getStoragePathInfo,
	openStorageFolder,
	changeStoragePath,
	resetStoragePath,
	exportDbFile,
	importDbFile,
	getDbFileList,
	loadSavedBuilds,
	saveBuildFile,
	deleteBuildFile,
	saveBuildToCustomPath,
} from "./src/backend/updater.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const isDev = !app.isPackaged;
const appServe = app.isPackaged ? serve({ directory: path.join(__dirname, "dist") }) : null;

let mainWindow;

const createWindow = () => {
	mainWindow = new BrowserWindow({
		width: 1280,
		height: 800,
		minWidth: 900,
		minHeight: 600,
		title: "Wynncraft Toolbox",
		autoHideMenuBar: true,
		webPreferences: {
			nodeIntegration: false,
			contextIsolation: true,
			preload: path.join(__dirname, "preload.js"),
		},
	});

	if (isDev) {
		mainWindow.loadURL("http://localhost:5173");
		mainWindow.webContents.openDevTools();
	} else {
		appServe(mainWindow).then(() => {
			mainWindow.loadURL("app://-");
		});
	}

	mainWindow.on("closed", () => {
		mainWindow = null;
	});
};

ipcMain.handle("wynncraft:get-db-status", async () => await getDatabaseStatus());
ipcMain.handle("wynncraft:update-databases", async () => await fetchAndSaveDatabases());
ipcMain.handle("wynncraft:load-databases", async () => await loadDatabasesIntoMemory());

ipcMain.handle("wynncraft:export-db", async () => await exportDatabase());
ipcMain.handle("wynncraft:import-db", async (event, data) => await importDatabase(data));

// Per-file DB management
ipcMain.handle("wynncraft:export-db-file", async (event, fileKey) => await exportDbFile(fileKey));
ipcMain.handle("wynncraft:import-db-file", async (event, fileKey, dataObj) => await importDbFile(fileKey, dataObj));
ipcMain.handle("wynncraft:get-db-file-list", async () => await getDbFileList());

ipcMain.handle("wynncraft:load-profiles", async () => await loadProfiles());
ipcMain.handle("wynncraft:save-profiles", async (event, data) => await saveProfiles(data));

ipcMain.handle("wynncraft:get-storage-path-info", async () => await getStoragePathInfo());
ipcMain.handle("wynncraft:open-storage-folder", async () => await openStorageFolder());
ipcMain.handle("wynncraft:change-storage-path", async () => await changeStoragePath(mainWindow));
ipcMain.handle("wynncraft:reset-storage-path", async () => await resetStoragePath());

// Saved builds
ipcMain.handle("wynncraft:load-saved-builds", async () => await loadSavedBuilds());
ipcMain.handle("wynncraft:save-build-file", async (event, buildData) => await saveBuildFile(buildData));
ipcMain.handle("wynncraft:delete-build-file", async (event, buildId, buildName) => await deleteBuildFile(buildId, buildName));
ipcMain.handle("wynncraft:save-build-to-custom-path", async (event, buildData) => await saveBuildToCustomPath(buildData));

app.on("ready", createWindow);
app.on("window-all-closed", () => {
	if (process.platform !== "darwin") app.quit();
});
app.on("activate", () => {
	if (mainWindow === null) createWindow();
});
