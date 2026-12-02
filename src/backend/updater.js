// src/backend/updater.js
import { app, shell, dialog } from 'electron';
import fs from 'fs/promises';
import path from 'path';
import { authHeaders, invalidateSession } from './wynncraftAuth.js';

const CONFIG_FILE = 'config.json';
const META_FILE = 'meta.json';
const PROFILES_DIR = 'profiles';
const BUILDS_DIR = 'builds';
const DB_FILES = {
  items: 'items.json', ingredients: 'ingredients.json', recipes: 'recipes.json',
  sets: 'sets.json', atree: 'atree.json', aspects: 'aspects.json', majid: 'majid.json',
  wb_ingreds: 'wb_ingreds.json', wb_recipes: 'wb_recipes.json'
};
const OBSOLETE_FILES = ['wb_items.json', 'wb_tomes.json', 'wb_consts.json', 'wb_version.json'];
const WB_REPO = 'wynnbuilder/wynnbuilder.github.io';
const WB_API = `https://api.github.com/repos/${WB_REPO}`;
const WB_RAW = (ref, p) => `https://raw.githubusercontent.com/${WB_REPO}/${ref}/${p}`;
const WB_LIVE = 'https://wynnbuilder.github.io';
const WB_LIVE_DATA = `${WB_LIVE}/data`;
const CRITICAL_VERSIONED = ['majid.json', 'encoding_consts.json', 'atree.json', 'aspects.json', 'items.json', 'tomes.json', 'ingreds.json', 'recipes.json'];
const CRITICAL_STATIC = ['builder/index.html', 'js/load_item.js', 'js/builder/builder.js', 'data/baseline/compressed/compress.json'];
const TREE_ART = ['media/atree/icons.png', 'media/atree/connectors.png'];
const VERSION_DIR_RE = /^data\/\d+(\.\d+)+\//;

function getDefaultDataDir() { return path.join(app.getPath('userData'), 'wynn_data'); }
function getConfigPath() { return path.join(app.getPath('userData'), CONFIG_FILE); }

export async function getDataDir() {
  try {
    const config = JSON.parse(await fs.readFile(getConfigPath(), 'utf-8'));
    if (config.customDataPath) { await fs.mkdir(config.customDataPath, { recursive: true }); return config.customDataPath; }
  } catch (err) {}
  const d = getDefaultDataDir(); await fs.mkdir(d, { recursive: true }); return d;
}
async function ensureDataDir() { return await getDataDir(); }
export async function getEngineDir() { return path.join(await getDataDir(), 'wb_engine'); }

async function updateConfig(updates) {
  let config = {};
  try { config = JSON.parse(await fs.readFile(getConfigPath(), 'utf-8')); } catch (e) {}
  await fs.writeFile(getConfigPath(), JSON.stringify({ ...config, ...updates }), 'utf-8');
}
async function copyRecursive(src, dest) {
  await fs.mkdir(dest, { recursive: true });
  for (const entry of await fs.readdir(src, { withFileTypes: true })) {
    const s = path.join(src, entry.name), d = path.join(dest, entry.name);
    if (entry.isDirectory()) await copyRecursive(s, d); else await fs.copyFile(s, d);
  }
}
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
  try { await updateConfig({ customDataPath: null }); return { success: true, path: getDefaultDataDir() }; }
  catch (err) { return { success: false, error: err.message }; }
}

const compareVersions = (a, b) => {
  const pa = String(a).split('.').map(n => parseInt(n, 10) || 0);
  const pb = String(b).split('.').map(n => parseInt(n, 10) || 0);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const da = pa[i] || 0, db = pb[i] || 0;
    if (da !== db) return da - db;
  }
  return 0;
};

