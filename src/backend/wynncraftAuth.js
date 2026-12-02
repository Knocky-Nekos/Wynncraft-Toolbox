// src/backend/wynncraftAuth.js
// Wynncraft API access-token login (Dashboard -> Access Tokens).
//
// A personal access token authenticates every request as YOU - unlocking your
// own hunted characters and guild weekly data. Every user pastes their OWN
// token; never ship or share one. Keep "Public Mode" OFF (public tokens act as
// guests and hide your data).
//
// VERIFICATION: the live /v3/player/whoami route rejects GET with
// 405 'Method "GET" not allowed.' (the docs page still says GET). We therefore
// try POST first, fall back to GET, and if the identity route is unavailable we
// verify the token against a real authenticated data request instead.
// A 405 is a wrong-method problem, NOT a rejected token - only
// 401 / InvalidTokenError means the key itself is bad.
//
// The token is stored OUTSIDE the data folder (never in .wtp exports or
// backups) and encrypted with Electron safeStorage when the OS supports it.
import { app, safeStorage } from 'electron';
import fs from 'fs/promises';
import path from 'path';

const BASE = 'https://api.wynncraft.com/v3';
const WHOAMI_URL = `${BASE}/player/whoami`;
const PROBE_URL = `${BASE}/guild/seasons`; // tiny cached route used to prove token acceptance
const DASHBOARD_URL = 'https://wynncraft.com/account/dashboard';
const UA = { 'User-Agent': 'Wynncraft Toolbox / 1.0', Accept: 'application/json' };

const tokenFile = () => path.join(app.getPath('userData'), 'wynn_api_token.json');
const legacyOAuthFile = () => path.join(app.getPath('userData'), 'wynn_auth.json');

let store = { token: '', username: null, uuid: null, savedAt: null, verifiedAt: null, lastError: null };
let loaded = false;

async function load() {
  if (loaded) return;
  loaded = true;
  // The old OAuth2 session file is obsolete - remove it best-effort.
  try { await fs.unlink(legacyOAuthFile()); } catch { /* not there */ }
  try {
    const raw = JSON.parse(await fs.readFile(tokenFile(), 'utf-8'));
    store = { ...store, ...raw, token: '' };
    if (raw.tokenEnc) {
      try { store.token = safeStorage.decryptString(Buffer.from(raw.tokenEnc, 'base64')); } catch { store.token = ''; }
    } else if (raw.tokenPlain) {
      store.token = raw.tokenPlain;
    }
  } catch { /* first run */ }
}

async function save() {
  const out = {
    username: store.username, uuid: store.uuid,
    savedAt: store.savedAt, verifiedAt: store.verifiedAt, lastError: store.lastError
  };
  if (store.token) {
    if (safeStorage.isEncryptionAvailable()) out.tokenEnc = safeStorage.encryptString(store.token).toString('base64');
    else out.tokenPlain = store.token;
  }
  try { await fs.writeFile(tokenFile(), JSON.stringify(out, null, 2), 'utf-8'); } catch { /* ignore */ }
}

export async function getAuthStatus() {
  await load();
  return {
    success: true,
    hasToken: !!store.token,
    username: store.username,
    uuid: store.uuid,
    savedAt: store.savedAt,
    verifiedAt: store.verifiedAt,
    lastError: store.lastError,
    encrypted: safeStorage.isEncryptionAvailable(),
    dashboardUrl: DASHBOARD_URL
  };
}

// Used by wynncraftApi.js AND updater.js on EVERY Wynncraft API request.
export async function getAccessToken() { await load(); return store.token || null; }
export async function authHeaders() {
  const t = await getAccessToken();
  return t ? { Authorization: 'Bearer ' + t } : {};
}

export async function invalidateSession(reason) {
  await load();
  if (!store.token) return;
  store.token = ''; store.username = null; store.uuid = null;
  store.savedAt = null; store.verifiedAt = null;
  store.lastError = reason || 'Your access token was rejected. Create a new one and paste it in Settings & Data.';
  await save();
}

// Only these mean "the key itself is bad". A 405 / 404 / 5xx does NOT.
const isAuthRejection = (res, j) => res.status === 401 || j?.error === 'InvalidTokenError';

