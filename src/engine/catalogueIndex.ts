// src/engine/catalogueIndex.ts
// The catalogue is indexed ONCE per database load, not on every keystroke.
// Major IDs come from the item data AND the Major ID database; if the item feed
// omits them, they are read from the live engine. The Major ID picker only
// offers IDs that at least one ITEM actually has - database-only entries are
// kept as label sources but never listed.
import { createEffect, createRoot, createSignal } from 'solid-js';
import { unwrap } from 'solid-js/store';
import { globalState } from '../store/itemStore';

export type CatalogueKind = 'items' | 'tomes' | 'ingredients';
export type MatchMode = 'all' | 'any';
export type SortMode =
  | 'level-desc' | 'level-asc'
  | 'name-asc' | 'name-desc'
  | 'dps-desc' | 'dps-asc'
  | 'stat-desc' | 'stat-asc';

export interface IdFilter { id: string; min: string; max: string; }

export interface CatalogueEntry {
  key: string;
  item: any;
  kind: CatalogueKind;
  name: string;
  search: string;
  level: number;
  rarity: string;
  typeKey: string;
  subKey: string;
  isWeapon: boolean;
  attackSpeed: string;
  dps: number;
  elements: string[];
  elementKey: string;
  reqs: string[];
  reqKey: string;
  powderSlots: number;
  sets: string[];
  tier: number;
  skills: string[];
  ids: Record<string, number>;
  idKeys: string[];
  majors: string[];
}

export interface MajorOption { key: string; label: string; count: number; }

export interface CatalogueIndex {
  key: string;
  items: CatalogueEntry[];
  tomes: CatalogueEntry[];
  ingredients: CatalogueEntry[];
  idOptions: Record<CatalogueKind, { id: string; label: string }[]>;
  majorOptions: MajorOption[];
  sets: string[];
  tomesHidden: number;
}

export interface CatalogueQuery {
  kind: CatalogueKind;
  search: string;
  rarities: string[];
  types: string[];
  speeds: string[];
  skills: string[];
  set: string;
  ids: IdFilter[];
  majors: string[];
  matchMode: MatchMode;
  elements: string[];
  reqs: string[];
  powders: string;
  minLevel: string;
  maxLevel: string;
  minDps: string;
  maxDps: string;
  sort: SortMode;
  sortStat: string;
}

const GEAR_TYPES = ['armour', 'armor', 'accessory', 'helmet', 'chestplate', 'leggings', 'boots', 'ring', 'bracelet', 'necklace'];
const WEAPON_TYPES = ['bow', 'spear', 'wand', 'dagger', 'relik'];
const TOME_KEYS = ['tome', 'weapontome', 'armourtome', 'armortome', 'guildtome', 'expertisetome', 'mysticismtome', 'marathontome', 'lootruntome'];
const SPEED_MAP: Record<string, string> = {
  SUPERSLOW: 'SUPER_SLOW', VERYSLOW: 'VERY_SLOW', SLOW: 'SLOW', NORMAL: 'NORMAL',
  FAST: 'FAST', VERYFAST: 'VERY_FAST', SUPERFAST: 'SUPER_FAST'
};
const POSITION_KEYS = ['left', 'right', 'above', 'under', 'touching', 'notTouching'];

const norm = (s: any) => String(s ?? '').toLowerCase().replace(/_/g, '');
const majorNorm = (s: any) => String(s ?? '').toLowerCase().replace(/[^a-z0-9]/g, '');
const nameNorm = (s: any) => String(s ?? '').toLowerCase().replace(/[^a-z0-9]/g, '');

export const formatIdName = (key: string): string => {
  if (!key) return '';
  if (POSITION_KEYS.includes(key)) {
    const cleaned = key.replace(/([A-Z])/g, ' $1').trim();
    return 'Effectiveness ' + cleaned.charAt(0).toUpperCase() + cleaned.slice(1).toLowerCase();
  }
  let cleaned = String(key).replace(/_/g, ' ');
  cleaned = cleaned.replace(/([a-z])([A-Z])/g, '$1 $2');
  cleaned = cleaned.replace(/([rR]aw)([0-9])/g, '$1 $2');
  return cleaned.split(' ').map(w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()).join(' ');
};

export const formatMajorName = (key: string): string => {
  if (!key) return '';
  const cleaned = String(key).replace(/_/g, ' ').replace(/([a-z])([A-Z])/g, '$1 $2');
  return cleaned.split(' ').filter(Boolean).map(w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()).join(' ');
};

