import { createSignal, createMemo, createEffect, onMount, onCleanup, Show, For, batch } from 'solid-js';
import {
	Search, ZoomIn, ZoomOut, Maximize2, Crosshair, RefreshCw, Lock,
	Shield, Trash2, Layers, Grid3x3, Flag, MapPin, Eye, EyeOff, Settings,
	AlertTriangle, Info, X, Compass, Sliders, Navigation, Locate,
	Swords, Check, Copy, Sparkles, Users, Crown, Filter, Plus,
	Coins, Timer, ChevronRight, Palette, ScrollText, Diamond, UserPlus,
	Activity, Globe, History, Pause, Play, ChevronDown, Gauge, Pin,
	Share2, Target, Bug
} from 'lucide-solid';
import { showToast } from '../store/toastStore';
import { KitStyles } from './Kit';
import { WOODCUTTING, MINING, FARMING, FISHING, type Mat } from './Materials';
import { fetchHeadImage } from '../engine/mojangSkinClient';
// ---------------------------------------------------------------------------
// TYPES
// ---------------------------------------------------------------------------
interface Terr {
	name: string; guild: string; prefix: string; hq: boolean; acquired: string | null;
	treasury: string | null; defences: string | null; links: string[];
	resources: { type: string; stored: number; limit: number }[];
	x1: number; x2: number; z1: number; z2: number;
}
interface Live {
	uuid: string | null; name: string; nickname: string | null;
	server: string | null; x: number; y: number; z: number;
	group: 'self' | 'party' | 'friends' | 'guild' | 'other';
}
interface Marker { name: string; icon: string; x: number; y: number; z: number }
interface WEvent {
	name: string; internalName: string; level: number | null;
	difficulty: string | null; schedule: string | null; points: { x: number; z: number }[];
}
interface Member {
	name: string; uuid: string | null; rank: string; rankKey: string;
	online: boolean; server: string | null;
}
interface Friend {
	name: string; uuid: string | null; online: boolean; server: string | null;
	guild: string | null; error?: boolean; note?: string;
}
interface Seen { x: number; y: number; z: number; server: string | null; at: string }
interface Pinned { x: number; z: number; at: string; note?: string }
interface Pin {
	id: string; name: string; x: number; z: number;
	note?: string; icon?: string; color?: string; at: string;
}
interface Rect { x1: number; z1: number; x2: number; z2: number }
interface Tile { file: string; rect: Rect }
interface RegionDef {
	id: string; label: string; hue: string; world: Rect; dx: number; dz: number;
	tiles: Tile[]; on: boolean; note: string;
}
type CoordKind = 'live' | 'pinned' | 'seen';
interface Coord { x: number; y?: number; z: number; server: string | null; at: string; kind: CoordKind }
interface Plot {
	name: string; uuid: string | null; x: number; z: number; color: string;
	kind: CoordKind; self: boolean; server: string | null; at: string;
}
interface Row {
	name: string; uuid: string | null; sub: string; hue: string;
	online: boolean; sameWorld: boolean; server: string | null; kind: 'guild' | 'friend';
}
interface ProbeSample {
	key: string; region: string | null; pixel: [number, number];
	computed: [number, number]; truth: [number, number] | null;
}
type RailTab = 'layers' | 'players' | 'wars';
type WarSort = 'name' | 'guild' | 'held' | 'defences';
// ---------------------------------------------------------------------------
// PALETTE
// ---------------------------------------------------------------------------
const C = {
	bg: '#0b0f18', surface: '#141926', raise: '#1c2231', border: '#2a3244',
	soft: '#222a3a', text: '#e8ecf4', sub: '#98a2b8', faint: '#6b7488',
	online: '#34d399', offline: '#5b6478', landmark: '#ffcf4d',
	danger: '#fb7185', info: '#38bdf8', party: '#22d3ee', friends: '#fbbf24',
	action: '#a3e635', stale: '#a78bfa', grid: 'rgba(120,160,200,0.10)'
};
const GUILD_HUES = ['#38bdf8', '#a855f7', '#f59e0b', '#22d3ee', '#84cc16', '#f43f5e', '#818cf8', '#14b8a6'];
const hueFor = (name: string) => {
	let h = 0; const s = String(name || '');
	for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
	return GUILD_HUES[h % GUILD_HUES.length];
};
const GROUP_COLOR: Record<string, string> = {
	party: C.party, friends: C.friends, guild: C.online, other: C.stale, self: '#ffffff'
};
const KIND_LABEL_KIND: Record<CoordKind, string> = {
	live: 'Live position', pinned: 'Pinned by a player', seen: 'Last known position'
};
const RANK_COLOR: Record<string, string> = {
	owner: '#ffaa00', chief: '#ff5555', strategist: '#c084fc',
	captain: '#55ffff', recruiter: '#55ff55', recruit: '#94a3b8'
};
const RANK_TIERS = [
	{ key: 'owner', label: 'Owner' }, { key: 'chief', label: 'Chief' },
	{ key: 'strategist', label: 'Strategist' }, { key: 'captain', label: 'Captain' },
	{ key: 'recruiter', label: 'Recruiter' }, { key: 'recruit', label: 'Recruit' }
];
const PIN_COLORS = ['#ffcf4d', '#fb7185', '#38bdf8', '#34d399', '#c084fc', '#f59e0b', '#22d3ee', '#ffffff'];
const MAX_FRIENDS = 16;
const POLL_MS = 15000;
const API = 'https://api.wynncraft.com/v3';
const CODE_PREFIX = 'WTPOS1:';
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const uid = () => 'pin_' + Date.now() + '_' + Math.floor(Math.random() * 9999);
const fmtNum = (n: any) => (Number(n) || 0).toLocaleString();
const ago = (iso: any) => {
	if (!iso) return 'never';
	const t = new Date(iso).getTime();
	if (!isFinite(t)) return 'never';
	const d = Date.now() - t;
	if (d < 60000) return `${Math.max(1, Math.floor(d / 1000))}s ago`;
	const m = Math.floor(d / 60000);
	if (m < 60) return `${m}m ago`;
	const h = Math.floor(m / 60);
	if (h < 24) return `${h}h ago`;
	return `${Math.floor(h / 24)}d ago`;
};
// ---------------------------------------------------------------------------
// REQUEST BUDGET + CANCELLATION
// ---------------------------------------------------------------------------
const inflight = new Set<AbortController>();
let disposed = false;
const buckets: Record<string, number[]> = { map: [], player: [], guild: [] };
const BUCKET_CAP: Record<string, number> = { map: 40, player: 45, guild: 20 };
const budgetUse = (b: string) => {
	const now = Date.now();
	buckets[b] = (buckets[b] || []).filter(t => now - t < 60000);
	buckets[b].push(now);
};
const budgetLeft = (b: string) => {
	const now = Date.now();
	const arr = (buckets[b] || []).filter(t => now - t < 60000);
	return Math.max(0, (BUCKET_CAP[b] || 30) - arr.length);
};
const budgetOk = (b: string) => budgetLeft(b) > 0;
async function apiGet(path: string, bucket: string, ms = 14000): Promise<any> {
	if (disposed) throw new Error('disposed');
	if (!budgetOk(bucket)) throw new Error('rate budget reached - wait a moment');
	const ctrl = new AbortController();
	inflight.add(ctrl);
	const timer = setTimeout(() => ctrl.abort(), ms);
	budgetUse(bucket);
	try {
		const res = await fetch(`${API}${path}`, { signal: ctrl.signal, headers: { Accept: 'application/json' } });
		if (!res.ok) throw new Error(`HTTP ${res.status}`);
		return await res.json();
	} finally {
		clearTimeout(timer);
		inflight.delete(ctrl);
	}
}
const abortAll = () => { for (const c of inflight) { try { c.abort(); } catch { } } inflight.clear(); };
// ---------------------------------------------------------------------------
// POSITION CODES
// ---------------------------------------------------------------------------
const encodePos = (name: string, x: number, z: number, at: string) => {
	try {
		return CODE_PREFIX + btoa(unescape(encodeURIComponent(JSON.stringify({ n: name, x: Math.round(x), z: Math.round(z), t: at }))));
	} catch { return ''; }
};
// ---------------------------------------------------------------------------
// PLAYER HEADS - cut locally from the official Mojang skin. No mirrors.
// ---------------------------------------------------------------------------
const LOCAL_HEAD = '/wynncraft/mapicons/player_head.png';
const headCache = new Map<string, HTMLImageElement | null>();
const headPending = new Map<string, Promise<HTMLImageElement | null>>();
const headKey = (name: string, uuid?: string | null) => String(uuid || name || '').toLowerCase();
function loadHead(name: string, uuid?: string | null): Promise<HTMLImageElement | null> {
	const key = headKey(name, uuid);
	if (!key) return Promise.resolve(null);
	if (headCache.has(key)) return Promise.resolve(headCache.get(key)!);
	if (headPending.has(key)) return headPending.get(key)!;
	const p = fetchHeadImage(name, uuid).then(img => {
		headCache.set(key, img);
		return img;
	});
	headPending.set(key, p);
	return p;
}
// ---------------------------------------------------------------------------
// ICONS + POI CLASSIFICATION
// ---------------------------------------------------------------------------
const ICON_DIR = '/wynncraft/mapicons/';
const ICON_FILES = [
	'alchemist_station', 'armor_merchant', 'armoring_station', 'blacksmith', 'booth_shop',
	'boss_altar', 'cave', 'chest_t1', 'chest_t2', 'chest_t3', 'chest_t4', 'cooking_station',
	'diamond', 'dungeon_entrance', 'dungeon_merchant', 'dungeon_scroll_merchant',
	'emerald_merchant', 'exchange_merchant', 'farming', 'fast_travel', 'fireball', 'fishing',
	'flag', 'grind_spot', 'guild_headquarters', 'housing_balloon', 'item_identifier',
	'item_upgrader', 'jeweling_station', 'liquid_merchant', 'lootrun_camp', 'mining',
	'mount_enclosure', 'mount_merchant', 'party_finder', 'player_head', 'pointer',
	'potion_merchant', 'raid_entrance', 'scribing_station', 'scroll_merchant', 'seaskipper',
	'shrine', 'sign', 'star', 'tailoring_station', 'tool_merchant', 'trade_market', 'wall',
	'waypoint', 'weapon_merchant', 'weaponsmithing_station', 'woodcutting', 'woodworking_station'
];
const iconImg = new Map<string, HTMLImageElement>();
const iconUrl = (n: string) => ICON_DIR + n + '.png';
type PoiKind = 'npc' | 'quest' | 'miniquest' | 'gathering' | 'cave' | 'dungeon' | 'lootrun' | 'landmark';
const KIND_LABEL: Record<PoiKind, string> = {
	npc: 'NPC', quest: 'Quests', miniquest: 'Mini-quests', gathering: 'Gathering nodes',
	cave: 'Caves', dungeon: 'Dungeons & Raids', lootrun: 'Lootrun camps', landmark: 'Other markers'
};
const KIND_HINT: Record<PoiKind, string> = {
	npc: 'Crafting stations, merchants, banks, trade markets, housing balloons and every other NPC',
	quest: 'Quest markers', miniquest: 'Mini-quest markers',
	gathering: 'The exact node collection from the Gathering tab',
	cave: 'Cave entrances only', dungeon: 'Dungeon and raid entrances',
	lootrun: 'Lootrun camp sites', landmark: 'Shrines, altars, grind spots, chests, signs'
};
const KIND_HUE: Record<string, string> = {
	npc: '#c084fc', quest: '#ffcf4d', miniquest: '#38bdf8', gathering: '#84cc16',
	cave: '#22d3ee', dungeon: '#fb7185', lootrun: '#f59e0b', landmark: '#94a3b8', event: '#fb7185'
};
const normIcon = (s: any) => String(s || '').toLowerCase().replace(/\.png$/, '').replace(/[^a-z0-9]/g, '');
const ALIAS: Record<string, { file: string; kind: PoiKind }> = {};
const put = (keys: string[], file: string, kind: PoiKind) => { for (const k of keys) ALIAS[normIcon(k)] = { file, kind }; };
put(['Quest', 'Quest_Start', 'QuestStart', 'NPC_Quest', 'Quest_Giver', 'quest'], 'star', 'quest');
put(['MiniQuest', 'Mini_Quest', 'Miniquest', 'NPC_MiniQuest', 'miniquest'], 'diamond', 'miniquest');
put(['Profession_Alchemism', 'Alchemism_Station', 'Alchemist_Station'], 'alchemist_station', 'npc');
put(['Profession_Armouring', 'Profession_Armoring', 'Armouring_Station', 'Armoring_Station'], 'armoring_station', 'npc');
put(['Profession_Cooking', 'Cooking_Station'], 'cooking_station', 'npc');
put(['Profession_Jeweling', 'Jeweling_Station'], 'jeweling_station', 'npc');
put(['Profession_Scribing', 'Scribing_Station'], 'scribing_station', 'npc');
put(['Profession_Tailoring', 'Tailoring_Station'], 'tailoring_station', 'npc');
put(['Profession_Weaponsmithing', 'Weaponsmithing_Station'], 'weaponsmithing_station', 'npc');
put(['Profession_Woodworking', 'Woodworking_Station'], 'woodworking_station', 'npc');
put(['Profession_Farming', 'Farming'], 'farming', 'gathering');
put(['Profession_Mining', 'Mining'], 'mining', 'gathering');
put(['Profession_Fishing', 'Fishing'], 'fishing', 'gathering');
put(['Profession_Woodcutting', 'Woodcutting'], 'woodcutting', 'gathering');
put(['Merchant_Armour', 'Merchant_Armor', 'Armor_Merchant'], 'armor_merchant', 'npc');
put(['Merchant_Weapon', 'Weapon_Merchant'], 'weapon_merchant', 'npc');
put(['Merchant_Tool', 'Tool_Merchant'], 'tool_merchant', 'npc');
put(['Merchant_Potion', 'Potion_Merchant'], 'potion_merchant', 'npc');
put(['Merchant_Scroll', 'Scroll_Merchant'], 'scroll_merchant', 'npc');
put(['Merchant_Emerald', 'Emerald_Merchant', 'Bank', 'NPC_Bank', 'Merchant_Bank'], 'emerald_merchant', 'npc');
put(['Merchant_Liquid', 'Liquid_Merchant'], 'liquid_merchant', 'npc');
put(['Merchant_Dungeon', 'Dungeon_Merchant'], 'dungeon_merchant', 'npc');
put(['Merchant_DungeonScroll', 'Dungeon_Scroll_Merchant'], 'dungeon_scroll_merchant', 'npc');
put(['Merchant_Exchange', 'Exchange_Merchant'], 'exchange_merchant', 'npc');
put(['Merchant_Booth', 'Booth_Shop', 'Merchant_Other', 'Merchant_Shop'], 'booth_shop', 'npc');
put(['Merchant_Mount', 'Mount_Merchant'], 'mount_merchant', 'npc');
put(['NPC_Blacksmith', 'Blacksmith'], 'blacksmith', 'npc');
put(['NPC_ItemIdentifier', 'Item_Identifier', 'Identifier'], 'item_identifier', 'npc');
put(['NPC_ItemUpgrader', 'Item_Upgrader', 'Upgrader'], 'item_upgrader', 'npc');
put(['NPC_TradeMarket', 'Trade_Market', 'TradeMarket'], 'trade_market', 'npc');
put(['NPC_PartyFinder', 'Party_Finder', 'PartyFinder'], 'party_finder', 'npc');
put(['NPC_FastTravel', 'Fast_Travel', 'FastTravel'], 'fast_travel', 'npc');
put(['NPC_Seaskipper', 'Seaskipper', 'VSS_Seaskipper'], 'seaskipper', 'npc');
put(['NPC_MountEnclosure', 'Mount_Enclosure'], 'mount_enclosure', 'npc');
put(['NPC_GuildHeadquarters', 'Guild_Headquarters', 'GuildHQ'], 'guild_headquarters', 'npc');
put(['NPC_HousingBalloon', 'Housing_Balloon', 'HousingBalloon', 'Balloon', 'NPC_Balloon',
	'Housing', 'NPC_Housing', 'Housing_Teleport', 'Teleport_Balloon', 'Player_Housing'], 'housing_balloon', 'npc');
put(['Cave', 'Cave_Entrance', 'CaveEntrance', 'NPC_Cave'], 'cave', 'cave');
put(['Dungeon_Entrance', 'Dungeon', 'NPC_Dungeon'], 'dungeon_entrance', 'dungeon');
put(['Raid_Entrance', 'Raid', 'NPC_Raid'], 'raid_entrance', 'dungeon');
put(['Lootrun_Camp', 'LootrunCamp', 'Lootrun'], 'lootrun_camp', 'lootrun');
put(['Chest_T1', 'Chest1'], 'chest_t1', 'landmark');
put(['Chest_T2', 'Chest2'], 'chest_t2', 'landmark');
put(['Chest_T3', 'Chest3', 'Chest'], 'chest_t3', 'landmark');
put(['Chest_T4', 'Chest4'], 'chest_t4', 'landmark');
put(['Boss_Altar', 'BossAltar'], 'boss_altar', 'landmark');
put(['Shrine', 'Soul_Point', 'SoulPoint'], 'shrine', 'landmark');
put(['Grind_Spot', 'GrindSpot'], 'grind_spot', 'landmark');
put(['Waypoint'], 'waypoint', 'landmark');
put(['Sign'], 'sign', 'landmark');
put(['Wall'], 'wall', 'landmark');
put(['Flag'], 'flag', 'landmark');
put(['Star'], 'star', 'landmark');
put(['Diamond'], 'diamond', 'landmark');
put(['Fireball'], 'fireball', 'landmark');
put(['Pointer'], 'pointer', 'landmark');
put(['Player_Head', 'PlayerHead'], 'player_head', 'landmark');
const byName = (name: string): { file: string; kind: PoiKind } | null => {
	const n = String(name || '').toLowerCase();
	if (!n) return null;
	if (/mini[\s_-]*quest/.test(n)) return { file: 'diamond', kind: 'miniquest' };
	if (/\bquest\b|\bquests\b/.test(n)) return { file: 'star', kind: 'quest' };
	if (/balloon|housing/.test(n)) return { file: 'housing_balloon', kind: 'npc' };
	if (/trade\s*market/.test(n)) return { file: 'trade_market', kind: 'npc' };
	if (/\bbank\b/.test(n)) return { file: 'emerald_merchant', kind: 'npc' };
	if (/blacksmith/.test(n)) return { file: 'blacksmith', kind: 'npc' };
	if (/identifier/.test(n)) return { file: 'item_identifier', kind: 'npc' };
	if (/upgrader/.test(n)) return { file: 'item_upgrader', kind: 'npc' };
	if (/party\s*finder/.test(n)) return { file: 'party_finder', kind: 'npc' };
	if (/seaskipper/.test(n)) return { file: 'seaskipper', kind: 'npc' };
	if (/fast\s*travel/.test(n)) return { file: 'fast_travel', kind: 'npc' };
	if (/mount/.test(n)) return { file: /enclosure|stable/.test(n) ? 'mount_enclosure' : 'mount_merchant', kind: 'npc' };
	if (/headquarters|guild\s*hall/.test(n)) return { file: 'guild_headquarters', kind: 'npc' };
	if (/liquid/.test(n)) return { file: 'liquid_merchant', kind: 'npc' };
	if (/dungeon.*scroll/.test(n)) return { file: 'dungeon_scroll_merchant', kind: 'npc' };
	if (/dungeon.*(merchant|shop)/.test(n)) return { file: 'dungeon_merchant', kind: 'npc' };
	if (/scroll\s*merchant/.test(n)) return { file: 'scroll_merchant', kind: 'npc' };
	if (/potion\s*merchant/.test(n)) return { file: 'potion_merchant', kind: 'npc' };
	if (/tool\s*merchant/.test(n)) return { file: 'tool_merchant', kind: 'npc' };
	if (/(weapon|armour|armor)\s*merchant/.test(n)) return { file: /weapon/.test(n) ? 'weapon_merchant' : 'armor_merchant', kind: 'npc' };
	if (/emerald\s*merchant/.test(n)) return { file: 'emerald_merchant', kind: 'npc' };
	if (/merchant|shop|booth/.test(n)) return { file: 'booth_shop', kind: 'npc' };
	if (/alchemis/.test(n)) return { file: 'alchemist_station', kind: 'npc' };
	if (/armouring|armoring/.test(n)) return { file: 'armoring_station', kind: 'npc' };
	if (/cooking/.test(n)) return { file: 'cooking_station', kind: 'npc' };
	if (/jewelin/.test(n)) return { file: 'jeweling_station', kind: 'npc' };
	if (/scribing/.test(n)) return { file: 'scribing_station', kind: 'npc' };
	if (/tailoring/.test(n)) return { file: 'tailoring_station', kind: 'npc' };
	if (/weaponsmithing/.test(n)) return { file: 'weaponsmithing_station', kind: 'npc' };
	if (/woodworking/.test(n)) return { file: 'woodworking_station', kind: 'npc' };
	if (/station|crafting/.test(n)) return { file: 'booth_shop', kind: 'npc' };
	if (/lootrun/.test(n)) return { file: 'lootrun_camp', kind: 'lootrun' };
	if (/\bcave\b|\bcavern\b/.test(n)) return { file: 'cave', kind: 'cave' };
	if (/raid/.test(n)) return { file: 'raid_entrance', kind: 'dungeon' };
	if (/dungeon/.test(n)) return { file: 'dungeon_entrance', kind: 'dungeon' };
	if (/chest/.test(n)) return { file: 'chest_t3', kind: 'landmark' };
	if (/shrine|soul\s*point/.test(n)) return { file: 'shrine', kind: 'landmark' };
	if (/altar/.test(n)) return { file: 'boss_altar', kind: 'landmark' };
	if (/grind/.test(n)) return { file: 'grind_spot', kind: 'landmark' };
	return null;
};
const resolvePoi = (icon: string, name: string): { file: string; kind: PoiKind } => {
	const k = normIcon(icon);
	if (k.includes('miniquest')) return { file: 'diamond', kind: 'miniquest' };
	if (k.includes('quest')) return { file: 'star', kind: 'quest' };
	if (ALIAS[k]) return ALIAS[k];
	if (k.startsWith('merchant') || k.startsWith('npc') || k.startsWith('profession')) {
		return byName(name) || { file: 'pointer', kind: 'npc' };
	}
	const named = byName(name);
	if (named) return named;
	for (const key of Object.keys(ALIAS)) if (key.length > 4 && k.includes(key)) return ALIAS[key];
	return { file: 'pointer', kind: 'npc' };
};
// ---------------------------------------------------------------------------
// REGIONS
// ---------------------------------------------------------------------------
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
const one = (file: string, x1: number, z1: number, x2: number, z2: number): Tile[] =>
	[{ file, rect: { x1, z1, x2, z2 } }];
