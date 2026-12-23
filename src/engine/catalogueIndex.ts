import { createEffect, createRoot, createSignal } from 'solid-js';
import { unwrap } from 'solid-js/store';
import { globalState } from '../store/itemStore';
import { readAttackSpeed, readDps, readHealth, readDurability, readLevel, readPowderSlots } from './itemNormalize';

export type CatalogueKind = 'items' | 'tomes' | 'ingredients' | 'aspects';
export type MatchMode = 'all' | 'any';
export type SortMode =
  | 'level-desc' | 'level-asc'
  | 'name-asc' | 'name-desc'
  | 'dps-desc' | 'dps-asc'
  | 'health-desc' | 'health-asc'
  | 'rarity-desc' | 'rarity-asc'
  | 'stat-desc' | 'stat-asc';

export interface IdFilter { id: string; min: string; max: string; }

export interface AspectTierInfo { label: string; desc: string; }

export interface CatalogueEntry {
  key: string;
  item: any;
  kind: CatalogueKind;
  name: string;
  search: string;
  level: number;
  rarity: string;
  isSet: boolean;
  ascended: boolean;
  ascensionLevel: number;
  typeKey: string;
  subKey: string;
  isWeapon: boolean;
  attackSpeed: string;
  dps: number;
  health: number;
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
  aspectClass: string;
  aspectTiers: AspectTierInfo[];
  aspectRequired: string;
  aspectDesc: string;
}

export interface MajorOption { key: string; label: string; count: number; }

export interface CatalogueIndex {
  key: string;
  items: CatalogueEntry[];
  tomes: CatalogueEntry[];
  ingredients: CatalogueEntry[];
  aspects: CatalogueEntry[];
  idOptions: Record<CatalogueKind, { id: string; label: string }[]>;
  majorOptions: MajorOption[];
  sets: string[];
  tomesHidden: number;
  aspectRarities: string[];
  aspectClasses: string[];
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
  minHealth: string;
  maxHealth: string;
  sort: SortMode;
  sortStat: string;
}

const GEAR_TYPES = ['armour', 'armor', 'accessory', 'helmet', 'chestplate', 'leggings', 'boots', 'ring', 'bracelet', 'necklace'];
const WEAPON_TYPES = ['bow', 'spear', 'wand', 'dagger', 'relik'];
const ARMOR_TYPES = ['helmet', 'chestplate', 'leggings', 'boots'];
const TOME_KEYS = ['tome', 'weapontome', 'armourtome', 'armortome', 'guildtome', 'expertisetome', 'mysticismtome', 'marathontome', 'lootruntome'];
const POSITION_KEYS = ['left', 'right', 'above', 'under', 'touching', 'notTouching'];
const ROMAN = ['I', 'II', 'III', 'IV', 'V'];
const RARITY_RANK: Record<string, number> = { mythic: 5, fabled: 4, legendary: 3, rare: 2, unique: 1, normal: 0 };
const CLASS_ORDER = ['Archer', 'Warrior', 'Mage', 'Assassin', 'Shaman'];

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
  const rawName = String(item.displayName || item.name || item.internalName || 'Unknown Item');
  const name = String(item.prettyName || rawName);
  const cleanName = String(item.cleanName || rawName);
  const typeKey = norm(item.type);
  const subKey = norm(item.subType);
  const isWeapon = typeKey === 'weapon' || WEAPON_TYPES.includes(subKey);
  const sets = collectSets(item);

  // REAL rarity is kept; "set" is a flag, not a replacement.
  const rarity = kind === 'ingredients'
    ? 'ingredient'
    : String(item.rarity || item.tier || 'normal').toLowerCase();
  const isSet = kind !== 'ingredients' && sets.length > 0;

  const attackSpeed = readAttackSpeed(item);
  const dps = readDps(item)?.average ?? 0;
  const health = readHealth(item);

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
    const dura = readDurability(item);
    if (dura !== null) ids.durabilityModifier = dura;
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
    search: `${name} ${cleanName} ${rawName}`.toLowerCase(),
    level: readLevel(item),
    rarity,
    isSet,
    ascended: !!item.ascended,
    ascensionLevel: Number(item.ascensionLevel || 0),
    typeKey,
    subKey,
    isWeapon,
    attackSpeed,
    dps,
    health,
    elements,
    elementKey: elements.slice().sort().join('|'),
    reqs,
    reqKey: reqs.join('|'),
    powderSlots: readPowderSlots(item),
    sets,
    tier: ingredientTier(item),
    skills: skillsRaw.map((s: any) => String(s).toLowerCase()),
    ids,
    idKeys: Object.keys(ids),
    majors: majors.keys,
    aspectClass: '',
    aspectTiers: [],
    aspectRequired: '',
    aspectDesc: ''
  };
}

// ---------------------------------------------------------------------------
// ASPECTS
// ---------------------------------------------------------------------------
const normalizeAspectRarity = (v: any): string => {
  const r = String(v ?? '').toLowerCase().trim();
  if (r && RARITY_RANK[r] !== undefined) return r;
  return 'legendary';
};