const numValue = (v: any): number => {
  if (v === null || v === undefined) return 0;
  if (typeof v === 'object') {
    if (v.max !== undefined) return Number(v.max) || 0;
    if (v.raw !== undefined) return Number(v.raw) || 0;
    if (v.maximum !== undefined) return Number(v.maximum) || 0;
    if (v.min !== undefined) return Number(v.min) || 0;
    return 0;
  }
  return Number(v) || 0;
};

const avgDamage = (d: any): number => {
  if (d === null || d === undefined) return 0;
  if (typeof d === 'object') return ((Number(d.min) || 0) + (Number(d.max) || 0)) / 2;
  return Number(d) || 0;
};

const ingredientTier = (item: any): number => {
  if (typeof item.tier === 'number') return item.tier;
  if (typeof item.tier === 'string') {
    if (item.tier.includes('3')) return 3;
    if (item.tier.includes('2')) return 2;
    if (item.tier.includes('1')) return 1;
    if (item.tier.includes('0')) return 0;
    const parsed = parseInt(item.tier, 10);
    if (!isNaN(parsed)) return parsed;
  }
  return 0;
};

const collectElements = (item: any): string[] => {
  const arr: string[] = [];
  const b = item.base || {};
  const dmg = (v: any) => v && ((v.min !== undefined && v.min !== 0) || (v.max !== undefined && v.max !== 0) || (typeof v === 'number' && v !== 0));
  const def = (v: any) => v && Number(v) !== 0;
  if (dmg(b.baseDamage) || dmg(item.damage)) arr.push('neutral');
  if (dmg(b.baseEarthDamage) || dmg(item.earthDamage) || def(b.baseEarthDefence) || def(item.earthDefence)) arr.push('earth');
  if (dmg(b.baseThunderDamage) || dmg(item.thunderDamage) || def(b.baseThunderDefence) || def(item.thunderDefence)) arr.push('thunder');
  if (dmg(b.baseWaterDamage) || dmg(item.waterDamage) || def(b.baseWaterDefence) || def(item.waterDefence)) arr.push('water');
  if (dmg(b.baseFireDamage) || dmg(item.fireDamage) || def(b.baseFireDefence) || def(item.fireDefence)) arr.push('fire');
  if (dmg(b.baseAirDamage) || dmg(item.airDamage) || def(b.baseAirDefence) || def(item.airDefence)) arr.push('air');
  if (Array.isArray(item.elements)) {
    for (const e of item.elements) {
      const lower = String(e).toLowerCase();
      if (!arr.includes(lower)) arr.push(lower);
    }
  }
  return arr;
};

const collectReqs = (item: any): string[] => {
  const r = item.requirements || {};
  const out: string[] = [];
  if ((r.strength || 0) > 0) out.push('strength');
  if ((r.dexterity || 0) > 0) out.push('dexterity');
  if ((r.intelligence || 0) > 0) out.push('intelligence');
  if ((r.defense || r.defence || 0) > 0) out.push('defence');
  if ((r.agility || 0) > 0) out.push('agility');
  return out.sort();
};

const collectSets = (item: any): string[] => {
  const out: string[] = [];
  if (Array.isArray(item.sets)) for (const s of item.sets) if (s) out.push(String(s));
  if (item.set) out.push(String(item.set));
  return Array.from(new Set(out));
};

// Major IDs may arrive under several names / shapes depending on the feed.
const MAJOR_FIELDS = ['majorIds', 'majorIDs', 'majorId', 'majorID', 'majors', 'majorIdentifications'];
const rawMajorKeys = (item: any): string[] => {
  const out: string[] = [];
  for (const field of MAJOR_FIELDS) {
    const m = item?.[field];
    if (!m) continue;
    if (typeof m === 'string') { if (m.trim()) out.push(m.trim()); continue; }
    if (Array.isArray(m)) { for (const k of m) if (k) out.push(String(k)); continue; }
    if (m instanceof Set) { for (const k of m) if (k) out.push(String(k)); continue; }
    if (typeof m === 'object') { for (const k of Object.keys(m)) if (k) out.push(k); }
  }
  return out;
};

const collectMajors = (item: any): { keys: string[]; raw: string[] } => {
  const raw = rawMajorKeys(item);
  const seen = new Set<string>();
  const keys: string[] = [];
  const rawUnique: string[] = [];
  for (const r of raw) {
    const k = majorNorm(r);
    if (!k || seen.has(k)) continue;
    seen.add(k); keys.push(k); rawUnique.push(r);
  }
  return { keys, raw: rawUnique };
};

