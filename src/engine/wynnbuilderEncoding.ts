// src/engine/wynnbuilderEncoding.ts
import { globalState } from '../store/itemStore';

const B64_ALPHABET = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz+-";
const B64_MAP: Record<string, number> = {};
for (let i = 0; i < B64_ALPHABET.length; i++) B64_MAP[B64_ALPHABET[i]] = i;

export class Base64 {
    static toInt(str: string): number {
        let res = 0;
        for (let i = 0; i < str.length; i++) res = (res << 6) + (B64_MAP[str[i]] || 0);
        return res;
    }
    static toIntSigned(str: string): number {
        let res = 0;
        let digits = str.split('');
        if (digits[0] && (B64_MAP[digits[0]] & 0x20)) res = -1;
        for (let i = 0; i < digits.length; i++) res = (res << 6) + (B64_MAP[digits[i]] || 0);
        return res;
    }
    static fromIntN(int32: number, n: number): string {
        let result = '';
        for (let i = 0; i < n; ++i) {
            result = B64_ALPHABET[int32 & 0x3f] + result;
            int32 >>= 6;
        }
        return result;
    }
}

export class BitVector {
    bits: Uint32Array;
    length: number = 0;
    tailIdx: number = 1;

    constructor(data: number | string = 0, length: number = 0) {
        if (typeof data === "string") {
            let bitVec: number[] = [];
            let int = 0;
            let bvIdx = 0;
            this.length = data.length * 6;
            for (let i = 0; i < data.length; i++) {
                let char = Base64.toInt(data[i]);
                let prePos = bvIdx % 32;
                int |= (char << prePos);
                bvIdx += 6;
                let postPos = bvIdx % 32;
                if (postPos < prePos) {
                    bitVec.push(int >>> 0);
                    int = (char >>> (6 - postPos));
                }
                if (i == data.length - 1 && postPos != 0) bitVec.push(int >>> 0);
            }
            this.tailIdx = bitVec.length === 0 ? 1 : bitVec.length;
            this.bits = new Uint32Array(this.tailIdx);
            this.bits.set(bitVec, 0);
        } else {
            this.bits = new Uint32Array(1);
            if (data !== 0) this.append(data, length);
        }
    }
    readBit(idx: number): number {
        return ((this.bits[Math.floor(idx / 32)] & (1 << (idx % 32))) == 0 ? 0 : 1);
    }
    slice(start: number, end: number): number {
        if (end <= start) return 0;
        let res = 0;
        if (Math.floor((end - 1) / 32) == Math.floor(start / 32)) {
            res = (this.bits[Math.floor(start / 32)] & ~((((~0) << ((end - 1))) << 1) | ~((~0) << (start)))) >>> (start % 32);
        } else {
            let startPos = (start % 32);
            let intPos = Math.floor(start / 32);
            res = (this.bits[intPos] & ((~0) << (start))) >>> (startPos);
            res |= (this.bits[intPos + 1] & ~((~0) << (end))) << (32 - startPos);
        }
        return res >>> 0;
    }
    updateTailInt(v: number, vLen: number) {
        const prePos = this.length % 32;
        const postPos = prePos + vLen;
        this.bits[this.tailIdx - 1] |= (v << prePos) >>> 0;
        this.tailIdx += postPos >= 32 ? 1 : 0;
        let mask = (postPos <= 32) ? 0 : -1;
        this.bits[this.tailIdx - 1] |= (v & mask) >>> (32 - prePos);
        this.length += vLen;
    }
    checkResize(length: number) {
        let needed = (Math.floor(this.length + length) / 32) + 1;
        if (needed >= this.bits.length) {
            let newBits = new Uint32Array(this.bits.length * 2 + needed);
            newBits.set(this.bits, 0);
            this.bits = newBits;
        }
    }
    append(data: number, length: number) {
        this.checkResize(length);
        let int = data & 0xFFFFFFFF;
        this.updateTailInt(int, length);
    }
    appendB64(data: string) {
        this.checkResize(data.length * 6);
        for (const c of data) this.updateTailInt(Base64.toInt(c), 6);
    }
    merge(bitVecs: BitVector[]) {
        for (const bitVec of bitVecs) {
            let bitVecLen = bitVec.length;
            for (let i = 0; i < bitVec.tailIdx; ++i) {
                if (i === bitVec.tailIdx - 1) this.append(bitVec.bits[i], bitVecLen);
                else {
                    this.append(bitVec.bits[i], 32);
                    bitVecLen -= 32;
                }
            }
        }
    }
    toB64(): string {
        if (this.length == 0) return "";
        let b64String = "";
        let i = 0;
        while (i < this.length) {
            b64String += Base64.fromIntN(this.slice(i, i + 6), 1);
            i += 6;
        }
        return b64String;
    }
}

