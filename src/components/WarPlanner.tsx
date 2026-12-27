import { createSignal, createMemo, createEffect, onMount, onCleanup, Show, For, batch, untrack } from 'solid-js';
import type { JSX } from 'solid-js';
import {
  Shield, Crown, MapPin, Coins, TrendingUp, Zap, Wand2, RefreshCw, Search,
  Timer, Swords, Info, AlertTriangle, Check, X, RotateCcw, Copy,
  ChevronRight, ChevronDown, Layers, Gauge, Plus, Map as MapIcon, ZoomIn, ZoomOut,
  Maximize2, Crosshair, Locate, Eye, EyeOff, Users, Lock, Unlock,
  Upload, Download, History, Undo2, ArrowUpDown, FlaskConical, Cookie, ScrollText,
  Sparkles, Activity, Filter, Hammer, Save, Trash2, Bell, BellOff, Square,
  ArrowRight, FolderOpen, Link2, Target
} from 'lucide-solid';
import { showToast } from '../store/toastStore';
import { loadCraftIntoCrafting } from './Crafting';
import { KitStyles, Hero, Panel, Chip, TabPill, StatTile, InfoRow, EmptyState, timeAgo } from './Kit';

// ---------------------------------------------------------------------------
// RESOURCES
// ---------------------------------------------------------------------------
type Res = 'emeralds' | 'ore' | 'wood' | 'fish' | 'crops';
const RESOURCES: Res[] = ['emeralds', 'ore', 'wood', 'fish', 'crops'];
const RES_META: Record<Res, { label: string; color: string; feeds: string }> = {
  emeralds: { label: 'Emeralds', color: '#34d399', feeds: 'attacks, storage & efficiency' },
  ore: { label: 'Ore', color: '#94a3b8', feeds: 'tower damage & volley' },
  wood: { label: 'Wood', color: '#d97706', feeds: 'tower health & minions' },
  fish: { label: 'Fish', color: '#22d3ee', feeds: 'tower defence & multi-attack' },
  crops: { label: 'Crops', color: '#a3e635', feeds: 'attack speed & aura' }
};
const RES_ICON: Record<Res, string> = {
  emeralds: '/wynncraft/Items/Materials/Emerald.png',
  ore: '/wynncraft/Items/Materials/Ore.png',
  wood: '/wynncraft/Items/Materials/Wood.png',
  fish: '/wynncraft/Items/Materials/Fish.png',
  crops: '/wynncraft/Items/Materials/Wheat.png'
};
const ResIcon = (p: { res: Res; size?: number; class?: string }) => (
  <img src={RES_ICON[p.res]} alt="" draggable={false} decoding="async"
    class={`shrink-0 ${p.class || ''}`}
    style={{ width: (p.size ?? 14) + 'px', height: (p.size ?? 14) + 'px', 'image-rendering': 'pixelated', 'object-fit': 'contain' }}
    onError={e => { e.currentTarget.style.visibility = 'hidden'; }} />
);
const zeroBag = (): Record<Res, number> => ({ emeralds: 0, ore: 0, wood: 0, fish: 0, crops: 0 });
const RES_ALIAS: Record<string, Res> = {
  emerald: 'emeralds', emeralds: 'emeralds', ore: 'ore', ores: 'ore',
  wood: 'wood', woods: 'wood', fish: 'fish', fishes: 'fish', crop: 'crops', crops: 'crops'
};
const canonRes = (v: any): Res | null => RES_ALIAS[String(v ?? '').trim().toLowerCase()] || null;
interface LiveRes { generation: number; stored: number; limit: number }

// ---------------------------------------------------------------------------
// UPGRADES
// ---------------------------------------------------------------------------
type UpgradeGroup = 'main' | 'bonus' | 'extra' | 'storage';
interface UpgradeDef {
  id: string; label: string; group: UpgradeGroup; cost: Res;
  costs: number[]; effects: number[]; unit: string; desc: string;
  territoryCap?: number; format?: (v: number) => string;
}
const MAIN_COSTS = [100, 300, 600, 1200, 2400, 4800, 8400, 12000, 15600, 19200, 22800];
const STORAGE_PCT = [100, 300, 700, 1400, 3300, 7900];
const shortNum = (v: number) => v >= 1_000_000 ? `${(v / 1_000_000).toFixed(2)}M` : v >= 1000 ? `${Math.round(v / 1000)}k` : String(v);
const UPGRADES: UpgradeDef[] = [
  { id: 'damage', label: 'Damage', group: 'main', cost: 'ore', costs: MAIN_COSTS, effects: [2800, 3600, 4400, 5200, 6000, 6800, 7600, 8400, 9200, 10000, 10800], unit: 'damage / hit', desc: 'Base tower damage. Also scales aura and volley.' },
  { id: 'attackSpeed', label: 'Attack Speed', group: 'main', cost: 'crops', costs: MAIN_COSTS, effects: [0.75, 1, 1.25, 1.6, 2, 2.5, 3, 3.6, 3.8, 4.2, 4.7], unit: 'attacks / sec', desc: 'More hits per second. Interrupts aura dodging.' },
  { id: 'health', label: 'Health', group: 'main', cost: 'wood', costs: MAIN_COSTS, effects: [450000, 600000, 750000, 960000, 1200000, 1500000, 1860000, 2220000, 2580000, 2940000, 3300000], unit: 'raw HP', desc: 'Raw tower health. Synergises with defence.', format: shortNum },
  { id: 'defense', label: 'Defence', group: 'main', cost: 'fish', costs: MAIN_COSTS, effects: [40, 55, 62.5, 70, 75, 79, 82, 84, 86, 88, 90], unit: '% negated', desc: 'Percentage of incoming damage removed.' },
  { id: 'minions', label: 'Stronger Minions', group: 'bonus', cost: 'wood', costs: [200, 400, 800, 1600], effects: [150, 200, 250, 300], unit: '% mob damage', desc: 'Cheap. Mostly matters against solo / duo attackers.' },
  { id: 'multi', label: 'Tower Multi-Attack', group: 'bonus', cost: 'fish', territoryCap: 5, costs: [4800], effects: [2], unit: 'targets', desc: 'Tower hits 2 players. Max 5 territories per guild - HQ and key chokes only.' },
  { id: 'aura', label: 'Tower Aura', group: 'bonus', cost: 'crops', costs: [800, 1600, 3200], effects: [24, 18, 12], unit: 'sec between casts', desc: 'Ground burst, near half of arena, 0.8x-2x tower damage.' },
  { id: 'volley', label: 'Tower Volley', group: 'bonus', cost: 'ore', costs: [200, 400, 800], effects: [20, 15, 10], unit: 'sec between casts', desc: 'Explosive arrows, back half, 0.8x-2x tower damage as TRUE damage.' },
  { id: 'gatherXp', label: 'Gathering XP', group: 'extra', cost: 'wood', costs: [600, 1300, 2000, 2700, 3400, 5500, 10000, 20000], effects: [10, 20, 30, 40, 50, 60, 80, 100], unit: '% gathering XP', desc: 'Temporary boost while members level professions here.' },
  { id: 'mobXp', label: 'Mob XP', group: 'extra', cost: 'fish', costs: [600, 1200, 1800, 2400, 3000, 5000, 10000, 20000], effects: [10, 20, 30, 40, 50, 60, 80, 100], unit: '% combat XP', desc: 'Grind-spot territories. Also farms guild XP faster.' },
  { id: 'mobDamage', label: 'Mob Damage', group: 'extra', cost: 'crops', costs: [600, 1200, 1800, 2400, 3000, 5000, 10000, 20000], effects: [10, 20, 40, 60, 80, 120, 160, 200], unit: '% damage to mobs', desc: 'Pair with Mob XP on grind spots.' },
  { id: 'pvpDamage', label: 'PvP Damage', group: 'extra', cost: 'ore', costs: [600, 1200, 1800, 2400, 3000, 5000, 10000, 20000], effects: [5, 10, 15, 20, 25, 40, 65, 80], unit: '% damage to players', desc: 'Niche - warding hunters off a grind spot.' },
  { id: 'xpSeeking', label: 'XP Seeking', group: 'extra', cost: 'emeralds', territoryCap: 8, costs: [100, 200, 400, 800, 1600, 3200, 6400, 9600, 12800], effects: [36000, 66000, 120000, 228000, 456000, 900000, 1740000, 2580000, 3360000], unit: 'guild XP / hour', desc: 'Passive guild XP. Max 8 territories.', format: shortNum },
  { id: 'tomeSeeking', label: 'Tome Seeking', group: 'extra', cost: 'fish', territoryCap: 8, costs: [400, 3200, 6400], effects: [0.15, 1.2, 2.4], unit: '% chance / hour', desc: 'Chance of a guild tome each hour. Max 8 territories.' },
  { id: 'emeraldSeeking', label: 'Emerald Seeking', group: 'extra', cost: 'wood', territoryCap: 8, costs: [200, 800, 1600, 3200, 6400], effects: [0.3, 3, 6, 12, 24], unit: '% chance / hour', desc: 'Chance of 2048 emeralds each hour. Max 8 territories.' },
  { id: 'resStorage', label: 'Resource Storage', group: 'storage', cost: 'emeralds', costs: [400, 800, 2000, 5000, 16000, 48000], effects: STORAGE_PCT, unit: '% capacity', desc: 'Base 300 of each resource. Only useful on the HQ - everything else ships there.' },
  { id: 'emStorage', label: 'Emerald Storage', group: 'storage', cost: 'wood', costs: [200, 400, 1000, 2500, 8000, 24000], effects: STORAGE_PCT, unit: '% capacity', desc: 'Base 3000 emeralds. Only useful on the HQ.' },
  { id: 'effRes', label: 'Efficient Resources', group: 'storage', cost: 'emeralds', costs: [6000, 12000, 24000, 48000, 96000, 192000], effects: [50, 100, 150, 200, 250, 300], unit: '% resource output', desc: 'Scarce-resource producers. Stacks MULTIPLICATIVELY with Resource Rate.' },
  { id: 'effEm', label: 'Efficient Emeralds', group: 'storage', cost: 'ore', costs: [2000, 8000, 32000], effects: [35, 100, 300], unit: '% emerald output', desc: 'City territories (double base emeralds). Stacks with Emerald Rate.' },
  { id: 'rateRes', label: 'Resource Rate', group: 'storage', cost: 'emeralds', costs: [6000, 18000, 32000], effects: [33, 100, 300], unit: '% resource output', desc: 'Gather interval 4s to 3/2/1s: x1.33 / x2 / x4 output. Stacks with Efficient Resources.' },
  { id: 'rateEm', label: 'Emerald Rate', group: 'storage', cost: 'crops', costs: [2000, 8000, 32000], effects: [33, 100, 300], unit: '% emerald output', desc: 'City territories. Stacks with Efficient Emeralds.' }
];
const UP_BY_ID: Record<string, UpgradeDef> = Object.fromEntries(UPGRADES.map(u => [u.id, u]));
const maxLevel = (id: string) => UP_BY_ID[id]?.costs.length || 0;
const levelCost = (id: string, level: number) => level <= 0 ? 0 : (UP_BY_ID[id]?.costs[Math.min(level, maxLevel(id)) - 1] || 0);
const levelEffect = (id: string, level: number) => level <= 0 ? 0 : (UP_BY_ID[id]?.effects[Math.min(level, maxLevel(id)) - 1] || 0);
const BASE = { damage: 2000, health: 300000, defense: 10, attackSpeed: 0.5 };
const BASE_STORAGE = { resource: 300, emeralds: 3000 };
const DIFF_BANDS = [
  { label: 'Very Low', max: 10, color: '#55ff55' }, { label: 'Low', max: 20, color: '#9dff9d' },
  { label: 'Medium', max: 30, color: '#ffff55' }, { label: 'High', max: 38, color: '#ffaa00' },
  { label: 'Very High', max: 44, color: '#ff5555' }
];
const DIFF_SHORT: Record<string, string> = { 'Very Low': 'V.Low', 'Low': 'Low', 'Medium': 'Med', 'High': 'High', 'Very High': 'V.High' };
function difficultyOf(levels: Record<string, number>) {
  const total = ['damage', 'attackSpeed', 'health', 'defense'].reduce((a, k) => a + (Number(levels?.[k]) || 0), 0);
  const band = DIFF_BANDS.find(b => total <= b.max) || DIFF_BANDS[DIFF_BANDS.length - 1];
  return { total, label: band.label, color: band.color };
}
const TREASURY_TIERS = [
  { label: 'Very Low', pct: 0, time: 'instant' }, { label: 'Low', pct: 10, time: '1 hour' },
  { label: 'Medium', pct: 20, time: '1 day' }, { label: 'High', pct: 25, time: '5 days' },
  { label: 'Very High', pct: 30, time: '12 days' }
];
const DEFAULT_TREASURY = 1;
const prodTreasuryMult = (tier: number, distance: number) => {
  const pct = (TREASURY_TIERS[Math.max(0, Math.min(4, tier))]?.pct || 0) / 100;
  return 1 + pct * Math.min(1, Math.max(0.4, 1.3 - 0.15 * distance));
};
const CAPTURE_LOOT = [
  { emeralds: 600, resource: 200 }, { emeralds: 900, resource: 300 }, { emeralds: 2000, resource: 700 },
  { emeralds: 3000, resource: 1200 }, { emeralds: 5000, resource: 1500 }
];
const attackBaseCost = (owned: number) => owned <= 0 ? 0 : owned === 1 ? 200 : owned === 2 ? 800 : owned === 3 ? 2000 : 4000;
const attackMinutes = (distance: number) => 2 + Math.max(0, distance - 1);
const TOWER_RAMP = [1.2, 1.4, 1.7, 2, 2.4, 2.8, 3.4, 4.2, 5.2, 6.2, 7.8, 9.4, 11];
const SCORE_FORMULA =
  'Strength Score = ( EHP / 1,000,000 + DPS / 1,000 + aura 30/interval × 0.9 + volley 25/interval × 0.5 + multi-target 2.2 + minion% / 1200 ) × importance. Defence (EHP) and offence (DPS) are shown separately in the ledger; minions are deliberately low-weight.';
const DEF_RANK: Record<string, number> = { VERY_LOW: 0, LOW: 1, MEDIUM: 2, HIGH: 3, VERY_HIGH: 4 };
const defIndex = (v: any) => DEF_RANK[String(v || '').toUpperCase().replace(/[\s-]+/g, '_')] ?? -1;

// ---------------------------------------------------------------------------
// MAP GEOMETRY
// ---------------------------------------------------------------------------
interface Rect { x1: number; z1: number; x2: number; z2: number }
interface Tile { file: string; rect: Rect }
interface RegionDef { id: string; label: string; hue: string; world: Rect; dx: number; dz: number; tiles: Tile[] }
const REGION = 512;
const rx = (n: number) => n * REGION;
const rxE = (n: number) => n * REGION + REGION - 1;
const mainTiles: Tile[] = [];
for (const [r, za, zb] of [[1, -12, -11], [2, -10, -9], [3, -8, -7], [4, -6, -5], [5, -4, -3], [6, -2, -1]] as [number, number, number][]) {
  for (const [c, xa, xb] of [[1, -5, -3], [2, -2, 1], [3, 2, 3]] as [number, number, number][]) {
    mainTiles.push({ file: `map-main-${r}-${c}.png`, rect: { x1: rx(xa), z1: rx(za), x2: rxE(xb), z2: rxE(zb) } });
  }
}
const MAIN_BOUNDS: Rect = { x1: rx(-5), z1: rx(-12), x2: rxE(3), z2: rxE(-1) };
const LEFT_X = MAIN_BOUNDS.x1 - 256 - 1024;
const GAP = 256;
const one = (file: string, x1: number, z1: number, x2: number, z2: number): Tile[] => [{ file, rect: { x1, z1, x2, z2 } }];
const REGIONS: RegionDef[] = [
  { id: 'main', label: 'Main World', hue: '#38bdf8', world: MAIN_BOUNDS, dx: 0, dz: 0, tiles: mainTiles },
  { id: 'light', label: 'Realm of Light', hue: '#ffdf71', world: { x1: rx(-3), z1: rx(-13), x2: rxE(-2), z2: rxE(-12) }, dx: 0, dz: (MAIN_BOUNDS.z1 - GAP - 1024) - rx(-13), tiles: one('map-realm-of-light.png', rx(-3), rx(-13), rxE(-2), rxE(-12)) },
  { id: 'void', label: 'The Void', hue: '#c084fc', world: { x1: rx(26), z1: rx(-10), x2: rxE(27), z2: rxE(-7) }, dx: LEFT_X - rx(26), dz: MAIN_BOUNDS.z1 - rx(-10), tiles: one('map-void.png', rx(26), rx(-10), rxE(27), rxE(-7)) },
  { id: 'death', label: "Death's Realm", hue: '#fb7185', world: { x1: rx(0), z1: rx(-16), x2: rxE(1), z2: rxE(-15) }, dx: LEFT_X - rx(0), dz: (MAIN_BOUNDS.z1 + 2048 + GAP) - rx(-16), tiles: one('map-deaths-realm.png', rx(0), rx(-16), rxE(1), rxE(-15)) },
  { id: 'strange', label: 'Strange Forest', hue: '#84cc16', world: { x1: rx(48), z1: rx(45), x2: rxE(49), z2: rxE(47) }, dx: LEFT_X - rx(48), dz: (MAIN_BOUNDS.z1 + 2048 + GAP + 1024 + GAP) - rx(45), tiles: one('map-shattered-minds-strange-forest.png', rx(48), rx(45), rxE(49), rxE(47)) }
];
const layoutRect = (r: RegionDef): Rect => ({ x1: r.world.x1 + r.dx, z1: r.world.z1 + r.dz, x2: r.world.x2 + r.dx, z2: r.world.z2 + r.dz });
const inRect = (b: Rect, x: number, z: number) => x >= b.x1 && x <= b.x2 + 1 && z >= b.z1 && z <= b.z2 + 1;
const regionAt = (x: number, z: number): RegionDef | null => {
  for (const r of REGIONS) if (r.id !== 'main' && inRect(r.world, x, z)) return r;
  for (const r of REGIONS) if (r.id === 'main' && inRect(r.world, x, z)) return r;
  return null;
};
const MAP_BOUNDS: Rect = (() => {
  const rs = REGIONS.map(layoutRect);
  return { x1: Math.min(...rs.map(r => r.x1)), z1: Math.min(...rs.map(r => r.z1)), x2: Math.max(...rs.map(r => r.x2)), z2: Math.max(...rs.map(r => r.z2)) };
})();
const tileImgs: Record<string, HTMLImageElement> = {};
let tilesStarted = false;
const tileSubs = new Set<() => void>();
function ensureTiles() {
  if (tilesStarted) return;
  tilesStarted = true;
  const files = REGIONS.flatMap(r => r.tiles.map(t => t.file));
  let pending = files.length;
  const fin = () => { pending--; tileSubs.forEach(f => { try { f(); } catch {} }); };
  for (const f of files) {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => { tileImgs[f] = img; fin(); };
    img.onerror = fin;
    img.src = '/wynncraft/map/' + f;
  }
}
const resImgs: Partial<Record<Res, HTMLImageElement>> = {};
let resIconsStarted = false;
function ensureResIcons(done: () => void) {
  if (resIconsStarted) { done(); return; }
  resIconsStarted = true;
  let pending = RESOURCES.length;
  for (const r of RESOURCES) {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => { resImgs[r] = img; if (--pending <= 0) done(); };
    img.onerror = () => { if (--pending <= 0) done(); };
    img.src = RES_ICON[r];
  }
}
const GUILD_HUES = ['#38bdf8', '#a855f7', '#f59e0b', '#22d3ee', '#84cc16', '#f43f5e', '#818cf8', '#14b8a6', '#fb923c', '#e879f9'];
const hueFor = (name: string) => {
  let h = 0; const s = String(name || '');
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return GUILD_HUES[h % GUILD_HUES.length];
};
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

// ---------------------------------------------------------------------------
// AREA GROUPING - the fully corrected territory map.
// Explicit name -> area assignments win; anything unlisted falls back to the
// nearest area anchor. Canyon is West / South / North, Fruma is Auburn Forest /
// Industrial District & Mistwoods / Hyloch & Highlands.
// ---------------------------------------------------------------------------
const ZONE_MEMBERS: Record<string, string[]> = {
  "Ragni & Emerald Trail": [
    "Ragni", "Ragni North Entrance", "Riverbank Knoll", "Katoa Ranch", "Ragni Main Entrance",
    "Ragni Countryside South", "Ragni Countryside North", "Coastal Trail", "Emerald Trail",
    "Farmers Settlement", "Maltic", "Maltic Coast", "Entrance to Nivla Woods", "Nomads' Refuge",
    "Ancient Waterworks", "Jagged Foothills"
  ],
  "Nemract & Nivla Woods": [
    "Nemract", "Ancient Nemract", "Nemract Cathedral", "Rocky Shore", "Blackstring Den",
    "Nested Cliffside", "Webbed Fracture", "Arachnid Woods", "Alekin", "Nivla Woods",
    "Road to Time Valley", "Blooming Boulders", "Road to Elkurn", "Nivla Woods Exit",
    "Akias Ruins", "Corrupted Tower", "Razed Inn", "Mount Wynn Inn"
  ],
  "Detlas & Black Road": [
    "Detlas", "Detlas Suburbs", "Scorched Trail", "Corrupted Orchard", "Corrupted Warfront",
    "Corrupted Road", "Elkurn", "Nesaak Transition", "Desolate Valley", "Corrupted River",
    "Roots of Corruption", "Plains Lake", "Mine Base Plains", "Abandoned Mines", "Abandoned Pass",
    "Mining Base Camp", "Abandoned Mines Entrance", "Cathedral Harbour", "Savannah Plains",
    "Bremminglar", "Lion Lair", "Entrance To Almuj", "Ternaves Tunnel", "Lava Springs",
    "Essren's Hut", "Black Road", "Ternaves"
  ],
  "Almuj Desert": [
    "Almuj", "Almuj Slums", "Dusty Pit", "Mummy's Tomb", "Cascading Oasis", "Gloopy Cave",
    "Ruined Villa", "Ancient Excavation", "Invaded Barracks", "Barren Sands", "Accursed Dunes",
    "Owl Tribe", "Eagle Tribe", "Sunset Plateau", "Sunrise Plateau", "Ruined Prospect", "Rymek"
  ],
  "Time Valley": [
    "Time Valley", "Sanctuary Bridge", "Tempo Town", "Little Wood", "Troms", "Temple of Legends",
    "Ragni South Entrance", "Sulphuric Hollow", "Pigman Ravines", "Abandoned Farm"
  ],
  "Nesaak Tundra": [
    "Nesaak", "Icy Vigil", "Frigid Crossroads", "Wolves' Den", "Bob's Tomb", "Frozen Homestead",
    "Abandoned Lumberyard", "Frosty Spikes", "Florist's Hut", "Twain Mansion", "Great Bridge",
    "Icy Descent", "Tower of Ascension", "Lusuco", "Twain Lake"
  ],
  "Dernal Jungle": [
    "Iboju Village", "Apprentice Huts", "Troms Lake", "Herb Cave", "Jungle Entrance",
    "Monte's Village", "Entamis Village", "Fountain of Youth", "Delnar Manor"
  ],
  "Ocean East": [
    "Selchar", "Durum Isles Barn", "Durum Barley Islet", "Durum Oat Islet", "Durum Malt Islet",
    "Skien's Island", "Derelict Mansion", "Lifeless Forest", "Dreary Docks", "Disturbed Crypt",
    "Regular Island", "Dujgon Nation", "Nodguj Nation", "Icy Island", "Santa's Hideout",
    "Mage Island", "Half Moon Island", "Rooster Island"
  ],
  "Ocean West": [
    "Maro Peaks", "Tree Island", "Volcanic Isles", "Volcanic Excavation", "Lost Atoll",
    "Pirate Town", "Zhight Island", "Bear Zoo", "Legendary Island"
  ],
  "Corkus": [
    "Bloody Beach", "Avos Temple", "Ava's Workshop", "Corkus Outskirts", "Retrofitted Manufactory",
    "Avos Territory", "Overrun Docks", "Corkus Castle", "Corkus City", "Picnic Pond",
    "Founder's Statue", "Corkus City Mine", "Road to Mine", "Corkus City Crossroads",
    "Corkus Forest", "Corkus Sea Cove", "Fallen Factory", "Industrial Clearing", "Ruined Houses",
    "Relos", "Southern Outpost", "Balloon Airbase", "Lighthouse Lookout"
  ],
  "Llevigar Plains": [
    "Llevigar", "Llevigar Gate", "Entrance to Gavel", "Sablestone Orc Camp", "Goblin Plains West",
    "Goblin Plains East", "Entrance to Bucie", "Llevigar Farm", "Loamsprout Orc Camp",
    "Shineridge Orc Camp", "Bucie Waterfall", "Harnort Compound", "Karoc Quarry", "Forgotten Path",
    "Iron Road", "Meteor Crater", "Sunspark Orc Camp", "Stonecave Orc Camp", "Mudspring Orc Camp",
    "Collapsed Emerald Mine", "Brigand Outpost", "Meteor Trail", "Trunkstump Goblin Camp",
    "Orc Lake", "Orc Road", "Llevigar Stables", "Cliffhearth Orc Camp", "Sanguine Spider Den"
  ],
  "Olux Swamp": [
    "Olux", "Olux Lumberyard", "Lizardman Lake", "Bloody Trail", "Lizardman Camp",
    "Entrance to Olux", "Shady Shack", "Swamp Mountain Arch", "Floral Peaks", "Ogre Den",
    "Witching Road", "Maiden Tower", "Forgotten Burrows", "Infested Sinkhole", "Scorpion Nest",
    "Secluded Workshop", "Naga Lake", "Path to the Grootslangs"
  ],
  "River Sage": [
    "Gelibord", "Gelibord Watermill", "Castle Dullahan", "Fading Forest", "Overtaken Outpost",
    "Enchanted River", "Twisted Housing", "Caritat Mansion", "Mangled Lake", "Orc Battlegrounds",
    "Centerworld Fortress", "Road to Light Forest", "Fleris Trail"
  ],
  "Light Forest": [
    "Efilim", "Minotaur Barbecue", "Path to the Forgery", "The Forgery", "Path to Cinfras",
    "Chasm Overlook", "Chasm Chokepoint", "Efilim Crossroads", "Guardian of the Forest",
    "Wood Sprite Hideaway", "Path to Light's Secret", "Unicorn Trail", "Dodegar's Forge",
    "Luxuriant Pond", "Collapsed Bridge", "Mycelial Expanse", "The Shiar", "Light Peninsula",
    "Mantis Nest", "Aldorei Valley Outskirts", "Myconid Descent"
  ],
  "Realm of Light": [
    "Heavenly Ingress", "Field of Life", "Luminous Plateau", "Primal Fen", "Azure Frontier",
    "Otherworldly Monolith", "Path to Light", "Nexus of Light"
  ],
  "Kander Forest": [
    "Lexdale", "Lexdale Penitentiary", "Path to the Penitentiary", "Entrance to Kander",
    "Faltach Manor", "Mesquis Tower", "Kander Mines", "Path to Talor", "Viscera Pits",
    "Twisted Ridge", "Old Crossroads", "Talor Cemetery", "Dark Forest Village", "Fungal Grove",
    "Decayed Basin", "Heart of Decay"
  ],
  "Cinfras & Gylia Plains North": [
    "Cinfras", "Cinfras Outskirts", "Entrance to Cinfras", "Guild Hall", "Mushroom Hill",
    "Weird Clearing", "Fallen Village", "Gylia Research Cabin", "Gylia Lakehouse", "Jitak's Farm",
    "Gert Camp", "Gylia Watchtower", "Cosmic Fissures", "Gylia Fisherman Camp", "Thanos",
    "Kitrios Armory", "Kitrios Barracks", "Colourful Mountaintop", "Troll's Challenge",
    "Thanos Underpass", "Upper Thanos"
  ],
  "Aldorei & Gylia Plains South": [
    "Aldorei Valley", "Aldorei Cliffside Waterfalls", "Felroc Fields", "Aldorei River",
    "Cinfras's Small Farm", "Big Mushroom Cave", "Aldorei Springs", "Outer Aldorei Town",
    "Waterfall Cave", "Paper Trail", "Silverbull Headquarters", "Celestial Impact"
  ],
  "Canyon of the Lost West": [
    "Path to Thanos", "Secluded Ponds", "Burning Airship", "Burning Farm", "Evergreen Outbreak",
    "Pine Pillar Forest", "Timeworn Arch", "Path to Ozoth's Spire", "Inhospitable Mountain",
    "Bandit Cave", "Cascading Basins", "Cyclospordial Hazard", "Winding Waters", "Panda Path",
    "Molten Passage", "Perilous Grotto", "Perilous Passage", "Wayward Split", "Turncoat Turnabout",
    "Parasitic Slime Mine", "Panda Kingdom"
  ],
  "Canyon of the Lost South": [
    "Harpy's Haunt North", "Harpy's Haunt South", "Fleris Cranny", "Troll Tower", "Canyon Dropoff",
    "Rocky Bend", "Krolton's Cave", "Hobgoblin's Hoard", "Elefolk Stomping Grounds",
    "Featherfall Cliffs", "Housing Crisis", "Elephelk Trail", "Protector's Pathway",
    "Cliffside Passage South", "Kandon-Beda"
  ],
  "Canyon of the Lost North": [
    "Thanos Exit", "Canyon Walkway", "Wizard's Warning", "The Hive", "Illuminant Path",
    "Bandit's Toll", "Wizard Tower", "Path to the Dojo", "Canyon High Path", "Wanderer's Way",
    "Workshop Glade", "Bantisu Approach", "Bantisu Air Temple", "Cherry Blossom Grove",
    "Displaced Housing", "Entrance to Thesead", "Thesead Underpass", "Cliffside Passage North",
    "Ranol's Farm", "Thesead Suburbs", "Thesead", "Eltom", "Entrance to Molten Heights"
  ],
  "Molten Heights": [
    "Rodoroc", "Crater Descent", "Dogun Ritual Site", "Lava Lakes", "Pyroclastic Flow",
    "Freezing Heights", "Dragonbone Graveyard"
  ],
  "Sky Islands": [
    "Ahmsord", "Path to Ahmsord", "Sky Castle", "Aerial Descent", "Kandon Ridge", "Kandon Farm",
    "Old Coal Mine", "Dragonling Nests", "Astraulus' Tower", "Molten Reach", "Angel Refuge",
    "Ahmsord Outskirts", "Swamp Island", "Snail Island", "Temple Island", "Central Islands",
    "Wybel Island", "Sky Falls", "Frozen Fort", "Sky Island Ascent", "Raiders' Stronghold",
    "Raiders' Airbase", "Jofash Tunnel", "Jofash Docks"
  ],
  "Silent Expanse": [
    "Silent Road", "Broken Road", "Worm Tunnel", "Grey Ruins", "Forgotten Town", "Forest of Eyes",
    "Sinister Forest", "Lutho", "Paths of Sludge", "Toxic Drip", "Toxic Caves", "Gateway to Nothing",
    "Void Valley", "Final Step", "Bizarre Passage", "The Gate"
  ],
  "Auburn Forest": [
    "Festival Grounds", "Espren", "The Lumbermill", "Royal Dam", "Forts in Fall", "The Frog Bog",
    "Wellspring of Eternity", "Fort Torann", "Xima Valley", "Royal Gate"
  ],
  "Industrial District & Mistwoods": [
    "Gates to Aelumia", "Royal Barracks", "University Campus", "Contested District", "Highlands Gate",
    "Alder Understory", "Verdant Grove", "Aldwell", "Fort Hegea", "Deforested Ecotone", "Timasca",
    "Industrial Sector", "Water Processing Sector", "Agricultural Sector", "Residence Sector"
  ],
  "Hyloch & Highlands": [
    "Lake Gitephe", "Citadel's Shadow", "Hyloch", "Fort Tericen", "Lake Rieke", "Frosty Outpost",
    "Feuding Houses"
  ]
};
const ZONE_OVERRIDE: Record<string, string> = {};
for (const [zone, names] of Object.entries(ZONE_MEMBERS)) for (const n of names) ZONE_OVERRIDE[n.toLowerCase()] = zone;
const ZONE_ANCHORS: [string, number, number][] = [
  ['Ragni & Emerald Trail', -450, -1650],
  ['Nemract & Nivla Woods', -100, -1400],
  ['Detlas & Black Road', 300, -1600],
  ['Almuj Desert', 950, -2200],
  ['Time Valley', -516, -1298],
  ['Nesaak Tundra', 117, -863],
  ['Dernal Jungle', -650, -700],
  ['Ocean East', 700, -3200],
  ['Ocean West', -700, -3150],
  ['Corkus', -1550, -2700],
  ['Llevigar Plains', -1750, -4400],
  ['Olux Swamp', -1650, -5450],
  ['River Sage', -1150, -4650],
  ['Light Forest', -950, -4913],
  ['Realm of Light', -830, -6160],
  ['Kander Forest', -790, -5400],
  ['Cinfras & Gylia Plains North', -150, -4800],
  ['Aldorei & Gylia Plains South', -500, -5600],
  ['Canyon of the Lost West', 430, -5050],
  ['Canyon of the Lost South', 700, -4650],
  ['Canyon of the Lost North', 600, -5250],
  ['Molten Heights', 1400, -5350],
  ['Sky Islands', 1000, -4450],
  ['Silent Expanse', 1050, -900],
  ['Auburn Forest', -2000, -800],
  ['Industrial District & Mistwoods', -1400, -1100],
  ['Hyloch & Highlands', -1100, -1500]
];
function zoneOf(t: Terr): string {
  const ov = ZONE_OVERRIDE[String(t.name || '').toLowerCase()];
  if (ov) return ov;
  if (!t.rect) return 'Unplaced';
  const x = (t.rect.x1 + t.rect.x2) / 2, z = (t.rect.z1 + t.rect.z2) / 2;
  const reg = regionAt(x, z);
  if (reg && reg.id !== 'main') return reg.label;
  let best = ZONE_ANCHORS[0][0], bd = Infinity;
  for (const [name, ax, az] of ZONE_ANCHORS) {
    const d = (x - ax) * (x - ax) + (z - az) * (z - az);
    if (d < bd) { bd = d; best = name; }
  }
  return best;
}

