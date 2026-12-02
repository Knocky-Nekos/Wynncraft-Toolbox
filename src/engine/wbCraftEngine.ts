// src/engine/wbCraftEngine.ts
// The real WynnCrafter engine in its own invisible frame.
// Craft maths is a pure function call, run through a latest-wins pump with a hard
// timeout so it can never latch, and a failed init is always retryable.
import { createSignal } from 'solid-js';

export type CraftStatus = 'idle' | 'loading' | 'ready' | 'unavailable';
export const [craftStatus, setCraftStatus] = createSignal<CraftStatus>('idle');
export const [craftNote, setCraftNote] = createSignal<string | null>(null);

const CRAFTER = './wb/crafter/index.html';

let frame: HTMLIFrameElement | null = null;
let ready = false;
let loadSeq = 0;
let initPromise: Promise<boolean> | null = null;

let computing = false;
let latestReq: CraftRequest | null = null;
let waiters: ((r: CraftResult | null) => void)[] = [];

const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));
const win = () => frame?.contentWindow as any;
function ev(code: string): any { try { return win()?.eval(code); } catch { return undefined; } }

export interface CraftRequest {
  hash: string;
  recipeType: string;
  isWeapon: boolean;
  isConsumable: boolean;
}

export interface CraftResult {
  name: string | null;
  level: number;
  health: number;
  durability: number;
  duration: number;
  charges: number;
  powderSlots: number;
  attackSpeed: string | null;
  damages: Record<string, { min: number; max: number; lowMin?: number; lowMax?: number }>;
  defences: Record<string, number>;
  identifications: Record<string, { min: number; max: number }>;
  reqs: { strength: number; dexterity: number; intelligence: number; defence: number; agility: number };
  dpsRange: string | null;
  averageDps: number;
}

function nextLoad(fr: HTMLIFrameElement, ms: number): Promise<boolean> {
  return new Promise(resolve => {
    let done = false;
    const finish = (ok: boolean) => {
      if (done) return;
      done = true;
      clearTimeout(t);
      fr.removeEventListener('load', on);
      resolve(ok);
    };
    const on = () => finish(true);
    const t = setTimeout(() => finish(false), ms);
    fr.addEventListener('load', on);
  });
}

const PROBE = `(() => { try {
  return typeof decodeCraft === 'function'
      && typeof encodeCraft === 'function'
      && (typeof recipeMap !== 'undefined' || typeof recipeIDMap !== 'undefined');
} catch (e) { return false; } })()`;

async function waitReady(ms: number): Promise<boolean> {
  const t0 = Date.now();
  while (Date.now() - t0 < ms) {
    await sleep(120);
    const w = win();
    if (!w) continue;
    let href = '';
    try { href = String(w.location?.href || ''); } catch {}
    if (!href || href === 'about:blank') continue;
    try { if (w.document?.getElementById('root')) return false; } catch {}
    try { w.confirm = () => false; w.alert = () => {}; w.prompt = () => null; } catch {}
    if (ev(PROBE) === true) { ready = true; return true; }
  }
  return false;
}

export function initCraftEngine(): Promise<boolean> {
  if (initPromise) return initPromise;
  try { if (window.self !== window.top) return Promise.resolve(false); } catch { return Promise.resolve(false); }
  setCraftStatus('loading');
  const p = (async () => {
    if (!frame) {
      const f = document.createElement('iframe');
      f.setAttribute('aria-hidden', 'true');
      f.title = 'WynnCrafter engine';
      f.style.cssText = 'position:fixed;left:-99999px;top:0;width:1200px;height:900px;border:0;visibility:hidden;pointer-events:none;';
      loadSeq++;
      const loaded = nextLoad(f, 25000);
      f.src = `${CRAFTER}?r=${loadSeq}`;
      document.body.appendChild(f);
      frame = f;
      await loaded;
    }
    const ok = await waitReady(25000);
    if (ok) { setCraftStatus('ready'); setCraftNote(null); }
    else {
      setCraftStatus('unavailable');
      setCraftNote('Crafter engine unavailable - using built-in maths. Press Retry to load exact parity.');
    }
    return ok;
  })();
  initPromise = p;
  // A failed start must never be cached: allow the next call to retry.
  p.then(ok => { if (!ok) { initPromise = null; ready = false; } })
   .catch(() => { initPromise = null; ready = false; });
  return p;
}

export function retryCraftEngine(): Promise<boolean> {
  initPromise = null;
  ready = false;
  if (frame) { try { frame.remove(); } catch {} frame = null; }
  setCraftNote(null);
  return initCraftEngine();
}

