// src/components/SavedBuilds.tsx
import { createSignal, createMemo, createEffect, Show, For } from 'solid-js';
import { Trash2, Folder, ChevronRight, Edit, X } from 'lucide-solid';
import { loadBuildIntoBuilder } from './Builder';
import WynncraftCard from './WynncraftCard';
import { globalState } from '../store/itemStore';
import { aggregateStats, calculateDefenses, calculateDamages } from '../engine/WynnbuilderCalc';

const getSlotImage = (slotType: string, item: any) => {
  if (item) {
    const rawSub = String(item.subType || '').toLowerCase();
    const rawType = String(item.type || '').toLowerCase();
    if (rawType === 'weapon' || ['bow', 'spear', 'wand', 'dagger', 'relik'].includes(rawSub)) return `/wynncraft/Items/Weapons/${rawSub || 'wand'}.png`;
    if (rawType === 'armour' || rawType === 'armor' || ['helmet', 'chestplate', 'leggings', 'boots'].includes(rawSub)) return `/wynncraft/Items/Armours/${rawSub || 'chestplate'}.png`;
    if (rawType === 'accessory' || ['ring', 'necklace', 'bracelet'].includes(rawSub)) return `/wynncraft/Items/Accessories/${rawSub || 'ring'}.png`;
  }
  if (slotType === 'helmet') return '/wynncraft/Items/Armours/helmet.png';
  if (slotType === 'chestplate') return '/wynncraft/Items/Armours/chestplate.png';
  if (slotType === 'leggings') return '/wynncraft/Items/Armours/leggings.png';
  if (slotType === 'boots') return '/wynncraft/Items/Armours/boots.png';
  if (slotType.startsWith('ring')) return '/wynncraft/Items/Accessories/ring.png';
  if (slotType === 'bracelet') return '/wynncraft/Items/Accessories/bracelet.png';
  if (slotType === 'necklace') return '/wynncraft/Items/Accessories/necklace.png';
  if (slotType === 'weapon') return '/wynncraft/Items/Weapons/spear.png';
  return '/wynncraft/Items/Frame/square.png';
};

const getRarityColor = (rarity: string) => {
  const r = String(rarity || 'normal').toLowerCase();
  if (r === 'unique') return '#ffff55';
  if (r === 'rare') return '#ff55ff';
  if (r === 'legendary') return '#55ffff';
  if (r === 'fabled') return '#ff5555';
  if (r === 'mythic') return '#aa00aa';
  if (r === 'set') return '#55ff55';
  if (r === 'crafted') return '#00aaaa';
  return '#aaaaaa';
};

const getClassName = (weaponType: string) => {
  const map: any = { bow: 'Archer', spear: 'Warrior', wand: 'Mage', dagger: 'Assassin', relik: 'Shaman' };
  return map[weaponType?.toLowerCase()] || 'General';
};

const getWeaponIcon = (weaponType: string) => {
  const sub = weaponType?.toLowerCase();
  if (['bow', 'spear', 'wand', 'dagger', 'relik'].includes(sub)) return `/wynncraft/Items/Weapons/${sub}.png`;
  return '/wynncraft/Items/Weapons/bow.png';
};

