// src/engine/powderData.ts
// Powder rules, numbers and specials - verified against wynncraft.wiki.gg/wiki/Powders.
// Specials are derived locally from the powders you slot, so they are always shown
// even before the calculator finishes a pass.

export type PowderElement = 'earth' | 'thunder' | 'water' | 'fire' | 'air';
export type PowderScope = 'weapon' | 'armour';

export const POWDER_SLOTS = ['helmet', 'chestplate', 'leggings', 'boots', 'weapon'] as const;

export const POWDER_ELEMENTS: { id: PowderElement; letter: string; name: string; color: string; weakTo: PowderElement }[] = [
  { id: 'earth', letter: 'e', name: 'Earth', color: '#55ff55', weakTo: 'thunder' },
  { id: 'thunder', letter: 't', name: 'Thunder', color: '#ffff55', weakTo: 'water' },
  { id: 'water', letter: 'w', name: 'Water', color: '#55ffff', weakTo: 'fire' },
  { id: 'fire', letter: 'f', name: 'Fire', color: '#ff5555', weakTo: 'air' },
  { id: 'air', letter: 'a', name: 'Air', color: '#ffffff', weakTo: 'earth' }
];

export const ELEMENT_BY_LETTER: Record<string, PowderElement> = { e: 'earth', t: 'thunder', w: 'water', f: 'fire', a: 'air' };
export const ELEMENT_COLOR: Record<PowderElement, string> = {
  earth: '#55ff55', thunder: '#ffff55', water: '#55ffff', fire: '#ff5555', air: '#ffffff'
};
export const ELEMENT_NAME: Record<PowderElement, string> = {
  earth: 'Earth', thunder: 'Thunder', water: 'Water', fire: 'Fire', air: 'Air'
};

// Minimum item level required to apply each tier (index 0 = Tier I).
export const POWDER_MIN_ITEM_LEVEL = [1, 5, 15, 25, 40, 55, 70];

// Armour: health is identical for every element; defence and the penalty differ.
export const POWDER_ARMOUR_HP = [5, 10, 20, 30, 45, 60, 75];
export const POWDER_ARMOUR_DEF: Record<PowderElement, number[]> = {
  earth: [2, 5, 9, 14, 22, 29, 37],
  thunder: [2, 4, 8, 13, 20, 28, 36],
  water: [3, 6, 11, 16, 23, 32, 40],
  fire: [3, 6, 10, 15, 22, 31, 39],
  air: [3, 6, 10, 16, 23, 30, 38]
};
export const POWDER_ARMOUR_PENALTY: Record<PowderElement, number[]> = {
  earth: [1, 2, 3, 4, 7, 7, 12],
  thunder: [1, 1, 2, 3, 5, 6, 11],
  water: [1, 1, 3, 4, 6, 10, 15],
  fire: [1, 1, 2, 3, 5, 9, 14],
  air: [1, 2, 3, 5, 7, 8, 13]
};
// The element each powder REDUCES defence of.
export const POWDER_WEAKENS: Record<PowderElement, PowderElement> = {
  earth: 'air', thunder: 'earth', water: 'thunder', fire: 'water', air: 'fire'
};

// Weapons: flat elemental damage range and % of neutral damage converted.
export const POWDER_WEAPON_DAMAGE: Record<PowderElement, [number, number][]> = {
  earth: [[4, 5], [6, 7], [7, 9], [8, 9], [9, 11], [11, 13], [12, 14]],
  thunder: [[1, 8], [1, 12], [2, 14], [2, 15], [3, 17], [4, 19], [5, 21]],
  water: [[3, 4], [5, 6], [6, 8], [7, 8], [8, 10], [10, 13], [11, 15]],
  fire: [[2, 5], [4, 7], [5, 9], [6, 9], [7, 11], [9, 14], [10, 16]],
  air: [[2, 6], [3, 9], [4, 11], [5, 11], [7, 12], [8, 15], [9, 17]]
};
export const POWDER_WEAPON_CONVERT: Record<PowderElement, number[]> = {
  earth: [17, 21, 25, 31, 38, 46, 52],
  thunder: [9, 11, 13, 17, 22, 28, 32],
  water: [13, 15, 17, 21, 26, 32, 38],
  fire: [14, 16, 19, 24, 30, 37, 44],
  air: [11, 14, 17, 22, 28, 35, 42]
};

export const HITS_TO_CHARGE: Record<string, number> = {
  SUPER_SLOW: 3, VERY_SLOW: 5, SLOW: 8, NORMAL: 11, FAST: 13, VERY_FAST: 16, SUPER_FAST: 22
};

export interface WeaponSpecial {
  name: string;
  element: PowderElement;
  /** seven values, one per special level (average powder tier 4 → 7) */
  primary: number[];
  primaryUnit: string;
  secondary?: number[];
  secondaryUnit?: string;
  summary: string;
  notes: string;
}

