// src/components/SavedBuilds.tsx
// Restyled with the shared Kit. Cards read the engine-calculated summary;
// crafted items can be sent back into Crafting with their ingredients.
import { createSignal, createMemo, createEffect, Show, For } from 'solid-js';
import { Trash2, Folder, ChevronRight, Edit, X, Hammer, Search } from 'lucide-solid';
import { loadBuildIntoBuilder } from './Builder';
import { loadCraftIntoCrafting } from './Crafting';
import WynncraftCard from './WynncraftCard';
import { KitStyles, Hero, Panel, TabPill, EmptyState } from './Kit';

const getSlotImage = (slotType: string, item: any) => {
  if (item) {
    const sub = String(item.subType || '').toLowerCase();
    const type = String(item.type || '').toLowerCase();
    if (type === 'weapon' || ['bow', 'spear', 'wand', 'dagger', 'relik'].includes(sub)) return `/wynncraft/Items/Weapons/${sub || 'wand'}.png`;
    if (type === 'armour' || type === 'armor' || ['helmet', 'chestplate', 'leggings', 'boots'].includes(sub)) return `/wynncraft/Items/Armours/${sub || 'chestplate'}.png`;
    if (type === 'accessory' || ['ring', 'necklace', 'bracelet'].includes(sub)) return `/wynncraft/Items/Accessories/${sub || 'ring'}.png`;
  }
  if (['helmet', 'chestplate', 'leggings', 'boots'].includes(slotType)) return `/wynncraft/Items/Armours/${slotType}.png`;
  if (slotType.startsWith('ring')) return '/wynncraft/Items/Accessories/ring.png';
  if (slotType === 'bracelet' || slotType === 'necklace') return `/wynncraft/Items/Accessories/${slotType}.png`;
  if (slotType === 'weapon') return '/wynncraft/Items/Weapons/spear.png';
  return '/wynncraft/Items/Frame/square.png';
};
const getRarityColor = (r: string) => ({ unique: '#ffff55', rare: '#ff55ff', legendary: '#55ffff', fabled: '#ff5555', mythic: '#aa00aa', set: '#55ff55', crafted: '#00aaaa' } as any)[String(r || 'normal').toLowerCase()] || '#aaaaaa';
const getClassName = (w: string) => ({ bow: 'Archer', spear: 'Warrior', wand: 'Mage', dagger: 'Assassin', relik: 'Shaman' } as any)[w?.toLowerCase()] || 'General';
const getWeaponIcon = (w: string) => { const s = w?.toLowerCase(); return ['bow', 'spear', 'wand', 'dagger', 'relik'].includes(s) ? `/wynncraft/Items/Weapons/${s}.png` : '/wynncraft/Items/Weapons/bow.png'; };

const BuildCardStats = (props: { buildData: any }) => {
  const stats = createMemo(() => {
    const s = props.buildData?.summary; const hp = Number(s?.hp); const dps = Number(s?.dps);
    const has = !!s && isFinite(hp) && isFinite(dps) && (hp > 0 || dps > 0);
    return { has, hp: has ? hp : 0, dps: has ? dps : 0 };
  });
  const n = (v: number) => v.toLocaleString(undefined, { maximumFractionDigits: 0 });
  return (
    <div class="flex items-center gap-3 text-xs font-mono mt-2 pt-2 border-t border-[#1e293b]">
      <Show when={stats().has} fallback={<span class="text-[10px] font-sans font-semibold text-slate-500" title="Load this build into Build Maker and save it once to store its stats.">Stats not stored yet - load & re-save</span>}>
        <span class="text-[#ff5555]">♥ {n(stats().hp)}</span>
        <span class="text-[#55ff55]">⚔ {n(stats().dps)}</span>
      </Show>
    </div>
  );
};

const [search, setSearch] = createSignal('');