async function fetchWithTimeout(url, headers, ms = 60000) {
  const res = await fetch(url, { headers, signal: AbortSignal.timeout(ms) });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  return res;
}
async function fetchJson(url, headers) { return await (await fetchWithTimeout(url, headers)).json(); }
async function fetchText(url, headers) { return await (await fetchWithTimeout(url, headers)).text(); }
async function fetchBufferRetry(url, headers, tries = 2) {
  let lastErr;
  for (let i = 0; i < tries; i++) {
    try { return Buffer.from(await (await fetchWithTimeout(url, headers)).arrayBuffer()); }
    catch (e) { lastErr = e; }
  }
  throw lastErr;
}
async function ghJson(url, headers) { return await fetchJson(url, { ...headers, Accept: 'application/vnd.github+json' }); }
async function fileExists(p) { try { await fs.access(p); return true; } catch { return false; } }

const API_HEADERS = { 'User-Agent': 'Wynncraft Toolbox / 1.0', Accept: 'application/json' };

// ---------------------------------------------------------------------------
// AUTHENTICATED WYNNCRAFT DOWNLOADS (token only ever sent to api.wynncraft.com)
// ---------------------------------------------------------------------------
async function wynnApiHeaders() {
  try { return { ...API_HEADERS, ...(await authHeaders()) }; }
  catch { return API_HEADERS; }
}
async function fetchWynnJson(url) {
  const headers = await wynnApiHeaders();
  const res = await fetch(url, { headers, signal: AbortSignal.timeout(60000) });
  if (res.status === 401 || res.status === 403) {
    let j = null;
    try { j = await res.json(); } catch { /* no body */ }
    if (res.status === 401 || j?.error === 'InvalidTokenError') {
      try { await invalidateSession('Your access token was rejected during a database update. Paste a new one in Settings & Data.'); } catch {}
      const retry = await fetch(url, { headers: API_HEADERS, signal: AbortSignal.timeout(60000) });
      if (!retry.ok) throw new Error(`HTTP ${retry.status} for ${url}`);
      return retry.json();
    }
  }
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  return res.json();
}

