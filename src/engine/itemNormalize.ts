// Variant-tolerant item readers + additive normalization.

export type ElementKey = 'neutral' | 'earth' | 'thunder' | 'water' | 'fire' | 'air';

export const ELEMENTS: ElementKey[] = ['neutral', 'earth', 'thunder', 'water', 'fire', 'air'];

const EL_META: Record<ElementKey, { prefix: string; cap: string }> = {
  neutral: { prefix: 'n', cap: '' },
  earth: { prefix: 'e', cap: 'Earth' },
  thunder: { prefix: 't', cap: 'Thunder' },
  water: { prefix: 'w', cap: 'Water' },
  fire: { prefix: 'f', cap: 'Fire' },
  air: { prefix: 'a', cap: 'Air' }
};

export const ATTACK_SPEED_ORDER = ['SUPER_SLOW', 'VERY_SLOW', 'SLOW', 'NORMAL', 'FAST', 'VERY_FAST', 'SUPER_FAST'];

export const ATTACKS_PER_SECOND: Record<string, number> = {
  SUPER_SLOW: 0.51, VERY_SLOW: 0.83, SLOW: 1.5, NORMAL: 2.05, FAST: 2.5, VERY_FAST: 3.1, SUPER_FAST: 4.3
};

const WEAPON_SUBS = ['bow', 'spear', 'wand', 'dagger', 'relik'];

export function isWeaponItem(item: any): boolean {
  const t = String(item?.type || '').toLowerCase();
  const st = String(item?.subType || '').toLowerCase();
  return t === 'weapon' || WEAPON_SUBS.includes(st);
}

export function isIngredientItem(item: any): boolean {
  return String(item?.type || '').toLowerCase() === 'ingredient' || !!item?.ingredientPositionModifiers;
}

// Restore the real ascension star from its broken decode.
const MOJIBAKE_STAR = /Ö(?:\uFFFD|\u008E|\u017D|[\u0080-\u009F])*/g;
export function repairMojibake(s: any): string {
  return String(s ?? '').replace(MOJIBAKE_STAR, '\u058E').replace(/\s+$/, '');
}

export function normalizeAttackSpeed(v: any): string {
  const s = String(v ?? '').trim().toUpperCase().replace(/[\s-]+/g, '_');
  if (!s) return '';
  const compact = s.replace(/_/g, '');
  const map: Record<string, string> = {
    SUPERSLOW: 'SUPER_SLOW', VERYSLOW: 'VERY_SLOW', SLOW: 'SLOW', NORMAL: 'NORMAL',
    FAST: 'FAST', VERYFAST: 'VERY_FAST', SUPERFAST: 'SUPER_FAST'
  };
  return map[compact] || '';
}

export function toPair(v: any): { min: number; max: number } | null {
  if (v === null || v === undefined || v === '') return null;
  if (typeof v === 'number') return isFinite(v) ? { min: v, max: v } : null;
  if (typeof v === 'string') {
    const s = v.trim();
    const m = s.match(/^(-?\d+(?:\.\d+)?)\s*(?:-|–|→|to)\s*(-?\d+(?:\.\d+)?)$/);
    if (m) return { min: Number(m[1]) || 0, max: Number(m[2]) || 0 };
    const n = Number(s);
    return isFinite(n) ? { min: n, max: n } : null;
  }
  if (Array.isArray(v)) {
    if (v.length >= 2) return { min: Number(v[0]) || 0, max: Number(v[1]) || 0 };
    if (v.length === 1) { const n = Number(v[0]) || 0; return { min: n, max: n }; }
    return null;
  }
  if (typeof v === 'object') {
    const o: any = v;
    const min = o.min ?? o.minimum ?? o.low;
    const max = o.max ?? o.maximum ?? o.high;
    if (min !== undefined && max !== undefined) return { min: Number(min) || 0, max: Number(max) || 0 };
    if (min !== undefined) { const n = Number(min) || 0; return { min: n, max: n }; }
    if (max !== undefined) { const n = Number(max) || 0; return { min: n, max: n }; }
  }
  return null;
}

const firstFinite = (...vals: any[]): number | null => {
  for (const v of vals) {
    if (v === null || v === undefined || v === '') continue;
    const n = Number(v);
    if (isFinite(n)) return n;
  }
  return null;
};

export function readAttackSpeed(item: any): string {
  const b = item?.base || {};
  return normalizeAttackSpeed(
    b.baseAttackSpeed ?? b.attackSpeed ?? item?.baseAttackSpeed ?? item?.attackSpeed ?? item?.atkSpd
  );
}

