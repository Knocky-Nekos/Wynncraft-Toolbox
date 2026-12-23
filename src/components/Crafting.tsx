import { createSignal, createMemo, createEffect, Show, For, onMount, onCleanup, batch, untrack } from 'solid-js';
import { unwrap } from 'solid-js/store';
import { Search, X, Save, RotateCcw, Download, Upload, CheckCircle, AlertTriangle, RefreshCw, Zap, Hammer, Unlink, FolderOpen } from 'lucide-solid';
import { globalState } from '../store/itemStore';
import { showToast } from '../store/toastStore';
import WynncraftCard from './WynncraftCard';
import { encodeCraftUrl, decodeCraftUrl, decodeToolboxUrl, looksLikeBuildHash, type DecodedCraft } from '../engine/wynnbuilderEncoding';
import { initCraftEngine, retryCraftEngine, computeCraft, craftStatus, craftNote, type CraftResult } from '../engine/wbCraftEngine';
import { engineIngredients, resolveEngineIngredientName, loadEngineIngredients } from '../engine/wbDatabase';

const CRAFTING_TYPES = ['Helmet','Chestplate','Leggings','Boots','Ring','Bracelet','Necklace','Spear','Dagger','Bow','Wand','Relik','Potion','Scroll','Food'];
const CRAFTING_SKILLS: Record<string, string[]> = {
helmet: ['tailoring'], chestplate: ['tailoring'], leggings: ['tailoring'], boots: ['tailoring'],
ring: ['jeweling'], bracelet: ['jeweling'], necklace: ['jeweling'],
spear: ['weaponsmithing'], dagger: ['weaponsmithing'],
bow: ['woodworking'], wand: ['woodworking'], relik: ['woodworking'],
potion: ['alchemism'], scroll: ['scribing'], food: ['cooking']
};
const TIER_MULT = [0, 1, 1.25, 1.4];
const APS: Record<string, number> = { SLOW: 1.5, NORMAL: 2.05, FAST: 2.5 };
const POWDER_ING_INFO: [number, number][] = [[-35,0],[-52.5,0],[-70,10],[-91,20],[-112,28],[-133,36],[-154,44]];
const POWDER_DEF_PLUS = [4, 7, 11, 16, 22, 29, 37];
const POWDER_DEF_MINUS = [1, 2, 4, 5, 7, 10, 12];
const POWDER_ELEMENTS = ['Earth','Thunder','Water','Fire','Air'];
const POWDER_ELEMENTS_LC = ['earth','thunder','water','fire','air'];
const POWDER_REQ_KEYS = ['strengthRequirement','dexterityRequirement','intelligenceRequirement','defenceRequirement','agilityRequirement'];
const POWDER_ROMAN = ['I','II','III','IV','V','VI','VII'];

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
const MATERIAL_LEVELS: [string, number][] = [
['redwood',115],['cinnabar',115],['heather',115],['mahseer',115],
['maple',110],['titanium',110],['jute',110],['sturgeon',110],['dernic',105],
['sky',100],['hemp',100],['starfish',100],['voidstone',100],
['avo',90],['sorghum',90],['molten',90],
['pine',80],['rice',80],['bass',80],['diamond',80],
['light',70],['decay',70],['gylia',70],['kanderstone',70],
['dark',60],['millet',60],['koi',60],['cobalt',60],
['jungle',50],['rye',50],['piranha',50],['silver',50],
['spruce',40],['hops',40],['icefish',40],['iron',40],
['acacia',30],['malt',30],['carp',30],['sandstone',30],
['willow',20],['oat',20],['salmon',20],['gold',20],
['birch',10],['barley',10],['trout',10],['granite',10],
['oak',1],['wheat',1],['gudgeon',1],['copper',1]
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
const [ingredients, setIngredients] = createSignal<(any | null)[]>([null,null,null,null,null,null], { equals: false });
const [loadedCraftId, setLoadedCraftId] = createSignal<string | null>(null);
const [loadedCraftName, setLoadedCraftName] = createSignal('');
const [flash, setFlash] = createSignal('');
const [loadReport, setLoadReport] = createSignal<{ recipe: string; filled: number; missing: string[] } | null>(null);
const [parityNote, setParityNote] = createSignal<string | null>(null);
const say = (m: string) => { setFlash(m); setTimeout(() => setFlash(''), 3200); };
const titleCase = (s: string) => {
const v = String(s || '').toLowerCase();
return v.charAt(0).toUpperCase() + v.slice(1);
};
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
ings: deepClone(unwrap(ingredients())),
label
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
setRecipeType(s.type);
setRecipeLevel(s.level);
setAttackSpeed(s.speed);
setMat1Tier(s.t1);
setMat2Tier(s.t2);
setCustomItemName(s.name);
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
const claimHistoryScope = () => { try { (window as any).__wtHistoryScope = 'crafting'; } catch {} };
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
return arr.sort((a: any, b: any) => (a.level?.minimum || 0) - (b.level?.maximum || 0));
}
function levelKey(r: any): string {
return `${r?.level?.minimum ?? 0}-${r?.level?.maximum ?? 0}`;
}
/** Exact level match first, then the CLOSEST level - never a blind jump to the top. */
function pickRecipe(type: string, level: string): any | null {
const list = recipesOfType(type);
if (!list.length) return null;
const exact = list.find((r: any) => levelKey(r) === String(level));
if (exact) return exact;
const target = parseInt(String(level), 10);
if (!isFinite(target)) return list[list.length - 1];
let best = list[list.length - 1];
let bestDist = Infinity;
for (const r of list) {
const mid = ((r.level?.minimum || 0) + (r.level?.maximum || 0)) / 2;
const d = Math.abs(mid - target);
if (d < bestDist) { bestDist = d; best = r; }
}
return best;
}
function ingredientPool(): any[] {
return [
...engineIngredients(),
...Object.values(unwrap(globalState.ingredients) || {}),
...makePowderItems()
];
}
function resolveIngredient(name: string): any | null {
const n = normName(name);
if (!n) return null;
const pool = ingredientPool();
let hit = pool.find((i: any) => normName(i?.displayName) === n || normName(i?.name) === n);
if (!hit) hit = pool.find((i: any) => normName(i?.internalName) === n);
if (!hit) {
// "Earth VI Powder" / "earth 6 powder" style variants
const m = String(name).toLowerCase().match(/^(earth|thunder|water|fire|air)\s+(?:(powder)\s+)?(vii|vi|v|iv|iii|ii|i|[1-7])(?:\s+powder)?$/);
if (m) {
const el = POWDER_ELEMENTS_LC.indexOf(m[1]);
const roman = ['i','ii','iii','iv','v','vi','vii'].indexOf(m[3]);
const tier = roman >= 0 ? roman : (Number(m[3]) - 1);
if (el >= 0 && tier >= 0 && tier < 7) return makePowderItems()[el * 7 + tier];
}
}
return hit ? JSON.parse(JSON.stringify(unwrap(hit))) : null;
}
/** Full restore of a saved craft. Never clears anything it cannot replace. */
function applyCraftEntry(entry: any): { filled: number; missing: string[]; recipe: string } {
const meta = entry.craftMeta || null;
const hash = String(entry.wbCraftHash || entry.build?.wbCraftHash || '').trim();
let decoded: DecodedCraft | null = null;
if (hash) {
try {
decoded = decodeCraftUrl(hash, (globalState as any).wb_ingreds, (globalState as any).wb_recipes);
} catch { decoded = null; }
}
const rawType = meta?.recipeType || decoded?.recipeType || entry.category || entry.build?.subType || 'spear';
const rt = titleCase(String(rawType));
const type = CRAFTING_TYPES.includes(rt) ? rt : 'Spear';
const wantedLevel = String(meta?.recipeLevel || decoded?.recipeLevel || '');
const recipe = pickRecipe(type, wantedLevel);
const level = recipe ? levelKey(recipe) : wantedLevel;
const speedRaw = String(meta?.attackSpeed || decoded?.attackSpeed || 'NORMAL').toUpperCase();
const speed = ['SLOW','NORMAL','FAST'].includes(speedRaw) ? speedRaw : 'NORMAL';
const t1 = clampTier(meta?.mat1Tier ?? decoded?.matTiers?.[0]);
const t2 = clampTier(meta?.mat2Tier ?? decoded?.matTiers?.[1]);
const displayName = String(entry.build?.displayName || entry.build?.name || entry.name || '');
const custom = meta?.customName !== undefined
? String(meta.customName || '')
: (/^Crafted /i.test(displayName) ? '' : displayName);
const stored: (any | null)[] = Array.isArray(entry.ingredients) ? entry.ingredients.slice(0, 6) : [];
const names: (string | null)[] = decoded?.ingredientNames || [];
const out: (any | null)[] = [];
const missing: string[] = [];
const missingSlots: (string | null)[] = [];
for (let i = 0; i < 6; i++) {
const s = stored[i];
if (s && typeof s === 'object') {
out.push(JSON.parse(JSON.stringify(unwrap(s))));
missingSlots.push(null);
continue;
}
const nm = names[i] || null;
if (!nm) { out.push(null); missingSlots.push(null); continue; }
const hit = resolveIngredient(nm);
if (hit) { out.push(hit); missingSlots.push(null); }
else { out.push(null); missing.push(nm); missingSlots.push(nm); }
}
pendingMissing = missingSlots;
loadLock = true;
histSuppressUntil = Date.now() + 400;
batch(() => {
setRecipeType(type);
setRecipeLevel(level);
setAttackSpeed(speed);
setMat1Tier(t1);
setMat2Tier(t2);
setCustomItemName(custom);
setIngredients(out);
setLoadedCraftId(entry.id || null);
setLoadedCraftName(String(entry.name || displayName || 'Crafted Item'));
});
setTimeout(() => { loadLock = false; }, 80);
const label = `${type} ${level || '?'}`;
setLoadReport({ recipe: label, filled: out.filter(Boolean).length, missing });
return { filled: out.filter(Boolean).length, missing, recipe: label };
}
/** Called from Saved Builds / Dashboard BEFORE this tab mounts. */
export const loadCraftIntoCrafting = (entry: any) => {
if (!entry) return;
const res = applyCraftEntry(entry);
resetHistory(`Loaded ${entry.name || 'craft'}`);
claimHistoryScope();
if (res.missing.length) {
showToast(`Loaded "${entry.name || 'craft'}" - ${res.recipe}. ${res.missing.length} ingredient(s) still resolving…`, 'info');
} else {
showToast(`Loaded "${entry.name || 'craft'}" - ${res.recipe}, ${res.filled}/6 ingredients.`, 'success');
}
};