export const WEAPON_SPECIALS: Record<PowderElement, WeaponSpecial> = {
  earth: {
    name: 'Quake', element: 'earth',
    primary: [240, 280, 320, 360, 400, 440, 480], primaryUnit: '% Main Attack damage',
    secondary: [4.5, 5, 5.5, 6, 6.5, 7, 7.5], secondaryUnit: ' block radius',
    summary: 'Slam the ground: heavy Earth damage plus a brief stun to every mob around you.',
    notes: 'All damage is converted to Earth. Applies Life Steal and Mana Steal for every mob hit.'
  },
  thunder: {
    name: 'Chain Lightning', element: 'thunder',
    primary: [200, 225, 250, 275, 300, 325, 350], primaryUnit: '% Main Attack damage',
    secondary: [5, 6, 7, 8, 9, 10, 11], secondaryUnit: ' chains',
    summary: 'Zap a mob, then arc to another within 14 blocks, repeating for each chain.',
    notes: 'All damage is converted to Thunder. Applies Life Steal and Mana Steal for every mob hit.'
  },
  water: {
    name: 'Curse', element: 'water',
    primary: [10, 12.5, 15, 17.5, 20, 22.5, 25], primaryUnit: '% more damage taken',
    summary: 'Curses every mob within 8 blocks so they take extra damage for 4 seconds.',
    notes: 'Multiplies all damage the mob takes except poison, thorns and reflection.'
  },
  fire: {
    name: 'Courage', element: 'fire',
    primary: [110, 125, 140, 155, 170, 185, 200], primaryUnit: '% Main Attack damage',
    secondary: [10, 12.5, 15, 17.5, 20, 22.5, 25], secondaryUnit: '% damage boost',
    summary: 'Flare for Fire damage within 5 blocks and buff yourself and nearby allies for 4 seconds.',
    notes: 'Triggers 2 seconds worth of Life Steal and Mana Steal per mob. Boost excludes poison, thorns and reflection.'
  },
  air: {
    name: 'Wind Prison', element: 'air',
    primary: [100, 125, 150, 175, 200, 225, 250], primaryUnit: '% more damage on next hit',
    summary: 'Locks nearby mobs in place for up to 5 seconds; the next hit on them hits far harder.',
    notes: 'Still boosts damage on crowd-control-immune mobs, but cannot hold them. Excludes poison, thorns and reflection.'
  }
};

export interface ArmourSpecial {
  name: string;
  element: PowderElement;
  primary: number[];
  primaryUnit: string;
  cap: number;
  summary: string;
}

export const ARMOUR_SPECIALS: Record<PowderElement, ArmourSpecial> = {
  earth: {
    name: 'Rage', element: 'earth',
    primary: [0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1], primaryUnit: '% Earth damage per 1% missing health',
    cap: 300, summary: 'Below 75% health, the lower you are the more Earth damage you gain.'
  },
  thunder: {
    name: 'Kill Streak', element: 'thunder',
    primary: [6, 7.5, 9, 10.5, 12, 13.5, 15], primaryUnit: '% Thunder damage per kill',
    cap: 200, summary: 'Each kill grants stacking Thunder damage for 10 seconds.'
  },
  water: {
    name: 'Concentration', element: 'water',
    primary: [0.05, 0.075, 0.1, 0.125, 0.15, 0.175, 0.2], primaryUnit: '% Water damage per mana spent',
    cap: 120, summary: 'Casting a spell grants Water damage per mana spent, lasting 1 second per mana.'
  },
  fire: {
    name: 'Endurance', element: 'fire',
    primary: [2, 3, 4, 5, 6, 7, 8], primaryUnit: '% Fire damage when hit',
    cap: 120, summary: 'Taking damage grants stacking Fire damage for 8 seconds.'
  },
  air: {
    name: 'Dodge', element: 'air',
    primary: [2, 3, 4, 5, 6, 7, 8], primaryUnit: '% Air damage per second near a mob',
    cap: 120, summary: 'Standing within 5 blocks of a hostile mob builds Air damage; getting hit removes it.'
  }
};

export const SPECIAL_LEVEL_TIERS = [4, 4.5, 5, 5.5, 6, 6.5, 7];