export function makeEntry(item: any, kind: CatalogueKind, index: number): CatalogueEntry {
  const name = String(item.displayName || item.name || item.internalName || 'Unknown Item');
  const typeKey = norm(item.type);
  const subKey = norm(item.subType);
  const isWeapon = typeKey === 'weapon' || WEAPON_TYPES.includes(subKey);
  const sets = collectSets(item);
  const rarity = kind === 'ingredients'
    ? 'ingredient'
    : (sets.length > 0 ? 'set' : String(item.rarity || item.tier || 'normal').toLowerCase());
  const rawSpeed = String(item.base?.baseAttackSpeed || item.attackSpeed || item.baseAttackSpeed || '').toUpperCase().replace(/[_ ]/g, '');
  const attackSpeed = SPEED_MAP[rawSpeed] || '';
  let dps = 0;
  if (item.averageDps) dps = Number(item.averageDps) || 0;
  else if (item.dps) dps = Number(item.dps) || 0;
  else dps = avgDamage(item.base?.baseDamage || item.base?.damage || item.damage);
  const ids: Record<string, number> = {};
  if (item.identifications && typeof item.identifications === 'object') {
    for (const [k, v] of Object.entries(item.identifications)) ids[k] = numValue(v);
  }
  if (kind === 'ingredients') {
    if (item.ingredientPositionModifiers) {
      for (const [k, v] of Object.entries(item.ingredientPositionModifiers)) ids[k] = numValue(v);
    }
    if (item.consumableOnlyIDs) {
      for (const [k, v] of Object.entries(item.consumableOnlyIDs)) ids[k] = numValue(v);
    }
    if (item.itemOnlyIDs) {
      for (const [k, v] of Object.entries(item.itemOnlyIDs)) {
        ids[k] = k === 'durabilityModifier' ? numValue(v) / 1000 : numValue(v);
      }
    }
  }
  const elements = collectElements(item);
  const reqs = collectReqs(item);
  const majors = collectMajors(item);
  const skillsRaw = Array.isArray(item.requirements?.skills) ? item.requirements.skills : (Array.isArray(item.skills) ? item.skills : []);
  return {
    key: kind + ':' + index + ':' + nameNorm(name),
    item,
    kind,
    name,
    search: name.toLowerCase(),
    level: Number(item.requirements?.level ?? item.level ?? 0) || 0,
    rarity,
    typeKey,
    subKey,
    isWeapon,
    attackSpeed,
    dps,
    elements,
    elementKey: elements.slice().sort().join('|'),
    reqs,
    reqKey: reqs.join('|'),
    powderSlots: Number(item.powderSlots) || 0,
    sets,
    tier: ingredientTier(item),
    skills: skillsRaw.map((s: any) => String(s).toLowerCase()),
    ids,
    idKeys: Object.keys(ids),
    majors: majors.keys
  };
}

export function buildCraftedEntries(builds: any[]): CatalogueEntry[] {
  const out: CatalogueEntry[] = [];
  const list = Array.isArray(builds) ? builds : [];
  list.forEach((b: any, i: number) => {
    if (b?.mainCategory !== 'Crafted Items' || !b.build) return;
    const raw = unwrap(b.build);
    const entry = makeEntry(raw, 'items', i);
    out.push({ ...entry, key: 'crafted:' + (b.id || i), rarity: 'crafted', sets: [], elementKey: entry.elements.slice().sort().join('|') });
  });
  return out;
}

const EMPTY_INDEX = (key: string): CatalogueIndex => ({
  key,
  items: [], tomes: [], ingredients: [],
  idOptions: { items: [], tomes: [], ingredients: [] },
  majorOptions: [], sets: [], tomesHidden: 0
});

let cache: CatalogueIndex | null = null;

// ---------------------------------------------------------------------------
// FALLBACK: if the item feed carries no major IDs at all, read them straight
// from the live Wynnbuilder engine's item table. Read-only, never mutates it.
// ---------------------------------------------------------------------------
const [engineMajorVersion, bumpEngineMajors] = createSignal(0);
let engineMajorTries = 0;
let engineMajorMap: Map<string, string[]> | null = null;

