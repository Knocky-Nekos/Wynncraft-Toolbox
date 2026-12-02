// src/engine/MountCalc.ts
// Mount maths + up-to-date Wynncraft mount reference data (2.2.x Fruma).
// Material stat tables verified against wynncraft.wiki.gg/wiki/Mounts.
import { unwrap } from 'solid-js/store';
import { globalState } from '../store/itemStore';

export const MOUNT_STATS = [
  "Speed", "Acceleration", "Altitude", "Energy", "Handling", "Toughness", "Boost", "Training"
];

export const MAT_CATEGORIES = ['Wood', 'Paper', 'Oil', 'String', 'Gem', 'Meat', 'Ingot', 'Grains'];

export interface MaterialMapping {
  name: string;
  tier: number;
  level: number;
  category: string;
}

// ---------------------------------------------------------------------------
// REFERENCE DATA
// ---------------------------------------------------------------------------
export const STAT_INFO: Record<string, { color: string; what: string; priority: string }> = {
  Speed:        { color: '#55ffff', what: 'Raises the mount\'s top speed.', priority: 'High - the whole point of a mount.' },
  Acceleration: { color: '#ffff55', what: 'How fast you reach top speed.', priority: 'High for short trips / city hopping.' },
  Altitude:     { color: '#ffffff', what: 'Jump height. On Wyverns this is called Altitude and sets max flight height.', priority: 'Must-have on Wyverns, low value elsewhere.' },
  Energy:       { color: '#55ff55', what: 'Raises maximum Energy, so you can train longer before refilling.', priority: 'High while levelling, low once finished.' },
  Handling:     { color: '#ffaa00', what: 'Less speed lost when turning, and higher step-up height.', priority: 'High on Adasaurs, medium otherwise.' },
  Toughness:    { color: '#ff5555', what: 'Lowers the chance mobs startle you off the mount.', priority: 'Medium - quality of life in mob-heavy areas.' },
  Boost:        { color: '#ff55ff', what: 'Increases the speed / Energy gained from boost powerups.', priority: 'Medium - speeds up training sessions.' },
  Training:     { color: '#55ffaa', what: 'Multiplies ALL levels gained from powerups (e.g. +1.1 instead of +1).', priority: 'Very high early - it compounds every future powerup.' }
};

// Which stats each material category feeds, in distribution order (first = biggest share).
export const MATERIAL_GROUPS: Record<string, string[]> = {
  Ingot:  ['Toughness', 'Energy'],
  Gem:    ['Training', 'Speed', 'Energy'],
  Wood:   ['Acceleration', 'Toughness', 'Speed'],
  Paper:  ['Altitude', 'Boost'],
  String: ['Boost', 'Handling', 'Acceleration'],
  Grains: ['Speed', 'Altitude'],
  Oil:    ['Handling', 'Training', 'Altitude'],
  Meat:   ['Energy', 'Acceleration']
};

export const MATERIAL_LABELS: Record<string, string> = {
  Ingot: 'Ingots (Mining)', Gem: 'Gems (Mining)', Wood: 'Planks / Wood (Woodcutting)',
  Paper: 'Paper (Woodcutting)', String: 'String (Farming)', Grains: 'Grains (Farming)',
  Oil: 'Oil (Fishing)', Meat: 'Meat (Fishing)'
};

// Feeding time is picked from the CEILED average limit.
export const FEEDING_TIME_TABLE: { avg: string; minutes: number; label: string }[] = [
  { avg: '10', minutes: 1, label: '1 minute' },
  { avg: '12', minutes: 5, label: '5 minutes' },
  { avg: '13', minutes: 15, label: '15 minutes' },
  { avg: '14', minutes: 30, label: '30 minutes' },
  { avg: '15', minutes: 60, label: '1 hour' },
  { avg: '16', minutes: 120, label: '2 hours' },
  { avg: '17', minutes: 180, label: '3 hours' },
  { avg: '18', minutes: 240, label: '4 hours' },
  { avg: '19', minutes: 300, label: '5 hours' },
  { avg: '20+', minutes: 360, label: '6 hours' }
];