export function readDamage(item: any, el: ElementKey): { min: number; max: number } | null {
  const b = item?.base || {};
  const { prefix, cap } = EL_META[el];
  const candidates: any[] = el === 'neutral'
    ? [b.baseDamage, b.damage, b.nDam, item?.baseDamage, item?.damage, item?.nDam]
    : [
        b[`base${cap}Damage`], b[`${el}Damage`], b[`${el}Dam`], b[`${prefix}Dam`],
        item?.[`base${cap}Damage`], item?.[`${el}Damage`], item?.[`${prefix}Dam`]
      ];
  for (const v of candidates) {
    const p = toPair(v);
    if (p) return p;
  }
  return null;
}

export function readDamageLow(item: any, el: ElementKey): { min: number; max: number } | null {
  const b = item?.base || {};
  const { prefix, cap } = EL_META[el];
  const candidates: any[] = el === 'neutral'
    ? [b.baseDamageLow, b.damageLow, b.nDamLow, item?.baseDamageLow, item?.damageLow, item?.nDamLow]
    : [
        b[`base${cap}DamageLow`], b[`${el}DamageLow`], b[`${prefix}DamLow`],
        item?.[`base${cap}DamageLow`], item?.[`${el}DamageLow`], item?.[`${prefix}DamLow`]
      ];
  for (const v of candidates) {
    const p = toPair(v);
    if (p) return p;
  }
  return null;
}

export function readHealth(item: any): number {
  const b = item?.base || {};
  return firstFinite(b.baseHealth, b.health, b.hp, item?.baseHealth, item?.health, item?.hp, item?.rawHealth) ?? 0;
}

export function readHealthLow(item: any): number | null {
  const b = item?.base || {};
  return firstFinite(b.baseHealthLow, b.healthLow, item?.baseHealthLow, item?.healthLow);
}

export function readDefence(item: any, el: ElementKey): number | null {
  if (el === 'neutral') return null;
  const b = item?.base || {};
  const { prefix, cap } = EL_META[el];
  return firstFinite(
    b[`base${cap}Defence`], b[`base${cap}Defense`], b[`${el}Defence`], b[`${el}Defense`], b[`${prefix}Def`],
    item?.[`base${cap}Defence`], item?.[`${el}Defence`], item?.[`${el}Defense`], item?.[`${prefix}Def`]
  );
}

export function readDurability(item: any): number | null {
  const io = item?.itemOnlyIDs || {};
  const v = firstFinite(
    io.durabilityModifier, io.durability, io.dura,
    item?.durabilityModifier, item?.durability, item?.dura, item?.base?.durability
  );
  if (v === null) return null;
  return Math.abs(v) >= 1000 ? v / 1000 : v;
}

export function readPowderSlots(item: any): number {
  return firstFinite(item?.powderSlots, item?.slots, item?.base?.powderSlots) ?? 0;
}

export function readLevel(item: any): number {
  return firstFinite(item?.requirements?.level, item?.level, item?.lvl) ?? 0;
}

// ---------------------------------------------------------------------------
// ASCENDED detection - MYTHIC ONLY, never tomes.
// ---------------------------------------------------------------------------
const ASCEND_MARKERS = /[Ö\uFFFD\u058E\u058F\u2605\u2606\u2726\u272A-\u274B\u2B50]/;
const TRAILING_JUNK = /(?:\s*[^\x00-\x7F]+\s*)+$/;
const MASTERWORK_RE = /^masterwork\s+/i;

export interface AscensionInfo { ascended: boolean; level: number; cleanName: string; }

export function readAscension(item: any): AscensionInfo {
  const internal = String(item?.internalName ?? '');
  const display = repairMojibake(item?.displayName ?? item?.name ?? internal);

  // HARD GATE: only mythic-rarity, non-tome items can be ascended.
  const rarity = String(item?.rarity || item?.tier || '').toLowerCase();
  const type = String(item?.type || '').toLowerCase();
  const subType = String(item?.subType || '').toLowerCase();
  const isTome = type === 'tome' || subType.includes('tome');
  const eligible = rarity === 'mythic' && !isTome;

  const masterwork = MASTERWORK_RE.test(internal) || MASTERWORK_RE.test(display);
  const junkMatch = display.match(TRAILING_JUNK);
  const junk = junkMatch ? junkMatch[0] : '';
  const hasMarker = ASCEND_MARKERS.test(display);
  const altar = String(item?.dropMeta?.type || '').toLowerCase() === 'altar';

  const ascended = eligible && (masterwork || (hasMarker && junk.length > 0) || altar);

  let cleanName = display;
  if (junk) cleanName = cleanName.slice(0, cleanName.length - junk.length).trim();
  cleanName = cleanName.replace(MASTERWORK_RE, '').replace(/[Ö\uFFFD\u058E\u058F]/g, '').trim();

  let level = 0;
  if (ascended) {
    const oCount = (junk.match(/Ö/g) || []).length;
    const starCount = (junk.match(/[\u058E\u2605\u2606\u2726\u272A-\u274B\u2B50]/g) || []).length;
    const groups = (junk.match(/[^\x00-\x7F]+/g) || []).length;
    level = oCount || starCount || groups || 1;
  }
  return { ascended, level, cleanName: cleanName || display };
}