// ---------------------------------------------------------------------------
// TERRITORY GRAPH + PLAN
// ---------------------------------------------------------------------------
type TerrKind = 'standard' | 'city' | 'double' | 'rainbow' | 'duo';
const KIND_META: Record<TerrKind, { label: string; hue: string; note: string }> = {
  standard: { label: 'Standard', hue: '#94a3b8', note: '9,000 emeralds + 3,600 of one resource per hour.' },
  city: { label: 'City', hue: '#34d399', note: 'Double emeralds (18,000/h). The ONLY tiles that show an emerald icon.' },
  double: { label: 'Double resource', hue: '#f59e0b', note: '7,200 of its resource per hour - shown with TWO icons.' },
  rainbow: { label: 'Rainbow', hue: '#e879f9', note: '900 of every resource + 1,800 emeralds/h.' },
  duo: { label: 'Duo', hue: '#22d3ee', note: '3,600 of two resources + 9,000 emeralds/h.' }
};
interface Terr {
  name: string; links: string[]; production: Partial<Record<Res, number>>; assumed: boolean;
  guild: string; prefix: string; isHq: boolean; treasuryLabel: string | null;
  defences: string | null; acquired: string | null; rect: Rect | null; kind: TerrKind;
  live: Partial<Record<Res, LiveRes>>;
}
type ColorMode = 'ownership' | 'defence' | 'treasury' | 'generation' | 'hold';
interface PlanView {
  colorMode: ColorMode; genRes: Res; fill: number; iconSize: number; scaleIcons: boolean;
  showZones: boolean; pops: boolean; autoRefresh: boolean; onlyPlanned: boolean; zonesCollapsed: string[];
}
interface PlanConsumable {
  key: string; entryId: string | null; name: string; category: string;
  craftMeta: any | null; wbCraftHash: string | null; ingredients: (any | null)[]; build: any | null;
}
type LockMode = '=' | '>' | '<';
interface LockSpec { mode: LockMode; value: number }
interface WarPlan {
  hq: string | null; hqLocked: boolean; owned: string[];
  levels: Record<string, Record<string, number>>;
  locks: Record<string, Record<string, LockSpec>>;
  weight: Record<string, number>; treasury: Record<string, number>;
  taxPct: number; taxHops: number; spend: Record<Res, number>;
  emStorageHours: number; resStorageHours: number;
  includeProduction: boolean; includeStorage: boolean;
  notifyLoss: boolean; consumables: PlanConsumable[]; view: PlanView;
}
const defaultSpend = (): Record<Res, number> => ({ emeralds: 85, ore: 85, wood: 85, fish: 85, crops: 85 });
const defaultView = (): PlanView => ({
  colorMode: 'ownership', genRes: 'ore', fill: 34, iconSize: 18, scaleIcons: true,
  showZones: true, pops: true, autoRefresh: true, onlyPlanned: false, zonesCollapsed: []
});
const emptyPlan = (): WarPlan => ({
  hq: null, hqLocked: false, owned: [], levels: {}, locks: {}, weight: {}, treasury: {},
  taxPct: 40, taxHops: 1, spend: defaultSpend(), emStorageHours: 8, resStorageHours: 8,
  includeProduction: true, includeStorage: false, notifyLoss: true, consumables: [], view: defaultView()
});
const clonePlan = (p: WarPlan): WarPlan => JSON.parse(JSON.stringify(p));
const hashOfBuild = (b: any): string => String(b?.wbCraftHash || b?.build?.wbCraftHash || '');
function sanitizeConsumable(raw: any, i: number): PlanConsumable {
  const ings = Array.isArray(raw?.ingredients) ? raw.ingredients.slice(0, 6) : [];
  while (ings.length < 6) ings.push(null);
  return {
    key: String(raw?.key || `wc_${Date.now()}_${i}`), entryId: raw?.entryId ? String(raw.entryId) : null,
    name: String(raw?.name || 'War recipe'), category: String(raw?.category || raw?.craftMeta?.recipeType || '').toLowerCase(),
    craftMeta: raw?.craftMeta && typeof raw.craftMeta === 'object' ? raw.craftMeta : null,
    wbCraftHash: raw?.wbCraftHash ? String(raw.wbCraftHash) : null, ingredients: ings,
    build: raw?.build && typeof raw.build === 'object' ? raw.build : null
  };
}
function normalizePlan(raw: any): WarPlan {
  const base = emptyPlan();
  if (!raw || typeof raw !== 'object') return base;
  const p: WarPlan = { ...base, ...raw };
  // Legacy cascade templates were removed from the app - purge old saved data.
  delete (p as any).globalTemplate;
  delete (p as any).areaTemplates;
  p.owned = Array.isArray(raw.owned) ? raw.owned.map(String) : [];
  p.levels = raw.levels && typeof raw.levels === 'object' ? raw.levels : {};
  p.weight = raw.weight && typeof raw.weight === 'object' ? raw.weight : {};
  p.treasury = raw.treasury && typeof raw.treasury === 'object' ? raw.treasury : {};
  p.consumables = Array.isArray(raw.consumables) ? raw.consumables.map(sanitizeConsumable) : [];
  p.locks = {};
  if (raw.locks && typeof raw.locks === 'object') {
    for (const [name, val] of Object.entries(raw.locks)) {
      const out: Record<string, LockSpec> = {};
      if (Array.isArray(val)) { for (const id of val) if (UP_BY_ID[id as string]) out[id as string] = { mode: '=', value: Number(p.levels[name]?.[id as string]) || 0 }; }
      else if (val && typeof val === 'object') {
        for (const [id, spec] of Object.entries(val as any)) {
          if (!UP_BY_ID[id]) continue;
          if (typeof spec === 'number') out[id] = { mode: '=', value: spec };
          else if (spec && typeof spec === 'object') {
            const sp: any = spec;
            out[id] = { mode: (['=', '>', '<'].includes(sp.mode) ? sp.mode : '='), value: clamp(Math.round(Number(sp.value) || 0), 0, maxLevel(id)) };
          }
        }
      }
      if (Object.keys(out).length) p.locks[name] = out;
    }
  }
  if (typeof (raw as any).spendPct === 'number' && !raw.spend) { const v = (raw as any).spendPct; p.spend = { emeralds: v, ore: v, wood: v, fish: v, crops: v }; }
  if (!p.spend || typeof p.spend !== 'object') p.spend = defaultSpend();
  for (const r of RESOURCES) if (typeof (p.spend as any)[r] !== 'number') (p.spend as any)[r] = 85;
  if (typeof (raw as any).storageHours === 'number') { p.emStorageHours = (raw as any).storageHours; p.resStorageHours = (raw as any).storageHours; }
  p.emStorageHours = clamp(Number(p.emStorageHours) || 0, 0, 24);
  p.resStorageHours = clamp(Number(p.resStorageHours) || 0, 0, 24);
  p.taxPct = clamp(Number(p.taxPct) || 0, 0, 70);
  p.taxHops = clamp(Math.round(Number(p.taxHops) || 1), 1, 5);
  p.hqLocked = typeof raw.hqLocked === 'boolean' ? raw.hqLocked : (raw.autoHq === true ? false : !!raw.hq);
  p.notifyLoss = typeof raw.notifyLoss === 'boolean' ? raw.notifyLoss : true;
  p.view = { ...defaultView(), ...(raw.view && typeof raw.view === 'object' ? raw.view : {}) };
  if (typeof (p.view as any).onlyMine === 'boolean' && typeof (raw.view as any)?.onlyPlanned !== 'boolean') p.view.onlyPlanned = (p.view as any).onlyMine;
  if (!Array.isArray(p.view.zonesCollapsed)) p.view.zonesCollapsed = [];
  for (const [name, L] of Object.entries(p.levels)) {
    if (!L || typeof L !== 'object') { delete p.levels[name]; continue; }
    for (const [id, v] of Object.entries(L)) {
      if (!UP_BY_ID[id]) { delete L[id]; continue; }
      const n = clamp(Math.round(Number(v) || 0), 0, maxLevel(id));
      if (n <= 0) delete L[id]; else L[id] = n;
    }
  }
  for (const [name, w] of Object.entries(p.weight)) p.weight[name] = clamp(Math.round(Number(w) || 1), 1, 7);
  return p;
}
const lockOf = (plan: WarPlan, name: string, id: string): LockSpec | null => plan.locks[name]?.[id] || null;
const isLocked = (plan: WarPlan, name: string, id: string) => !!lockOf(plan, name, id);
const treasuryIndex = (label: any) => {
  const n = String(label || '').toUpperCase().replace(/[\s_-]/g, '');
  const i = TREASURY_TIERS.findIndex(t => t.label.toUpperCase().replace(/\s/g, '') === n);
  return i < 0 ? DEFAULT_TREASURY : i;
};
function effectiveTreasury(plan: WarPlan, name: string): number {
  if (typeof plan.treasury[name] === 'number') return plan.treasury[name];
  return DEFAULT_TREASURY;
}
function levelSource(plan: WarPlan, name: string, id: string): 'manual' | 'auto' | null {
  if (isLocked(plan, name, id)) return 'manual';
  const lvl = plan.levels[name]?.[id] || 0;
  return lvl ? 'auto' : null;
}
function rectOf(t: any): Rect | null {
  const n = (v: any) => { const x = Number(v); return Number.isFinite(x) ? x : null; };
  const a = n(t?.x1), b = n(t?.x2), c = n(t?.z1), d = n(t?.z2);
  if (a !== null && b !== null && c !== null && d !== null) return { x1: Math.min(a, b), x2: Math.max(a, b), z1: Math.min(c, d), z2: Math.max(c, d) };
  const s = t?.location?.start, e = t?.location?.end;
  if (Array.isArray(s) && Array.isArray(e) && s.length >= 2 && e.length >= 2) {
    const ax = n(s[0]), az = n(s[1]), bx = n(e[0]), bz = n(e[1]);
    if (ax !== null && az !== null && bx !== null && bz !== null) return { x1: Math.min(ax, bx), x2: Math.max(ax, bx), z1: Math.min(az, bz), z2: Math.max(az, bz) };
  }
  return null;
}
function kindOf(production: Partial<Record<Res, number>>, assumed: boolean): TerrKind {
  if (assumed) return 'standard';
  const vals = (['ore', 'wood', 'fish', 'crops'] as Res[]).map(r => production[r] || 0).filter(v => v > 0);
  const em = production.emeralds || 0;
  if (vals.length >= 4) return 'rainbow';
  if (vals.length === 2) return 'duo';
  if (em >= 15000) return 'city';
  if (vals.some(v => v >= 6000)) return 'double';
  return 'standard';
}
function readResources(raw: any): { production: Partial<Record<Res, number>>; live: Partial<Record<Res, LiveRes>>; any: boolean } {
  const production: Partial<Record<Res, number>> = {};
  const live: Partial<Record<Res, LiveRes>> = {};
  const entries: { r: Res; base: number; gen: number; stored: number; limit: number }[] = [];
  const push = (type: any, base: any, gen: any, stored: any, limit: any) => {
    const r = canonRes(type); if (!r) return;
    const b = Number(base); if (!Number.isFinite(b) || b <= 0) return;
    const g = Number(gen);
    entries.push({ r, base: b, gen: Number.isFinite(g) ? g : 0, stored: Number(stored) || 0, limit: Number(limit) || 0 });
  };
  if (Array.isArray(raw)) { for (const x of raw) push(x?.type ?? x?.resource ?? x?.name, x?.baseGeneration ?? x?.base, x?.generation ?? x?.rate, x?.stored, x?.limit); }
  else if (raw && typeof raw === 'object') {
    for (const [k, v] of Object.entries(raw)) {
      if (v && typeof v === 'object') push(k, (v as any).baseGeneration ?? (v as any).base, (v as any).generation ?? (v as any).rate, (v as any).stored, (v as any).limit);
      else push(k, v, v, undefined, undefined);
    }
  }
  if (!entries.length) return { production, live, any: false };
  const produced = new Set<Res>();
  for (const e of entries) if (e.r === 'emeralds' || e.gen > 0) produced.add(e.r);
  const hasProducer = produced.has('ore') || produced.has('wood') || produced.has('fish') || produced.has('crops');
  if (!hasProducer) for (const e of entries) if (e.limit > 0 && e.stored >= e.limit) produced.add(e.r);
  for (const e of entries) { live[e.r] = { generation: e.gen, stored: e.stored, limit: e.limit }; if (produced.has(e.r)) production[e.r] = (production[e.r] || 0) + e.base; }
  return { production, live, any: true };
}
function buildTerritories(raw: any[]): Map<string, Terr> {
  const map = new Map<string, Terr>();
  for (const t of raw || []) {
    const name = String(t?.name || ''); if (!name) continue;
    const { production, live, any } = readResources(t?.resources);
    if (!any) { production.emeralds = 9000; production.ore = 3600; }
    map.set(name, {
      name, links: Array.isArray(t?.links) ? t.links.map(String) : [], production, assumed: !any,
      guild: String(t?.guild || ''), prefix: String(t?.prefix || ''), isHq: !!t?.hq, treasuryLabel: t?.treasury || null,
      defences: t?.defences || t?.defenses || null, acquired: t?.acquired || null, rect: rectOf(t), kind: kindOf(production, !any), live
    });
  }
  return map;
}
function lootOf(t: Terr) {
  if (Object.keys(t.live).length > 0) return { live: true, emeralds: t.live.emeralds?.stored ?? 0, ore: t.live.ore?.stored ?? 0, wood: t.live.wood?.stored ?? 0, fish: t.live.fish?.stored ?? 0, crops: t.live.crops?.stored ?? 0 };
  const c = CAPTURE_LOOT[treasuryIndex(t.treasuryLabel)];
  return { live: false, emeralds: c.emeralds, ore: c.resource, wood: c.resource, fish: c.resource, crops: c.resource };
}
function ownedDistances(plan: WarPlan, all: Map<string, Terr>): Map<string, number> {
  const out = new Map<string, number>(); const hq = plan.hq;
  if (!hq || !all.has(hq)) return out;
  const owned = new Set(plan.owned); owned.add(hq);
  out.set(hq, 0); let frontier = [hq]; let d = 0;
  while (frontier.length && d < 40) { d++; const next: string[] = []; for (const n of frontier) for (const l of (all.get(n)?.links || [])) { if (!owned.has(l) || out.has(l)) continue; out.set(l, d); next.push(l); } frontier = next; }
  return out;
}
interface ConnInfo { mult: number; direct: number; deep: number; hq: boolean }
interface ConnCache { dist: Map<string, number>; conn: Map<string, ConnInfo> }
function buildConn(plan: WarPlan, all: Map<string, Terr>): ConnCache {
  const dist = ownedDistances(plan, all);
  const owned = new Set(plan.owned); if (plan.hq) owned.add(plan.hq);
  const conn = new Map<string, ConnInfo>();
  for (const name of owned) {
    const direct = (all.get(name)?.links || []).filter(l => owned.has(l)).length;
    if (name === plan.hq) { let ext = 0; for (const [n, d] of dist) if (n !== name && d >= 1 && d <= 3) ext++; conn.set(name, { mult: (1.5 + 0.25 * ext) * (1 + 0.3 * direct), direct, deep: ext, hq: true }); }
    else conn.set(name, { mult: 1 + 0.30 * direct, direct, deep: 0, hq: false });
  }
  return { dist, conn };
}
function backboneOf(plan: WarPlan, all: Map<string, Terr>): Map<string, number> {
  const out = new Map<string, number>(); const hq = plan.hq; if (!hq) return out;
  const owned = new Set(plan.owned); owned.add(hq);
  for (const n of owned) {
    if (n === hq) continue;
    const t = all.get(n); if (!t) continue;
    if (!RESOURCES.some(r => (t.production[r] || 0) > 0)) continue;
    const prev = new Map<string, string | null>(); const q: string[] = [n]; prev.set(n, null); let found = false;
    while (q.length && !found) { const cur: string = q.shift()!; for (const l of (all.get(cur)?.links || [])) { if (!owned.has(l) || prev.has(l)) continue; prev.set(l, cur); if (l === hq) { found = true; break; } q.push(l); } }
    if (!found) continue;
    let cur: string | null = hq;
    while (cur && cur !== n) { if (cur !== hq) out.set(cur, (out.get(cur) || 0) + 1); cur = prev.get(cur) ?? null; }
  }
  return out;
}
interface TowerStats {
  damage: number; health: number; defensePct: number; attacksPerSec: number;
  ehp: number; dps: number; conn: ConnInfo; difficulty: { total: number; label: string; color: string };
  auraSec: number; volleySec: number; targets: number; minionPct: number;
  resCapacity: number; emCapacity: number; strength: number;
}
function towerStats(name: string, plan: WarPlan, all: Map<string, Terr>, cache?: ConnCache): TowerStats {
  const L = plan.levels[name] || {};
  const conn = cache?.conn.get(name) || { mult: 1, direct: 0, deep: 0, hq: name === plan.hq };
  const damage = (L.damage ? levelEffect('damage', L.damage) : BASE.damage) * conn.mult;
  const health = (L.health ? levelEffect('health', L.health) : BASE.health) * conn.mult;
  const defensePct = L.defense ? levelEffect('defense', L.defense) : BASE.defense;
  const attacksPerSec = L.attackSpeed ? levelEffect('attackSpeed', L.attackSpeed) : BASE.attackSpeed;
  const ehp = health / Math.max(0.05, 1 - defensePct / 100);
  const dps = damage * attacksPerSec;
  const auraSec = L.aura ? levelEffect('aura', L.aura) : 0;
  const volleySec = L.volley ? levelEffect('volley', L.volley) : 0;
  const targets = L.multi ? levelEffect('multi', L.multi) : 1;
  const minionPct = L.minions ? levelEffect('minions', L.minions) : 0;
  const resCapacity = BASE_STORAGE.resource * (1 + (L.resStorage ? levelEffect('resStorage', L.resStorage) / 100 : 0));
  const emCapacity = BASE_STORAGE.emeralds * (1 + (L.emStorage ? levelEffect('emStorage', L.emStorage) / 100 : 0));
  const strength = (ehp / 1_000_000) + (dps / 1000) + (auraSec ? (30 / auraSec) * 0.9 : 0) + (volleySec ? (25 / volleySec) * 0.5 : 0) + (targets > 1 ? 2.2 : 0) + minionPct / 1200;
  return { damage, health, defensePct, attacksPerSec, ehp, dps, conn, difficulty: difficultyOf(L), auraSec, volleySec, targets, minionPct, resCapacity, emCapacity, strength };
}
function territoryIncome(name: string, plan: WarPlan, all: Map<string, Terr>, dist: Map<string, number>): Record<Res, number> {
  const out = zeroBag(); const t = all.get(name); if (!t) return out;
  const L = plan.levels[name] || {};
  const tier = effectiveTreasury(plan, name);
  const tMult = prodTreasuryMult(tier, dist.get(name) ?? 9);
  const resFactor = (1 + (L.effRes ? levelEffect('effRes', L.effRes) / 100 : 0)) * (1 + (L.rateRes ? levelEffect('rateRes', L.rateRes) / 100 : 0));
  const emFactor = (1 + (L.effEm ? levelEffect('effEm', L.effEm) / 100 : 0)) * (1 + (L.rateEm ? levelEffect('rateEm', L.rateEm) / 100 : 0));
  for (const r of RESOURCES) { const base = t.production[r] || 0; if (!base) continue; out[r] += base * (r === 'emeralds' ? emFactor : resFactor) * tMult; }
  if (L.emeraldSeeking) out.emeralds += 2048 * (levelEffect('emeraldSeeking', L.emeraldSeeking) / 100);
  return out;
}
function territoryUpkeep(name: string, plan: WarPlan): Record<Res, number> {
  const out = zeroBag(); const L = plan.levels[name] || {};
  for (const [id, lvl] of Object.entries(L)) { const def = UP_BY_ID[id]; if (!def || !lvl) continue; out[def.cost] += levelCost(id, Number(lvl)); }
  return out;
}
interface Economy {
  income: Record<Res, number>; upkeep: Record<Res, number>; net: Record<Res, number>;
  perTerritory: { name: string; income: Record<Res, number>; upkeep: Record<Res, number>; net: Record<Res, number>; weight: number; stats: TowerStats; zone: string }[];
  dist: Map<string, number>; totalStrength: number; warnings: string[];
  coverage: Record<Res, { net: number; capacity: number; hours: number }>;
  producers: Record<Res, number>; shares: Map<string, Record<Res, number>>; keyProd: Set<string>; backbone: Map<string, number>;
}
function economy(plan: WarPlan, all: Map<string, Terr>, zoneMap: Map<string, string>, pre?: ConnCache): Economy {
  const cache = pre || buildConn(plan, all);
  const backbone = backboneOf(plan, all);
  const income = zeroBag(), upkeep = zeroBag(), net = zeroBag();
  const perTerritory: Economy['perTerritory'] = [];
  const warnings: string[] = [];
  const owned = Array.from(new Set([...(plan.owned || []), ...(plan.hq ? [plan.hq] : [])]));
  const producers: Record<Res, number> = zeroBag();
  const totals: Record<Res, number> = zeroBag();
  for (const name of owned) { const t = all.get(name); if (!t) continue; for (const r of RESOURCES) { const b = t.production[r] || 0; if (b > 0) { producers[r]++; totals[r] += b; } } }
  const shares = new Map<string, Record<Res, number>>();
  const keyProd = new Set<string>();
  for (const name of owned) {
    const t = all.get(name); if (!t) continue;
    const sh = zeroBag();
    for (const r of RESOURCES) sh[r] = totals[r] > 0 ? (t.production[r] || 0) / totals[r] : 0;
    shares.set(name, sh);
  }
  for (const r of RESOURCES) {
    let best = ''; let bv = 0;
    for (const name of owned) { const v = shares.get(name)?.[r] || 0; if (v > bv) { bv = v; best = name; } }
    if (best && bv > 0) keyProd.add(best);
  }
  let totalStrength = 0;
  for (const name of owned) {
    const t = all.get(name); if (!t) { warnings.push(`"${name}" is not in the live territory list.`); continue; }
    const zone = zoneMap.get(name) || 'Unplaced';
    const inc = territoryIncome(name, plan, all, cache.dist);
    const up = territoryUpkeep(name, plan);
    const n = zeroBag();
    for (const r of RESOURCES) { income[r] += inc[r]; upkeep[r] += up[r]; n[r] = inc[r] - up[r]; net[r] += n[r]; }
    const stats = towerStats(name, plan, all, cache);
    const w = plan.weight[name] ?? (name === plan.hq ? 7 : 1);
    totalStrength += stats.strength * w;
    perTerritory.push({ name, income: inc, upkeep: up, net: n, weight: w, stats, zone });
    if (t.assumed) warnings.push(`"${name}" has no published production - using 9000 emeralds + 3600 ore.`);
  }
  for (const r of RESOURCES) if (net[r] < 0) warnings.push(`${RES_META[r].label} over-spent by ${Math.round(-net[r]).toLocaleString()}/hour.`);
  const capCheck = (id: string, cap: number) => { const c = owned.filter(n => (plan.levels[n]?.[id] || 0) > 0).length; if (c > cap) warnings.push(`${UP_BY_ID[id].label} on ${c} territories - the game allows only ${cap}.`); };
  capCheck('multi', 5); capCheck('xpSeeking', 8); capCheck('emeraldSeeking', 8); capCheck('tomeSeeking', 8);
  if (!plan.hq && owned.length) warnings.push('No HQ selected - connection bonuses, backbone and storage cannot be computed.');
  const hqStats = plan.hq && all.has(plan.hq) ? towerStats(plan.hq, plan, all, cache) : null;
  const capEm = hqStats?.emCapacity ?? BASE_STORAGE.emeralds;
  const capRes = hqStats?.resCapacity ?? BASE_STORAGE.resource;
  const coverage = {} as Economy['coverage'];
  for (const r of RESOURCES) {
    const cap = r === 'emeralds' ? capEm : capRes;
    const target = r === 'emeralds' ? plan.emStorageHours : plan.resStorageHours;
    coverage[r] = { net: net[r], capacity: cap, hours: net[r] > 0 ? cap / net[r] : Infinity };
    if (target > 0 && net[r] > 0 && coverage[r].hours < target) warnings.push(`HQ ${RES_META[r].label} storage covers ${coverage[r].hours.toFixed(1)}h of surplus (target ${target}h).`);
  }
  perTerritory.sort((a, b) => (b.stats.strength * b.weight) - (a.stats.strength * a.weight));
  return { income, upkeep, net, perTerritory, dist: cache.dist, totalStrength, warnings, coverage, producers, shares, keyProd, backbone };
}

// ---------------------------------------------------------------------------
// AUTO-PLANNER
// ---------------------------------------------------------------------------
interface AutoStep { name: string; upgrade: string; to: number; gain: number; cost: number; res: Res; reason?: string }
interface AutoResult { plan: WarPlan; steps: AutoStep[]; before: number; after: number; spent: Record<Res, number>; preRun: WarPlan; hqFrom: string | null; hqTo: string | null }
const DEFENSIVE = ['damage', 'attackSpeed', 'health', 'defense', 'aura', 'volley', 'multi', 'minions'];
const PRODUCTION_UPS = ['effRes', 'rateRes', 'effEm', 'rateEm', 'emeraldSeeking', 'tomeSeeking', 'xpSeeking'];
function suggestWeights(plan: WarPlan, all: Map<string, Terr>, zoneMap: Map<string, string>): Record<string, number> {
  const out: Record<string, number> = { ...plan.weight };
  const owned = Array.from(new Set([...(plan.owned || []), ...(plan.hq ? [plan.hq] : [])]));
  const hqLinks = new Set(plan.hq ? (all.get(plan.hq)?.links || []) : []);
  const eco = economy(plan, all, zoneMap);
  for (const n of owned) {
    const bb = eco.backbone.get(n) || 0;
    let w = n === plan.hq ? 7 : hqLinks.has(n) ? 5 : bb >= 2 ? 5 : bb === 1 ? 4 : (all.get(n)?.links.length || 0) >= 4 ? 3 : 2;
    if (eco.keyProd.has(n)) w = Math.min(7, w + 1);
    out[n] = w;
  }
  return out;
}
function bestHq(plan: WarPlan, all: Map<string, Terr>, zoneMap: Map<string, string>): { name: string; gain: number } | null {
  const owned = Array.from(new Set([...(plan.owned || []), ...(plan.hq ? [plan.hq] : [])])).filter(n => all.has(n)).sort();
  if (owned.length < 2) return null;
  const base = economy({ ...plan, weight: suggestWeights(plan, all, zoneMap) }, all, zoneMap).totalStrength;
  let best: { name: string; gain: number } | null = null;
  for (const c of owned) {
    if (c === plan.hq) continue;
    const trial: WarPlan = { ...plan, hq: c };
    trial.weight = suggestWeights(trial, all, zoneMap);
    const gain = economy(trial, all, zoneMap).totalStrength - base;
    if (gain > 0.0001 && (!best || gain > best.gain)) best = { name: c, gain };
  }
  return best;
}
function clampToLock(plan: WarPlan, name: string, id: string, lvl: number): number {
  const lock = lockOf(plan, name, id);
  if (!lock) return lvl;
  if (lock.mode === '=') return lock.value;
  if (lock.mode === '>') return Math.max(lock.value, lvl);
  return Math.min(lock.value, lvl);
}
function storagePass(plan: WarPlan, all: Map<string, Terr>, zoneMap: Map<string, string>, budget: Record<Res, number>, spent: Record<Res, number>, steps: AutoStep[]) {
  const hq = plan.hq; if (!hq || !all.has(hq)) return;
  for (let guard = 0; guard < 24; guard++) {
    const eco = economy(plan, all, zoneMap);
    let acted = false;
    for (const res of RESOURCES) {
      const target = res === 'emeralds' ? plan.emStorageHours : plan.resStorageHours;
      if (target <= 0) continue;
      const cov = eco.coverage[res];
      if (cov.net <= 0 || cov.hours >= target) continue;
      const id = res === 'emeralds' ? 'emStorage' : 'resStorage';
      if (isLocked(plan, hq, id)) continue;
      const lvl = plan.levels[hq]?.[id] || 0;
      if (lvl >= maxLevel(id)) continue;
      const costRes = UP_BY_ID[id].cost;
      const delta = levelCost(id, lvl + 1) - levelCost(id, lvl);
      if (delta <= 0 || delta > budget[costRes]) continue;
      const baseCap = res === 'emeralds' ? BASE_STORAGE.emeralds : BASE_STORAGE.resource;
      const gain = baseCap * (levelEffect(id, lvl + 1) - levelEffect(id, lvl)) / 100;
      plan.levels[hq] = { ...(plan.levels[hq] || {}), [id]: lvl + 1 };
      budget[costRes] -= delta; spent[costRes] += delta;
      steps.push({ name: hq, upgrade: id, to: lvl + 1, gain, cost: delta, res: costRes, reason: `HQ storage coverage (${target}h)` });
      acted = true;
    }
    if (!acted) break;
  }
}
function autoPlan(start: WarPlan, all: Map<string, Terr>, zoneMap: Map<string, string>, mode: 'generate' | 'regen'): AutoResult {
  const plan = clonePlan(start);
  const preRun = clonePlan(start);
  const owned = Array.from(new Set([...(plan.owned || []), ...(plan.hq ? [plan.hq] : [])])).filter(n => all.has(n)).sort();
  if (!owned.length) return { plan, steps: [], before: 0, after: 0, spent: zeroBag(), preRun, hqFrom: start.hq, hqTo: plan.hq };
  if (mode === 'regen') plan.locks = {};
  const hqFrom = plan.hq;
  if (!plan.hqLocked) { const sug = bestHq(plan, all, zoneMap); if (sug) { plan.hq = sug.name; plan.weight = suggestWeights(plan, all, zoneMap); } }
  const before = economy(preRun, all, zoneMap).totalStrength;
  const steps: AutoStep[] = []; const spent = zeroBag();
  const pool = [...DEFENSIVE, ...(plan.includeProduction ? PRODUCTION_UPS : []), ...(plan.includeStorage ? ['resStorage', 'emStorage'] : [])];
  for (let pass = 0; pass < 4; pass++) {
    const cache = buildConn(plan, all);
    const eco = economy(plan, all, zoneMap, cache);
    const budget = zeroBag();
    for (const r of RESOURCES) budget[r] = Math.max(0, eco.income[r] * ((plan.spend[r] ?? 85) / 100) - eco.upkeep[r]);
    if (pass === 0) storagePass(plan, all, zoneMap, budget, spent, steps);
    const incomeRef = { ...eco.income };
    for (let iter = 0; iter < 600; iter++) {
      let best: { name: string; id: string; to: number; ratio: number; gain: number; cost: number; res: Res } | null = null;
      for (const name of owned) {
        const L = plan.levels[name] || {};
        const w = plan.weight[name] ?? (name === plan.hq ? 7 : 1);
        const bb = eco.backbone.get(name) || 0;
        const sh = eco.shares.get(name) || zeroBag();
        const maxShare = Math.max(...RESOURCES.map(r => sh[r] || 0));
        const excl = 1 + 0.4 * bb + 0.6 * maxShare;
        const cur = towerStats(name, plan, all, cache);
        for (const id of pool) {
          const def = UP_BY_ID[id]; if (!def) continue;
          const lock = lockOf(plan, name, id);
          if (lock && lock.mode === '=') continue;
          const lvl = Number(L[id]) || 0;
          if (lvl >= maxLevel(id)) continue;
          if (lock && lock.mode === '<' && lvl >= lock.value) continue;
          if (def.territoryCap) { const using = owned.filter(n => (plan.levels[n]?.[id] || 0) > 0); if (lvl === 0 && using.length >= def.territoryCap) continue; }
          const delta = levelCost(id, lvl + 1) - levelCost(id, lvl);
          if (delta <= 0 || delta > budget[def.cost]) continue;
          const to = clampToLock(plan, name, id, lvl + 1);
          if (to <= lvl) continue;
          const trial: WarPlan = { ...plan, levels: { ...plan.levels, [name]: { ...L, [id]: to } } };
          const after = towerStats(name, trial, all, cache);
          let gain = (after.strength - cur.strength) * w * excl;
          if (def.group === 'storage' || def.group === 'extra') {
            const incB = territoryIncome(name, plan, all, cache.dist);
            const incA = territoryIncome(name, trial, all, cache.dist);
            let money = 0; for (const r of RESOURCES) money += (incA[r] - incB[r]) / Math.max(1, incomeRef[r]);
            gain = money * 6 * excl * w;
          }
          if (gain <= 0.000001) continue;
          const ratio = gain / (delta / Math.max(1, incomeRef[def.cost]));
          if (!best || ratio > best.ratio || (ratio === best.ratio && (name + id) < (best.name + best.id))) best = { name, id, to, ratio, gain, cost: delta, res: def.cost };
        }
      }
      if (!best) break;
      plan.levels[best.name] = { ...(plan.levels[best.name] || {}), [best.id]: best.to };
      budget[best.res] -= best.cost; spent[best.res] += best.cost;
      steps.push({ name: best.name, upgrade: best.id, to: best.to, gain: best.gain, cost: best.cost, res: best.res });
    }
  }
  return { plan, steps, before, after: economy(plan, all, zoneMap).totalStrength, spent, preRun, hqFrom, hqTo: plan.hq };
}