export class BitVectorCursor {
    constructor(public bitVec: BitVector, public currIdx: number = 0, public endIdx: number = bitVec.length) {}
    advanceBy(amount: number): number {
        const idx = this.currIdx;
        this.currIdx += amount;
        return this.bitVec.slice(idx, this.currIdx);
    }
}

// --- Codec constants (mirror of wynnbuilder encoding_consts.json) ---
const ENC = {
    EQUIPMENT_KIND: { NORMAL: 0, CRAFTED: 1, CUSTOM: 2, BITLEN: 2 },
    EQUIPMENT_POWDERS_FLAG: { NO_POWDERS: 0, HAS_POWDERS: 1 },
    EQUIPMENT_NUM: 9,
    POWDERABLE_EQUIPMENT_NUM: 5,
    ITEM_ID_BITLEN: 13,
    POWDER_ELEMENTS: ["e", "t", "w", "f", "a"],
    POWDER_TIERS: 7,
    POWDER_WRAPPER_BITLEN: 2,
    POWDER_ID_BITLEN: 6,
    POWDER_REPEAT_OP: { REPEAT: 0, NO_REPEAT: 1 },
    POWDER_REPEAT_TIER_OP: { REPEAT_TIER: 0, CHANGE_POWDER: 1 },
    POWDER_CHANGE_OP: { NEW_POWDER: 0, NEW_ITEM: 1 },
    TOMES_FLAG: { NO_TOMES: 0, HAS_TOMES: 1 },
    TOME_SLOT_FLAG: { UNUSED: 0, USED: 1 },
    TOME_NUM: 14,
    TOME_ID_BITLEN: 8,
    SP_FLAG: { ASSIGNED: 0, AUTOMATIC: 1 },
    SP_ELEMENT_FLAG: { UNASSIGNED: 0, ASSIGNED: 1 },
    SP_TYPES: 5,
    MAX_SP_BITLEN: 12,
    LEVEL_FLAG: { MAX: 0, OTHER: 1 },
    MAX_LEVEL: 121,
    LEVEL_BITLEN: 7,
    ASPECTS_FLAG: { NO_ASPECTS: 0, HAS_ASPECTS: 1 },
    ASPECT_SLOT_FLAG: { UNUSED: 0, USED: 1 },
    NUM_ASPECTS: 5,
    ASPECT_ID_BITLEN: 5,
    ASPECT_TIER_BITLEN: 2
};

// Wire order: weapon LAST. Powder blocks after helmet/chest/legs/boots and after weapon.
export const EQ_SLOTS = ["helmet", "chestplate", "leggings", "boots", "ring1", "ring2", "bracelet", "necklace", "weapon"];
export const POWDER_SLOTS = ["helmet", "chestplate", "leggings", "boots", "weapon"];
export const TOME_SLOTS = ["weaponTome1", "weaponTome2", "armorTome1", "armorTome2", "armorTome3", "armorTome4", "guildTome", "lootrunTome", "marathonTome1", "marathonTome2", "mysticismTome1", "mysticismTome2", "expertiseTome1", "expertiseTome2"];
export const ATTACK_SPEED_ORDER = ['SUPER_SLOW', 'VERY_SLOW', 'SLOW', 'NORMAL', 'FAST', 'VERY_FAST', 'SUPER_FAST'];
export const WEAPON_TYPES = ['bow', 'spear', 'wand', 'dagger', 'relik'];

const CLASS_BY_WEAPON: Record<string, string> = { bow: 'Archer', spear: 'Warrior', wand: 'Mage', dagger: 'Assassin', relik: 'Shaman' };

function mod(v: number, m: number): number { return ((v % m) + m) % m; }

const POWDER_MAP: Record<string, number> = {};
let _pid = 0;
for (const el of ENC.POWDER_ELEMENTS) {
    for (let i = 1; i <= ENC.POWDER_TIERS; i++) POWDER_MAP[`${el}${i}`] = _pid++;
}
const POWDER_REVERSE_MAP: string[] = [];
for (const [k, v] of Object.entries(POWDER_MAP)) POWDER_REVERSE_MAP[v] = k;

function collectPowders(powders: number[]): number[][] {
    const chunks = ENC.POWDER_ELEMENTS.map(() => [] as number[]);
    const order = ENC.POWDER_ELEMENTS.map(() => -1);
    let curr = 0;
    for (const powder of powders) {
        const elementIdx = Math.floor(powder / ENC.POWDER_TIERS);
        if (order[elementIdx] < 0) {
            chunks[curr].push(powder);
            order[elementIdx] = curr;
            curr += 1;
        } else {
            chunks[order[elementIdx]].push(powder);
        }
    }
    return chunks;
}

// wb_items.json is an OBJECT of arrays ({ items: [...] }) - flatten all.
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

function buildNameToId(wbData: any): Record<string, number> {
    const map: Record<string, number> = {};
    for (const item of normalizeWbEntries(wbData)) {
        if (!item) continue;
        const name = item.displayName || item.name;
        if (name === undefined || name === null) continue;
        if (typeof item.id === 'number') map[String(name)] = item.id;
    }
    return map;
}

