const num = (v: any, def = 0): number => {
    if (typeof v === 'number') return isFinite(v) ? v : def;
    if (typeof v === 'string') { const p = parseFloat(v); return isFinite(p) ? p : def; }
    return def;
};
const fin = (n: number): number => (isFinite(n) ? n : 0);

export const ATTACK_SPEEDS: Record<string, { aps: number; mult: number }> = {
    SUPER_SLOW: { aps: 0.51, mult: 3.1 },
    VERY_SLOW: { aps: 0.83, mult: 2.2 },
    SLOW: { aps: 1.5, mult: 1.5 },
    NORMAL: { aps: 2.05, mult: 1.0 },
    FAST: { aps: 2.5, mult: 0.83 },
    VERY_FAST: { aps: 3.1, mult: 0.65 },
    SUPER_FAST: { aps: 4.3, mult: 0.51 }
};

export const ATTACK_SPEED_ORDER = ['SUPER_SLOW', 'VERY_SLOW', 'SLOW', 'NORMAL', 'FAST', 'VERY_FAST', 'SUPER_FAST'];

export const CLASS_DEFENSE_MULTIPLIERS: Record<string, number> = {
    relik: 1 / 1.2, bow: 1.0, wand: 1.0, dagger: 1 / 0.8, spear: 1 / 0.8
};

export const CLASS_DEF_STATS: Record<string, number> = {
    bow: 0.7, wand: 0.7, spear: 1.2, dagger: 1.2, relik: 1.0
};

export const WEP_TO_CLASS: Record<string, string> = {
    dagger: 'Assassin', spear: 'Warrior', wand: 'Mage', bow: 'Archer', relik: 'Shaman'
};

export const STAT_NAME_MAP: Record<string, string> = {
    'str': 'rawStrength', 'dex': 'rawDexterity', 'int': 'rawIntelligence', 'def': 'rawDefence', 'agi': 'rawAgility',
    'hpBonus': 'rawHealth', 'healthBonus': 'rawHealth', 'hp': 'rawHealth', 'rawHealth': 'rawHealth',
    'spd': 'walkSpeed', 'walkSpeed': 'walkSpeed',
    'sprint': 'sprint', 'sprintReg': 'sprintRegen', 'sprintRegen': 'sprintRegen',
    'jh': 'jumpHeight', 'jumpHeight': 'jumpHeight',
    'hprPct': 'healthRegen', 'healthRegen': 'healthRegen',
    'hprRaw': 'healthRegenRaw', 'healthRegenRaw': 'healthRegenRaw',
    'mr': 'manaRegen', 'manaRegen': 'manaRegen',
    'ms': 'manaSteal', 'manaSteal': 'manaSteal',
    'ls': 'lifeSteal', 'lifeSteal': 'lifeSteal',
    'eSteal': 'stealing', 'stealing': 'stealing',
    'sdPct': 'spellDamage', 'spellDamage': 'spellDamage',
    'mdPct': 'mainAttackDamage', 'mainAttackDamage': 'mainAttackDamage',
    'damPct': 'damage', 'damage': 'damage',
    'rDamPct': 'elementalDamage', 'elementalDamage': 'elementalDamage',
    'eDamPct': 'earthDamage', 'earthDamage': 'earthDamage',
    'tDamPct': 'thunderDamage', 'thunderDamage': 'thunderDamage',
    'wDamPct': 'waterDamage', 'waterDamage': 'waterDamage',
    'fDamPct': 'fireDamage', 'fireDamage': 'fireDamage',
    'aDamPct': 'airDamage', 'airDamage': 'airDamage',
    'nDamPct': 'neutralDamage', 'neutralDamage': 'neutralDamage',
    'sdRaw': 'rawSpellDamage', 'rawSpellDamage': 'rawSpellDamage',
    'mdRaw': 'rawMainAttackDamage', 'rawMainAttackDamage': 'rawMainAttackDamage',
    'damRaw': 'rawDamage', 'rawDamage': 'rawDamage',
    'rSdPct': 'elementalSpellDamage', 'elementalSpellDamage': 'elementalSpellDamage',
    'rSdRaw': 'rawElementalSpellDamage', 'rawElementalSpellDamage': 'rawElementalSpellDamage',
    'rMdPct': 'elementalMainAttackDamage', 'elementalMainAttackDamage': 'elementalMainAttackDamage',
    'rMdRaw': 'rawElementalMainAttackDamage', 'rawElementalMainAttackDamage': 'rawElementalMainAttackDamage',
    'rDamRaw': 'rawElementalDamage', 'rawElementalDamage': 'rawElementalDamage',
    'eDamRaw': 'rawEarthDamage', 'rawEarthDamage': 'rawEarthDamage',
    'tDamRaw': 'rawThunderDamage', 'rawThunderDamage': 'rawThunderDamage',
    'wDamRaw': 'rawWaterDamage', 'rawWaterDamage': 'rawWaterDamage',
    'fDamRaw': 'rawFireDamage', 'rawFireDamage': 'rawFireDamage',
    'aDamRaw': 'rawAirDamage', 'rawAirDamage': 'rawAirDamage',
    'nDamRaw': 'rawNeutralDamage', 'rawNeutralDamage': 'rawNeutralDamage',
    'eMdPct': 'earthMainAttackDamage', 'earthMainAttackDamage': 'earthMainAttackDamage',
    'tMdPct': 'thunderMainAttackDamage', 'thunderMainAttackDamage': 'thunderMainAttackDamage',
    'wMdPct': 'waterMainAttackDamage', 'waterMainAttackDamage': 'waterMainAttackDamage',
    'fMdPct': 'fireMainAttackDamage', 'fireMainAttackDamage': 'fireMainAttackDamage',
    'aMdPct': 'airMainAttackDamage', 'airMainAttackDamage': 'airMainAttackDamage',
    'eSdPct': 'earthSpellDamage', 'earthSpellDamage': 'earthSpellDamage',
    'tSdPct': 'thunderSpellDamage', 'thunderSpellDamage': 'thunderSpellDamage',
    'wSdPct': 'waterSpellDamage', 'waterSpellDamage': 'waterSpellDamage',
    'fSdPct': 'fireSpellDamage', 'fireSpellDamage': 'fireSpellDamage',
    'aSdPct': 'airSpellDamage', 'airSpellDamage': 'airSpellDamage',
    'eMdRaw': 'rawEarthMainAttackDamage', 'rawEarthMainAttackDamage': 'rawEarthMainAttackDamage',
    'tMdRaw': 'rawThunderMainAttackDamage', 'rawThunderMainAttackDamage': 'rawThunderMainAttackDamage',
    'wMdRaw': 'rawWaterMainAttackDamage', 'rawWaterMainAttackDamage': 'rawWaterMainAttackDamage',
    'fMdRaw': 'rawFireMainAttackDamage', 'rawFireMainAttackDamage': 'rawFireMainAttackDamage',
    'aMdRaw': 'rawAirMainAttackDamage', 'rawAirMainAttackDamage': 'rawAirMainAttackDamage',
    'eSdRaw': 'rawEarthSpellDamage', 'rawEarthSpellDamage': 'rawEarthSpellDamage',
    'tSdRaw': 'rawThunderSpellDamage', 'rawThunderSpellDamage': 'rawThunderSpellDamage',
    'wSdRaw': 'rawWaterSpellDamage', 'rawWaterSpellDamage': 'rawWaterSpellDamage',
    'fSdRaw': 'rawFireSpellDamage', 'rawFireSpellDamage': 'rawFireSpellDamage',
    'aSdRaw': 'rawAirSpellDamage', 'rawAirSpellDamage': 'rawAirSpellDamage',
    'rDefPct': 'elementalDefence', 'elementalDefence': 'elementalDefence',
    'eDefPct': 'earthDefence', 'earthDefence': 'earthDefence',
    'tDefPct': 'thunderDefence', 'thunderDefence': 'thunderDefence',
    'wDefPct': 'waterDefence', 'waterDefence': 'waterDefence',
    'fDefPct': 'fireDefence', 'fireDefence': 'fireDefence',
    'aDefPct': 'airDefence', 'airDefence': 'airDefence',
    'rawEarthDefense': 'rawEarthDefence', 'rawThunderDefense': 'rawThunderDefence',
    'rawWaterDefense': 'rawWaterDefence', 'rawFireDefense': 'rawFireDefence', 'rawAirDefense': 'rawAirDefence',
    'earthDefense': 'earthDefence', 'thunderDefense': 'thunderDefence',
    'waterDefense': 'waterDefence', 'fireDefense': 'fireDefence', 'airDefense': 'airDefence',
    'rawDefense': 'rawDefence', 'defense': 'rawDefence', 'defence': 'rawDefence', 'rawDefence': 'rawDefence',
    'spPct1': '1stSpellCost', '1stSpellCost': '1stSpellCost',
    'spPct2': '2ndSpellCost', '2ndSpellCost': '2ndSpellCost',
    'spPct3': '3rdSpellCost', '3rdSpellCost': '3rdSpellCost',
    'spPct4': '4thSpellCost', '4thSpellCost': '4thSpellCost',
    'spRaw1': 'raw1stSpellCost', 'raw1stSpellCost': 'raw1stSpellCost',
    'spRaw2': 'raw2ndSpellCost', 'raw2ndSpellCost': 'raw2ndSpellCost',
    'spRaw3': 'raw3rdSpellCost', 'raw3rdSpellCost': 'raw3rdSpellCost',
    'spRaw4': 'raw4thSpellCost', 'raw4thSpellCost': 'raw4thSpellCost',
    'xpb': 'combatExperience', 'combatExperience': 'combatExperience',
    'lb': 'lootBonus', 'lootBonus': 'lootBonus',
    'lq': 'lootQuality', 'lootQuality': 'lootQuality',
    'atkTier': 'rawAttackSpeed', 'rawAttackSpeed': 'rawAttackSpeed',
    'expd': 'exploding', 'exploding': 'exploding',
    'ref': 'reflection', 'reflection': 'reflection',
    'thorns': 'thorns',
    'poison': 'poison',
    'healPct': 'healingEfficiency', 'healingEfficiency': 'healingEfficiency',
    'nDamAddMin': 'rawNeutralDamageMin', 'nDamAddMax': 'rawNeutralDamageMax',
    'eDamAddMin': 'rawEarthDamageMin', 'eDamAddMax': 'rawEarthDamageMax',
    'tDamAddMin': 'rawThunderDamageMin', 'tDamAddMax': 'rawThunderDamageMax',
    'wDamAddMin': 'rawWaterDamageMin', 'wDamAddMax': 'rawWaterDamageMax',
    'fDamAddMin': 'rawFireDamageMin', 'fDamAddMax': 'rawFireDamageMax',
    'aDamAddMin': 'rawAirDamageMin', 'aDamAddMax': 'rawAirDamageMax'
};