const LEFT_X = MAIN_BOUNDS.x1 - 256 - 1024;
const GAP = 256;
const REGIONS: RegionDef[] = [
	{
		id: 'main', label: 'Main World', hue: '#38bdf8', on: true, note: '18 pieces',
		world: MAIN_BOUNDS, dx: 0, dz: 0, tiles: mainTiles
	},
	{
		id: 'light', label: 'Realm of Light', hue: '#ffdf71', on: true, note: 'north inset',
		world: { x1: rx(-3), z1: rx(-13), x2: rxE(-2), z2: rxE(-12) },
		dx: 0, dz: (MAIN_BOUNDS.z1 - GAP - 1024) - rx(-13),
		tiles: one('map-realm-of-light.png', rx(-3), rx(-13), rxE(-2), rxE(-12))
	},
	{
		id: 'void', label: 'The Void', hue: '#c084fc', on: true, note: 'left column',
		world: { x1: rx(26), z1: rx(-10), x2: rxE(27), z2: rxE(-7) },
		dx: LEFT_X - rx(26), dz: MAIN_BOUNDS.z1 - rx(-10),
		tiles: one('map-void.png', rx(26), rx(-10), rxE(27), rxE(-7))
	},
	{
		id: 'death', label: "Death's Realm", hue: '#fb7185', on: true, note: 'left column',
		world: { x1: rx(0), z1: rx(-16), x2: rxE(1), z2: rxE(-15) },
		dx: LEFT_X - rx(0), dz: (MAIN_BOUNDS.z1 + 2048 + GAP) - rx(-16),
		tiles: one('map-deaths-realm.png', rx(0), rx(-16), rxE(1), rxE(-15))
	},
	{
		id: 'strange', label: 'Strange Forest', hue: '#84cc16', on: true, note: 'left column',
		world: { x1: rx(48), z1: rx(45), x2: rxE(49), z2: rxE(47) },
		dx: LEFT_X - rx(48), dz: (MAIN_BOUNDS.z1 + 2048 + GAP + 1024 + GAP) - rx(45),
		tiles: one('map-shattered-minds-strange-forest.png', rx(48), rx(45), rxE(49), rxE(47))
	}
];
const layoutRect = (r: RegionDef): Rect => ({
	x1: r.world.x1 + r.dx, z1: r.world.z1 + r.dz, x2: r.world.x2 + r.dx, z2: r.world.z2 + r.dz
});
const inRect = (b: Rect, x: number, z: number) =>
	x >= b.x1 && x <= b.x2 + 1 && z >= b.z1 && z <= b.z2 + 1;
