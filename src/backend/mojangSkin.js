import { authHeaders } from './wynncraftAuth.js';
const UA = { 'User-Agent': 'Wynncraft Toolbox / 1.1', Accept: 'application/json' };
const CACHE_TTL = 10 * 60_000;
const cache = new Map(); // key -> { at, data }

async function getJson(url, headers, ms = 8000) {
const res = await fetch(url, { headers, signal: AbortSignal.timeout(ms) });
if (res.status === 204 || res.status === 404) {
const e = new Error('not found'); e.notFound = true; throw e;
}
if (res.status === 429) {
const e = new Error('Mojang is rate limiting - try again in a minute.'); e.rateLimited = true; throw e;
}
if (!res.ok) throw new Error(`HTTP ${res.status} from ${new URL(url).host}.`);
return res.json();
}

// Backup UUID resolution through the Wynncraft API (the ONLY backup source).
async function uuidFromWynncraft(name) {
try {
const headers = { ...UA, ...(await authHeaders().catch(() => ({}))) };
const res = await fetch(`https://api.wynncraft.com/v3/player/${encodeURIComponent(name)}`, {
headers, signal: AbortSignal.timeout(8000)
});
if (!res.ok) return null;
const j = await res.json();
const u = String(j?.uuid || '').replace(/-/g, '').trim();
return /^[0-9a-f]{32}$/i.test(u) ? { uuid: u, username: String(j?.username || name) } : null;
} catch { return null; }
}

export async function fetchMojangSkin(payload = {}) {
try {
const name = String(payload.username || '').trim();
const force = payload.force === true;
let uuid = String(payload.uuid || '').replace(/-/g, '').trim();
if (!name && !uuid) return { success: false, error: 'No player name or UUID given.' };

const key = (uuid || name).toLowerCase();
if (force) cache.delete(key);
else {
const hit = cache.get(key);
if (hit && Date.now() - hit.at < CACHE_TTL) return { success: true, data: hit.data, cached: true };
}

// 1) Resolve the UUID. Wynncraft is online-mode, so a UUID from its API IS
//    the Mojang UUID - prefer it, then Mojang, then Wynncraft as backup.
let resolvedName = name;
let uuidSource = uuid ? 'provided' : null;
if (!uuid && name) {
try {
const idRes = await getJson(`https://api.mojang.com/users/profiles/minecraft/${encodeURIComponent(name)}`, UA, 8000);
uuid = String(idRes?.id || '').replace(/-/g, '').trim();
resolvedName = String(idRes?.name || name);
uuidSource = 'mojang';
} catch (e) {
if (e?.notFound) return { success: false, error: `"${name}" is not a Minecraft account.` };
const backup = await uuidFromWynncraft(name);
if (backup) { uuid = backup.uuid; resolvedName = backup.username; uuidSource = 'wynncraft'; }
}
}
if (!uuid) return { success: false, error: `Could not resolve "${name}" to a Minecraft UUID (Mojang and Wynncraft both unreachable).` };
if (!/^[0-9a-f]{32}$/i.test(uuid)) return { success: false, error: 'That UUID is not valid.' };

// 2) Session profile -> signed textures property.
const profile = await getJson(`https://sessionserver.mojang.com/session/minecraft/profile/${uuid}`, UA, 8000);
resolvedName = String(profile?.name || resolvedName || '');
const prop = (profile?.properties || []).find(p => p?.name === 'textures');
if (!prop?.value) return { success: false, noSkin: true, error: 'This account has no skin textures.' };

let tex = null;
try { tex = JSON.parse(Buffer.from(prop.value, 'base64').toString('utf-8')); }
catch { return { success: false, error: 'Mojang returned unreadable texture data.' }; }

const skin = tex?.textures?.SKIN;
if (!skin?.url) {
return { success: false, noSkin: true, error: 'This account uses the default skin (no uploaded texture).' };
}
const slim = String(skin?.metadata?.model || '').toLowerCase() === 'slim';
const url = String(skin.url).replace(/^http:\/\//i, 'https://');

// 3) Download the actual texture bytes from Mojang's texture host.
const res = await fetch(url, {
headers: { 'User-Agent': UA['User-Agent'] },
signal: AbortSignal.timeout(12000)
});
if (!res.ok) throw new Error(`Texture download failed (HTTP ${res.status}).`);
const buf = Buffer.from(await res.arrayBuffer());

const data = {
username: resolvedName,
uuid,
uuidSource,
model: slim ? 'slim' : 'classic',
skinUrl: url,
dataUrl: 'data:image/png;base64,' + buf.toString('base64'),
fetchedAt: new Date().toISOString()
};
cache.set(key, { at: Date.now(), data });
if (cache.size > 60) cache.delete(cache.keys().next().value);
return { success: true, data };
} catch (e) {
return {
success: false,
error: e?.notFound ? 'That player was not found on Mojang.' : (e?.message || 'Could not reach Mojang.')
};
}
}