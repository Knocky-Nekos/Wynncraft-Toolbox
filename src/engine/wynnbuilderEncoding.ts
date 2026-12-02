// src/engine/wynnbuilderEncoding.ts
// Pure codecs only - no hidden engine, no iframe, no side effects.
// Craft links are encoded/decoded locally. Gear build links are handled by
// wbEngine (read-only import), so this module only needs to RECOGNISE them.
const B64_ALPHABET = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz+-";
const B64_MAP: Record<string, number> = {};
for (let i = 0; i < B64_ALPHABET.length; i++) B64_MAP[B64_ALPHABET[i]] = i;

export class Base64 {
  static toInt(str: string): number { let r = 0; for (let i = 0; i < str.length; i++) r = (r << 6) + (B64_MAP[str[i]] || 0); return r; }
  static toIntSigned(str: string): number {
    let r = 0; const d = str.split('');
    if (d[0] && (B64_MAP[d[0]] & 0x20)) r = -1;
    for (let i = 0; i < d.length; i++) r = (r << 6) + (B64_MAP[d[i]] || 0);
    return r;
  }
  static fromIntN(int32: number, n: number): string { let s = ''; for (let i = 0; i < n; ++i) { s = B64_ALPHABET[int32 & 0x3f] + s; int32 >>= 6; } return s; }
}

export class BitVector {
  bits: Uint32Array; length = 0; tailIdx = 1;
  constructor(data: number | string = 0, length = 0) {
    if (typeof data === 'string') {
      const bitVec: number[] = []; let int = 0, bvIdx = 0;
      this.length = data.length * 6;
      for (let i = 0; i < data.length; i++) {
        const char = Base64.toInt(data[i]);
        const prePos = bvIdx % 32;
        int |= (char << prePos); bvIdx += 6;
        const postPos = bvIdx % 32;
        if (postPos < prePos) { bitVec.push(int >>> 0); int = (char >>> (6 - postPos)); }
        if (i === data.length - 1 && postPos !== 0) bitVec.push(int >>> 0);
      }
      this.tailIdx = bitVec.length === 0 ? 1 : bitVec.length;
      this.bits = new Uint32Array(this.tailIdx); this.bits.set(bitVec, 0);
    } else { this.bits = new Uint32Array(1); if (data !== 0) this.append(data, length); }
  }
  readBit(idx: number): number { return ((this.bits[Math.floor(idx / 32)] & (1 << (idx % 32))) === 0 ? 0 : 1); }
  slice(start: number, end: number): number {
    if (end <= start) return 0;
    let res = 0;
    if (Math.floor((end - 1) / 32) === Math.floor(start / 32)) {
      res = (this.bits[Math.floor(start / 32)] & ~((((~0) << ((end - 1))) << 1) | ~((~0) << (start)))) >>> (start % 32);
    } else {
      const startPos = start % 32, intPos = Math.floor(start / 32);
      res = (this.bits[intPos] & ((~0) << start)) >>> startPos;
      res |= (this.bits[intPos + 1] & ~((~0) << end)) << (32 - startPos);
    }
    return res >>> 0;
  }
  updateTailInt(v: number, vLen: number) {
    const prePos = this.length % 32, postPos = prePos + vLen;
    this.bits[this.tailIdx - 1] |= (v << prePos) >>> 0;
    this.tailIdx += postPos >= 32 ? 1 : 0;
    const mask = postPos <= 32 ? 0 : -1;
    this.bits[this.tailIdx - 1] |= (v & mask) >>> (32 - prePos);
    this.length += vLen;
  }
  checkResize(length: number) {
    const needed = Math.floor(this.length + length) / 32 + 1;
    if (needed >= this.bits.length) { const nb = new Uint32Array(this.bits.length * 2 + needed); nb.set(this.bits, 0); this.bits = nb; }
  }
  append(data: number, length: number) { this.checkResize(length); this.updateTailInt(data & 0xFFFFFFFF, length); }
  appendB64(data: string) { this.checkResize(data.length * 6); for (const c of data) this.updateTailInt(Base64.toInt(c), 6); }
  merge(vecs: BitVector[]) {
    for (const bv of vecs) {
      let len = bv.length;
      for (let i = 0; i < bv.tailIdx; ++i) {
        if (i === bv.tailIdx - 1) this.append(bv.bits[i], len);
        else { this.append(bv.bits[i], 32); len -= 32; }
      }
    }
  }
  toB64(): string {
    if (this.length === 0) return '';
    let s = '', i = 0;
    while (i < this.length) { s += Base64.fromIntN(this.slice(i, i + 6), 1); i += 6; }
    return s;
  }
}