// whoami returns a map keyed by player UUID: { "<uuid>": { username, ... } }.
// POST is tried first because the live route rejects GET (405).
async function whoami(token) {
  const headers = { ...UA, Authorization: 'Bearer ' + token };
  let last = null;
  for (const method of ['POST', 'GET']) {
    try {
      const res = await fetch(WHOAMI_URL, { method, headers, signal: AbortSignal.timeout(20000) });
      let j = null;
      try { j = await res.json(); } catch { /* no body */ }
      last = { res, j };
      if (res.status !== 405) break; // any real answer (200/401/403) stops us
    } catch (e) {
      last = { res: null, j: null };
      break; // network problem - no point trying the other method
    }
  }
  return last;
}

// Fallback proof that the token is accepted, even if whoami cannot resolve an
// identity. Returns true (accepted), false (rejected) or null (unknown).
async function probeAccepted(token) {
  try {
    const res = await fetch(PROBE_URL, {
      headers: { ...UA, Authorization: 'Bearer ' + token },
      signal: AbortSignal.timeout(15000)
    });
    let j = null;
    try { j = await res.json(); } catch { /* no body */ }
    if (isAuthRejection(res, j)) return false;
    return res.ok ? true : null;
  } catch {
    return null;
  }
}

function identityOf(j) {
  if (!j || typeof j !== 'object') return { uuid: null, username: null };
  const entries = Object.entries(j).filter(([, v]) => v && typeof v === 'object' && v.username);
  if (!entries.length) return { uuid: null, username: null };
  return { uuid: entries[0][0], username: entries[0][1].username };
}

// Central verification used by both "Save & Connect" and "Test".
async function resolveVerification(token) {
  const w = await whoami(token);
  if (w && w.res) {
    if (isAuthRejection(w.res, w.j)) {
      return { state: 'rejected', message: w.j?.detail || 'The API rejected that token. It is only shown once at creation - if you lost it, create a new one.' };
    }
    if (w.res.ok) {
      const id = identityOf(w.j);
      if (id.username) return { state: 'identity', uuid: id.uuid, username: id.username, message: null };
      return {
        state: 'accepted', uuid: null, username: null,
        message: 'Token accepted, but no player identity came back. If the token has Public Mode ON it acts as a guest - create one with Public Mode OFF.'
      };
    }
  }
  // Identity route unavailable (405 on both methods, 404, 5xx, offline...).
  const acc = await probeAccepted(token);
  if (acc === false) return { state: 'rejected', message: 'The API rejected that token. Create a new one in the dashboard and paste it here.' };
  if (acc === true) return { state: 'accepted', uuid: null, username: null, message: null };
  return { state: 'unknown', message: 'Token saved, but the API could not be reached to verify it. Press Test when you are online.' };
}

const cleanToken = (v) => String(v || '').replace(/^bearer\s+/i, '').replace(/\s+/g, '');

export async function setToken(rawToken) {
  await load();
  const token = cleanToken(rawToken);
  if (!token) return { success: false, error: 'Paste your access token first.' };
  if (token.length < 16) return { success: false, error: 'That does not look like an access token - copy the whole value from the dashboard.' };

  const v = await resolveVerification(token);
  if (v.state === 'rejected') return { success: false, error: v.message };

  store.token = token;
  store.savedAt = new Date().toISOString();
  store.username = v.username || null;
  store.uuid = v.uuid || null;
  store.verifiedAt = (v.state === 'identity' || v.state === 'accepted') ? new Date().toISOString() : null;
  store.lastError = v.message;
  await save();
  return getAuthStatus();
}

export async function verifySession() {
  await load();
  if (!store.token) return { success: false, error: 'No token saved.' };
  const v = await resolveVerification(store.token);
  if (v.state === 'rejected') {
    await invalidateSession('Your access token is no longer valid (deleted in the dashboard?). Create a new one and paste it here.');
    return { success: false, error: store.lastError };
  }
  if (v.state === 'unknown') return { success: false, error: v.message };
  if (v.username) { store.username = v.username; store.uuid = v.uuid; }
  store.verifiedAt = new Date().toISOString();
  store.lastError = v.message;
  await save();
  return getAuthStatus();
}

export async function clearToken() {
  await load();
  store.token = ''; store.username = null; store.uuid = null;
  store.savedAt = null; store.verifiedAt = null; store.lastError = null;
  await save();
  return getAuthStatus();
}