export function engineNameCandidates(item: any): string[] {
  const out: string[] = [];
  const push = (v: any) => { const s = repairMojibake(v).trim(); if (s && !out.includes(s)) out.push(s); };
  push(item?.displayName);
  push(item?.name);
  push(item?.internalName);
  push(item?.cleanName);
  return out;
}

export function computeDps(item: any): { average: number; range: string | null } | null {
  const spd = readAttackSpeed(item) || 'NORMAL';
  const aps = ATTACKS_PER_SECOND[spd] ?? 2.05;
  let hi = 0, lo = 0, any = false, hasLow = false;
  for (const el of ELEMENTS) {
    const p = readDamage(item, el);
    if (!p || (p.min === 0 && p.max === 0)) continue;
    any = true;
    hi += (p.min + p.max) / 2;
    const l = readDamageLow(item, el);
    if (l) { hasLow = true; lo += (l.min + l.max) / 2; }
    else lo += (p.min + p.max) / 2;
  }
  if (!any || hi <= 0) return null;
  const average = Math.round(hi * aps * 10) / 10;
  const range = hasLow && Math.abs(lo - hi) > 0.001
    ? `${(lo * aps).toFixed(1)}\u2192${(hi * aps).toFixed(1)}`
    : null;
  return { average, range };
}

export function readDps(item: any): { average: number; range: string | null } | null {
  const range = typeof item?.dpsRange === 'string' && item.dpsRange ? item.dpsRange : null;
  const avg = firstFinite(item?.averageDps, item?.dps, item?.base?.averageDps);
  if (avg !== null && avg > 0) return { average: avg, range };
  if (range) {
    const hi = Number(range.split('\u2192').pop());
    if (isFinite(hi) && hi > 0) return { average: hi, range };
  }
  return computeDps(item);
}

export function normalizeItem(raw: any): any {
  if (!raw || typeof raw !== 'object') return raw;
  const item: any = { ...raw };
  const base: any = { ...(raw.base || {}) };

  const spd = readAttackSpeed(raw);
  if (spd) base.baseAttackSpeed = spd;

  for (const el of ELEMENTS) {
    const p = readDamage(raw, el);
    if (p) {
      const key = el === 'neutral' ? 'baseDamage' : `base${EL_META[el].cap}Damage`;
      base[key] = p;
      const l = readDamageLow(raw, el);
      if (l) base[`${key}Low`] = l;
    }
    if (el !== 'neutral') {
      const d = readDefence(raw, el);
      if (d !== null) base[`base${EL_META[el].cap}Defence`] = d;
    }
  }

  const hp = readHealth(raw);
  if (hp) base.baseHealth = hp;
  const hl = readHealthLow(raw);
  if (hl !== null) base.baseHealthLow = hl;
  item.base = base;

  const req: any = { ...(raw.requirements || {}) };
  if (req.defence === undefined && req.defense !== undefined) req.defence = req.defense;
  if (req.defense === undefined && req.defence !== undefined) req.defense = req.defence;
  const lvl = readLevel(raw);
  if (lvl) req.level = lvl;
  item.requirements = req;

  const slots = readPowderSlots(raw);
  if (slots) item.powderSlots = slots;

  const dura = readDurability(raw);
  if (dura !== null && dura !== 0) {
    item.itemOnlyIDs = { ...(raw.itemOnlyIDs || {}), durabilityModifier: Math.round(dura * 1000) };
  }

  if (!isIngredientItem(raw) && isWeaponItem(raw)) {
    const d = readDps(raw);
    if (d) {
      if (!item.averageDps) item.averageDps = d.average;
      if (!item.dpsRange && d.range) item.dpsRange = d.range;
    }
  }

  // Encoding repair so the engine receives names it actually knows.
  const repairedDisplay = repairMojibake(raw.displayName ?? raw.name ?? raw.internalName);
  if (raw.displayName && repairedDisplay !== raw.displayName) {
    item.rawDisplayName = raw.displayName;
    item.displayName = repairedDisplay;
  }
  if (raw.name && repairMojibake(raw.name) !== raw.name) item.name = repairMojibake(raw.name);

  // Ascended presentation layer (mythic-only; displayName/internalName untouched).
  const asc = readAscension(item);
  const rawName = String(item.displayName ?? item.name ?? item.internalName ?? asc.cleanName);
  item.ascended = asc.ascended;
  item.ascensionLevel = asc.level;
  item.cleanName = asc.cleanName;
  item.prettyName = asc.ascended ? `Ascended ${asc.cleanName}` : rawName;
  item.engineName = repairedDisplay;

  return item;
}

export function normalizeMap(map: any): Record<string, any> {
  if (!map || typeof map !== 'object') return {};
  const out: Record<string, any> = {};
  for (const [k, v] of Object.entries(map)) out[k] = normalizeItem(v);
  return out;
}