const Styles = () => (
<style>{`
.font-ascii{font-family:'AsciiFont','WynncraftFont',monospace}
.font-wynncraft{font-family:'WynncraftFont',sans-serif;letter-spacing:.5px}
.wynn-scrollbar::-webkit-scrollbar{width:6px}
.wynn-scrollbar::-webkit-scrollbar-track{background:#16181a;border-radius:4px}
.wynn-scrollbar::-webkit-scrollbar-thumb{background:#3a3a3a;border-radius:4px}
.wb-panel{background:#181a1b;border:1px solid #2e3033;border-radius:4px}
.wb-btn{background:#1a1c1d;border:1px solid #444;color:#fff;border-radius:4px;cursor:pointer;transition:.1s}
.wb-btn:hover{background:#2a2a2a;border-color:#666}
.wb-btn:disabled{opacity:.45;cursor:not-allowed}
.wb-btn.active{background:#2a2a2a;border-color:#55ff55;color:#55ff55}
.wb-input{background:#111;border:1px solid #444;color:#fff;outline:none;border-radius:2px}
select.wb-input{appearance:menulist!important;cursor:pointer}
select.wb-input option{background:#111;color:#fff}
.wb-equip-slot{background:#1a1c1d;border:1px solid #2e3033;border-radius:4px;display:flex;align-items:center;padding:6px 8px;gap:10px;cursor:pointer;height:50px;transition:border-color .1s}
.wb-equip-slot:hover{border-color:#555}
.hist-btn{display:flex;align-items:center;gap:4px;padding:6px 8px;border-radius:3px;border:1px solid #3a3a3a;background:#111;color:#cbd5e1;transition:.12s;cursor:pointer}
.hist-btn:hover:not(:disabled){background:#222;border-color:#666;color:#fff}
.hist-btn:disabled{opacity:.32;cursor:not-allowed}
/* ---- FLAT: same colours, sharp corners. Scoped to .wb-flat ---- */
.wb-flat .rounded,.wb-flat .rounded-sm,.wb-flat .rounded-md,.wb-flat .rounded-lg,.wb-flat .rounded-xl,.wb-flat .rounded-2xl{border-radius:0}
.wb-flat .wb-panel,.wb-flat .wb-btn,.wb-flat .wb-input,.wb-flat .wb-equip-slot,.wb-flat .hist-btn{border-radius:0}
.wb-flat .wynn-scrollbar::-webkit-scrollbar-track{border-radius:0}
.wb-flat .wynn-scrollbar::-webkit-scrollbar-thumb{border-radius:0}
`}</style>
);
const getRecipeIcon = (type: string) => {
const t = type.toLowerCase();
if (['potion','scroll','food'].includes(t)) return `/wynncraft/Items/Materials/${t}.png`;
if (['spear','dagger','bow','wand','relik'].includes(t)) return `/wynncraft/Items/Weapons/${t}.png`;
if (['helmet','chestplate','leggings','boots'].includes(t)) return `/wynncraft/Items/Armours/${t}.png`;
if (['ring','bracelet','necklace'].includes(t)) return `/wynncraft/Items/Accessories/${t}.png`;
return '/wynncraft/Items/Frame/square.png';
};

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

