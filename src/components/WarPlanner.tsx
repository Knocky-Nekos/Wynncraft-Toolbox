import { createSignal, createMemo, createEffect, onMount, onCleanup, Show, For } from 'solid-js';
import {
  Shield, Crown, MapPin, Coins, TrendingUp, Zap, Wand2, RefreshCw, Search,
  Timer, Swords, Info, AlertTriangle, Check, X, RotateCcw, Copy,
  ChevronRight, Layers, Gauge, Plus, Map as MapIcon, ZoomIn, ZoomOut,
  Maximize2, Crosshair, Locate, Globe, Eye, EyeOff, Grid3x3, Flag, Users
} from 'lucide-solid';
import { showToast } from '../store/toastStore';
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
const zeroBag = (): Record<Res, number> => ({ emeralds: 0, ore: 0, wood: 0, fish: 0, crops: 0 });

// The API uses UPPERCASE SINGULAR types ("EMERALD", "CROP"). Map every spelling
// onto our lowercase plural keys so nothing is silently dropped.
const RES_ALIAS: Record<string, Res> = {
  emerald: 'emeralds', emeralds: 'emeralds',
  ore: 'ore', ores: 'ore',
  wood: 'wood', woods: 'wood',
  fish: 'fish', fishes: 'fish',
  crop: 'crops', crops: 'crops'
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
  territoryCap?: number; difficulty?: boolean; format?: (v: number) => string;
}
const MAIN_COSTS = [100, 300, 600, 1200, 2400, 4800, 8400, 12000, 15600, 19200, 22800];
const STORAGE_PCT = [100, 300, 700, 1400, 3300, 7900];
const shortNum = (v: number) =>
  v >= 1_000_000 ? `${(v / 1_000_000).toFixed(2)}M` : v >= 1000 ? `${Math.round(v / 1000)}k` : String(v);

const UPGRADES: UpgradeDef[] = [
  { id: 'damage', label: 'Damage', group: 'main', cost: 'ore', costs: MAIN_COSTS, difficulty: true,
    effects: [2800, 3600, 4400, 5200, 6000, 6800, 7600, 8400, 9200, 10000, 10800],
    unit: 'damage / hit', desc: 'Base tower damage. Also scales aura and volley.' },
  { id: 'attackSpeed', label: 'Attack Speed', group: 'main', cost: 'crops', costs: MAIN_COSTS, difficulty: true,
    effects: [0.75, 1, 1.25, 1.6, 2, 2.5, 3, 3.6, 3.8, 4.2, 4.7],
    unit: 'attacks / sec', desc: 'More hits per second. Interrupts aura dodging.' },
  { id: 'health', label: 'Health', group: 'main', cost: 'wood', costs: MAIN_COSTS, difficulty: true,
    effects: [450000, 600000, 750000, 960000, 1200000, 1500000, 1860000, 2220000, 2580000, 2940000, 3300000],
    unit: 'raw HP', desc: 'Raw tower health. Synergises with defence.', format: shortNum },
  { id: 'defense', label: 'Defence', group: 'main', cost: 'fish', costs: MAIN_COSTS, difficulty: true,
    effects: [40, 55, 62.5, 70, 75, 79, 82, 84, 86, 88, 90],
    unit: '% negated', desc: 'Percentage of incoming damage removed.' },
  { id: 'minions', label: 'Stronger Minions', group: 'bonus', cost: 'wood',
    costs: [200, 400, 800, 1600], effects: [150, 200, 250, 300], unit: '% mob damage',
    desc: 'Cheap. Mostly matters against solo / duo attackers.' },
  { id: 'multi', label: 'Tower Multi-Attack', group: 'bonus', cost: 'fish', territoryCap: 5,
    costs: [4800], effects: [2], unit: 'targets', desc: 'Tower hits 2 players. Max 5 territories per guild - HQ and key chokes only.' },
  { id: 'aura', label: 'Tower Aura', group: 'bonus', cost: 'crops',
    costs: [800, 1600, 3200], effects: [24, 18, 12], unit: 'sec between casts',
    desc: 'Ground burst, near half of arena, 0.8x-2x tower damage.' },
  { id: 'volley', label: 'Tower Volley', group: 'bonus', cost: 'ore',
    costs: [200, 400, 800], effects: [20, 15, 10], unit: 'sec between casts',
    desc: 'Explosive arrows, back half, 0.8x-2x tower damage as TRUE damage.' },
  { id: 'gatherXp', label: 'Gathering XP', group: 'extra', cost: 'wood',
    costs: [600, 1300, 2000, 2700, 3400, 5500, 10000, 20000], effects: [10, 20, 30, 40, 50, 60, 80, 100],
    unit: '% gathering XP', desc: 'Temporary boost while members level professions here.' },
  { id: 'mobXp', label: 'Mob XP', group: 'extra', cost: 'fish',
    costs: [600, 1200, 2000, 2400, 3000, 5000, 10000, 20000], effects: [10, 20, 30, 40, 50, 60, 80, 100],
    unit: '% combat XP', desc: 'Grind-spot territories. Also farms guild XP faster.' },
  { id: 'mobDamage', label: 'Mob Damage', group: 'extra', cost: 'crops',
    costs: [600, 1200, 2000, 2400, 3000, 5000, 10000, 20000], effects: [10, 20, 40, 50, 80, 120, 160, 200],
    unit: '% damage to mobs', desc: 'Pair with Mob XP on grind spots.' },
  { id: 'pvpDamage', label: 'PvP Damage', group: 'extra', cost: 'ore',
    costs: [600, 1200, 2000, 2400, 3000, 5000, 10000, 20000], effects: [5, 10, 15, 20, 25, 40, 65, 80],
    unit: '% damage to players', desc: 'Niche - warding hunters off a grind spot.' },
  { id: 'xpSeeking', label: 'XP Seeking', group: 'extra', cost: 'emeralds', territoryCap: 5,
    costs: [100, 200, 400, 800, 1600, 3200, 6400, 9600, 12800],
    effects: [36000, 66000, 120000, 228000, 456000, 900000, 1740000, 2500000, 3360000],
    unit: 'guild XP / hour', desc: 'Passive guild XP. Max 5 territories.', format: shortNum },
  { id: 'tomeSeeking', label: 'Tome Seeking', group: 'extra', cost: 'fish',
    costs: [400, 3200, 6400], effects: [0.15, 1.2, 2.4], unit: '% chance / hour',
    desc: 'Chance of a guild tome each hour.' },
  { id: 'emeraldSeeking', label: 'Emerald Seeking', group: 'extra', cost: 'wood',
    costs: [200, 300, 1600, 3200, 6400], effects: [0.3, 3, 6, 12, 24], unit: '% chance / hour',
    desc: 'Chance of 2048 emeralds each hour.' },
  { id: 'resStorage', label: 'Resource Storage', group: 'storage', cost: 'emeralds',
    costs: [400, 800, 2000, 5000, 16000, 48000], effects: STORAGE_PCT, unit: '% capacity',
    desc: 'Base 300 of each resource. Raise on producers and HQ.' },
  { id: 'emStorage', label: 'Emerald Storage', group: 'storage', cost: 'wood',
    costs: [200, 400, 1000, 2500, 8000, 24000], effects: STORAGE_PCT, unit: '% capacity',
    desc: 'Base 3000 emeralds. Raise on cities and HQ.' },
  { id: 'effRes', label: 'Efficient Resources', group: 'storage', cost: 'emeralds',
    costs: [6000, 12000, 24000, 48000, 96000, 192000], effects: [50, 100, 150, 200, 250, 300],
    unit: '% resource output', desc: 'Scarce-resource producers. Rarely worth past level 4.' },
  { id: 'effEm', label: 'Efficient Emeralds', group: 'storage', cost: 'ore',
    costs: [2000, 8000, 32000], effects: [35, 100, 300], unit: '% emerald output',
    desc: 'City territories (double base emeralds).' },
  { id: 'rateRes', label: 'Resource Rate', group: 'storage', cost: 'emeralds',
    costs: [6000, 18000, 32000], effects: [50, 100, 300], unit: '% resource output',
    desc: 'Stacks with Efficient Resources on scarce producers.' },
  { id: 'rateEm', label: 'Emerald Rate', group: 'storage', cost: 'crops',
    costs: [2000, 8000, 32000], effects: [50, 100, 300], unit: '% emerald output',
    desc: 'City territories.' }
];
const UP_BY_ID: Record<string, UpgradeDef> = Object.fromEntries(UPGRADES.map(u => [u.id, u]));
const maxLevel = (id: string) => UP_BY_ID[id]?.costs.length || 0;
const levelCost = (id: string, level: number) => level <= 0 ? 0 : (UP_BY_ID[id]?.costs[Math.min(level, maxLevel(id)) - 1] || 0);
const levelEffect = (id: string, level: number) => level <= 0 ? 0 : (UP_BY_ID[id]?.effects[Math.min(level, maxLevel(id)) - 1] || 0);

const BASE = { damage: 2000, health: 300000, defense: 10, attackSpeed: 0.5 };
const BASE_STORAGE = { resource: 300, emeralds: 3000 };

const DIFF_BANDS = [
  { label: 'Very Low', max: 10, color: '#55ff55' },
  { label: 'Low', max: 20, color: '#9dff9d' },
  { label: 'Medium', max: 30, color: '#ffff55' },
  { label: 'High', max: 38, color: '#ffaa00' },
  { label: 'Very High', max: 44, color: '#ff5555' }
];
function difficultyOf(levels: Record<string, number>) {
  const total = ['damage', 'attackSpeed', 'health', 'defense'].reduce((a, k) => a + (Number(levels?.[k]) || 0), 0);
  const band = DIFF_BANDS.find(b => total <= b.max) || DIFF_BANDS[DIFF_BANDS.length - 1];
  return { total, label: band.label, color: band.color };
}

const TREASURY_TIERS = [
  { label: 'Very Low', pct: 0, time: 'instant' },
  { label: 'Low', pct: 10, time: '1 hour' },
  { label: 'Medium', pct: 20, time: '1 day' },
  { label: 'High', pct: 25, time: '5 days' },
  { label: 'Very High', pct: 30, time: '12 days' }
];
// tier% * (1 - max(0, distance - 2) * 0.15), floored at 0.
const treasuryPct = (tier: number, distance: number) =>
  (TREASURY_TIERS[Math.max(0, Math.min(4, tier))]?.pct || 0) * Math.max(0, 1 - Math.max(0, distance - 2) * 0.15);

// average loot gained when capturing a territory, by its treasury tier.
// Used only as a fallback when the API has no live stored amounts.
const CAPTURE_LOOT = [
  { emeralds: 600, resource: 200 },
  { emeralds: 900, resource: 300 },
  { emeralds: 2000, resource: 700 },
  { emeralds: 3000, resource: 1200 },
  { emeralds: 5000, resource: 1500 }
];

const attackBaseCost = (owned: number) => owned <= 0 ? 0 : owned === 1 ? 200 : owned === 2 ? 800 : owned === 3 ? 2000 : 4000;
const attackCost = (owned: number, taxPct: number) => Math.round(attackBaseCost(owned) * (1 + Math.max(0, taxPct) / 100));
const attackMinutes = (distance: number) => 2 + Math.max(0, distance - 1);
const TOWER_RAMP = [1.2, 1.4, 1.7, 2, 2.4, 2.8, 3.4, 4.2, 5.2, 6.2, 7.8, 9.4, 11];

