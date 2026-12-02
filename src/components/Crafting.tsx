// src/components/Crafting.tsx
// Your Crafting UI, backed by the real WynnCrafter engine.
// Craft state lives at module scope so a saved craft can be loaded into this tab
// from Saved Loadouts, edited, and updated in place.
import { createSignal, createMemo, createEffect, Show, For, onMount, batch } from 'solid-js';
import { unwrap } from 'solid-js/store';
import { Search, X, Save, RotateCcw, Download, Upload, CheckCircle, AlertTriangle, RefreshCw, Zap, Hammer, Unlink } from 'lucide-solid';
import { globalState } from '../store/itemStore';
import { showToast } from '../store/toastStore';
import WynncraftCard from './WynncraftCard';
import { encodeCraftUrl, decodeCraftUrl, decodeToolboxUrl, looksLikeBuildHash, type DecodedCraft } from '../engine/wynnbuilderEncoding';
import { initCraftEngine, retryCraftEngine, computeCraft, craftStatus, craftNote, type CraftResult } from '../engine/wbCraftEngine';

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

// ---------------------------------------------------------------------------
// HOISTED CRAFT STATE - survives tab switches and can be filled from outside.
// ---------------------------------------------------------------------------
const [recipeType, setRecipeType] = createSignal('Spear');
const [recipeLevel, setRecipeLevel] = createSignal('');
const [attackSpeed, setAttackSpeed] = createSignal('NORMAL');
const [mat1Tier, setMat1Tier] = createSignal(1);
const [mat2Tier, setMat2Tier] = createSignal(1);
const [customItemName, setCustomItemName] = createSignal('');
const [ingredients, setIngredients] = createSignal<(any | null)[]>([null,null,null,null,null,null], { equals: false });
const [loadedCraftId, setLoadedCraftId] = createSignal<string | null>(null);
const [loadedCraftName, setLoadedCraftName] = createSignal('');

const titleCase = (s: string) => {
  const v = String(s || '').toLowerCase();
  return v.charAt(0).toUpperCase() + v.slice(1);
};