export interface PowerupDef {
  name: string;
  kind: 'Boost' | 'Special';
  cost: string;
  effect: string;
  note: string;
  color: string;
}

export const POWERUPS: PowerupDef[] = [
  { name: 'Speed Boost', kind: 'Boost', cost: 'Free', color: '#55ffff',
    effect: 'Multiplicative burst of top speed for a short time. Stacks up to 3 times in a row.',
    note: 'Not affected by Multipliers. Cannot be taken at 0 Energy.' },
  { name: 'Energy Boost', kind: 'Boost', cost: '-2 Energy', color: '#55ff55',
    effect: 'Restores 25 Energy.',
    note: 'Only spawns once your average trait level is 50+. Not affected by Multipliers.' },
  { name: 'Fortune', kind: 'Special', cost: '-8 Energy', color: '#ffff55',
    effect: 'Boost powerups become much more likely to spawn for 30 seconds.',
    note: 'Great right before you sweep a dense powerup field.' },
  { name: 'Growth Spurt', kind: 'Special', cost: '-8 Energy', color: '#ffaa00',
    effect: 'For 8 seconds, powerups have a 50% chance to raise your LIMIT instead of your current level.',
    note: 'One of the only ways to raise limits without feeding. Grab it instantly.' },
  { name: 'Stampede', kind: 'Special', cost: '-8 Energy', color: '#ff5555',
    effect: 'Invincible mount, plus bonus Speed, Acceleration and Handling, and faster powerup spawns.',
    note: 'Best used to bulldoze through a mob-heavy training route.' },
  { name: 'Increased Appetite I', kind: 'Special', cost: '-4 Energy', color: '#ff55ff',
    effect: 'Next feeding finishes 5 minutes sooner.', note: 'Stacks with the queue - keep feeding while you ride.' },
  { name: 'Increased Appetite II', kind: 'Special', cost: '-6 Energy', color: '#ff55ff',
    effect: 'Next feeding finishes 10 minutes sooner.', note: 'Very strong once feedings take hours.' },
  { name: 'Increased Appetite III', kind: 'Special', cost: '-8 Energy', color: '#ff55ff',
    effect: 'Next feeding finishes 15 minutes sooner.', note: 'Always worth it at the 6-hour feeding tier.' },
  { name: 'Magnet I', kind: 'Special', cost: '-8 Energy', color: '#55ffaa',
    effect: 'For 20s, powerups within 12 blocks are pulled in and cost 0 Energy.',
    note: 'Only spawns when no Magnet is active. Free levels - huge for Energy efficiency.' },
  { name: 'Magnet II', kind: 'Special', cost: '-8 Energy', color: '#55ffaa',
    effect: 'Same, 24 block radius.', note: 'Ride straight through the middle of a spawn cluster.' },
  { name: 'Magnet III', kind: 'Special', cost: '-8 Energy', color: '#55ffaa',
    effect: 'Same, 42 block radius.', note: 'The single best training powerup. Do not miss it.' },
  { name: 'Multiplier I', kind: 'Special', cost: '-4 Energy', color: '#aa55ff',
    effect: 'Next powerup collected is 2x as effective.', note: 'Only spawns when no Multiplier is active.' },
  { name: 'Multiplier II', kind: 'Special', cost: '-6 Energy', color: '#aa55ff',
    effect: 'Next powerup collected is 3x as effective.', note: 'Pair with a Training powerup for compounding value.' },
  { name: 'Multiplier III', kind: 'Special', cost: '-10 Energy', color: '#aa55ff',
    effect: 'Next powerup collected is 5x as effective.', note: 'Also multiplies the number of Item Bag rolls.' },
  { name: 'Item Bag', kind: 'Special', cost: 'Free', color: '#ffdf71',
    effect: 'Drops loot: Emerald Blocks, Liquid Emeralds, Ability Shards and Kibble.',
    note: 'This is where most of your kibble comes from. Multipliers add extra rolls.' }
];