// ---------------------------------------------------------------------------
// WORLD MAP GEOMETRY (same tiles / layout as the World Map tab)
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
  { id: 'light', label: 'Realm of Light', hue: '#ffdf71',
    world: { x1: rx(-3), z1: rx(-13), x2: rxE(-2), z2: rxE(-12) },
    dx: 0, dz: (MAIN_BOUNDS.z1 - GAP - 1024) - rx(-13),
    tiles: one('map-realm-of-light.png', rx(-3), rx(-13), rxE(-2), rxE(-12)) },
  { id: 'void', label: 'The Void', hue: '#c084fc',
    world: { x1: rx(26), z1: rx(-10), x2: rxE(27), z2: rxE(-7) },
    dx: LEFT_X - rx(26), dz: MAIN_BOUNDS.z1 - rx(-10),
    tiles: one('map-void.png', rx(26), rx(-10), rxE(27), rxE(-7)) },
  { id: 'death', label: "Death's Realm", hue: '#fb7185',
    world: { x1: rx(0), z1: rx(-16), x2: rxE(1), z2: rxE(-15) },
    dx: LEFT_X - rx(0), dz: (MAIN_BOUNDS.z1 + 2048 + GAP) - rx(-16),
    tiles: one('map-deaths-realm.png', rx(0), rx(-16), rxE(1), rxE(-15)) },
  { id: 'strange', label: 'Strange Forest', hue: '#84cc16',
    world: { x1: rx(48), z1: rx(45), x2: rxE(49), z2: rxE(47) },
    dx: LEFT_X - rx(48), dz: (MAIN_BOUNDS.z1 + 2048 + GAP + 1024 + GAP) - rx(45),
    tiles: one('map-shattered-minds-strange-forest.png', rx(48), rx(45), rxE(49), rxE(47)) }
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
  const fin = () => { if (--pending <= 0) { /* all settled */ } tileSubs.forEach(f => { try { f(); } catch { /* gone */ } }); };
  for (const f of files) {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => { tileImgs[f] = img; fin(); };
    img.onerror = fin;
    img.src = '/wynncraft/map/' + f;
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
// TERRITORY GRAPH + PLAN
// ---------------------------------------------------------------------------
type TerrKind = 'standard' | 'city' | 'double' | 'rainbow' | 'duo';
const KIND_META: Record<TerrKind, { label: string; hue: string; note: string }> = {
  standard: { label: 'Standard', hue: '#94a3b8', note: '9,000 emeralds + 3,600 of one resource per hour.' },
  city: { label: 'City', hue: '#34d399', note: 'Double emeralds (18,000/h). Put Efficient Emeralds + Emerald Rate here.' },
  double: { label: 'Double resource', hue: '#f59e0b', note: '7,200 of its resource per hour. Prime Efficient Resources target.' },
  rainbow: { label: 'Rainbow', hue: '#e879f9', note: '900 of every resource + 1,800 emeralds/h. Low emeralds - slows attacks.' },
  duo: { label: 'Duo', hue: '#22d3ee', note: '3,600 of two resources + 9,000 emeralds/h (Maltic Coast).' }
};
interface Terr {
  name: string; links: string[]; production: Partial<Record<Res, number>>; assumed: boolean;
  guild: string; prefix: string; isHq: boolean; treasuryLabel: string | null;
  defences: string | null; acquired: string | null; rect: Rect | null; kind: TerrKind;
  live: Partial<Record<Res, LiveRes>>;
}
interface WarPlan {
  hq: string | null; owned: string[];
  levels: Record<string, Record<string, number>>;
  weight: Record<string, number>; treasury: Record<string, number>;
  taxPct: number; spendPct: number; includeEconomy: boolean;
}
const emptyPlan = (): WarPlan => ({
  hq: null, owned: [], levels: {}, weight: {}, treasury: {}, taxPct: 40, spendPct: 85, includeEconomy: true
});
const RES_SET = new Set<string>(RESOURCES);
const treasuryIndex = (label: any) => {
  const n = String(label || '').toUpperCase().replace(/[\s_-]/g, '');
  const i = TREASURY_TIERS.findIndex(t => t.label.toUpperCase().replace(/\s/g, '') === n);
  return i < 0 ? 1 : i;
};
function rectOf(t: any): Rect | null {
  const n = (v: any) => { const x = Number(v); return Number.isFinite(x) ? x : null; };
  const a = n(t?.x1), b = n(t?.x2), c = n(t?.z1), d = n(t?.z2);
  if (a !== null && b !== null && c !== null && d !== null)
    return { x1: Math.min(a, b), x2: Math.max(a, b), z1: Math.min(c, d), z2: Math.max(c, d) };
  const s = t?.location?.start, e = t?.location?.end;
  if (Array.isArray(s) && Array.isArray(e) && s.length >= 2 && e.length >= 2) {
    const ax = n(s[0]), az = n(s[1]), bx = n(e[0]), bz = n(e[1]);
    if (ax !== null && az !== null && bx !== null && bz !== null)
      return { x1: Math.min(ax, bx), x2: Math.max(ax, bx), z1: Math.min(az, bz), z2: Math.max(az, bz) };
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
// Accepts the API's array-of-objects OR a plain object keyed by resource name.
// production uses baseGeneration (so planner multipliers are not double-counted);
// live keeps the real generation / stored / limit for display and capture loot.
function readResources(raw: any): { production: Partial<Record<Res, number>>; live: Partial<Record<Res, LiveRes>>; any: boolean } {
  const production: Partial<Record<Res, number>> = {};
  const live: Partial<Record<Res, LiveRes>> = {};
  let any = false;
  const put = (type: any, base: any, gen: any, stored: any, limit: any) => {
    const r = canonRes(type);
    if (!r) return;
    const b = Number(base), g = Number(gen);
    const baseVal = Number.isFinite(b) && b > 0 ? b : (Number.isFinite(g) && g > 0 ? g : 0);
    if (baseVal > 0) { production[r] = (production[r] || 0) + baseVal; any = true; }
    live[r] = {
      generation: Number.isFinite(g) ? g : 0,
      stored: Number(stored) || 0,
      limit: Number(limit) || 0
    };
  };
  if (Array.isArray(raw)) {
    for (const r of raw) put(r?.type ?? r?.resource ?? r?.name, r?.baseGeneration ?? r?.base, r?.generation ?? r?.rate, r?.stored, r?.limit);
  } else if (raw && typeof raw === 'object') {
    for (const [k, v] of Object.entries(raw)) {
      if (v && typeof v === 'object') put(k, (v as any).baseGeneration ?? (v as any).base, (v as any).generation ?? (v as any).rate, (v as any).stored, (v as any).limit);
      else put(k, v, v, undefined, undefined);
    }
  }
  return { production, live, any };
}
function buildTerritories(raw: any[]): Map<string, Terr> {
  const map = new Map<string, Terr>();
  for (const t of raw || []) {
    const name = String(t?.name || '');
    if (!name) continue;
    const { production, live, any } = readResources(t?.resources);
    if (!any) { production.emeralds = 9000; production.ore = 3600; }
    map.set(name, {
      name, links: Array.isArray(t?.links) ? t.links.map(String) : [],
      production, assumed: !any,
      guild: String(t?.guild || ''), prefix: String(t?.prefix || ''),
      isHq: !!t?.hq, treasuryLabel: t?.treasury || null,
      defences: t?.defences || t?.defenses || null, acquired: t?.acquired || null,
      rect: rectOf(t), kind: kindOf(production, !any), live
    });
  }
  return map;
}
// Real capture loot = what is actually stored right now; fall back to averages.
function lootOf(t: Terr) {
  if (Object.keys(t.live).length > 0) {
    return {
      live: true,
      emeralds: t.live.emeralds?.stored ?? 0,
      ore: t.live.ore?.stored ?? 0,
      wood: t.live.wood?.stored ?? 0,
      fish: t.live.fish?.stored ?? 0,
      crops: t.live.crops?.stored ?? 0
    };
  }
  const c = CAPTURE_LOOT[treasuryIndex(t.treasuryLabel)];
  return { live: false, emeralds: c.emeralds, ore: c.resource, wood: c.resource, fish: c.resource, crops: c.resource };
}

function ownedDistances(plan: WarPlan, all: Map<string, Terr>): Map<string, number> {
  const out = new Map<string, number>();
  const hq = plan.hq;
  if (!hq || !all.has(hq)) return out;
  const owned = new Set(plan.owned); owned.add(hq);
  out.set(hq, 0);
  let frontier = [hq]; let d = 0;
  while (frontier.length && d < 40) {
    d++;
    const next: string[] = [];
    for (const n of frontier) for (const l of (all.get(n)?.links || [])) {
      if (!owned.has(l) || out.has(l)) continue;
      out.set(l, d); next.push(l);
    }
    frontier = next;
  }
  return out;
}

interface ConnInfo { mult: number; direct: number; deep: number; hq: boolean }
function connectionInfo(name: string, plan: WarPlan, all: Map<string, Terr>): ConnInfo {
  const owned = new Set(plan.owned);
  if (plan.hq) owned.add(plan.hq);
  const direct = (all.get(name)?.links || []).filter(l => owned.has(l)).length;
  if (name === plan.hq) {
    const dist = ownedDistances(plan, all);
    let deep = 0;
    for (const [n, d] of dist) if (n !== name && d >= 1 && d <= 4) deep++;
    return { mult: 1 + 0.5 + 0.25 * deep, direct, deep, hq: true };
  }
  return { mult: 1 + 0.30 * direct, direct, deep: 0, hq: false };
}

interface TowerStats {
  damage: number; health: number; defensePct: number; attacksPerSec: number;
  ehp: number; dps: number; conn: ConnInfo;
  difficulty: { total: number; label: string; color: string };
  auraSec: number; volleySec: number; targets: number; minionPct: number;
  resCapacity: number; emCapacity: number; strength: number;
}
function towerStats(name: string, plan: WarPlan, all: Map<string, Terr>): TowerStats {
  const L = plan.levels[name] || {};
  const conn = connectionInfo(name, plan, all);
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
  const strength =
    (ehp / 1_000_000) + (dps / 1000) +
    (auraSec ? (30 / auraSec) * 0.9 : 0) +
    (volleySec ? (25 / volleySec) * 0.5 : 0) +
    (targets > 1 ? 1.4 : 0) + minionPct / 300;
  return { damage, health, defensePct, attacksPerSec, ehp, dps, conn,
    difficulty: difficultyOf(L), auraSec, volleySec, targets, minionPct, resCapacity, emCapacity, strength };
}

function territoryIncome(name: string, plan: WarPlan, all: Map<string, Terr>, dist: Map<string, number>): Record<Res, number> {
  const out = zeroBag();
  const t = all.get(name);
  if (!t) return out;
  const L = plan.levels[name] || {};
  const tier = plan.treasury[name] ?? 1;
  const tMult = 1 + treasuryPct(tier, dist.get(name) ?? 9) / 100;
  const resBoost = 1 + (L.effRes ? levelEffect('effRes', L.effRes) / 100 : 0) + (L.rateRes ? levelEffect('rateRes', L.rateRes) / 100 : 0);
  const emBoost = 1 + (L.effEm ? levelEffect('effEm', L.effEm) / 100 : 0) + (L.rateEm ? levelEffect('rateEm', L.rateEm) / 100 : 0);
  for (const r of RESOURCES) {
    const base = t.production[r] || 0;
    if (!base) continue;
    out[r] += base * (r === 'emeralds' ? emBoost : resBoost) * tMult;
  }
  if (L.emeraldSeeking) out.emeralds += 2048 * (levelEffect('emeraldSeeking', L.emeraldSeeking) / 100);
  return out;
}

function territoryUpkeep(name: string, plan: WarPlan): Record<Res, number> {
  const out = zeroBag();
  const L = plan.levels[name] || {};
  for (const [id, lvl] of Object.entries(L)) {
    const def = UP_BY_ID[id];
    if (!def || !lvl) continue;
    out[def.cost] += levelCost(id, Number(lvl));
  }
  return out;
}

interface Economy {
  income: Record<Res, number>; upkeep: Record<Res, number>; net: Record<Res, number>;
  perTerritory: { name: string; income: Record<Res, number>; upkeep: Record<Res, number>; net: Record<Res, number>; weight: number; stats: TowerStats }[];
  dist: Map<string, number>; totalStrength: number; warnings: string[];
}
function economy(plan: WarPlan, all: Map<string, Terr>): Economy {
  const dist = ownedDistances(plan, all);
  const income = zeroBag(), upkeep = zeroBag(), net = zeroBag();
  const perTerritory: Economy['perTerritory'] = [];
  const warnings: string[] = [];
  const owned = Array.from(new Set([...(plan.owned || []), ...(plan.hq ? [plan.hq] : [])]));
  let totalStrength = 0;
  for (const name of owned) {
    if (!all.has(name)) { warnings.push(`"${name}" is not in the live territory list.`); continue; }
    const inc = territoryIncome(name, plan, all, dist);
    const up = territoryUpkeep(name, plan);
    const n = zeroBag();
    for (const r of RESOURCES) { income[r] += inc[r]; upkeep[r] += up[r]; n[r] = inc[r] - up[r]; net[r] += n[r]; }
    const stats = towerStats(name, plan, all);
    const w = plan.weight[name] ?? (name === plan.hq ? 5 : 1);
    totalStrength += stats.strength * w;
    perTerritory.push({ name, income: inc, upkeep: up, net: n, weight: w, stats });
    if (all.get(name)!.assumed) warnings.push(`"${name}" has no published production - using 9000 emeralds + 3600 ore.`);
  }
  for (const r of RESOURCES) if (net[r] < 0) warnings.push(`${RES_META[r].label} over-spent by ${Math.round(-net[r]).toLocaleString()}/hour.`);
  const xpCount = owned.filter(n => (plan.levels[n]?.xpSeeking || 0) > 0).length;
  if (xpCount > 5) warnings.push(`XP Seeking on ${xpCount} territories - the game allows only 5.`);
  const multiCount = owned.filter(n => (plan.levels[n]?.multi || 0) > 0).length;
  if (multiCount > 5) warnings.push(`Tower Multi-Attack on ${multiCount} territories - the game allows only 5.`);
  if (!plan.hq) warnings.push('No HQ selected - connection bonuses and treasury distances cannot be computed.');
  perTerritory.sort((a, b) => (b.stats.strength * b.weight) - (a.stats.strength * a.weight));
  return { income, upkeep, net, perTerritory, dist, totalStrength, warnings };
}

// ---------------------------------------------------------------------------
// AUTO-PLANNER (greedy marginal value)
// ---------------------------------------------------------------------------
interface AutoResult {
  plan: WarPlan;
  steps: { name: string; upgrade: string; to: number; gain: number; cost: number; res: Res }[];
  before: number; after: number; spent: Record<Res, number>;
}
const DEFENSIVE = ['damage', 'attackSpeed', 'health', 'defense', 'aura', 'volley', 'multi', 'minions'];
const ECONOMY_UPS = ['effRes', 'rateRes', 'effEm', 'rateEm', 'resStorage', 'emStorage', 'emeraldSeeking', 'tomeSeeking'];

function autoPlan(start: WarPlan, all: Map<string, Terr>, fromScratch: boolean): AutoResult {
  const plan: WarPlan = JSON.parse(JSON.stringify(start));
  if (fromScratch) plan.levels = {};
  const owned = Array.from(new Set([...(plan.owned || []), ...(plan.hq ? [plan.hq] : [])])).filter(n => all.has(n));
  if (!owned.length) return { plan, steps: [], before: 0, after: 0, spent: zeroBag() };
  const pool = [...DEFENSIVE, ...(plan.includeEconomy ? ECONOMY_UPS : [])];
  const before = economy(plan, all).totalStrength;
  const steps: AutoResult['steps'] = [];
  const spent = zeroBag();
  for (let pass = 0; pass < 4; pass++) {
    const budget = zeroBag();
    const eco = economy(plan, all);
    for (const r of RESOURCES) budget[r] = Math.max(0, eco.income[r] * (plan.spendPct / 100) - eco.upkeep[r]);
    const incomeRef = { ...eco.income };
    for (let iter = 0; iter < 600; iter++) {
      let best: { name: string; id: string; to: number; ratio: number; gain: number; cost: number; res: Res } | null = null;
      for (const name of owned) {
        const L = plan.levels[name] || {};
        const w = plan.weight[name] ?? (name === plan.hq ? 5 : 1);
        const cur = towerStats(name, plan, all);
        for (const id of pool) {
          const def = UP_BY_ID[id];
          if (!def) continue;
          const lvl = Number(L[id]) || 0;
          if (lvl >= maxLevel(id)) continue;
          if (def.territoryCap) {
            const using = owned.filter(n => (plan.levels[n]?.[id] || 0) > 0);
            if (lvl === 0 && using.length >= def.territoryCap) continue;
          }
          const delta = levelCost(id, lvl + 1) - levelCost(id, lvl);
          if (delta <= 0 || delta > budget[def.cost]) continue;
          const trial: WarPlan = { ...plan, levels: { ...plan.levels, [name]: { ...L, [id]: lvl + 1 } } };
          const after = towerStats(name, trial, all);
          let gain = (after.strength - cur.strength) * w;
          if (def.group === 'storage' || def.group === 'extra') {
            const incB = territoryIncome(name, plan, all, eco.dist);
            const incA = territoryIncome(name, trial, all, eco.dist);
            let money = 0;
            for (const r of RESOURCES) money += (incA[r] - incB[r]) / Math.max(1, incomeRef[r]);
            const capGain = (after.resCapacity - cur.resCapacity) / 30000 + (after.emCapacity - cur.emCapacity) / 300000;
            gain = (money * 6 + capGain * 0.4) * w;
          }
          if (gain <= 0.000001) continue;
          const ratio = gain / (delta / Math.max(1, incomeRef[def.cost]));
          if (!best || ratio > best.ratio) best = { name, id, to: lvl + 1, ratio, gain, cost: delta, res: def.cost };
        }
      }
      if (!best) break;
      plan.levels[best.name] = { ...(plan.levels[best.name] || {}), [best.id]: best.to };
      budget[best.res] -= best.cost;
      spent[best.res] += best.cost;
      steps.push({ name: best.name, upgrade: best.id, to: best.to, gain: best.gain, cost: best.cost, res: best.res });
    }
  }
  return { plan, steps, before, after: economy(plan, all).totalStrength, spent };
}

function suggestWeights(plan: WarPlan, all: Map<string, Terr>): Record<string, number> {
  const out: Record<string, number> = { ...plan.weight };
  const owned = Array.from(new Set([...(plan.owned || []), ...(plan.hq ? [plan.hq] : [])]));
  const hqLinks = new Set(plan.hq ? (all.get(plan.hq)?.links || []) : []);
  for (const n of owned) out[n] = n === plan.hq ? 5 : hqLinks.has(n) ? 3 : (all.get(n)?.links.length || 0) >= 4 ? 2 : 1;
  return out;
}

const fmt = (n: number) => Math.round(Number(n) || 0).toLocaleString();
const fmtShort = (n: number) => {
  const v = Number(n) || 0; const a = Math.abs(v);
  if (a >= 1_000_000) return `${(v / 1_000_000).toFixed(a >= 10_000_000 ? 0 : 1)}M`;
  if (a >= 1000) return `${(v / 1000).toFixed(a >= 10_000 ? 0 : 1)}k`;
  return String(Math.round(v));
};
const GROUP_LABEL: Record<UpgradeGroup, string> = {
  main: 'Main stats · set the difficulty', bonus: 'Combat bonuses',
  storage: 'Storage & production', extra: 'Guild perks (not defensive)'
};
const API = 'https://api.wynncraft.com/v3';
type Tab = 'map' | 'planner' | 'economy' | 'auto' | 'reference';

// ---------------------------------------------------------------------------
// INTERACTIVE TERRITORY MAP
// ---------------------------------------------------------------------------
function WarMapView(props: {
  P: () => string;
  all: () => Map<string, Terr>;
  plan: () => WarPlan;
  ownedSet: () => Set<string>;
  guildName: () => string;
  selected: () => string | null;
  onSelect: (n: string) => void;
  onToggleOwn: (n: string) => void;
  onSetHq: (n: string) => void;
  onEdit: (n: string) => void;
  loading: () => boolean;
  loadedAt: () => string | null;
  loadErr: () => string | null;
  onReload: () => void;
  onImportGuild: () => void;
}) {
  const [scale, setScale] = createSignal(0.1);
  const [offset, setOffset] = createSignal({ x: 0, y: 0 });
  const [size, setSize] = createSignal({ w: 900, h: 600 });
  const [tilesV, setTilesV] = createSignal(0);
  const [names, setNames] = createSignal(true);
  const [linksOn, setLinksOn] = createSignal(true);
  const [planOverlay, setPlanOverlay] = createSignal(true);
  const [onlyMine, setOnlyMine] = createSignal(false);
  const [dimOthers, setDimOthers] = createSignal(false);
  const [gridOn, setGridOn] = createSignal(false);
  const [framesOn, setFramesOn] = createSignal(true);
  const [fill, setFill] = createSignal(34);
  const [hover, setHover] = createSignal<{ x: number; y: number; name: string } | null>(null);
  const [cursor, setCursor] = createSignal<{ x: number; z: number; region: string } | null>(null);
  const [focusGuild, setFocusGuild] = createSignal<string | null>(null);
  const [query, setQuery] = createSignal('');

  let hostEl!: HTMLDivElement;
  let cv!: HTMLCanvasElement;
  const baseCv = document.createElement('canvas');
  let baseKey = '';
  let dirty = true;
  let raf = 0;
  let dragging = false, moved = 0, lx = 0, ly = 0;

  const mark = () => { dirty = true; };
  const mine = () => props.guildName().toLowerCase();
  const colorOf = (guild: string) => !guild ? '#64748b' : guild.toLowerCase() === mine() ? props.P() : hueFor(guild);

  const proj = (r: RegionDef, x: number, z: number) => ({ x: (x + r.dx) * scale() + offset().x, y: (z + r.dz) * scale() + offset().y });
  const fitView = () => {
    const { w, h } = size();
    const bw = MAP_BOUNDS.x2 - MAP_BOUNDS.x1 + 1, bh = MAP_BOUNDS.z2 - MAP_BOUNDS.z1 + 1;
    const s = Math.min(w / bw, h / bh) * 0.96;
    setScale(s);
    setOffset({ x: (w - bw * s) / 2 - MAP_BOUNDS.x1 * s, y: (h - bh * s) / 2 - MAP_BOUNDS.z1 * s });
    mark();
  };
  const centerOn = (x: number, z: number, target?: number) => {
    const r = regionAt(x, z) || REGIONS[0];
    const s = target ?? Math.max(scale(), 1.4);
    const { w, h } = size();
    setScale(s);
    setOffset({ x: w / 2 - (x + r.dx) * s, y: h / 2 - (z + r.dz) * s });
    mark();
  };
  const zoomAt = (f: number, cx?: number, cy?: number) => {
    const { w, h } = size();
    const mx = cx ?? w / 2, my = cy ?? h / 2;
    const cur = scale();
    const next = clamp(cur * f, 0.02, 14);
    if (next === cur) return;
    const k = next / cur;
    setScale(next);
    setOffset(o => ({ x: mx - (mx - o.x) * k, y: my - (my - o.y) * k }));
    mark();
  };
  const centerTerr = (t: Terr, target?: number) => {
    if (!t.rect) return;
    centerOn((t.rect.x1 + t.rect.x2) / 2, (t.rect.z1 + t.rect.z2) / 2, target);
  };
  const fitGuild = (guild: string) => {
    const rects: Rect[] = [];
    for (const t of props.all().values()) {
      if (t.guild !== guild || !t.rect) continue;
      const r = regionAt((t.rect.x1 + t.rect.x2) / 2, (t.rect.z1 + t.rect.z2) / 2);
      if (!r) continue;
      rects.push({ x1: t.rect.x1 + r.dx, z1: t.rect.z1 + r.dz, x2: t.rect.x2 + r.dx, z2: t.rect.z2 + r.dz });
    }
    if (!rects.length) return;
    const b = { x1: Math.min(...rects.map(r => r.x1)), z1: Math.min(...rects.map(r => r.z1)), x2: Math.max(...rects.map(r => r.x2)), z2: Math.max(...rects.map(r => r.z2)) };
    const { w, h } = size();
    const bw = b.x2 - b.x1 + 1, bh = b.z2 - b.z1 + 1;
    const s = clamp(Math.min(w / bw, h / bh) * 0.8, 0.05, 6);
    setScale(s);
    setOffset({ x: (w - bw * s) / 2 - b.x1 * s, y: (h - bh * s) / 2 - b.z1 * s });
    mark();
  };
  const s2w = (sx: number, sy: number) => {
    const lx = (sx - offset().x) / scale();
    const lz = (sy - offset().y) / scale();
    for (const r of REGIONS) { if (r.id === 'main') continue; if (inRect(layoutRect(r), lx, lz)) return { x: lx - r.dx, z: lz - r.dz, region: r.label }; }
    for (const r of REGIONS) { if (r.id !== 'main') continue; if (inRect(layoutRect(r), lx, lz)) return { x: lx - r.dx, z: lz - r.dz, region: r.label }; }
    return { x: lx, z: lz, region: 'outside' };
  };

  const visible = (t: Terr) => !onlyMine() || t.guild.toLowerCase() === mine();

  const paintBase = (dpr: number, w: number, h: number) => {
    const s = scale(), o = offset();
    const key = [s.toFixed(5), o.x.toFixed(2), o.y.toFixed(2), w, h, dpr, gridOn() ? 1 : 0, framesOn() ? 1 : 0, tilesV()].join('|');
    if (key === baseKey) return;
    baseKey = key;
    if (baseCv.width !== Math.round(w * dpr) || baseCv.height !== Math.round(h * dpr)) {
      baseCv.width = Math.round(w * dpr); baseCv.height = Math.round(h * dpr);
    }
    const g = baseCv.getContext('2d');
    if (!g) return;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.fillStyle = '#0b0f18'; g.fillRect(0, 0, w, h);
    g.imageSmoothingEnabled = s < 1;
    g.imageSmoothingQuality = 'high';
    for (const r of REGIONS) {
      for (const t of r.tiles) {
        const x = (t.rect.x1 + r.dx) * s + o.x;
        const y = (t.rect.z1 + r.dz) * s + o.y;
        const tw = (t.rect.x2 - t.rect.x1 + 1) * s;
        const th = (t.rect.z2 - t.rect.z1 + 1) * s;
        if (x > w || y > h || x + tw < 0 || y + th < 0) continue;
        const img = tileImgs[t.file];
        if (img) g.drawImage(img, x, y, tw, th);
      }
    }
    if (gridOn()) {
      const step = s > 1.2 ? 100 : s > 0.4 ? 250 : 512;
      g.lineWidth = 1; g.strokeStyle = 'rgba(120,160,200,0.10)'; g.beginPath();
      for (let x = Math.ceil(MAP_BOUNDS.x1 / step) * step; x <= MAP_BOUNDS.x2; x += step) {
        const px = x * s + o.x;
        g.moveTo(Math.round(px) + .5, MAP_BOUNDS.z1 * s + o.y); g.lineTo(Math.round(px) + .5, MAP_BOUNDS.z2 * s + o.y);
      }
      for (let z = Math.ceil(MAP_BOUNDS.z1 / step) * step; z <= MAP_BOUNDS.z2; z += step) {
        const py = z * s + o.y;
        g.moveTo(MAP_BOUNDS.x1 * s + o.x, Math.round(py) + .5); g.lineTo(MAP_BOUNDS.x2 * s + o.x, Math.round(py) + .5);
      }
      g.stroke();
    }
    if (framesOn()) {
      g.font = '800 11px ui-sans-serif, system-ui';
      g.textAlign = 'left'; g.textBaseline = 'top';
      for (const r of REGIONS) {
        const b = layoutRect(r);
        const x = b.x1 * s + o.x, y = b.z1 * s + o.y;
        const rw = (b.x2 - b.x1 + 1) * s, rh = (b.z2 - b.z1 + 1) * s;
        if (x > w || y > h || x + rw < 0 || y + rh < 0) continue;
        const loaded = r.tiles.every(t => tileImgs[t.file]);
        g.save();
        g.setLineDash(loaded ? [] : [7, 6]);
        g.strokeStyle = `${r.hue}${loaded ? '55' : '99'}`;
        g.lineWidth = 1.5;
        g.strokeRect(x + .5, y + .5, rw - 1, rh - 1);
        g.restore();
        if (rw > 90) {
          const label = loaded ? r.label : `${r.label} · loading`;
          const tw = g.measureText(label).width;
          g.fillStyle = 'rgba(6,10,18,.85)';
          g.fillRect(x + 6, y + 6, tw + 12, 19);
          g.fillStyle = r.hue;
          g.fillText(label, x + 12, y + 11);
        }
      }
    }
  };

  const draw = (t: number) => {
    raf = requestAnimationFrame(draw);
    if (!cv || !cv.isConnected) return;
    const { w, h } = size();
    if (w < 8 || h < 8) return;
    const pulsing = !!props.selected();
    if (!dirty && !pulsing) return;
    dirty = false;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) {
      cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
      cv.style.width = w + 'px'; cv.style.height = h + 'px';
      baseKey = '';
    }
    const ctx = cv.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    paintBase(dpr, w, h);
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(baseCv, 0, 0, w, h);

    const s = scale();
    const pulse = 0.5 + 0.5 * Math.sin(t / 700);
    const alphaBase = clamp(fill() / 100, 0, 0.9);
    const fg = focusGuild();
    const list = Array.from(props.all().values()).filter(visible);

    if (linksOn()) {
      const seen = new Set<string>();
      ctx.lineWidth = 1;
      for (const a of list) {
        if (!a.rect) continue;
        const ra = regionAt((a.rect.x1 + a.rect.x2) / 2, (a.rect.z1 + a.rect.z2) / 2);
        if (!ra) continue;
        const ca = proj(ra, (a.rect.x1 + a.rect.x2) / 2, (a.rect.z1 + a.rect.z2) / 2);
        for (const ln of a.links) {
          const b = props.all().get(ln);
          if (!b || !b.rect || !visible(b)) continue;
          const pair = [a.name, ln].sort().join('|');
          if (seen.has(pair)) continue;
          seen.add(pair);
          const rb = regionAt((b.rect.x1 + b.rect.x2) / 2, (b.rect.z1 + b.rect.z2) / 2);
          if (!rb) continue;
          const cb = proj(rb, (b.rect.x1 + b.rect.x2) / 2, (b.rect.z1 + b.rect.z2) / 2);
          const bothMine = a.guild.toLowerCase() === mine() && b.guild.toLowerCase() === mine();
          ctx.strokeStyle = bothMine ? `${props.P()}66` : 'rgba(148,163,184,0.28)';
          ctx.beginPath(); ctx.moveTo(ca.x, ca.y); ctx.lineTo(cb.x, cb.y); ctx.stroke();
        }
      }
    }

    ctx.font = '600 10px ui-sans-serif, system-ui';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (const tr of list) {
      if (!tr.rect) continue;
      const reg = regionAt((tr.rect.x1 + tr.rect.x2) / 2, (tr.rect.z1 + tr.rect.z2) / 2);
      if (!reg) continue;
      const a = proj(reg, tr.rect.x1, tr.rect.z1);
      const b = proj(reg, tr.rect.x2 + 1, tr.rect.z2 + 1);
      const rw = b.x - a.x, rh = b.y - a.y;
      if (a.x > w || a.y > h || b.x < 0 || b.y < 0) continue;
      const isMine = !!mine() && tr.guild.toLowerCase() === mine();
      const hue = colorOf(tr.guild);
      let alpha = isMine ? Math.min(0.85, alphaBase + 0.22) : alphaBase;
      if (fg !== null && tr.guild !== fg) alpha *= 0.22;
      if (dimOthers() && !isMine) alpha *= 0.45;
      const sel = props.selected() === tr.name;
      const planned = planOverlay() && props.ownedSet().has(tr.name);

      ctx.globalAlpha = alpha;
      ctx.fillStyle = hue;
      ctx.fillRect(a.x, a.y, rw, rh);
      ctx.globalAlpha = 1;
      ctx.strokeStyle = sel ? '#ffffff' : hue;
      ctx.lineWidth = sel ? 2.5 : isMine ? 2 : 1;
      ctx.strokeRect(a.x + .5, a.y + .5, Math.max(1, rw - 1), Math.max(1, rh - 1));
      ctx.lineWidth = 1;

      if (planned && !sel) {
        ctx.save();
        ctx.setLineDash([4, 3]);
        ctx.strokeStyle = '#ffffff';
        ctx.globalAlpha = 0.85;
        ctx.strokeRect(a.x + 2.5, a.y + 2.5, Math.max(1, rw - 5), Math.max(1, rh - 5));
        ctx.restore();
        ctx.globalAlpha = 1;
      }
      if (sel) {
        ctx.save();
        ctx.strokeStyle = '#ffffff';
        ctx.globalAlpha = 0.35 + 0.3 * pulse;
        ctx.lineWidth = 2;
        const pad = 3 + pulse * 4;
        ctx.strokeRect(a.x - pad, a.y - pad, rw + pad * 2, rh + pad * 2);
        ctx.restore();
        ctx.globalAlpha = 1;
      }
      if (tr.isHq && rw > 14 && rh > 14) {
        ctx.fillStyle = isMine ? '#ffffff' : hue;
        ctx.font = '900 11px ui-sans-serif, system-ui';
        ctx.fillText('\u2605', a.x + rw / 2, a.y + 9);
        ctx.font = '600 10px ui-sans-serif, system-ui';
      }
      if (names() && rw > 54 && rh > 18) {
        const label = tr.name.length > 22 ? tr.name.slice(0, 20) + '\u2026' : tr.name;
        const tw = ctx.measureText(label).width;
        ctx.fillStyle = 'rgba(4,8,16,.72)';
        ctx.fillRect(a.x + rw / 2 - tw / 2 - 3, a.y + rh / 2 - 7, tw + 6, 14);
        ctx.fillStyle = isMine ? '#ffffff' : '#dbe4f2';
        ctx.fillText(label, a.x + rw / 2, a.y + rh / 2);
      }
    }

    const hv = hover();
    if (hv) {
      const tr = props.all().get(hv.name);
      if (tr?.rect) {
        const reg = regionAt((tr.rect.x1 + tr.rect.x2) / 2, (tr.rect.z1 + tr.rect.z2) / 2);
        if (reg) {
          const a = proj(reg, tr.rect.x1, tr.rect.z1);
          const b = proj(reg, tr.rect.x2 + 1, tr.rect.z2 + 1);
          ctx.strokeStyle = 'rgba(255,255,255,.75)';
          ctx.lineWidth = 1.5;
          ctx.strokeRect(a.x - 1.5, a.y - 1.5, b.x - a.x + 3, b.y - a.y + 3);
          ctx.lineWidth = 1;
        }
      }
    }

    const raw = 110 / s;
    const nice = [50, 100, 200, 250, 512, 1000, 2000].reduce((a, b) => Math.abs(b - raw) < Math.abs(a - raw) ? b : a, 50);
    const px = nice * s;
    const bx = 14, by = h - 20;
    ctx.strokeStyle = 'rgba(232,236,244,.85)'; ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(bx, by - 5); ctx.lineTo(bx, by); ctx.lineTo(bx + px, by); ctx.lineTo(bx + px, by - 5);
    ctx.stroke(); ctx.lineWidth = 1;
    ctx.fillStyle = 'rgba(232,236,244,.9)';
    ctx.font = '700 10px ui-monospace, monospace';
    ctx.textAlign = 'left'; ctx.textBaseline = 'bottom';
    ctx.fillText(`${nice} blocks`, bx, by - 7);
  };

  const hitTest = (sx: number, sy: number): Terr | null => {
    const list = Array.from(props.all().values()).filter(visible);
    for (let i = list.length - 1; i >= 0; i--) {
      const tr = list[i];
      if (!tr.rect) continue;
      const reg = regionAt((tr.rect.x1 + tr.rect.x2) / 2, (tr.rect.z1 + tr.rect.z2) / 2);
      if (!reg) continue;
      const a = proj(reg, tr.rect.x1, tr.rect.z1);
      const b = proj(reg, tr.rect.x2 + 1, tr.rect.z2 + 1);
      if (sx >= a.x && sx <= b.x && sy >= a.y && sy <= b.y) return tr;
    }
    return null;
  };
  const local = (e: PointerEvent | MouseEvent | WheelEvent) => {
    const r = cv.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };
  const onDown = (e: PointerEvent) => {
    if (e.button !== 0) return;
    cv.setPointerCapture(e.pointerId);
    dragging = true; moved = 0;
    const p = local(e); lx = p.x; ly = p.y;
    cv.style.cursor = 'grabbing';
  };
  const onMove = (e: PointerEvent) => {
    const p = local(e);
    const wp = s2w(p.x, p.y);
    setCursor({ x: Math.round(wp.x), z: Math.round(wp.z), region: wp.region });
    if (dragging) {
      const dx = p.x - lx, dy = p.y - ly;
      moved += Math.abs(dx) + Math.abs(dy);
      lx = p.x; ly = p.y;
      setOffset(o => ({ x: o.x + dx, y: o.y + dy }));
      setHover(null); mark();
      return;
    }
    const hit = hitTest(p.x, p.y);
    cv.style.cursor = hit ? 'pointer' : 'grab';
    setHover(hit ? { x: p.x, y: p.y, name: hit.name } : null);
    mark();
  };
  const onUp = (e: PointerEvent) => {
    try { cv.releasePointerCapture(e.pointerId); } catch { /* already released */ }
    cv.style.cursor = 'grab';
    if (!dragging) return;
    dragging = false;
    if (moved > 5) return;
    const p = local(e);
    const hit = hitTest(p.x, p.y);
    if (hit) props.onSelect(hit.name);
    mark();
  };
  const onWheel = (e: WheelEvent) => { e.preventDefault(); const p = local(e); zoomAt(Math.exp(-e.deltaY * 0.0016), p.x, p.y); };
  const onKey = (e: KeyboardEvent) => {
    const step = 60;
    if (e.key === '+' || e.key === '=') { e.preventDefault(); zoomAt(1.25); }
    else if (e.key === '-' || e.key === '_') { e.preventDefault(); zoomAt(0.8); }
    else if (e.key === '0') { e.preventDefault(); fitView(); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); setOffset(o => ({ ...o, x: o.x + step })); mark(); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); setOffset(o => ({ ...o, x: o.x - step })); mark(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setOffset(o => ({ ...o, y: o.y + step })); mark(); }
    else if (e.key === 'ArrowDown') { e.preventDefault(); setOffset(o => ({ ...o, y: o.y - step })); mark(); }
  };

  createEffect(() => {
    scale(); offset(); size(); tilesV(); gridOn(); framesOn();
    names(); linksOn(); planOverlay(); onlyMine(); dimOthers(); fill();
    props.all(); props.selected(); props.ownedSet(); props.guildName();
    focusGuild(); hover();
    mark();
  });

  onMount(() => {
    const bump = () => setTilesV(v => v + 1);
    tileSubs.add(bump);
    ensureTiles();
    bump();
    const measure = () => { if (hostEl) setSize({ w: hostEl.clientWidth, h: hostEl.clientHeight }); mark(); };
    measure();
    fitView();
    const ro = new ResizeObserver(measure);
    if (hostEl) ro.observe(hostEl);
    cv?.addEventListener('wheel', onWheel, { passive: false });
    raf = requestAnimationFrame(draw);
    if (props.all().size === 0 && !props.loading()) props.onReload();
    onCleanup(() => {
      tileSubs.delete(bump);
      cancelAnimationFrame(raf);
      ro.disconnect();
      cv?.removeEventListener('wheel', onWheel);
    });
  });

  const guilds = createMemo(() => {
    const m = new Map<string, { name: string; prefix: string; count: number; hue: string; hq: string | null }>();
    for (const t of props.all().values()) {
      const key = t.guild || '';
      const cur = m.get(key) || { name: key, prefix: t.prefix, count: 0, hue: colorOf(key), hq: null };
      cur.count++;
      if (t.isHq) cur.hq = t.name;
      if (t.prefix) cur.prefix = t.prefix;
      m.set(key, cur);
    }
    return Array.from(m.values()).sort((a, b) => {
      const am = a.name.toLowerCase() === mine() ? 0 : 1, bm = b.name.toLowerCase() === mine() ? 0 : 1;
      return am - bm || b.count - a.count || a.name.localeCompare(b.name);
    });
  });
  const enemyCount = createMemo(() => guilds().filter(g => g.name && g.name.toLowerCase() !== mine()).length);
  const results = createMemo(() => {
    const q = query().trim().toLowerCase();
    if (!q) return [] as Terr[];
    return Array.from(props.all().values())
      .filter(t => t.name.toLowerCase().includes(q) || t.guild.toLowerCase().includes(q) || t.prefix.toLowerCase().includes(q))
      .slice(0, 8);
  });
  const sel = createMemo(() => {
    const n = props.selected();
    return n ? props.all().get(n) || null : null;
  });
  const hoverTerr = createMemo(() => hover() ? props.all().get(hover()!.name) || null : null);

  const Toggle = (p: { on: boolean; set: (v: boolean) => void; label: string; icon: any; hue?: string }) => (
    <button onClick={() => p.set(!p.on)}
      class="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg border text-left transition-colors"
      style={p.on
        ? { 'border-color': `${p.hue || props.P()}77`, background: `${p.hue || props.P()}18`, color: '#fff' }
        : { 'border-color': '#1e293b', background: '#020617', color: '#94a3b8' }}>
      <span class="shrink-0" style={{ color: p.on ? (p.hue || props.P()) : '#64748b' }}>{p.icon}</span>
      <span class="flex-1 text-[11px] font-bold truncate">{p.label}</span>
      <span class="shrink-0">{p.on ? <Eye size={13} /> : <EyeOff size={13} />}</span>
    </button>
  );

  return (
    <div class="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
      {/* MAP */}
      <div class="xl:col-span-8 flex flex-col gap-2 min-w-0">
        <div class="flex flex-wrap items-center gap-1.5 rounded-xl border border-[#1e293b] bg-[#0f172a]/70 px-2 py-2">
          <div class="relative flex-1 min-w-[170px]">
            <Search size={13} class="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-500" />
            <input type="text" placeholder="Find a territory or guild…" value={query()}
              onInput={e => setQuery(e.currentTarget.value)}
              class="w-full bg-[#020617] border border-[#334155] rounded-lg pl-8 pr-2 py-1.5 text-[12px] font-bold text-white outline-none focus:border-slate-400" />
            <Show when={results().length > 0}>
              <div class="absolute top-full left-0 right-0 mt-1 rounded-lg border border-[#334155] bg-[#0f172a] overflow-hidden z-30 shadow-2xl max-h-[260px] overflow-y-auto war-scroll">
                <For each={results()}>{t => (
                  <button onClick={() => { props.onSelect(t.name); centerTerr(t, 1.9); setQuery(''); }}
                    class="w-full flex items-center gap-2 px-2.5 py-2 text-left hover:bg-white/5 border-b border-[#1e293b] last:border-0">
                    <span class="w-1.5 h-1.5 rounded-full shrink-0" style={{ background: colorOf(t.guild) }} />
                    <span class="min-w-0 flex-1">
                      <span class="block text-[12px] font-bold text-white truncate">{t.name}{t.isHq ? ' ★' : ''}</span>
                      <span class="block text-[9px] font-semibold text-slate-500 truncate">{t.guild ? `[${t.prefix}] ${t.guild}` : 'Unclaimed'}</span>
                    </span>
                    <Locate size={12} class="text-slate-500" />
                  </button>
                )}</For>
              </div>
            </Show>
          </div>
          <div class="flex items-center gap-1">
            <button onClick={() => zoomAt(1.3)} class="p-1.5 rounded-lg border border-[#334155] bg-[#020617] text-slate-300 hover:text-white" title="Zoom in (+)"><ZoomIn size={14} /></button>
            <button onClick={() => zoomAt(0.77)} class="p-1.5 rounded-lg border border-[#334155] bg-[#020617] text-slate-300 hover:text-white" title="Zoom out (−)"><ZoomOut size={14} /></button>
            <button onClick={fitView} class="p-1.5 rounded-lg border border-[#334155] bg-[#020617] text-slate-300 hover:text-white" title="Fit the whole map (0)"><Maximize2 size={14} /></button>
            <button onClick={() => { const hq = props.plan().hq; const t = hq ? props.all().get(hq) : null; if (t) centerTerr(t, 1.6); else showToast('Set an HQ first.', 'info'); }}
              class="p-1.5 rounded-lg border border-[#334155] bg-[#020617] text-slate-300 hover:text-white" title="Centre on your HQ"><Crosshair size={14} /></button>
          </div>
          <span class="text-[10px] font-mono font-bold px-2 py-1.5 rounded-lg border border-[#22d3ee44] bg-[#22d3ee12] text-[#22d3ee]">{Math.round(scale() * 100)}%</span>
        </div>

        <div ref={hostEl} class="relative rounded-2xl border border-[#2a3244] overflow-hidden bg-[#0b0f18]"
          style={{ height: 'clamp(420px, 72vh, 780px)' }}>
          <canvas ref={cv} tabIndex={0} class="block w-full h-full outline-none touch-none" style={{ cursor: 'grab' }}
            onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp}
            onPointerLeave={() => { setHover(null); setCursor(null); }}
            onDblClick={e => { const p = local(e); zoomAt(1.8, p.x, p.y); }}
            onKeyDown={onKey} onContextMenu={e => e.preventDefault()} />

          <Show when={props.loading() && props.all().size === 0}>
            <div class="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-[#0b0f18]">
              <RefreshCw size={26} class="animate-spin" style={{ color: props.P() }} />
              <span class="text-[12px] font-bold uppercase tracking-widest text-slate-400">Loading live territories…</span>
            </div>
          </Show>

          <Show when={hoverTerr()}>
            {t => (
              <div class="absolute pointer-events-none rounded-lg border px-2.5 py-2 shadow-2xl max-w-[260px] z-20"
                style={{
                  left: clamp(hover()!.x + 14, 8, Math.max(8, size().w - 268)) + 'px',
                  top: clamp(hover()!.y + 14, 8, Math.max(8, size().h - 130)) + 'px',
                  background: 'rgba(11,15,24,.95)', 'border-color': `${colorOf(t().guild)}66`
                }}>
                <div class="text-[12px] font-black truncate" style={{ color: colorOf(t().guild) }}>{t().name}{t().isHq ? ' ★' : ''}</div>
                <div class="text-[10px] font-semibold text-slate-300">{t().guild ? `[${t().prefix}] ${t().guild}` : 'Unclaimed'}</div>
                <div class="text-[10px] font-semibold text-slate-500">Treasury {t().treasuryLabel || '?'} · Defence {t().defences || '?'}</div>
                <div class="text-[10px] font-semibold text-slate-500">{KIND_META[t().kind].label} · {t().links.length} links{props.ownedSet().has(t().name) ? ' · in your plan' : ''}</div>
              </div>
            )}
          </Show>

          <div class="absolute bottom-2.5 right-2.5 flex items-center gap-1.5 rounded-lg border border-[#2a3244] px-2.5 py-1.5" style={{ background: 'rgba(11,15,24,.9)' }}>
            <MapPin size={11} style={{ color: props.P() }} />
            <span class="text-[10px] font-mono font-bold text-slate-200">
              {cursor() ? `X ${cursor()!.x}  Z ${cursor()!.z}` : 'move over the map'}
            </span>
            <Show when={cursor()}>
              <span class="text-[9px] font-black uppercase tracking-wider pl-1.5 border-l border-[#2a3244] text-slate-500">{cursor()!.region}</span>
            </Show>
          </div>

          <div class="absolute top-2.5 left-2.5 flex items-center gap-1.5 rounded-lg border border-[#34d39944] px-2.5 py-1.5" style={{ background: 'rgba(11,15,24,.9)' }}>
            <span class="w-1.5 h-1.5 rounded-full" style={{ background: props.loadedAt() ? '#34d399' : '#64748b' }} />
            <span class="text-[9px] font-black uppercase tracking-widest text-[#34d399]">
              {props.all().size} territories · {guilds().length} guilds · {timeAgo(props.loadedAt())}
            </span>
          </div>
        </div>

        <div class="flex flex-wrap items-center gap-x-4 gap-y-1.5 px-1 text-[10px] font-semibold text-slate-500">
          <span class="flex items-center gap-1.5"><span class="w-3 h-3 rounded-sm" style={{ background: props.P() }} /> Your guild</span>
          <span class="flex items-center gap-1.5"><span class="w-3 h-3 rounded-sm border border-dashed border-white" /> In your plan</span>
          <span class="flex items-center gap-1.5"><span class="text-[#ffaa00]">★</span> HQ</span>
          <span class="flex items-center gap-1.5"><span class="w-4 h-px bg-slate-400" /> Trade route</span>
          <span class="ml-auto font-mono">{enemyCount()} other guilds live</span>
        </div>
      </div>

      {/* CONTROL RAIL */}
      <div class="xl:col-span-4 flex flex-col gap-3 min-w-0">
        <div class="rounded-2xl border border-[#1e293b] bg-[#0f172a]/70 p-3 flex flex-col gap-2.5">
          <button onClick={props.onReload} disabled={props.loading()}
            class="w-full flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg text-[11px] font-black uppercase tracking-widest transition-all hover:brightness-110 disabled:opacity-60"
            style={{ background: props.P(), color: '#06101f' }}>
            <RefreshCw size={14} class={props.loading() ? 'animate-spin' : ''} />
            {props.loading() ? 'Loading…' : 'Load live territories'}
          </button>
          <p class="text-[10px] text-slate-500 leading-relaxed">
            Pulls every guild's current holdings straight from the Wynncraft API - <strong class="text-slate-400">enemy guilds included</strong>. Auto-loads when you open this tab.
          </p>
          <Show when={props.loadErr()}>
            <div class="rounded-lg border border-rose-500/40 bg-rose-500/10 p-2.5 flex items-start gap-2">
              <AlertTriangle size={13} class="text-rose-400 shrink-0 mt-0.5" />
              <p class="text-[11px] text-rose-200 leading-relaxed flex-1">{props.loadErr()}</p>
            </div>
          </Show>
          <button onClick={props.onImportGuild}
            class="w-full flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-emerald-500/40 bg-emerald-500/10 text-[10px] font-black uppercase tracking-widest text-emerald-300 hover:bg-emerald-500/25">
            <Plus size={12} /> Import my guild into the plan
          </button>
        </div>

        <div class="rounded-2xl border border-[#1e293b] bg-[#0f172a]/70 p-3 flex flex-col gap-2.5 max-h-[420px] overflow-y-auto war-scroll">
          <span class="text-[9px] font-black uppercase tracking-[0.18em] text-slate-500 flex items-center gap-1.5"><Gauge size={11} /> Map controls</span>
          <div class="flex items-center gap-2">
            <span class="text-[10px] font-bold text-slate-500 w-12 shrink-0">Zoom</span>
            <input type="range" class="war-range flex-1" min="2" max="600" step="1"
              value={Math.round(scale() * 100)} onInput={e => zoomAt((Number(e.currentTarget.value) / 100) / scale())} />
            <span class="text-[10px] font-mono font-bold text-white w-11 text-right shrink-0">{Math.round(scale() * 100)}%</span>
          </div>
          <div class="flex items-center gap-2">
            <span class="text-[10px] font-bold text-slate-500 w-12 shrink-0">Fill</span>
            <input type="range" class="war-range flex-1" min="0" max="90" step="1"
              value={fill()} onInput={e => setFill(Number(e.currentTarget.value))} />
            <span class="text-[10px] font-mono font-bold text-white w-11 text-right shrink-0">{fill()}%</span>
          </div>
          <Toggle on={names()} set={setNames} label="Territory names" icon={<MapPin size={13} />} />
          <Toggle on={linksOn()} set={setLinksOn} label="Trade-route links" icon={<Layers size={13} />} hue="#22d3ee" />
          <Toggle on={planOverlay()} set={setPlanOverlay} label="Highlight my plan" icon={<Check size={13} />} hue="#34d399" />
          <Toggle on={onlyMine()} set={setOnlyMine} label="Only my guild's land" icon={<Shield size={13} />} />
          <Toggle on={dimOthers()} set={setDimOthers} label="Dim other guilds" icon={<Eye size={13} />} hue="#f59e0b" />
          <Toggle on={gridOn()} set={setGridOn} label="Coordinate grid" icon={<Grid3x3 size={13} />} hue="#38bdf8" />
          <Toggle on={framesOn()} set={setFramesOn} label="Region frames" icon={<Globe size={13} />} />
          <div class="grid grid-cols-2 gap-1.5 pt-1">
            <button onClick={fitView} class="flex items-center justify-center gap-1.5 px-2 py-2 rounded-lg border border-[#334155] bg-[#020617] text-[10px] font-black uppercase tracking-widest text-slate-300 hover:text-white"><Maximize2 size={12} /> Fit</button>
            <button onClick={() => { setFocusGuild(null); setOnlyMine(false); setDimOthers(false); setFill(34); setNames(true); setLinksOn(true); setPlanOverlay(true); setGridOn(false); setFramesOn(true); fitView(); }}
              class="flex items-center justify-center gap-1.5 px-2 py-2 rounded-lg border border-[#334155] bg-[#020617] text-[10px] font-black uppercase tracking-widest text-slate-300 hover:text-white"><RotateCcw size={12} /> Reset</button>
          </div>
        </div>

        {/* SELECTED TERRITORY */}
        <Show when={sel()} fallback={
          <div class="rounded-2xl border border-dashed border-[#334155] bg-[#020617]/60 p-4 text-center">
            <MapPin size={22} class="mx-auto text-slate-600 mb-2" />
            <p class="text-[12px] font-black text-slate-300 uppercase tracking-widest">Click a territory</p>
            <p class="text-[11px] text-slate-500 mt-1 leading-relaxed">Drag to pan, wheel to zoom. Click any tile to inspect its live owner, treasury and defence.</p>
          </div>
        }>
          {t => (
            <div class="rounded-2xl border p-3 flex flex-col gap-2"
              style={{ 'border-color': `${colorOf(t().guild)}66`, background: 'linear-gradient(160deg, rgba(15,23,42,.85), rgba(6,10,22,.95))' }}>
              <div class="flex items-start justify-between gap-2">
                <div class="min-w-0">
                  <span class="text-[14px] font-black text-white block truncate">{t().name}{t().isHq ? ' ★' : ''}</span>
                  <span class="text-[10px] font-black uppercase tracking-wider" style={{ color: colorOf(t().guild) }}>
                    {t().guild ? `[${t().prefix}] ${t().guild}` : 'Unclaimed'}
                  </span>
                </div>
                <span class="shrink-0 text-[8px] font-black uppercase tracking-widest px-1.5 py-0.5 rounded border"
                  style={{ color: KIND_META[t().kind].hue, 'border-color': `${KIND_META[t().kind].hue}55`, background: `${KIND_META[t().kind].hue}12` }}>
                  {KIND_META[t().kind].label}
                </span>
              </div>
              <div class="flex flex-wrap gap-1.5 text-[9px] font-black uppercase tracking-wider">
                <span class="px-1.5 py-0.5 rounded border border-[#334155] text-slate-400">Treasury {t().treasuryLabel || '?'}</span>
                <span class="px-1.5 py-0.5 rounded border border-[#22d3ee44] text-[#22d3ee]">Defence {t().defences || '?'}</span>
                <span class="px-1.5 py-0.5 rounded border border-[#334155] text-slate-400">{t().links.length} links</span>
                <Show when={t().acquired}><span class="px-1.5 py-0.5 rounded border border-[#334155] text-slate-500">held {timeAgo(t().acquired)}</span></Show>
              </div>
              {/* LIVE production + storage from the API */}
              <div class="flex flex-col gap-1">
                <For each={RESOURCES}>{r => (
                  <Show when={(t().production[r] || 0) > 0 || t().live[r]}>
                    <div class="flex items-center gap-2 text-[10px] font-mono">
                      <span class="w-16 shrink-0 font-black uppercase" style={{ color: RES_META[r].color }}>{RES_META[r].label}</span>
                      <span class="text-slate-300 font-bold shrink-0">{fmtShort(t().live[r]?.generation ?? (t().production[r] || 0))}/h</span>
                      <Show when={(t().live[r]?.limit ?? 0) > 0}>
                        <div class="flex-1 h-1 rounded-full bg-[#111827] overflow-hidden border border-[#1f2937]">
                          <div class="h-full" style={{ width: `${Math.min(100, (t().live[r]!.stored / (t().live[r]!.limit || 1)) * 100)}%`, background: RES_META[r].color }} />
                        </div>
                        <span class="text-slate-500 shrink-0">{fmtShort(t().live[r]!.stored)}/{fmtShort(t().live[r]!.limit)}</span>
                      </Show>
                    </div>
                  </Show>
                )}</For>
              </div>
              <Show when={t().guild && t().guild.toLowerCase() !== mine()}>
                {(() => {
                  const l = lootOf(t());
                  return (
                    <div class="rounded-lg border border-amber-500/30 bg-amber-500/8 p-2 text-[10px] text-amber-200 leading-snug">
                      <strong>Capture loot {l.live ? '(live stored)' : '≈'}:</strong> {fmt(l.emeralds)} emeralds
                      <Show when={l.ore > 0}> · {fmt(l.ore)} ore</Show>
                      <Show when={l.wood > 0}> · {fmt(l.wood)} wood</Show>
                      <Show when={l.fish > 0}> · {fmt(l.fish)} fish</Show>
                      <Show when={l.crops > 0}> · {fmt(l.crops)} crops</Show>
                    </div>
                  );
                })()}
              </Show>
              <div class="grid grid-cols-2 gap-1.5 pt-1">
                <button onClick={() => props.onToggleOwn(t().name)}
                  class="flex items-center justify-center gap-1.5 px-2 py-2 rounded-lg border text-[10px] font-black uppercase tracking-widest"
                  style={props.ownedSet().has(t().name)
                    ? { 'border-color': '#34d39966', background: '#34d39914', color: '#34d399' }
                    : { 'border-color': '#334155', background: '#020617', color: '#94a3b8' }}>
                  <Check size={12} /> {props.ownedSet().has(t().name) ? 'In plan' : 'Add to plan'}
                </button>
                <button onClick={() => props.onSetHq(t().name)}
                  class="flex items-center justify-center gap-1.5 px-2 py-2 rounded-lg border text-[10px] font-black uppercase tracking-widest"
                  style={props.plan().hq === t().name
                    ? { 'border-color': '#ffaa0066', background: '#ffaa0014', color: '#ffaa00' }
                    : { 'border-color': '#334155', background: '#020617', color: '#94a3b8' }}>
                  <Crown size={12} /> HQ
                </button>
                <button onClick={() => centerTerr(t(), 1.9)}
                  class="flex items-center justify-center gap-1.5 px-2 py-2 rounded-lg border border-[#334155] bg-[#020617] text-[10px] font-black uppercase tracking-widest text-slate-300 hover:text-white">
                  <Locate size={12} /> Centre
                </button>
                <button onClick={() => props.onEdit(t().name)}
                  class="flex items-center justify-center gap-1.5 px-2 py-2 rounded-lg text-[10px] font-black uppercase tracking-widest"
                  style={{ background: props.P(), color: '#06101f' }}>
                  <Shield size={12} /> Edit tower
                </button>
              </div>
            </div>
          )}
        </Show>

        {/* GUILD LEGEND */}
        <div class="rounded-2xl border border-[#1e293b] bg-[#0f172a]/70 p-3 flex flex-col gap-1.5">
          <div class="flex items-center justify-between gap-2">
            <span class="text-[9px] font-black uppercase tracking-[0.18em] text-slate-500 flex items-center gap-1.5"><Users size={11} /> Live ownership</span>
            <Show when={focusGuild() !== null}>
              <button onClick={() => setFocusGuild(null)} class="text-[9px] font-black uppercase tracking-widest text-slate-500 hover:text-white">Show all</button>
            </Show>
          </div>
          <div class="flex flex-col gap-1 max-h-[280px] overflow-y-auto war-scroll pr-1">
            <For each={guilds()}>{g => (
              <button onClick={() => { setFocusGuild(focusGuild() === g.name ? null : g.name); fitGuild(g.name); }}
                class="flex items-center gap-2 rounded-lg border px-2 py-1.5 text-left transition-colors"
                style={focusGuild() === g.name
                  ? { 'border-color': `${g.hue}88`, background: `${g.hue}14` }
                  : { 'border-color': '#1e293b', background: '#020617' }}>
                <span class="w-2.5 h-2.5 rounded-sm shrink-0" style={{ background: g.hue }} />
                <span class="min-w-0 flex-1">
                  <span class="block text-[11px] font-bold text-white truncate">{g.name ? `${g.prefix ? `[${g.prefix}] ` : ''}${g.name}` : 'Unclaimed'}{g.name.toLowerCase() === mine() ? ' (you)' : ''}</span>
                  <Show when={g.hq}><span class="block text-[8px] font-black uppercase tracking-wider text-slate-500 truncate">HQ {g.hq}</span></Show>
                </span>
                <span class="text-[10px] font-mono font-bold shrink-0" style={{ color: g.hue }}>{g.count}</span>
              </button>
            )}</For>
          </div>
          <p class="text-[10px] text-slate-500 leading-relaxed">Click a guild to isolate and zoom to its land. Everyone else is a potential enemy - plan around their connections.</p>
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// MAIN COMPONENT
// ---------------------------------------------------------------------------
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

  const plan = createMemo<WarPlan>(() => {
    const raw = props.currentPlayer?.warPlan;
    return raw && typeof raw === 'object' ? { ...emptyPlan(), ...raw } : emptyPlan();
  });
  let saveTimer: any = null;
  const patch = (p: Partial<WarPlan>, now = false) => {
    const next = { ...plan(), ...p };
    clearTimeout(saveTimer);
    if (now) { props.saveProfile({ warPlan: next }); return; }
    saveTimer = setTimeout(() => props.saveProfile({ warPlan: next }), 500);
  };

  const guildName = createMemo(() => String(
    props.currentPlayer?.apiGuild?.data?.name || props.currentPlayer?.apiGuild?.name ||
    props.currentPlayer?.apiPlayer?.main?.guild?.name || ''
  ));
  const ownedSet = createMemo(() => {
    const s = new Set(plan().owned || []);
    const hq = plan().hq;
    if (hq) s.add(hq);
    return s;
  });
  const eco = createMemo(() => economy(plan(), all()));
  const selStats = createMemo(() => {
    const n = selected();
    return n && all().has(n) ? towerStats(n, plan(), all()) : null;
  });
  const selLevels = createMemo(() => (selected() ? plan().levels[selected()!] || {} : {}));
  const guildCount = createMemo(() => new Set(Array.from(all().values()).map(t => t.guild).filter(Boolean)).size);

  const load = async () => {
    if (loading()) return;
    setLoading(true); setLoadErr(null);
    try {
      let raw: any = null;
      const ipc = (window.wynnApi as any)?.mapTerritories;
      if (typeof ipc === 'function') {
        const r = await ipc();
        if (r?.success && r.data?.territories) raw = r.data.territories;
      }
      if (!raw) {
        const res = await fetch(`${API}/guild/list/territory`, { headers: { Accept: 'application/json' } });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const j = await res.json();
        raw = Object.entries(j || {}).map(([name, v]: [string, any]) => ({
          name, guild: v?.guild?.name || '', prefix: v?.guild?.prefix || '', hq: !!v?.hq,
          treasury: v?.treasury || null, defences: v?.defences || v?.defenses || null, acquired: v?.acquired || null,
          location: v?.location || null, links: v?.links || [],
          resources: v?.resources || []
        }));
      }
      const map = buildTerritories(raw);
      if (!map.size) throw new Error('The territory list came back empty.');
      setAll(map);
      setLoadedAt(new Date().toISOString());
      if (!selected()) setSelected(plan().hq || Array.from(map.keys())[0]);
      showToast(`${map.size} territories loaded - every guild's live holdings, enemies included.`, 'success');
    } catch (e: any) {
      setLoadErr(e?.message || 'Could not load the territory list.');
    } finally { setLoading(false); }
  };
  onMount(load);

  const importGuild = () => {
    const name = guildName();
    if (!name) { showToast('No guild on this profile - request it in the Guild tab first.', 'error'); return; }
    const map = all();
    const mine = Array.from(map.values()).filter(t => t.guild.toLowerCase() === name.toLowerCase());
    if (!mine.length) { showToast(`${name} holds no territories in the live list right now.`, 'info'); return; }
    const hq = mine.find(t => t.isHq)?.name || mine[0].name;
    const treasury: Record<string, number> = {};
    for (const t of mine) treasury[t.name] = treasuryIndex(t.treasuryLabel);
    const base: WarPlan = { ...plan(), hq, owned: mine.map(t => t.name), treasury };
    patch({ ...base, weight: suggestWeights(base, map) }, true);
    setSelected(hq);
    showToast(`Imported ${mine.length} territories held by ${name}.`, 'success');
  };

  const toggleOwn = (name: string) => {
    const cur = new Set(plan().owned || []);
    if (cur.has(name)) cur.delete(name); else cur.add(name);
    if (plan().hq === name && !cur.has(name)) patch({ owned: Array.from(cur), hq: null });
    else patch({ owned: Array.from(cur) });
  };
  const setHq = (name: string) => {
    const cur = new Set(plan().owned || []); cur.add(name);
    const base: WarPlan = { ...plan(), hq: name, owned: Array.from(cur) };
    patch({ hq: name, owned: Array.from(cur), weight: suggestWeights(base, all()) });
    setSelected(name);
  };
  const setLevel = (id: string, lvl: number) => {
    const n = selected(); if (!n) return;
    const L = { ...(plan().levels[n] || {}) };
    if (lvl <= 0) delete L[id]; else L[id] = Math.min(lvl, maxLevel(id));
    patch({ levels: { ...plan().levels, [n]: L } });
  };
  const setWeight = (name: string, w: number) => patch({ weight: { ...plan().weight, [name]: w } });
  const setTreasury = (name: string, t: number) => patch({ treasury: { ...plan().treasury, [name]: t } });

  const filtered = createMemo(() => {
    const q = query().trim().toLowerCase();
    let list = Array.from(all().values());
    if (onlyOwned()) list = list.filter(t => ownedSet().has(t.name));
    if (q) list = list.filter(t => t.name.toLowerCase().includes(q) || t.guild.toLowerCase().includes(q) || t.prefix.toLowerCase().includes(q));
    return list.sort((a, b) => {
      const ao = ownedSet().has(a.name) ? 0 : 1, bo = ownedSet().has(b.name) ? 0 : 1;
      return ao - bo || a.name.localeCompare(b.name);
    }).slice(0, 400);
  });

  const runAuto = (fromScratch: boolean) => {
    if (running()) return;
    if (!ownedSet().size) { showToast('Select the territories you hold first.', 'error'); return; }
    if (!plan().hq) { showToast('Pick an HQ - connection bonuses depend on it.', 'error'); return; }
    setRunning(true);
    setTimeout(() => {
      try {
        const r = autoPlan(plan(), all(), fromScratch);
        setResult(r);
        patch({ levels: r.plan.levels }, true);
        showToast(`${r.steps.length} upgrades placed · strength ${r.before.toFixed(1)} → ${r.after.toFixed(1)}.`, 'success');
      } catch (e: any) {
        showToast('Auto-plan failed: ' + (e?.message || 'unknown'), 'error');
      } finally { setRunning(false); }
    }, 30);
  };
  const clearPlan = () => { patch({ levels: {} }, true); setResult(null); showToast('All upgrades cleared.', 'info'); };
  const resetAll = () => { patch(emptyPlan(), true); setResult(null); showToast('Planner reset.', 'info'); };

  const exportText = () => {
    const e = eco();
    const lines: string[] = [];
    lines.push(`WAR PLAN · ${plan().hq || 'no HQ'} · ${ownedSet().size} territories`);
    lines.push(`Strength score ${e.totalStrength.toFixed(1)}`);
    lines.push('');
    for (const r of RESOURCES) lines.push(`${RES_META[r].label}: +${fmt(e.income[r])}/h income, -${fmt(e.upkeep[r])}/h upkeep, ${e.net[r] >= 0 ? '+' : ''}${fmt(e.net[r])}/h net`);
    lines.push('');
    for (const t of e.perTerritory) {
      const L = plan().levels[t.name] || {};
      const parts = Object.entries(L).filter(([, v]) => v).map(([k, v]) => `${UP_BY_ID[k]?.label || k} ${v}`);
      lines.push(`${t.name}${t.name === plan().hq ? ' [HQ]' : ''} · ${t.stats.difficulty.label} (${t.stats.difficulty.total}) · EHP ${fmtShort(t.stats.ehp)} · DPS ${fmtShort(t.stats.dps)} · conn x${t.stats.conn.mult.toFixed(2)}`);
      if (parts.length) lines.push(`   ${parts.join(' · ')}`);
    }
    navigator.clipboard.writeText(lines.join('\n'));
    setCopied(true); setTimeout(() => setCopied(false), 2200);
    showToast('Plan copied as text.', 'success');
  };

  const seg = (on: boolean, hue = P()) => on
    ? { 'border-color': `${hue}88`, background: `${hue}1f`, color: '#fff' }
    : { 'border-color': '#1e293b', background: '#020617', color: '#94a3b8' };

  const ResBar = (p: { res: Res; income: number; upkeep: number }) => {
    const net = () => p.income - p.upkeep;
    const pct = () => p.income > 0 ? Math.min(100, (p.upkeep / p.income) * 100) : (p.upkeep > 0 ? 100 : 0);
    return (
      <div class="rounded-xl border p-3 flex flex-col gap-1.5"
        style={{ 'border-color': `${RES_META[p.res].color}33`, background: `${RES_META[p.res].color}0a` }}>
        <div class="flex items-center justify-between gap-2">
          <span class="text-[10px] font-black uppercase tracking-widest" style={{ color: RES_META[p.res].color }}>{RES_META[p.res].label}</span>
          <span class="text-[11px] font-mono font-black" style={{ color: net() >= 0 ? '#34d399' : '#fb7185' }}>
            {net() >= 0 ? '+' : ''}{fmt(net())}/h
          </span>
        </div>
        <div class="h-1.5 rounded-full bg-[#111827] overflow-hidden border border-[#1f2937]">
          <div class="h-full rounded-full" style={{ width: `${pct()}%`, background: net() >= 0 ? RES_META[p.res].color : '#fb7185' }} />
        </div>
        <div class="flex justify-between text-[9px] font-mono text-slate-500">
          <span>+{fmt(p.income)} in</span><span>-{fmt(p.upkeep)} up</span>
        </div>
      </div>
    );
  };

  const UpgradeRow = (p: { id: string }) => {
    const def = () => UP_BY_ID[p.id];
    const lvl = () => Number(selLevels()[p.id]) || 0;
    const nextCost = () => levelCost(p.id, lvl() + 1) - levelCost(p.id, lvl());
    const eff = () => {
      const d = def();
      const v = lvl() ? levelEffect(p.id, lvl()) : 0;
      if (!lvl()) return 'off';
      return d.format ? d.format(v) : `${v}${d.unit.startsWith('%') ? '%' : ''}`;
    };
    return (
      <div class="rounded-lg border px-2.5 py-2 flex flex-col gap-1.5"
        style={{ 'border-color': lvl() ? `${RES_META[def().cost].color}55` : '#1e293b', background: lvl() ? `${RES_META[def().cost].color}0d` : '#020617' }}>
        <div class="flex items-center justify-between gap-2">
          <span class="text-[11px] font-bold text-white truncate">{def().label}</span>
          <span class="text-[9px] font-black uppercase tracking-wider shrink-0" style={{ color: RES_META[def().cost].color }}>{RES_META[def().cost].label}</span>
        </div>
        <div class="flex items-center gap-1">
          <button onClick={() => setLevel(p.id, lvl() - 1)} disabled={lvl() === 0}
            class="w-6 h-6 rounded border border-[#334155] bg-[#0b1120] text-slate-300 text-[12px] font-black disabled:opacity-30">−</button>
          <div class="flex-1 flex gap-[2px]">
            <For each={Array.from({ length: maxLevel(p.id) }, (_, i) => i + 1)}>{n => (
              <button onClick={() => setLevel(p.id, n === lvl() ? n - 1 : n)}
                class="flex-1 h-6 rounded-[3px] border text-[8px] font-black transition-colors"
                style={n <= lvl()
                  ? { background: RES_META[def().cost].color, 'border-color': RES_META[def().cost].color, color: '#06101f' }
                  : { background: '#0b1120', 'border-color': '#1e293b', color: '#475569' }}>
                {n}
              </button>
            )}</For>
          </div>
          <button onClick={() => setLevel(p.id, lvl() + 1)} disabled={lvl() >= maxLevel(p.id)}
            class="w-6 h-6 rounded border border-[#334155] bg-[#0b1120] text-slate-300 text-[12px] font-black disabled:opacity-30">+</button>
        </div>
        <div class="flex items-center justify-between gap-2 text-[9px] font-mono">
          <span class="text-slate-400">{eff()} <span class="text-slate-600">{lvl() ? def().unit : ''}</span></span>
          <span class="text-slate-500">
            {lvl() ? `${fmt(levelCost(p.id, lvl()))}/h` : 'free'}
            {lvl() < maxLevel(p.id) ? <span class="text-slate-600"> · next +{fmt(nextCost())}</span> : null}
          </span>
        </div>
      </div>
    );
  };

  const TABS: { id: Tab; label: string; icon: any }[] = [
    { id: 'map', label: 'Live Map', icon: <MapIcon size={13} /> },
    { id: 'planner', label: 'Planner', icon: <Shield size={13} /> },
    { id: 'economy', label: 'Economy', icon: <Coins size={13} /> },
    { id: 'auto', label: 'Auto-plan', icon: <Wand2 size={13} /> },
    { id: 'reference', label: 'Reference', icon: <Layers size={13} /> }
  ];

  return (
    <div class={`w-full flex flex-col gap-5 pb-14 font-sans ${flat() ? 'war-flat' : ''}`}>
      <KitStyles />
      <style>{`
.war-flat [class*="rounded"]{border-radius:0}
.war-range{-webkit-appearance:none;appearance:none;height:5px;border-radius:3px;background:#1e293b;outline:none;cursor:pointer}
.war-range::-webkit-slider-thumb{-webkit-appearance:none;width:14px;height:14px;border-radius:50%;background:${P()};border:2px solid #0b1120;cursor:pointer}
.war-range::-moz-range-thumb{width:12px;height:12px;border-radius:50%;background:${P()};border:2px solid #0b1120;cursor:pointer}
.war-scroll::-webkit-scrollbar{width:8px;height:8px}
.war-scroll::-webkit-scrollbar-track{background:#0b1120;border-radius:8px}
.war-scroll::-webkit-scrollbar-thumb{background:linear-gradient(#334155,#1e293b);border-radius:8px;border:2px solid #0b1120}
.war-scroll::-webkit-scrollbar-thumb:hover{background:linear-gradient(${P()},#22d3ee)}
.war-flat .war-scroll::-webkit-scrollbar-track{border-radius:0}
.war-flat .war-scroll::-webkit-scrollbar-thumb{border-radius:0}
.war-flat .war-range::-webkit-slider-thumb{border-radius:0}
.war-flat .war-range::-moz-range-thumb{border-radius:0}
`}</style>

      <Hero
        img="/wynncraft/Items/Etc/WarPlanner.png"
        title="War Planner (Extremely Very much ultra alpha idk what im doing release)"
        sub="A live interactive map of every guild's territory, tower math, and an optimiser that spends your income where it defends best."
        accent={P()}
        badges={
          <>
            <Chip hue="#94a3b8">{all().size} territories</Chip>
            <Chip hue="#22d3ee">{guildCount()} guilds live</Chip>
            <Chip hue={P()}>{ownedSet().size} held</Chip>
            <Chip hue="#ffaa00">{plan().hq ? `HQ ${plan().hq}` : 'no HQ'}</Chip>
            <Chip hue="#34d399">strength {eco().totalStrength.toFixed(1)}</Chip>
          </>
        }
        right={
          <div class="flex flex-wrap gap-1.5">
            <button onClick={load} disabled={loading()}
              class="flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#334155] bg-[#020617] text-[10px] font-black uppercase tracking-widest text-slate-300 hover:text-white disabled:opacity-50">
              <RefreshCw size={12} class={loading() ? 'animate-spin' : ''} /> Reload map
            </button>
            <button onClick={importGuild}
              class="flex items-center gap-1.5 px-3 py-2 rounded-lg border border-emerald-500/40 bg-emerald-500/10 text-[10px] font-black uppercase tracking-widest text-emerald-300 hover:bg-emerald-500/25">
              <Plus size={12} /> Import my guild
            </button>
            <button onClick={exportText}
              class="flex items-center gap-1.5 px-3 py-2 rounded-lg text-[10px] font-black uppercase tracking-widest"
              style={{ background: P(), color: '#06101f' }}>
              <Show when={copied()} fallback={<Copy size={12} />}><Check size={12} /></Show>
              {copied() ? 'Copied' : 'Copy plan'}
            </button>
          </div>
        }
      />

      <Show when={loadErr() && tab() !== 'map'}>
        <div class="rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 flex items-start gap-2.5">
          <AlertTriangle size={15} class="text-rose-400 shrink-0 mt-0.5" />
          <p class="text-[12px] text-rose-200 leading-relaxed flex-1">{loadErr()}</p>
          <button onClick={load} class="shrink-0 px-3 py-1.5 rounded-lg border border-rose-500/50 bg-rose-500/15 text-[10px] font-black uppercase tracking-widest text-rose-200">Retry</button>
        </div>
      </Show>

      <div class="grid grid-cols-2 md:grid-cols-5 gap-2">
        <For each={RESOURCES}>{r => <ResBar res={r} income={eco().income[r]} upkeep={eco().upkeep[r]} />}</For>
      </div>

      <Show when={eco().warnings.length > 0}>
        <div class="rounded-xl border border-amber-500/35 bg-amber-500/8 p-3 flex flex-col gap-1">
          <span class="text-[10px] font-black uppercase tracking-widest text-amber-300 flex items-center gap-1.5">
            <AlertTriangle size={12} /> Check these
          </span>
          <For each={eco().warnings.slice(0, 6)}>{w => <span class="text-[11px] text-amber-100/85 leading-snug">· {w}</span>}</For>
        </div>
      </Show>

      <div class="flex flex-wrap gap-1.5">
        <For each={TABS}>{t => (
          <TabPill active={tab() === t.id} onClick={() => setTab(t.id)} accent={P()} icon={t.icon}>{t.label}</TabPill>
        )}</For>
      </div>

      {/* ================= LIVE MAP ================= */}
      <Show when={tab() === 'map'}>
        <WarMapView
          P={P}
          all={all}
          plan={plan}
          ownedSet={ownedSet}
          guildName={guildName}
          selected={selected}
          onSelect={setSelected}
          onToggleOwn={toggleOwn}
          onSetHq={setHq}
          onEdit={(n) => { setSelected(n); setTab('planner'); }}
          loading={loading}
          loadedAt={loadedAt}
          loadErr={loadErr}
          onReload={load}
          onImportGuild={importGuild}
        />
      </Show>

      {/* ================= PLANNER ================= */}
      <Show when={tab() === 'planner'}>
        <div class="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
          <div class="xl:col-span-4">
            <Panel title="Territories" icon={<MapPin size={15} />} accent={P()}
              note={loadedAt() ? `live list · ${new Date(loadedAt()!).toLocaleTimeString()}` : 'loading…'}
              right={
                <button onClick={() => setOnlyOwned(v => !v)}
                  class="shrink-0 px-2 py-1 rounded-md border text-[9px] font-black uppercase tracking-widest"
                  style={seg(onlyOwned())}>Only mine</button>
              }>
              <div class="relative">
                <Search size={13} class="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-500" />
                <input type="text" placeholder="Search territory, guild or tag…" value={query()}
                  onInput={e => setQuery(e.currentTarget.value)}
                  class="w-full bg-[#020617] border border-[#334155] rounded-lg pl-8 pr-3 py-2 text-[12px] font-bold text-white outline-none focus:border-slate-400" />
              </div>
              <Show when={filtered().length > 0} fallback={
                <EmptyState accent={P()} icon={<MapPin size={26} />} title="Nothing matches" sub="Clear the search or turn off Only mine." />
              }>
                <div class="flex flex-col gap-1 max-h-[560px] overflow-y-auto war-scroll pr-1">
                  <For each={filtered()}>{t => {
                    const own = () => ownedSet().has(t.name);
                    const isHq = () => plan().hq === t.name;
                    const st = () => own() ? towerStats(t.name, plan(), all()) : null;
                    return (
                      <div class="rounded-lg border px-2 py-1.5 flex items-center gap-2 transition-colors"
                        style={{ 'border-color': selected() === t.name ? P() : own() ? `${P()}44` : '#1e293b', background: own() ? `${P()}0d` : '#020617' }}>
                        <button onClick={() => toggleOwn(t.name)}
                          class="w-5 h-5 rounded border-2 flex items-center justify-center shrink-0"
                          style={{ 'border-color': own() ? P() : '#475569', background: own() ? P() : 'transparent' }}
                          title={own() ? 'Remove from plan' : 'Add to plan'}>
                          <Show when={own()}><Check size={11} class="text-[#06101f]" stroke-width={4} /></Show>
                        </button>
                        <button onClick={() => setSelected(t.name)} class="min-w-0 flex-1 text-left">
                          <span class="block text-[11px] font-bold truncate" style={{ color: own() ? '#fff' : '#cbd5e1' }}>
                            {t.name}{isHq() ? ' ★' : ''}
                          </span>
                          <span class="block text-[8px] font-black uppercase tracking-wider truncate" style={{ color: '#64748b' }}>
                            {t.guild ? `[${t.prefix}] ${t.guild}` : 'unclaimed'}{st() ? ` · ${st()!.difficulty.label}` : ''}
                          </span>
                        </button>
                        <button onClick={() => setHq(t.name)} class="shrink-0 p-1 rounded"
                          style={{ color: isHq() ? '#ffaa00' : '#475569' }} title="Make this the HQ">
                          <Crown size={12} />
                        </button>
                      </div>
                    );
                  }}</For>
                </div>
              </Show>
              <div class="flex gap-1.5 pt-1">
                <button onClick={resetAll} class="flex-1 flex items-center justify-center gap-1.5 px-2 py-1.5 rounded-lg border border-[#334155] bg-[#020617] text-[10px] font-bold text-slate-300 hover:text-white">
                  <RotateCcw size={11} /> Reset all
                </button>
                <button onClick={clearPlan} class="flex-1 flex items-center justify-center gap-1.5 px-2 py-1.5 rounded-lg border border-rose-500/35 bg-rose-500/10 text-[10px] font-bold text-rose-300 hover:bg-rose-500/25">
                  <X size={11} /> Clear upgrades
                </button>
              </div>
            </Panel>
          </div>

          <div class="xl:col-span-8 flex flex-col gap-5">
            <Show when={selected() && all().has(selected()!)} fallback={
              <Panel title="Pick a territory" icon={<Shield size={15} />} accent={P()}>
                <EmptyState accent={P()} icon={<Shield size={30} />} title="Nothing selected"
                  sub="Choose a territory on the left, click one on the Live Map, or import your guild's real holdings." />
              </Panel>
            }>
              <Panel title={selected()!} icon={<Shield size={15} />} accent={P()}
                note={all().get(selected()!)!.guild ? `held by [${all().get(selected()!)!.prefix}] ${all().get(selected()!)!.guild} · ${KIND_META[all().get(selected()!)!.kind].label}` : 'unclaimed in the live list'}
                right={
                  <div class="flex items-center gap-1.5 shrink-0">
                    <button onClick={() => setTab('map')}
                      class="px-2 py-1 rounded-md border border-[#334155] bg-[#020617] text-[9px] font-black uppercase tracking-widest text-slate-300 hover:text-white flex items-center gap-1">
                      <MapIcon size={10} /> Map
                    </button>
                    <button onClick={() => setHq(selected()!)}
                      class="px-2 py-1 rounded-md border text-[9px] font-black uppercase tracking-widest flex items-center gap-1"
                      style={seg(plan().hq === selected(), '#ffaa00')}>
                      <Crown size={10} /> HQ
                    </button>
                    <button onClick={() => toggleOwn(selected()!)}
                      class="px-2 py-1 rounded-md border text-[9px] font-black uppercase tracking-widest"
                      style={seg(ownedSet().has(selected()!))}>
                      {ownedSet().has(selected()!) ? 'Held' : 'Not held'}
                    </button>
                  </div>
                }>
                <Show when={selStats()}>
                  {st => (
                    <>
                      <div class="grid grid-cols-2 md:grid-cols-4 gap-2">
                        <StatTile label="Difficulty" value={`${st().difficulty.label} (${st().difficulty.total})`} hue={st().difficulty.color} sub="total main-stat levels" />
                        <StatTile label="Effective HP" value={fmtShort(st().ehp)} hue="#ff5555" sub={`${fmtShort(st().health)} raw · ${st().defensePct}% negated`} />
                        <StatTile label="Tower DPS" value={fmtShort(st().dps)} hue="#ffaa00" sub={`${fmtShort(st().damage)} × ${st().attacksPerSec}/s`} />
                        <StatTile label="Connections" value={`×${st().conn.mult.toFixed(2)}`} hue="#22d3ee"
                          sub={st().conn.hq ? `HQ · ${st().conn.deep} owned within 4` : `${st().conn.direct} owned adjacent`} />
                      </div>
                      <div class="grid grid-cols-2 md:grid-cols-4 gap-2">
                        <StatTile label="Aura" value={st().auraSec ? `every ${st().auraSec}s` : 'none'} hue="#a3e635" />
                        <StatTile label="Volley" value={st().volleySec ? `every ${st().volleySec}s` : 'none'} hue="#94a3b8" />
                        <StatTile label="Targets" value={String(st().targets)} hue="#fb7185" />
                        <StatTile label="Minion damage" value={st().minionPct ? `+${st().minionPct}%` : 'base'} hue="#d97706" />
                      </div>
                      <div class="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1.5">
                        <InfoRow label="Resource capacity" value={fmt(st().resCapacity)} color="#a3e635" />
                        <InfoRow label="Emerald capacity" value={fmt(st().emCapacity)} color="#34d399" />
                        <InfoRow label="Distance from HQ" value={eco().dist.get(selected()!) ?? '—'} />
                        <InfoRow label="Strength score" value={(st().strength * (plan().weight[selected()!] ?? 1)).toFixed(2)} color={P()} />
                      </div>

                      {/* LIVE data from the API: real production, storage, defence, treasury */}
                      <Show when={all().get(selected()!)}>
                        {t => (
                          <div class="rounded-lg border border-[#1e293b] bg-[#020617] p-2.5 flex flex-col gap-1.5">
                            <div class="flex items-center justify-between gap-2 flex-wrap">
                              <span class="text-[9px] font-black uppercase tracking-widest text-slate-500">Live from the API</span>
                              <div class="flex gap-1.5">
                                <span class="text-[8px] font-black uppercase px-1.5 py-0.5 rounded border border-[#22d3ee44] text-[#22d3ee]">Defence {t().defences || '?'}</span>
                                <span class="text-[8px] font-black uppercase px-1.5 py-0.5 rounded border border-[#ffaa0044] text-[#ffaa00]">Treasury {t().treasuryLabel || '?'}</span>
                              </div>
                            </div>
                            <div class="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1">
                              <For each={RESOURCES}>{r => (
                                <Show when={(t().production[r] || 0) > 0 || t().live[r]}>
                                  <div class="flex items-center gap-2 text-[10px] font-mono">
                                    <span class="w-16 shrink-0 font-black uppercase" style={{ color: RES_META[r].color }}>{RES_META[r].label}</span>
                                    <span class="text-slate-300 font-bold shrink-0">{fmtShort(t().live[r]?.generation ?? (t().production[r] || 0))}/h</span>
                                    <Show when={(t().live[r]?.limit ?? 0) > 0}>
                                      <span class="text-slate-600 ml-auto shrink-0">{fmtShort(t().live[r]!.stored)}/{fmtShort(t().live[r]!.limit)}</span>
                                    </Show>
                                  </div>
                                </Show>
                              )}</For>
                            </div>
                            <p class="text-[9px] text-slate-600 leading-snug">
                              Tower upgrade levels are not published by the Wynncraft API or Wynntils - set them below to plan. The live defence label above is what the attack menu shows.
                            </p>
                          </div>
                        )}
                      </Show>

                      <div class="flex flex-wrap items-center gap-2">
                        <span class="text-[9px] font-black uppercase tracking-widest text-slate-500">Importance</span>
                        <For each={[1, 2, 3, 4, 5]}>{n => (
                          <button onClick={() => setWeight(selected()!, n)}
                            class="w-7 h-7 rounded-md border text-[10px] font-black"
                            style={seg((plan().weight[selected()!] ?? 1) === n)}>{n}</button>
                        )}</For>
                        <span class="text-[9px] font-black uppercase tracking-widest text-slate-500 ml-3">Treasury</span>
                        <For each={TREASURY_TIERS}>{(t, i) => (
                          <button onClick={() => setTreasury(selected()!, i())}
                            class="px-2 py-1 rounded-md border text-[9px] font-black uppercase tracking-wider"
                            style={seg((plan().treasury[selected()!] ?? 1) === i(), '#ffaa00')}
                            title={`${t.pct}% base · reached in ${t.time}`}>{t.label}</button>
                        )}</For>
                      </div>
                      <Show when={all().get(selected()!)!.links.length > 0}>
                        <div class="rounded-lg border border-[#1e293b] bg-[#020617] p-2.5">
                          <span class="text-[9px] font-black uppercase tracking-widest text-slate-500">Connections ({all().get(selected()!)!.links.length})</span>
                          <div class="flex flex-wrap gap-1 mt-1.5">
                            <For each={all().get(selected()!)!.links}>{l => (
                              <button onClick={() => all().has(l) && setSelected(l)}
                                class="text-[9px] font-bold px-1.5 py-0.5 rounded border"
                                style={ownedSet().has(l)
                                  ? { color: P(), 'border-color': `${P()}55`, background: `${P()}14` }
                                  : { color: '#94a3b8', 'border-color': '#1e293b', background: '#0b1120' }}>
                                {l}
                              </button>
                            )}</For>
                          </div>
                        </div>
                      </Show>
                    </>
                  )}
                </Show>
                <For each={['main', 'bonus', 'storage', 'extra'] as UpgradeGroup[]}>{group => (
                  <div class="flex flex-col gap-1.5 pt-2 border-t border-[#1e293b]">
                    <span class="text-[9px] font-black uppercase tracking-[0.18em] text-slate-500">{GROUP_LABEL[group]}</span>
                    <div class="grid grid-cols-1 md:grid-cols-2 gap-2">
                      <For each={UPGRADES.filter(u => u.group === group)}>{u => <UpgradeRow id={u.id} />}</For>
                    </div>
                  </div>
                )}</For>
              </Panel>
            </Show>
          </div>
        </div>
      </Show>

      {/* ================= ECONOMY ================= */}
      <Show when={tab() === 'economy'}>
        <div class="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
          <div class="xl:col-span-7">
            <Panel title="Per-territory ledger" icon={<Coins size={15} />} accent="#34d399"
              note="hourly income minus hourly upkeep · sorted by weighted strength">
              <Show when={eco().perTerritory.length > 0} fallback={
                <EmptyState accent="#34d399" icon={<Coins size={26} />} title="No territories"
                  sub="Select the land you hold in the Planner tab, or import your guild." />
              }>
                <div class="overflow-x-auto war-scroll">
                  <table class="w-full text-left text-[11px] border-collapse min-w-[640px]">
                    <thead>
                      <tr class="text-[9px] font-black uppercase tracking-widest text-slate-500 border-b border-[#1e293b]">
                        <th class="py-2 pr-3">Territory</th><th class="py-2 pr-3">Diff</th>
                        <For each={RESOURCES}>{r => <th class="py-2 pr-2 text-right" style={{ color: RES_META[r].color }}>{RES_META[r].label.slice(0, 3)}</th>}</For>
                        <th class="py-2 text-right">Score</th>
                      </tr>
                    </thead>
                    <tbody>
                      <For each={eco().perTerritory}>{t => (
                        <tr class="border-b border-[#131f36] last:border-0 cursor-pointer hover:bg-[#1e293b]/40"
                          onClick={() => { setSelected(t.name); setTab('planner'); }}>
                          <td class="py-1.5 pr-3">
                            <span class="font-bold text-white block truncate max-w-[190px]">{t.name}{t.name === plan().hq ? ' ★' : ''}</span>
                            <span class="text-[8px] font-black uppercase tracking-wider text-slate-600">w{t.weight} · conn ×{t.stats.conn.mult.toFixed(2)}</span>
                          </td>
                          <td class="py-1.5 pr-3 font-black text-[9px] uppercase" style={{ color: t.stats.difficulty.color }}>{t.stats.difficulty.label}</td>
                          <For each={RESOURCES}>{r => (
                            <td class="py-1.5 pr-2 text-right font-mono font-bold"
                              style={{ color: t.net[r] > 0 ? '#34d399' : t.net[r] < 0 ? '#fb7185' : '#475569' }}>
                              {t.net[r] === 0 ? '—' : (t.net[r] > 0 ? '+' : '') + fmtShort(t.net[r])}
                            </td>
                          )}</For>
                          <td class="py-1.5 text-right font-mono font-bold" style={{ color: P() }}>{(t.stats.strength * t.weight).toFixed(1)}</td>
                        </tr>
                      )}</For>
                    </tbody>
                    <tfoot>
                      <tr class="border-t-2 border-[#334155]">
                        <td class="py-2 pr-3 text-[10px] font-black uppercase tracking-widest text-slate-400">Net / hour</td>
                        <td />
                        <For each={RESOURCES}>{r => (
                          <td class="py-2 pr-2 text-right font-mono font-black text-[11px]"
                            style={{ color: eco().net[r] >= 0 ? '#34d399' : '#fb7185' }}>{fmtShort(eco().net[r])}</td>
                        )}</For>
                        <td class="py-2 text-right font-mono font-black" style={{ color: P() }}>{eco().totalStrength.toFixed(1)}</td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
                <p class="text-[10px] text-slate-500 leading-relaxed">
                  Income assumes open borders and no foreign tax on the route to your HQ. Foreign taxes along a trade route would reduce what actually arrives.
                </p>
              </Show>
            </Panel>
          </div>
          <div class="xl:col-span-5 flex flex-col gap-5">
            <Panel title="Attack simulator" icon={<Swords size={15} />} accent="#fb7185"
              note="what it costs you to attack from this plan">
              <div class="flex items-center gap-2">
                <span class="text-[9px] font-black uppercase tracking-widest text-slate-500 shrink-0">Route tax</span>
                <input type="range" class="war-range flex-1" min="0" max="40" step="5"
                  value={plan().taxPct} onInput={e => patch({ taxPct: Number(e.currentTarget.value) })} />
                <span class="text-[11px] font-mono font-bold text-white w-10 text-right">{plan().taxPct}%</span>
              </div>
              <InfoRow label="Territories you hold" value={ownedSet().size} />
              <InfoRow label="Base attack cost" value={`${fmt(attackCost(ownedSet().size, 0))} emeralds`} color="#34d399" />
              <InfoRow label="With route tax" value={`${fmt(attackCost(ownedSet().size, plan().taxPct))} emeralds`} color="#fb7185" />
              <InfoRow label="Attack timer at distance 1" value={`${attackMinutes(1)} min`} />
              <InfoRow label="Attack timer at distance 4" value={`${attackMinutes(4)} min`} />
              <p class="text-[10px] text-slate-500 leading-relaxed">
                You are never taxed by the guild you are attacking. Routing through a taxed third-party territory is what raises the price.
              </p>
            </Panel>
            <Panel title="Tower damage ramp" icon={<Timer size={15} />} accent="#ffaa00"
              note="base damage multiplier per minute after the tower starts">
              <div class="grid grid-cols-7 gap-1">
                <For each={TOWER_RAMP}>{(m, i) => (
                  <div class="rounded-md border border-[#1e293b] bg-[#020617] px-1 py-1.5 text-center">
                    <div class="text-[8px] font-black text-slate-600">{i() + 1}m</div>
                    <div class="text-[10px] font-mono font-black text-amber-300">{m}×</div>
                  </div>
                )}</For>
              </div>
              <Show when={selStats()}>
                {st => (
                  <p class="text-[11px] text-slate-400 leading-relaxed">
                    At minute 5 the selected tower hits for about <strong class="text-amber-300">{fmt(st().damage * TOWER_RAMP[4])}</strong> per attack.
                  </p>
                )}
              </Show>
            </Panel>
          </div>
        </div>
      </Show>

      {/* ================= AUTO-PLAN ================= */}
      <Show when={tab() === 'auto'}>
        <div class="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
          <div class="xl:col-span-5">
            <Panel title="Optimiser" icon={<Wand2 size={15} />} accent={P()}
              note="spends your hourly income where it buys the most weighted defence">
              <div class="flex flex-col gap-1.5">
                <div class="flex items-center justify-between">
                  <span class="text-[9px] font-black uppercase tracking-widest text-slate-500">Spend up to</span>
                  <span class="text-[11px] font-mono font-bold text-white">{plan().spendPct}% of income</span>
                </div>
                <input type="range" class="war-range w-full" min="30" max="100" step="5"
                  value={plan().spendPct} onInput={e => patch({ spendPct: Number(e.currentTarget.value) })} />
                <p class="text-[10px] text-slate-500 leading-relaxed">Leave headroom for attacks and temporary boosts. 85% is a safe default.</p>
              </div>
              <button onClick={() => patch({ includeEconomy: !plan().includeEconomy })}
                class="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg border text-left"
                style={seg(plan().includeEconomy)}>
                <Coins size={13} />
                <span class="flex-1 text-[11px] font-bold">Also buy production & storage upgrades</span>
                <Show when={plan().includeEconomy}><Check size={13} /></Show>
              </button>
              <div class="grid grid-cols-2 gap-1.5">
                <button onClick={() => runAuto(true)} disabled={running()}
                  class="flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-lg text-[10px] font-black uppercase tracking-widest disabled:opacity-50"
                  style={{ background: P(), color: '#06101f' }}>
                  <Show when={running()} fallback={<Wand2 size={13} />}><RefreshCw size={13} class="animate-spin" /></Show>
                  Plan from scratch
                </button>
                <button onClick={() => runAuto(false)} disabled={running()}
                  class="flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-lg border text-[10px] font-black uppercase tracking-widest disabled:opacity-50"
                  style={seg(true)}>
                  <Zap size={13} /> Improve current
                </button>
              </div>
              <button onClick={() => patch({ weight: suggestWeights(plan(), all()) }, true)}
                class="w-full flex items-center justify-center gap-1.5 px-2 py-1.5 rounded-lg border border-[#334155] bg-[#020617] text-[10px] font-bold text-slate-300 hover:text-white">
                <Gauge size={11} /> Suggest importance (HQ 5 · neighbours 3 · chokes 2)
              </button>
              <div class="rounded-lg border border-[#1e293b] bg-[#020617] p-2.5">
                <span class="text-[9px] font-black uppercase tracking-widest text-slate-500">How it decides</span>
                <ul class="text-[10px] text-slate-400 mt-1.5 flex flex-col gap-1 leading-snug">
                  <li>· Every candidate level is trial-applied and measured.</li>
                  <li>· Score = effective HP + tower DPS + aura / volley pressure + multi-target, times importance.</li>
                  <li>· Cost is compared against how much of that resource you actually earn.</li>
                  <li>· Connection bonuses, treasury and efficiency income are recomputed as it goes.</li>
                  <li>· Respects the 5-territory caps on XP Seeking and Multi-Attack.</li>
                </ul>
              </div>
            </Panel>
          </div>
          <div class="xl:col-span-7">
            <Panel title="Result" icon={<TrendingUp size={15} />} accent="#34d399"
              note={result() ? `${result()!.steps.length} upgrades placed` : 'run the optimiser to see the allocation'}
              right={
                <Show when={result()}>
                  <button onClick={() => setResult(null)} class="shrink-0 p-1.5 rounded-lg border border-[#334155] bg-[#020617] text-slate-400 hover:text-white"><X size={13} /></button>
                </Show>
              }>
              <Show when={result()} fallback={
                <EmptyState accent="#34d399" icon={<Wand2 size={28} />} title="No run yet"
                  sub="Select your land, set an HQ, then press Plan from scratch. The optimiser respects your income and never over-spends a resource." />
              }>
                {r => (
                  <>
                    <div class="grid grid-cols-3 gap-2">
                      <StatTile label="Strength before" value={r().before.toFixed(1)} hue="#94a3b8" />
                      <StatTile label="Strength after" value={r().after.toFixed(1)} hue="#34d399" />
                      <StatTile label="Upgrades placed" value={String(r().steps.length)} hue={P()} />
                    </div>
                    <div class="grid grid-cols-2 md:grid-cols-5 gap-2">
                      <For each={RESOURCES}>{res => (
                        <StatTile label={`${RES_META[res].label} spent`} value={`${fmtShort(r().spent[res])}/h`} hue={RES_META[res].color} />
                      )}</For>
                    </div>
                    <div class="flex flex-col gap-1 max-h-[420px] overflow-y-auto war-scroll pr-1">
                      <For each={r().steps.slice(0, 200)}>{s => (
                        <div class="flex items-center gap-2 rounded-lg border border-[#1e293b] bg-[#020617] px-2 py-1.5">
                          <span class="w-1.5 h-1.5 rounded-full shrink-0" style={{ background: RES_META[s.res].color }} />
                          <button onClick={() => { setSelected(s.name); setTab('planner'); }} class="min-w-0 flex-1 text-left">
                            <span class="block text-[11px] font-bold text-white truncate">{s.name}</span>
                            <span class="block text-[9px] font-semibold text-slate-500 truncate">{UP_BY_ID[s.upgrade]?.label} → level {s.to}</span>
                          </button>
                          <span class="text-[9px] font-mono font-bold shrink-0" style={{ color: RES_META[s.res].color }}>{fmt(s.cost)}/h</span>
                          <ChevronRight size={12} class="text-slate-700 shrink-0" />
                        </div>
                      )}</For>
                    </div>
                  </>
                )}
              </Show>
            </Panel>
          </div>
        </div>
      </Show>

      {/* ================= REFERENCE ================= */}
      <Show when={tab() === 'reference'}>
        <div class="grid grid-cols-1 xl:grid-cols-2 gap-5 items-start">
          <Panel title="Tower baselines & difficulty" icon={<Info size={15} />} accent="#38bdf8">
            <div class="grid grid-cols-2 gap-2">
              <StatTile label="Base damage" value={fmt(BASE.damage)} hue="#ffaa00" sub="per hit, 0 connections" />
              <StatTile label="Base health" value={fmtShort(BASE.health)} hue="#ff5555" />
              <StatTile label="Base defence" value={`${BASE.defense}%`} hue="#22d3ee" />
              <StatTile label="Base attack speed" value={`${BASE.attackSpeed}/s`} hue="#a3e635" />
              <StatTile label="Resource storage" value={fmt(BASE_STORAGE.resource)} hue="#d97706" />
              <StatTile label="Emerald storage" value={fmt(BASE_STORAGE.emeralds)} hue="#34d399" />
            </div>
            <div class="flex flex-col gap-1">
              <For each={DIFF_BANDS}>{b => (
                <div class="flex items-center justify-between gap-2 text-[11px] rounded-lg border px-2.5 py-1.5"
                  style={{ 'border-color': `${b.color}33`, background: `${b.color}0a` }}>
                  <span class="font-black" style={{ color: b.color }}>{b.label}</span>
                  <span class="font-mono text-slate-400">≤ {b.max} total main levels</span>
                </div>
              )}</For>
            </div>
            <p class="text-[10px] text-slate-500 leading-relaxed">
              Difficulty counts only the four main stats. The bands are an estimate - the in-game attack menu is authoritative,
              and it can display Very Low incorrectly, so check important targets twice.
            </p>
            <div class="rounded-lg border border-[#1e293b] bg-[#020617] p-2.5">
              <span class="text-[9px] font-black uppercase tracking-widest text-slate-500">Connection bonuses</span>
              <ul class="text-[11px] text-slate-400 mt-1.5 flex flex-col gap-1 leading-snug">
                <li>· Normal territory: <strong class="text-white">+30%</strong> damage and health per owned adjacent territory.</li>
                <li>· HQ: <strong class="text-white">+50%</strong> base, then <strong class="text-white">+25%</strong> per owned territory within 4 steps.</li>
                <li>· Multi-Attack and XP Seeking are each limited to <strong class="text-white">5 territories</strong> per guild.</li>
              </ul>
            </div>
          </Panel>
          <Panel title="Treasury bonus & capture loot" icon={<TrendingUp size={15} />} accent="#ffaa00"
            note="tier % × (1 − max(0, distance − 2) × 0.15)">
            <div class="overflow-x-auto war-scroll">
              <table class="w-full text-left text-[11px] border-collapse">
                <thead><tr class="text-[9px] font-black uppercase tracking-widest text-slate-500 border-b border-[#1e293b]">
                  <th class="py-2 pr-3">Tier</th><th class="py-2 pr-3">Base</th><th class="py-2 pr-3">Reached in</th><th class="py-2 pr-3">At dist 5</th><th class="py-2">Capture loot</th></tr></thead>
                <tbody>
                  <For each={TREASURY_TIERS}>{(t, i) => (
                    <tr class="border-b border-[#131f36] last:border-0">
                      <td class="py-1.5 pr-3 font-bold text-white">{t.label}</td>
                      <td class="py-1.5 pr-3 font-mono text-amber-300">{t.pct}%</td>
                      <td class="py-1.5 pr-3 text-slate-400">{t.time}</td>
                      <td class="py-1.5 pr-3 font-mono text-slate-300">{(t.pct * (1 - 3 * 0.15)).toFixed(1)}%</td>
                      <td class="py-1.5 font-mono text-emerald-300">≈{fmt(CAPTURE_LOOT[i()].emeralds)}e + {fmt(CAPTURE_LOOT[i()].resource)}/res</td>
                    </tr>
                  )}</For>
                </tbody>
              </table>
            </div>
            <p class="text-[10px] text-slate-500 leading-relaxed">
              Taking a territory resets its treasury and hands you its stored loot, so a captured tile falls back to a low-treasury defence. Assume Low when building a baseline. The Live Map shows the real stored amounts.
            </p>
            <div class="rounded-lg border border-[#1e293b] bg-[#020617] p-2.5">
              <span class="text-[9px] font-black uppercase tracking-widest text-slate-500">Territory types</span>
              <div class="flex flex-col gap-1 mt-1.5">
                <For each={(Object.keys(KIND_META) as TerrKind[])}>{k => (
                  <div class="flex items-start gap-2 text-[11px]">
                    <span class="shrink-0 font-black" style={{ color: KIND_META[k].hue }}>{KIND_META[k].label}</span>
                    <span class="text-slate-400 leading-snug">{KIND_META[k].note}</span>
                  </div>
                )}</For>
              </div>
            </div>
          </Panel>
          <For each={['main', 'bonus', 'storage', 'extra'] as UpgradeGroup[]}>{group => (
            <Panel title={GROUP_LABEL[group]} icon={<Layers size={15} />} accent={P()}>
              <For each={UPGRADES.filter(u => u.group === group)}>{u => (
                <div class="rounded-lg border border-[#1e293b] bg-[#020617] p-2.5">
                  <div class="flex items-center justify-between gap-2 flex-wrap">
                    <span class="text-[12px] font-black text-white">{u.label}</span>
                    <span class="text-[9px] font-black uppercase tracking-widest" style={{ color: RES_META[u.cost].color }}>
                      {RES_META[u.cost].label}{u.territoryCap ? ` · max ${u.territoryCap} tiles` : ''}
                    </span>
                  </div>
                  <p class="text-[10px] text-slate-500 leading-snug mt-0.5">{u.desc}</p>
                  <div class="overflow-x-auto war-scroll mt-1.5">
                    <table class="w-full text-left text-[10px] border-collapse">
                      <tbody>
                        <tr>
                          <td class="py-0.5 pr-2 text-slate-600 font-black">Lv</td>
                          <For each={u.costs}>{(_, i) => <td class="py-0.5 pr-2 font-mono text-slate-500">{i() + 1}</td>}</For>
                        </tr>
                        <tr>
                          <td class="py-0.5 pr-2 text-slate-600 font-black">/h</td>
                          <For each={u.costs}>{c => <td class="py-0.5 pr-2 font-mono" style={{ color: RES_META[u.cost].color }}>{fmtShort(c)}</td>}</For>
                        </tr>
                        <tr>
                          <td class="py-0.5 pr-2 text-slate-600 font-black">{u.unit.split(' ')[0]}</td>
                          <For each={u.effects}>{e => <td class="py-0.5 pr-2 font-mono text-slate-300">{u.format ? u.format(e) : e}</td>}</For>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </div>
              )}</For>
            </Panel>
          )}</For>
        </div>
      </Show>

      <div class="flex items-center justify-center gap-2 pt-1 text-[9px] font-black uppercase tracking-[0.28em] text-slate-700">
        <Shield size={11} /> Live territory graph · maths · plan saved to your profile
      </div>
    </div>
  );
}