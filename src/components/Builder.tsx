import { createSignal, createMemo, createEffect, Show, For, on, onMount, onCleanup, type JSX } from 'solid-js';
import { unwrap } from 'solid-js/store';
import { Search, X, Save, Download, Upload, RotateCcw, AlertTriangle, CheckCircle, ExternalLink, Sparkles, Sliders, ToggleRight, RefreshCw, Zap, Info, BookOpen, Unlink, ShieldAlert, Trash2, ArrowUpCircle, ChevronUp, ChevronDown } from 'lucide-solid';
import { globalState, setGlobalState } from '../store/itemStore';
import WynncraftCard from './WynncraftCard';
import AbilityTree from './AbilityTree';
import PowderGuide from './PowderGuide';
import { getStatSuffix } from './Catalogue';
import { computeCraft } from '../engine/wbCraftEngine';
import { encodeCraftUrl } from '../engine/wynnbuilderEncoding';
import { idLabel, majorLabel, formatWynnHtml } from '../engine/wynnText';
import { specialsFromPowders, SLOT_LABEL } from '../engine/powderData';
import { engineItems, engineDbReady, resolveEngineItemName, loadEngineItems } from '../engine/wbDatabase';
import {
	initEngine, requestInput, setTree, clearTree, snapshot, engineStatus, engineError, engineNotice,
	engineVersion, engineHealth, engineDiag, recoverEngine, restartWithInput,
	currentHash, importBuildLink, importUpdatedLink, convertGearOnly, forceFreshFrame, getTreeIds,
	sliders, setSlider, subscribeEngine, treeInfo, boosts, toggleBoost, emptyInput,
	type EngineInput, type OutdatedInfo, type ImportedBuild
} from '../engine/wbEngine';

export const [playerLevel, setPlayerLevel] = createSignal(121);
export const [powders, setPowders] = createSignal<Record<string, string[]>>({ helmet: [], chestplate: [], leggings: [], boots: [], weapon: [] });

const EQ = ['helmet', 'chestplate', 'leggings', 'boots', 'ring1', 'ring2', 'bracelet', 'necklace', 'weapon'];
const POW = ['helmet', 'chestplate', 'leggings', 'boots', 'weapon'];
const OUR_TOMES = ['weaponTome1', 'weaponTome2', 'armorTome1', 'armorTome2', 'armorTome3', 'armorTome4', 'marathonTome1', 'marathonTome2', 'mysticismTome1', 'mysticismTome2', 'expertiseTome1', 'expertiseTome2', 'guildTome', 'lootrunTome'];
const TOME_LABEL: Record<string, string> = {
	weaponTome1: 'Weapon Tome I', weaponTome2: 'Weapon Tome II',
	armorTome1: 'Armour Tome I', armorTome2: 'Armour Tome II', armorTome3: 'Armour Tome III', armorTome4: 'Armour Tome IV',
	marathonTome1: 'Marathon Tome I', marathonTome2: 'Marathon Tome II',
	mysticismTome1: 'Mysticism Tome I', mysticismTome2: 'Mysticism Tome II',
	expertiseTome1: 'Expertise Tome I', expertiseTome2: 'Expertise Tome II',
	guildTome: 'Guild Tome', lootrunTome: 'Lootrun Tome'
};
const TOME_KEYWORDS: Record<string, string[]> = {
	weaponTome: ['weapontome'], armorTome: ['armourtome', 'armortome'], guildTome: ['guildtome'],
	lootrunTome: ['lootruntome'], marathonTome: ['marathontome', 'gatherxptome'],
	mysticismTome: ['mysticismtome', 'dungeonxptome'], expertiseTome: ['expertisetome', 'mobxptome']
};
const TOME_TO_WB = [0, 1, 2, 3, 4, 5, 8, 9, 10, 11, 12, 13, 6, 7];
const CLASS_MAP: Record<string, string> = { bow: 'Archer', spear: 'Warrior', wand: 'Mage', dagger: 'Assassin', relik: 'Shaman' };
const SLOT_SUB: Record<string, string> = {
	helmet: 'helmet', chestplate: 'chestplate', leggings: 'leggings', boots: 'boots',
	ring1: 'ring', ring2: 'ring', bracelet: 'bracelet', necklace: 'necklace', weapon: 'bow'
};
const SP_KEYS = ['str', 'dex', 'int', 'def', 'agi'] as const;
type SpKey = typeof SP_KEYS[number];
const ZERO_SP = (): Record<SpKey, number> => ({ str: 0, dex: 0, int: 0, def: 0, agi: 0 });
const Z5 = () => [0, 0, 0, 0, 0];
const REVERSED_STATS = new Set([
	'1stSpellCost', '2ndSpellCost', '3rdSpellCost', '4thSpellCost',
	'raw1stSpellCost', 'raw2ndSpellCost', 'raw3rdSpellCost', 'raw4thSpellCost',
	'spPct1', 'spPct2', 'spPct3', 'spPct4', 'spRaw1', 'spRaw2', 'spRaw3', 'spRaw4',
	'sprintRegenCost', 'rawSprintRegenCost'
]);
const statColor = (key: string, value: number): string => {
	if (!value) return '#e2e8f0';
	const good = REVERSED_STATS.has(key) ? value < 0 : value > 0;
	return good ? '#55ff55' : '#ff5555';
};
const labelFor = (key: string): string => {
	const raw = idLabel(key);
	return getStatSuffix(key) === '%' ? raw.replace(/\s%$/, '') : raw;
};
const labelSize = (label: string): number =>
	label.length > 28 ? 10 : label.length > 22 ? 11 : label.length > 16 ? 12 : 13;
const BOOST_COLOR: Record<string, string> = {
	'radiance-boost': '#55ff55', 'divinehonor-boost': '#55ff55', 'shine-boost': '#55ff55',
	'warscream-boost': '#ffff55', 'emboldeningcry-boost': '#ffff55',
	'totem-boost': '#ff5555', 'fortitude-boost': '#ff5555', 'chantfanatic-boost': '#ff5555',
	'chantlunatic-boost': '#ff55ff', 'hauntinglunatic-boost': '#ff55ff',
	'hauntingfanatic-boost': '#ff55ff', 'eldritchcall-boost': '#ff55ff',
	'judgement-boost': '#55ffff', 'weathering-boost': '#55ffff', 'acidrain-boost': '#55ffff'
};
const SHORT_TO_LONG: Record<string, string> = {
	str: 'rawStrength', dex: 'rawDexterity', int: 'rawIntelligence', def: 'rawDefence', agi: 'rawAgility',
	hpBonus: 'rawHealth', hprRaw: 'healthRegenRaw', hprPct: 'healthRegen', mr: 'manaRegen', ms: 'manaSteal', ls: 'lifeSteal',
	spd: 'walkSpeed', sprint: 'sprint', sprintReg: 'sprintRegen', jh: 'jumpHeight', poison: 'poison',
	mdPct: 'mainAttackDamage', sdPct: 'spellDamage', mdRaw: 'rawMainAttackDamage', sdRaw: 'rawSpellDamage',
	damPct: 'damage', damRaw: 'rawDamage', rDamPct: 'elementalDamage', rDamRaw: 'rawElementalDamage',
	eDamPct: 'earthDamage', tDamPct: 'thunderDamage', wDamPct: 'waterDamage', fDamPct: 'fireDamage', aDamPct: 'airDamage',
	eDefPct: 'earthDefence', tDefPct: 'thunderDefence', wDefPct: 'waterDefence', fDefPct: 'fireDefence', aDefPct: 'airDefence',
	rDefPct: 'elementalDefence', xpb: 'combatExperience', lb: 'lootBonus', lq: 'lootQuality', eSteal: 'stealing',
	expd: 'exploding', ref: 'reflection', thorns: 'thorns', healPct: 'healingEfficiency',
	spPct1: '1stSpellCost', spPct2: '2ndSpellCost', spPct3: '3rdSpellCost', spPct4: '4thSpellCost',
	spRaw1: 'raw1stSpellCost', spRaw2: 'raw2ndSpellCost', spRaw3: 'raw3rdSpellCost', spRaw4: 'raw4thSpellCost',
	atkTier: 'rawAttackSpeed', weakenEnemy: 'weakenEnemy', slowEnemy: 'slowEnemy',
	mainAttackRange: 'mainAttackRange', critDamPct: 'criticalDamageBonus', maxMana: 'maxMana'
};
const HIDE = new Set(['hp', 'agiDef', 'classDef', 'damMobs', 'defMobs', 'poisonPct', 'atkSpd', 'maxMana']);
const EMPTY_BUILD = () => {
	const b: Record<string, any> = {};
	[...EQ, ...OUR_TOMES].forEach(s => b[s] = null);
	return b;
};
const EMPTY_ASPECTS = (): [string, number][] => [['', 0], ['', 0], ['', 0], ['', 0], ['', 0]];

let desiredTreeIds: number[] = [];
const [pendingTree, setPendingTree] = createSignal<number[] | null>(null);
const [activeTab, setActiveTab] = createSignal<'tomes' | 'tree' | 'aspects'>('tree');
const [hoveredNode, setHoveredNode] = createSignal<any>(null);
const [flash, setFlash] = createSignal('');
const [importing, setImporting] = createSignal(false);
const [showDiag, setShowDiag] = createSignal(false);
const [treeResetKey, setTreeResetKey] = createSignal(0);
const [loadedBuildId, setLoadedBuildId] = createSignal<string | null>(null);
const [loadedBuildName, setLoadedBuildName] = createSignal('');
const [loadedBuildVersion, setLoadedBuildVersion] = createSignal<string | null>(null);
const [linkGate, setLinkGate] = createSignal<{ hash: string; info: OutdatedInfo | null; unreadable: boolean } | null>(null);
const [gateBusy, setGateBusy] = createSignal<'idle' | 'update' | 'reset'>('idle');
const [gearOnlyActive, setGearOnlyActive] = createSignal(false);
const [stripping, setStripping] = createSignal(false);
const [spBaseline, setSpBaseline] = createSignal<number[]>(Z5());
const [spBaseAssign, setSpBaseAssign] = createSignal<number[]>(Z5());
const [extraSp, setExtraSp] = createSignal<Record<SpKey, number>>(ZERO_SP());
const [baselineReady, setBaselineReady] = createSignal(false);
const [baselineLocked, setBaselineLocked] = createSignal(false);
let driveAtChange = -1;
let pendingExtra: Record<SpKey, number> | null = null;
const markSpDirty = () => {
	driveAtChange = engineDiag().drives;
	setBaselineReady(false);
	setBaselineLocked(false);
	setExtraSp(ZERO_SP());
};
const say = (m: string) => { setFlash(m); setTimeout(() => setFlash(''), 3800); };
const cleanHash = (h: any) => String(h || '').replace(/^CR-/, '').trim();
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

// Engine-exact name for any stored item (crafted -> CR-hash).
const engineNameOfItem = (it: any): string | null => {
	if (!it) return null;
	const h = cleanHash(it.wbCraftHash);
	if (h) return 'CR-' + h;
	const raw = it.displayName || it.name || null;
	if (!raw) return null;
	const resolved = resolveEngineItemName(raw);
	if (resolved) return resolved;
	return engineDbReady() ? null : raw;
};

// ---------------------------------------------------------------------------
// CHANGE HISTORY - Ctrl+Z / Ctrl+Shift+Z / Ctrl+Y + mouse back / forward.
// Hoisted so it survives tab switches, exactly like the build itself.
// ---------------------------------------------------------------------------
interface BuildSnap {
	build: Record<string, any>;
	powders: Record<string, string[]>;
	level: number;
	aspects: [string, number][];
	tree: number[];
	sp: Record<SpKey, number>;
	label: string;
}
const deepClone = <T,>(v: T): T => JSON.parse(JSON.stringify(v));
const [undoDepth, setUndoDepth] = createSignal(0);
const [redoDepth, setRedoDepth] = createSignal(0);
const [undoLabel, setUndoLabel] = createSignal('');
const [redoLabel, setRedoLabel] = createSignal('');
let pastSnaps: BuildSnap[] = [];
let futureSnaps: BuildSnap[] = [];
let presentSnap: BuildSnap | null = null;
let histSuppressUntil = 0;
let histLastKey = '';
let histLastAt = 0;
let histRestoreSp: Record<SpKey, number> | null = null;
const takeSnap = (label: string): BuildSnap => ({
	build: deepClone(unwrap(globalState.activeBuild)),
	powders: deepClone(powders()),
	level: playerLevel(),
	aspects: deepClone(unwrap(globalState.activeAspects)) as [string, number][],
	tree: [...desiredTreeIds],
	sp: { ...extraSp() },
	label
});
const syncHistoryUi = () => {
	setUndoDepth(pastSnaps.length);
	setRedoDepth(futureSnaps.length);
	setUndoLabel(presentSnap?.label || '');
	setRedoLabel(futureSnaps.length ? futureSnaps[futureSnaps.length - 1].label : '');
};
/** Record the state AFTER a user edit. Rapid same-key edits coalesce. */
const commit = (label: string, key = '') => {
	const now = Date.now();
	if (now < histSuppressUntil) { presentSnap = takeSnap(label); syncHistoryUi(); return; }
	const coalesce = !!key && key === histLastKey && now - histLastAt < 650 && !!presentSnap;
	if (presentSnap && !coalesce) {
		pastSnaps.push(presentSnap);
		if (pastSnaps.length > 80) pastSnaps.shift();
	}
	futureSnaps = [];
	presentSnap = takeSnap(label);
	histLastKey = key; histLastAt = now;
	syncHistoryUi();
};
const treeIdxOf = (ids: number[], weaponSub: string): number[] => {
	const tree = ((globalState.atree as any)[CLASS_MAP[weaponSub] || 'Archer'] || []) as any[];
	return ids.map(id => tree.findIndex((n: any) => n.id === id)).filter(i => i >= 0);
};
const applySnap = (s: BuildSnap, note: string) => {
	histSuppressUntil = Date.now() + 500;
	const wsub = String(s.build.weapon?.subType || '').toLowerCase();
	setGlobalState('activeBuild', deepClone(s.build) as any);
	setPowders(deepClone(s.powders));
	setPlayerLevel(s.level);
	const asp = deepClone(s.aspects) as [string, number][];
	while (asp.length < 5) asp.push(['', 0]);
	setGlobalState('activeAspects', asp.slice(0, 5) as any);
	desiredTreeIds = [...s.tree];
	setGlobalState('activeAtree', treeIdxOf(s.tree, wsub) as any);
	setTreeResetKey(k => k + 1);
	setHoveredNode(null);
	markSpDirty();
	const extra = { ...s.sp };
	histRestoreSp = SP_KEYS.some(k => (Number(extra[k]) || 0) > 0) ? extra : null;
	requestInput({
		equipment: EQ.map(k => engineNameOfItem(s.build[k])),
		powders: POW.map(k => (s.powders[k] || []).join('')),
		tomes: OUR_TOMES.map(k => engineNameOfItem(s.build[k])),
		level: s.level,
		aspects: asp.slice(0, 5).map(a => a[0] ? [a[0], a[1] || 1] as [string, number] : null),
		treeIds: [...s.tree],
		finalSp: null,
		weaponClass: wsub
	});
	say(note);
};
const doUndo = () => {
	if (!pastSnaps.length) { say('Nothing to undo yet.'); return; }
	const prev = pastSnaps.pop()!;
	const undone = presentSnap?.label || 'change';
	if (presentSnap) futureSnaps.push(presentSnap);
	presentSnap = prev;
	histLastKey = ''; histLastAt = 0;
	applySnap(prev, `Undo · ${undone}`);
	syncHistoryUi();
};
const doRedo = () => {
	if (!futureSnaps.length) { say('Nothing to redo.'); return; }
	const next = futureSnaps.pop()!;
	if (presentSnap) pastSnaps.push(presentSnap);
	presentSnap = next;
	histLastKey = ''; histLastAt = 0;
	applySnap(next, `Redo · ${next.label}`);
	syncHistoryUi();
};
const resetHistory = (label: string) => {
	pastSnaps = []; futureSnaps = [];
	presentSnap = takeSnap(label);
	histLastKey = ''; histLastAt = 0;
	syncHistoryUi();
};
const claimHistoryScope = () => { try { (window as any).__wtHistoryScope = 'builder'; } catch { } };
const historyScopeIsMine = () => { try { return (window as any).__wtHistoryScope === 'builder'; } catch { return true; } };
const isTextEditing = (t: EventTarget | null): boolean => {
	const el = t as HTMLElement | null;
	if (!el || !el.tagName) return false;
	const tag = el.tagName.toUpperCase();
	if (tag === 'TEXTAREA' || tag === 'SELECT') return true;
	if ((el as any).isContentEditable) return true;
	if (tag === 'INPUT') {
		const ty = String((el as HTMLInputElement).type || 'text').toLowerCase();
		return !['number', 'range', 'checkbox', 'radio', 'button', 'submit'].includes(ty);
	}
	return false;
};
const IconUndo = (p: { size?: number }) => (
	<svg width={p.size || 14} height={p.size || 14} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
		<path d="M9 14 4 9l5-5" /><path d="M4 9h11a5 5 0 0 1 0 10H9" />
	</svg>
);
const IconRedo = (p: { size?: number }) => (
	<svg width={p.size || 14} height={p.size || 14} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
		<path d="m15 14 5-5-5-5" /><path d="M20 9H9a5 5 0 0 0 0 10h6" />
	</svg>
);