// ---------------------------------------------------------------------------
// REMOTE STATE
// ---------------------------------------------------------------------------
function parseLatestVersion(src) {
  const m = String(src || '').match(/wynn_version_names\s*=\s*\[([\s\S]*?)\]/);
  if (!m) return null;
  const names = [...m[1].matchAll(/'([^']+)'/g)].map(x => x[1]);
  return names.length ? names[names.length - 1] : null;
}
async function resolveRemoteEngineState(headers) {
  let commit = 'master';
  let committedAt = null;
  try {
    const info = await ghJson(`${WB_API}/commits/master`, headers);
    if (info?.sha) commit = info.sha;
    committedAt = info?.commit?.committer?.date || info?.commit?.author?.date || null;
  } catch (e) {}
  let dataVersion = null;
  try { dataVersion = parseLatestVersion(await fetchText(WB_RAW(commit, 'js/load_item.js'), headers)); } catch (e) {}
  if (!dataVersion) {
    try { dataVersion = parseLatestVersion(await fetchText(`${WB_LIVE}/js/load_item.js`, headers)); } catch (e) {}
  }
  if (!dataVersion) throw new Error('Could not read the current Wynnbuilder data version.');
  return { commit, committedAt, dataVersion };
}
async function readLocalMeta() {
  try { return JSON.parse(await fs.readFile(path.join(await ensureDataDir(), META_FILE), 'utf-8')); }
  catch { return null; }
}
async function readSyncInfo() {
  try { return JSON.parse(await fs.readFile(path.join(await getEngineDir(), '_sync.json'), 'utf-8')); }
  catch { return null; }
}
// Every historical data version folder present on disk (retained forever).
async function listLocalVersions(engineDir) {
  try {
    const ents = await fs.readdir(path.join(engineDir, 'data'), { withFileTypes: true });
    return ents.filter(e => e.isDirectory() && /^\d+(\.\d+)+$/.test(e.name)).map(e => e.name).sort(compareVersions);
  } catch { return []; }
}
async function listEngineGaps(engineDir, version) {
  const needed = [...CRITICAL_STATIC, ...TREE_ART, ...CRITICAL_VERSIONED.map(f => `data/${version}/${f}`)];
  const gaps = [];
  for (const rel of needed) if (!(await fileExists(path.join(engineDir, rel)))) gaps.push(rel);
  return gaps;
}
async function repairEngineGaps(engineDir, gaps, headers) {
  const repaired = [];
  for (const rel of gaps) {
    let ok = false;
    for (const url of [`${WB_LIVE}/${rel}`, WB_RAW('master', rel)]) {
      try {
        const buf = await fetchBufferRetry(url, headers, 2);
        if (rel.endsWith('.json')) JSON.parse(buf.toString('utf-8'));
        const out = path.join(engineDir, rel);
        await fs.mkdir(path.dirname(out), { recursive: true });
        await fs.writeFile(out, buf);
        repaired.push(rel); ok = true; break;
      } catch (e) {}
    }
    if (!ok) throw new Error(`Required engine file is unavailable: ${rel}`);
  }
  return repaired;
}
async function syncWynnbuilderEngine(headers) {
  const engineDir = await getEngineDir();
  await fs.mkdir(engineDir, { recursive: true });
  let ref = 'master';
  try { ref = (await ghJson(`${WB_API}/commits/master`, headers)).sha; } catch (e) {}
  if (ref !== 'master') {
    try {
      const prev = JSON.parse(await fs.readFile(path.join(engineDir, '_sync.json'), 'utf-8'));
      if (prev.commit === ref && prev.dataVersion) {
        const gaps = await listEngineGaps(engineDir, prev.dataVersion);
        if (gaps.length === 0) return { ...prev, engineDir, skipped: true, versions: await listLocalVersions(engineDir) };
        console.log('[engine] repairing missing files:', gaps);
        const repaired = await repairEngineGaps(engineDir, gaps, headers);
        const info = { ...prev, repaired, syncedAt: new Date().toISOString(), versions: await listLocalVersions(engineDir) };
        await fs.writeFile(path.join(engineDir, '_sync.json'), JSON.stringify(info, null, 2));
        return { ...info, engineDir };
      }
    } catch (e) {}
  }
  const tree = await ghJson(`${WB_API}/git/trees/${ref}?recursive=1`, headers);
  const all = (tree.tree || []).filter(e => e.type === 'blob').map(e => e.path);
  if (all.length === 0) throw new Error('GitHub returned an empty file list for Wynnbuilder.');
  let latest = null;
  try { latest = parseLatestVersion(await fetchText(WB_RAW(ref, 'js/load_item.js'), headers)); } catch (e) {}
  if (!latest) {
    const vers = all.filter(p => VERSION_DIR_RE.test(p)).map(p => p.split('/')[1]);
    latest = [...new Set(vers)].sort(compareVersions).pop();
  }
  if (!latest) throw new Error('Could not resolve the latest Wynnbuilder data version.');

  // RETENTION: keep EVERY historical data version folder, not just the latest.
  // Old folders are never deleted and missing ones are downloaded, so old
  // builds / links can always be migrated locally later. A few MB per version.
  const retainedVersions = [...new Set(all.filter(p => VERSION_DIR_RE.test(p)).map(p => p.split('/')[1]))].sort(compareVersions);
  const wanted = all.filter(p =>
    p === 'builder/index.html' || p === 'crafter/index.html' ||
    p.startsWith('js/') || p.startsWith('css/') || p.startsWith('thirdparty/') ||
    p.startsWith('media/icons/') ||
    p.startsWith('media/atree/') ||
    p.startsWith('data/baseline/') ||
    VERSION_DIR_RE.test(p) ||
    (p.startsWith('data/') && p.split('/').length === 2 && p.endsWith('.json'))
  );
  console.log(`[engine] syncing ${wanted.length} files @ ${ref} (data ${latest}, retaining ${retainedVersions.length} versions)`);
  for (let i = 0; i < wanted.length; i += 8) {
    await Promise.all(wanted.slice(i, i + 8).map(async p => {
      try {
        const buf = await fetchBufferRetry(WB_RAW(ref, p), headers);
        const out = path.join(engineDir, p);
        await fs.mkdir(path.dirname(out), { recursive: true });
        await fs.writeFile(out, buf);
      } catch (e) { console.log('[engine] failed:', p, e.message); }
    }));
  }
  await fs.writeFile(path.join(engineDir, 'js', 'redirect_fork.js'), '// neutralized for offline embedding\n');
  const gaps = await listEngineGaps(engineDir, latest);
  if (gaps.length) console.log('[engine] repairing gaps from live site:', gaps);
  const repaired = await repairEngineGaps(engineDir, gaps, headers);
  const info = { commit: ref, syncedAt: new Date().toISOString(), dataVersion: latest, files: wanted.length, repaired, versions: retainedVersions };
  await fs.writeFile(path.join(engineDir, '_sync.json'), JSON.stringify(info, null, 2));
  return { ...info, engineDir };
}
async function engineOrLive(engineDir, relPath, liveUrl, headers) {
  try { return JSON.parse(await fs.readFile(path.join(engineDir, relPath), 'utf-8')); }
  catch (e) { return await fetchJson(liveUrl, headers); }
}