export interface KibbleDef {
  id: string;
  name: string;
  short: string;
  group: 'hearty' | 'sugarcrunch' | 'nosweat' | 'golden';
  minutes: number;
  timeLabel: string;
  energy: number;
  limitAll: number;
  levelAll: number;
  maxAll: number;
  reqLevel: number;
  rarity: string;
  color: string;
  sources: string[];
  use: string;
}

export const KIBBLES: KibbleDef[] = [
  {
    id: 'hearty1', name: 'Hearty Kibble', short: 'Hearty I', group: 'hearty',
    minutes: 480, timeLabel: '8 hours', energy: 80, limitAll: 2, levelAll: 0, maxAll: 0, reqLevel: 0,
    rarity: 'Most common', color: '#ff5555',
    sources: ['Item Bag powerups while riding', 'Kibble Merchant - 16 Emeralds (Tier I only)', 'Raid & Lootrun reward chests (rotating)', 'Swampyard Scramble Time Trial (once per character)'],
    use: 'Your bread-and-butter limit food. Buyable, so it is the cheapest reliable way to push limits toward max.'
  },
  {
    id: 'hearty2', name: 'Hearty Kibble II', short: 'Hearty II', group: 'hearty',
    minutes: 480, timeLabel: '8 hours', energy: 80, limitAll: 4, levelAll: 0, maxAll: 0, reqLevel: 50,
    rarity: 'Uncommon', color: '#ff7755',
    sources: ['Item Bag powerups while riding', 'Raid & Lootrun reward chests (rotating)'],
    use: 'Twice a Tier I for the same 8 hours. Save these for a mount that already has a trait at 50+.'
  },
  {
    id: 'hearty3', name: 'Hearty Kibble III', short: 'Hearty III', group: 'hearty',
    minutes: 480, timeLabel: '8 hours', energy: 80, limitAll: 6, levelAll: 0, maxAll: 0, reqLevel: 100,
    rarity: 'Rare', color: '#ffaa55',
    sources: ['Item Bag powerups while riding', 'Raid & Lootrun reward chests (rotating)', 'Hyloch Hustle Time Trial (once per character)'],
    use: 'Best limit-per-hour food in the game (+48 total limit points). Use on your end-game breeding stock.'
  },
  {
    id: 'sugar1', name: 'Sugarcrunch Kibble', short: 'Sugarcrunch I', group: 'sugarcrunch',
    minutes: 3, timeLabel: '3 minutes', energy: 40, limitAll: 0, levelAll: 0, maxAll: 0, reqLevel: 0,
    rarity: 'Common', color: '#55ffff',
    sources: ['Item Bag powerups while riding', 'Raid & Lootrun reward chests (rotating)'],
    use: 'Pure Energy refuel with almost no wait. Chain these to keep a training session going.'
  },
  {
    id: 'sugar2', name: 'Sugarcrunch Kibble II', short: 'Sugarcrunch II', group: 'sugarcrunch',
    minutes: 3, timeLabel: '3 minutes', energy: 100, limitAll: 0, levelAll: 0, maxAll: 0, reqLevel: 100,
    rarity: 'Uncommon', color: '#55ffaa',
    sources: ['Item Bag powerups while riding', 'Raid & Lootrun reward chests (rotating)'],
    use: 'A full Energy bar in 3 minutes. The best "keep riding right now" item you can own.'
  },
  {
    id: 'nosweat', name: 'Nosweat Nuggets', short: 'Nosweat', group: 'nosweat',
    minutes: 360, timeLabel: '6 hours', energy: 0, limitAll: 0, levelAll: 3, maxAll: 0, reqLevel: 100,
    rarity: 'Very rare', color: '#55ff55',
    sources: ['Item Bag powerups while riding', 'Raid & Lootrun reward chests (rotating)'],
    use: 'Skips 24 levels of riding (+3 to every current level). Still capped by Limit and Max - only feed it to a mount with room below its limits.'
  },
  {
    id: 'golden', name: 'Golden Blend', short: 'Golden Blend', group: 'golden',
    minutes: 1440, timeLabel: '24 hours', energy: 0, limitAll: 0, levelAll: 0, maxAll: 1, reqLevel: 100,
    rarity: 'Rarest', color: '#ffdf71',
    sources: ['Item Bag powerups while riding', 'Raid & Lootrun reward chests (rotating)'],
    use: 'The ONLY thing in the game that raises Max (+1 to all 8 = +8 Potential). Never waste it on a mount you plan to breed away.'
  }
];

