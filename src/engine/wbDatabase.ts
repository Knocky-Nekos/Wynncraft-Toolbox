// The ENGINE's own tables are the single source of truth for Builder + Crafting.
import { createSignal, createEffect } from 'solid-js';
import { unwrap } from 'solid-js/store';
import { globalState } from '../store/itemStore';
import { engineStatus, recoverEngine } from './wbEngine';
import { repairMojibake } from './itemNormalize';

export const [engineItems, setEngineItems] = createSignal<any[]>([]);
export const [engineIngredients, setEngineIngredients] = createSignal<any[]>([]);
export const [engineDbReady, setEngineDbReady] = createSignal(false);

const norm = (s: any) => repairMojibake(String(s ?? '')).toLowerCase().replace(/[^a-z0-9]/g, '');

let itemNameResolver = new Map<string, string>();
let ingNameResolver = new Map<string, string>();

export function resolveEngineItemName(name: any): string | null {
  const n = norm(name);
  return n ? (itemNameResolver.get(n) || null) : null;
}
export function resolveEngineIngredientName(name: any): string | null {
  const n = norm(name);
  return n ? (ingNameResolver.get(n) || null) : null;
}
export function isEngineIngredient(name: any): boolean {
  return !!resolveEngineIngredientName(name);
}

const ENGINE_TABLE_READ = `(() => { try {
const out = [];
const grab = (map, kind) => {
  if (!map || typeof map.entries !== 'function') return;
  for (const entry of map.entries()) {
    const name = entry[0], it = entry[1];
    if (!it) continue;
    const sm = it.statMap;
    const stats = {};
    if (sm && typeof sm.entries === 'function') {
      for (const e of sm.entries()) {
        const v = e[1];
        if (typeof v === 'number' || typeof v === 'string' || typeof v === 'boolean') stats[e[0]] = v;
      }
    }
    let majors = [];
    try {
      const m = it.majorIds || (sm && sm.get && sm.get('majorIds'));
      if (m instanceof Set) majors = Array.from(m);
      else if (Array.isArray(m)) majors = m.slice();
      else if (m && typeof m === 'object') majors = Object.keys(m);
    } catch (e) {}
    out.push({ name: String(name), kind, type: String(it.type || (sm && sm.get && sm.get('type')) || ''), stats, majors });
  }
};
if (typeof itemMap !== 'undefined') grab(itemMap, 'item');
if (typeof tomeMap !== 'undefined') grab(tomeMap, 'tome');
return out;
} catch (e) { return null; } })()`;

function readEngineTable(): any[] | null {
  try {
    const frames = Array.from(document.querySelectorAll('iframe')) as HTMLIFrameElement[];
    for (const fr of frames) {
      const w = fr.contentWindow as any;
      if (!w) continue;
      let rows: any = null;
      try { rows = w.eval(ENGINE_TABLE_READ); } catch { continue; }
      if (Array.isArray(rows) && rows.length > 0) return rows;
    }
  } catch {}
  return null;
}

const num = (v: any): number => { const n = Number(v); return isFinite(n) ? n : 0; };
function range(v: any): { min: number; max: number } | null {
  if (v == null || v === '') return null;
  if (typeof v === 'number') return { min: v, max: v };
  if (typeof v === 'object') {
    const mn = v.min ?? v.minimum, mx = v.max ?? v.maximum;
    if (mn != null || mx != null) return { min: num(mn ?? mx), max: num(mx ?? mn) };
    return null;
  }
  const m = String(v).match(/(-?\d+(?:\.\d+)?)\s*[-–]\s*(-?\d+(?:\.\d+)?)/);
  if (m) return { min: num(m[1]), max: num(m[2]) };
  const n = Number(v);
  return isFinite(n) ? { min: n, max: n } : null;
}

const BASE_KEYS = new Set([
  'displayName','name','internalName','type','subType','tier','rarity','lvl','level',
  'strReq','dexReq','intReq','defReq','agiReq','slots','powderSlots',
  'nDam','eDam','tDam','wDam','fDam','aDam','atkSpd','hp','hpBase',
  'eDef','tDef','wDef','fDef','aDef','classReq','restrict','restriction','set','majorIds'
]);

