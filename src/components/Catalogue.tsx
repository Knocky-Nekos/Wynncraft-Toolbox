// Pre-indexed catalogue: instant search, row-major (left → right) card order
import { createSignal, createMemo, createEffect, on, For, Show, onMount, onCleanup } from 'solid-js';
import { Search, RotateCcw, File, Sparkles, Layers, ArrowUpDown } from 'lucide-solid';
import { globalState } from '../store/itemStore';
import WynncraftCard from './WynncraftCard';
import AspectCard from './AspectCard';
import {
  getCatalogueIndex, runQuery, buildCraftedEntries, formatIdName,
  type CatalogueKind, type CatalogueEntry, type CatalogueQuery, type IdFilter,
  type MatchMode, type SortMode
} from '../engine/catalogueIndex';

const PixelFontStyles = () => (
  <style>
    {`
@font-face {
font-family: 'WynncraftFont';
src: url('/wynncraft/Fonts/wynncraft.woff') format('woff');
font-weight: normal; font-style: normal;
}
@font-face {
font-family: 'FiveFont';
src: url('/wynncraft/Fonts/five.woff') format('woff');
font-weight: normal; font-style: normal;
}
.font-ascii, .font-common { font-family: 'WynncraftFont', 'Courier New', monospace; }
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
.wynn-filter-input::placeholder { color: #6a6042; }
.element-box {
border-width: 2px; border-style: solid; border-radius: 4px;
transition: all 0.15s cubic-bezier(0.44, 0.51, 0.53, 1.94);
cursor: pointer; padding: 4px 8px;
display: flex; align-items: center; justify-content: center; gap: 6px;
width: fit-content; text-transform: uppercase; font-size: 11px; font-weight: 900;
}
.theme-element-box { background-color: #b0a37b; border-color: #8f8462; color: #3d3624; opacity: 0.8; }
.theme-element-box:hover { opacity: 1; transform: scaleX(1.02); }
.valid-element-box {
background-color: #4ade80; border-color: #166534; color: #ffffff; opacity: 1;
box-shadow: 0 0 10px rgba(74, 222, 128, 0.4); transform: scaleX(1.02) scaleY(0.95);
}
.valid-element-box.ascended-on {
background-color: #ffaa00; border-color: #7a4d00; color: #1a1a1a;
box-shadow: 0 0 12px rgba(255, 170, 0, 0.55);
}
.mode-box { padding: 3px 10px; font-size: 10px; letter-spacing: 0.08em; }
.wynn-pagination-container {
background-color: #161311; padding: 12px 16px; border-radius: 4px;
display: flex; align-items: center; gap: 16px;
box-shadow: inset 0 0 10px rgba(0,0,0,0.8); border: 1px solid #2a2522;
}
.wynn-page-btn {
background-color: #6d594b; color: #beada0;
font-family: 'WynncraftFont', 'Courier New', monospace;
font-weight: bold; font-size: 16px; height: 34px; min-width: 34px; padding: 0 8px;
border-radius: 4px; border-bottom: 4px solid #3f3127;
display: flex; align-items: center; justify-content: center;
transition: all 0.1s; user-select: none;
}
.wynn-page-btn:hover:not(:disabled) { background-color: #7d6757; color: #fff; transform: translateY(1px); border-bottom-width: 3px; }
.wynn-page-btn:active:not(:disabled) { transform: translateY(4px); border-bottom-width: 0px; }
.wynn-page-btn:disabled { opacity: 0.4; cursor: not-allowed; }
.wynn-page-btn.active { border: 2px solid #fff; color: #fff; background-color: #8a7561; border-bottom: 4px solid #4a3c30; }
.wynn-chip-scroll::-webkit-scrollbar { height: 6px; width: 6px; }
.wynn-chip-scroll::-webkit-scrollbar-track { background: #b0a37b; border-radius: 6px; }
.wynn-chip-scroll::-webkit-scrollbar-thumb { background: #6d594b; border-radius: 6px; }
.wynn-chip-scroll::-webkit-scrollbar-thumb:hover { background: #4a3c30; }
.cat-toolbar-scroll::-webkit-scrollbar { height: 6px; }
.cat-toolbar-scroll::-webkit-scrollbar-track { background: #0f172a; border-radius: 6px; }
.cat-toolbar-scroll::-webkit-scrollbar-thumb { background: #334155; border-radius: 6px; }
.cat-toolbar-scroll::-webkit-scrollbar-thumb:hover { background: #475569; }
`}
  </style>
);

type FilterCategory = { id: string; label: string; dir: string; file?: string };
type AscendedFilter = '' | 'ascended' | 'normal';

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
  'alchemism', 'armouring', 'cooking', 'jeweling',
  'scribing', 'tailoring', 'weaponsmithing', 'woodworking'
];

const ELEMENTS = ['neutral', 'earth', 'thunder', 'water', 'fire', 'air'];
const REQS = ['strength', 'dexterity', 'intelligence', 'defence', 'agility'];
const WEAPON_TYPE_IDS = ['bow', 'spear', 'wand', 'dagger', 'relik'];
const ARMOR_TYPE_IDS = ['helmet', 'chestplate', 'leggings', 'boots'];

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