export const SPECIES_INFO = [
  { id: 'Horse', enclosure: 'Ternaves Ranch (Wynn)', level: 9, quest: 'Stable Story', item: 'Saddle / Whistle',
    traits: 'Highest top speed and good handling, but slow acceleration.' },
  { id: 'Wyvern', enclosure: 'Bantisu Quarters (Gavel)', level: 84, quest: 'The Canyon Guides', item: 'Reins / Flute',
    traits: 'Flies up to a max Altitude. Slower speed and acceleration.' },
  { id: 'Adasaur', enclosure: 'Aldwell Sanctuary (Fruma)', level: 115, quest: 'Burning Bonds', item: 'Harness / Ocarina',
    traits: 'Fast acceleration and high jump/step height, poor handling (loses lots of speed when turning).' }
];

// ---------------------------------------------------------------------------
// MATERIAL LOOKUP
// ---------------------------------------------------------------------------
export function getMountMaterials(maxLevel: number = 115): MaterialMapping[] {
  if (!globalState.isLoaded) return [];
  const items = Object.values(unwrap(globalState.ingredients) || {}).concat(Object.values(unwrap(globalState.items) || {}));
  const materials: MaterialMapping[] = [];
  for (const item of items) {
    const typeStr = item.type?.toLowerCase() || '';
    const subTypeStr = item.subType?.toLowerCase() || '';
    const level = item.requirements?.level || item.level || 1;
    if (level <= maxLevel && (typeStr === 'material' || subTypeStr === 'material')) {
      const name = String(item.displayName || item.name || item.internalName || '');
      const nameLower = name.toLowerCase();
      let matchedCat = '';
      if (nameLower.endsWith(' wood') || nameLower.endsWith(' plank')) matchedCat = 'Wood';
      else if (nameLower.endsWith(' paper')) matchedCat = 'Paper';
      else if (nameLower.endsWith(' meat')) matchedCat = 'Meat';
      else if (nameLower.endsWith(' oil')) matchedCat = 'Oil';
      else if (nameLower.endsWith(' grains') || nameLower.endsWith(' grain')) matchedCat = 'Grains';
      else if (nameLower.endsWith(' string')) matchedCat = 'String';
      else if (nameLower.endsWith(' ingot')) matchedCat = 'Ingot';
      else if (nameLower.endsWith(' gem')) matchedCat = 'Gem';
      if (matchedCat) {
        let tier = 0;
        if (item.tier === 'TIER_1' || item.tier === 1) tier = 1;
        else if (item.tier === 'TIER_2' || item.tier === 2) tier = 2;
        else if (item.tier === 'TIER_3' || item.tier === 3) tier = 3;
        materials.push({ name, tier, level, category: matchedCat });
      }
    }
  }
  const uniqueMaterials = Array.from(new Map(materials.map(m => [m.name, m])).values());
  return uniqueMaterials.sort((a, b) => b.level - a.level || b.tier - a.tier);
}

export function getBestMaterialObj(category: string, maxLevel: number) {
  const mats = getMountMaterials(maxLevel).filter(m => m.category === category);
  if (mats.length === 0) return null;
  return mats[0];
}