const readAspectTiers = (raw: any): AspectTierInfo[] => {
  const list = raw?.tiers;
  if (!Array.isArray(list)) return [];
  const out: AspectTierInfo[] = [];
  list.forEach((t: any, i: number) => {
    const label = ROMAN[i] || String(i + 1);
    if (typeof t === 'string') { out.push({ label, desc: t }); return; }
    if (t && typeof t === 'object') {
      out.push({ label, desc: String(t.desc ?? t.description ?? t.text ?? '') });
      return;
    }
    out.push({ label, desc: '' });
  });
  return out;
};

const readAspectRequired = (raw: any): string => {
  const single = raw?.required_ability ?? raw?.requiredAbility ?? raw?.required_abilities ?? raw?.requiredAbilities;
  if (typeof single === 'string') return single;
  if (Array.isArray(single) && single.length) return String(single[0]);
  return '';
};

export function makeAspectEntry(raw: any, className: string, index: number): CatalogueEntry {
  const name = String(raw.displayName || raw.name || 'Unknown Aspect');
  const rarity = normalizeAspectRarity(raw.tier ?? raw.rarity);
  return {
    key: 'aspects:' + className + ':' + index + ':' + nameNorm(name),
    item: raw,
    kind: 'aspects',
    name,
    search: name.toLowerCase(),
    level: 0,
    rarity,
    isSet: false,
    ascended: false,
    ascensionLevel: 0,
    typeKey: className.toLowerCase(),
    subKey: '',
    isWeapon: false,
    attackSpeed: '',
    dps: 0,
    health: 0,
    elements: [],
    elementKey: '',
    reqs: [],
    reqKey: '',
    powderSlots: 0,
    sets: [],
    tier: 0,
    skills: [],
    ids: {},
    idKeys: [],
    majors: [],
    aspectClass: className,
    aspectTiers: readAspectTiers(raw),
    aspectRequired: readAspectRequired(raw),
    aspectDesc: String(raw.desc ?? raw.description ?? '')
  };
}

export function buildCraftedEntries(builds: any[]): CatalogueEntry[] {
  const out: CatalogueEntry[] = [];
  const list = Array.isArray(builds) ? builds : [];
  list.forEach((b: any, i: number) => {
    if (b?.mainCategory !== 'Crafted Items' || !b.build) return;
    const raw = unwrap(b.build);
    const entry = makeEntry(raw, 'items', i);
    out.push({ ...entry, key: 'crafted:' + (b.id || i), rarity: 'crafted', isSet: false, sets: [], elementKey: entry.elements.slice().sort().join('|') });
  });
  return out;
}

const EMPTY_INDEX = (key: string): CatalogueIndex => ({
  key,
  items: [], tomes: [], ingredients: [], aspects: [],
  idOptions: { items: [], tomes: [], ingredients: [], aspects: [] },
  majorOptions: [], sets: [], tomesHidden: 0,
  aspectRarities: [], aspectClasses: []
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
  const rawAspects: any = unwrap(globalState.aspects) || {};

  const items: CatalogueEntry[] = [];
  const tomes: CatalogueEntry[] = [];
  const ingredients: CatalogueEntry[] = [];
  const aspects: CatalogueEntry[] = [];
  const aspectRaritySet = new Set<string>();
  const aspectClassSet = new Set<string>();

  const idKeys: Record<CatalogueKind, Set<string>> = {
    items: new Set<string>(), tomes: new Set<string>(), ingredients: new Set<string>(), aspects: new Set<string>()
  };

  const majorInfo = new Map<string, { label: string; count: number }>();
  const noteMajor = (k: string, label: string, counted: boolean) => {
    const cur = majorInfo.get(k);
    if (cur) { if (counted) cur.count++; return; }
    majorInfo.set(k, { label, count: counted ? 1 : 0 });
  };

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
        // Engine knows the RAW name, not the "Ascended ..." pretty name.
        const rawName = String(raw.displayName || raw.name || raw.internalName || e.name);
        const hit = engineMajorMap.get(nameNorm(rawName));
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

  // ---- Aspects -------------------------------------------------------------
  for (const [cls, list] of Object.entries(rawAspects)) {
    if (!Array.isArray(list)) continue;
    aspectClassSet.add(cls);
    list.forEach((a: any, i: number) => {
      if (!a || typeof a !== 'object') return;
      const e = makeAspectEntry(a, cls, i);
      aspects.push(e);
      aspectRaritySet.add(e.rarity);
    });
  }

  if (!sawItemMajors && !engineMajorMap) {
    setTimeout(() => { tryReadEngineMajors(); }, 1200);
  }

  // ---- Tome de-duplication (ascended tomes keep their own keys) ------------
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
  const majorOptions: MajorOption[] = Array.from(majorInfo.entries())
    .filter(([, v]) => v.count > 0)
    .map(([k, v]) => ({ key: k, label: v.label, count: v.count }))
    .sort((a, b) => a.label.localeCompare(b.label));

  const toOptions = (set: Set<string>) => Array.from(set)
    .map(id => ({ id, label: formatIdName(id) }))
    .sort((a, b) => a.label.localeCompare(b.label));

  const aspectRarities = Array.from(aspectRaritySet)
    .sort((a, b) => (RARITY_RANK[b] ?? -1) - (RARITY_RANK[a] ?? -1) || a.localeCompare(b));
  const aspectClasses = Array.from(aspectClassSet)
    .sort((a, b) => {
      const ia = CLASS_ORDER.indexOf(a), ib = CLASS_ORDER.indexOf(b);
      return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib) || a.localeCompare(b);
    });

  return {
    key,
    items,
    tomes: dedupedTomes,
    ingredients,
    aspects,
    idOptions: {
      items: toOptions(idKeys.items),
      tomes: toOptions(idKeys.tomes),
      ingredients: toOptions(idKeys.ingredients),
      aspects: []
    },
    majorOptions,
    sets: Object.keys(rawSets).sort(),
    tomesHidden,
    aspectRarities,
    aspectClasses
  };
}