let importRunner: (h: string) => void = () => { };
const doImportHash = (h: string) => importRunner(h);

function hashFromCraftEntry(entry: any): string {
	if (!entry) return '';
	const direct = cleanHash(entry.build?.wbCraftHash || entry.wbCraftHash);
	if (direct) return direct;
	const meta = entry.craftMeta;
	const ings = entry.ingredients;
	if (!meta || !Array.isArray(ings)) return '';
	try {
		const type = String(meta.recipeType || '').toLowerCase();
		const recipe = Object.values(unwrap(globalState.recipes) || {}).find((r: any) =>
			String(r?.type || '').toLowerCase() === type &&
			`${r?.level?.minimum}-${r?.level?.maximum}` === String(meta.recipeLevel || ''));
		if (!recipe) return '';
		const names = ings.map((i: any) => i ? (i.displayName || i.name || null) : null);
		while (names.length < 6) names.push(null);
		const url = encodeCraftUrl(names.slice(0, 6), (globalState as any).wb_ingreds, (globalState as any).wb_recipes,
			[Number(meta.mat1Tier) || 1, Number(meta.mat2Tier) || 1], String(meta.attackSpeed || 'NORMAL'), recipe);
		return cleanHash(url.includes('#') ? url.split('#')[1] : url);
	} catch { return ''; }
}

const craftedFromEngine = async (hash: string, slot: string, weaponType: string): Promise<any | null> => {
	const isWeapon = slot === 'weapon';
	const res = await computeCraft({ hash, recipeType: '', isWeapon, isConsumable: false });
	if (!res) return null;
	const sub = isWeapon ? (weaponType || 'bow') : (SLOT_SUB[slot] || 'helmet');
	const item: any = {
		displayName: res.name || 'Crafted Item', name: res.name || 'Crafted Item',
		type: isWeapon ? 'weapon' : (['helmet', 'chestplate', 'leggings', 'boots'].includes(sub) ? 'armour' : 'accessory'),
		subType: sub, rarity: 'crafted', tier: 'Crafted', wbCraftHash: hash,
		requirements: {
			level: res.level || 1, strength: res.reqs?.strength || 0, dexterity: res.reqs?.dexterity || 0,
			intelligence: res.reqs?.intelligence || 0, defence: res.reqs?.defence || 0, agility: res.reqs?.agility || 0
		},
		identifications: {}, base: {}, powderSlots: res.powderSlots || 0
	};
	for (const [k, v] of Object.entries(res.identifications || {})) item.identifications[k] = { min: v.min, max: v.max };
	if (isWeapon) {
		const n = res.damages?.neutral;
		if (n) {
			item.base.baseDamage = { min: n.min, max: n.max };
			if (n.lowMin !== undefined) item.base.baseDamageLow = { min: n.lowMin, max: n.lowMax ?? n.lowMin };
		}
		for (const e of ['earth', 'thunder', 'water', 'fire', 'air']) {
			const d = res.damages?.[e];
			item.base[`base${cap(e)}Damage`] = d ? { min: d.min, max: d.max } : { min: 0, max: 0 };
		}
		item.base.baseAttackSpeed = String(res.attackSpeed || 'NORMAL').toUpperCase();
		if (res.dpsRange) item.dpsRange = res.dpsRange;
		item.averageDps = res.averageDps || 0;
	} else {
		item.base.baseHealth = res.health || 0;
		for (const e of ['earth', 'thunder', 'water', 'fire', 'air']) item.base[`base${cap(e)}Defence`] = res.defences?.[e] || 0;
	}
	if (res.durability) item.itemOnlyIDs = { durabilityModifier: Math.floor(res.durability) * 1000 };
	return item;
};

export const loadBuildIntoBuilder = (saved: any) => {
	const build = { ...EMPTY_BUILD(), ...(saved.build || {}) };
	for (const s of EQ) {
		const it = build[s];
		if (it && (it.rarity === 'crafted' || it.tier === 'Crafted') && !it.wbCraftHash && it.craftEntryId) {
			const entry = (saved._entries || []).find((e: any) => e.id === it.craftEntryId);
			const h = hashFromCraftEntry(entry);
			if (h) build[s] = { ...it, wbCraftHash: h };
		}
	}
	setGlobalState('activeBuild', build as any);
	setPowders(saved.powders || { helmet: [], chestplate: [], leggings: [], boots: [], weapon: [] });
	setPlayerLevel(saved.level || 121);
	const aspects = Array.isArray(saved.aspects) ? saved.aspects.map((a: any) => [a?.[0] || '', a?.[0] ? (a?.[1] || 1) : 0]) : [];
	while (aspects.length < 5) aspects.push(['', 0]);
	setGlobalState('activeAspects', aspects.slice(0, 5) as any);
	markSpDirty();
	const savedExtra = saved.spExtra && typeof saved.spExtra === 'object' ? saved.spExtra : null;
	pendingExtra = savedExtra
		? { str: Number(savedExtra.str) || 0, dex: Number(savedExtra.dex) || 0, int: Number(savedExtra.int) || 0, def: Number(savedExtra.def) || 0, agi: Number(savedExtra.agi) || 0 }
		: null;
	const tree = ((globalState.atree as any)[CLASS_MAP[String(build.weapon?.subType || '').toLowerCase()] || 'Archer'] || []) as any[];
	let ids: number[] = Array.isArray(saved.atreeIds) ? saved.atreeIds.filter((v: any) => typeof v === 'number') : [];
	if (!ids.length && Array.isArray(saved.atree)) ids = saved.atree.map((i: number) => tree[i]?.id).filter((v: any) => v !== undefined);
	desiredTreeIds = ids;
	setGlobalState('activeAtree', ids.map(id => tree.findIndex((n: any) => n.id === id)).filter((i: number) => i >= 0) as any);
	setTreeResetKey(k => k + 1);
	setHoveredNode(null);
	setPendingTree(null);
	setLinkGate(null);
	setGearOnlyActive(false);
	setLoadedBuildId(saved.id || null);
	setLoadedBuildName(String(saved.name || ''));
	setLoadedBuildVersion(saved.dataVersion || null);
	forceFreshFrame();
	requestInput({
		equipment: EQ.map(s => build[s] ? (build[s].wbCraftHash ? 'CR-' + cleanHash(build[s].wbCraftHash) : (build[s].displayName || build[s].name)) : null),
		powders: POW.map(s => ((saved.powders || {})[s] || []).join('')),
		tomes: OUR_TOMES.map(s => build[s] ? (build[s].displayName || build[s].name) : null),
		level: saved.level || 121,
		aspects: aspects.slice(0, 5).map((a: any) => a[0] ? [a[0], a[1] || 1] as [string, number] : null),
		treeIds: [...ids], finalSp: null,
		weaponClass: String(build.weapon?.subType || '').toLowerCase()
	});
	commit(`Loaded ${saved.name || 'build'}`);
};

const Styles = () => (
	<style>{`
.font-wynncraft{font-family:'WynncraftFont',sans-serif;letter-spacing:.5px}
.font-ascii{font-family:'AsciiFont','WynncraftFont',monospace}
.wynn-scrollbar::-webkit-scrollbar{width:6px}
.wynn-scrollbar::-webkit-scrollbar-track{background:#16181a;border-radius:4px}
.wynn-scrollbar::-webkit-scrollbar-thumb{background:#3a3a3a;border-radius:4px}
.wb-panel{background:#181a1b;border:1px solid #2e3033;border-radius:4px}
.wb-btn{background:#181a1b;border:1px solid #444;color:#fff;border-radius:4px;cursor:pointer;transition:.1s}
.wb-btn:hover{background:#2a2a2a;border-color:#666}
.wb-btn:disabled{opacity:.45;cursor:not-allowed}
.wb-input{background:#111;border:1px solid #444;color:#fff;padding:2px 6px;outline:none;border-radius:2px}
select.wb-input{appearance:menulist!important;cursor:pointer}
select.wb-input option{background:#111;color:#fff}
.wb-equip-slot{background:#1a1c1d;border:1px solid #2e3033;border-radius:4px;display:flex;align-items:center;padding:6px 8px;gap:10px;cursor:pointer;min-height:54px;transition:border-color .1s}
.wb-equip-slot:hover{border-color:#555}
.wb-equip-icon{width:28px;height:28px;object-fit:contain;image-rendering:pixelated}
.sp-box{background:#131416;border:1px solid #2e3033;border-radius:4px;display:flex;flex-direction:column;align-items:center;padding:6px 4px;font-size:11px;color:#777;transition:border-color .15s,box-shadow .15s;min-width:0}
.sp-box.sp-manual{border-color:#55ff5555;box-shadow:0 0 10px rgba(85,255,85,.10)}
.sp-box.sp-short{border-color:#ff555566}
.sp-step{width:20px;height:18px;border-radius:3px;border:1px solid #333;background:#111;color:#94a3b8;display:flex;align-items:center;justify-content:center;transition:.1s;cursor:pointer}
.sp-step:hover:not(:disabled){background:#222;border-color:#666;color:#fff}
.sp-step:active:not(:disabled){transform:translateY(1px)}
.sp-step:disabled{opacity:.25;cursor:not-allowed}
.sp-assign{width:38px;background:transparent;text-align:right;color:#fff;font-weight:700;outline:none;border-bottom:1px solid transparent}
.sp-assign:focus{border-bottom-color:#55ff55}
.sp-assign:disabled{color:#64748b}
.ability-boost{background:#111;border:1px solid #333;padding:2px 6px;font-size:11px;border-radius:2px;cursor:pointer;user-select:none;transition:.12s}
.ability-boost:hover{border-color:#666}
.ability-boost.active{background:#2a4a2a;border-color:#55ff55;color:#55ff55!important}
.tb-range{-webkit-appearance:none;appearance:none;height:5px;border-radius:3px;background:#2a2d31;outline:none;cursor:pointer}
.tb-range::-webkit-slider-thumb{-webkit-appearance:none;width:14px;height:14px;border-radius:50%;background:#55ff55;border:2px solid #0f1115;cursor:pointer}
.tb-range::-moz-range-thumb{width:12px;height:12px;border-radius:50%;background:#55ff55;border:2px solid #0f1115;cursor:pointer}
.spell-row{background:#111;border:1px solid #2e3033;border-radius:4px;padding:8px 10px}
.wb-desc{line-height:1.5}
.wb-desc b{color:#fff}
.recalc{position:relative}
.recalc::after{content:'';position:absolute;inset:0;background:rgba(9,12,18,.42);border-radius:4px;pointer-events:none;animation:recalcPulse 1.1s ease-in-out infinite}
@keyframes recalcPulse{0%,100%{opacity:.35}50%{opacity:.7}}
.hist-btn{display:flex;align-items:center;gap:4px;padding:6px 8px;border-radius:3px;border:1px solid #3a3a3a;background:#111;color:#cbd5e1;transition:.12s;cursor:pointer}
.hist-btn:hover:not(:disabled){background:#222;border-color:#666;color:#fff}
.hist-btn:disabled{opacity:.32;cursor:not-allowed}
/* ---- FLAT: sharp corners everywhere, gradient reserved for the top bar ---- */
.wb-flat .wb-panel,.wb-flat .wb-btn,.wb-flat .wb-input,.wb-flat .wb-equip-slot,
.wb-flat .sp-box,.wb-flat .sp-step,.wb-flat .ability-boost,.wb-flat .spell-row,
.wb-flat .hist-btn,.wb-flat .wb-toolbar,
.wb-flat .rounded,.wb-flat .rounded-sm,.wb-flat .rounded-md,.wb-flat .rounded-lg,
.wb-flat .rounded-xl,.wb-flat .rounded-2xl{border-radius:0}
.wb-flat .recalc::after{border-radius:0}
`}</style>
);

const slotImg = (slot: string, item: any) => {
	const sub = String(item?.subType || '').toLowerCase();
	const type = String(item?.type || '').toLowerCase();
	if (item) {
		if (type === 'weapon' || ['bow', 'spear', 'wand', 'dagger', 'relik'].includes(sub)) return `/wynncraft/Items/Weapons/${sub || 'wand'}.png`;
		if (['helmet', 'chestplate', 'leggings', 'boots'].includes(sub)) return `/wynncraft/Items/Armours/${sub}.png`;
		if (['ring', 'necklace', 'bracelet'].includes(sub)) return `/wynncraft/Items/Accessories/${sub}.png`;
		if (type === 'tome' || sub.includes('tome')) {
			if (sub.includes('weapon')) return '/wynncraft/Filter/Tome Type/weaponTome.webp';
			if (sub.includes('armor') || sub.includes('armour')) return '/wynncraft/Filter/Tome Type/armourTome.webp';
			if (sub.includes('guild')) return '/wynncraft/Filter/Tome Type/guildTome.webp';
			if (sub.includes('expertise')) return '/wynncraft/Filter/Tome Type/expertiseTome.webp';
			if (sub.includes('mysticism')) return '/wynncraft/Filter/Tome Type/mysticismTome.webp';
			if (sub.includes('marathon')) return '/wynncraft/Filter/Tome Type/marathonTome.webp';
			if (sub.includes('lootrun')) return '/wynncraft/Filter/Tome Type/lootrunTome.webp';
			return '/wynncraft/Items/Tomes/tome.png';
		}
	}
	if (['helmet', 'chestplate', 'leggings', 'boots'].includes(slot)) return `/wynncraft/Items/Armours/${slot}.png`;
	if (slot.startsWith('ring')) return '/wynncraft/Items/Accessories/ring.png';
	if (slot === 'bracelet' || slot === 'necklace') return `/wynncraft/Items/Accessories/${slot}.png`;
	if (slot === 'weapon') return '/wynncraft/Items/Weapons/spear.png';
	if (slot.startsWith('weaponTome')) return '/wynncraft/Filter/Tome Type/weaponTome.webp';
	if (slot.startsWith('armorTome')) return '/wynncraft/Filter/Tome Type/armourTome.webp';
	if (slot.startsWith('marathon')) return '/wynncraft/Filter/Tome Type/marathonTome.webp';
	if (slot.startsWith('mysticism')) return '/wynncraft/Filter/Tome Type/mysticismTome.webp';
	if (slot.startsWith('expertise')) return '/wynncraft/Filter/Tome Type/expertiseTome.webp';
	if (slot === 'guildTome') return '/wynncraft/Filter/Tome Type/guildTome.webp';
	if (slot === 'lootrunTome') return '/wynncraft/Filter/Tome Type/lootrunTome.webp';
	return '/wynncraft/Items/Frame/square.png';
};
const rarityColor = (r: string) => ({ unique: '#ffff55', rare: '#ff55ff', legendary: '#55ffff', fabled: '#ff5555', mythic: '#aa00aa', set: '#55ff55', crafted: '#00aaaa' } as any)[String(r || 'normal').toLowerCase()] || '#aaaaaa';
const powColor = (p: string) => ({ e: '#55ff55', t: '#ffff55', w: '#55ffff', f: '#ff5555', a: '#ffffff' } as any)[p.charAt(0).toLowerCase()] || '#111';
const fmtSpd = (s: string) => String(s || '').split('_').map(w => w.charAt(0) + w.slice(1).toLowerCase()).join(' ');
const nfmt = (n: number) => (Number(n) || 0).toLocaleString();

