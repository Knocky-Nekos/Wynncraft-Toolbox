import { app, shell, dialog } from 'electron';
import fs from 'fs/promises';
import path from 'path';

const CONFIG_FILE = 'config.json';
const META_FILE = 'meta.json';
const PROFILES_DIR = 'profiles';
const BUILDS_DIR = 'builds';

const DB_FILES = {
    items: 'items.json',
    ingredients: 'ingredients.json',
    recipes: 'recipes.json',
    sets: 'sets.json',
    atree: 'atree.json',
    aspects: 'aspects.json',
    majid: 'majid.json',
    wb_items: 'wb_items.json',
    wb_tomes: 'wb_tomes.json',
    wb_consts: 'wb_consts.json',
    wb_version: 'wb_version.json',
    wb_ingreds: 'wb_ingreds.json',
    wb_recipes: 'wb_recipes.json'
};

const WB_REPO = 'wynnbuilder/wynnbuilder.github.io';
const WB_API_DATA_DIR = `https://api.github.com/repos/${WB_REPO}/contents/data`;
const WB_LIVE_DATA = 'https://wynnbuilder.github.io/data';
const WB_RAW_DATA = `https://raw.githubusercontent.com/${WB_REPO}/master/data`;

const VERSIONED_FILES = ['atree.json', 'aspects.json', 'majid.json'];

function getDefaultDataDir() { return path.join(app.getPath('userData'), 'wynn_data'); }
function getConfigPath() { return path.join(app.getPath('userData'), CONFIG_FILE); }

export async function getDataDir() {
    try {
        const configRaw = await fs.readFile(getConfigPath(), 'utf-8');
        const config = JSON.parse(configRaw);
        if (config.customDataPath) {
            await fs.mkdir(config.customDataPath, { recursive: true });
            return config.customDataPath;
        }
    } catch (err) {}
    const defaultDir = getDefaultDataDir();
    await fs.mkdir(defaultDir, { recursive: true });
    return defaultDir;
}

async function ensureDataDir() { return await getDataDir(); }

async function updateConfig(updates) {
    const configPath = getConfigPath();
    let config = {};
    try { config = JSON.parse(await fs.readFile(configPath, 'utf-8')); } catch (e) {}
    await fs.writeFile(configPath, JSON.stringify({ ...config, ...updates }), 'utf-8');
}

async function copyRecursive(src, dest) {
    await fs.mkdir(dest, { recursive: true });
    const entries = await fs.readdir(src, { withFileTypes: true });
    for (const entry of entries) {
        const srcPath = path.join(src, entry.name);
        const destPath = path.join(dest, entry.name);
        if (entry.isDirectory()) await copyRecursive(srcPath, destPath);
        else await fs.copyFile(srcPath, destPath);
    }
}

// STORAGE PATH MANAGEMENT
export async function getStoragePathInfo() {
    const currentDir = await getDataDir();
    return { success: true, path: currentDir, isCustom: path.resolve(currentDir) !== path.resolve(getDefaultDataDir()) };
}

export async function openStorageFolder() {
    try { await shell.openPath(await getDataDir()); return { success: true }; }
    catch (err) { return { success: false, error: err.message }; }
}

export async function changeStoragePath(browserWindow) {
    try {
        const { canceled, filePaths } = await dialog.showOpenDialog(browserWindow, { properties: ['openDirectory', 'createDirectory'] });
        if (canceled || filePaths.length === 0) return { success: false, canceled: true };
        const newDir = filePaths[0];
        await copyRecursive(await getDataDir(), newDir);
        await updateConfig({ customDataPath: newDir });
        return { success: true, path: newDir };
    } catch (err) { return { success: false, error: err.message }; }
}

export async function resetStoragePath() {
    try {
        await updateConfig({ customDataPath: null });
        return { success: true, path: getDefaultDataDir() };
    } catch (err) { return { success: false, error: err.message }; }
}

// API & DATA ENGINE
export async function getDatabaseStatus() {
    try {
        const metaRaw = await fs.readFile(path.join(await ensureDataDir(), META_FILE), 'utf-8');
        return { success: true, data: JSON.parse(metaRaw) };
    } catch (error) { return { success: true, data: { lastUpdated: null, counts: { items: 0, ingredients: 0, recipes: 0, sets: 0, atree: false } } }; }
}