// Helper component to calculate stats without lagging the main thread
const BuildCardStats = (props: { buildData: any }) => {
  const stats = createMemo(() => {
    const b = props.buildData;
    if (!b || !b.build || !globalState.isLoaded) return { hp: 0, dps: 0 };
    // Skip stat calculation for crafted items (they don't have full builds)
    if (b.mainCategory === 'Crafted Items') return { hp: 0, dps: 0 };
    const activeItems = [
      b.build.helmet, b.build.chestplate, b.build.leggings, b.build.boots,
      b.build.ring1, b.build.ring2, b.build.bracelet, b.build.necklace,
      b.build.weapon,
      b.build.weaponTome1, b.build.weaponTome2,
      b.build.armorTome1, b.build.armorTome2, b.build.armorTome3, b.build.armorTome4,
      b.build.marathonTome1, b.build.marathonTome2,
      b.build.mysticismTome1, b.build.mysticismTome2,
      b.build.expertiseTome1, b.build.expertiseTome2,
      b.build.guildTome, b.build.lootrunTome
    ].filter(Boolean);
    const agg = aggregateStats(
      activeItems, globalState.sets || {}, b.powders || {},
      b.aspects || [], b.atree || [],
      globalState.aspects || {}, globalState.atree || {},
      [], [], globalState.majid || {}, b.level || 106
    );
    const sp = b.skillpoints || {str:0, dex:0, int:0, def:0, agi:0};
    const activeTotalSpMap = {
      str: Math.max(0, sp.str + agg.spBonuses.str),
      dex: Math.max(0, sp.dex + agg.spBonuses.dex),
      int: Math.max(0, sp.int + agg.spBonuses.int),
      def: Math.max(0, sp.def + agg.spBonuses.def),
      agi: Math.max(0, sp.agi + agg.spBonuses.agi)
    };
    const ehpData = calculateDefenses(agg, activeTotalSpMap, b.level || 106);
    const dmgData = calculateDamages(agg, activeTotalSpMap, b.powders?.weapon || []);
    return { hp: ehpData?.hp || 0, dps: dmgData?.melee?.total || 0 };
  });
  return (
    <div class="flex items-center gap-3 text-xs font-mono mt-2 pt-2 border-t border-slate-700/50">
      <span class="text-[#ff5555]">❤ {stats().hp.toLocaleString(undefined, {maximumFractionDigits: 0})}</span>
      <span class="text-[#55ff55]">🗡 {stats().dps.toLocaleString(undefined, {maximumFractionDigits: 0})}</span>
    </div>
  );
};