export class BitVectorCursor {
  constructor(public bitVec: BitVector, public currIdx = 0, public endIdx = bitVec.length) {}
  advanceBy(amount: number): number { const idx = this.currIdx; this.currIdx += amount; return this.bitVec.slice(idx, this.currIdx); }
}

export const EQ_SLOTS = ['helmet','chestplate','leggings','boots','ring1','ring2','bracelet','necklace','weapon'];
export const POWDER_SLOTS = ['helmet','chestplate','leggings','boots','weapon'];
export const TOME_SLOTS = ['weaponTome1','weaponTome2','armorTome1','armorTome2','armorTome3','armorTome4','guildTome','lootrunTome','marathonTome1','marathonTome2','mysticismTome1','mysticismTome2','expertiseTome1','expertiseTome2'];
export const ATTACK_SPEED_ORDER = ['SUPER_SLOW','VERY_SLOW','SLOW','NORMAL','FAST','VERY_FAST','SUPER_FAST'];
export const WEAPON_TYPES = ['bow','spear','wand','dagger','relik'];

export function normalizeWbEntries(data: any): any[] {
  if (!data) return [];
  if (Array.isArray(data)) return data;
  if (typeof data === 'object') {
    const out: any[] = [];
    for (const val of Object.values(data)) {
      if (Array.isArray(val)) out.push(...val);
      else if (val && typeof val === 'object') for (const v of Object.values(val as any)) if (v && typeof v === 'object') out.push(v);
    }
    return out;
  }
  return [];
}

export function flatCount(data: any): number {
  const n = normalizeWbEntries(data).length;
  if (n > 0) return n;
  return data && typeof data === 'object' && !Array.isArray(data) ? Object.keys(data).length : 0;
}

// ---------------------------------------------------------------------------
// LINK TYPE DETECTION (pure, no engine).
// Craft links: first bit 0 (v2) or a leading '1' (legacy).
// Gear build links: first 6 bits carry a data version greater than 11.
// Used so Crafting can give a helpful message instead of a vague error.
// ---------------------------------------------------------------------------
export function extractHash(urlOrHash: string): string {
  let p = String(urlOrHash || '').trim();
  if (p.includes('#')) p = p.slice(p.indexOf('#') + 1);
  return p;
}

export function looksLikeBuildHash(urlOrHash: string): boolean {
  const h = extractHash(urlOrHash);
  if (!h || !/^[0-9A-Za-z+-]+$/.test(h)) return false;
  const first = B64_MAP[h[0]];
  if (first === undefined) return false;
  if ((first & 0x1) === 1) return false;
  return first > 11;
}

// ============================ CRAFT LINK ============================
const CRAFT_LINK = {
  ATK_SPD: { SLOW: 0, NORMAL: 1, FAST: 2 } as Record<string, number>,
  ATK_SPD_ID: ['SLOW', 'NORMAL', 'FAST'],
  MAT_TIER_BITLEN: 3, NUM_MATS: 2, NUM_INGS: 6, ING_ID_BITLEN: 12, RECIPE_ID_BITLEN: 12,
  VERSION_BITLEN: 7, ENCODING_VERSION: 2, URL_BASE: 'https://wynnbuilder.github.io/crafter/#'
};
const CRAFT_WEAPON_TYPES = ['WAND', 'SPEAR', 'BOW', 'DAGGER', 'RELIK'];
const POWDER_ELEMENT_NAMES = ['Earth', 'Thunder', 'Water', 'Fire', 'Air'];
const POWDER_ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];

export function parsePowderName(name: string): number | null {
  const m = String(name || '').trim().match(/^(earth|thunder|water|fire|air)\s+(?:(powder)\s+)?(vii|vi|v|iv|iii|ii|i)(?:\s+powder)?$/i);
  if (!m) return null;
  const elIdx = POWDER_ELEMENT_NAMES.map(e => e.toLowerCase()).indexOf(m[1].toLowerCase());
  const tIdx = POWDER_ROMAN.map(r => r.toLowerCase()).indexOf(m[3].toLowerCase());
  if (elIdx < 0 || tIdx < 0) return null;
  return 4001 + elIdx * 7 + tIdx;
}