export interface PowderStats {
    min: number; max: number; convert: number; def: number; weak: string; weakAmt: number; type: string;
}

export const POWDERS: Record<string, PowderStats> = {
    E1: { type: 'e', min: 4, max: 5, convert: 17, def: 2, weak: 'a', weakAmt: 1 }, E2: { type: 'e', min: 6, max: 7, convert: 21, def: 5, weak: 'a', weakAmt: 2 }, E3: { type: 'e', min: 7, max: 9, convert: 25, def: 9, weak: 'a', weakAmt: 3 }, E4: { type: 'e', min: 8, max: 9, convert: 31, def: 14, weak: 'a', weakAmt: 4 }, E5: { type: 'e', min: 9, max: 11, convert: 38, def: 22, weak: 'a', weakAmt: 7 }, E6: { type: 'e', min: 11, max: 12, convert: 46, def: 29, weak: 'a', weakAmt: 7 }, E7: { type: 'e', min: 12, max: 14, convert: 52, def: 37, weak: 'a', weakAmt: 12 },
    T1: { type: 't', min: 1, max: 8, convert: 9, def: 2, weak: 'e', weakAmt: 1 }, T2: { type: 't', min: 1, max: 12, convert: 11, def: 4, weak: 'e', weakAmt: 1 }, T3: { type: 't', min: 2, max: 14, convert: 13, def: 8, weak: 'e', weakAmt: 2 }, T4: { type: 't', min: 2, max: 15, convert: 17, def: 13, weak: 'e', weakAmt: 3 }, T5: { type: 't', min: 3, max: 17, convert: 22, def: 20, weak: 'e', weakAmt: 5 }, T6: { type: 't', min: 4, max: 19, convert: 28, def: 28, weak: 'e', weakAmt: 6 }, T7: { type: 't', min: 5, max: 21, convert: 32, def: 36, weak: 'e', weakAmt: 11 },
    W1: { type: 'w', min: 3, max: 4, convert: 13, def: 3, weak: 't', weakAmt: 1 }, W2: { type: 'w', min: 5, max: 6, convert: 15, def: 6, weak: 't', weakAmt: 1 }, W3: { type: 'w', min: 6, max: 8, convert: 17, def: 11, weak: 't', weakAmt: 3 }, W4: { type: 'w', min: 7, max: 8, convert: 21, def: 16, weak: 't', weakAmt: 4 }, W5: { type: 'w', min: 8, max: 10, convert: 26, def: 23, weak: 't', weakAmt: 6 }, W6: { type: 'w', min: 10, max: 13, convert: 32, def: 32, weak: 't', weakAmt: 10 }, W7: { type: 'w', min: 11, max: 15, convert: 38, def: 40, weak: 't', weakAmt: 15 },
    F1: { type: 'f', min: 2, max: 5, convert: 14, def: 3, weak: 'w', weakAmt: 1 }, F2: { type: 'f', min: 4, max: 7, convert: 16, def: 6, weak: 'w', weakAmt: 1 }, F3: { type: 'f', min: 5, max: 9, convert: 19, def: 10, weak: 'w', weakAmt: 2 }, F4: { type: 'f', min: 6, max: 9, convert: 24, def: 15, weak: 'w', weakAmt: 3 }, F5: { type: 'f', min: 7, max: 11, convert: 30, def: 22, weak: 'w', weakAmt: 5 }, F6: { type: 'f', min: 9, max: 14, convert: 37, def: 31, weak: 'w', weakAmt: 9 }, F7: { type: 'f', min: 10, max: 16, convert: 44, def: 39, weak: 'w', weakAmt: 14 },
    A1: { type: 'a', min: 2, max: 6, convert: 11, def: 3, weak: 'f', weakAmt: 1 }, A2: { type: 'a', min: 3, max: 9, convert: 14, def: 6, weak: 'f', weakAmt: 2 }, A3: { type: 'a', min: 4, max: 11, convert: 17, def: 10, weak: 'f', weakAmt: 3 }, A4: { type: 'a', min: 5, max: 11, convert: 22, def: 16, weak: 'f', weakAmt: 5 }, A5: { type: 'a', min: 7, max: 12, convert: 28, def: 23, weak: 'f', weakAmt: 7 }, A6: { type: 'a', min: 8, max: 15, convert: 35, def: 30, weak: 'f', weakAmt: 8 }, A7: { type: 'a', min: 9, max: 17, convert: 42, def: 38, weak: 'f', weakAmt: 13 }
};