const compareVersions = (a, b) => {
    const pa = String(a).split('.').map(n => parseInt(n, 10) || 0);
    const pb = String(b).split('.').map(n => parseInt(n, 10) || 0);
    const len = Math.max(pa.length, pb.length);
    for (let i = 0; i < len; i++) {
        const da = pa[i] || 0;
        const db = pb[i] || 0;
        if (da !== db) return da - db;
    }
    return 0;
};

async function fetchJson(url, headers) {
    const res = await fetch(url, { headers });
    if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
    return await res.json();
}

// Returns the LATEST version AND its index inside Wynnbuilder's version list
// (the index is what the Wynnbuilder URL format expects in its header).
async function resolveLatestWbVersion(headers) {
    try {
        const listing = await fetchJson(WB_API_DATA_DIR, { ...headers, Accept: 'application/vnd.github+json' });
        const versions = (Array.isArray(listing) ? listing : [])
            .filter(e => e && e.type === 'dir' && /^\d+(.\d+)+$/.test(e.name))
            .map(e => e.name)
            .sort(compareVersions);
        if (versions.length > 0) {
            return { version: versions[versions.length - 1], index: versions.length - 1 };
        }
    } catch (e) {
        console.error('WynnBuilder version resolution failed:', e.message);
    }
    return null;
}

async function fetchVersionedWbFile(file, version, headers) {
    const urls = [
        `${WB_LIVE_DATA}/${version}/${file}`,
        `${WB_RAW_DATA}/${version}/${file}`
    ];
    let lastErr = null;
    for (const url of urls) {
        try {
            return await fetchJson(url, headers);
        } catch (e) { lastErr = e; }
    }
    throw lastErr || new Error(`Failed to fetch ${file}`);
}

async function fetchVersionedWbText(file, version, headers) {
    const urls = [
        `${WB_LIVE_DATA}/${version}/${file}`,
        `${WB_RAW_DATA}/${version}/${file}`
    ];
    let lastErr = null;
    for (const url of urls) {
        try {
            const res = await fetch(url, { headers });
            if (res.ok) return await res.text();
            lastErr = new Error(`HTTP ${res.status} for ${url}`);
        } catch (e) { lastErr = e; }
    }
    throw lastErr || new Error(`Failed to fetch ${file}`);
}