function buildIdToName(wbData: any): Record<number, string> {
    const map: Record<number, string> = {};
    for (const item of normalizeWbEntries(wbData)) {
        if (!item) continue;
        const name = item.displayName || item.name;
        if (name === undefined || name === null) continue;
        if (typeof item.id === 'number') map[item.id] = String(name);
    }
    return map;
}

function getLatestVersionIndex(): number {
    const v = (globalState as any).wb_version;
    if (v && typeof v.index === 'number') return v.index;
    return 33;
}

// Writes ability-tree bits (pre-order DFS). Empty selection = all zero bits.
function appendTreeBits(vec: BitVector, atreeDb: any, className: string, selectedIds: Set<number>) {
    const classTree: any[] = (atreeDb && atreeDb[className]) ? atreeDb[className] : [];
    const childrenMap = new Map<number, any[]>();
    for (const node of classTree) {
        if (!node || node.id === undefined) continue;
        const parents: number[] = Array.isArray(node.parents) ? node.parents : [];
        for (const pid of parents) {
            if (!childrenMap.has(pid)) childrenMap.set(pid, []);
            childrenMap.get(pid)!.push(node);
        }
    }
    const roots = classTree.filter(n => n && n.id !== undefined && (!Array.isArray(n.parents) || n.parents.length === 0));
    const visited = new Set<number>();
    const traverse = (head: any) => {
        const kids = childrenMap.get(head.id) || [];
        for (const child of kids) {
            if (!child || child.id === undefined) continue;
            if (visited.has(child.id)) continue;
            visited.add(child.id);
            if (selectedIds.has(child.id)) { vec.append(1, 1); traverse(child); }
            else vec.append(0, 1);
        }
    };
    for (const r of roots) traverse(r);
}

function readTreeBits(cursor: BitVectorCursor, atreeDb: any, className: string): number[] {
    const atree: number[] = [];
    const classTree: any[] = (atreeDb && atreeDb[className]) ? atreeDb[className] : [];
    const childrenMap = new Map<number, any[]>();
    for (const node of classTree) {
        if (!node || node.id === undefined) continue;
        const parents: number[] = Array.isArray(node.parents) ? node.parents : [];
        for (const pid of parents) {
            if (!childrenMap.has(pid)) childrenMap.set(pid, []);
            childrenMap.get(pid)!.push(node);
        }
    }
    const roots = classTree.filter(n => n && n.id !== undefined && (!Array.isArray(n.parents) || n.parents.length === 0));
    // The root node of each class tree is ALWAYS implicitly selected in the
    // Wynnbuilder URL format - its bit is never stored in the URL at all.
    for (const r of roots) {
        const idx = classTree.findIndex((n: any) => n && n.id === r.id);
        if (idx >= 0) atree.push(idx);
    }
    const visited = new Set<number>();
    const traverse = (head: any) => {
        const kids = childrenMap.get(head.id) || [];
        for (const child of kids) {
            if (!child || child.id === undefined) continue;
            if (visited.has(child.id)) continue;
            visited.add(child.id);
            const bit = cursor.advanceBy(1);
            if (bit === 1) {
                const idx = classTree.findIndex((n: any) => n && n.id === child.id);
                if (idx >= 0) atree.push(idx);
                traverse(child);
            }
        }
    };
    for (const r of roots) traverse(r);
    return atree;
}

function writePowders(vec: BitVector, slotPowders: number[]) {
    if (slotPowders.length === 0) {
        vec.append(ENC.EQUIPMENT_POWDERS_FLAG.NO_POWDERS, 1);
        return;
    }
    vec.append(ENC.EQUIPMENT_POWDERS_FLAG.HAS_POWDERS, 1);
    const collected = collectPowders(slotPowders);
    let prev = -1;
    for (const chunk of collected) {
        let ci = 0;
        while (ci < chunk.length) {
            const p = chunk[ci];
            if (prev >= 0) {
                vec.append(ENC.POWDER_REPEAT_OP.NO_REPEAT, 1);
                if (p % 7 === prev % 7) {
                    vec.append(ENC.POWDER_REPEAT_TIER_OP.REPEAT_TIER, 1);
                    const wrap = mod((p - prev) / 7, 5) - 1;
                    vec.append(wrap, ENC.POWDER_WRAPPER_BITLEN);
                } else {
                    vec.append(ENC.POWDER_REPEAT_TIER_OP.CHANGE_POWDER, 1);
                    vec.append(ENC.POWDER_CHANGE_OP.NEW_POWDER, 1);
                    vec.append(p, ENC.POWDER_ID_BITLEN);
                }
            } else {
                vec.append(p, ENC.POWDER_ID_BITLEN);
            }
            while (++ci < chunk.length && chunk[ci] == p) vec.append(ENC.POWDER_REPEAT_OP.REPEAT, 1);
            prev = p;
        }
    }
    vec.append(ENC.POWDER_REPEAT_OP.NO_REPEAT, 1);
    vec.append(ENC.POWDER_REPEAT_TIER_OP.CHANGE_POWDER, 1);
    vec.append(ENC.POWDER_CHANGE_OP.NEW_ITEM, 1);
}