export function getCatalogueIndex(): CatalogueIndex {
  const key = `${globalState.dbVersion}|${globalState.isLoaded ? 1 : 0}|${engineMajorVersion()}`;
  if (cache && cache.key === key) return cache;
  const built = buildIndex();
  cache = { ...built, key };
  return cache;
}

// ---- Aspect query ---------------------------------------------------------
function runAspectQuery(pool: CatalogueEntry[], q: CatalogueQuery): CatalogueEntry[] {
  const search = q.search.trim().toLowerCase();
  const classes = q.types.map(t => norm(t));
  const rarities = q.rarities;
  const out: CatalogueEntry[] = [];
  for (const e of pool) {
    if (search && !e.search.includes(search)) continue;
    if (classes.length > 0 && !classes.includes(e.typeKey)) continue;
    if (rarities.length > 0 && !rarities.includes(e.rarity)) continue;
    out.push(e);
  }
  const byName = (a: CatalogueEntry, b: CatalogueEntry) => a.name.localeCompare(b.name);
  const rank = (e: CatalogueEntry) => RARITY_RANK[e.rarity] ?? -1;
  switch (q.sort) {
    case 'rarity-asc':
    case 'level-asc':
      out.sort((a, b) => rank(a) - rank(b) || byName(a, b));
      break;
    case 'name-asc':
      out.sort(byName);
      break;
    case 'name-desc':
      out.sort((a, b) => byName(b, a));
      break;
    default:
      out.sort((a, b) => rank(b) - rank(a) || byName(a, b));
  }
  return out;
}

// ---- Fast query -----------------------------------------------------------
export function runQuery(index: CatalogueIndex, q: CatalogueQuery, crafted: CatalogueEntry[] = []): CatalogueEntry[] {
  if (q.kind === 'aspects') return runAspectQuery(index.aspects, q);

  let pool = q.kind === 'items' ? index.items : q.kind === 'tomes' ? index.tomes : index.ingredients;
  if (q.kind === 'items' && q.rarities.includes('crafted') && crafted.length) pool = pool.concat(crafted);
  if (pool.length === 0) return [];

  const search = q.search.trim().toLowerCase();
  const minLvl = q.minLevel !== '' ? (parseInt(q.minLevel) || 0) : 0;
  const maxLvl = q.maxLevel !== '' ? (parseInt(q.maxLevel) || 150) : 150;
  const minDps = q.minDps !== '' ? parseFloat(q.minDps) : null;
  const maxDps = q.maxDps !== '' ? parseFloat(q.maxDps) : null;
  const minHealth = q.minHealth !== '' ? parseFloat(q.minHealth) : null;
  const maxHealth = q.maxHealth !== '' ? parseFloat(q.maxHealth) : null;
  const types = q.types.map(t => norm(t));
  const weaponFilterActive = q.kind === 'items' && (types.length === 0 || types.some(t => WEAPON_TYPES.includes(t)));
  const armorFilterActive = q.kind === 'items' && (types.length === 0 || types.some(t => ARMOR_TYPES.includes(t)));
  const rarities = q.rarities;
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
      if (rarities.length > 0 && !(rarities.includes(e.rarity) || (e.isSet && rarities.includes('set')))) continue;
      if (specificSet && !e.sets.includes(specificSet)) continue;
      if (e.isWeapon && speeds.length > 0 && !speeds.includes(e.attackSpeed)) continue;
      if (weaponFilterActive && (minDps !== null || maxDps !== null)) {
        if (minDps !== null && e.dps < minDps) continue;
        if (maxDps !== null && e.dps > maxDps) continue;
      }
      if (armorFilterActive && (minHealth !== null || maxHealth !== null)) {
        if (minHealth !== null && e.health < minHealth) continue;
        if (maxHealth !== null && e.health > maxHealth) continue;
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
    case 'health-desc':
      out.sort((a, b) => b.health - a.health || b.level - a.level || byName(a, b));
      break;
    case 'health-asc':
      out.sort((a, b) => a.health - b.health || a.level - b.level || byName(a, b));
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