function fromStatMap(row: any): any {
  const s = row.stats || {};
  const g = (...keys: string[]) => { for (const k of keys) if (s[k] !== undefined) return s[k]; return undefined; };
  const type = String(row.type || g('type') || '').toLowerCase();
  const isTome = row.kind === 'tome' || /tome$/.test(type);
  const item: any = {
    displayName: row.name, name: row.name,
    type: isTome ? 'tome' : type, subType: type,
    tier: String(g('tier') || 'normal').toLowerCase(), rarity: String(g('tier') || 'normal').toLowerCase(),
    requirements: {
      level: num(g('lvl','level')),
      strength: num(g('strReq')), dexterity: num(g('dexReq')), intelligence: num(g('intReq')),
      defence: num(g('defReq')), agility: num(g('agiReq'))
    },
    powderSlots: num(g('slots','powderSlots')),
    identifications: {}, base: {}
  };
  const nd = range(g('nDam')); if (nd) item.base.baseDamage = nd;
  for (const [k, el] of [['eDam','Earth'],['tDam','Thunder'],['wDam','Water'],['fDam','Fire'],['aDam','Air']] as [string,string][]) {
    const r = range(g(k)); if (r) item.base['base' + el + 'Damage'] = r;
  }
  const spd = g('atkSpd'); if (spd) item.base.baseAttackSpeed = String(spd).toUpperCase();
  const hp = num(g('hp','hpBase')); if (hp) item.base.baseHealth = hp;
  for (const [k, el] of [['eDef','Earth'],['tDef','Thunder'],['wDef','Water'],['fDef','Fire'],['aDef','Air']] as [string,string][]) {
    const d = num(g(k)); if (d) item.base['base' + el + 'Defence'] = d;
  }
  for (const [k, v] of Object.entries(s)) {
    if (BASE_KEYS.has(k) || typeof v !== 'number' || v === 0) continue;
    item.identifications[k] = v;
  }
  if (Array.isArray(row.majors) && row.majors.length) {
    item.majorIds = {};
    for (const m of row.majors) item.majorIds[String(m)] = '';
  }
  return item;
}

// Internal names are unique per item and MUST win the lookup. An ascended
// "Masterwork X" entry has displayName "X" (the plain name); if display names
// were indexed first it would steal the plain-name key from the real normal
// item, making the normal weapon unreachable. So: internal names first, then
// display names / generic names only fill keys that are still free.
function buildApiIndex(list: any[]): Map<string, any> {
  const idx = new Map<string, any>();
  for (const it of list) {
    const n = norm(it?.internalName);
    if (n && !idx.has(n)) idx.set(n, it);
  }
  for (const it of list) {
    const n = norm(it?.displayName);
    if (n && !idx.has(n)) idx.set(n, it);
  }
  for (const it of list) {
    const n = norm(it?.name);
    if (n && !idx.has(n)) idx.set(n, it);
  }
  return idx;
}

let loading = false;
export async function loadEngineItems(force = false): Promise<void> {
  if (loading) return;
  if (engineDbReady() && !force) return;
  loading = true;
  try {
    let rows: any[] | null = null;
    for (let i = 0; i < 40 && !rows; i++) {
      rows = readEngineTable();
      if (!rows) await new Promise(r => setTimeout(r, 300));
    }
    if (!rows || !rows.length) return;
    const apiIdx = buildApiIndex(Object.values(unwrap(globalState.items) || {}));
    const pool: any[] = [];
    const resolver = new Map<string, string>();
    for (const row of rows) {
      const api = apiIdx.get(norm(row.name));
      let card: any;
      if (api) {
        card = JSON.parse(JSON.stringify(api));
        card.displayName = row.name;
        card.name = row.name;
      } else {
        card = fromStatMap(row);
      }
      pool.push(card);
      const exact = String(row.name);
      for (const k of [row.name, card.displayName, card.internalName, card.name]) {
        const n = norm(k);
        if (n && !resolver.has(n)) resolver.set(n, exact);
      }
    }
    itemNameResolver = resolver;
    setEngineItems(pool);
    setEngineDbReady(true);
  } finally {
    loading = false;
  }
}

export function loadEngineIngredients(): void {
  const wb: any = unwrap((globalState as any).wb_ingreds);
  if (!wb) return;
  const entries: { name: string; data: any }[] = [];
  if (Array.isArray(wb)) {
    for (const it of wb) { const nm = it?.displayName || it?.name; if (nm) entries.push({ name: String(nm), data: it }); }
  } else if (typeof wb === 'object') {
    for (const [k, v] of Object.entries(wb)) {
      const nm = (v as any)?.displayName || (v as any)?.name || k;
      entries.push({ name: String(nm), data: v });
    }
  }
  if (!entries.length) return;
  const apiIdx = buildApiIndex(Object.values(unwrap(globalState.ingredients) || {}));
  const pool: any[] = [];
  const resolver = new Map<string, string>();
  for (const e of entries) {
    const n = norm(e.name);
    if (!n) continue;
    resolver.set(n, e.name);
    const api = apiIdx.get(n);
    let card: any;
    if (api) {
      card = JSON.parse(JSON.stringify(api));
      card.displayName = e.name; card.name = e.name;
    } else {
      card = { displayName: e.name, name: e.name, type: 'ingredient', tier: 'Normal', requirements: { level: 0 }, identifications: {}, ...(typeof e.data === 'object' && e.data ? e.data : {}) };
      card.displayName = e.name; card.name = e.name;
    }
    pool.push(card);
  }
  ingNameResolver = resolver;
  setEngineIngredients(pool);
}

// Reload to the newest data right after an in-app database update.
let lastDb = -1;
if (typeof window !== 'undefined') {
  createEffect(() => {
    const v = globalState.dbVersion;
    if (!globalState.isLoaded) return;
    loadEngineIngredients();
    if (lastDb !== -1 && v !== lastDb) {
      setEngineDbReady(false);
      if (engineStatus() === 'ready') recoverEngine();
    }
    lastDb = v;
  });
  createEffect(() => {
    if (engineStatus() === 'ready' && globalState.isLoaded) loadEngineItems();
  });
}