function readPowders(cursor: BitVectorCursor): string[] {
    const slotPowders: string[] = [];
    const hasPowders = cursor.advanceBy(1);
    if (hasPowders !== 1) return slotPowders;
    let prev = -1;
    let done = false;
    let guard = 0;
    while (!done && guard++ < 64) {
        if (prev === -1) {
            const p = cursor.advanceBy(ENC.POWDER_ID_BITLEN);
            prev = p;
            if (POWDER_REVERSE_MAP[p]) slotPowders.push(POWDER_REVERSE_MAP[p]);
            continue;
        }
        const op = cursor.advanceBy(1);
        if (op === ENC.POWDER_REPEAT_OP.REPEAT) {
            if (prev >= 0 && POWDER_REVERSE_MAP[prev]) slotPowders.push(POWDER_REVERSE_MAP[prev]);
            continue;
        }
        const change = cursor.advanceBy(1);
        if (change === ENC.POWDER_REPEAT_TIER_OP.REPEAT_TIER) {
            const wrap = cursor.advanceBy(ENC.POWDER_WRAPPER_BITLEN);
            prev = prev + (wrap + 1) * ENC.POWDER_TIERS;
            if (POWDER_REVERSE_MAP[prev]) slotPowders.push(POWDER_REVERSE_MAP[prev]);
            continue;
        }
        const newOp = cursor.advanceBy(1);
        if (newOp === ENC.POWDER_CHANGE_OP.NEW_POWDER) {
            const p = cursor.advanceBy(ENC.POWDER_ID_BITLEN);
            prev = p;
            if (POWDER_REVERSE_MAP[p]) slotPowders.push(POWDER_REVERSE_MAP[p]);
            continue;
        }
        done = true; // NEW_ITEM
    }
    return slotPowders;
}