export async function getDatabaseStatus() {
  const meta = await readLocalMeta();
  if (meta) {
    if (!meta.engine) {
      const sync = await readSyncInfo();
      if (sync) {
        meta.engine = { version: sync.dataVersion, commit: sync.commit, syncedAt: sync.syncedAt, repaired: sync.repaired || [], versions: sync.versions || [] };
        meta.dataVersion = meta.dataVersion || sync.dataVersion;
      }
    }
    return { success: true, data: meta };
  }
  return {
    success: true,
    data: { lastUpdated: null, counts: { items: 0, ingredients: 0, recipes: 0, sets: 0, atree: false }, engine: null }
  };
}

export async function checkForUpdates() {
  try {
    const meta = await readLocalMeta();
    const sync = await readSyncInfo();
    const engineDir = await getEngineDir();
    const localVersion = meta?.dataVersion || sync?.dataVersion || null;
    const localCommit = meta?.engine?.commit || sync?.commit || null;
    const localSyncedAt = meta?.engine?.syncedAt || sync?.syncedAt || null;
    const remote = await resolveRemoteEngineState(API_HEADERS);
    const enginePresent = await fileExists(path.join(engineDir, 'builder', 'index.html'));
    const gaps = localVersion ? await listEngineGaps(engineDir, localVersion) : [];
    const neverUpdated = !meta?.lastUpdated;
    const dataUpToDate = !!localVersion && compareVersions(localVersion, remote.dataVersion) >= 0;
    const engineUpToDate = !!localCommit && localCommit === remote.commit;
    const complete = enginePresent && gaps.length === 0;
    const upToDate = !neverUpdated && dataUpToDate && engineUpToDate && complete;
    const changes = [];
    if (neverUpdated) changes.push('No database has been downloaded yet.');
    if (!enginePresent) changes.push('The Wynnbuilder engine is not installed.');
    if (gaps.length) changes.push(`${gaps.length} engine file(s) are missing and will be repaired.`);
    if (!neverUpdated && !dataUpToDate) changes.push(`New game data: ${localVersion || 'none'} → ${remote.dataVersion}.`);
    if (!neverUpdated && !engineUpToDate) changes.push('The calculator engine has newer commits.');
    if (upToDate) changes.push('Everything matches the current live version.');
    return {
      success: true,
      data: {
        checkedAt: new Date().toISOString(),
        upToDate, neverUpdated, dataUpToDate, engineUpToDate, complete,
        local: {
          dataVersion: localVersion, commit: localCommit, syncedAt: localSyncedAt,
          lastUpdated: meta?.lastUpdated || null, counts: meta?.counts || null, missingFiles: gaps
        },
        remote, changes
      }
    };
  } catch (error) { return { success: false, error: error.message }; }
}