export default function Builder(props: { primaryColor: string; currentPlayer: any; saveProfile: (u: any) => Promise<void> }) {
	// Flat is the DEFAULT interface style; glass keeps the original look.
	const flat = () => (props.currentPlayer?.theme?.style || 'flat') === 'flat';
	const [activeSlot, setActiveSlot] = createSignal<string | null>(null);
	const [modalSearch, setModalSearch] = createSignal('');
	const [powderSlot, setPowderSlot] = createSignal<string | null>(null);
	const [powderGuideOpen, setPowderGuideOpen] = createSignal(false);
	const [saveOpen, setSaveOpen] = createSignal(false);
	const [importOpen, setImportOpen] = createSignal(false);
	const [buildName, setBuildName] = createSignal('');
	const [buildFolder, setBuildFolder] = createSignal('');
	const [importText, setImportText] = createSignal('');
	const weaponSub = () => String(globalState.activeBuild.weapon?.subType || '').toLowerCase();
	const className = () => CLASS_MAP[weaponSub()] || 'Archer';
	const classTree = createMemo(() => ((globalState.atree as any)[className()] || []) as any[]);
	const activeItems = createMemo(() => [...EQ, ...OUR_TOMES].map(s => globalState.activeBuild[s]).filter(Boolean));
	const hasGear = createMemo(() => activeItems().length > 0);
	const equippedCount = createMemo(() => EQ.filter(s => !!globalState.activeBuild[s]).length);
	const live = () => hasGear() && snapshot.ok;
	const rebuilding = () => engineHealth() === 'recovering';
	const stalled = () => engineHealth() === 'error';
	const staticBoosts = createMemo(() => boosts().filter(b => b.group === 'boost'));
	const toggleBoosts = createMemo(() => boosts().filter(b => b.group === 'toggle'));
	const activeSpecials = createMemo(() => specialsFromPowders(powders()));
	const craftEntries = createMemo(() =>
		(props.currentPlayer?.builds || []).filter((b: any) => b.mainCategory === 'Crafted Items' && b.build)
	);

	// ---- SMART RESPONSIVE LAYOUT (container-based, not window-based) ----
	let rootRef!: HTMLDivElement;
	const [rootW, setRootW] = createSignal(1440);
	const tier = createMemo(() => rootW() >= 1280 ? 'wide' : rootW() >= 860 ? 'mid' : 'stack');
	const leftSpan = createMemo(() => tier() === 'wide' ? 5 : tier() === 'mid' ? 6 : 12);
	const midSpan = createMemo(() => tier() === 'wide' ? 4 : tier() === 'mid' ? 6 : 12);
	const rightSpan = createMemo(() => tier() === 'wide' ? 3 : 12);
	const colW = () => Math.max(0, (rootW() - 48 - 11 * 20) / 12);
	const spanW = (s: number) => s * colW() + (s - 1) * 20;
	const spCols = createMemo(() => spanW(leftSpan()) >= 420 ? 5 : 3);
	const gearCols = createMemo(() => Math.max(1, Math.min(4, Math.floor((rootW() - 48) / 320))));
	const rightCols = createMemo(() => tier() === 'wide' ? 1 : rootW() >= 760 ? 2 : 1);
	const idsToIdx = (ids: number[]) => {
		const tree = classTree();
		return ids.map(id => tree.findIndex((n: any) => n.id === id)).filter(i => i >= 0);
	};
	const idxToIds = (idx: number[]) => {
		const tree = classTree();
		return idx.map(i => tree[i]?.id).filter(v => v !== undefined) as number[];
	};
	const engineNameOf = (it: any): string | null => engineNameOfItem(it);
	const reqs = () => live() ? snapshot.reqs : { str: 0, dex: 0, int: 0, def: 0, agi: 0 };
	const available = () => playerLevel() >= 101 ? 200 : Math.max(0, (playerLevel() - 1) * 2);
	const reportedTotal = (i: number): number => {
		const fin = Number(snapshot.spFinal[i]) || 0;
		if (fin !== 0) return fin;
		const tot = Number(snapshot.spTotals[i]) || 0;
		if (tot !== 0) return tot;
		return (Number(snapshot.spBase[i]) || 0) + (Number(snapshot.spBonus[i]) || 0);
	};
	const extraOf = (k: SpKey) => Number(extraSp()[k]) || 0;
	const extraTotal = () => SP_KEYS.reduce((a, k) => a + extraOf(k), 0);
	const totalSp = (i: number): number =>
		baselineReady() ? (spBaseline()[i] || 0) + extraOf(SP_KEYS[i]) : reportedTotal(i);
	const assignOf = (i: number): number =>
		baselineReady() ? (spBaseAssign()[i] || 0) + extraOf(SP_KEYS[i]) : (Number(snapshot.spBase[i]) || 0);
	const bonusOf = (i: number) => totalSp(i) - assignOf(i);
	const usedTotal = () => SP_KEYS.reduce((a, _k, i) => a + assignOf(i), 0);
	const spareLeft = () => Math.max(0, available() - usedTotal());
	const overSp = () => usedTotal() > available();
	const floorFor = (i: number) => {
		const base = spBaseAssign()[i] || 0;
		return Math.max(base, Number(reqs()[SP_KEYS[i]]) || 0);
	};
	const ceilFor = (i: number) => (spBaseAssign()[i] || 0) + extraOf(SP_KEYS[i]) + spareLeft();
	const canAdd = (i: number) => baselineReady() && assignOf(i) < ceilFor(i);
	const canRemove = (i: number) => baselineReady() && extraOf(SP_KEYS[i]) > 0 && assignOf(i) - 1 >= floorFor(i);
	const setAssign = (i: number, raw: number) => {
		if (!baselineReady()) return;
		const k = SP_KEYS[i];
		const base = spBaseAssign()[i] || 0;
		let lo = floorFor(i);
		const hi = Math.max(lo, ceilFor(i));
		if (lo > hi) lo = hi;
		const want = Math.round(Number(raw) || 0);
		const target = Math.max(lo, Math.min(hi, want));
		setExtraSp(s => ({ ...s, [k]: Math.max(0, target - base) }));
		setBaselineLocked(true);
		commit(`Skill points · ${k.toUpperCase()}`, 'sp');
	};
	const bumpSp = (i: number, delta: number) => {
		if (delta > 0) { if (!canAdd(i)) return; setAssign(i, assignOf(i) + 1); }
		else { if (!canRemove(i)) return; setAssign(i, assignOf(i) - 1); }
	};
	const clearExtras = () => { setExtraSp(ZERO_SP()); commit('Cleared manual skill points'); };
	const buildInput = (): EngineInput => {
		const b = globalState.activeBuild;
		const manual = baselineReady() && extraTotal() > 0;
		return {
			equipment: EQ.map(s => engineNameOf(b[s])),
			powders: POW.map(s => (powders()[s] || []).join('')),
			tomes: OUR_TOMES.map(s => engineNameOf(b[s])),
			level: playerLevel(),
			aspects: [0, 1, 2, 3, 4].map(i => {
				const x = (globalState.activeAspects as any)[i];
				return x && x[0] ? [x[0], x[1] || 1] as [string, number] : null;
			}),
			treeIds: [...desiredTreeIds],
			finalSp: manual ? SP_KEYS.map((_k, i) => Math.round((spBaseline()[i] || 0) + extraOf(SP_KEYS[i]))) : null,
			weaponClass: weaponSub()
		};
	};

	onMount(() => {
		initEngine();
		loadEngineItems();
		claimHistoryScope();
		if (!presentSnap) resetHistory('Current build');
		const measure = () => setRootW(rootRef?.clientWidth || 1440);
		measure();
		const ro = new ResizeObserver(measure);
		if (rootRef) ro.observe(rootRef);
		// ---- keyboard + mouse back/forward, scoped to this pane ----
		const onKey = (e: KeyboardEvent) => {
			if (!historyScopeIsMine()) return;
			if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
			const k = String(e.key || '').toLowerCase();
			if (k !== 'z' && k !== 'y') return;
			if (isTextEditing(e.target)) return;
			e.preventDefault(); e.stopPropagation();
			if (k === 'y' || e.shiftKey) doRedo(); else doUndo();
		};
		const onMouseDown = (e: MouseEvent) => {
			if (e.button !== 3 && e.button !== 4) return;
			if (!historyScopeIsMine()) return;
			e.preventDefault(); e.stopPropagation();
			if (e.button === 3) doUndo(); else doRedo();
		};
		const blockNav = (e: MouseEvent) => {
			if ((e.button === 3 || e.button === 4) && historyScopeIsMine()) { e.preventDefault(); e.stopPropagation(); }
		};
		window.addEventListener('keydown', onKey, true);
		window.addEventListener('mousedown', onMouseDown, true);
		window.addEventListener('mouseup', blockNav, true);
		window.addEventListener('auxclick', blockNav, true);
		const unsub = subscribeEngine(() => {
			const ids = getTreeIds();
			if (ids.length === 0 && desiredTreeIds.length > 0) return;
			desiredTreeIds = ids;
			const idx = idsToIdx(ids);
			const cur = (unwrap(globalState.activeAtree) as number[]);
			if (idx.length !== cur.length || idx.some((v, i) => v !== cur[i])) setGlobalState('activeAtree', idx as any);
		});
		onCleanup(() => {
			unsub(); ro.disconnect();
			window.removeEventListener('keydown', onKey, true);
			window.removeEventListener('mousedown', onMouseDown, true);
			window.removeEventListener('mouseup', blockNav, true);
			window.removeEventListener('auxclick', blockNav, true);
		});
	});

	createEffect(() => {
		const p = pendingTree();
		if (p === null || engineStatus() !== 'ready') return;
		setPendingTree(null);
		const ids = idxToIds(p);
		desiredTreeIds = ids;
		setTreeResetKey(k => k + 1);
		setTree(ids);
	});
	createEffect(on(
		() => [
			engineStatus(),
			[...EQ, ...OUR_TOMES].map(s => engineNameOf(globalState.activeBuild[s]) || '').join('|'),
			JSON.stringify(powders()), playerLevel(),
			JSON.stringify(unwrap(globalState.activeAspects)),
			weaponSub(),
			JSON.stringify(extraSp())
		] as const,
		([status]) => { if (status === 'ready') requestInput(buildInput()); },
		{ defer: true }
	));
	createEffect(on(
		() => [
			[...EQ, ...OUR_TOMES].map(s => engineNameOf(globalState.activeBuild[s]) || '').join('|'),
			JSON.stringify(powders()), playerLevel(),
			JSON.stringify(unwrap(globalState.activeAspects)),
			weaponSub(),
			JSON.stringify(unwrap(globalState.activeAtree) as number[])
		] as const,
		() => { pendingExtra = null; markSpDirty(); },
		{ defer: true }
	));
	createEffect(() => {
		if (!live() || baselineLocked() || baselineReady()) return;
		if (extraTotal() > 0) return;
		if (engineDiag().drives <= driveAtChange) return;
		const wantWeapon = engineNameOf(globalState.activeBuild.weapon);
		if (wantWeapon && !/^CR-/.test(wantWeapon) && snapshot.weaponName && snapshot.weaponName !== wantWeapon) return;
		const totals = SP_KEYS.map((_k, i) => reportedTotal(i));
		const assign = SP_KEYS.map((_k, i) => Number(snapshot.spBase[i]) || 0);
		const rq = reqs();
		const anyReq = SP_KEYS.some(k => (Number(rq[k]) || 0) > 0);
		if (totals.every(v => v === 0) && assign.every(v => v === 0) && anyReq) return;
		setSpBaseline(totals);
		setSpBaseAssign(assign);
		setBaselineReady(true);
		const pe = histRestoreSp || pendingExtra;
		histRestoreSp = null;
		if (pe) {
			pendingExtra = null;
			const next = ZERO_SP();
			let budget = Math.max(0, available() - assign.reduce((a, b) => a + b, 0));
			SP_KEYS.forEach((k) => {
				const want = Math.max(0, Math.round(Number(pe[k]) || 0));
				const give = Math.min(want, budget);
				next[k] = give;
				budget -= give;
			});
			if (SP_KEYS.some(k => next[k] > 0)) { setExtraSp(next); setBaselineLocked(true); }
		}
	});
	const totals = createMemo(() => {
		const out: Record<string, number> = {};
		if (!live()) return out;
		for (const [k, v] of Object.entries(snapshot.stats)) {
			if (HIDE.has(k) || typeof v !== 'number' || v === 0) continue;
			out[SHORT_TO_LONG[k] || k] = v as number;
		}
		return out;
	});
	const num = (v: number) => live() ? v : 0;
	const melee = () => live() ? snapshot.melee : null;
	const elem = (k: 'e' | 't' | 'w' | 'f' | 'a') => live() ? Math.round(snapshot.elements[k]) : 0;
	const spellRows = createMemo(() => {
		if (!live()) return [] as { name: string; cost: number; normal: number; crit: number; kind: string }[];
		const rows = snapshot.spells.map(s => ({ name: s.name, cost: s.cost, normal: s.normal, crit: s.crit, kind: s.kind as string }));
		if (snapshot.poison > 0) rows.push({ name: 'Poison', cost: 0, normal: snapshot.poison, crit: snapshot.poison, kind: 'poison' });
		return rows;
	});
	const activeSets = createMemo(() => {
		if (!live()) return [];
		const db = unwrap(globalState.sets) || {};
		const out: any[] = [];
		for (const [name, count] of Object.entries(snapshot.sets)) {
			if (name.toLowerCase().includes('hive')) continue;
			const def: any = db[name];
			if (!def || def.hidden) continue;
			const c = Math.min(count as number, (def.bonuses || []).length);
			out.push({ name, count, max: (def.items || []).length || (def.bonuses || []).length, bonus: c > 0 ? def.bonuses[c - 1] : {} });
		}
		return out;
	});
	const majorDesc = (id: string) => {
		const db = unwrap(globalState.majid) || {};
		const clean = id.toLowerCase().replace(/[^a-z0-9]/g, '');
		const k = Object.keys(db).find(x => x.toLowerCase().replace(/[^a-z0-9]/g, '') === clean);
		return k && db[k]?.description ? db[k].description : majorLabel(id);
	};
	const itemPool = createMemo(() => engineItems());
	const itemIndex = () => {
		const eng = engineItems();
		const all: any[] = eng.length ? eng : Object.values(unwrap(globalState.items));
		const norm = (s: any) => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
		const index = new Map<string, any>();
		for (const it of all) for (const k of [it?.displayName, it?.name, it?.internalName]) {
			const n = norm(k); if (n && !index.has(n)) index.set(n, it);
		}
		return { index, norm };
	};
	const craftHashIndex = () => {
		const map = new Map<string, any>();
		for (const c of craftEntries()) {
			const ch = cleanHash(c.build?.wbCraftHash || c.wbCraftHash) || hashFromCraftEntry(c);
			if (ch) map.set(ch, c.build);
		}
		return map;
	};
	const modalItems = createMemo(() => {
		const slot = activeSlot();
		if (!slot || !globalState.isLoaded) return [];
		const crafted = craftEntries().map((b: any) => ({
			...b.build,
			wbCraftHash: cleanHash(b.build.wbCraftHash || b.wbCraftHash) || hashFromCraftEntry(b),
			craftEntryId: b.id
		}));
		const all = [...itemPool(), ...crafted];
		const q = modalSearch().toLowerCase();
		let kw: string[] = [];
		if (['helmet', 'chestplate', 'leggings', 'boots'].includes(slot)) kw = [slot];
		else if (slot.startsWith('ring')) kw = ['ring'];
		else if (slot === 'bracelet' || slot === 'necklace') kw = [slot];
		else if (slot === 'weapon') kw = ['bow', 'spear', 'wand', 'dagger', 'relik', 'weapon'];
		else kw = TOME_KEYWORDS[slot.replace(/[0-9]/g, '')] || [slot.replace(/[0-9]/g, '').toLowerCase(), 'tome'];
		const matched = all.filter((it: any) => {
			if (!it || String(it.type || '').toLowerCase() === 'ingredient') return false;
			const t = String(it.type || '').toLowerCase().replace(/_/g, '');
			const s = String(it.subType || '').toLowerCase().replace(/_/g, '');
			if (!kw.some(k => t.includes(k) || s.includes(k))) return false;
			if (q && !String(it.displayName || it.name || '').toLowerCase().includes(q)) return false;
			return true;
		});
		const seen = new Map<string, any>();
		const score = (it: any) =>
			(it.requirements?.level || 0) * 1000 + Object.keys(it.identifications || {}).length * 10 + Object.keys(it.majorIds || {}).length;
		for (const it of matched) {
			const key = String(it.displayName || it.name || '').toLowerCase().replace(/[^a-z0-9]/g, '') + (it.wbCraftHash || '');
			const prev = seen.get(key);
			if (!prev || score(it) > score(prev)) seen.set(key, it);
		}
		return Array.from(seen.values())
			.sort((a: any, b: any) => (b.requirements?.level || 0) - (a.requirements?.level || 0))
			.slice(0, 60);
	});
	const equip = (item: any) => {
		const slot = activeSlot();
		if (!slot) return;
		const clone = JSON.parse(JSON.stringify(unwrap(item)));
		if ((clone.rarity === 'crafted' || clone.tier === 'Crafted') && !cleanHash(clone.wbCraftHash)) {
			const entry = craftEntries().find((b: any) => b.id === clone.craftEntryId)
				|| craftEntries().find((b: any) => (b.build?.displayName || b.build?.name) === (clone.displayName || clone.name));
			const h = hashFromCraftEntry(entry);
			if (h) clone.wbCraftHash = h;
		}
		const oldWeapon = weaponSub();
		const newWeapon = String(clone.subType || '').toLowerCase();
		setGlobalState('activeBuild', slot, undefined);
		setGlobalState('activeBuild', slot, clone);
		const lvl = clone.requirements?.level || clone.level || 0;
		if (lvl > playerLevel()) setPlayerLevel(lvl);
		setPowders(p => ({ ...p, [slot]: (p[slot] || []).slice(0, clone.powderSlots || 0) }));
		if (slot === 'weapon' && oldWeapon !== newWeapon) {
			setGlobalState('activeAspects', EMPTY_ASPECTS() as any);
			setGlobalState('activeAtree', []);
			desiredTreeIds = [];
			setTreeResetKey(k => k + 1);
			setHoveredNode(null);
		}
		setActiveSlot(null); setModalSearch('');
		commit(`Equipped ${clone.displayName || clone.name || 'item'}`);
	};
	const doClearTree = () => {
		desiredTreeIds = [];
		setGlobalState('activeAtree', []);
		setTreeResetKey(k => k + 1);
		setHoveredNode(null);
		clearTree();
		commit('Cleared ability tree');
		say('Ability tree cleared.');
	};
	const resetAll = () => {
		desiredTreeIds = [];
		setGlobalState('activeBuild', EMPTY_BUILD() as any);
		setPowders({ helmet: [], chestplate: [], leggings: [], boots: [], weapon: [] });
		setGlobalState('activeAspects', EMPTY_ASPECTS() as any);
		setGlobalState('activeAtree', []);
		pendingExtra = null;
		histRestoreSp = null;
		markSpDirty();
		setSpBaseline(Z5()); setSpBaseAssign(Z5());
		setHoveredNode(null);
		setLoadedBuildId(null); setLoadedBuildName(''); setLoadedBuildVersion(null);
		setLinkGate(null); setGearOnlyActive(false);
		setTreeResetKey(k => k + 1);
		requestInput({ ...emptyInput(), level: playerLevel() });
		commit('Reset builder');
		say('Builder reset.');
	};
	const copyUrl = () => {
		const h = currentHash() || snapshot.hash;
		if (!h) { say('Build something first.'); return; }
		navigator.clipboard.writeText('https://wynnbuilder.github.io/#' + h);
		say('Wynnbuilder URL copied!');
	};
	const applyImportedBuild = async (st: ImportedBuild): Promise<number> => {
		const { index, norm } = itemIndex();
		const craftByHash = craftHashIndex();
		const wType = String(st.weaponType || weaponSub() || 'bow').toLowerCase();
		const nb = EMPTY_BUILD();
		let missing = 0;
		const jobs: Promise<void>[] = [];
		EQ.forEach((s, i) => {
			const nm = st.equipment[i]; if (!nm) return;
			if (/^C[RI]-/.test(nm)) {
				const hash = cleanHash(nm);
				const known = craftByHash.get(hash);
				if (known) { nb[s] = { ...JSON.parse(JSON.stringify(known)), wbCraftHash: hash }; return; }
				jobs.push((async () => {
					const made = await craftedFromEngine(hash, s, wType);
					if (made) nb[s] = made;
					else {
						missing++;
						nb[s] = { displayName: 'Crafted ' + (SLOT_SUB[s] || s), name: 'Crafted Item', type: s === 'weapon' ? 'weapon' : 'armour', subType: s === 'weapon' ? wType : SLOT_SUB[s], rarity: 'crafted', tier: 'Crafted', wbCraftHash: hash, requirements: { level: 0 }, identifications: {}, base: {} };
					}
				})());
				return;
			}
			const f = index.get(norm(nm));
			if (f) nb[s] = JSON.parse(JSON.stringify(f));
			else {
				missing++;
				nb[s] = {
					displayName: nm, name: nm, type: s === 'weapon' ? 'weapon' : (['helmet', 'chestplate', 'leggings', 'boots'].includes(s) ? 'armour' : 'accessory'),
					subType: s === 'weapon' ? wType : SLOT_SUB[s], rarity: 'normal', requirements: { level: 0 }, powderSlots: 0, identifications: {}
				};
			}
		});
		if (jobs.length) { say('Decoding crafted gear…'); await Promise.all(jobs); }
		OUR_TOMES.forEach((s, i) => {
			const nm = st.tomes[TOME_TO_WB[i]]; if (!nm) return;
			const f = index.get(norm(nm));
			if (f) nb[s] = JSON.parse(JSON.stringify(f));
			else { missing++; nb[s] = { displayName: nm, name: nm, type: 'tome', subType: s.replace(/[0-9]/g, ''), rarity: 'normal', requirements: { level: 0 }, identifications: {} }; }
		});
		const p: Record<string, string[]> = {};
		POW.forEach((s, i) => p[s] = (st.powders[i] || '').match(/../g) || []);
		const aspects = (st.aspects || []).map((a: any) => [a[0] || '', a[0] ? (a[1] || 1) : 0]);
		while (aspects.length < 5) aspects.push(['', 0]);
		setPowders(p);
		setPlayerLevel(st.level || 121);
		setGlobalState('activeAspects', aspects.slice(0, 5) as any);
		setGlobalState('activeBuild', nb as any);
		pendingExtra = null;
		markSpDirty();
		const treeClass = CLASS_MAP[String(nb.weapon?.subType || wType).toLowerCase()] || 'Archer';
		const tree = ((globalState.atree as any)[treeClass] || []) as any[];
		const ids: number[] = st.atreeIds || [];
		desiredTreeIds = ids;
		setGlobalState('activeAtree', ids.map(id => tree.findIndex((n: any) => n.id === id)).filter((i: number) => i >= 0) as any);
		setTreeResetKey(k => k + 1);
		setHoveredNode(null);
		setLoadedBuildId(null); setLoadedBuildName(''); setLoadedBuildVersion(null);
		setGearOnlyActive(false);
		forceFreshFrame();
		requestInput(buildInput());
		commit('Imported build link');
		return missing;
	};
	importRunner = async (raw: string) => {
		const h = raw.includes('#') ? raw.split('#')[1] : raw.trim();
		if (!h) return;
		setLinkGate(null);
		setImporting(true); say('Reading link…');
		try {
			const outcome = await importBuildLink(h);
			if (!outcome.ok) {
				if (outcome.reason === 'outdated') { setLinkGate({ hash: h, info: outcome.info, unreadable: false }); say(''); return; }
				if (outcome.reason === 'unreadable') { setLinkGate({ hash: h, info: outcome.info, unreadable: true }); say(''); return; }
				if (outcome.reason === 'engine-down') { say('Calculator is not running - press Recover Engine, then import again.'); return; }
				say('Could not read that link. Your builder was not touched.');
				return;
			}
			const missing = await applyImportedBuild(outcome.build);
			const kept = [
				outcome.build.atreeIds.length ? `${outcome.build.atreeIds.length} tree nodes` : null,
				outcome.build.tomes.filter(Boolean).length ? `${outcome.build.tomes.filter(Boolean).length} tomes` : null,
				outcome.build.aspects.filter(a => a[0]).length ? `${outcome.build.aspects.filter(a => a[0]).length} aspects` : null
			].filter(Boolean).join(', ');
			say(
				(missing > 0 ? `Imported - ${missing} item(s) not in your database. ` : 'Imported in full. ') +
				(kept ? `Kept ${kept}.` : (outcome.versionNote || ''))
			);
		} finally { setImporting(false); }
	};
	const runFullUpdate = async () => {
		const g = linkGate();
		if (!g || gateBusy() !== 'idle') return;
		setGateBusy('update');
		say('Updating link - keeping everything…');
		try {
			const res = await importUpdatedLink(g.hash);
			if (!res.ok) { say(res.error); recoverEngine(); return; }
			const missing = await applyImportedBuild(res.build);
			setLinkGate(null);
			const kept = [
				res.build.atreeIds.length ? `${res.build.atreeIds.length} tree nodes` : null,
				res.build.tomes.filter(Boolean).length ? `${res.build.tomes.filter(Boolean).length} tomes` : null,
				res.build.aspects.filter(a => a[0]).length ? `${res.build.aspects.filter(a => a[0]).length} aspects` : null
			].filter(Boolean).join(', ');
			say(missing > 0
				? `Updated - ${missing} item(s) not in your database. ${kept ? `Kept ${kept}.` : ''}`
				: `Updated. ${kept ? `Kept ${kept}.` : 'Nothing was reset.'}`);
		} finally { setGateBusy('idle'); }
	};
	const runGearReset = async () => {
		const g = linkGate();
		if (!g || gateBusy() !== 'idle') return;
		setGateBusy('reset');
		say('Reading gear only…');
		try {
			const res = await convertGearOnly(g.hash);
			if (!res.ok) { say(res.error); recoverEngine(); return; }
			const st = res.build;
			const { index, norm } = itemIndex();
			const craftByHash = craftHashIndex();
			const weaponFound = st.weaponName ? index.get(norm(st.weaponName)) : null;
			const wType = String(weaponFound?.subType || st.weaponType || weaponSub() || 'bow').toLowerCase();
			const nb = EMPTY_BUILD();
			let missing = 0;
			const jobs: Promise<void>[] = [];
			EQ.forEach((s, i) => {
				const nm = st.equipment[i]; if (!nm) return;
				if (/^C[RI]-/.test(nm)) {
					const hash = cleanHash(nm);
					const known = craftByHash.get(hash);
					if (known) { nb[s] = { ...JSON.parse(JSON.stringify(known)), wbCraftHash: hash }; return; }
					jobs.push((async () => {
						const made = await craftedFromEngine(hash, s, wType);
						if (made) nb[s] = made; else missing++;
					})());
					return;
				}
				const f = index.get(norm(nm));
				if (f) nb[s] = JSON.parse(JSON.stringify(f));
				else {
					missing++;
					nb[s] = {
						displayName: nm, name: nm,
						type: s === 'weapon' ? 'weapon' : (['helmet', 'chestplate', 'leggings', 'boots'].includes(s) ? 'armour' : 'accessory'),
						subType: s === 'weapon' ? wType : SLOT_SUB[s], rarity: 'normal',
						requirements: { level: 0 }, powderSlots: 0, identifications: {}
					};
				}
			});
			if (jobs.length) { say('Decoding crafted gear…'); await Promise.all(jobs); }
			const p: Record<string, string[]> = {};
			POW.forEach((s, i) => p[s] = (st.powders[i] || '').match(/../g) || []);
			desiredTreeIds = [];
			setPowders(p);
			setPlayerLevel(st.level || 121);
			setGlobalState('activeAspects', EMPTY_ASPECTS() as any);
			setGlobalState('activeAtree', []);
			setGlobalState('activeBuild', nb as any);
			pendingExtra = null;
			markSpDirty();
			setTreeResetKey(k => k + 1);
			setHoveredNode(null);
			setLoadedBuildId(null); setLoadedBuildName(''); setLoadedBuildVersion(null);
			setLinkGate(null);
			setGearOnlyActive(true);
			forceFreshFrame();
			requestInput(buildInput());
			commit('Reset to gear only');
			say(missing > 0
				? `Gear reset done - ${missing} piece(s) not in your database. Tree, tomes and aspects were cleared.`
				: 'Gear reset done - tree, tomes and aspects were cleared.');
		} finally { setGateBusy('idle'); }
	};
	const runStripToGear = () => {
		if (stripping()) return;
		const cur = unwrap(globalState.activeBuild);
		const nb = EMPTY_BUILD();
		let kept = 0;
		for (const s of EQ) {
			const it = cur[s];
			if (it) { nb[s] = JSON.parse(JSON.stringify(it)); kept++; }
		}
		if (!kept) {
			say('There is no gear to keep - rebuilding the calculator instead.');
			recoverEngine();
			return;
		}
		setStripping(true);
		try {
			desiredTreeIds = [];
			setGlobalState('activeBuild', nb as any);
			setGlobalState('activeAspects', EMPTY_ASPECTS() as any);
			setGlobalState('activeAtree', []);
			pendingExtra = null;
			markSpDirty();
			setTreeResetKey(k => k + 1);
			setHoveredNode(null);
			setLinkGate(null);
			setGearOnlyActive(true);
			setLoadedBuildId(null); setLoadedBuildName(''); setLoadedBuildVersion(null);
			restartWithInput(buildInput(), 'Starting a brand-new calculator with gear only…');
			commit('Stripped to gear only');
			say(`Stripped to ${kept} gear piece(s) + powders - a brand-new calculator is starting.`);
		} finally {
			setStripping(false);
		}
	};
	const openSaveModal = () => {
		const id = loadedBuildId();
		const existing = id ? (props.currentPlayer?.builds || []).find((b: any) => b.id === id) : null;
		setBuildName(existing?.name || '');
		setBuildFolder(existing?.folder || '');
		setSaveOpen(true);
	};
	const doSave = async (mode: 'new' | 'update') => {
		const n = buildName().trim();
		if (!n) { say('Enter a name first.'); return; }
		const tree = classTree();
		const ids = desiredTreeIds.length ? [...desiredTreeIds] : getTreeIds();
		const core = {
			name: n, mainCategory: 'Builds', folder: buildFolder().trim(),
			category: weaponSub(),
			build: JSON.parse(JSON.stringify(unwrap(globalState.activeBuild))),
			powders: JSON.parse(JSON.stringify(powders())),
			skillpoints: { str: assignOf(0), dex: assignOf(1), int: assignOf(2), def: assignOf(3), agi: assignOf(4) },
			spExtra: { ...extraSp() },
			manualSp: extraTotal() > 0,
			level: playerLevel(),
			aspects: JSON.parse(JSON.stringify(unwrap(globalState.activeAspects))),
			atree: ids.map(id => tree.findIndex((x: any) => x.id === id)).filter(i => i >= 0),
			atreeIds: ids,
			wbHash: currentHash() || snapshot.hash,
			dataVersion: engineVersion() || null,
			summary: { hp: snapshot.hp, dps: snapshot.melee?.total || 0 }
		};
		const current = props.currentPlayer?.builds || [];
		if (mode === 'update' && loadedBuildId()) {
			const updated = current.map((b: any) => b.id === loadedBuildId()
				? { ...b, ...core, updatedAt: new Date().toISOString() }
				: b);
			await props.saveProfile({ builds: updated });
			setLoadedBuildName(n);
			setLoadedBuildVersion(engineVersion() || null);
			say('Build updated in your profile!');
		} else {
			const entry = { id: 'build_' + Date.now(), ...core, createdAt: new Date().toISOString() };
			await props.saveProfile({ builds: [...current, entry] });
			setLoadedBuildId(entry.id);
			setLoadedBuildName(n);
			setLoadedBuildVersion(engineVersion() || null);
			say('Saved to profile!');
		}
		setSaveOpen(false);
	};
	const buildStale = createMemo(() =>
		!!loadedBuildId() && !!loadedBuildVersion() && !!engineVersion() && loadedBuildVersion() !== engineVersion()
	);
	const refreshLoadedBuild = () => {
		const { index, norm } = itemIndex();
		const cur = unwrap(globalState.activeBuild);
		const nb = { ...cur };
		let changed = 0, missing = 0, kept = 0;
		for (const s of [...EQ, ...OUR_TOMES]) {
			const it = cur[s]; if (!it) continue;
			if (it.wbCraftHash || it.rarity === 'crafted' || it.tier === 'Crafted') { kept++; continue; }
			const f = index.get(norm(it.displayName || it.name));
			if (f) { nb[s] = JSON.parse(JSON.stringify(f)); changed++; }
			else missing++;
		}
		setGlobalState('activeBuild', nb as any);
		setLoadedBuildVersion(engineVersion() || null);
		forceFreshFrame();
		requestInput(buildInput());
		commit(`Updated items to ${engineVersion()}`);
		say(`Refreshed ${changed} item(s) to ${engineVersion()}${missing ? `, ${missing} not in DB (kept old)` : ''}${kept ? `, ${kept} crafted kept` : ''}. Save to store.`);
	};
	const folders = createMemo<string[]>(() => {
		const list: string[] = (props.currentPlayer?.builds || [])
			.filter((b: any) => b.mainCategory === 'Builds' && b.folder).map((b: any) => String(b.folder));
		return Array.from(new Set<string>(list)).sort();
	});

	const Slot = (p: { type: string; placeholder: string }) => {
		const item = () => globalState.activeBuild[p.type];
		const list = () => powders()[p.type] || [];
		const isTomeSlot = () => /tome/i.test(p.type);
		const slotName = () => {
			const it = item(); if (!it) return '';
			if (isTomeSlot()) return String(it.cleanName || it.displayName || it.name || '').replace(/[ÖŽÃ–\uFFFD]/g, '').trim();
			return it.displayName || it.name;
		};
		const hpDmg = () => {
			const it = item(); if (!it) return '';
			const sub = String(it.subType || '').toLowerCase();
			const isW = String(it.type || '').toLowerCase() === 'weapon' || ['bow', 'spear', 'wand', 'dagger', 'relik'].includes(sub);
			if (isW) return `⚔ ${Math.floor(it.averageDps || 0)}`;
			const v = it.identifications?.rawHealth;
			const extra = typeof v === 'object' ? (v?.max ?? v?.raw ?? 0) : (Number(v) || 0);
			return `♥ ${Math.floor((it.base?.baseHealth || it.health || 0) + extra)}`;
		};
		return (
			<div class="wb-equip-slot relative group min-w-0" onClick={() => { claimHistoryScope(); setActiveSlot(p.type); setModalSearch(''); }}>
				<img src={slotImg(p.type, item())} class={`wb-equip-icon shrink-0 ${item() ? '' : 'opacity-20 grayscale'}`} />
				<div class="flex flex-col flex-1 justify-center min-w-0">
					<Show when={item()} fallback={<span class="text-xs text-slate-500 truncate">{p.placeholder}</span>}>
						<div class="flex justify-between items-start gap-2 font-wynncraft mb-0.5">
							<span class={`text-[12px] font-bold shrink-0 ${hpDmg().startsWith('♥') ? 'text-[#ff5555]' : 'text-[#ffff55]'}`}>{hpDmg()}</span>
							<span class="font-bold text-right break-words leading-tight text-[11px] min-w-0" style={{ color: rarityColor(item().rarity || item().tier) }}>{slotName()}</span>
						</div>
						<div class="flex justify-between items-center font-wynncraft">
							<span class="text-[11px] font-bold text-white">Lv. {item().requirements?.level || 0}</span>
							<Show when={item().powderSlots > 0}>
								<div class="flex gap-1 items-center bg-[#111] px-1.5 py-0.5 rounded border border-[#333] hover:border-white cursor-pointer ml-auto"
									onClick={(e) => { e.stopPropagation(); setPowderSlot(p.type); }}>
									<Show when={list().length > 0} fallback={<span class="text-slate-500 text-[9px]">0/{item().powderSlots}</span>}>
										<For each={list()}>{pw => <span class="text-[12px] font-bold font-wynncraft uppercase" style={{ color: powColor(pw) }}>{pw}</span>}</For>
									</Show>
								</div>
							</Show>
						</div>
					</Show>
				</div>
				<Show when={item()}>
					<button onClick={(e) => {
						e.stopPropagation();
						const nm = slotName() || p.placeholder;
						setGlobalState('activeBuild', p.type, undefined);
						setPowders(x => ({ ...x, [p.type]: [] }));
						commit(`Removed ${nm}`);
					}}
						class="absolute top-[3px] left-[3px] p-[3px] rounded bg-[#1a1c1d]/95 border border-rose-500/50 text-rose-400 hover:bg-rose-500 hover:text-white transition-colors">
						<X size={10} />
					</button>
				</Show>
			</div>
		);
	};
	const pctOf = (v: number, mult = 1) => {
		const s = Math.min(Math.max(v, 0), 150);
		if (s <= 0) return '0.0';
		const r = 0.9908;
		return (((r / (1 - r) * (1 - Math.pow(r, s))) / 100) * mult * 100).toFixed(1);
	};
	const SpBox = (p: { k: SpKey; i: number; img: string; label: string; color: string; pct: string }) => {
		const extra = () => extraOf(p.k);
		const short = () => baselineReady() && totalSp(p.i) < (Number(reqs()[p.k]) || 0);
		return (
			<div class={`sp-box ${extra() > 0 ? 'sp-manual' : ''} ${short() ? 'sp-short' : ''}`}>
				<div class="flex items-center gap-1.5 font-bold mb-1 text-[11px] min-w-0 w-full justify-center" style={{ color: p.color }}>
					<img src={p.img} class="w-[14px] h-[14px] shrink-0" style={{ 'image-rendering': 'pixelated' }} /> <span class="truncate">{p.label}</span>
				</div>
				<span class={`text-[18px] font-bold font-wynncraft ${short() ? 'text-[#ff5555]' : 'text-white'}`}>{totalSp(p.i)}</span>
				<div class="flex justify-between w-full px-1 mt-1 text-[10px]">
					<span>Assign:</span>
					<input
						type="number" class="sp-assign" value={assignOf(p.i)} disabled={!baselineReady()}
						min={floorFor(p.i)} max={ceilFor(p.i)}
						title={baselineReady()
							? `Minimum ${floorFor(p.i)} · maximum ${ceilFor(p.i)} with your remaining points`
							: 'Waiting for the calculator'}
						onInput={e => setAssign(p.i, Number(e.currentTarget.value))}
						onBlur={e => { e.currentTarget.value = String(assignOf(p.i)); }}
					/>
				</div>
				<div class="flex justify-between w-full px-1 text-[10px]">
					<span class="text-slate-400">Bonus:</span>
					<span class={bonusOf(p.i) >= 0 ? 'text-[#55ff55]' : 'text-[#ff5555]'}>{bonusOf(p.i) >= 0 ? '+' : ''}{bonusOf(p.i)}</span>
				</div>
				<div class="flex justify-between w-full px-1 text-[10px]"><span class="text-slate-400">Req:</span><span class="text-white">{Number(reqs()[p.k]) || 0}</span></div>
				<div class="flex items-center justify-center gap-1 w-full mt-1.5 pt-1.5 border-t border-[#222]"
					title="Place your spare skill points by hand. Cannot pass the level budget or drop below the requirement. Cleared when the build changes.">
					<button class="sp-step" onClick={() => bumpSp(p.i, -1)} disabled={!canRemove(p.i)} aria-label={`Remove a manual ${p.label} point`}>
						<ChevronDown size={11} />
					</button>
					<span class={`text-[10px] font-black font-mono w-6 text-center ${extra() > 0 ? 'text-[#55ff55]' : 'text-slate-600'}`}>+{extra()}</span>
					<button class="sp-step" onClick={() => bumpSp(p.i, 1)} disabled={!canAdd(p.i)} aria-label={`Add a manual ${p.label} point`}>
						<ChevronUp size={11} />
					</button>
				</div>
				<div class="text-[9px] text-white font-bold mt-1.5 text-center">{p.pct}</div>
			</div>
		);
	};
	const btn = 'wb-btn px-4 py-2 text-xs font-bold flex items-center gap-1.5';
	const tabPanel = (id: string): JSX.CSSProperties => ({
		position: 'absolute', inset: '0',
		visibility: activeTab() === id ? 'visible' : 'hidden',
		opacity: activeTab() === id ? '1' : '0',
		'pointer-events': activeTab() === id ? 'auto' : 'none'
	});
	const healthChip = () => {
		const h = engineHealth();
		if (engineStatus() !== 'ready') return { text: engineStatus() === 'loading' ? 'Engine loading…' : 'Engine offline', color: '#fbbf24', icon: 'warn' as const };
		if (h === 'recovering') return { text: 'Rebuilding engine…', color: '#38bdf8', icon: 'spin' as const };
		if (h === 'error') return { text: 'Engine stalled', color: '#fb7185', icon: 'warn' as const };
		if (h === 'busy') return { text: 'Calculating…', color: '#55ff55', icon: 'spin' as const };
		return { text: `Wynnbuilder ${engineVersion()}`, color: '#34d399', icon: 'ok' as const };
	};

	return (
		<div ref={rootRef}
			class={`h-full w-full animate-fade-in p-4 md:p-6 overflow-y-auto wynn-scrollbar relative text-[#dcdcdc]${flat() ? ' wb-flat' : ''}`}
			onPointerEnter={claimHistoryScope}
			onPointerDown={claimHistoryScope}
			onFocusIn={claimHistoryScope}>
			<Styles />
			<Show when={powderGuideOpen()}>
				<PowderGuide primaryColor={props.primaryColor} powders={powders()} onClose={() => setPowderGuideOpen(false)} />
			</Show>
			<Show when={activeSlot()}>
				<div class="fixed inset-y-0 right-0 left-0 md:left-64 z-[100] flex items-center justify-center p-4 sm:p-8">
					<div class="absolute inset-0 bg-black/80 backdrop-blur-sm" onClick={() => setActiveSlot(null)} />
					<div class="relative bg-[#181a1b] border border-[#2e3033] rounded-md w-full max-w-6xl max-h-full flex flex-col shadow-2xl overflow-hidden">
						<div class="p-3 border-b border-[#2e3033] bg-[#1a1c1d]">
							<div class="relative max-w-xl mx-auto flex items-center">
								<Search size={16} class="absolute left-3 text-slate-400" />
								<input ref={el => setTimeout(() => el.focus(), 40)} type="text"
									placeholder={`Search ${TOME_LABEL[activeSlot()!] || activeSlot()}…`}
									value={modalSearch()} onInput={e => setModalSearch(e.currentTarget.value)}
									class="w-full bg-[#111] border border-[#444] text-white rounded py-2 pl-9 pr-3 text-sm font-bold outline-none focus:border-slate-300" />
							</div>
						</div>
						<div class="flex-1 overflow-y-auto p-4 bg-[#0f1115] wynn-scrollbar">
							<Show when={engineDbReady()} fallback={
								<div class="h-40 flex items-center justify-center text-slate-500 font-bold uppercase tracking-widest gap-2">
									<RefreshCw size={16} class="animate-spin" /> Loading engine items…
								</div>
							}>
								<Show when={modalItems().length > 0} fallback={<div class="h-40 flex items-center justify-center text-slate-600 font-bold uppercase tracking-widest">No matching items</div>}>
									<div class="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-4">
										<For each={modalItems()}>{it => (
											<div class="cursor-pointer hover:scale-[1.02] transition-transform flex justify-center" style={{ zoom: 0.8 }} onClick={() => equip(it)}>
												<WynncraftCard item={it} />
											</div>
										)}</For>
									</div>
								</Show>
							</Show>
						</div>
					</div>
				</div>
			</Show>
			<Show when={powderSlot()}>
				<div class="fixed inset-0 z-[200] flex items-center justify-center bg-black/60 backdrop-blur-sm" onClick={() => setPowderSlot(null)}>
					<div class="bg-[#181a1b] border border-[#2e3033] rounded-lg p-6 flex flex-col gap-4 min-w-[320px]" onClick={e => e.stopPropagation()}>
						<h3 class="text-white font-bold text-center text-sm tracking-widest uppercase font-wynncraft">Manage Powders</h3>
						<div class="flex gap-2 justify-center bg-[#111] p-4 rounded border border-[#333] min-h-[64px]">
							<For each={Array.from({ length: globalState.activeBuild[powderSlot()!]?.powderSlots || 0 })}>{(_, i) => (
								<div onClick={() => {
									setPowders(p => { const c = [...(p[powderSlot()!] || [])]; c.splice(i(), 1); return { ...p, [powderSlot()!]: c }; });
									commit('Removed a powder', 'pow');
								}}
									class="w-8 h-8 rounded border border-[#444] flex items-center justify-center cursor-pointer hover:border-red-500"
									style={{ 'background-color': (powders()[powderSlot()!] || [])[i()] ? powColor((powders()[powderSlot()!] || [])[i()]) : '#1a1a1a' }}>
									<span class="font-wynncraft font-bold text-black text-xs uppercase">{(powders()[powderSlot()!] || [])[i()] || ''}</span>
								</div>
							)}</For>
						</div>
						<For each={['E', 'T', 'W', 'F', 'A']}>{el => (
							<div class="flex items-center gap-2">
								<img src={`/wynncraft/Items/Element/${{ E: 'earth', T: 'thunder', W: 'water', F: 'fire', A: 'air' }[el]}.png`} class="w-6 h-6" style={{ 'image-rendering': 'pixelated' }} />
								<div class="flex gap-1.5 ml-2">
									<For each={[1, 2, 3, 4, 5, 6, 7]}>{t => (
										<button onClick={() => {
											setPowders(p => {
												const s = powderSlot()!; const c = [...(p[s] || [])];
												if (c.length < (globalState.activeBuild[s]?.powderSlots || 0)) c.push(`${el}${t}`.toLowerCase());
												return { ...p, [s]: c };
											});
											commit(`Powder ${el}${t}`, 'pow');
										}} class="w-6 h-6 rounded border border-black/50 font-bold text-black text-xs hover:scale-110 font-wynncraft"
											style={{ 'background-color': powColor(`${el}${t}`) }}>{t}</button>
									)}</For>
								</div>
							</div>
						)}</For>
						<div class="flex gap-2">
							<button onClick={() => { setPowderSlot(null); setPowderGuideOpen(true); }}
								class="flex-1 py-2 bg-[#111] border border-[#444] rounded text-slate-300 font-bold text-xs hover:text-white hover:border-[#666] flex items-center justify-center gap-1.5">
								<BookOpen size={13} /> Powder Guide
							</button>
							<button onClick={() => setPowderSlot(null)} class="flex-1 py-2 bg-[#222] border border-[#555] rounded text-white font-bold hover:bg-[#333]">Done</button>
						</div>
					</div>
				</div>
			</Show>
			<Show when={saveOpen()}>
				<div class="fixed inset-0 z-[200] flex items-center justify-center bg-black/60 backdrop-blur-sm" onClick={() => setSaveOpen(false)}>
					<div class="bg-[#181a1b] border border-[#2e3033] rounded-lg p-6 flex flex-col gap-4 w-full max-w-sm mx-4" onClick={e => e.stopPropagation()}>
						<div class="flex justify-between items-center">
							<h3 class="text-white font-bold tracking-widest uppercase text-sm">{loadedBuildId() ? 'Update Build' : 'Save Build'}</h3>
							<button onClick={() => setSaveOpen(false)} class="text-slate-400 hover:text-white"><X size={18} /></button>
						</div>
						<input type="text" placeholder="Build name" value={buildName()} onInput={e => setBuildName(e.currentTarget.value)} autofocus class="wb-input w-full py-2 px-3 text-sm" />
						<div class="flex flex-wrap gap-2">
							<button onClick={() => setBuildFolder('')} class={`px-3 py-1.5 text-xs font-bold rounded border ${buildFolder() === '' ? 'border-slate-400 text-white' : 'bg-[#111] border-[#333] text-slate-400'}`}>Uncategorized</button>
							<For each={folders()}>{f => <button onClick={() => setBuildFolder(f)} class={`px-3 py-1.5 text-xs font-bold rounded border ${buildFolder() === f ? 'border-slate-400 text-white' : 'bg-[#111] border-[#333] text-slate-400'}`}>{f}</button>}</For>
						</div>
						<input type="text" placeholder="Or new folder…" value={buildFolder()} onInput={e => setBuildFolder(e.currentTarget.value)} class="wb-input w-full py-2 px-3 text-sm" />
						<Show when={extraTotal() > 0}>
							<p class="text-[11px] text-emerald-300/90 leading-relaxed bg-emerald-500/8 border border-emerald-500/25 rounded-lg p-2.5">
								Your {extraTotal()} manual skill point{extraTotal() === 1 ? '' : 's'} will be saved with this build.
							</p>
						</Show>
						<Show when={loadedBuildId()} fallback={
							<div class="flex justify-end gap-2 pt-3 border-t border-[#333]">
								<button class={btn} onClick={() => setSaveOpen(false)}>Cancel</button>
								<button class="px-4 py-2 text-xs font-bold rounded bg-emerald-600/20 text-emerald-400 border border-emerald-500/50 hover:bg-emerald-600/40" onClick={() => doSave('new')}>Save</button>
							</div>
						}>
							<p class="text-[11px] text-slate-400 leading-relaxed">
								You are editing <strong class="text-white">{loadedBuildName()}</strong>. Update it in place, or keep the original and save a copy.
							</p>
							<div class="flex flex-col gap-2 pt-3 border-t border-[#333]">
								<button class="px-4 py-2 text-xs font-bold rounded bg-emerald-600/20 text-emerald-400 border border-emerald-500/50 hover:bg-emerald-600/40" onClick={() => doSave('update')}>Update Existing</button>
								<button class="px-4 py-2 text-xs font-bold rounded bg-blue-600/20 text-blue-400 border border-blue-500/50 hover:bg-blue-600/40" onClick={() => doSave('new')}>Save as New Copy</button>
								<button class={btn + ' justify-center'} onClick={() => setSaveOpen(false)}>Cancel</button>
							</div>
						</Show>
					</div>
				</div>
			</Show>
			<Show when={importOpen()}>
				<div class="fixed inset-0 z-[200] flex items-center justify-center bg-black/60 backdrop-blur-sm" onClick={() => setImportOpen(false)}>
					<div class="bg-[#181a1b] border border-[#2e3033] rounded-lg p-6 flex flex-col gap-4 w-full max-w-lg mx-4" onClick={e => e.stopPropagation()}>
						<h3 class="text-white font-bold tracking-widest uppercase text-sm">Import Build URL</h3>
						<input type="text" placeholder="https://wynnbuilder.github.io/#…" value={importText()} onInput={e => setImportText(e.currentTarget.value)} autofocus class="wb-input w-full py-2 px-3 text-sm" />
						<p class="text-[10px] text-slate-500 leading-relaxed">
							Links are read in a separate throwaway calculator. FULL import keeps your ability tree, tomes,
							aspects and skill points. If a build ever stalls the calculator you can strip it back to gear only
							from the red banner.
						</p>
						<div class="flex justify-end gap-2 pt-3 border-t border-[#333]">
							<button class={btn} onClick={() => setImportOpen(false)}>Cancel</button>
							<button class="px-4 py-2 text-xs font-bold rounded bg-indigo-600/20 text-indigo-400 border border-indigo-500/50 hover:bg-indigo-600/40"
								onClick={() => { const t = importText(); setImportOpen(false); setImportText(''); doImportHash(t); }}>Import</button>
						</div>
					</div>
				</div>
			</Show>

			{/* TOP BAR - the one place the flat theme adds a mild accent gradient */}
			<div class={`wb-toolbar flex justify-between items-center border p-2 flex-wrap gap-2 ${flat() ? '' : 'bg-[#1a1c1d] border-[#2e3033] rounded-lg shadow-md'}`}
				style={flat() ? {
					background: `linear-gradient(100deg, ${props.primaryColor}1f, rgba(26,28,29,.96) 42%, rgba(34,211,238,.10))`,
					'border-color': `${props.primaryColor}44`,
					'border-left': `3px solid ${props.primaryColor}`,
					'box-shadow': `0 10px 26px -18px rgba(0,0,0,.9), 0 0 14px ${props.primaryColor}1a`
				} : {}}>
				<div class="flex gap-2 flex-wrap items-center">
					<button class={btn} onClick={openSaveModal}><Save size={15} /> {loadedBuildId() ? 'Save / Update' : 'Save to Profile'}</button>
					<button class={btn} onClick={copyUrl}><Download size={14} /> Export URL</button>
					<button class={btn} onClick={() => { setImportText(''); setImportOpen(true); }} disabled={importing() || gateBusy() !== 'idle' || stripping()}><Upload size={14} /> Import URL</button>
					<button class={btn} onClick={resetAll}><RotateCcw size={14} /> Reset</button>
					{/* CHANGE HISTORY */}
					<div class="flex items-center gap-1 rounded border border-[#3a3a3a] bg-[#0d0f11] px-1 py-0.5">
						<button class="hist-btn" onClick={doUndo} disabled={undoDepth() === 0}
							title={undoDepth() ? `Undo (Ctrl+Z / mouse back) · ${undoLabel()}` : 'Nothing to undo yet'}>
							<IconUndo />
							<span class="text-[10px] font-black font-mono">{undoDepth()}</span>
						</button>
						<div class="w-px h-4 bg-[#2e3033]" />
						<button class="hist-btn" onClick={doRedo} disabled={redoDepth() === 0}
							title={redoDepth() ? `Redo (Ctrl+Y / mouse forward) · ${redoLabel()}` : 'Nothing to redo'}>
							<IconRedo />
							<span class="text-[10px] font-black font-mono">{redoDepth()}</span>
						</button>
					</div>
				</div>
				<div class="flex items-center gap-3 px-1 flex-wrap justify-end">
					<Show when={flash()}><span class="text-xs font-bold" style={{ color: props.primaryColor }}>{flash()}</span></Show>
					<button class="flex items-center gap-2 text-xs font-bold" style={{ color: healthChip().color }} onClick={() => setShowDiag(v => !v)} title="Engine diagnostics">
						<Show when={healthChip().icon === 'ok'}><CheckCircle size={15} /></Show>
						<Show when={healthChip().icon === 'warn'}><AlertTriangle size={15} /></Show>
						<Show when={healthChip().icon === 'spin'}><RefreshCw size={15} class="animate-spin" /></Show>
						{healthChip().text}
					</button>
					<div class="w-px h-6 bg-[#2e3033]" />
					<button class={`px-3 py-1.5 text-[11px] font-bold flex items-center gap-1.5 rounded border transition-colors ${stalled() ? 'bg-rose-500/15 border-rose-500/50 text-rose-300 hover:bg-rose-500/25' : 'bg-[#111] border-[#3a3a3a] text-slate-400 hover:text-white hover:border-[#666]'}`}
						onClick={() => recoverEngine()} title="Throw away the hidden calculator and build a brand-new one with the same build.">
						<RefreshCw size={13} class={rebuilding() ? 'animate-spin' : ''} /> Recover Engine
					</button>
				</div>
			</div>
			<div class="mt-1.5 mb-4 flex justify-end">
				<p class="text-[10px] text-slate-500 leading-relaxed text-right max-w-2xl flex items-start gap-1.5 justify-end">
					<Info size={11} class="shrink-0 mt-[2px] text-slate-600" />
					<span>Every number comes from a hidden Wynnbuilder calculator. Ctrl+Z / mouse back undoes your last change.</span>
				</p>
			</div>
			<Show when={linkGate()}>
				<div class="mb-4 rounded-lg border-2 border-amber-500/60 bg-amber-900/25 p-4 flex flex-col gap-3 shadow-[0_0_24px_rgba(245,158,11,0.12)]">
					<div class="flex items-start gap-3 flex-wrap">
						<ShieldAlert size={20} class="text-amber-300 shrink-0 mt-0.5" />
						<div class="flex-1 min-w-[240px]">
							<h3 class="text-amber-200 text-sm font-black uppercase tracking-widest">
								{linkGate()!.unreadable ? 'This link could not be read' : 'This link is from an older game version'}
							</h3>
							<p class="text-amber-100/85 text-[12px] leading-relaxed mt-1">
								<Show when={linkGate()!.info} fallback={
									<>The calculator could not decode this link. Your current build has <strong class="text-white">not</strong> been touched.</>
								}>
									<>
										Link data <strong class="text-white">{linkGate()!.info!.fromName}</strong>, your engine
										<strong class="text-white"> {linkGate()!.info!.toName}</strong>. Your current build has
										<strong class="text-white"> not</strong> been touched - pick what you want to do.
									</>
								</Show>
							</p>
						</div>
						<button class={btn} onClick={() => { setLinkGate(null); say('Cancelled. Nothing was changed.'); }}>
							<X size={13} /> Cancel
						</button>
					</div>
					<div class="grid grid-cols-1 md:grid-cols-2 gap-3">
						<div class="rounded-lg border border-emerald-500/45 bg-emerald-500/10 p-3 flex flex-col gap-2">
							<span class="text-[11px] font-black uppercase tracking-widest text-emerald-300 flex items-center gap-1.5">
								<ArrowUpCircle size={13} /> Update - keep everything
							</span>
							<p class="text-[11px] text-emerald-100/85 leading-relaxed flex-1">
								Lets the calculator migrate the link, then imports gear, powders, <strong class="text-white">ability tree,
									tomes, aspects and skill points</strong>. Nothing is deleted. A migrated tree may need a quick check.
							</p>
							<button onClick={runFullUpdate} disabled={gateBusy() !== 'idle'}
								class="w-full flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-black uppercase tracking-widest rounded border border-emerald-500/60 bg-emerald-600/30 text-emerald-100 hover:bg-emerald-600/50 transition-colors disabled:opacity-60">
								<RefreshCw size={14} class={gateBusy() === 'update' ? 'animate-spin' : ''} />
								{gateBusy() === 'update' ? 'Updating…' : 'Update & keep everything'}
							</button>
						</div>
						<div class="rounded-lg border border-rose-500/45 bg-rose-500/10 p-3 flex flex-col gap-2">
							<span class="text-[11px] font-black uppercase tracking-widest text-rose-300 flex items-center gap-1.5">
								<Trash2 size={13} /> Reset - gear only
							</span>
							<p class="text-[11px] text-rose-100/85 leading-relaxed flex-1">
								Keeps ONLY armour, accessories, weapon and powders. Sets the
								<strong class="text-white"> ability tree, all tomes, all aspects and assigned skill points to 0 / empty</strong>.
							</p>
							<button onClick={runGearReset} disabled={gateBusy() !== 'idle'}
								class="w-full flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-black uppercase tracking-widest rounded border border-rose-500/60 bg-rose-600/25 text-rose-100 hover:bg-rose-600/45 transition-colors disabled:opacity-60">
								<RefreshCw size={14} class={gateBusy() === 'reset' ? 'animate-spin' : ''} />
								{gateBusy() === 'reset' ? 'Resetting…' : 'Reset to gear only'}
							</button>
						</div>
					</div>
					<div class="flex items-center gap-2 flex-wrap border-t border-amber-500/25 pt-2.5">
						<button class={btn} onClick={() => window.open('https://wynnbuilder.github.io/builder/#' + linkGate()!.hash, '_blank')}>
							<ExternalLink size={13} /> Update on Wynnbuilder
						</button>
						<span class="text-[10px] text-amber-100/60 leading-relaxed">
							Opens the site in your default browser. Let it update there, copy the new link and import that for a clean full import.
						</span>
					</div>
				</div>
			</Show>
			<Show when={gearOnlyActive()}>
				<div class="mb-4 flex flex-wrap items-center justify-between gap-3 bg-rose-500/10 border border-rose-500/35 rounded-lg px-4 py-2.5">
					<span class="flex items-center gap-2 text-xs font-bold text-rose-200">
						<ShieldAlert size={14} /> Gear-only mode - ability tree, tomes, aspects and skill points are empty. Rebuild them, then save.
					</span>
					<button onClick={() => setGearOnlyActive(false)}
						class="flex items-center gap-1.5 px-3 py-1.5 rounded border border-[#444] bg-[#111] text-[10px] font-bold text-slate-300 hover:text-white hover:border-[#666] transition-colors">
						<X size={12} /> Dismiss
					</button>
				</div>
			</Show>
			<Show when={loadedBuildId()}>
				<div class="mb-4 flex flex-wrap items-center justify-between gap-3 bg-amber-500/10 border border-amber-500/30 rounded-lg px-4 py-2.5">
					<span class="flex items-center gap-2 text-xs font-bold text-amber-300">
						<Save size={14} /> Editing saved build: <span class="text-white">{loadedBuildName()}</span>
					</span>
					<button
						onClick={() => { setLoadedBuildId(null); setLoadedBuildName(''); setLoadedBuildVersion(null); say('Detached - saving will create a new build.'); }}
						class="flex items-center gap-1.5 px-3 py-1.5 rounded border border-[#444] bg-[#111] text-[10px] font-bold text-slate-300 hover:text-white hover:border-[#666] transition-colors">
						<Unlink size={12} /> Detach as new
					</button>
				</div>
			</Show>
			<Show when={buildStale()}>
				<div class="mb-4 flex flex-wrap items-center justify-between gap-3 bg-sky-500/10 border border-sky-500/30 rounded-lg px-4 py-2.5">
					<span class="flex items-center gap-2 text-xs font-bold text-sky-300">
						<AlertTriangle size={14} /> Game data updated: saved on <span class="text-white">{loadedBuildVersion()}</span>, engine is now <span class="text-white">{engineVersion()}</span>.
					</span>
					<button onClick={refreshLoadedBuild}
						class="flex items-center gap-1.5 px-3 py-1.5 rounded border border-sky-500/50 bg-sky-500/15 text-[10px] font-bold text-sky-200 hover:bg-sky-500/30 transition-colors">
						<RefreshCw size={12} /> Update build to {engineVersion()}
					</button>
				</div>
			</Show>
			<Show when={engineNotice()}>
				<div class="mb-4 bg-sky-900/25 border border-sky-500/40 rounded-lg p-2.5 flex items-center gap-2.5">
					<RefreshCw size={14} class="text-sky-300 animate-spin shrink-0" />
					<span class="text-sky-200 text-xs font-semibold">{engineNotice()}</span>
					<span class="text-sky-400/70 text-[10px] ml-auto shrink-0">Your gear and powders are kept.</span>
				</div>
			</Show>
			<Show when={showDiag()}>
				<div class="mb-4 wb-panel p-3 flex flex-wrap items-center gap-x-6 gap-y-2 text-[11px] font-mono">
					<span class="flex items-center gap-1.5 font-bold text-slate-400 uppercase tracking-widest"><Zap size={12} /> Engine</span>
					<span class="text-slate-400">state <span class="text-white font-bold">{engineHealth()}</span></span>
					<span class="text-slate-400">drives <span class="text-white font-bold">{engineDiag().drives}</span></span>
					<span class="text-slate-400">restarts <span class="text-white font-bold">{engineDiag().resets}</span></span>
					<span class="text-slate-400">last calc <span class="text-white font-bold">{engineDiag().lastMs}ms</span></span>
					<span class="text-slate-400">history <span class="text-white font-bold">{undoDepth()} / {redoDepth()}</span></span>
				</div>
			</Show>
			<Show when={engineError()}>
				<div class="mb-4 bg-rose-900/30 border border-rose-500/40 rounded-lg p-3 flex flex-col gap-3">
					<div class="flex items-start justify-between gap-3 flex-wrap">
						<span class="text-rose-200 text-xs font-semibold flex items-start gap-2 flex-1 min-w-[220px]">
							<AlertTriangle size={14} class="shrink-0 mt-0.5" />
							<span>{engineError()}</span>
						</span>
						<div class="flex gap-2 flex-wrap shrink-0">
							<Show when={equippedCount() > 0} fallback={
								<button class={btn} onClick={() => recoverEngine()} disabled={stripping()}>
									<RefreshCw size={13} class={rebuilding() ? 'animate-spin' : ''} /> Rebuild calculator
								</button>
							}>
								<button onClick={runStripToGear} disabled={stripping() || gateBusy() !== 'idle'}
									class="flex items-center gap-1.5 px-4 py-2 text-xs font-black uppercase tracking-widest rounded border border-rose-500/60 bg-rose-600/30 text-rose-100 hover:bg-rose-600/50 transition-colors disabled:opacity-60">
									<Show when={stripping()} fallback={<Trash2 size={13} />}>
										<RefreshCw size={13} class="animate-spin" />
									</Show>
									{stripping() ? 'Stripping…' : 'Strip tree / aspects / tomes'}
								</button>
							</Show>
							<button class={btn} onClick={() => window.open('https://wynnbuilder.github.io/', '_blank')}>
								<ExternalLink size={13} /> Open site
							</button>
						</div>
					</div>
					<Show when={equippedCount() > 0}>
						<div class="rounded-lg border border-rose-500/40 bg-rose-500/10 p-2.5 text-[11px] text-rose-100 leading-relaxed">
							A plain rebuild re-applies the same build, so it can stall again.
							<strong class="text-white"> Strip</strong> keeps ONLY your {equippedCount()} equipped piece(s) and their powders,
							sets the <strong class="text-white">ability tree, all tomes, all aspects and assigned skill points to 0 / empty</strong>,
							throws this stuck calculator away and starts a <strong class="text-white">brand-new one</strong>.
							Nothing is stripped until you press it - this banner stays put until you do.
						</div>
					</Show>
				</div>
			</Show>

			<div class="max-w-[1440px] mx-auto grid grid-cols-12 gap-5 items-start">
				<div class="flex flex-col gap-4 min-w-0" style={{ 'grid-column': `span ${leftSpan()}` }}>
					<div class="grid grid-cols-2 gap-3">
						<div class="flex flex-col gap-2.5 min-w-0">
							<Slot type="helmet" placeholder="No helmet" /><Slot type="chestplate" placeholder="No chestplate" />
							<Slot type="leggings" placeholder="No leggings" /><Slot type="boots" placeholder="No boots" />
							<Slot type="weapon" placeholder="No weapon" />
						</div>
						<div class="flex flex-col gap-2.5 min-w-0">
							<Slot type="ring1" placeholder="No ring" /><Slot type="ring2" placeholder="No ring" />
							<Slot type="bracelet" placeholder="No bracelet" /><Slot type="necklace" placeholder="No necklace" />
							<div class="flex items-end justify-between gap-2 mt-auto pl-1 flex-wrap">
								<span class="flex items-center gap-2 text-sm font-bold text-white pb-1.5">Level:
									<input type="number" value={playerLevel()}
										onInput={e => { const v = Number(e.currentTarget.value) || 121; setPlayerLevel(v); commit(`Level ${v}`, 'lvl'); }}
										class="wb-input w-[62px] text-center font-bold" />
								</span>
								<div class="flex flex-col gap-1.5 shrink-0">
									<button onClick={() => setPowderGuideOpen(true)}
										class="flex items-center gap-1.5 px-2.5 py-1.5 rounded border border-[#444] bg-[#111] text-[10px] font-bold text-slate-300 hover:text-white hover:border-[#666] transition-colors"
										title="How powders and powder specials work">
										<BookOpen size={12} /> Powders
									</button>
								</div>
							</div>
						</div>
					</div>
					<div class={`grid gap-1.5 ${rebuilding() && hasGear() ? 'recalc' : ''}`}
						style={{ 'grid-template-columns': `repeat(${spCols()}, minmax(0, 1fr))` }}>
						<SpBox k="str" i={0} img="/wynncraft/Items/Req/strength.png" label="Strength" color="#55ff55" pct={`${pctOf(totalSp(0))}% damage`} />
						<SpBox k="dex" i={1} img="/wynncraft/Items/Req/dexterity.png" label="Dexterity" color="#ffff55" pct={`${pctOf(totalSp(1))}% crit`} />
						<SpBox k="int" i={2} img="/wynncraft/Items/Req/intelligence.png" label="Intelligence" color="#55ffff" pct={`${pctOf(totalSp(2), 0.5 / 0.8265)}% cost`} />
						<SpBox k="def" i={3} img="/wynncraft/Items/Req/defence.png" label="Defense" color="#ff5555" pct={`${pctOf(totalSp(3), 0.867)}% resist`} />
						<SpBox k="agi" i={4} img="/wynncraft/Items/Req/agility.png" label="Agility" color="#ffffff" pct={`${pctOf(totalSp(4), 0.951)}% dodge`} />
					</div>
					<div class="flex flex-col gap-1">
						<div class={`text-center py-2 rounded text-[13px] font-bold border ${overSp() ? 'border-[#ff5555] text-[#ff5555] bg-[#1a1c1d]' : 'border-[#2e3033] text-slate-300 bg-[#1a1c1d]'}`}>
							<Show when={overSp()} fallback={
								<span>
									Assigned {usedTotal()}{extraTotal() > 0 ? ` (incl. ${extraTotal()} manual)` : ''} skillpoints · {spareLeft()} remaining
								</span>
							}>
								<span class="flex items-center justify-center gap-2"><AlertTriangle size={15} /> Needs {usedTotal()} SP but only {available()} available</span>
							</Show>
						</div>
						<Show when={!baselineReady() && hasGear()}>
							<p class="text-[10px] text-slate-500 text-center leading-relaxed">Reading the build's own skill points - manual controls unlock in a moment.</p>
						</Show>
						<Show when={baselineReady() && !overSp() && spareLeft() > 0}>
							<p class="text-[10px] text-slate-500 text-center leading-relaxed">
								{spareLeft()} spare point{spareLeft() === 1 ? '' : 's'} - use ▲ / ▼ or type in Assign. Requirements are the floor, {available()} is the ceiling.
							</p>
						</Show>
						<Show when={extraTotal() > 0}>
							<div class="flex items-center justify-center gap-2">
								<span class="text-[10px] font-bold text-emerald-400/90">
									{extraTotal()} manual point{extraTotal() === 1 ? '' : 's'} placed
								</span>
								<button onClick={clearExtras}
									class="text-[9px] font-black uppercase tracking-widest text-slate-500 hover:text-rose-400 transition-colors">
									Clear manual
								</button>
							</div>
						</Show>
					</div>
					<div class="wb-panel p-2 flex flex-col gap-2">
						<div class="text-[11px] font-bold text-slate-400 border-b border-[#2e3033] pb-1 px-2 flex items-center gap-1.5"><Sparkles size={12} /> Ability Boosts</div>
						<Show when={staticBoosts().length > 0} fallback={<span class="text-[11px] text-slate-600 px-2 pb-1">Loading boosts…</span>}>
							<div class="flex flex-wrap justify-center gap-1.5 px-2 pb-1">
								<For each={staticBoosts()}>{b => (
									<div class={`ability-boost ${b.on ? 'active' : ''}`} style={{ color: b.on ? '#55ff55' : (BOOST_COLOR[b.key.slice(2)] || '#aaaaaa') }} onClick={() => toggleBoost(b.key)}>{b.label}</div>
								)}</For>
							</div>
						</Show>
						<Show when={toggleBoosts().length > 0}>
							<div class="text-[11px] font-bold text-slate-400 border-y border-[#2e3033] py-1 px-2 flex items-center gap-1.5"><ToggleRight size={12} /> Ability Toggles</div>
							<div class="flex flex-wrap justify-center gap-1.5 px-2 pb-1">
								<For each={toggleBoosts()}>{b => (
									<div class={`ability-boost ${b.on ? 'active' : ''}`} style={{ color: b.on ? '#55ff55' : props.primaryColor }} onClick={() => toggleBoost(b.key)}>{b.label}</div>
								)}</For>
							</div>
						</Show>
					</div>
					<Show when={sliders().length > 0}>
						<div class="wb-panel p-3 flex flex-col gap-2.5">
							<div class="text-[11px] font-bold text-slate-400 border-b border-[#2e3033] pb-1.5 flex items-center gap-1.5"><Sliders size={12} /> Ability Adjustments</div>
							<For each={sliders()}>{s => (
								<div class="flex flex-col gap-1">
									<div class="flex justify-between items-center gap-2">
										<span class="text-[11px] text-slate-300 font-semibold truncate">{s.label}</span>
										<span class="text-[11px] font-bold font-wynncraft text-[#55ff55] shrink-0">{s.value}</span>
									</div>
									<input type="range" class="tb-range w-full" min={s.min} max={s.max} step={s.step} value={s.value} onInput={e => setSlider(s.id, Number(e.currentTarget.value))} />
								</div>
							)}</For>
						</div>
					</Show>
					<div class="flex gap-2">
						<For each={[['tomes', 'Tomes'], ['tree', 'Ability Tree'], ['aspects', 'Aspects']] as [any, string][]}>{([id, label]) => (
							<button onClick={() => setActiveTab(id)} class={`wb-btn flex-1 py-2 text-xs font-bold ${activeTab() === id ? 'bg-[#2a2a2a] text-[#55ff55] border-[#55ff55]' : ''}`}>{label}</button>
						)}</For>
					</div>
					<div class="wb-panel relative bg-[#131416] overflow-hidden h-[520px] lg:h-[600px]">
						<div style={tabPanel('tree')}>
							<AbilityTree classType={weaponSub() || 'bow'} activeIds={treeInfo().active} resetKey={treeResetKey()} level={playerLevel()} onHover={setHoveredNode}
								onChange={ids => {
									desiredTreeIds = ids;
									setGlobalState('activeAtree', idsToIdx(ids) as any);
									setTree(ids);
									commit(`Ability tree · ${ids.length} nodes`, 'tree');
								}} />
							<div class="absolute top-2 left-2 z-20 pointer-events-none flex flex-col gap-1">
								<span class="text-[11px] font-bold text-white tracking-wide bg-[#111]/95 px-2 py-1 rounded border border-[#333] shadow-md">
									Active: <span class={treeInfo().ap > treeInfo().cap ? 'text-rose-500' : 'text-[#55ff55]'}>{treeInfo().ap}/{treeInfo().cap} AP</span>
								</span>
								<For each={Object.entries(treeInfo().arch)}>{([a, c]) => (
									<span class="text-[10px] font-bold text-slate-300 bg-[#111]/90 px-2 py-1 rounded border border-[#333] shadow-md w-fit">{a}: <span class="text-white">{c}</span></span>
								)}</For>
							</div>
							<button class="wb-btn absolute top-2 right-2 z-20 px-2 py-1 text-[11px]" onClick={doClearTree}>Clear Tree</button>
						</div>
						<div style={tabPanel('tomes')} class="p-4 grid grid-cols-2 gap-3 overflow-y-auto wynn-scrollbar content-start">
							<For each={OUR_TOMES}>{s => <Slot type={s} placeholder={TOME_LABEL[s]} />}</For>
						</div>
						<div style={tabPanel('aspects')} class="p-4 overflow-y-auto wynn-scrollbar flex flex-col gap-3">
							<p class="text-slate-500 text-xs text-center">Select up to 5 Aspects.</p>
							<For each={[0, 1, 2, 3, 4]}>{i => {
								const list = () => ((globalState.aspects as any)[className()] || []) as any[];
								const cur = () => ((globalState.activeAspects as any)[i] || ['', 0]);
								const name = () => String(cur()[0] || '');
								const data = () => list().find(a => a.displayName === name());
								const maxT = () => data()?.tiers?.length || 3;
								const chosenColor = () => name() ? rarityColor(data()?.tier || 'normal') : '#94a3b8';
								const set = (nm: string, tier: number) => {
									const arr = [...(unwrap(globalState.activeAspects) as any[])];
									while (arr.length < 5) arr.push(['', 0]);
									arr[i] = nm ? [nm, tier || 1] : ['', 0];
									setGlobalState('activeAspects', arr.slice(0, 5) as any);
									commit(nm ? `Aspect ${nm} T${tier || 1}` : 'Cleared aspect', 'asp');
								};
								const options = () => {
									const l = [...list()]; const c = name();
									if (c && !l.some(a => a.displayName === c)) l.unshift({ displayName: c, tier: 'normal', tiers: [1, 2, 3] });
									return l;
								};
								return (
									<div class="flex items-center gap-2">
										<span class="text-slate-400 text-xs font-bold w-12 shrink-0">Slot {i + 1}</span>
										<select class="wb-input flex-1 text-[11px] min-w-0 font-bold"
											style={{ color: chosenColor(), 'border-color': name() ? `${chosenColor()}66` : '#444' }}
											value={name()} onChange={e => set(e.currentTarget.value, 1)}>
											<option value="" style={{ color: '#94a3b8' }}>None</option>
											<For each={options()}>{a => <option value={a.displayName} style={{ color: rarityColor(a.tier) }}>{a.displayName}</option>}</For>
										</select>
										<select class="wb-input w-16 text-xs shrink-0 font-bold" style={{ color: chosenColor() }}
											value={cur()[1] || 1} disabled={!name()} onChange={e => set(name(), Number(e.currentTarget.value))}>
											<For each={Array.from({ length: maxT() }, (_, k) => k + 1)}>{t => <option value={t}>T{t}</option>}</For>
										</select>
									</div>
								);
							}}</For>
						</div>
					</div>
					<Show when={activeTab() === 'tree'}>
						<div class="wb-panel min-h-[120px] p-4 bg-[#181a1b]">
							<Show when={hoveredNode()} fallback={
								<div class="text-center">
									<span class="text-white font-bold text-[14px] font-wynncraft block">Ability Name</span>
									<span class="text-slate-400 text-[12px] font-wynncraft">Hover an ability in the tree to read its description.</span>
								</div>
							}>
								<div class="flex items-center gap-2 mb-1.5 flex-wrap">
									<span class="text-white font-bold text-[14px] font-wynncraft">{hoveredNode().display_name}</span>
									<span class="text-[#55ff55] font-bold text-[10px] uppercase border border-[#55ff55] px-1 rounded">Cost {hoveredNode().cost}</span>
									<Show when={hoveredNode().archetype}><span class="text-cyan-400 font-bold text-[10px] uppercase border border-cyan-500/50 px-1 rounded">{hoveredNode().archetype}</span></Show>
									<Show when={hoveredNode().selected}><span class="text-emerald-400 font-bold text-[10px] uppercase border border-emerald-500/50 px-1 rounded">Selected</span></Show>
								</div>
								<div class="text-slate-300 text-[12px] font-wynncraft wb-desc" innerHTML={formatWynnHtml(hoveredNode().desc || '')} />
								<Show when={(hoveredNode().depNames || []).length > 0}><p class="text-[11px] text-slate-400 mt-1.5 font-wynncraft">Requires: {hoveredNode().depNames.join(', ')}</p></Show>
								<Show when={(hoveredNode().blockNames || []).length > 0}><p class="text-[11px] text-rose-400 mt-1 font-wynncraft">Blocked by: {hoveredNode().blockNames.join(', ')}</p></Show>
								<Show when={hoveredNode().archReq > 0}>
									<p class={`text-[11px] mt-1 font-wynncraft ${hoveredNode().archReqMet ? 'text-emerald-400' : 'text-rose-400'}`}>Min {hoveredNode().archName} Archetype: {hoveredNode().archReq}</p>
								</Show>
							</Show>
						</div>
					</Show>
				</div>
				<div class="flex flex-col gap-4 min-w-0" style={{ 'grid-column': `span ${midSpan()}` }}>
					<div class={`wb-panel ${rebuilding() && hasGear() ? 'recalc' : ''}`}>
						<div class="border-b border-[#2e3033] py-2 text-center font-wynncraft text-[14px] font-bold text-white bg-[#1a1c1d] flex items-center justify-center gap-2">
							Survivability & Utility
							<Show when={rebuilding() && hasGear()}>
								<span class="text-[9px] font-sans font-bold uppercase tracking-widest text-sky-300 flex items-center gap-1"><RefreshCw size={10} class="animate-spin" /> recalculating</span>
							</Show>
						</div>
						<div class="p-5 font-wynncraft text-[15px] flex flex-col gap-2">
							<div class="flex justify-between gap-2"><span class="text-[#ff5555]">Total HP:</span><span class="font-bold text-white">{nfmt(num(snapshot.hp))}</span></div>
							<div class="flex justify-between gap-2"><span class="text-[#55ffff]">Effective HP:</span><span class="font-bold text-white">{nfmt(num(snapshot.ehp))}</span></div>
							<div class="flex justify-between gap-2 text-[13px]"><span class="text-slate-400">EHP (no agility):</span><span class="font-bold text-slate-200">{nfmt(num(snapshot.ehpNoAgi))}</span></div>
							<div class="h-px bg-[#2e3033] my-0.5" />
							<div class="flex justify-between gap-2"><span class="text-[#ff5555]">HP Regen:</span><span class="font-bold text-white">{nfmt(num(snapshot.hpr))}</span></div>
							<div class="flex justify-between gap-2"><span class="text-[#55ffff]">Effective HP Regen:</span><span class="font-bold text-white">{nfmt(num(snapshot.ehpr))}</span></div>
							<div class="flex justify-between gap-2"><span class="text-[#ff5555]">Life Steal:</span><span class="font-bold text-white">{nfmt(num(snapshot.ls))}/3s</span></div>
							<div class="flex justify-between gap-2"><span class="text-[#55ffff]">Mana Steal:</span><span class="font-bold text-white">{nfmt(num(snapshot.ms))}/3s</span></div>
							<div class="flex justify-between gap-2 text-[13px]"><span class="text-slate-400">Mana per hit:</span><span class="font-bold text-slate-200">{live() ? snapshot.manaPerHit : 0}</span></div>
							<div class="flex justify-between gap-2"><span class="text-[#55ffff]">Mana Regen:</span><span class="font-bold text-white">{nfmt(num(snapshot.mr))}/5s</span></div>
							<div class="flex justify-between gap-2 text-[13px]"><span class="text-slate-400">Max Mana:</span><span class="font-bold text-slate-200">{nfmt(num(snapshot.maxMana))}</span></div>
							<div class="h-px bg-[#2e3033] my-1" />
							<div class="flex justify-between gap-2 text-sm"><span class="text-slate-400">Walk Speed:</span><span class="font-bold text-white">{totals().walkSpeed || 0}%</span></div>
							<div class="flex justify-between gap-2 text-sm"><span class="text-slate-400">Sprint:</span><span class="font-bold text-white">{totals().sprint || 0}%</span></div>
							<div class="h-px bg-[#2e3033] my-1" />
							<span class="text-slate-500 text-center text-[10px] uppercase tracking-widest font-bold">Elemental Defenses</span>
							<div class="flex items-center justify-between px-2">
								<For each={[['earth', 'e', '#55ff55'], ['thunder', 't', '#ffff55'], ['water', 'w', '#55ffff'], ['fire', 'f', '#ff5555'], ['air', 'a', '#ffffff']] as [string, any, string][]}>{([img, k, col]) => (
									<span class="flex flex-col items-center gap-1.5">
										<img src={`/wynncraft/Items/Element/${img}.png`} class="w-[18px] h-[18px]" style={{ 'image-rendering': 'pixelated' }} />
										<span class="font-wynncraft text-[15px] font-bold" style={{ color: col }}>{elem(k)}</span>
									</span>
								)}</For>
							</div>
						</div>
					</div>
					<Show when={Object.keys(totals()).length > 0 || (live() && snapshot.majorIds.length > 0)}>
						<div class="wb-panel flex flex-col max-h-[700px]">
							<div class="border-b border-[#2e3033] py-2 text-center font-wynncraft text-[14px] font-bold text-white bg-[#1a1c1d]">Identifications</div>
							<div class="p-5 font-wynncraft overflow-y-auto wynn-scrollbar flex flex-col gap-1.5">
								<For each={Object.entries(totals()).sort((a, b) => labelFor(a[0]).localeCompare(labelFor(b[0])))}>{([k, v]) => {
									const label = labelFor(k);
									return (
										<div class="flex justify-between items-baseline gap-3 border-b border-[#222] pb-1.5">
											<span class="text-slate-400 leading-tight min-w-0" style={{ 'font-size': labelSize(label) + 'px' }}>{label}</span>
											<span class="font-bold shrink-0 text-[13px]" style={{ color: statColor(k, v) }}>{v > 0 ? '+' : ''}{v}{getStatSuffix(k)}</span>
										</div>
									);
								}}</For>
								<For each={live() ? snapshot.majorIds : []}>{id => (
									<div class="mt-2 border-t border-[#2e3033] pt-2">
										<span class="uppercase font-bold text-[12px]" style={{ color: props.primaryColor }}>{majorLabel(id)}</span>
										<div class="text-slate-300 text-[12px] wb-desc" innerHTML={formatWynnHtml(majorDesc(id))} />
									</div>
								)}</For>
							</div>
						</div>
					</Show>
					<div class="wb-panel flex flex-col">
						<div class="border-b border-[#2e3033] py-2 px-3 flex items-center justify-between gap-2 bg-[#1a1c1d]">
							<span class="font-wynncraft text-[14px] font-bold text-white flex items-center gap-2"><Sparkles size={13} class="text-amber-400" /> Powder Specials</span>
							<button onClick={() => setPowderGuideOpen(true)} class="text-[10px] font-bold text-slate-400 hover:text-white flex items-center gap-1 shrink-0"><BookOpen size={11} /> Guide</button>
						</div>
						<div class="p-4 flex flex-col gap-2.5">
							<Show when={activeSpecials().length > 0} fallback={
								<p class="text-[11px] text-slate-500 leading-relaxed">
									No special unlocked. Put <strong class="text-slate-300">two Tier IV or higher powders of the same element</strong> on one item.
								</p>
							}>
								<For each={activeSpecials()}>{s => (
									<div class="bg-[#111] border border-[#2e3033] rounded-lg p-3 flex flex-col gap-1">
										<div class="flex items-center justify-between gap-2 flex-wrap">
											<span class="flex items-center gap-2">
												<img src={`/wynncraft/Items/Element/${s.element}.png`} class="w-4 h-4 object-contain" style={{ 'image-rendering': 'pixelated' }} />
												<span class="font-wynncraft font-bold text-[14px]" style={{ color: s.scope === 'weapon' ? '#ffaa00' : '#55ffff' }}>{s.name}</span>
												<span class="text-[9px] font-bold px-1.5 py-0.5 rounded border border-[#333] text-slate-400 uppercase tracking-widest">Lv.{s.level}</span>
											</span>
											<span class="text-[10px] font-bold text-slate-500 uppercase tracking-widest">{SLOT_LABEL[s.slot]} · {s.scope}</span>
										</div>
										<div class="flex items-baseline justify-between gap-2">
											<span class="text-[10px] text-slate-500 leading-tight">{s.primaryUnit}</span>
											<span class="font-wynncraft text-[15px] font-bold text-[#55ff55] shrink-0">{s.primary}</span>
										</div>
										<Show when={s.secondary !== undefined}>
											<div class="flex items-baseline justify-between gap-2">
												<span class="text-[10px] text-slate-500 leading-tight">{s.secondaryUnit}</span>
												<span class="font-wynncraft text-[13px] font-bold text-slate-200 shrink-0">{s.secondary}</span>
											</div>
										</Show>
										<Show when={s.cap !== undefined}><span class="text-[10px] font-bold text-rose-300">Cap +{s.cap}%</span></Show>
										<p class="text-[11px] text-slate-300 leading-snug">{s.summary}</p>
										<Show when={s.notes}><p class="text-[10px] text-slate-500 leading-snug">{s.notes}</p></Show>
										<span class="text-[9px] font-mono text-slate-600">from {s.tiers.map(t => 'T' + t).join(' + ')} (avg {s.averageTier})</span>
									</div>
								)}</For>
							</Show>
						</div>
					</div>
				</div>
				<div class="min-w-0" style={{ 'grid-column': `span ${rightSpan()}` }}>
					<div class="grid gap-4 items-start" style={{ 'grid-template-columns': `repeat(${rightCols()}, minmax(0, 1fr))` }}>
						<div class={`wb-panel min-w-0 ${rebuilding() && hasGear() ? 'recalc' : ''}`}>
							<div class="border-b border-[#2e3033] py-2 text-center font-wynncraft text-[14px] font-bold text-white bg-[#1a1c1d]">Damage & Stats</div>
							<div class="p-5 font-wynncraft text-[15px] flex flex-col gap-3">
								<Show when={melee()} fallback={
									<div class="h-40 flex items-center justify-center text-slate-500 font-bold text-sm text-center px-4">
										{hasGear() ? (rebuilding() ? 'Rebuilding calculator…' : stalled() ? 'Calculator stalled - strip or recover above' : 'Waiting for the calculator…') : 'Equip a weapon to view damage'}
									</div>
								}>
									<div class="text-slate-300 text-[14px]">{melee()!.name}</div>
									<div class="flex justify-between gap-2"><span class="text-slate-400">Average DPS:</span><span class="font-bold text-[#55ff55]">{nfmt(melee()!.total)}</span></div>
									<div class="flex justify-between gap-2"><span class="text-slate-400">Per Attack:</span><span class="font-bold text-white">{nfmt(melee()!.perAttack)}</span></div>
									<div class="flex justify-between gap-2 text-[13px]"><span class="text-slate-400">Non-Crit:</span><span class="font-bold text-slate-200">{nfmt(melee()!.normal)}</span></div>
									<div class="flex justify-between gap-2 text-[13px]"><span class="text-slate-400">Crit:</span><span class="font-bold text-[#ffff55]">{nfmt(melee()!.crit)}</span></div>
									<div class="flex justify-between gap-2 text-sm border-t border-[#2e3033] pt-2"><span class="text-slate-400">Attack Speed:</span><span class="font-bold text-white text-right">{fmtSpd(melee()!.atkSpd)}</span></div>
									<div class="flex justify-between gap-2 text-sm"><span class="text-slate-400">Main Atk %:</span><span class="font-bold text-[#55ff55]">{totals().mainAttackDamage || 0}%</span></div>
									<div class="flex justify-between gap-2 text-sm"><span class="text-slate-400">Spell %:</span><span class="font-bold text-[#55ffff]">{totals().spellDamage || 0}%</span></div>
								</Show>
							</div>
						</div>
						<Show when={spellRows().length > 0}>
							<div class="wb-panel flex flex-col min-w-0">
								<div class="border-b border-[#2e3033] py-2 text-center font-wynncraft text-[14px] font-bold text-white bg-[#1a1c1d]">Spells & Abilities</div>
								<div class="p-3 flex flex-col gap-2 max-h-[720px] overflow-y-auto wynn-scrollbar">
									<For each={spellRows()}>{s => (
										<div class="spell-row">
											<div class="flex items-center justify-between gap-2 mb-1">
												<span class="text-[13px] font-bold text-white leading-tight min-w-0">{s.name}</span>
												<Show when={s.cost > 0} fallback={<span class="text-[10px] font-bold text-emerald-400 shrink-0 uppercase tracking-widest">Free</span>}>
													<span class="text-[11px] font-bold text-cyan-400 shrink-0">{s.cost} <span class="font-ascii">✺</span></span>
												</Show>
											</div>
											<Show when={s.kind !== 'utility'} fallback={
												<div class="flex items-baseline justify-between gap-2">
													<span class="text-[10px] uppercase tracking-widest text-slate-500 font-bold">Utility</span>
													<span class="text-[11px] font-bold text-slate-400">No damage</span>
												</div>
											}>
												<div class="flex items-baseline justify-between gap-2">
													<span class="text-[10px] uppercase tracking-widest text-slate-500 font-bold">
														{s.kind === 'heal' ? 'Heal' : s.kind === 'dps' ? 'DPS' : s.kind === 'poison' ? 'Poison / 3s' : 'Total Damage'}
													</span>
													<span class="font-wynncraft text-[15px] font-bold text-[#ffaa00]">{nfmt(s.normal)}</span>
												</div>
												<Show when={s.kind === 'damage' && s.crit !== s.normal}>
													<div class="flex items-baseline justify-between gap-2">
														<span class="text-[10px] uppercase tracking-widest text-slate-600 font-bold">Crit</span>
														<span class="font-wynncraft text-[13px] font-bold text-[#ffff55]">{nfmt(s.crit)}</span>
													</div>
												</Show>
											</Show>
										</div>
									)}</For>
								</div>
							</div>
						</Show>
						<Show when={activeSets().length > 0}>
							<div class="wb-panel min-w-0">
								<div class="border-b border-[#2e3033] py-2 text-center font-wynncraft text-[14px] font-bold text-white bg-[#1a1c1d]">Set Bonuses</div>
								<div class="p-4 flex flex-col gap-3">
									<For each={activeSets()}>{s => (
										<div class="bg-[#111] border border-[#2e3033] rounded-lg p-3">
											<div class="flex justify-between mb-2">
												<span class="font-wynncraft font-bold text-[#55ff55] text-[14px]">{s.name}</span>
												<span class="text-xs font-bold text-slate-400">{s.count}/{s.max}</span>
											</div>
											<For each={Object.entries(s.bonus)}>{([k, v]: [string, any]) => (
												<Show when={Number(v) !== 0 && !['str', 'dex', 'int', 'def', 'agi'].includes(k)}>
													{(() => {
														const key = SHORT_TO_LONG[k] || k;
														const label = labelFor(key);
														return (
															<div class="flex justify-between items-baseline gap-2 font-wynncraft">
																<span class="text-slate-400 leading-tight min-w-0" style={{ 'font-size': labelSize(label) + 'px' }}>{label}</span>
																<span class="font-bold shrink-0 text-[12px]" style={{ color: statColor(key, Number(v)) }}>{Number(v) > 0 ? '+' : ''}{v}{getStatSuffix(key)}</span>
															</div>
														);
													})()}
												</Show>
											)}</For>
										</div>
									)}</For>
								</div>
							</div>
						</Show>
					</div>
				</div>
			</div>
			<Show when={activeItems().length > 0}>
				<div class="max-w-[1440px] mx-auto mt-6 pb-4">
					<div class="wb-panel">
						<div class="border-b border-[#2e3033] py-2 text-center font-wynncraft text-[14px] font-bold text-white bg-[#1a1c1d]">Equipped Gear</div>
						<div class="p-4 grid gap-4 items-start" style={{ 'grid-template-columns': `repeat(${gearCols()}, minmax(0, 1fr))` }}>
							<For each={activeItems()}>{it => <div class="flex justify-center min-w-0"><WynncraftCard item={it} /></div>}</For>
						</div>
					</div>
				</div>
			</Show>
		</div>
	);
}