export interface ActiveSpecial {
  slot: string;
  scope: PowderScope;
  element: PowderElement;
  name: string;
  level: number;          // 1..7
  averageTier: number;
  tiers: number[];
  primary: number;
  primaryUnit: string;
  secondary?: number;
  secondaryUnit?: string;
  summary: string;
  notes?: string;
  cap?: number;
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/**
 * Works out every powder special your current powders unlock.
 * Rule: two powders of Tier IV or higher of the SAME element on the SAME item.
 * The first qualifying element in slot order decides which special you get.
 */
export function specialsFromPowders(powders: Record<string, string[]>): ActiveSpecial[] {
  const out: ActiveSpecial[] = [];
  for (const slot of POWDER_SLOTS) {
    const list = powders?.[slot] || [];
    const byElement = new Map<PowderElement, number[]>();
    const order: PowderElement[] = [];
    for (const p of list) {
      const m = String(p || '').toLowerCase().match(/^([etwfa])([1-7])$/);
      if (!m) continue;
      const el = ELEMENT_BY_LETTER[m[1]];
      const tier = Number(m[2]);
      if (tier < 4) continue;
      if (!byElement.has(el)) { byElement.set(el, []); order.push(el); }
      byElement.get(el)!.push(tier);
    }
    const chosen = order.find(el => (byElement.get(el) || []).length >= 2);
    if (!chosen) continue;

    const tiers = (byElement.get(chosen) || []).slice().sort((a, b) => b - a).slice(0, 2);
    const avg = tiers.reduce((a, b) => a + b, 0) / tiers.length;
    const level = clamp(Math.round((avg - 4) * 2) + 1, 1, 7);
    const idx = level - 1;
    const scope: PowderScope = slot === 'weapon' ? 'weapon' : 'armour';

    if (scope === 'weapon') {
      const s = WEAPON_SPECIALS[chosen];
      out.push({
        slot, scope, element: chosen, name: s.name, level, averageTier: avg, tiers,
        primary: s.primary[idx], primaryUnit: s.primaryUnit,
        secondary: s.secondary ? s.secondary[idx] : undefined,
        secondaryUnit: s.secondaryUnit,
        summary: s.summary, notes: s.notes
      });
    } else {
      const s = ARMOUR_SPECIALS[chosen];
      out.push({
        slot, scope, element: chosen, name: s.name, level, averageTier: avg, tiers,
        primary: s.primary[idx], primaryUnit: s.primaryUnit,
        summary: s.summary, cap: s.cap
      });
    }
  }
  return out;
}

export const SLOT_LABEL: Record<string, string> = {
  helmet: 'Helmet', chestplate: 'Chestplate', leggings: 'Leggings', boots: 'Boots', weapon: 'Weapon'
};

// Teaching content for the powder guide.
export const POWDER_COMBOS: { title: string; combo: string; scope: PowderScope; why: string }[] = [
  { title: 'Quake burst weapon', combo: 'E6 E6', scope: 'weapon', why: 'Two Tier VI Earth gives Quake level 5 - 400% Main Attack damage and a 6.5 block stun. The classic mob-clearing weapon.' },
  { title: 'Maximum Quake', combo: 'E7 E7', scope: 'weapon', why: 'Level 7 Quake: 480% Main Attack damage, 7.5 block stun. Expensive, but the strongest area burst.' },
  { title: 'Chain Lightning for crowds', combo: 'T6 T6', scope: 'weapon', why: '300% Main Attack damage chaining 9 times. Excellent in raids and dense mob areas.' },
  { title: 'Curse support weapon', combo: 'W6 W6', scope: 'weapon', why: 'Mobs within 8 blocks take 22.5% more damage for 4 seconds - a party-wide damage increase.' },
  { title: 'Courage party buff', combo: 'F6 F6', scope: 'weapon', why: 'Fire flare plus a 22.5% damage boost for you and nearby allies. Great for group content.' },
  { title: 'Wind Prison single target', combo: 'A6 A6', scope: 'weapon', why: 'Holds mobs and makes the next hit deal 225% more damage. Strong for burst windows on bosses.' },
  { title: 'Rage tank armour', combo: 'E6 E6', scope: 'armour', why: 'Rage level 5 gives 0.8% Earth damage per 1% missing health below 75%, up to +300%. Pairs with low-health Earth builds.' },
  { title: 'Concentration spell armour', combo: 'W6 W6', scope: 'armour', why: '0.15% Water damage per mana spent. A 40-mana spell gives +6% Water damage for 40 seconds, up to +120%.' },
  { title: 'Kill Streak farming armour', combo: 'T6 T6', scope: 'armour', why: '12% Thunder damage per kill for 10 seconds, stacking to +200%. Ideal for loot running and mob grinding.' },
  { title: 'Dodge melee armour', combo: 'A6 A6', scope: 'armour', why: '6% Air damage per second spent near a mob, up to +120%. Rewards staying in the fight.' }
];

export const POWDER_RULES: string[] = [
  'A special needs TWO powders of Tier IV or higher of the SAME element on the SAME item.',
  'Items with fewer than 2 powder slots can never unlock a special.',
  'Only ONE special per item. The first qualifying element in slot order wins.',
  'Special strength has 7 levels: average tier 4, 4.5, 5, 5.5, 6, 6.5 and 7.',
  'Weapon specials are active: charge with main attacks, then Shift-Click to fire.',
  'Armour specials are passive and each has a hard cap that multiple pieces cannot exceed.',
  'On weapons, powder ORDER changes how much neutral damage is converted to each element.',
  'Minimum item level per tier: I=1, II=5, III=15, IV=25, V=40, VI=55, VII=70.'
];