const LIGHT_Y_MIN = 96;
const LIGHT_MARGIN = 256;
// ---------------------------------------------------------------------------
// CURATED POINTS
// ---------------------------------------------------------------------------
const RAID_POINTS = [
	{ name: 'Nest of the Grootslangs', x: -1977, z: -5661, level: 54 },
	{ name: "Orphion's Nexus of Light", x: -732, z: -6499, level: 79 },
	{ name: 'The Canyon Colossus', x: 721, z: -4452, level: 95 },
	{ name: 'The Nameless Anomaly', x: 1071, z: -830, level: 103 },
	{ name: 'The Wartorn Palace', x: -1625, z: -674, level: 119 }
];
const CAMP_POINTS = [
	{ name: 'Canyon Excursion (South)', x: 578, z: -5017, level: 85 },
	{ name: 'Canyon Excursion (North)', x: 578, z: -5017, level: 90 },
	{ name: 'The Corkus Traversal', x: -1555, z: -2668, level: 90 },
	{ name: 'Molten Heights Hike', x: 1272, z: -5135, level: 95 },
	{ name: 'Sky Islands Exploration', x: 1035, z: -4420, level: 100 },
	{ name: 'Silent Expanse Expedition', x: 991, z: -781, level: 101 },
	{ name: 'The Fruma Foray (West)', x: -2021, z: -775, level: 110 },
	{ name: 'The Fruma Foray (East)', x: -1294, z: -1146, level: 115 }
];
const REALM_POINTS: { name: string; x: number; y: number; z: number; kind: PoiKind; file: string; sub: string }[] = [
	{ name: "Aldorei's Secret Part II", x: -872, y: 150, z: -6088, kind: 'quest', file: 'star', sub: 'Realm of Light · Quest' },
	{ name: 'The Realm of Light', x: -871, y: 108, z: -6142, kind: 'quest', file: 'star', sub: 'Realm of Light · Quest' }
];
const GATHER_SOURCES: { mats: Mat[]; file: string; label: string }[] = [
	{ mats: WOODCUTTING, file: 'woodcutting', label: 'Woodcutting' },
	{ mats: MINING, file: 'mining', label: 'Mining' },
	{ mats: FARMING, file: 'farming', label: 'Farming' },
	{ mats: FISHING, file: 'fishing', label: 'Fishing' }
];
const parseCoords = (c?: string): { x: number; z: number } | null => {
	if (!c) return null;
	const nums = String(c).trim().split(/\s+/).map(Number).filter(n => Number.isFinite(n));
	if (nums.length === 3) return { x: nums[0], z: nums[2] };
	if (nums.length === 2) return { x: nums[0], z: nums[1] };
	return null;
};
const flattenGuild = (data: any): Member[] => {
	const out: Member[] = [];
	const members = data?.members;
	if (!members || typeof members !== 'object') return out;
	for (const tier of RANK_TIERS) {
		const group = members[tier.key];
		if (!group || typeof group !== 'object') continue;
		for (const [name, m] of Object.entries<any>(group)) {
			out.push({ name: String(name), uuid: m?.uuid || null, rank: tier.label, rankKey: tier.key, online: !!m?.online, server: m?.server || null });
		}
	}
	return out;
};
// ---------------------------------------------------------------------------
// COMPONENT
// ---------------------------------------------------------------------------
export default function WynnMap(props: {
	primaryColor: string;
	currentPlayer: any;
	saveProfile: (updates: any) => Promise<void>;
	setActiveTab: (tab: string) => void;
}) {
	const P = () => props.primaryColor || '#4f46e5';
	const flat = () => (props.currentPlayer?.theme?.style || 'flat') === 'flat';
	// ---- persisted ----
	const pins = createMemo<Pin[]>(() => Array.isArray(props.currentPlayer?.mapPins) ? props.currentPlayer.mapPins : []);
	const trackedFriends = createMemo<string[]>(() => Array.isArray(props.currentPlayer?.mapFriends) ? props.currentPlayer.mapFriends : []);
	const seenMap = createMemo<Record<string, Seen>>(() => props.currentPlayer?.mapLastSeen || {});
	const pinnedMap = createMemo<Record<string, Pinned>>(() => props.currentPlayer?.mapPinned || {});
	const stored = createMemo(() => props.currentPlayer?.mapLayers || {});
	let saveTimer: any = null;
	const persist = (patch: any, now = false) => {
		clearTimeout(saveTimer);
		if (now) { props.saveProfile(patch); return; }
		saveTimer = setTimeout(() => props.saveProfile(patch), 700);
	};
	// ---- activity gate ----
	const [docVisible, setDocVisible] = createSignal(typeof document === 'undefined' ? true : document.visibilityState === 'visible');
	const [inView, setInView] = createSignal(true);
	const [pollOn, setPollOn] = createSignal(stored().pollOn !== false);
	const active = () => pollOn() && docVisible() && inView();
	const pauseReason = () => !pollOn() ? 'switched off' : !docVisible() ? 'app in background' : !inView() ? 'map off screen' : '';
	// ---- auth / assets ----
	const [auth, setAuth] = createSignal<any>(null);
	const authed = () => !!auth()?.hasToken;
	const [tileImg, setTileImg] = createSignal<Record<string, HTMLImageElement>>({});
	const [tilesDone, setTilesDone] = createSignal(false);
	const [iconsReady, setIconsReady] = createSignal(0);
	const [headsReady, setHeadsReady] = createSignal(0);
	const [missingIcons, setMissingIcons] = createSignal(0);
	const bumpHeads = () => setHeadsReady(v => v + 1);
	// ---- viewport ----
	const [scale, setScale] = createSignal(0.12);
	const [offset, setOffset] = createSignal({ x: 0, y: 0 });
	const [hostSize, setHostSize] = createSignal({ w: 900, h: 560 });
	const [rootW, setRootW] = createSignal(1300);
	const side = () => rootW() >= 1080;
	const mapH = () => clamp(Math.round((typeof window !== 'undefined' ? window.innerHeight : 900) * 0.66), 430, 820);
	// ---- regions ----
	const [regionOn, setRegionOn] = createSignal<Record<string, boolean>>(
		Object.fromEntries(REGIONS.map(r => [r.id, (stored().regions?.[r.id] ?? r.on)]))
	);
	const activeRegions = createMemo(() => REGIONS.filter(r => regionOn()[r.id]));
	const layoutBounds = createMemo<Rect>(() => {
		const list = activeRegions();
		if (!list.length) return layoutRect(REGIONS[0]);
		const rects = list.map(layoutRect);
		return {
			x1: Math.min(...rects.map(r => r.x1)), z1: Math.min(...rects.map(r => r.z1)),
			x2: Math.max(...rects.map(r => r.x2)), z2: Math.max(...rects.map(r => r.z2))
		};
	});
	const activeRegionAt = (x: number, z: number, y?: number): RegionDef | null => {
		const list = activeRegions();
		const light = list.find(r => r.id === 'light');
		if (light) {
			const b = light.world;
			const inExpanded = x >= b.x1 - LIGHT_MARGIN && x <= b.x2 + LIGHT_MARGIN &&
				z >= b.z1 - LIGHT_MARGIN && z <= b.z2 + LIGHT_MARGIN;
			if (inExpanded) {
				if (y !== undefined) { if (y >= LIGHT_Y_MIN) return light; }
				else if (z < MAIN_BOUNDS.z1) return light;
			}
		}
		for (const r of list) if (r.id !== 'main' && inRect(r.world, x, z)) return r;
		for (const r of list) if (r.id === 'main' && inRect(r.world, x, z)) return r;
		return null;
	};
	const projWith = (r: RegionDef, x: number, z: number) => ({
		x: (x + r.dx) * scale() + offset().x, y: (z + r.dz) * scale() + offset().y
	});
	// ---- layers ----
	const [showTerr, setShowTerr] = createSignal(stored().territories !== false);
	const [ownOnly, setOwnOnly] = createSignal(!!stored().ownOnly);
	const [showNames, setShowNames] = createSignal(stored().names !== false);
	const [showLive, setShowLive] = createSignal(stored().live !== false);
	const [showStale, setShowStale] = createSignal(stored().stale !== false);
	const [showPins, setShowPins] = createSignal(stored().pins !== false);
	const [showEvents, setShowEvents] = createSignal(stored().events !== false);
	const [showGrid, setShowGrid] = createSignal(!!stored().grid);
	const [crisp, setCrisp] = createSignal(!!stored().crisp);
	const [labels, setLabels] = createSignal(!!stored().labels);
	const [regionFrames, setRegionFrames] = createSignal(stored().frames !== false);
	const [opacity, setOpacity] = createSignal(Number(stored().opacity ?? 30));
	const [pinSize, setPinSize] = createSignal(Number(stored().pinSize ?? 13));
	const [iconSize, setIconSize] = createSignal(Number(stored().iconSize ?? 15));
	const [glowOn, setGlowOn] = createSignal(stored().glow !== false);
	const [allWorlds, setAllWorlds] = createSignal(stored().allWorlds !== false);
	const [poiOn, setPoiOn] = createSignal<Record<PoiKind, boolean>>({
		npc: stored().poi?.npc ?? false,
		quest: stored().poi?.quest ?? true,
		miniquest: stored().poi?.miniquest ?? true,
		gathering: stored().poi?.gathering ?? false,
		cave: stored().poi?.cave ?? true,
		dungeon: stored().poi?.dungeon ?? true,
		lootrun: stored().poi?.lootrun ?? true,
		landmark: stored().poi?.landmark ?? false
	});
	createEffect(() => {
		persist({
			mapLayers: {
				regions: regionOn(), territories: showTerr(), ownOnly: ownOnly(), names: showNames(),
				live: showLive(), stale: showStale(), pins: showPins(), events: showEvents(),
				grid: showGrid(), crisp: crisp(), labels: labels(), frames: regionFrames(),
				opacity: opacity(), pinSize: pinSize(), iconSize: iconSize(), glow: glowOn(),
				poi: poiOn(), pollOn: pollOn(), allWorlds: allWorlds()
			}
		});
	});
	// ---- data ----
	const [terr, setTerr] = createSignal<Terr[]>([]);
	const [terrAt, setTerrAt] = createSignal<string | null>(null);
	const [terrErr, setTerrErr] = createSignal<string | null>(null);
	const [terrBusy, setTerrBusy] = createSignal(false);
	const [live, setLive] = createSignal<Live[]>([]);
	const [me, setMe] = createSignal<Live | null>(null);
	const [world, setWorld] = createSignal<string | null>(null);
	const [liveAt, setLiveAt] = createSignal<string | null>(null);
	const [liveErr, setLiveErr] = createSignal<string | null>(null);
	const [liveBusy, setLiveBusy] = createSignal(false);
	const [liveDiag, setLiveDiag] = createSignal<any>(null);
	const [markers, setMarkers] = createSignal<Marker[]>([]);
	const [events, setEvents] = createSignal<WEvent[]>([]);
	const [members, setMembers] = createSignal<Member[]>([]);
	const [friends, setFriends] = createSignal<Friend[]>([]);
	const [presenceAt, setPresenceAt] = createSignal<string | null>(null);
	const [presenceBusy, setPresenceBusy] = createSignal(false);
	const [presenceErr, setPresenceErr] = createSignal<string | null>(null);
	const [presenceVia, setPresenceVia] = createSignal<'ipc' | 'direct' | 'snapshot' | null>(null);
	const [guildMeta, setGuildMeta] = createSignal<{ name: string; prefix: string; online: number; total: number } | null>(null);
	const [friendDraft, setFriendDraft] = createSignal('');
	const [openRow, setOpenRow] = createSignal<string | null>(null);
	const [showDiag, setShowDiag] = createSignal(false);
	const [reqTick, setReqTick] = createSignal(0);
	let lastSeenSig = '';
	let lastSeenSavedAt = 0;
	let lastFriendSig = '';
	let lastGuildSig = '';
	const refreshing = () => presenceBusy() || liveBusy();
	const boundGuild = () => String(
		props.currentPlayer?.apiGuild?.name || props.currentPlayer?.apiPlayer?.main?.guild?.name || ''
	);
	const guildName = () => guildMeta()?.name || boundGuild();
	const guildPrefix = () => guildMeta()?.prefix || props.currentPlayer?.apiGuild?.data?.prefix || '';
	const myName = createMemo(() => String(me()?.name || auth()?.username || props.currentPlayer?.apiPlayer?.username || ''));
	const myWorld = createMemo(() => {
		const direct = world() || me()?.server;
		if (direct) return direct;
		const n = myName().toLowerCase();
		const mine = members().find(m => m.name.toLowerCase() === n);
		if (mine?.online && mine.server) return mine.server;
		return props.currentPlayer?.apiPlayer?.main?.server || null;
	});
	const myMember = createMemo(() => members().find(m => m.name.toLowerCase() === myName().toLowerCase()) || null);
	const pinnedOf = (name: string) => pinnedMap()[String(name).toLowerCase()] || null;
	const seenOf = (name: string): Seen | null => seenMap()[String(name).toLowerCase()] || null;
	const liveByName = createMemo(() => {
		const map = new Map<string, Live>();
		for (const p of live()) map.set(p.name.toLowerCase(), p);
		const s = me(); if (s) map.set(s.name.toLowerCase(), s);
		return map;
	});
	const posOf = (name: string): Live | null => liveByName().get(String(name).toLowerCase()) || null;
	const coordOf = (name: string): Coord | null => {
		const l = posOf(name);
		if (l) return { x: l.x, y: l.y, z: l.z, server: l.server, at: liveAt() || new Date().toISOString(), kind: 'live' };
		const p = pinnedOf(name);
		if (p) return { x: p.x, z: p.z, server: null, at: p.at, kind: 'pinned' };
		const s = seenOf(name);
		if (s) return { x: s.x, y: s.y, z: s.z, server: s.server, at: s.at, kind: 'seen' };
		return null;
	};
	const onlineMembers = createMemo(() => members().filter(m => m.online));
	const sameWorldCount = createMemo(() => {
		const w = myWorld();
		if (!w) return 0;
		return onlineMembers().filter(m => m.server === w).length;
	});
	const onlineTotal = () => onlineMembers().length + friends().filter(f => f.online).length;
	const pinnedCount = createMemo(() => Object.keys(pinnedMap()).length);
	const plots = createMemo<Plot[]>(() => {
		if (!showLive()) return [];
		const out: Plot[] = [];
		const used = new Set<string>();
		const push = (name: string, uuid: string | null, c: Coord, color: string, isSelf: boolean) => {
			const k = name.toLowerCase();
			if (used.has(k)) return;
			if ((c.kind === 'seen' || c.kind === 'pinned') && !showStale()) return;
			used.add(k);
			out.push({ name, uuid, x: c.x, z: c.z, color, kind: c.kind, self: isSelf, server: c.server, at: c.at });
		};
		const mineName = myName();
		if (mineName) {
			const c = coordOf(mineName);
			if (c) push(mineName, myMember()?.uuid || auth()?.uuid || null, c, P(), true);
		}
		for (const p of live()) {
			push(p.nickname || p.name, p.uuid,
				{ x: p.x, y: p.y, z: p.z, server: p.server, at: liveAt() || '', kind: 'live' },
				GROUP_COLOR[p.group] || C.online, false);
		}
		for (const m of onlineMembers()) {
			const c = coordOf(m.name);
			if (c) push(m.name, m.uuid, c, c.kind === 'live' ? C.online : c.kind === 'pinned' ? C.landmark : C.stale, false);
		}
		for (const f of friends()) {
			if (!f.online) continue;
			const c = coordOf(f.name);
			if (c) push(f.name, f.uuid, c, c.kind === 'live' ? C.friends : c.kind === 'pinned' ? C.landmark : C.stale, false);
		}
		for (const [k, p] of Object.entries(pinnedMap())) {
			if (used.has(k)) continue;
			push(k, null, { x: p.x, z: p.z, server: null, at: p.at, kind: 'pinned' }, C.landmark, false);
		}
		return out;
	});
	const plottedCount = createMemo(() => plots().length);
	const exactCount = createMemo(() => plots().filter(p => p.kind === 'live').length);
	const offMapCount = createMemo(() => plots().filter(p => !activeRegionAt(p.x, p.z)).length);
	// ---- POIs ----
	const gatheringNodes = createMemo(() => {
		const map = new Map<string, { x: number; z: number; names: string[]; file: string; label: string; level: string; place: string; mobs: string }>();
		for (const src of GATHER_SOURCES) {
			for (const mat of src.mats) {
				for (const spot of mat.spots) {
					const p = parseCoords(spot.c);
					if (!p) continue;
					const key = `${p.x}|${p.z}|${src.file}`;
					const cur = map.get(key);
					if (cur) { if (!cur.names.includes(mat.name)) cur.names.push(mat.name); continue; }
					map.set(key, { x: p.x, z: p.z, names: [mat.name], file: src.file, label: src.label, level: mat.level, place: spot.p, mobs: spot.m || '' });
				}
			}
		}
		return Array.from(map.values());
	});
	interface Poi { x: number; z: number; y?: number; name: string; file: string; kind: PoiKind; sub: string }
	const poiList = createMemo<Poi[]>(() => {
		const on = poiOn();
		const out: Poi[] = [];
		for (const m of markers()) {
			const meta = resolvePoi(m.icon, m.name);
			if (!on[meta.kind]) continue;
			out.push({ x: m.x, z: m.z, y: m.y, name: m.name, file: meta.file, kind: meta.kind, sub: `${KIND_LABEL[meta.kind]} · Y ${m.y}` });
		}
		if (on.gathering) for (const g of gatheringNodes())
			out.push({
				x: g.x, z: g.z, name: g.names.join(' / '), file: g.file, kind: 'gathering',
				sub: `${g.label} · Lv. ${g.level} · ${g.place}${g.mobs ? ' · Mobs: ' + g.mobs : ''}`
			});
		if (on.dungeon) for (const r of RAID_POINTS)
			out.push({ x: r.x, z: r.z, name: r.name, file: 'raid_entrance', kind: 'dungeon', sub: `Raid · Lv. ${r.level}+` });
		if (on.lootrun) for (const c of CAMP_POINTS)
			out.push({ x: c.x, z: c.z, name: c.name, file: 'lootrun_camp', kind: 'lootrun', sub: `Lootrun camp · Lv. ${c.level}+` });
		// Realm of Light curated markers obey the SAME toggles as everything else.
		const seen = new Set(out.map(p => p.name.toLowerCase()));
		for (const r of REALM_POINTS) {
			if (!on[r.kind]) continue;
			if (seen.has(r.name.toLowerCase())) continue;
			out.push({ x: r.x, z: r.z, y: r.y, name: r.name, file: r.file, kind: r.kind, sub: r.sub });
		}
		return out;
	});
	const kindCounts = createMemo(() => {
		const out: Record<string, number> = {};
		for (const m of markers()) { const k = resolvePoi(m.icon, m.name).kind; out[k] = (out[k] || 0) + 1; }
		out.gathering = (out.gathering || 0) + gatheringNodes().length;
		out.dungeon = (out.dungeon || 0) + RAID_POINTS.length;
		out.lootrun = (out.lootrun || 0) + CAMP_POINTS.length;
		for (const r of REALM_POINTS) out[r.kind] = (out[r.kind] || 0) + 1;
		return out;
	});
	const activeEvents = createMemo(() => events().filter(e => e.points.length > 0));
	const myTerr = createMemo(() => {
		const g = guildName().toLowerCase();
		return g ? terr().filter(t => t.guild.toLowerCase() === g) : [];
	});
	// ---- ui ----
	const [railTab, setRailTab] = createSignal<RailTab>('players');
	const [query, setQuery] = createSignal('');
	const [hover, setHover] = createSignal<{ x: number; y: number; title: string; lines: string[]; hue: string } | null>(null);
	const [cursor, setCursor] = createSignal<{ x: number; z: number; region: string } | null>(null);
	const [selectedPin, setSelectedPin] = createSignal<string | null>(null);
	const [selectedTerr, setSelectedTerr] = createSignal<string | null>(null);
	const [pinMode, setPinMode] = createSignal(false);
	const [reportFor, setReportFor] = createSignal<string | null>(null);
	const [playerQuery, setPlayerQuery] = createSignal('');
	const [warQuery, setWarQuery] = createSignal('');
	const [warSort, setWarSort] = createSignal<WarSort>('name');
	const [iconPicker, setIconPicker] = createSignal(false);
	const [diagCopied, setDiagCopied] = createSignal(false);
	const [shareCopied, setShareCopied] = createSignal(false);
	const [draft, setDraft] = createSignal<{ x: number; z: number; name: string; note: string; icon: string; color: string }>({
		x: 0, z: 0, name: '', note: '', icon: 'waypoint', color: PIN_COLORS[0]
	});
	const [probeOn, setProbeOn] = createSignal(false);
	const [probePick, setProbePick] = createSignal(false);
	const [samples, setSamples] = createSignal<ProbeSample[]>([]);
	const [probeCopied, setProbeCopied] = createSignal(false);
	// ---------------------------------------------------------------------------
	// CAMERA
	// ---------------------------------------------------------------------------
	let hostEl!: HTMLDivElement;
	let rootEl!: HTMLDivElement;
	let cv!: HTMLCanvasElement;
	const baseCv = document.createElement('canvas');
	let baseKey = '';
	let dirty = true;
	let raf = 0;
	const mark = () => { dirty = true; baseKey = ''; };
	const fitView = () => {
		const { w, h } = hostSize();
		const b = layoutBounds();
		const bw = b.x2 - b.x1 + 1, bh = b.z2 - b.z1 + 1;
		const s = Math.min(w / bw, h / bh) * 0.96;
		batch(() => {
			setScale(s);
			setOffset({ x: (w - bw * s) / 2 - b.x1 * s, y: (h - bh * s) / 2 - b.z1 * s });
		});
		mark();
	};
	const centerOn = (x: number, z: number, target?: number, y?: number) => {
		const r = activeRegionAt(x, z, y) || REGIONS[0];
		const s = target ?? Math.max(scale(), 1.4);
		const { w, h } = hostSize();
		batch(() => { setScale(s); setOffset({ x: w / 2 - (x + r.dx) * s, y: h / 2 - (z + r.dz) * s }); });
		mark();
	};
	const zoomAt = (f: number, cx?: number, cy?: number) => {
		const { w, h } = hostSize();
		const mx = cx ?? w / 2, my = cy ?? h / 2;
		const cur = scale();
		const next = clamp(cur * f, 0.02, 14);
		if (next === cur) return;
		const k = next / cur;
		batch(() => { setScale(next); setOffset(o => ({ x: mx - (mx - o.x) * k, y: my - (my - o.y) * k })); });
		mark();
	};
	const s2true = (sx: number, sy: number) => {
		const lx = (sx - offset().x) / scale();
		const lz = (sy - offset().y) / scale();
		const list = activeRegions();
		for (const r of list) { if (r.id === 'main') continue; if (inRect(layoutRect(r), lx, lz)) return { x: lx - r.dx, z: lz - r.dz, region: r.label }; }
		for (const r of list) { if (r.id !== 'main') continue; if (inRect(layoutRect(r), lx, lz)) return { x: lx - r.dx, z: lz - r.dz, region: r.label }; }
		return { x: lx, z: lz, region: 'outside' };
	};
	const focusPerson = (name: string) => {
		const c = coordOf(name);
		if (!c) { showToast(`No position for ${name} yet - pin them where you know they are.`, 'info'); return; }
		centerOn(c.x, c.z, 2.2, c.y);
	};
	// ---------------------------------------------------------------------------
	// CANVAS
	// ---------------------------------------------------------------------------
	const paintBase = (dpr: number, w: number, h: number) => {
		const s = scale(), o = offset();
		const key = [
			s.toFixed(5), o.x.toFixed(2), o.y.toFixed(2), w, h, dpr,
			crisp() ? 1 : 0, showGrid() ? 1 : 0, regionFrames() ? 1 : 0,
			activeRegions().map(r => r.id).join(','), Object.keys(tileImg()).length
		].join('|');
		if (key === baseKey) return;
		baseKey = key;
		if (baseCv.width !== Math.round(w * dpr) || baseCv.height !== Math.round(h * dpr)) {
			baseCv.width = Math.round(w * dpr); baseCv.height = Math.round(h * dpr);
		}
		const g = baseCv.getContext('2d');
		if (!g) return;
		g.setTransform(dpr, 0, 0, dpr, 0, 0);
		g.fillStyle = C.bg; g.fillRect(0, 0, w, h);
		g.imageSmoothingEnabled = s < 1 ? true : !crisp();
		g.imageSmoothingQuality = 'high';
		const imgs = tileImg();
		for (const r of activeRegions()) {
			for (const t of r.tiles) {
				const x = (t.rect.x1 + r.dx) * s + o.x;
				const y = (t.rect.z1 + r.dz) * s + o.y;
				const tw = (t.rect.x2 - t.rect.x1 + 1) * s;
				const th = (t.rect.z2 - t.rect.z1 + 1) * s;
				if (x > w || y > h || x + tw < 0 || y + th < 0) continue;
				const img = imgs[t.file];
				if (img) g.drawImage(img, x, y, tw, th);
			}
		}
		if (showGrid()) {
			const b = layoutBounds();
			const step = s > 1.2 ? 100 : s > 0.4 ? 250 : 512;
			g.lineWidth = 1; g.strokeStyle = C.grid; g.beginPath();
			for (let x = Math.ceil(b.x1 / step) * step; x <= b.x2; x += step) {
				const px = x * s + o.x;
				g.moveTo(Math.round(px) + .5, b.z1 * s + o.y); g.lineTo(Math.round(px) + .5, b.z2 * s + o.y);
			}
			for (let z = Math.ceil(b.z1 / step) * step; z <= b.z2; z += step) {
				const py = z * s + o.y;
				g.moveTo(b.x1 * s + o.x, Math.round(py) + .5); g.lineTo(b.x2 * s + o.x, Math.round(py) + .5);
			}
			g.stroke();
		}
		if (regionFrames()) {
			g.font = '800 11px ui-sans-serif, system-ui';
			g.textAlign = 'left'; g.textBaseline = 'top';
			for (const r of activeRegions()) {
				const b = layoutRect(r);
				const x = b.x1 * s + o.x, y = b.z1 * s + o.y;
				const rw = (b.x2 - b.x1 + 1) * s, rh = (b.z2 - b.z1 + 1) * s;
				if (x > w || y > h || x + rw < 0 || y + rh < 0) continue;
				const loaded = r.tiles.every(t => imgs[t.file]);
				g.save();
				g.setLineDash(loaded ? [] : [7, 6]);
				g.strokeStyle = `${r.hue}${loaded ? '55' : '99'}`;
				g.lineWidth = 1.5;
				g.strokeRect(x + .5, y + .5, rw - 1, rh - 1);
				g.restore();
				if (rw > 90) {
					const label = loaded ? r.label : `${r.label} · tile missing`;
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
		if (!cv || !cv.isConnected || !inView() || !docVisible()) return;
		const { w, h } = hostSize();
		if (w < 8 || h < 8) return;
		const oursGlow = showTerr() && glowOn() && myTerr().length > 0;
		const pulsing = oursGlow || plots().some(p => p.kind === 'live')
			|| (showEvents() && activeEvents().some(e => e.schedule));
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
		const pulse = 0.5 + 0.5 * Math.sin(t / 900);
		const mine = guildName().toLowerCase();
		if (showTerr()) {
			const alpha = clamp(opacity() / 100, 0, 1);
			ctx.font = '600 10px ui-sans-serif, system-ui';
			ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
			const ours: { x: number; y: number; rw: number; rh: number }[] = [];
			for (const tr of terr()) {
				const isMine = !!mine && tr.guild.toLowerCase() === mine;
				if (ownOnly() && !isMine) continue;
				const reg = activeRegionAt((tr.x1 + tr.x2) / 2, (tr.z1 + tr.z2) / 2);
				if (!reg) continue;
				const a = projWith(reg, tr.x1, tr.z1);
				const b = projWith(reg, tr.x2 + 1, tr.z2 + 1);
				const rw = b.x - a.x, rh = b.y - a.y;
				if (a.x > w || a.y > h || b.x < 0 || b.y < 0) continue;
				const hue = isMine ? P() : hueFor(tr.guild);
				const sel = selectedTerr() === tr.name;
				ctx.globalAlpha = isMine ? Math.min(0.8, alpha + 0.2) : alpha;
				ctx.fillStyle = hue; ctx.fillRect(a.x, a.y, rw, rh);
				ctx.globalAlpha = 1;
				ctx.strokeStyle = sel ? '#ffffff' : hue;
				ctx.lineWidth = isMine || sel ? 2 : 1;
				ctx.strokeRect(a.x + .5, a.y + .5, Math.max(1, rw - 1), Math.max(1, rh - 1));
				ctx.lineWidth = 1;
				if (isMine) ours.push({ x: a.x, y: a.y, rw, rh });
				if (tr.hq && rw > 14 && rh > 14) {
					ctx.fillStyle = isMine ? '#ffffff' : hue;
					ctx.font = '900 11px ui-sans-serif, system-ui';
					ctx.fillText('\u2605', a.x + rw / 2, a.y + 9);
					ctx.font = '600 10px ui-sans-serif, system-ui';
				}
				if (showNames() && rw > 54 && rh > 18) {
					const label = tr.name.length > 22 ? tr.name.slice(0, 20) + '\u2026' : tr.name;
					const tw = ctx.measureText(label).width;
					ctx.fillStyle = 'rgba(4,8,16,.72)';
					ctx.fillRect(a.x + rw / 2 - tw / 2 - 3, a.y + rh / 2 - 7, tw + 6, 14);
					ctx.fillStyle = isMine ? '#ffffff' : '#dbe4f2';
					ctx.fillText(label, a.x + rw / 2, a.y + rh / 2);
				}
			}
			if (glowOn() && ours.length) {
				ctx.save();
				ctx.shadowColor = P();
				ctx.shadowBlur = (5 + 7 * pulse) * dpr;
				ctx.strokeStyle = P(); ctx.lineWidth = 2;
				ctx.globalAlpha = 0.26 + 0.3 * pulse;
				for (const r of ours) ctx.strokeRect(r.x + .5, r.y + .5, Math.max(1, r.rw - 1), Math.max(1, r.rh - 1));
				ctx.restore();
				ctx.globalAlpha = 1;
			}
		}
		if (showEvents()) {
			for (const ev of activeEvents()) {
				for (const pt of ev.points) {
					const reg = activeRegionAt(pt.x, pt.z);
					if (!reg) continue;
					const p = projWith(reg, pt.x, pt.z);
					if (p.x < -30 || p.y < -30 || p.x > w + 30 || p.y > h + 30) continue;
					const soon = !!ev.schedule;
					const img = iconImg.get('boss_altar');
					if (img) { ctx.imageSmoothingEnabled = false; ctx.drawImage(img, p.x - 9, p.y - 9, 18, 18); ctx.imageSmoothingEnabled = true; }
					ctx.beginPath(); ctx.arc(p.x, p.y, 12 + (soon ? pulse * 6 : 0), 0, Math.PI * 2);
					ctx.strokeStyle = soon ? C.danger : C.faint; ctx.lineWidth = 2; ctx.stroke(); ctx.lineWidth = 1;
					if (s > 0.35) {
						ctx.font = '700 10px ui-sans-serif, system-ui';
						ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
						const tw = ctx.measureText(ev.name).width;
						ctx.fillStyle = 'rgba(6,10,18,.78)';
						ctx.fillRect(p.x - tw / 2 - 3, p.y - 30, tw + 6, 13);
						ctx.fillStyle = soon ? '#fecdd3' : C.sub;
						ctx.fillText(ev.name, p.x, p.y - 18);
					}
				}
			}
		}
		{
			iconsReady();
			const size = clamp(iconSize(), 8, 30);
			const half = size / 2;
			const showLabels = labels() && s > 1.1;
			ctx.font = '600 9px ui-sans-serif, system-ui';
			ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
			for (const p of poiList()) {
				const reg = activeRegionAt(p.x, p.z, p.y);
				if (!reg) continue;
				const q = projWith(reg, p.x, p.z);
				if (q.x < -20 || q.y < -20 || q.x > w + 20 || q.y > h + 20) continue;
				const hue = KIND_HUE[p.kind] || C.sub;
				const img = iconImg.get(p.file);
				if (img) { ctx.imageSmoothingEnabled = false; ctx.drawImage(img, q.x - half, q.y - half, size, size); ctx.imageSmoothingEnabled = true; }
				else {
					ctx.beginPath(); ctx.arc(q.x, q.y, s > 1 ? 4 : 2.6, 0, Math.PI * 2);
					ctx.fillStyle = hue; ctx.fill();
					ctx.strokeStyle = 'rgba(6,10,18,.85)'; ctx.lineWidth = 1.2; ctx.stroke(); ctx.lineWidth = 1;
				}
				if (showLabels) {
					const tw = ctx.measureText(p.name).width;
					ctx.fillStyle = 'rgba(6,10,18,.72)';
					ctx.fillRect(q.x + half + 2, q.y - 6, tw + 4, 12);
					ctx.fillStyle = hue; ctx.fillText(p.name, q.x + half + 4, q.y);
				}
			}
		}
		if (showPins()) {
			const r = clamp(pinSize() - 2, 6, 20);
			ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
			for (const p of pins()) {
				const reg = activeRegionAt(p.x, p.z);
				if (!reg) continue;
				const q = projWith(reg, p.x, p.z);
				if (q.x < -40 || q.y < -40 || q.x > w + 40 || q.y > h + 40) continue;
				const col = p.color || C.landmark;
				const sel = selectedPin() === p.id;
				ctx.beginPath();
				ctx.moveTo(q.x, q.y + r + 7); ctx.lineTo(q.x - 5, q.y + r - 2); ctx.lineTo(q.x + 5, q.y + r - 2);
				ctx.closePath(); ctx.fillStyle = col; ctx.fill();
				ctx.beginPath(); ctx.arc(q.x, q.y, r, 0, Math.PI * 2);
				ctx.fillStyle = 'rgba(6,10,18,.92)'; ctx.fill();
				ctx.strokeStyle = sel ? '#ffffff' : col;
				ctx.lineWidth = sel ? 3 : 2; ctx.stroke(); ctx.lineWidth = 1;
				const img = iconImg.get(p.icon || 'waypoint');
				if (img) { ctx.imageSmoothingEnabled = false; ctx.drawImage(img, q.x - r + 3, q.y - r + 3, (r - 3) * 2, (r - 3) * 2); ctx.imageSmoothingEnabled = true; }
				else { ctx.fillStyle = col; ctx.font = `900 ${Math.round(r)}px ui-sans-serif, system-ui`; ctx.fillText(p.name.charAt(0).toUpperCase(), q.x, q.y + .5); }
				if (s > 0.3 || sel) {
					ctx.font = '700 11px ui-sans-serif, system-ui';
					const tw = ctx.measureText(p.name).width;
					ctx.fillStyle = 'rgba(6,10,18,.82)';
					ctx.fillRect(q.x - tw / 2 - 4, q.y - r - 20, tw + 8, 15);
					ctx.fillStyle = '#ffffff'; ctx.fillText(p.name, q.x, q.y - r - 12);
				}
			}
		}
		{
			headsReady();
			const r = clamp(pinSize(), 8, 22);
			ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
			for (const pl of plots()) {
				const reg = activeRegionAt(pl.x, pl.z);
				if (!reg) continue;
				const q = projWith(reg, pl.x, pl.z);
				if (q.x < -70 || q.y < -70 || q.x > w + 70 || q.y > h + 70) continue;
				const rr = pl.self ? r + 2 : r;
				const soft = pl.kind !== 'live';
				const col = pl.kind === 'pinned' ? C.landmark : pl.kind === 'seen' ? C.stale : pl.color;
				if (!soft) {
					ctx.beginPath(); ctx.arc(q.x, q.y, rr + 5 + pulse * 6, 0, Math.PI * 2);
					ctx.fillStyle = `${col}22`; ctx.fill();
				}
				ctx.globalAlpha = soft ? 0.78 : 1;
				ctx.beginPath();
				ctx.moveTo(q.x, q.y + rr + 7); ctx.lineTo(q.x - 5, q.y + rr - 2); ctx.lineTo(q.x + 5, q.y + rr - 2);
				ctx.closePath(); ctx.fillStyle = col; ctx.fill();
				ctx.beginPath(); ctx.arc(q.x, q.y, rr, 0, Math.PI * 2);
				ctx.fillStyle = 'rgba(6,10,18,.95)'; ctx.fill();
				const head = headCache.get(headKey(pl.name, pl.uuid));
				if (head) {
					const d = (rr - 2.5) * 2;
					ctx.save();
					ctx.beginPath(); ctx.arc(q.x, q.y, rr - 1.5, 0, Math.PI * 2); ctx.clip();
					ctx.imageSmoothingEnabled = false;
					ctx.drawImage(head, q.x - d / 2, q.y - d / 2, d, d);
					ctx.imageSmoothingEnabled = true;
					ctx.restore();
				} else {
					ctx.fillStyle = col; ctx.font = `900 ${Math.round(rr)}px ui-sans-serif, system-ui`;
					ctx.fillText(pl.name.charAt(0).toUpperCase(), q.x, q.y + .5);
				}
				ctx.beginPath(); ctx.arc(q.x, q.y, rr, 0, Math.PI * 2);
				ctx.strokeStyle = pl.self ? '#ffffff' : col;
				ctx.lineWidth = pl.self ? 3 : 2;
				if (soft) ctx.setLineDash([4, 3]);
				ctx.stroke(); ctx.setLineDash([]); ctx.lineWidth = 1;
				if (pl.kind === 'pinned') {
					ctx.beginPath(); ctx.arc(q.x + rr * 0.78, q.y - rr * 0.78, 4, 0, Math.PI * 2);
					ctx.fillStyle = C.landmark; ctx.fill();
					ctx.strokeStyle = 'rgba(6,10,18,.9)'; ctx.lineWidth = 1.5; ctx.stroke(); ctx.lineWidth = 1;
				}
				ctx.globalAlpha = 1;
				if (s > 0.26 || pl.self) {
					ctx.font = '700 11px ui-sans-serif, system-ui';
					const suffix = pl.kind === 'pinned' ? ' · pinned' : pl.kind === 'seen' ? ' · last seen' : '';
					const label = (pl.self ? '\u2605 ' : '') + pl.name + suffix;
					const tw = ctx.measureText(label).width;
					ctx.fillStyle = 'rgba(6,10,18,.85)';
					ctx.fillRect(q.x - tw / 2 - 4, q.y - rr - 20, tw + 8, 15);
					ctx.fillStyle = soft ? C.sub : (pl.self ? '#ffffff' : col);
					ctx.fillText(label, q.x, q.y - rr - 12);
				}
			}
		}
		if (probeOn()) {
			for (const sm of samples()) {
				const reg = activeRegionAt(sm.computed[0], sm.computed[1]) || REGIONS[0];
				const p = projWith(reg, sm.computed[0], sm.computed[1]);
				ctx.strokeStyle = '#ff3b47'; ctx.lineWidth = 2;
				ctx.beginPath();
				ctx.moveTo(p.x - 9, p.y); ctx.lineTo(p.x + 9, p.y);
				ctx.moveTo(p.x, p.y - 9); ctx.lineTo(p.x, p.y + 9);
				ctx.stroke(); ctx.lineWidth = 1;
			}
		}
		{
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
		}
	};
	createEffect(() => {
		scale(); offset(); hostSize(); regionOn(); tileImg(); layoutBounds();
		showTerr(); ownOnly(); showNames(); showLive(); showStale(); showPins(); showEvents();
		showGrid(); crisp(); labels(); regionFrames(); opacity(); pinSize(); iconSize();
		poiOn(); glowOn(); terr(); live(); me(); markers(); events(); pins(); poiList();
		activeEvents(); plots(); pinnedMap(); selectedPin(); selectedTerr();
		iconsReady(); headsReady(); guildName(); probeOn(); samples();
		mark();
	});
	// ---------------------------------------------------------------------------
	// HIT TEST + POINTER
	// ---------------------------------------------------------------------------
	const hitTest = (sx: number, sy: number) => {
		const r = clamp(pinSize(), 8, 22) + 5;
		const list = plots();
		for (let i = list.length - 1; i >= 0; i--) {
			const pl = list[i];
			const reg = activeRegionAt(pl.x, pl.z);
			if (!reg) continue;
			const p = projWith(reg, pl.x, pl.z);
			if ((sx - p.x) ** 2 + (sy - p.y) ** 2 <= r * r) {
				return {
					kind: 'player' as const, id: pl.name, title: pl.name,
					hue: pl.kind === 'pinned' ? C.landmark : pl.kind === 'seen' ? C.stale : pl.color,
					lines: [
						(pl.self ? 'YOU · ' : '') + KIND_LABEL_KIND[pl.kind],
						`X ${Math.round(pl.x)} · Z ${Math.round(pl.z)}`,
						`${pl.server || 'world unknown'} · ${reg.label}`,
						pl.kind !== 'live' ? `Recorded ${ago(pl.at)}` : ''
					].filter(Boolean)
				};
			}
		}
		if (showPins()) {
			for (const p of pins()) {
				const reg = activeRegionAt(p.x, p.z);
				if (!reg) continue;
				const q = projWith(reg, p.x, p.z);
				if ((sx - q.x) ** 2 + (sy - q.y) ** 2 <= r * r) {
					return {
						kind: 'pin' as const, id: p.id, title: p.name, hue: p.color || C.landmark,
						lines: ['Your marker', `X ${p.x} · Z ${p.z}`, p.note || `Saved ${ago(p.at)}`]
					};
				}
			}
		}
		if (scale() > 0.55) {
			const half = clamp(iconSize(), 8, 30) / 2 + 3;
			const l = poiList();
			for (let i = l.length - 1; i >= 0; i--) {
				const p = l[i];
				const reg = activeRegionAt(p.x, p.z, p.y);
				if (!reg) continue;
				const q = projWith(reg, p.x, p.z);
				if (Math.abs(sx - q.x) <= half && Math.abs(sy - q.y) <= half) {
					return {
						kind: 'poi' as const, id: p.name, title: p.name, hue: KIND_HUE[p.kind] || C.sub,
						lines: [p.sub, `X ${p.x} · Z ${p.z}`]
					};
				}
			}
		}
		if (showTerr()) {
			const mine = guildName().toLowerCase();
			for (const tr of terr()) {
				if (ownOnly() && tr.guild.toLowerCase() !== mine) continue;
				const reg = activeRegionAt((tr.x1 + tr.x2) / 2, (tr.z1 + tr.z2) / 2);
				if (!reg) continue;
				const a = projWith(reg, tr.x1, tr.z1), b = projWith(reg, tr.x2 + 1, tr.z2 + 1);
				if (sx >= a.x && sx <= b.x && sy >= a.y && sy <= b.y) {
					const isMine = tr.guild.toLowerCase() === mine;
					return {
						kind: 'terr' as const, id: tr.name, title: tr.name, hue: isMine ? P() : hueFor(tr.guild),
						lines: [
							isMine ? `YOUR GUILD [${tr.prefix}]${tr.hq ? ' · HQ' : ''}` : `[${tr.prefix}] ${tr.guild}${tr.hq ? ' · HQ' : ''}`,
							`X ${tr.x1}…${tr.x2} · Z ${tr.z1}…${tr.z2}`,
							`Treasury ${tr.treasury || '?'} · Defences ${tr.defences || '?'}`
						]
					};
				}
			}
		}
		return null;
	};
	let dragging = false, moved = 0, lx = 0, ly = 0;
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
		const wp = s2true(p.x, p.y);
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
		cv.style.cursor = pinMode() || reportFor() || probePick() ? 'crosshair' : hit ? 'pointer' : 'grab';
		setHover(hit ? { x: p.x, y: p.y, title: hit.title, lines: hit.lines, hue: hit.hue } : null);
	};
	const onUp = (e: PointerEvent) => {
		try { cv.releasePointerCapture(e.pointerId); } catch { }
		cv.style.cursor = 'grab';
		if (!dragging) return;
		dragging = false;
		if (moved > 5) return;
		const p = local(e);
		const wp = s2true(p.x, p.y);
		if (probePick()) {
			const reg = activeRegionAt(wp.x, wp.z);
			setSamples(s => [...s, {
				key: uid(), region: reg?.label || null,
				pixel: reg ? [Math.floor(wp.x - reg.world.x1), Math.floor(wp.z - reg.world.z1)] : [Math.floor(wp.x), Math.floor(wp.z)],
				computed: [Math.floor(wp.x), Math.floor(wp.z)], truth: null
			}]);
			setProbePick(false);
			return;
		}
		const who = reportFor();
		if (who) {
			savePinned(who, Math.round(wp.x), Math.round(wp.z));
			setReportFor(null);
			return;
		}
		if (pinMode()) {
			setDraft(d => ({ ...d, x: Math.round(wp.x), z: Math.round(wp.z) }));
			setPinMode(false); setRailTab('layers');
			showToast('Spot picked - name it and press Save marker.', 'info');
			return;
		}
		const hit = hitTest(p.x, p.y);
		if (hit?.kind === 'player') setRailTab('players');
		else if (hit?.kind === 'pin') { setSelectedPin(hit.id); setRailTab('layers'); }
		else if (hit?.kind === 'terr') { setSelectedTerr(hit.id); setRailTab('wars'); }
		else setSelectedPin(null);
		mark();
	};
	const onWheel = (e: WheelEvent) => { e.preventDefault(); const p = local(e); zoomAt(Math.exp(-e.deltaY * 0.0016), p.x, p.y); };
	const onKey = (e: KeyboardEvent) => {
		const k = e.key, step = 60;
		if (k === '+' || k === '=') { e.preventDefault(); zoomAt(1.25); }
		else if (k === '-' || k === '_') { e.preventDefault(); zoomAt(0.8); }
		else if (k === '0') { e.preventDefault(); fitView(); }
		else if (k === 'ArrowLeft') { e.preventDefault(); setOffset(o => ({ ...o, x: o.x + step })); mark(); }
		else if (k === 'ArrowRight') { e.preventDefault(); setOffset(o => ({ ...o, x: o.x - step })); mark(); }
		else if (k === 'ArrowUp') { e.preventDefault(); setOffset(o => ({ ...o, y: o.y + step })); mark(); }
		else if (k === 'ArrowDown') { e.preventDefault(); setOffset(o => ({ ...o, y: o.y - step })); mark(); }
		else if (k === 'Escape') { setPinMode(false); setReportFor(null); setProbePick(false); }
	};
	// ---------------------------------------------------------------------------
	// LOADERS
	// ---------------------------------------------------------------------------
	const rememberPositions = async (people: Live[], self: Live | null) => {
		const next: Record<string, Seen> = { ...seenMap() };
		const at = new Date().toISOString();
		const add = (p: Live) => {
			if (!p?.name) return;
			next[p.name.toLowerCase()] = { x: Math.round(p.x), y: Math.round(p.y), z: Math.round(p.z), server: p.server, at };
		};
		if (self) add(self);
		for (const p of people) add(p);
		const sig = Object.keys(next).sort().map(k => `${k}:${next[k].x},${next[k].z},${next[k].server}`).join('|');
		if (sig === lastSeenSig) return;
		const now = Date.now();
		if (now - lastSeenSavedAt < 25000) return;
		lastSeenSig = sig; lastSeenSavedAt = now;
		await props.saveProfile({ mapLastSeen: next });
	};
	const loadTerr = async (quiet = false) => {
		if (terrBusy() || disposed) return;
		setTerrBusy(true);
		try {
			const r: any = await (window.wynnApi as any).mapTerritories();
			if (disposed) return;
			if (r?.success && r.data) {
				const d = r.data;
				batch(() => { setTerr(d.territories || []); setTerrAt(d.fetchedAt); setTerrErr(null); });
				if (!quiet) showToast(`${(d.territories || []).length} territories loaded.`, 'success');
			} else setTerrErr(r?.error || 'Territory load failed.');
		} catch (e: any) { if (!disposed) setTerrErr(e?.message || 'Territory load failed.'); }
		finally { if (!disposed) { setTerrBusy(false); mark(); } }
	};
	const loadLive = async (quiet = false) => {
		if (!authed() || liveBusy() || disposed) return;
		setLiveBusy(true);
		try {
			const r: any = await (window.wynnApi as any).mapPlayers();
			if (disposed) return;
			setLiveDiag({
				at: new Date().toISOString(), route: r?.route || '/v3/map/locations/player',
				status: r?.status ?? 0, success: !!r?.success, error: r?.error || null
			});
			setReqTick(v => v + 1);
			if (r?.success && r.data) {
				const d = r.data;
				const people: Live[] = (d.players || []).map((p: any) => ({
					uuid: p.uuid || null, name: String(p.name || 'Unknown'), nickname: p.nickname || null,
					server: p.server || null, x: Number(p.x) || 0, y: Number(p.y) || 0, z: Number(p.z) || 0,
					group: (p.group || 'other') as Live['group']
				}));
				const self: Live | null = d.self ? {
					uuid: d.self.uuid || null, name: String(d.self.name || myName() || 'You'),
					nickname: d.self.nickname || null, server: d.self.server || null,
					x: Number(d.self.x) || 0, y: Number(d.self.y) || 0, z: Number(d.self.z) || 0, group: 'self'
				} : null;
				batch(() => {
					setMe(self); setLive(people); setWorld(d.world || null);
					setLiveAt(d.fetchedAt); setLiveErr(null);
				});
				await rememberPositions(people, self);
				for (const p of people) loadHead(p.name, p.uuid).then(bumpHeads);
				if (self) loadHead(self.name, self.uuid).then(bumpHeads);
				const found = people.filter(p => p.group === 'friends').map(p => p.name);
				if (found.length) {
					const merged = [...trackedFriends()];
					for (const n of found) if (!merged.some(x => x.toLowerCase() === n.toLowerCase())) merged.push(n);
					const capped = merged.slice(0, MAX_FRIENDS);
					const sig = capped.join('|').toLowerCase();
					if (sig !== lastFriendSig) { lastFriendSig = sig; await props.saveProfile({ mapFriends: capped }); }
				}
				const n = people.length + (self ? 1 : 0);
				if (!quiet) showToast(
					n > 0 ? `${n} live position${n === 1 ? '' : 's'} on ${d.world || 'your world'}.`
						: 'No coordinates in that reply - you are probably in housing, a raid or a quest area.',
					n > 0 ? 'success' : 'info'
				);
			} else {
				setLiveErr(r?.error || 'Live coordinates unavailable.');
				if (!quiet) showToast(r?.error || 'Live coordinates unavailable.', 'error');
			}
		} catch (e: any) { if (!disposed) setLiveErr(e?.message || 'Live coordinates unavailable.'); }
		finally { if (!disposed) { setLiveBusy(false); mark(); } }
	};
	const loadPresence = async (quiet = false) => {
		if (presenceBusy() || disposed) return;
		setPresenceBusy(true);
		const gName = boundGuild();
		const friendNames = trackedFriends().slice(0, MAX_FRIENDS);
		try {
			const fast = (window.wynnApi as any).mapPresence;
			let payload: any = null;
			if (typeof fast === 'function') {
				const r: any = await fast({ guild: gName, friends: friendNames });
				if (disposed) return;
				if (r?.success && r.data) payload = r.data;
			}
			if (!payload) {
				let list: Member[] = [];
				let meta = { name: gName, prefix: '', online: 0, total: 0 };
				let guildData: any = null;
				if (gName) {
					try {
						const data = await apiGet(`/guild/${encodeURIComponent(gName)}`, 'guild', 18000);
						guildData = data;
						list = flattenGuild(data);
						meta = { name: String(data?.name || gName), prefix: String(data?.prefix || ''), online: list.filter(m => m.online).length, total: Number(data?.members?.total) || list.length };
					} catch {
						const r: any = await window.wynnApi.fetchGuild(gName);
						if (r?.success && r.data) {
							guildData = r.data.data;
							list = flattenGuild(guildData);
							meta = { name: String(r.data.name || gName), prefix: String(guildData?.prefix || ''), online: list.filter(m => m.online).length, total: Number(guildData?.members?.total) || list.length };
						}
					}
				}
				const fl: Friend[] = [];
				for (const n of friendNames) {
					if (disposed) break;
					try {
						const p = await apiGet(`/player/${encodeURIComponent(n)}`, 'player', 12000);
						fl.push({ name: String(p?.username || n), uuid: p?.uuid || null, online: !!p?.online, server: p?.server || null, guild: p?.guild?.name || null });
					} catch { fl.push({ name: n, uuid: null, online: false, server: null, guild: null, error: true, note: 'lookup failed' }); }
				}
				payload = {
					fetchedAt: new Date().toISOString(), guildName: meta.name || null, guildPrefix: meta.prefix || null,
					guildData, members: list, friends: fl, errors: []
				};
			}
			if (disposed || !payload) return;
			const list: Member[] = (payload.members || []).map((m: any) => ({
				name: String(m.name), uuid: m.uuid || null, rank: m.rank || 'Recruit',
				rankKey: m.rankKey || 'recruit', online: !!m.online, server: m.server || null
			}));
			batch(() => {
				setMembers(list);
				setFriends((payload.friends || []).map((f: any) => ({
					name: String(f.name), uuid: f.uuid || null, online: !!f.online,
					server: f.server || null, guild: f.guild || null, error: !!f.error, note: f.note
				})));
				setGuildMeta({
					name: String(payload.guildName || gName), prefix: String(payload.guildPrefix || ''),
					online: list.filter(m => m.online).length, total: list.length
				});
				setPresenceAt(payload.fetchedAt || new Date().toISOString());
				setPresenceErr(payload.errors?.length ? payload.errors.join(' · ') : null);
				setPresenceVia(typeof fast === 'function' && payload.resolvedGuildFrom !== undefined ? 'ipc' : 'direct');
				setReqTick(v => v + 1);
			});
			for (const m of list) if (m.online) loadHead(m.name, m.uuid).then(bumpHeads);
			const sig = JSON.stringify(list.map(m => [m.name, m.online, m.server]));
			const prev = props.currentPlayer?.apiGuild;
			if (payload.guildData && sig !== lastGuildSig && (!prev || prev.name === payload.guildName)) {
				lastGuildSig = sig;
				await props.saveProfile({
					apiGuild: { name: payload.guildName || prev?.name || '', fetchedAt: payload.fetchedAt, data: payload.guildData, sr: prev?.sr ?? null }
				});
			}
			if (!quiet) showToast(`${list.filter(m => m.online).length} guildmates online across all worlds.`, 'success');
		} catch (e: any) {
			if (!disposed) setPresenceErr(e?.message || 'Could not refresh the roster.');
		} finally { if (!disposed) setPresenceBusy(false); }
	};
	const loadMarkers = async () => {
		if (disposed) return;
		try {
			const r: any = await (window.wynnApi as any).mapMarkers();
			if (!disposed && r?.success && r.data) setMarkers(r.data.markers || []);
		} catch { }
		mark();
	};
	const loadEvents = async () => {
		if (disposed) return;
		try {
			const r: any = await (window.wynnApi as any).mapEvents();
			if (!disposed && r?.success && r.data) setEvents(r.data.events || []);
		} catch { }
		mark();
	};
	const manualRefresh = async () => {
		if (refreshing()) return;
		await Promise.all([loadPresence(true), authed() ? loadLive(true) : Promise.resolve()]);
		if (disposed) return;
		const n = live().length + (me() ? 1 : 0);
		showToast(
			n > 0
				? `Refreshed - ${onlineTotal()} online, ${n} with coordinates.`
				: `Refreshed - ${onlineTotal()} online. No coordinates right now (housing / raid / quest area).`,
			n > 0 ? 'success' : 'info'
		);
	};
	const refreshEverything = () => {
		window.wynnApi.authStatus().then(s => { if (!disposed) setAuth(s); }).catch(() => { });
		loadTerr(); loadMarkers(); loadEvents(); manualRefresh();
	};
	// ---------------------------------------------------------------------------
	// ASSETS
	// ---------------------------------------------------------------------------
	const loadTiles = () => {
		const files: string[] = [];
		for (const r of REGIONS) for (const t of r.tiles) files.push(t.file);
		let pending = files.length;
		const finish = () => { pending--; if (pending <= 0 && !disposed) setTilesDone(true); };
		for (const f of files) {
			const img = new Image();
			img.decoding = 'async';
			img.onload = () => { if (!disposed) setTileImg(m => ({ ...m, [f]: img })); finish(); };
			img.onerror = () => finish();
			img.src = '/wynncraft/map/' + f;
		}
	};
	const loadIcons = async () => {
		let missing = 0;
		await Promise.all(ICON_FILES.map(n => new Promise<void>(resolve => {
			const img = new Image();
			img.decoding = 'async';
			img.onload = () => { iconImg.set(n, img); resolve(); };
			img.onerror = () => { missing++; resolve(); };
			img.src = iconUrl(n);
		})));
		if (!disposed) { setMissingIcons(missing); setIconsReady(v => v + 1); }
	};
	onMount(() => {
		disposed = false;
		lastFriendSig = trackedFriends().join('|').toLowerCase();
		const snap = props.currentPlayer?.apiGuild?.data;
		if (snap) {
			const list = flattenGuild(snap);
			if (list.length) {
				setMembers(list);
				setGuildMeta({
					name: String(snap.name || boundGuild()), prefix: String(snap.prefix || ''),
					online: list.filter(m => m.online).length, total: Number(snap.members?.total) || list.length
				});
				setPresenceAt(props.currentPlayer?.apiGuild?.fetchedAt || null);
				setPresenceVia('snapshot');
				for (const m of list) if (m.online) loadHead(m.name, m.uuid).then(bumpHeads);
			}
		}
		const nm = myName();
		if (nm) loadHead(nm, myMember()?.uuid).then(bumpHeads);
		for (const k of Object.keys(pinnedMap())) loadHead(k, null).then(bumpHeads);
		window.wynnApi.authStatus().then(s => {
			if (disposed) return;
			setAuth(s);
			if (s?.username) loadHead(s.username, s.uuid).then(bumpHeads);
			if (s?.hasToken && active()) loadLive(true);
		}).catch(() => { if (!disposed) setAuth({ hasToken: false }); });
		loadTiles(); loadIcons();
		loadTerr(true); loadMarkers(); loadEvents(); loadPresence(true);
		const measure = () => {
			if (hostEl) setHostSize({ w: hostEl.clientWidth, h: hostEl.clientHeight });
			if (rootEl) setRootW(rootEl.clientWidth);
			mark();
		};
		measure();
		const ro = new ResizeObserver(measure);
		if (hostEl) ro.observe(hostEl);
		if (rootEl) ro.observe(rootEl);
		const io = new IntersectionObserver(entries => {
			const e = entries[0];
			setInView(!!e && e.isIntersecting && e.intersectionRatio > 0.05);
		}, { threshold: [0, 0.05, 0.3] });
		if (rootEl) io.observe(rootEl);
		const onVis = () => {
			const v = document.visibilityState === 'visible';
			setDocVisible(v);
			if (!v) abortAll();
			else if (pollOn()) { loadPresence(true); if (authed()) loadLive(true); }
		};
		document.addEventListener('visibilitychange', onVis);
		window.addEventListener('resize', measure);
		cv?.addEventListener('wheel', onWheel, { passive: false });
		raf = requestAnimationFrame(draw);
		const onDevKey = (e: KeyboardEvent) => {
			if (e.ctrlKey && e.altKey && (e.key === 'p' || e.key === 'P')) {
				e.preventDefault(); setProbeOn(v => !v); setProbePick(false);
			}
		};
		window.addEventListener('keydown', onDevKey);
		const tPoll = setInterval(() => {
			if (!active()) return;
			loadPresence(true);
			if (authed()) loadLive(true);
		}, POLL_MS);
		const tTerr = setInterval(() => { if (active()) loadTerr(true); }, 60000);
		const tEv = setInterval(() => { if (active()) loadEvents(); }, 180000);
		const tTick = setInterval(() => { if (!disposed) setReqTick(v => v + 1); }, 5000);
		onCleanup(() => {
			disposed = true;
			abortAll();
			cancelAnimationFrame(raf);
			ro.disconnect(); io.disconnect();
			document.removeEventListener('visibilitychange', onVis);
			window.removeEventListener('resize', measure);
			window.removeEventListener('keydown', onDevKey);
			cv?.removeEventListener('wheel', onWheel);
			clearInterval(tPoll); clearInterval(tTerr); clearInterval(tEv); clearInterval(tTick);
			clearTimeout(saveTimer);
		});
	});
	createEffect(() => { if (tilesDone()) requestAnimationFrame(fitView); });
	createEffect(() => { regionOn(); requestAnimationFrame(fitView); });
	// ---------------------------------------------------------------------------
	// FRIENDS / PINS
	// ---------------------------------------------------------------------------
	const addFriend = async () => {
		const n = friendDraft().trim();
		if (!n) return;
		const cur = trackedFriends();
		if (cur.some(x => x.toLowerCase() === n.toLowerCase())) { showToast(`${n} is already tracked.`, 'info'); setFriendDraft(''); return; }
		if (cur.length >= MAX_FRIENDS) { showToast(`Tracking is capped at ${MAX_FRIENDS} friends.`, 'error'); return; }
		const next = [...cur, n];
		lastFriendSig = next.join('|').toLowerCase();
		await props.saveProfile({ mapFriends: next });
		setFriendDraft('');
		loadHead(n, null).then(bumpHeads);
		loadPresence(true);
	};
	const removeFriend = async (n: string) => {
		const next = trackedFriends().filter(x => x.toLowerCase() !== n.toLowerCase());
		lastFriendSig = next.join('|').toLowerCase();
		await props.saveProfile({ mapFriends: next });
		setFriends(f => f.filter(x => x.name.toLowerCase() !== n.toLowerCase()));
	};
	const savePinned = async (name: string, x: number, z: number, note?: string) => {
		const key = name.toLowerCase();
		const next = { ...pinnedMap() };
		next[key] = { x: Math.round(x), z: Math.round(z), at: new Date().toISOString(), note };
		await props.saveProfile({ mapPinned: next });
		loadHead(name, null).then(bumpHeads);
		setRailTab('players');
		showToast(`${name} pinned at X ${Math.round(x)} · Z ${Math.round(z)}.`, 'success');
		centerOn(x, z, 1.8);
		mark();
	};
	const clearPinned = async (name: string) => {
		const next = { ...pinnedMap() };
		delete next[name.toLowerCase()];
		await props.saveProfile({ mapPinned: next });
		mark();
	};
	const copyShare = (name: string) => {
		const c = coordOf(name);
		if (!c) { showToast(`No position for ${name} to share.`, 'info'); return; }
		const code = encodePos(name, c.x, c.z, c.at);
		if (!code) { showToast('Could not build the code.', 'error'); return; }
		navigator.clipboard.writeText(code);
		setShareCopied(true); setTimeout(() => setShareCopied(false), 2200);
		showToast(`Position code for ${name} copied - send it to your guild.`, 'success');
	};
	const savePin = () => {
		const d = draft();
		const name = d.name.trim();
		if (!name) { showToast('Give the marker a name.', 'error'); return; }
		const next = pins().filter(p => p.name.toLowerCase() !== name.toLowerCase());
		next.push({ id: uid(), name, x: Math.round(d.x), z: Math.round(d.z), note: d.note.trim(), icon: d.icon, color: d.color, at: new Date().toISOString() });
		persist({ mapPins: next }, true);
		setDraft({ x: 0, z: 0, name: '', note: '', icon: 'waypoint', color: PIN_COLORS[0] });
		setIconPicker(false);
		showToast(`${name} saved at X ${Math.round(d.x)} · Z ${Math.round(d.z)}.`, 'success');
		mark();
	};
	const removePin = (id: string) => {
		persist({ mapPins: pins().filter(p => p.id !== id) }, true);
		if (selectedPin() === id) setSelectedPin(null);
		mark();
	};
	const editPin = (p: Pin) => {
		setDraft({ x: p.x, z: p.z, name: p.name, note: p.note || '', icon: p.icon || 'waypoint', color: p.color || PIN_COLORS[0] });
		removePin(p.id); setRailTab('layers');
	};
	// ---------------------------------------------------------------------------
	// SEARCH / WARS / ROWS
	// ---------------------------------------------------------------------------
	const results = createMemo(() => {
		const q = query().trim().toLowerCase();
		if (!q) return [] as { kind: string; label: string; sub: string; x: number; z: number; y?: number; hue: string }[];
		const out: any[] = [];
		for (const p of plots()) if (p.name.toLowerCase().includes(q))
			out.push({ kind: KIND_LABEL_KIND[p.kind], label: p.name, sub: `X ${Math.round(p.x)} · Z ${Math.round(p.z)}`, x: p.x, z: p.z, hue: p.color });
		for (const t of terr()) if (t.name.toLowerCase().includes(q) || t.guild.toLowerCase().includes(q) || t.prefix.toLowerCase().includes(q))
			out.push({ kind: 'Territory', label: t.name, sub: `[${t.prefix}] ${t.guild}`, x: (t.x1 + t.x2) / 2, z: (t.z1 + t.z2) / 2, hue: hueFor(t.guild) });
		for (const p of poiList()) if (p.name.toLowerCase().includes(q))
			out.push({ kind: KIND_LABEL[p.kind], label: p.name, sub: `X ${p.x} · Z ${p.z}`, x: p.x, z: p.z, y: p.y, hue: KIND_HUE[p.kind] });
		for (const p of pins()) if (p.name.toLowerCase().includes(q))
			out.push({ kind: 'Marker', label: p.name, sub: `X ${p.x} · Z ${p.z}`, x: p.x, z: p.z, hue: p.color || C.landmark });
		return out.slice(0, 12);
	});
	const DEF_RANK: Record<string, number> = { VERY_LOW: 0, LOW: 1, MEDIUM: 2, HIGH: 3, VERY_HIGH: 4 };
	const warList = createMemo(() => {
		const q = warQuery().trim().toLowerCase();
		const mine = guildName().toLowerCase();
		let list = terr();
		if (ownOnly()) list = list.filter(t => t.guild.toLowerCase() === mine);
		if (q) list = list.filter(t => t.name.toLowerCase().includes(q) || t.guild.toLowerCase().includes(q) || t.prefix.toLowerCase().includes(q));
		const arr = [...list];
		const s = warSort();
		if (s === 'guild') arr.sort((a, b) => a.guild.localeCompare(b.guild) || a.name.localeCompare(b.name));
		else if (s === 'held') arr.sort((a, b) => new Date(b.acquired || 0).getTime() - new Date(a.acquired || 0).getTime());
		else if (s === 'defences') arr.sort((a, b) => (DEF_RANK[b.defences || ''] ?? -1) - (DEF_RANK[a.defences || ''] ?? -1) || a.name.localeCompare(b.name));
		else arr.sort((a, b) => a.name.localeCompare(b.name));
		return arr;
	});
	const warDetail = createMemo(() => terr().find(t => t.name === selectedTerr()) || null);
	const guildCount = createMemo(() => new Set(terr().map(t => t.guild).filter(Boolean)).size);
	const guildRows = createMemo<Row[]>(() => {
		const w = myWorld();
		const q = playerQuery().trim().toLowerCase();
		return onlineMembers()
			.filter(m => !q || m.name.toLowerCase().includes(q))
			.map(m => ({
				name: m.name, uuid: m.uuid,
				sub: `${m.rank}${m.server ? ' · ' + m.server : ''}`,
				hue: RANK_COLOR[m.rankKey] || C.sub,
				online: true, sameWorld: !!w && m.server === w, server: m.server, kind: 'guild' as const
			}))
			.sort((a, b) => (b.sameWorld ? 1 : 0) - (a.sameWorld ? 1 : 0) || a.name.localeCompare(b.name));
	});
	const friendRows = createMemo<Row[]>(() => {
		const w = myWorld();
		const q = playerQuery().trim().toLowerCase();
		return friends()
			.filter(f => !q || f.name.toLowerCase().includes(q))
			.map(f => ({
				name: f.name, uuid: f.uuid,
				sub: `${f.online ? (f.server || 'online') : 'offline'}${f.guild ? ' · ' + f.guild : ''}`,
				hue: f.error ? C.danger : C.friends,
				online: f.online, sameWorld: !!w && f.server === w, server: f.server, kind: 'friend' as const
			}))
			.sort((a, b) => (b.online ? 1 : 0) - (a.online ? 1 : 0) || (b.sameWorld ? 1 : 0) - (a.sameWorld ? 1 : 0) || a.name.localeCompare(b.name));
	});
	const diagnostics = () => JSON.stringify({
		app: 'wynncraft-toolbox', report: 'map-players', at: new Date().toISOString(),
		activity: { pollOn: pollOn(), docVisible: docVisible(), inView: inView(), active: active() },
		budget: { map: budgetLeft('map'), player: budgetLeft('player'), guild: budgetLeft('guild') },
		token: { hasToken: authed(), username: auth()?.username || null },
		myWorld: myWorld(), myName: myName(),
		guild: { name: guildName(), online: onlineMembers().length, at: presenceAt(), error: presenceErr() },
		positions: { route: liveDiag()?.route, http: liveDiag()?.status, error: liveErr(), self: me(), players: live() },
		pinned: pinnedMap()
	}, null, 2);
	const copyDiagnostics = () => {
		navigator.clipboard.writeText(diagnostics());
		setDiagCopied(true); setTimeout(() => setDiagCopied(false), 2200);
		showToast('Diagnostics copied.', 'success');
	};
	const probeReport = () => JSON.stringify({
		app: 'wynncraft-toolbox', report: 'map-geometry-probe',
		layout: REGIONS.map(r => ({ id: r.id, world: r.world, offset: [r.dx, r.dz] })),
		samples: samples().map(s => ({
			region: s.region, pixel: s.pixel, computedWorld: s.computed, trueWorld: s.truth,
			delta: s.truth ? [s.truth[0] - s.computed[0], s.truth[1] - s.computed[1]] : null
		}))
	}, null, 2);
	const copyProbe = () => {
		navigator.clipboard.writeText(probeReport());
		setProbeCopied(true); setTimeout(() => setProbeCopied(false), 2200);
		showToast('Geometry report copied.', 'success');
	};
	// ---------------------------------------------------------------------------
	// SMALL UI
	// ---------------------------------------------------------------------------
	const seg = (on: boolean, hue: string = P()) => on
		? { 'border-color': `${hue}88`, background: `${hue}1f`, color: '#fff' }
		: { 'border-color': C.soft, background: C.bg, color: C.sub };
	const Head = (p: { name: string; uuid?: string | null; size?: number; ring?: string; dim?: boolean }) => {
		const key = () => headKey(p.name, p.uuid);
		onMount(() => { loadHead(p.name, p.uuid).then(bumpHeads); });
		const src = createMemo(() => { headsReady(); return headCache.get(key())?.src || LOCAL_HEAD; });
		const px = () => p.size || 24;
		return (
			<img src={src()} alt={p.name} width={px()} height={px()}
				class="shrink-0 rounded-md border object-cover"
				style={{
					width: px() + 'px', height: px() + 'px', 'border-color': p.ring ? `${p.ring}88` : C.border,
					'image-rendering': 'pixelated', background: C.bg, opacity: p.dim ? '0.5' : '1'
				}}
				onError={e => { e.currentTarget.src = LOCAL_HEAD; }} />
		);
	};
	const Toggle = (p: { on: boolean; set: (v: boolean) => void; label: string; icon: any; hue?: string; disabled?: boolean; hint?: string }) => (
		<button onClick={() => !p.disabled && p.set(!p.on)} disabled={p.disabled}
			class="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg border text-left transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
			title={p.hint}
			style={p.on && !p.disabled
				? { 'border-color': `${p.hue || P()}77`, background: `${p.hue || P()}18`, color: '#fff' }
				: { 'border-color': C.soft, background: C.bg, color: C.sub }}>
			<span class="shrink-0" style={{ color: p.on && !p.disabled ? (p.hue || P()) : C.faint }}>{p.icon}</span>
			<span class="flex-1 text-[11px] font-bold truncate">{p.label}</span>
			<span class="shrink-0">{p.on && !p.disabled ? <Eye size={13} /> : <EyeOff size={13} />}</span>
		</button>
	);
	const Slider = (p: { label: string; value: number; min: number; max: number; step?: number; suffix?: string; set: (v: number) => void }) => (
		<div class="flex items-center gap-2">
			<span class="text-[10px] font-bold w-[58px] shrink-0" style={{ color: C.sub }}>{p.label}</span>
			<input type="range" class="map-range flex-1" min={p.min} max={p.max} step={p.step ?? 1}
				value={p.value} onInput={e => p.set(Number(e.currentTarget.value))} />
			<span class="text-[10px] font-mono font-bold w-11 text-right shrink-0" style={{ color: C.text }}>{p.value}{p.suffix || ''}</span>
		</div>
	);
	const Section = (p: { label: string; children: any; right?: any }) => (
		<div class="flex flex-col gap-1.5">
			<div class="flex items-center justify-between gap-2">
				<span class="text-[9px] font-black uppercase tracking-[0.18em]" style={{ color: C.faint }}>{p.label}</span>
				{p.right}
			</div>
			{p.children}
		</div>
	);
	const IconTile = (p: { name: string; on: boolean; pick: () => void }) => (
		<button onClick={p.pick} title={p.name.replace(/_/g, ' ')}
			class="aspect-square rounded-md border flex items-center justify-center transition-colors"
			style={p.on ? { 'border-color': P(), background: `${P()}22` } : { 'border-color': C.soft, background: C.bg }}>
			<Show when={iconImg.get(p.name)} fallback={<span class="text-[7px] font-bold" style={{ color: C.faint }}>?</span>}>
				<img src={iconUrl(p.name)} class="w-5 h-5 object-contain" style={{ 'image-rendering': 'pixelated' }} />
			</Show>
		</button>
	);
	const KindIcon = (p: { kind: PoiKind; size?: number }) => {
		const s = p.size || 13;
		switch (p.kind) {
			case 'npc': return <Users size={s} />;
			case 'quest': return <ScrollText size={s} />;
			case 'miniquest': return <Diamond size={s} />;
			case 'gathering': return <Filter size={s} />;
			case 'cave': return <Compass size={s} />;
			case 'dungeon': return <Swords size={s} />;
			case 'lootrun': return <Coins size={s} />;
			default: return <MapPin size={s} />;
		}
	};
	const PersonRow = (p: { row: Row; onRemove?: () => void }) => {
		const r = () => p.row;
		const key = () => r().name.toLowerCase();
		const c = () => coordOf(r().name);
		const pin = () => pinnedOf(r().name);
		const dot = () => {
			const k = c()?.kind;
			return k === 'live' ? C.online : k === 'pinned' ? C.landmark : k === 'seen' ? C.stale : r().online ? C.info : C.offline;
		};
		const [px, setPx] = createSignal('');
		const [pz, setPz] = createSignal('');
		return (
			<div class="rounded-lg border overflow-hidden"
				style={{
					'border-color': reportFor() === r().name ? C.landmark : r().sameWorld && r().online ? `${C.online}55` : C.soft,
					background: r().sameWorld && r().online ? `${C.online}0a` : C.bg
				}}>
				<div class="flex items-center gap-2 px-2 py-1.5">
					<Head name={r().name} uuid={r().uuid} size={28} ring={r().hue} dim={!r().online} />
					<button class="min-w-0 flex-1 text-left" onClick={() => focusPerson(r().name)}>
						<span class="flex items-center gap-1.5 min-w-0">
							<span class="w-1.5 h-1.5 rounded-full shrink-0" style={{ background: dot() }} />
							<span class="text-[11px] font-bold truncate" style={{ color: r().online ? C.text : C.faint }}>{r().name}</span>
							<Show when={r().sameWorld && r().online}>
								<span class="text-[7px] font-black uppercase tracking-wider px-1 py-0.5 rounded shrink-0" style={{ color: C.online, background: `${C.online}1f` }}>your world</span>
							</Show>
						</span>
						<span class="block text-[8px] font-black uppercase tracking-wider truncate" style={{ color: r().hue }}>{r().sub}</span>
						<Show when={c()}>
							<span class="block text-[9px] font-mono truncate" style={{ color: c()!.kind === 'live' ? C.text : C.faint }}>
								X {Math.round(c()!.x)} · Z {Math.round(c()!.z)}
							</span>
						</Show>
					</button>
					<Show when={c()?.kind === 'live'}>
						<span class="shrink-0 text-[8px] font-black uppercase tracking-wider px-1 py-0.5 rounded"
							style={{ color: C.online, background: `${C.online}18` }}>live</span>
					</Show>
					<button onClick={() => { setReportFor(reportFor() === r().name ? null : r().name); setPinMode(false); setProbePick(false); }}
						class="shrink-0 p-1.5 rounded-md border transition-colors"
						style={reportFor() === r().name
							? { 'border-color': C.landmark, background: C.landmark, color: '#06101f' }
							: { 'border-color': `${C.landmark}44`, background: `${C.landmark}10`, color: C.landmark }}
						title={`Pin ${r().name} where you know they are`}>
						<Pin size={11} />
					</button>
					<button onClick={() => setOpenRow(openRow() === key() ? null : key())}
						class="shrink-0 p-1 rounded" style={{ color: C.faint }} title="Details, pin by coordinates, share">
						<ChevronDown size={12} class={`transition-transform ${openRow() === key() ? 'rotate-180' : ''}`} />
					</button>
					<Show when={p.onRemove}>
						<button onClick={p.onRemove} class="shrink-0 p-1 rounded" style={{ color: C.danger }} title="Stop tracking"><X size={11} /></button>
					</Show>
				</div>
				<Show when={openRow() === key()}>
					<div class="px-2 pb-2 pt-1.5 border-t flex flex-col gap-2" style={{ 'border-color': C.soft, background: 'rgba(0,0,0,.25)' }}>
						<p class="text-[10px] leading-relaxed" style={{ color: C.sub }}>
							{c()?.kind === 'live'
								? `Live on ${c()!.server || 'your world'} - read ${ago(liveAt())}.`
								: c()?.kind === 'pinned'
									? `Pinned by a player ${ago(c()!.at)}. Replace it any time.`
									: c()?.kind === 'seen'
										? `Last coordinates the API gave, ${ago(c()!.at)}. They are on another world now.`
										: r().online
											? `Online on ${r().server || 'an unknown world'}. The API only shares coordinates for players on YOUR world - pin them if you know where they are.`
											: 'Offline - no coordinates exist until they join a world.'}
						</p>
						<Show when={pin()}>
							<div class="rounded-md border px-2 py-1.5 flex items-center gap-2"
								style={{ 'border-color': `${C.landmark}44`, background: `${C.landmark}0d` }}>
								<Pin size={11} style={{ color: C.landmark }} class="shrink-0" />
								<span class="text-[10px] font-mono flex-1" style={{ color: C.text }}>
									Pinned X {pin()!.x} · Z {pin()!.z}
								</span>
								<button onClick={() => clearPinned(r().name)} class="shrink-0 p-1 rounded" style={{ color: C.danger }} title="Remove pin"><Trash2 size={11} /></button>
							</div>
						</Show>
						<div class="flex gap-1.5">
							<input type="number" placeholder="X" value={px()} onInput={e => setPx(e.currentTarget.value)}
								class="w-[70px] shrink-0 rounded px-1.5 py-1 text-[10px] font-mono outline-none"
								style={{ background: C.surface, border: `1px solid ${C.border}`, color: C.text }} />
							<input type="number" placeholder="Z" value={pz()} onInput={e => setPz(e.currentTarget.value)}
								class="w-[70px] shrink-0 rounded px-1.5 py-1 text-[10px] font-mono outline-none"
								style={{ background: C.surface, border: `1px solid ${C.border}`, color: C.text }} />
							<button onClick={() => {
								const x = Number(px()), z = Number(pz());
								if (!isFinite(x) || !isFinite(z)) { showToast('Enter numeric X and Z.', 'error'); return; }
								savePinned(r().name, x, z); setPx(''); setPz('');
							}} class="flex-1 px-2 py-1 rounded text-[9px] font-black uppercase tracking-widest"
								style={{ background: C.landmark, color: '#06101f' }}>Pin here</button>
							<button onClick={() => copyShare(r().name)} disabled={!c()}
								class="shrink-0 px-2 py-1 rounded border text-[9px] font-black uppercase tracking-widest disabled:opacity-40"
								style={{ 'border-color': `${C.info}55`, background: `${C.info}12`, color: C.info }} title="Copy a shareable position code">
								<Share2 size={11} />
							</button>
						</div>
					</div>
				</Show>
			</div>
		);
	};
	const railTabs: { id: RailTab; label: string; icon: any }[] = [
		{ id: 'layers', label: 'Layers', icon: <Layers size={13} /> },
		{ id: 'players', label: 'Players', icon: <Users size={13} /> },
		{ id: 'wars', label: 'Wars', icon: <Swords size={13} /> }
	];
	const loadedCount = (r: RegionDef) => r.tiles.filter(t => tileImg()[t.file]).length;
	const FILTER_ORDER: PoiKind[] = ['npc', 'quest', 'miniquest', 'gathering', 'cave', 'dungeon', 'lootrun', 'landmark'];
	const selfCoord = createMemo(() => (myName() ? coordOf(myName()) : null));
	return (
		<div ref={rootEl} class={`w-full flex flex-col gap-3 pb-6 font-sans ${flat() ? 'map-flat' : ''}`}>
			<KitStyles />
			<style>{`
.map-scroll::-webkit-scrollbar{width:9px;height:9px}
.map-scroll::-webkit-scrollbar-track{background:${C.bg};border-radius:8px}
.map-scroll::-webkit-scrollbar-thumb{background:${C.border};border-radius:8px;border:2px solid ${C.bg}}
.map-scroll::-webkit-scrollbar-thumb:hover{background:${P()}}
.map-range{-webkit-appearance:none;appearance:none;height:5px;border-radius:3px;background:${C.soft};outline:none;cursor:pointer}
.map-range::-webkit-slider-thumb{-webkit-appearance:none;width:14px;height:14px;border-radius:50%;background:${P()};border:2px solid ${C.bg};cursor:pointer}
.map-range::-moz-range-thumb{width:12px;height:12px;border-radius:50%;background:${P()};border:2px solid ${C.bg};cursor:pointer}
.map-flat [class*="rounded"]{border-radius:0}
.map-flat .map-scroll::-webkit-scrollbar-track{border-radius:0}
.map-flat .map-scroll::-webkit-scrollbar-thumb{border-radius:0}
.map-flat .map-range{border-radius:0}
.map-flat .map-range::-webkit-slider-thumb{border-radius:0}
.map-flat .map-range::-moz-range-thumb{border-radius:0}
`}</style>
			{/* HEADER */}
			<div class="relative overflow-hidden rounded-2xl border px-4 py-3 flex flex-wrap items-center gap-3"
				style={{ 'border-color': `${P()}44`, 'border-left': `3px solid ${P()}`, background: `linear-gradient(100deg, ${P()}22, ${C.surface} 46%, ${C.bg})` }}>
				<div class="w-9 h-9 rounded-lg border shrink-0 flex items-center justify-center"
					style={{ 'border-color': `${P()}66`, background: `${P()}18`, color: P() }}>
					<img
						src="/wynncraft/Items/Etc/Map.png"
						alt=""
						class="w-6 h-6 object-contain"
						style={{ 'image-rendering': 'pixelated' }}
						onError={e => (e.currentTarget.style.display = 'none')}
					/>
				</div>
				<div class="min-w-0 flex-1">
					<h2 class="text-[19px] font-black text-white leading-tight">World Map (BETA)</h2>
					<p class="text-[11px] font-semibold" style={{ color: C.sub }}>
						Every POI and player on your server show up (BETA)
					</p>
				</div>
				<div class="flex items-center gap-1.5 flex-wrap">
					<button onClick={() => setPollOn(v => !v)}
						class="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-widest px-2.5 py-1.5 rounded-lg border transition-colors"
						style={active()
							? { color: C.online, 'border-color': `${C.online}66`, background: `${C.online}14` }
							: { color: '#fbbf24', 'border-color': '#fbbf2455', background: 'rgba(245,158,11,.12)' }}
						title={active() ? `Auto-refresh every ${POLL_MS / 1000}s. Click to pause.` : `Paused (${pauseReason()}). Click to resume.`}>
						<Show when={active()} fallback={<Pause size={11} />}><Activity size={11} class="animate-pulse" /></Show>
						{active() ? 'Live' : 'Paused'}
					</button>
					<Show when={myWorld()}>
						<span class="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-widest px-2.5 py-1.5 rounded-lg border"
							style={{ color: C.info, 'border-color': `${C.info}55`, background: `${C.info}14` }}>
							<Globe size={11} /> {myWorld()}
						</span>
					</Show>
					<button onClick={() => setRailTab('players')}
						class="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-widest px-2.5 py-1.5 rounded-lg border"
						style={{ color: onlineTotal() > 0 ? C.online : C.sub, 'border-color': `${onlineTotal() > 0 ? C.online : C.border}55`, background: `${onlineTotal() > 0 ? C.online : C.bg}14` }}>
						<Users size={11} class={presenceBusy() ? 'animate-pulse' : ''} /> {onlineTotal()} online
					</button>
					<span class="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-widest px-2.5 py-1.5 rounded-lg border"
						style={{ color: plottedCount() > 0 ? C.landmark : C.sub, 'border-color': `${plottedCount() > 0 ? C.landmark : C.border}55`, background: `${plottedCount() > 0 ? C.landmark : C.bg}14` }}
						title={`${exactCount()} live · ${pinnedCount()} pinned`}>
						<MapPin size={11} /> {plottedCount()} plotted
					</span>
					<span class="flex items-center gap-1.5 text-[10px] font-mono font-bold px-2 py-1.5 rounded-lg border"
						style={{ color: C.info, 'border-color': `${C.info}44`, background: `${C.info}12` }}
						title="Current zoom level - use + / - buttons or the mouse wheel">
						<ZoomIn size={11} /> Zoom {Math.round(scale() * 100)}%
					</span>
					<button onClick={refreshEverything} disabled={refreshing() || terrBusy()}
						class="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-[10px] font-black uppercase tracking-widest disabled:opacity-50"
						style={{ 'border-color': C.border, background: C.bg, color: C.sub }}
						title="Reload territories, markers, events and every player">
						<RefreshCw size={12} class={refreshing() || terrBusy() ? 'animate-spin' : ''} /> Refresh all
					</button>
				</div>
			</div>
			<Show when={!active()}>
				<div class="rounded-xl border px-3 py-2 flex items-center gap-2.5"
					style={{ 'border-color': '#fbbf2444', background: 'rgba(245,158,11,.07)' }}>
					<Pause size={13} style={{ color: '#fbbf24' }} class="shrink-0" />
					<p class="text-[11px] leading-relaxed flex-1" style={{ color: '#fde68a' }}>
						Auto-refresh paused - {pauseReason()}. No timers, no requests, nothing spends your API rate limit. Manual refresh still works.
					</p>
					<Show when={!pollOn()}>
						<button onClick={() => setPollOn(true)} class="shrink-0 flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[9px] font-black uppercase tracking-widest"
							style={{ background: '#fbbf24', color: '#06101f' }}><Play size={10} /> Resume</button>
					</Show>
				</div>
			</Show>
			<Show when={missingIcons() > 0}>
				<div class="rounded-xl border px-3 py-2 flex items-start gap-2.5"
					style={{ 'border-color': '#fbbf2455', background: 'rgba(245,158,11,.08)' }}>
					<AlertTriangle size={13} class="shrink-0 mt-0.5" style={{ color: '#fbbf24' }} />
					<p class="text-[11px] leading-relaxed" style={{ color: '#fde68a' }}>
						{missingIcons()} of {ICON_FILES.length} map icons are missing from <code class="font-mono">public/wynncraft/mapicons/</code>. Those markers fall back to coloured dots.
					</p>
				</div>
			</Show>
			{/* BODY */}
			<div class="flex gap-3 min-w-0" style={{ 'flex-direction': side() ? 'row' : 'column' }}>
				<div class="flex-1 min-w-0 flex flex-col gap-2">
					<div class="flex flex-wrap items-center gap-1.5 rounded-xl border px-2 py-2" style={{ 'border-color': C.soft, background: C.surface }}>
						<div class="relative flex-1 min-w-[170px]">
							<Search size={13} class="absolute left-2.5 top-1/2 -translate-y-1/2" style={{ color: C.faint }} />
							<input type="text" placeholder="Find a player, territory, quest or node…" value={query()}
								onInput={e => setQuery(e.currentTarget.value)}
								class="w-full rounded-lg pl-8 pr-2 py-1.5 text-[12px] font-bold outline-none"
								style={{ background: C.bg, border: `1px solid ${C.border}`, color: C.text }} />
							<Show when={results().length > 0}>
								<div class="absolute top-full left-0 right-0 mt-1 rounded-lg border overflow-hidden z-30 shadow-2xl max-h-[280px] overflow-y-auto map-scroll"
									style={{ background: C.surface, 'border-color': C.border }}>
									<For each={results()}>{r => (
										<button onClick={() => { centerOn(r.x, r.z, 1.9, (r as any).y); setQuery(''); }}
											class="w-full flex items-center gap-2 px-2.5 py-2 text-left hover:bg-white/5 border-b last:border-0"
											style={{ 'border-color': C.soft }}>
											<span class="w-1.5 h-1.5 rounded-full shrink-0" style={{ background: r.hue }} />
											<span class="min-w-0 flex-1">
												<span class="block text-[12px] font-bold truncate" style={{ color: C.text }}>{r.label}</span>
												<span class="block text-[9px] font-semibold truncate" style={{ color: C.faint }}>{r.kind} · {r.sub}</span>
											</span>
											<Locate size={12} style={{ color: C.faint }} />
										</button>
									)}</For>
								</div>
							</Show>
						</div>
						<div class="flex items-center gap-1">
							<button onClick={() => zoomAt(1.3)} class="p-1.5 rounded-lg border" style={{ 'border-color': C.border, background: C.bg, color: C.sub }} title="Zoom in (+)"><ZoomIn size={14} /></button>
							<button onClick={() => zoomAt(0.77)} class="p-1.5 rounded-lg border" style={{ 'border-color': C.border, background: C.bg, color: C.sub }} title="Zoom out (−)"><ZoomOut size={14} /></button>
							<button onClick={fitView} class="p-1.5 rounded-lg border" style={{ 'border-color': C.border, background: C.bg, color: C.sub }} title="Fit everything (0)"><Maximize2 size={14} /></button>
							<button onClick={() => { const n = myName(); if (n) focusPerson(n); }} class="p-1.5 rounded-lg border" style={{ 'border-color': C.border, background: C.bg, color: C.sub }} title="Centre on me"><Crosshair size={14} /></button>
						</div>
						<button onClick={() => { setPinMode(v => !v); setReportFor(null); setProbePick(false); setRailTab('layers'); }}
							class="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-[10px] font-black uppercase tracking-widest"
							style={pinMode() ? { 'border-color': C.landmark, background: C.landmark, color: '#06101f' } : { 'border-color': C.border, background: C.bg, color: C.sub }}>
							<MapPin size={12} /> {pinMode() ? 'Click map…' : 'Pin'}
						</button>
					</div>
					<div ref={hostEl} class="relative rounded-2xl border overflow-hidden"
						style={{ 'border-color': C.border, background: C.bg, height: mapH() + 'px' }}>
						<canvas ref={cv} tabIndex={0} class="block w-full h-full outline-none touch-none" style={{ cursor: 'grab' }}
							onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp}
							onPointerLeave={() => { setHover(null); setCursor(null); }}
							onDblClick={e => { const p = local(e); zoomAt(1.8, p.x, p.y); }}
							onKeyDown={onKey} onContextMenu={e => e.preventDefault()} />
						<Show when={!tilesDone()}>
							<div class="absolute inset-0 flex flex-col items-center justify-center gap-3 text-center p-6" style={{ background: C.bg }}>
								<RefreshCw size={26} class="animate-spin" style={{ color: P() }} />
								<span class="text-[12px] font-bold uppercase tracking-widest" style={{ color: C.sub }}>Loading map pieces…</span>
							</div>
						</Show>
						<Show when={pinMode() || reportFor() || probePick()}>
							<div class="absolute top-3 left-1/2 -translate-x-1/2 rounded-xl border px-3 py-2 flex items-center gap-2.5 shadow-2xl"
								style={{ background: 'rgba(11,15,24,.94)', 'border-color': `${probePick() ? C.danger : C.landmark}66` }}>
								<Show when={probePick()} fallback={<Pin size={14} style={{ color: C.landmark }} />}>
									<Bug size={14} style={{ color: C.danger }} />
								</Show>
								<span class="text-[11px] font-bold" style={{ color: C.text }}>
									{probePick() ? 'Probe: click the exact block' : reportFor() ? `Click where ${reportFor()} is` : 'Click the map to place your marker'}
								</span>
								<button onClick={() => { setPinMode(false); setReportFor(null); setProbePick(false); }} class="p-1 rounded" style={{ color: C.faint }}><X size={13} /></button>
							</div>
						</Show>
						<Show when={hover()}>
							{h => (
								<div class="absolute pointer-events-none rounded-lg border px-2.5 py-2 shadow-2xl max-w-[280px] z-20"
									style={{
										left: clamp(h().x + 14, 8, Math.max(8, hostSize().w - 288)) + 'px',
										top: clamp(h().y + 14, 8, Math.max(8, hostSize().h - 122)) + 'px',
										background: 'rgba(11,15,24,.95)', 'border-color': `${h().hue}66`
									}}>
									<div class="text-[12px] font-black truncate" style={{ color: h().hue }}>{h().title}</div>
									<For each={h().lines}>{l => <div class="text-[10px] font-semibold leading-snug" style={{ color: C.sub }}>{l}</div>}</For>
								</div>
							)}
						</Show>
						<div class="absolute bottom-2.5 right-2.5 flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5"
							style={{ background: 'rgba(11,15,24,.9)', 'border-color': C.border }}>
							<Navigation size={11} style={{ color: P() }} />
							<span class="text-[10px] font-mono font-bold" style={{ color: C.text }}>
								{cursor() ? `X ${cursor()!.x}  Z ${cursor()!.z}` : 'move over the map'}
							</span>
							<Show when={cursor()}>
								<span class="text-[9px] font-black uppercase tracking-wider pl-1.5 border-l" style={{ color: C.faint, 'border-color': C.border }}>{cursor()!.region}</span>
							</Show>
						</div>
						<Show when={terrAt()}>
							<div class="absolute top-2.5 left-2.5 flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5"
								style={{ background: 'rgba(11,15,24,.9)', 'border-color': `${C.online}44` }}>
								<span class="w-1.5 h-1.5 rounded-full" style={{ background: active() ? C.online : C.faint }} />
								<span class="text-[9px] font-black uppercase tracking-widest" style={{ color: C.online }}>
									{terr().length} territories · {guildCount()} guilds · {ago(terrAt())}
								</span>
							</div>
						</Show>
					</div>
					<div class="flex flex-wrap items-center gap-x-4 gap-y-1.5 px-1 text-[10px] font-semibold" style={{ color: C.faint }}>
						<span class="flex items-center gap-1.5"><span class="w-2.5 h-2.5 rounded-full" style={{ background: C.online }} /> Live</span>
						<span class="flex items-center gap-1.5"><span class="w-2.5 h-2.5 rounded-full" style={{ background: C.landmark }} /> Pinned</span>
						<span class="flex items-center gap-1.5"><span class="w-2.5 h-2.5 rounded-full border border-dashed" style={{ 'border-color': C.stale }} /> Last known</span>
						<span class="flex items-center gap-1.5"><span class="w-3 h-3 rounded-sm" style={{ background: P() }} /> Your land</span>
						<span class="ml-auto font-mono">{Object.keys(tileImg()).length} pieces · {exactCount()} live</span>
					</div>
				</div>
				{/* RAIL */}
				<div class="shrink-0 flex flex-col gap-2 min-w-0" style={{ width: side() ? '360px' : '100%' }}>
					<div class="flex gap-1 rounded-xl border p-1" style={{ 'border-color': C.soft, background: C.surface }}>
						<For each={railTabs}>{t => (
							<button onClick={() => setRailTab(t.id)}
								class="flex-1 flex items-center justify-center gap-1.5 px-2 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-wider"
								style={railTab() === t.id ? { background: P(), color: '#06101f' } : { color: C.sub }}>
								{t.icon}{t.label}
								<Show when={t.id === 'players' && onlineTotal() > 0}><span class="font-mono">({onlineTotal()})</span></Show>
								<Show when={t.id === 'wars' && myTerr().length > 0}><span class="font-mono">({myTerr().length})</span></Show>
							</button>
						)}</For>
					</div>
					<div class="rounded-2xl border p-3 flex flex-col gap-3 overflow-y-auto map-scroll"
						style={{ 'border-color': C.soft, background: C.surface, 'max-height': (mapH() + 46) + 'px' }}>
						{/* ================= PLAYERS ================= */}
						<Show when={railTab() === 'players'}>
							<div class="rounded-xl border p-3 flex flex-col gap-2.5"
								style={{ 'border-color': `${C.online}44`, background: `${C.online}0d` }}>
								<span class="text-[9px] font-black uppercase tracking-[0.18em] flex items-center gap-1.5" style={{ color: C.online }}>
									<Activity size={11} /> Presence · every world
								</span>
								<div class="flex items-baseline gap-2 flex-wrap">
									<span class="text-[22px] font-black font-mono" style={{ color: onlineTotal() > 0 ? C.text : C.faint }}>{onlineTotal()}</span>
									<span class="text-[10px] font-semibold" style={{ color: C.sub }}>online · {sameWorldCount()} on {myWorld() || 'your world'}</span>
								</div>
								<div class="grid grid-cols-2 gap-1.5 text-[9px] font-mono">
									<div class="rounded-md border px-2 py-1" style={{ 'border-color': C.soft, background: C.bg }}>
										<span style={{ color: C.faint }}>roster </span><span style={{ color: C.text }}>{ago(presenceAt())}</span>
									</div>
									<div class="rounded-md border px-2 py-1" style={{ 'border-color': C.soft, background: C.bg }}>
										<span style={{ color: C.faint }}>coords </span><span style={{ color: C.text }}>{ago(liveAt())}</span>
									</div>
								</div>
								<div class="flex gap-1">
									<button onClick={() => setAllWorlds(true)}
										class="flex-1 px-2 py-1 rounded-md border text-[9px] font-black uppercase tracking-widest"
										style={seg(allWorlds(), C.info)}>All worlds</button>
									<button onClick={() => setAllWorlds(false)}
										class="flex-1 px-2 py-1 rounded-md border text-[9px] font-black uppercase tracking-widest"
										style={seg(!allWorlds(), C.info)}>My world only</button>
								</div>
								<button onClick={manualRefresh} disabled={refreshing()}
									class="w-full flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg text-[11px] font-black uppercase tracking-widest transition-all hover:brightness-110 disabled:opacity-60 disabled:hover:brightness-100"
									style={{ background: C.action, color: '#06101f' }}>
									<RefreshCw size={14} class={refreshing() ? 'animate-spin' : ''} />
									{refreshing() ? 'Refreshing…' : 'Manual refresh'}
								</button>
								<p class="text-[10px] leading-relaxed" style={{ color: C.faint }}>
									Reads the players online BUT only if you are also online and not in a guild island! It also does this
									<strong style={{ color: C.sub }}> automatically every {POLL_MS / 1000} seconds</strong> while this map is on screen.
									This button just forces it right now.
								</p>
							</div>
							{/* ME */}
							<div class="rounded-xl border p-3 flex items-center gap-3"
								style={{ 'border-color': `${P()}66`, background: `${P()}12` }}>
								<Head name={myName() || 'You'} uuid={myMember()?.uuid || auth()?.uuid} size={40} ring={P()} />
								<button class="min-w-0 flex-1 text-left" onClick={() => { const n = myName(); if (n) focusPerson(n); }}>
									<span class="block text-[13px] font-black truncate" style={{ color: C.text }}>
										{myName() || 'You'} <span class="text-[9px] font-black uppercase tracking-widest" style={{ color: P() }}>you</span>
									</span>
									<Show when={selfCoord()} fallback={
										<span class="block text-[10px] font-mono" style={{ color: C.sub }}>
											{myMember()?.online ? `online on ${myMember()?.server} · no position yet` : 'no position yet'}
										</span>
									}>
										<span class="block text-[10px] font-mono" style={{ color: C.sub }}>
											X {Math.round(selfCoord()!.x)} · Z {Math.round(selfCoord()!.z)} · {KIND_LABEL_KIND[selfCoord()!.kind].toLowerCase()}
										</span>
									</Show>
								</button>
								<button onClick={() => { const n = myName(); if (n) { setReportFor(reportFor() === n ? null : n); setPinMode(false); } }}
									class="shrink-0 p-2 rounded-lg border transition-colors"
									style={reportFor() === myName()
										? { 'border-color': C.landmark, background: C.landmark, color: '#06101f' }
										: { 'border-color': `${C.landmark}44`, background: `${C.landmark}10`, color: C.landmark }}
									title="Pin yourself where you are">
									<Pin size={12} />
								</button>
								<button onClick={() => copyShare(myName())} disabled={!selfCoord()}
									class="shrink-0 p-2 rounded-lg border disabled:opacity-40"
									style={{ 'border-color': `${C.info}55`, background: `${C.info}12`, color: C.info }} title="Copy my position code">
									<Share2 size={12} />
								</button>
							</div>
							<Show when={liveErr()}>
								<div class="rounded-xl border p-3 flex flex-col gap-2"
									style={{ 'border-color': `${C.danger}44`, background: `${C.danger}10` }}>
									<span class="flex items-center gap-2 text-[10px] font-black uppercase tracking-widest" style={{ color: C.danger }}>
										<AlertTriangle size={12} /> Coordinate route
									</span>
									<p class="text-[11px] leading-relaxed" style={{ color: '#fecdd3' }}>{liveErr()}</p>
									<p class="text-[10px] leading-relaxed" style={{ color: C.sub }}>
										The roster above is unaffected. Pin anyone whose position you know.
									</p>
								</div>
							</Show>
							<Show when={presenceErr()}>
								<div class="rounded-lg border px-2.5 py-2 flex items-start gap-2"
									style={{ 'border-color': '#fbbf2455', background: 'rgba(245,158,11,.08)' }}>
									<AlertTriangle size={12} class="shrink-0 mt-0.5" style={{ color: '#fbbf24' }} />
									<p class="text-[10px] leading-relaxed flex-1" style={{ color: '#fde68a' }}>{presenceErr()}</p>
								</div>
							</Show>
							<Show when={!authed()}>
								<div class="rounded-xl border p-3 flex flex-col gap-2.5" style={{ 'border-color': '#fbbf2455', background: 'rgba(245,158,11,.08)' }}>
									<span class="flex items-center gap-2 text-[11px] font-black uppercase tracking-widest text-amber-300"><Lock size={13} /> Coordinates locked</span>
									<p class="text-[11px] text-amber-100/85 leading-relaxed">
										The roster and pinning work without a token. Connect one with <strong>Public Mode OFF</strong> to unlock exact positions.
									</p>
									<button onClick={() => props.setActiveTab('settings')}
										class="flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-[10px] font-black uppercase tracking-widest"
										style={{ background: P(), color: '#06101f' }}><Settings size={12} /> Open Settings &amp; Data</button>
								</div>
							</Show>
							<Show when={offMapCount() > 0}>
								<div class="rounded-lg border px-2.5 py-1.5 flex items-start gap-2" style={{ 'border-color': C.soft, background: C.bg }}>
									<Info size={11} class="shrink-0 mt-0.5" style={{ color: C.info }} />
									<p class="text-[10px] leading-snug" style={{ color: C.sub }}>
										{offMapCount()} marker{offMapCount() === 1 ? ' is' : 's are'} outside the drawn regions. Listed below, not plottable.
									</p>
								</div>
							</Show>
							<div class="relative">
								<Search size={12} class="absolute left-2.5 top-1/2 -translate-y-1/2" style={{ color: C.faint }} />
								<input type="text" placeholder="Filter everyone below…" value={playerQuery()}
									onInput={e => setPlayerQuery(e.currentTarget.value)}
									class="w-full rounded-lg pl-8 pr-2 py-1.5 text-[11px] font-bold outline-none"
									style={{ background: C.bg, border: `1px solid ${C.border}`, color: C.text }} />
							</div>
							<Section label={`Guild online · ${guildRows().length}`}
								right={<span class="text-[8px] font-black uppercase tracking-widest px-1.5 py-0.5 rounded border"
									style={{ color: C.online, 'border-color': `${C.online}44`, background: `${C.online}12` }}>
									{presenceVia() === 'snapshot' ? 'snapshot' : 'live'}</span>}>
								<Show when={guildName()} fallback={
									<p class="text-[10px] leading-relaxed" style={{ color: C.faint }}>
										No guild resolved yet. Request your guild once in the Guild tab, or connect your token so the map finds it automatically.
									</p>
								}>
									<div class="flex items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5"
										style={{ 'border-color': `${P()}44`, background: `${P()}0d` }}>
										<span class="text-[11px] font-black truncate" style={{ color: C.text }}>
											{guildPrefix() ? `[${guildPrefix()}] ` : ''}{guildName()}
										</span>
										<span class="text-[9px] font-mono shrink-0" style={{ color: C.sub }}>
											{onlineMembers().length}/{guildMeta()?.total || members().length} online
										</span>
									</div>
									<Show when={guildRows().length > 0} fallback={
										<p class="text-[10px] leading-relaxed" style={{ color: C.faint }}>Nobody from the guild matches that filter, or nobody is online.</p>
									}>
										<div class="flex flex-col gap-1">
											<For each={guildRows()}>{r => <PersonRow row={r} />}</For>
										</div>
									</Show>
								</Show>
							</Section>
							<Section label={`Friends · ${trackedFriends().length}/${MAX_FRIENDS}`}
								right={<span class="text-[8px] font-black uppercase tracking-widest px-1.5 py-0.5 rounded border"
									style={{ color: C.friends, 'border-color': `${C.friends}44`, background: `${C.friends}12` }}>live</span>}>
								<div class="flex gap-1.5">
									<input type="text" placeholder="Track a player name…" value={friendDraft()}
										onInput={e => setFriendDraft(e.currentTarget.value)}
										onKeyDown={e => { if (e.key === 'Enter') addFriend(); }}
										class="flex-1 min-w-0 rounded-lg px-2.5 py-1.5 text-[11px] font-bold outline-none"
										style={{ background: C.bg, border: `1px solid ${C.border}`, color: C.text }} />
									<button onClick={addFriend} class="shrink-0 flex items-center gap-1 px-3 rounded-lg text-[10px] font-black uppercase tracking-widest"
										style={{ background: C.friends, color: '#06101f' }}><UserPlus size={12} /> Add</button>
								</div>
								<Show when={friendRows().length > 0} fallback={
									<p class="text-[10px] leading-relaxed" style={{ color: C.faint }}>
										Add anyone outside your guild. Friends seen in the live feed are tracked automatically.
									</p>
								}>
									<div class="flex flex-col gap-1">
										<For each={friendRows()}>{r => <PersonRow row={r} onRemove={() => removeFriend(r.name)} />}</For>
									</div>
								</Show>
							</Section>
							<div class="flex flex-col gap-1.5 pt-2 border-t" style={{ 'border-color': C.soft }}>
								<button onClick={() => setShowDiag(v => !v)} class="flex items-center gap-2 text-[9px] font-black uppercase tracking-widest" style={{ color: C.faint }}>
									<Gauge size={11} /> Health &amp; request budget
									<ChevronDown size={11} class={`ml-auto transition-transform ${showDiag() ? 'rotate-180' : ''}`} />
								</button>
								<Show when={showDiag()}>
									<div class="rounded-lg border p-2.5 flex flex-col gap-1.5" style={{ 'border-color': C.soft, background: C.bg }}>
										{(() => { reqTick(); return null; })()}
										<div class="grid grid-cols-3 gap-1.5 text-[9px] font-mono">
											<For each={[['map', 'MAP'], ['player', 'PLAYER'], ['guild', 'GUILD']] as [string, string][]}>{([k, l]) => (
												<div class="rounded-md border px-1.5 py-1 text-center" style={{ 'border-color': C.soft }}>
													<div style={{ color: C.faint }}>{l}</div>
													<div class="font-black" style={{ color: budgetLeft(k) > 8 ? C.online : '#fbbf24' }}>{budgetLeft(k)}</div>
												</div>
											)}</For>
										</div>
										<span class="text-[9px] font-mono" style={{ color: C.faint }}>
											calls left this minute · token {authed() ? 'connected' : 'none'} · {active() ? `auto every ${POLL_MS / 1000}s` : 'paused'}
										</span>
										<span class="text-[9px] font-mono break-all" style={{ color: C.faint }}>
											{liveDiag()?.route || '/v3/map/locations/player'} · HTTP {liveDiag()?.status ?? '—'} · {ago(liveDiag()?.at)}
										</span>
										<button onClick={copyDiagnostics}
											class="flex items-center justify-center gap-1.5 px-2 py-1.5 rounded-lg text-[9px] font-black uppercase tracking-widest"
											style={{ background: C.info, color: '#06101f' }}>
											<Show when={diagCopied()} fallback={<Copy size={11} />}><Check size={11} /></Show>
											{diagCopied() ? 'Copied' : 'Copy report'}
										</button>
									</div>
								</Show>
							</div>
						</Show>
						{/* ================= LAYERS ================= */}
						<Show when={railTab() === 'layers'}>
							<Section label="Regions · one layer">
								<div class="flex flex-col gap-1.5">
									<For each={REGIONS}>{r => (
										<button onClick={() => setRegionOn(v => ({ ...v, [r.id]: !v[r.id] }))}
											class="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg border text-left transition-colors"
											style={regionOn()[r.id]
												? { 'border-color': `${r.hue}77`, background: `${r.hue}18`, color: '#fff' }
												: { 'border-color': C.soft, background: C.bg, color: C.sub }}>
											<span class="w-2.5 h-2.5 rounded-sm shrink-0" style={{ background: r.hue }} />
											<span class="min-w-0 flex-1">
												<span class="block text-[11px] font-bold truncate">{r.label}</span>
												<span class="block text-[8px] font-mono truncate" style={{ color: C.faint }}>{loadedCount(r)}/{r.tiles.length} pieces · {r.note}</span>
											</span>
											<span class="shrink-0">{regionOn()[r.id] ? <Eye size={13} /> : <EyeOff size={13} />}</span>
										</button>
									)}</For>
								</div>
							</Section>
							<Section label="Overlays">
								<div class="flex flex-col gap-1.5">
									<Toggle on={showTerr()} set={setShowTerr} label={`Territories (${terr().length})`} icon={<Flag size={13} />} />
									<Toggle on={showLive()} set={setShowLive} label={`Players (${plottedCount()})`} icon={<Users size={13} />} hue={C.online} />
									<Toggle on={showStale()} set={setShowStale} label="Pinned & last-known" icon={<History size={13} />} hue={C.stale} />
									<Toggle on={allWorlds()} set={setAllWorlds} label="Show every world" icon={<Globe size={13} />} hue={C.info}
										hint="Off = only players on your current world. On = everyone online, same world first." />
									<Toggle on={showEvents()} set={setShowEvents} label={`World events (${activeEvents().length})`} icon={<Swords size={13} />} hue={C.danger} />
									<Toggle on={showPins()} set={setShowPins} label={`My markers (${pins().length})`} icon={<MapPin size={13} />} hue={C.landmark} />
									<Toggle on={showGrid()} set={setShowGrid} label="Coordinate grid" icon={<Grid3x3 size={13} />} hue={C.info} />
									<Toggle on={regionFrames()} set={setRegionFrames} label="Region frames" icon={<Compass size={13} />} />
									<Toggle on={labels()} set={setLabels} label="POI names when zoomed" icon={<Info size={13} />} />
									<Toggle on={showNames()} set={setShowNames} label="Territory names" icon={<Layers size={13} />} />
									<Toggle on={glowOn()} set={setGlowOn} label="Pulse our territories" icon={<Sparkles size={13} />} disabled={!myTerr().length} />
									<Toggle on={crisp()} set={setCrisp} label="Crisp pixels when zoomed" icon={<Sliders size={13} />} />
								</div>
							</Section>
							<Section label="Point-of-interest filters">
								<div class="flex flex-col gap-1.5">
									<For each={FILTER_ORDER}>{k => (
										<Toggle on={poiOn()[k]} set={v => setPoiOn(o => ({ ...o, [k]: v }))}
											label={`${KIND_LABEL[k]}${kindCounts()[k] ? ` (${kindCounts()[k]})` : ''}`}
											icon={<KindIcon kind={k} />} hue={KIND_HUE[k]} hint={KIND_HINT[k]} />
									)}</For>
								</div>
							</Section>
							<Section label="Rendering">
								<div class="flex flex-col gap-2">
									<Slider label="Zoom" value={Math.round(scale() * 100)} min={2} max={600} suffix="%" set={v => zoomAt((v / 100) / scale())} />
									<Slider label="Fill" value={opacity()} min={0} max={90} suffix="%" set={setOpacity} />
									<Slider label="Head size" value={pinSize()} min={8} max={22} set={setPinSize} />
									<Slider label="Icon size" value={iconSize()} min={8} max={30} set={setIconSize} />
									<Toggle on={pollOn()} set={setPollOn} label={`Auto-refresh (${POLL_MS / 1000}s)`} icon={<Activity size={13} />} hue={C.online}
										hint="Off = the map never requests anything on a timer. Manual refresh still works." />
								</div>
								<div class="grid grid-cols-2 gap-1.5">
									<button onClick={fitView} class="flex items-center justify-center gap-1.5 px-2 py-2 rounded-lg border text-[10px] font-black uppercase tracking-widest"
										style={{ 'border-color': C.border, background: C.bg, color: C.sub }}><Maximize2 size={12} /> Fit</button>
									<button onClick={() => {
										setRegionOn(Object.fromEntries(REGIONS.map(r => [r.id, r.on])));
										setShowTerr(true); setShowLive(true); setShowStale(true); setAllWorlds(true);
										setShowEvents(true); setShowPins(true);
										setPoiOn({ npc: false, quest: true, miniquest: true, gathering: false, cave: true, dungeon: true, lootrun: true, landmark: false });
										setShowGrid(false); setLabels(false); setShowNames(true); setRegionFrames(true);
										setOpacity(30); setPinSize(13); setIconSize(15); setGlowOn(true);
										requestAnimationFrame(fitView);
									}} class="flex items-center justify-center gap-1.5 px-2 py-2 rounded-lg border text-[10px] font-black uppercase tracking-widest"
										style={{ 'border-color': C.border, background: C.bg, color: C.sub }}><RefreshCw size={12} /> Reset</button>
								</div>
							</Section>
							<div class="flex flex-col gap-2 pt-3 border-t" style={{ 'border-color': C.soft }}>
								<span class="text-[9px] font-black uppercase tracking-[0.18em] flex items-center gap-1.5" style={{ color: C.landmark }}>
									<Plus size={11} /> Create a marker
								</span>
								<div class="flex gap-1.5">
									<input type="number" placeholder="X" value={draft().x}
										onInput={e => setDraft(d => ({ ...d, x: Number(e.currentTarget.value) }))}
										class="flex-1 min-w-0 rounded-lg px-2 py-1.5 text-[11px] font-mono font-bold outline-none"
										style={{ background: C.bg, border: `1px solid ${C.border}`, color: C.text }} />
									<input type="number" placeholder="Z" value={draft().z}
										onInput={e => setDraft(d => ({ ...d, z: Number(e.currentTarget.value) }))}
										class="flex-1 min-w-0 rounded-lg px-2 py-1.5 text-[11px] font-mono font-bold outline-none"
										style={{ background: C.bg, border: `1px solid ${C.border}`, color: C.text }} />
									<button onClick={() => { setPinMode(true); setReportFor(null); showToast('Click the map to pick the spot.', 'info'); }}
										class="shrink-0 px-2.5 rounded-lg border" style={{ 'border-color': `${C.landmark}55`, background: `${C.landmark}12`, color: C.landmark }}
										title="Pick the spot on the map"><Target size={13} /></button>
								</div>
								<input type="text" placeholder="Marker name" value={draft().name}
									onInput={e => setDraft(d => ({ ...d, name: e.currentTarget.value }))}
									class="w-full rounded-lg px-2 py-1.5 text-[11px] font-bold outline-none"
									style={{ background: C.bg, border: `1px solid ${C.border}`, color: C.text }} />
								<input type="text" placeholder="Note (optional)" value={draft().note}
									onInput={e => setDraft(d => ({ ...d, note: e.currentTarget.value }))}
									class="w-full rounded-lg px-2 py-1.5 text-[11px] outline-none"
									style={{ background: C.bg, border: `1px solid ${C.border}`, color: C.text }} />
								<div class="flex items-center gap-2">
									<span class="text-[9px] font-black uppercase tracking-widest shrink-0 flex items-center gap-1" style={{ color: C.faint }}>
										<Palette size={10} /> Colour
									</span>
									<div class="flex gap-1 flex-wrap">
										<For each={PIN_COLORS}>{c => (
											<button onClick={() => setDraft(d => ({ ...d, color: c }))}
												class="w-5 h-5 rounded-md border-2 transition-transform hover:scale-110"
												style={{ background: c, 'border-color': draft().color === c ? '#ffffff' : 'transparent' }} />
										)}</For>
									</div>
								</div>
								<button onClick={() => setIconPicker(v => !v)}
									class="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg border text-left"
									style={{ 'border-color': C.border, background: C.bg }}>
									<img src={iconUrl(draft().icon)} class="w-5 h-5 object-contain shrink-0" style={{ 'image-rendering': 'pixelated' }}
										onError={e => (e.currentTarget.style.visibility = 'hidden')} />
									<span class="flex-1 text-[11px] font-bold truncate" style={{ color: C.text }}>{draft().icon.replace(/_/g, ' ')}</span>
									<span class="text-[9px] font-black uppercase tracking-widest" style={{ color: C.faint }}>{iconPicker() ? 'Close' : `Change (${ICON_FILES.length})`}</span>
								</button>
								<Show when={iconPicker()}>
									<div class="grid grid-cols-8 gap-1 max-h-[190px] overflow-y-auto map-scroll pr-1 rounded-lg border p-1.5"
										style={{ 'border-color': C.soft, background: C.bg }}>
										<For each={ICON_FILES}>{n => (
											<IconTile name={n} on={draft().icon === n} pick={() => { setDraft(d => ({ ...d, icon: n })); setIconPicker(false); }} />
										)}</For>
									</div>
								</Show>
								<button onClick={savePin} class="w-full flex items-center justify-center gap-1.5 px-2 py-2 rounded-lg text-[10px] font-black uppercase tracking-widest"
									style={{ background: C.landmark, color: '#06101f' }}><Check size={12} /> Save marker</button>
							</div>
							<Show when={pins().length > 0}>
								<Section label={`Saved markers (${pins().length})`}>
									<div class="flex flex-col gap-1">
										<For each={pins()}>{p => (
											<div class="flex items-center gap-2 rounded-lg border px-2 py-1.5"
												style={{ 'border-color': selectedPin() === p.id ? (p.color || C.landmark) : C.soft, background: C.bg }}>
												<img src={iconUrl(p.icon || 'waypoint')} class="w-5 h-5 object-contain shrink-0" style={{ 'image-rendering': 'pixelated' }}
													onError={e => (e.currentTarget.style.visibility = 'hidden')} />
												<button onClick={() => { setSelectedPin(p.id); centerOn(p.x, p.z, 2); }} class="min-w-0 flex-1 text-left">
													<span class="block text-[11px] font-bold truncate" style={{ color: C.text }}>{p.name}</span>
													<span class="block text-[9px] font-mono truncate" style={{ color: C.faint }}>X {p.x} · Z {p.z}</span>
												</button>
												<button onClick={() => editPin(p)} class="shrink-0 p-1 rounded" style={{ color: C.faint }} title="Edit"><Sliders size={12} /></button>
												<button onClick={() => removePin(p.id)} class="shrink-0 p-1 rounded" style={{ color: C.danger }} title="Delete"><Trash2 size={12} /></button>
											</div>
										)}</For>
									</div>
								</Section>
							</Show>
						</Show>
						{/* ================= WARS ================= */}
						<Show when={railTab() === 'wars'}>
							<div class="grid grid-cols-3 gap-1.5">
								<div class="rounded-lg border p-2" style={{ 'border-color': `${P()}44`, background: `${P()}10` }}>
									<div class="text-[17px] font-black font-mono" style={{ color: P() }}>{myTerr().length}</div>
									<div class="text-[8px] font-black uppercase tracking-widest" style={{ color: C.faint }}>Ours</div>
								</div>
								<div class="rounded-lg border p-2" style={{ 'border-color': C.soft, background: C.bg }}>
									<div class="text-[17px] font-black font-mono" style={{ color: C.text }}>{terr().length}</div>
									<div class="text-[8px] font-black uppercase tracking-widest" style={{ color: C.faint }}>Total</div>
								</div>
								<div class="rounded-lg border p-2" style={{ 'border-color': C.soft, background: C.bg }}>
									<div class="text-[17px] font-black font-mono" style={{ color: C.text }}>{guildCount()}</div>
									<div class="text-[8px] font-black uppercase tracking-widest" style={{ color: C.faint }}>Guilds</div>
								</div>
							</div>
							<Show when={guildName()}>
								<div class="flex items-center justify-between gap-2 rounded-lg border px-2.5 py-2"
									style={{ 'border-color': `${P()}44`, background: `${P()}0d` }}>
									<span class="text-[11px] font-black truncate" style={{ color: C.text }}>{guildPrefix() ? `[${guildPrefix()}] ` : ''}{guildName()}</span>
									<button onClick={() => { const t = myTerr()[0]; if (t) { setSelectedTerr(t.name); centerOn((t.x1 + t.x2) / 2, (t.z1 + t.z2) / 2, 1.4); } }}
										disabled={!myTerr().length}
										class="shrink-0 px-2 py-1 rounded-md text-[9px] font-black uppercase tracking-widest disabled:opacity-40"
										style={{ background: P(), color: '#06101f' }}>Jump</button>
								</div>
							</Show>
							<div class="flex flex-col gap-1.5">
								<Toggle on={ownOnly()} set={setOwnOnly} label="Only my guild's land" icon={<Shield size={13} />} disabled={!guildName()} />
								<Toggle on={showTerr()} set={setShowTerr} label="Show territories on map" icon={<Flag size={13} />} />
								<Toggle on={glowOn()} set={setGlowOn} label="Pulse our territories" icon={<Sparkles size={13} />} disabled={!myTerr().length} />
							</div>
							<div class="relative">
								<Search size={12} class="absolute left-2.5 top-1/2 -translate-y-1/2" style={{ color: C.faint }} />
								<input type="text" placeholder="Search territory or guild…" value={warQuery()}
									onInput={e => setWarQuery(e.currentTarget.value)}
									class="w-full rounded-lg pl-8 pr-2 py-1.5 text-[11px] font-bold outline-none"
									style={{ background: C.bg, border: `1px solid ${C.border}`, color: C.text }} />
							</div>
							<div class="flex flex-wrap gap-1">
								<span class="text-[9px] font-black uppercase tracking-widest self-center mr-0.5" style={{ color: C.faint }}>Sort</span>
								<For each={[['name', 'Name'], ['guild', 'Guild'], ['held', 'Held'], ['defences', 'Defence']] as [WarSort, string][]}>{([k, l]) => (
									<button onClick={() => setWarSort(k)} class="px-2 py-1 rounded-md border text-[9px] font-black uppercase tracking-widest" style={seg(warSort() === k)}>{l}</button>
								)}</For>
							</div>
							<Show when={warDetail()}>
								{d => (
									<div class="rounded-xl border p-3 flex flex-col gap-2"
										style={{ 'border-color': `${d().guild.toLowerCase() === guildName().toLowerCase() ? P() : hueFor(d().guild)}66`, background: C.bg }}>
										<div class="flex items-start justify-between gap-2">
											<div class="min-w-0">
												<span class="text-[12px] font-black block truncate" style={{ color: C.text }}>{d().name}{d().hq ? ' ★' : ''}</span>
												<span class="text-[9px] font-black uppercase tracking-wider" style={{ color: hueFor(d().guild) }}>[{d().prefix}] {d().guild || 'Unclaimed'}</span>
											</div>
											<button onClick={() => setSelectedTerr(null)} class="shrink-0 p-1 rounded" style={{ color: C.faint }}><X size={13} /></button>
										</div>
										<div class="flex flex-wrap gap-1.5 text-[9px] font-black uppercase tracking-wider">
											<span class="px-1.5 py-0.5 rounded border" style={{ color: C.sub, 'border-color': C.soft }}>Treasury {d().treasury || '?'}</span>
											<span class="px-1.5 py-0.5 rounded border" style={{ color: C.info, 'border-color': `${C.info}44` }}>Defence {d().defences || '?'}</span>
											<Show when={d().acquired}>
												<span class="px-1.5 py-0.5 rounded border flex items-center gap-1" style={{ color: C.faint, 'border-color': C.soft }}><Timer size={9} /> {ago(d().acquired)}</span>
											</Show>
										</div>
										<span class="text-[9px] font-mono" style={{ color: C.faint }}>X {d().x1}…{d().x2} · Z {d().z1}…{d().z2}</span>
										<Show when={d().resources.length > 0}>
											<div class="flex flex-col gap-1">
												<For each={d().resources}>{r => {
													const pct = () => r.limit > 0 ? clamp((r.stored / r.limit) * 100, 0, 100) : 0;
													return (
														<div class="flex items-center gap-2">
															<span class="text-[8px] font-black uppercase tracking-wider w-14 shrink-0" style={{ color: C.faint }}>{r.type}</span>
															<div class="flex-1 h-1.5 rounded-full overflow-hidden" style={{ background: C.soft }}>
																<div class="h-full rounded-full" style={{ width: `${pct()}%`, background: P() }} />
															</div>
															<span class="text-[8px] font-mono shrink-0 w-16 text-right" style={{ color: C.sub }}>{fmtNum(r.stored)}</span>
														</div>
													);
												}}</For>
											</div>
										</Show>
										<Show when={d().links.length > 0}>
											<div class="flex flex-wrap gap-1">
												<For each={d().links}>{l => (
													<button onClick={() => { setSelectedTerr(l); const t = terr().find(x => x.name === l); if (t) centerOn((t.x1 + t.x2) / 2, (t.z1 + t.z2) / 2, 1.4); }}
														class="text-[8px] font-bold px-1.5 py-0.5 rounded border"
														style={{ color: C.sub, 'border-color': C.soft, background: C.surface }}>{l}</button>
												)}</For>
											</div>
										</Show>
										<button onClick={() => centerOn((d().x1 + d().x2) / 2, (d().z1 + d().z2) / 2, 1.6)}
											class="w-full flex items-center justify-center gap-1.5 px-2 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-widest"
											style={{ background: P(), color: '#06101f' }}><Locate size={12} /> Centre on map</button>
									</div>
								)}
							</Show>
							<Show when={terrErr()}>
								<div class="rounded-lg border p-2.5 flex items-start gap-2" style={{ 'border-color': `${C.danger}44`, background: `${C.danger}10` }}>
									<AlertTriangle size={12} class="shrink-0 mt-0.5" style={{ color: C.danger }} />
									<p class="text-[10px] leading-relaxed" style={{ color: '#fecdd3' }}>{terrErr()}</p>
								</div>
							</Show>
							<span class="text-[9px] font-black uppercase tracking-[0.18em]" style={{ color: C.faint }}>{warList().length} territories · {ago(terrAt())}</span>
							<div class="flex flex-col gap-1">
								<For each={warList().slice(0, 400)}>{t => {
									const isMine = !!guildName() && t.guild.toLowerCase() === guildName().toLowerCase();
									return (
										<button onClick={() => { setSelectedTerr(t.name); centerOn((t.x1 + t.x2) / 2, (t.z1 + t.z2) / 2, 1.6); }}
											class="w-full flex items-center gap-2 rounded-lg border px-2 py-1.5 text-left"
											style={{ 'border-color': selectedTerr() === t.name ? '#ffffff55' : isMine ? `${P()}66` : C.soft, background: isMine ? `${P()}0d` : C.bg }}>
											<span class="w-2 h-2 rounded-sm shrink-0" style={{ background: isMine ? P() : hueFor(t.guild) }} />
											<span class="min-w-0 flex-1">
												<span class="block text-[11px] font-bold truncate" style={{ color: C.text }}>{t.name}{t.hq ? ' ★' : ''}</span>
												<span class="block text-[8px] font-black uppercase tracking-wider truncate" style={{ color: C.faint }}>[{t.prefix}] {t.guild || 'Unclaimed'}</span>
											</span>
											<span class="shrink-0 text-[8px] font-black uppercase" style={{ color: C.sub }}>{t.defences || ''}</span>
											<ChevronRight size={12} style={{ color: C.faint }} class="shrink-0" />
										</button>
									);
								}}</For>
							</div>
						</Show>
					</div>
				</div>
			</div>
			{/* HIDDEN GEOMETRY PROBE - Ctrl+Alt+P */}
			<Show when={probeOn()}>
				<div class="fixed bottom-4 left-4 z-[400] w-[340px] rounded-2xl border p-3 flex flex-col gap-2 shadow-2xl"
					style={{ background: 'rgba(11,15,24,.97)', 'border-color': `${C.danger}66` }}>
					<div class="flex items-center justify-between">
						<span class="flex items-center gap-2 text-[11px] font-black uppercase tracking-widest" style={{ color: C.danger }}>
							<Bug size={13} /> Geometry probe
						</span>
						<button onClick={() => { setProbeOn(false); setProbePick(false); }} style={{ color: C.faint }}><X size={14} /></button>
					</div>
					<p class="text-[10px] leading-relaxed" style={{ color: C.sub }}>
						Click a block, type its real in-game X / Z, then copy the report.
					</p>
					<div class="flex gap-1.5">
						<button onClick={() => setProbePick(v => !v)}
							class="flex-1 px-2 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-widest"
							style={probePick() ? { background: C.danger, color: '#06101f' } : { background: C.bg, color: C.sub, border: `1px solid ${C.border}` }}>
							{probePick() ? 'Click the map…' : 'Pick a block'}
						</button>
						<button onClick={() => setSamples([])} class="px-2 py-1.5 rounded-lg border text-[10px] font-bold"
							style={{ 'border-color': C.border, background: C.bg, color: C.sub }}>Clear</button>
					</div>
					<div class="flex flex-col gap-1.5 max-h-[220px] overflow-y-auto map-scroll pr-1">
						<For each={samples()}>{(s, i) => (
							<div class="rounded-lg border p-2 flex flex-col gap-1" style={{ 'border-color': C.soft, background: C.bg }}>
								<span class="text-[9px] font-mono" style={{ color: C.faint }}>#{i() + 1} {s.region || 'outside'} · px {s.pixel[0]},{s.pixel[1]}</span>
								<span class="text-[9px] font-mono" style={{ color: C.sub }}>reads X {s.computed[0]} Z {s.computed[1]}</span>
								<div class="flex gap-1">
									<input type="number" placeholder="true X"
										onInput={e => setSamples(list => list.map(x => x.key === s.key ? { ...x, truth: [Number(e.currentTarget.value), x.truth?.[1] ?? 0] } : x))}
										class="flex-1 min-w-0 rounded px-1.5 py-1 text-[10px] font-mono outline-none"
										style={{ background: C.surface, border: `1px solid ${C.border}`, color: C.text }} />
									<input type="number" placeholder="true Z"
										onInput={e => setSamples(list => list.map(x => x.key === s.key ? { ...x, truth: [x.truth?.[0] ?? 0, Number(e.currentTarget.value)] } : x))}
										class="flex-1 min-w-0 rounded px-1.5 py-1 text-[10px] font-mono outline-none"
										style={{ background: C.surface, border: `1px solid ${C.border}`, color: C.text }} />
								</div>
							</div>
						)}</For>
					</div>
					<button onClick={copyProbe} disabled={samples().length === 0}
						class="w-full flex items-center justify-center gap-1.5 px-2 py-2 rounded-lg text-[10px] font-black uppercase tracking-widest disabled:opacity-40"
						style={{ background: C.danger, color: '#06101f' }}>
						<Show when={probeCopied()} fallback={<Copy size={12} />}><Check size={12} /></Show>
						{probeCopied() ? 'Copied' : 'Copy report'}
					</button>
				</div>
			</Show>
			<div class="flex items-center justify-center gap-2 pt-1 text-[9px] font-black uppercase tracking-[0.28em]" style={{ color: '#3a4356' }}>
				<Crown size={11} /> Official Wynncraft API v3 · manual refresh · pin · share
			</div>
		</div>
	);
}