export default function SavedBuilds(props: { primaryColor: string, currentPlayer: any, saveProfile: (updates: any) => Promise<void>, setActiveTab: (tab: string) => void, category: 'Builds' | 'Crafted Items', setCategory: (c: 'Builds' | 'Crafted Items') => void }) {
  const [activeFolder, setActiveFolder] = createSignal<string>('');
  // Edit Save Modal
  const [editModalOpen, setEditModalOpen] = createSignal(false);
  const [editTarget, setEditTarget] = createSignal<any>(null);
  const [editName, setEditName] = createSignal('');
  const [editFolder, setEditFolder] = createSignal('');
  // Delete Save Modal
  const [isDeleteModalOpen, setIsDeleteModalOpen] = createSignal(false);
  const [deleteTargetId, setDeleteTargetId] = createSignal<string | null>(null);
  // Rename Folder Modal
  const [isRenameModalOpen, setIsRenameModalOpen] = createSignal(false);
  const [renameOldName, setRenameOldName] = createSignal('');
  const [renameNewName, setRenameNewName] = createSignal('');

  // scoped to the current active category!
  const allFolders = createMemo(() => {
    const builds = props.currentPlayer?.builds || [];
    const folders = new Set<string>();
    builds.forEach((b: any) => {
      const isBuild = b.mainCategory === 'Builds' || !b.mainCategory;
      const isCraft = b.mainCategory === 'Crafted Items';
      if (props.category === 'Builds' && isBuild) {
        if (b.folder && b.folder.trim() !== '') folders.add(b.folder.trim());
      } else if (props.category === 'Crafted Items' && isCraft) {
        if (b.folder && b.folder.trim() !== '') folders.add(b.folder.trim());
      }
    });
    return Array.from(folders).sort();
  });

  const availableFolders = createMemo(() => {
    const builds = props.currentPlayer?.builds || [];
    const filtered = builds.filter((b: any) => b.mainCategory === props.category || (!b.mainCategory && props.category === 'Builds'));
    const folders = new Set<string>();
    let hasUncategorized = false;
    filtered.forEach((b: any) => {
      if (b.folder && b.folder.trim() !== '') folders.add(b.folder.trim());
      else hasUncategorized = true;
    });
    const arr = Array.from(folders).sort();
    if (hasUncategorized) arr.unshift(''); // Add Uncategorized to the top
    return arr;
  });

  createEffect(() => {
    const folders = availableFolders();
    if (folders.length > 0 && !folders.includes(activeFolder())) {
      setActiveFolder(folders[0]);
    }
  });

  const displayedBuilds = createMemo(() => {
    const builds = props.currentPlayer?.builds || [];
    return builds.filter((b: any) =>
      (b.mainCategory === props.category || (!b.mainCategory && props.category === 'Builds')) &&
      ((b.folder || '').trim() === activeFolder())
    );
  });

  const handleLoad = (build: any) => {
    loadBuildIntoBuilder(build);
    props.setActiveTab('builder');
  };

  const openEdit = (build: any) => {
    setEditTarget(build);
    setEditName(build.name || '');
    setEditFolder(build.folder || '');
    setEditModalOpen(true);
  };

  const saveEdit = async () => {
    const target = editTarget();
    if (!target) return;
    try {
      const builds = props.currentPlayer?.builds || [];
      const updated = builds.map((b: any) => {
        if (b.id === target.id) {
          return { ...b, name: editName().trim() || 'Unnamed Build', folder: editFolder().trim() };
        }
        return b;
      });
      await props.saveProfile({ builds: updated });
    } finally {
      setEditModalOpen(false);
    }
  };

  const promptRenameFolder = (oldName: string) => {
    if (!oldName && oldName !== '') return;
    setRenameOldName(oldName);
    setRenameNewName(oldName);
    setIsRenameModalOpen(true);
  };

  const executeRenameFolder = async () => {
    const oldName = renameOldName();
    const newName = renameNewName().trim();
    try {
      if (newName === oldName) return;
      const builds = props.currentPlayer?.builds || [];
      const updated = builds.map((b: any) => {
        if ((b.folder || '').trim() === oldName) return { ...b, folder: newName };
        return b;
      });
      await props.saveProfile({ builds: updated });
      setActiveFolder(newName);
    } finally {
      setIsRenameModalOpen(false);
    }
  };

  const promptDelete = (id: string) => {
    setDeleteTargetId(id);
    setIsDeleteModalOpen(true);
  };

  const executeDelete = async () => {
    const id = deleteTargetId();
    if (!id) return;
    try {
      const currentBuilds = props.currentPlayer?.builds || [];
      await props.saveProfile({ builds: currentBuilds.filter((b: any) => b.id !== id) });
    } finally {
      setIsDeleteModalOpen(false);
      setDeleteTargetId(null);
    }
  };

  const formatDate = (isoString: string) => {
    if (!isoString) return 'Unknown Date';
    const d = new Date(isoString);
    return d.toLocaleDateString() + ' ' + d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  return (
    <div class="h-full w-full animate-fade-in pb-12 flex flex-col space-y-6">
      <style>
        {`.font-wynncraft { font-family: 'WynncraftFont', sans-serif; letter-spacing: 0.5px; }`}
      </style>

      {/* DELETE CONFIRMATION MODAL */}
      <Show when={isDeleteModalOpen()}>
        <div class="fixed inset-0 z-[200] flex items-center justify-center bg-black/60 backdrop-blur-sm" onClick={() => setIsDeleteModalOpen(false)}>
          <div class="bg-[#181a1b] border border-[#2e3033] rounded-lg p-6 shadow-2xl flex flex-col gap-4 w-full max-w-sm mx-4" onClick={e => e.stopPropagation()}>
            <div class="flex justify-between items-center mb-2">
              <h3 class="text-white font-bold tracking-widest uppercase flex items-center gap-2">
                <Trash2 size={18} class="text-rose-400" /> Delete Save
              </h3>
              <button onClick={() => setIsDeleteModalOpen(false)} class="text-slate-400 hover:text-white"><X size={18}/></button>
            </div>
            <p class="text-sm text-slate-300">Are you sure you want to permanently delete this save? This action cannot be undone.</p>
            <div class="flex justify-end gap-2 mt-4 pt-4 border-t border-[#333]">
              <button class="px-4 py-2 text-xs font-bold bg-[#222] border border-[#444] rounded hover:bg-[#333] text-white transition-colors" onClick={() => setIsDeleteModalOpen(false)}>Cancel</button>
              <button class="px-4 py-2 text-xs font-bold rounded bg-rose-600/20 text-rose-400 border border-rose-500/50 hover:bg-rose-600/40 transition-colors" onClick={executeDelete}>Delete</button>
            </div>
          </div>
        </div>
      </Show>

      {/* RENAME FOLDER MODAL */}
      <Show when={isRenameModalOpen()}>
        <div class="fixed inset-0 z-[200] flex items-center justify-center bg-black/60 backdrop-blur-sm" onClick={() => setIsRenameModalOpen(false)}>
          <div class="bg-[#181a1b] border border-[#2e3033] rounded-lg p-6 shadow-2xl flex flex-col gap-4 w-full max-w-sm mx-4" onClick={e => e.stopPropagation()}>
            <div class="flex justify-between items-center mb-2">
              <h3 class="text-white font-bold tracking-widest uppercase flex items-center gap-2">
                <Edit size={18} class="text-blue-400" /> Rename Folder
              </h3>
              <button onClick={() => setIsRenameModalOpen(false)} class="text-slate-400 hover:text-white"><X size={18}/></button>
            </div>
            <div class="flex flex-col gap-1">
              <label class="text-xs text-slate-400 font-semibold">New Folder Name</label>
              <input
                type="text"
                value={renameNewName()}
                onInput={e => setRenameNewName(e.currentTarget.value)}
                class="bg-[#111] border border-[#444] text-white rounded py-2 px-3 text-sm focus:outline-none focus:border-slate-400"
                autofocus
              />
            </div>
            <div class="flex justify-end gap-2 mt-4 pt-4 border-t border-[#333]">
              <button class="px-4 py-2 text-xs font-bold bg-[#222] border border-[#444] rounded hover:bg-[#333] text-white transition-colors" onClick={() => setIsRenameModalOpen(false)}>Cancel</button>
              <button class="px-4 py-2 text-xs font-bold rounded bg-blue-600/20 text-blue-400 border border-blue-500/50 hover:bg-blue-600/40 transition-colors" onClick={executeRenameFolder}>Rename</button>
            </div>
          </div>
        </div>
      </Show>

      {/* EDIT SAVE MODAL */}
      <Show when={editModalOpen()}>
        <div class="fixed inset-0 z-[200] flex items-center justify-center bg-black/60 backdrop-blur-sm" onClick={() => setEditModalOpen(false)}>
          <div class="bg-[#181a1b] border border-[#2e3033] rounded-xl p-6 shadow-2xl flex flex-col gap-4 font-sans w-full max-w-sm mx-4" onClick={e => e.stopPropagation()}>
            <div class="flex justify-between items-center mb-2">
              <h3 class="text-white font-bold tracking-widest uppercase">Edit Save</h3>
              <button onClick={() => setEditModalOpen(false)} class="text-slate-400 hover:text-white"><X size={18}/></button>
            </div>
            <div class="flex flex-col gap-1">
              <label class="text-xs text-slate-400 font-semibold">Name</label>
              <input type="text" value={editName()} onInput={e => setEditName(e.currentTarget.value)} class="bg-[#111] border border-[#444] text-white rounded py-2 px-3 text-sm focus:outline-none focus:border-slate-400" autofocus />
            </div>
            <div class="flex flex-col gap-1 mt-4">
              <label class="text-xs text-slate-400 font-semibold uppercase tracking-wider mb-1">Move to Folder</label>
              <div class="flex flex-wrap gap-2 mb-2">
                <button
                  onClick={() => setEditFolder('')}
                  class={`px-3 py-1.5 text-xs font-bold rounded-lg border transition-colors ${editFolder() === '' ? 'shadow-sm' : 'bg-[#111] text-slate-400 border-[#333] hover:text-white'}`}
                  style={editFolder() === '' ? { "background-color": `${props.primaryColor}33`, "border-color": `${props.primaryColor}80`, color: props.primaryColor } : {}}
                >
                  Uncategorized
                </button>
                <For each={allFolders().filter(f => f !== '')}>{f => (
                  <button
                    onClick={() => setEditFolder(f)}
                    class={`px-3 py-1.5 text-xs font-bold rounded-lg border transition-colors ${editFolder() === f ? 'shadow-sm' : 'bg-[#111] text-slate-400 border-[#333] hover:text-white'}`}
                    style={editFolder() === f ? { "background-color": `${props.primaryColor}33`, "border-color": `${props.primaryColor}80`, color: props.primaryColor } : {}}
                  >
                    {f}
                  </button>
                )}</For>
              </div>
              <input
                type="text"
                placeholder="Or type a new folder name..."
                value={editFolder()}
                onInput={e => setEditFolder(e.currentTarget.value)}
                class="w-full bg-[#111] border border-[#444] text-white rounded py-2 px-3 text-sm focus:outline-none focus:border-slate-400"
              />
            </div>
            <div class="flex justify-end gap-2 mt-4 pt-4 border-t border-[#333]">
              <button class="px-4 py-2 text-xs font-bold bg-[#222] border border-[#444] rounded hover:bg-[#333] text-white transition-colors" onClick={() => setEditModalOpen(false)}>Cancel</button>
              <button class="px-4 py-2 text-xs font-bold rounded bg-emerald-600/20 text-emerald-400 border border-emerald-500/50 hover:bg-emerald-600/40 transition-colors" onClick={saveEdit}>Save Changes</button>
            </div>
          </div>
        </div>
      </Show>

      {/* Header & Main Tabs */}
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-[#0f172a]/80 backdrop-blur-md border border-[#1e293b]/80 p-5 rounded-xl shadow-xl">
        <div class="flex items-center gap-4">
          <div class="p-3 rounded-lg shadow-inner text-white flex items-center justify-center" style={{ "background-color": `${props.primaryColor}33`, "border-color": props.primaryColor }}>
            <img src="/wynncraft/Items/Etc/Saved.png" class="w-7 h-7 object-contain drop-shadow-md" style={{ "image-rendering": "pixelated" }} />
          </div>
          <div>
            <h2 class="text-2xl font-bold text-slate-100 drop-shadow-md">Saved Loadouts</h2>
            <p class="text-sm text-slate-400 font-semibold">Organize and manage your profile saves.</p>
          </div>
        </div>
        <div class="flex bg-[#020617]/50 p-1.5 rounded-lg border border-slate-700/50">
          <button
            onClick={() => { props.setCategory('Builds'); setActiveFolder(''); }}
            class={`px-6 py-2 text-sm font-bold rounded-md transition-colors ${props.category === 'Builds' ? 'bg-[#1e293b] text-white shadow-sm' : 'text-slate-400 hover:text-slate-200'}`}
          >
            Full Builds
          </button>
          <button
            onClick={() => { props.setCategory('Crafted Items'); setActiveFolder(''); }}
            class={`px-6 py-2 text-sm font-bold rounded-md transition-colors ${props.category === 'Crafted Items' ? 'bg-[#1e293b] text-white shadow-sm' : 'text-slate-400 hover:text-slate-200'}`}
          >
            Crafted Items
          </button>
        </div>
      </div>

      <div class="flex flex-col lg:flex-row gap-6 flex-1 min-h-0">
        {/* Sidebar: Folders */}
        <div class="w-full lg:w-64 shrink-0 flex flex-col gap-2">
          <h3 class="text-xs font-bold text-slate-500 uppercase tracking-widest px-2 mb-1">Folders</h3>
          <For each={availableFolders()}>{(folder) => (
            <button
              onClick={() => setActiveFolder(folder)}
              class={`group flex items-center justify-between px-4 py-3 rounded-xl border transition-all duration-200 text-left ${activeFolder() === folder ? 'bg-[#1e293b] border-slate-600 shadow-lg text-white' : 'bg-[#0f172a]/50 border-transparent text-slate-400 hover:bg-[#1e293b] hover:text-slate-200'}`}
            >
              <div class="flex items-center gap-3 overflow-hidden">
                <Folder size={18} class={`shrink-0 ${activeFolder() === folder ? '' : 'opacity-70'}`} style={activeFolder() === folder ? { color: props.primaryColor } : {}} />
                <span class="font-semibold text-sm truncate">{folder || 'Uncategorized'}</span>
              </div>
              <div class="flex items-center gap-1 shrink-0">
                <Show when={folder !== '' && activeFolder() === folder}>
                  <div class="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity mr-2">
                    <div onClick={(e) => { e.stopPropagation(); promptRenameFolder(folder); }} class="p-1 hover:bg-blue-500/20 text-blue-400 rounded transition-colors" title="Rename Folder"><Edit size={14}/></div>
                  </div>
                </Show>
                <Show when={activeFolder() === folder}>
                  <ChevronRight size={16} class="opacity-50 shrink-0" />
                </Show>
              </div>
            </button>
          )}</For>
        </div>

        {/* Main Grid: Saves */}
        <div class="flex-1 bg-[#0f172a]/30 rounded-xl border border-slate-700/30 p-5 overflow-y-auto custom-scrollbar">
          <Show when={displayedBuilds().length > 0} fallback={
            <div class="h-full flex flex-col items-center justify-center text-slate-500 font-semibold uppercase tracking-widest min-h-[400px]">
              <Folder size={48} class="mb-4 opacity-30" />
              <span>No saves found in this folder.</span>
            </div>
          }>
            <div class={props.category === 'Crafted Items' ? "columns-1 2xl:columns-2 gap-8 space-y-8 pb-8 w-full" : "grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5 items-start"}>
              <For each={displayedBuilds()}>{(build: any) => (
                <Show
                  when={props.category === 'Crafted Items'}
                  fallback={
                    <div class="bg-[#0f172a]/90 backdrop-blur-md border border-[#1e293b] hover:border-slate-500/80 transition-colors duration-300 rounded-xl p-5 shadow-xl flex flex-col gap-4 group h-fit">
                      <div class="flex justify-between items-start gap-2 border-b border-slate-700/50 pb-3">
                        <div class="flex flex-col min-w-0">
                          <h3 class="text-lg font-bold text-white truncate drop-shadow-sm" title={build.name}>{build.name}</h3>
                          <span class="text-[10px] text-slate-400 font-bold uppercase tracking-wider flex items-center gap-1.5 mt-0.5">
                            <img src={getWeaponIcon(build.build?.weapon?.subType)} class="w-3 h-3 object-contain drop-shadow-md" style={{"image-rendering":"pixelated"}} />
                            <span style={{ color: props.primaryColor }}>{getClassName(build.build?.weapon?.subType || build.build?.weapon?.classRequirement)}</span> • Lv. {build.level || '?'}
                          </span>
                        </div>
                        <div class="flex gap-1 shrink-0">
                          <button onClick={() => openEdit(build)} class="text-blue-400 hover:text-white bg-blue-500/10 hover:bg-blue-500 p-2 rounded-lg transition-colors border border-blue-500/30 hover:border-blue-500 shadow-sm" title="Edit Save">
                            <Edit size={16} />
                          </button>
                          <button onClick={() => promptDelete(build.id)} class="text-rose-400 hover:text-white bg-rose-500/10 hover:bg-rose-500 p-2 rounded-lg transition-colors border border-rose-500/30 hover:border-rose-500 shadow-sm" title="Delete Save">
                            <Trash2 size={16} />
                          </button>
                        </div>
                      </div>
                      {/* Equipped Items List */}
                      <div class="flex flex-col gap-1.5 mt-1 bg-black/20 p-3 rounded-lg border border-slate-800/50 flex-1 overflow-y-auto custom-scrollbar">
                        <For each={['helmet', 'chestplate', 'leggings', 'boots', 'ring1', 'ring2', 'bracelet', 'necklace', 'weapon']}>
                          {(slot) => {
                            const item = build.build?.[slot];
                            if (!item) return null;
                            return (
                              <div class="flex items-center gap-2 shrink-0">
                                <img src={getSlotImage(slot, item)} class="w-[18px] h-[18px] object-contain drop-shadow-sm" style={{"image-rendering":"pixelated"}} />
                                <span class="text-[13px] font-wynncraft truncate leading-tight mt-0.5" style={{color: getRarityColor(item.rarity || item.tier)}}>{item.displayName || item.name}</span>
                              </div>
                            )
                          }}
                        </For>
                      </div>
                      <BuildCardStats buildData={build} />
                      <div class="mt-auto pt-2 flex flex-col gap-2">
                        <div class="text-[10px] text-slate-500 font-semibold text-center uppercase tracking-widest">
                          Saved: {formatDate(build.createdAt)}
                        </div>
                        <button onClick={() => handleLoad(build)} class="w-full text-center bg-[#1e293b]/50 text-slate-300 text-xs font-bold py-2.5 rounded-lg border border-slate-700/50 shadow-inner hover:bg-[#1e293b] hover:text-white transition-colors">
                          Load into Builder
                        </button>
                      </div>
                    </div>
                  }
                >
                  <div class="w-full flex justify-center break-inside-avoid relative group mt-8 first:mt-0">
                    <WynncraftCard item={build.build} />
                    <div class="absolute top-4 right-4 flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity z-50">
                      <button onClick={() => openEdit(build)} class="text-blue-400 hover:text-white bg-[#111] hover:bg-blue-600 p-2 rounded-lg transition-colors border border-blue-500/50 shadow-sm" title="Edit Save">
                        <Edit size={16} />
                      </button>
                      <button onClick={() => promptDelete(build.id)} class="text-rose-400 hover:text-white bg-[#111] hover:bg-rose-600 p-2 rounded-lg transition-colors border border-rose-500/50 shadow-sm" title="Delete Save">
                        <Trash2 size={16} />
                      </button>
                    </div>
                    <div class="absolute -bottom-6 left-0 right-0 text-[10px] text-slate-500 font-semibold text-center uppercase tracking-widest">
                      Saved: {formatDate(build.createdAt)}
                    </div>
                  </div>
                </Show>
              )}</For>
            </div>
          </Show>
        </div>
      </div>
    </div>
  );
}