// Exact stat lookups from the Wynncraft Wiki material tables.
const EXACT_STATS: Record<number, Record<string, Record<string, number>>> = {
  1: {
    Ingot: { Energy: 4, Toughness: 8 }, Gem: { Speed: 4, Energy: 2, Training: 6 },
    Wood: { Speed: 2, Acceleration: 6, Toughness: 4 }, Paper: { Altitude: 8, Boost: 4 },
    String: { Acceleration: 2, Handling: 4, Boost: 6 }, Grains: { Speed: 8, Altitude: 4 },
    Oil: { Altitude: 2, Handling: 6, Training: 4 }, Meat: { Acceleration: 4, Energy: 8 }
  },
  10: {
    Ingot: { Energy: 5, Toughness: 10 }, Gem: { Speed: 5, Energy: 2, Training: 8 },
    Wood: { Speed: 2, Acceleration: 8, Toughness: 5 }, Paper: { Altitude: 10, Boost: 5 },
    String: { Acceleration: 2, Handling: 5, Boost: 8 }, Grains: { Speed: 10, Altitude: 5 },
    Oil: { Altitude: 2, Handling: 8, Training: 5 }, Meat: { Acceleration: 5, Energy: 10 }
  },
  20: {
    Ingot: { Energy: 5, Toughness: 12 }, Gem: { Speed: 6, Energy: 3, Training: 9 },
    Wood: { Speed: 3, Acceleration: 9, Toughness: 6 }, Paper: { Altitude: 12, Boost: 5 },
    String: { Acceleration: 3, Handling: 6, Boost: 9 }, Grains: { Speed: 12, Altitude: 5 },
    Oil: { Altitude: 3, Handling: 9, Training: 6 }, Meat: { Acceleration: 5, Energy: 12 }
  },
  30: {
    Ingot: { Energy: 6, Toughness: 14 }, Gem: { Speed: 6, Energy: 3, Training: 11 },
    Wood: { Speed: 3, Acceleration: 11, Toughness: 6 }, Paper: { Altitude: 14, Boost: 6 },
    String: { Acceleration: 3, Handling: 6, Boost: 11 }, Grains: { Speed: 14, Altitude: 6 },
    Oil: { Altitude: 3, Handling: 11, Training: 6 }, Meat: { Acceleration: 6, Energy: 14 }
  },
  40: {
    Ingot: { Energy: 6, Toughness: 16 }, Gem: { Speed: 7, Energy: 3, Training: 12 },
    Wood: { Speed: 3, Acceleration: 12, Toughness: 7 }, Paper: { Altitude: 16, Boost: 6 },
    String: { Acceleration: 3, Handling: 7, Boost: 12 }, Grains: { Speed: 16, Altitude: 6 },
    Oil: { Altitude: 3, Handling: 12, Training: 7 }, Meat: { Acceleration: 6, Energy: 16 }
  },
  50: {
    Ingot: { Energy: 7, Toughness: 18 }, Gem: { Speed: 8, Energy: 4, Training: 14 },
    Wood: { Speed: 4, Acceleration: 14, Toughness: 8 }, Paper: { Altitude: 18, Boost: 7 },
    String: { Acceleration: 4, Handling: 8, Boost: 14 }, Grains: { Speed: 18, Altitude: 7 },
    Oil: { Altitude: 4, Handling: 14, Training: 8 }, Meat: { Acceleration: 7, Energy: 18 }
  },
  60: {
    Ingot: { Energy: 8, Toughness: 20 }, Gem: { Speed: 9, Energy: 4, Training: 15 },
    Wood: { Speed: 4, Acceleration: 15, Toughness: 9 }, Paper: { Altitude: 20, Boost: 8 },
    String: { Acceleration: 4, Handling: 9, Boost: 15 }, Grains: { Speed: 20, Altitude: 8 },
    Oil: { Altitude: 4, Handling: 15, Training: 9 }, Meat: { Acceleration: 8, Energy: 20 }
  },
  70: {
    Ingot: { Energy: 8, Toughness: 22 }, Gem: { Speed: 10, Energy: 4, Training: 17 },
    Wood: { Speed: 4, Acceleration: 17, Toughness: 10 }, Paper: { Altitude: 22, Boost: 8 },
    String: { Acceleration: 4, Handling: 10, Boost: 17 }, Grains: { Speed: 22, Altitude: 8 },
    Oil: { Altitude: 4, Handling: 17, Training: 10 }, Meat: { Acceleration: 8, Energy: 22 }
  },
  80: {
    Ingot: { Energy: 9, Toughness: 24 }, Gem: { Speed: 10, Energy: 4, Training: 18 },
    Wood: { Speed: 4, Acceleration: 18, Toughness: 10 }, Paper: { Altitude: 24, Boost: 9 },
    String: { Acceleration: 4, Handling: 10, Boost: 18 }, Grains: { Speed: 24, Altitude: 9 },
    Oil: { Altitude: 4, Handling: 18, Training: 10 }, Meat: { Acceleration: 9, Energy: 24 }
  },
  90: {
    Ingot: { Energy: 9, Toughness: 26 }, Gem: { Speed: 11, Energy: 5, Training: 20 },
    Wood: { Speed: 5, Acceleration: 20, Toughness: 11 }, Paper: { Altitude: 26, Boost: 9 },
    String: { Acceleration: 5, Handling: 11, Boost: 20 }, Grains: { Speed: 26, Altitude: 9 },
    Oil: { Altitude: 5, Handling: 20, Training: 11 }, Meat: { Acceleration: 9, Energy: 26 }
  },
  100: {
    Ingot: { Energy: 10, Toughness: 28 }, Gem: { Speed: 12, Energy: 5, Training: 21 },
    Wood: { Speed: 5, Acceleration: 21, Toughness: 12 }, Paper: { Altitude: 28, Boost: 10 },
    String: { Acceleration: 5, Handling: 12, Boost: 21 }, Grains: { Speed: 28, Altitude: 10 },
    Oil: { Altitude: 5, Handling: 21, Training: 12 }, Meat: { Acceleration: 10, Energy: 28 }
  },
  105: {
    Ingot: { Energy: 10, Toughness: 29 }, Gem: { Speed: 12, Energy: 5, Training: 22 },
    Wood: { Speed: 5, Acceleration: 22, Toughness: 12 }, Paper: { Altitude: 29, Boost: 10 },
    String: { Acceleration: 5, Handling: 12, Boost: 22 }, Grains: { Speed: 29, Altitude: 10 },
    Oil: { Altitude: 5, Handling: 22, Training: 12 }, Meat: { Acceleration: 10, Energy: 29 }
  },
  110: {
    Ingot: { Energy: 11, Toughness: 30 }, Gem: { Speed: 13, Energy: 5, Training: 23 },
    Wood: { Speed: 5, Acceleration: 23, Toughness: 13 }, Paper: { Altitude: 30, Boost: 11 },
    String: { Acceleration: 5, Handling: 13, Boost: 23 }, Grains: { Speed: 30, Altitude: 11 },
    Oil: { Altitude: 5, Handling: 23, Training: 13 }, Meat: { Acceleration: 11, Energy: 30 }
  },
  115: {
    Ingot: { Energy: 11, Toughness: 31 }, Gem: { Speed: 13, Energy: 5, Training: 23 },
    Wood: { Speed: 5, Acceleration: 23, Toughness: 13 }, Paper: { Altitude: 31, Boost: 11 },
    String: { Acceleration: 5, Handling: 13, Boost: 23 }, Grains: { Speed: 31, Altitude: 11 },
    Oil: { Altitude: 5, Handling: 23, Training: 13 }, Meat: { Acceleration: 11, Energy: 31 }
  }
};