export async function fetchAndSaveDatabases() {
    try {
        const dir = await ensureDataDir();
        const headers = { 'User-Agent': 'Wynncraft Toolbox / 1.0', 'Accept': 'application/json' };

        // 1. Fetch Wynncraft APIs (always live/latest)
        const itemsRes = await fetch('https://api.wynncraft.com/v3/item/database?fullResult', { headers });
        if (!itemsRes.ok) throw new Error(`Item API Endpoint Failed: ${itemsRes.status} ${itemsRes.statusText}`);
        const rawMasterData = await itemsRes.json();

        let rawRecipeData = {};
        try {
            const recipesRes = await fetch('https://api.wynncraft.com/v3/item/recipe/database?fullResult', { headers });
            if (recipesRes.ok) rawRecipeData = await recipesRes.json();
        } catch (e) {}

        // 2. Fetch Wynnbuilder Sets data (live baseline = always current)
        let rawSetsData = {};
        try {
            const compressData = await fetchJson(`${WB_LIVE_DATA}/baseline/compressed/compress.json`, headers);
            rawSetsData = compressData.sets || {};
        } catch (e) {
            const compressData = await fetchJson(`${WB_RAW_DATA}/baseline/compressed/compress.json`, headers);
            rawSetsData = compressData.sets || {};
        }

        // 3. Resolve the LATEST Wynnbuilder data version (NO old fallbacks anymore)
        const resolved = await resolveLatestWbVersion(headers);
        if (!resolved) throw new Error('Could not resolve the latest Wynnbuilder data version. Check your internet connection and try again.');
        const usedVersion = resolved.version;
        const wbVersionIndex = resolved.index;

        const [rawAtreeData, rawAspectsData, rawMajidData] = await Promise.all(
            VERSIONED_FILES.map(f => fetchVersionedWbFile(f, usedVersion, headers))
        );

        // 4. Process Data
        const items = {};
        const ingredients = {};
        for (const [key, val] of Object.entries(rawMasterData)) {
            if (val.type && val.type.toLowerCase() === 'ingredient') {
                ingredients[key] = val;
            } else {
                items[key] = val;
            }
        }

        const setReverseMap = {};
        for (const [setName, setDef] of Object.entries(rawSetsData)) {
            if (setDef && Array.isArray(setDef.items)) {
                for (const itemName of setDef.items) {
                    if (!setReverseMap[itemName]) setReverseMap[itemName] = [];
                    setReverseMap[itemName].push(setName);
                }
            }
        }
        for (const item of Object.values(items)) {
            if (item && item.displayName) {
                const setNames = setReverseMap[item.displayName];
                if (setNames && setNames.length > 0) {
                    if (!item.sets || !Array.isArray(item.sets)) item.sets = [];
                    for (const sn of setNames) {
                        if (!item.sets.includes(sn)) item.sets.push(sn);
                    }
                }
            }
        }

        const counts = {
            items: Object.keys(items).length,
            ingredients: Object.keys(ingredients).length,
            recipes: Array.isArray(rawRecipeData) ? rawRecipeData.length : Object.keys(rawRecipeData).length,
            sets: Object.keys(rawSetsData).length,
            atree: Object.keys(rawAtreeData || {}).length > 0
        };

        // 5. Save locally
        await fs.writeFile(path.join(dir, DB_FILES.items), JSON.stringify(items));
        await fs.writeFile(path.join(dir, DB_FILES.ingredients), JSON.stringify(ingredients));
        await fs.writeFile(path.join(dir, DB_FILES.recipes), JSON.stringify(rawRecipeData));
        await fs.writeFile(path.join(dir, DB_FILES.sets), JSON.stringify(rawSetsData));
        await fs.writeFile(path.join(dir, DB_FILES.atree), JSON.stringify(rawAtreeData));
        await fs.writeFile(path.join(dir, DB_FILES.aspects), JSON.stringify(rawAspectsData));
        await fs.writeFile(path.join(dir, DB_FILES.majid), JSON.stringify(rawMajidData));

        // 6. Fetch Wynnbuilder ID maps from the LATEST version only
        const wbItemsText = await fetchVersionedWbText('items.json', usedVersion, headers);
        await fs.writeFile(path.join(dir, DB_FILES.wb_items), wbItemsText);

        const wbTomesText = await fetchVersionedWbText('tomes.json', usedVersion, headers);
        await fs.writeFile(path.join(dir, DB_FILES.wb_tomes), wbTomesText);

        // NEW: ingredient + recipe ID maps (needed to decode/encode crafting links)
        const wbIngsText = await fetchVersionedWbText('ingreds.json', usedVersion, headers);
        await fs.writeFile(path.join(dir, DB_FILES.wb_ingreds), wbIngsText);

        const wbRecipesText = await fetchVersionedWbText('recipes.json', usedVersion, headers);
        await fs.writeFile(path.join(dir, DB_FILES.wb_recipes), wbRecipesText);

        try {
            const wbConstsText = await fetchVersionedWbText('encoding_consts.json', usedVersion, headers);
            await fs.writeFile(path.join(dir, DB_FILES.wb_consts), wbConstsText);
        } catch (e) { console.error('encoding_consts.json not fetched:', e.message); }

        // 7. Save the resolved latest version + its URL index (used by the exporter)
        await fs.writeFile(path.join(dir, DB_FILES.wb_version), JSON.stringify({ version: usedVersion, index: wbVersionIndex }));

        const meta = {
            lastUpdated: new Date().toISOString(),
            counts,
            dataVersion: usedVersion,
            wbVersionIndex
        };
        await fs.writeFile(path.join(dir, META_FILE), JSON.stringify(meta));
        return { success: true, data: meta };
    } catch (error) { return { success: false, error: error.message }; }
}