export function powderWbIdToName(id: number): string | null {
  if (id < 4001 || id > 4035) return null;
  const pid = id - 4001;
  return `${POWDER_ELEMENT_NAMES[Math.floor(pid / 7)]} ${POWDER_ROMAN[pid % 7]} Powder`;
}

function wbIngredientNameToId(wbIngs: any, name: string): number | null {
  const powderId = parsePowderName(name);
  if (powderId !== null) return powderId;
  const found = normalizeWbEntries(wbIngs).find((x: any) => x && (x.displayName === name || x.name === name));
  return found && typeof found.id === 'number' ? found.id : null;
}

function wbIngredientIdToName(wbIngs: any, id: number): string | null {
  if (id === 4000) return null;
  const powder = powderWbIdToName(id);
  if (powder) return powder;
  const found = normalizeWbEntries(wbIngs).find((x: any) => x && typeof x.id === 'number' && x.id === id);
  return found ? String(found.displayName || found.name) : null;
}

function recipeLevelOf(r: any): [number, number] | null {
  if (!r) return null;
  if (Array.isArray(r.lvl)) return [r.lvl[0], r.lvl[1]];
  if (r.lvl && r.lvl.minimum !== undefined && r.lvl.maximum !== undefined) return [r.lvl.minimum, r.lvl.maximum];
  return null;
}

export function slotForCrafted(crafted: any): string {
  const t = String(crafted?.type || '').toLowerCase();
  const st = String(crafted?.subType || '').toLowerCase();
  if (t === 'weapon' || WEAPON_TYPES.includes(st)) return 'weapon';
  if (['helmet','chestplate','leggings','boots','ring','bracelet','necklace'].includes(st)) return st;
  return 'weapon';
}

export function encodeCraftUrl(ingredientNames: (string|null)[], wbIngs: any, wbRecipes: any, matTiers: number[], attackSpeed: string, recipe: any): string {
  const vec = new BitVector();
  vec.append(0, 1);
  vec.append(CRAFT_LINK.ENCODING_VERSION, CRAFT_LINK.VERSION_BITLEN);
  for (let k = 0; k < CRAFT_LINK.NUM_INGS; k++) {
    const n = ingredientNames && ingredientNames[k] ? ingredientNames[k] : null;
    const id = n ? wbIngredientNameToId(wbIngs, String(n)) : null;
    vec.append(id !== null ? id : 4000, CRAFT_LINK.ING_ID_BITLEN);
  }
  let recipeId = 0;
  if (recipe) {
    const recType = String(recipe.type || '').toUpperCase();
    const lvl = recipe.level && recipe.level.minimum !== undefined ? [recipe.level.minimum, recipe.level.maximum] : null;
    const found = normalizeWbEntries(wbRecipes).find((r: any) => {
      if (!r || typeof r.id !== 'number') return false;
      if (String(r.type || '').toUpperCase() !== recType) return false;
      const rl = recipeLevelOf(r);
      return rl !== null && lvl !== null && rl[0] === lvl[0] && rl[1] === lvl[1];
    });
    if (found) recipeId = found.id;
  }
  vec.append(recipeId, CRAFT_LINK.RECIPE_ID_BITLEN);
  vec.append(((matTiers && matTiers[0]) || 1) - 1, CRAFT_LINK.MAT_TIER_BITLEN);
  vec.append(((matTiers && matTiers[1]) || 1) - 1, CRAFT_LINK.MAT_TIER_BITLEN);
  if (CRAFT_WEAPON_TYPES.includes(String(recipe?.type || '').toUpperCase())) {
    const spd = String(attackSpeed || 'NORMAL').toUpperCase();
    const spdIdx = CRAFT_LINK.ATK_SPD[spd] !== undefined ? CRAFT_LINK.ATK_SPD[spd] : 1;
    vec.append(spdIdx & 0xF, 4);
  }
  vec.append(0, 6 - (vec.length % 6));
  return `${CRAFT_LINK.URL_BASE}${vec.toB64()}`;
}

export interface DecodedCraft {
  slot: string; ingredientNames: (string|null)[]; attackSpeed: string; weaponType: string;
  recipeType: string; recipeLevel: string; matTiers: number[];
}