export function skillPointsToPercentage(skp: number): number {
    const s = num(skp);
    if (s <= 0) return 0.0;
    const capped = Math.min(s, 150);
    const r = 0.9908;
    return fin((r / (1 - r) * (1 - Math.pow(r, capped))) / 100.0);
}

export const skillpoint_final_mult = [1, 1, 0.5 / skillPointsToPercentage(150), 0.867, 0.951];
export const skillpoint_damage_mult = [1, 1, 1, 0.867, 0.951];

export function levelToSkillPoints(level: number): number {
    const l = num(level);
    if (l < 1) return 0;
    if (l >= 101) return 200;
    return (l - 1) * 2;
}

export function levelToHPBase(level: number): number {
    let l = num(level);
    if (l < 1) return 5;
    if (l > 121) l = 121;
    return 5 * l + 5;
}

export function getSkillPointPct(sp: number, type: 'str' | 'dex' | 'int' | 'def' | 'agi' = 'str'): number {
    const rawPct = skillPointsToPercentage(sp);
    if (type === 'int') return fin(rawPct * skillpoint_final_mult[2]);
    if (type === 'def') return fin(rawPct * skillpoint_final_mult[3]);
    if (type === 'agi') return fin(rawPct * skillpoint_final_mult[4]);
    return fin(rawPct);
}

function rawToPctUncapped(raw: number, pct: number): number {
    return fin(num(raw) * (1 + num(pct) / 100));
}

export function formatAtkSpd(s: string) {
    if (!s) return 'NORMAL';
    let upper = String(s).toUpperCase().replace(/_/g, '').replace(/ /g, '');
    if (upper === 'SUPERSLOW') return 'SUPER_SLOW';
    if (upper === 'VERYSLOW') return 'VERY_SLOW';
    if (upper === 'SLOW') return 'SLOW';
    if (upper === 'NORMAL') return 'NORMAL';
    if (upper === 'FAST') return 'FAST';
    if (upper === 'VERYFAST') return 'VERY_FAST';
    if (upper === 'SUPERFAST') return 'SUPER_FAST';
    return 'NORMAL';
}

const parseVal = (val: any, props: Record<string, number>): number => {
    if (typeof val === 'number') return isFinite(val) ? val : 0;
    if (typeof val === 'string') {
        let mult = 1;
        let key = val;
        if (key.startsWith('-')) { mult = -1; key = key.substring(1); }
        if (props[key] !== undefined) return num(props[key]) * mult;
        const parsed = Number(val);
        return isFinite(parsed) ? parsed : 0;
    }
    return 0;
};

function getIdentValue(valObj: any, rollType: 'raw' | 'max' | 'min' = 'max'): number {
    if (valObj === undefined || valObj === null) return 0;
    if (typeof valObj === 'number') return isFinite(valObj) ? valObj : 0;
    if (typeof valObj === 'object') {
        if (rollType === 'max' && valObj.max !== undefined) return num(valObj.max);
        if (rollType === 'min' && valObj.min !== undefined) return num(valObj.min);
        if (valObj.raw !== undefined) return num(valObj.raw);
        return 0;
    }
    const parsed = Number(valObj);
    return isFinite(parsed) ? parsed : 0;
}

interface ActiveSpell {
    name: string;
    cost: number;
    display?: string;
    parts: any[];
}