export function getMaterialStats(category: string, level: number): Record<string, number> {
  if (EXACT_STATS[level] && EXACT_STATS[level][category]) {
    return EXACT_STATS[level][category];
  }
  const tiers = Object.keys(EXACT_STATS).map(Number).sort((a, b) => a - b);
  let lower = 1; let upper = 115;
  for (let i = 0; i < tiers.length - 1; i++) {
    if (level >= tiers[i] && level <= tiers[i + 1]) { lower = tiers[i]; upper = tiers[i + 1]; break; }
  }
  const lowerStats = EXACT_STATS[lower][category];
  const upperStats = EXACT_STATS[upper][category];
  const res: Record<string, number> = {};
  const progress = (level - lower) / (upper - lower);
  for (const [stat, lowerVal] of Object.entries(lowerStats)) {
    const upperVal = upperStats[stat];
    res[stat] = Math.round(lowerVal + (upperVal - lowerVal) * progress);
  }
  return res;
}

// ---------------------------------------------------------------------------
// STAT HELPERS (wiki-accurate rules)
// ---------------------------------------------------------------------------
type StatBag = Record<string, { level: number; limit: number; max: number }>;

export const highestTraitLevel = (stats: StatBag): number =>
  MOUNT_STATS.reduce((m, s) => Math.max(m, Number(stats?.[s]?.level) || 0), 0);