// ---------------------------------------------------------------------------
// SHARE CODES
// ---------------------------------------------------------------------------
const PLAN_PREFIX = 'WTWAR2:';
const KIT_PREFIX = 'WTKIT1:';
function encodePlan(p: WarPlan, withKit = true): string {
  const payload: any = { v: 2, hq: p.hq, hqLocked: p.hqLocked, owned: p.owned, levels: p.levels, locks: p.locks, weight: p.weight, treasury: p.treasury, taxPct: p.taxPct, taxHops: p.taxHops, spend: p.spend, emStorageHours: p.emStorageHours, resStorageHours: p.resStorageHours, includeProduction: p.includeProduction, includeStorage: p.includeStorage, notifyLoss: p.notifyLoss };
  if (withKit) payload.consumables = p.consumables;
  return PLAN_PREFIX + btoa(unescape(encodeURIComponent(JSON.stringify(payload))));
}
function encodeKit(p: WarPlan): string { return KIT_PREFIX + btoa(unescape(encodeURIComponent(JSON.stringify({ v: 1, consumables: p.consumables })))); }
function decodePlan(raw: string): WarPlan | null {
  try {
    const s = String(raw || '').trim();
    if (s.startsWith(KIT_PREFIX)) { const d = JSON.parse(decodeURIComponent(escape(atob(s.slice(KIT_PREFIX.length))))); const p = emptyPlan(); p.consumables = Array.isArray(d.consumables) ? d.consumables.map(sanitizeConsumable) : []; return p; }
    if (!s.startsWith(PLAN_PREFIX) && !s.startsWith('WTWAR1:')) return null;
    const pre = s.startsWith(PLAN_PREFIX) ? PLAN_PREFIX : 'WTWAR1:';
    const d = JSON.parse(decodeURIComponent(escape(atob(s.slice(pre.length)))));
    if (!d || typeof d !== 'object') return null;
    return normalizePlan(d);
  } catch { return null; }
}
function recipeExists(builds: any[], c: PlanConsumable): any | null {
  const hash = String(c.wbCraftHash || '');
  if (hash) { const hit = builds.find((b: any) => b.mainCategory === 'Crafted Items' && hashOfBuild(b) === hash); if (hit) return hit; }
  return builds.find((b: any) => b.mainCategory === 'Crafted Items' && b.name === c.name && String(b.craftMeta?.recipeType || '') === String(c.craftMeta?.recipeType || '') && String(b.craftMeta?.recipeLevel || '') === String(c.craftMeta?.recipeLevel || '')) || null;
}
function materializeRecipes(list: PlanConsumable[], builds: any[]) {
  const out = [...builds]; let added = 0;
  const next = list.map((c, i) => {
    const hasData = !!c.craftMeta || !!c.wbCraftHash || (c.ingredients || []).some(Boolean);
    if (!hasData) return c;
    const hit = recipeExists(out, c); if (hit) return { ...c, entryId: hit.id };
    const id = `craft_${Date.now()}_${added}_${i}`; const now = new Date().toISOString();
    out.push({ id, name: c.name || 'War recipe', mainCategory: 'Crafted Items', folder: 'War plan', category: c.category || String(c.craftMeta?.recipeType || '').toLowerCase(), build: c.build ? JSON.parse(JSON.stringify(c.build)) : undefined, ingredients: JSON.parse(JSON.stringify(c.ingredients || [null, null, null, null, null, null])), wbCraftHash: c.wbCraftHash || '', craftMeta: c.craftMeta || null, createdAt: now, updatedAt: now, warPlanImported: true });
    added++; return { ...c, entryId: id };
  });
  return { builds: out, added, list: next };
}
const kindIcon = (cat: string, size = 13) => {
  const c = String(cat || '').toLowerCase();
  if (c === 'scroll') return <ScrollText size={size} />;
  if (c === 'potion') return <FlaskConical size={size} />;
  if (c === 'food') return <Cookie size={size} />;
  return <Hammer size={size} />;
};
const craftMetaLine = (b: any): string => {
  const m = b?.craftMeta || {};
  const type = String(m.recipeType || b?.category || b?.build?.subType || 'craft');
  const lvl = m.recipeLevel ? `Lv ${m.recipeLevel}` : '';
  const n = Array.isArray(b?.ingredients) ? b.ingredients.filter(Boolean).length : 0;
  return `${type}${lvl} · ${n}/6 ingredients`;
};
function diffPlans(cur: WarPlan, next: WarPlan): { name: string; id: string; from: number; to: number }[] {
  const out: { name: string; id: string; from: number; to: number }[] = [];
  const names = new Set([...Object.keys(cur.levels), ...Object.keys(next.levels)]);
  for (const n of names) {
    const ids = new Set([...Object.keys(cur.levels[n] || {}), ...Object.keys(next.levels[n] || {})]);
    for (const id of ids) {
      const a = cur.levels[n]?.[id] || 0, b = next.levels[n]?.[id] || 0;
      if (a !== b) out.push({ name: n, id, from: a, to: b });
    }
  }
  return out;
}

// ---------------------------------------------------------------------------
// STORAGE HISTORY
// ---------------------------------------------------------------------------
interface HistPoint { t: number; e: number; o: number; w: number; f: number; c: number; limE: number; limR: number; g: string; h: boolean }
type HistMap = Record<string, HistPoint[]>;
const HIST_RES_KEY: Record<Res, keyof HistPoint> = { emeralds: 'e', ore: 'o', wood: 'w', fish: 'f', crops: 'c' };
function sampleHistory(prev: HistMap, all: Map<string, Terr>): HistMap {
  const now = Date.now(); const next: HistMap = { ...prev };
  for (const t of all.values()) {
    if (!Object.keys(t.live).length) continue;
    const p: HistPoint = { t: now, e: t.live.emeralds?.stored ?? 0, o: t.live.ore?.stored ?? 0, w: t.live.wood?.stored ?? 0, f: t.live.fish?.stored ?? 0, c: t.live.crops?.stored ?? 0, limE: t.live.emeralds?.limit ?? 0, limR: t.live.ore?.limit ?? t.live.wood?.limit ?? t.live.fish?.limit ?? t.live.crops?.limit ?? 0, g: t.guild, h: t.isHq };
    const list = (next[t.name] || []).filter(x => now - x.t < 48 * 3600_000);
    list.push(p); next[t.name] = list.slice(-480);
  }
  return next;
}
const niceStep = (raw: number): number => {
  const pow = Math.pow(10, Math.floor(Math.log10(Math.max(1, raw))));
  for (const m of [1, 2, 5, 10]) if (m * pow >= raw) return m * pow;
  return 10 * pow;
};

// ---------------------------------------------------------------------------
// GUILD POPULATIONS
// ---------------------------------------------------------------------------
const API = 'https://api.wynncraft.com/v3';
const popCache = new Map<string, { online: number | null; at: number }>();
const POP_TTL = 5 * 60_000;

// ---------------------------------------------------------------------------
// HOISTED MAP MULTI-SELECTION (survives tab switches). Camera is NOT saved.
// ---------------------------------------------------------------------------
const [mapSel, setMapSel] = createSignal<string[]>([]);
const [selectMode, setSelectMode] = createSignal(false);
const toggleMapSel = (n: string) => setMapSel(l => l.includes(n) ? l.filter(x => x !== n) : [...l, n]);
const clearMapSel = () => setMapSel([]);

// ---------------------------------------------------------------------------
// FORMATTERS + SMALL UI
// ---------------------------------------------------------------------------
const fmt = (n: number) => Math.round(Number(n) || 0).toLocaleString();
const fmtShort = (n: number) => { const v = Number(n) || 0; const a = Math.abs(v); if (a >= 1_000_000) return `${(v / 1_000_000).toFixed(a >= 10_000_000 ? 0 : 1)}M`; if (a >= 1000) return `${(v / 1000).toFixed(a >= 10_000 ? 0 : 1)}k`; return String(Math.round(v)); };
const fmtHours = (h: number) => !isFinite(h) ? 'no surplus' : h >= 48 ? `${(h / 24).toFixed(1)} days` : `${h.toFixed(1)}h`;
const fmtHeld = (h: number | null) => { if (h === null) return '—'; const hh = Math.floor(h); const mm = Math.round((h - hh) * 60); return hh > 0 ? `${hh}h ${mm}m` : `${mm}m`; };
const GROUP_LABEL: Record<UpgradeGroup, string> = { main: 'Main stats - set the difficulty', bonus: 'Combat bonuses', storage: 'Storage & production', extra: 'Guild perks (not defensive)' };
const COLOR_MODES: { id: ColorMode; label: string }[] = [
  { id: 'ownership', label: 'Ownership' }, { id: 'defence', label: 'Defence' }, { id: 'treasury', label: 'Treasury' }, { id: 'generation', label: 'Generation' }, { id: 'hold', label: 'Hold time' }
];
const TIER_COLORS = ['#55ff55', '#9dff9d', '#ffff55', '#ffaa00', '#ff5555'];
const HOLD_BANDS = [
  { max: 1, color: '#34d399', label: '< 1h' }, { max: 24, color: '#a3e635', label: '< 1 day' },
  { max: 72, color: '#fbbf24', label: '< 3 days' }, { max: 168, color: '#fb923c', label: '< 1 week' },
  { max: Infinity, color: '#fb7185', label: '1 week+' }
];
function genBucket(t: Terr, res: Res): number { const v = t.production[res] || 0; if (v <= 0) return 0; if (res === 'emeralds') return v <= 9000 ? 1 : v <= 18000 ? 2 : 3; return v <= 3600 ? 1 : v <= 7200 ? 2 : 3; }
function holdHours(t: Terr): number | null { if (!t.acquired) return null; const ms = Date.now() - new Date(t.acquired).getTime(); return isFinite(ms) ? ms / 3600_000 : null; }
function modeColor(t: Terr, mode: ColorMode, genRes: Res, mine: string, accent: string): string {
  if (mode === 'ownership') return !t.guild ? '#64748b' : t.guild.toLowerCase() === mine ? accent : hueFor(t.guild);
  if (mode === 'defence') { const i = defIndex(t.defences); return i < 0 ? '#475569' : TIER_COLORS[i]; }
  if (mode === 'treasury') return t.guild ? TIER_COLORS[treasuryIndex(t.treasuryLabel)] : '#475569';
  if (mode === 'generation') { const b = genBucket(t, genRes); return b === 0 ? '#334155' : RES_META[genRes].color; }
  const h = holdHours(t); if (h === null) return '#475569'; return HOLD_BANDS.find(b => h < b.max)!.color;
}
const ownershipColor = (t: Terr, mine: string, accent: string) => !t.guild ? '#64748b' : t.guild.toLowerCase() === mine ? accent : hueFor(t.guild);
function iconListOf(tr: Terr): Res[] {
  const list: Res[] = [];
  const resKeys = (['ore', 'wood', 'fish', 'crops'] as Res[]).filter(r => (tr.production[r] || 0) > 0);
  if (tr.kind === 'city') { list.push('emeralds'); return list; }
  if (tr.kind === 'double') { const dbl = resKeys.find(r => (tr.production[r] || 0) >= 6000) || resKeys[0]; if (dbl) list.push(dbl, dbl); else list.push(...resKeys); return list; }
  list.push(...resKeys); return list;
}
const Slider = (p: { label: string; value: number; min: number; max: number; step?: number; suffix?: string; set: (v: number) => void; ticks?: number; hue?: string; icon?: any }) => {
  const n = () => Math.max(2, p.ticks ?? 5);
  return (
    <div class="flex flex-col gap-0.5">
      <div class="flex items-center gap-2">
        <span class="text-[11px] font-bold text-slate-400 w-[80px] shrink-0 flex items-center gap-1 truncate">{p.icon}{p.label}</span>
        <input type="range" class="war-range flex-1" min={p.min} max={p.max} step={p.step ?? 1} value={p.value} onInput={e => p.set(Number(e.currentTarget.value))} style={p.hue ? { '--thumb': p.hue } as any : {}} />
        <span class="text-[11px] font-mono font-bold text-white w-12 text-right shrink-0">{p.value}{p.suffix || ''}</span>
      </div>
      <div class="flex justify-between pl-[88px] pr-[52px]">
        <For each={Array.from({ length: n() }, (_, i) => i)}>{i => (<span class="flex flex-col items-center gap-0.5"><span class="w-px h-1 bg-[#334155]" /><span class="text-[8px] font-mono text-slate-600">{Math.round(p.min + (p.max - p.min) * (i / (n() - 1)))}</span></span>)}</For>
      </div>
    </div>
  );
};
const hoursToPos = (h: number) => Math.round(Math.sqrt(clamp(h, 0, 24) / 24) * 100);
const posToHours = (pos: number) => Math.round(Math.pow(clamp(pos, 0, 100) / 100, 2) * 24 * 2) / 2;
const HoursSlider = (p: { label: string; hours: number; set: (h: number) => void; hue: string; icon?: any }) => (
  <div class="flex flex-col gap-1">
    <div class="flex items-center gap-2">
      <span class="text-[11px] font-bold text-slate-400 w-[80px] shrink-0 flex items-center gap-1 truncate">{p.icon}{p.label}</span>
      <input type="range" class="war-range flex-1" min={0} max={100} step={1} value={hoursToPos(p.hours)} onInput={e => p.set(posToHours(Number(e.currentTarget.value)))} style={{ '--thumb': p.hue } as any} />
      <span class="text-[11px] font-mono font-bold text-white w-14 text-right shrink-0">{p.hours === 0 ? 'off' : `${p.hours}h`}</span>
    </div>
    <div class="flex gap-1 pl-[88px]">
      <For each={[0, 2, 4, 8, 12, 24]}>{h => (<button onClick={() => p.set(h)} class="px-1.5 py-0.5 rounded border text-[8px] font-black" style={p.hours === h ? { 'border-color': `${p.hue}88`, color: '#fff', background: `${p.hue}22` } : { 'border-color': '#1e293b', color: '#64748b' }}>{h === 0 ? 'off' : h + 'h'}</button>)}</For>
    </div>
  </div>
);
const Toggle = (p: { on: boolean; set: (v: boolean) => void; label: string; icon: any; hue?: string; hint?: string }) => (
  <button onClick={() => p.set(!p.on)} title={p.hint} class="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg border text-left transition-colors"
    style={p.on ? { 'border-color': `${p.hue || '#38bdf8'}77`, background: `${p.hue || '#38bdf8'}18`, color: '#fff' } : { 'border-color': '#1e293b', background: '#020617', color: '#94a3b8' }}>
    <span class="shrink-0" style={{ color: p.on ? (p.hue || '#38bdf8') : '#64748b' }}>{p.icon}</span>
    <span class="flex-1 text-[11px] font-bold truncate">{p.label}</span>
    <span class="shrink-0">{p.on ? <Eye size={13} /> : <EyeOff size={13} />}</span>
  </button>
);
const ResLine = (p: { t: Terr; r: Res; bar?: boolean }) => (
  <div class="flex items-center gap-2 text-[10px] font-mono">
    <span class="w-[76px] shrink-0 flex items-center gap-1 font-black uppercase" style={{ color: RES_META[p.r].color }}><ResIcon res={p.r} size={12} />{RES_META[p.r].label}</span>
    <span class="text-slate-200 font-bold shrink-0">{fmtShort(p.t.live[p.r]?.generation ?? (p.t.production[p.r] || 0))}/h</span>
    <Show when={p.bar && (p.t.live[p.r]?.limit ?? 0) > 0}>
      <div class="flex-1 h-1 rounded-full bg-[#111827] overflow-hidden border border-[#1f2937]"><div class="h-full" style={{ width: `${Math.min(100, (p.t.live[p.r]!.stored / (p.t.live[p.r]!.limit || 1)) * 100)}%`, background: RES_META[p.r].color }} /></div>
      <span class="text-slate-400 shrink-0">{fmtShort(p.t.live[p.r]!.stored)}/{fmtShort(p.t.live[p.r]!.limit)}</span>
    </Show>
  </div>
);

// ---------------------------------------------------------------------------
// STORAGE HISTORY CHART
// ---------------------------------------------------------------------------
function HistoryChart(p: { points: () => HistPoint[]; resSet: () => Res[]; name: () => string | null; tall?: boolean }) {
  const W = 640, H = p.tall ? 300 : 220, PL = 52, PR = 14, PT = 26, PB = 26;
  const data = createMemo(() => {
    const pts = p.points() || [];
    const series = p.resSet().map(r => ({ res: r, key: HIST_RES_KEY[r], limKey: (r === 'emeralds' ? 'limE' : 'limR') as keyof HistPoint, vals: pts.map(x => ({ t: x.t, v: Number(x[HIST_RES_KEY[r]]) || 0 })) }));
    return { pts, series };
  });
  const geom = createMemo(() => {
    const { pts, series } = data();
    if (!pts.length || !series.length) return null;
    let t0 = pts[0].t, t1 = pts[pts.length - 1].t;
    if (t1 - t0 < 60_000) { t0 -= 1800_000; t1 += 1800_000; }
    let vmax = 1;
    for (const s of series) { for (const v of s.vals) vmax = Math.max(vmax, v.v); vmax = Math.max(vmax, Number(pts[pts.length - 1][s.limKey]) || 0); }
    vmax *= 1.12;
    const step = niceStep(vmax / 4);
    const yTop = Math.ceil(vmax / step) * step;
    const X = (t: number) => PL + (t - t0) / (t1 - t0) * (W - PL - PR);
    const Y = (v: number) => H - PB - (v / yTop) * (H - PT - PB);
    const yTicks: { v: number; y: number }[] = []; for (let v = 0; v <= yTop; v += step) yTicks.push({ v, y: Y(v) });
    const hourLines: number[] = []; const hs = 3600_000; let ht = Math.ceil(t0 / hs) * hs; while (ht <= t1) { hourLines.push(ht); ht += hs; }
    const segs: { g: string; h: boolean; a: number; b: number }[] = [];
    for (let i = 0; i < pts.length; i++) {
      const g = pts[i].g || ''; const h = !!pts[i].h;
      const last = segs[segs.length - 1];
      if (last && last.g === g && last.h === h) last.b = pts[i].t; else segs.push({ g, h, a: pts[i].t, b: pts[i].t });
    }
    const edits: number[] = [];
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i];
      if (a.limE !== b.limE || a.limR !== b.limR) { edits.push(b.t); continue; }
      for (const s of series) { const av = Number(a[s.key]) || 0, bv = Number(b[s.key]) || 0; if (av > 0 && Math.abs(bv - av) > av * 0.6 && (b.t - a.t) < 20 * 60_000) { edits.push(b.t); break; } }
    }
    const trends = series.map(s => {
      const vals = s.vals; if (vals.length < 4) return null;
      const lin = (arr: { t: number; v: number }[]) => { const n = arr.length; const mt = arr.reduce((a, x) => a + x.t, 0) / n; const mv = arr.reduce((a, x) => a + x.v, 0) / n; let num = 0, den = 0; for (const x of arr) { num += (x.t - mt) * (x.v - mv); den += (x.t - mt) ** 2; } const slope = den > 0 ? num / den : 0; return { slope, at: (t: number) => mv + slope * (t - mt) }; };
      let bestSplit = -1, bestErr = Infinity;
      const errOf = (arr: { t: number; v: number }[]) => { const L = lin(arr); return arr.reduce((a, x) => a + (x.v - L.at(x.t)) ** 2, 0); };
      for (let k = 2; k < vals.length - 2; k++) { const e = errOf(vals.slice(0, k)) + errOf(vals.slice(k)); if (e < bestErr) { bestErr = e; bestSplit = k; } }
      const whole = errOf(vals);
      if (bestSplit > 0 && bestErr < whole * 0.6) {
        const A = lin(vals.slice(0, bestSplit)), B = lin(vals.slice(bestSplit));
        return { split: vals[bestSplit].t, a: A, b: B, two: true };
      }
      const L = lin(vals); return { split: -1, a: L, b: L, two: false };
    });
    return { pts, series, X, Y, yTicks, hourLines, segs, edits, trends, t0, t1, yTop };
  });
  const timeLabel = (t: number) => new Date(t).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  return (
    <Show when={geom()} fallback={<div class="rounded-lg border border-dashed border-[#334155] bg-[#020617] p-4 text-center"><Activity size={20} class="mx-auto text-slate-600 mb-1.5" /><p class="text-[12px] font-bold text-slate-400">No samples for {p.name() || 'this territory'} yet</p><p class="text-[11px] text-slate-500 mt-1">Every map refresh records live stored amounts. Leave auto-refresh on and the graph fills in.</p></div>}>
      {g => (
        <div class="flex flex-col gap-1.5">
          <svg viewBox={`0 0 ${W} ${H}`} class="w-full rounded-lg border border-[#1e293b] bg-[#020617]" style={{ 'max-height': (p.tall ? 320 : 240) + 'px' }}>
            <For each={g().segs}>{s => (
              <>
                <rect x={g().X(s.a)} y={4} width={Math.max(1, g().X(s.b) - g().X(s.a))} height={12} fill={s.g ? hueFor(s.g) : '#334155'} opacity={0.55} />
                <Show when={g().X(s.b) - g().X(s.a) > 34}><text x={(g().X(s.a) + g().X(s.b)) / 2} y={13} text-anchor="middle" font-size="8" fill="#fff" font-family="ui-monospace, monospace">{s.h ? '★' : ''}{s.g ? `[${s.g.slice(0, 4)}]` : '—'}</text></Show>
              </>
            )}</For>
            <For each={g().yTicks}>{t => (<><line x1={PL} y1={t.y} x2={W - PR} y2={t.y} stroke="#1e293b" stroke-width="1" /><text x={PL - 6} y={t.y + 3} text-anchor="end" font-size="9" fill="#94a3b8" font-family="ui-monospace, monospace">{fmtShort(t.v)}</text></>)}</For>
            <For each={g().hourLines}>{t => (<line x1={g().X(t)} y1={PT} x2={g().X(t)} y2={H - PB} stroke="#243044" stroke-width="1" />)}</For>
            <For each={g().edits}>{t => (<><line x1={g().X(t)} y1={PT} x2={g().X(t)} y2={H - PB} stroke="#fb7185" stroke-width="1.2" stroke-dasharray="4 3" /><text x={g().X(t)} y={PT - 2} text-anchor="middle" font-size="7" fill="#fb7185" font-family="ui-monospace, monospace">{timeLabel(t)}</text></>)}</For>
            <For each={g().series}>{(s, si) => (
              <>
                <path d={`M ${g().X(s.vals[0].t)} ${g().Y(s.vals[0].v)} ` + s.vals.map(v => `L ${g().X(v.t)} ${g().Y(v.v)}`).join(' ') + ` L ${g().X(s.vals[s.vals.length - 1].t)} ${H - PB} L ${g().X(s.vals[0].t)} ${H - PB} Z`} fill={RES_META[s.res].color} opacity={0.10} />
                <path d={`M ${g().X(s.vals[0].t)} ${g().Y(s.vals[0].v)} ` + s.vals.map(v => `L ${g().X(v.t)} ${g().Y(v.v)}`).join(' ')} fill="none" stroke={RES_META[s.res].color} stroke-width="1.8" />
                <For each={s.vals}>{(v, i) => (<circle cx={g().X(v.t)} cy={g().Y(v.v)} r={i() === s.vals.length - 1 ? 3.4 : 2} fill={RES_META[s.res].color} stroke="#0b1120" stroke-width="1" />)}</For>
                <line x1={PL} y1={g().Y(Number(g().pts[g().pts.length - 1][s.limKey]) || 0)} x2={W - PR} y2={g().Y(Number(g().pts[g().pts.length - 1][s.limKey]) || 0)} stroke={RES_META[s.res].color} stroke-width="1" stroke-dasharray="5 4" opacity={0.7} />
                <Show when={g().trends[si()]}>{tr => (
                  <>
                    <line x1={g().X(g().t0)} y1={g().Y(clamp(tr().a.at(g().t0), 0, g().yTop))} x2={g().X(tr().two ? tr().split : g().t1)} y2={g().Y(clamp(tr().a.at(tr().two ? tr().split : g().t1), 0, g().yTop))} stroke="#fbbf24" stroke-width="1.3" stroke-dasharray="6 4" />
                    <Show when={tr().two}><line x1={g().X(tr().split)} y1={g().Y(clamp(tr().b.at(tr().split), 0, g().yTop))} x2={g().X(g().t1)} y2={g().Y(clamp(tr().b.at(g().t1), 0, g().yTop))} stroke="#fbbf24" stroke-width="1.3" stroke-dasharray="6 4" /></Show>
                  </>
                )}</Show>
              </>
            )}</For>
            <text x={PL} y={H - 8} font-size="9" fill="#94a3b8" font-family="ui-monospace, monospace">{timeLabel(g().t0)}</text>
            <text x={W - PR} y={H - 8} text-anchor="end" font-size="9" fill="#94a3b8" font-family="ui-monospace, monospace">{timeLabel(g().t1)}</text>
          </svg>
          <div class="flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] font-semibold">
            <For each={g().series}>{s => (<span class="flex items-center gap-1.5 text-slate-400"><span class="w-2 h-2 rounded-full" style={{ background: RES_META[s.res].color }} />{RES_META[s.res].label}</span>)}</For>
            <span class="flex items-center gap-1.5 text-slate-400"><span class="w-4 h-0.5" style={{ 'border-top': '1px dashed #fbbf24' }} />trend</span>
            <span class="flex items-center gap-1.5 text-slate-400"><span class="w-4 h-0.5" style={{ 'border-top': '1px dashed #fb7185' }} />suspected edit</span>
            <span class="text-slate-600 font-mono ml-auto">{g().pts.length} samples / 48h</span>
          </div>
        </div>
      )}
    </Show>
  );
}
function MetaHqChart(p: { history: () => HistMap }) {
  const W = 640, H = 150, PL = 52, PR = 14, PT = 12, PB = 22;
  const series = createMemo(() => {
    const byGuild = new Map<string, Map<number, number>>();
    for (const pts of Object.values(p.history())) {
      for (const pt of pts) {
        if (!pt.h || !pt.g) continue;
        const m = byGuild.get(pt.g) || new Map<number, number>();
        m.set(pt.t, (m.get(pt.t) || 0) + pt.e);
        byGuild.set(pt.g, m);
      }
    }
    const out: { guild: string; pts: { t: number; v: number }[] }[] = [];
    for (const [g, m] of byGuild) {
      const pts = Array.from(m.entries()).map(([t, v]) => ({ t, v })).sort((a, b) => a.t - b.t);
      if (pts.length >= 2) out.push({ guild: g, pts });
    }
    return out.sort((a, b) => b.pts.length - a.pts.length).slice(0, 6);
  });
  const geom = createMemo(() => {
    const all = series().flatMap(s => s.pts);
    if (!all.length) return null;
    const t0 = Math.min(...all.map(x => x.t)), t1 = Math.max(...all.map(x => x.t));
    const vmax = Math.max(1, ...all.map(x => x.v)) * 1.12;
    const X = (t: number) => PL + (t1 === t0 ? 0.5 : (t - t0) / (t1 - t0)) * (W - PL - PR);
    const Y = (v: number) => H - PB - (v / vmax) * (H - PT - PB);
    return { X, Y, t0, t1, vmax };
  });
  return (
    <Show when={geom()} fallback={<p class="text-[11px] text-slate-500">No HQ samples recorded yet - the meta graph appears once territories flagged as HQ have history.</p>}>
      {g => (
        <div class="flex flex-col gap-1">
          <svg viewBox={`0 0 ${W} ${H}`} class="w-full rounded-lg border border-[#1e293b] bg-[#020617]" style={{ 'max-height': '170px' }}>
            <For each={[0, 0.5, 1]}>{f => (<><line x1={PL} y1={g().Y(g().vmax * f)} x2={W - PR} y2={g().Y(g().vmax * f)} stroke="#1e293b" stroke-width="1" /><text x={PL - 6} y={g().Y(g().vmax * f) + 3} text-anchor="end" font-size="9" fill="#94a3b8" font-family="ui-monospace, monospace">{fmtShort(g().vmax * f)}</text></>)}</For>
            <For each={series()}>{s => (
              <path d={`M ${g().X(s.pts[0].t)} ${g().Y(s.pts[0].v)} ` + s.pts.map(v => `L ${g().X(v.t)} ${g().Y(v.v)}`).join(' ')} fill="none" stroke={hueFor(s.guild)} stroke-width="1.6" />
            )}</For>
          </svg>
          <div class="flex flex-wrap gap-x-3 gap-y-1 text-[10px] font-semibold">
            <For each={series()}>{s => (<span class="flex items-center gap-1.5 text-slate-400"><span class="w-2 h-2 rounded-full" style={{ background: hueFor(s.guild) }} />{s.guild}</span>)}</For>
            <span class="text-slate-600 ml-auto">emeralds stored in the HQ, per guild</span>
          </div>
        </div>
      )}
    </Show>
  );
}

