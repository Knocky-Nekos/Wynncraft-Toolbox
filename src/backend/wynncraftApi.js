// src/backend/wynncraftApi.js
// Live Wynncraft API v3 lookups (player + guild), run in the main process.
// EVERY request carries the OAuth2 login from wynncraftAuth.js when available,
// which unlocks your own hunted characters and (as a guild owner) weekly data.
//
// ALIVE / DIED: meta.died only exists in the light /characters list, so we
// ALWAYS fetch it and merge it into the full characters.
// GUILD SR: rank positions come from the guild; the actual SR earned comes from
// the leaderboard entries + the seasons endpoint (best-effort).
import { authHeaders, invalidateSession } from './wynncraftAuth.js';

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

async function getJson(url, ms = 25000) {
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
    // An expired / revoked login surfaces as 403 InvalidTokenError.
    if (j?.error === 'InvalidTokenError' || res.status === 401) {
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

    // ALWAYS fetch the light list - the ONLY place meta.died lives.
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

    // Enrich summary-only characters via the VALID per-character route.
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