export const averageLimit = (stats: StatBag): number =>
  MOUNT_STATS.reduce((a, s) => a + (Number(stats?.[s]?.limit) || 0), 0) / 8;

export const averageLevel = (stats: StatBag): number =>
  MOUNT_STATS.reduce((a, s) => a + (Number(stats?.[s]?.level) || 0), 0) / 8;

export const totalPotential = (stats: StatBag): number =>
  MOUNT_STATS.reduce((a, s) => a + (Number(stats?.[s]?.max) || 0), 0);

// Wiki: a material's gathering level may not exceed the mount's SINGLE HIGHEST stat.
export const maxFeedableMaterialLevel = (stats: StatBag): number =>
  Math.max(1, highestTraitLevel(stats));

// Wiki: breeding needs a TRUE average limit of 20 (19.5 is not enough).
export const canBreed = (stats: StatBag): boolean => averageLimit(stats) >= 20;

// Wiki: feeding time uses the average limit ROUNDED UP.
export function feedingMinutes(stats: StatBag): number {
  const avg = Math.ceil(averageLimit(stats));
  if (avg >= 20) return 360;
  if (avg >= 19) return 300;
  if (avg >= 18) return 240;
  if (avg >= 17) return 180;
  if (avg >= 16) return 120;
  if (avg >= 15) return 60;
  if (avg >= 14) return 30;
  if (avg >= 13) return 15;
  if (avg >= 12) return 5;
  return 1;
}

export function formatDuration(minutes: number): string {
  const m = Math.max(0, Math.round(minutes));
  if (m < 60) return `${m}m`;
  const days = Math.floor(m / 1440);
  const hours = Math.floor((m % 1440) / 60);
  const mins = m % 60;
  if (days > 0) return hours > 0 ? `${days}d ${hours}h` : `${days}d`;
  return mins > 0 ? `${hours}h ${mins}m` : `${hours}h`;
}

export const limitHeadroom = (stats: StatBag): number =>
  MOUNT_STATS.reduce((a, s) => a + Math.max(0, (stats?.[s]?.max || 0) - (stats?.[s]?.limit || 0)), 0);

export const levelHeadroom = (stats: StatBag): number =>
  MOUNT_STATS.reduce((a, s) => a + Math.max(0, (stats?.[s]?.limit || 0) - (stats?.[s]?.level || 0)), 0);

// ---------------------------------------------------------------------------
// KIBBLE
// ---------------------------------------------------------------------------
export const kibbleUnlocked = (stats: StatBag, k: KibbleDef): boolean =>
  highestTraitLevel(stats) >= k.reqLevel;