// AGGREGATE STATS
export function aggregateStats(
    items: any[],
    setsDb: Record<string, any> = {},
    powderState: Record<string, string[]> = {},
    activeAspects: [string, number][] = [],
    activeAtree: number[] = [],
    aspectsDb: Record<string, any> = {},
    atreeDb: Record<string, any> = {},
    activeSpecialsData: { name: string, type: string, level: number, elem: string }[] = [],
    activeBoosts: string[] = [],
    majidDb: Record<string, any> = {},
    level: number = 106,
    rollType: 'raw' | 'max' | 'min' = 'max'
) {
    const validItems = (items || []).filter(Boolean);
    const totals: Record<string, number> = {};
    const reqs = { str: 0, dex: 0, int: 0, def: 0, agi: 0 };
    const setsCount: Record<string, number> = {};
    const majorIds: Set<string> = new Set();
    let baseItemHp = 0;
    let weaponStats: any = null;
    let baseDefenses = { e: 0, t: 0, w: 0, f: 0, a: 0 };

    const addTotal = (key: string, val: any) => {
        const v = num(val);
        if (v === 0) return;
        totals[key] = num(totals[key]) + v;
    };

    validItems.forEach((item: any) => {
        reqs.str = Math.max(reqs.str, num(item.requirements?.strength));
        reqs.dex = Math.max(reqs.dex, num(item.requirements?.dexterity));
        reqs.int = Math.max(reqs.int, num(item.requirements?.intelligence));
        reqs.def = Math.max(reqs.def, num(item.requirements?.defence || item.requirements?.defense));
        reqs.agi = Math.max(reqs.agi, num(item.requirements?.agility));

        baseItemHp += num(item.base?.baseHealth || item.health);

        const rawType = String(item.type || '').toLowerCase();
        const rawSubType = String(item.subType || '').toLowerCase();
        if (rawType === 'weapon' || ['bow', 'spear', 'wand', 'dagger', 'relik'].includes(rawSubType)) weaponStats = item;

        const isArmor = ['helmet', 'chestplate', 'leggings', 'boots', 'ring', 'bracelet', 'necklace'].some(s => rawType.includes(s) || rawSubType.includes(s));
        if (isArmor) {
            baseDefenses.e += num(item.base?.baseEarthDefence ?? item.earthDefence ?? item.earthDefense);
            baseDefenses.t += num(item.base?.baseThunderDefence ?? item.thunderDefence ?? item.thunderDefense);
            baseDefenses.w += num(item.base?.baseWaterDefence ?? item.waterDefence ?? item.waterDefense);
            baseDefenses.f += num(item.base?.baseFireDefence ?? item.fireDefence ?? item.fireDefense);
            baseDefenses.a += num(item.base?.baseAirDefence ?? item.airDefence ?? item.airDefense);
        }

        const slotMatch = ['helmet', 'chestplate', 'leggings', 'boots'].find(s => rawType.includes(s) || rawSubType.includes(s));
        if (slotMatch && powderState[slotMatch]) {
            powderState[slotMatch].forEach(p => {
                const powderKey = String(p).toUpperCase();
                if (POWDERS[powderKey]) {
                    const pow = POWDERS[powderKey];
                    addTotal(`raw${pow.type.toUpperCase()}Defence`, pow.def);
                    addTotal(`raw${pow.weak.toUpperCase()}Defence`, -pow.weakAmt);
                }
            });
        }

        const setList = item.sets || (item.set ? [item.set] : []);
        setList.forEach((s: string) => { setsCount[s] = (setsCount[s] || 0) + 1; });

        if (item.identifications) {
            Object.entries(item.identifications).forEach(([key, valObj]) => {
                addTotal(STAT_NAME_MAP[key] || key, getIdentValue(valObj, rollType));
            });
        }

        addTotal('rawStrength', item.rawStrength);
        addTotal('rawDexterity', item.rawDexterity);
        addTotal('rawIntelligence', item.rawIntelligence);
        addTotal('rawDefence', item.rawDefence);
        addTotal('rawDefence', item.rawDefense);
        addTotal('rawAgility', item.rawAgility);

        if (item.majorIds) {
            if (Array.isArray(item.majorIds)) item.majorIds.forEach((id: string) => majorIds.add(id));
            else if (typeof item.majorIds === 'object') Object.keys(item.majorIds).forEach(id => majorIds.add(id));
        }
    });

    Object.entries(setsCount).forEach(([setName, count]) => {
        if (setName.toLowerCase().includes('hive') && count > 1) {
            ['rawStrength', 'rawDexterity', 'rawIntelligence', 'rawDefence', 'rawAgility'].forEach(k => addTotal(k, -999));
        }
        if (count > 0 && setsDb && setsDb[setName]) {
            const setDef = setsDb[setName];
            const bonuses = setDef.bonuses || [];
            const idx = Math.min(count, bonuses.length) - 1;
            if (idx >= 0 && bonuses[idx]) {
                Object.entries(bonuses[idx]).forEach(([key, val]) => {
                    addTotal(STAT_NAME_MAP[key] || key, num(val));
                });
            }
        }
    });

    const hpBaseLvl = levelToHPBase(level);
    totals['hp'] = Math.max(5, hpBaseLvl + num(baseItemHp) + num(totals['rawHealth']));

    const weaponType = weaponStats ? String(weaponStats.subType || weaponStats.type || '').toLowerCase() : 'bow';
    const className = WEP_TO_CLASS[weaponType] || 'Archer';

    const activeSpells: Record<number, ActiveSpell> = {};

    if (className === 'Archer') {
        activeSpells[0] = { name: 'Bow Shot', cost: 0, parts: [{ name: 'Single Shot', type: 'damage', multipliers: [100, 0, 0, 0, 0, 0] }] };
    } else if (className === 'Warrior') {
        activeSpells[0] = { name: 'Spear Attack', cost: 0, parts: [{ name: 'Melee', type: 'damage', multipliers: [100, 0, 0, 0, 0, 0] }] };
    } else if (className === 'Assassin') {
        activeSpells[0] = { name: 'Dagger Attack', cost: 0, parts: [{ name: 'Melee', type: 'damage', multipliers: [100, 0, 0, 0, 0, 0] }] };
    } else if (className === 'Mage') {
        activeSpells[0] = { name: 'Wand Attack', cost: 0, parts: [{ name: 'Melee', type: 'damage', multipliers: [100, 0, 0, 0, 0, 0] }] };
    } else if (className === 'Shaman') {
        activeSpells[0] = { name: 'Relik Attack', cost: 0, display: 'Total', parts: [{ name: 'Single Beam', type: 'damage', multipliers: [33, 0, 0, 0, 0, 0] }, { name: 'Total', type: 'total', hits: { 'Single Beam': 3 } }] };
    }

    const globalProps: Record<string, number> = {};
    const allEffects: any[] = [];

    if (activeAtree.length > 0 && atreeDb[className]) {
        for (const idx of activeAtree) {
            const node = atreeDb[className].find((n: any) => n.id === idx) || atreeDb[className][idx];
            if (node) {
                if (node.properties) {
                    for (const [pk, pv] of Object.entries(node.properties)) {
                        globalProps[`${node.id !== undefined ? node.id : idx}.${pk}`] = num(pv);
                    }
                }
                if (node.effects) {
                    for (const eff of node.effects) {
                        allEffects.push({ ...eff, __src: `tree_${node.id !== undefined ? node.id : idx}_${node.display_name || ''}` });
                    }
                }
            }
        }
    }

    if (activeAspects.length > 0 && aspectsDb[className]) {
        const classAspects = aspectsDb[className];
        for (const [aName, aVal] of activeAspects) {
            if (!aName || !aVal) continue;
            const aspect = classAspects.find((a: any) => a.displayName === aName || a.name === aName);
            if (aspect && aspect.tiers) {
                let activeTierData: any = null;
                for (const tier of aspect.tiers) {
                    if ((tier.threshold !== undefined ? tier.threshold : 1) <= aVal) activeTierData = tier;
                }
                if (!activeTierData && aspect.tiers[aVal - 1]) activeTierData = aspect.tiers[aVal - 1];
                if (activeTierData && activeTierData.abilities) {
                    for (const abil of activeTierData.abilities) {
                        if (abil.effects) {
                            for (const eff of abil.effects) {
                                allEffects.push({ ...eff, __src: `aspect_${aName}_${abil.name || ''}` });
                            }
                        }
                        if (abil.properties) {
                            for (const [pk, pv] of Object.entries(abil.properties)) {
                                globalProps[`aspect.${pk}`] = num(pv);
                            }
                        }
                    }
                }
            }
        }
    }

    for (const mId of Array.from(majorIds)) {
        const cleanId = mId.toLowerCase().replace(/[^a-z0-9]/g, '');
        const safeId = Object.keys(majidDb).find(k => k.toLowerCase().replace(/[^a-z0-9]/g, '') === cleanId);
        if (safeId && majidDb[safeId]?.abilities) {
            for (const abil of majidDb[safeId].abilities) {
                if (abil.class === className || abil.class === 'Any') {
                    if (abil.effects) {
                        for (const eff of abil.effects) {
                            allEffects.push({ ...eff, __src: `majid_${mId}_${abil.name || ''}` });
                        }
                    }
                }
            }
        }
    }

    const addMult = (multName: string, val: number, eff: any, outObj: any) => {
        const src = eff.__src || 'unknown';
        const spellId = (eff && eff.base_spell !== undefined) ? num(eff.base_spell)
            : (outObj && outObj.spell !== undefined) ? num(outObj.spell)
            : (outObj && outObj.base_spell !== undefined) ? num(outObj.base_spell) : null;
        const part = (eff && eff.target_part) ? String(eff.target_part)
            : (eff && eff.part) ? String(eff.part)
            : (outObj && outObj.part) ? String(outObj.part)
            : (outObj && outObj.target_part) ? String(outObj.target_part) : '';
        const elem = (eff && eff.elem) ? String(eff.elem)
            : (eff && eff.element) ? String(eff.element)
            : (outObj && outObj.elem) ? String(outObj.elem)
            : (outObj && outObj.element) ? String(outObj.element) : '';
        const key = `${multName}::${src}::${spellId === null ? '' : spellId}::${part}::${elem}`;
        totals[key] = num(totals[key]) + val;
    };

    for (const eff of allEffects) {
        if (eff.type === 'replace_spell') {
            activeSpells[num(eff.base_spell)] = {
                name: eff.name,
                cost: eff.cost !== undefined ? parseVal(eff.cost, globalProps) : (activeSpells[num(eff.base_spell)]?.cost || 0),
                display: eff.display || 'Total Damage',
                parts: JSON.parse(JSON.stringify(eff.parts || []))
            };
        }
    }

    for (const eff of allEffects) {
        if (eff.type === 'add_spell_prop') {
            const spell = activeSpells[num(eff.base_spell)];
            if (spell) {
                if (eff.cost !== undefined) spell.cost += parseVal(eff.cost, globalProps);
                if (eff.target_part) {
                    let part = spell.parts.find((p: any) => p.name === eff.target_part);
                    if (!part) {
                        part = { name: eff.target_part, type: 'damage', multipliers: [0, 0, 0, 0, 0, 0] };
                        spell.parts.push(part);
                    }
                    if (eff.multipliers) {
                        if (!part.multipliers) part.multipliers = [0, 0, 0, 0, 0, 0];
                        if (eff.behavior === 'overwrite') {
                            part.multipliers = eff.multipliers.map((v: any) => parseVal(v, globalProps));
                        } else {
                            for (let i = 0; i < 6; i++) {
                                part.multipliers[i] = num(part.multipliers[i]) + parseVal(eff.multipliers[i], globalProps);
                            }
                        }
                    }
                    if (eff.hits) {
                        if (eff.behavior === 'overwrite') {
                            part.hits = { ...eff.hits };
                        } else {
                            if (!part.hits) part.hits = {};
                            for (const [hk, hv] of Object.entries(eff.hits)) {
                                part.hits[hk] = num(part.hits[hk]) + parseVal(hv, globalProps);
                            }
                        }
                    }
                }
            }
        }
    }

    for (const eff of allEffects) {
        if (eff.type === 'raw_stat' && eff.bonuses) {
            if (eff.toggle && !activeBoosts.includes(eff.toggle)) continue;
            for (const b of eff.bonuses) {
                if (b.type === 'stat') {
                    const mappedName = STAT_NAME_MAP[b.name] || b.name;
                    const val = parseVal(b.value, globalProps);
                    if (mappedName === 'damMult' || mappedName === 'healMult') {
                        addMult(mappedName, val, eff, b);
                    } else {
                        addTotal(mappedName, val);
                    }
                }
            }
        } else if (eff.type === 'stat_scaling') {
            let val = 0;
            if (eff.slider) {
                const sliderKey = eff.slider_name ? `${eff.abil || eff.__src || ''}.${eff.slider_name}` : null;
                const current = sliderKey && globalProps[sliderKey] !== undefined ? num(globalProps[sliderKey]) : 0;
                val = parseVal(eff.scaling?.[0], globalProps) * current;
            } else if (eff.inputs && eff.inputs.length > 0) {
                for (let i = 0; i < eff.inputs.length; i++) {
                    const input = eff.inputs[i];
                    const scale = parseVal(eff.scaling?.[i], globalProps) || 0;
                    let inVal = 0;
                    if (input.type === 'prop') {
                        inVal = parseVal(`${input.abil}.${input.name}`, globalProps);
                    } else if (input.type === 'stat') {
                        inVal = num(totals[STAT_NAME_MAP[input.name] || input.name]);
                    }
                    val += inVal * scale;
                }
            } else {
                val = parseVal(eff.scaling?.[0], globalProps);
            }
            const outputs = Array.isArray(eff.output) ? eff.output : (eff.output ? [eff.output] : []);
            for (const outObj of outputs) {
                if (outObj && outObj.name) {
                    const mappedName = STAT_NAME_MAP[outObj.name] || outObj.name;
                    if (mappedName === 'damMult' || mappedName === 'healMult') {
                        addMult(mappedName, val, eff, outObj);
                    } else {
                        addTotal(mappedName, val);
                    }
                }
            }
        }
    }

    for (const sp of activeSpecialsData) {
        const lvl = num(sp.level);
        if (sp.name === 'Courage') addTotal('damage', 50 + lvl * 15);
        if (sp.name === 'Endurance') addTotal('rawDefence', 50 + lvl * 15);
        if (sp.name === 'Curse') addTotal('damage', 90 + (lvl - 1) * 20);
        if (sp.name === 'Concentration') {
            const reduction = Math.min(4, Math.ceil(lvl / 2));
            ['raw1stSpellCost', 'raw2ndSpellCost', 'raw3rdSpellCost', 'raw4thSpellCost'].forEach(k => addTotal(k, -reduction));
        }
    }

    if (activeBoosts.includes('Radiance')) addTotal('damage', 15);
    if (activeBoosts.includes('Divine Honor')) addTotal('damage', 5);
    if (activeBoosts.includes('Shine')) addTotal('damage', 5);
    if (activeBoosts.includes('Emboldening Cry')) addTotal('spellDamage', 8);
    if (activeBoosts.includes('Vengeful Spirit')) addTotal('spellDamage', 20);

    const spBonuses = {
        str: num(totals['rawStrength']), dex: num(totals['rawDexterity']),
        int: num(totals['rawIntelligence']), def: num(totals['rawDefence']),
        agi: num(totals['rawAgility']),
    };

    return { totals, reqs, spBonuses, baseItemHp, baseDefenses, setsCount, weaponStats, majorIds: Array.from(majorIds), activeSpells, globalProps };
}