// ============================ ENCODE (full build) ============================
export function encodeWynnbuilderUrl(
    build: any, powders: Record<string, string[]>, assignedSp: Record<string, number>,
    level: number, activeAtree: number[], activeAspects: any[],
    wbItems: any, wbTomes: any, globalAtree: any
): string {
    const finalVec = new BitVector();
    finalVec.append(0xC, 6);
    finalVec.append(getLatestVersionIndex(), 10);

    const itemNameToId = buildNameToId(wbItems);
    const tomeNameToId = buildNameToId(wbTomes);

    // Equipment (weapon LAST) + powders
    for (let i = 0; i < ENC.EQUIPMENT_NUM; i++) {
        const slot = EQ_SLOTS[i];
        const item = build ? build[slot] : null;
        if (!item || item.rarity === 'crafted') {
            // crafted gear is exported as empty to stay compatible with the public site
            finalVec.append(ENC.EQUIPMENT_KIND.NORMAL, ENC.EQUIPMENT_KIND.BITLEN);
            finalVec.append(0, ENC.ITEM_ID_BITLEN);
        } else {
            finalVec.append(ENC.EQUIPMENT_KIND.NORMAL, ENC.EQUIPMENT_KIND.BITLEN);
            const wbId = itemNameToId[item.displayName || item.name];
            finalVec.append((wbId !== undefined ? wbId : 0) + 1, ENC.ITEM_ID_BITLEN);
        }
        if (POWDER_SLOTS.includes(slot)) {
            const slotPowders = ((powders && powders[slot]) || [])
                .map((p: string) => POWDER_MAP[String(p || '').toLowerCase()])
                .filter((p: any) => p !== undefined) as number[];
            writePowders(finalVec, slotPowders);
        }
    }

    // Tomes (exact 14-slot positions)
    const hasAnyTome = TOME_SLOTS.some(s => build && build[s] && (build[s].displayName || build[s].name) && tomeNameToId[build[s].displayName || build[s].name] !== undefined);
    if (!hasAnyTome) {
        finalVec.append(ENC.TOMES_FLAG.NO_TOMES, 1);
    } else {
        finalVec.append(ENC.TOMES_FLAG.HAS_TOMES, 1);
        for (const s of TOME_SLOTS) {
            const t = build ? build[s] : null;
            const id = t ? tomeNameToId[t.displayName || t.name] : undefined;
            if (t && id !== undefined) {
                finalVec.append(ENC.TOME_SLOT_FLAG.USED, 1);
                finalVec.append(id, ENC.TOME_ID_BITLEN);
            } else {
                finalVec.append(ENC.TOME_SLOT_FLAG.UNUSED, 1);
            }
        }
    }

    // Skillpoints
    const spOrder = ["str", "dex", "int", "def", "agi"];
    const hasManualSp = spOrder.some(s => (assignedSp?.[s] || 0) !== 0);
    if (!hasManualSp) {
        finalVec.append(ENC.SP_FLAG.AUTOMATIC, 1);
    } else {
        finalVec.append(ENC.SP_FLAG.ASSIGNED, 1);
        for (const s of spOrder) {
            const val = assignedSp[s] || 0;
            if (val === 0) finalVec.append(ENC.SP_ELEMENT_FLAG.UNASSIGNED, 1);
            else {
                finalVec.append(ENC.SP_ELEMENT_FLAG.ASSIGNED, 1);
                finalVec.append(val & 0xFFF, ENC.MAX_SP_BITLEN);
            }
        }
    }

    // Level
    if (level === ENC.MAX_LEVEL) finalVec.append(ENC.LEVEL_FLAG.MAX, 1);
    else {
        finalVec.append(ENC.LEVEL_FLAG.OTHER, 1);
        finalVec.append(Math.min(Math.max(level, 1), 127), ENC.LEVEL_BITLEN);
    }

    // Aspects
    const weaponSub = build?.weapon?.subType ? String(build.weapon.subType).toLowerCase() : 'bow';
    const className = CLASS_BY_WEAPON[weaponSub] || 'Archer';
    const aspectsDb: any = (globalState as any).aspects || {};
    const classAspects: any[] = aspectsDb[className] || [];
    const usedAspects = (activeAspects || []).filter((a: any) => a && a[0]);
    if (usedAspects.length === 0 || classAspects.length === 0) {
        finalVec.append(ENC.ASPECTS_FLAG.NO_ASPECTS, 1);
    } else {
        finalVec.append(ENC.ASPECTS_FLAG.HAS_ASPECTS, 1);
        for (let i = 0; i < ENC.NUM_ASPECTS; i++) {
            const a = usedAspects[i];
            if (!a) { finalVec.append(ENC.ASPECT_SLOT_FLAG.UNUSED, 1); continue; }
            const idx = classAspects.findIndex((x: any) => (x.displayName || x.name) === a[0]);
            if (idx < 0) { finalVec.append(ENC.ASPECT_SLOT_FLAG.UNUSED, 1); continue; }
            const idVal = typeof classAspects[idx].id === 'number' ? classAspects[idx].id : idx;
            finalVec.append(ENC.ASPECT_SLOT_FLAG.USED, 1);
            finalVec.append(idVal, ENC.ASPECT_ID_BITLEN);
            finalVec.append(Math.max(0, Math.min(3, (a[1] || 1) - 1)), ENC.ASPECT_TIER_BITLEN);
        }
    }

    // Ability tree
    const selectedIds = new Set((activeAtree || []).map((v: any) => {
        const classTree: any[] = ((globalState as any).atree || {})[className] || [];
        if (typeof v === 'number' && classTree[v] && classTree[v].id !== undefined) return classTree[v].id;
        return v;
    }));
    appendTreeBits(finalVec, globalAtree, className, selectedIds);
    return `https://wynnbuilder.github.io/#${finalVec.toB64()}`;
}

// ============================ CRAFT LINK (WynnCrafter page) ============================
// Mirrors wynnbuilder js/craft.js encodeCraft/decodeCraft exactly:
// [1b legacy=0][7b version=2][6 x 12b ingredient ids][12b recipe id][2 x 3b (matTier-1)][4b atk spd if weapon][pad to 6]
const CRAFT_LINK = {
    ATK_SPD: { SLOW: 0, NORMAL: 1, FAST: 2 } as Record<string, number>,
    ATK_SPD_ID: ['SLOW', 'NORMAL', 'FAST'],
    MAT_TIER_BITLEN: 3,
    NUM_MATS: 2,
    NUM_INGS: 6,
    ING_ID_BITLEN: 12,
    RECIPE_ID_BITLEN: 12,
    VERSION_BITLEN: 7,
    ENCODING_VERSION: 2,
    URL_BASE: 'https://wynnbuilder.github.io/crafter/#'
};

const CRAFT_WEAPON_TYPES = ['WAND', 'SPEAR', 'BOW', 'DAGGER', 'RELIK'];
const POWDER_ELEMENT_NAMES = ['Earth', 'Thunder', 'Water', 'Fire', 'Air'];
const POWDER_ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];

// Matches both "Earth V Powder" (our app) and "Earth Powder V" (wynnbuilder)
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
    const elIdx = Math.floor(pid / 7);
    const tIdx = pid % 7;
    return `${POWDER_ELEMENT_NAMES[elIdx]} ${POWDER_ROMAN[tIdx]} Powder`;
}

function wbIngredientNameToId(wbIngs: any, name: string): number | null {
    const powderId = parsePowderName(name);
    if (powderId !== null) return powderId;
    const found = normalizeWbEntries(wbIngs).find((x: any) => x && (x.displayName === name || x.name === name));
    return found && typeof found.id === 'number' ? found.id : null;
}

