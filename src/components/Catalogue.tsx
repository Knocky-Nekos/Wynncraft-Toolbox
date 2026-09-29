import { createSignal, createMemo, createEffect, on, For, Show } from 'solid-js';
import { unwrap } from 'solid-js/store';
import { Search, RotateCcw, File } from 'lucide-solid';
import { globalState } from '../store/itemStore';
import WynncraftCard from './WynncraftCard';

const PixelFontStyles = () => (
  <style>
    {`
@font-face {
  font-family: 'WynncraftFont';
  src: url('/wynncraft/Fonts/wynncraft.woff') format('woff');
  font-weight: normal;
  font-style: normal;
}
@font-face {
  font-family: 'FiveFont';
  src: url('/wynncraft/Fonts/five.woff') format('woff');
  font-weight: normal;
  font-style: normal;
}
.font-ascii, .font-common {
  font-family: 'WynncraftFont', 'Courier New', monospace;
}
.wynn-filter-panel {
  background-color: #d2c092;
  border: 3px solid #1a1a1a;
  color: #1a1a1a;
  border-radius: 4px;
  box-shadow: inset 0 0 20px rgba(0,0,0,0.1);
}
.wynn-filter-input {
  background-color: #c0af82;
  border: 2px solid #9e8f66;
  color: #1a1a1a;
}
.wynn-filter-input::placeholder {
  color: #6a6042;
}
.element-box {
  border-width: 2px;
  border-style: solid;
  border-radius: 4px;
  transition: all 0.15s cubic-bezier(0.44, 0.51, 0.53, 1.94);
  cursor: pointer;
  padding: 4px 8px;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  width: fit-content;
  text-transform: uppercase;
  font-size: 11px;
  font-weight: 900;
}
.theme-element-box {
  background-color: #b0a37b;
  border-color: #8f8462;
  color: #3d3624;
  opacity: 0.8;
}
.theme-element-box:hover {
  opacity: 1;
  transform: scaleX(1.02);
}
.valid-element-box {
  background-color: #4ade80;
  border-color: #166534;
  color: #ffffff;
  opacity: 1;
  box-shadow: 0 0 10px rgba(74, 222, 128, 0.4);
  transform: scaleX(1.02) scaleY(0.95);
}
/* WYNNCRAFT PAGINATION STYLES */
.wynn-pagination-container {
  background-color: #161311;
  padding: 12px 16px;
  border-radius: 4px;
  display: flex;
  align-items: center;
  gap: 16px;
  box-shadow: inset 0 0 10px rgba(0,0,0,0.8);
  border: 1px solid #2a2522;
}
.wynn-page-btn {
  background-color: #6d594b;
  color: #beada0;
  font-family: 'WynncraftFont', 'Courier New', monospace;
  font-weight: bold;
  font-size: 16px;
  height: 34px;
  min-width: 34px;
  padding: 0 8px;
  border-radius: 4px;
  border-bottom: 4px solid #3f3127;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: all 0.1s;
  user-select: none;
}
.wynn-page-btn:hover:not(:disabled) {
  background-color: #7d6757;
  color: #ffffff;
  transform: translateY(1px);
  border-bottom-width: 3px;
}
.wynn-page-btn:active:not(:disabled) {
  transform: translateY(4px);
  border-bottom-width: 0px;
}
.wynn-page-btn:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}
.wynn-page-btn.active {
  border: 2px solid #ffffff;
  color: #ffffff;
  background-color: #8a7561;
  border-bottom: 4px solid #4a3c30;
}
`}
  </style>
);

type FilterCategory = { id: string; label: string; dir: string; file?: string };

const RARITY_BLOCKS: { id: string; label: string; file?: string; img?: string }[] = [
  { id: 'normal', label: 'Normal', file: 'normal' },
  { id: 'unique', label: 'Unique', file: 'unique' },
  { id: 'rare', label: 'Rare', file: 'rare' },
  { id: 'legendary', label: 'Legendary', file: 'legendary' },
  { id: 'fabled', label: 'Fabled', file: 'fabled' },
  { id: 'mythic', label: 'Mythic', file: 'mythic' },
  { id: 'set', label: 'Set', file: 'set' },
  { id: 'crafted', label: 'Crafted', img: '/wynncraft/Items/Etc/Crafting.png' }
];

const ATTACK_SPEEDS = [
  { id: 'SUPER_SLOW', label: 'Super Slow', file: 'Super Slow' },
  { id: 'VERY_SLOW', label: 'Very Slow', file: 'Very Slow' },
  { id: 'SLOW', label: 'Slow', file: 'Slow' },
  { id: 'NORMAL', label: 'Normal', file: 'Normal' },
  { id: 'FAST', label: 'Fast', file: 'Fast' },
  { id: 'VERY_FAST', label: 'Very Fast', file: 'Very Fast' },
  { id: 'SUPER_FAST', label: 'Super Fast', file: 'Super Fast' }
];

const CRAFTING_SKILLS = [
  "alchemism", "armouring", "cooking", "jeweling",
  "scribing", "tailoring", "weaponsmithing", "woodworking"
];

const ELEMENTS = ['neutral', 'earth', 'thunder', 'water', 'fire', 'air'];
const REQS = ['strength', 'dexterity', 'intelligence', 'defence', 'agility'];

const UI_TYPES_ITEM: FilterCategory[] = [
  { id: 'bow', label: 'Bow', dir: 'Weapon type' },
  { id: 'spear', label: 'Spear', dir: 'Weapon type' },
  { id: 'wand', label: 'Wand', dir: 'Weapon type' },
  { id: 'dagger', label: 'Dagger', dir: 'Weapon type' },
  { id: 'relik', label: 'Relik', dir: 'Weapon type' },
  { id: 'helmet', label: 'Helmet', dir: 'Armour Type' },
  { id: 'chestplate', label: 'Chestplate', dir: 'Armour Type' },
  { id: 'leggings', label: 'Leggings', dir: 'Armour Type' },
  { id: 'boots', label: 'Boots', dir: 'Armour Type' },
  { id: 'ring', label: 'Ring', dir: 'Acessory Type' },
  { id: 'bracelet', label: 'Bracelet', dir: 'Acessory Type' },
  { id: 'necklace', label: 'Necklace', dir: 'Acessory Type' }
];