const UI_CLASSES: FilterCategory[] = [
  { id: 'archer', label: 'Archer', dir: 'Weapon type', file: 'bow' },
  { id: 'warrior', label: 'Warrior', dir: 'Weapon type', file: 'spear' },
  { id: 'mage', label: 'Mage', dir: 'Weapon type', file: 'wand' },
  { id: 'assassin', label: 'Assassin', dir: 'Weapon type', file: 'dagger' },
  { id: 'shaman', label: 'Shaman', dir: 'Weapon type', file: 'relik' }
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

// Hoisted state so filters survive tab changes elsewhere in the app
const [subTab, setSubTab] = createSignal<CatalogueKind>('items');
const [searchInput, setSearchInput] = createSignal('');
const [searchQuery, setSearchQuery] = createSignal('');
const [selectedRarities, setSelectedRarities] = createSignal<string[]>([]);
const [selectedTypes, setSelectedTypes] = createSignal<string[]>([]);
const [selectedSpeeds, setSelectedSpeeds] = createSignal<string[]>([]);
const [selectedSkills, setSelectedSkills] = createSignal<string[]>([]);
const [selectedSet, setSelectedSet] = createSignal<string>('');
const [selectedIds, setSelectedIds] = createSignal<IdFilter[]>([]);
const [selectedMajors, setSelectedMajors] = createSignal<string[]>([]);
const [matchMode, setMatchMode] = createSignal<MatchMode>('all');
const [sortMode, setSortMode] = createSignal<SortMode>('level-desc');
const [sortStat, setSortStat] = createSignal<string>('');
const [selectedElements, setSelectedElements] = createSignal<string[]>([]);
const [selectedReqs, setSelectedReqs] = createSignal<string[]>([]);
const [selectedPowders, setSelectedPowders] = createSignal<string>('');
const [ascendedFilter, setAscendedFilter] = createSignal<AscendedFilter>('');
const [minLevel, setMinLevel] = createSignal<string>('');
const [maxLevel, setMaxLevel] = createSignal<string>('');
const [minDps, setMinDps] = createSignal<string>('');
const [maxDps, setMaxDps] = createSignal<string>('');
const [minHealth, setMinHealth] = createSignal<string>('');
const [maxHealth, setMaxHealth] = createSignal<string>('');
const [currentPage, setCurrentPage] = createSignal(1);

export default function Catalogue(props: { primaryColor: string, currentPlayer?: any }) {
  const ITEMS_PER_PAGE = 30;
  let rootRef!: HTMLDivElement;
  let gridRef!: HTMLDivElement;
  const [cols, setCols] = createSignal(3);

  const findScrollHost = (): HTMLElement | null => {
    let el: HTMLElement | null = rootRef?.parentElement || null;
    while (el) {
      const cs = getComputedStyle(el);
      if (/(auto|scroll)/.test(cs.overflowY) && el.scrollHeight > el.clientHeight + 4) return el;
      el = el.parentElement;
    }
    return (document.scrollingElement as HTMLElement) || null;
  };
  const scrollToTop = () => {
    const host = findScrollHost();
    if (host) host.scrollTop = 0;
    window.scrollTo({ top: 0 });
  };
  const jumpTop = () => { requestAnimationFrame(() => requestAnimationFrame(scrollToTop)); };

  onMount(() => {
    getCatalogueIndex();
    const measure = () => {
      const w = gridRef?.clientWidth || 900;
      setCols(w >= 900 ? 3 : w >= 520 ? 2 : 1);
    };
    measure();
    const ro = new ResizeObserver(measure);
    if (gridRef) ro.observe(gridRef);
    onCleanup(() => ro.disconnect());
  });

  let searchTimer: any;
  const handleSearchInput = (val: string) => {
    setSearchInput(val);
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => {
      setSearchQuery(val);
      setCurrentPage(1);
    }, 90);
  };
  onCleanup(() => clearTimeout(searchTimer));

  const index = createMemo(() => {
    globalState.dbVersion;
    globalState.isLoaded;
    return getCatalogueIndex();
  });
  const craftedEntries = createMemo(() => buildCraftedEntries(props.currentPlayer?.builds || []));

  const currentAvailableTypes = createMemo(() => {
    if (subTab() === 'items') return UI_TYPES_ITEM;
    if (subTab() === 'tomes') return UI_TYPES_TOME;
    if (subTab() === 'aspects') return UI_CLASSES;
    return [];
  });

  const availableSets = createMemo(() => index().sets);
  const availableIds = createMemo(() => index().idOptions[subTab()]);
  const majorOptions = createMemo(() => index().majorOptions);
  const majorLabel = (key: string) => majorOptions().find(m => m.key === key)?.label || formatIdName(key);

  const isWeaponFilterActive = createMemo(() => {
    if (subTab() !== 'items') return false;
    if (selectedTypes().length === 0) return true;
    return selectedTypes().some(t => WEAPON_TYPE_IDS.includes(t));
  });
  const isArmorFilterActive = createMemo(() => {
    if (subTab() !== 'items') return false;
    if (selectedTypes().length === 0) return true;
    return selectedTypes().some(t => ARMOR_TYPE_IDS.includes(t));
  });

  createEffect(() => {
    if (!isWeaponFilterActive()) {
      setMinDps(''); setMaxDps(''); setSelectedSpeeds([]);
    }
  });
  createEffect(() => {
    if (!isArmorFilterActive()) {
      setMinHealth(''); setMaxHealth('');
    }
  });

  const effectiveSortMode = createMemo<SortMode>(() => {
    const m = sortMode();
    if (subTab() === 'aspects') {
      if (m === 'rarity-desc' || m === 'rarity-asc' || m === 'name-asc' || m === 'name-desc') return m;
      if (m === 'level-asc') return 'rarity-asc';
      return 'rarity-desc';
    }
    if (m === 'rarity-desc') return 'level-desc';
    if (m === 'rarity-asc') return 'level-asc';
    if ((m === 'dps-desc' || m === 'dps-asc') && !isWeaponFilterActive()) return 'level-desc';
    if ((m === 'health-desc' || m === 'health-asc') && !isArmorFilterActive()) return 'level-desc';
    return m;
  });

  const isStatSort = () => effectiveSortMode() === 'stat-desc' || effectiveSortMode() === 'stat-asc';
  const effectiveSortStat = createMemo(() => {
    if (!isStatSort()) return '';
    return sortStat() || selectedIds()[0]?.id || '';
  });
  const statSortOptions = createMemo(() => {
    const active = selectedIds().map(i => i.id);
    const pinned = effectiveSortStat();
    const head: string[] = [];
    if (pinned && !active.includes(pinned)) head.push(pinned);
    const rest = availableIds().map(o => o.id).filter(id => id !== pinned && !active.includes(id));
    return { head, active, rest };
  });

  const flipSort = () => {
    const s = effectiveSortMode();
    if (s === 'level-desc') setSortMode('level-asc');
    else if (s === 'level-asc') setSortMode('level-desc');
    else if (s === 'stat-desc') setSortMode('stat-asc');
    else if (s === 'stat-asc') setSortMode('stat-desc');
    else if (s === 'dps-desc') setSortMode('dps-asc');
    else if (s === 'dps-asc') setSortMode('dps-desc');
    else if (s === 'health-desc') setSortMode('health-asc');
    else if (s === 'health-asc') setSortMode('health-desc');
    else if (s === 'rarity-desc') setSortMode('rarity-asc');
    else if (s === 'rarity-asc') setSortMode('rarity-desc');
    else if (s === 'name-asc') setSortMode('name-desc');
    else setSortMode('name-asc');
  };

  const resetFilters = () => {
    setSearchInput(''); setSearchQuery('');
    setSelectedRarities([]); setSelectedTypes([]); setSelectedSpeeds([]); setSelectedSkills([]);
    setSelectedSet(''); setSelectedIds([]); setSelectedMajors([]);
    setMatchMode('all');
    setSortMode(subTab() === 'aspects' ? 'rarity-desc' : 'level-desc');
    setSortStat('');
    setSelectedElements([]); setSelectedReqs([]); setSelectedPowders('');
    setAscendedFilter('');
    setMinLevel(''); setMaxLevel(''); setMinDps(''); setMaxDps('');
    setMinHealth(''); setMaxHealth('');
    setCurrentPage(1);
  };

  createEffect(on(subTab, () => { resetFilters(); }, { defer: true }));

  const switchTab = (kind: CatalogueKind) => {
    if (subTab() === kind) { setCurrentPage(1); jumpTop(); return; }
    setSubTab(kind);
    setCurrentPage(1);
    jumpTop();
  };

  createEffect(on(
    [searchQuery, selectedRarities, selectedTypes, selectedSpeeds, selectedSkills, selectedSet,
      selectedIds, selectedMajors, matchMode, selectedElements, selectedReqs, selectedPowders,
      ascendedFilter, minLevel, maxLevel, minDps, maxDps, minHealth, maxHealth, sortMode, sortStat],
    () => { setCurrentPage(1); },
    { defer: true }
  ));

  const query = createMemo<CatalogueQuery>(() => ({
    kind: subTab(),
    search: searchQuery(),
    rarities: selectedRarities(),
    types: selectedTypes(),
    speeds: selectedSpeeds(),
    skills: selectedSkills(),
    set: selectedSet(),
    ids: selectedIds(),
    majors: selectedMajors(),
    matchMode: matchMode(),
    elements: selectedElements(),
    reqs: selectedReqs(),
    powders: selectedPowders(),
    minLevel: minLevel(),
    maxLevel: maxLevel(),
    minDps: minDps(),
    maxDps: maxDps(),
    minHealth: minHealth(),
    maxHealth: maxHealth(),
    sort: effectiveSortMode(),
    sortStat: effectiveSortStat()
  }));

  // Ascended filter is applied on top of the indexed query so pagination,
  // counts and sorting all stay consistent with what is actually shown.
  const allFilteredItems = createMemo(() => {
    let list = runQuery(index(), query(), craftedEntries());
    const af = ascendedFilter();
    if (af === 'ascended') list = list.filter(e => e.ascended);
    else if (af === 'normal') list = list.filter(e => !e.ascended);
    return list;
  });
  const totalPages = createMemo(() => Math.max(1, Math.ceil(allFilteredItems().length / ITEMS_PER_PAGE)));
  const paginatedItems = createMemo(() => {
    const start = (currentPage() - 1) * ITEMS_PER_PAGE;
    return allFilteredItems().slice(start, start + ITEMS_PER_PAGE);
  });
  const columns = createMemo(() => {
    const n = Math.max(1, cols());
    const out: CatalogueEntry[][] = Array.from({ length: n }, () => [] as CatalogueEntry[]);
    const list = paginatedItems();
    for (let i = 0; i < list.length; i++) out[i % n].push(list[i]);
    return out;
  });

  const emptyMessage = () => {
    if (subTab() === 'aspects' && index().aspects.length === 0) {
      return 'No aspects are present in the database yet. Open Settings and run "Update Databases" to download the aspect data, then return here.';
    }
    if (ascendedFilter() === 'ascended') {
      return 'No ascended items match the current filters. Ascended pieces are the "Masterwork" / star-marked versions - try widening the rarity or type filters.';
    }
    return 'No results found.';
  };

  const toggleTypeFilter = (typeId: string) => {
    if (selectedTypes().includes(typeId)) setSelectedTypes(selectedTypes().filter(t => t !== typeId));
    else setSelectedTypes([...selectedTypes(), typeId]);
  };
  const toggleRarityFilter = (rarityId: string) => {
    if (selectedRarities().includes(rarityId)) {
      setSelectedRarities(selectedRarities().filter(r => r !== rarityId));
      if (rarityId === 'set') setSelectedSet('');
    } else setSelectedRarities([...selectedRarities(), rarityId]);
  };
  const updateIdFilter = (id: string, field: 'min' | 'max', val: string) => {
    setSelectedIds(selectedIds().map(i => i.id === id ? { ...i, [field]: val } : i));
  };
  const removeIdFilter = (id: string) => {
    setSelectedIds(selectedIds().filter(i => i.id !== id));
    if (sortStat() === id) setSortStat(selectedIds().filter(i => i.id !== id)[0]?.id || '');
  };
  const addIdFilter = (id: string) => {
    if (!id || selectedIds().some(i => i.id === id)) return;
    setSelectedIds([...selectedIds(), { id, min: '', max: '' }]);
    setSortStat(id);
    setSortMode('stat-desc');
  };
  const addMajor = (key: string) => { if (key && !selectedMajors().includes(key)) setSelectedMajors([...selectedMajors(), key]); };
  const removeMajor = (key: string) => setSelectedMajors(selectedMajors().filter(k => k !== key));
  const activeFilterCount = () => selectedIds().length + selectedMajors().length;
  const goPage = (p: number) => { setCurrentPage(p); jumpTop(); };

  const sortLabel = () => {
    const s = effectiveSortMode();
    if (s === 'stat-desc') return `\u2193 ${formatIdName(effectiveSortStat()) || 'Stat'}`;
    if (s === 'stat-asc') return `\u2191 ${formatIdName(effectiveSortStat()) || 'Stat'}`;
    if (s === 'level-desc') return '\u2193 Level';
    if (s === 'level-asc') return '\u2191 Level';
    if (s === 'dps-desc') return '\u2193 DPS';
    if (s === 'dps-asc') return '\u2191 DPS';
    if (s === 'health-desc') return '\u2193 Health';
    if (s === 'health-asc') return '\u2191 Health';
    if (s === 'rarity-desc') return '\u2193 Rarity';
    if (s === 'rarity-asc') return '\u2191 Rarity';
    if (s === 'name-asc') return '\u2191 Name';
    return '\u2193 Name';
  };

  const renderPagination = () => {
    const tot = totalPages();
    if (tot <= 1) return null;
    const cur = currentPage();
    const maxVisible = 15;
    let start = Math.max(1, cur - Math.floor(maxVisible / 2));
    let end = Math.min(tot, start + maxVisible - 1);
    if (end - start + 1 < maxVisible) start = Math.max(1, end - maxVisible + 1);
    const pages: number[] = [];
    for (let i = start; i <= end; i++) pages.push(i);
    return (
      <div class="wynn-pagination-container mt-2 mb-6 mx-auto w-fit max-w-full">
        <div class="flex items-center gap-2 text-white font-black text-xs uppercase tracking-widest shrink-0 font-ascii border-r border-[#333] pr-4">
          <File size={16} class="text-white" />
          <span>Page <span class="text-[#ffdf71]">{cur}</span> / {tot}</span>
        </div>
        <div class="flex items-center gap-[4px] shrink-0 font-ascii">
          <button onClick={() => goPage(1)} disabled={cur === 1} class="wynn-page-btn" title="First Page">«</button>
          <button onClick={() => goPage(Math.max(1, cur - 1))} disabled={cur === 1} class="wynn-page-btn" title="Previous Page">‹</button>
          <For each={pages}>{p => (
            <button onClick={() => goPage(p)} class={`wynn-page-btn ${cur === p ? 'active' : ''}`}>{p}</button>
          )}</For>
          <button onClick={() => goPage(Math.min(tot, cur + 1))} disabled={cur === tot} class="wynn-page-btn" title="Next Page">›</button>
          <button onClick={() => goPage(tot)} disabled={cur === tot} class="wynn-page-btn" title="Last Page">»</button>
        </div>
      </div>
    );
  };

  const tabCount = (kind: CatalogueKind) =>
    kind === 'items' ? index().items.length
      : kind === 'tomes' ? index().tomes.length
        : kind === 'aspects' ? index().aspects.length
          : index().ingredients.length;

  const ascendedBoxClass = (v: AscendedFilter) =>
    `element-box ${ascendedFilter() === v ? 'valid-element-box' + (v === 'ascended' ? ' ascended-on' : '') : 'theme-element-box'}`;

  return (
    <div ref={rootRef} class="h-full flex flex-col space-y-4 animate-fade-in pb-12">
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
      <div class="flex flex-wrap gap-1.5 bg-[#0f172a]/70 border border-slate-700/50 rounded-xl p-1.5 w-fit">
        <For each={[
          ['items', 'Items', '/wynncraft/Filter/Type/weapons.webp'],
          ['tomes', 'Tomes', '/wynncraft/Items/Tomes/tome.png'],
          ['ingredients', 'Ingredients', '/wynncraft/Items/Ingredient/ingredient.png'],
          ['aspects', 'Aspects', '/wynncraft/Items/major.webp']
        ] as [CatalogueKind, string, string][]}>
          {([id, label, img]) => (
            <button
              onClick={() => switchTab(id)}
              class={`flex items-center gap-2.5 px-5 py-2.5 rounded-lg border text-sm font-black uppercase tracking-wider transition-all ${
                subTab() === id ? 'text-white' : 'bg-[#111827] border-[#334155] text-slate-300 hover:text-white hover:border-slate-500'
              }`}
              style={subTab() === id
                ? { background: props.primaryColor, 'border-color': props.primaryColor, 'box-shadow': `0 0 16px ${props.primaryColor}55` }
                : {}}
            >
              <img src={img} class="w-5 h-5 object-contain" style={{ 'image-rendering': 'pixelated', opacity: subTab() === id ? '1' : '0.65' }} />
              {label}
              <Show when={globalState.isLoaded}>
                <span class="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded"
                  style={subTab() === id ? { background: 'rgba(0,0,0,.28)', color: '#fff' } : { background: '#1e293b', color: '#64748b' }}>
                  {tabCount(id).toLocaleString()}
                </span>
              </Show>
            </button>
          )}
        </For>
      </div>

      {/* TOP FILTER PANEL */}
      <div class="w-full wynn-filter-panel p-4 space-y-4">
        <h2 class="font-black text-base tracking-wide border-b-2 border-[#1a1a1a]/20 pb-2">SEARCH FILTERS</h2>

        <div class="flex flex-col md:flex-row gap-4">
          <div class="flex-1 flex flex-col gap-1.5">
            <label class="text-xs font-black">NAME:</label>
            <div class="relative">
              <Search size={16} class="absolute left-3 top-1/2 -translate-y-1/2 text-[#1a1a1a]/60" />
              <input
                type="text"
                placeholder={subTab() === 'ingredients' ? 'Ingredient name...' : subTab() === 'aspects' ? 'Aspect name...' : 'Item name...'}
                value={searchInput()}
                onInput={(e) => handleSearchInput(e.currentTarget.value)}
                class="wynn-filter-input w-full rounded py-1.5 pl-9 pr-3 text-xs font-bold focus:outline-none focus:ring-2 focus:ring-[#1a1a1a]/30"
              />
            </div>
          </div>
          <Show when={subTab() !== 'tomes' && subTab() !== 'aspects'}>
            <div class="w-full md:w-auto flex flex-col gap-1.5">
              <label class="text-xs font-black">{subTab() === 'ingredients' ? 'CRAFTING LV:' : 'COMBAT LV:'}</label>
              <div class="flex items-center gap-2">
                <input type="number" placeholder="-∞" value={minLevel()} onInput={e => setMinLevel(e.currentTarget.value)} class="wynn-filter-input w-20 rounded py-1.5 px-2 text-xs font-bold text-center focus:outline-none" />
                <span class="font-black text-xs">to</span>
                <input type="number" placeholder="∞" value={maxLevel()} onInput={e => setMaxLevel(e.currentTarget.value)} class="wynn-filter-input w-20 rounded py-1.5 px-2 text-xs font-bold text-center focus:outline-none" />
              </div>
            </div>
          </Show>
          <Show when={isWeaponFilterActive()}>
            <div class="w-full md:w-auto flex flex-col gap-1.5">
              <label class="text-xs font-black">DPS RANGE:</label>
              <div class="flex items-center gap-2">
                <input type="number" placeholder="-∞" value={minDps()} onInput={e => setMinDps(e.currentTarget.value)} class="wynn-filter-input w-20 rounded py-1.5 px-2 text-xs font-bold text-center focus:outline-none" />
                <span class="font-black text-xs">to</span>
                <input type="number" placeholder="∞" value={maxDps()} onInput={e => setMaxDps(e.currentTarget.value)} class="wynn-filter-input w-20 rounded py-1.5 px-2 text-xs font-bold text-center focus:outline-none" />
              </div>
            </div>
          </Show>
          <Show when={isArmorFilterActive()}>
            <div class="w-full md:w-auto flex flex-col gap-1.5">
              <label class="text-xs font-black">HEALTH RANGE:</label>
              <div class="flex items-center gap-2">
                <input type="number" placeholder="-∞" value={minHealth()} onInput={e => setMinHealth(e.currentTarget.value)} class="wynn-filter-input w-20 rounded py-1.5 px-2 text-xs font-bold text-center focus:outline-none" />
                <span class="font-black text-xs">to</span>
                <input type="number" placeholder="∞" value={maxHealth()} onInput={e => setMaxHealth(e.currentTarget.value)} class="wynn-filter-input w-20 rounded py-1.5 px-2 text-xs font-bold text-center focus:outline-none" />
              </div>
            </div>
          </Show>
        </div>

        <Show when={subTab() === 'ingredients'}>
          <div class="flex flex-col gap-1.5 pt-2 border-t border-[#1a1a1a]/10 mt-2">
            <label class="text-xs font-black">CRAFTING SKILLS:</label>
            <div class="flex flex-wrap gap-1.5 items-center">
              <For each={CRAFTING_SKILLS}>{(skill) => (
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
              )}</For>
            </div>
          </div>
          <div class="flex flex-col gap-1.5 pt-2 border-t border-[#1a1a1a]/10 mt-2">
            <label class="text-xs font-black">INGREDIENT TIER:</label>
            <div class="flex flex-wrap gap-1.5">
              <For each={[0, 1, 2, 3]}>{(tier) => (
                <div
                  onClick={() => toggleTypeFilter(tier.toString())}
                  class={`element-box ${selectedTypes().includes(tier.toString()) ? 'valid-element-box' : 'theme-element-box'}`}
                >
                  <span class="font-black text-lg" style={{ color: selectedTypes().includes(tier.toString()) ? '#fff' : '#1a1a1a' }}>
                    {tier === 0 ? '☆' : '★'.repeat(tier)}
                  </span>
                  <span>Tier {tier}</span>
                </div>
              )}</For>
            </div>
          </div>
        </Show>

        <Show when={subTab() !== 'ingredients'}>
          <div class="flex flex-col gap-1.5 pt-2 border-t border-[#1a1a1a]/10 mt-2">
            <label class="text-xs font-black">{subTab() === 'aspects' ? 'CLASS:' : 'ITEM TYPE:'}</label>
            <div class="flex flex-wrap gap-1.5 items-center">
              <For each={currentAvailableTypes()}>{(typeObj) => (
                <div
                  onClick={() => toggleTypeFilter(typeObj.id)}
                  class={`element-box ${selectedTypes().includes(typeObj.id) ? 'valid-element-box' : 'theme-element-box'}`}
                >
                  <div class="w-[16px] h-[16px] flex items-center justify-center shrink-0">
                    <img
                      src={`/wynncraft/Filter/${typeObj.dir}/${typeObj.file || (typeObj.id === 'helmet' ? 'Helmet' : typeObj.id === 'chestplate' ? 'Chestplate' : typeObj.id === 'leggings' ? 'Leggings' : typeObj.id === 'boots' ? 'Boots' : typeObj.id === 'ring' ? 'Ring' : typeObj.id === 'bracelet' ? 'Bracelet' : typeObj.id === 'necklace' ? 'Necklace' : typeObj.id)}.webp`}
                      class="w-full h-full object-contain"
                      onError={(e) => e.currentTarget.style.display = 'none'}
                    />
                  </div>
                  <span>{typeObj.label}</span>
                </div>
              )}</For>
            </div>
          </div>

          {/* ASCENDED FILTER - combine with rarity (e.g. Mythic + Ascended Only) */}
          <Show when={subTab() === 'items' || subTab() === 'tomes'}>
            <div class="flex flex-col gap-1.5 pt-2 border-t border-[#1a1a1a]/10 mt-2">
              <label class="text-xs font-black">ASCENDED:</label>
              <div class="flex flex-wrap gap-1.5 items-center">
                <div onClick={() => setAscendedFilter('')} class={ascendedBoxClass('')} title="Show ascended and normal items together">
                  <span>Any</span>
                </div>
                <div onClick={() => setAscendedFilter('ascended')} class={ascendedBoxClass('ascended')} title="Only the ascended (Masterwork / star-marked) versions">
                  <span>Ascended Only</span>
                </div>
                <div onClick={() => setAscendedFilter('normal')} class={ascendedBoxClass('normal')} title="Hide the ascended versions, show only the normal ones">
                  <span>Hide Ascended</span>
                </div>
              </div>
            </div>
          </Show>

          <Show when={subTab() === 'aspects'}>
            <div class="flex flex-col gap-1.5 pt-2 border-t border-[#1a1a1a]/10 mt-2">
              <label class="text-xs font-black">RARITY:</label>
              <div class="flex flex-wrap gap-1.5 items-center">
                <For each={index().aspectRarities}>{r => (
                  <div
                    onClick={() => toggleRarityFilter(r)}
                    class={`element-box ${selectedRarities().includes(r) ? 'valid-element-box' : 'theme-element-box'}`}
                  >
                    <div class="w-[16px] h-[16px] flex items-center justify-center shrink-0">
                      <img src={`/wynncraft/Filter/Rarity/${r}.webp`} class="w-full h-full object-contain" onError={(e) => e.currentTarget.style.display = 'none'} />
                    </div>
                    <span>{r.charAt(0).toUpperCase() + r.slice(1)}</span>
                  </div>
                )}</For>
              </div>
            </div>
          </Show>

          <Show when={subTab() === 'items'}>
            <div class="flex flex-col xl:flex-row gap-4 pt-2 border-t border-[#1a1a1a]/10 mt-2">
              <div class="flex-1 flex flex-col gap-1.5">
                <label class="text-xs font-black">RARITY:</label>
                <div class="flex flex-wrap gap-1.5 items-center">
                  <For each={RARITY_BLOCKS}>{(rarity) => (
                    <div
                      onClick={() => toggleRarityFilter(rarity.id)}
                      class={`element-box ${selectedRarities().includes(rarity.id) ? 'valid-element-box' : 'theme-element-box'}`}
                    >
                      <div class="w-[16px] h-[16px] flex items-center justify-center shrink-0">
                        <img src={rarity.img || `/wynncraft/Filter/Rarity/${rarity.file}.webp`} class="w-full h-full object-contain" onError={(e) => e.currentTarget.style.display = 'none'} />
                      </div>
                      <span>{rarity.label}</span>
                    </div>
                  )}</For>
                </div>
              </div>
              <Show when={selectedRarities().includes('set')}>
                <div class="w-full xl:w-1/3 flex flex-col gap-1.5 border-t xl:border-t-0 xl:border-l border-[#1a1a1a]/10 pt-2 xl:pt-0 xl:pl-4 mt-2 xl:mt-0">
                  <label class="text-xs font-black">SPECIFIC SET:</label>
                  <select class="wynn-filter-input w-full rounded py-1.5 px-2 text-xs font-bold focus:outline-none" value={selectedSet()} onChange={(e) => setSelectedSet(e.currentTarget.value)}>
                    <option value="">Any Set</option>
                    <For each={availableSets()}>{setName => <option value={setName}>{setName}</option>}</For>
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
                        <img src={`/wynncraft/Items/Element/${el}.png`} class="w-full h-full object-contain" style={{ 'image-rendering': 'pixelated' }} />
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
                        <img src={`/wynncraft/Items/Req/${req}.png`} class="w-full h-full object-contain" style={{ 'image-rendering': 'pixelated' }} />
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
                  <For each={ATTACK_SPEEDS}>{(spd) => (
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
                  )}</For>
                </div>
              </div>
            </Show>
          </Show>
        </Show>

        {/* IDENTIFICATIONS + MAJOR IDS (not for aspects) */}
        <Show when={subTab() !== 'aspects'}>
          <div class="flex flex-col gap-2 pt-2 border-t border-[#1a1a1a]/10 mt-2">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <label class="text-xs font-black flex items-center gap-2">
                IDENTIFICATIONS
                <Show when={subTab() === 'items'}>
                  <span class="text-[#6a6042]">&amp;</span> MAJOR IDS
                </Show>
                <Show when={activeFilterCount() > 0}>
                  <span class="bg-[#3d3624] text-[#d2c092] px-1.5 py-0.5 rounded text-[10px]">{activeFilterCount()} active</span>
                </Show>
              </label>
              <div class="flex items-center gap-2">
                <span class="text-[10px] font-black uppercase tracking-widest text-[#5c5338]">Match</span>
                <div class="flex gap-1">
                  <button
                    onClick={() => setMatchMode('all')}
                    class={`element-box mode-box ${matchMode() === 'all' ? 'valid-element-box' : 'theme-element-box'}`}
                    title="AND - an item must match EVERY identification / major ID you picked"
                  >
                    ALL (AND)
                  </button>
                  <button
                    onClick={() => setMatchMode('any')}
                    class={`element-box mode-box ${matchMode() === 'any' ? 'valid-element-box' : 'theme-element-box'}`}
                    title="OR - an item only needs to match ONE of the identifications / major IDs you picked"
                  >
                    ANY (OR)
                  </button>
                </div>
              </div>
            </div>
            <div class="flex flex-col md:flex-row gap-2">
              <select
                class="wynn-filter-input w-full md:flex-1 rounded py-1.5 px-2 text-xs font-bold focus:outline-none"
                onChange={(e) => { addIdFilter(e.currentTarget.value); e.currentTarget.value = ''; }}
              >
                <option value="">+ Filter by Identification...</option>
                <For each={availableIds()}>
                  {opt => <option value={opt.id}>{opt.label} {getStatSuffix(opt.id) ? `(${getStatSuffix(opt.id).replace('/', '')})` : ''}</option>}
                </For>
              </select>
              <Show when={subTab() === 'items'}>
                <select
                  class="wynn-filter-input w-full md:flex-1 rounded py-1.5 px-2 text-xs font-bold focus:outline-none"
                  onChange={(e) => { addMajor(e.currentTarget.value); e.currentTarget.value = ''; }}
                >
                  <option value="">+ Filter by Major Identification...</option>
                  <For each={majorOptions()}>
                    {opt => <option value={opt.key}>{opt.label}</option>}
                  </For>
                </select>
              </Show>
            </div>
            <Show when={activeFilterCount() > 0}>
              <div class="flex flex-wrap gap-2 pt-1 max-h-[220px] overflow-y-auto wynn-chip-scroll">
                <For each={selectedIds()}>{req => (
                  <div class="bg-[#3d3624] text-[#d2c092] border border-[#1a1a1a] px-3 py-2 rounded text-xs font-black flex items-center gap-3 shadow-sm">
                    <span class="uppercase">{formatIdName(req.id)} {getStatSuffix(req.id)}</span>
                    <input type="number" placeholder="Min" value={req.min} onInput={(e) => updateIdFilter(req.id, 'min', e.currentTarget.value)} class="w-16 bg-[#c0af82] border border-[#9e8f66] text-[#1a1a1a] rounded px-1 text-center placeholder-[#6a6042] focus:outline-none" />
                    <span class="uppercase">to</span>
                    <input type="number" placeholder="Max" value={req.max} onInput={(e) => updateIdFilter(req.id, 'max', e.currentTarget.value)} class="w-16 bg-[#c0af82] border border-[#9e8f66] text-[#1a1a1a] rounded px-1 text-center placeholder-[#6a6042] focus:outline-none" />
                    <button onClick={() => removeIdFilter(req.id)} class="text-rose-400 hover:text-rose-300 ml-1">✖</button>
                  </div>
                )}</For>
                <For each={selectedMajors()}>{key => (
                  <div class="bg-[#2f2a3d] text-[#e3d7ff] border border-[#1a1a1a] px-3 py-2 rounded text-xs font-black flex items-center gap-2 shadow-sm">
                    <img src="/wynncraft/Items/major.webp" class="w-[13px] h-[13px] object-contain" style={{ 'image-rendering': 'pixelated' }} />
                    <span class="uppercase">{majorLabel(key)}</span>
                    <button onClick={() => removeMajor(key)} class="text-rose-400 hover:text-rose-300 ml-1">✖</button>
                  </div>
                )}</For>
              </div>
            </Show>
            <p class="text-[10px] font-bold text-[#5c5338] leading-relaxed">
              {matchMode() === 'all'
                ? (subTab() === 'items'
                  ? 'ALL (AND): an item must have every identification / major ID listed above. Leave Min & Max empty to just require the stat exists (negatives count). Adding a filter sorts results by its value, highest first.'
                  : 'ALL (AND): an item must have every identification listed above. Leave Min & Max empty to just require the stat exists (negatives count). Adding a filter sorts results by its value, highest first.')
                : (subTab() === 'items'
                  ? 'ANY (OR): an item is shown if it has at least one of the identifications / major IDs listed above.'
                  : 'ANY (OR): an item is shown if it has at least one of the identifications listed above.')}
            </p>
          </div>
        </Show>

        <div class="pt-3 flex justify-end border-t border-[#1a1a1a]/20 mt-3">
          <button onClick={resetFilters} class="px-4 py-1.5 bg-[#db3535] hover:bg-[#ff5555] text-white text-xs font-black rounded-sm border-2 border-[#7a1e1e] transition-colors flex items-center justify-center gap-2 uppercase shadow-inner">
            <RotateCcw size={14} /> Clear All
          </button>
        </div>
      </div>

      {/* RESULTS TOOLBAR */}
      <div class="flex flex-wrap items-center justify-between gap-3 bg-[#0f172a]/70 border border-slate-700/50 rounded-lg px-4 py-2.5 cat-toolbar-scroll">
        <div class="flex items-center gap-3 flex-wrap">
          <span class="flex items-center gap-2 text-xs font-bold text-slate-300 uppercase tracking-widest">
            <Layers size={14} style={{ color: props.primaryColor }} />
            {allFilteredItems().length.toLocaleString()} results
          </span>
          <Show when={allFilteredItems().length > 0}>
            <span class="text-[10px] font-mono text-slate-500">
              showing {(currentPage() - 1) * ITEMS_PER_PAGE + 1}–{Math.min(currentPage() * ITEMS_PER_PAGE, allFilteredItems().length)}
            </span>
          </Show>
          <Show when={ascendedFilter() !== ''}>
            <span class="text-[10px] font-bold text-amber-300 flex items-center gap-1.5 border border-amber-500/40 bg-amber-500/10 px-2 py-0.5 rounded uppercase tracking-wider">
              {ascendedFilter() === 'ascended' ? 'Ascended only' : 'Ascended hidden'}
            </span>
          </Show>
          <Show when={subTab() === 'tomes' && index().tomesHidden > 0}>
            <span class="text-[10px] font-bold text-emerald-400 flex items-center gap-1.5 border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 rounded">
              <Sparkles size={11} /> {index().tomesHidden.toLocaleString()} duplicate tomes hidden
            </span>
          </Show>
          <Show when={isStatSort() && effectiveSortStat()}>
            <span class="text-[10px] font-bold text-cyan-300 flex items-center gap-1.5 border border-cyan-500/30 bg-cyan-500/10 px-2 py-0.5 rounded">
              sorted by {formatIdName(effectiveSortStat())} {getStatSuffix(effectiveSortStat())} (negatives included)
            </span>
          </Show>
        </div>
        <div class="flex items-center gap-2 flex-wrap">
          <span class="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Sort</span>
          <select
            value={effectiveSortMode()}
            onChange={e => setSortMode(e.currentTarget.value as SortMode)}
            class="bg-[#111] border border-slate-600 text-slate-200 rounded px-2 py-1.5 text-xs font-bold focus:outline-none focus:border-slate-400 cursor-pointer"
          >
            <Show when={subTab() === 'aspects'} fallback={
              <>
                <option value="level-desc">Level (high → low)</option>
                <option value="level-asc">Level (low → high)</option>
                <option value="name-asc">Name (A → Z)</option>
                <option value="name-desc">Name (Z → A)</option>
                <Show when={isWeaponFilterActive()}>
                  <option value="dps-desc">DPS (high → low)</option>
                  <option value="dps-asc">DPS (low → high)</option>
                </Show>
                <Show when={isArmorFilterActive()}>
                  <option value="health-desc">Health (high → low)</option>
                  <option value="health-asc">Health (low → high)</option>
                </Show>
                <option value="stat-desc">Identification value (high → low)</option>
                <option value="stat-asc">Identification value (low → high)</option>
              </>
            }>
              <option value="rarity-desc">Rarity (high → low)</option>
              <option value="rarity-asc">Rarity (low → high)</option>
              <option value="name-asc">Name (A → Z)</option>
              <option value="name-desc">Name (Z → A)</option>
            </Show>
          </select>
          <Show when={isStatSort()}>
            <select
              value={effectiveSortStat()}
              onChange={e => setSortStat(e.currentTarget.value)}
              class="bg-[#111] border border-cyan-500/40 text-cyan-200 rounded px-2 py-1.5 text-xs font-bold focus:outline-none focus:border-cyan-400 cursor-pointer max-w-[220px]"
              title="Which identification to sort by"
            >
              <Show when={statSortOptions().head.length > 0}>
                <For each={statSortOptions().head}>{id => <option value={id}>{formatIdName(id)}</option>}</For>
              </Show>
              <Show when={statSortOptions().active.length > 0}>
                <optgroup label="Filtered identifications">
                  <For each={statSortOptions().active}>{id => <option value={id}>{formatIdName(id)}</option>}</For>
                </optgroup>
              </Show>
              <optgroup label="All identifications">
                <For each={statSortOptions().rest}>{id => <option value={id}>{formatIdName(id)}</option>}</For>
              </optgroup>
            </select>
          </Show>
          <button
            onClick={flipSort}
            class="flex items-center gap-1.5 px-2.5 py-1.5 rounded border border-slate-600 bg-[#111] text-[10px] font-bold text-slate-300 hover:text-white hover:border-slate-400 transition-colors"
            title={`Flip sort direction (currently ${sortLabel()})`}
          >
            <ArrowUpDown size={13} /> Flip
          </button>
        </div>
      </div>

      {/* RESULTS GRID - row-major masonry (reads left → right) */}
      <div class="flex-1 flex flex-col min-w-0">
        {renderPagination()}
        <Show
          when={paginatedItems().length > 0}
          fallback={
            <div class="flex-1 flex items-center justify-center text-slate-500 font-semibold uppercase tracking-widest bg-black/20 rounded-xl border-2 border-dashed border-slate-700/50 min-h-[300px] p-6 text-center">
              {emptyMessage()}
            </div>
          }
        >
          <div ref={gridRef} class="flex items-start gap-8 w-full">
            <For each={columns()}>{column => (
              <div class="flex-1 min-w-0 flex flex-col gap-8">
                <For each={column}>{entry => (
                  <div class="w-full flex justify-center">
                    {entry.kind === 'aspects'
                      ? <AspectCard entry={entry} />
                      : <WynncraftCard item={entry.item} isIngredient={entry.kind === 'ingredients'} />}
                  </div>
                )}</For>
              </div>
            )}</For>
          </div>
        </Show>
        {renderPagination()}
      </div>
    </div>
  );
}