// DEFENSES
export function calculateDefenses(aggregated: any, totalSp: Record<string, number>, level: number) {
    const { totals, baseItemHp, baseDefenses, weaponStats } = aggregated;
    const baseHp = levelToHPBase(level);
    const bonusHp = num(totals['rawHealth']);
    const totalHp = Math.max(5, baseHp + num(baseItemHp) + bonusHp);

    const def_pct = getSkillPointPct(num(totalSp.def), 'def');
    const agi_pct = getSkillPointPct(num(totalSp.agi), 'agi');

    const weaponType = weaponStats ? String(weaponStats.subType || weaponStats.type || '').toLowerCase() : '';

    const classDef = CLASS_DEF_STATS[weaponType] !== undefined ? CLASS_DEF_STATS[weaponType] : 1.0;
    const defMult = 2 - classDef;
    const agi_reduction = 0.1;

    let denom = agi_reduction * agi_pct + (1 - agi_pct) * (1 - def_pct);
    if (!isFinite(denom) || denom === 0) denom = 1;
    let denomNoAgi = 1 - def_pct;
    if (!isFinite(denomNoAgi) || denomNoAgi === 0) denomNoAgi = 1;

    const ehp = fin(totalHp / denom / defMult);
    const ehpNoAgi = fin(totalHp / denomNoAgi / defMult);

    const rawHpr = num(totals['healthRegenRaw']);
    const pctHpr = num(totals['healthRegen']);
    const hpr = fin(rawHpr * (1 + pctHpr / 100));
    const ehpr = fin(hpr / denom / defMult);
    const ehprNoAgi = fin(hpr / denomNoAgi / defMult);

    const calcEle = (raw: number, pct: number) => Math.round(rawToPctUncapped(raw, pct) * 100) / 100;

    return {
        hp: Math.floor(fin(totalHp)),
        ehp: Math.floor(ehp),
        ehpNoAgi: Math.floor(ehpNoAgi),
        hpr: Math.floor(hpr),
        ehpr: Math.floor(ehpr),
        ehprNoAgi: Math.floor(ehprNoAgi),
        ls: num(totals['lifeSteal']), ms: num(totals['manaSteal']), mr: num(totals['manaRegen']),
        poison: num(totals['poison']), thorns: num(totals['thorns']),
        expd: num(totals['exploding']), reflection: num(totals['reflection']),
        defPct: fin(def_pct * 100), agiPct: fin(agi_pct * 100),
        elements: {
            e: calcEle(num(baseDefenses.e) + num(totals['rawEarthDefence']), num(totals['earthDefence'])),
            t: calcEle(num(baseDefenses.t) + num(totals['rawThunderDefence']), num(totals['thunderDefence'])),
            w: calcEle(num(baseDefenses.w) + num(totals['rawWaterDefence']), num(totals['waterDefence'])),
            f: calcEle(num(baseDefenses.f) + num(totals['rawFireDefence']), num(totals['fireDefence'])),
            a: calcEle(num(baseDefenses.a) + num(totals['rawAirDefence']), num(totals['airDefence'])),
        }
    };
}