const UI_TYPES_TOME: FilterCategory[] = [
  { id: 'weaponTome', label: 'Weapon Tome', dir: 'Tome Type' },
  { id: 'armourTome', label: 'Armour Tome', dir: 'Tome Type' },
  { id: 'guildTome', label: 'Guild Tome', dir: 'Tome Type' },
  { id: 'expertiseTome', label: 'Expertise Tome', dir: 'Tome Type' },
  { id: 'mysticismTome', label: 'Mysticism Tome', dir: 'Tome Type' },
  { id: 'marathonTome', label: 'Marathon Tome', dir: 'Tome Type' },
  { id: 'lootrunTome', label: 'Lootrun Tome', dir: 'Tome Type' }
];

export const getStatSuffix = (key: string): string => {
  const pctIds = new Set([
    'spellDamage', 'mainAttackDamage', 'damage', 'elementalDamage',
    'earthDamage', 'thunderDamage', 'waterDamage', 'fireDamage', 'airDamage',
    'elementalSpellDamage', 'elementalMainAttackDamage',
    'elementalDefence', 'earthDefence', 'thunderDefence', 'waterDefence', 'fireDefence', 'airDefence',
    'earthDefense', 'thunderDefense', 'waterDefense', 'fireDefense', 'airDefense',
    '1stSpellCost', '2ndSpellCost', '3rdSpellCost', '4thSpellCost',
    'combatExperience', 'lootBonus', 'lootQuality', 'stealing',
    'walkSpeed', 'sprint', 'sprintRegen',
    'healthRegen', 'exploding', 'reflection', 'thorns', 'healingEfficiency',
    'sdPct', 'mdPct', 'damPct', 'rDamPct', 'eDamPct', 'tDamPct', 'wDamPct', 'fDamPct', 'aDamPct',
    'rSdPct', 'rMdPct', 'rDefPct', 'eDefPct', 'tDefPct', 'wDefPct', 'fDefPct', 'aDefPct',
    'spPct1', 'spPct2', 'spPct3', 'spPct4',
    'xpb', 'lb', 'lq', 'eSteal', 'hprPct', 'expd', 'ref', 'healPct',
    'weakenEnemy', 'slowEnemy'
  ]);
  if (pctIds.has(key)) return '%';
  const per3sIds = new Set(['lifeSteal', 'manaSteal', 'poison', 'ls', 'ms']);
  if (per3sIds.has(key)) return '/3s';
  const per5sIds = new Set(['manaRegen', 'mr']);
  if (per5sIds.has(key)) return '/5s';
  return '';
};

const formatIdName = (key: string) => {
  if (!key) return '';
  if (['left', 'right', 'above', 'under', 'touching', 'notTouching'].includes(key)) {
    let cleaned = key.replace(/([A-Z])/g, ' $1').trim();
    return 'Effectiveness ' + cleaned.charAt(0).toUpperCase() + cleaned.slice(1).toLowerCase();
  }
  let cleaned = String(key).replace(/_/g, ' ');
  cleaned = cleaned.replace(/([a-z])([A-Z])/g, '$1 $2');
  cleaned = cleaned.replace(/([rR]aw)([0-9])/g, '$1 $2');
  return cleaned.split(' ').map(w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()).join(' ');
};

const getElems = (item: any) => {
  const arr: string[] = [];
  const b = item.base || {};
  const checkDmg = (val: any) => val && ((val.min !== undefined && val.min !== 0) || (val.max !== undefined && val.max !== 0) || (typeof val === 'number' && val !== 0));
  const checkDef = (val: any) => val && Number(val) !== 0;
  if (checkDmg(b.baseDamage) || checkDmg(item.damage)) arr.push('neutral');
  if (checkDmg(b.baseEarthDamage) || checkDmg(item.earthDamage) || checkDef(b.baseEarthDefence) || checkDef(item.earthDefence)) arr.push('earth');
  if (checkDmg(b.baseThunderDamage) || checkDmg(item.thunderDamage) || checkDef(b.baseThunderDefence) || checkDef(item.thunderDefence)) arr.push('thunder');
  if (checkDmg(b.baseWaterDamage) || checkDmg(item.waterDamage) || checkDef(b.baseWaterDefence) || checkDef(item.waterDefence)) arr.push('water');
  if (checkDmg(b.baseFireDamage) || checkDmg(item.fireDamage) || checkDef(b.baseFireDefence) || checkDef(item.fireDefence)) arr.push('fire');
  if (checkDmg(b.baseAirDamage) || checkDmg(item.airDamage) || checkDef(b.baseAirDefence) || checkDef(item.airDefence)) arr.push('air');
  if (item.elements && Array.isArray(item.elements)) {
    item.elements.forEach((e: string) => {
      const lower = e.toLowerCase();
      if (!arr.includes(lower)) arr.push(lower);
    });
  }
  return arr;
};

// Hoisted state signals
const [subTab, setSubTab] = createSignal<'items' | 'tomes' | 'ingredients'>('items');
const [searchInput, setSearchInput] = createSignal('');
const [searchQuery, setSearchQuery] = createSignal('');
const [selectedRarities, setSelectedRarities] = createSignal<string[]>([]);
const [selectedTypes, setSelectedTypes] = createSignal<string[]>([]);
const [selectedSpeeds, setSelectedSpeeds] = createSignal<string[]>([]);
const [selectedSkills, setSelectedSkills] = createSignal<string[]>([]);
const [selectedSet, setSelectedSet] = createSignal<string>('');
const [selectedIds, setSelectedIds] = createSignal<{ id: string, min: string, max: string }[]>([]);
const [selectedElements, setSelectedElements] = createSignal<string[]>([]);
const [selectedReqs, setSelectedReqs] = createSignal<string[]>([]);
const [selectedPowders, setSelectedPowders] = createSignal<string>('');
const [minLevel, setMinLevel] = createSignal<string>('');
const [maxLevel, setMaxLevel] = createSignal<string>('');
const [minDps, setMinDps] = createSignal<string>('');
const [maxDps, setMaxDps] = createSignal<string>('');
const [currentPage, setCurrentPage] = createSignal(1);