function finishCraftDecode(ings: (string|null)[], wbRecipe: any, matTiers: number[], atkSpd: string): DecodedCraft {
  const recipeType = wbRecipe ? String(wbRecipe.type || '').toLowerCase() : '';
  const rl = recipeLevelOf(wbRecipe);
  const recipeLevel = rl ? `${rl[0]}-${rl[1]}` : '';
  const isWeapon = CRAFT_WEAPON_TYPES.includes(String(wbRecipe?.type || '').toUpperCase());
  const gearSlots = ['helmet','chestplate','leggings','boots','ring','bracelet','necklace'];
  const slot = isWeapon ? 'weapon' : (gearSlots.includes(recipeType) ? recipeType : 'weapon');
  return { slot, ingredientNames: ings, attackSpeed: atkSpd, weaponType: isWeapon ? recipeType : 'bow', recipeType, recipeLevel, matTiers };
}

export function decodeCraftUrl(urlOrHash: string, wbIngs: any, wbRecipes: any): DecodedCraft | null {
  let payload = extractHash(urlOrHash);
  if (payload.startsWith('CR-')) payload = payload.substring(3);
  if (!payload || !/^[0-9A-Za-z+-]+$/.test(payload)) return null;

  if (((B64_MAP[payload[0]] || 0) & 0x1) === 1) {
    if (payload.substring(0, 1) !== '1') return null;
    const ings: (string|null)[] = [];
    for (let i = 0; i < 6; i++) ings.push(wbIngredientIdToName(wbIngs, Base64.toInt(payload.substring(1 + 2 * i, 3 + 2 * i))));
    const recipeId = Base64.toInt(payload.substring(13, 15));
    const tierNum = Base64.toInt(payload.substring(15, 16));
    const matTiers = [tierNum % 3 === 0 ? 3 : tierNum % 3, Math.floor((tierNum - 0.5) / 3) + 1];
    const atkIdx = Base64.toInt(payload.substring(16));
    const wbRecipe = normalizeWbEntries(wbRecipes).find((r: any) => r && typeof r.id === 'number' && r.id === recipeId);
    return finishCraftDecode(ings, wbRecipe, matTiers, ['SLOW','NORMAL','FAST'][atkIdx] || 'NORMAL');
  }

  const cursor = new BitVectorCursor(new BitVector(payload));
  if (cursor.advanceBy(1) === 1) return null;
  if (cursor.advanceBy(CRAFT_LINK.VERSION_BITLEN) !== CRAFT_LINK.ENCODING_VERSION) return null;
  const ings: (string|null)[] = [];
  for (let i = 0; i < CRAFT_LINK.NUM_INGS; i++) ings.push(wbIngredientIdToName(wbIngs, cursor.advanceBy(CRAFT_LINK.ING_ID_BITLEN)));
  const recipeId = cursor.advanceBy(CRAFT_LINK.RECIPE_ID_BITLEN);
  const mat1 = cursor.advanceBy(CRAFT_LINK.MAT_TIER_BITLEN) + 1;
  const mat2 = cursor.advanceBy(CRAFT_LINK.MAT_TIER_BITLEN) + 1;
  const wbRecipe = normalizeWbEntries(wbRecipes).find((r: any) => r && typeof r.id === 'number' && r.id === recipeId);
  let atkSpd = 'NORMAL';
  if (wbRecipe && CRAFT_WEAPON_TYPES.includes(String(wbRecipe.type || '').toUpperCase())) atkSpd = CRAFT_LINK.ATK_SPD_ID[cursor.advanceBy(4)] || 'NORMAL';
  return finishCraftDecode(ings, wbRecipe, [mat1, mat2], atkSpd);
}

// ============================ TOOLBOX LINK ============================
export function encodeToolboxUrl(data: any, type: 'craft' | 'build'): string {
  try { return `wynncrafttoolbox://${type}/${btoa(unescape(encodeURIComponent(JSON.stringify(data))))}`; }
  catch (e) { return ''; }
}

export function decodeToolboxUrl(url: string): { type: 'craft' | 'build'; data: any } | null {
  try {
    let payload = url;
    if (payload.startsWith('wynncrafttoolbox://')) payload = payload.replace('wynncrafttoolbox://', '');
    const slashIdx = payload.indexOf('/');
    if (slashIdx === -1) return null;
    const type = payload.substring(0, slashIdx) as 'craft' | 'build';
    const jsonStr = decodeURIComponent(escape(atob(payload.substring(slashIdx + 1))));
    return { type, data: JSON.parse(jsonStr) };
  } catch (e) { return null; }
}