// ---------------------------------------------------------------------------
// TERRITORY MAP
// ---------------------------------------------------------------------------
function WarMapView(props: {
  P: () => string; all: () => Map<string, Terr>; plan: () => WarPlan; view: () => PlanView;
  setView: (p: Partial<PlanView>) => void; ownedSet: () => Set<string>; guildName: () => string;
  selected: () => string | null; onSelect: (n: string) => void; onToggleOwn: (n: string) => void;
  onSetHq: (n: string) => void; onEdit: (n: string) => void; onSetWeight: (n: string, w: number) => void;
  loading: () => boolean; loadedAt: () => string | null; loadErr: () => string | null; onReload: () => void;
  onImportGuild: (name?: string) => void; fitGuildReq: () => number; fitPlanReq: () => number;
  focusReq: () => { name: string; n: number } | null; onNewPlanSel: (names: string[]) => void; onAddSel: (names: string[]) => void;
  zoneMap: () => Map<string, string>;
  history?: JSX.Element;
}) {
  const [scale, setScale] = createSignal(0.1);
  const [offset, setOffset] = createSignal({ x: 0, y: 0 });
  const [size, setSize] = createSignal({ w: 900, h: 600 });
  const [tilesV, setTilesV] = createSignal(0);
  const [iconsV, setIconsV] = createSignal(0);
  const [hover, setHover] = createSignal<{ x: number; y: number; name: string } | null>(null);
  const [cursor, setCursor] = createSignal<{ x: number; z: number; region: string } | null>(null);
  const [focusGuild, setFocusGuild] = createSignal<string | null>(null);
  const [query, setQuery] = createSignal('');
  const [importName, setImportName] = createSignal('');
  const [popTick, setPopTick] = createSignal(0);
  const [popBusy, setPopBusy] = createSignal(false);
  const [ownSort, setOwnSort] = createSignal<'terr' | 'name' | 'online'>('terr');
  let hostEl!: HTMLDivElement; let cv!: HTMLCanvasElement;
  const baseCv = document.createElement('canvas');
  let baseKey = ''; let dirty = true; let raf = 0;
  let dragging = false, moved = 0, lx = 0, ly = 0;
  let popCancelled = false; const popCtrls: AbortController[] = [];
  const mark = () => { dirty = true; };
  const mine = () => props.guildName().toLowerCase();
  const v = () => props.view();
  const selSet = createMemo(() => new Set(mapSel()));
  const proj = (r: RegionDef, x: number, z: number) => ({ x: (x + r.dx) * scale() + offset().x, y: (z + r.dz) * scale() + offset().y });
  const fitBounds = (b: Rect | null) => { if (!b) return; const { w, h } = size(); const bw = b.x2 - b.x1 + 1, bh = b.z2 - b.z1 + 1; const s = clamp(Math.min(w / bw, h / bh) * 0.9, 0.02, 8); setScale(s); setOffset({ x: (w - bw * s) / 2 - b.x1 * s, y: (h - bh * s) / 2 - b.z1 * s }); mark(); };
  const fitView = () => fitBounds(MAP_BOUNDS);
  const centerOn = (x: number, z: number, target?: number) => { const r = regionAt(x, z) || REGIONS[0]; const s = target ?? Math.max(scale(), 1.4); const { w, h } = size(); setScale(s); setOffset({ x: w / 2 - (x + r.dx) * s, y: h / 2 - (z + r.dz) * s }); mark(); };
  const zoomAt = (f: number, cx?: number, cy?: number) => { const { w, h } = size(); const mx = cx ?? w / 2, my = cy ?? h / 2; const cur = scale(); const next = clamp(cur * f, 0.02, 14); if (next === cur) return; const k = next / cur; setScale(next); setOffset(o => ({ x: mx - (mx - o.x) * k, y: my - (my - o.y) * k })); mark(); };
  const centerTerr = (t: Terr, target?: number) => { if (!t.rect) return; centerOn((t.rect.x1 + t.rect.x2) / 2, (t.rect.z1 + t.rect.z2) / 2, target); };
  const boundsOfNames = (names: Iterable<string>): Rect | null => {
    const rects: Rect[] = [];
    for (const n of names) { const t = props.all().get(n); if (!t?.rect) continue; const r = regionAt((t.rect.x1 + t.rect.x2) / 2, (t.rect.z1 + t.rect.z2) / 2); if (!r) continue; rects.push({ x1: t.rect.x1 + r.dx, z1: t.rect.z1 + r.dz, x2: t.rect.x2 + r.dx, z2: t.rect.z2 + r.dz }); }
    if (!rects.length) return null;
    return { x1: Math.min(...rects.map(r => r.x1)), z1: Math.min(...rects.map(r => r.z1)), x2: Math.max(...rects.map(r => r.x2)), z2: Math.max(...rects.map(r => r.z2)) };
  };
  const fitGuild = (guild: string) => { const names = Array.from(props.all().values()).filter(t => t.guild === guild).map(t => t.name); const b = boundsOfNames(names); if (b) fitBounds(b); else showToast(`${guild || 'That guild'} holds no territories in the live list.`, 'info'); };
  const fitMine = () => { const g = props.guildName(); if (!g) { showToast('No guild on this profile - type a guild name in the Import box.', 'info'); return; } fitGuild(g); };
  const fitPlan = () => { const b = boundsOfNames(props.ownedSet()); if (b) fitBounds(b); else showToast('Add territories to the plan first.', 'info'); };
  const s2w = (sx: number, sy: number) => { const lxx = (sx - offset().x) / scale(); const lzz = (sy - offset().y) / scale(); for (const r of REGIONS) { if (r.id === 'main') continue; if (inRect(layoutRect(r), lxx, lzz)) return { x: lxx - r.dx, z: lzz - r.dz, region: r.label }; } for (const r of REGIONS) { if (r.id !== 'main') continue; if (inRect(layoutRect(r), lxx, lzz)) return { x: lxx - r.dx, z: lzz - r.dz, region: r.label }; } return { x: lxx, z: lzz, region: 'outside' }; };
  const visible = (t: Terr) => !v().onlyPlanned || props.ownedSet().has(t.name);
  const paintBase = (dpr: number, w: number, h: number) => {
    const s = scale(), o = offset();
    const key = [s.toFixed(5), o.x.toFixed(2), o.y.toFixed(2), w, h, dpr, tilesV()].join('|');
    if (key === baseKey) return; baseKey = key;
    if (baseCv.width !== Math.round(w * dpr) || baseCv.height !== Math.round(h * dpr)) { baseCv.width = Math.round(w * dpr); baseCv.height = Math.round(h * dpr); }
    const g = baseCv.getContext('2d'); if (!g) return;
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.fillStyle = '#0b0f18'; g.fillRect(0, 0, w, h);
    g.imageSmoothingEnabled = s < 1; g.imageSmoothingQuality = 'high';
    for (const r of REGIONS) for (const t of r.tiles) { const x = (t.rect.x1 + r.dx) * s + o.x, y = (t.rect.z1 + r.dz) * s + o.y; const tw = (t.rect.x2 - t.rect.x1 + 1) * s, th = (t.rect.z2 - t.rect.z1 + 1) * s; if (x > w || y > h || x + tw < 0 || y + th < 0) continue; const img = tileImgs[t.file]; if (img) g.drawImage(img, x, y, tw, th); }
    g.font = '800 11px ui-sans-serif, system-ui'; g.textAlign = 'left'; g.textBaseline = 'top';
    for (const r of REGIONS) { const b = layoutRect(r); const x = b.x1 * s + o.x, y = b.z1 * s + o.y; const rw = (b.x2 - b.x1 + 1) * s, rh = (b.z2 - b.z1 + 1) * s; if (x > w || y > h || x + rw < 0 || y + rh < 0) continue; const loaded = r.tiles.every(t => tileImgs[t.file]); g.save(); g.setLineDash(loaded ? [] : [7, 6]); g.strokeStyle = `${r.hue}${loaded ? '66' : '99'}`; g.lineWidth = 1.5; g.strokeRect(x + .5, y + .5, rw - 1, rh - 1); g.restore(); if (rw > 90) { const label = loaded ? r.label : `${r.label} - loading`; const tw = g.measureText(label).width; g.fillStyle = 'rgba(6,10,18,.85)'; g.fillRect(x + 6, y + 6, tw + 12, 19); g.fillStyle = r.hue; g.fillText(label, x + 12, y + 11); } }
  };
  const wrapLabel = (g: CanvasRenderingContext2D, label: string, maxW: number): string[] => {
    if (g.measureText(label).width <= maxW) return [label];
    const words = label.split(' '); if (words.length < 2) return [label.slice(0, Math.max(4, Math.floor(maxW / 6))) + '…'];
    let bestSplit = 1, bestDiff = Infinity;
    for (let i = 1; i < words.length; i++) { const a = words.slice(0, i).join(' '), b = words.slice(i).join(' '); const d = Math.abs(g.measureText(a).width - g.measureText(b).width); if (d < bestDiff) { bestDiff = d; bestSplit = i; } }
    const clip = (s: string) => g.measureText(s).width <= maxW ? s : s.slice(0, Math.max(4, Math.floor(maxW / 6))) + '…';
    return [clip(words.slice(0, bestSplit).join(' ')), clip(words.slice(bestSplit).join(' '))];
  };
  const draw = (t: number) => {
    raf = requestAnimationFrame(draw);
    if (!cv || !cv.isConnected) return;
    const { w, h } = size(); if (w < 8 || h < 8) return;
    const pulsing = !!props.selected();
    if (!dirty && !pulsing) return; dirty = false;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); cv.style.width = w + 'px'; cv.style.height = h + 'px'; baseKey = ''; }
    const ctx = cv.getContext('2d'); if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, w, h);
    paintBase(dpr, w, h); ctx.imageSmoothingEnabled = true; ctx.drawImage(baseCv, 0, 0, w, h);
    const s = scale(); const pulse = 0.5 + 0.5 * Math.sin(t / 700);
    const alphaBase = clamp(v().fill / 100, 0, 0.9); const fg = focusGuild(); const mode = v().colorMode; const picked = selSet();
    const list = Array.from(props.all().values()).filter(visible);
    if (v().showZones) {
      const groups = new Map<string, Rect[]>();
      for (const tr of list) { if (!tr.rect) continue; const r = regionAt((tr.rect.x1 + tr.rect.x2) / 2, (tr.rect.z1 + tr.rect.z2) / 2); if (!r) continue; const z = props.zoneMap().get(tr.name) || 'Unplaced'; const b = { x1: tr.rect.x1 + r.dx, z1: tr.rect.z1 + r.dz, x2: tr.rect.x2 + r.dx, z2: tr.rect.z2 + r.dz }; if (!groups.has(z)) groups.set(z, []); groups.get(z)!.push(b); }
      ctx.save(); ctx.setLineDash([6, 5]); ctx.lineWidth = 1.2; ctx.font = '800 10px ui-sans-serif, system-ui'; ctx.textAlign = 'left'; ctx.textBaseline = 'top';
      for (const [z, rects] of groups) { const b = { x1: Math.min(...rects.map(r => r.x1)) - 6, z1: Math.min(...rects.map(r => r.z1)) - 6, x2: Math.max(...rects.map(r => r.x2)) + 6, z2: Math.max(...rects.map(r => r.z2)) + 6 }; const x = b.x1 * s + offset().x, y = b.z1 * s + offset().y, rw = (b.x2 - b.x1) * s, rh = (b.z2 - b.z1) * s; if (rw < 30 || rh < 20) continue; ctx.strokeStyle = 'rgba(148,163,184,.35)'; ctx.strokeRect(x, y, rw, rh); ctx.fillStyle = 'rgba(148,163,184,.7)'; ctx.fillText(z, x + 3, y + 2); }
      ctx.restore();
    }
    {
      const seen = new Set<string>();
      for (const a of list) {
        if (!a.rect) continue; const ra = regionAt((a.rect.x1 + a.rect.x2) / 2, (a.rect.z1 + a.rect.z2) / 2); if (!ra) continue; const ca = proj(ra, (a.rect.x1 + a.rect.x2) / 2, (a.rect.z1 + a.rect.z2) / 2);
        for (const ln of a.links) { const b = props.all().get(ln); if (!b || !b.rect || !visible(b)) continue; const pair = [a.name, ln].sort().join('|'); if (seen.has(pair)) continue; seen.add(pair); const rb = regionAt((b.rect.x1 + b.rect.x2) / 2, (b.rect.z1 + b.rect.z2) / 2); if (!rb) continue; const cb = proj(rb, (b.rect.x1 + b.rect.x2) / 2, (b.rect.z1 + b.rect.z2) / 2); const same = a.guild && a.guild === b.guild; const col = same ? (a.guild.toLowerCase() === mine() ? props.P() : hueFor(a.guild)) : 'rgba(222,238,255,0.88)'; ctx.strokeStyle = 'rgba(6,10,18,.62)'; ctx.lineWidth = same ? 5 : 3.4; ctx.beginPath(); ctx.moveTo(ca.x, ca.y); ctx.lineTo(cb.x, cb.y); ctx.stroke(); ctx.strokeStyle = col; ctx.lineWidth = same ? 2.4 : 1.7; ctx.beginPath(); ctx.moveTo(ca.x, ca.y); ctx.lineTo(cb.x, cb.y); ctx.stroke(); }
      }
      ctx.lineWidth = 1;
    }
    ctx.font = '600 10px ui-sans-serif, system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    iconsV();
    for (const tr of list) {
      if (!tr.rect) continue;
      const reg = regionAt((tr.rect.x1 + tr.rect.x2) / 2, (tr.rect.z1 + tr.rect.z2) / 2); if (!reg) continue;
      const a = proj(reg, tr.rect.x1, tr.rect.z1); const b = proj(reg, tr.rect.x2 + 1, tr.rect.z2 + 1);
      const rw = b.x - a.x, rh = b.y - a.y; if (a.x > w || a.y > h || b.x < 0 || b.y < 0) continue;
      const isMine = !!mine() && tr.guild.toLowerCase() === mine();
      const fillHue = modeColor(tr, mode, v().genRes, mine(), props.P());
      const borderHue = ownershipColor(tr, mine(), props.P());
      const isPicked = picked.has(tr.name);
      let alpha = isMine && mode === 'ownership' ? Math.min(0.85, alphaBase + 0.22) : alphaBase;
      if (fg !== null && tr.guild !== fg) alpha *= 0.18;
      if (isPicked) alpha = Math.min(0.9, alpha + 0.2);
      const sel = props.selected() === tr.name; const planned = props.ownedSet().has(tr.name);
      ctx.globalAlpha = alpha; ctx.fillStyle = fillHue; ctx.fillRect(a.x, a.y, rw, rh); ctx.globalAlpha = 1;
      ctx.strokeStyle = sel ? '#ffffff' : borderHue; ctx.lineWidth = sel ? 3 : isMine ? 2.5 : 1.8;
      if (planned && !sel) { ctx.save(); ctx.setLineDash([5, 4]); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; ctx.strokeRect(a.x + .5, a.y + .5, Math.max(1, rw - 1), Math.max(1, rh - 1)); ctx.restore(); }
      else ctx.strokeRect(a.x + .5, a.y + .5, Math.max(1, rw - 1), Math.max(1, rh - 1));
      ctx.lineWidth = 1;
      if (sel) { ctx.save(); ctx.strokeStyle = '#ffffff'; ctx.globalAlpha = 0.35 + 0.3 * pulse; ctx.lineWidth = 2; const pad = 3 + pulse * 4; ctx.strokeRect(a.x - pad, a.y - pad, rw + pad * 2, rh + pad * 2); ctx.restore(); ctx.globalAlpha = 1; }
      if (isPicked) { ctx.save(); ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 2.5; ctx.strokeRect(a.x + 1.5, a.y + 1.5, Math.max(1, rw - 3), Math.max(1, rh - 3)); if (rw > 16 && rh > 16) { const bx = a.x + 8, by = a.y + 8; ctx.beginPath(); ctx.arc(bx, by, 6.5, 0, Math.PI * 2); ctx.fillStyle = '#fbbf24'; ctx.fill(); ctx.strokeStyle = 'rgba(6,10,18,.9)'; ctx.lineWidth = 1.5; ctx.stroke(); ctx.fillStyle = '#06101f'; ctx.font = '900 9px ui-sans-serif, system-ui'; ctx.fillText('✓', bx, by + .5); ctx.font = '600 10px ui-sans-serif, system-ui'; } ctx.restore(); }
      // ---- resource row layout (bottom-LEFT), measured before the name ----
      const icons = iconListOf(tr);
      let iconRowH = 0;
      let iconRows: Res[][] = [];
      let iconSizeI = 0;
      let iconStartX = 0;
      let iconY0 = 0;
      if (icons.length && rw >= 22 && rh >= 16) {
        const gap = 2;
        let sizeI = clamp(v().iconSize, 12, 30);
        if (v().scaleIcons) sizeI = clamp(sizeI * clamp(s / 0.6, 0.5, 2.4), 8, 40);
        sizeI = Math.min(sizeI, Math.floor(rh * 0.5)); sizeI = Math.max(8, sizeI);
        const perRow = Math.max(1, Math.floor((rw - 8 + gap) / (sizeI + gap)));
        for (let i = 0; i < icons.length; i += perRow) iconRows.push(icons.slice(i, i + perRow));
        iconRowH = iconRows.length * (sizeI + gap);
        iconSizeI = sizeI;
        iconStartX = a.x + 4;
        iconY0 = a.y + rh - iconRowH + sizeI / 2;
      }
      // ---- name plate FIRST so badges can never be hidden by it ----
      if (rw > 50 && rh > 22) {
        const maxW = rw - 8; const lines = wrapLabel(ctx, tr.name, maxW); const lh = 12; const bh = lines.length * lh + 4;
        const byy = a.y + rh / 2 - bh / 2 - iconRowH / 2;
        let tw = 0; for (const l of lines) tw = Math.max(tw, ctx.measureText(l).width);
        ctx.fillStyle = 'rgba(4,8,16,.74)'; ctx.fillRect(a.x + rw / 2 - tw / 2 - 4, byy, tw + 8, bh);
        ctx.fillStyle = isMine ? '#ffffff' : '#dbe4f2';
        lines.forEach((l, i) => ctx.fillText(l, a.x + rw / 2, byy + lh / 2 + 2 + i * lh));
      }
      // ---- resource sprites, bottom-LEFT, wrapped rows ----
      if (iconRows.length) {
        const gap = 2;
        let iy = iconY0;
        for (const row of iconRows) {
          const total = row.length * iconSizeI + (row.length - 1) * gap;
          ctx.fillStyle = 'rgba(4,8,16,.62)'; ctx.fillRect(iconStartX - 2, iy - iconSizeI / 2 - 2, total + 4, iconSizeI + 4);
          let ix = iconStartX + iconSizeI / 2;
          for (const r of row) { const img = resImgs[r]; if (img) { ctx.imageSmoothingEnabled = false; ctx.drawImage(img, ix - iconSizeI / 2, iy - iconSizeI / 2, iconSizeI, iconSizeI); ctx.imageSmoothingEnabled = true; } else { ctx.fillStyle = RES_META[r].color; ctx.fillRect(ix - iconSizeI / 2, iy - iconSizeI / 2, iconSizeI, iconSizeI); } ix += iconSizeI + gap; }
          iy += iconSizeI + gap;
        }
      }
      // ---- HQ badge AFTER the name so the name can never cover it ----
      if (tr.isHq && rw > 18 && rh > 16) {
        const hw = Math.min(40, rw - 6), hh = 14; const hx = a.x + rw / 2 - hw / 2, hy = a.y + 3;
        ctx.fillStyle = 'rgba(6,10,18,.9)'; ctx.fillRect(hx, hy, hw, hh);
        ctx.strokeStyle = isMine ? '#ffffff' : '#ffaa00'; ctx.lineWidth = 1.4; ctx.strokeRect(hx, hy, hw, hh); ctx.lineWidth = 1;
        ctx.fillStyle = isMine ? '#ffffff' : '#ffaa00'; ctx.font = '900 9px ui-sans-serif, system-ui'; ctx.fillText('♛ HQ', a.x + rw / 2, hy + hh / 2 + .5); ctx.font = '600 10px ui-sans-serif, system-ui';
      }
      // ---- importance badge LAST (topmost), number only ----
      const wgt = props.plan().weight[tr.name] ?? (tr.name === props.plan().hq ? 7 : 1);
      if (rw > 20 && rh > 16) {
        const label = String(wgt);
        ctx.font = '900 8px ui-monospace, monospace';
        const tw2 = ctx.measureText(label).width;
        const bw2 = tw2 + 6, bh2 = 11;
        const bx = a.x + rw - bw2 - 3, by = a.y + rh - bh2 - 3;
        ctx.fillStyle = 'rgba(6,10,18,.92)'; ctx.fillRect(bx, by, bw2, bh2);
        ctx.strokeStyle = props.P(); ctx.lineWidth = 1; ctx.strokeRect(bx + .5, by + .5, bw2 - 1, bh2 - 1);
        ctx.fillStyle = '#ffffff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(label, bx + bw2 / 2, by + bh2 / 2 + .5);
        ctx.font = '600 10px ui-sans-serif, system-ui'; ctx.lineWidth = 1;
      }
    }
    const hv = hover();
    if (hv) { const tr = props.all().get(hv.name); if (tr?.rect) { const reg = regionAt((tr.rect.x1 + tr.rect.x2) / 2, (tr.rect.z1 + tr.rect.z2) / 2); if (reg) { const a = proj(reg, tr.rect.x1, tr.rect.z1); const b = proj(reg, tr.rect.x2 + 1, tr.rect.z2 + 1); ctx.strokeStyle = 'rgba(255,255,255,.75)'; ctx.lineWidth = 1.5; ctx.strokeRect(a.x - 1.5, a.y - 1.5, b.x - a.x + 3, b.y - a.y + 3); ctx.lineWidth = 1; } } }
    const raw = 110 / s; const nice = [50, 100, 200, 250, 512, 1000, 2000].reduce((a, b) => Math.abs(b - raw) < Math.abs(a - raw) ? b : a, 50); const px = nice * s; const bx = 14, by = h - 20;
    ctx.strokeStyle = 'rgba(232,236,244,.85)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(bx, by - 5); ctx.lineTo(bx, by); ctx.lineTo(bx + px, by); ctx.lineTo(bx + px, by - 5); ctx.stroke(); ctx.lineWidth = 1;
    ctx.fillStyle = 'rgba(232,236,244,.9)'; ctx.font = '700 10px ui-monospace, monospace'; ctx.textAlign = 'left'; ctx.textBaseline = 'bottom'; ctx.fillText(`${nice} blocks`, bx, by - 7);
  };
  const hitTest = (sx: number, sy: number): Terr | null => { const list = Array.from(props.all().values()).filter(visible); for (let i = list.length - 1; i >= 0; i--) { const tr = list[i]; if (!tr.rect) continue; const reg = regionAt((tr.rect.x1 + tr.rect.x2) / 2, (tr.rect.z1 + tr.rect.z2) / 2); if (!reg) continue; const a = proj(reg, tr.rect.x1, tr.rect.z1); const b = proj(reg, tr.rect.x2 + 1, tr.rect.z2 + 1); if (sx >= a.x && sx <= b.x && sy >= a.y && sy <= b.y) return tr; } return null; };
  const local = (e: PointerEvent | MouseEvent | WheelEvent) => { const r = cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  const onDown = (e: PointerEvent) => { if (e.button !== 0) return; cv.setPointerCapture(e.pointerId); dragging = true; moved = 0; const p = local(e); lx = p.x; ly = p.y; cv.style.cursor = 'grabbing'; };
  const onMove = (e: PointerEvent) => { const p = local(e); const wp = s2w(p.x, p.y); setCursor({ x: Math.round(wp.x), z: Math.round(wp.z), region: wp.region }); if (dragging) { const dx = p.x - lx, dy = p.y - ly; moved += Math.abs(dx) + Math.abs(dy); lx = p.x; ly = p.y; setOffset(o => ({ x: o.x + dx, y: o.y + dy })); setHover(null); mark(); return; } const hit = hitTest(p.x, p.y); cv.style.cursor = hit ? 'pointer' : (selectMode() ? 'crosshair' : 'grab'); setHover(hit ? { x: p.x, y: p.y, name: hit.name } : null); mark(); };
  const onUp = (e: PointerEvent) => { try { cv.releasePointerCapture(e.pointerId); } catch {} cv.style.cursor = 'grab'; if (!dragging) return; dragging = false; if (moved > 5) return; const p = local(e); const hit = hitTest(p.x, p.y); if (hit) { if (selectMode() || e.shiftKey) toggleMapSel(hit.name); props.onSelect(hit.name); } mark(); };
  const onWheel = (e: WheelEvent) => { e.preventDefault(); const p = local(e); zoomAt(Math.exp(-e.deltaY * 0.0016), p.x, p.y); };
  const onDbl = (e: MouseEvent) => { const p = local(e); const hit = hitTest(p.x, p.y); if (hit) props.onEdit(hit.name); else zoomAt(1.8, p.x, p.y); };
  const onCtx = (e: MouseEvent) => { e.preventDefault(); const p = local(e); const hit = hitTest(p.x, p.y); if (hit) { props.onSelect(hit.name); props.onEdit(hit.name); } };
  const onKey = (e: KeyboardEvent) => { const step = 60; if (e.key === '+' || e.key === '=') { e.preventDefault(); zoomAt(1.25); } else if (e.key === '-' || e.key === '_') { e.preventDefault(); zoomAt(0.8); } else if (e.key === '0') { e.preventDefault(); fitView(); } else if (e.key === 'Escape') { clearMapSel(); mark(); } else if (e.key === 'ArrowLeft') { e.preventDefault(); setOffset(o => ({ ...o, x: o.x + step })); mark(); } else if (e.key === 'ArrowRight') { e.preventDefault(); setOffset(o => ({ ...o, x: o.x - step })); mark(); } else if (e.key === 'ArrowUp') { e.preventDefault(); setOffset(o => ({ ...o, y: o.y + step })); mark(); } else if (e.key === 'ArrowDown') { e.preventDefault(); setOffset(o => ({ ...o, y: o.y - step })); mark(); } };
  createEffect(() => { scale(); offset(); size(); tilesV(); iconsV(); v().fill; v().colorMode; v().genRes; v().iconSize; v().scaleIcons; v().showZones; v().onlyPlanned; props.all(); props.selected(); props.ownedSet(); props.guildName(); props.plan(); focusGuild(); hover(); mapSel(); selectMode(); mark(); });
  createEffect(() => { const n = props.fitGuildReq(); if (n > 0) untrack(fitMine); });
  createEffect(() => { const n = props.fitPlanReq(); if (n > 0) untrack(fitPlan); });
  createEffect(() => { const f = props.focusReq(); if (f) untrack(() => { const t = props.all().get(f.name); if (t) centerTerr(t, 1.9); }); });
  const guilds = createMemo(() => {
    const m = new Map<string, { name: string; prefix: string; count: number; hue: string; hq: string | null }>();
    for (const t of props.all().values()) { const key = t.guild || ''; const cur = m.get(key) || { name: key, prefix: t.prefix, count: 0, hue: ownershipColor(t, mine(), props.P()), hq: null }; cur.count++; if (t.isHq) cur.hq = t.name; if (t.prefix) cur.prefix = t.prefix; m.set(key, cur); }
    const arr = Array.from(m.values());
    const s = ownSort();
    arr.sort((a, b) => { const am = a.name.toLowerCase() === mine() ? 0 : 1, bm = b.name.toLowerCase() === mine() ? 0 : 1; if (am !== bm) return am - bm; if (s === 'name') return a.name.localeCompare(b.name); if (s === 'online') return (popCache.get(b.name.toLowerCase())?.online ?? -1) - (popCache.get(a.name.toLowerCase())?.online ?? -1) || b.count - a.count; return b.count - a.count || a.name.localeCompare(b.name); });
    return arr;
  });
  const popOf = (name: string): string => { popTick(); const c = popCache.get(name.toLowerCase()); if (!c) return '…'; return c.online === null ? '—' : String(c.online); };
  const runPopQueue = async (force = false) => {
    if (popBusy()) return;
    const targets = guilds().filter(g => g.name).map(g => g.name).filter(n => force || !popCache.has(n.toLowerCase()) || Date.now() - popCache.get(n.toLowerCase())!.at > POP_TTL);
    if (!targets.length) return;
    setPopBusy(true); const queue = [...targets];
    const readOne = async (name: string): Promise<number | null> => {
      try {
        const ipc = (window as any).wynnApi?.fetchGuild;
        if (typeof ipc === 'function') {
          const r = await ipc(name);
          if (r?.success && r.data) {
            const online = Number(r.data.data?.online ?? r.data.online);
            return Number.isFinite(online) ? online : 0;
          }
          if (r?.success === false) return null;
        }
      } catch {}
      try {
        const ctrl = new AbortController(); popCtrls.push(ctrl);
        const timer = setTimeout(() => ctrl.abort(), 12000);
        const res = await fetch(`${API}/guild/${encodeURIComponent(name)}`, { signal: ctrl.signal, headers: { Accept: 'application/json' } });
        clearTimeout(timer);
        if (res.ok) { const j = await res.json(); const online = Number(j?.online); return Number.isFinite(online) ? online : 0; }
        return null;
      } catch { return null; }
    };
    const worker = async () => {
      while (queue.length && !popCancelled) {
        const name = queue.shift()!;
        const online = await readOne(name);
        if (popCancelled) return;
        popCache.set(name.toLowerCase(), { online, at: Date.now() });
        setPopTick(x => x + 1);
        await new Promise(r => setTimeout(r, 120));
      }
    };
    await Promise.all([worker(), worker()]);
    if (!popCancelled) setPopBusy(false);
  };
  createEffect(() => { if (v().pops && props.all().size > 0) runPopQueue(); });
  onMount(() => {
    popCancelled = false;
    const bump = () => setTilesV(x => x + 1);
    tileSubs.add(bump); ensureTiles(); ensureResIcons(() => setIconsV(x => x + 1)); bump();
    const measure = () => { if (hostEl) setSize({ w: hostEl.clientWidth, h: hostEl.clientHeight }); mark(); };
    measure();
    fitView();
    const ro = new ResizeObserver(measure); if (hostEl) ro.observe(hostEl);
    cv?.addEventListener('wheel', onWheel, { passive: false });
    raf = requestAnimationFrame(draw);
    if (props.all().size === 0 && !props.loading()) props.onReload();
    onCleanup(() => { popCancelled = true; for (const c of popCtrls) { try { c.abort(); } catch {} } tileSubs.delete(bump); cancelAnimationFrame(raf); ro.disconnect(); cv?.removeEventListener('wheel', onWheel); });
  });
  const enemyCount = createMemo(() => guilds().filter(g => g.name && g.name.toLowerCase() !== mine()).length);
  const results = createMemo(() => { const q = query().trim().toLowerCase(); if (!q) return { terrs: [] as Terr[], guilds: [] as { name: string; prefix: string; count: number }[] }; const terrs = Array.from(props.all().values()).filter(t => t.name.toLowerCase().includes(q) || t.guild.toLowerCase().includes(q) || t.prefix.toLowerCase().includes(q)).slice(0, 6); const gs = guilds().filter(g => g.name && (g.name.toLowerCase().includes(q) || g.prefix.toLowerCase().includes(q))).slice(0, 4); return { terrs, guilds: gs }; });
  const sel = createMemo(() => { const n = props.selected(); return n ? props.all().get(n) || null : null; });
  const hoverTerr = createMemo(() => hover() ? props.all().get(hover()!.name) || null : null);
  const focusInfo = createMemo(() => {
    const g = focusGuild();
    if (g === null || g === '') return null;
    const owned = Array.from(props.all().values()).filter(t => t.guild === g);
    if (!owned.length) return null;
    const hq = owned.find(t => t.isHq)?.name || null;
    const zm = new Map(owned.map(t => [t.name, zoneOf(t)]));
    const pl: WarPlan = { ...emptyPlan(), hq, owned: owned.map(t => t.name) };
    const eco = economy(pl, props.all(), zm);
    const stored = zeroBag(); const limits = zeroBag();
    for (const t of owned) for (const r of RESOURCES) { stored[r] += t.live[r]?.stored ?? 0; limits[r] = Math.max(limits[r], t.live[r]?.limit ?? 0); }
    return { name: g, owned, hq, eco, stored, limits };
  });
  const legend = createMemo(() => {
    const mode = v().colorMode;
    const extra = (selectMode() || mapSel().length > 0) ? [{ color: '#fbbf24', label: 'Selected' }] : [];
    if (mode === 'defence' || mode === 'treasury') return [...TREASURY_TIERS.map((t, i) => ({ color: TIER_COLORS[i], label: t.label })), ...extra];
    if (mode === 'generation') return [{ color: '#334155', label: 'none' }, { color: RES_META[v().genRes].color, label: RES_META[v().genRes].label }, ...extra];
    if (mode === 'hold') return [...HOLD_BANDS.map(b => ({ color: b.color, label: b.label })), ...extra];
    return [{ color: props.P(), label: 'Your guild' }, { color: '#94a3b8', label: 'Other guilds' }, { color: '#64748b', label: 'Unclaimed' }, ...extra];
  });
  const seg = (on: boolean) => on ? { 'border-color': `${props.P()}88`, background: `${props.P()}1f`, color: '#fff' } : { 'border-color': '#1e293b', background: '#020617', color: '#94a3b8' };
  const toolBtn = 'flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-[10px] font-black uppercase tracking-widest transition-all hover:brightness-110';
  return (
    <div class="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
      <div class="xl:col-span-8 flex flex-col gap-2 min-w-0">
        <div class="flex flex-wrap items-center gap-1.5 rounded-xl border border-[#1e293b] bg-[#0f172a]/70 px-2 py-2">
          <div class="relative flex-1 min-w-[190px]">
            <Search size={13} class="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-500" />
            <input type="text" placeholder="Search territories, guilds or tags…" value={query()} onInput={e => setQuery(e.currentTarget.value)} class="w-full bg-[#020617] border border-[#334155] rounded-lg pl-8 pr-2 py-1.5 text-[12px] font-bold text-white outline-none focus:border-slate-400" />
            <Show when={results().terrs.length > 0 || results().guilds.length > 0}>
              <div class="absolute top-full left-0 right-0 mt-1 rounded-lg border border-[#334155] bg-[#0f172a] overflow-hidden z-30 shadow-2xl max-h-[300px] overflow-y-auto war-scroll">
                <For each={results().guilds}>{g => (<button onClick={() => { setFocusGuild(g.name); fitGuild(g.name); setQuery(''); }} class="w-full flex items-center gap-2 px-2.5 py-2 text-left hover:bg-white/5 border-b border-[#1e293b]"><Users size={12} style={{ color: hueFor(g.name) }} /><span class="min-w-0 flex-1"><span class="block text-[12px] font-bold text-white truncate">[{g.prefix}] {g.name}</span><span class="block text-[9px] font-semibold text-slate-500">Guild · {g.count} territories · {popOf(g.name)} online</span></span><Locate size={12} class="text-slate-500" /></button>)}</For>
                <For each={results().terrs}>{t => (<button onClick={() => { props.onSelect(t.name); centerTerr(t, 1.9); setQuery(''); }} class="w-full flex items-center gap-2 px-2.5 py-2 text-left hover:bg-white/5 border-b border-[#1e293b] last:border-0"><span class="w-1.5 h-1.5 rounded-full shrink-0" style={{ background: hueFor(t.guild) }} /><span class="min-w-0 flex-1"><span class="block text-[12px] font-bold text-white truncate">{t.name}{t.isHq ? ' ♛' : ''}</span><span class="block text-[9px] font-semibold text-slate-500 truncate">{t.guild ? `[${t.prefix}] ${t.guild}` : 'Unclaimed'}</span></span><Locate size={12} class="text-slate-500" /></button>)}</For>
              </div>
            </Show>
          </div>
          <div class="flex items-center gap-1.5 flex-wrap">
            <button onClick={() => zoomAt(1.3)} class="p-1.5 rounded-lg border border-[#334155] bg-[#020617] text-slate-300 hover:text-white" title="Zoom in (+)"><ZoomIn size={14} /></button>
            <button onClick={() => zoomAt(0.77)} class="p-1.5 rounded-lg border border-[#334155] bg-[#020617] text-slate-300 hover:text-white" title="Zoom out (-)"><ZoomOut size={14} /></button>
            <button onClick={fitView} class={`${toolBtn} border-[#334155] bg-[#020617] text-slate-200`} title="Fit the whole map (0)"><Maximize2 size={13} /> Fit map</button>
            <button onClick={fitMine} class={toolBtn} style={{ background: props.P(), color: '#06101f', 'border-color': props.P() }} title="Fit your guild's land"><Crosshair size={13} /> My guild</button>
            <button onClick={fitPlan} class={`${toolBtn} border-emerald-500/50 bg-emerald-500/15 text-emerald-200`} title="Fit the plan"><Shield size={13} /> My plan</button>
            <button onClick={() => setSelectMode(!selectMode())} class={toolBtn} style={selectMode() ? { background: '#fbbf24', color: '#06101f', 'border-color': '#fbbf24' } : { 'border-color': '#fbbf2455', background: 'rgba(245,158,11,.10)', color: '#fcd34d' }} title="Multi-select (Shift+click also works)"><Check size={13} /> Select</button>
          </div>
          <span class="text-[10px] font-mono font-bold px-2 py-1.5 rounded-lg border border-[#22d3ee44] bg-[#22d3ee12] text-[#22d3ee]">Zoom {Math.round(scale() * 100)}%</span>
        </div>
        <Show when={selectMode() || mapSel().length > 0}>
          <div class="flex flex-wrap items-center gap-2 rounded-xl border px-3 py-2" style={{ 'border-color': '#fbbf2455', background: 'rgba(245,158,11,.08)' }}>
            <span class="flex items-center gap-1.5 text-[11px] font-black text-amber-300 uppercase tracking-widest shrink-0"><Check size={13} /> {mapSel().length} selected</span>
            <Show when={mapSel().length >= 2} fallback={<span class="text-[11px] text-amber-200/80 font-semibold flex-1 min-w-[180px] leading-snug">Click territories to add · Shift+click anytime · Esc clears.</span>}>
              <span class="text-[11px] text-amber-100/85 font-semibold truncate flex-1 min-w-[140px]" title={mapSel().join(', ')}>{mapSel().slice(0, 3).join(' · ')}{mapSel().length > 3 ? ` +${mapSel().length - 3} more` : ''}</span>
              <div class="flex items-center gap-1.5 flex-wrap ml-auto">
                <button onClick={() => props.onNewPlanSel([...mapSel()])} class="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-widest hover:brightness-110" style={{ background: props.P(), color: '#06101f' }}><Plus size={12} /> New plan</button>
                <button onClick={() => props.onAddSel([...mapSel()])} class="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-emerald-500/50 bg-emerald-500/15 text-[10px] font-black uppercase tracking-widest text-emerald-200 hover:bg-emerald-500/30"><Check size={12} /> Add to plan</button>
              </div>
            </Show>
            <button onClick={clearMapSel} class="shrink-0 p-1.5 rounded-lg text-amber-300/80 hover:text-white" title="Clear (Esc)"><X size={13} /></button>
          </div>
        </Show>
        <div ref={hostEl} class="relative rounded-2xl border border-[#2a3244] overflow-hidden bg-[#0b0f18]" style={{ height: 'clamp(420px, 72vh, 780px)' }}>
          <canvas ref={cv} tabIndex={0} class="block w-full h-full outline-none touch-none" style={{ cursor: 'grab' }} onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerLeave={() => { setHover(null); setCursor(null); }} onDblClick={onDbl} onContextMenu={onCtx} onKeyDown={onKey} />
          <Show when={props.loading() && props.all().size === 0}><div class="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-[#0b0f18]"><RefreshCw size={26} class="animate-spin" style={{ color: props.P() }} /><span class="text-[12px] font-bold uppercase tracking-widest text-slate-400">Loading live territories…</span></div></Show>
          <Show when={hoverTerr()}>{t => (<div class="absolute pointer-events-none rounded-lg border px-2.5 py-2 shadow-2xl max-w-[260px] z-20" style={{ left: clamp(hover()!.x + 14, 8, Math.max(8, size().w - 268)) + 'px', top: clamp(hover()!.y + 14, 8, Math.max(8, size().h - 160)) + 'px', background: 'rgba(11,15,24,.95)', 'border-color': `${hueFor(t().guild)}66` }}><div class="text-[12px] font-black truncate" style={{ color: hueFor(t().guild) }}>{t().name}{t().isHq ? ' ♛' : ''}</div><div class="text-[10px] font-semibold text-slate-300">{t().guild ? `[${t().prefix}] ${t().guild}` : 'Unclaimed'}</div><div class="text-[10px] font-semibold text-slate-400">Treasury {t().treasuryLabel || '?'} · Defence {t().defences || '?'}</div><div class="text-[10px] font-semibold text-slate-400">{KIND_META[t().kind].label} · {t().links.length} links{props.ownedSet().has(t().name) ? ' · in plan' : ''}{selSet().has(t().name) ? ' · selected' : ''}</div><div class="text-[10px] font-semibold text-slate-400">Importance {props.plan().weight[t().name] ?? (t().name === props.plan().hq ? 7 : 1)} <span class="text-slate-600">(the number badge bottom-right)</span></div><Show when={holdHours(t()) !== null}><div class="text-[10px] font-semibold text-slate-500">held {fmtHeld(holdHours(t()))}</div></Show><div class="text-[9px] text-slate-600 mt-0.5">double-click / right-click → edit tower</div></div>)}</Show>
          <div class="absolute bottom-2.5 right-2.5 flex items-center gap-1.5 rounded-lg border border-[#2a3244] px-2.5 py-1.5" style={{ background: 'rgba(11,15,24,.9)' }}><MapPin size={11} style={{ color: props.P() }} /><span class="text-[10px] font-mono font-bold text-slate-200">{cursor() ? `X ${cursor()!.x}  Z ${cursor()!.z}` : 'move over the map'}</span><Show when={cursor()}><span class="text-[9px] font-black uppercase tracking-wider pl-1.5 border-l border-[#2a3244] text-slate-500">{cursor()!.region}</span></Show></div>
          <div class="absolute top-2.5 left-2.5 flex items-center gap-1.5 rounded-lg border border-[#34d39944] px-2.5 py-1.5" style={{ background: 'rgba(11,15,24,.9)' }}><span class="w-1.5 h-1.5 rounded-full" style={{ background: props.loadedAt() ? '#34d399' : '#64748b' }} /><span class="text-[9px] font-black uppercase tracking-widest text-[#34d399]">{props.all().size} territories · {guilds().length} guilds · {timeAgo(props.loadedAt())}{v().autoRefresh ? ' · auto 60s' : ''}</span></div>
        </div>
        <div class="flex flex-wrap items-center gap-x-4 gap-y-1.5 px-1 text-[10px] font-semibold text-slate-400">
          <span class="text-[9px] font-black uppercase tracking-widest text-slate-500 flex items-center gap-1"><Filter size={10} /> {COLOR_MODES.find(m => m.id === v().colorMode)?.label}</span>
          <For each={legend()}>{l => (<span class="flex items-center gap-1.5"><span class="w-3 h-3 rounded-sm border border-black/40" style={{ background: l.color }} /> {l.label}</span>)}</For>
          <span class="flex items-center gap-1.5"><span class="w-3 h-3 rounded-sm border border-dashed border-white" /> In plan</span>
          <span class="flex items-center gap-1.5"><span class="text-[#ffaa00]">♛</span> HQ</span>
          <span class="flex items-center gap-1.5"><span class="px-1 rounded-sm border text-[8px] font-black font-mono" style={{ 'border-color': `${props.P()}88`, color: '#fff', background: 'rgba(6,10,18,.85)' }}>5</span> Importance (1-7)</span>
          <span class="ml-auto font-mono">{enemyCount()} other guilds live</span>
        </div>
        {/* Storage history lives directly under the map - no dead gap beside the sidebar. */}
        {props.history}
      </div>
      <div class="xl:col-span-4 flex flex-col gap-3 min-w-0">
        <div class="rounded-2xl border border-[#1e293b] bg-[#0f172a]/70 p-3 flex flex-col gap-2.5">
          <button onClick={props.onReload} disabled={props.loading()} class="w-full flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg text-[11px] font-black uppercase tracking-widest hover:brightness-110 disabled:opacity-60" style={{ background: props.P(), color: '#06101f' }}><RefreshCw size={14} class={props.loading() ? 'animate-spin' : ''} />{props.loading() ? 'Loading…' : 'Refresh live territories'}</button>
          <Show when={props.loadErr()}><div class="rounded-lg border border-rose-500/40 bg-rose-500/10 p-2.5 flex items-start gap-2"><AlertTriangle size={13} class="text-rose-400 shrink-0 mt-0.5" /><p class="text-[11px] text-rose-200 leading-relaxed flex-1">{props.loadErr()}</p></div></Show>
          <div class="flex flex-col gap-1.5 pt-1 border-t border-[#1e293b]">
            <span class="text-[9px] font-black uppercase tracking-[0.18em] text-slate-500">Import a guild into the plan</span>
            <div class="flex gap-1.5">
              <input type="text" placeholder={props.guildName() || 'Guild name (full, not tag)'} value={importName()} onInput={e => setImportName(e.currentTarget.value)} onKeyDown={e => { if (e.key === 'Enter') { props.onImportGuild(importName().trim() || undefined); setImportName(''); } }} class="flex-1 min-w-0 bg-[#020617] border border-[#334155] rounded-lg px-2.5 py-1.5 text-[11px] font-bold text-white outline-none focus:border-slate-400" />
              <button onClick={() => { props.onImportGuild(importName().trim() || undefined); setImportName(''); }} class="shrink-0 flex items-center gap-1 px-3 rounded-lg border border-emerald-500/40 bg-emerald-500/10 text-[10px] font-black uppercase tracking-widest text-emerald-300 hover:bg-emerald-500/25"><Plus size={11} /> Import</button>
            </div>
          </div>
        </div>
        {/* Selected territory card - ABOVE Map controls. */}
        <Show when={sel()} fallback={<div class="rounded-2xl border border-dashed border-[#334155] bg-[#020617]/60 p-4 text-center"><MapPin size={22} class="mx-auto text-slate-600 mb-2" /><p class="text-[12px] font-black text-slate-300 uppercase tracking-widest">Click a territory</p><p class="text-[11px] text-slate-500 mt-1 leading-relaxed">Drag to pan, wheel to zoom. Double-click or right-click a tile to edit its tower.</p></div>}>
          {t => (
            <div class="rounded-2xl border p-3 flex flex-col gap-2" style={{ 'border-color': `${hueFor(t().guild)}66`, background: 'linear-gradient(160deg, rgba(15,23,42,.85), rgba(6,10,22,.95))' }}>
              <div class="flex items-start justify-between gap-2">
                <div class="min-w-0"><span class="text-[14px] font-black text-white block truncate">{t().name}{t().isHq ? ' ♛' : ''}</span><span class="text-[10px] font-black uppercase tracking-wider" style={{ color: hueFor(t().guild) }}>{t().guild ? `[${t().prefix}] ${t().guild}` : 'Unclaimed'}</span></div>
                <span class="shrink-0 text-[8px] font-black uppercase tracking-widest px-1.5 py-0.5 rounded border" style={{ color: KIND_META[t().kind].hue, 'border-color': `${KIND_META[t().kind].hue}55`, background: `${KIND_META[t().kind].hue}12` }}>{KIND_META[t().kind].label}</span>
              </div>
              <div class="flex flex-wrap gap-1.5 text-[9px] font-black uppercase tracking-wider">
                <span class="px-1.5 py-0.5 rounded border border-[#334155] text-slate-300">Treasury {t().treasuryLabel || '?'}</span>
                <span class="px-1.5 py-0.5 rounded border border-[#22d3ee44] text-[#22d3ee]">Defence {t().defences || '?'}</span>
                <span class="px-1.5 py-0.5 rounded border border-[#334155] text-slate-300">{t().links.length} links</span>
                <Show when={holdHours(t()) !== null}><span class="px-1.5 py-0.5 rounded border border-[#34d39944] text-[#34d399]">held {fmtHeld(holdHours(t()))}</span></Show>
              </div>
              <div class="flex flex-col gap-1"><For each={RESOURCES}>{r => (<Show when={(t().production[r] || 0) > 0 || t().live[r]?.generation}><ResLine t={t()} r={r} bar /></Show>)}</For></div>
              <Show when={t().guild && t().guild.toLowerCase() !== mine()}>
                {(() => { const l = lootOf(t()); return (
                  <div class="rounded-lg border border-amber-500/30 bg-amber-500/8 p-2 text-[10px] text-amber-200 leading-snug">
                    <strong>Capture loot {l.live ? '(live stored)' : '≈'}:</strong> {fmt(l.emeralds)} emeralds
                    <Show when={l.ore > 0}> · {fmt(l.ore)} ore</Show><Show when={l.wood > 0}> · {fmt(l.wood)} wood</Show>
                    <Show when={l.fish > 0}> · {fmt(l.fish)} fish</Show><Show when={l.crops > 0}> · {fmt(l.crops)} crops</Show>
                  </div>); })()}
              </Show>
              <div class="flex items-center gap-2">
                <span class="text-[9px] font-black uppercase tracking-widest text-slate-400">Importance</span>
                <div class="flex gap-1"><For each={[1, 2, 3, 4, 5, 6, 7]}>{n => (<button onClick={() => props.onSetWeight(t().name, n)} class="w-6 h-6 rounded-md border text-[9px] font-black" style={seg((props.plan().weight[t().name] ?? 1) === n)}>{n}</button>)}</For></div>
              </div>
              <div class="grid grid-cols-2 gap-1.5 pt-1">
                <button onClick={() => props.onToggleOwn(t().name)} class="flex items-center justify-center gap-1.5 px-2 py-2 rounded-lg border text-[10px] font-black uppercase tracking-widest" style={props.ownedSet().has(t().name) ? { 'border-color': '#fb718566', background: '#fb718514', color: '#fb7185' } : { 'border-color': '#34d39966', background: '#34d39914', color: '#34d399' }}>{props.ownedSet().has(t().name) ? <><X size={12} /> Remove from plan</> : <><Plus size={12} /> Add to plan</>}</button>
                <button onClick={() => toggleMapSel(t().name)} class="flex items-center justify-center gap-1.5 px-2 py-2 rounded-lg border text-[10px] font-black uppercase tracking-widest" style={selSet().has(t().name) ? { 'border-color': '#fbbf2488', background: '#fbbf2418', color: '#fbbf24' } : { 'border-color': '#fbbf2440', background: '#020617', color: '#94a3b8' }}><Check size={12} /> {selSet().has(t().name) ? 'Selected' : 'Select'}</button>
                <button onClick={() => props.onSetHq(t().name)} class="flex items-center justify-center gap-1.5 px-2 py-2 rounded-lg border text-[10px] font-black uppercase tracking-widest" style={props.plan().hq === t().name ? { 'border-color': '#ffaa0066', background: '#ffaa0014', color: '#ffaa00' } : { 'border-color': '#334155', background: '#020617', color: '#94a3b8' }}><Crown size={12} /> {props.plan().hq === t().name ? 'HQ (locked)' : 'Set HQ'}</button>
                <button onClick={() => props.onEdit(t().name)} class="flex items-center justify-center gap-1.5 px-2 py-2 rounded-lg text-[10px] font-black uppercase tracking-widest" style={{ background: props.P(), color: '#06101f' }}><Shield size={12} /> Edit tower</button>
              </div>
            </div>
          )}
        </Show>
        <div class="rounded-2xl border border-[#1e293b] bg-[#0f172a]/70 p-3 flex flex-col gap-2.5">
          <span class="text-[9px] font-black uppercase tracking-[0.18em] text-slate-500 flex items-center gap-1.5"><Gauge size={11} /> Map controls</span>
          <div class="flex flex-col gap-1">
            <span class="text-[10px] font-bold text-slate-400">Colour territories by</span>
            <div class="grid grid-cols-2 gap-1"><For each={COLOR_MODES}>{m => (<button onClick={() => props.setView({ colorMode: m.id })} class="px-2 py-1.5 rounded-md border text-[9px] font-black uppercase tracking-wider" style={seg(v().colorMode === m.id)}>{m.label}</button>)}</For></div>
            <Show when={v().colorMode === 'generation'}><div class="flex flex-wrap gap-1 mt-1"><For each={RESOURCES}>{r => (<button onClick={() => props.setView({ genRes: r })} class="flex items-center gap-1 px-2 py-1 rounded-md border text-[9px] font-black uppercase tracking-wider" style={v().genRes === r ? { 'border-color': `${RES_META[r].color}88`, background: `${RES_META[r].color}1f`, color: '#fff' } : { 'border-color': '#1e293b', background: '#020617', color: '#94a3b8' }}><ResIcon res={r} size={12} />{RES_META[r].label}</button>)}</For></div></Show>
          </div>
          <Slider label="Zoom" value={Math.round(scale() * 100)} min={2} max={600} suffix="%" set={x => zoomAt((x / 100) / scale())} ticks={4} />
          <Slider label="Territory fill" value={v().fill} min={0} max={90} suffix="%" set={x => props.setView({ fill: x })} ticks={4} />
          <Slider label="Icon size" value={v().iconSize} min={12} max={30} set={x => props.setView({ iconSize: x })} ticks={4} />
          <Toggle on={v().scaleIcons} set={x => props.setView({ scaleIcons: x })} label="Scale icons with zoom" icon={<ZoomIn size={13} />} hue="#38bdf8" />
          <Toggle on={v().showZones} set={x => props.setView({ showZones: x })} label="Show area divisions" icon={<Layers size={13} />} hue="#a3e635" />
          <Toggle on={v().autoRefresh} set={x => props.setView({ autoRefresh: x })} label="Auto-refresh every 60s" icon={<Activity size={13} />} hue="#34d399" hint="Also records storage history on every tab." />
          <Toggle on={v().onlyPlanned} set={x => props.setView({ onlyPlanned: x })} label="Only my planned land" icon={<Shield size={13} />} />
          <Toggle on={selectMode()} set={setSelectMode} label="Multi-select mode" icon={<Check size={13} />} hue="#fbbf24" />
          <p class="text-[9px] text-slate-600 leading-snug">Emerald icon only on cities · double-resource tiles show two icons · borders always show ownership · fill shows the active filter · the number badge bottom-right is importance.</p>
        </div>
        <Show when={focusInfo()}>
          {info => (
            <div class="rounded-2xl border p-3 flex flex-col gap-2" style={{ 'border-color': `${hueFor(info().name)}66`, background: '#020617' }}>
              <div class="flex items-center justify-between gap-2">
                <span class="text-[12px] font-black text-white truncate flex items-center gap-1.5"><Users size={13} style={{ color: hueFor(info().name) }} /> {info().name}</span>
                <button onClick={() => setFocusGuild(null)} class="p-1 rounded text-slate-500 hover:text-white"><X size={13} /></button>
              </div>
              <div class="flex flex-wrap gap-1.5 text-[9px] font-black uppercase tracking-wider">
                <span class="px-1.5 py-0.5 rounded border border-[#334155] text-slate-300">{info().owned.length} territories</span>
                <span class="px-1.5 py-0.5 rounded border border-[#38bdf844] text-[#38bdf8]">{popOf(info().name)} online</span>
                <Show when={info().hq}><span class="px-1.5 py-0.5 rounded border border-[#ffaa0044] text-[#ffaa00]">HQ {info().hq}</span></Show>
              </div>
              <span class="text-[9px] font-black uppercase tracking-[0.16em] text-slate-500">Live economy (from the API)</span>
              <For each={RESOURCES}>{r => (
                <Show when={info().eco.income[r] > 0 || info().stored[r] > 0}>
                  <div class="flex items-center gap-2 text-[10px] font-mono">
                    <span class="w-[76px] shrink-0 flex items-center gap-1 font-black uppercase" style={{ color: RES_META[r].color }}><ResIcon res={r} size={12} />{RES_META[r].label}</span>
                    <span class="text-emerald-300 font-bold">+{fmtShort(info().eco.income[r])}/h</span>
                    <span class="text-slate-400 ml-auto">{fmtShort(info().stored[r])} stored</span>
                  </div>
                </Show>
              )}</For>
              <p class="text-[9px] text-slate-600 leading-snug">Income = live base production × their treasury bonus. Upgrade levels are not published by the API.</p>
              <button onClick={() => props.onImportGuild(info().name)} class="w-full flex items-center justify-center gap-1.5 px-2 py-2 rounded-lg border border-emerald-500/40 bg-emerald-500/10 text-[10px] font-black uppercase tracking-widest text-emerald-300 hover:bg-emerald-500/25"><Plus size={12} /> Import this guild into the plan</button>
            </div>
          )}
        </Show>
        <div class="rounded-2xl border border-[#1e293b] bg-[#0f172a]/70 p-3 flex flex-col gap-1.5">
          <div class="flex items-center justify-between gap-2 flex-wrap">
            <span class="text-[9px] font-black uppercase tracking-[0.18em] text-slate-500 flex items-center gap-1.5"><Users size={11} /> Live ownership</span>
            <div class="flex items-center gap-1.5">
              <select value={ownSort()} onChange={e => setOwnSort(e.currentTarget.value as any)} class="bg-[#020617] border border-[#334155] text-slate-300 rounded-md px-1.5 py-1 text-[9px] font-bold outline-none cursor-pointer">
                <option value="terr">Territories</option><option value="name">Tag / name</option><option value="online">Online</option>
              </select>
              <button onClick={() => props.setView({ pops: !v().pops })} class="p-1.5 rounded-md border text-[9px]" style={v().pops ? { 'border-color': '#38bdf866', color: '#38bdf8', background: '#38bdf814' } : { 'border-color': '#334155', color: '#64748b' }} title="Toggle online populations"><Users size={11} /></button>
              <button onClick={() => runPopQueue(true)} disabled={popBusy() || !v().pops} class="p-1.5 rounded-md border border-[#334155] text-slate-400 hover:text-white disabled:opacity-40" title="Refresh populations"><RefreshCw size={11} class={popBusy() ? 'animate-spin' : ''} /></button>
            </div>
          </div>
          <div class="flex flex-col gap-1 max-h-[300px] overflow-y-auto war-scroll pr-1">
            <For each={guilds()}>{g => (
              <button onClick={() => { if (!g.name) return; const next = focusGuild() === g.name ? null : g.name; setFocusGuild(next); if (next) fitGuild(g.name); }} class="flex items-center gap-2 rounded-lg border px-2 py-1.5 text-left transition-colors" style={focusGuild() === g.name ? { 'border-color': `${g.hue}88`, background: `${g.hue}14` } : { 'border-color': '#1e293b', background: '#020617' }}>
                <span class="w-2.5 h-2.5 rounded-sm shrink-0" style={{ background: g.hue }} />
                <span class="min-w-0 flex-1"><span class="block text-[11px] font-bold text-white truncate">{g.name ? `${g.prefix ? `[${g.prefix}] ` : ''}${g.name}` : 'Unclaimed'}{g.name.toLowerCase() === mine() ? ' (you)' : ''}</span><Show when={g.hq}><span class="block text-[8px] font-black uppercase tracking-wider text-slate-500 truncate">HQ {g.hq}</span></Show></span>
                <span class="shrink-0 text-right"><span class="block text-[10px] font-mono font-bold" style={{ color: g.hue }}>{g.count} terr</span><Show when={g.name && v().pops}><span class="block text-[9px] font-mono font-bold text-[#38bdf8]">{popOf(g.name)} online</span></Show></span>
              </button>
            )}</For>
          </div>
          <p class="text-[10px] text-slate-500 leading-relaxed">Click a guild to isolate & zoom and read its live economy. Counts are labelled: territories and players online.</p>
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// MAIN
// ---------------------------------------------------------------------------
type Tab = 'map' | 'planner' | 'economy' | 'attack' | 'auto' | 'plans' | 'reference' | 'kit';
type LedgerKey = 'name' | 'diff' | 'ehp' | 'dps' | 'score' | `${Res}:${'in' | 'up' | 'net'}`;
export default function WarPlanner(props: {
  primaryColor: string;
  currentPlayer: any;
  saveProfile: (updates: any) => Promise<void>;
  setActiveTab?: (tab: string) => void;
}) {
  const P = () => props.primaryColor || '#4f46e5';
  const flat = () => (props.currentPlayer?.theme?.style || 'flat') === 'flat';
  const [tab, setTab] = createSignal<Tab>('map');
  const [all, setAll] = createSignal<Map<string, Terr>>(new Map());
  const [loading, setLoading] = createSignal(false);
  const [loadErr, setLoadErr] = createSignal<string | null>(null);
  const [loadedAt, setLoadedAt] = createSignal<string | null>(null);
  const [query, setQuery] = createSignal('');
  const [onlyOwned, setOnlyOwned] = createSignal(false);
  const [selected, setSelected] = createSignal<string | null>(null);
  const [running, setRunning] = createSignal(false);
  const [result, setResult] = createSignal<AutoResult | null>(null);
  const [copied, setCopied] = createSignal(false);
  const [shareOpen, setShareOpen] = createSignal(false);
  const [shareCopied, setShareCopied] = createSignal(false);
  const [importOpen, setImportOpen] = createSignal(false);
  const [importText, setImportText] = createSignal('');
  const [undo, setUndo] = createSignal<{ label: string; plan: WarPlan; at: number } | null>(null);
  const [ledgerKey, setLedgerKey] = createSignal<LedgerKey>('score');
  const [ledgerDir, setLedgerDir] = createSignal<-1 | 1>(-1);
  const [attackKey, setAttackKey] = createSignal<'cost' | 'timer' | 'loot' | 'name'>('cost');
  const [histResSet, setHistResSet] = createSignal<Res[]>(['emeralds']);
  const [histSpan, setHistSpan] = createSignal<number>(24);
  const [histFull, setHistFull] = createSignal(false);
  const [histClearAsk, setHistClearAsk] = createSignal(false);
  const [histTerr, setHistTerr] = createSignal<string>('');
  const [showFormula, setShowFormula] = createSignal(false);
  const [fitGuildReq, setFitGuildReq] = createSignal(0);
  const [fitPlanReq, setFitPlanReq] = createSignal(0);
  const [focusReq, setFocusReq] = createSignal<{ name: string; n: number } | null>(null);
  const [pickerOpen, setPickerOpen] = createSignal(false);
  const [pickerQuery, setPickerQuery] = createSignal('');
  const [pickerKind, setPickerKind] = createSignal<'consumable' | 'all'>('consumable');
  const [pickerPicked, setPickerPicked] = createSignal<string[]>([]);
  const [planName, setPlanName] = createSignal('');
  const [plan, setPlan] = createSignal<WarPlan>(normalizePlan(props.currentPlayer?.warPlan));
  const [history, setHistory] = createSignal<HistMap>((props.currentPlayer?.warHistory as HistMap) || {});
  let saveTimer: any = null, histTimer: any = null, undoTimer: any = null;
  let profileId = props.currentPlayer?.id;
  let prevGuilds = new Map<string, string>();
  const persistNow = () => { try { props.saveProfile({ warPlan: clonePlan(plan()) }); } catch {} };
  const patch = (p: Partial<WarPlan>, now = false) => { setPlan(prev => ({ ...prev, ...p })); clearTimeout(saveTimer); if (now) persistNow(); else saveTimer = setTimeout(persistNow, 600); };
  const patchView = (p: Partial<PlanView>) => patch({ view: { ...plan().view, ...p } });
  const saveHistory = () => { clearTimeout(histTimer); histTimer = setTimeout(() => { try { props.saveProfile({ warHistory: history() }); } catch {} }, 1800); };
  const saveBuilds = (list: any[]) => { try { props.saveProfile({ builds: list }).catch(() => {}); } catch {} };
  const pushUndo = (label: string) => { clearTimeout(undoTimer); setUndo({ label, plan: clonePlan(plan()), at: Date.now() }); undoTimer = setTimeout(() => setUndo(null), 12000); };
  const doUndo = () => { const u = undo(); if (!u) return; clearTimeout(undoTimer); setPlan(u.plan); persistNow(); setUndo(null); setResult(null); showToast(`Undone: ${u.label}.`, 'success'); };
  createEffect(() => {
    const id = props.currentPlayer?.id; if (id === profileId) return; profileId = id;
    clearTimeout(saveTimer); clearTimeout(histTimer); clearTimeout(undoTimer);
    batch(() => { setPlan(normalizePlan(props.currentPlayer?.warPlan)); setHistory((props.currentPlayer?.warHistory as HistMap) || {}); setResult(null); setUndo(null); setSelected(null); setPickerOpen(false); setPickerPicked([]); setMapSel([]); setSelectMode(false); });
  });
  const guildName = createMemo(() => String(
    props.currentPlayer?.apiGuild?.data?.name || props.currentPlayer?.apiGuild?.name || props.currentPlayer?.apiPlayer?.main?.guild?.name || ''
  ));
  const ownedSet = createMemo(() => { const s = new Set(plan().owned || []); const hq = plan().hq; if (hq) s.add(hq); return s; });
  const zoneMap = createMemo(() => { const m = new Map<string, string>(); for (const t of all().values()) m.set(t.name, zoneOf(t)); return m; });
  const eco = createMemo(() => economy(plan(), all(), zoneMap()));
  const selStats = createMemo(() => { const n = selected(); return n && all().has(n) ? towerStats(n, plan(), all()) : null; });
  const selLevels = createMemo(() => (selected() ? plan().levels[selected()!] || {} : {}));
  const selZone = createMemo(() => (selected() ? zoneMap().get(selected()!) || 'Unplaced' : 'Unplaced'));
  const lockCount = createMemo(() => Object.values(plan().locks).reduce((a, l) => a + Object.keys(l).length, 0));
  const guildCount = createMemo(() => new Set(Array.from(all().values()).map(t => t.guild).filter(Boolean)).size);
  const notifyLoss = (map: Map<string, Terr>) => {
    const mine = guildName().toLowerCase();
    if (!plan().notifyLoss || !mine) { prevGuilds = new Map(Array.from(map.values()).map(t => [t.name, t.guild])); return; }
    const changes: string[] = [];
    for (const t of map.values()) {
      const prev = prevGuilds.get(t.name);
      if (prev === undefined || !prev) continue;
      if (prev.toLowerCase() !== mine) continue;
      if (t.guild.toLowerCase() === mine) continue;
      changes.push(t.name);
    }
    if (changes.length) {
      const msg = `Territory lost: ${changes.slice(0, 3).join(', ')}${changes.length > 3 ? ` +${changes.length - 3}` : ''}`;
      showToast(msg, 'error');
      try { if (typeof Notification !== 'undefined' && Notification.permission === 'granted') new Notification('Wynncraft Toolbox', { body: msg }); } catch {}
    }
    prevGuilds = new Map(Array.from(map.values()).map(t => [t.name, t.guild]));
  };
  const load = async (quiet = false) => {
    if (loading()) return;
    setLoading(true); setLoadErr(null);
    try {
      let raw: any = null;
      const ipc = (window.wynnApi as any)?.mapTerritories;
      if (typeof ipc === 'function') { const r = await ipc(); if (r?.success && r.data?.territories) raw = r.data.territories; }
      if (!raw) { const res = await fetch(`${API}/guild/list/territory`, { headers: { Accept: 'application/json' } }); if (!res.ok) throw new Error(`HTTP ${res.status}`); const j = await res.json(); raw = Object.entries(j || {}).map(([name, v]: [string, any]) => ({ name, guild: v?.guild?.name || '', prefix: v?.guild?.prefix || '', hq: !!v?.hq, treasury: v?.treasury || null, defences: v?.defences || v?.defenses || null, acquired: v?.acquired || null, location: v?.location || null, links: v?.links || [], resources: v?.resources || [] })); }
      const map = buildTerritories(raw);
      if (!map.size) throw new Error('The territory list came back empty.');
      notifyLoss(map);
      batch(() => { setAll(map); setLoadedAt(new Date().toISOString()); if (!selected()) setSelected(plan().hq || Array.from(map.keys())[0]); setHistory(h => sampleHistory(h, map)); });
      saveHistory();
      if (!quiet) showToast(`${map.size} territories loaded.`, 'success');
    } catch (e: any) { setLoadErr(e?.message || 'Could not load the territory list.'); }
    finally { setLoading(false); }
  };
  onMount(() => {
    load();
    const t = setInterval(() => { if (plan().view.autoRefresh && document.visibilityState === 'visible') load(true); }, 60000);
    onCleanup(() => { clearInterval(t); clearTimeout(saveTimer); clearTimeout(histTimer); clearTimeout(undoTimer); });
  });
  const importGuild = (nameArg?: string) => {
    const name = (nameArg || guildName()).trim();
    if (!name) { showToast('No guild on this profile - type a guild name or request yours in the Guild tab.', 'error'); return; }
    const map = all();
    const mineT = Array.from(map.values()).filter(t => t.guild.toLowerCase() === name.toLowerCase());
    if (!mineT.length) { showToast(`${name} holds no territories in the live list right now.`, 'info'); return; }
    pushUndo(`Import ${name}`);
    const hq = mineT.find(t => t.isHq)?.name || mineT[0].name;
    const base: WarPlan = { ...plan(), hq, hqLocked: true, owned: mineT.map(t => t.name) };
    patch({ ...base, weight: suggestWeights(base, map, zoneMap()) }, true);
    setSelected(hq); setFitPlanReq(n => n + 1);
    showToast(`Imported ${mineT.length} territories held by ${name}. HQ locked.`, 'success');
  };
  const newPlanFromSelection = (names: string[]) => {
    const map = all(); const pick = names.filter(n => map.has(n));
    if (!pick.length) { showToast('Those territories are not in the live list.', 'error'); return; }
    pushUndo('New plan from map selection');
    const cur = plan();
    const hq = (cur.hq && pick.includes(cur.hq)) ? cur.hq : (pick.find(n => map.get(n)?.isHq) || pick[0]);
    const levels: WarPlan['levels'] = {}; const locks: WarPlan['locks'] = {};
    for (const n of pick) { if (cur.levels[n]) levels[n] = { ...cur.levels[n] }; if (cur.locks[n]) locks[n] = { ...cur.locks[n] }; }
    const base: WarPlan = { ...cur, hq, hqLocked: true, owned: [...pick], levels, locks };
    patch({ hq, hqLocked: true, owned: [...pick], levels, locks, weight: suggestWeights(base, map, zoneMap()) }, true);
    setSelected(hq); setResult(null); clearMapSel(); setFitPlanReq(n => n + 1);
    showToast(`New plan with ${pick.length} selected territories.`, 'success');
  };
  const addSelectionToPlan = (names: string[]) => {
    const map = all(); const pick = names.filter(n => map.has(n)); const cur = plan();
    const owned = new Set(cur.owned); if (cur.hq) owned.add(cur.hq);
    const fresh = pick.filter(n => !owned.has(n));
    if (!fresh.length) { showToast('Those territories are already in the plan.', 'info'); clearMapSel(); return; }
    pushUndo('Add map selection to plan');
    const nextOwned = Array.from(new Set([...cur.owned, ...fresh]));
    const hq = cur.hq || (fresh.find(n => map.get(n)?.isHq) || fresh[0]);
    const base: WarPlan = { ...cur, owned: nextOwned, hq };
    patch({ owned: nextOwned, hq, weight: { ...suggestWeights(base, map, zoneMap()), ...cur.weight } }, true);
    setSelected(hq); clearMapSel(); setFitPlanReq(n => n + 1);
    showToast(`Added ${fresh.length} territories.`, 'success');
  };
  const toggleOwn = (name: string) => {
    const cur = new Set(plan().owned || []);
    if (cur.has(name)) cur.delete(name); else cur.add(name);
    if (plan().hq === name && !cur.has(name)) patch({ owned: Array.from(cur), hq: null, hqLocked: false });
    else patch({ owned: Array.from(cur) });
  };
  const setHq = (name: string) => {
    const cur = new Set(plan().owned || []); cur.add(name);
    const base: WarPlan = { ...plan(), hq: name, hqLocked: true, owned: Array.from(cur) };
    patch({ hq: name, hqLocked: true, owned: Array.from(cur), weight: suggestWeights(base, all(), zoneMap()) });
    setSelected(name);
    showToast(`HQ set to ${name} and locked - auto-plan will not move it.`, 'info');
  };
  const releaseHq = () => { patch({ hqLocked: false }); showToast('HQ unlocked - auto-plan may relocate it.', 'info'); };
  const setLevel = (id: string, lvl: number) => {
    const n = selected(); if (!n) return;
    const L = { ...(plan().levels[n] || {}) };
    const clamped = clamp(Math.round(lvl), 0, maxLevel(id));
    if (clamped <= 0) delete L[id]; else L[id] = clamped;
    const locks = { ...(plan().locks[n] || {}) };
    locks[id] = { mode: locks[id]?.mode || '=', value: clamped };
    patch({ levels: { ...plan().levels, [n]: L }, locks: { ...plan().locks, [n]: locks } });
  };
  const setLockMode = (name: string, id: string, mode: LockMode) => {
    const locks = { ...(plan().locks[name] || {}) };
    const cur = locks[id]; if (!cur) return;
    locks[id] = { ...cur, mode };
    patch({ locks: { ...plan().locks, [name]: locks } });
  };
  const toggleLock = (name: string, id: string) => {
    const locks = { ...(plan().locks[name] || {}) };
    if (locks[id]) delete locks[id]; else locks[id] = { mode: '=', value: plan().levels[name]?.[id] || 0 };
    patch({ locks: { ...plan().locks, [name]: locks } });
  };
  const unlockAll = () => { if (!lockCount()) return; pushUndo('Void all manual locks'); patch({ locks: {} }, true); showToast('All manual locks voided (no plan generated).', 'info'); };
  const setWeight = (name: string, w: number) => patch({ weight: { ...plan().weight, [name]: clamp(w, 1, 7) } });
  const setTreasury = (name: string, t: number | null) => { const next = { ...plan().treasury }; if (t === null) delete next[name]; else next[name] = t; patch({ treasury: next }); };
  const runAuto = (mode: 'generate' | 'regen') => {
    if (running()) return;
    if (!ownedSet().size) { showToast('Select the territories you hold first.', 'error'); return; }
    if (!plan().hq && plan().hqLocked) { showToast('Pick an HQ - connection bonuses depend on it.', 'error'); return; }
    setRunning(true);
    setTimeout(() => {
      try {
        pushUndo(mode === 'generate' ? 'Generate plan' : 'Regenerate plan');
        const r = autoPlan(plan(), all(), zoneMap(), mode);
        setResult(r);
        patch({ levels: r.plan.levels, hq: r.plan.hq, weight: r.plan.weight, locks: r.plan.locks }, true);
        showToast(`${r.steps.length} upgrades · strength ${r.before.toFixed(1)} → ${r.after.toFixed(1)}.`, 'success');
      } catch (e: any) { showToast('Auto-plan failed: ' + (e?.message || 'unknown'), 'error'); }
      finally { setRunning(false); }
    }, 30);
  };
  const revertRun = () => { const r = result(); if (!r) return; setPlan(clonePlan(r.preRun)); persistNow(); setResult(null); showToast('Auto-plan run reverted.', 'info'); };
  const clearPlan = () => { pushUndo('Clear upgrades'); patch({ levels: {}, locks: {} }, true); setResult(null); showToast('All upgrades and locks cleared.', 'info'); };
  const resetAll = () => { pushUndo('Reset planner'); setPlan(emptyPlan()); persistNow(); setResult(null); showToast('Planner reset.', 'info'); };
  const openPicker = () => { setPickerPicked([]); setPickerQuery(''); setPickerOpen(true); };
  const pickerRows = createMemo(() => { const q = pickerQuery().trim().toLowerCase(); const kind = pickerKind(); return (props.currentPlayer?.builds || []).filter((b: any) => b.mainCategory === 'Crafted Items' && b.build).filter((b: any) => kind === 'all' || ['scroll', 'potion', 'food'].includes(String(b.category || b.build?.subType || '').toLowerCase())).filter((b: any) => !q || String(b.name || '').toLowerCase().includes(q)).sort((a: any, b: any) => String(a.name || '').localeCompare(String(b.name || ''))); });
  const isInPlan = (b: any) => { const hash = hashOfBuild(b); return plan().consumables.some(c => (c.entryId && c.entryId === b.id) || (hash && c.wbCraftHash === hash)); };
  const togglePick = (id: string) => setPickerPicked(p => p.includes(id) ? p.filter(x => x !== id) : [...p, id]);
  const addPickedCrafts = () => {
    const pool = props.currentPlayer?.builds || []; const cur = plan().consumables; const add: PlanConsumable[] = [];
    for (const id of pickerPicked()) { const b = pool.find((x: any) => x.id === id); if (!b || !b.build || isInPlan(b)) continue; const hash = hashOfBuild(b); add.push({ key: `wc_${Date.now()}_${add.length}`, entryId: b.id, name: String(b.name || b.build?.displayName || 'War recipe'), category: String(b.category || b.build?.subType || b.craftMeta?.recipeType || '').toLowerCase(), craftMeta: b.craftMeta ? JSON.parse(JSON.stringify(b.craftMeta)) : null, wbCraftHash: hash || null, ingredients: JSON.parse(JSON.stringify(Array.isArray(b.ingredients) ? b.ingredients : [null, null, null, null, null, null])), build: JSON.parse(JSON.stringify(b.build)) }); }
    if (!add.length) { showToast('Nothing new to add.', 'info'); setPickerOpen(false); return; }
    patch({ consumables: [...cur, ...add] }, true); setPickerOpen(false); setPickerPicked([]);
    showToast(`${add.length} recipe(s) added to the war kit.`, 'success');
  };
  const removeConsumable = (key: string) => { patch({ consumables: plan().consumables.filter(c => c.key !== key) }, true); };
  const clearKit = () => { if (!plan().consumables.length) return; pushUndo('Clear war kit'); patch({ consumables: [] }, true); };
  const openConsumable = (c: PlanConsumable) => { if (!c.craftMeta && !c.wbCraftHash && !(c.ingredients || []).some(Boolean)) { showToast('That entry has no recipe data attached.', 'error'); return; } loadCraftIntoCrafting({ id: c.entryId || c.key, name: c.name, mainCategory: 'Crafted Items', craftMeta: c.craftMeta, wbCraftHash: c.wbCraftHash || undefined, ingredients: c.ingredients, build: c.build }); props.setActiveTab?.('crafting'); };
  const saveRecipeToProfile = (c: PlanConsumable) => { const mat = materializeRecipes([c], props.currentPlayer?.builds || []); if (!mat.added) { showToast('That recipe is already in your profile.', 'info'); return; } saveBuilds(mat.builds); patch({ consumables: plan().consumables.map(x => x.key === c.key ? mat.list[0] : x) }, true); showToast(`"${c.name}" saved to your profile.`, 'success'); };
  const craftPoolCount = createMemo(() => (props.currentPlayer?.builds || []).filter((b: any) => b.mainCategory === 'Crafted Items' && b.build).length);
  const shareCode = createMemo(() => shareOpen() ? encodePlan(plan()) : '');
  const importPreview = createMemo(() => { const t = importText().trim(); if (!t) return null; const p = decodePlan(t); if (!p) return { bad: true as const }; const known = p.owned.filter(n => all().has(n)); const unknown = p.owned.filter(n => !all().has(n)); const upgrades = Object.values(p.levels).reduce((a, L) => a + Object.keys(L).length, 0); return { bad: false as const, plan: p, known: known.length, unknown, upgrades, recipes: p.consumables.length, diff: diffPlans(plan(), p) }; });
  const applyImport = () => {
    const pv = importPreview(); if (!pv || pv.bad) { showToast('That is not a Toolbox war-plan / kit code.', 'error'); return; }
    pushUndo('Import plan');
    const next = clonePlan(pv.plan); next.view = plan().view;
    const mat = materializeRecipes(next.consumables, props.currentPlayer?.builds || []); next.consumables = mat.list;
    if (mat.added > 0) saveBuilds(mat.builds);
    setPlan(next); persistNow(); setImportOpen(false); setImportText('');
    setSelected(next.hq || next.owned[0] || null); setFitPlanReq(n => n + 1);
    showToast(`Imported: ${pv.known} territories, ${pv.upgrades} upgrades, ${pv.diff.length} level changes.`, 'success');
  };
  const downloadText = (text: string, filename: string) => { const blob = new Blob([text], { type: 'text/plain' }); const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = filename; a.click(); URL.revokeObjectURL(a.href); };
  const exportText = () => {
    const e = eco(); const lines: string[] = [];
    lines.push(`WAR PLAN · ${plan().hq || 'no HQ'} · ${ownedSet().size} territories`);
    lines.push(`Strength ${e.totalStrength.toFixed(1)} · em storage ${plan().emStorageHours}h · res storage ${plan().resStorageHours}h`);
    lines.push('');
    for (const r of RESOURCES) lines.push(`${RES_META[r].label}: +${fmt(e.income[r])}/h in, -${fmt(e.upkeep[r])}/h up, ${e.net[r] >= 0 ? '+' : ''}${fmt(e.net[r])}/h net · HQ coverage ${fmtHours(e.coverage[r].hours)}`);
    lines.push('');
    for (const t of e.perTerritory) { const L = plan().levels[t.name] || {}; const parts = Object.entries(L).filter(([, v]) => v).map(([k, v]) => `${UP_BY_ID[k]?.label || k} ${v}${isLocked(plan(), t.name, k) ? '*' : ''}`); lines.push(`${t.name}${t.name === plan().hq ? ' [HQ]' : ''} · ${t.stats.difficulty.label} (${t.stats.difficulty.total}) · EHP ${fmtShort(t.stats.ehp)} · DPS ${fmtShort(t.stats.dps)} · w${t.weight}`); if (parts.length) lines.push(`  ${parts.join(' · ')}`); }
    if (plan().consumables.length) { lines.push(''); lines.push('War kit: ' + plan().consumables.map(c => c.name).join(' · ')); }
    lines.push(''); lines.push('* = manually locked');
    downloadText(lines.join('\n'), 'war-plan.txt');
    setCopied(true); setTimeout(() => setCopied(false), 2200);
    showToast('Plan downloaded as .txt.', 'success');
  };
  const savedPlans = createMemo<any[]>(() => Array.isArray(props.currentPlayer?.warPlans) ? props.currentPlayer.warPlans : []);
  const saveCurrentPlan = () => { const name = planName().trim() || `Plan ${new Date().toLocaleString()}`; const entry = { id: 'wp_' + Date.now(), name, at: new Date().toISOString(), plan: clonePlan(plan()) }; props.saveProfile({ warPlans: [...savedPlans(), entry] }); setPlanName(''); showToast(`Saved "${name}".`, 'success'); };
  const loadSavedPlan = (p: any) => { pushUndo('Load saved plan'); setPlan(normalizePlan(p.plan)); persistNow(); setSelected(plan().hq || plan().owned[0] || null); setFitPlanReq(n => n + 1); showToast(`Loaded "${p.name}".`, 'success'); };
  const deleteSavedPlan = (id: string) => { props.saveProfile({ warPlans: savedPlans().filter(p => p.id !== id) }); };
  const ledgerValue = (t: Economy['perTerritory'][0], key: LedgerKey): number | string => { if (key === 'name') return t.name; if (key === 'diff') return t.stats.difficulty.total; if (key === 'ehp') return t.stats.ehp; if (key === 'dps') return t.stats.dps; if (key === 'score') return t.stats.strength * t.weight; const [r, kind] = key.split(':') as [Res, 'in' | 'up' | 'net']; return kind === 'in' ? t.income[r] : kind === 'up' ? t.upkeep[r] : t.net[r]; };
  const sortedLedger = createMemo(() => { const key = ledgerKey(), dir = ledgerDir(); const arr = [...eco().perTerritory]; arr.sort((a, b) => { const av = ledgerValue(a, key), bv = ledgerValue(b, key); if (typeof av === 'string' || typeof bv === 'string') return String(av).localeCompare(String(bv)) * dir; return ((av as number) - (bv as number)) * dir || a.name.localeCompare(b.name); }); return arr; });
  const setLedgerSort = (key: LedgerKey) => { if (ledgerKey() === key) setLedgerDir(d => (d === 1 ? -1 : 1)); else { setLedgerKey(key); setLedgerDir(key === 'name' ? 1 : -1); } };
  const scrollToTerr = (name: string) => { setSelected(name); setTab('planner'); requestAnimationFrame(() => { requestAnimationFrame(() => { document.getElementById('war-row-' + name)?.scrollIntoView({ behavior: 'smooth', block: 'center' }); }); }); };
  const SortTh = (p: { k: LedgerKey; label: string; class?: string; hue?: string }) => (
    <th class={`cursor-pointer select-none hover:text-white transition-colors ${p.class || ''}`} style={p.hue ? { color: p.hue } : {}} onClick={() => setLedgerSort(p.k)} title="Click to sort">
      <span class="inline-flex items-center gap-1">{p.label}<Show when={ledgerKey() === p.k}><ArrowUpDown size={9} class={ledgerDir() === 1 ? 'rotate-180' : ''} /></Show></span>
    </th>
  );
  const effTax = createMemo(() => (Math.pow(1 + plan().taxPct / 100, plan().taxHops) - 1) * 100);
  const attackRows = createMemo(() => {
    const dist = eco().dist; const owned = ownedSet(); const rows: { t: Terr; dist: number; cost: number; base: number; timer: number; loot: number }[] = [];
    const base = attackBaseCost(owned.size);
    for (const t of all().values()) { if (owned.has(t.name)) continue; let d = Infinity; for (const l of t.links) if (owned.has(l)) d = Math.min(d, (dist.get(l) ?? 9) + 1); if (!isFinite(d)) continue; const loot = lootOf(t); rows.push({ t, dist: d, base, cost: Math.round(base * (1 + effTax() / 100)), timer: attackMinutes(d), loot: loot.emeralds + loot.ore + loot.wood + loot.fish + loot.crops }); }
    const key = attackKey(); rows.sort((a, b) => key === 'name' ? a.t.name.localeCompare(b.t.name) : (a[key] as number) - (b[key] as number) || a.t.name.localeCompare(b.t.name));
    return rows;
  });
  const attackOrder = createMemo(() => {
    const owned = new Set(ownedSet()); const seq: { t: Terr; cost: number; timer: number }[] = [];
    const base = attackBaseCost(owned.size);
    for (let i = 0; i < 40; i++) {
      let best: { t: Terr; d: number } | null = null;
      for (const t of all().values()) { if (owned.has(t.name)) continue; let d = Infinity; for (const l of t.links) if (owned.has(l)) d = Math.min(d, 1); if (!isFinite(d)) continue; const score = d + (defIndex(t.defences) + 1) * 0.5; if (!best || score < best.d) best = { t, d: score }; }
      if (!best) break;
      seq.push({ t: best.t, cost: Math.round(base * (1 + effTax() / 100)), timer: attackMinutes(1) });
      owned.add(best.t.name);
    }
    return seq;
  });
  const histNames = createMemo(() => Object.keys(history()).filter(n => (history()[n] || []).length > 0).sort());
  const histName = createMemo(() => {
    if (histTerr() && history()[histTerr()]) return histTerr();
    const s = selected();
    if (s && history()[s]) return s;
    return histNames()[0] || '';
  });
  const histPoints = createMemo(() => { const pts = history()[histName()] || []; const cut = Date.now() - histSpan() * 3600_000; return pts.filter(p => p.t >= cut); });
  const clearHistory = () => { const n = histName(); if (!n) return; setHistory(h => { const next = { ...h }; next[n] = []; return next; }); saveHistory(); setHistClearAsk(false); showToast(`History data cleared for ${n} (territory kept).`, 'info'); };
  const seg = (on: boolean, hue = P()) => on ? { 'border-color': `${hue}88`, background: `${hue}1f`, color: '#fff' } : { 'border-color': '#1e293b', background: '#020617', color: '#94a3b8' };
  const ResBar = (p: { res: Res; income: number; upkeep: number }) => { const net = () => p.income - p.upkeep; const pct = () => p.income > 0 ? Math.min(100, (p.upkeep / p.income) * 100) : (p.upkeep > 0 ? 100 : 0); return (<div class="rounded-xl border p-3 flex flex-col gap-1.5" style={{ 'border-color': `${RES_META[p.res].color}33`, background: `${RES_META[p.res].color}0a` }}><div class="flex items-center justify-between gap-2"><span class="text-[10px] font-black uppercase tracking-widest flex items-center gap-1.5" style={{ color: RES_META[p.res].color }}><ResIcon res={p.res} size={14} />{RES_META[p.res].label}</span><span class="text-[11px] font-mono font-black" style={{ color: net() >= 0 ? '#34d399' : '#fb7185' }}>{net() >= 0 ? '+' : ''}{fmt(net())}/h</span></div><div class="h-1.5 rounded-full bg-[#111827] overflow-hidden border border-[#1f2937]"><div class="h-full rounded-full" style={{ width: `${pct()}%`, background: net() >= 0 ? RES_META[p.res].color : '#fb7185' }} /></div><div class="flex justify-between text-[9px] font-mono text-slate-400"><span>+{fmt(p.income)} in</span><span>-{fmt(p.upkeep)} up</span></div></div>); };
  const UpgradeRow = (p: { id: string }) => {
    const def = () => UP_BY_ID[p.id];
    const lvl = () => Number(selLevels()[p.id]) || 0;
    const lock = () => lockOf(plan(), selected()!, p.id);
    const src = () => levelSource(plan(), selected()!, p.id);
    const nextCost = () => levelCost(p.id, lvl() + 1) - levelCost(p.id, lvl());
    const eff = () => { const d = def(); const v = lvl() ? levelEffect(p.id, lvl()) : 0; if (!lvl()) return 'none'; return d.format ? d.format(v) : `${v}${d.unit.startsWith('%') ? '%' : ''}`; };
    return (
      <div class="rounded-lg border px-2.5 py-2 flex flex-col gap-1.5 transition-colors" style={{ 'border-color': lock() ? '#fbbf2466' : lvl() ? `${RES_META[def().cost].color}55` : '#1e293b', background: lock() ? 'rgba(245,158,11,.06)' : lvl() ? `${RES_META[def().cost].color}0d` : '#020617' }}>
        <div class="flex items-center justify-between gap-2">
          <span class="text-[12px] font-bold text-white truncate flex items-center gap-1.5">{def().label}
            <Show when={src()}>{s => (<span class="text-[7px] font-black uppercase tracking-widest px-1 py-0.5 rounded border" style={s() === 'manual' ? { color: '#fbbf24', 'border-color': '#fbbf2455', background: '#fbbf2414' } : { color: '#64748b', 'border-color': '#334155' }}>{s()}</span>)}</Show>
          </span>
          <div class="flex items-center gap-1.5 shrink-0">
            <span class="text-[9px] font-black uppercase tracking-wider flex items-center gap-1" style={{ color: RES_META[def().cost].color }}><ResIcon res={def().cost} size={11} />{RES_META[def().cost].label}</span>
            <Show when={lock()}>{l => (<select value={l().mode} onChange={e => setLockMode(selected()!, p.id, e.currentTarget.value as LockMode)} class="bg-[#0b1120] border border-[#fbbf2455] text-amber-300 rounded px-1 py-0.5 text-[9px] font-black outline-none cursor-pointer" title="Lock mode: = exact, > at least, < at most"><option value="=">=</option><option value=">">&gt;</option><option value="<">&lt;</option></select>)}</Show>
            <button onClick={() => toggleLock(selected()!, p.id)} class="p-1 rounded transition-colors" style={lock() ? { color: '#fbbf24' } : { color: '#475569' }} title={lock() ? 'Locked - click to release' : 'Lock this level'}><Show when={lock()} fallback={<Unlock size={11} />}><Lock size={11} /></Show></button>
          </div>
        </div>
        <div class="flex items-center gap-1">
          <button onClick={() => setLevel(p.id, lvl() - 1)} disabled={lvl() === 0} class="w-6 h-6 rounded border border-[#334155] bg-[#0b1120] text-slate-300 text-[12px] font-black disabled:opacity-30">−</button>
          <div class="flex-1 flex gap-[2px]"><For each={Array.from({ length: maxLevel(p.id) }, (_, i) => i + 1)}>{n => (<button onClick={() => setLevel(p.id, n === lvl() ? n - 1 : n)} class="flex-1 h-6 rounded-[3px] border text-[8px] font-black transition-colors" style={n <= lvl() ? { background: lock() ? '#fbbf24' : RES_META[def().cost].color, 'border-color': lock() ? '#fbbf24' : RES_META[def().cost].color, color: '#06101f' } : { background: '#0b1120', 'border-color': '#1e293b', color: '#475569' }}>{n}</button>)}</For></div>
          <button onClick={() => setLevel(p.id, lvl() + 1)} disabled={lvl() >= maxLevel(p.id)} class="w-6 h-6 rounded border border-[#334155] bg-[#0b1120] text-slate-300 text-[12px] font-black disabled:opacity-30">+</button>
        </div>
        <div class="flex items-center justify-between gap-2 text-[10px] font-mono">
          <span class="text-slate-300">{eff()} <span class="text-slate-500">{lvl() ? def().unit : ''}</span></span>
          <span class="text-slate-400">{lvl() ? `${fmt(levelCost(p.id, lvl()))}/h` : '0'}{lvl() < maxLevel(p.id) ? <span class="text-slate-600"> · next +{fmt(nextCost())}</span> : null}</span>
        </div>
      </div>
    );
  };
  const TABS: { id: Tab; label: string; icon: any }[] = [
    { id: 'map', label: 'Live Map', icon: <MapIcon size={13} /> },
    { id: 'planner', label: 'Planner', icon: <Shield size={13} /> },
    { id: 'economy', label: 'Economy', icon: <Coins size={13} /> },
    { id: 'attack', label: 'Attack', icon: <Swords size={13} /> },
    { id: 'auto', label: 'Auto-plan', icon: <Wand2 size={13} /> },
    { id: 'plans', label: 'Saved Plans', icon: <FolderOpen size={13} /> },
    { id: 'reference', label: 'Reference', icon: <Layers size={13} /> },
    { id: 'kit', label: 'War Kit', icon: <Cookie size={13} /> }
  ];
  const ownedOptions = createMemo(() => Array.from(ownedSet()).filter(n => all().has(n)).sort());
  const zoneGroups = createMemo(() => {
    const q = query().trim().toLowerCase();
    let list = Array.from(all().values());
    if (onlyOwned()) list = list.filter(t => ownedSet().has(t.name));
    if (q) list = list.filter(t => t.name.toLowerCase().includes(q) || t.guild.toLowerCase().includes(q) || t.prefix.toLowerCase().includes(q));
    const groups = new Map<string, Terr[]>();
    for (const t of list) { const z = zoneMap().get(t.name) || 'Unplaced'; if (!groups.has(z)) groups.set(z, []); groups.get(z)!.push(t); }
    return Array.from(groups.entries()).map(([zone, terrs]) => ({ zone, own: terrs.filter(t => ownedSet().has(t.name)).length, terrs: terrs.sort((a, b) => (ownedSet().has(a.name) ? 0 : 1) - (ownedSet().has(b.name) ? 0 : 1) || a.name.localeCompare(b.name)) })).sort((a, b) => b.own - a.own || a.zone.localeCompare(b.zone));
  });
  const zoneAllOwned = (terrs: Terr[]) => terrs.every(t => ownedSet().has(t.name));
  const toggleZone = (terrs: Terr[]) => { const cur = new Set(plan().owned || []); if (zoneAllOwned(terrs)) { for (const t of terrs) cur.delete(t.name); } else { for (const t of terrs) cur.add(t.name); } const curHq = plan().hq; const hq = curHq && cur.has(curHq) ? curHq : null; patch({ owned: Array.from(cur), hq }); };
  const toggleZoneCollapsed = (zone: string) => { const cur = new Set(plan().view.zonesCollapsed); if (cur.has(zone)) cur.delete(zone); else cur.add(zone); patchView({ zonesCollapsed: Array.from(cur) }); };
  const AutoButtons = (p: { compact?: boolean }) => (
    <div class={`flex flex-wrap items-center gap-1.5 ${p.compact ? '' : 'rounded-xl border border-[#1e293b] bg-[#0f172a]/70 px-3 py-2'}`}>
      <button onClick={() => runAuto('generate')} disabled={running()} class="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-widest disabled:opacity-50" style={{ background: P(), color: '#06101f' }} title="Rebuild allocation, keeping ALL manual locks and importance."><Show when={running()} fallback={<Wand2 size={12} />}><RefreshCw size={12} class="animate-spin" /></Show>Generate (keep locks)</button>
      <button onClick={() => runAuto('regen')} disabled={running()} class="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-[10px] font-black uppercase tracking-widest disabled:opacity-50" style={seg(true)} title="Rebuild keeping importance, releasing level locks."><Zap size={12} />Regenerate (keep importance)</button>
      <button onClick={unlockAll} disabled={!lockCount()} class="flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-amber-500/40 bg-amber-500/10 text-[9px] font-black uppercase tracking-widest text-amber-300 hover:bg-amber-500/25 disabled:opacity-40" title="Void all manual locks (does not generate)."><Unlock size={11} />Void locks</button>
      <Show when={lockCount() > 0}><span class="text-[10px] font-bold text-amber-300 flex items-center gap-1"><Lock size={11} />{lockCount()} manual</span></Show>
    </div>
  );
  return (
    <div class={`w-full flex flex-col gap-5 pb-14 font-sans ${flat() ? 'war-flat' : ''}`}>
      <KitStyles />
      <style>{`
.war-flat [class*="rounded"]{border-radius:0}
.war-range{-webkit-appearance:none;appearance:none;height:5px;border-radius:3px;background:#1e293b;outline:none;cursor:pointer}
.war-range::-webkit-slider-thumb{-webkit-appearance:none;width:14px;height:14px;border-radius:50%;background:var(--thumb,${P()});border:2px solid #0b1120;cursor:pointer}
.war-range::-moz-range-thumb{width:12px;height:12px;border-radius:50%;background:var(--thumb,${P()});border:2px solid #0b1120;cursor:pointer}
.war-scroll::-webkit-scrollbar{width:8px;height:8px}
.war-scroll::-webkit-scrollbar-track{background:#0b1120;border-radius:8px}
.war-scroll::-webkit-scrollbar-thumb{background:linear-gradient(#334155,#1e293b);border-radius:8px;border:2px solid #0b1120}
.war-scroll::-webkit-scrollbar-thumb:hover{background:linear-gradient(${P()},#22d3ee)}
.war-flat .war-scroll::-webkit-scrollbar-track{border-radius:0}
.war-flat .war-scroll::-webkit-scrollbar-thumb{border-radius:0}
.war-flat .war-range::-webkit-slider-thumb{border-radius:0}
.war-flat .war-range::-moz-range-thumb{border-radius:0}
.war-ledger{table-layout:fixed;width:100%}
.war-ledger th,.war-ledger td{padding:5px 3px;overflow:hidden;vertical-align:middle}
.war-ledger .wl-num{font-size:clamp(8px,.8vw,11px);white-space:nowrap;font-variant-numeric:tabular-nums}
.war-ledger .wl-nm{font-size:clamp(9px,.9vw,12px)}
.war-ledger .wl-diff{font-size:clamp(7px,.62vw,9px);white-space:nowrap}
.war-ledger .wl-hlabel{font-size:clamp(7px,.7vw,10px)}
.war-ledger .wl-sub{font-size:clamp(6px,.55vw,8px);display:grid;grid-template-columns:41fr 41fr 43fr;gap:2px;text-align:right}
.war-ledger .wl-sub2{font-size:clamp(6px,.6vw,8px)}
.war-ledger .wl-jump{padding:3px;border:1px solid #334155;border-radius:6px;background:#020617;color:#94a3b8;display:inline-flex;transition:color .15s}
.war-ledger .wl-jump:hover{color:#fff}
.war-flat .war-ledger .wl-jump{border-radius:0}
`}</style>
      <Hero img="/wynncraft/Items/Etc/WarPlanner.png" title="War Planner" sub="Live territory map, backbone-aware planning and shareable plans." accent={P()}
        badges={<><Chip hue="#94a3b8">{all().size} territories</Chip><Chip hue="#22d3ee">{guildCount()} guilds live</Chip><Chip hue={P()}>{ownedSet().size} Planned</Chip><Chip hue="#ffaa00">{plan().hq ? `HQ ${plan().hq}${plan().hqLocked ? ' 🔒' : ''}` : 'no HQ'}</Chip><Chip hue="#34d399">Strength {eco().totalStrength.toFixed(1)}</Chip><Show when={lockCount() > 0}><Chip hue="#fbbf24"><Lock size={9} class="inline mr-1" />{lockCount()} manual</Chip></Show></>}
        right={<div class="flex flex-wrap gap-1.5">
          <button onClick={() => load()} disabled={loading()} class="flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#334155] bg-[#020617] text-[10px] font-black uppercase tracking-widest text-slate-300 hover:text-white disabled:opacity-50"><RefreshCw size={12} class={loading() ? 'animate-spin' : ''} /> Reload</button>
          <button onClick={() => importGuild()} class="flex items-center gap-1.5 px-3 py-2 rounded-lg border border-emerald-500/40 bg-emerald-500/10 text-[10px] font-black uppercase tracking-widest text-emerald-300 hover:bg-emerald-500/25"><Plus size={12} /> Import my guild</button>
          <button onClick={() => patch({ notifyLoss: !plan().notifyLoss })} class="flex items-center gap-1.5 px-3 py-2 rounded-lg border text-[10px] font-black uppercase tracking-widest" style={plan().notifyLoss ? { 'border-color': '#fb718566', color: '#fb7185', background: '#fb718514' } : { 'border-color': '#334155', color: '#64748b' }} title="Notify when YOUR bound guild loses a territory">{plan().notifyLoss ? <Bell size={12} /> : <BellOff size={12} />} Loss alerts</button>
        </div>} />
      <Show when={undo()}><div class="rounded-xl border border-amber-500/40 bg-amber-500/10 px-3 py-2 flex flex-wrap items-center gap-2"><Undo2 size={14} class="text-amber-300 shrink-0" /><span class="text-[12px] text-amber-200 font-semibold flex-1 min-w-[200px]">{undo()!.label} - one click to revert.</span><button onClick={doUndo} class="px-3 py-1.5 rounded-lg bg-amber-500 text-[#06101f] text-[10px] font-black uppercase tracking-widest hover:brightness-110">Undo</button><button onClick={() => setUndo(null)} class="p-1.5 rounded text-amber-300/70 hover:text-white"><X size={13} /></button></div></Show>
      <div class="grid grid-cols-2 md:grid-cols-5 gap-2"><For each={RESOURCES}>{r => <ResBar res={r} income={eco().income[r]} upkeep={eco().upkeep[r]} />}</For></div>
      <Show when={eco().warnings.length > 0}><div class="rounded-xl border border-amber-500/35 bg-amber-500/8 p-3 flex flex-col gap-1"><span class="text-[10px] font-black uppercase tracking-widest text-amber-300 flex items-center gap-1.5"><AlertTriangle size={12} /> Check these</span><For each={eco().warnings.slice(0, 6)}>{w => <span class="text-[11px] text-amber-100/85 leading-snug">· {w}</span>}</For></div></Show>
      <div class="flex flex-wrap gap-1.5"><For each={TABS}>{t => (<TabPill active={tab() === t.id} onClick={() => setTab(t.id)} accent={t.id === 'kit' ? '#fb7185' : P()} icon={t.icon}>{t.label}</TabPill>)}</For></div>

      {/* ================= LIVE MAP ================= */}
      <Show when={tab() === 'map'}>
        <WarMapView P={P} all={all} plan={plan} view={() => plan().view} setView={patchView} ownedSet={ownedSet} guildName={guildName} selected={selected} onSelect={setSelected} onToggleOwn={toggleOwn} onSetHq={setHq} onEdit={(n) => { setSelected(n); setTab('planner'); }} onSetWeight={setWeight} loading={loading} loadedAt={loadedAt} loadErr={loadErr} onReload={() => load()} onImportGuild={importGuild} fitGuildReq={fitGuildReq} fitPlanReq={fitPlanReq} focusReq={focusReq} onNewPlanSel={newPlanFromSelection} onAddSel={addSelectionToPlan} zoneMap={zoneMap}
          history={
            <Show when={selected()}>
              <Panel title={`Storage history - ${histName() || selected()}`} icon={<History size={15} />} accent="#38bdf8" note="sampled on every refresh, on any tab · ownership timeline on top"
                right={<div class="flex items-center gap-1.5 shrink-0">
                  <select value={histName()} onChange={e => setHistTerr(e.currentTarget.value)} class="bg-[#020617] border border-[#334155] text-slate-300 rounded-md px-1.5 py-1 text-[9px] font-bold outline-none cursor-pointer max-w-[140px]">
                    <For each={histNames()}>{n => <option value={n}>{n}</option>}</For>
                  </select>
                  <select value={histSpan()} onChange={e => setHistSpan(Number(e.currentTarget.value))} class="bg-[#020617] border border-[#334155] text-slate-300 rounded-md px-1.5 py-1 text-[9px] font-bold outline-none cursor-pointer"><option value={1}>1h</option><option value={6}>6h</option><option value={24}>24h</option><option value={48}>48h</option></select>
                  <button onClick={() => setHistFull(true)} class="p-1.5 rounded-md border border-[#334155] text-slate-300 hover:text-white" title="Fullscreen"><Maximize2 size={11} /></button>
                  <button onClick={() => setHistClearAsk(true)} class="p-1.5 rounded-md border border-rose-500/35 text-rose-300" title="Clear data"><Trash2 size={11} /></button>
                </div>}>
                <div class="flex flex-wrap gap-1"><For each={RESOURCES}>{r => (<button onClick={() => setHistResSet(s => s.includes(r) ? (s.length > 1 ? s.filter(x => x !== r) : s) : [...s, r])} class="flex items-center gap-1 px-2 py-1 rounded-md border text-[9px] font-black uppercase tracking-wider" style={histResSet().includes(r) ? { 'border-color': `${RES_META[r].color}88`, background: `${RES_META[r].color}1f`, color: '#fff' } : { 'border-color': '#1e293b', background: '#020617', color: '#94a3b8' }}><ResIcon res={r} size={12} />{RES_META[r].label}</button>)}</For></div>
                <HistoryChart points={histPoints} resSet={histResSet} name={histName} />
              </Panel>
            </Show>
          } />
      </Show>

      {/* ================= PLANNER ================= */}
      <Show when={tab() === 'planner'}>
        <AutoButtons />
        <div class="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
          <div class="xl:col-span-4">
            <Panel title="Territories by area" icon={<MapPin size={15} />} accent={P()} note="areas you hold sort to the top" right={<button onClick={() => setOnlyOwned(v => !v)} class="shrink-0 px-2 py-1 rounded-md border text-[9px] font-black uppercase tracking-widest" style={seg(onlyOwned())}>Only mine</button>}>
              <div class="relative"><Search size={13} class="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-500" /><input type="text" placeholder="Search territory, guild or tag…" value={query()} onInput={e => setQuery(e.currentTarget.value)} class="w-full bg-[#020617] border border-[#334155] rounded-lg pl-8 pr-3 py-2 text-[12px] font-bold text-white outline-none focus:border-slate-400" /></div>
              <Show when={zoneGroups().length > 0} fallback={<EmptyState accent={P()} icon={<MapPin size={26} />} title="Nothing matches" sub="Clear the search or turn off Only mine." />}>
                <div class="flex flex-col gap-2 max-h-[600px] overflow-y-auto war-scroll pr-1">
                  <For each={zoneGroups()}>{g => { const collapsed = () => plan().view.zonesCollapsed.includes(g.zone); const allOwn = () => zoneAllOwned(g.terrs); return (
                    <div class="flex flex-col gap-1">
                      <div class="flex items-center gap-2 rounded-lg border border-[#243044] bg-[#0f172a]/80 px-2 py-1.5">
                        <button onClick={() => toggleZone(g.terrs)} class="w-5 h-5 rounded border-2 flex items-center justify-center shrink-0" style={{ 'border-color': allOwn() ? P() : '#475569', background: allOwn() ? P() : 'transparent' }}><Show when={allOwn()}><Check size={11} class="text-[#06101f]" stroke-width={4} /></Show></button>
                        <button onClick={() => toggleZoneCollapsed(g.zone)} class="flex-1 min-w-0 flex items-center gap-1.5 text-left"><ChevronDown size={12} class={`shrink-0 text-slate-500 transition-transform ${collapsed() ? '-rotate-90' : ''}`} /><span class="text-[11px] font-black text-slate-200 truncate">{g.zone}</span></button>
                        <span class="text-[9px] font-mono font-bold shrink-0" style={{ color: g.own ? P() : '#64748b' }}>{g.own}/{g.terrs.length}</span>
                      </div>
                      <Show when={!collapsed()}><div class="flex flex-col gap-1 pl-2"><For each={g.terrs}>{t => { const own = () => ownedSet().has(t.name); const isHq = () => plan().hq === t.name; return (
                        <div id={'war-row-' + t.name} class="rounded-lg border px-2 py-1.5 flex items-center gap-2 transition-colors" style={{ 'border-color': selected() === t.name ? P() : own() ? `${P()}44` : '#1e293b', background: own() ? `${P()}0d` : '#020617' }}>
                          <button onClick={() => toggleOwn(t.name)} class="w-5 h-5 rounded border-2 flex items-center justify-center shrink-0" style={{ 'border-color': own() ? P() : '#475569', background: own() ? P() : 'transparent' }}><Show when={own()}><Check size={11} class="text-[#06101f]" stroke-width={4} /></Show></button>
                          <button onClick={() => setSelected(t.name)} class="min-w-0 flex-1 text-left"><span class="text-[11px] font-bold truncate flex items-center gap-1" style={{ color: own() ? '#fff' : '#cbd5e1' }}>{t.name}{isHq() ? ' ♛' : ''}<Show when={(plan().locks[t.name] && Object.keys(plan().locks[t.name]).length) > 0}><Lock size={9} class="text-amber-400 shrink-0" /></Show></span><span class="block text-[8px] font-black uppercase tracking-wider truncate text-slate-500">{t.guild ? `[${t.prefix}] ${t.guild}` : 'unclaimed'} · w{plan().weight[t.name] ?? 1}</span></button>
                          <button onClick={() => setHq(t.name)} class="shrink-0 p-1 rounded" style={{ color: isHq() ? '#ffaa00' : '#475569' }} title="Set HQ (locks it)"><Crown size={12} /></button>
                        </div>); }}</For></div></Show>
                    </div>); }}</For>
                </div>
              </Show>
              <div class="flex gap-1.5 pt-1">
                <button onClick={resetAll} class="flex-1 flex items-center justify-center gap-1.5 px-2 py-1.5 rounded-lg border border-[#334155] bg-[#020617] text-[10px] font-bold text-slate-300 hover:text-white"><RotateCcw size={11} /> Reset all</button>
                <button onClick={clearPlan} class="flex-1 flex items-center justify-center gap-1.5 px-2 py-1.5 rounded-lg border border-rose-500/35 bg-rose-500/10 text-[10px] font-bold text-rose-300 hover:bg-rose-500/25"><X size={11} /> Clear upgrades</button>
              </div>
            </Panel>
          </div>
          <div class="xl:col-span-8 flex flex-col gap-5">
            <Show when={selected() && all().has(selected()!)} fallback={<Panel title="Pick a territory" icon={<Shield size={15} />} accent={P()}><EmptyState accent={P()} icon={<Shield size={30} />} title="Nothing selected" sub="Choose a territory on the left or on the Live Map." /></Panel>}>
              <Panel title={selected()!} icon={<Shield size={15} />} accent={P()} note={`${KIND_META[all().get(selected()!)!.kind].label} · ${selZone()}`}
                right={<div class="flex items-center gap-1.5 shrink-0">
                  <button onClick={() => { setTab('map'); setFocusReq({ name: selected()!, n: Date.now() }); }} class="px-2 py-1 rounded-md border border-[#334155] bg-[#020617] text-[9px] font-black uppercase tracking-widest text-slate-300 hover:text-white flex items-center gap-1"><MapIcon size={10} /> Map</button>
                  <button onClick={() => setHq(selected()!)} class="px-2 py-1 rounded-md border text-[9px] font-black uppercase tracking-widest flex items-center gap-1" style={seg(plan().hq === selected(), '#ffaa00')}><Crown size={10} /> HQ</button>
                  <Show when={plan().hq === selected() && plan().hqLocked}><button onClick={releaseHq} class="px-2 py-1 rounded-md border border-amber-500/40 bg-amber-500/10 text-[9px] font-black uppercase tracking-widest text-amber-300 flex items-center gap-1"><Unlock size={10} /> Release</button></Show>
                  <button onClick={() => props.setActiveTab?.('guild')} class="px-2 py-1 rounded-md border border-[#334155] bg-[#020617] text-[9px] font-black uppercase tracking-widest text-slate-300 hover:text-white flex items-center gap-1" title="Open guild lookup"><Link2 size={10} /> Guild</button>
                </div>}>
                <Show when={selStats()}>{st => (<>
                  <div class="grid grid-cols-2 md:grid-cols-4 gap-2">
                    <StatTile label="Difficulty" value={`${st().difficulty.label} (${st().difficulty.total})`} hue={st().difficulty.color} sub="total main-stat levels" />
                    <StatTile label="Effective HP" value={fmtShort(st().ehp)} hue="#ff5555" sub={`${fmtShort(st().health)} raw · ${st().defensePct}% negated`} />
                    <StatTile label="Tower DPS" value={fmtShort(st().dps)} hue="#ffaa00" sub={`${fmtShort(st().damage)} × ${st().attacksPerSec}/s`} />
                    <StatTile label="Connections" value={`×${st().conn.mult.toFixed(2)}`} hue="#22d3ee" sub={st().conn.hq ? `HQ · ${st().conn.deep} externals within 3` : `${st().conn.direct} owned adjacent`} />
                  </div>
                  <div class="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1.5">
                    <InfoRow label="HQ resource capacity" value={fmt(st().resCapacity)} color="#a3e635" />
                    <InfoRow label="HQ emerald capacity" value={fmt(st().emCapacity)} color="#34d399" />
                    <InfoRow label="Distance from HQ" value={eco().dist.get(selected()!) ?? '—'} />
                    <InfoRow label="Backbone reliance" value={eco().backbone.get(selected()!) || 0} color="#a3e635" />
                    <InfoRow label="Strength score" value={(st().strength * (plan().weight[selected()!] ?? 1)).toFixed(2)} color={P()} />
                  </div>
                  <Show when={eco().keyProd.has(selected()!)}><div class="rounded-lg border border-fuchsia-500/35 bg-fuchsia-500/8 px-2.5 py-2 flex items-center gap-2"><Sparkles size={13} class="text-fuchsia-300 shrink-0" /><span class="text-[11px] text-fuchsia-200 font-semibold">Largest producer of at least one resource ({Math.round(Math.max(...RESOURCES.map(r => eco().shares.get(selected()!)?.[r] || 0)) * 100)}% share). Extra protection & production value.</span></div></Show>
                  <div class="flex flex-wrap items-center gap-2">
                    <span class="text-[9px] font-black uppercase tracking-widest text-slate-400">Importance</span>
                    <For each={[1, 2, 3, 4, 5, 6, 7]}>{n => (<button onClick={() => setWeight(selected()!, n)} class="w-7 h-7 rounded-md border text-[10px] font-black" style={seg((plan().weight[selected()!] ?? 1) === n)}>{n}</button>)}</For>
                    <span class="text-[9px] font-black uppercase tracking-widest text-slate-400 ml-3">Treasury</span>
                    <select value={plan().treasury[selected()!] ?? ''} onChange={e => setTreasury(selected()!, e.currentTarget.value === '' ? null : Number(e.currentTarget.value))} class="bg-[#0b1120] border border-[#334155] rounded px-1.5 py-1 text-[10px] text-white outline-none cursor-pointer">
                      <option value="">default ({TREASURY_TIERS[effectiveTreasury(plan(), selected()!)].label})</option>
                      <For each={TREASURY_TIERS}>{(t, i) => <option value={i()}>{t.label}</option>}</For>
                    </select>
                  </div>
                  <Show when={all().get(selected()!)!.links.length > 0}>
                    <div class="rounded-lg border border-[#1e293b] bg-[#020617] p-2.5">
                      <span class="text-[9px] font-black uppercase tracking-widest text-slate-400">Connections ({all().get(selected()!)!.links.length})</span>
                      <div class="flex flex-wrap gap-1 mt-1.5"><For each={all().get(selected()!)!.links}>{l => { const lt = all().get(l); return (<button onClick={() => lt && setSelected(l)} class="text-[10px] font-bold px-1.5 py-0.5 rounded border flex items-center gap-1" style={ownedSet().has(l) ? { color: P(), 'border-color': `${P()}55`, background: `${P()}14` } : { color: '#94a3b8', 'border-color': '#1e293b', background: '#0b1120' }}>{l}<Show when={lt?.guild}><span class="text-[8px] font-black" style={{ color: hueFor(lt!.guild) }}>[{lt!.prefix}]</span></Show></button>); }}</For></div>
                    </div>
                  </Show>
                </>)}</Show>
                <For each={['main', 'bonus', 'storage', 'extra'] as UpgradeGroup[]}>{group => (<div class="flex flex-col gap-1.5 pt-2 border-t border-[#1e293b]"><span class="text-[10px] font-black uppercase tracking-[0.18em] text-slate-400">{GROUP_LABEL[group]}</span><div class="grid grid-cols-1 md:grid-cols-2 gap-2"><For each={UPGRADES.filter(u => u.group === group)}>{u => <UpgradeRow id={u.id} />}</For></div></div>)}</For>
              </Panel>
            </Show>
            <Panel title={`Tower damage ramp${selected() ? ` - ${selected()}` : ''}`} icon={<Timer size={15} />} accent="#ffaa00" note="base damage multiplier per minute">
              <Show when={selStats()} fallback={<p class="text-[11px] text-slate-500">Select a territory to see its ramp.</p>}>{st => (<div class="grid grid-cols-7 gap-1"><For each={TOWER_RAMP}>{(m, i) => (<div class="rounded-md border border-[#1e293b] bg-[#020617] px-1 py-1.5 text-center"><div class="text-[8px] font-black text-slate-500">{i() + 1}m</div><div class="text-[10px] font-mono font-black text-amber-300">{m}×</div><div class="text-[8px] font-mono text-slate-400">{fmtShort(st().damage * m)}</div></div>)}</For></div>)}</Show>
            </Panel>
          </div>
        </div>
      </Show>

      {/* ================= ECONOMY ================= */}
      <Show when={tab() === 'economy'}>
        <Panel title="Per-territory ledger" icon={<Coins size={15} />} accent="#34d399" note="gain / loss / net in separate columns · click a row button to jump to the planner"
          right={<button onClick={() => setShowFormula(v => !v)} class="shrink-0 flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#334155] bg-[#020617] text-[9px] font-black uppercase tracking-widest text-slate-300 hover:text-white"><Info size={11} /> Score formula</button>}>
          <Show when={showFormula()}><div class="rounded-lg border border-cyan-500/30 bg-cyan-500/8 p-3"><p class="text-[12px] text-cyan-100 leading-relaxed font-mono">{SCORE_FORMULA}</p></div></Show>
          <Show when={sortedLedger().length > 0} fallback={<EmptyState accent="#34d399" icon={<Coins size={26} />} title="No territories" sub="Select the land you hold in the Planner tab, or import your guild." />}>
            <div>
              <table class="war-ledger text-left border-collapse">
                <colgroup>
                  <col style={{ width: '13%' }} />
                  <col style={{ width: '5.5%' }} />
                  <col style={{ width: '5.5%' }} />
                  <col style={{ width: '5.5%' }} />
                  {RESOURCES.map(() => (<><col style={{ width: '4.1%' }} /><col style={{ width: '4.1%' }} /><col style={{ width: '4.3%' }} /></>))}
                  <col style={{ width: '5%' }} />
                  <col style={{ width: '3%' }} />
                </colgroup>
                <thead>
                  <tr class="text-[9px] font-black uppercase tracking-widest text-slate-400 border-b border-[#1e293b]">
                    <SortTh k="name" label="Territory" />
                    <SortTh k="diff" label="Diff" />
                    <SortTh k="ehp" label="EHP" class="text-right" hue="#ff8888" />
                    <SortTh k="dps" label="DPS" class="text-right" hue="#ffcc66" />
                    <For each={RESOURCES}>{r => (
                      <th colSpan={3} class="text-center border-l border-[#1e293b]" style={{ color: RES_META[r].color }}>
                        <span class="flex items-center justify-center gap-1"><ResIcon res={r} size={10} /><span class="wl-hlabel">{RES_META[r].label}</span></span>
                        <div class="wl-sub text-slate-500"><span>gain</span><span>loss</span><span>net</span></div>
                      </th>
                    )}</For>
                    <SortTh k="score" label="Score" class="text-right" hue="#a5b4fc" />
                    <th />
                  </tr>
                </thead>
                <tbody>
                  <For each={sortedLedger()}>{t => (
                    <tr class="border-b border-[#131f36] last:border-0 transition-colors" style={{ background: selected() === t.name ? `${P()}14` : 'transparent' }}>
                      <td><span class="wl-nm font-bold text-white block truncate">{t.name}{t.name === plan().hq ? ' ♛' : ''}</span><span class="wl-sub2 block font-black uppercase tracking-wider text-slate-500 truncate">w{t.weight} · ×{t.stats.conn.mult.toFixed(2)}</span></td>
                      <td class="wl-diff font-black uppercase" style={{ color: t.stats.difficulty.color }} title={`${t.stats.difficulty.label} (${t.stats.difficulty.total})`}>{DIFF_SHORT[t.stats.difficulty.label] || t.stats.difficulty.label}</td>
                      <td class="wl-num text-right font-mono font-bold text-[#ff8888]">{fmtShort(t.stats.ehp)}</td>
                      <td class="wl-num text-right font-mono font-bold text-[#ffcc66]">{fmtShort(t.stats.dps)}</td>
                      <For each={RESOURCES}>{r => (<>
                        <td class="wl-num text-right font-mono text-emerald-400 border-l border-[#131f36]">{t.income[r] > 0 ? fmtShort(t.income[r]) : '0'}</td>
                        <td class="wl-num text-right font-mono text-rose-400">{t.upkeep[r] > 0 ? fmtShort(t.upkeep[r]) : '0'}</td>
                        <td class="wl-num text-right font-mono font-black" style={{ color: t.net[r] > 0 ? '#34d399' : t.net[r] < 0 ? '#fb7185' : '#64748b' }}>{t.net[r] === 0 ? '—' : (t.net[r] > 0 ? '+' : '') + fmtShort(t.net[r])}</td>
                      </>)}</For>
                      <td class="wl-num text-right font-mono font-bold" style={{ color: P() }}>{(t.stats.strength * t.weight).toFixed(1)}</td>
                      <td class="text-right"><button onClick={() => scrollToTerr(t.name)} class="wl-jump" title="Jump to planner"><Shield size={10} /></button></td>
                    </tr>
                  )}</For>
                </tbody>
              </table>
            </div>
          </Show>
        </Panel>
        <Panel title="HQ storage coverage" icon={<Layers size={15} />} accent="#a3e635" note="storage lives only on the HQ · sliders in Auto-plan">
          <div class="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-2">
            <For each={RESOURCES}>{r => { const cov = () => eco().coverage[r]; const target = r === 'emeralds' ? plan().emStorageHours : plan().resStorageHours; const ok = () => target === 0 || cov().net <= 0 || cov().hours >= target; const pct = () => cov().net <= 0 || target === 0 ? 100 : Math.min(100, (cov().hours / target) * 100); return (
              <div class="rounded-xl border p-3 flex flex-col gap-1.5" style={{ 'border-color': ok() ? `${RES_META[r].color}33` : '#fbbf2455', background: ok() ? `${RES_META[r].color}08` : 'rgba(245,158,11,.06)' }}>
                <div class="flex items-center justify-between gap-2"><span class="text-[10px] font-black uppercase tracking-widest flex items-center gap-1" style={{ color: RES_META[r].color }}><ResIcon res={r} size={13} />{RES_META[r].label}</span><Show when={!ok()}><AlertTriangle size={12} class="text-amber-400" /></Show></div>
                <span class="text-[16px] font-mono font-black" style={{ color: ok() ? '#34d399' : '#fbbf24' }}>{target === 0 ? 'off' : fmtHours(cov().hours)}</span>
                <div class="h-1.5 rounded-full bg-[#111827] overflow-hidden border border-[#1f2937]"><div class="h-full" style={{ width: `${pct()}%`, background: ok() ? RES_META[r].color : '#fbbf24' }} /></div>
                <span class="text-[9px] font-mono text-slate-400">HQ cap {fmtShort(cov().capacity)} · net {cov().net > 0 ? '+' : ''}{fmtShort(cov().net)}/h</span>
              </div>); }}</For>
          </div>
        </Panel>
      </Show>

      {/* ================= ATTACK ================= */}
      <Show when={tab() === 'attack'}>
        <div class="grid grid-cols-1 xl:grid-cols-2 gap-5 items-start">
          <Panel title="Suggested capture order" icon={<Swords size={15} />} accent="#fb7185" note="greedy border expansion - cheapest / weakest first">
            <Show when={attackOrder().length > 0} fallback={<EmptyState accent="#fb7185" icon={<Swords size={24} />} title="No border targets" sub="Add territories to the plan first." />}>
              <div class="flex flex-col gap-1 max-h-[420px] overflow-y-auto war-scroll pr-1">
                <For each={attackOrder()}>{(row, i) => (
                  <div class="flex items-center gap-2 rounded-lg border border-[#1e293b] bg-[#020617] px-2 py-1.5">
                    <span class="w-6 h-6 rounded-md flex items-center justify-center text-[10px] font-black shrink-0" style={{ background: '#fb7185', color: '#06101f' }}>{i() + 1}</span>
                    <button onClick={() => { setSelected(row.t.name); setTab('map'); setFocusReq({ name: row.t.name, n: Date.now() }); }} class="min-w-0 flex-1 text-left"><span class="block text-[11px] font-bold text-white truncate">{row.t.name}</span><span class="block text-[8px] font-black uppercase tracking-wider text-slate-500">{row.t.guild ? `[${row.t.prefix}] ${row.t.guild}` : 'unclaimed'} · {row.t.defences || '?'}</span></button>
                    <span class="text-[9px] font-mono text-emerald-300 shrink-0">{fmt(row.cost)}e</span>
                    <span class="text-[9px] font-mono text-sky-300 shrink-0">{row.timer}m</span>
                  </div>
                )}</For>
              </div>
            </Show>
          </Panel>
          <Panel title="Border targets" icon={<Target size={15} />} accent="#fb7185" note="every enemy tile touching your land">
            <div class="flex flex-col gap-2">
              <Slider label="Tax / hop" value={plan().taxPct} min={0} max={70} step={5} suffix="%" set={x => patch({ taxPct: x })} ticks={4} hue="#fb7185" />
              <div class="flex items-center gap-2"><span class="text-[11px] font-bold text-slate-400 w-[80px] shrink-0">Taxed hops</span><div class="flex gap-1"><For each={[1, 2, 3, 4, 5]}>{n => (<button onClick={() => patch({ taxHops: n })} class="w-7 h-7 rounded-md border text-[10px] font-black" style={seg(plan().taxHops === n, '#fb7185')}>{n}</button>)}</For></div><span class="text-[11px] font-mono font-bold text-rose-300 ml-auto">= +{effTax().toFixed(0)}%</span></div>
              <div class="flex flex-wrap gap-1"><For each={[['cost', 'Cost'], ['timer', 'Timer'], ['loot', 'Loot'], ['name', 'Name']] as ['cost' | 'timer' | 'loot' | 'name', string][]}>{([k, l]) => (<button onClick={() => setAttackKey(k)} class="px-2 py-1 rounded-md border text-[9px] font-black uppercase tracking-widest" style={seg(attackKey() === k, '#fb7185')}>{l}</button>)}</For></div>
              <div class="overflow-x-auto war-scroll max-h-[340px] overflow-y-auto">
                <table class="w-full text-left text-[11px] border-collapse min-w-[480px]">
                  <thead><tr class="text-[9px] font-black uppercase tracking-widest text-slate-400 border-b border-[#1e293b]"><th class="py-1.5 pr-2">Target</th><th class="py-1.5 pr-2">Def</th><th class="py-1.5 pr-2 text-right">Timer</th><th class="py-1.5 pr-2 text-right">Cost</th><th class="py-1.5 text-right">Loot ≈</th></tr></thead>
                  <tbody><For each={attackRows()}>{row => (<tr class="border-b border-[#131f36] last:border-0 cursor-pointer hover:bg-[#1e293b]/40" onClick={() => { setSelected(row.t.name); setTab('map'); setFocusReq({ name: row.t.name, n: Date.now() }); }}><td class="py-1.5 pr-2"><span class="font-bold text-white block truncate max-w-[160px]">{row.t.name}</span><span class="text-[8px] font-black uppercase tracking-wider text-slate-500">{row.t.guild ? `[${row.t.prefix}] ${row.t.guild}` : 'unclaimed'}</span></td><td class="py-1.5 pr-2 text-[9px] font-black uppercase" style={{ color: defIndex(row.t.defences) >= 0 ? TIER_COLORS[defIndex(row.t.defences)] : '#64748b' }}>{row.t.defences || '?'}</td><td class="py-1.5 pr-2 text-right font-mono text-sky-300">{row.timer}m</td><td class="py-1.5 pr-2 text-right font-mono text-emerald-300">{fmt(row.cost)}</td><td class="py-1.5 text-right font-mono text-amber-300">{fmtShort(row.loot)}</td></tr>)}</For></tbody>
                </table>
              </div>
            </div>
          </Panel>
        </div>
      </Show>

      {/* ================= AUTO ================= */}
      <Show when={tab() === 'auto'}>
        <div class="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
          <div class="xl:col-span-5">
            <Panel title="Optimiser" icon={<Wand2 size={15} />} accent={P()} note="deterministic · backbone & production-share aware">
              <div class="flex flex-col gap-2">
                <span class="text-[10px] font-black uppercase tracking-widest text-slate-400">Spend up to - per resource</span>
                <For each={RESOURCES}>{r => (<Slider label={RES_META[r].label} icon={<ResIcon res={r} size={13} />} value={plan().spend[r]} min={0} max={100} step={5} suffix="%" set={x => patch({ spend: { ...plan().spend, [r]: x } })} ticks={5} hue={RES_META[r].color} />)}</For>
              </div>
              <div class="pt-2 border-t border-[#1e293b] flex flex-col gap-2">
                <HoursSlider label="Emerald hrs" hours={plan().emStorageHours} set={h => patch({ emStorageHours: h })} hue="#34d399" icon={<ResIcon res="emeralds" size={13} />} />
                <HoursSlider label="Resource hrs" hours={plan().resStorageHours} set={h => patch({ resStorageHours: h })} hue="#a3e635" icon={<Layers size={13} />} />
              </div>
              <div class="flex flex-col gap-1.5 pt-2 border-t border-[#1e293b]">
                <Toggle on={plan().includeProduction} set={x => patch({ includeProduction: x })} label="Buy production upgrades" icon={<TrendingUp size={13} />} hue="#34d399" />
                <Toggle on={plan().includeStorage} set={x => patch({ includeStorage: x })} label="Buy extra storage beyond target" icon={<Layers size={13} />} hue="#a3e635" />
                <Toggle on={plan().notifyLoss} set={x => patch({ notifyLoss: x })} label="Notify when YOUR guild loses land" icon={<Bell size={13} />} hue="#fb7185" />
              </div>
              <div class="grid grid-cols-1 gap-1.5">
                <button onClick={() => runAuto('generate')} disabled={running()} class="flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-lg text-[10px] font-black uppercase tracking-widest disabled:opacity-50" style={{ background: P(), color: '#06101f' }}><Wand2 size={13} /> Generate plan (keep manual locks)</button>
                <button onClick={() => runAuto('regen')} disabled={running()} class="flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-lg border text-[10px] font-black uppercase tracking-widest disabled:opacity-50" style={seg(true)}><Zap size={13} /> Regenerate (keep importance)</button>
                <button onClick={unlockAll} disabled={!lockCount()} class="flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-amber-500/40 bg-amber-500/10 text-[10px] font-black uppercase tracking-widest text-amber-300 disabled:opacity-40"><Unlock size={12} /> Void all manual locks</button>
                <button onClick={() => { patch({ weight: suggestWeights(plan(), all(), zoneMap()) }, true); showToast('Importance re-scored 1-7 (HQ 7, neighbours 5, backbone 4-5, largest producers +1).', 'info'); }} class="flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-[#334155] bg-[#020617] text-[10px] font-bold text-slate-300 hover:text-white"><Gauge size={12} /> Auto-set importance</button>
              </div>
              <div class="rounded-lg border border-[#1e293b] bg-[#020617] p-2.5">
                <span class="text-[9px] font-black uppercase tracking-widest text-slate-400">How it decides</span>
                <ul class="text-[10px] text-slate-400 mt-1.5 flex flex-col gap-1 leading-snug">
                  <li>· HQ storage coverage pass FIRST.</li>
                  <li>· Backbone nodes & largest producers get extra defence weight.</li>
                  <li>· {SCORE_FORMULA}</li>
                  <li>· Lock modes: = exact, &gt; at least, &lt; at most.</li>
                  <li>· Manual locks always win over the optimiser.</li>
                  <li>· HQ only moves when unlocked.</li>
                </ul>
              </div>
            </Panel>
          </div>
          <div class="xl:col-span-7">
            <Panel title="Result" icon={<TrendingUp size={15} />} accent="#34d399" note={result() ? `${result()!.steps.length} upgrades placed` : 'run the optimiser'} right={<Show when={result()}><div class="flex items-center gap-1.5 shrink-0"><button onClick={revertRun} class="flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-amber-500/40 bg-amber-500/10 text-[9px] font-black uppercase tracking-widest text-amber-300"><Undo2 size={11} /> Revert</button><button onClick={() => setResult(null)} class="p-1.5 rounded-lg border border-[#334155] text-slate-400 hover:text-white"><X size={13} /></button></div></Show>}>
              <Show when={result()} fallback={<EmptyState accent="#34d399" icon={<Wand2 size={28} />} title="No run yet" sub="Select your land, set an HQ, then Generate." />}>{r => (<>
                <div class="grid grid-cols-3 gap-2"><StatTile label="Before" value={r().before.toFixed(1)} hue="#94a3b8" /><StatTile label="After" value={r().after.toFixed(1)} hue="#34d399" /><StatTile label="Upgrades" value={String(r().steps.length)} hue={P()} /></div>
                <div class="grid grid-cols-2 md:grid-cols-5 gap-2"><For each={RESOURCES}>{res => (<StatTile icon={<ResIcon res={res} size={10} />} label={`${RES_META[res].label} spent`} value={`${fmtShort(r().spent[res])}/h`} hue={RES_META[res].color} />)}</For></div>
                <div class="flex flex-col gap-1 max-h-[420px] overflow-y-auto war-scroll pr-1"><For each={r().steps.slice(0, 200)}>{s => (<div class="flex items-center gap-2 rounded-lg border border-[#1e293b] bg-[#020617] px-2 py-1.5"><ResIcon res={s.res} size={13} /><button onClick={() => scrollToTerr(s.name)} class="min-w-0 flex-1 text-left"><span class="block text-[11px] font-bold text-white truncate">{s.name}</span><span class="block text-[9px] font-semibold text-slate-400 truncate">{UP_BY_ID[s.upgrade]?.label} → {s.to}{s.reason ? ` · ${s.reason}` : ''}</span></button><span class="text-[9px] font-mono font-bold shrink-0" style={{ color: RES_META[s.res].color }}>{fmt(s.cost)}/h</span></div>)}</For></div>
              </>)}</Show>
            </Panel>
          </div>
        </div>
      </Show>

      {/* ================= SAVED PLANS ================= */}
      <Show when={tab() === 'plans'}>
        <div class="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
          <div class="xl:col-span-5">
            <Panel title="Save & share" icon={<Save size={15} />} accent="#22d3ee" note="export / import live here">
              <div class="flex gap-1.5"><input type="text" placeholder="Plan name…" value={planName()} onInput={e => setPlanName(e.currentTarget.value)} class="flex-1 bg-[#020617] border border-[#334155] rounded-lg px-2.5 py-1.5 text-[12px] font-bold text-white outline-none focus:border-slate-400" /><button onClick={saveCurrentPlan} class="shrink-0 flex items-center gap-1 px-3 rounded-lg text-[10px] font-black uppercase tracking-widest" style={{ background: P(), color: '#06101f' }}><Save size={12} /> Save</button></div>
              <div class="grid grid-cols-2 gap-1.5">
                <button onClick={() => setShareOpen(true)} class="flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-cyan-500/40 bg-cyan-500/10 text-[10px] font-black uppercase tracking-widest text-cyan-300"><Download size={12} /> Share plan+kit</button>
                <button onClick={() => { navigator.clipboard.writeText(encodePlan(plan(), false)); showToast('Plan-only code copied.', 'success'); }} class="flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-[#334155] bg-[#020617] text-[10px] font-black uppercase tracking-widest text-slate-300"><Copy size={12} /> Plan only</button>
                <button onClick={() => { navigator.clipboard.writeText(encodeKit(plan())); showToast('Kit-only code copied.', 'success'); }} class="flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-[#334155] bg-[#020617] text-[10px] font-black uppercase tracking-widest text-slate-300"><Cookie size={12} /> Kit only</button>
                <button onClick={exportText} class="flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-[#334155] bg-[#020617] text-[10px] font-black uppercase tracking-widest text-slate-300"><Download size={12} /> Download .txt</button>
              </div>
              <button onClick={() => { setImportText(''); setImportOpen(true); }} class="w-full flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-indigo-500/40 bg-indigo-500/10 text-[10px] font-black uppercase tracking-widest text-indigo-300"><Upload size={12} /> Import plan / kit</button>
            </Panel>
          </div>
          <div class="xl:col-span-7">
            <Panel title="Saved plans" icon={<FolderOpen size={15} />} accent={P()} right={<Chip hue={P()}>{savedPlans().length}</Chip>}>
              <Show when={savedPlans().length > 0} fallback={<EmptyState accent={P()} icon={<FolderOpen size={26} />} title="No saved plans" sub="Save the current plan to compare or reload it later." />}>
                <div class="flex flex-col gap-1.5 max-h-[480px] overflow-y-auto war-scroll pr-1">
                  <For each={savedPlans()}>{p => (
                    <div class="flex items-center gap-2 rounded-lg border border-[#1e293b] bg-[#020617] px-2.5 py-2">
                      <div class="min-w-0 flex-1"><span class="block text-[12px] font-bold text-white truncate">{p.name}</span><span class="block text-[9px] font-mono text-slate-500">{timeAgo(p.at)} · {p.plan?.owned?.length || 0} territories</span></div>
                      <button onClick={() => loadSavedPlan(p)} class="px-2.5 py-1.5 rounded-lg text-[9px] font-black uppercase tracking-widest" style={{ background: P(), color: '#06101f' }}>Load</button>
                      <button onClick={() => { navigator.clipboard.writeText(encodePlan(normalizePlan(p.plan))); showToast('Code copied.', 'success'); }} class="p-1.5 rounded-lg border border-[#334155] text-slate-300"><Copy size={11} /></button>
                      <button onClick={() => deleteSavedPlan(p.id)} class="p-1.5 rounded-lg border border-rose-500/35 text-rose-300"><Trash2 size={11} /></button>
                    </div>
                  )}</For>
                </div>
              </Show>
            </Panel>
          </div>
        </div>
      </Show>

      {/* ================= REFERENCE ================= */}
      <Show when={tab() === 'reference'}>
        <div class="grid grid-cols-1 xl:grid-cols-2 gap-5 items-start">
          <Panel title="Score & difficulty" icon={<Info size={15} />} accent="#38bdf8">
            <div class="rounded-lg border border-cyan-500/30 bg-cyan-500/8 p-3"><span class="text-[10px] font-black uppercase tracking-widest text-cyan-300">Strength score</span><p class="text-[12px] text-cyan-100 leading-relaxed font-mono mt-1">{SCORE_FORMULA}</p></div>
            <div class="grid grid-cols-2 gap-2"><StatTile label="Base damage" value={fmt(BASE.damage)} hue="#ffaa00" /><StatTile label="Base health" value={fmtShort(BASE.health)} hue="#ff5555" /><StatTile label="Base defence" value={`${BASE.defense}%`} hue="#22d3ee" /><StatTile label="Base atk speed" value={`${BASE.attackSpeed}/s`} hue="#a3e635" /></div>
            <div class="flex flex-col gap-1"><For each={DIFF_BANDS}>{b => (<div class="flex items-center justify-between gap-2 text-[12px] rounded-lg border px-2.5 py-1.5" style={{ 'border-color': `${b.color}33`, background: `${b.color}0a` }}><span class="font-black" style={{ color: b.color }}>{b.label}</span><span class="font-mono text-slate-300">≤ {b.max} main levels</span></div>)}</For></div>
          </Panel>
          <Panel title="Treasury & capture loot" icon={<TrendingUp size={15} />} accent="#ffaa00">
            <div class="overflow-x-auto war-scroll"><table class="w-full text-left text-[12px] border-collapse"><thead><tr class="text-[10px] font-black uppercase tracking-widest text-slate-300 border-b border-[#334155]"><th class="py-2 pr-3">Tier</th><th class="py-2 pr-3">Base</th><th class="py-2 pr-3">Reached</th><th class="py-2">Loot</th></tr></thead><tbody><For each={TREASURY_TIERS}>{(t, i) => (<tr class="border-b border-[#1e293b] last:border-0"><td class="py-2 pr-3 font-bold" style={{ color: TIER_COLORS[i()] }}>{t.label}</td><td class="py-2 pr-3 font-mono text-amber-300">{t.pct}%</td><td class="py-2 pr-3 text-slate-300">{t.time}</td><td class="py-2 font-mono text-emerald-300">≈{fmt(CAPTURE_LOOT[i()].emeralds)}e</td></tr>)}</For></tbody></table></div>
            <p class="text-[11px] text-slate-400 leading-relaxed">Plans assume Low treasury unless a territory override is set in the tower editor.</p>
          </Panel>
          <For each={['main', 'bonus', 'storage', 'extra'] as UpgradeGroup[]}>{group => (<Panel title={GROUP_LABEL[group]} icon={<Layers size={15} />} accent={P()}><For each={UPGRADES.filter(u => u.group === group)}>{u => (<div class="rounded-lg border border-[#1e293b] bg-[#020617] p-2.5"><div class="flex items-center justify-between gap-2 flex-wrap"><span class="text-[13px] font-black text-white">{u.label}</span><span class="text-[10px] font-black uppercase tracking-widest flex items-center gap-1" style={{ color: RES_META[u.cost].color }}><ResIcon res={u.cost} size={12} />{RES_META[u.cost].label}{u.territoryCap ? ` · max ${u.territoryCap}` : ''}</span></div><p class="text-[11px] text-slate-400 leading-snug mt-0.5">{u.desc}</p></div>)}</For></Panel>)}</For>
        </div>
      </Show>

      {/* ================= WAR KIT ================= */}
      <Show when={tab() === 'kit'}>
        <div class="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
          <div class="xl:col-span-8">
            <Panel title="War kit" icon={<Cookie size={15} />} accent="#fb7185" note="recipes travel inside the plan code" right={<div class="flex items-center gap-1.5 shrink-0"><Show when={plan().consumables.length > 0}><button onClick={clearKit} class="flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-rose-500/35 bg-rose-500/10 text-[9px] font-black uppercase tracking-widest text-rose-300"><X size={11} /> Clear</button></Show><button onClick={openPicker} class="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-widest" style={{ background: P(), color: '#06101f' }}><Plus size={12} /> Add crafts</button></div>}>
              <Show when={plan().consumables.length > 0} fallback={<EmptyState accent="#fb7185" icon={<Cookie size={28} />} title="Nothing in the kit" sub="Pick saved crafts to embed in the plan." action="Add crafts" onAction={openPicker} />}>
                <div class="grid grid-cols-1 md:grid-cols-2 gap-2"><For each={plan().consumables}>{c => { const inProfile = () => !!recipeExists(props.currentPlayer?.builds || [], c); return (
                  <div class="rounded-xl border border-[#1e293b] bg-[#020617] p-3 flex flex-col gap-2">
                    <div class="flex items-center gap-2"><span class="p-1.5 rounded-lg bg-rose-500/12 text-rose-300 border border-rose-500/30 shrink-0">{kindIcon(c.category, 14)}</span><div class="min-w-0 flex-1"><span class="text-[13px] font-black text-white block truncate">{c.name}</span><span class="text-[9px] font-mono text-slate-400">{craftMetaLine(c)}</span></div><Show when={inProfile()}><span class="text-[8px] font-black uppercase px-1.5 py-0.5 rounded border border-emerald-500/40 bg-emerald-500/10 text-emerald-300">in profile</span></Show></div>
                    <div class="grid grid-cols-2 gap-1.5 mt-auto"><button onClick={() => openConsumable(c)} class="flex items-center justify-center gap-1.5 px-2 py-2 rounded-lg text-[10px] font-black uppercase tracking-widest" style={{ background: P(), color: '#06101f' }}><Wand2 size={12} /> Open</button><Show when={!inProfile()} fallback={<button onClick={() => removeConsumable(c.key)} class="flex items-center justify-center gap-1.5 px-2 py-2 rounded-lg border border-rose-500/35 bg-rose-500/10 text-[10px] font-black uppercase tracking-widest text-rose-300"><X size={12} /> Remove</button>}><button onClick={() => saveRecipeToProfile(c)} class="flex items-center justify-center gap-1.5 px-2 py-2 rounded-lg border border-emerald-500/40 bg-emerald-500/10 text-[10px] font-black uppercase tracking-widest text-emerald-300"><Download size={12} /> Save</button></Show></div>
                  </div>); }}</For></div>
              </Show>
            </Panel>
          </div>
          <div class="xl:col-span-4"><Panel title="The kit travels with the plan" icon={<Download size={15} />} accent="#22d3ee"><p class="text-[12px] text-slate-300 leading-relaxed">Every recipe is embedded in full. Importers get them saved to a "War plan" folder automatically.</p><InfoRow label="Recipes in kit" value={plan().consumables.length} color="#fb7185" /><InfoRow label="Saved crafts" value={craftPoolCount()} color="#38bdf8" /></Panel></div>
        </div>
      </Show>

      {/* ================= MODALS ================= */}
      <Show when={pickerOpen()}>
        <div class="fixed inset-0 z-[300] flex items-center justify-center bg-black/65 backdrop-blur-sm p-4" onClick={() => setPickerOpen(false)}>
          <div class="bg-[#0f172a] border border-rose-500/40 rounded-2xl p-6 shadow-2xl flex flex-col gap-4 w-full max-w-2xl" onClick={e => e.stopPropagation()}>
            <div class="flex items-center justify-between"><h3 class="text-white font-black tracking-widest uppercase text-sm flex items-center gap-2"><Cookie size={16} class="text-rose-400" /> Add to war kit</h3><button onClick={() => setPickerOpen(false)} class="text-slate-400 hover:text-white"><X size={18} /></button></div>
            <div class="flex flex-wrap items-center gap-2"><div class="relative flex-1 min-w-[180px]"><Search size={13} class="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-500" /><input type="text" placeholder="Search crafts…" value={pickerQuery()} onInput={e => setPickerQuery(e.currentTarget.value)} class="w-full bg-[#020617] border border-[#334155] rounded-lg pl-8 pr-2 py-1.5 text-[12px] font-bold text-white outline-none" /></div><div class="flex gap-1"><button onClick={() => setPickerKind('consumable')} class="px-2.5 py-1.5 rounded-md border text-[9px] font-black uppercase" style={seg(pickerKind() === 'consumable', '#fb7185')}>Consumables</button><button onClick={() => setPickerKind('all')} class="px-2.5 py-1.5 rounded-md border text-[9px] font-black uppercase" style={seg(pickerKind() === 'all', '#fb7185')}>All</button></div></div>
            <div class="flex flex-col gap-1.5 max-h-[380px] overflow-y-auto war-scroll pr-1"><For each={pickerRows()}>{b => { const picked = () => pickerPicked().includes(b.id); const already = () => isInPlan(b); return (<button onClick={() => !already() && togglePick(b.id)} disabled={already()} class="flex items-center gap-2.5 rounded-lg border px-2.5 py-2 text-left disabled:opacity-55" style={picked() ? { 'border-color': '#fb718588', background: 'rgba(251,113,133,.12)' } : { 'border-color': '#1e293b', background: '#020617' }}><span class="w-5 h-5 rounded border-2 flex items-center justify-center shrink-0" style={{ 'border-color': already() ? '#34d399' : picked() ? '#fb7185' : '#475569', background: already() ? '#34d399' : picked() ? '#fb7185' : 'transparent' }}><Show when={picked() || already()}><Check size={11} class="text-[#06101f]" stroke-width={4} /></Show></span><span class="min-w-0 flex-1"><span class="block text-[12px] font-bold text-white truncate">{b.name}</span><span class="block text-[9px] font-mono text-slate-500 truncate">{craftMetaLine(b)}</span></span></button>); }}</For></div>
            <div class="flex justify-end gap-2 pt-3 border-t border-[#1e293b]"><button onClick={() => setPickerOpen(false)} class="px-4 py-2 text-xs font-bold bg-[#111827] border border-[#334155] rounded-lg text-white">Cancel</button><button onClick={addPickedCrafts} disabled={!pickerPicked().length} class="px-4 py-2 text-xs font-black uppercase rounded-lg disabled:opacity-40" style={{ background: P(), color: '#06101f' }}>Add ({pickerPicked().length})</button></div>
          </div>
        </div>
      </Show>
      <Show when={shareOpen()}>
        <div class="fixed inset-0 z-[300] flex items-center justify-center bg-black/65 backdrop-blur-sm p-4" onClick={() => setShareOpen(false)}>
          <div class="bg-[#0f172a] border border-cyan-500/40 rounded-2xl p-6 shadow-2xl flex flex-col gap-4 w-full max-w-lg" onClick={e => e.stopPropagation()}>
            <div class="flex items-center justify-between"><h3 class="text-white font-black tracking-widest uppercase text-sm flex items-center gap-2"><Download size={16} class="text-cyan-400" /> Share plan</h3><button onClick={() => setShareOpen(false)} class="text-slate-400 hover:text-white"><X size={18} /></button></div>
            <textarea readonly rows={5} value={shareCode()} class="w-full bg-[#020617] border border-[#334155] rounded-lg px-3 py-2.5 text-[11px] font-mono text-cyan-200 outline-none resize-none war-scroll" />
            <div class="flex flex-wrap justify-end gap-2 pt-3 border-t border-[#1e293b]"><button onClick={exportText} class="px-4 py-2 text-xs font-bold bg-[#111827] border border-[#334155] rounded-lg text-white">Download .txt</button><button onClick={() => { navigator.clipboard.writeText(shareCode()); setShareCopied(true); setTimeout(() => setShareCopied(false), 2200); }} class="flex items-center gap-1.5 px-4 py-2 text-xs font-black uppercase rounded-lg" style={{ background: P(), color: '#06101f' }}><Show when={shareCopied()} fallback={<Copy size={13} />}><Check size={13} /></Show>{shareCopied() ? 'Copied' : 'Copy code'}</button></div>
          </div>
        </div>
      </Show>
      <Show when={importOpen()}>
        <div class="fixed inset-0 z-[300] flex items-center justify-center bg-black/65 backdrop-blur-sm p-4" onClick={() => setImportOpen(false)}>
          <div class="bg-[#0f172a] border border-indigo-500/40 rounded-2xl p-6 shadow-2xl flex flex-col gap-4 w-full max-w-lg" onClick={e => e.stopPropagation()}>
            <div class="flex items-center justify-between"><h3 class="text-white font-black tracking-widest uppercase text-sm flex items-center gap-2"><Upload size={16} class="text-indigo-400" /> Import plan / kit</h3><button onClick={() => setImportOpen(false)} class="text-slate-400 hover:text-white"><X size={18} /></button></div>
            <textarea rows={4} value={importText()} onInput={e => setImportText(e.currentTarget.value)} placeholder="WTWAR2:… or WTKIT1:…" class="w-full bg-[#020617] border border-[#334155] rounded-lg px-3 py-2.5 text-[11px] font-mono text-slate-200 outline-none resize-none war-scroll" />
            <Show when={importPreview()}>{pv => (<Show when={!pv().bad} fallback={<div class="rounded-lg border border-rose-500/40 bg-rose-500/10 p-2.5 text-[11px] text-rose-200 flex items-center gap-2"><AlertTriangle size={13} /> Not a valid code.</div>}>
              <div class="rounded-lg border border-emerald-500/35 bg-emerald-500/8 p-3 flex flex-col gap-1"><span class="text-[12px] font-black text-emerald-300 flex items-center gap-1.5"><Check size={13} /> Valid · {(pv() as any).known} territories · {(pv() as any).upgrades} upgrades · {(pv() as any).recipes} recipes</span>
                <Show when={(pv() as any).diff.length > 0}><span class="text-[10px] font-black uppercase tracking-widest text-amber-300 mt-1">{(pv() as any).diff.length} level changes vs current:</span><div class="max-h-[140px] overflow-y-auto war-scroll flex flex-col gap-0.5"><For each={(pv() as any).diff.slice(0, 40)}>{d => (<span class="text-[10px] font-mono text-slate-300">{d.name} · {UP_BY_ID[d.id]?.label || d.id}: {d.from} → {d.to}</span>)}</For></div></Show>
              </div>
            </Show>)}</Show>
            <div class="flex justify-end gap-2 pt-3 border-t border-[#1e293b]"><button onClick={() => setImportOpen(false)} class="px-4 py-2 text-xs font-bold bg-[#111827] border border-[#334155] rounded-lg text-white">Cancel</button><button onClick={applyImport} disabled={!importPreview() || (importPreview() as any)?.bad} class="px-4 py-2 text-xs font-black uppercase rounded-lg disabled:opacity-40" style={{ background: P(), color: '#06101f' }}>Import</button></div>
          </div>
        </div>
      </Show>
      <Show when={histFull()}>
        <div class="fixed inset-0 z-[300] flex items-center justify-center bg-black/75 backdrop-blur-sm p-4" onClick={() => setHistFull(false)}>
          <div class="bg-[#0f172a] border border-[#38bdf8]/40 rounded-2xl p-6 shadow-2xl flex flex-col gap-4 w-full max-w-4xl max-h-[92vh] overflow-y-auto war-scroll" onClick={e => e.stopPropagation()}>
            <div class="flex items-center justify-between"><h3 class="text-white font-black tracking-widest uppercase text-sm flex items-center gap-2"><History size={16} class="text-sky-400" /> Storage history - {histName()}</h3><button onClick={() => setHistFull(false)} class="text-slate-400 hover:text-white"><X size={18} /></button></div>
            <div class="flex flex-wrap gap-1"><For each={RESOURCES}>{r => (<button onClick={() => setHistResSet(s => s.includes(r) ? (s.length > 1 ? s.filter(x => x !== r) : s) : [...s, r])} class="flex items-center gap-1 px-2 py-1 rounded-md border text-[9px] font-black uppercase" style={histResSet().includes(r) ? { 'border-color': `${RES_META[r].color}88`, background: `${RES_META[r].color}1f`, color: '#fff' } : { 'border-color': '#1e293b', color: '#94a3b8' }}><ResIcon res={r} size={12} />{RES_META[r].label}</button>)}</For></div>
            <HistoryChart points={histPoints} resSet={histResSet} name={histName} tall />
            <div class="pt-2 border-t border-[#1e293b] flex flex-col gap-2">
              <span class="text-[10px] font-black uppercase tracking-widest text-slate-400 flex items-center gap-1.5"><Crown size={11} /> Meta graph - HQ stores per guild</span>
              <MetaHqChart history={history} />
            </div>
          </div>
        </div>
      </Show>
      <Show when={histClearAsk()}>
        <div class="fixed inset-0 z-[310] flex items-center justify-center bg-black/65 backdrop-blur-sm p-4" onClick={() => setHistClearAsk(false)}>
          <div class="bg-[#0f172a] border border-rose-500/40 rounded-2xl p-6 shadow-2xl flex flex-col gap-4 w-full max-w-sm" onClick={e => e.stopPropagation()}>
            <h3 class="text-white font-black tracking-widest uppercase text-sm flex items-center gap-2"><Trash2 size={16} class="text-rose-400" /> Clear history data?</h3>
            <p class="text-[12px] text-slate-300 leading-relaxed">This clears the recorded samples for <strong class="text-white">{histName()}</strong> only. The territory stays in the list.</p>
            <div class="flex justify-end gap-2 pt-3 border-t border-[#1e293b]"><button onClick={() => setHistClearAsk(false)} class="px-4 py-2 text-xs font-bold bg-[#111827] border border-[#334155] rounded-lg text-white">Cancel</button><button onClick={clearHistory} class="px-4 py-2 text-xs font-black uppercase rounded-lg bg-rose-600/20 text-rose-300 border border-rose-500/50">Clear data</button></div>
          </div>
        </div>
      </Show>
      <div class="flex items-center justify-center gap-2 pt-1 text-[9px] font-black uppercase tracking-[0.28em] text-slate-700"><Shield size={11} /> Live territory graph · backbone planning · HQ-only storage</div>
    </div>
  );
}