export default function Catalogue(props: { primaryColor: string, currentPlayer?: any }) {
  const ITEMS_PER_PAGE = 30;

  let searchTimer: any;
  const handleSearchInput = (val: string) => {
    setSearchInput(val);
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => {
      setSearchQuery(val);
      setCurrentPage(1);
    }, 150);
  };

  // User-made crafted items saved in the active profile
  const craftedItemsList = createMemo(() => {
    const builds = props.currentPlayer?.builds || [];
    return builds
      .filter((b: any) => b.mainCategory === 'Crafted Items' && b.build)
      .map((b: any) => b.build);
  });

  const currentAvailableTypes = createMemo(() => {
    if (subTab() === 'items') return UI_TYPES_ITEM;
    if (subTab() === 'tomes') return UI_TYPES_TOME;
    return [];
  });

  const availableSets = createMemo(() => {
    const setsDb = unwrap(globalState.sets);
    if (!setsDb || typeof setsDb !== 'object') return [];
    return Object.keys(setsDb).sort();
  });

  const rawItemsList = createMemo(() => {
    if (!globalState.isLoaded) return [];
    if (subTab() === 'ingredients') {
      const rawData = unwrap(globalState.ingredients);
      return Array.isArray(rawData) ? rawData : Object.values(rawData);
    }
    const rawData = unwrap(globalState.items);
    const base: any[] = Array.isArray(rawData) ? rawData : Object.values(rawData);
    // Inject saved crafted items ONLY while the Crafted rarity filter is active
    if (subTab() === 'items' && selectedRarities().includes('crafted')) {
      return [...base, ...craftedItemsList()];
    }
    return base;
  });

  const availableIds = createMemo(() => {
    const items = rawItemsList();
    const idSet = new Set<string>();
    items.forEach((item: any) => {
      if (item.identifications) {
        Object.keys(item.identifications).forEach(k => idSet.add(k));
      }
      if (subTab() === 'ingredients') {
        if (item.ingredientPositionModifiers) Object.keys(item.ingredientPositionModifiers).forEach(k => idSet.add(k));
        if (item.consumableOnlyIDs) Object.keys(item.consumableOnlyIDs).forEach(k => idSet.add(k));
        if (item.itemOnlyIDs) Object.keys(item.itemOnlyIDs).forEach(k => idSet.add(k));
      }
    });
    return Array.from(idSet).sort((a, b) => formatIdName(a).localeCompare(formatIdName(b)));
  });

  const isWeaponFilterActive = createMemo(() => {
    if (subTab() !== 'items') return false;
    if (selectedTypes().length === 0) return true;
    return selectedTypes().some(t => ['bow', 'spear', 'wand', 'dagger', 'relik'].includes(t));
  });

  createEffect(() => {
    if (!isWeaponFilterActive()) {
      setMinDps('');
      setMaxDps('');
      setSelectedSpeeds([]);
    }
  });

  // Reset ALL filters when switching catalogue sub-tabs only
  createEffect(on(subTab, () => {
    setSearchInput('');
    setSearchQuery('');
    setSelectedRarities([]);
    setSelectedTypes([]);
    setSelectedSpeeds([]);
    setSelectedSkills([]);
    setSelectedSet('');
    setSelectedIds([]);
    setSelectedElements([]);
    setSelectedReqs([]);
    setSelectedPowders('');
    setMinLevel('');
    setMaxLevel('');
    setMinDps('');
    setMaxDps('');
    setCurrentPage(1);
  }, { defer: true }));

  createEffect(on(
    [searchQuery, selectedRarities, selectedTypes, selectedSpeeds, selectedSkills, selectedSet, selectedIds, selectedElements, selectedReqs, selectedPowders, minLevel, maxLevel, minDps, maxDps, subTab],
    () => { setCurrentPage(1); },
    { defer: true }
  ));

  const resetFilters = () => {
    setSearchInput('');
    setSearchQuery('');
    setSelectedRarities([]);
    setSelectedTypes([]);
    setSelectedSpeeds([]);
    setSelectedSkills([]);
    setSelectedSet('');
    setSelectedIds([]);
    setSelectedElements([]);
    setSelectedReqs([]);
    setSelectedPowders('');
    setMinLevel('');
    setMaxLevel('');
    setMinDps('');
    setMaxDps('');
    setCurrentPage(1);
  };

  const toggleTypeFilter = (typeId: string) => {
    if (selectedTypes().includes(typeId)) setSelectedTypes(selectedTypes().filter(t => t !== typeId));
    else setSelectedTypes([...selectedTypes(), typeId]);
  };

  const toggleRarityFilter = (rarityId: string) => {
    if (selectedRarities().includes(rarityId)) {
      setSelectedRarities(selectedRarities().filter(r => r !== rarityId));
      if (rarityId === 'set') setSelectedSet('');
    } else {
      setSelectedRarities([...selectedRarities(), rarityId]);
    }
  };

  const updateIdFilter = (id: string, field: 'min' | 'max', val: string) => {
    setSelectedIds(selectedIds().map(i => i.id === id ? { ...i, [field]: val } : i));
  };

  const removeIdFilter = (id: string) => {
    setSelectedIds(selectedIds().filter(i => i.id !== id));
  };

  const getIngredientTier = (item: any): number => {
    if (typeof item.tier === 'number') return item.tier;
    if (typeof item.tier === 'string') {
      if (item.tier.includes('3')) return 3;
      if (item.tier.includes('2')) return 2;
      if (item.tier.includes('1')) return 1;
      if (item.tier.includes('0')) return 0;
    }
    return 0;
  };

  const getFilterDps = (item: any) => {
    if (item.averageDps) return Number(item.averageDps);
    if (item.dps) return Number(item.dps);
    const dmg = item.base?.baseDamage || item.base?.damage || item.damage;
    if (dmg) {
      if (typeof dmg === 'object' && dmg !== null) {
        const min = dmg.min || 0;
        const max = dmg.max || 0;
        return (min + max) / 2;
      }
      return Number(dmg) || 0;
    }
    return 0;
  };

  // High Performance Single-Pass Filter Memo
  const allFilteredItems = createMemo(() => {
    const items = rawItemsList();
    if (items.length === 0) return [];
    const query = searchQuery().trim().toLowerCase();
    const minLvl = parseInt(minLevel()) || 0;
    const maxLvl = parseInt(maxLevel()) || 150;
    const reqIds = selectedIds();
    const isIngredients = subTab() === 'ingredients';
    const rarities = selectedRarities();
    const types = selectedTypes();
    const speeds = selectedSpeeds();
    const elems = selectedElements();
    const sReqs = selectedReqs();
    const pows = selectedPowders();
    const specificSet = selectedSet();
    const weaponFilterActive = isWeaponFilterActive();
    const minDpsVal = minDps() !== '' ? parseFloat(minDps()) : null;
    const maxDpsVal = maxDps() !== '' ? parseFloat(maxDps()) : null;
    const results: any[] = [];

    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      if (!item) continue;
      const isIng = item.type === 'ingredient' || item.type === 'Ingredient';

      // INGREDIENT TAB
      if (isIngredients) {
        if (!isIng) continue;
        const itemName = (item.displayName || item.name || item.internalName || '').toLowerCase();
        if (query && !itemName.includes(query)) continue;
        const level = item.requirements?.level || item.level || 0;
        if (level < minLvl || level > maxLvl) continue;
        if (types.length > 0) {
          const tierStr = getIngredientTier(item).toString();
          if (!types.includes(tierStr)) continue;
        }
        if (selectedSkills().length > 0) {
          const itemSkills = Array.isArray(item.requirements?.skills) ? item.requirements.skills : (Array.isArray(item.skills) ? item.skills : []);
          const hasSkill = selectedSkills().some(sk => itemSkills.some((s: string) => s.toLowerCase() === sk.toLowerCase()));
          if (!hasSkill) continue;
        }
        if (reqIds.length > 0) {
          let matchesIds = true;
          for (let j = 0; j < reqIds.length; j++) {
            const req = reqIds[j];
            const valObj = item.identifications?.[req.id] ?? item.ingredientPositionModifiers?.[req.id] ?? item.consumableOnlyIDs?.[req.id] ?? item.itemOnlyIDs?.[req.id];
            if (valObj === undefined) { matchesIds = false; break; }
            let itemVal = typeof valObj === 'object' && valObj !== null ? (valObj.max ?? valObj.raw ?? 0) : (Number(valObj) || 0);
            if (req.id === 'durabilityModifier') itemVal /= 1000;
            if (req.min === '' && req.max === '') {
              if (itemVal === 0) { matchesIds = false; break; }
            } else {
              const minV = req.min === '' ? -Infinity : Number(req.min);
              const maxV = req.max === '' ? Infinity : Number(req.max);
              if (itemVal < minV || itemVal > maxV) { matchesIds = false; break; }
            }
          }
          if (!matchesIds) continue;
        }
        results.push(item);
        continue;
      }

      // GEAR TAB
      if (isIng) continue;
      const rawType = String(item.type || '').toLowerCase().replace(/_/g, '');
      const rawSubType = String(item.subType || '').toLowerCase().replace(/_/g, '');
      const itemRarity = (item.sets || item.set) ? 'set' : String(item.rarity || item.tier || 'normal').toLowerCase();
      const isWeapon = ['weapon', 'bow', 'spear', 'wand', 'dagger', 'relik'].includes(rawType) || ['bow', 'spear', 'wand', 'dagger', 'relik'].includes(rawSubType);
      if (subTab() === 'items') {
        // crafted consumables (potion/scroll/food) are allowed through when they are user-crafted
        const isCraftedConsumable = itemRarity === 'crafted' && ['potion', 'scroll', 'food'].includes(rawSubType);
        const isValid = isWeapon || ['armour', 'armor', 'accessory', 'helmet', 'chestplate', 'leggings', 'boots', 'ring', 'bracelet', 'necklace'].includes(rawType) || ['helmet', 'chestplate', 'leggings', 'boots', 'ring', 'bracelet', 'necklace'].includes(rawSubType) || isCraftedConsumable;
        if (!isValid) continue;
      } else if (subTab() === 'tomes') {
        const isValid = ['tome', 'weapontome', 'armourtome', 'armortome', 'guildtome', 'expertisetome', 'mysticismtome', 'marathontome', 'lootruntome'].includes(rawType) || ['weapontome', 'armourtome', 'armortome', 'guildtome', 'expertisetome', 'mysticismtome', 'marathontome', 'lootruntome'].includes(rawSubType);
        if (!isValid) continue;
      }

      const itemName = (item.displayName || item.name || item.internalName || '').toLowerCase();
      if (query && !itemName.includes(query)) continue;
      const level = item.requirements?.level || 0;
      if (level < minLvl || level > maxLvl) continue;
      if (types.length > 0) {
        const matchesType = types.some(t => rawType === t.toLowerCase().replace(/_/g, '') || rawSubType === t.toLowerCase().replace(/_/g, ''));
        if (!matchesType) continue;
      }
      if (rarities.length > 0 && !rarities.includes(itemRarity)) continue;
      if (specificSet) {
        const sets = item.sets || (item.set ? [item.set] : []);
        if (!sets.includes(specificSet)) continue;
      }
      if (isWeapon && speeds.length > 0) {
        let s = String(item.base?.baseAttackSpeed || item.attackSpeed || item.baseAttackSpeed || '').toUpperCase().replace(/_/g, '').replace(/ /g, '');
        if (s === 'SUPERSLOW') s = 'SUPER_SLOW';
        else if (s === 'VERYSLOW') s = 'VERY_SLOW';
        else if (s === 'VERYFAST') s = 'VERY_FAST';
        else if (s === 'SUPERFAST') s = 'SUPER_FAST';
        if (!speeds.includes(s)) continue;
      }
      if (weaponFilterActive && (minDpsVal !== null || maxDpsVal !== null)) {
        const itemDps = getFilterDps(item);
        if (minDpsVal !== null && itemDps < minDpsVal) continue;
        if (maxDpsVal !== null && itemDps > maxDpsVal) continue;
      }
      if (elems.length > 0) {
        const itemElems = getElems(item);
        if (itemElems.length !== elems.length) continue;
        let elemMatch = true;
        for (let k = 0; k < elems.length; k++) {
          if (!itemElems.includes(elems[k])) { elemMatch = false; break; }
        }
        if (!elemMatch) continue;
      }
      if (sReqs.length > 0) {
        const itemReqs = item.requirements || {};
        let reqCount = 0;
        let reqMatch = true;
        if ((itemReqs.strength || 0) > 0) { reqCount++; if (!sReqs.includes('strength')) reqMatch = false; }
        if ((itemReqs.dexterity || 0) > 0) { reqCount++; if (!sReqs.includes('dexterity')) reqMatch = false; }
        if ((itemReqs.intelligence || 0) > 0) { reqCount++; if (!sReqs.includes('intelligence')) reqMatch = false; }
        if ((itemReqs.defense || itemReqs.defence || 0) > 0) { reqCount++; if (!sReqs.includes('defence')) reqMatch = false; }
        if ((itemReqs.agility || 0) > 0) { reqCount++; if (!sReqs.includes('agility')) reqMatch = false; }
        if (!reqMatch || reqCount !== sReqs.length) continue;
      }
      if (pows !== '') {
        const itemPows = item.powderSlots || 0;
        if (pows === '6+') {
          if (itemPows < 6) continue;
        } else if (itemPows !== parseInt(pows)) {
          continue;
        }
      }
      if (reqIds.length > 0) {
        if (!item.identifications) continue;
        let matchesIds = true;
        for (let j = 0; j < reqIds.length; j++) {
          const req = reqIds[j];
          const valObj = item.identifications[req.id];
          if (valObj === undefined) { matchesIds = false; break; }
          const itemVal = typeof valObj === 'object' && valObj !== null ? (valObj.max ?? valObj.raw ?? 0) : (Number(valObj) || 0);
          if (req.min === '' && req.max === '') {
            if (itemVal === 0) { matchesIds = false; break; }
          } else {
            const minV = req.min === '' ? -Infinity : Number(req.min);
            const maxV = req.max === '' ? Infinity : Number(req.max);
            if (itemVal < minV || itemVal > maxV) { matchesIds = false; break; }
          }
        }
        if (!matchesIds) continue;
      }
      results.push(item);
    }
    results.sort((a: any, b: any) => (b.requirements?.level || 0) - (a.requirements?.level || 0));
    return results;
  });

  const paginatedItems = createMemo(() => {
    const startIndex = (currentPage() - 1) * ITEMS_PER_PAGE;
    return allFilteredItems().slice(startIndex, startIndex + ITEMS_PER_PAGE);
  });

  const totalPages = createMemo(() => Math.max(1, Math.ceil(allFilteredItems().length / ITEMS_PER_PAGE)));

  const renderPagination = () => {
    const tot = totalPages();
    if (tot <= 1) return null;
    const cur = currentPage();
    const maxVisible = 15;
    let start = Math.max(1, cur - Math.floor(maxVisible / 2));
    let end = Math.min(tot, start + maxVisible - 1);
    if (end - start + 1 < maxVisible) {
      start = Math.max(1, end - maxVisible + 1);
    }
    const pages = [];
    for (let i = start; i <= end; i++) pages.push(i);
    return (
      <div class="wynn-pagination-container mt-2 mb-6 mx-auto w-fit max-w-full">
        <div class="flex items-center gap-2 text-white font-black text-xs uppercase tracking-widest shrink-0 font-ascii border-r border-[#333] pr-4">
          <File size={16} class="text-white" />
          <span>Page <span class="text-[#ffdf71]">{cur}</span> / {tot}</span>
        </div>
        <div class="flex items-center gap-[4px] shrink-0 font-ascii">
          <button onClick={() => { setCurrentPage(1); document.querySelector('main')?.scrollTo({ top: 0 }); }} disabled={cur === 1} class="wynn-page-btn" title="First Page">«</button>
          <button onClick={() => { setCurrentPage(prev => Math.max(1, prev - 1)); document.querySelector('main')?.scrollTo({ top: 0 }); }} disabled={cur === 1} class="wynn-page-btn" title="Previous Page">‹</button>
          <For each={pages}>{p => (
            <button onClick={() => { setCurrentPage(p); document.querySelector('main')?.scrollTo({ top: 0 }); }} class={`wynn-page-btn ${cur === p ? 'active' : ''}`}>{p}</button>
          )}</For>
          <button onClick={() => { setCurrentPage(prev => Math.min(tot, prev + 1)); document.querySelector('main')?.scrollTo({ top: 0 }); }} disabled={cur === tot} class="wynn-page-btn" title="Next Page">›</button>
          <button onClick={() => { setCurrentPage(tot); document.querySelector('main')?.scrollTo({ top: 0 }); }} disabled={cur === tot} class="wynn-page-btn" title="Last Page">»</button>
        </div>
      </div>
    );
  };

  return (
    <div class="h-full flex flex-col space-y-4 animate-fade-in pb-12">
      <PixelFontStyles />

      {/* BACKGROUND PRELOADER */}
      <div class="hidden" aria-hidden="true">
        {['unique', 'rare', 'legendary', 'fabled', 'mythic', 'ingredient'].map(b => <img src={`/wynncraft/Items/Border/${b}.webp`} />)}
        <img src="/wynncraft/Items/Frame/diamond_6.png" />
        <img src="/wynncraft/Items/Frame/shield_6.png" />
        <img src="/wynncraft/Items/Frame/sticker_6.png" />
        <img src="/wynncraft/Items/Frame/square_6.png" />
        <img src="/wynncraft/Items/Frame/square.png" />
        <img src="/wynncraft/Items/line.webp" />
        <img src="/wynncraft/Items/major.webp" />
        <img src="/wynncraft/Items/untradable.png" />
        <img src="/wynncraft/Items/Ingredient/effectiveness.webp" />
        {['neutral', 'earth', 'thunder', 'water', 'fire', 'air'].map(e => <img src={`/wynncraft/Items/Element/${e}.png`} />)}
        {['bow', 'dagger', 'relik', 'spear', 'wand'].map(w => <img src={`/wynncraft/Items/Weapons/${w}.png`} />)}
        {['boots', 'chestplate', 'helmet', 'leggings'].map(a => <img src={`/wynncraft/Items/Armours/${a}.png`} />)}
        {['bracelet', 'necklace', 'ring'].map(a => <img src={`/wynncraft/Items/Accessories/${a}.png`} />)}
        <img src="/wynncraft/Items/Tomes/tome.png" />
        <img src="/wynncraft/Items/Charms/charm.png" />
        <img src="/wynncraft/Items/Ingredient/ingredient.png" />
        <img src="/wynncraft/Items/Etc/Crafting.png" />
        {['disabled', 'unique', 'rare', 'legendary', 'fabled', 'mythic'].map(r => <img src={`/wynncraft/Items/Req/${r}.webp`} />)}
        {['strength', 'dexterity', 'intelligence', 'defence', 'agility'].map(s => (
          <>
            <img src={`/wynncraft/Items/Req/${s}.png`} />
            <img src={`/wynncraft/Items/Req/${s}_off.png`} />
          </>
        ))}
      </div>

      {/* SUB-TABS */}
      <div class="flex flex-wrap gap-2 border-b border-slate-700/50 pb-2">
        <button onClick={() => setSubTab('items')} style={subTab() === 'items' ? { color: props.primaryColor, "border-bottom": `2px solid ${props.primaryColor}` } : {}} class={`px-4 py-2 font-bold transition-all ${subTab() === 'items' ? '' : 'text-slate-500 hover:text-slate-300'}`}>Items</button>
        <button onClick={() => setSubTab('tomes')} style={subTab() === 'tomes' ? { color: props.primaryColor, "border-bottom": `2px solid ${props.primaryColor}` } : {}} class={`px-4 py-2 font-bold transition-all ${subTab() === 'tomes' ? '' : 'text-slate-500 hover:text-slate-300'}`}>Tomes</button>
        <button onClick={() => setSubTab('ingredients')} style={subTab() === 'ingredients' ? { color: props.primaryColor, "border-bottom": `2px solid ${props.primaryColor}` } : {}} class={`px-4 py-2 font-bold transition-all ${subTab() === 'ingredients' ? '' : 'text-slate-500 hover:text-slate-300'}`}>Ingredients</button>
      </div>

      {/* TOP FILTER PANEL */}
      <div class="w-full wynn-filter-panel p-4 space-y-4">
        <h2 class="font-black text-base tracking-wide border-b-2 border-[#1a1a1a]/20 pb-2">SEARCH FILTERS</h2>
        <div class="flex flex-col md:flex-row gap-4">
          <div class="flex-1 flex flex-col gap-1.5">
            <label class="text-xs font-black">NAME:</label>
            <div class="relative">
              <Search size={16} class="absolute left-3 top-1/2 -translate-y-1/2 text-[#1a1a1a]/60" />
              <input type="text" placeholder={subTab() === 'ingredients' ? "Ingredient name..." : "Item name..."} value={searchInput()} onInput={(e) => handleSearchInput(e.currentTarget.value)} class="wynn-filter-input w-full rounded py-1.5 pl-9 pr-3 text-xs font-bold focus:outline-none focus:ring-2 focus:ring-[#1a1a1a]/30" />
            </div>
          </div>
          <Show when={subTab() !== 'tomes'}>
            <div class="w-full md:w-auto flex flex-col gap-1.5">
              <label class="text-xs font-black">{subTab() === 'ingredients' ? "CRAFTING LV:" : "COMBAT LV:"}</label>
              <div class="flex items-center gap-2">
                <input type="number" placeholder="- ∞" value={minLevel()} onInput={e => setMinLevel(e.currentTarget.value)} class="wynn-filter-input w-20 rounded py-1.5 px-2 text-xs font-bold text-center focus:outline-none" />
                <span class="font-black text-xs">to</span>
                <input type="number" placeholder="∞" value={maxLevel()} onInput={e => setMaxLevel(e.currentTarget.value)} class="wynn-filter-input w-20 rounded py-1.5 px-2 text-xs font-bold text-center focus:outline-none" />
              </div>
            </div>
          </Show>
          <Show when={isWeaponFilterActive()}>
            <div class="w-full md:w-auto flex flex-col gap-1.5">
              <label class="text-xs font-black">DPS RANGE:</label>
              <div class="flex items-center gap-2">
                <input type="number" placeholder="- ∞" value={minDps()} onInput={e => setMinDps(e.currentTarget.value)} class="wynn-filter-input w-20 rounded py-1.5 px-2 text-xs font-bold text-center focus:outline-none" />
                <span class="font-black text-xs">to</span>
                <input type="number" placeholder="∞" value={maxDps()} onInput={e => setMaxDps(e.currentTarget.value)} class="wynn-filter-input w-20 rounded py-1.5 px-2 text-xs font-bold text-center focus:outline-none" />
              </div>
            </div>
          </Show>
        </div>

        <Show when={subTab() === 'ingredients'}>
          <div class="flex flex-col gap-1.5 pt-2 border-t border-[#1a1a1a]/10 mt-2">
            <label class="text-xs font-black">CRAFTING SKILLS:</label>
            <div class="flex flex-wrap gap-1.5 items-center">
              <For each={CRAFTING_SKILLS}>
                {(skill) => (
                  <div
                    onClick={() => {
                      if (selectedSkills().includes(skill)) setSelectedSkills(selectedSkills().filter(s => s !== skill));
                      else setSelectedSkills([...selectedSkills(), skill]);
                    }}
                    class={`element-box ${selectedSkills().includes(skill) ? 'valid-element-box' : 'theme-element-box'}`}
                  >
                    <div class="w-[16px] h-[16px] flex items-center justify-center shrink-0">
                      <img src={`/wynncraft/Items/Ingredient/${skill}.png`} class="w-full h-full object-contain" onError={(e) => e.currentTarget.style.display = 'none'} />
                    </div>
                    <span>{skill}</span>
                  </div>
                )}
              </For>
            </div>
          </div>
          <div class="flex flex-col gap-1.5 pt-2 border-t border-[#1a1a1a]/10 mt-2">
            <label class="text-xs font-black">INGREDIENT TIER:</label>
            <div class="flex flex-wrap gap-1.5">
              <For each={[0, 1, 2, 3]}>
                {(tier) => (
                  <div
                    onClick={() => toggleTypeFilter(tier.toString())}
                    class={`element-box ${selectedTypes().includes(tier.toString()) ? 'valid-element-box' : 'theme-element-box'}`}
                  >
                    <span class="font-black text-lg" style={{ color: selectedTypes().includes(tier.toString()) ? '#fff' : '#1a1a1a' }}>
                      {tier === 0 ? "☆" : "★".repeat(tier)}
                    </span>
                    <span>Tier {tier}</span>
                  </div>
                )}
              </For>
            </div>
          </div>
        </Show>

        <Show when={subTab() !== 'ingredients'}>
          <div class="flex flex-col gap-1.5 pt-2 border-t border-[#1a1a1a]/10 mt-2">
            <label class="text-xs font-black">ITEM TYPE:</label>
            <div class="flex flex-wrap gap-1.5 items-center">
              <For each={currentAvailableTypes()}>
                {(typeObj) => (
                  <div
                    onClick={() => toggleTypeFilter(typeObj.id)}
                    class={`element-box ${selectedTypes().includes(typeObj.id) ? 'valid-element-box' : 'theme-element-box'}`}
                  >
                    <div class="w-[16px] h-[16px] flex items-center justify-center shrink-0">
                      <img src={`/wynncraft/Filter/${typeObj.dir}/${typeObj.file || (typeObj.id === 'helmet' ? 'Helmet' : typeObj.id === 'chestplate' ? 'Chestplate' : typeObj.id === 'leggings' ? 'Leggings' : typeObj.id === 'boots' ? 'Boots' : typeObj.id === 'ring' ? 'Ring' : typeObj.id === 'bracelet' ? 'Bracelet' : typeObj.id === 'necklace' ? 'Necklace' : typeObj.id)}.webp`} class="w-full h-full object-contain" onError={(e) => e.currentTarget.style.display = 'none'} />
                    </div>
                    <span>{typeObj.label}</span>
                  </div>
                )}
              </For>
            </div>
          </div>

          <Show when={subTab() !== 'tomes'}>
            <div class="flex flex-col xl:flex-row gap-4 pt-2 border-t border-[#1a1a1a]/10 mt-2">
              <div class="flex-1 flex flex-col gap-1.5">
                <label class="text-xs font-black">RARITY:</label>
                <div class="flex flex-wrap gap-1.5 items-center">
                  <For each={RARITY_BLOCKS}>
                    {(rarity) => (
                      <div
                        onClick={() => toggleRarityFilter(rarity.id)}
                        class={`element-box ${selectedRarities().includes(rarity.id) ? 'valid-element-box' : 'theme-element-box'}`}
                      >
                        <div class="w-[16px] h-[16px] flex items-center justify-center shrink-0">
                          <img src={rarity.img || `/wynncraft/Filter/Rarity/${rarity.file}.webp`} class="w-full h-full object-contain" onError={(e) => e.currentTarget.style.display = 'none'} />
                        </div>
                        <span>{rarity.label}</span>
                      </div>
                    )}
                  </For>
                </div>
              </div>
              <Show when={selectedRarities().includes('set')}>
                <div class="w-full xl:w-1/3 flex flex-col gap-1.5 border-t xl:border-t-0 xl:border-l border-[#1a1a1a]/10 pt-2 xl:pt-0 xl:pl-4 mt-2 xl:mt-0">
                  <label class="text-xs font-black">SPECIFIC SET:</label>
                  <select
                    class="wynn-filter-input w-full rounded py-1.5 px-2 text-xs font-bold focus:outline-none"
                    value={selectedSet()}
                    onChange={(e) => setSelectedSet(e.currentTarget.value)}
                  >
                    <option value="">Any Set</option>
                    <For each={availableSets()}>
                      {setName => <option value={setName}>{setName}</option>}
                    </For>
                  </select>
                </div>
              </Show>
            </div>

            <div class="flex flex-col lg:flex-row gap-4 lg:gap-6 pt-2 border-t border-[#1a1a1a]/10 mt-2">
              <div class="flex flex-col gap-1.5 shrink-0">
                <label class="text-xs font-black">POWDER SLOTS:</label>
                <select
                  value={selectedPowders()}
                  onChange={e => { setSelectedPowders(e.currentTarget.value); setCurrentPage(1); }}
                  class="wynn-filter-input w-full lg:w-[160px] rounded py-1.5 px-2 text-xs font-bold focus:outline-none"
                >
                  <option value="">Any Amount</option>
                  <option value="0">0 Slots</option>
                  <option value="1">1 Slot</option>
                  <option value="2">2 Slots</option>
                  <option value="3">3 Slots</option>
                  <option value="4">4 Slots</option>
                  <option value="5">5 Slots</option>
                  <option value="6">6 Slots</option>
                  <option value="6+">6+ Slots</option>
                </select>
              </div>
              <div class="flex flex-col gap-1.5 border-t lg:border-t-0 lg:border-l border-[#1a1a1a]/10 pt-2 lg:pt-0 lg:pl-6 mt-2 lg:mt-0">
                <label class="text-xs font-black">REQUIRED ELEMENTS:</label>
                <div class="flex flex-wrap gap-1.5 items-center">
                  <For each={ELEMENTS}>{el => (
                    <div
                      onClick={() => {
                        if (selectedElements().includes(el)) setSelectedElements(selectedElements().filter(e => e !== el));
                        else setSelectedElements([...selectedElements(), el]);
                        setCurrentPage(1);
                      }}
                      class={`element-box !px-2 ${selectedElements().includes(el) ? 'valid-element-box' : 'theme-element-box'}`}
                      title={`Require ${el.charAt(0).toUpperCase() + el.slice(1)}`}
                    >
                      <div class="w-[18px] h-[18px] flex items-center justify-center shrink-0">
                        <img src={`/wynncraft/Items/Element/${el}.png`} class="w-full h-full object-contain" style={{ "image-rendering": "pixelated" }} />
                      </div>
                    </div>
                  )}</For>
                </div>
              </div>
              <div class="flex flex-col gap-1.5 border-t lg:border-t-0 lg:border-l border-[#1a1a1a]/10 pt-2 lg:pt-0 lg:pl-6 mt-2 lg:mt-0">
                <label class="text-xs font-black">STAT REQUIREMENTS:</label>
                <div class="flex flex-wrap gap-1.5 items-center">
                  <For each={REQS}>{req => (
                    <div
                      onClick={() => {
                        if (selectedReqs().includes(req)) setSelectedReqs(selectedReqs().filter(r => r !== req));
                        else setSelectedReqs([...selectedReqs(), req]);
                        setCurrentPage(1);
                      }}
                      class={`element-box !px-2 ${selectedReqs().includes(req) ? 'valid-element-box' : 'theme-element-box'}`}
                      title={`Require ${req.charAt(0).toUpperCase() + req.slice(1)}`}
                    >
                      <div class="w-[18px] h-[18px] flex items-center justify-center shrink-0">
                        <img src={`/wynncraft/Items/Req/${req}.png`} class="w-full h-full object-contain" style={{ "image-rendering": "pixelated" }} />
                      </div>
                    </div>
                  )}</For>
                </div>
              </div>
            </div>

            <Show when={isWeaponFilterActive()}>
              <div class="flex flex-col gap-1.5 pt-2 border-t border-[#1a1a1a]/10 mt-2">
                <label class="text-xs font-black">ATTACK SPEED:</label>
                <div class="flex flex-wrap gap-1.5 items-center">
                  <For each={ATTACK_SPEEDS}>
                    {(spd) => (
                      <div
                        onClick={() => {
                          if (selectedSpeeds().includes(spd.id)) setSelectedSpeeds(selectedSpeeds().filter(s => s !== spd.id));
                          else setSelectedSpeeds([...selectedSpeeds(), spd.id]);
                        }}
                        class={`element-box ${selectedSpeeds().includes(spd.id) ? 'valid-element-box' : 'theme-element-box'}`}
                      >
                        <div class="w-[16px] h-[16px] flex items-center justify-center shrink-0">
                          <img src={`/wynncraft/Filter/Attack Speed/${spd.file}.webp`} class="w-full h-full object-contain" onError={(e) => e.currentTarget.style.display = 'none'} />
                        </div>
                        <span>{spd.label}</span>
                      </div>
                    )}
                  </For>
                </div>
              </div>
            </Show>
          </Show>
        </Show>

        {/* IDENTIFICATIONS */}
        <div class="flex flex-col gap-1.5 pt-2 border-t border-[#1a1a1a]/10 mt-2">
          <label class="text-xs font-black">IDENTIFICATIONS:</label>
          <div class="flex flex-col gap-2">
            <select
              class="wynn-filter-input w-full md:w-1/2 rounded py-1.5 px-2 text-xs font-bold focus:outline-none"
              onChange={(e) => {
                const val = e.currentTarget.value;
                if (val && !selectedIds().some(i => i.id === val)) setSelectedIds([...selectedIds(), { id: val, min: '', max: '' }]);
                e.currentTarget.value = "";
              }}
            >
              <option value="">+ Filter by Identification...</option>
              <For each={availableIds()}>
                {id => <option value={id}>{formatIdName(id)} {getStatSuffix(id) ? `(${getStatSuffix(id).replace('/', '')})` : ''}</option>}
              </For>
            </select>
            <Show when={selectedIds().length > 0}>
              <div class="flex flex-wrap gap-2 pt-2">
                <For each={selectedIds()}>
                  {req => (
                    <div class="bg-[#3d3624] text-[#d2c092] border border-[#1a1a1a] px-3 py-2 rounded text-xs font-black flex items-center gap-3 shadow-sm">
                      <span class="uppercase">{formatIdName(req.id)} {getStatSuffix(req.id)}</span>
                      <input type="number" placeholder="Min" value={req.min} onInput={(e) => updateIdFilter(req.id, 'min', e.currentTarget.value)} class="w-16 bg-[#c0af82] border border-[#9e8f66] text-[#1a1a1a] rounded px-1 text-center placeholder-[#6a6042] focus:outline-none" />
                      <span class="uppercase">to</span>
                      <input type="number" placeholder="Max" value={req.max} onInput={(e) => updateIdFilter(req.id, 'max', e.currentTarget.value)} class="w-16 bg-[#c0af82] border border-[#9e8f66] text-[#1a1a1a] rounded px-1 text-center placeholder-[#6a6042] focus:outline-none" />
                      <button onClick={() => removeIdFilter(req.id)} class="text-rose-400 hover:text-rose-300 ml-1">✖</button>
                    </div>
                  )}
                </For>
              </div>
            </Show>
          </div>
        </div>

        <div class="pt-3 flex justify-end border-t border-[#1a1a1a]/20 mt-3">
          <button onClick={resetFilters} class="px-4 py-1.5 bg-[#db3535] hover:bg-[#ff5555] text-white text-xs font-black rounded-sm border-2 border-[#7a1e1e] transition-colors flex items-center justify-center gap-2 uppercase shadow-inner">
            <RotateCcw size={14} /> Clear All
          </button>
        </div>
      </div>

      {/* RESULTS GRID */}
      <div class="flex-1 flex flex-col min-w-0">
        {renderPagination()}
        <Show
          when={paginatedItems().length > 0}
          fallback={<div class="flex-1 flex items-center justify-center text-slate-500 font-semibold uppercase tracking-widest bg-black/20 rounded-xl border-2 border-dashed border-slate-700/50 min-h-[300px]">No results found.</div>}
        >
          <div class="columns-1 md:columns-2 xl:columns-3 gap-8 space-y-8 w-full">
            <For each={paginatedItems()}>
              {(item) => (
                <div class="w-full flex justify-center break-inside-avoid">
                  <WynncraftCard item={item} isIngredient={subTab() === 'ingredients'} />
                </div>
              )}
            </For>
          </div>
        </Show>
        {renderPagination()}
      </div>
    </div>
  );
}