export async function fetchAndSaveDatabases() {
  try {
    const dir = await ensureDataDir();
    const headers = API_HEADERS;
    const rawMasterData = await fetchWynnJson('https://api.wynncraft.com/v3/item/database?fullResult');
    let rawRecipeData = {};
    try { rawRecipeData = await fetchWynnJson('https://api.wynncraft.com/v3/item/recipe/database?fullResult'); } catch (e) {}
    const engine = await syncWynnbuilderEngine(headers);
    const usedVersion = engine.dataVersion;
    const engineDataRel = path.join('data', usedVersion);
    const rawAtreeData   = await engineOrLive(engine.engineDir, path.join(engineDataRel, 'atree.json'),   `${WB_LIVE_DATA}/${usedVersion}/atree.json`,   headers);
    const rawAspectsData = await engineOrLive(engine.engineDir, path.join(engineDataRel, 'aspects.json'), `${WB_LIVE_DATA}/${usedVersion}/aspects.json`, headers);
    const rawMajidData   = await engineOrLive(engine.engineDir, path.join(engineDataRel, 'majid.json'),   `${WB_LIVE_DATA}/${usedVersion}/majid.json`,   headers);
    const compressData   = await engineOrLive(engine.engineDir, path.join('data', 'baseline', 'compressed', 'compress.json'), `${WB_LIVE_DATA}/baseline/compressed/compress.json`, headers);
    const rawSetsData = compressData.sets || {};
    const wbIngsData    = await engineOrLive(engine.engineDir, path.join(engineDataRel, 'ingreds.json'), `${WB_LIVE_DATA}/${usedVersion}/ingreds.json`, headers);
    const wbRecipesData = await engineOrLive(engine.engineDir, path.join(engineDataRel, 'recipes.json'), `${WB_LIVE_DATA}/${usedVersion}/recipes.json`, headers);

    const items = {}, ingredients = {};
    for (const [key, val] of Object.entries(rawMasterData)) {
      if (val.type && val.type.toLowerCase() === 'ingredient') ingredients[key] = val; else items[key] = val;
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
          for (const sn of setNames) if (!item.sets.includes(sn)) item.sets.push(sn);
        }
      }
    }
    const counts = {
      items: Object.keys(items).length, ingredients: Object.keys(ingredients).length,
      recipes: Array.isArray(rawRecipeData) ? rawRecipeData.length : Object.keys(rawRecipeData).length,
      sets: Object.keys(rawSetsData).length, atree: Object.keys(rawAtreeData || {}).length > 0
    };
    await fs.writeFile(path.join(dir, DB_FILES.items), JSON.stringify(items));
    await fs.writeFile(path.join(dir, DB_FILES.ingredients), JSON.stringify(ingredients));
    await fs.writeFile(path.join(dir, DB_FILES.recipes), JSON.stringify(rawRecipeData));
    await fs.writeFile(path.join(dir, DB_FILES.sets), JSON.stringify(rawSetsData));
    await fs.writeFile(path.join(dir, DB_FILES.atree), JSON.stringify(rawAtreeData));
    await fs.writeFile(path.join(dir, DB_FILES.aspects), JSON.stringify(rawAspectsData));
    await fs.writeFile(path.join(dir, DB_FILES.majid), JSON.stringify(rawMajidData));
    await fs.writeFile(path.join(dir, DB_FILES.wb_ingreds), JSON.stringify(wbIngsData));
    await fs.writeFile(path.join(dir, DB_FILES.wb_recipes), JSON.stringify(wbRecipesData));
    for (const f of OBSOLETE_FILES) { try { await fs.unlink(path.join(dir, f)); } catch (e) {} }
    const meta = {
      lastUpdated: new Date().toISOString(), counts, dataVersion: usedVersion,
      engine: { version: engine.dataVersion, commit: engine.commit, syncedAt: engine.syncedAt, repaired: engine.repaired || [], versions: engine.versions || [] }
    };
    await fs.writeFile(path.join(dir, META_FILE), JSON.stringify(meta));
    return { success: true, data: meta };
  } catch (error) { return { success: false, error: error.message }; }
}