// Load a saved crafted item into this tab, with everything needed to rebuild it.
export const loadCraftIntoCrafting = (entry: any) => {
  if (!entry) return;
  batch(() => {
    const meta = entry.craftMeta || null;
    let decoded: DecodedCraft | null = null;
    if (!meta && entry.wbCraftHash) {
      try {
        decoded = decodeCraftUrl(String(entry.wbCraftHash), (globalState as any).wb_ingreds, (globalState as any).wb_recipes);
      } catch { decoded = null; }
    }

    const rawType = meta?.recipeType || decoded?.recipeType || entry.category || entry.build?.subType || 'spear';
    const rt = titleCase(String(rawType));
    setRecipeType(CRAFTING_TYPES.includes(rt) ? rt : 'Spear');
    setRecipeLevel(String(meta?.recipeLevel || decoded?.recipeLevel || ''));
    setAttackSpeed(String(meta?.attackSpeed || decoded?.attackSpeed || 'NORMAL').toUpperCase());
    setMat1Tier(Math.min(3, Math.max(1, Number(meta?.mat1Tier ?? decoded?.matTiers?.[0] ?? 1) || 1)));
    setMat2Tier(Math.min(3, Math.max(1, Number(meta?.mat2Tier ?? decoded?.matTiers?.[1] ?? 1) || 1)));

    const displayName = String(entry.build?.displayName || entry.build?.name || '');
    const custom = meta?.customName !== undefined
      ? String(meta.customName || '')
      : (/^Crafted /i.test(displayName) ? '' : displayName);
    setCustomItemName(custom);

    // Saved ingredient objects are authoritative (they include powders, which
    // are generated locally and do not exist in the ingredient database).
    let ings: (any | null)[] = [];
    if (Array.isArray(entry.ingredients) && entry.ingredients.length > 0) {
      ings = entry.ingredients.map((x: any) => x ? JSON.parse(JSON.stringify(x)) : null);
    } else if (decoded?.ingredientNames) {
      const pool: any[] = [...Object.values(unwrap(globalState.ingredients)), ...makePowderItems()];
      ings = decoded.ingredientNames.map((n: string | null) =>
        n ? (pool.find((i: any) => (i.displayName || i.name) === n) || null) : null);
    }
    while (ings.length < 6) ings.push(null);
    setIngredients(ings.slice(0, 6));

    setLoadedCraftId(entry.id || null);
    setLoadedCraftName(String(entry.name || displayName || 'Crafted Item'));
  });
  showToast(`Loaded "${entry.name || 'Crafted Item'}" into Crafting.`, 'success');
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
  const [activeSlot, setActiveSlot] = createSignal<number | null>(null);
  const [modalSearch, setModalSearch] = createSignal('');
  const [isSaveModalOpen, setIsSaveModalOpen] = createSignal(false);
  const [newBuildFolder, setNewBuildFolder] = createSignal('');
  const [isImportOpen, setIsImportOpen] = createSignal(false);
  const [importText, setImportText] = createSignal('');
  const [engineResult, setEngineResult] = createSignal<CraftResult | null>(null);
  const [flash, setFlash] = createSignal('');
  const [showEngine, setShowEngine] = createSignal(true);
  const [retrying, setRetrying] = createSignal(false);

  const say = (m: string) => { setFlash(m); setTimeout(() => setFlash(''), 2800); };
  const powderItems = createMemo(() => makePowderItems());

  onMount(() => { initCraftEngine(); });

  const availableRecipes = createMemo(() => {
    if (!globalState.isLoaded) return [];
    const t = recipeType().toLowerCase();
    const arr: any[] = [];
    Object.values(globalState.recipes).forEach((r: any) => { if (r.type && r.type.toLowerCase() === t) arr.push(r); });
    return arr.sort((a, b) => (a.level?.minimum || 0) - (b.level?.minimum || 0));
  });

  const selectedRecipe = createMemo(() => {
    const recipes = availableRecipes();
    if (!recipes.length) return null;
    return recipes.find(x => `${x.level?.minimum}-${x.level?.maximum}` === recipeLevel()) || recipes[recipes.length - 1];
  });

  createEffect(() => {
    const r = selectedRecipe();
    if (r) {
      const expected = `${r.level?.minimum}-${r.level?.maximum}`;
      if (expected !== recipeLevel()) setRecipeLevel(expected);
    }
  });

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

  const localCraft = createMemo(() => {
    const recipe = selectedRecipe();
    if (!recipe) return null;
    const isConsumable = isConsumableType();
    const isWeapon = isWeaponType();
    const ings = ingredients();
    const effs = effectiveness();
    const multi = matMult();
    const baseName = 'Crafted ' + recipe.type;
    const item: any = {
      name: customItemName().trim() || baseName,
      displayName: customItemName().trim() || baseName,
      type: isConsumable ? recipe.type.toLowerCase() : (isWeapon ? 'weapon' : 'armour'),
      subType: recipe.type.toLowerCase(),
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
    let charges = recipe.basicString ? 3 : 1;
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

  let engineTimer: any = null;
  createEffect(() => {
    const local = localCraft();
    const names = ingredients().map(i => i ? (i.displayName || i.name || null) : null);
    const tiers = [mat1Tier(), mat2Tier()];
    const spd = attackSpeed();
    const recipe = selectedRecipe();
    if (!local || !recipe) { setEngineResult(null); return; }
    clearTimeout(engineTimer);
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

  const craftedItem = createMemo(() => {
    const local = localCraft();
    if (!local) return null;
    const eng = engineResult();
    if (!eng || !showEngine()) return local;
    const merged: any = JSON.parse(JSON.stringify(local));
    if (eng.level > 0) merged.requirements.level = eng.level;
    if (Object.keys(eng.identifications).length > 0) {
      merged.identifications = {};
      for (const [k, v] of Object.entries(eng.identifications)) merged.identifications[k] = { min: v.min, max: v.max };
    }
    if (eng.powderSlots > 0) merged.powderSlots = Math.min(eng.powderSlots, 3);
    if (isConsumableType()) {
      if (eng.duration) merged.consumableOnlyIDs = { duration: eng.duration, charges: Math.max(1, eng.charges || 1) };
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
    const names = ingredients().map(i => i ? (i.displayName || i.name || null) : null);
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
    // The hash rides on the item itself so Build Maker can send CR-<hash> to the
    // engine and calculate this crafted piece exactly.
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
    const names = ingredients().map(i => i ? (i.displayName || i.name || null) : null);
    try {
      const url = encodeCraftUrl(names, (globalState as any).wb_ingreds, (globalState as any).wb_recipes, [mat1Tier(), mat2Tier()], attackSpeed(), selectedRecipe());
      navigator.clipboard.writeText(url);
      say('Crafting URL copied!');
    } catch (e: any) { say('Export failed: ' + (e?.message || 'unknown')); }
  };

  const resetCraft = () => {
    batch(() => {
      setIngredients([null,null,null,null,null,null]);
      setCustomItemName('');
      setLoadedCraftId(null);
      setLoadedCraftName('');
    });
    setEngineResult(null);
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
          batch(() => {
            if (d.recipeType) setRecipeType(d.recipeType);
            if (d.attackSpeed) setAttackSpeed(d.attackSpeed);
            if (d.mat1Tier) setMat1Tier(d.mat1Tier);
            if (d.mat2Tier) setMat2Tier(d.mat2Tier);
            if (d.customName !== undefined) setCustomItemName(d.customName);
            if (Array.isArray(d.ingredientNames)) {
              const allIngs: any[] = Object.values(unwrap(globalState.ingredients));
              const restored = d.ingredientNames.map((n: string | null) => n ? (allIngs.find(i => (i.displayName || i.name) === n) || null) : null);
              while (restored.length < 6) restored.push(null);
              setIngredients(restored.slice(0, 6));
            }
            setLoadedCraftId(null); setLoadedCraftName('');
          });
          setIsImportOpen(false); say('Crafted item imported!');
          return;
        }
        say('Invalid crafting link.'); return;
      }

      const c = decodeCraftUrl(url, (globalState as any).wb_ingreds, (globalState as any).wb_recipes);
      if (!c) {
        if (looksLikeBuildHash(url)) { say('That is a gear build link - import it in Build Maker.'); return; }
        say('Invalid crafting link.'); return;
      }

      const allIngs: any[] = Object.values(unwrap(globalState.ingredients));
      const pool = [...allIngs, ...powderItems()];
      const restored = c.ingredientNames.map(n => n ? (pool.find(i => (i.displayName || i.name) === n) || null) : null);
      while (restored.length < 6) restored.push(null);
      const rt = c.recipeType || (c.slot === 'weapon' ? (c.weaponType || 'bow') : c.slot);
      batch(() => {
        setRecipeType(titleCase(rt));
        setAttackSpeed(c.attackSpeed || 'NORMAL');
        if (c.recipeLevel) setRecipeLevel(c.recipeLevel);
        if (c.matTiers) { setMat1Tier(c.matTiers[0] || 1); setMat2Tier(c.matTiers[1] || 1); }
        setIngredients(restored.slice(0, 6));
        setLoadedCraftId(null); setLoadedCraftName('');
      });
      setIsImportOpen(false);
      const missing = restored.filter(r => !r).length;
      say(missing > 0 ? `Imported - ${missing} ingredient(s) not in your database.` : 'Crafted item imported!');
    } catch (e: any) { say('Import failed: ' + (e?.message || 'unknown')); }
  };

  const modalItems = createMemo(() => {
    if (activeSlot() === null || !globalState.isLoaded) return [];
    const items = [...Object.values(globalState.ingredients), ...powderItems()];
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
    setRetrying(false);
    const recipe = selectedRecipe();
    if (!recipe) return;
    const hash = currentCraftHash();
    if (hash) setEngineResult(await computeCraft({ hash, recipeType: recipe.type, isWeapon: isWeaponType(), isConsumable: isConsumableType() }));
  };

  const engineChip = () => {
    const s = craftStatus();
    if (s === 'ready' && engineResult()) return { text: 'WynnCrafter parity', color: '#34d399', icon: 'ok' as const };
    if (s === 'loading' || retrying()) return { text: 'Crafter loading…', color: '#fbbf24', icon: 'spin' as const };
    if (s === 'unavailable') return { text: 'Built-in maths', color: '#fbbf24', icon: 'warn' as const };
    return { text: 'Built-in maths', color: '#94a3b8', icon: 'warn' as const };
  };

  return (
    <div class="h-full w-full animate-fade-in p-4 md:p-6 overflow-y-auto wynn-scrollbar relative font-sans text-[#dcdcdc]">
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
            <div class="flex justify-end gap-2 pt-4 border-t border-[#333]">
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
                      setActiveSlot(null); setModalSearch('');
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

      <div class="mb-4 flex justify-between items-center bg-[#1a1c1d] border border-[#2e3033] p-2 rounded-lg shadow-md flex-wrap gap-2">
        <div class="flex gap-2 flex-wrap">
          <button class="wb-btn px-4 py-2 text-xs font-bold flex items-center gap-1.5 text-emerald-400 border-emerald-900/50" onClick={openSaveModal} disabled={!craftedItem()}>
            <Save size={14} /> {loadedCraftId() ? 'Save / Update' : 'Save to Profile'}
          </button>
          <button class="wb-btn px-4 py-2 text-xs font-bold flex items-center gap-1.5 text-cyan-400 border-cyan-900/50" onClick={handleExportWb}><Download size={14} /> Export URL</button>
          <button class="wb-btn px-4 py-2 text-xs font-bold flex items-center gap-1.5 text-indigo-400 border-indigo-900/50" onClick={() => { setImportText(''); setIsImportOpen(true); }}><Upload size={14} /> Import URL</button>
          <button class="wb-btn px-4 py-2 text-xs font-bold flex items-center gap-1.5 text-rose-400 border-rose-900/50" onClick={resetCraft}><RotateCcw size={14} /> Reset</button>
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
        <div class="mb-4 flex flex-wrap items-center justify-between gap-3 bg-amber-500/10 border border-amber-500/30 rounded-lg px-4 py-2.5">
          <span class="flex items-center gap-2 text-xs font-bold text-amber-300">
            <Hammer size={14} /> Editing saved craft: <span class="text-white">{loadedCraftName()}</span>
          </span>
          <button
            onClick={() => { setLoadedCraftId(null); setLoadedCraftName(''); say('Detached - saving will create a new craft.'); }}
            class="flex items-center gap-1.5 px-3 py-1.5 rounded border border-[#444] bg-[#111] text-[10px] font-bold text-slate-300 hover:text-white hover:border-[#666] transition-colors">
            <Unlink size={12} /> Detach as new
          </button>
        </div>
      </Show>

      <Show when={craftNote()}>
        <div class="mb-4 bg-amber-900/20 border border-amber-500/30 rounded-lg p-2.5 text-amber-300 text-xs font-semibold flex items-center gap-2">
          <Zap size={13} /> {craftNote()}
        </div>
      </Show>

      <div class="max-w-6xl mx-auto flex flex-col xl:flex-row gap-6 pb-20">
        <div class="flex-1 flex flex-col gap-4 min-w-0">
          <div class="flex flex-col sm:flex-row gap-4">
            <div class="wb-panel p-4 flex flex-col gap-3 w-full sm:w-auto">
              <div class="flex items-center justify-between gap-3 text-sm">
                <span class="text-slate-400 font-bold font-ascii">Name:</span>
                <input type="text" placeholder="Default Name" value={customItemName()} onInput={e => setCustomItemName(e.currentTarget.value)} class="wb-input flex-1 py-1 px-2 font-ascii text-xs" />
              </div>
              <div class="flex gap-4">
                <div class="w-16 h-16 shrink-0 bg-[#111] border border-[#333] rounded flex items-center justify-center">
                  <img src={getRecipeIcon(recipeType())} class="w-10 h-10 object-contain" style={{ 'image-rendering': 'pixelated' }} onError={e => e.currentTarget.src = '/wynncraft/Items/Frame/square.png'} />
                </div>
                <div class="flex flex-col gap-2 font-bold font-ascii flex-1 justify-center">
                  <div class="flex items-center justify-between gap-3 text-sm">
                    <span class="text-slate-400">Type:</span>
                    <select class="wb-input flex-1 py-1 px-2 text-right" value={recipeType()} onChange={e => {
                      const t = e.currentTarget.value;
                      batch(() => {
                        setRecipeType(t);
                        setIngredients([null,null,null,null,null,null]);
                        const arr = Object.values(globalState.recipes).filter((r: any) => r.type?.toLowerCase() === t.toLowerCase()).sort((a: any, b: any) => (a.level?.minimum || 0) - (b.level?.minimum || 0));
                        if (arr.length) {
                          const hi: any = arr[arr.length - 1];
                          setRecipeLevel(`${hi.level?.minimum}-${hi.level?.maximum}`);
                        }
                      });
                      setEngineResult(null);
                    }}>
                      <For each={CRAFTING_TYPES}>{t => <option value={t}>{t}</option>}</For>
                    </select>
                  </div>
                  <div class="flex items-center justify-between gap-3 text-sm">
                    <span class="text-slate-400">Lv:</span>
                    <select class="wb-input flex-1 py-1 px-2 text-right" value={recipeLevel()} onChange={e => {
                      const lv = e.currentTarget.value;
                      batch(() => {
                        setRecipeLevel(lv);
                        const rec = availableRecipes().find(x => `${x.level?.minimum}-${x.level?.maximum}` === lv);
                        const maxLvl = rec?.level?.maximum || 130;
                        setIngredients(prev => prev.map(ing => (ing && !ing.isPowder && (ing.requirements?.level || ing.level || 0) > maxLvl) ? null : ing));
                      });
                    }}>
                      <For each={availableRecipes()}>{r => <option value={`${r.level?.minimum}-${r.level?.maximum}`}>{r.level?.minimum}-{r.level?.maximum}</option>}</For>
                    </select>
                  </div>
                </div>
              </div>
            </div>
            <Show when={isWeaponType()}>
              <div class="wb-panel p-4 flex flex-col gap-2 w-full sm:w-auto flex-1">
                <span class="text-white font-bold font-ascii text-center text-sm">Attack Speed</span>
                <div class="flex items-center justify-center gap-2 mt-auto">
                  <For each={['SLOW','NORMAL','FAST']}>{s => (
                    <button class={`wb-btn px-3 py-1 font-ascii text-xs ${attackSpeed() === s ? 'active' : ''}`} onClick={() => setAttackSpeed(s)}>{s.charAt(0) + s.slice(1).toLowerCase()}</button>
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

          <div class="grid grid-cols-1 md:grid-cols-2 gap-6 mt-2">
            <For each={[0, 1]}>{col => (
              <div class="flex flex-col gap-3">
                <div class="flex items-center justify-between bg-[#181a1b] border border-[#2e3033] rounded px-4 py-2 font-ascii font-bold text-sm">
                  <div class="flex flex-col min-w-0 mr-2">
                    <span class="text-white">Mat {col + 1} Tier:</span>
                    <Show when={recipeMaterials()[col]}>
                      <span class="text-[10px] text-slate-400 truncate">
                        {recipeMaterials()[col].name} <span style={{ color: props.primaryColor }}>×{recipeMaterials()[col].amount}</span>
                      </span>
                    </Show>
                  </div>
                  <div class="flex gap-1">
                    <For each={[1, 2, 3]}>{t => (
                      <button class={`wb-btn px-2 py-0.5 ${(col === 0 ? mat1Tier() : mat2Tier()) === t ? 'active' : ''}`}
                        onClick={() => col === 0 ? setMat1Tier(t) : setMat2Tier(t)}>{t}★</button>
                    )}</For>
                  </div>
                </div>
                <For each={col === 0 ? [0, 2, 4] : [1, 3, 5]}>{i => (
                  <div class="wb-equip-slot relative group" onClick={() => setActiveSlot(i)}>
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
                      <button onClick={(e) => { e.stopPropagation(); const n = [...ingredients()]; n[i] = null; setIngredients(n); }}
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
              <div class="grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
                <For each={ingredients().filter(ing => ing)}>{ing => (
                  <div class="w-full flex justify-center"><WynncraftCard item={ing} isIngredient={true} /></div>
                )}</For>
              </div>
            </div>
          </Show>
        </div>

        <div class="w-full xl:w-[400px] shrink-0 flex flex-col gap-3 mt-6 xl:mt-0">
          <div class="flex items-center justify-between px-1">
            <span class="text-[11px] font-bold text-slate-400 uppercase tracking-widest">Crafted Result</span>
            <span class="text-[10px] font-bold" style={{ color: engineResult() && showEngine() ? '#34d399' : '#94a3b8' }}>
              {engineResult() && showEngine() ? 'Engine working' : 'Fallback Engine'}
            </span>
          </div>
          <Show when={craftedItem()} fallback={<div class="text-slate-500 font-ascii text-sm">Select a recipe type to start crafting.</div>}>
            <WynncraftCard item={craftedItem()!} />
          </Show>
        </div>
      </div>
    </div>
  );
}