const ENGINE_MAJOR_READ = `(() => { try {
  if (typeof itemMap === 'undefined' || !itemMap) return null;
  const out = [];
  for (const entry of itemMap.entries()) {
    const name = entry[0], it = entry[1];
    if (!it) continue;
    let m = it.majorIds;
    if (!m) continue;
    let keys = [];
    if (m instanceof Set) keys = Array.from(m);
    else if (Array.isArray(m)) keys = m.slice();
    else if (typeof m === 'object') keys = Object.keys(m);
    else if (typeof m === 'string') keys = [m];
    keys = keys.map(String).filter(Boolean);
    if (keys.length) out.push([String(name), keys]);
  }
  return out;
} catch (e) { return null; } })()`;

function tryReadEngineMajors(): boolean {
  if (engineMajorMap || engineMajorTries > 40) return false;
  engineMajorTries++;
  try {
    const frames = Array.from(document.querySelectorAll('iframe')) as HTMLIFrameElement[];
    for (const fr of frames) {
      const w = fr.contentWindow as any;
      if (!w) continue;
      let rows: any = null;
      try { rows = w.eval(ENGINE_MAJOR_READ); } catch { continue; }
      if (!Array.isArray(rows) || rows.length === 0) continue;
      const map = new Map<string, string[]>();
      for (const row of rows) {
        if (!Array.isArray(row) || row.length < 2) continue;
        const keys = (row[1] || []).map(majorNorm).filter(Boolean);
        if (!keys.length) continue;
        map.set(nameNorm(row[0]), Array.from(new Set(keys)));
      }
      if (map.size > 0) {
        engineMajorMap = map;
        cache = null;
        bumpEngineMajors(v => v + 1);
        return true;
      }
    }
  } catch {}
  return false;
}

function buildIndex(): CatalogueIndex {
  const key = `${globalState.dbVersion}|${globalState.isLoaded ? 1 : 0}`;
  if (!globalState.isLoaded) return EMPTY_INDEX(key);
  const rawItems: any = unwrap(globalState.items) || {};
  const rawIngs: any = unwrap(globalState.ingredients) || {};
  const rawSets: any = unwrap(globalState.sets) || {};
  const rawMajid: any = unwrap(globalState.majid) || {};

  const items: CatalogueEntry[] = [];
  const tomes: CatalogueEntry[] = [];
  const ingredients: CatalogueEntry[] = [];
  const idKeys: Record<CatalogueKind, Set<string>> = {
    items: new Set<string>(), tomes: new Set<string>(), ingredients: new Set<string>()
  };

  // key -> { label, count }. Only IDs counted on at least one ITEM are offered
  // in the picker; database seeds contribute labels but never appear alone.
  const majorInfo = new Map<string, { label: string; count: number }>();
  const noteMajor = (k: string, label: string, counted: boolean) => {
    const cur = majorInfo.get(k);
    if (cur) { if (counted) cur.count++; return; }
    majorInfo.set(k, { label, count: counted ? 1 : 0 });
  };

  // Seed labels from the Major ID database (count 0 - not listed on their own).
  for (const [dbKey, def] of Object.entries(rawMajid)) {
    const k = majorNorm(dbKey);
    if (!k) continue;
    const label = String((def as any)?.displayName || (def as any)?.name || dbKey);
    noteMajor(k, formatMajorName(label), false);
  }

  let counter = 0;
  let sawItemMajors = false;

  const consider = (raw: any) => {
    if (!raw || typeof raw !== 'object') return;
    const typeKey = norm(raw.type);
    const subKey = norm(raw.subType);
    counter++;
    const attachMajors = (e: CatalogueEntry, counted: boolean) => {
      let keys = e.majors;
      if (!keys.length && engineMajorMap) {
        const hit = engineMajorMap.get(nameNorm(e.name));
        if (hit && hit.length) { keys = hit; e.majors = hit; }
      }
      if (!keys.length) return;
      if (counted) sawItemMajors = true;
      const raws = rawMajorKeys(raw);
      keys.forEach((k, i) => noteMajor(k, formatMajorName(raws[i] || k), counted));
    };
    if (typeKey === 'ingredient') {
      const e = makeEntry(raw, 'ingredients', counter);
      ingredients.push(e);
      e.idKeys.forEach(k => idKeys.ingredients.add(k));
      return;
    }
    const isTome = TOME_KEYS.includes(typeKey) || TOME_KEYS.includes(subKey) || /tome$/.test(subKey);
    if (isTome) {
      const e = makeEntry(raw, 'tomes', counter);
      tomes.push(e);
      e.idKeys.forEach(k => idKeys.tomes.add(k));
      attachMajors(e, false);
      return;
    }
    const isWeapon = typeKey === 'weapon' || WEAPON_TYPES.includes(subKey);
    const isGear = isWeapon || GEAR_TYPES.includes(typeKey) || GEAR_TYPES.includes(subKey);
    if (!isGear) return;
    const e = makeEntry(raw, 'items', counter);
    items.push(e);
    e.idKeys.forEach(k => idKeys.items.add(k));
    attachMajors(e, true);
  };

  for (const v of Object.values(rawItems)) consider(v);
  for (const v of Object.values(rawIngs)) consider(v);

  // No major IDs anywhere in the item feed? Ask the engine (once it is up).
  if (!sawItemMajors && !engineMajorMap) {
    setTimeout(() => { tryReadEngineMajors(); }, 1200);
  }

  // ---- Tome de-duplication -------------------------------------------------
  const tomeByName = new Map<string, CatalogueEntry>();
  const tomeScore = (e: CatalogueEntry) => e.level * 1000 + e.idKeys.length * 10 + e.majors.length;
  for (const e of tomes) {
    const k = nameNorm(e.name);
    const prev = tomeByName.get(k);
    if (!prev || tomeScore(e) > tomeScore(prev)) tomeByName.set(k, e);
  }
  const dedupedTomes = Array.from(tomeByName.values());
  const tomesHidden = tomes.length - dedupedTomes.length;

  // ---- Dropdown options ---------------------------------------------------
  // Only Major IDs that exist on at least one item, alphabetical.
  const majorOptions: MajorOption[] = Array.from(majorInfo.entries())
    .filter(([, v]) => v.count > 0)
    .map(([k, v]) => ({ key: k, label: v.label, count: v.count }))
    .sort((a, b) => a.label.localeCompare(b.label));

  const toOptions = (set: Set<string>) => Array.from(set)
    .map(id => ({ id, label: formatIdName(id) }))
    .sort((a, b) => a.label.localeCompare(b.label));

  return {
    key,
    items,
    tomes: dedupedTomes,
    ingredients,
    idOptions: {
      items: toOptions(idKeys.items),
      tomes: toOptions(idKeys.tomes),
      ingredients: toOptions(idKeys.ingredients)
    },
    majorOptions,
    sets: Object.keys(rawSets).sort(),
    tomesHidden
  };
}

