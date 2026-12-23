// src/backend/wynncraftApi.js
import { authHeaders, invalidateSession, getAccessToken, getAuthStatus } from './wynncraftAuth.js';
const HEADERS = { 'User-Agent': 'Wynncraft Toolbox / 1.0', Accept: 'application/json' };
const BASE = 'https://api.wynncraft.com/v3';
function deepTrim(v) {
if (Array.isArray(v)) return v.map(deepTrim);
if (v && typeof v === 'object') {
const out = {};
for (const [k, val] of Object.entries(v)) out[String(k).trim()] = deepTrim(val);
return out;
}
if (typeof v === 'string') return v.trim();
return v;
}
async function getJson(url, ms = 25000, soft = false) {
const headers = { ...HEADERS, ...(await authHeaders()) };
const res = await fetch(url, { headers, signal: AbortSignal.timeout(ms) });
if (res.status === 404 || res.status === 400) {
let detail = '';
try { const j = await res.json(); detail = j?.detail || j?.message || j?.error || ''; } catch (e) {}
const err = new Error(detail || 'Not found.');
err.notFound = true;
throw err;
}
if (res.status === 403 || res.status === 401) {
let j = null;
try { j = await res.json(); } catch (e) {}
if (!soft && (j?.error === 'InvalidTokenError' || res.status === 401)) {
await invalidateSession('Your Wynncraft login expired or was revoked. Log in again in Settings & Data.');
const err = new Error('Your Wynncraft login expired - open Settings & Data and log in again.');
err.auth = true;
throw err;
}
const err = new Error(j?.detail || 'This data is restricted by the player\'s API privacy settings.');
err.forbidden = true;
throw err;
}
if (res.status === 429) throw new Error('The Wynncraft API is rate limiting us - wait a few seconds and try again.');
if (!res.ok) throw new Error(`The Wynncraft API answered HTTP ${res.status}. Try again in a moment.`);
return deepTrim(await res.json());
}
// Non-throwing GET used by the probe so every attempt can be reported.
async function probeGet(url, ms = 14000, auth = false) {
try {
const headers = { ...HEADERS, ...(auth ? await authHeaders() : {}) };
const res = await fetch(url, { headers, signal: AbortSignal.timeout(ms) });
let data = null;
let text = '';
try { text = await res.text(); data = text ? JSON.parse(text) : null; } catch { data = null; }
return {
ok: res.ok, status: res.status, data: deepTrim(data),
detail: data?.detail || data?.message || data?.error || '',
preview: text ? text.slice(0, 400) : ''
};
} catch (e) {
return { ok: false, status: 0, data: null, detail: e?.message || 'network error', preview: '' };
}
}
export async function fetchPlayerData(username) {
const name = String(username || '').trim();
if (!name) return { success: false, error: 'Enter a player name first.' };
try {
const enc = encodeURIComponent(name);
const main = await getJson(`${BASE}/player/${enc}?fullResult`);
if (!main || (!main.username && !main.uuid)) {
return { success: false, error: `No player data came back for "${name}".` };
}
let characters = (main.characters && typeof main.characters === 'object') ? main.characters : null;
let charactersNote = null;
let light = null;
try {
const list = await getJson(`${BASE}/player/${enc}/characters`);
if (list && typeof list === 'object') light = list;
} catch (e) {
if (!characters) charactersNote = 'Character list unavailable: ' + e.message;
}
if (light) {
if (!characters) characters = {};
for (const [uuid, lc] of Object.entries(light)) {
const existing = characters[uuid];
if (existing) {
existing.meta = lc.meta ?? existing.meta ?? null;
if (Array.isArray(lc.gamemode) && lc.gamemode.length) existing.gamemode = lc.gamemode;
} else {
characters[uuid] = lc;
}
}
}
if (characters) {
const lightChars = Object.entries(characters).filter(([, c]) => !c?.professions);
if (lightChars.length > 0 && lightChars.length <= 20) {
let idx = 0, failed = 0, stop = false;
const worker = async () => {
while (!stop && idx < lightChars.length) {
const [uuid, c] = lightChars[idx++];
try {
const full = await getJson(`${BASE}/player/${enc}/characters/${encodeURIComponent(uuid)}`, 15000);
if (full && typeof full === 'object') {
characters[uuid] = { ...c, ...full, meta: c.meta ?? full.meta ?? null };
}
} catch (e) {
failed++;
if (/rate limit/i.test(String(e.message))) stop = true;
}
}
};
await Promise.all([worker(), worker(), worker()]);
if (failed > 0 && !charactersNote) {
charactersNote = `${failed} character(s) returned only summary data (privacy settings or API limits) - the rest are fully loaded.`;
}
}
}
return {
success: true,
data: { username: main.username || name, fetchedAt: new Date().toISOString(), main, characters, charactersNote }
};
} catch (e) {
return {
success: false,
error: e.notFound
? `Player "${name}" was not found. Check the spelling - names are case-insensitive.`
: (e.message || 'Could not reach the Wynncraft API.')
};
}
}
const SR_LEADERBOARDS = ['guildTotalRaids', 'grootslangSrGuilds', 'orphionSrGuilds', 'colossusSrGuilds', 'namelessSrGuilds', 'frumaSrGuilds'];
async function fetchGuildSr(g) {
const ranking = g?.ranking || {};
const uuid = g?.uuid;
const name = g?.name;
const raids = {};
let total = null;
await Promise.all(SR_LEADERBOARDS.map(async (t) => {
const rank = Number(ranking[t]);
if (!isFinite(rank) || rank <= 0) return;
const limit = Math.max(1, Math.min(1000, rank + 2));
try {
const lb = await getJson(`${BASE}/leaderboards/${t}?resultLimit=${limit}`, 20000);
let entry = null;
for (const [pos, e] of Object.entries(lb || {})) {
if ((uuid && e?.uuid === uuid) || (name && e?.name === name)) { entry = { ...e, pos: Number(pos) }; break; }
}
if (!entry) return;
const rec = {
rank: entry.pos || rank,
sr: Number(entry.score) || 0,
completions: Number(entry.metadata?.completions) || 0,
gambits: Number(entry.metadata?.gambits) || 0
};
if (t === 'guildTotalRaids') total = rec;
else raids[t.replace('SrGuilds', '')] = rec;
} catch (e) { /* skip */ }
}));
let season = null;
try {
const seasons = await getJson(`${BASE}/guild/seasons`, 20000);
const nums = Object.keys(seasons || {}).map(Number).filter(n => isFinite(n)).sort((a, b) => b - a);
const latest = nums[0];
const s = seasons?.[String(latest)];
if (s) {
season = {
number: latest,
srPerWar: Number(s.srPerWar) || 0,
territoryHoldingSrPerHour: Number(s.territoryHoldingSrPerHour) || 0,
rating: Number(g?.seasonRanks?.[String(latest)]?.rating) || null
};
}
} catch (e) { /* skip */ }
return { fetchedAt: new Date().toISOString(), total, raids, season };
}
export async function fetchGuildData(guildName) {
const name = String(guildName || '').trim();
if (!name) return { success: false, error: 'Enter a guild name first.' };
try {
const data = await getJson(`${BASE}/guild/${encodeURIComponent(name)}`);
if (!data || !data.name) return { success: false, error: `No guild data came back for "${name}".` };
let sr = null;
try { sr = await fetchGuildSr(data); } catch (e) { sr = null; }
return { success: true, data: { name: data.name, fetchedAt: new Date().toISOString(), data, sr } };
} catch (e) {
return {
success: false,
error: e.notFound
? `Guild "${name}" was not found. Use the full name (like "Knocky Nekos"), not the tag.`
: (e.message || 'Could not reach the Wynncraft API.')
};
}
}
// ---------------------------------------------------------------------------
// SHARED HELPERS
// ---------------------------------------------------------------------------
const finite = (v) => { const n = Number(v); return Number.isFinite(n) ? n : null; };
const isPerson = (o) =>
!!o && typeof o === 'object' && !Array.isArray(o) &&
finite(o.x) !== null && finite(o.z) !== null &&
!!(o.name || o.username || o.uuid || o.player);
const personOf = (o, group) => ({
uuid: o.uuid || o.playerUuid || o.playerUUID || null,
name: String(o.name || o.username || o.player || 'Unknown'),
nickname: o.nickname ?? null,
character: o.character || o.characterUuid || null,
server: o.server || o.world || null,
x: Math.round(finite(o.x)),
y: Math.round(finite(o.y) ?? 0),
z: Math.round(finite(o.z)),
group
});
const groupFor = (key, fallback) => {
const k = String(key || '').toLowerCase();
if (k.includes('guild')) return 'guild';
if (k.includes('party')) return 'party';
if (k.includes('friend')) return 'friends';
if (k === 'self' || k === 'me' || k === 'you' || k === 'player') return 'self';
return fallback;
};
function walkPeople(node, group, out, depth) {
if (!node || depth > 8) return;
if (Array.isArray(node)) { for (const n of node) walkPeople(n, group, out, depth + 1); return; }
if (typeof node !== 'object') return;
if (isPerson(node)) out.push(personOf(node, group));
for (const [k, v] of Object.entries(node)) {
if (v === null || typeof v !== 'object') continue;
walkPeople(v, groupFor(k, group), out, depth + 1);
}
}
// Collect every coordinate-bearing object anywhere in a payload, regardless of
// how deeply the API nested it or what it called the container.
function collectCoords(node, out, depth = 0) {
if (!node || depth > 8) return;
if (Array.isArray(node)) { for (const n of node) collectCoords(n, out, depth + 1); return; }
if (typeof node !== 'object') return;
const x = finite(node.x), z = finite(node.z);
if (x !== null && z !== null) {
out.push({
name: String(node.name || node.username || node.player || ''),
uuid: node.uuid || node.playerUuid || null,
server: node.server || node.world || null,
x: Math.round(x), y: Math.round(finite(node.y) ?? 0), z: Math.round(z)
});
}
for (const v of Object.values(node)) {
if (v && typeof v === 'object') collectCoords(v, out, depth + 1);
}
}
// ---------------------------------------------------------------------------
// TERRITORIES  -  GET /v3/guild/list/territory
//
// The API returns resources as a LIST OF OBJECTS whose `type` is UPPERCASE
// SINGULAR ("EMERALD", "ORE", "WOOD", "FISH", "CROP"), each carrying
// generation / baseGeneration / stored / limit. We canonicalise the type to the
// lowercase plural keys the UI uses, and keep every numeric field so the War
// Planner can show real production, storage and capture loot.
// ---------------------------------------------------------------------------
const RES_TYPE_CANON = {
emerald: 'emeralds', emeralds: 'emeralds',
ore: 'ore', ores: 'ore',
wood: 'wood', woods: 'wood',
fish: 'fish', fishes: 'fish',
crop: 'crops', crops: 'crops'
};
const canonResType = (v) => {
const k = String(v ?? '').trim().toLowerCase();
return RES_TYPE_CANON[k] || k;
};
const numOr = (v, fallback = 0) => { const n = Number(v); return Number.isFinite(n) ? n : fallback; };
function normalizeTerritoryResources(raw) {
const out = [];
if (Array.isArray(raw)) {
for (const r of raw) {
if (!r || typeof r !== 'object') continue;
out.push({
type: canonResType(r.type ?? r.resource ?? r.name),
generation: numOr(r.generation ?? r.rate),
baseGeneration: numOr(r.baseGeneration ?? r.base),
stored: numOr(r.stored),
limit: numOr(r.limit)
});
}
} else if (raw && typeof raw === 'object') {
for (const [k, val] of Object.entries(raw)) {
if (val && typeof val === 'object') {
out.push({
type: canonResType(k),
generation: numOr(val.generation ?? val.rate),
baseGeneration: numOr(val.baseGeneration ?? val.base),
stored: numOr(val.stored),
limit: numOr(val.limit)
});
} else {
out.push({ type: canonResType(k), generation: numOr(val), baseGeneration: numOr(val), stored: 0, limit: 0 });
}
}
}
return out;
}
export async function fetchTerritoryList() {
try {
const raw = await getJson(`${BASE}/guild/list/territory`, 25000, true);
const out = [];
for (const [name, v] of Object.entries(raw || {})) {
if (!v || typeof v !== 'object') continue;
const s = v.location?.start;
const e = v.location?.end;
if (!Array.isArray(s) || !Array.isArray(e) || s.length < 2 || e.length < 2) continue;
const ax = finite(s[0]), az = finite(s[1]), bx = finite(e[0]), bz = finite(e[1]);
if (ax === null || az === null || bx === null || bz === null) continue;
out.push({
name: String(name),
guild: String(v.guild?.name || ''),
prefix: String(v.guild?.prefix || ''),
guildUuid: v.guild?.uuid || null,
guildHq: v.guild?.hq || null,
hq: !!v.hq,
acquired: v.acquired || null,
treasury: v.treasury || null,
defences: v.defences || v.defenses || null,
links: Array.isArray(v.links) ? v.links.map(String) : [],
resources: normalizeTerritoryResources(v.resources),
x1: Math.min(ax, bx), x2: Math.max(ax, bx),
z1: Math.min(az, bz), z2: Math.max(az, bz)
});
}
if (!out.length) return { success: false, error: 'The territory list came back empty.' };
return { success: true, data: { fetchedAt: new Date().toISOString(), territories: out } };
} catch (e) {
return { success: false, error: e.message || 'Could not load the territory list.' };
}
}
// ---------------------------------------------------------------------------
// LIVE PLAYER LOCATIONS  -  GET /v3/map/locations/player
// ---------------------------------------------------------------------------
export async function fetchPlayerLocations() {
const token = await getAccessToken();
if (!token) {
return { success: false, needsAuth: true, error: 'Connect your Wynncraft access token in Settings & Data to see live positions.' };
}
const route = `${BASE}/map/locations/player`;
let status = 0;
try {
const res = await fetch(route, {
headers: { ...HEADERS, Authorization: 'Bearer ' + token },
signal: AbortSignal.timeout(20000)
});
status = res.status;
let raw = null;
let bodyText = '';
try { bodyText = await res.text(); raw = bodyText ? JSON.parse(bodyText) : null; } catch { raw = null; }
if (!res.ok) {
const detail = raw?.detail || raw?.message || raw?.error || '';
let error;
if (res.status === 401 || res.status === 403) {
error = `The API refused live locations (HTTP ${res.status}). ` +
(detail || 'The token may have Public Mode ON, your in-game privacy may hide your position, or you are not in a world instance.');
} else if (res.status === 404) {
error = 'The live-location route answered HTTP 404 - unavailable for this account right now.';
} else if (res.status === 429) {
error = 'Rate limited by the Wynncraft API - wait a few seconds and poll again.';
} else {
error = `The live-location route answered HTTP ${res.status}. ${detail}`.trim();
}
return { success: false, restricted: res.status === 401 || res.status === 403, status, route, error, raw,
bodyPreview: bodyText ? bodyText.slice(0, 1200) : '' };
}
const identity = await getAuthStatus().catch(() => null);
const myName = String(identity?.username || '').toLowerCase();
const myUuid = String(identity?.uuid || '').toLowerCase();
const collected = [];
if (isPerson(raw)) collected.push(personOf(raw, 'self'));
if (raw && typeof raw === 'object') {
for (const [k, v] of Object.entries(raw)) {
if (v === null || typeof v !== 'object') continue;
walkPeople(v, groupFor(k, 'other'), collected, 1);
}
}
if (myName || myUuid) {
for (const p of collected) {
const n = String(p.name || '').toLowerCase();
const u = String(p.uuid || '').toLowerCase();
if ((myUuid && u === myUuid) || (myName && n === myName)) { p.group = 'self'; break; }
}
}
const PRIORITY = { self: 0, party: 1, friends: 2, guild: 3, other: 4 };
const best = new Map();
for (const p of collected) {
const key = String(p.uuid || p.name).toLowerCase();
const prev = best.get(key);
if (!prev || (PRIORITY[p.group] ?? 9) < (PRIORITY[prev.group] ?? 9)) best.set(key, p);
}
const people = Array.from(best.values());
const self = people.find(p => p.group === 'self') || null;
const players = people.filter(p => p.group !== 'self');
const world = self?.server || people.find(p => p.server)?.server || null;
return {
success: true, status, route, raw,
data: { fetchedAt: new Date().toISOString(), world, self, players, count: people.length }
};
} catch (e) {
return { success: false, status, route, error: e?.message || 'Could not reach the live-location route.' };
}
}
// ---------------------------------------------------------------------------
// SINGLE-PLAYER LOCATE  -  on-demand, targeted, never fabricated.
// ---------------------------------------------------------------------------
export async function fetchPlayerLocation(target) {
const name = String(target || '').trim();
if (!name) return { success: false, error: 'No player name given.' };
const enc = encodeURIComponent(name);
const token = await getAccessToken();
const identity = await getAuthStatus().catch(() => null);
const wantName = name.toLowerCase();
const isSelf = !!identity?.username && String(identity.username).toLowerCase() === wantName;
const attempts = [];
let presence = { online: false, server: null, uuid: null, guild: null };
let found = null;
let source = null;
const takeMatch = (list) => {
if (!list || !list.length) return null;
const byUuid = presence.uuid
? list.find(p => String(p.uuid || '').toLowerCase() === String(presence.uuid).toLowerCase())
: null;
if (byUuid) return byUuid;
const byName = list.find(p => String(p.name || '').toLowerCase() === wantName);
if (byName) return byName;
if (isSelf && list.length === 1 && !list[0].name) return list[0];
return null;
};
for (const path of [`/player/${enc}?fullResult`, `/player/${enc}`]) {
const r = await probeGet(`${BASE}${path}`, 15000, false);
attempts.push({
route: path.replace(enc, '{name}'),
ok: r.ok, status: r.status,
note: r.ok ? 'player record read' : (r.detail || `HTTP ${r.status}`)
});
if (r.ok && r.data) {
presence = {
online: !!r.data.online,
server: r.data.server || null,
uuid: r.data.uuid || presence.uuid,
guild: r.data.guild?.name || null
};
const list = [];
collectCoords(r.data, list);
const hit = takeMatch(list);
if (hit) { found = hit; source = path.replace(enc, '{name}'); break; }
if (path.endsWith('?fullResult')) continue;
}
if (r.status === 404) break;
}
if (!found && token) {
const urls = [
{ url: `${BASE}/map/locations/player?player=${enc}`, label: '/map/locations/player?player={name}' },
...(presence.uuid ? [{ url: `${BASE}/map/locations/player?uuid=${encodeURIComponent(presence.uuid)}`, label: '/map/locations/player?uuid={uuid}' }] : []),
{ url: `${BASE}/map/locations/player`, label: '/map/locations/player' }
];
for (const u of urls) {
const r = await probeGet(u.url, 16000, true);
attempts.push({
route: u.label, ok: r.ok, status: r.status,
note: r.ok ? 'map route read' : (r.detail || `HTTP ${r.status}`)
});
if (!r.ok || !r.data) continue;
const list = [];
collectCoords(r.data, list);
const hit = takeMatch(list);
if (hit) { found = hit; source = u.label; break; }
}
}
let reason = null;
if (!found) {
if (!presence.online) {
reason = `${name} is offline. The API only publishes coordinates for players who are in a world right now.`;
} else if (!token) {
reason = `${name} is online on ${presence.server || 'a world'}, but coordinates need a connected access token with Public Mode OFF.`;
} else {
reason = `${name} is online on ${presence.server || 'a world'}. The API shares coordinates only for people on YOUR world, and only while you are both in a mapped overworld instance - not the Guild Island, a raid or a quest area.`;
}
}
return {
success: true,
data: {
name,
uuid: presence.uuid,
online: presence.online,
server: presence.server,
guild: presence.guild,
x: found ? found.x : null,
y: found ? found.y : null,
z: found ? found.z : null,
source,
reason,
attempts,
at: new Date().toISOString()
}
};
}
// ---------------------------------------------------------------------------
// LIVE PRESENCE  -  guild + every tracked friend, world-agnostic.
// ---------------------------------------------------------------------------
const RANK_TIERS = [
{ key: 'owner', label: 'Owner' }, { key: 'chief', label: 'Chief' },
{ key: 'strategist', label: 'Strategist' }, { key: 'captain', label: 'Captain' },
{ key: 'recruiter', label: 'Recruiter' }, { key: 'recruit', label: 'Recruit' }
];
const MAX_FRIENDS = 16;
export async function fetchMapPresence(opts = {}) {
const requested = String(opts?.guild || '').trim();
const friendNames = Array.isArray(opts?.friends)
? Array.from(new Set(opts.friends.map(n => String(n || '').trim()).filter(Boolean))).slice(0, MAX_FRIENDS)
: [];
const out = {
fetchedAt: new Date().toISOString(),
guildName: null, guildPrefix: null, guildLevel: null, guildOnline: 0,
guildData: null, members: [], friends: [], errors: [],
resolvedGuildFrom: requested ? 'profile' : null
};
let gName = requested;
if (!gName) {
const id = await getAuthStatus().catch(() => null);
if (id?.username) {
try {
const me = await getJson(`${BASE}/player/${encodeURIComponent(id.username)}`, 15000, true);
gName = String(me?.guild?.name || '');
if (gName) out.resolvedGuildFrom = 'identity';
} catch (e) {
out.errors.push('Could not resolve your guild from your account: ' + (e?.message || 'unknown'));
}
}
}
if (gName) {
try {
const g = await getJson(`${BASE}/guild/${encodeURIComponent(gName)}`, 20000, true);
out.guildData = g;
out.guildName = String(g?.name || gName);
out.guildPrefix = g?.prefix || null;
out.guildLevel = g?.level ?? null;
out.guildOnline = Number(g?.online) || 0;
for (const tier of RANK_TIERS) {
const group = g?.members?.[tier.key];
if (!group || typeof group !== 'object') continue;
for (const [name, m] of Object.entries(group)) {
out.members.push({
name: String(name), rank: tier.label, rankKey: tier.key,
online: !!m?.online, server: m?.server || null,
uuid: m?.uuid || null, contributed: Number(m?.contributed) || 0
});
}
}
out.members.sort((a, b) => (b.online ? 1 : 0) - (a.online ? 1 : 0) || a.name.localeCompare(b.name));
} catch (e) {
out.errors.push('Guild: ' + (e?.message || 'could not be refreshed'));
}
}
const queue = [...friendNames];
const worker = async () => {
while (queue.length) {
const n = queue.shift();
try {
const p = await getJson(`${BASE}/player/${encodeURIComponent(n)}`, 15000, true);
out.friends.push({
name: String(p?.username || n), online: !!p?.online, server: p?.server || null,
uuid: p?.uuid || null, guild: p?.guild?.name || null, error: false
});
} catch (e) {
out.friends.push({
name: n, online: false, server: null, uuid: null, guild: null,
error: true, note: e?.notFound ? 'Player not found' : (e?.message || 'Lookup failed')
});
}
}
};
await Promise.all([worker(), worker(), worker(), worker()]);
out.friends.sort((a, b) => (b.online ? 1 : 0) - (a.online ? 1 : 0) || a.name.localeCompare(b.name));
return { success: true, data: out };
}
// ---------------------------------------------------------------------------
// MAP MARKERS  -  GET /v3/map/locations/markers
// ---------------------------------------------------------------------------
export async function fetchMapMarkers() {
try {
const raw = await getJson(`${BASE}/map/locations/markers`, 25000, true);
const list = Array.isArray(raw) ? raw : Object.values(raw || {});
const out = [];
for (const m of list) {
const x = finite(m?.x), z = finite(m?.z);
if (x === null || z === null) continue;
out.push({ name: String(m?.name || 'Marker'), icon: String(m?.icon || ''), x, y: finite(m?.y) ?? 0, z });
}
if (!out.length) return { success: false, error: 'No map markers came back.' };
return { success: true, data: { fetchedAt: new Date().toISOString(), markers: out } };
} catch (e) {
return { success: false, error: e.message || 'Could not load map markers.' };
}
}
// ---------------------------------------------------------------------------
// WORLD EVENTS  -  GET /v3/map/world-events
// ---------------------------------------------------------------------------
const readPoint = (p) => {
if (Array.isArray(p) && p.length >= 2) {
const x = finite(p[0]), z = finite(p[p.length - 1]);
return x === null || z === null ? null : { x, z };
}
if (p && typeof p === 'object') {
const x = finite(p.x ?? p.start?.[0]);
const z = finite(p.z ?? p.start?.[1]);
if (x !== null && z !== null) return { x, z };
}
return null;
};
export async function fetchWorldEvents() {
try {
const raw = await getJson(`${BASE}/map/world-events`, 25000, true);
const list = Array.isArray(raw) ? raw : Object.values(raw || {});
const out = [];
for (const ev of list) {
const pts = [];
const loc = ev?.location;
if (Array.isArray(loc)) { for (const p of loc) { const q = readPoint(p); if (q) pts.push(q); } }
else { const q = readPoint(loc); if (q) pts.push(q); }
out.push({
name: String(ev?.name || 'World Event'),
internalName: String(ev?.internalName || ''),
difficulty: ev?.difficulty || null,
level: finite(ev?.level),
length: ev?.length || null,
schedule: ev?.schedule || null,
points: pts
});
}
return { success: true, data: { fetchedAt: new Date().toISOString(), events: out } };
} catch (e) {
return { success: false, error: e.message || 'Could not load world events.' };
}
}