// src/backend/backup.js
// Full offline backup: EVERYTHING in the data folder (databases + the whole
// Wynnbuilder engine + metadata) EXCEPT player profiles, packed into one real
// .zip. Restoring puts a machine back online-ready with no internet at all.
import { app, dialog } from 'electron';
import fs from 'fs/promises';
import path from 'path';
import zlib from 'zlib';
import { getDataDir } from './updater.js';

const FORMAT = 'toolbox-full-backup';
const FORMAT_VERSION = 2;
const SKIP_TOP_LEVEL = new Set(['profiles']);

// ---------------------------------------------------------------------------
// CRC-32
// ---------------------------------------------------------------------------
let CRC_TABLE = null;
function crcTable() {
  if (CRC_TABLE) return CRC_TABLE;
  const t = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
    t[i] = c >>> 0;
  }
  CRC_TABLE = t;
  return t;
}
function crc32(buf) {
  const t = crcTable();
  let c = 0xFFFFFFFF;
  for (let i = 0; i < buf.length; i++) c = t[(c ^ buf[i]) & 0xFF] ^ (c >>> 8);
  return (c ^ 0xFFFFFFFF) >>> 0;
}

function dosStamp(d) {
  const time = ((d.getHours() << 11) | (d.getMinutes() << 5) | Math.floor(d.getSeconds() / 2)) & 0xFFFF;
  const date = (((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate()) & 0xFFFF;
  return { time, date };
}

// ---------------------------------------------------------------------------
// ZIP writer (deflate, falls back to store when compression does not help)
// ---------------------------------------------------------------------------
function buildZip(entries) {
  const { time, date } = dosStamp(new Date());
  const chunks = [];
  const central = [];
  let offset = 0;

  for (const e of entries) {
    const nameBuf = Buffer.from(e.name, 'utf8');
    const raw = e.data;
    const crc = crc32(raw);
    let packed = raw;
    let method = 0;
    try {
      const def = zlib.deflateRawSync(raw, { level: 6 });
      if (def.length < raw.length) { packed = def; method = 8; }
    } catch { /* keep stored */ }

    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0x0800, 6);
    local.writeUInt16LE(method, 8);
    local.writeUInt16LE(time, 10);
    local.writeUInt16LE(date, 12);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(packed.length, 18);
    local.writeUInt32LE(raw.length, 22);
    local.writeUInt16LE(nameBuf.length, 26);
    local.writeUInt16LE(0, 28);
    chunks.push(local, nameBuf, packed);

    const cd = Buffer.alloc(46);
    cd.writeUInt32LE(0x02014b50, 0);
    cd.writeUInt16LE(20, 4);
    cd.writeUInt16LE(20, 6);
    cd.writeUInt16LE(0x0800, 8);
    cd.writeUInt16LE(method, 10);
    cd.writeUInt16LE(time, 12);
    cd.writeUInt16LE(date, 14);
    cd.writeUInt32LE(crc, 16);
    cd.writeUInt32LE(packed.length, 20);
    cd.writeUInt32LE(raw.length, 24);
    cd.writeUInt16LE(nameBuf.length, 28);
    cd.writeUInt16LE(0, 30);
    cd.writeUInt16LE(0, 32);
    cd.writeUInt16LE(0, 34);
    cd.writeUInt16LE(0, 36);
    cd.writeUInt32LE(0, 38);
    cd.writeUInt32LE(offset, 42);
    central.push(cd, nameBuf);

    offset += local.length + nameBuf.length + packed.length;
  }

  const cdBuf = Buffer.concat(central);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(cdBuf.length, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);

  return Buffer.concat([...chunks, cdBuf, eocd]);
}

// ---------------------------------------------------------------------------
// ZIP reader
// ---------------------------------------------------------------------------
function readZip(buf) {
  let eocd = -1;
  const floor = Math.max(0, buf.length - 22 - 65536);
  for (let i = buf.length - 22; i >= floor; i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) throw new Error('That file is not a valid .zip archive.');

  const count = buf.readUInt16LE(eocd + 10);
  let p = buf.readUInt32LE(eocd + 16);
  const out = [];

  for (let i = 0; i < count; i++) {
    if (p + 46 > buf.length || buf.readUInt32LE(p) !== 0x02014b50) {
      throw new Error('The archive directory is damaged.');
    }
    const method = buf.readUInt16LE(p + 10);
    const packedSize = buf.readUInt32LE(p + 20);
    const rawSize = buf.readUInt32LE(p + 24);
    const nameLen = buf.readUInt16LE(p + 28);
    const extraLen = buf.readUInt16LE(p + 30);
    const commentLen = buf.readUInt16LE(p + 32);
    const localOff = buf.readUInt32LE(p + 42);
    const name = buf.slice(p + 46, p + 46 + nameLen).toString('utf8');

    const lNameLen = buf.readUInt16LE(localOff + 26);
    const lExtraLen = buf.readUInt16LE(localOff + 28);
    const start = localOff + 30 + lNameLen + lExtraLen;
    const packed = buf.slice(start, start + packedSize);

    let data;
    if (method === 0) data = packed;
    else if (method === 8) data = zlib.inflateRawSync(packed);
    else throw new Error('Unsupported compression inside the archive.');
    if (rawSize && data.length !== rawSize) throw new Error('A file inside the archive is corrupt.');

    out.push({ name, data });
    p += 46 + nameLen + extraLen + commentLen;
  }
  return out;
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
async function exists(p) { try { await fs.access(p); return true; } catch { return false; } }

async function walk(root, rel = '', acc = []) {
  const dir = rel ? path.join(root, rel) : root;
  let entries = [];
  try { entries = await fs.readdir(dir, { withFileTypes: true }); } catch { return acc; }
  for (const ent of entries) {
    const childRel = rel ? `${rel}/${ent.name}` : ent.name;
    if (!rel && SKIP_TOP_LEVEL.has(ent.name)) continue;
    if (ent.isDirectory()) await walk(root, childRel, acc);
    else if (ent.isFile()) acc.push(childRel);
  }
  return acc;
}

function safeJoin(root, rel) {
  const clean = String(rel).replace(/\\/g, '/').replace(/^\/+/, '');
  if (!clean || clean.split('/').some(s => s === '..' || s === '')) return null;
  const resolved = path.normalize(path.join(root, clean));
  const rootNorm = path.normalize(root + path.sep);
  if (!resolved.startsWith(rootNorm)) return null;
  return resolved;
}

async function readJson(p, fallback = null) {
  try { return JSON.parse(await fs.readFile(p, 'utf-8')); } catch { return fallback; }
}

let pendingRestore = null;

// ---------------------------------------------------------------------------
// EXPORT
// ---------------------------------------------------------------------------
export async function createFullBackup(browserWindow) {
  try {
    const dir = await getDataDir();
    const stamp = new Date().toISOString().slice(0, 10);
    const { canceled, filePath } = await dialog.showSaveDialog(browserWindow, {
      title: 'Save Full Offline Backup',
      defaultPath: `WynncraftToolbox-Backup-${stamp}.zip`,
      filters: [{ name: 'Toolbox Backup', extensions: ['zip'] }]
    });
    if (canceled || !filePath) return { success: false, canceled: true };

    const files = await walk(dir);
    if (files.length === 0) return { success: false, error: 'There is nothing to back up yet. Run Update Databases first.' };

    const meta = await readJson(path.join(dir, 'meta.json'), {});
    const entries = [];
    let totalBytes = 0;
    let engineFiles = 0;

    for (const rel of files) {
      const data = await fs.readFile(path.join(dir, rel));
      totalBytes += data.length;
      if (rel.startsWith('wb_engine/')) engineFiles++;
      entries.push({ name: rel, data });
    }

    const manifest = {
      app: 'wynncraft-toolbox',
      format: FORMAT,
      version: FORMAT_VERSION,
      createdAt: new Date().toISOString(),
      appVersion: app.getVersion(),
      includesProfiles: false,
      fileCount: files.length,
      engineFiles,
      totalBytes,
      dataVersion: meta?.dataVersion || null,
      engine: meta?.engine || null,
      lastUpdated: meta?.lastUpdated || null,
      counts: meta?.counts || null
    };
    entries.unshift({ name: 'manifest.json', data: Buffer.from(JSON.stringify(manifest, null, 2), 'utf8') });

    const zip = buildZip(entries);
    await fs.writeFile(filePath, zip);

    return { success: true, path: filePath, manifest, zipBytes: zip.length };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

// ---------------------------------------------------------------------------
// INSPECT (pick a file, read its manifest, wait for confirmation)
// ---------------------------------------------------------------------------
export async function inspectFullBackup(browserWindow) {
  try {
    const { canceled, filePaths } = await dialog.showOpenDialog(browserWindow, {
      title: 'Restore Full Offline Backup',
      properties: ['openFile'],
      filters: [{ name: 'Toolbox Backup', extensions: ['zip'] }]
    });
    if (canceled || !filePaths || !filePaths[0]) return { success: false, canceled: true };

    const buf = await fs.readFile(filePaths[0]);
    const entries = readZip(buf);
    const mf = entries.find(e => e.name === 'manifest.json');
    if (!mf) throw new Error('That .zip is not a Wynncraft Toolbox backup.');
    const manifest = JSON.parse(mf.data.toString('utf8'));
    if (manifest.format !== FORMAT) {
      throw new Error('This is an older backup format. Please export a fresh backup with this version.');
    }

    pendingRestore = { path: filePaths[0], manifest };
    return { success: true, manifest, path: filePaths[0] };
  } catch (error) {
    pendingRestore = null;
    return { success: false, error: error.message };
  }
}

export function cancelRestore() { pendingRestore = null; return { success: true }; }

// ---------------------------------------------------------------------------
// APPLY (replaces everything except profiles)
// ---------------------------------------------------------------------------
export async function applyFullBackup() {
  try {
    if (!pendingRestore) return { success: false, error: 'No backup is waiting to be restored.' };
    const dir = await getDataDir();
    await fs.mkdir(dir, { recursive: true });

    const buf = await fs.readFile(pendingRestore.path);
    const entries = readZip(buf);

    // Clear the current data folder, but NEVER touch player profiles.
    for (const ent of await fs.readdir(dir, { withFileTypes: true })) {
      if (SKIP_TOP_LEVEL.has(ent.name)) continue;
      await fs.rm(path.join(dir, ent.name), { recursive: true, force: true });
    }

    let written = 0;
    for (const e of entries) {
      if (e.name === 'manifest.json') continue;
      if (e.name.split('/')[0] === 'profiles') continue;
      const target = safeJoin(dir, e.name);
      if (!target) continue;
      await fs.mkdir(path.dirname(target), { recursive: true });
      await fs.writeFile(target, e.data);
      written++;
    }

    const manifest = pendingRestore.manifest;
    pendingRestore = null;
    return { success: true, manifest, written };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

// ---------------------------------------------------------------------------
// SIZE PREVIEW (what a backup would contain right now)
// ---------------------------------------------------------------------------
export async function getBackupScope() {
  try {
    const dir = await getDataDir();
    const files = await walk(dir);
    let totalBytes = 0, engineFiles = 0, engineBytes = 0, dbFiles = 0, dbBytes = 0;
    for (const rel of files) {
      let size = 0;
      try { size = (await fs.stat(path.join(dir, rel))).size; } catch {}
      totalBytes += size;
      if (rel.startsWith('wb_engine/')) { engineFiles++; engineBytes += size; }
      else { dbFiles++; dbBytes += size; }
    }
    const meta = await readJson(path.join(dir, 'meta.json'), {});
    return {
      success: true,
      data: {
        fileCount: files.length, totalBytes,
        engineFiles, engineBytes, dbFiles, dbBytes,
        dataVersion: meta?.dataVersion || null,
        engine: meta?.engine || null,
        lastUpdated: meta?.lastUpdated || null,
        enginePresent: await exists(path.join(dir, 'wb_engine', 'builder', 'index.html'))
      }
    };
  } catch (error) {
    return { success: false, error: error.message };
  }
}