// ---- SMART RESPONSIVE LAYOUT (container-based) ----
let rootRef!: HTMLDivElement;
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
// Auto-correct the level ONLY when the user changes things - never mid-load.
createEffect(() => {
if (loadLock) return;
const r = selectedRecipe();
if (!r) return;
const expected = levelKey(r);
if (expected !== recipeLevel()) setRecipeLevel(expected);
});
// Retry any ingredient names that could not be resolved at load time, as soon
// as the engine / API tables become available.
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
const clean = String(m.item || '').replace(/^refined\s+/i, '').trim();
return { name: clean, level: getMaterialLevel(clean) ?? (recipe.level?.minimum || 0), amount: m.amount || 0 };
});
});
const effectiveness = createMemo(() => {
const eff = [100,100,100,100,100,100];
ingredients().forEach((ing, i) => {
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
});
const isWeaponType = () => ['spear','dagger','bow','wand','relik'].includes(recipeType().toLowerCase());
const isConsumableType = () => ['potion','scroll','food'].includes(recipeType().toLowerCase());
const isAccessoryType = () => ['ring','bracelet','necklace'].includes(recipeType().toLowerCase());

const localCraft = createMemo(() => {
const recipe = selectedRecipe();
if (!recipe) return null;
const isConsumable = isConsumableType();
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
// Accessories are their OWN type - 'armour' made the card look for
// Armours/ring.png (missing) and fall back to the square sprite.
type: isConsumable ? subType : (isWeapon ? 'weapon' : (isAccessory ? 'accessory' : 'armour')),
subType,
tier: 'Crafted', rarity: 'crafted', identifications: {},
requirements: { level: recipe.level?.maximum || 1, strength: 0, dexterity: 0, intelligence: 0, defence: 0, agility: 0 },
base: {}
};
const low = recipe.healthOrDamage?.minimum || 0;
const high = recipe.healthOrDamage?.maximum || 0;
const rawDurMin = recipe.durability?.minimum || 0;
const rawDurMax = recipe.durability?.maximum || 0;
const normDurMin = Math.abs(rawDurMin) >= 10000 ? rawDurMin / 1000 : rawDurMin;
const normDurMax = Math.abs(rawDurMax) >= 10000 ? rawDurMax / 1000 : rawDurMax;
let durMin = Math.round(normDurMin * multi);
let durMax = Math.round(normDurMax * multi);
let durationMin = Math.round((recipe.duration?.minimum || 0) * multi);
let durationMax = Math.round((recipe.duration?.maximum || 0) * multi);
// Every crafted consumable starts with 3 charges in game; ingredient
// boosts ADD to that base (and negatives subtract from it).
let charges = 3;
let powderSlots = 0;
const baseDef: Record<string, number> = { earth: 0, thunder: 0, water: 0, fire: 0, air: 0 };
ings.forEach((ing, i) => {
if (!ing) return;
const effMult = Number((effs[i] / 100).toFixed(2));
if (ing.requirements?.level && ing.requirements.level > item.requirements.level) item.requirements.level = ing.requirements.level;
if (isConsumable) {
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
if (ing.isPowder && !isConsumable && !isWeapon) {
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
if (isConsumable) {
item.consumableOnlyIDs = { duration: Math.max(1, durationMax), charges: Math.max(1, charges) };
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
for (const e of ['Earth','Thunder','Water','Fire','Air']) item.base[`base${e}Damage`] = { min: 0, max: 0 };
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
return item;
});

const engineSafeNames = (): (string | null)[] =>
ingredients().map(i => {
if (!i) return null;
const nm = i.displayName || i.name || null;
if (!nm) return null;
if (i.isPowder) return nm;
return resolveEngineIngredientName(nm);
});
/** How many placed ingredients the engine cannot see yet. */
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
// PARITY GUARD: never let an ingredient-less engine result overwrite the craft.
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
const res = await computeCraft({ hash, recipeType: recipe.type, isWeapon: isWeaponType(), isConsumable: isConsumableType() });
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
if (eng.level > 0) merged.requirements.level = eng.level;
if (Object.keys(eng.identifications).length > 0) {
merged.identifications = {};
for (const [k, v] of Object.entries(eng.identifications)) merged.identifications[k] = { min: v.min, max: v.max };
}
if (eng.powderSlots > 0) merged.powderSlots = Math.min(eng.powderSlots, 3);
if (isConsumableType()) {
// The engine reports the ingredient charge DELTA (0 on a plain craft), so
// taking it alone displayed "1 charge". Keep the game's base of 3 plus the
// local ingredient boosts, and accept the engine value when it is larger
// (engine-only ingredients / full-value reads).
const localCharges = Number(local.consumableOnlyIDs?.charges) || 3;
const localDuration = Number(local.consumableOnlyIDs?.duration) || 1;
merged.consumableOnlyIDs = {
duration: eng.duration || localDuration,
charges: Math.max(1, localCharges, eng.charges || 0)
};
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
for (const e of ['earth','thunder','water','fire','air']) {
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
return merged;
});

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
...b,
name,
category: recipeType().toLowerCase(),
folder: newBuildFolder().trim(),
build: buildObj,
ingredients: ingsSnapshot,
wbCraftHash: hash,
craftMeta: meta,
updatedAt: new Date().toISOString()
} : b);
await props.saveProfile({ builds: updated });
setLoadedCraftName(name);
say('Craft updated in your profile!');
} else {
const entry = {
id: 'craft_' + Date.now(),
name,
mainCategory: 'Crafted Items',
folder: newBuildFolder().trim(),
category: recipeType().toLowerCase(),
build: buildObj,
ingredients: ingsSnapshot,
wbCraftHash: hash,
craftMeta: meta,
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
setIngredients([null,null,null,null,null,null]);
setCustomItemName('');
setLoadedCraftId(null);
setLoadedCraftName('');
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
const base = engineIngredients();
const items = [...base, ...powderItems()];
const query = modalSearch().toLowerCase();
const recipe = selectedRecipe();
const reqSkills = recipe?.skill ? [String(recipe.skill).toLowerCase()] : (CRAFTING_SKILLS[recipeType().toLowerCase()] || []);
const maxLvl = recipe ? (recipe.level?.maximum || 130) : 130;
return items.filter((item: any) => {
const itemName = String(item.displayName || item.name || '').toLowerCase();
if (query && !itemName.includes(query)) return false;
const itemLvl = item.requirements?.level || item.level || 0;
if (!item.isPowder && itemLvl > maxLvl) return false;
const itemSkills: string[] = Array.isArray(item.requirements?.skills) ? item.requirements.skills : (Array.isArray(item.skills) ? item.skills : []);
if (reqSkills.length > 0 && !item.isPowder) {
const has = itemSkills.some((s: string) => reqSkills.includes(s.toLowerCase()));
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
if (hash) setEngineResult(await computeCraft({ hash, recipeType: recipe.type, isWeapon: isWeaponType(), isConsumable: isConsumableType() }));
};
const engineChip = () => {
const s = craftStatus();
if (unresolvedCount() > 0) return { text: 'Built-in maths', color: '#fbbf24', icon: 'warn' as const };
if (s === 'ready' && engineResult()) return { text: 'WynnCrafter parity', color: '#34d399', icon: 'ok' as const };
if (s === 'loading' || retrying()) return { text: 'Crafter loading…', color: '#fbbf24', icon: 'spin' as const };
if (s === 'unavailable') return { text: 'Built-in maths', color: '#fbbf24', icon: 'warn' as const };
return { text: 'Built-in maths', color: '#94a3b8', icon: 'warn' as const };
};
const filledCount = createMemo(() => ingredients().filter(Boolean).length);

return (
<div ref={rootRef}
class={`h-full w-full animate-fade-in p-4 md:p-6 overflow-y-auto wynn-scrollbar relative font-sans text-[#dcdcdc] ${flat() ? 'wb-flat' : ''}`}
onPointerEnter={claimHistoryScope} onPointerDown={claimHistoryScope} onFocusIn={claimHistoryScope}>
<Styles />

<Show when={isSaveModalOpen()}>
<div class="fixed inset-0 z-[200] flex items-center justify-center bg-black/60 backdrop-blur-sm" onClick={() => setIsSaveModalOpen(false)}>
<div class="bg-[#181a1b] border border-[#2e3033] rounded-xl p-6 shadow-2xl flex flex-col gap-4 w-full max-w-sm mx-4" onClick={e => e.stopPropagation()}>
<div class="flex justify-between items-center">
<h3 class="text-white font-bold tracking-widest uppercase text-sm">
{loadedCraftId() ? 'Update Crafted Item' : 'Save Crafted Item'}
</h3>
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

{/* TOP BAR - the one place that keeps a (mild) gradient */}
<div class="mb-4 flex justify-between items-center border p-2 rounded-lg shadow-md flex-wrap gap-2"
style={{
background: `linear-gradient(100deg, ${props.primaryColor}26, #1a1c1d 45%, #14161a)`,
'border-color': `${props.primaryColor}3d`,
'border-left': `3px solid ${props.primaryColor}`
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
<button
onClick={() => { setLoadedCraftId(null); setLoadedCraftName(''); setLoadReport(null); say('Detached - saving will create a new craft.'); }}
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
setIngredients([null,null,null,null,null,null]);
const arr = recipesOfType(t);
if (arr.length) setRecipeLevel(levelKey(arr[arr.length - 1]));
});
setTimeout(() => { loadLock = false; }, 60);
pendingMissing = [];
setEngineResult(null);
commit(`Recipe type: ${t}`);
}}>
<For each={CRAFTING_TYPES}>{t => <option value={t}>{t}</option>}</For>
</select>
</div>
<div class="flex items-center justify-between gap-3 text-sm">
<span class="text-slate-400">Lv:</span>
<select class="wb-input flex-1 py-1 px-2 text-right min-w-0" value={recipeLevel()} onChange={e => {
const lv = e.currentTarget.value;
loadLock = true;
batch(() => {
setRecipeLevel(lv);
const rec = availableRecipes().find((x: any) => levelKey(x) === lv);
const maxLvl = rec?.level?.maximum || 130;
setIngredients(prev => prev.map(ing => (ing && !ing.isPowder && (ing.requirements?.level || ing.level || 0) > maxLvl) ? null : ing));
});
setTimeout(() => { loadLock = false; }, 60);
commit(`Recipe level ${lv}`);
}}>
<For each={availableRecipes()}>{r => <option value={levelKey(r)}>{r.level?.minimum}-{r.level?.maximum}</option>}</For>
</select>
</div>
</div>
</div>
</div>
<Show when={isWeaponType()}>
<div class="wb-panel p-4 flex flex-col gap-2 w-full sm:w-auto flex-1 min-w-0">
<span class="text-white font-bold font-ascii text-center text-sm">Attack Speed</span>
<div class="flex items-center justify-center gap-2 mt-auto flex-wrap">
<For each={['SLOW','NORMAL','FAST']}>{s => (
<button class={`wb-btn px-3 py-1 font-ascii text-xs ${attackSpeed() === s ? 'active' : ''}`}
onClick={() => { setAttackSpeed(s); commit(`Attack speed: ${s.charAt(0) + s.slice(1).toLowerCase()}`); }}>
{s.charAt(0) + s.slice(1).toLowerCase()}
</button>
)}</For>
</div>
</div>
</Show>
</div>

<Show when={recipeMaterials().length > 0}>
<div class="wb-panel p-3 flex flex-col gap-2">
<span class="text-white font-bold font-ascii text-sm">Required Materials:</span>
<div class="flex flex-wrap gap-2">
<For each={recipeMaterials()}>{(m, idx) => (
<div class="flex items-center gap-2 bg-[#111] border border-[#333] rounded px-2.5 py-1.5">
<span class="text-[10px] font-ascii font-black text-slate-500">MAT {idx() + 1}</span>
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
<div class="wb-equip-slot relative group min-w-0" onClick={() => { claimHistoryScope(); setActiveSlot(i); }}>
<div class="relative w-8 h-8 shrink-0 bg-[#111] border border-[#333] rounded flex items-center justify-center overflow-hidden">
<img src={ingredients()[i] ? '/wynncraft/Items/Ingredient/ingredient.png' : '/wynncraft/Items/Frame/square.png'} class={`w-6 h-6 object-contain ${!ingredients()[i] ? 'opacity-20' : ''}`} style={{ 'image-rendering': 'pixelated' }} />
</div>
<div class="flex flex-col flex-1 justify-center min-w-0">
<span class={`font-ascii text-sm font-bold truncate ${ingredients()[i] ? 'text-white' : 'text-slate-500'}`}>
{ingredients()[i] ? (ingredients()[i]!.displayName || ingredients()[i]!.name) : 'No Ingredient'}
</span>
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
width: side() ? '400px' : '100%',
'max-width': side() ? '400px' : '440px',
'margin-left': side() ? '0' : 'auto',
'margin-right': side() ? '0' : 'auto',
'margin-top': side() ? '0' : '8px'
}}>
<div class="flex items-center justify-between px-1">
<span class="text-[11px] font-bold text-slate-400 uppercase tracking-widest">Crafted Result</span>
<span class="text-[10px] font-bold" style={{ color: engineResult() && showEngine() && unresolvedCount() === 0 ? '#34d399' : '#fbbf24' }}>
{engineResult() && showEngine() && unresolvedCount() === 0 ? 'Engine working' : 'Built-in maths'}
</span>
</div>
<Show when={craftedItem()} fallback={<div class="text-slate-500 font-ascii text-sm">Select a recipe type to start crafting.</div>}>
<WynncraftCard item={craftedItem()!} />
</Show>
<p class="text-[10px] text-slate-500 leading-relaxed px-1">Ctrl+Z or the mouse back button undoes your last ingredient / recipe change.</p>
</div>
</div>
</div>
);
}