function wbIngredientIdToName(wbIngs: any, id: number): string | null {
    if (id === 4000) return null; // "No Ingredient"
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
    if (['helmet', 'chestplate', 'leggings', 'boots'].includes(st)) return st;
    if (['ring', 'bracelet', 'necklace'].includes(st)) return st;
    return 'weapon';
}

export function encodeCraftUrl(
    ingredientNames: (string | null)[],
    wbIngs: any,
    wbRecipes: any,
    matTiers: number[],
    attackSpeed: string,
    recipe: any
): string {
    const vec = new BitVector();
    // Legacy versions always start with their first bit set -> 0 = binary encoding
    vec.append(0, 1);
    vec.append(CRAFT_LINK.ENCODING_VERSION, CRAFT_LINK.VERSION_BITLEN);

    // Ingredients (powders included, 4000 = none)
    for (let k = 0; k < CRAFT_LINK.NUM_INGS; k++) {
        const n = ingredientNames && ingredientNames[k] ? ingredientNames[k] : null;
        const id = n ? wbIngredientNameToId(wbIngs, String(n)) : null;
        vec.append(id !== null ? id : 4000, CRAFT_LINK.ING_ID_BITLEN);
    }

    // Recipe id (match by type + level range)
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

    // Material tiers
    vec.append(((matTiers && matTiers[0]) || 1) - 1, CRAFT_LINK.MAT_TIER_BITLEN);
    vec.append(((matTiers && matTiers[1]) || 1) - 1, CRAFT_LINK.MAT_TIER_BITLEN);

    // Attack speed (weapons only)
    if (CRAFT_WEAPON_TYPES.includes(String(recipe?.type || '').toUpperCase())) {
        const spd = String(attackSpeed || 'NORMAL').toUpperCase();
        const spdIdx = CRAFT_LINK.ATK_SPD[spd] !== undefined ? CRAFT_LINK.ATK_SPD[spd] : 1;
        vec.append(spdIdx & 0xF, 4);
    }

    // Pad to fit into a B64 string perfectly
    vec.append(0, 6 - (vec.length % 6));
    return `${CRAFT_LINK.URL_BASE}${vec.toB64()}`;
}

export interface DecodedCraft {
    slot: string;
    ingredientNames: (string | null)[];
    attackSpeed: string;
    weaponType: string;
    recipeType: string;
    recipeLevel: string;
    matTiers: number[];
}

function finishCraftDecode(ings: (string | null)[], wbRecipe: any, matTiers: number[], atkSpd: string): DecodedCraft {
    const recipeType = wbRecipe ? String(wbRecipe.type || '').toLowerCase() : '';
    const rl = recipeLevelOf(wbRecipe);
    const recipeLevel = rl ? `${rl[0]}-${rl[1]}` : '';
    const isWeapon = CRAFT_WEAPON_TYPES.includes(String(wbRecipe?.type || '').toUpperCase());
    const gearSlots = ['helmet', 'chestplate', 'leggings', 'boots', 'ring', 'bracelet', 'necklace'];
    const slot = isWeapon ? 'weapon' : (gearSlots.includes(recipeType) ? recipeType : 'weapon');
    return {
        slot,
        ingredientNames: ings,
        attackSpeed: atkSpd,
        weaponType: isWeapon ? recipeType : 'bow',
        recipeType,
        recipeLevel,
        matTiers
    };
}