// DAMAGES
export function calculateDamages(aggregated: any, totalSp: Record<string, number>, weaponPowders: string[]) {
    const { totals, weaponStats, activeSpells, globalProps } = aggregated;
    if (!weaponStats || !activeSpells) return null;

    const rawAtkSpd = weaponStats.base?.baseAttackSpeed || weaponStats.attackSpeed || weaponStats.baseAttackSpeed || 'NORMAL';
    const atkSpdLabel = formatAtkSpd(String(rawAtkSpd));
    let atkSpdIdx = ATTACK_SPEED_ORDER.indexOf(atkSpdLabel);
    if (atkSpdIdx === -1) atkSpdIdx = 3;
    const bonusAtkSpd = num(totals['rawAttackSpeed']);
    atkSpdIdx = Math.max(0, Math.min(6, atkSpdIdx + bonusAtkSpd));
    const finalAtkSpdLabel = ATTACK_SPEED_ORDER[atkSpdIdx];
    const spdData = ATTACK_SPEEDS[finalAtkSpdLabel] || ATTACK_SPEEDS.NORMAL;

    const strPct = skillPointsToPercentage(num(totalSp.str));
    const dexMult = skillPointsToPercentage(num(totalSp.dex));

    const parseBaseDmg = (key: string) => {
        let dmgObj = weaponStats.base?.[key] || weaponStats[key];
        if (dmgObj === undefined || dmgObj === null) return null;
        if (typeof dmgObj === 'object') return { min: num(dmgObj.min), max: num(dmgObj.max) };
        const parsed = Number(dmgObj);
        return isFinite(parsed) ? { min: parsed, max: parsed } : null;
    };
    const getBaseDmg = (key1: string, key2: string) => {
        let res = parseBaseDmg(key1);
        if (!res) res = parseBaseDmg(key2);
        if (!res) res = { min: 0, max: 0 };
        return (res.min + res.max) / 2;
    };

    let nDmg = getBaseDmg('baseDamage', 'damage') + (num(totals['rawNeutralDamageMin']) + num(totals['rawNeutralDamageMax'])) / 2;
    let eDmg = getBaseDmg('baseEarthDamage', 'earthDamage') + (num(totals['rawEarthDamageMin']) + num(totals['rawEarthDamageMax'])) / 2;
    let tDmg = getBaseDmg('baseThunderDamage', 'thunderDamage') + (num(totals['rawThunderDamageMin']) + num(totals['rawThunderDamageMax'])) / 2;
    let wDmg = getBaseDmg('baseWaterDamage', 'waterDamage') + (num(totals['rawWaterDamageMin']) + num(totals['rawWaterDamageMax'])) / 2;
    let fDmg = getBaseDmg('baseFireDamage', 'fireDamage') + (num(totals['rawFireDamageMin']) + num(totals['rawFireDamageMax'])) / 2;
    let aDmg = getBaseDmg('baseAirDamage', 'airDamage') + (num(totals['rawAirDamageMin']) + num(totals['rawAirDamageMax'])) / 2;

    let conversions: Record<string, number> = { e: 0, t: 0, w: 0, f: 0, a: 0 };
    let flats: Record<string, number> = { e: 0, t: 0, w: 0, f: 0, a: 0 };

    if (weaponPowders && weaponPowders.length > 0) {
        let totalConv = 0;
        weaponPowders.forEach(p => {
            const pow = POWDERS[String(p).toUpperCase()];
            if (pow) {
                conversions[pow.type] += pow.convert / 100;
                totalConv += pow.convert / 100;
                flats[pow.type] += (pow.min + pow.max) / 2;
            }
        });
        if (totalConv > 1) {
            const scale = 1 / totalConv;
            Object.keys(conversions).forEach(k => conversions[k] *= scale);
            totalConv = 1;
        }
        const originalNeutral = nDmg;
        nDmg = originalNeutral * (1 - totalConv);
        eDmg += (originalNeutral * conversions.e) + flats.e;
        tDmg += (originalNeutral * conversions.t) + flats.t;
        wDmg += (originalNeutral * conversions.w) + flats.w;
        fDmg += (originalNeutral * conversions.f) + flats.f;
        aDmg += (originalNeutral * conversions.a) + flats.a;
    }

    const genericDamage = num(totals['damage']);
    const mainAtkPct = (num(totals['mainAttackDamage']) + genericDamage) / 100;
    const spellPct = (num(totals['spellDamage']) + genericDamage) / 100;

    const rawMainAtk = num(totals['rawMainAttackDamage']) + num(totals['rawDamage']);
    const rawSpellDmg = num(totals['rawSpellDamage']) + num(totals['rawDamage']);

    const globalEleRawMelee = num(totals['rawElementalDamage']) + num(totals['rawElementalMainAttackDamage']);
    const globalEleRawSpell = num(totals['rawElementalDamage']) + num(totals['rawElementalSpellDamage']);

    const eleDamPct = num(totals['elementalDamage']) / 100;
    const globalElePctMelee = eleDamPct + num(totals['elementalMainAttackDamage']) / 100;
    const globalElePctSpell = eleDamPct + num(totals['elementalSpellDamage']) / 100;

    const getElePct = (elem: string, spMult: number, isMelee: boolean) => {
        const basePct = num(totals[`${elem.toLowerCase()}Damage`]) / 100;
        const specPct = isMelee
            ? num(totals[`${elem.toLowerCase()}MainAttackDamage`]) / 100
            : num(totals[`${elem.toLowerCase()}SpellDamage`]) / 100;
        const globalElePct = isMelee ? globalElePctMelee : globalElePctSpell;
        return fin(basePct + specPct + globalElePct + spMult);
    };

    const parseHits = (val: any) => parseVal(val, globalProps);

    const spellResults: any[] = [];
    let meleeResult = { name: 'Attack', normal: 0, crit: 0, total: 0 };

    const costRaws = [num(totals['raw1stSpellCost']), num(totals['raw2ndSpellCost']), num(totals['raw3rdSpellCost']), num(totals['raw4thSpellCost'])];
    const costPcts = [num(totals['1stSpellCost']), num(totals['2ndSpellCost']), num(totals['3rdSpellCost']), num(totals['4thSpellCost'])];

    // Base weapon damage
    const bDmg = [fin(nDmg), fin(eDmg), fin(tDmg), fin(wDmg), fin(fDmg), fin(aDmg)];

    const ELE_TAGS = ['n', 'e', 't', 'w', 'f', 'a'];

    for (const [spellIdStr, spellData] of Object.entries(activeSpells)) {
        const spell = spellData as ActiveSpell;
        const spellId = parseInt(spellIdStr);
        const isMelee = spellId === 0;

        let finalCost = num(spell.cost);
        if (!isMelee) {
            const costIdx = spellId - 1;
            if (costIdx >= 0 && costIdx <= 3) {
                const intPct = getSkillPointPct(num(totalSp.int), 'int');
                finalCost = Math.max(1, Math.ceil(num(spell.cost) * (1 - intPct) * (1 + costPcts[costIdx] / 100)) + costRaws[costIdx]);
            }
        }

        const partResults: Record<string, { normal: number, crit: number }> = {};

        for (const part of (spell.parts || [])) {
            if (!part.type || part.type === 'damage') {
                // targeted multiplicative tree/aspect/id multipliers
                let damage_mult = 1;
                const ele_mult = [1, 1, 1, 1, 1, 1];
                for (const [k, v] of Object.entries(totals)) {
                    if (!k.startsWith('damMult')) continue;
                    const val = num(v);
                    if (val === 0) continue;
                    let spellFilter: number | null = null;
                    let partFilter: string | null = null;
                    let elemTag: string | null = null;
                    if (k.startsWith('damMult::')) {
                        const seg = k.split('::');
                        if (seg[2] !== undefined && seg[2] !== '') spellFilter = parseInt(seg[2]);
                        if (seg[3] !== undefined && seg[3] !== '') partFilter = seg[3];
                        if (seg[4] !== undefined && seg[4] !== '') elemTag = seg[4];
                    } else {
                        let rest = k.substring(7);
                        if (rest.startsWith('.')) rest = rest.substring(1);
                        const semi = rest.indexOf(';');
                        if (semi !== -1) { elemTag = rest.substring(semi + 1).trim(); rest = rest.substring(0, semi); }
                        const colon = rest.indexOf(':');
                        if (colon !== -1) {
                            const after = rest.substring(colon + 1);
                            const dot2 = after.indexOf('.');
                            if (dot2 !== -1) {
                                const s = after.substring(0, dot2);
                                if (s !== '' && !isNaN(parseInt(s))) spellFilter = parseInt(s);
                                partFilter = after.substring(dot2 + 1).trim() || null;
                            } else if (after !== '' && !isNaN(parseInt(after))) {
                                spellFilter = parseInt(after);
                            }
                            rest = rest.substring(0, colon);
                        }
                    }
                    if (spellFilter !== null && !isNaN(spellFilter) && spellFilter !== spellId) continue;
                    if (partFilter !== null && partFilter !== part.name) continue;
                    if (elemTag) {
                        if (elemTag === 'm') { if (isMelee) damage_mult *= (1 + val / 100); }
                        else { const idx = ELE_TAGS.indexOf(elemTag); if (idx !== -1) ele_mult[idx] *= (1 + val / 100); }
                    } else {
                        damage_mult *= (1 + val / 100);
                    }
                }

                const mults = Array.isArray(part.multipliers) ? part.multipliers : [];
                const m = [0, 1, 2, 3, 4, 5].map(i => num(mults[i]) / 100);
                const m_n = m[0];
                const totalMult = m[0] + m[1] + m[2] + m[3] + m[4] + m[5];

                const getFlat = (elem: string) => {
                    const rawE = num(totals[`raw${elem}Damage`]);
                    if (isMelee) {
                        const rawM = num(totals[`raw${elem}MainAttackDamage`]);
                        return (rawE + rawM + globalEleRawMelee);
                    } else {
                        const rawS = num(totals[`raw${elem}SpellDamage`]);
                        return rawE + rawS + globalEleRawSpell;
                    }
                };

                const f_n = isMelee ? rawMainAtk : rawSpellDmg;
                const f_e = getFlat('Earth');
                const f_t = getFlat('Thunder');
                const f_w = getFlat('Water');
                const f_f = getFlat('Fire');
                const f_a = getFlat('Air');

                // Spells AND melee both use the raw (non speed-scaled) weapon damage.
                const activeBDmg = bDmg;
                const wTotal = activeBDmg[0] + activeBDmg[1] + activeBDmg[2] + activeBDmg[3] + activeBDmg[4] + activeBDmg[5];

                // 1) conversions (spell multipliers)
                const base = [0, 0, 0, 0, 0, 0];
                base[0] = activeBDmg[0] * m_n;
                for (let i = 1; i <= 5; i++) base[i] = activeBDmg[i] * m_n + wTotal * m[i];

                // 2) additive DamAdd
                const addMin = [num(totals['rawNeutralDamageMin']), num(totals['rawEarthDamageMin']), num(totals['rawThunderDamageMin']), num(totals['rawWaterDamageMin']), num(totals['rawFireDamageMin']), num(totals['rawAirDamageMin'])];
                const addMax = [num(totals['rawNeutralDamageMax']), num(totals['rawEarthDamageMax']), num(totals['rawThunderDamageMax']), num(totals['rawWaterDamageMax']), num(totals['rawFireDamageMax']), num(totals['rawAirDamageMax'])];
                const present = activeBDmg.map(d => d > 0);
                if (m_n === 0 && totalMult === 0) for (let i = 0; i < 6; i++) present[i] = false;
                for (let i = 1; i <= 5; i++) if (m[i] > 0) present[i] = true;
                for (let i = 0; i < 6; i++) if (present[i]) base[i] += (addMin[i] + addMax[i]) / 2;

                const save = base.slice();
                const total_sum = save[0] + save[1] + save[2] + save[3] + save[4] + save[5];
                const total_elem_sum = total_sum - save[0];

                // 3) % boosts
                const skill_boost = [0,
                    strPct * skillpoint_damage_mult[0],
                    skillPointsToPercentage(num(totalSp.dex)) * skillpoint_damage_mult[1],
                    skillPointsToPercentage(num(totalSp.int)) * skillpoint_damage_mult[2],
                    skillPointsToPercentage(num(totalSp.def)) * skillpoint_damage_mult[3],
                    skillPointsToPercentage(num(totalSp.agi)) * skillpoint_damage_mult[4]];
                const static_boost = isMelee ? mainAtkPct : spellPct;
                const rainbowPct = isMelee ? globalElePctMelee : globalElePctSpell;
                const ELE_CANON = ['Neutral', 'Earth', 'Thunder', 'Water', 'Fire', 'Air'];
                for (let i = 0; i < 6; i++) {
                    const el = ELE_CANON[i].toLowerCase();
                    const elemPct = i === 0 ? num(totals['neutralDamage']) / 100 : num(totals[`${el}Damage`]) / 100;
                    const specPct = i === 0 ? 0 : (isMelee ? num(totals[`${el}MainAttackDamage`]) / 100 : num(totals[`${el}SpellDamage`]) / 100);
                    let boost = 1 + skill_boost[i] + static_boost + elemPct + specPct;
                    if (i > 0) boost += rainbowPct;
                    base[i] *= boost;
                }

                // 4) raw application
                const prop_raw = isMelee ? rawMainAtk : rawSpellDmg;
                const rainbow_raw = isMelee ? globalEleRawMelee : globalEleRawSpell;
                for (let i = 0; i < 6; i++) {
                    let raw_boost = 0;
                    if (present[i]) {
                        const el = ELE_CANON[i];
                        const elemRaw = i === 0 ? num(totals['rawNeutralDamage']) : num(totals[`raw${el}Damage`]);
                        const elemSpecRaw = i === 0 ? 0 : (isMelee ? num(totals[`raw${el}MainAttackDamage`]) : num(totals[`raw${el}SpellDamage`]));
                        raw_boost += elemRaw + elemSpecRaw;
                    }
                    let boostAvg = raw_boost;
                    if (total_sum > 0) boostAvg += (save[i] / total_sum) * prop_raw;
                    if (i > 0 && total_elem_sum > 0) boostAvg += (save[i] / total_elem_sum) * rainbow_raw;
                    base[i] += boostAvg * totalMult;
                }

                // 5) multiplicative layer
                const strBoost = 1 + strPct;
                let totalNormal = 0;
                let totalCrit = 0;
                const crit_mult = 1 + num(totals['criticalDamageBonus']) / 100;
                for (let i = 0; i < 6; i++) {
                    let d = base[i] * ele_mult[i];
                    if (!isFinite(d)) d = 0;
                    if (d < 0) d = 0;
                    totalNormal += d * strBoost * damage_mult;
                    totalCrit += d * (strBoost + crit_mult) * damage_mult;
                }
                partResults[part.name] = { normal: fin(totalNormal), crit: fin(totalCrit) };
            }
        }

        for (let loop = 0; loop < 3; loop++) {
            for (const part of (spell.parts || [])) {
                if (part.hits || part.type === 'total') {
                    let totNormal = 0;
                    let totCrit = 0;
                    if (part.hits) {
                        for (const [hitName, hitCount] of Object.entries(part.hits)) {
                            const count = parseHits(hitCount);
                            if (partResults[hitName]) {
                                totNormal += partResults[hitName].normal * count;
                                totCrit += partResults[hitName].crit * count;
                            }
                        }
                    }
                    partResults[part.name] = { normal: fin(totNormal), crit: fin(totCrit) };
                }
            }
        }

        let displayPart = spell.display || 'Total Damage';
        let finalDmg = partResults[displayPart];
        if (!finalDmg && spell.parts && spell.parts.length > 0) {
            finalDmg = partResults[spell.parts[0].name];
        }
        finalDmg = finalDmg || { normal: 0, crit: 0 };

        if (isMelee) {
            const normal = fin(finalDmg.normal);
            const crit = fin(finalDmg.crit);
            // Attack speed ONLY applies here, to convert the main-attack hit into DPS.
            const totalDps = fin((normal * (1 - dexMult) + crit * dexMult) * spdData.aps);
            meleeResult = { name: spell.name, normal: Math.floor(normal), crit: Math.floor(crit), total: Math.floor(totalDps) };
        } else {
            spellResults.push({ name: spell.name, cost: Math.floor(fin(finalCost)), normal: Math.floor(fin(finalDmg.normal)), crit: Math.floor(fin(finalDmg.crit)) });
        }
    }

    return { melee: meleeResult, spells: spellResults, attackSpeed: finalAtkSpdLabel, aps: spdData.aps };
}