export function getCatalogueIndex(): CatalogueIndex {
  const key = `${globalState.dbVersion}|${globalState.isLoaded ? 1 : 0}|${engineMajorVersion()}`;
  if (cache && cache.key === key) return cache;
  const built = buildIndex();
  cache = { ...built, key };
  return cache;
}

// ---- Fast query -----------------------------------------------------------
export function runQuery(index: CatalogueIndex, q: CatalogueQuery, crafted: CatalogueEntry[] = []): CatalogueEntry[] {
  let pool = q.kind === 'items' ? index.items : q.kind === 'tomes' ? index.tomes : index.ingredients;
  if (q.kind === 'items' && q.rarities.includes('crafted') && crafted.length) pool = pool.concat(crafted);
  if (pool.length === 0) return [];

  const search = q.search.trim().toLowerCase();
  const minLvl = q.minLevel !== '' ? (parseInt(q.minLevel) || 0) : 0;
  const maxLvl = q.maxLevel !== '' ? (parseInt(q.maxLevel) || 150) : 150;
  const minDps = q.minDps !== '' ? parseFloat(q.minDps) : null;
  const maxDps = q.maxDps !== '' ? parseFloat(q.maxDps) : null;
  const weaponFilterActive = q.kind === 'items' && (q.types.length === 0 || q.types.some(t => WEAPON_TYPES.includes(t)));
  const rarities = q.rarities;
  const types = q.types.map(t => norm(t));
  const speeds = q.speeds;
  const skills = q.skills.map(s => s.toLowerCase());
  const elementKey = q.elements.length ? q.elements.slice().sort().join('|') : '';
  const reqKey = q.reqs.length ? q.reqs.slice().sort().join('|') : '';
  const specificSet = q.set;
  const isIngredients = q.kind === 'ingredients';

  let powderExact = -1;
  let powderMin = -1;
  if (q.powders !== '') {
    if (q.powders === '6+') powderMin = 6;
    else powderExact = parseInt(q.powders) || 0;
  }

  const idFilters = q.ids.map(f => ({
    id: f.id,
    presence: f.min.trim() === '' && f.max.trim() === '',
    min: f.min.trim() === '' ? -Infinity : Number(f.min),
    max: f.max.trim() === '' ? Infinity : Number(f.max)
  }));
  const majors = q.majors.map(majorNorm).filter(Boolean);
  const anyMode = q.matchMode === 'any';
  const hasGroup = idFilters.length > 0 || majors.length > 0;

  const out: CatalogueEntry[] = [];
  for (let i = 0; i < pool.length; i++) {
    const e = pool[i];
    if (search && !e.search.includes(search)) continue;
    if (e.level < minLvl || e.level > maxLvl) continue;
    if (isIngredients) {
      if (types.length > 0 && !types.includes(String(e.tier))) continue;
      if (skills.length > 0 && !skills.some(s => e.skills.includes(s))) continue;
    } else {
      if (types.length > 0 && !types.some(t => e.typeKey === t || e.subKey === t)) continue;
      if (rarities.length > 0 && !rarities.includes(e.rarity)) continue;
      if (specificSet && !e.sets.includes(specificSet)) continue;
      if (e.isWeapon && speeds.length > 0 && !speeds.includes(e.attackSpeed)) continue;
      if (weaponFilterActive && (minDps !== null || maxDps !== null)) {
        if (minDps !== null && e.dps < minDps) continue;
        if (maxDps !== null && e.dps > maxDps) continue;
      }
      if (elementKey && e.elementKey !== elementKey) continue;
      if (reqKey && e.reqKey !== reqKey) continue;
      if (powderMin >= 0 && e.powderSlots < powderMin) continue;
      if (powderExact >= 0 && e.powderSlots !== powderExact) continue;
    }
    if (hasGroup) {
      let matched = 0;
      let total = 0;
      let failed = false;
      for (let j = 0; j < idFilters.length; j++) {
        const f = idFilters[j];
        total++;
        const v = e.ids[f.id];
        let ok = false;
        if (v !== undefined) ok = f.presence ? v !== 0 : (v >= f.min && v <= f.max);
        if (ok) matched++;
        else if (!anyMode) { failed = true; break; }
      }
      if (!failed) {
        for (let j = 0; j < majors.length; j++) {
          total++;
          const ok = e.majors.includes(majors[j]);
          if (ok) matched++;
          else if (!anyMode) { failed = true; break; }
        }
      }
      if (failed) continue;
      if (anyMode && matched === 0) continue;
      if (!anyMode && matched !== total) continue;
    }
    out.push(e);
  }

  const byName = (a: CatalogueEntry, b: CatalogueEntry) => a.name.localeCompare(b.name);
  const statOf = (e: CatalogueEntry, id: string): number | null =>
    (id && e.ids[id] !== undefined) ? e.ids[id] : null;

  switch (q.sort) {
    case 'level-asc':
      out.sort((a, b) => a.level - b.level || byName(a, b));
      break;
    case 'name-asc':
      out.sort(byName);
      break;
    case 'name-desc':
      out.sort((a, b) => byName(b, a));
      break;
    case 'dps-desc':
      out.sort((a, b) => b.dps - a.dps || b.level - a.level || byName(a, b));
      break;
    case 'dps-asc':
      out.sort((a, b) => a.dps - b.dps || a.level - b.level || byName(a, b));
      break;
    case 'stat-desc': {
      const id = q.sortStat;
      out.sort((a, b) => {
        const av = statOf(a, id), bv = statOf(b, id);
        if (av === null && bv === null) return byName(a, b);
        if (av === null) return 1;
        if (bv === null) return -1;
        return bv - av || b.level - a.level || byName(a, b);
      });
      break;
    }
    case 'stat-asc': {
      const id = q.sortStat;
      out.sort((a, b) => {
        const av = statOf(a, id), bv = statOf(b, id);
        if (av === null && bv === null) return byName(a, b);
        if (av === null) return 1;
        if (bv === null) return -1;
        return av - bv || b.level - a.level || byName(a, b);
      });
      break;
    }
    default:
      out.sort((a, b) => b.level - a.level || byName(a, b));
  }
  return out;
}

// Warm the index as soon as the database finishes loading.
if (typeof window !== 'undefined') {
  createRoot(() => {
    createEffect(() => {
      const version = globalState.dbVersion;
      if (!globalState.isLoaded || version < 0) return;
      engineMajorMap = null;
      engineMajorTries = 0;
      setTimeout(() => { try { getCatalogueIndex(); } catch {} }, 0);
    });
  });
}