export function kibblePreview(stats: StatBag, k: KibbleDef) {
  let level = 0, limit = 0, max = 0;
  for (const s of MOUNT_STATS) {
    const st = stats?.[s] || { level: 0, limit: 0, max: 0 };
    const newMax = st.max + k.maxAll;
    const newLimit = Math.min(newMax, st.limit + k.limitAll);
    const newLevel = Math.min(newLimit, st.level + k.levelAll);
    level += newLevel - st.level;
    limit += newLimit - st.limit;
    max += newMax - st.max;
  }
  return { level, limit, max, energy: k.energy };
}

export function applyKibble<T extends StatBag>(stats: T, k: KibbleDef): T {
  const next: any = JSON.parse(JSON.stringify(stats));
  for (const s of MOUNT_STATS) {
    if (!next[s]) next[s] = { level: 1, limit: 10, max: 30 };
    next[s].max = Math.max(0, (next[s].max || 0) + k.maxAll);
    next[s].limit = Math.min(next[s].max, (next[s].limit || 0) + k.limitAll);
    next[s].level = Math.min(next[s].limit, (next[s].level || 0) + k.levelAll);
  }
  return next as T;
}

// ---------------------------------------------------------------------------
// FEEDING OPTIMISER
// ---------------------------------------------------------------------------
export interface FeedPlan {
  counts: Record<string, number>;
  order: string[];
  totalMinutes: number;
  finalLimits: Record<string, number>;
  wasted: number;
}

export function planFeeding(
  currentLimits: Record<string, number>,
  maxLimits: Record<string, number>,
  materialLevels: Record<string, number>
): FeedPlan {
  const missing: Record<string, number> = {};
  const limits: Record<string, number> = {};
  MOUNT_STATS.forEach(s => {
    limits[s] = currentLimits[s] || 0;
    missing[s] = Math.max(0, (maxLimits[s] || 0) - limits[s]);
  });

  const counts: Record<string, number> = {};
  MAT_CATEGORIES.forEach(c => counts[c] = 0);
  const order: string[] = [];
  let totalMinutes = 0;
  let wasted = 0;

  if (MOUNT_STATS.every(s => missing[s] <= 0)) {
    return { counts, order, totalMinutes, finalLimits: limits, wasted };
  }

  const activeStats: Record<string, Record<string, number>> = {};
  for (const cat of MAT_CATEGORIES) activeStats[cat] = getMaterialStats(cat, materialLevels[cat] || 1);

  let iterations = 0;
  while (MOUNT_STATS.some(s => missing[s] > 0) && iterations < 200) {
    iterations++;
    let bestCat = '';
    let bestScore = -1;
    for (const [cat, gains] of Object.entries(activeStats)) {
      let score = 0;
      let waste = 0;
      for (const [stat, val] of Object.entries(gains)) {
        if ((missing[stat] || 0) > 0) score += Math.min(missing[stat], val);
        else waste += val;
      }
      const netScore = score - (waste * 0.1);
      if (netScore > bestScore && score > 0) { bestScore = netScore; bestCat = cat; }
    }
    if (bestScore <= 0 || !bestCat) break;

    // Feeding time is based on the average limit AT THE MOMENT this item is eaten.
    const avgNow = MOUNT_STATS.reduce((a, s) => a + limits[s], 0) / 8;
    totalMinutes += feedingMinutes({ Speed: { level: 0, limit: avgNow, max: 0 } } as any);

    order.push(bestCat);
    counts[bestCat]++;
    for (const [stat, val] of Object.entries(activeStats[bestCat])) {
      const applied = Math.min(val, Math.max(0, missing[stat] || 0));
      wasted += val - applied;
      limits[stat] = Math.min(maxLimits[stat] || 0, limits[stat] + val);
      missing[stat] = (missing[stat] || 0) - val;
    }
  }

  return { counts, order, totalMinutes, finalLimits: limits, wasted };
}

export function optimizeFeeding(
  currentLimits: Record<string, number>,
  maxLimits: Record<string, number>,
  materialLevels: Record<string, number>
) {
  const plan = planFeeding(currentLimits, maxLimits, materialLevels);
  return MAT_CATEGORIES.map(category => ({ category, count: plan.counts[category] || 0 }));
}