// SKILL POINT OPTIMIZER
export function optimizeSkillPoints(items: any[], setsDb: Record<string, any> = {}, rollType: 'raw' | 'max' | 'min' = 'max') {
    let validItems = (items || []).filter(Boolean);
    let assigned = { str: 0, dex: 0, int: 0, def: 0, agi: 0 };
    let unequipped = [...validItems];
    let equipped: any[] = [];
    let current = { str: 0, dex: 0, int: 0, def: 0, agi: 0 };

    while (unequipped.length > 0) {
        let equipIdx = -1;
        for (let i = 0; i < unequipped.length; i++) {
            const item = unequipped[i];
            if (current.str >= num(item.requirements?.strength) &&
                current.dex >= num(item.requirements?.dexterity) &&
                current.int >= num(item.requirements?.intelligence) &&
                current.def >= num(item.requirements?.defence || item.requirements?.defense) &&
                current.agi >= num(item.requirements?.agility)) {
                equipIdx = i;
                break;
            }
        }

        if (equipIdx !== -1) {
            const item = unequipped.splice(equipIdx, 1)[0];
            equipped.push(item);
        } else {
            let bestItemIdx = 0;
            let minMissing = Infinity;
            let bestNeeds = { str: 0, dex: 0, int: 0, def: 0, agi: 0 };

            for (let i = 0; i < unequipped.length; i++) {
                const item = unequipped[i];
                const missingStr = Math.max(0, num(item.requirements?.strength) - current.str);
                const missingDex = Math.max(0, num(item.requirements?.dexterity) - current.dex);
                const missingInt = Math.max(0, num(item.requirements?.intelligence) - current.int);
                const missingDef = Math.max(0, num(item.requirements?.defence || item.requirements?.defense) - current.def);
                const missingAgi = Math.max(0, num(item.requirements?.agility) - current.agi);
                const totalMissing = missingStr + missingDex + missingInt + missingDef + missingAgi;

                if (totalMissing < minMissing) {
                    minMissing = totalMissing;
                    bestItemIdx = i;
                    bestNeeds = { str: missingStr, dex: missingDex, int: missingInt, def: missingDef, agi: missingAgi };
                }
            }

            assigned.str += bestNeeds.str;
            assigned.dex += bestNeeds.dex;
            assigned.int += bestNeeds.int;
            assigned.def += bestNeeds.def;
            assigned.agi += bestNeeds.agi;

            current.str += bestNeeds.str;
            current.dex += bestNeeds.dex;
            current.int += bestNeeds.int;
            current.def += bestNeeds.def;
            current.agi += bestNeeds.agi;

            const item = unequipped.splice(bestItemIdx, 1)[0];
            equipped.push(item);
        }

        current = { ...assigned };
        let setsCount: Record<string, number> = {};

        equipped.forEach(item => {
            const getIdent = (key: string) => {
                if (item[key] !== undefined) return num(item[key]);
                if (item.identifications && item.identifications[key] !== undefined) {
                    return getIdentValue(item.identifications[key], rollType);
                }
                return 0;
            };

            current.str += getIdent('rawStrength');
            current.dex += getIdent('rawDexterity');
            current.int += getIdent('rawIntelligence');
            current.def += getIdent('rawDefence') || getIdent('rawDefense');
            current.agi += getIdent('rawAgility');

            const itemSets = item.sets || (item.set ? [item.set] : []);
            itemSets.forEach((s: string) => { setsCount[s] = (setsCount[s] || 0) + 1; });
        });

        if (setsDb) {
            Object.entries(setsCount).forEach(([setName, count]) => {
                if (count > 0 && setsDb[setName]) {
                    const bonuses = setsDb[setName].bonuses || [];
                    const idx = Math.min(count, bonuses.length) - 1;
                    if (idx >= 0 && bonuses[idx]) {
                        const idents = bonuses[idx];
                        current.str += num(idents.str || idents.rawStrength);
                        current.dex += num(idents.dex || idents.rawDexterity);
                        current.int += num(idents.int || idents.rawIntelligence);
                        current.def += num(idents.def || idents.rawDefence);
                        current.agi += num(idents.agi || idents.rawAgility);
                    }
                }
            });
        }
    }

    return assigned;
}

export function isValidBuild(items: any[], assigned: { str: number, dex: number, int: number, def: number, agi: number }, setsDb?: Record<string, any>, rollType: 'raw' | 'max' | 'min' = 'max') {
    const optimized = optimizeSkillPoints(items, setsDb, rollType);
    return optimized.str <= 200 && optimized.dex <= 200 && optimized.int <= 200 && optimized.def <= 200 && optimized.agi <= 200;
}