const READ_CRAFT = (hash: string) => `(() => {
  try {
    const G = (n) => { try { return eval(n); } catch (e) { return undefined; } };
    if (typeof decodeCraft !== 'function') return { err: 'decodeCraft missing' };
    const craft = decodeCraft({ hash: ${JSON.stringify(hash)} });
    if (!craft || !craft.statMap) return { err: 'decode returned nothing' };
    const m = craft.statMap;
    const num = (k) => { const v = m.get(k); return typeof v === 'number' && isFinite(v) ? v : 0; };
    const out = {
      name: m.get('displayName') || m.get('name') || null,
      level: num('lvl'),
      health: num('hp'),
      durability: num('dura'),
      duration: num('duration'),
      charges: num('charges'),
      powderSlots: num('slots'),
      attackSpeed: m.get('atkSpd') || null,
      damages: {}, defences: {}, identifications: {},
      reqs: { strength: num('strReq'), dexterity: num('dexReq'), intelligence: num('intReq'),
              defence: num('defReq'), agility: num('agiReq') },
      dpsRange: null, averageDps: 0
    };
    const pair = (v) => {
      if (v == null) return null;
      if (typeof v === 'string') {
        const p = v.split('-').map(Number);
        if (p.length === 2 && p.every(x => isFinite(x))) return { min: p[0], max: p[1] };
        const n = Number(v); return isFinite(n) ? { min: n, max: n } : null;
      }
      if (Array.isArray(v)) {
        if (Array.isArray(v[0]) && Array.isArray(v[1])) {
          return { lowMin: Number(v[0][0])||0, lowMax: Number(v[0][1])||0,
                   min: Number(v[1][0])||0, max: Number(v[1][1])||0 };
        }
        return { min: Number(v[0])||0, max: Number(v[1])||0 };
      }
      if (typeof v === 'number') return { min: v, max: v };
      if (typeof v === 'object' && v.min !== undefined) return { min: Number(v.min)||0, max: Number(v.max)||0 };
      return null;
    };
    const EL = [['n','neutral'],['e','earth'],['t','thunder'],['w','water'],['f','fire'],['a','air']];
    for (const [k, name] of EL) {
      const d = pair(m.get(k + 'Dam'));
      if (d && (d.min !== 0 || d.max !== 0)) out.damages[name] = d;
      out.defences[name] = num(k + 'Def');
    }
    const rolls = m.get('maxRolls');
    const lo = m.get('minRolls');
    if (rolls && typeof rolls.entries === 'function') {
      for (const [k, v] of rolls.entries()) {
        if (typeof v !== 'number' || v === 0) continue;
        const l = (lo && typeof lo.get === 'function') ? Number(lo.get(k)) : v;
        out.identifications[k] = { min: isFinite(l) ? l : v, max: v };
      }
    }
    const ids = m.get('ids');
    if (ids && typeof ids.entries === 'function') {
      for (const [k, v] of ids.entries()) {
        if (v && typeof v === 'object' && v.min !== undefined) out.identifications[k] = { min: Number(v.min)||0, max: Number(v.max)||0 };
        else if (typeof v === 'number' && v !== 0) out.identifications[k] = { min: v, max: v };
      }
    }
    try {
      const APS = { SUPER_SLOW:0.51, VERY_SLOW:0.83, SLOW:1.5, NORMAL:2.05, FAST:2.5, VERY_FAST:3.1, SUPER_FAST:4.3 };
      const aps = APS[String(out.attackSpeed||'NORMAL').toUpperCase()] || 2.05;
      let lo2 = 0, hi = 0;
      for (const k in out.damages) {
        const d = out.damages[k];
        lo2 += ((d.lowMin !== undefined ? d.lowMin : d.min) + (d.lowMax !== undefined ? d.lowMax : d.max)) / 2;
        hi += (d.min + d.max) / 2;
      }
      if (hi > 0) { out.averageDps = hi * aps; out.dpsRange = (lo2*aps).toFixed(3) + '\\u2192' + (hi*aps).toFixed(3); }
    } catch (e) {}
    return out;
  } catch (e) { return { err: String(e && e.message || e) }; }
})()`;

function withTimeout<T>(p: Promise<T>, ms: number, fallback: T): Promise<T> {
  return new Promise(resolve => {
    let done = false;
    const t = setTimeout(() => { if (!done) { done = true; resolve(fallback); } }, ms);
    p.then(v => { if (!done) { done = true; clearTimeout(t); resolve(v); } })
     .catch(() => { if (!done) { done = true; clearTimeout(t); resolve(fallback); } });
  });
}

async function runOne(req: CraftRequest): Promise<CraftResult | null> {
  try {
    if (!ready) {
      const ok = await initCraftEngine();
      if (!ok) return null;
    }
    const raw = ev(READ_CRAFT(req.hash));
    if (!raw || raw.err) {
      if (raw?.err) setCraftNote('Crafter engine: ' + raw.err + ' - using built-in maths.');
      return null;
    }
    setCraftNote(null);
    return raw as CraftResult;
  } catch {
    return null;
  }
}

async function pump() {
  if (computing) return;
  computing = true;
  try {
    while (latestReq) {
      const req = latestReq;
      latestReq = null;
      const res = await withTimeout(runOne(req), 14000, null);
      const ws = waiters;
      waiters = [];
      ws.forEach(w => { try { w(res); } catch {} });
    }
  } finally {
    computing = false;
    if (latestReq) setTimeout(pump, 0);
  }
}

export function computeCraft(req: CraftRequest): Promise<CraftResult | null> {
  latestReq = req;
  return new Promise(resolve => {
    waiters.push(resolve);
    pump();
  });
}

export function craftHashFromUrl(url: string): string | null {
  let p = String(url || '').trim();
  if (!p) return null;
  if (p.includes('#')) p = p.split('#')[1];
  if (p.startsWith('CR-')) p = p.substring(3);
  if (!p || !/^[0-9A-Za-z+-]+$/.test(p)) return null;
  return p;
}