import { createSignal, createMemo, createEffect, Show, For, onMount, onCleanup, batch, untrack } from 'solid-js';
import { unwrap } from 'solid-js/store';
import {
	Search, X, Save, RotateCcw, Download, Upload, CheckCircle, AlertTriangle, RefreshCw, Zap, Hammer,
	Unlink, FolderOpen, BookOpen, Wand2, Trash2, Info, Star, Ban
} from 'lucide-solid';
import { globalState } from '../store/itemStore';
import { showToast } from '../store/toastStore';
import WynncraftCard from './WynncraftCard';
import { encodeCraftUrl, decodeCraftUrl, decodeToolboxUrl, looksLikeBuildHash, type DecodedCraft } from '../engine/wynnbuilderEncoding';
import { initCraftEngine, retryCraftEngine, computeCraft, craftStatus, craftNote, type CraftResult } from '../engine/wbCraftEngine';
import { engineIngredients, resolveEngineIngredientName, loadEngineIngredients } from '../engine/wbDatabase';
import { idLabel } from '../engine/wynnText';
const CRAFTING_TYPES = ['Helmet', 'Chestplate', 'Leggings', 'Boots', 'Ring', 'Bracelet', 'Necklace', 'Spear', 'Dagger', 'Bow', 'Wand', 'Relik', 'Potion', 'Scroll', 'Food'];
const CRAFTING_SKILLS: Record<string, string[]> = {
	helmet: ['armouring'], chestplate: ['armouring'], leggings: ['armouring'], boots: ['armouring'],
	ring: ['jeweling'], bracelet: ['jeweling'], necklace: ['jeweling'],
	spear: ['weaponsmithing'], dagger: ['weaponsmithing'],
	bow: ['woodworking'], wand: ['woodworking'], relik: ['woodworking'],
	potion: ['alchemism'], scroll: ['scribing'], food: ['cooking']
};
const SKILL_TO_TYPES: Record<string, string[]> = (() => {
	const m: Record<string, string[]> = {};
	for (const [type, skills] of Object.entries(CRAFTING_SKILLS)) {
		for (const s of skills) (m[s] = m[s] || []).push(type.charAt(0).toUpperCase() + type.slice(1));
	}
	return m;
})();
const TIER_MULT = [0, 1, 1.25, 1.4];
const APS: Record<string, number> = { SLOW: 1.5, NORMAL: 2.05, FAST: 2.5 };
const POWDER_ING_INFO: [number, number][] = [[-35, 0], [-52.5, 0], [-70, 10], [-91, 20], [-112, 28], [-133, 36], [-154, 44]];
const POWDER_DEF_PLUS = [4, 7, 11, 16, 22, 29, 37];
const POWDER_DEF_MINUS = [1, 2, 4, 5, 7, 10, 12];
const POWDER_ELEMENTS = ['Earth', 'Thunder', 'Water', 'Fire', 'Air'];
const POWDER_ELEMENTS_LC = ['earth', 'thunder', 'water', 'fire', 'air'];
const POWDER_REQ_KEYS = ['strengthRequirement', 'dexterityRequirement', 'intelligenceRequirement', 'defenceRequirement', 'agilityRequirement'];
const POWDER_ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];
const LOWER_IS_BETTER = new Set([
	'1stSpellCost', '2ndSpellCost', '3rdSpellCost', '4thSpellCost',
	'raw1stSpellCost', 'raw2ndSpellCost', 'raw3rdSpellCost', 'raw4thSpellCost',
	'spPct1', 'spPct2', 'spPct3', 'spPct4', 'spRaw1', 'spRaw2', 'spRaw3', 'spRaw4',
	'sprintRegenCost', 'rawSprintRegenCost'
]);
// Gathering XP / Gathering Speed written out in full (engine short keys too).
const LABEL_FIX: Record<string, string> = {
	gXp: 'Gathering XP Bonus',
	gXpBonus: 'Gathering XP Bonus',
	gatherXp: 'Gathering XP Bonus',
	gatherXpBonus: 'Gathering XP Bonus',
	gSpd: 'Gathering Speed',
	gSpeed: 'Gathering Speed',
	gatherSpeed: 'Gathering Speed'
};
const statLabel = (key: string): string => LABEL_FIX[key] || idLabel(key);
const REQ_KEYS = ['strength', 'dexterity', 'intelligence', 'defence', 'agility'] as const;
type ReqKey = typeof REQ_KEYS[number];
const REQ_META: Record<ReqKey, { short: string; label: string; color: string; field: string }> = {
	strength: { short: 'STR', label: 'Strength', color: '#55ff55', field: 'strengthRequirement' },
	dexterity: { short: 'DEX', label: 'Dexterity', color: '#ffff55', field: 'dexterityRequirement' },
	intelligence: { short: 'INT', label: 'Intelligence', color: '#55ffff', field: 'intelligenceRequirement' },
	defence: { short: 'DEF', label: 'Defence', color: '#ff5555', field: 'defenceRequirement' },
	agility: { short: 'AGI', label: 'Agility', color: '#ffffff', field: 'agilityRequirement' }
};
type ReqAllow = Record<ReqKey, boolean>;
const noReqs = (): ReqAllow => ({ strength: false, dexterity: false, intelligence: false, defence: false, agility: false });
const allReqs = (): ReqAllow => ({ strength: true, dexterity: true, intelligence: true, defence: true, agility: true });
function makePowderItems(): any[] {
	const items: any[] = [];
	for (let e = 0; e < 5; e++) for (let t = 0; t < 7; t++) {
		const info = POWDER_ING_INFO[t];
		const itemOnlyIDs: any = { durabilityModifier: info[0] * 1000 };
		itemOnlyIDs[POWDER_REQ_KEYS[e]] = info[1];
		items.push({
			displayName: `${POWDER_ELEMENTS[e]} ${POWDER_ROMAN[t]} Powder`,
			name: `${POWDER_ELEMENTS[e]} ${POWDER_ROMAN[t]} Powder`,
			type: 'material', tier: 'Normal', isPowder: true,
			element: POWDER_ELEMENTS[e], tierLevel: t + 1,
			requirements: { level: 0 }, identifications: {},
			itemOnlyIDs, consumableIDs: { dura: 0, charges: 0 }
		});
	}
	return items;
}
function ingredientDurability(ing: any): number {
	const v = ing?.itemOnlyIDs?.durabilityModifier || 0;
	return Math.abs(v) >= 1000 ? v / 1000 : v;
}
const normRecipeDur = (v: number): number => Math.abs(v) >= 10000 ? v / 1000 : v;
const MATERIAL_LEVELS: [string, number][] = [
	['redwood', 115], ['cinnabar', 115], ['heather', 115], ['mahseer', 115],
	['maple', 110], ['titanium', 110], ['jute', 110], ['sturgeon', 110], ['dernic', 105],
	['sky', 100], ['hemp', 100], ['starfish', 100], ['voidstone', 100],
	['avo', 90], ['sorghum', 90], ['molten', 90],
	['pine', 80], ['rice', 80], ['bass', 80], ['diamond', 80],
	['light', 70], ['decay', 70], ['gylia', 70], ['kanderstone', 70],
	['dark', 60], ['millet', 60], ['koi', 60], ['cobalt', 60],
	['jungle', 50], ['rye', 50], ['piranha', 50], ['silver', 50],
	['spruce', 40], ['hops', 40], ['icefish', 40], ['iron', 40],
	['acacia', 30], ['malt', 30], ['carp', 30], ['sandstone', 30],
	['willow', 20], ['oat', 20], ['salmon', 20], ['gold', 20],
	['birch', 10], ['barley', 10], ['trout', 10], ['granite', 10],
	['oak', 1], ['wheat', 1], ['gudgeon', 1], ['copper', 1]
];
const getMaterialLevel = (name: string): number | null => {
	const lower = name.toLowerCase();
	for (const [kw, lvl] of MATERIAL_LEVELS) if (lower.includes(kw)) return lvl;
	return null;
};
const [recipeType, setRecipeType] = createSignal('Spear');
const [recipeLevel, setRecipeLevel] = createSignal('');
const [attackSpeed, setAttackSpeed] = createSignal('NORMAL');
const [mat1Tier, setMat1Tier] = createSignal(1);
const [mat2Tier, setMat2Tier] = createSignal(1);
const [customItemName, setCustomItemName] = createSignal('');
const [ingredients, setIngredients] = createSignal<(any | null)[]>([null, null, null, null, null, null], { equals: false });
const [loadedCraftId, setLoadedCraftId] = createSignal<string | null>(null);
const [loadedCraftName, setLoadedCraftName] = createSignal('');
const [flash, setFlash] = createSignal('');
const [loadReport, setLoadReport] = createSignal<{ recipe: string; filled: number; missing: string[] } | null>(null);
const [parityNote, setParityNote] = createSignal<string | null>(null);
const say = (m: string) => { setFlash(m); setTimeout(() => setFlash(''), 3200); };
const titleCase = (s: string) => { const v = String(s || '').toLowerCase(); return v ? v.charAt(0).toUpperCase() + v.slice(1) : ''; };
const normName = (s: any) => String(s ?? '').toLowerCase().replace(/[^a-z0-9]/g, '');
const clampTier = (v: any) => Math.min(3, Math.max(1, Number(v) || 1));
// ---------------------------------------------------------------------------
// CHANGE HISTORY
// ---------------------------------------------------------------------------
interface CraftSnap {
	type: string; level: string; speed: string; t1: number; t2: number;
	name: string; ings: (any | null)[]; label: string;
}
const deepClone = <T,>(v: T): T => JSON.parse(JSON.stringify(v));
const [undoDepth, setUndoDepth] = createSignal(0);
const [redoDepth, setRedoDepth] = createSignal(0);
const [undoLabel, setUndoLabel] = createSignal('');
const [redoLabel, setRedoLabel] = createSignal('');
let pastSnaps: CraftSnap[] = [];
let futureSnaps: CraftSnap[] = [];
let presentSnap: CraftSnap | null = null;
let histSuppressUntil = 0;
let histLastKey = '';
let histLastAt = 0;
const takeSnap = (label: string): CraftSnap => ({
	type: recipeType(), level: recipeLevel(), speed: attackSpeed(),
	t1: mat1Tier(), t2: mat2Tier(), name: customItemName(),
	ings: deepClone(unwrap(ingredients())), label
});
const syncHistoryUi = () => {
	setUndoDepth(pastSnaps.length);
	setRedoDepth(futureSnaps.length);
	setUndoLabel(presentSnap?.label || '');
	setRedoLabel(futureSnaps.length ? futureSnaps[futureSnaps.length - 1].label : '');
};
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
const applySnap = (s: CraftSnap, note: string) => {
	histSuppressUntil = Date.now() + 400;
	loadLock = true;
	batch(() => {
		setRecipeType(s.type); setRecipeLevel(s.level); setAttackSpeed(s.speed);
		setMat1Tier(s.t1); setMat2Tier(s.t2); setCustomItemName(s.name);
		const list = deepClone(s.ings);
		while (list.length < 6) list.push(null);
		setIngredients(list.slice(0, 6));
	});
	setTimeout(() => { loadLock = false; }, 60);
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
const claimHistoryScope = () => { try { (window as any).__wtHistoryScope = 'crafting'; } catch { } };
const historyScopeIsMine = () => { try { return (window as any).__wtHistoryScope === 'crafting'; } catch { return true; } };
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
// ---------------------------------------------------------------------------
// RECIPE + INGREDIENT RESOLUTION
// ---------------------------------------------------------------------------
let loadLock = false;
let pendingMissing: (string | null)[] = [];
function recipesOfType(type: string): any[] {
	const t = String(type || '').toLowerCase();
	const arr = Object.values(unwrap(globalState.recipes) || {})
		.filter((r: any) => String(r?.type || '').toLowerCase() === t);
	return arr.sort((a: any, b: any) =>
		(a.level?.minimum || 0) - (b.level?.minimum || 0) ||
		(a.level?.maximum || 0) - (b.level?.maximum || 0));
}
function levelKey(r: any): string { return `${r?.level?.minimum ?? 0}-${r?.level?.maximum ?? 0}`; }
function pickRecipe(type: string, level: string): any | null {
	const list = recipesOfType(type);
	if (!list.length) return null;
	const exact = list.find((r: any) => levelKey(r) === String(level));
	if (exact) return exact;
	const target = parseInt(String(level), 10);
	if (!isFinite(target)) return list[list.length - 1];
	let best = list[list.length - 1]; let bestDist = Infinity;
	for (const r of list) {
		const mid = ((r.level?.minimum || 0) + (r.level?.maximum || 0)) / 2;
		const d = Math.abs(mid - target);
		if (d < bestDist) { bestDist = d; best = r; }
	}
	return best;
}
function ingredientPool(): any[] {
	return [...engineIngredients(), ...Object.values(unwrap(globalState.ingredients) || {}), ...makePowderItems()];
}
function dedupePool(list: any[]): any[] {
	const seen = new Set<string>(); const out: any[] = [];
	for (const i of list) {
		const n = normName(i?.displayName || i?.name);
		if (!n || seen.has(n)) continue;
		seen.add(n); out.push(i);
	}
	return out;
}
function resolveIngredient(name: string): any | null {
	const n = normName(name);
	if (!n) return null;
	const pool = ingredientPool();
	let hit = pool.find((i: any) => normName(i?.displayName) === n || normName(i?.name) === n);
	if (!hit) hit = pool.find((i: any) => normName(i?.internalName) === n);
	if (!hit) {
		const m = String(name).toLowerCase().match(/^(earth|thunder|water|fire|air)\s+(?:(powder)\s+)?(vii|vi|v|iv|iii|ii|i|[1-7])(?:\s+powder)?$/);
		if (m) {
			const el = POWDER_ELEMENTS_LC.indexOf(m[1]);
			const roman = ['i', 'ii', 'iii', 'iv', 'v', 'vi', 'vii'].indexOf(m[3]);
			const tier = roman >= 0 ? roman : (Number(m[3]) - 1);
			if (el >= 0 && tier >= 0 && tier < 7) return makePowderItems()[el * 7 + tier];
		}
	}
	return hit ? JSON.parse(JSON.stringify(unwrap(hit))) : null;
}
function findCatalogueItem(name: string): any | null {
	const n = normName(name);
	if (!n) return null;
	const pool = Object.values(unwrap(globalState.items) || {});
	return pool.find((i: any) => normName(i?.displayName) === n || normName(i?.name) === n) || null;
}
function applyCraftEntry(entry: any): { filled: number; missing: string[]; recipe: string } {
	const meta = entry.craftMeta || null;
	const hash = String(entry.wbCraftHash || entry.build?.wbCraftHash || '').trim();
	let decoded: DecodedCraft | null = null;
	if (hash) {
		try { decoded = decodeCraftUrl(hash, (globalState as any).wb_ingreds, (globalState as any).wb_recipes); }
		catch { decoded = null; }
	}
	const rawType = meta?.recipeType || decoded?.recipeType || entry.category || entry.build?.subType || 'spear';
	const rt = titleCase(String(rawType));
	const type = CRAFTING_TYPES.includes(rt) ? rt : 'Spear';
	const wantedLevel = String(meta?.recipeLevel || decoded?.recipeLevel || '');
	const recipe = pickRecipe(type, wantedLevel);
	const level = recipe ? levelKey(recipe) : wantedLevel;
	const speedRaw = String(meta?.attackSpeed || decoded?.attackSpeed || 'NORMAL').toUpperCase();
	const speed = ['SLOW', 'NORMAL', 'FAST'].includes(speedRaw) ? speedRaw : 'NORMAL';
	const t1 = clampTier(meta?.mat1Tier ?? decoded?.matTiers?.[0]);
	const t2 = clampTier(meta?.mat2Tier ?? decoded?.matTiers?.[1]);
	const displayName = String(entry.build?.displayName || entry.build?.name || entry.name || '');
	const custom = meta?.customName !== undefined ? String(meta.customName || '') : (/^Crafted /i.test(displayName) ? '' : displayName);
	const stored: (any | null)[] = Array.isArray(entry.ingredients) ? entry.ingredients.slice(0, 6) : [];
	const names: (string | null)[] = decoded?.ingredientNames || [];
	const out: (any | null)[] = [];
	const missing: string[] = [];
	const missingSlots: (string | null)[] = [];
	for (let i = 0; i < 6; i++) {
		const s = stored[i];
		if (s && typeof s === 'object') { out.push(JSON.parse(JSON.stringify(unwrap(s)))); missingSlots.push(null); continue; }
		const nm = names[i] || (typeof s === 'string' ? s : null);
		if (!nm) { out.push(null); missingSlots.push(null); continue; }
		const hit = resolveIngredient(nm);
		if (hit) { out.push(hit); missingSlots.push(null); }
		else { out.push(null); missing.push(nm); missingSlots.push(nm); }
	}
	pendingMissing = missingSlots;
	loadLock = true;
	histSuppressUntil = Date.now() + 400;
	batch(() => {
		setRecipeType(type); setRecipeLevel(level); setAttackSpeed(speed);
		setMat1Tier(t1); setMat2Tier(t2); setCustomItemName(custom);
		setIngredients(out);
		setLoadedCraftId(entry.id || null);
		setLoadedCraftName(String(entry.name || displayName || 'Crafted Item'));
	});
	setTimeout(() => { loadLock = false; }, 80);
	const label = `${type} ${level || '?'}`;
	setLoadReport({ recipe: label, filled: out.filter(Boolean).length, missing });
	return { filled: out.filter(Boolean).length, missing, recipe: label };
}
export const loadCraftIntoCrafting = (entry: any) => {
	if (!entry) return;
	const res = applyCraftEntry(entry);
	resetHistory(`Loaded ${entry.name || 'craft'}`);
	claimHistoryScope();
	if (res.missing.length) showToast(`Loaded "${entry.name || 'craft'}" - ${res.recipe}. ${res.missing.length} ingredient(s) still resolving…`, 'info');
	else showToast(`Loaded "${entry.name || 'craft'}" - ${res.recipe}, ${res.filled}/6 ingredients.`, 'success');
};
// ---------------------------------------------------------------------------
// SHARED CRAFT MATHS
// ---------------------------------------------------------------------------
function effectivenessOf(ings: (any | null)[]): number[] {
	const eff = [100, 100, 100, 100, 100, 100];
	ings.forEach((ing, i) => {
		if (!ing?.ingredientPositionModifiers) return;
		const mods = ing.ingredientPositionModifiers;
		const r = Math.floor(i / 2), c = i % 2;
		const add = (idx: number, v: number) => { if (idx >= 0 && idx < 6) eff[idx] += v; };
		if (mods.left && c === 1) add(i - 1, mods.left);
		if (mods.right && c === 0) add(i + 1, mods.right);
		if (mods.above) for (let k = r - 1; k >= 0; k--) add(k * 2 + c, mods.above);
		if (mods.under) for (let k = r + 1; k < 3; k++) add(k * 2 + c, mods.under);
		if (mods.touching) {
			if (c === 1) add(i - 1, mods.touching);
			if (c === 0) add(i + 1, mods.touching);
			if (r > 0) add(i - 2, mods.touching);
			if (r < 2) add(i + 2, mods.touching);
		}
		if (mods.notTouching) {
			for (let j = 0; j < 6; j++) {
				if (i === j) continue;
				const r2 = Math.floor(j / 2), c2 = j % 2;
				if ((Math.abs(r - r2) + Math.abs(c - c2)) !== 1) add(j, mods.notTouching);
			}
		}
	});
	return eff;
}
const ingTier = (i: any): number => {
	if (typeof i?.tier === 'number') return i.tier;
	const s = String(i?.tier || '');
	const m = s.match(/(\d)/);
	if (m) return Number(m[1]);
	const r = String(i?.rarity || '').toLowerCase();
	return r === 'legendary' ? 3 : r === 'rare' ? 2 : r === 'unique' ? 1 : 0;
};
const numOf = (v: any): number => {
	if (v === null || v === undefined) return 0;
	if (typeof v === 'object') return Number(v.max ?? v.raw ?? v.maximum ?? 0) || 0;
	return Number(v) || 0;
};
const idMax = (i: any, k: string): number => numOf(i?.identifications?.[k]);
const idMin = (i: any, k: string): number => {
	const v = i?.identifications?.[k];
	if (v === null || v === undefined) return 0;
	if (typeof v === 'object') return Number(v.min ?? v.raw ?? v.minimum ?? 0) || 0;
	return Number(v) || 0;
};
const isConsumableType = (t: string) => ['potion', 'scroll', 'food'].includes(String(t).toLowerCase());
const isWeaponTypeKey = (t: string) => ['spear', 'dagger', 'bow', 'wand', 'relik'].includes(String(t).toLowerCase());
const matMultOf = (recipe: any, t1: number, t2: number): number => {
	const mats = recipe?.materials || [];
	const a1 = Number(mats[0]?.amount) || 1, a2 = Number(mats[1]?.amount) || 1;
	return (TIER_MULT[clampTier(t1)] * a1 + TIER_MULT[clampTier(t2)] * a2) / (a1 + a2);
};
const cleanMatName = (s: any) => String(s || '').replace(/^refined\s+/i, '').trim();
const skillsOfIngredient = (i: any): string[] =>
	(Array.isArray(i?.requirements?.skills) ? i.requirements.skills : (Array.isArray(i?.skills) ? i.skills : []))
		.map((s: any) => String(s).toLowerCase());
const recipeSkills = (recipe: any, type: string): string[] => {
	const skill = String(recipe?.skill || '').toLowerCase();
	return skill ? [skill] : (CRAFTING_SKILLS[String(type).toLowerCase()] || []);
};
interface CraftSummary {
	ids: Record<string, { min: number; max: number }>;
	reqs: Record<ReqKey, number>;
	duration: number; charges: number; durability: number;
	level: number; powderSlots: number; junk: boolean; eff: number[];
}
function summarizeCraft(recipe: any, type: string, ings: (any | null)[], t1: number, t2: number): CraftSummary {
	const eff = effectivenessOf(ings);
	const multi = matMultOf(recipe, t1, t2);
	const consumable = isConsumableType(type);
	const ids: Record<string, { min: number; max: number }> = {};
	const reqs: Record<ReqKey, number> = { strength: 0, dexterity: 0, intelligence: 0, defence: 0, agility: 0 };
	let duration = Math.round((recipe?.duration?.maximum || 0) * multi);
	let charges = 3;
	let durability = Math.round(normRecipeDur(recipe?.durability?.maximum || 0) * multi);
	let level = recipe?.level?.maximum || 1;
	let powderSlots = 0;
	ings.forEach((ing, i) => {
		if (!ing) return;
		const m = Number((eff[i] / 100).toFixed(2));
		const lvl = ing.requirements?.level || ing.level || 0;
		if (lvl > level) level = lvl;
		if (consumable) {
			duration += Number(ing.consumableOnlyIDs?.duration) || 0;
			charges += Number(ing.consumableOnlyIDs?.charges) || 0;
		} else {
			durability += ingredientDurability(ing);
			if (ing.itemOnlyIDs) {
				const reqMult = ing.isPowder ? 1 : m;
				for (const k of REQ_KEYS) {
					reqs[k] += Math.round((Number(ing.itemOnlyIDs[REQ_META[k].field]) || 0) * reqMult + 1e-9);
				}
			}
		}
		for (const [k, v] of Object.entries(ing.identifications || {})) {
			if (k === 'powderSlots') { powderSlots += Math.floor(numOf(v) * m); continue; }
			const rolls = [Math.floor(idMin(ing, k) * m), Math.floor(idMax(ing, k) * m)].sort((a, b) => a - b);
			if (!ids[k]) ids[k] = { min: 0, max: 0 };
			ids[k].min += rolls[0];
			ids[k].max += rolls[1];
		}
	});
	for (const k of Object.keys(ids)) {
		ids[k] = { min: Math.floor(ids[k].min), max: Math.floor(ids[k].max) };
		if (ids[k].min === 0 && ids[k].max === 0) delete ids[k];
	}
	let junk = false;
	if (consumable) {
		if (duration <= 1) { duration = 0; junk = true; }
		charges = Math.max(1, charges);
		durability = 0;
		for (const k of REQ_KEYS) reqs[k] = 0;
	} else {
		durability = Math.floor(durability);
		if (durability <= 1) { durability = 0; junk = true; }
		durability = Math.max(0, durability);
		duration = 0; charges = 0;
	}
	return { ids, reqs, duration, charges, durability, level, powderSlots: Math.min(3, powderSlots), junk, eff };
}
function poolFor(recipe: any, type: string, maxIngLevel: number, maxTier: number, allowPowders: boolean): any[] {
	const skills = recipeSkills(recipe, type);
	const maxLvl = Math.min(recipe?.level?.maximum || 130, maxIngLevel || 130);
	const consumable = isConsumableType(type);
	const out: any[] = [];
	for (const i of dedupePool(ingredientPool())) {
		if (i.isPowder && (!allowPowders || consumable)) continue;
		const lvl = i.requirements?.level || i.level || 0;
		if (!i.isPowder && lvl > maxLvl) continue;
		if (!i.isPowder && ingTier(i) > maxTier) continue;
		const iSkills = skillsOfIngredient(i);
		if (!i.isPowder && skills.length && iSkills.length && !iSkills.some(s => skills.includes(s))) continue;
		out.push(i);
	}
	return out;
}
function markJunk(item: any): any {
	if (!item) return item;
	const sub = String(item.subType || '').toLowerCase();
	if (isConsumableType(sub)) {
		const d = Number(item.consumableOnlyIDs?.duration) || 0;
		if (d <= 1) {
			item.consumableOnlyIDs = { ...(item.consumableOnlyIDs || {}), duration: 0 };
			item.junk = true; item.junkReason = '0 duration';
		}
	} else {
		const dur = ingredientDurability(item);
		if (dur <= 1) {
			item.itemOnlyIDs = { ...(item.itemOnlyIDs || {}), durabilityModifier: 0 };
			item.junk = true; item.junkReason = '0 durability';
		}
	}
	return item;
}
// ---------------------------------------------------------------------------
// AUTO CRAFT
// ---------------------------------------------------------------------------
interface AcEffect { id: string; preferred: boolean }
interface AcGoal {
	type: string; level: string; effects: AcEffect[];
	minCharges: number; minDuration: number; minDurability: number;
	maxIngLevel: number; maxTier: number; allowPowders: boolean; maxCopies: number;
	allowReqs: ReqAllow;
	mat1: number; mat2: number; speed: string;
}
interface AcResult {
	key: string; approach: string; type: string; recipe: any; level: string;
	ings: (any | null)[]; eff: number[]; score: number; distinct: number;
	values: Record<string, number>; mins: Record<string, number>;
	reqs: Record<ReqKey, number>;
	duration: number; charges: number; durability: number; itemLevel: number;
	meets: boolean; deficits: string[]; missing: string[]; mat1: number; mat2: number;
	speed: string; junk: boolean;
}
interface AcProblem { title: string; detail: string; tone: 'error' | 'warn' }
interface AcSearch { results: AcResult[]; problems: AcProblem[]; note: string | null }
const defaultGoal = (type: string): AcGoal => ({
	type, level: '', effects: [],
	minCharges: 0, minDuration: 0, minDurability: 0,
	maxIngLevel: 130, maxTier: 3, allowPowders: false, maxCopies: 6,
	allowReqs: noReqs(),
	mat1: 3, mat2: 3, speed: 'NORMAL'
});
const EFFECT_EXCLUDE = new Set(['left', 'right', 'above', 'under', 'touching', 'notTouching', 'durabilityModifier', 'dura', 'duration', 'charges']);
const weightOf = (e: AcEffect) => e.preferred ? 3 : 1;
const goodValue = (id: string, v: number) => LOWER_IS_BETTER.has(id) ? -v : v;
const effectLabel = (id: string) =>
	id === 'duration' ? 'Duration (seconds)' : id === 'charges' ? 'Charges' : statLabel(id);
const rawEffectValue = (i: any, id: string, consumable: boolean): number => {
	if (id === 'duration') return consumable ? Number(i?.consumableOnlyIDs?.duration) || 0 : 0;
	if (id === 'charges') return consumable ? Number(i?.consumableOnlyIDs?.charges) || 0 : 0;
	return idMax(i, id);
};
const distinctOf = (list: (any | null)[]) => new Set(list.filter(Boolean).map(x => normName(x!.displayName || x!.name))).size;
const multisetKey = (list: (any | null)[]) => list.map(i => normName(i?.displayName || i?.name)).sort().join('|');
function bestRecipeFor(goal: AcGoal): any | null {
	const list = recipesOfType(goal.type);
	if (!list.length) return null;
	if (goal.level) return list.find(r => levelKey(r) === goal.level) || null;
	return list[list.length - 1];
}
function typesGranting(id: string): string[] {
	if (id === 'duration' || id === 'charges') return ['Potion', 'Scroll', 'Food'];
	const types = new Set<string>();
	for (const i of dedupePool(ingredientPool())) {
		if (i.isPowder) continue;
		if (goodValue(id, idMax(i, id)) <= 0) continue;
		const sk = skillsOfIngredient(i);
		if (!sk.length) { CRAFTING_TYPES.forEach(t => types.add(t)); continue; }
		for (const s of sk) (SKILL_TO_TYPES[s] || []).forEach(t => types.add(t));
	}
	return CRAFTING_TYPES.filter(t => types.has(t));
}
interface Availability { id: string; label: string; count: number; maxSingle: number; looseCount: number; possibleTypes: string[] }
function analyzeAvailability(goal: AcGoal, recipe: any): Availability[] {
	const consumable = isConsumableType(goal.type);
	const strict = recipe ? poolFor(recipe, goal.type, goal.maxIngLevel, goal.maxTier, goal.allowPowders) : [];
	const loose = recipe ? poolFor(recipe, goal.type, 130, 3, true) : [];
	return goal.effects.map(e => {
		let count = 0, maxSingle = 0, looseCount = 0;
		for (const i of strict) {
			const v = goodValue(e.id, rawEffectValue(i, e.id, consumable));
			if (v > 0) { count++; if (v > maxSingle) maxSingle = v; }
		}
		for (const i of loose) if (goodValue(e.id, rawEffectValue(i, e.id, consumable)) > 0) looseCount++;
		return { id: e.id, label: effectLabel(e.id), count, maxSingle, looseCount, possibleTypes: typesGranting(e.id) };
	});
}
function evalCandidate(recipe: any, type: string, ings: (any | null)[], goal: AcGoal, norms: Record<string, number>, approach: string): AcResult {
	const s = summarizeCraft(recipe, type, ings, goal.mat1, goal.mat2);
	const values: Record<string, number> = {};
	const mins: Record<string, number> = {};
	const missing: string[] = [];
	const ratios: number[] = [];
	for (const e of goal.effects) {
		let v = 0, lo = 0;
		if (e.id === 'duration') { v = s.duration; lo = s.duration; }
		else if (e.id === 'charges') { v = s.charges; lo = s.charges; }
		else { v = s.ids[e.id]?.max || 0; lo = s.ids[e.id]?.min || 0; }
		values[e.id] = v; mins[e.id] = lo;
		const g = goodValue(e.id, v);
		if (g <= 0) missing.push(e.id);
		ratios.push(Math.max(0, g) / (norms[e.id] || 1));
	}
	let score = 0;
	for (let i = 0; i < goal.effects.length; i++) score += weightOf(goal.effects[i]) * ratios[i];
	if (ratios.length > 1) score += 4 * Math.min(...ratios);
	const deficits: string[] = [];
	let shortfall = 0;
	if (s.junk) deficits.push(isConsumableType(type) ? '0 duration (unusable)' : '0 durability (unusable)');
	if (isConsumableType(type)) {
		if (goal.minCharges > 0 && s.charges < goal.minCharges) {
			deficits.push(`${goal.minCharges - s.charges} charges short`);
			shortfall += (goal.minCharges - s.charges) / Math.max(1, goal.minCharges);
		}
		if (goal.minDuration > 0 && s.duration < goal.minDuration) {
			deficits.push(`${goal.minDuration - s.duration}s duration short`);
			shortfall += (goal.minDuration - s.duration) / Math.max(1, goal.minDuration);
		}
	} else {
		if (goal.minDurability > 0 && s.durability < goal.minDurability) {
			deficits.push(`${goal.minDurability - s.durability} durability short`);
			shortfall += (goal.minDurability - s.durability) / Math.max(1, goal.minDurability);
		}
		for (const k of REQ_KEYS) {
			if (s.reqs[k] > 0 && !goal.allowReqs[k]) {
				deficits.push(`${REQ_META[k].short} +${s.reqs[k]} not allowed`);
				shortfall += s.reqs[k] / 40;
			}
		}
	}
	if (missing.length) score -= 1000 * missing.length;
	if (deficits.length) score -= 500 * deficits.length + 200 * shortfall;
	return {
		key: multisetKey(ings), approach, type, recipe, level: levelKey(recipe), ings, eff: s.eff,
		score, distinct: distinctOf(ings), values, mins, reqs: s.reqs,
		duration: s.duration, charges: s.charges, durability: s.durability, itemLevel: s.level,
		meets: deficits.length === 0 && missing.length === 0,
		deficits, missing, mat1: goal.mat1, mat2: goal.mat2, speed: goal.speed, junk: s.junk
	};
}
const boostScore = (i: any): number => {
	const m = i?.ingredientPositionModifiers;
	if (!m) return 0;
	return ['left', 'right', 'above', 'under', 'touching', 'notTouching'].reduce((a, k) => a + Math.max(0, Number(m[k]) || 0), 0);
};
function climb(recipe: any, goal: AcGoal, norms: Record<string, number>, cands: any[], start: (any | null)[], maxC: number, approach: string): AcResult {
	const canPlace = (list: (any | null)[], slot: number, cand: any): boolean => {
		const nm = normName(cand.displayName || cand.name);
		let n = 0;
		list.forEach((x, k) => { if (k !== slot && x && normName(x.displayName || x.name) === nm) n++; });
		return n < maxC;
	};
	let best = start;
	let ev = evalCandidate(recipe, goal.type, best, goal, norms, approach);
	for (let pass = 0; pass < 4; pass++) {
		let improved = false;
		for (let slot = 0; slot < 6; slot++) {
			for (const c of cands) {
				if (!canPlace(best, slot, c)) continue;
				if (best[slot] && normName(best[slot]!.displayName) === normName(c.displayName)) continue;
				const trial = [...best]; trial[slot] = c;
				const t = evalCandidate(recipe, goal.type, trial, goal, norms, approach);
				if (t.score > ev.score + 1e-9 || (Math.abs(t.score - ev.score) < 1e-9 && t.distinct > ev.distinct)) {
					best = trial; ev = t; improved = true;
				}
			}
		}
		for (let a = 0; a < 6; a++) for (let b = a + 1; b < 6; b++) {
			if (!best[a] || !best[b]) continue;
			if (normName(best[a]!.displayName) === normName(best[b]!.displayName)) continue;
			const trial = [...best]; const t0 = trial[a]; trial[a] = trial[b]; trial[b] = t0;
			const t = evalCandidate(recipe, goal.type, trial, goal, norms, approach);
			if (t.score > ev.score + 1e-9) { best = trial; ev = t; improved = true; }
		}
		if (!improved) break;
	}
	return ev;
}
function runAutoCraft(goal: AcGoal): AcSearch {
	const problems: AcProblem[] = [];
	if (!goal.effects.length) return { results: [], problems: [{ title: 'Nothing selected', detail: 'Pick at least one desired effect.', tone: 'warn' }], note: null };
	if (!globalState.isLoaded) return { results: [], problems: [{ title: 'Database not loaded', detail: 'Run Update Databases in Settings first.', tone: 'error' }], note: null };
	const recipe = bestRecipeFor(goal);
	if (!recipe) return { results: [], problems: [{ title: `No ${goal.type} recipe found`, detail: 'Your database has no recipe of this type. Update Databases and try again.', tone: 'error' }], note: null };
	const avail = analyzeAvailability(goal, recipe);
	const impossible = avail.filter(a => a.count === 0);
	if (impossible.length) {
		for (const a of impossible) {
			const capped = a.looseCount > 0;
			const others = a.possibleTypes.filter(t => t !== goal.type);
			problems.push({
				title: `${a.label} cannot be crafted into a ${goal.type}`,
				detail: capped
					? `${a.looseCount} ingredient(s) grant it, but your Max ingredient level (${goal.maxIngLevel}) or tier (${goal.maxTier}★) caps exclude them. Raise those caps and search again.`
					: others.length
						? `No ${recipeSkills(recipe, goal.type)[0] || goal.type} ingredient grants it. It is available on: ${others.join(', ')}.`
						: 'No ingredient in your database grants this stat in a beneficial direction.'
				, tone: 'error'
			});
		}
		return { results: [], problems, note: null };
	}
	const pool = poolFor(recipe, goal.type, goal.maxIngLevel, goal.maxTier, goal.allowPowders);
	if (!pool.length) return { results: [], problems: [{ title: 'No usable ingredients', detail: 'Your level / tier caps leave nothing for this recipe. Loosen them.', tone: 'error' }], note: null };
	const consumable = isConsumableType(goal.type);
	const norms: Record<string, number> = {};
	for (const a of avail) norms[a.id] = Math.max(1, a.maxSingle * 6);
	const rawScore = (i: any): number => {
		let s = 0;
		for (const e of goal.effects) s += weightOf(e) * Math.max(0, goodValue(e.id, rawEffectValue(i, e.id, consumable))) / norms[e.id];
		return s;
	};
	const lvlOf = (i: any) => i.requirements?.level || i.level || 0;
	const ranked = pool.map(i => ({ i, s: rawScore(i) }))
		.sort((a, b) => b.s - a.s || lvlOf(b.i) - lvlOf(a.i) || normName(a.i.displayName).localeCompare(normName(b.i.displayName)));
	const useful = ranked.filter(r => r.s > 0).map(r => r.i);
	const amps = pool.filter(i => boostScore(i) > 0).sort((a, b) => boostScore(b) - boostScore(a));
	const needsRepair = consumable
		? (goal.minDuration > 0 || goal.minCharges > 0)
		: goal.minDurability > 0;
	const repairValue = (i: any): number => consumable
		? (Number(i.consumableOnlyIDs?.duration) || 0) / 60 + (Number(i.consumableOnlyIDs?.charges) || 0) * 4
		: ingredientDurability(i);
	const repairs = needsRepair
		? pool.filter(i => repairValue(i) > 0).sort((a, b) => repairValue(b) - repairValue(a)).slice(0, 10)
		: [];
	const reqFixers: any[] = [];
	if (!consumable) {
		const blocked = REQ_KEYS.filter(k => !goal.allowReqs[k]);
		if (blocked.length) {
			const relief = (i: any) => blocked.reduce((a, k) => a + Math.max(0, -(Number(i.itemOnlyIDs?.[REQ_META[k].field]) || 0)), 0);
			pool.filter(i => relief(i) > 0).sort((a, b) => relief(b) - relief(a)).slice(0, 8).forEach(i => reqFixers.push(i));
		}
	}
	const baseCands: any[] = [];
	const push = (list: any[], i: any) => { if (i && !list.some(c => normName(c.displayName) === normName(i.displayName))) list.push(i); };
	useful.slice(0, 22).forEach(i => push(baseCands, i));
	amps.slice(0, 10).forEach(i => push(baseCands, i));
	repairs.forEach(i => push(baseCands, i));
	reqFixers.forEach(i => push(baseCands, i));
	if (!baseCands.length) return { results: [], problems: [{ title: 'Nothing to combine', detail: 'No ingredient survives your caps with a useful value.', tone: 'error' }], note: null };
	const fill = (order: any[], maxC: number): (any | null)[] => {
		const out: (any | null)[] = [null, null, null, null, null, null];
		for (let slot = 0; slot < 6; slot++) {
			for (const c of order) {
				const nm = normName(c.displayName || c.name);
				const used = out.reduce((a, x) => a + (x && normName(x.displayName || x.name) === nm ? 1 : 0), 0);
				if (used < maxC) { out[slot] = c; break; }
			}
		}
		return out;
	};
	const search = (maxC: number, ban: Set<string>, approach: string, ampFirst = false): AcResult => {
		const cands = baseCands.filter(c => !ban.has(normName(c.displayName || c.name)));
		if (!cands.length) return evalCandidate(recipe, goal.type, [null, null, null, null, null, null], goal, norms, approach);
		const liveRepairs = repairs.filter(r => !ban.has(normName(r.displayName || r.name)));
		const order = ampFirst ? [...amps.filter(a => !ban.has(normName(a.displayName))), ...cands] : cands;
		const starts = [
			fill(cands, maxC),
			fill(order, maxC),
			fill([...useful.slice(0, 6).filter(u => !ban.has(normName(u.displayName))), ...cands], maxC)
		];
		if (liveRepairs.length) starts.push(fill([...liveRepairs, ...cands], maxC));
		if (reqFixers.length) starts.push(fill([...reqFixers, ...cands], maxC));
		let best: AcResult | null = null;
		for (const s of starts) {
			const r = climb(recipe, goal, norms, cands, s, maxC, approach);
			if (!best || r.score > best.score + 1e-9 || (Math.abs(r.score - best.score) < 1e-9 && r.distinct > best.distinct)) best = r;
		}
		return best!;
	};
	const dominant = (r: AcResult): string => {
		const counts = new Map<string, number>();
		r.ings.forEach(i => { if (i) { const n = normName(i.displayName || i.name); counts.set(n, (counts.get(n) || 0) + 1); } });
		let best = ''; let n = -1;
		for (const [k, v] of counts) if (v > n) { n = v; best = k; }
		return best;
	};
	const nameOf = (n: string) => baseCands.find(c => normName(c.displayName || c.name) === n)?.displayName || 'the top ingredient';
	const collected: AcResult[] = [];
	const add = (r: AcResult) => { if (r.meets) collected.push(r); };
	const first = search(goal.maxCopies, new Set(), 'Best match');
	add(first);
	if (goal.maxCopies > 1) add(search(1, new Set(), 'Six different ingredients'));
	const ban1 = new Set([dominant(first)]);
	add(search(goal.maxCopies, ban1, `Without ${nameOf(dominant(first))}`, true));
	if (collected.length < 3 && goal.maxCopies > 2) add(search(2, new Set(), 'Max 2 copies each'));
	if (collected.length < 3) {
		const second = collected[1];
		const ban2 = new Set([dominant(first), ...(second ? [dominant(second)] : [])]);
		add(search(goal.maxCopies, ban2, 'Alternative mix', true));
	}
	if (!collected.length) {
		const relaxed = first;
		const blockedReq = relaxed.deficits.filter(d => d.includes('not allowed'));
		if (relaxed.missing.length) {
			problems.push({
				title: 'These stats cannot be combined here',
				detail: `Every layout leaves ${relaxed.missing.map(effectLabel).join(', ')} at zero. Drop that stat, or pick a recipe type whose ingredients grant it.`,
				tone: 'error'
			});
		} else if (blockedReq.length) {
			problems.push({
				title: 'No craft stays inside your skill-point rule',
				detail: `Best reachable still needs ${blockedReq.join(', ')}. Allow those requirements below, or drop a stat so a requirement-free ingredient can fit.`,
				tone: 'warn'
			});
		} else if (relaxed.deficits.length) {
			problems.push({
				title: 'No craft meets your hard limits',
				detail: consumable
					? `Best reachable while keeping your stats: ${relaxed.charges} charges and ${relaxed.duration}s duration (you require ${goal.minCharges} / ${goal.minDuration}s). Lower the minimums, raise the material tiers, or allow more copies.`
					: `Best reachable while keeping your stats: ${relaxed.durability} durability (you require ${goal.minDurability}). Lower the minimum, raise the material tiers, or drop a stat so a durability ingredient can fit.`,
				tone: 'warn'
			});
		} else {
			problems.push({ title: 'Nothing usable found', detail: 'Every combination ends as junk. Raise the material tiers or loosen the rules.', tone: 'error' });
		}
		return { results: [], problems, note: null };
	}
	const byKey = new Map<string, AcResult>();
	for (const r of collected) {
		const cur = byKey.get(r.key);
		if (!cur || r.score > cur.score + 1e-9) byKey.set(r.key, r);
	}
	const unique = Array.from(byKey.values()).sort((a, b) => b.score - a.score || b.distinct - a.distinct);
	const results = unique.slice(0, 3);
	const note = results.length < 3
		? `Only ${results.length} genuinely different craft${results.length === 1 ? '' : 's'} satisfy your rules - no duplicates are padded in.`
		: null;
	return { results, problems, note };
}
// ---------------------------------------------------------------------------
// RECIPE BOOK  (STATIC · developer-maintained · read-only · NOT per-profile)
// Edit RECIPE_BOOK below to change the book for EVERYONE in the next build.
// ---------------------------------------------------------------------------
type BookKind = 'craft' | 'item';
interface BookEntry {
	id: string; order: number; name: string; group: string; url: string;
	kind: BookKind; itemName: string; itemSlot: string;
	type: string; level: string; mat1: number; mat2: number; speed: string;
	ingredients: (string | null)[]; notes: string; createdAt: string;
}
const CB = 'https://wynnbuilder.github.io/crafter/#';
const RECIPE_BOOK: { name: string; group: string; url: string; notes: string; kind?: BookKind; itemName?: string; itemSlot?: string }[] = [
	// ================= GXP (5) =================
	{ group: 'GXP', name: 'Cheap GXP Armors', url: CB + '4uquququququqGK00', notes: 'Cheap Gathering XP Armors from LVL 55 and up.' },
	{ group: 'GXP', name: 'Cheap GXP Accessories', url: CB + '4CJCJCJCJCJCJqH00', notes: 'Cheap Gathering XP Acessories from LVL 44 and up.' },
	{ group: 'GXP', name: 'GXP (10Min)', url: CB + '4CVCVCVCVCVCV8da0', notes: '' },
	{ group: 'GXP', name: 'GXP (20Min)', url: CB + '4eJeJeJeJeJeJaca0', notes: '' },
	{ group: 'GXP', name: 'GXP / Raw HP (10Min)', url: CB + '4CqaoaoCqCqaoqca0', notes: '' },
	// ================= LQ/LB (15) =================
	{ group: 'LQ/LB', name: 'Helmet LB 24-32', url: CB + '4ebebebebececida0', notes: 'Also a ton of nice bonuses :3' },
	{ group: 'LQ/LB', name: 'Chestplate LB 200 (Discoverer)', url: '', kind: 'item', itemName: 'Discoverer', itemSlot: 'chestplate', notes: 'Just use Discoverer... you not going to make anything better.' },
	{ group: 'LQ/LB', name: 'Leggings / Boots - LB 24-33 / LQ 18-24', url: CB + '4OayayauNuNuNSea0', notes: 'This hardly gets any better than this :3' },
	{ group: 'LQ/LB', name: 'Accessories LQ 4-12', url: CB + '4OcWXWXWXWXOcafa0', notes: '' },
	{ group: 'LQ/LB', name: 'Accessories LB 18-28', url: CB + '4idOcididmaOcafa0', notes: '' },
	{ group: 'LQ/LB', name: 'Lockpick (Bow / Staff / Relic) - LQ 6-13 / LB 56-62', url: CB + '4OmWdiaOmOmiaCi850', notes: 'Do NOT attack with this! Its Only for opening chests with!' },
	{ group: 'LQ/LB', name: 'Lockpick (Spear / Dagger) - LQ 6-12 / LB 52-58', url: CB + '4CZOmOmOmOmOmqh850', notes: 'Do NOT attack with this! Its Only for opening chests with!' },
	{ group: 'LQ/LB', name: 'LB 30-48', url: CB + '4qPqPqPqPqPqP4h00', notes: 'Good and decent price' },
	{ group: 'LQ/LB', name: 'LB 6-24', url: CB + '44747474747474h00', notes: 'Extremely Cheap' },
	{ group: 'LQ/LB', name: 'LB 6-36', url: CB + '4OIOIOIOIOIOIig00', notes: 'Cheap' },
	{ group: 'LQ/LB', name: 'LB 54-66', url: CB + '4aSaSaSaSaSWRiga0', notes: 'Easy to farm the materials for this' },
	{ group: 'LQ/LB', name: 'LB 0-42', url: CB + '4q8q8q8q8q8q8Kga0', notes: 'Gambling :3' },
	{ group: 'LQ/LB', name: 'LB 30-36', url: CB + '4WfWfWfWfWfWfKga0', notes: 'Good but expensive' },
	{ group: 'LQ/LB', name: 'LQ 12-18', url: CB + '48E8E8E8E8E8E4ha0', notes: '' },
	{ group: 'LQ/LB', name: 'LQ 6', url: CB + '4u7u7u7u7u7u7Kga0', notes: '' },
	// ================= MR/MS (9) =================
	{ group: 'MR/MS', name: 'Bow / Staff / Relic MR 28-44', url: CB + '4KpucWqWd0lWqCi850', notes: 'Do NOT attack with this! It Only for Holding while regenerating mana!' },
	{ group: 'MR/MS', name: 'Spear / Dagger MR 26-29', url: CB + '4KbunacunSd8Oqha40', notes: 'Do NOT attack with this! It Only for Holding while regenerating mana!' },
	{ group: 'MR/MS', name: 'P - MR 24-36 MS 12-18', url: CB + '4mRmRmRmRmRmRiga0', notes: '' },
	{ group: 'MR/MS', name: 'S - MR 24-36 MS 12-18', url: CB + '4mRmRmRmRmRmRKga0', notes: '' },
	{ group: 'MR/MS', name: 'MR 18', url: CB + '4mOmOmOmOmOmO4ha0', notes: 'Meow catfood :3' },
	{ group: 'MR/MS', name: 'MR 24', url: CB + '4WaWaWaWaWaWa4ha0', notes: 'More than a hour! You probably dont need this....' },
	{ group: 'MR/MS', name: 'MS 24', url: CB + '4qHqHqHqHqHqHiga0', notes: '' },
	{ group: 'MR/MS', name: 'MS 20', url: CB + '4SXSXSXSXSXKaKga0', notes: '' },
	{ group: 'MR/MS', name: 'MS 20-25', url: CB + '4eUeUeUeUeUKa4ha0', notes: '' },
	// ================= ATK / DEF / HP (20) =================
	{ group: 'ATK / DEF / HP', name: 'Spell % / Melee % 70-105', url: CB + '4mWmWmWmWmWKaiga0', notes: '' },
	{ group: 'ATK / DEF / HP', name: 'Rainbow DMG % 36', url: CB + '4y5y5y5y5y5y5iga0', notes: '' },
	{ group: 'ATK / DEF / HP', name: 'Health Flat 6K', url: CB + '4aoKaaoKaaoaoiga0', notes: '' },
	{ group: 'ATK / DEF / HP', name: 'Rainbow DMG % 30', url: CB + '4uGuGuGuGuGuG4ha0', notes: '' },
	{ group: 'ATK / DEF / HP', name: 'HP Regen and Speel DMG % 48', url: CB + '4aMaMaMaMaMaM4ha0', notes: '' },
	{ group: 'ATK / DEF / HP', name: 'Rainbow DEF% 72', url: CB + '4GoGoGoGoGoGo4ha0', notes: '' },
	{ group: 'ATK / DEF / HP', name: 'Health Flat 3K and Fire DMG/DEF', url: CB + '48S8S8S8S8S8S4ha0', notes: '' },
	{ group: 'ATK / DEF / HP', name: 'Melee Raw and % 36', url: CB + '4i9i9i9i9i9i9Kga0', notes: '' },
	{ group: 'ATK / DEF / HP', name: 'Rainbow DMG % 42', url: CB + '4qiqiqiqiqiqiKga0', notes: '' },
	{ group: 'ATK / DEF / HP', name: 'STR / Melee % 42', url: CB + '4WEWEWEWEWEWEKga0', notes: '' },
	{ group: 'ATK / DEF / HP', name: 'DEX / Life Steal', url: CB + '4mEmEmEmEmEmEKga0', notes: '' },
	{ group: 'ATK / DEF / HP', name: 'INT / Spell % 48', url: CB + '44N4N4N4N4N4NKga0', notes: '' },
	{ group: 'ATK / DEF / HP', name: 'DEF / Health Flat', url: CB + '4yEyEyEyEyEyEKga0', notes: '' },
	{ group: 'ATK / DEF / HP', name: 'AGI / Walk Speed', url: CB + '48N8N8N8N8N8NKga0', notes: '' },
	{ group: 'ATK / DEF / HP', name: 'Spell Raw / Melee Raw', url: CB + '4iPiPiPiPiPKaKga0', notes: '' },
	{ group: 'ATK / DEF / HP', name: 'Health Flat 12K', url: CB + '48bWd0o8b8buYiga0', notes: 'Complex / Expensive (For Wars)' },
	{ group: 'ATK / DEF / HP', name: 'Rainbow DMG% 100+', url: CB + '4Ka8c4eWd4e4eiga0', notes: 'Complex / Expensive (For Wars)' },
	{ group: 'ATK / DEF / HP', name: 'Statue Spell % / Melee % 180', url: CB + '4qZGZqZGZqZGZig00', notes: 'Complex / Expensive (For Wars)' },
	{ group: 'ATK / DEF / HP', name: 'Rainbow DMG% 90', url: CB + '4KdKdaZKaCZCZKga0', notes: 'Complex / Expensive (For Wars)' },
	{ group: 'ATK / DEF / HP', name: 'Elemental DMG% 32', url: CB + '44n4nKaKaCZCZKga0', notes: 'Complex / Expensive (For Wars)' },
	// ================= Troll / Joke (4) =================
	{ group: 'Troll / Joke', name: 'What Damage? (Yes... Almost a Hour)', url: CB + '4uYuYuYuYuYuYiga0', notes: '' },
	{ group: 'Troll / Joke', name: 'Going Somewhere? (Half a Hour)', url: CB + '4GRGRGRGRGRGRKga0', notes: 'SCROLLS CAN GET YOU BANNED!' },
	{ group: 'Troll / Joke', name: 'What Damage?', url: CB + '4CCCCCCCCCCCCKga0', notes: 'SCROLLS CAN GET YOU BANNED!' },
	{ group: 'Troll / Joke', name: 'Edible Cancer (Yes... 1,5 Hour)', url: CB + '4OSOSOSOSOSOS4ha0', notes: '' }
];
const GROUP_HUE: Record<string, string> = {
	'GXP': '#55ff55',
	'LQ/LB': '#ffaa00',
	'MR/MS': '#55ffff',
	'ATK / DEF / HP': '#ff5555',
	'Troll / Joke': '#ff55ff'
};
const groupHue = (g: string) => GROUP_HUE[g] || '#22d3ee';
const RARITY_HUE: Record<string, string> = {
	normal: '#ffffff', unique: '#ffff55', rare: '#ff55ff',
	legendary: '#55ffff', fabled: '#ff5555', mythic: '#aa00aa', set: '#55ff55'
};
const hashFromUrl = (u: string): string => {
	const s = String(u || '').trim();
	return s.includes('#') ? s.split('#')[1] : s;
};
const blankEntry = (over: Partial<BookEntry>): BookEntry => ({
	id: `book_${Date.now()}_${Math.floor(Math.random() * 9999)}`,
	order: 0, name: 'Recipe', group: 'Uncategorized', url: '',
	kind: 'craft', itemName: '', itemSlot: '',
	type: '', level: '', mat1: 3, mat2: 3, speed: 'NORMAL',
	ingredients: [null, null, null, null, null, null], notes: '',
	createdAt: new Date().toISOString(),
	...over
});
interface BookRow {
	entry: BookEntry; type: string; level: string; mat1: number; mat2: number; speed: string;
	names: (string | null)[]; ings: (any | null)[]; summary: CraftSummary | null;
	missing: string[]; recipe: any | null; resolved: boolean;
}
const Styles = () => (
	<style>{`
.font-ascii{font-family:'AsciiFont','WynncraftFont',monospace}
.font-wynncraft{font-family:'WynncraftFont',sans-serif;letter-spacing:.5px}
.wynn-scrollbar::-webkit-scrollbar{width:7px;height:7px}
.wynn-scrollbar::-webkit-scrollbar-track{background:#101214;border-radius:4px}
.wynn-scrollbar::-webkit-scrollbar-thumb{background:linear-gradient(#3d4450,#2a2f38);border-radius:4px;border:1px solid #101214}
.wynn-scrollbar::-webkit-scrollbar-thumb:hover{background:linear-gradient(#55ff55,#22d3ee)}
.wb-panel{background:#181a1b;border:1px solid #2e3033;border-radius:4px}
.wb-btn{background:#1a1c1d;border:1px solid #444;color:#fff;border-radius:4px;cursor:pointer;transition:.1s}
.wb-btn:hover{background:#2a2a2a;border-color:#666}
.wb-btn:disabled{opacity:.45;cursor:not-allowed}
.wb-btn.active{background:#2a2a2a;border-color:#55ff55;color:#55ff55}
.wb-input{background:#111;border:1px solid #444;color:#fff;outline:none;border-radius:2px}
.wb-input:focus{border-color:#55ff55}
select.wb-input{appearance:menulist!important;cursor:pointer}
select.wb-input option{background:#111;color:#fff}
.wb-equip-slot{background:#1a1c1d;border:1px solid #2e3033;border-radius:4px;display:flex;align-items:center;padding:6px 8px;gap:10px;cursor:pointer;height:50px;transition:border-color .1s}
.wb-equip-slot:hover{border-color:#555}
.wb-equip-slot.bad{border-color:#fb7185;background:rgba(244,63,94,.07)}
.hist-btn{display:flex;align-items:center;gap:4px;padding:6px 8px;border-radius:3px;border:1px solid #3a3a3a;background:#111;color:#cbd5e1;transition:.12s;cursor:pointer}
.hist-btn:hover:not(:disabled){background:#222;border-color:#666;color:#fff}
.hist-btn:disabled{opacity:.32;cursor:not-allowed}
.wb-flat .rounded,.wb-flat .rounded-sm,.wb-flat .rounded-md,.wb-flat .rounded-lg,.wb-flat .rounded-xl,.wb-flat .rounded-2xl{border-radius:0}
.wb-flat .wb-panel,.wb-flat .wb-btn,.wb-flat .wb-input,.wb-flat .wb-equip-slot,.wb-flat .hist-btn{border-radius:0}
.wb-flat .wynn-scrollbar::-webkit-scrollbar-track,.wb-flat .wynn-scrollbar::-webkit-scrollbar-thumb{border-radius:0}
`}</style>
);
const getRecipeIcon = (type: string) => {
	const t = String(type || '').toLowerCase();
	if (['potion', 'scroll', 'food'].includes(t)) return `/wynncraft/Items/Materials/${t}.png`;
	if (['spear', 'dagger', 'bow', 'wand', 'relik'].includes(t)) return `/wynncraft/Items/Weapons/${t}.png`;
	if (['helmet', 'chestplate', 'leggings', 'boots'].includes(t)) return `/wynncraft/Items/Armours/${t}.png`;
	if (['ring', 'bracelet', 'necklace'].includes(t)) return `/wynncraft/Items/Accessories/${t}.png`;
	return '/wynncraft/Items/Frame/square.png';
};
const fmtVal = (n: number) => Math.round(Number(n) || 0).toLocaleString();
export default function Crafting(props: { primaryColor: string; currentPlayer: any; saveProfile: (u: any) => Promise<void> }) {
	const flat = () => (props.currentPlayer?.theme?.style || 'flat') === 'flat';
	const [activeSlot, setActiveSlot] = createSignal<number | null>(null);
	const [modalSearch, setModalSearch] = createSignal('');
	const [isSaveModalOpen, setIsSaveModalOpen] = createSignal(false);
	const [newBuildFolder, setNewBuildFolder] = createSignal('');
	const [isImportOpen, setIsImportOpen] = createSignal(false);
	const [importText, setImportText] = createSignal('');
	const [engineResult, setEngineResult] = createSignal<CraftResult | null>(null);
	const [showEngine, setShowEngine] = createSignal(true);
	const [retrying, setRetrying] = createSignal(false);
	const powderItems = createMemo(() => makePowderItems());
	// ---- Recipe Book (static, read-only) ----
	const [bookOpen, setBookOpen] = createSignal(false);
	const [bookSearch, setBookSearch] = createSignal('');
	const [bookGroup, setBookGroup] = createSignal('All');
	// The book is compiled straight from RECIPE_BOOK - identical on every profile,
	// always complete, and updated automatically when the developer edits the list.
	const staticBook = createMemo<BookEntry[]>(() =>
		RECIPE_BOOK.map((s, i) => blankEntry({
			id: 'dev_' + i,
			order: i,
			name: s.name,
			group: s.group,
			url: s.url,
			notes: s.notes,
			kind: s.kind || 'craft',
			itemName: s.itemName || '',
			itemSlot: s.itemSlot || ''
		}))
	);
	// ---- Auto Craft ----
	const [acOpen, setAcOpen] = createSignal(false);
	const [acGoal, setAcGoal] = createSignal<AcGoal>(defaultGoal('Spear'));
	const [acBusy, setAcBusy] = createSignal(false);
	const [acSearch, setAcSearch] = createSignal<AcSearch | null>(null);
	const [acEffectSearch, setAcEffectSearch] = createSignal('');
	const patchGoal = (p: Partial<AcGoal>) => { setAcGoal(g => ({ ...g, ...p })); setAcSearch(null); };
	// ---- LAYOUT ----
	let rootRef!: HTMLDivElement;
	let levelSelectEl!: HTMLSelectElement;
	let acLevelSelectEl!: HTMLSelectElement;
	const [rootW, setRootW] = createSignal(1200);
	const side = createMemo(() => rootW() >= 1100);
	const leftW = createMemo(() => side() ? rootW() - 400 - 24 - 48 : rootW() - 48);
	const ingCols = createMemo(() => leftW() >= 520 ? 2 : 1);
	const cardCols = createMemo(() => Math.max(1, Math.min(2, Math.floor(leftW() / 320))));
	const recipeRow = createMemo(() => leftW() >= 520);
	onMount(() => {
		initCraftEngine();
		loadEngineIngredients();
		claimHistoryScope();
		if (!presentSnap) resetHistory('Current craft');
		const measure = () => setRootW(rootRef?.clientWidth || 1200);
		measure();
		const ro = new ResizeObserver(measure);
		if (rootRef) ro.observe(rootRef);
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
		onCleanup(() => {
			ro.disconnect();
			window.removeEventListener('keydown', onKey, true);
			window.removeEventListener('mousedown', onMouseDown, true);
			window.removeEventListener('mouseup', blockNav, true);
			window.removeEventListener('auxclick', blockNav, true);
		});
	});
	const availableRecipes = createMemo(() => {
		if (!globalState.isLoaded) return [];
		return recipesOfType(recipeType());
	});
	const selectedRecipe = createMemo(() => {
		const recipes = availableRecipes();
		if (!recipes.length) return null;
		return recipes.find((x: any) => levelKey(x) === recipeLevel()) || pickRecipe(recipeType(), recipeLevel());
	});
	createEffect(() => {
		if (loadLock) return;
		const r = selectedRecipe();
		if (!r) return;
		const expected = levelKey(r);
		if (expected !== recipeLevel()) setRecipeLevel(expected);
	});
	createEffect(() => {
		const v = recipeLevel();
		availableRecipes();
		queueMicrotask(() => {
			const el = levelSelectEl;
			if (el && el.value !== v) el.value = v;
		});
	});
	createEffect(() => {
		globalState.isLoaded;
		engineIngredients().length;
		if (!pendingMissing.some(Boolean)) return;
		const cur = untrack(ingredients);
		const next = [...cur];
		let changed = false;
		const still: (string | null)[] = [];
		pendingMissing.forEach((nm, i) => {
			if (!nm) { still.push(null); return; }
			if (next[i]) { still.push(null); return; }
			const hit = resolveIngredient(nm);
			if (hit) { next[i] = hit; changed = true; still.push(null); }
			else still.push(nm);
		});
		if (changed) {
			setIngredients(next);
			presentSnap = takeSnap(presentSnap?.label || 'Loaded craft');
			syncHistoryUi();
		}
		pendingMissing = still;
		const missing = still.filter(Boolean) as string[];
		const rep = untrack(loadReport);
		if (rep) setLoadReport({ ...rep, filled: next.filter(Boolean).length, missing });
		if (changed && !missing.length) showToast('All ingredients resolved - the craft is fully loaded.', 'success');
	});
	const retryResolve = () => {
		const cur = ingredients();
		const next = [...cur];
		let changed = false;
		const still: string[] = [];
		pendingMissing.forEach((nm, i) => {
			if (!nm || next[i]) return;
			const hit = resolveIngredient(nm);
			if (hit) { next[i] = hit; changed = true; } else still.push(nm);
		});
		if (changed) setIngredients(next);
		pendingMissing = next.map((v, i) => v ? null : (pendingMissing[i] || null));
		const rep = loadReport();
		if (rep) setLoadReport({ ...rep, filled: next.filter(Boolean).length, missing: still });
		say(changed ? 'Resolved more ingredients.' : 'Still waiting on the ingredient database.');
	};
	const matMult = createMemo(() => {
		const mats = selectedRecipe()?.materials || [];
		const a1 = Number(mats[0]?.amount) || 1;
		const a2 = Number(mats[1]?.amount) || 1;
		return (TIER_MULT[mat1Tier()] * a1 + TIER_MULT[mat2Tier()] * a2) / (a1 + a2);
	});
	const recipeMaterials = createMemo(() => {
		const recipe = selectedRecipe();
		if (!recipe) return [];
		return (recipe.materials || []).map((m: any) => {
			const clean = cleanMatName(m.item);
			return { name: clean, level: getMaterialLevel(clean) ?? (recipe.level?.minimum || 0), amount: m.amount || 0 };
		});
	});
	const effectiveness = createMemo(() => effectivenessOf(ingredients()));
	const isWeaponType = () => isWeaponTypeKey(recipeType());
	const isConsumable = () => isConsumableType(recipeType());
	const isAccessoryType = () => ['ring', 'bracelet', 'necklace'].includes(recipeType().toLowerCase());
	const slotIssues = createMemo(() => {
		const recipe = selectedRecipe();
		if (!recipe) return [] as { slot: number; name: string; reasons: string[] }[];
		const skills = recipeSkills(recipe, recipeType());
		const maxLvl = recipe.level?.maximum || 130;
		const out: { slot: number; name: string; reasons: string[] }[] = [];
		ingredients().forEach((ing, i) => {
			if (!ing) return;
			const reasons: string[] = [];
			const lvl = ing.requirements?.level || ing.level || 0;
			if (ing.isPowder) {
				if (isConsumable()) reasons.push('powders cannot go into consumables');
			} else {
				if (lvl > maxLvl) reasons.push(`Lv ${lvl} is above this recipe (max ${maxLvl})`);
				const isk = skillsOfIngredient(ing);
				if (skills.length && isk.length && !isk.some(s => skills.includes(s))) {
					reasons.push(`made for ${isk.join(' / ')} - this recipe is ${skills.join(' / ')}`);
				}
			}
			if (reasons.length) out.push({ slot: i, name: String(ing.displayName || ing.name), reasons });
		});
		return out;
	});
	const issueSlots = createMemo(() => new Set(slotIssues().map(i => i.slot)));
	const clearIncompatible = () => {
		const bad = issueSlots();
		if (!bad.size) return;
		const next = ingredients().map((v, i) => bad.has(i) ? null : v);
		setIngredients(next);
		commit('Removed incompatible ingredients');
		say(`Removed ${bad.size} incompatible ingredient(s).`);
	};
	const localCraft = createMemo(() => {
		const recipe = selectedRecipe();
		if (!recipe) return null;
		const consumable = isConsumable();
		const isWeapon = isWeaponType();
		const isAccessory = isAccessoryType();
		const ings = ingredients();
		const effs = effectiveness();
		const multi = matMult();
		const baseName = 'Crafted ' + recipe.type;
		const subType = recipe.type.toLowerCase();
		const item: any = {
			name: customItemName().trim() || baseName,
			displayName: customItemName().trim() || baseName,
			type: consumable ? subType : (isWeapon ? 'weapon' : (isAccessory ? 'accessory' : 'armour')),
			subType, tier: 'Crafted', rarity: 'crafted', identifications: {},
			requirements: { level: recipe.level?.maximum || 1, strength: 0, dexterity: 0, intelligence: 0, defence: 0, agility: 0 },
			base: {}
		};
		const low = recipe.healthOrDamage?.minimum || 0;
		const high = recipe.healthOrDamage?.maximum || 0;
		let durMin = Math.round(normRecipeDur(recipe.durability?.minimum || 0) * multi);
		let durMax = Math.round(normRecipeDur(recipe.durability?.maximum || 0) * multi);
		let durationMin = Math.round((recipe.duration?.minimum || 0) * multi);
		let durationMax = Math.round((recipe.duration?.maximum || 0) * multi);
		let charges = 3;
		let powderSlots = 0;
		const baseDef: Record<string, number> = { earth: 0, thunder: 0, water: 0, fire: 0, air: 0 };
		ings.forEach((ing, i) => {
			if (!ing) return;
			const effMult = Number((effs[i] / 100).toFixed(2));
			if (ing.requirements?.level && ing.requirements.level > item.requirements.level) item.requirements.level = ing.requirements.level;
			if (consumable) {
				if (ing.consumableOnlyIDs) {
					durationMin += ing.consumableOnlyIDs.duration || 0;
					durationMax += ing.consumableOnlyIDs.duration || 0;
					charges += ing.consumableOnlyIDs.charges || 0;
				}
			} else if (ing.itemOnlyIDs) {
				const dura = ingredientDurability(ing);
				durMin += dura; durMax += dura;
				const reqMult = ing.isPowder ? 1 : effMult;
				item.requirements.strength += Math.round((ing.itemOnlyIDs.strengthRequirement || 0) * reqMult + 1e-9);
				item.requirements.dexterity += Math.round((ing.itemOnlyIDs.dexterityRequirement || 0) * reqMult + 1e-9);
				item.requirements.intelligence += Math.round((ing.itemOnlyIDs.intelligenceRequirement || 0) * reqMult + 1e-9);
				item.requirements.defence += Math.round((ing.itemOnlyIDs.defenceRequirement || 0) * reqMult + 1e-9);
				item.requirements.agility += Math.round((ing.itemOnlyIDs.agilityRequirement || 0) * reqMult + 1e-9);
			}
			if (ing.isPowder && !consumable && !isWeapon) {
				const eIdx = POWDER_ELEMENTS_LC.indexOf(String(ing.element || '').toLowerCase());
				const tIdx = Math.min(Math.max((Number(ing.tierLevel) || 1) - 1, 0), 6);
				if (eIdx >= 0) {
					baseDef[POWDER_ELEMENTS_LC[eIdx]] += POWDER_DEF_PLUS[tIdx];
					baseDef[POWDER_ELEMENTS_LC[(eIdx + 4) % 5]] -= POWDER_DEF_MINUS[tIdx];
				}
			}
			if (ing.identifications) {
				Object.entries(ing.identifications).forEach(([k, v]: [string, any]) => {
					if (k === 'powderSlots') {
						const num = typeof v === 'object' ? (v.max || v.raw || 0) : (Number(v) || 0);
						powderSlots += Math.floor(num * effMult);
						return;
					}
					let min = 0, max = 0;
					if (typeof v === 'object' && v !== null) {
						min = v.min !== undefined ? v.min : (v.minimum || 0);
						max = v.max !== undefined ? v.max : (v.maximum || 0);
					} else { min = Number(v) || 0; max = min; }
					if (!item.identifications[k]) item.identifications[k] = { min: 0, max: 0 };
					const rolls = [Math.floor(min * effMult), Math.floor(max * effMult)].sort((a, b) => a - b);
					item.identifications[k].min += rolls[0];
					item.identifications[k].max += rolls[1];
				});
			}
		});
		Object.keys(item.identifications).forEach(k => {
			const min = Math.floor(item.identifications[k].min);
			const max = Math.floor(item.identifications[k].max);
			if (min === 0 && max === 0) delete item.identifications[k];
			else item.identifications[k] = { min, max };
		});
		if (consumable) {
			item.consumableOnlyIDs = { duration: durationMax, charges: Math.max(1, charges) };
		} else {
			item.itemOnlyIDs = { durabilityModifier: Math.max(0, Math.floor(durMax)) * 1000 };
			if (isWeapon) {
				let ratio = 1;
				if (attackSpeed() === 'SLOW') ratio = 2.05 / 1.5;
				else if (attackSpeed() === 'FAST') ratio = 2.05 / 2.5;
				const nLow = Math.floor(Math.floor(low * multi) * ratio);
				const nHigh = Math.floor(Math.floor(high * multi) * ratio);
				const lowRoll = { min: Math.floor(nLow * 0.9), max: Math.floor(nLow * 1.1) };
				const highRoll = { min: Math.floor(nHigh * 0.9), max: Math.floor(nHigh * 1.1) };
				item.base.baseDamage = highRoll;
				item.base.baseDamageLow = lowRoll;
				item.base.baseAttackSpeed = attackSpeed();
				const aps = APS[attackSpeed()] || 2.05;
				item.dpsRange = `${(((lowRoll.min + lowRoll.max) / 2) * aps).toFixed(3)}→${(((highRoll.min + highRoll.max) / 2) * aps).toFixed(3)}`;
				item.averageDps = ((highRoll.min + highRoll.max) / 2) * aps;
				for (const e of ['Earth', 'Thunder', 'Water', 'Fire', 'Air']) item.base[`base${e}Damage`] = { min: 0, max: 0 };
			} else {
				item.base.baseHealth = Math.floor(high * multi);
				item.base.baseHealthLow = Math.floor(low * multi);
				item.base.baseEarthDefence = baseDef.earth;
				item.base.baseThunderDefence = baseDef.thunder;
				item.base.baseWaterDefence = baseDef.water;
				item.base.baseFireDefence = baseDef.fire;
				item.base.baseAirDefence = baseDef.air;
			}
		}
		if (powderSlots > 0) item.powderSlots = Math.min(powderSlots, 3);
		return markJunk(item);
	});
	const engineSafeNames = (): (string | null)[] =>
		ingredients().map(i => {
			if (!i) return null;
			const nm = i.displayName || i.name || null;
			if (!nm) return null;
			if (i.isPowder) return nm;
			return resolveEngineIngredientName(nm);
		});
	const unresolvedCount = createMemo(() => {
		engineIngredients().length;
		return ingredients().filter((i: any) => i && !i.isPowder && !resolveEngineIngredientName(i.displayName || i.name)).length;
	});
	let engineTimer: any = null;
	createEffect(() => {
		const local = localCraft();
		const names = engineSafeNames();
		const tiers = [mat1Tier(), mat2Tier()];
		const spd = attackSpeed();
		const recipe = selectedRecipe();
		const blocked = unresolvedCount();
		clearTimeout(engineTimer);
		if (!local || !recipe) { setEngineResult(null); setParityNote(null); return; }
		if (blocked > 0) {
			setEngineResult(null);
			setParityNote(`${blocked} ingredient${blocked === 1 ? '' : 's'} not in the engine table yet - showing built-in maths so your craft is not lost.`);
			return;
		}
		setParityNote(null);
		engineTimer = setTimeout(async () => {
			let hash = '';
			try {
				const url = encodeCraftUrl(names, (globalState as any).wb_ingreds, (globalState as any).wb_recipes, tiers, spd, recipe);
				hash = url.includes('#') ? url.split('#')[1] : '';
			} catch { setEngineResult(null); return; }
			if (!hash) { setEngineResult(null); return; }
			const res = await computeCraft({ hash, recipeType: recipe.type, isWeapon: isWeaponType(), isConsumable: isConsumable() });
			setEngineResult(res);
		}, 220);
	});
	onCleanup(() => clearTimeout(engineTimer));
	const craftedItem = createMemo(() => {
		const local = localCraft();
		if (!local) return null;
		const eng = engineResult();
		if (!eng || !showEngine() || unresolvedCount() > 0) return local;
		const merged: any = JSON.parse(JSON.stringify(local));
		merged.junk = false; merged.junkReason = '';
		if (eng.level > 0) merged.requirements.level = eng.level;
		if (Object.keys(eng.identifications).length > 0) {
			merged.identifications = {};
			for (const [k, v] of Object.entries(eng.identifications)) merged.identifications[k] = { min: v.min, max: v.max };
		}
		if (eng.powderSlots > 0) merged.powderSlots = Math.min(eng.powderSlots, 3);
		if (isConsumable()) {
			const localCharges = Number(local.consumableOnlyIDs?.charges) || 3;
			const localDuration = Number(local.consumableOnlyIDs?.duration) || 0;
			merged.consumableOnlyIDs = { duration: eng.duration || localDuration, charges: Math.max(1, localCharges, eng.charges || 0) };
		} else {
			if (eng.durability) merged.itemOnlyIDs = { durabilityModifier: Math.floor(eng.durability) * 1000 };
			const rq = eng.reqs;
			if (rq) merged.requirements = { ...merged.requirements, strength: rq.strength, dexterity: rq.dexterity, intelligence: rq.intelligence, defence: rq.defence, agility: rq.agility };
			if (isWeaponType()) {
				const nd = eng.damages.neutral;
				if (nd) {
					merged.base.baseDamage = { min: nd.min, max: nd.max };
					if (nd.lowMin !== undefined) merged.base.baseDamageLow = { min: nd.lowMin, max: nd.lowMax ?? nd.lowMin };
				}
				for (const e of ['earth', 'thunder', 'water', 'fire', 'air']) {
					const d = eng.damages[e];
					const key = `base${e.charAt(0).toUpperCase()}${e.slice(1)}Damage`;
					merged.base[key] = d ? { min: d.min, max: d.max } : { min: 0, max: 0 };
				}
				if (eng.attackSpeed) merged.base.baseAttackSpeed = String(eng.attackSpeed).toUpperCase();
				if (eng.dpsRange) { merged.dpsRange = eng.dpsRange; merged.averageDps = eng.averageDps; }
			} else {
				if (eng.health) merged.base.baseHealth = eng.health;
				merged.base.baseEarthDefence = eng.defences.earth || 0;
				merged.base.baseThunderDefence = eng.defences.thunder || 0;
				merged.base.baseWaterDefence = eng.defences.water || 0;
				merged.base.baseFireDefence = eng.defences.fire || 0;
				merged.base.baseAirDefence = eng.defences.air || 0;
			}
		}
		return markJunk(merged);
	});
	const craftLevel = createMemo(() =>
		Number(craftedItem()?.requirements?.level) || Number(selectedRecipe()?.level?.maximum) || 0);
	const existingFolders = createMemo<string[]>(() => {
		const list: string[] = (props.currentPlayer?.builds || [])
			.filter((b: any) => b.mainCategory === 'Crafted Items' && b.folder).map((b: any) => String(b.folder));
		return Array.from(new Set<string>(list)).sort();
	});
	const currentCraftHash = (): string => {
		const names = engineSafeNames();
		try {
			const url = encodeCraftUrl(names, (globalState as any).wb_ingreds, (globalState as any).wb_recipes, [mat1Tier(), mat2Tier()], attackSpeed(), selectedRecipe());
			return url.includes('#') ? url.split('#')[1] : '';
		} catch { return ''; }
	};
	const openSaveModal = () => {
		const id = loadedCraftId();
		const existing = id ? (props.currentPlayer?.builds || []).find((b: any) => b.id === id) : null;
		setNewBuildFolder(existing?.folder || '');
		setIsSaveModalOpen(true);
	};
	const handleSaveCrafted = async (mode: 'new' | 'update') => {
		const crafted = craftedItem();
		if (!crafted) return;
		const hash = currentCraftHash();
		const meta = {
			recipeType: recipeType(), recipeLevel: recipeLevel(), attackSpeed: attackSpeed(),
			mat1Tier: mat1Tier(), mat2Tier: mat2Tier(), customName: customItemName().trim()
		};
		const buildObj: any = { ...JSON.parse(JSON.stringify(crafted)), wbCraftHash: hash || undefined };
		const ingsSnapshot = JSON.parse(JSON.stringify(unwrap(ingredients())));
		const current = props.currentPlayer?.builds || [];
		const name = crafted.name || 'Crafted Item';
		if (mode === 'update' && loadedCraftId()) {
			const updated = current.map((b: any) => b.id === loadedCraftId() ? {
				...b, name, category: recipeType().toLowerCase(), folder: newBuildFolder().trim(),
				build: buildObj, ingredients: ingsSnapshot, wbCraftHash: hash, craftMeta: meta,
				updatedAt: new Date().toISOString()
			} : b);
			await props.saveProfile({ builds: updated });
			setLoadedCraftName(name);
			say('Craft updated in your profile!');
		} else {
			const entry = {
				id: 'craft_' + Date.now(), name, mainCategory: 'Crafted Items',
				folder: newBuildFolder().trim(), category: recipeType().toLowerCase(),
				build: buildObj, ingredients: ingsSnapshot, wbCraftHash: hash, craftMeta: meta,
				createdAt: new Date().toISOString()
			};
			await props.saveProfile({ builds: [...current, entry] });
			setLoadedCraftId(entry.id);
			setLoadedCraftName(entry.name);
			say('Saved to profile!');
		}
		setIsSaveModalOpen(false);
	};
	const handleExportWb = () => {
		const crafted = craftedItem();
		if (!crafted) { say('Pick a recipe and ingredients first.'); return; }
		const names = engineSafeNames();
		try {
			const url = encodeCraftUrl(names, (globalState as any).wb_ingreds, (globalState as any).wb_recipes, [mat1Tier(), mat2Tier()], attackSpeed(), selectedRecipe());
			navigator.clipboard.writeText(url);
			say('Crafting URL copied!');
		} catch (e: any) { say('Export failed: ' + (e?.message || 'unknown')); }
	};
	const resetCraft = () => {
		loadLock = true;
		batch(() => {
			setIngredients([null, null, null, null, null, null]);
			setCustomItemName('');
			setLoadedCraftId(null); setLoadedCraftName('');
		});
		setTimeout(() => { loadLock = false; }, 60);
		pendingMissing = [];
		setLoadReport(null);
		setEngineResult(null);
		commit('Reset craft');
		say('Craft reset.');
	};
	const confirmImport = () => {
		const url = importText().trim();
		if (!url) return;
		try {
			if (url.startsWith('wynncrafttoolbox://')) {
				const legacy = decodeToolboxUrl(url);
				if (legacy?.type === 'craft' && legacy.data) {
					const d = legacy.data;
					loadLock = true;
					batch(() => {
						if (d.recipeType) setRecipeType(d.recipeType);
						if (d.attackSpeed) setAttackSpeed(d.attackSpeed);
						if (d.mat1Tier) setMat1Tier(d.mat1Tier);
						if (d.mat2Tier) setMat2Tier(d.mat2Tier);
						if (d.customName !== undefined) setCustomItemName(d.customName);
						if (Array.isArray(d.ingredientNames)) {
							const restored = d.ingredientNames.map((n: string | null) => n ? resolveIngredient(n) : null);
							while (restored.length < 6) restored.push(null);
							setIngredients(restored.slice(0, 6));
						}
						setLoadedCraftId(null); setLoadedCraftName('');
					});
					setTimeout(() => { loadLock = false; }, 60);
					setIsImportOpen(false);
					commit('Imported craft');
					say('Crafted item imported!');
					return;
				}
				say('Invalid crafting link.'); return;
			}
			const c = decodeCraftUrl(url, (globalState as any).wb_ingreds, (globalState as any).wb_recipes);
			if (!c) {
				if (looksLikeBuildHash(url)) { say('That is a gear build link - import it in Build Maker.'); return; }
				say('Invalid crafting link.'); return;
			}
			const restored = c.ingredientNames.map(n => n ? resolveIngredient(n) : null);
			while (restored.length < 6) restored.push(null);
			const rt = c.recipeType || (c.slot === 'weapon' ? (c.weaponType || 'bow') : c.slot);
			const type = titleCase(rt);
			const recipe = pickRecipe(CRAFTING_TYPES.includes(type) ? type : 'Spear', c.recipeLevel || '');
			loadLock = true;
			batch(() => {
				setRecipeType(CRAFTING_TYPES.includes(type) ? type : 'Spear');
				setAttackSpeed(c.attackSpeed || 'NORMAL');
				setRecipeLevel(recipe ? levelKey(recipe) : (c.recipeLevel || ''));
				if (c.matTiers) { setMat1Tier(clampTier(c.matTiers[0])); setMat2Tier(clampTier(c.matTiers[1])); }
				setIngredients(restored.slice(0, 6));
				setLoadedCraftId(null); setLoadedCraftName('');
			});
			setTimeout(() => { loadLock = false; }, 60);
			setIsImportOpen(false);
			const missing = restored.filter(r => !r).length;
			setLoadReport({ recipe: `${type} ${recipe ? levelKey(recipe) : c.recipeLevel}`, filled: restored.filter(Boolean).length, missing: c.ingredientNames.filter((n, i) => n && !restored[i]) as string[] });
			commit('Imported crafting link');
			say(missing > 0 ? `Imported - ${missing} ingredient(s) not in your database.` : 'Crafted item imported!');
		} catch (e: any) { say('Import failed: ' + (e?.message || 'unknown')); }
	};
	const modalItems = createMemo(() => {
		if (activeSlot() === null || !globalState.isLoaded) return [];
		const items = [...engineIngredients(), ...powderItems()];
		const query = modalSearch().toLowerCase();
		const recipe = selectedRecipe();
		const reqSkills = recipe ? recipeSkills(recipe, recipeType()) : [];
		const maxLvl = recipe ? (recipe.level?.maximum || 130) : 130;
		return items.filter((item: any) => {
			const itemName = String(item.displayName || item.name || '').toLowerCase();
			if (query && !itemName.includes(query)) return false;
			const itemLvl = item.requirements?.level || item.level || 0;
			if (!item.isPowder && itemLvl > maxLvl) return false;
			const itemSkills = skillsOfIngredient(item);
			if (reqSkills.length > 0 && !item.isPowder) {
				const has = itemSkills.some(s => reqSkills.includes(s));
				if (!has && itemSkills.length > 0) return false;
			}
			return true;
		}).sort((a: any, b: any) => (b.requirements?.level || b.level || 0) - (a.requirements?.level || a.level || 0)).slice(0, 60);
	});
	const doRetry = async () => {
		setRetrying(true);
		setEngineResult(null);
		await retryCraftEngine();
		loadEngineIngredients();
		setRetrying(false);
		const recipe = selectedRecipe();
		if (!recipe) return;
		const hash = currentCraftHash();
		if (hash) setEngineResult(await computeCraft({ hash, recipeType: recipe.type, isWeapon: isWeaponType(), isConsumable: isConsumable() }));
	};
	const engineChip = () => {
		const s = craftStatus();
		if (unresolvedCount() > 0) return { text: 'Built-in maths', color: '#fbbf24', icon: 'warn' as const };
		if (s === 'ready' && engineResult()) return { text: 'WynnCrafter parity', color: '#34d399', icon: 'ok' as const };
		if (s === 'loading' || retrying()) return { text: 'Crafter loading…', color: '#fbbf24', icon: 'spin' as const };
		return { text: 'Built-in maths', color: '#94a3b8', icon: 'warn' as const };
	};
	const filledCount = createMemo(() => ingredients().filter(Boolean).length);
	const applyCraftParts = (p: {
		type: string; level: string; ings: (any | null)[]; mat1: number; mat2: number;
		speed: string; name: string; label: string; missing?: (string | null)[];
	}) => {
		const recipe = pickRecipe(p.type, p.level);
		const lvl = recipe ? levelKey(recipe) : p.level;
		const ings = [...p.ings];
		while (ings.length < 6) ings.push(null);
		pendingMissing = ings.map((x, i) => x ? null : (p.missing?.[i] || null));
		loadLock = true;
		histSuppressUntil = Date.now() + 400;
		batch(() => {
			setRecipeType(p.type); setRecipeLevel(lvl);
			setAttackSpeed(['SLOW', 'NORMAL', 'FAST'].includes(p.speed) ? p.speed : 'NORMAL');
			setMat1Tier(clampTier(p.mat1)); setMat2Tier(clampTier(p.mat2));
			setCustomItemName(p.name);
			setIngredients(ings.slice(0, 6));
			setLoadedCraftId(null); setLoadedCraftName('');
		});
		setTimeout(() => { loadLock = false; }, 80);
		setLoadReport({ recipe: `${p.type} ${lvl}`, filled: ings.filter(Boolean).length, missing: (p.missing || []).filter(Boolean) as string[] });
		commit(p.label);
	};
	// ---- Recipe Book rows (static) ----
	const bookRows = createMemo<BookRow[]>(() => {
		globalState.dbVersion;
		engineIngredients().length;
		return staticBook()
			.slice()
			.sort((a, b) => a.order - b.order)
			.map(entry => {
				let type = entry.type, level = entry.level;
				let mat1 = entry.mat1, mat2 = entry.mat2, speed = entry.speed;
				let names: (string | null)[] = (entry.ingredients || []).slice(0, 6);
				let resolved = false;
				if (entry.kind === 'craft' && entry.url && (globalState as any).wb_ingreds) {
					let c: DecodedCraft | null = null;
					try { c = decodeCraftUrl(hashFromUrl(entry.url), (globalState as any).wb_ingreds, (globalState as any).wb_recipes); } catch { c = null; }
					if (c) {
						const rt = titleCase(String(c.recipeType || (c.slot === 'weapon' ? (c.weaponType || 'bow') : c.slot) || ''));
						type = CRAFTING_TYPES.includes(rt) ? rt : 'Spear';
						const rec = pickRecipe(type, c.recipeLevel || '');
						level = rec ? levelKey(rec) : (c.recipeLevel || '');
						mat1 = clampTier(c.matTiers?.[0]); mat2 = clampTier(c.matTiers?.[1]);
						const sp = String(c.attackSpeed || 'NORMAL').toUpperCase();
						speed = ['SLOW', 'NORMAL', 'FAST'].includes(sp) ? sp : 'NORMAL';
						names = (c.ingredientNames || []).slice(0, 6);
						resolved = true;
					}
				} else if (entry.kind === 'craft' && type) resolved = true;
				while (names.length < 6) names.push(null);
				const recipe = entry.kind === 'craft' && type ? pickRecipe(type, level) : null;
				const ings = names.map(n => n ? resolveIngredient(n) : null);
				const missing = names.filter((n, i) => n && !ings[i]) as string[];
				return {
					entry, type, level, mat1, mat2, speed, names, ings, recipe, missing, resolved,
					summary: recipe ? summarizeCraft(recipe, type, ings, mat1, mat2) : null
				};
			});
	});
	const bookGroups = createMemo(() => {
		const seen: string[] = [];
		for (const r of bookRows()) if (!seen.includes(r.entry.group)) seen.push(r.entry.group);
		return ['All', ...seen];
	});
	const bookSections = createMemo(() => {
		const q = bookSearch().trim().toLowerCase();
		const g = bookGroup();
		const groups = bookGroups();
		const active = groups.includes(g) ? g : 'All';
		const rows = bookRows().filter(r => {
			if (active !== 'All' && r.entry.group !== active) return false;
			if (!q) return true;
			return `${r.entry.name} ${r.entry.group} ${r.entry.notes} ${r.type} ${r.names.filter(Boolean).join(' ')}`.toLowerCase().includes(q);
		});
		const out: { name: string; rows: BookRow[] }[] = [];
		for (const r of rows) {
			let sec = out.find(s => s.name === r.entry.group);
			if (!sec) { sec = { name: r.entry.group, rows: [] }; out.push(sec); }
			sec.rows.push(r);
		}
		return out;
	});
	const topStats = (s: CraftSummary, n = 4) =>
		Object.entries(s.ids).sort((a, b) => Math.abs(b[1].max) - Math.abs(a[1].max)).slice(0, n);
	const loadBookRow = (row: BookRow) => {
		if (!row.recipe) { showToast('This recipe cannot be resolved yet - update your databases.', 'error'); return; }
		applyCraftParts({
			type: row.type, level: row.level, ings: row.ings, mat1: row.mat1, mat2: row.mat2,
			speed: row.speed, name: row.entry.name, label: `Recipe Book: ${row.entry.name}`,
			missing: row.names.map((n, i) => n && !row.ings[i] ? n : null)
		});
		setBookOpen(false);
		showToast(row.missing.length
			? `Loaded "${row.entry.name}" - ${row.missing.length} ingredient(s) not in your database yet.`
			: `Loaded "${row.entry.name}" into the crafter.`, row.missing.length ? 'info' : 'success');
	};
	const doBookExport = () => {
		const rows = bookRows();
		const out: string[] = [];
		let lastGroup = '';
		for (const r of rows) {
			if (r.entry.group !== lastGroup) {
				if (lastGroup) out.push('---------------------------');
				out.push(`Category: ${r.entry.group}`);
				lastGroup = r.entry.group;
			}
			out.push(`Name: ${r.entry.name}`);
			out.push(`URL: ${r.entry.kind === 'item' ? `*${r.entry.itemName || r.entry.name} item*` : r.entry.url}`);
			out.push(`Info: ${r.entry.notes || ''}`);
			out.push('');
		}
		const blob = new Blob([out.join('\n')], { type: 'text/plain' });
		const a = document.createElement('a');
		a.href = URL.createObjectURL(blob);
		a.download = 'recipe book.txt';
		a.click();
		URL.revokeObjectURL(a.href);
		showToast(`Exported ${rows.length} recipe(s).`, 'success');
	};
	// ---- Auto Craft ----
	const acRecipes = createMemo(() => { globalState.dbVersion; return recipesOfType(acGoal().type); });
	const acRecipe = createMemo(() => { globalState.dbVersion; engineIngredients().length; return bestRecipeFor(acGoal()); });
	createEffect(() => {
		const v = acGoal().level || '';
		acRecipes();
		queueMicrotask(() => {
			const el = acLevelSelectEl;
			if (el && el.value !== v) el.value = v;
		});
	});
	const acAvailability = createMemo(() => {
		globalState.dbVersion; engineIngredients().length;
		const r = acRecipe();
		if (!r) return [];
		return analyzeAvailability(acGoal(), r);
	});
	const availOf = (id: string) => acAvailability().find(a => a.id === id) || null;
	const blockedEffects = createMemo(() => acAvailability().filter(a => a.count === 0));
	const allEffects = createMemo(() => {
		globalState.dbVersion; engineIngredients().length;
		const keys = new Set<string>();
		for (const i of ingredientPool()) {
			if (!i || i.isPowder) continue;
			for (const [k, v] of Object.entries(i.identifications || {})) {
				if (EFFECT_EXCLUDE.has(k)) continue;
				if (numOf(v) !== 0) keys.add(k);
			}
		}
		return Array.from(keys).map(k => ({ id: k, label: statLabel(k) })).sort((a, b) => a.label.localeCompare(b.label));
	});
	const acEffectOptions = createMemo(() => {
		const q = acEffectSearch().trim().toLowerCase();
		const extra = isConsumableType(acGoal().type)
			? [{ id: 'duration', label: 'Duration (seconds)' }, { id: 'charges', label: 'Charges' }]
			: [];
		return [...extra, ...allEffects()].filter(o => !q || o.label.toLowerCase().includes(q) || o.id.toLowerCase().includes(q));
	});
	const acToggleEffect = (id: string) => {
		setAcGoal(g => {
			const has = g.effects.some(e => e.id === id);
			return { ...g, effects: has ? g.effects.filter(e => e.id !== id) : [...g.effects, { id, preferred: false }] };
		});
		setAcSearch(null);
	};
	const acTogglePreferred = (id: string) => {
		setAcGoal(g => ({ ...g, effects: g.effects.map(e => e.id === id ? { ...e, preferred: !e.preferred } : e) }));
		setAcSearch(null);
	};
	const toggleReq = (k: ReqKey) => patchGoal({ allowReqs: { ...acGoal().allowReqs, [k]: !acGoal().allowReqs[k] } });
	const runAc = () => {
		const g = acGoal();
		setAcBusy(true);
		setTimeout(() => {
			try { setAcSearch(runAutoCraft(g)); }
			catch (e: any) { setAcSearch({ results: [], problems: [{ title: 'Search failed', detail: e?.message || 'unknown error', tone: 'error' }], note: null }); }
			finally { setAcBusy(false); }
		}, 30);
	};
	const loadAcResult = (r: AcResult) => {
		applyCraftParts({
			type: r.type, level: r.level, ings: r.ings, mat1: r.mat1, mat2: r.mat2,
			speed: r.speed, name: `Auto ${r.type}`, label: `Auto Craft: ${r.type} ${r.level}`
		});
		setAcOpen(false);
		showToast(`Loaded ${r.type} ${r.level} - ${r.distinct} different ingredient(s).`, 'success');
	};
	const openAutoCraft = () => {
		setAcGoal(g => ({
			...defaultGoal(recipeType()),
			effects: g.type === recipeType() ? g.effects : [],
			maxCopies: g.maxCopies, allowReqs: { ...g.allowReqs }
		}));
		setAcSearch(null); setAcEffectSearch('');
		setAcOpen(true);
	};
	const materialsFor = (recipe: any, t1: number, t2: number) => (recipe?.materials || []).map((m: any, i: number) => ({
		name: cleanMatName(m.item), amount: Number(m.amount) || 0, tier: i === 0 ? t1 : t2
	}));
	const acConsumable = () => isConsumableType(acGoal().type);
	const acWeapon = () => isWeaponTypeKey(acGoal().type);
	const statChip = (label: string, v: { min: number; max: number }) => (
		<span class="text-[10px] font-mono font-bold px-2 py-0.5 rounded border"
			style={{ 'border-color': v.max >= 0 ? '#34d39955' : '#fb718555', background: v.max >= 0 ? 'rgba(16,185,129,.08)' : 'rgba(244,63,94,.08)', color: v.max >= 0 ? '#6ee7b7' : '#fda4af' }}>
			{label}: {v.min === v.max ? fmtVal(v.max) : `${fmtVal(v.min)}…${fmtVal(v.max)}`}
		</span>
	);
	const ItemRefRow = (p: { row: BookRow }) => {
		const meta = createMemo(() => {
			globalState.dbVersion;
			const it = findCatalogueItem(p.row.entry.itemName || p.row.entry.name);
			const rarity = String(it?.rarity || it?.tier || 'legendary').toLowerCase();
			const lvl = Number(it?.requirements?.level ?? it?.level ?? 100);
			const slot = String(it?.subType || p.row.entry.itemSlot || 'chestplate').toLowerCase();
			return { name: String(it?.displayName || it?.name || p.row.entry.itemName || p.row.entry.name), rarity, lvl, slot };
		});
		const hue = () => RARITY_HUE[meta().rarity] || '#55ffff';
		return (
			<div class="rounded-lg border px-3 py-2.5 flex items-center gap-3"
				style={{ 'border-color': `${hue()}44`, background: `linear-gradient(120deg, ${hue()}0d, #111 60%)` }}>
				<img src={getRecipeIcon(meta().slot)} class="w-8 h-8 object-contain shrink-0" style={{ 'image-rendering': 'pixelated' }} />
				<div class="min-w-0 flex-1">
					<div class="flex items-center gap-2 flex-wrap">
						<span class="text-[14px] font-black truncate" style={{ color: hue() }}>{meta().name}</span>
						<span class="text-[8px] font-black uppercase tracking-widest px-1.5 py-0.5 rounded border"
							style={{ color: hue(), 'border-color': `${hue()}66`, background: `${hue()}14` }}>{meta().rarity}</span>
						<span class="text-[10px] font-mono font-bold text-slate-300">Lv. {meta().lvl}</span>
						<span class="text-[8px] font-black uppercase tracking-widest px-1.5 py-0.5 rounded border border-[#334155] text-slate-400">{meta().slot}</span>
						<span class="text-[8px] font-black uppercase tracking-widest px-1.5 py-0.5 rounded border border-slate-500/40 bg-slate-500/10 text-slate-300">Use the real item</span>
					</div>
					<Show when={p.row.entry.notes}><p class="text-[10px] text-slate-400 leading-snug mt-0.5">{p.row.entry.notes}</p></Show>
				</div>
			</div>
		);
	};
	return (
		<div ref={rootRef}
			class={`h-full w-full animate-fade-in p-4 md:p-6 overflow-y-auto wynn-scrollbar relative font-sans text-[#dcdcdc] ${flat() ? 'wb-flat' : ''}`}
			onPointerEnter={claimHistoryScope} onPointerDown={claimHistoryScope} onFocusIn={claimHistoryScope}>
			<Styles />
			{/* SAVE MODAL */}
			<Show when={isSaveModalOpen()}>
				<div class="fixed inset-0 z-[200] flex items-center justify-center bg-black/60 backdrop-blur-sm" onClick={() => setIsSaveModalOpen(false)}>
					<div class="bg-[#181a1b] border border-[#2e3033] rounded-xl p-6 shadow-2xl flex flex-col gap-4 w-full max-w-sm mx-4" onClick={e => e.stopPropagation()}>
						<div class="flex justify-between items-center">
							<h3 class="text-white font-bold tracking-widest uppercase text-sm">{loadedCraftId() ? 'Update Crafted Item' : 'Save Crafted Item'}</h3>
							<button onClick={() => setIsSaveModalOpen(false)} class="text-slate-400 hover:text-white"><X size={18} /></button>
						</div>
						<div class="flex flex-col gap-1">
							<label class="text-xs text-slate-400 font-semibold uppercase tracking-wider mb-1">Save to Folder</label>
							<div class="flex flex-wrap gap-2 mb-2">
								<button onClick={() => setNewBuildFolder('')} class={`px-3 py-1.5 text-xs font-bold rounded-lg border ${newBuildFolder() === '' ? 'border-slate-400 text-white' : 'bg-[#111] text-slate-400 border-[#333]'}`}>Uncategorized</button>
								<For each={existingFolders()}>{f => (
									<button onClick={() => setNewBuildFolder(f)} class={`px-3 py-1.5 text-xs font-bold rounded-lg border ${newBuildFolder() === f ? 'border-slate-400 text-white' : 'bg-[#111] text-slate-400 border-[#333]'}`}>{f}</button>
								)}</For>
							</div>
							<input type="text" placeholder="Or type a new folder name…" value={newBuildFolder()} onInput={e => setNewBuildFolder(e.currentTarget.value)} class="wb-input w-full rounded py-2 px-3 text-sm" />
						</div>
						<p class="text-[11px] text-slate-400 leading-relaxed">
							Saving stores the recipe, tiers, attack speed and all {filledCount()} placed ingredient(s), so it reopens exactly like this.
						</p>
						<Show when={loadedCraftId()} fallback={
							<div class="flex justify-end gap-2 pt-4 border-t border-[#333]">
								<button class="wb-btn px-4 py-2 text-xs font-bold" onClick={() => setIsSaveModalOpen(false)}>Cancel</button>
								<button class="px-4 py-2 text-xs font-bold rounded bg-emerald-600/20 text-emerald-400 border border-emerald-500/50 hover:bg-emerald-600/40" onClick={() => handleSaveCrafted('new')}>Save to Profile</button>
							</div>
						}>
							<p class="text-[11px] text-slate-400 leading-relaxed">
								You are editing <strong class="text-white">{loadedCraftName()}</strong>. Update it in place, or keep the original and save a copy.
							</p>
							<div class="flex flex-col gap-2 pt-4 border-t border-[#333]">
								<button class="px-4 py-2 text-xs font-bold rounded bg-emerald-600/20 text-emerald-400 border border-emerald-500/50 hover:bg-emerald-600/40" onClick={() => handleSaveCrafted('update')}>Update Existing</button>
								<button class="px-4 py-2 text-xs font-bold rounded bg-blue-600/20 text-blue-400 border border-blue-500/50 hover:bg-blue-600/40" onClick={() => handleSaveCrafted('new')}>Save as New Copy</button>
								<button class="wb-btn px-4 py-2 text-xs font-bold" onClick={() => setIsSaveModalOpen(false)}>Cancel</button>
							</div>
						</Show>
					</div>
				</div>
			</Show>
			{/* IMPORT MODAL */}
			<Show when={isImportOpen()}>
				<div class="fixed inset-0 z-[200] flex items-center justify-center bg-black/60 backdrop-blur-sm" onClick={() => setIsImportOpen(false)}>
					<div class="bg-[#181a1b] border border-[#2e3033] rounded-lg p-6 shadow-2xl flex flex-col gap-4 w-full max-w-lg mx-4" onClick={e => e.stopPropagation()}>
						<div class="flex justify-between items-center">
							<h3 class="text-white font-bold tracking-widest uppercase text-sm">Import Crafted Item</h3>
							<button onClick={() => setIsImportOpen(false)} class="text-slate-400 hover:text-white"><X size={18} /></button>
						</div>
						<p class="text-xs text-slate-400">Paste a Wynnbuilder crafting link.</p>
						<input type="text" placeholder="https://wynnbuilder.github.io/crafter/#…" value={importText()} onInput={e => setImportText(e.currentTarget.value)} class="wb-input w-full rounded py-2 px-3 text-sm" autofocus />
						<div class="flex justify-end gap-2 pt-3 border-t border-[#333]">
							<button class="wb-btn px-4 py-2 text-xs font-bold" onClick={() => setIsImportOpen(false)}>Cancel</button>
							<button class="px-4 py-2 text-xs font-bold rounded bg-indigo-600/20 text-indigo-400 border border-indigo-500/50 hover:bg-indigo-600/40" onClick={confirmImport}>Import</button>
						</div>
					</div>
				</div>
			</Show>
			{/* INGREDIENT PICKER */}
			<Show when={activeSlot() !== null}>
				<div class="fixed inset-y-0 right-0 left-0 md:left-64 z-[100] flex items-center justify-center p-4 sm:p-8">
					<div class="absolute inset-0 bg-black/80 backdrop-blur-sm" onClick={() => setActiveSlot(null)} />
					<div class="relative bg-[#181a1b] border border-[#2e3033] rounded-md w-full max-w-6xl max-h-full flex flex-col shadow-2xl overflow-hidden">
						<div class="p-3 border-b border-[#2e3033] bg-[#1a1c1d]">
							<div class="relative max-w-xl mx-auto flex items-center">
								<Search size={16} class="absolute left-3 text-slate-400" />
								<input ref={el => setTimeout(() => el.focus(), 40)} type="text" placeholder="Search ingredient or powder…" value={modalSearch()} onInput={e => setModalSearch(e.currentTarget.value)} class="w-full bg-[#111] border border-[#444] text-white rounded py-2 pl-9 pr-3 text-sm font-bold outline-none focus:border-slate-300" />
							</div>
						</div>
						<div class="flex-1 overflow-y-auto p-4 bg-[#0f1115] wynn-scrollbar">
							<Show when={modalItems().length > 0} fallback={<div class="h-40 flex items-center justify-center text-slate-600 font-bold uppercase tracking-widest">No ingredients found</div>}>
								<div class="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-4">
									<For each={modalItems()}>{item => (
										<div class="cursor-pointer hover:scale-[1.02] transition-transform flex justify-center" style={{ zoom: 0.85 }} onClick={() => {
											const n = [...ingredients()];
											n[activeSlot()!] = item;
											setIngredients(n);
											const slotNo = activeSlot()! + 1;
											setActiveSlot(null); setModalSearch('');
											commit(`Slot ${slotNo}: ${item.displayName || item.name}`);
										}}>
											<WynncraftCard item={item} isIngredient={true} />
										</div>
									)}</For>
								</div>
							</Show>
						</div>
					</div>
				</div>
			</Show>
			{/* RECIPE BOOK (static · read-only) */}
			<Show when={bookOpen()}>
				<div class="fixed inset-0 z-[220] flex items-center justify-center bg-black/65 backdrop-blur-sm p-4" onClick={() => setBookOpen(false)}>
					<div class="bg-[#181a1b] border border-cyan-500/40 rounded-xl shadow-2xl flex flex-col w-full max-w-4xl max-h-[92vh] overflow-hidden" onClick={e => e.stopPropagation()}>
						<div class="flex items-center justify-between px-5 py-3.5 border-b border-[#2e3033] bg-cyan-500/8 shrink-0">
							<h3 class="text-white font-black tracking-widest uppercase text-sm flex items-center gap-2">
								<BookOpen size={16} class="text-cyan-300" /> Nyaneko's Recipe Book
							</h3>
							<button onClick={() => setBookOpen(false)} class="text-slate-400 hover:text-white"><X size={18} /></button>
						</div>
						<div class="px-5 py-3 border-b border-[#2e3033] flex flex-col gap-2.5 shrink-0">
							<div class="flex flex-wrap items-center gap-2">
								<div class="relative flex-1 min-w-[170px]">
									<Search size={13} class="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-500" />
									<input type="text" placeholder="Search recipes, categories or ingredients…" value={bookSearch()} onInput={e => setBookSearch(e.currentTarget.value)}
										class="w-full bg-[#111] border border-[#444] rounded pl-8 pr-2 py-1.5 text-[12px] font-bold text-white outline-none focus:border-cyan-400" />
								</div>
								<div class="flex flex-wrap gap-1">
									<For each={bookGroups()}>{g => {
										const count = () => g === 'All' ? staticBook().length : bookRows().filter(r => r.entry.group === g).length;
										return (
											<button onClick={() => setBookGroup(g)}
												class="px-2 py-1 rounded border text-[9px] font-black uppercase tracking-widest"
												style={bookGroup() === g
													? { 'border-color': `${groupHue(g)}88`, background: `${groupHue(g)}1f`, color: '#fff' }
													: { 'border-color': '#333', background: '#111', color: '#94a3b8' }}>
												{g} ({count()})
											</button>
										);
									}}</For>
								</div>
							</div>
							<p class="text-[10px] text-slate-500 leading-snug flex items-start gap-1.5">
								<Info size={11} class="shrink-0 mt-0.5 text-slate-600" /> Skill points on crafts never count toward equipping items.
							</p>
						</div>
						<div class="flex-1 overflow-y-auto wynn-scrollbar px-5 py-3 flex flex-col gap-3">
							<Show when={bookSections().length > 0} fallback={
								<div class="py-12 flex flex-col items-center text-center gap-2">
									<BookOpen size={32} class="text-slate-600" />
									<p class="text-[13px] font-black text-slate-300 uppercase tracking-widest">Nothing matches</p>
									<p class="text-[11px] text-slate-500 max-w-[420px] leading-relaxed">Clear the search or switch category.</p>
								</div>
							}>
								<For each={bookSections()}>{sec => (
									<div class="flex flex-col gap-2">
										<div class="flex items-center gap-2">
											<span class="w-2 h-2 rounded-sm shrink-0" style={{ background: groupHue(sec.name) }} />
											<span class="text-[10px] font-black uppercase tracking-[0.2em]" style={{ color: groupHue(sec.name) }}>{sec.name}</span>
											<span class="text-[9px] font-mono text-slate-600">{sec.rows.length}</span>
											<div class="flex-1 h-px" style={{ background: `${groupHue(sec.name)}33` }} />
										</div>
										<For each={sec.rows}>{row => {
											const e = row.entry;
											const s = () => row.summary;
											return (
												<Show when={e.kind === 'item'} fallback={
													<div class="rounded-lg border border-[#2e3033] bg-[#111] px-3 py-2.5 flex flex-col gap-1.5">
														<div class="flex items-center gap-3">
															<img src={getRecipeIcon(row.type)} class="w-7 h-7 object-contain shrink-0" style={{ 'image-rendering': 'pixelated' }} />
															<div class="min-w-0 flex-1">
																<div class="flex items-center gap-2 flex-wrap">
																	<span class="text-[13px] font-bold text-white truncate">{e.name}</span>
																	<Show when={row.resolved} fallback={
																		<span class="text-[8px] font-bold text-amber-300">waiting for database</span>
																	}>
																		<span class="text-[8px] font-mono text-slate-500">{row.type} {row.level} · {row.mat1}★/{row.mat2}★{isWeaponTypeKey(row.type) ? ` · ${titleCase(row.speed)}` : ''}</span>
																	</Show>
																	<Show when={s()?.junk}>
																		<span class="text-[8px] font-black uppercase tracking-widest px-1.5 py-0.5 rounded border border-rose-500/50 bg-rose-500/15 text-rose-300">Junk</span>
																	</Show>
																	<Show when={row.missing.length > 0}>
																		<span class="text-[8px] font-bold text-amber-300">{row.missing.length} unknown ingredient(s)</span>
																	</Show>
																</div>
																<Show when={e.notes}><p class="text-[10px] text-slate-400 leading-snug">{e.notes}</p></Show>
																<p class="text-[9px] font-mono text-slate-600 truncate">{row.names.filter(Boolean).join(' · ')}</p>
															</div>
															<div class="flex gap-1.5 shrink-0">
																<button onClick={() => loadBookRow(row)} disabled={!row.recipe}
																	class="px-3 py-1.5 rounded text-[10px] font-black uppercase tracking-widest disabled:opacity-40"
																	style={{ background: groupHue(e.group), color: '#06101f' }}>
																	<Hammer size={11} class="inline mr-1" />Load
																</button>
															</div>
														</div>
														<Show when={s()}>
															<div class="flex flex-wrap gap-1.5">
																<For each={topStats(s()!)}>{([k, v]) => statChip(statLabel(k), v)}</For>
																<Show when={isConsumableType(row.type)} fallback={
																	<span class="text-[10px] font-mono px-2 py-0.5 rounded border border-[#334155] text-slate-300">Durability {fmtVal(s()!.durability)}</span>
																}>
																	<span class="text-[10px] font-mono px-2 py-0.5 rounded border border-[#334155] text-slate-300">{fmtVal(s()!.duration)}s</span>
																	<span class="text-[10px] font-mono px-2 py-0.5 rounded border border-[#334155] text-slate-300">{s()!.charges} charges</span>
																</Show>
																<span class="text-[10px] font-mono px-2 py-0.5 rounded border border-[#334155] text-slate-500">Lv {s()!.level}</span>
															</div>
														</Show>
													</div>
												}>
													<ItemRefRow row={row} />
												</Show>
											);
										}}</For>
									</div>
								)}</For>
							</Show>
						</div>
						<div class="px-5 py-3 border-t border-[#2e3033] bg-[#111] flex flex-wrap items-center gap-2 shrink-0">
							<p class="text-[10px] text-slate-500 leading-snug flex items-start gap-1.5 flex-1 min-w-[200px]">
								<Info size={11} class="shrink-0 mt-0.5 text-slate-600" />
								Curated by Nyaneko · read-only. This list ships with the app and is the same for everyone.
							</p>
							<button onClick={doBookExport}
								class="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-cyan-500/40 bg-cyan-500/10 text-[10px] font-black uppercase tracking-widest text-cyan-300 hover:bg-cyan-500/25 transition-colors">
								<Download size={12} /> Export list
							</button>
						</div>
					</div>
				</div>
			</Show>
			{/* AUTO CRAFT */}
			<Show when={acOpen()}>
				<div class="fixed inset-0 z-[220] flex items-center justify-center bg-black/65 backdrop-blur-sm p-4" onClick={() => setAcOpen(false)}>
					<div class="bg-[#181a1b] border border-fuchsia-500/40 rounded-xl shadow-2xl flex flex-col w-full max-w-5xl max-h-[92vh] overflow-hidden" onClick={e => e.stopPropagation()}>
						<div class="flex items-center justify-between px-5 py-3.5 border-b border-[#2e3033] bg-fuchsia-500/8 shrink-0">
							<h3 class="text-white font-black tracking-widest uppercase text-sm flex items-center gap-2">
								<Wand2 size={16} class="text-fuchsia-300" /> Auto Craft (BETA)
								<span class="text-[9px] font-bold text-slate-500 normal-case tracking-normal">Gives 3 quick recipe if you lazy to learn crafting</span>
							</h3>
							<button onClick={() => setAcOpen(false)} class="text-slate-400 hover:text-white"><X size={18} /></button>
						</div>
						<div class="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-2 overflow-hidden">
							{/* LEFT */}
							<div class="border-b lg:border-b-0 lg:border-r border-[#2e3033] overflow-y-auto wynn-scrollbar p-4 flex flex-col gap-3">
								<div class="grid grid-cols-2 gap-2">
									<label class="flex flex-col gap-1">
										<span class="text-[9px] font-black uppercase tracking-widest text-slate-500">Recipe type</span>
										<select class="wb-input py-1.5 px-2 text-[12px] font-bold" value={acGoal().type}
											onChange={e => {
												const g = defaultGoal(e.currentTarget.value);
												setAcGoal({ ...g, maxCopies: acGoal().maxCopies, allowReqs: { ...acGoal().allowReqs } });
												setAcSearch(null);
											}}>
											<For each={CRAFTING_TYPES}>{t => <option value={t}>{t}</option>}</For>
										</select>
									</label>
									<label class="flex flex-col gap-1">
										<span class="text-[9px] font-black uppercase tracking-widest text-slate-500">Recipe level</span>
										<select ref={acLevelSelectEl} class="wb-input py-1.5 px-2 text-[12px] font-bold"
											onChange={e => patchGoal({ level: e.currentTarget.value })}>
											<option value="" selected={acGoal().level === ''}>Highest possible</option>
											<For each={acRecipes()}>{r => (
												<option value={levelKey(r)} selected={levelKey(r) === acGoal().level}>{levelKey(r)}</option>
											)}</For>
										</select>
									</label>
								</div>
								<div class="flex flex-wrap gap-3">
									<div class="flex flex-col gap-1">
										<span class="text-[9px] font-black uppercase tracking-widest text-slate-500">Material tiers</span>
										<div class="flex items-center gap-1.5">
											<For each={[1, 2, 3]}>{t => (
												<button onClick={() => patchGoal({ mat1: t })} class="wb-btn px-2 py-1 text-[10px] font-bold" classList={{ active: acGoal().mat1 === t }}>{t}★</button>
											)}</For>
											<span class="text-slate-600 text-[10px]">/</span>
											<For each={[1, 2, 3]}>{t => (
												<button onClick={() => patchGoal({ mat2: t })} class="wb-btn px-2 py-1 text-[10px] font-bold" classList={{ active: acGoal().mat2 === t }}>{t}★</button>
											)}</For>
										</div>
									</div>
									<Show when={acWeapon()}>
										<div class="flex flex-col gap-1">
											<span class="text-[9px] font-black uppercase tracking-widest text-slate-500">Attack speed</span>
											<div class="flex gap-1.5">
												<For each={['SLOW', 'NORMAL', 'FAST']}>{s => (
													<button onClick={() => patchGoal({ speed: s })} class="wb-btn px-2 py-1 text-[10px] font-bold" classList={{ active: acGoal().speed === s }}>{titleCase(s)}</button>
												)}</For>
											</div>
										</div>
									</Show>
								</div>
								<div class="rounded-lg border border-[#2e3033] bg-[#111] p-3 flex flex-col gap-2">
									<span class="text-[9px] font-black uppercase tracking-widest text-fuchsia-300 flex items-center gap-1.5">
										<Star size={10} /> Desired effects
									</span>
									<p class="text-[10px] text-slate-500 leading-snug">
										Every selected stat will included but the more you pick the weaker they will be.
									</p>
									<Show when={acGoal().effects.length > 0}>
										<div class="flex flex-col gap-1.5">
											<For each={acGoal().effects}>{e => {
												const a = () => availOf(e.id);
												const bad = () => !!a() && a()!.count === 0;
												return (
													<div class="flex flex-col gap-1 rounded border px-2 py-1.5"
														style={bad()
															? { 'border-color': '#fb718566', background: 'rgba(244,63,94,.08)' }
															: e.preferred
																? { 'border-color': '#fbbf2466', background: 'rgba(245,158,11,.08)' }
																: { 'border-color': '#e879f933', background: 'rgba(232,121,249,.06)' }}>
														<div class="flex items-center gap-2">
															<span class="text-[11px] font-bold text-white flex-1 truncate">{effectLabel(e.id)}</span>
															<Show when={a()}>
																<span class="text-[9px] font-mono font-bold shrink-0" style={{ color: bad() ? '#fb7185' : '#34d399' }}>
																	{bad() ? 'not possible' : `${a()!.count} ingredients`}
																</span>
															</Show>
															<button onClick={() => acTogglePreferred(e.id)}
																class="flex items-center gap-1 px-1.5 py-0.5 rounded border text-[9px] font-black uppercase tracking-wider shrink-0"
																style={e.preferred
																	? { 'border-color': '#fbbf2488', background: 'rgba(245,158,11,.15)', color: '#fcd34d' }
																	: { 'border-color': '#333', background: '#0d0f11', color: '#64748b' }}
																title="Preferred stats in priority">
																<Star size={10} /> {e.preferred ? 'Preferred' : 'Prefer'}
															</button>
															<button onClick={() => acToggleEffect(e.id)} class="text-rose-400 hover:text-rose-300 p-0.5 shrink-0"><X size={12} /></button>
														</div>
														<Show when={bad()}>
															<p class="text-[9px] text-rose-300 leading-snug flex items-start gap-1">
																<Ban size={10} class="shrink-0 mt-0.5" />
																{a()!.looseCount > 0
																	? `Blocked by your level / tier caps - ${a()!.looseCount} ingredient(s) exist above them.`
																	: a()!.possibleTypes.filter(t => t !== acGoal().type).length
																		? `Only craftable on: ${a()!.possibleTypes.filter(t => t !== acGoal().type).join(', ')}.`
																		: 'No ingredient grants this in a useful direction.'}
															</p>
														</Show>
													</div>
												);
											}}</For>
										</div>
									</Show>
									<div class="relative">
										<Search size={12} class="absolute left-2 top-1/2 -translate-y-1/2 text-slate-500" />
										<input type="text" placeholder="Search every effect… e.g. gathering" value={acEffectSearch()} onInput={e => setAcEffectSearch(e.currentTarget.value)}
											class="w-full bg-[#0d0f11] border border-[#444] rounded pl-7 pr-2 py-1.5 text-[11px] font-bold text-white outline-none focus:border-fuchsia-400" />
									</div>
									<div class="flex flex-wrap gap-1 max-h-[180px] overflow-y-auto wynn-scrollbar pr-1">
										<For each={acEffectOptions()}>{o => {
											const on = () => acGoal().effects.some(e => e.id === o.id);
											return (
												<button onClick={() => acToggleEffect(o.id)}
													class="px-2 py-1 rounded border text-[9px] font-bold transition-colors"
													style={on() ? { 'border-color': '#e879f988', background: '#e879f91f', color: '#fff' } : { 'border-color': '#333', background: '#0d0f11', color: '#94a3b8' }}>
													{on() ? '✓ ' : '+ '}{o.label}
												</button>
											);
										}}</For>
										<Show when={acEffectOptions().length === 0}>
											<span class="text-[10px] text-slate-600">No effects match - clear the search.</span>
										</Show>
									</div>
								</div>
								<div class="rounded-lg border border-[#2e3033] bg-[#111] p-3 flex flex-col gap-2">
									<span class="text-[9px] font-black uppercase tracking-widest text-amber-300">Hard rules</span>
									<div class="grid grid-cols-2 gap-2">
										<Show when={acConsumable()} fallback={
											<label class="flex flex-col gap-1">
												<span class="text-[9px] font-bold text-slate-500 uppercase tracking-wider">Min durability</span>
												<input type="number" min="0" value={acGoal().minDurability} onInput={e => patchGoal({ minDurability: Math.max(0, Number(e.currentTarget.value) || 0) })}
													class="wb-input py-1 px-2 text-[12px] font-mono font-bold" />
											</label>
										}>
											<label class="flex flex-col gap-1">
												<span class="text-[9px] font-bold text-slate-500 uppercase tracking-wider">Min charges</span>
												<input type="number" min="0" value={acGoal().minCharges} onInput={e => patchGoal({ minCharges: Math.max(0, Number(e.currentTarget.value) || 0) })}
													class="wb-input py-1 px-2 text-[12px] font-mono font-bold" />
											</label>
											<label class="flex flex-col gap-1">
												<span class="text-[9px] font-bold text-slate-500 uppercase tracking-wider">Min duration (s)</span>
												<input type="number" min="0" value={acGoal().minDuration} onInput={e => patchGoal({ minDuration: Math.max(0, Number(e.currentTarget.value) || 0) })}
													class="wb-input py-1 px-2 text-[12px] font-mono font-bold" />
											</label>
										</Show>
										<label class="flex flex-col gap-1">
											<span class="text-[9px] font-bold text-slate-500 uppercase tracking-wider">Max ingredient level</span>
											<input type="number" min="1" max="130" value={acGoal().maxIngLevel} onInput={e => patchGoal({ maxIngLevel: Math.min(130, Math.max(1, Number(e.currentTarget.value) || 130)) })}
												class="wb-input py-1 px-2 text-[12px] font-mono font-bold" />
										</label>
										<label class="flex flex-col gap-1">
											<span class="text-[9px] font-bold text-slate-500 uppercase tracking-wider">Max ingredient tier</span>
											<select class="wb-input py-1 px-2 text-[12px] font-bold" value={acGoal().maxTier} onChange={e => patchGoal({ maxTier: Number(e.currentTarget.value) })}>
												<option value={0}>☆ only</option><option value={1}>★ max</option><option value={2}>★★ max</option><option value={3}>★★★ max</option>
											</select>
										</label>
									</div>
									<Show when={!acConsumable()}>
										<div class="rounded border border-[#2e3033] bg-[#0d0f11] p-2 flex flex-col gap-1.5">
											<div class="flex items-center justify-between gap-2 flex-wrap">
												<span class="text-[9px] font-black uppercase tracking-widest text-slate-400">Allow skill-point requirements</span>
												<div class="flex gap-1">
													<button onClick={() => patchGoal({ allowReqs: allReqs() })} class="wb-btn px-2 py-0.5 text-[9px] font-bold">All</button>
													<button onClick={() => patchGoal({ allowReqs: noReqs() })} class="wb-btn px-2 py-0.5 text-[9px] font-bold">None</button>
												</div>
											</div>
											<div class="flex flex-wrap gap-1">
												<For each={REQ_KEYS}>{k => {
													const on = () => acGoal().allowReqs[k];
													return (
														<button onClick={() => toggleReq(k)}
															class="px-2.5 py-1 rounded border text-[10px] font-black tracking-wider transition-colors"
															style={on()
																? { 'border-color': `${REQ_META[k].color}88`, background: `${REQ_META[k].color}1f`, color: REQ_META[k].color }
																: { 'border-color': '#333', background: '#111', color: '#64748b' }}
															title={`${REQ_META[k].label}: ${on() ? 'positive requirement allowed' : 'positive requirement rejected'}`}>
															{on() ? '✓ ' : '✕ '}{REQ_META[k].short}
														</button>
													);
												}}</For>
											</div>
										</div>
									</Show>
									<div class="flex items-center gap-2 flex-wrap">
										<span class="text-[9px] font-bold text-slate-500 uppercase tracking-wider">Max copies of one ingredient</span>
										<div class="flex gap-1">
											<For each={[1, 2, 3, 4, 5, 6]}>{n => (
												<button onClick={() => patchGoal({ maxCopies: n })} class="wb-btn w-7 h-7 text-[10px] font-black" classList={{ active: acGoal().maxCopies === n }}>{n}</button>
											)}</For>
										</div>
										<Show when={!acConsumable()}>
											<button onClick={() => patchGoal({ allowPowders: !acGoal().allowPowders })} class="wb-btn px-2.5 py-1 text-[10px] font-bold" classList={{ active: acGoal().allowPowders }}>
												{acGoal().allowPowders ? '✓ ' : ''}Allow powders
											</button>
										</Show>
									</div>
								</div>
								<button onClick={runAc} disabled={acBusy() || acGoal().effects.length === 0 || blockedEffects().length > 0}
									class="w-full flex items-center justify-center gap-2 px-4 py-3 rounded-lg text-[11px] font-black uppercase tracking-widest transition-all hover:brightness-110 disabled:opacity-50"
									style={{ background: 'linear-gradient(100deg,#e879f9,#22d3ee)', color: '#06101f' }}>
									<Show when={acBusy()} fallback={<><Wand2 size={14} /> Calculate best craft</>}>
										<RefreshCw size={14} class="animate-spin" /> Searching the catalogue…
									</Show>
								</button>
								<Show when={blockedEffects().length > 0}>
									<p class="text-[10px] text-rose-300 text-center -mt-1">Remove or fix the red stat above to search.</p>
								</Show>
							</div>
							{/* RIGHT */}
							<div class="overflow-y-auto wynn-scrollbar p-4 flex flex-col gap-3">
								<div class="flex items-center justify-between gap-2">
									<span class="text-[9px] font-black uppercase tracking-widest text-slate-500">Results</span>
									<Show when={acRecipe()}>
										<span class="text-[9px] font-mono text-slate-500">{acGoal().type} {levelKey(acRecipe())}</span>
									</Show>
								</div>
								<Show when={acSearch()?.problems.length}>
									<For each={acSearch()!.problems}>{p => (
										<div class="rounded-lg border p-3 flex items-start gap-2"
											style={{ 'border-color': p.tone === 'error' ? '#fb718566' : '#fbbf2455', background: p.tone === 'error' ? 'rgba(244,63,94,.08)' : 'rgba(245,158,11,.08)' }}>
											<Ban size={14} class="shrink-0 mt-0.5" style={{ color: p.tone === 'error' ? '#fb7185' : '#fbbf24' }} />
											<div class="min-w-0">
												<p class="text-[12px] font-black" style={{ color: p.tone === 'error' ? '#fda4af' : '#fcd34d' }}>{p.title}</p>
												<p class="text-[11px] text-slate-300 leading-relaxed mt-0.5">{p.detail}</p>
											</div>
										</div>
									)}</For>
								</Show>
								<Show when={acSearch()?.note}>
									<p class="text-[10px] text-slate-400 flex items-start gap-1.5"><Info size={11} class="shrink-0 mt-0.5" />{acSearch()!.note}</p>
								</Show>
								<Show when={(acSearch()?.results.length || 0) > 0} fallback={
									<Show when={!acBusy() && !acSearch()}>
										<div class="flex-1 flex flex-col items-center justify-center text-center gap-2 py-12 border-2 border-dashed border-[#2e3033] rounded-lg">
											<Wand2 size={30} class="text-slate-600" />
											<p class="text-[12px] font-black text-slate-400 uppercase tracking-widest">No search yet</p>
											<p class="text-[11px] text-slate-500 max-w-[300px] leading-relaxed">
												Pick your stats and hard limits, then Calculate. You get up to three crafts with genuinely different ingredients - all at the best recipe level, all inside your limits.
											</p>
										</div>
									</Show>
								}>
									<For each={acSearch()!.results}>{(r, i) => (
										<div class="rounded-lg border p-3 flex flex-col gap-2"
											style={{ 'border-color': i() === 0 ? '#e879f966' : '#2e3033', background: i() === 0 ? 'linear-gradient(150deg, rgba(232,121,249,.08), #111)' : '#111' }}>
											<div class="flex items-center justify-between gap-2 flex-wrap">
												<div class="flex items-center gap-2">
													<img src={getRecipeIcon(r.type)} class="w-6 h-6 object-contain" style={{ 'image-rendering': 'pixelated' }} />
													<span class="text-[13px] font-black text-white">{r.type} {r.level}</span>
													<Show when={i() === 0}><span class="text-[8px] font-black uppercase tracking-widest px-1.5 py-0.5 rounded bg-fuchsia-500/20 border border-fuchsia-500/40 text-fuchsia-300">Best</span></Show>
													<span class="text-[8px] font-black uppercase tracking-widest px-1.5 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/40 text-emerald-300">Rules met</span>
												</div>
												<span class="text-[10px] font-mono font-black text-fuchsia-300">score {r.score.toFixed(2)}</span>
											</div>
											<div class="flex items-center gap-2 flex-wrap">
												<span class="text-[9px] font-black uppercase tracking-widest px-1.5 py-0.5 rounded border border-cyan-500/40 bg-cyan-500/10 text-cyan-300">{r.approach}</span>
												<span class="text-[9px] font-mono text-slate-500">{r.distinct} different ingredient{r.distinct === 1 ? '' : 's'}</span>
											</div>
											<div class="flex flex-wrap gap-1.5">
												<For each={acGoal().effects}>{e => (
													<span class="text-[10px] font-mono font-bold px-2 py-0.5 rounded border"
														style={e.preferred
															? { 'border-color': '#fbbf2455', background: 'rgba(245,158,11,.08)', color: '#fcd34d' }
															: { 'border-color': '#34d39955', background: 'rgba(16,185,129,.08)', color: '#6ee7b7' }}>
														{effectLabel(e.id)}: {fmtVal(r.values[e.id] || 0)}
														<Show when={(r.mins[e.id] || 0) !== (r.values[e.id] || 0)}>
															<span class="opacity-70"> ({fmtVal(r.mins[e.id] || 0)}–{fmtVal(r.values[e.id] || 0)})</span>
														</Show>
													</span>
												)}</For>
											</div>
											<div class="rounded border border-[#2e3033] bg-[#0d0f11] px-2 py-1.5 flex flex-col gap-1">
												<span class="text-[8px] font-black uppercase tracking-widest text-slate-500">Materials needed</span>
												<div class="flex flex-wrap gap-1.5">
													<For each={materialsFor(r.recipe, r.mat1, r.mat2)}>{m => (
														<span class="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded border border-amber-500/30 bg-amber-500/8 text-amber-200">
															{m.tier}★ {m.name} ×{m.amount}
														</span>
													)}</For>
												</div>
											</div>
											<div class="flex flex-wrap gap-x-4 gap-y-0.5 text-[10px] font-mono text-slate-400">
												<Show when={isConsumableType(r.type)} fallback={
													<span>Durability <strong class="text-emerald-300">{fmtVal(r.durability)}</strong>
														<Show when={acGoal().minDurability > 0}><span class="text-slate-600"> / min {acGoal().minDurability}</span></Show>
													</span>
												}>
													<span>Duration <strong class="text-emerald-300">{fmtVal(r.duration)}s</strong>
														<Show when={acGoal().minDuration > 0}><span class="text-slate-600"> / min {acGoal().minDuration}s</span></Show>
													</span>
													<span>Charges <strong class="text-emerald-300">{fmtVal(r.charges)}</strong>
														<Show when={acGoal().minCharges > 0}><span class="text-slate-600"> / min {acGoal().minCharges}</span></Show>
													</span>
												</Show>
												<span>Craft Lv <strong class="text-slate-200">{r.itemLevel}</strong></span>
												<Show when={isWeaponTypeKey(r.type)}><span>Speed <strong class="text-slate-200">{titleCase(r.speed)}</strong></span></Show>
											</div>
											<Show when={!isConsumableType(r.type) && REQ_KEYS.some(k => r.reqs[k] !== 0)}>
												<div class="flex flex-wrap items-center gap-1.5">
													<span class="text-[8px] font-black uppercase tracking-widest text-slate-500">Skill points</span>
													<For each={REQ_KEYS.filter(k => r.reqs[k] !== 0)}>{k => (
														<span class="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded border"
															style={{ 'border-color': `${REQ_META[k].color}44`, background: `${REQ_META[k].color}10`, color: REQ_META[k].color }}>
															{REQ_META[k].short} {r.reqs[k] > 0 ? '+' : ''}{r.reqs[k]}
														</span>
													)}</For>
												</div>
											</Show>
											<div class="grid grid-cols-2 gap-1">
												<For each={r.ings}>{(ing, k) => (
													<div class="flex items-center justify-between gap-1 rounded border border-[#2e3033] bg-[#0d0f11] px-1.5 py-1">
														<span class="text-[9px] font-bold text-slate-300 truncate">{ing ? (ing.displayName || ing.name) : '- empty -'}</span>
														<Show when={ing}>
															<span class="text-[8px] font-mono shrink-0" style={{ color: r.eff[k()] > 100 ? '#34d399' : r.eff[k()] < 100 ? '#fb7185' : '#64748b' }}>{Math.round(r.eff[k()])}%</span>
														</Show>
													</div>
												)}</For>
											</div>
											<button onClick={() => loadAcResult(r)}
												class="w-full flex items-center justify-center gap-1.5 px-3 py-2 rounded text-[10px] font-black uppercase tracking-widest transition-all hover:brightness-110"
												style={i() === 0 ? { background: '#e879f9', color: '#06101f' } : { background: '#1a1c1d', color: '#fff', border: '1px solid #444' }}>
												<Hammer size={12} /> Load into Crafter
											</button>
										</div>
									)}</For>
								</Show>
							</div>
						</div>
					</div>
				</div>
			</Show>
			{/* TOP BAR */}
			<div class="mb-4 flex justify-between items-center border p-2 rounded-lg shadow-md flex-wrap gap-2"
				style={{
					background: `linear-gradient(100deg, ${props.primaryColor}26, #1a1c1d 45%, #14161a)`,
					'border-color': `${props.primaryColor}3d`, 'border-left': `3px solid ${props.primaryColor}`
				}}>
				<div class="flex gap-2 flex-wrap items-center">
					<button class="wb-btn px-4 py-2 text-xs font-bold flex items-center gap-1.5 text-emerald-400 border-emerald-900/50" onClick={openSaveModal} disabled={!craftedItem()}>
						<Save size={14} /> {loadedCraftId() ? 'Save / Update' : 'Save to Profile'}
					</button>
					<button class="wb-btn px-4 py-2 text-xs font-bold flex items-center gap-1.5 text-cyan-400 border-cyan-900/50" onClick={handleExportWb}><Download size={14} /> Export URL</button>
					<button class="wb-btn px-4 py-2 text-xs font-bold flex items-center gap-1.5 text-indigo-400 border-indigo-900/50" onClick={() => { setImportText(''); setIsImportOpen(true); }}><Upload size={14} /> Import URL</button>
					<button class="wb-btn px-4 py-2 text-xs font-bold flex items-center gap-1.5 text-rose-400 border-rose-900/50" onClick={resetCraft}><RotateCcw size={14} /> Reset</button>
					<div class="flex items-center gap-1 rounded border border-[#3a3a3a] bg-[#0d0f11] px-1 py-0.5">
						<button class="hist-btn" onClick={doUndo} disabled={undoDepth() === 0}
							title={undoDepth() ? `Undo (Ctrl+Z / mouse back) · ${undoLabel()}` : 'Nothing to undo yet'}>
							<IconUndo /><span class="text-[10px] font-black font-mono">{undoDepth()}</span>
						</button>
						<div class="w-px h-4 bg-[#2e3033]" />
						<button class="hist-btn" onClick={doRedo} disabled={redoDepth() === 0}
							title={redoDepth() ? `Redo (Ctrl+Y / mouse forward) · ${redoLabel()}` : 'Nothing to redo'}>
							<IconRedo /><span class="text-[10px] font-black font-mono">{redoDepth()}</span>
						</button>
					</div>
				</div>
				<div class="flex items-center gap-3 px-2 flex-wrap justify-end">
					<Show when={flash()}><span class="text-xs font-bold" style={{ color: props.primaryColor }}>{flash()}</span></Show>
					<button class="flex items-center gap-2 text-xs font-bold" style={{ color: engineChip().color }} onClick={() => setShowEngine(v => !v)} title="Toggle engine parity">
						<Show when={engineChip().icon === 'ok'}><CheckCircle size={15} /></Show>
						<Show when={engineChip().icon === 'warn'}><AlertTriangle size={15} /></Show>
						<Show when={engineChip().icon === 'spin'}><RefreshCw size={15} class="animate-spin" /></Show>
						{engineChip().text}
					</button>
					<div class="w-px h-6 bg-[#2e3033]" />
					<button class="px-3 py-1.5 text-[11px] font-bold flex items-center gap-1.5 rounded border bg-[#111] border-[#3a3a3a] text-slate-400 hover:text-white hover:border-[#666] transition-colors"
						onClick={doRetry} disabled={retrying()} title="Restart the hidden WynnCrafter calculator">
						<RefreshCw size={13} class={retrying() ? 'animate-spin' : ''} /> Retry Crafter
					</button>
				</div>
			</div>
			<Show when={loadedCraftId()}>
				<div class="mb-4 rounded-lg border border-amber-500/30 bg-amber-500/10 px-4 py-2.5 flex flex-col gap-2">
					<div class="flex flex-wrap items-center justify-between gap-3">
						<span class="flex items-center gap-2 text-xs font-bold text-amber-300">
							<Hammer size={14} /> Editing saved craft: <span class="text-white">{loadedCraftName()}</span>
						</span>
						<button onClick={() => { setLoadedCraftId(null); setLoadedCraftName(''); setLoadReport(null); say('Detached - saving will create a new craft.'); }}
							class="flex items-center gap-1.5 px-3 py-1.5 rounded border border-[#444] bg-[#111] text-[10px] font-bold text-slate-300 hover:text-white hover:border-[#666] transition-colors">
							<Unlink size={12} /> Detach as new
						</button>
					</div>
					<Show when={loadReport()}>
						{rep => (
							<div class="flex flex-wrap items-center gap-2 text-[10px] font-bold">
								<span class="px-2 py-0.5 rounded border border-[#334155] bg-[#020617] text-slate-300">{rep().recipe}</span>
								<span class="px-2 py-0.5 rounded border border-[#334155] bg-[#020617] text-slate-300">{attackSpeed().charAt(0) + attackSpeed().slice(1).toLowerCase()} speed</span>
								<span class="px-2 py-0.5 rounded border border-[#334155] bg-[#020617] text-slate-300">Mat {mat1Tier()}★ / {mat2Tier()}★</span>
								<span class="px-2 py-0.5 rounded border border-emerald-500/40 bg-emerald-500/10 text-emerald-300">{filledCount()}/6 ingredients</span>
								<Show when={rep().missing.length > 0}>
									<span class="px-2 py-0.5 rounded border border-rose-500/40 bg-rose-500/10 text-rose-300 flex items-center gap-1">
										<AlertTriangle size={10} /> {rep().missing.length} resolving: {rep().missing.join(', ')}
									</span>
									<button onClick={retryResolve} class="flex items-center gap-1 px-2 py-0.5 rounded border border-[#444] bg-[#111] text-slate-300 hover:text-white">
										<FolderOpen size={10} /> Find them now
									</button>
								</Show>
							</div>
						)}
					</Show>
				</div>
			</Show>
			<Show when={slotIssues().length > 0}>
				<div class="mb-4 rounded-lg border-2 border-rose-500/55 bg-rose-500/10 p-3 flex flex-col gap-2">
					<div class="flex flex-wrap items-center justify-between gap-2">
						<span class="flex items-center gap-2 text-[12px] font-black uppercase tracking-widest text-rose-300">
							<AlertTriangle size={15} /> Not compatible materials found ({slotIssues().length})
						</span>
						<button onClick={clearIncompatible}
							class="flex items-center gap-1.5 px-3 py-1.5 rounded border border-rose-500/50 bg-rose-500/15 text-[10px] font-black uppercase tracking-widest text-rose-200 hover:bg-rose-500/30 transition-colors">
							<Trash2 size={11} /> Remove them
						</button>
					</div>
					<div class="flex flex-col gap-1">
						<For each={slotIssues()}>{iss => (
							<div class="text-[11px] text-rose-100/90 leading-snug">
								<strong class="text-white">Slot {iss.slot + 1} · {iss.name}</strong> - {iss.reasons.join('; ')}
							</div>
						)}</For>
					</div>
				</div>
			</Show>
			<Show when={parityNote()}>
				<div class="mb-4 rounded-lg border border-amber-500/30 bg-amber-500/8 p-2.5 flex items-start gap-2">
					<AlertTriangle size={13} class="text-amber-400 shrink-0 mt-0.5" />
					<p class="text-[11px] text-amber-200 leading-relaxed">{parityNote()}</p>
				</div>
			</Show>
			<Show when={craftNote()}>
				<div class="mb-4 bg-amber-900/20 border border-amber-500/30 rounded-lg p-2.5 text-amber-300 text-xs font-semibold flex items-center gap-2">
					<Zap size={13} /> {craftNote()}
				</div>
			</Show>
			<div class="max-w-6xl mx-auto flex gap-6 pb-20" style={{ 'flex-direction': side() ? 'row' : 'column' }}>
				<div class="flex-1 flex flex-col gap-4 min-w-0">
					<div class="flex gap-4" style={{ 'flex-direction': recipeRow() ? 'row' : 'column' }}>
						<div class="wb-panel p-4 flex flex-col gap-3 w-full sm:w-auto">
							<div class="flex items-center justify-between gap-3 text-sm">
								<span class="text-slate-400 font-bold font-ascii">Name:</span>
								<input type="text" placeholder="Default Name" value={customItemName()}
									onInput={e => { setCustomItemName(e.currentTarget.value); commit('Item name', 'name'); }}
									class="wb-input flex-1 py-1 px-2 font-ascii text-xs min-w-0" />
							</div>
							<div class="flex gap-4">
								<div class="w-16 h-16 shrink-0 bg-[#111] border border-[#333] rounded flex items-center justify-center">
									<img src={getRecipeIcon(recipeType())} class="w-10 h-10 object-contain" style={{ 'image-rendering': 'pixelated' }} onError={e => e.currentTarget.src = '/wynncraft/Items/Frame/square.png'} />
								</div>
								<div class="flex flex-col gap-2 font-bold font-ascii flex-1 justify-center min-w-0">
									<div class="flex items-center justify-between gap-3 text-sm">
										<span class="text-slate-400">Type:</span>
										<select class="wb-input flex-1 py-1 px-2 text-right min-w-0" value={recipeType()} onChange={e => {
											const t = e.currentTarget.value;
											loadLock = true;
											batch(() => {
												setRecipeType(t);
												const arr = recipesOfType(t);
												if (arr.length) setRecipeLevel(levelKey(arr[arr.length - 1]));
											});
											setTimeout(() => { loadLock = false; }, 60);
											setEngineResult(null);
											commit(`Recipe type: ${t}`);
										}}>
											<For each={CRAFTING_TYPES}>{t => <option value={t}>{t}</option>}</For>
										</select>
									</div>
									<div class="flex items-center justify-between gap-3 text-sm">
										<span class="text-slate-400">Lv:</span>
										<select ref={levelSelectEl} class="wb-input flex-1 py-1 px-2 text-right min-w-0" onChange={e => {
											const lv = e.currentTarget.value;
											setRecipeLevel(lv);
											commit(`Recipe level ${lv}`);
										}}>
											<For each={availableRecipes()}>{r => (
												<option value={levelKey(r)} selected={levelKey(r) === recipeLevel()}>{r.level?.minimum}-{r.level?.maximum}</option>
											)}</For>
										</select>
									</div>
									<Show when={selectedRecipe()}>
										<span class="text-[9px] font-ascii font-bold text-right" style={{ color: props.primaryColor }}>
											Crafts at combat Lv {craftLevel()}
										</span>
									</Show>
								</div>
							</div>
						</div>
						<div class="flex-1 min-w-0 flex gap-4" style={{ 'flex-direction': recipeRow() ? 'row' : 'column' }}>
							<Show when={isWeaponType()}>
								<div class="wb-panel p-3 flex flex-col gap-2 flex-1 min-w-0">
									<span class="text-white font-bold font-ascii text-center text-xs">Attack Speed</span>
									<div class="flex items-center justify-center gap-1.5 mt-auto flex-wrap">
										<For each={['SLOW', 'NORMAL', 'FAST']}>{s => (
											<button class={`wb-btn px-2.5 py-1 font-ascii text-[11px] ${attackSpeed() === s ? 'active' : ''}`}
												onClick={() => { setAttackSpeed(s); commit(`Attack speed: ${titleCase(s)}`); }}>
												{titleCase(s)}
											</button>
										)}</For>
									</div>
								</div>
							</Show>
							<div class="wb-panel p-3 flex flex-col gap-2 flex-1 min-w-0">
								<button onClick={() => { setBookSearch(''); setBookOpen(true); }}
									class="wb-btn flex-1 min-h-[38px] px-3 py-2 flex items-center justify-center gap-2 text-xs font-black uppercase tracking-widest text-cyan-300 border-cyan-500/40 hover:bg-cyan-500/15"
									title="The curated recipe list, same for everyone">
									<BookOpen size={15} /> Nyaneko's Recipe Book
									<span class="text-[9px] font-mono px-1.5 py-0.5 rounded bg-cyan-500/15 border border-cyan-500/30">{staticBook().length}</span>
								</button>
								<button onClick={openAutoCraft}
									class="wb-btn flex-1 min-h-[38px] px-3 py-2 flex items-center justify-center gap-2 text-xs font-black uppercase tracking-widest text-fuchsia-300 border-fuchsia-500/40 hover:bg-fuchsia-500/15"
									title="Pick the stats you want - it mixes and places ingredients inside your hard limits">
									<Wand2 size={15} /> Auto Craft
								</button>
							</div>
						</div>
					</div>
					<Show when={recipeMaterials().length > 0}>
						<div class="wb-panel p-3 flex flex-col gap-2">
							<span class="text-white font-bold font-ascii text-sm">Required Materials:</span>
							<div class="flex flex-wrap gap-2">
								<For each={recipeMaterials()}>{(m, idx) => (
									<div class="flex items-center gap-2 bg-[#111] border border-[#333] rounded px-2.5 py-1.5">
										<span class="text-[10px] font-ascii font-black text-slate-500">MAT {idx() + 1} · {(idx() === 0 ? mat1Tier() : mat2Tier())}★</span>
										<span class="text-slate-200 font-ascii text-xs font-bold">{m.name}</span>
										<span class="text-slate-500 font-ascii text-[10px] font-bold">Lv. {m.level}</span>
										<span class="font-ascii text-xs font-black" style={{ color: props.primaryColor }}>×{m.amount}</span>
									</div>
								)}</For>
							</div>
						</div>
					</Show>
					<div class="grid gap-6 mt-2" style={{ 'grid-template-columns': `repeat(${ingCols()}, minmax(0, 1fr))` }}>
						<For each={[0, 1]}>{col => (
							<div class="flex flex-col gap-3 min-w-0">
								<div class="flex items-center justify-between gap-2 flex-wrap bg-[#181a1b] border border-[#2e3033] rounded px-4 py-2 font-ascii font-bold text-sm">
									<div class="flex flex-col min-w-0 mr-2">
										<span class="text-white whitespace-nowrap">Mat {col + 1} Tier:</span>
										<Show when={recipeMaterials()[col]}>
											<span class="text-[10px] text-slate-400 truncate">
												{recipeMaterials()[col].name} <span style={{ color: props.primaryColor }}>×{recipeMaterials()[col].amount}</span>
											</span>
										</Show>
									</div>
									<div class="flex gap-1">
										<For each={[1, 2, 3]}>{t => (
											<button class={`wb-btn px-2 py-0.5 ${(col === 0 ? mat1Tier() : mat2Tier()) === t ? 'active' : ''}`}
												onClick={() => {
													if (col === 0) setMat1Tier(t); else setMat2Tier(t);
													commit(`Mat ${col + 1} tier ${t}★`, 'tier');
												}}>{t}★</button>
										)}</For>
									</div>
								</div>
								<For each={col === 0 ? [0, 2, 4] : [1, 3, 5]}>{i => (
									<div class="wb-equip-slot relative group min-w-0" classList={{ bad: issueSlots().has(i) }}
										onClick={() => { claimHistoryScope(); setActiveSlot(i); }}>
										<div class="relative w-8 h-8 shrink-0 bg-[#111] border border-[#333] rounded flex items-center justify-center overflow-hidden">
											<img src={ingredients()[i] ? '/wynncraft/Items/Ingredient/ingredient.png' : '/wynncraft/Items/Frame/square.png'} class={`w-6 h-6 object-contain ${!ingredients()[i] ? 'opacity-20' : ''}`} style={{ 'image-rendering': 'pixelated' }} />
										</div>
										<div class="flex flex-col flex-1 justify-center min-w-0">
											<span class={`font-ascii text-sm font-bold truncate ${ingredients()[i] ? 'text-white' : 'text-slate-500'}`}>
												{ingredients()[i] ? (ingredients()[i]!.displayName || ingredients()[i]!.name) : 'No Ingredient'}
											</span>
											<Show when={issueSlots().has(i)}>
												<span class="text-[9px] font-bold text-rose-400 truncate flex items-center gap-1">
													<AlertTriangle size={9} /> not compatible
												</span>
											</Show>
										</div>
										<span class={`font-ascii font-bold text-xs shrink-0 ${effectiveness()[i] < 100 ? 'text-rose-400' : (effectiveness()[i] > 100 ? 'text-emerald-400' : 'text-slate-500')}`}>{Math.round(effectiveness()[i])}%</span>
										<Show when={ingredients()[i]}>
											<button onClick={(e) => {
												e.stopPropagation();
												const n = [...ingredients()]; n[i] = null; setIngredients(n);
												commit(`Cleared slot ${i + 1}`);
											}}
												class="absolute top-[3px] left-[3px] z-10 p-[3px] rounded bg-[#1a1c1d]/95 border border-rose-500/50 text-rose-400 hover:bg-rose-500 hover:text-white transition-colors" title="Remove ingredient">
												<X size={10} />
											</button>
										</Show>
									</div>
								)}</For>
							</div>
						)}</For>
					</div>
					<Show when={ingredients().some(ing => ing)}>
						<div class="wb-panel p-4 mt-2 flex flex-col gap-3">
							<h3 class="text-white font-bold font-ascii text-sm uppercase tracking-widest border-b border-[#2e3033] pb-2">Ingredients</h3>
							<div class="grid gap-6 items-start" style={{ 'grid-template-columns': `repeat(${cardCols()}, minmax(0, 1fr))` }}>
								<For each={ingredients().filter(ing => ing)}>{ing => (
									<div class="w-full flex justify-center min-w-0"><WynncraftCard item={ing} isIngredient={true} /></div>
								)}</For>
							</div>
						</div>
					</Show>
				</div>
				<div class="shrink-0 flex flex-col gap-3 min-w-0"
					style={{
						width: side() ? '400px' : '100%', 'max-width': side() ? '400px' : '440px',
						'margin-left': side() ? '0' : 'auto', 'margin-right': side() ? '0' : 'auto',
						'margin-top': side() ? '0' : '8px'
					}}>
					<div class="flex items-center justify-between px-1">
						<span class="text-[11px] font-bold text-slate-400 uppercase tracking-widest">Crafted Result</span>
						<span class="text-[10px] font-bold" style={{ color: engineResult() && showEngine() && unresolvedCount() === 0 ? '#34d399' : '#fbbf24' }}>
							{engineResult() && showEngine() && unresolvedCount() === 0 ? 'Engine working' : 'Built-in maths'}
						</span>
					</div>
					<Show when={craftedItem()?.junk}>
						<div class="rounded-lg border-2 border-rose-500/60 bg-rose-500/12 p-3 flex items-start gap-2.5">
							<AlertTriangle size={16} class="text-rose-400 shrink-0 mt-0.5" />
							<div class="min-w-0">
								<p class="text-[12px] font-black text-rose-300 uppercase tracking-widest">Junk - unusable</p>
								<p class="text-[11px] text-rose-200/90 leading-relaxed mt-0.5">
									This craft rolls <strong>0 {craftedItem()?.junkReason === '0 duration' ? 'duration' : 'durability'}</strong>.
									That means it cannot be used.
									Increase durability/duration ingredients or raise the material tiers.
								</p>
							</div>
						</div>
					</Show>
					<Show when={craftedItem()} fallback={<div class="text-slate-500 font-ascii text-sm">Select a recipe type to start crafting.</div>}>
						<WynncraftCard item={craftedItem()!} />
					</Show>
					<p class="text-[10px] text-slate-500 leading-relaxed px-1 flex items-start gap-1.5">
						<Info size={11} class="shrink-0 mt-[2px] text-slate-600" />
						<span>Skill points on any craft never count toward equipping items. Ctrl+Z or mouse-back undoes your last change.</span>
					</p>
				</div>
			</div>
		</div>
	);
}