// Accepts: full crafter URLs, "CR-xxx" hashes, or raw craft hashes.
// Returns null when the input is not a valid craft link (so callers can fall back).
export function decodeCraftUrl(urlOrHash: string, wbIngs: any, wbRecipes: any): DecodedCraft | null {
    let payload = String(urlOrHash || '').trim();
    if (!payload) return null;
    if (payload.includes('#')) payload = payload.split('#')[1];
    if (payload.startsWith('CR-')) payload = payload.substring(3);
    if (!payload || !/^[0-9A-Za-z+-]+$/.test(payload)) return null;

    // Legacy encoding: first bit set (e.g. version char "1")
    if (((B64_MAP[payload[0]] || 0) & 0x1) === 1) {
        if (payload.substring(0, 1) !== '1') return null;
        const ings: (string | null)[] = [];
        for (let i = 0; i < 6; i++) {
            const id = Base64.toInt(payload.substring(1 + 2 * i, 3 + 2 * i));
            ings.push(wbIngredientIdToName(wbIngs, id));
        }
        const recipeId = Base64.toInt(payload.substring(13, 15));
        const tierNum = Base64.toInt(payload.substring(15, 16));
        const matTiers = [tierNum % 3 === 0 ? 3 : tierNum % 3, Math.floor((tierNum - 0.5) / 3) + 1];
        const atkIdx = Base64.toInt(payload.substring(16));
        const wbRecipe = normalizeWbEntries(wbRecipes).find((r: any) => r && typeof r.id === 'number' && r.id === recipeId);
        return finishCraftDecode(ings, wbRecipe, matTiers, ['SLOW', 'NORMAL', 'FAST'][atkIdx] || 'NORMAL');
    }

    // Binary encoding (version 2)
    const cursor = new BitVectorCursor(new BitVector(payload));
    const legacy = cursor.advanceBy(1);
    if (legacy === 1) return null;
    const version = cursor.advanceBy(CRAFT_LINK.VERSION_BITLEN);
    if (version !== CRAFT_LINK.ENCODING_VERSION) return null;

    const ings: (string | null)[] = [];
    for (let i = 0; i < CRAFT_LINK.NUM_INGS; i++) {
        const id = cursor.advanceBy(CRAFT_LINK.ING_ID_BITLEN);
        ings.push(wbIngredientIdToName(wbIngs, id));
    }
    const recipeId = cursor.advanceBy(CRAFT_LINK.RECIPE_ID_BITLEN);
    const mat1 = cursor.advanceBy(CRAFT_LINK.MAT_TIER_BITLEN) + 1;
    const mat2 = cursor.advanceBy(CRAFT_LINK.MAT_TIER_BITLEN) + 1;

    const wbRecipe = normalizeWbEntries(wbRecipes).find((r: any) => r && typeof r.id === 'number' && r.id === recipeId);
    let atkSpd = 'NORMAL';
    if (wbRecipe && CRAFT_WEAPON_TYPES.includes(String(wbRecipe.type || '').toUpperCase())) {
        atkSpd = CRAFT_LINK.ATK_SPD_ID[cursor.advanceBy(4)] || 'NORMAL';
    }
    return finishCraftDecode(ings, wbRecipe, [mat1, mat2], atkSpd);
}

// ============================ DECODE (full build) ============================
export interface DecodedBuild {
    build: Record<string, string | null>;
    powders: Record<string, string[]>;
    tomes: (string | null)[];
    assignedSp: { str: number; dex: number; int: number; def: number; agi: number };
    spAutomatic: boolean;
    level: number;
    aspects: [string, number][];
    atree: number[];
    unmatched: number;
    crafted: DecodedCraft | null;
}