export async function loadDatabasesIntoMemory() {
  try {
    const dir = await ensureDataDir();
    const loadFile = async (filename) => { try { return JSON.parse(await fs.readFile(path.join(dir, filename), 'utf-8')); } catch (e) { return null; } };
    return { success: true, data: {
      items: await loadFile(DB_FILES.items) || {}, ingredients: await loadFile(DB_FILES.ingredients) || {},
      recipes: await loadFile(DB_FILES.recipes) || {}, sets: await loadFile(DB_FILES.sets) || {},
      atree: await loadFile(DB_FILES.atree) || {}, aspects: await loadFile(DB_FILES.aspects) || {},
      majid: await loadFile(DB_FILES.majid) || {}, wb_ingreds: await loadFile(DB_FILES.wb_ingreds) || null,
      wb_recipes: await loadFile(DB_FILES.wb_recipes) || null
    } };
  } catch (error) { return { success: false, error: error.message }; }
}
export async function exportDbFile(fileKey) {
  try {
    const dir = await ensureDataDir(); const filename = DB_FILES[fileKey];
    if (!filename) return { success: false, error: 'Unknown database file: ' + fileKey };
    return { success: true, data: await fs.readFile(path.join(dir, filename), 'utf-8'), filename };
  } catch (error) { return { success: false, error: error.message }; }
}
export async function importDbFile(fileKey, dataObj) {
  try {
    const dir = await ensureDataDir(); const filename = DB_FILES[fileKey];
    if (!filename) return { success: false, error: 'Unknown database file: ' + fileKey };
    await fs.writeFile(path.join(dir, filename), JSON.stringify(dataObj));
    return { success: true };
  } catch (error) { return { success: false, error: error.message }; }
}
export async function getDbFileList() {
  try {
    const dir = await ensureDataDir(); const result = [];
    for (const [key, filename] of Object.entries(DB_FILES)) {
      let size = 0, exists = false, count = 0;
      try { const stat = await fs.stat(path.join(dir, filename)); size = stat.size; exists = true; } catch (e) {}
      if (exists) { try { const data = JSON.parse(await fs.readFile(path.join(dir, filename), 'utf-8')); count = Array.isArray(data) ? data.length : Object.keys(data).length; } catch (e) {} }
      result.push({ key, filename, exists, size, count });
    }
    return { success: true, data: result };
  } catch (error) { return { success: false, error: error.message }; }
}
export async function exportDatabase() {
  try { const res = await loadDatabasesIntoMemory(); return { success: true, data: JSON.stringify(res.data) }; }
  catch (error) { return { success: false, error: 'No database found to export.' }; }
}
export async function importDatabase(dataObj) {
  try {
    const dir = await ensureDataDir();
    const counts = { items: 0, ingredients: 0, recipes: 0, sets: 0, atree: false };
    for (const key of ['items', 'ingredients', 'recipes']) {
      if (dataObj[key]) { counts[key] = Array.isArray(dataObj[key]) ? dataObj[key].length : Object.keys(dataObj[key]).length; await fs.writeFile(path.join(dir, DB_FILES[key]), JSON.stringify(dataObj[key])); }
    }
    if (dataObj.sets) { counts.sets = Object.keys(dataObj.sets).length; await fs.writeFile(path.join(dir, DB_FILES.sets), JSON.stringify(dataObj.sets)); }
    if (dataObj.atree) { counts.atree = Object.keys(dataObj.atree).length > 0; await fs.writeFile(path.join(dir, DB_FILES.atree), JSON.stringify(dataObj.atree)); }
    if (dataObj.aspects) await fs.writeFile(path.join(dir, DB_FILES.aspects), JSON.stringify(dataObj.aspects));
    if (dataObj.majid) await fs.writeFile(path.join(dir, DB_FILES.majid), JSON.stringify(dataObj.majid));
    if (dataObj.wb_ingreds) await fs.writeFile(path.join(dir, DB_FILES.wb_ingreds), JSON.stringify(dataObj.wb_ingreds));
    if (dataObj.wb_recipes) await fs.writeFile(path.join(dir, DB_FILES.wb_recipes), JSON.stringify(dataObj.wb_recipes));
    const previous = await readLocalMeta();
    const meta = {
      lastUpdated: new Date().toISOString(), counts,
      dataVersion: previous?.dataVersion || null,
      engine: previous?.engine || null
    };
    await fs.writeFile(path.join(dir, META_FILE), JSON.stringify(meta));
    return { success: true, data: meta };
  } catch (error) { return { success: false, error: error.message }; }
}
export async function loadProfiles() {
  try {
    const dir = await ensureDataDir(); const profilesPath = path.join(dir, PROFILES_DIR);
    await fs.mkdir(profilesPath, { recursive: true });
    const players = [];
    for (const file of await fs.readdir(profilesPath)) {
      if (file.endsWith('.wtp')) { try { players.push(JSON.parse(await fs.readFile(path.join(profilesPath, file), 'utf-8'))); } catch (e) {} }
    }
    let activePlayerId = 'p1';
    try { activePlayerId = JSON.parse(await fs.readFile(getConfigPath(), 'utf-8')).activePlayerId || 'p1'; } catch (e) {}
    if (players.length === 0) return { success: true, data: null };
    return { success: true, data: { players, activePlayerId } };
  } catch (error) { return { success: true, data: null }; }
}
export async function saveProfiles(data) {
  try {
    const dir = await ensureDataDir(); const profilesPath = path.join(dir, PROFILES_DIR);
    await fs.mkdir(profilesPath, { recursive: true });
    const { players, activePlayerId } = data; const validFiles = new Set();
    for (const player of players) {
      const fileName = `${player.name.replace(/[^a-z0-9]/gi, '_').replace(/_+/g, '_')}_${player.id}.wtp`;
      validFiles.add(fileName);
      await fs.writeFile(path.join(profilesPath, fileName), JSON.stringify(player, null, 2));
    }
    for (const file of await fs.readdir(profilesPath)) {
      if (file.endsWith('.wtp') && !validFiles.has(file)) await fs.unlink(path.join(profilesPath, file));
    }
    await updateConfig({ activePlayerId });
    return { success: true };
  } catch (error) { return { success: false, error: error.message }; }
}
export async function loadSavedBuilds() {
  try {
    const dir = await ensureDataDir(); const buildsPath = path.join(dir, BUILDS_DIR);
    await fs.mkdir(buildsPath, { recursive: true });
    const builds = [];
    for (const file of await fs.readdir(buildsPath)) {
      if (file.endsWith('.wtnb')) { try { builds.push(JSON.parse(await fs.readFile(path.join(buildsPath, file), 'utf-8'))); } catch (e) {} }
    }
    return { success: true, data: builds };
  } catch (error) { return { success: true, data: null }; }
}
export async function saveBuildFile(buildData) {
  try {
    const dir = await ensureDataDir(); const buildsPath = path.join(dir, BUILDS_DIR);
    await fs.mkdir(buildsPath, { recursive: true });
    const fileName = `${(buildData.name || 'build').replace(/[^a-z0-9]/gi, '_').replace(/_+/g, '_')}_${buildData.id}.wtnb`;
    await fs.writeFile(path.join(buildsPath, fileName), JSON.stringify(buildData, null, 2));
    return { success: true };
  } catch (error) { return { success: false, error: error.message }; }
}
export async function deleteBuildFile(buildId, buildName) {
  try {
    const dir = await ensureDataDir(); const buildsPath = path.join(dir, BUILDS_DIR);
    const fileName = `${(buildName || 'build').replace(/[^a-z0-9]/gi, '_').replace(/_+/g, '_')}_${buildId}.wtnb`;
    try { await fs.unlink(path.join(buildsPath, fileName)); } catch (e) {}
    return { success: true };
  } catch (error) { return { success: false, error: error.message }; }
}
export async function saveBuildToCustomPath(buildData) {
  try {
    const { canceled, filePaths } = await dialog.showSaveDialog({
      title: 'Save Build', defaultPath: `${(buildData.name || 'build').replace(/[^a-z0-9]/gi, '_')}.wtnb`,
      filters: [{ name: 'Wynncraft Build', extensions: ['wtnb'] }]
    });
    if (canceled || !filePaths || filePaths.length === 0) return { success: false, canceled: true };
    await fs.writeFile(filePaths[0], JSON.stringify(buildData, null, 2));
    return { success: true, path: filePaths[0] };
  } catch (error) { return { success: false, error: error.message }; }
}