export default function SavedBuilds(props: {
  primaryColor: string; currentPlayer: any; saveProfile: (u: any) => Promise<void>;
  setActiveTab: (t: string) => void; category: 'Builds' | 'Crafted Items'; setCategory: (c: 'Builds' | 'Crafted Items') => void;
}) {
  const P = () => props.primaryColor || '#4f46e5';
  const [activeFolder, setActiveFolder] = createSignal<string>('');
  const [editModalOpen, setEditModalOpen] = createSignal(false);
  const [editTarget, setEditTarget] = createSignal<any>(null);
  const [editName, setEditName] = createSignal('');
  const [editFolder, setEditFolder] = createSignal('');
  const [isDeleteModalOpen, setIsDeleteModalOpen] = createSignal(false);
  const [deleteTargetId, setDeleteTargetId] = createSignal<string | null>(null);
  const [isRenameModalOpen, setIsRenameModalOpen] = createSignal(false);
  const [renameOldName, setRenameOldName] = createSignal('');
  const [renameNewName, setRenameNewName] = createSignal('');

  const allFolders = createMemo(() => {
    const builds = props.currentPlayer?.builds || []; const folders = new Set<string>();
    builds.forEach((b: any) => {
      const isBuild = b.mainCategory === 'Builds' || !b.mainCategory; const isCraft = b.mainCategory === 'Crafted Items';
      if (((props.category === 'Builds' && isBuild) || (props.category === 'Crafted Items' && isCraft)) && b.folder?.trim()) folders.add(b.folder.trim());
    });
    return Array.from(folders).sort();
  });
  const availableFolders = createMemo(() => {
    const builds = (props.currentPlayer?.builds || []).filter((b: any) => b.mainCategory === props.category || (!b.mainCategory && props.category === 'Builds'));
    const folders = new Set<string>(); let hasUncat = false;
    builds.forEach((b: any) => { if (b.folder?.trim()) folders.add(b.folder.trim()); else hasUncat = true; });
    const arr = Array.from(folders).sort(); if (hasUncat) arr.unshift(''); return arr;
  });
  createEffect(() => { const f = availableFolders(); if (f.length > 0 && !f.includes(activeFolder())) setActiveFolder(f[0]); });

  const displayedBuilds = createMemo(() => {
    const q = search().trim().toLowerCase();
    return (props.currentPlayer?.builds || []).filter((b: any) =>
      (b.mainCategory === props.category || (!b.mainCategory && props.category === 'Builds')) &&
      ((b.folder || '').trim() === activeFolder()) &&
      (!q || String(b.name || '').toLowerCase().includes(q))
    );
  });

  const handleLoad = (b: any) => { loadBuildIntoBuilder(b); props.setActiveTab('builder'); };
  const handleOpenCrafting = (c: any) => { loadCraftIntoCrafting(c); props.setActiveTab('crafting'); };
  const openEdit = (b: any) => { setEditTarget(b); setEditName(b.name || ''); setEditFolder(b.folder || ''); setEditModalOpen(true); };
  const saveEdit = async () => {
    const t = editTarget(); if (!t) return;
    try { await props.saveProfile({ builds: (props.currentPlayer?.builds || []).map((b: any) => b.id === t.id ? { ...b, name: editName().trim() || 'Unnamed Build', folder: editFolder().trim() } : b) }); }
    finally { setEditModalOpen(false); }
  };
  const promptRenameFolder = (old: string) => { setRenameOldName(old); setRenameNewName(old); setIsRenameModalOpen(true); };
  const executeRenameFolder = async () => {
    const old = renameOldName(); const nw = renameNewName().trim();
    try { if (nw === old) return;
      await props.saveProfile({ builds: (props.currentPlayer?.builds || []).map((b: any) => (b.folder || '').trim() === old ? { ...b, folder: nw } : b) });
      setActiveFolder(nw);
    } finally { setIsRenameModalOpen(false); }
  };
  const promptDelete = (id: string) => { setDeleteTargetId(id); setIsDeleteModalOpen(true); };
  const executeDelete = async () => {
    const id = deleteTargetId(); if (!id) return;
    try { await props.saveProfile({ builds: (props.currentPlayer?.builds || []).filter((b: any) => b.id !== id) }); }
    finally { setIsDeleteModalOpen(false); setDeleteTargetId(null); }
  };
  const formatDate = (iso: string) => { if (!iso) return 'Unknown Date'; const d = new Date(iso); return d.toLocaleDateString() + ' ' + d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }); };
  const modalBtn = 'px-4 py-2 text-xs font-bold bg-[#111827] border border-[#334155] rounded-lg hover:bg-[#1e293b] text-white transition-colors';

  return (
    <div class="w-full flex flex-col gap-5 pb-14 font-sans">
      <KitStyles />

      <Show when={isDeleteModalOpen()}>
        <div class="fixed inset-0 z-[200] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4" onClick={() => setIsDeleteModalOpen(false)}>
          <div class="bg-[#0f172a] border border-rose-500/40 rounded-2xl p-6 shadow-2xl flex flex-col gap-4 w-full max-w-sm" onClick={e => e.stopPropagation()}>
            <h3 class="text-white font-black tracking-widest uppercase text-sm flex items-center gap-2"><Trash2 size={17} class="text-rose-400" /> Delete Save</h3>
            <p class="text-sm text-slate-300">Permanently delete this save? This cannot be undone.</p>
            <div class="flex justify-end gap-2 pt-3 border-t border-[#1e293b]"><button class={modalBtn} onClick={() => setIsDeleteModalOpen(false)}>Cancel</button>
              <button class="px-4 py-2 text-xs font-bold rounded-lg bg-rose-600/20 text-rose-300 border border-rose-500/50 hover:bg-rose-600/40" onClick={executeDelete}>Delete</button></div>
          </div>
        </div>
      </Show>
      <Show when={isRenameModalOpen()}>
        <div class="fixed inset-0 z-[200] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4" onClick={() => setIsRenameModalOpen(false)}>
          <div class="bg-[#0f172a] border border-[#334155] rounded-2xl p-6 shadow-2xl flex flex-col gap-4 w-full max-w-sm" onClick={e => e.stopPropagation()}>
            <h3 class="text-white font-black tracking-widest uppercase text-sm flex items-center gap-2"><Edit size={17} class="text-blue-400" /> Rename Folder</h3>
            <input type="text" value={renameNewName()} onInput={e => setRenameNewName(e.currentTarget.value)} class="bg-[#020617] border border-[#334155] text-white rounded-lg py-2 px-3 text-sm focus:outline-none focus:border-slate-400" autofocus />
            <div class="flex justify-end gap-2 pt-3 border-t border-[#1e293b]"><button class={modalBtn} onClick={() => setIsRenameModalOpen(false)}>Cancel</button>
              <button class="px-4 py-2 text-xs font-bold rounded-lg bg-blue-600/20 text-blue-300 border border-blue-500/50 hover:bg-blue-600/40" onClick={executeRenameFolder}>Rename</button></div>
          </div>
        </div>
      </Show>
      <Show when={editModalOpen()}>
        <div class="fixed inset-0 z-[200] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4" onClick={() => setEditModalOpen(false)}>
          <div class="bg-[#0f172a] border border-[#334155] rounded-2xl p-6 shadow-2xl flex flex-col gap-4 w-full max-w-sm" onClick={e => e.stopPropagation()}>
            <h3 class="text-white font-black tracking-widest uppercase text-sm">Edit Save</h3>
            <div class="flex flex-col gap-1"><label class="text-xs text-slate-400 font-semibold">Name</label>
              <input type="text" value={editName()} onInput={e => setEditName(e.currentTarget.value)} class="bg-[#020617] border border-[#334155] text-white rounded-lg py-2 px-3 text-sm focus:outline-none focus:border-slate-400" autofocus /></div>
            <div class="flex flex-col gap-1"><label class="text-xs text-slate-400 font-semibold uppercase tracking-wider">Move to Folder</label>
              <div class="flex flex-wrap gap-2 mb-1">
                <button onClick={() => setEditFolder('')} class="px-3 py-1.5 text-xs font-bold rounded-lg border transition-colors" style={editFolder() === '' ? { 'background-color': `${P()}33`, 'border-color': `${P()}80`, color: P() } : { 'background-color': '#020617', 'border-color': '#334155', color: '#94a3b8' }}>Uncategorized</button>
                <For each={allFolders().filter(f => f !== '')}>{f => (
                  <button onClick={() => setEditFolder(f)} class="px-3 py-1.5 text-xs font-bold rounded-lg border transition-colors" style={editFolder() === f ? { 'background-color': `${P()}33`, 'border-color': `${P()}80`, color: P() } : { 'background-color': '#020617', 'border-color': '#334155', color: '#94a3b8' }}>{f}</button>
                )}</For>
              </div>
              <input type="text" placeholder="Or type a new folder name..." value={editFolder()} onInput={e => setEditFolder(e.currentTarget.value)} class="w-full bg-[#020617] border border-[#334155] text-white rounded-lg py-2 px-3 text-sm focus:outline-none focus:border-slate-400" /></div>
            <div class="flex justify-end gap-2 pt-3 border-t border-[#1e293b]"><button class={modalBtn} onClick={() => setEditModalOpen(false)}>Cancel</button>
              <button class="px-4 py-2 text-xs font-bold rounded-lg bg-emerald-600/20 text-emerald-300 border border-emerald-500/50 hover:bg-emerald-600/40" onClick={saveEdit}>Save Changes</button></div>
          </div>
        </div>
      </Show>

      <Hero img="/wynncraft/Items/Etc/Saved.png" title="Saved Loadouts" sub="Organize and manage your profile saves." accent={P()}
        right={
          <div class="flex items-center gap-2 flex-wrap">
            <div class="relative">
              <Search size={13} class="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-500" />
              <input type="text" placeholder="Search saves…" value={search()} onInput={e => setSearch(e.currentTarget.value)}
                class="w-[170px] bg-[#020617] border border-[#334155] rounded-lg pl-8 pr-3 py-2 text-[12px] font-bold text-white outline-none focus:border-slate-400" />
            </div>
            <TabPill active={props.category === 'Builds'} onClick={() => { props.setCategory('Builds'); setActiveFolder(''); }} accent={P()}>Full Builds</TabPill>
            <TabPill active={props.category === 'Crafted Items'} onClick={() => { props.setCategory('Crafted Items'); setActiveFolder(''); }} accent="#00aaaa">Crafted Items</TabPill>
          </div>
        } />

      <div class="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div class="lg:col-span-3">
          <Panel title="Folders" icon={<Folder size={15} />} accent={P()} bodyClass="flex flex-col gap-1.5">
            <For each={availableFolders()}>{folder => (
              <button onClick={() => setActiveFolder(folder)}
                class="group flex items-center justify-between px-3 py-2.5 rounded-xl border transition-all text-left"
                style={activeFolder() === folder ? { 'border-color': `${P()}66`, background: `${P()}14`, color: '#fff' } : { 'border-color': '#1e293b', background: '#020617', color: '#94a3b8' }}>
                <div class="flex items-center gap-2.5 overflow-hidden">
                  <Folder size={16} class="shrink-0" style={activeFolder() === folder ? { color: P() } : {}} />
                  <span class="font-semibold text-[13px] truncate">{folder || 'Uncategorized'}</span>
                </div>
                <div class="flex items-center gap-1 shrink-0">
                  <Show when={folder !== '' && activeFolder() === folder}>
                    <div onClick={e => { e.stopPropagation(); promptRenameFolder(folder); }} class="p-1 hover:bg-blue-500/20 text-blue-400 rounded opacity-0 group-hover:opacity-100 transition-opacity" title="Rename Folder"><Edit size={13} /></div>
                  </Show>
                  <Show when={activeFolder() === folder}><ChevronRight size={15} class="opacity-50" /></Show>
                </div>
              </button>
            )}</For>
          </Panel>
        </div>

        <div class="lg:col-span-9">
          <Show when={displayedBuilds().length > 0} fallback={
            <EmptyState accent={P()} icon={<Folder size={30} />} title="No saves found" sub={search() ? 'Nothing matches your search in this folder.' : 'Save a build or craft to see it here.'} />
          }>
            <div class={props.category === 'Crafted Items' ? 'columns-1 2xl:columns-2 gap-8 space-y-8 w-full' : 'grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5 items-start'}>
              <For each={displayedBuilds()}>{(build: any) => (
                <Show when={props.category === 'Crafted Items'} fallback={
                  <div class="rounded-2xl border border-[#1e293b] p-4 flex flex-col gap-3 kit-card h-fit" style={{ background: 'linear-gradient(160deg, rgba(15,23,42,.85), rgba(6,10,22,.95))' }}>
                    <div class="flex justify-between items-start gap-2 border-b border-[#1e293b] pb-3">
                      <div class="flex flex-col min-w-0">
                        <h3 class="text-[15px] font-bold text-white truncate" title={build.name}>{build.name}</h3>
                        <span class="text-[10px] text-slate-400 font-bold uppercase tracking-wider flex items-center gap-1.5 mt-0.5">
                          <img src={getWeaponIcon(build.build?.weapon?.subType)} class="w-3 h-3 object-contain" style={{ 'image-rendering': 'pixelated' }} />
                          <span style={{ color: P() }}>{getClassName(build.build?.weapon?.subType || build.build?.weapon?.classRequirement)}</span> · Lv. {build.level || '?'}
                        </span>
                      </div>
                      <div class="flex gap-1 shrink-0">
                        <button onClick={() => openEdit(build)} class="text-blue-400 hover:text-white bg-blue-500/10 hover:bg-blue-500 p-2 rounded-lg border border-blue-500/30" title="Edit"><Edit size={15} /></button>
                        <button onClick={() => promptDelete(build.id)} class="text-rose-400 hover:text-white bg-rose-500/10 hover:bg-rose-500 p-2 rounded-lg border border-rose-500/30" title="Delete"><Trash2 size={15} /></button>
                      </div>
                    </div>
                    <div class="flex flex-col gap-1.5 bg-black/20 p-3 rounded-lg border border-[#1e293b] flex-1 overflow-y-auto kit-scroll max-h-[240px]">
                      <For each={['helmet', 'chestplate', 'leggings', 'boots', 'ring1', 'ring2', 'bracelet', 'necklace', 'weapon']}>{slot => {
                        const item = build.build?.[slot]; if (!item) return null;
                        return (<div class="flex items-center gap-2 shrink-0">
                          <img src={getSlotImage(slot, item)} class="w-[18px] h-[18px] object-contain" style={{ 'image-rendering': 'pixelated' }} />
                          <span class="text-[13px] font-wynncraft truncate leading-tight mt-0.5" style={{ color: getRarityColor(item.rarity || item.tier) }}>{item.displayName || item.name}</span>
                        </div>);
                      }}</For>
                    </div>
                    <BuildCardStats buildData={build} />
                    <div class="mt-auto pt-2 flex flex-col gap-2">
                      <div class="text-[10px] text-slate-500 font-semibold text-center uppercase tracking-widest">Saved: {formatDate(build.createdAt)}</div>
                      <button onClick={() => handleLoad(build)} class="w-full text-center bg-[#020617] text-slate-300 text-xs font-bold py-2.5 rounded-lg border border-[#334155] hover:bg-[#1e293b] hover:text-white transition-colors">Load into Builder</button>
                    </div>
                  </div>
                }>
                  <div class="w-full break-inside-avoid relative group mt-8 first:mt-0 flex flex-col gap-2.5">
                    <div class="relative w-full flex justify-center">
                      <WynncraftCard item={build.build} />
                      <div class="absolute top-4 right-4 flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity z-50">
                        <button onClick={() => handleOpenCrafting(build)} class="text-amber-300 hover:text-white bg-[#111] hover:bg-amber-600 p-2 rounded-lg border border-amber-500/50" title="Open in Crafting"><Hammer size={15} /></button>
                        <button onClick={() => openEdit(build)} class="text-blue-400 hover:text-white bg-[#111] hover:bg-blue-600 p-2 rounded-lg border border-blue-500/50" title="Edit"><Edit size={15} /></button>
                        <button onClick={() => promptDelete(build.id)} class="text-rose-400 hover:text-white bg-[#111] hover:bg-rose-600 p-2 rounded-lg border border-rose-500/50" title="Delete"><Trash2 size={15} /></button>
                      </div>
                    </div>
                    <button onClick={() => handleOpenCrafting(build)} class="w-full flex items-center justify-center gap-2 bg-amber-500/10 text-amber-300 text-xs font-bold py-2.5 rounded-lg border border-amber-500/40 hover:bg-amber-500/25 hover:text-white transition-colors" title="Load this craft, recipe and ingredients into Crafting"><Hammer size={14} /> Open in Crafting</button>
                    <div class="text-[10px] text-slate-500 font-semibold text-center uppercase tracking-widest">Saved: {formatDate(build.createdAt)}</div>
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