export async function loadDatabasesIntoMemory() {
    try {
        const dir = await ensureDataDir();
        const loadFile = async (filename) => {
            try { return JSON.parse(await fs.readFile(path.join(dir, filename), 'utf-8')); }
            catch (e) { return null; }
        };
        return {
            success: true,
            data: {
                items: await loadFile(DB_FILES.items) || {},
                ingredients: await loadFile(DB_FILES.ingredients) || {},
                recipes: await loadFile(DB_FILES.recipes) || {},
                sets: await loadFile(DB_FILES.sets) || {},
                atree: await loadFile(DB_FILES.atree) || {},
                aspects: await loadFile(DB_FILES.aspects) || {},
                majid: await loadFile(DB_FILES.majid) || {},
                wb_items: await loadFile(DB_FILES.wb_items) || null,
                wb_tomes: await loadFile(DB_FILES.wb_tomes) || null,
                wb_consts: await loadFile(DB_FILES.wb_consts) || null,
                wb_version: await loadFile(DB_FILES.wb_version) || null,
                wb_ingreds: await loadFile(DB_FILES.wb_ingreds) || null,
                wb_recipes: await loadFile(DB_FILES.wb_recipes) || null
            }
        };
    } catch (error) { return { success: false, error: error.message }; }
}

export async function exportDbFile(fileKey) {
    try {
        const dir = await ensureDataDir();
        const filename = DB_FILES[fileKey];
        if (!filename) return { success: false, error: 'Unknown database file: ' + fileKey };
        const data = await fs.readFile(path.join(dir, filename), 'utf-8');
        return { success: true, data, filename };
    } catch (error) { return { success: false, error: error.message }; }
}

export async function importDbFile(fileKey, dataObj) {
    try {
        const dir = await ensureDataDir();
        const filename = DB_FILES[fileKey];
        if (!filename) return { success: false, error: 'Unknown database file: ' + fileKey };
        await fs.writeFile(path.join(dir, filename), JSON.stringify(dataObj));
        return { success: true };
    } catch (error) { return { success: false, error: error.message }; }
}

export async function getDbFileList() {
    try {
        const dir = await ensureDataDir();
        const result = [];
        for (const [key, filename] of Object.entries(DB_FILES)) {
            let size = 0;
            let exists = false;
            try {
                const stat = await fs.stat(path.join(dir, filename));
                size = stat.size;
                exists = true;
            } catch (e) {}
            let count = 0;
            if (exists) {
                try {
                    const data = JSON.parse(await fs.readFile(path.join(dir, filename), 'utf-8'));
                    if (Array.isArray(data)) count = data.length;
                    else if (typeof data === 'object') count = Object.keys(data).length;
                } catch (e) {}
            }
            result.push({ key, filename, exists, size, count });
        }
        return { success: true, data: result };
    } catch (error) { return { success: false, error: error.message }; }
}

export async function exportDatabase() {
    try {
        const res = await loadDatabasesIntoMemory();
        return { success: true, data: JSON.stringify(res.data) };
    } catch (error) { return { success: false, error: "No database found to export." }; }
}

export async function importDatabase(dataObj) {
    try {
        const dir = await ensureDataDir();
        const counts = { items: 0, ingredients: 0, recipes: 0, sets: 0, atree: false };
        if (dataObj.items) {
            counts.items = Array.isArray(dataObj.items) ? dataObj.items.length : Object.keys(dataObj.items).length;
            await fs.writeFile(path.join(dir, DB_FILES.items), JSON.stringify(dataObj.items));
        }
        if (dataObj.ingredients) {
            counts.ingredients = Array.isArray(dataObj.ingredients) ? dataObj.ingredients.length : Object.keys(dataObj.ingredients).length;
            await fs.writeFile(path.join(dir, DB_FILES.ingredients), JSON.stringify(dataObj.ingredients));
        }
        if (dataObj.recipes) {
            counts.recipes = Array.isArray(dataObj.recipes) ? dataObj.recipes.length : Object.keys(dataObj.recipes).length;
            await fs.writeFile(path.join(dir, DB_FILES.recipes), JSON.stringify(dataObj.recipes));
        }
        if (dataObj.sets) {
            counts.sets = Object.keys(dataObj.sets).length;
            await fs.writeFile(path.join(dir, DB_FILES.sets), JSON.stringify(dataObj.sets));
        }
        if (dataObj.atree) {
            counts.atree = Object.keys(dataObj.atree).length > 0;
            await fs.writeFile(path.join(dir, DB_FILES.atree), JSON.stringify(dataObj.atree));
        }
        if (dataObj.aspects) await fs.writeFile(path.join(dir, DB_FILES.aspects), JSON.stringify(dataObj.aspects));
        if (dataObj.majid) await fs.writeFile(path.join(dir, DB_FILES.majid), JSON.stringify(dataObj.majid));

        const meta = { lastUpdated: new Date().toISOString(), counts };
        await fs.writeFile(path.join(dir, META_FILE), JSON.stringify(meta));
        return { success: true, data: meta };
    } catch (error) { return { success: false, error: error.message }; }
}