export function decodeWynnbuilderUrl(url: string, wbItems: any, wbTomes: any, globalAtree: any, aspectsDb?: any, wbIngs?: any, wbRecipes?: any): DecodedBuild | null {
    const entries = normalizeWbEntries(wbItems);
    if (entries.length === 0) {
        throw new Error('Wynnbuilder Item ID database is empty. Open Settings and press "Update Databases", then try again.');
    }
    const hash = url.includes('#') ? url.split('#')[1] : url;
    if (!hash) return null;
    const cursor = new BitVectorCursor(new BitVector(hash));
    const flag = cursor.advanceBy(6);
    if (flag !== 0xC) throw new Error('This does not look like a valid Wynnbuilder URL.');
    cursor.advanceBy(10);
    const idToName = buildIdToName(wbItems);
    const tomeIdToName = buildIdToName(wbTomes);
    const build: Record<string, string | null> = {};
    const powders: Record<string, string[]> = { helmet: [], chestplate: [], leggings: [], boots: [], weapon: [] };
    let unmatched = 0;
    let crafted: DecodedCraft | null = null;

    // Equipment + powders (+ CRAFTED payload)
    for (let i = 0; i < ENC.EQUIPMENT_NUM; i++) {
        const slot = EQ_SLOTS[i];
        const kind = cursor.advanceBy(ENC.EQUIPMENT_KIND.BITLEN);
        if (kind === ENC.EQUIPMENT_KIND.CRAFTED) {
            // Embedded craft hash (same bit layout as the crafter page)
            const legacy = cursor.advanceBy(1);
            if (legacy === 1) {
                crafted = null; // legacy crafts inside builds are not supported here
            } else {
                const version = cursor.advanceBy(CRAFT_LINK.VERSION_BITLEN);
                const ings: (string | null)[] = [];
                for (let k = 0; k < 6; k++) {
                    const id = cursor.advanceBy(CRAFT_LINK.ING_ID_BITLEN);
                    ings.push(wbIngredientIdToName(wbIngs, id));
                }
                const recipeId = cursor.advanceBy(CRAFT_LINK.RECIPE_ID_BITLEN);
                const mat1 = cursor.advanceBy(CRAFT_LINK.MAT_TIER_BITLEN) + 1;
                const mat2 = cursor.advanceBy(CRAFT_LINK.MAT_TIER_BITLEN) + 1;
                const wbRecipe = normalizeWbEntries(wbRecipes).find((r: any) => r && typeof r.id === 'number' && r.id === recipeId);
                let atkSpd = 'NORMAL';
                if (wbRecipe && CRAFT_WEAPON_TYPES.includes(String(wbRecipe.type || '').toUpperCase())) {
                    atkSpd = CRAFT_LINK.ATK_SPD_ID[cursor.advanceBy(4)] || 'NORMAL';
                }
                crafted = finishCraftDecode(ings, wbRecipe, [mat1, mat2], atkSpd);
                build[slot] = null;
            }
        } else {
            const rawId = cursor.advanceBy(ENC.ITEM_ID_BITLEN);
            if (rawId > 0) {
                const name = idToName[rawId - 1];
                if (name) build[slot] = name;
                else { build[slot] = `UnknownWB_${rawId - 1}`; unmatched++; }
            } else build[slot] = null;
        }
        if (POWDER_SLOTS.includes(slot)) {
            powders[slot] = readPowders(cursor);
        }
    }

    // Tomes
    const tomes: (string | null)[] = new Array(ENC.TOME_NUM).fill(null);
    const hasTomes = cursor.advanceBy(1);
    if (hasTomes === 1) {
        for (let i = 0; i < ENC.TOME_NUM; i++) {
            const used = cursor.advanceBy(1);
            if (used === 1) {
                const tid = cursor.advanceBy(ENC.TOME_ID_BITLEN);
                const name = tomeIdToName[tid];
                if (name) tomes[i] = name;
                else unmatched++;
            }
        }
    }

    // Skillpoints
    const spOrder = ["str", "dex", "int", "def", "agi"] as const;
    const assignedSp = { str: 0, dex: 0, int: 0, def: 0, agi: 0 };
    const spFlag = cursor.advanceBy(1);
    const spAutomatic = spFlag === ENC.SP_FLAG.AUTOMATIC;
    if (!spAutomatic) {
        for (const s of spOrder) {
            const elFlag = cursor.advanceBy(1);
            if (elFlag === 1) assignedSp[s] = cursor.advanceBy(ENC.MAX_SP_BITLEN);
        }
    }

    // Level
    const levelFlag = cursor.advanceBy(1);
    let level = ENC.MAX_LEVEL;
    if (levelFlag === 1) level = cursor.advanceBy(ENC.LEVEL_BITLEN);

    // Aspects + tree (class from decoded weapon)
    let className = 'Archer';
    const weaponName = build.weapon;
    if (weaponName && !String(weaponName).startsWith('UnknownWB_')) {
        const wEntry = entries.find((e: any) => (e.displayName || e.name) === weaponName);
        className = CLASS_BY_WEAPON[String(wEntry?.type || '').toLowerCase()] || 'Archer';
    } else if (crafted && crafted.slot === 'weapon') {
        className = CLASS_BY_WEAPON[crafted.weaponType] || 'Archer';
    }
    const aDb: any = aspectsDb || (globalState as any).aspects || {};
    const classAspects: any[] = aDb[className] || [];
    const aspects: [string, number][] = [];
    const hasAspects = cursor.advanceBy(1);
    if (hasAspects === 1) {
        for (let i = 0; i < ENC.NUM_ASPECTS; i++) {
            const used = cursor.advanceBy(1);
            if (used === 1) {
                const aId = cursor.advanceBy(ENC.ASPECT_ID_BITLEN);
                const aTier = cursor.advanceBy(ENC.ASPECT_TIER_BITLEN);
                const a = classAspects.find((x: any) => typeof x.id === 'number' && x.id === aId) || classAspects[aId];
                aspects.push(a ? [a.displayName || a.name, aTier + 1] : ['', 0]);
            } else aspects.push(['', 0] as any);
        }
    }
    while (aspects.length < 5) aspects.push(['', 0] as any);
    const atree = readTreeBits(cursor, globalAtree, className);
    return { build, powders, tomes, assignedSp, spAutomatic, level, aspects, atree, unmatched, crafted };
}

// ============================ TOOLBOX URL (legacy crafting links) ============================
export function encodeToolboxUrl(data: any, type: 'craft' | 'build'): string {
    try {
        const jsonStr = JSON.stringify(data);
        const encoded = btoa(unescape(encodeURIComponent(jsonStr)));
        return `wynncrafttoolbox://${type}/${encoded}`;
    } catch (e) {
        console.error('Failed to encode toolbox URL:', e);
        return '';
    }
}

export function decodeToolboxUrl(url: string): { type: 'craft' | 'build'; data: any } | null {
    try {
        let payload = url;
        if (payload.startsWith('wynncrafttoolbox://')) payload = payload.replace('wynncrafttoolbox://', '');
        const slashIdx = payload.indexOf('/');
        if (slashIdx === -1) return null;
        const type = payload.substring(0, slashIdx) as 'craft' | 'build';
        const encoded = payload.substring(slashIdx + 1);
        const jsonStr = decodeURIComponent(escape(atob(encoded)));
        return { type, data: JSON.parse(jsonStr) };
    } catch (e) {
        console.error('Failed to decode toolbox URL:', e);
        return null;
    }
}