export async function loadProfiles() {
    try {
        const dir = await ensureDataDir();
        const profilesPath = path.join(dir, PROFILES_DIR);
        await fs.mkdir(profilesPath, { recursive: true });
        const files = await fs.readdir(profilesPath);
        const players = [];
        for (const file of files) {
            if (file.endsWith('.wtp')) {
                try { players.push(JSON.parse(await fs.readFile(path.join(profilesPath, file), 'utf-8'))); } catch (e) {}
            }
        }
        let activePlayerId = 'p1';
        try { activePlayerId = JSON.parse(await fs.readFile(getConfigPath(), 'utf-8')).activePlayerId || 'p1'; } catch (e) {}
        if (players.length === 0) return { success: true, data: null };
        return { success: true, data: { players, activePlayerId } };
    } catch (error) { return { success: true, data: null }; }
}

export async function saveProfiles(data) {
    try {
        const dir = await ensureDataDir();
        const profilesPath = path.join(dir, PROFILES_DIR);
        await fs.mkdir(profilesPath, { recursive: true });
        const { players, activePlayerId } = data;
        const validFiles = new Set();
        for (const player of players) {
            const fileName = `${player.name.replace(/[^a-z0-9]/gi, '_').replace(/_+/g, '_')}_${player.id}.wtp`;
            validFiles.add(fileName);
            await fs.writeFile(path.join(profilesPath, fileName), JSON.stringify(player, null, 2));
        }
        const existingFiles = await fs.readdir(profilesPath);
        for (const file of existingFiles) {
            if (file.endsWith('.wtp') && !validFiles.has(file)) await fs.unlink(path.join(profilesPath, file));
        }
        await updateConfig({ activePlayerId });
        return { success: true };
    } catch (error) { return { success: false, error: error.message }; }
}

export async function loadSavedBuilds() {
    try {
        const dir = await ensureDataDir();
        const buildsPath = path.join(dir, BUILDS_DIR);
        await fs.mkdir(buildsPath, { recursive: true });
        const files = await fs.readdir(buildsPath);
        const builds = [];
        for (const file of files) {
            if (file.endsWith('.wtnb')) {
                try { builds.push(JSON.parse(await fs.readFile(path.join(buildsPath, file), 'utf-8'))); } catch (e) {}
            }
        }
        return { success: true, data: builds };
    } catch (error) { return { success: true, data: null }; }
}

export async function saveBuildFile(buildData) {
    try {
        const dir = await ensureDataDir();
        const buildsPath = path.join(dir, BUILDS_DIR);
        await fs.mkdir(buildsPath, { recursive: true });
        const fileName = `${(buildData.name || 'build').replace(/[^a-z0-9]/gi, '_').replace(/_+/g, '_')}_${buildData.id}.wtnb`;
        await fs.writeFile(path.join(buildsPath, fileName), JSON.stringify(buildData, null, 2));
        return { success: true };
    } catch (error) { return { success: false, error: error.message }; }
}

export async function deleteBuildFile(buildId, buildName) {
    try {
        const dir = await ensureDataDir();
        const buildsPath = path.join(dir, BUILDS_DIR);
        const fileName = `${(buildName || 'build').replace(/[^a-z0-9]/gi, '_').replace(/_+/g, '_')}_${buildId}.wtnb`;
        try { await fs.unlink(path.join(buildsPath, fileName)); } catch (e) {}
        return { success: true };
    } catch (error) { return { success: false, error: error.message }; }
}

export async function saveBuildToCustomPath(buildData) {
    try {
        const { canceled, filePaths } = await dialog.showSaveDialog({
            title: 'Save Build',
            defaultPath: `${(buildData.name || 'build').replace(/[^a-z0-9]/gi, '_')}.wtnb`,
            filters: [{ name: 'Wynncraft Build', extensions: ['wtnb'] }]
        });
        if (canceled || !filePaths || filePaths.length === 0) return { success: false, canceled: true };
        await fs.writeFile(filePaths[0], JSON.stringify(buildData, null, 2));
        return { success: true, path: filePaths[0] };
    } catch (error) { return { success: false, error: error.message }; }
}