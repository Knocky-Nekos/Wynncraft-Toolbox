// src/App.tsx
import { createSignal, createEffect, onMount, Show, For, createMemo } from 'solid-js';
import {
  Menu, User, Database, RefreshCw,
  CheckCircle, Plus, Download, Upload, Palette, Image as ImageIcon, Sliders, Users, Trash2,
  Camera, Save, HardDrive, FolderOpen, FolderInput, RotateCcw,
  FileJson, AlertTriangle, X, ChevronUp, Flame, Sword, Shield, Hammer, PawPrint, Gamepad2
} from 'lucide-solid';
import { globalState, loadDatabaseIntoStore } from './store/itemStore';
import { showToast } from './store/toastStore';
import Toaster from './components/Toaster';
import { flatCount } from './engine/wynnbuilderEncoding';
import { PlayerProfile, Theme } from './types/wynncraft';
import Catalogue from './components/Catalogue';
import Builder from './components/Builder';
import SavedBuilds from './components/SavedBuilds';
import Crafting from './components/Crafting';
import Mounts from './components/Mounts';
import Materials from './components/Materials';
import Raids from './components/Raids';
import Annihilation from './components/Annihilation';
import Wynndle from './components/Wynndle';
import { aggregateStats, calculateDefenses, calculateDamages } from './engine/WynnbuilderCalc';

const defaultTheme: Theme = { primaryColor: '#4f46e5', bgImage: '', bgBlur: 8 };
const MOUNT_STATS = ["Speed", "Acceleration", "Altitude", "Energy", "Handling", "Toughness", "Boost", "Training"];

const DB_FILE_LABELS: Record<string, string> = {
  items: 'Items', ingredients: 'Ingredients', recipes: 'Recipes', sets: 'Sets',
  atree: 'Ability Tree', aspects: 'Aspects', majid: 'Major IDs',
  wb_items: 'WB Item IDs', wb_tomes: 'WB Tome IDs', wb_consts: 'WB Encode Consts'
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

const BuildCardStats = (props: { buildData: any }) => {
  const stats = createMemo(() => {
    const b = props.buildData;
    if (!b || !b.build || !globalState.isLoaded) return { hp: 0, dps: 0 };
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

export default function App() {
  // ================= GLOBAL PATCHES (run once) =================
  if (typeof window !== 'undefined' && !(window as any).__toolboxPatched) {
    (window as any).__toolboxPatched = true;

    // 1) Native alert() -> in-app toast (no more blocking popups / freezes)
    window.alert = (message?: any) => {
      const text = String(message ?? '');
      const l = text.toLowerCase();
      const type: 'success' | 'error' | 'info' =
        (l.includes('fail') || l.includes('invalid') || l.includes('error') || l.includes('missing') || l.includes('unknown') || l.includes('empty')) ? 'error'
        : (l.includes('copied') || l.includes('success') || l.includes('imported')) ? 'success'
        : 'info';
      showToast(text, type);
    };

    // 2) Clipboard with guaranteed fallback (Electron-safe)
    const fallbackCopy = (text: string) => {
      try {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.focus();
        ta.select();
        const ok = document.execCommand('copy');
        document.body.removeChild(ta);
        return ok;
      } catch { return false; }
    };
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        const orig = navigator.clipboard.writeText.bind(navigator.clipboard);
        (navigator.clipboard as any).writeText = (t: string) =>
          orig(t).catch(() => { fallbackCopy(t); });
      } else {
        (navigator as any).clipboard = { writeText: (t: string) => Promise.resolve(fallbackCopy(t)) };
      }
    } catch (e) { /* keep going */ }
  }

  const [activeTab, setActiveTab] = createSignal<string>('dashboard');
  const [isMobileMenuOpen, setIsMobileMenuOpen] = createSignal(false);
  const [savedBuildsCategory, setSavedBuildsCategory] = createSignal<'Builds' | 'Crafted Items'>('Builds');
  const [mountsTab, setMountsTab] = createSignal<'breeding' | 'feeding' | 'saved'>('feeding');
  const [isProfileMenuOpen, setIsProfileMenuOpen] = createSignal(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = createSignal(false);
  const [isSaving, setIsSaving] = createSignal(false);

  const [appAlertOpen, setAppAlertOpen] = createSignal(false);
  const [appAlertMessage, setAppAlertMessage] = createSignal('');
  const [appConfirmOpen, setAppConfirmOpen] = createSignal(false);
  const [appConfirmMessage, setAppConfirmMessage] = createSignal('');
  const [appConfirmCallback, setAppConfirmCallback] = createSignal<(() => void) | null>(null);

  const showAlert = (msg: string) => { setAppAlertMessage(msg); setAppAlertOpen(true); };
  const showConfirm = (msg: string, cb: () => void) => { setAppConfirmMessage(msg); setAppConfirmCallback(() => cb); setAppConfirmOpen(true); };
  const handleConfirmAction = () => { const cb = appConfirmCallback(); if (cb) cb(); setAppConfirmOpen(false); setAppConfirmCallback(null); };

  const [players, setPlayers] = createSignal<PlayerProfile[]>([
    { id: 'p1', name: 'New Player', profilePic: '', theme: { ...defaultTheme }, builds: [], mounts: [] }
  ]);
  const [activePlayerId, setActivePlayerId] = createSignal<string>('p1');
  const [storageInfo, setStorageInfo] = createSignal({ path: '', isCustom: false });

  const fetchStorageInfo = async () => {
    const res = await window.wynnApi.getStoragePathInfo();
    if (res.success) setStorageInfo({ path: res.path, isCustom: res.isCustom });
  };

  onMount(async () => {
    loadDatabaseIntoStore();
    fetchStorageInfo();
    const res = await window.wynnApi.loadProfiles();
    if (res.success && res.data) {
      const safePlayers = res.data.players.map((p: any) => ({...p, mounts: p.mounts || [], builds: p.builds || []}));
      setPlayers(safePlayers);
      if (safePlayers.some((p: PlayerProfile) => p.id === res.data.activePlayerId)) setActivePlayerId(res.data.activePlayerId);
      else setActivePlayerId(safePlayers[0].id);
    }
  });

  const currentPlayer = () => players().find(p => p.id === activePlayerId()) || players()[0];
  const savedBuilds = createMemo(() => (currentPlayer().builds || []).filter((b: any) => b.mainCategory === 'Builds' || !b.mainCategory));
  const craftedItems = createMemo(() => (currentPlayer().builds || []).filter((b: any) => b.mainCategory === 'Crafted Items'));
  const mounts = createMemo(() => currentPlayer().mounts || []);
  const wynndleData = createMemo(() => (currentPlayer() as any).wynndle || { weapon: {streak: 0, maxStreak: 0}, armor: {streak: 0, maxStreak: 0} });

  const craftedItemCounts = createMemo(() => {
    const counts: Record<string, number> = {};
    craftedItems().forEach((craft: any) => {
      const cat = craft.category || 'Unknown';
      counts[cat] = (counts[cat] || 0) + 1;
    });
    return Object.entries(counts).sort((a, b) => b[1] - a[1]);
  });

  const getCraftCategoryIcon = (cat: string) => {
    const lower = cat.toLowerCase();
    if (['potion', 'scroll', 'food'].includes(lower)) return `/wynncraft/Items/Materials/${lower}.png`;
    if (['bow', 'spear', 'wand', 'dagger', 'relik'].includes(lower)) return `/wynncraft/Items/Weapons/${lower}.png`;
    if (['helmet', 'chestplate', 'leggings', 'boots'].includes(lower)) return `/wynncraft/Items/Armours/${lower}.png`;
    if (['ring', 'bracelet', 'necklace'].includes(lower)) return `/wynncraft/Items/Accessories/${lower}.png`;
    return '/wynncraft/Items/Ingredient/ingredient.png';
  };

  const updatePlayer = async (updates: Partial<PlayerProfile>) => {
    const updatedPlayers = players().map(p => p.id === activePlayerId() ? { ...p, ...updates } : p);
    setPlayers(updatedPlayers);
    await window.wynnApi.saveProfiles({ players: updatedPlayers, activePlayerId: activePlayerId() });
  };

  const saveProfileData = async (updates: any) => {
    const updatedPlayers = players().map(p => p.id === activePlayerId() ? { ...p, ...updates } : p);
    setPlayers(updatedPlayers);
    await window.wynnApi.saveProfiles({ players: updatedPlayers, activePlayerId: activePlayerId() });
  };

  const handleSwitchPlayer = async (id: string) => {
    setActivePlayerId(id);
    setIsProfileMenuOpen(false);
    await window.wynnApi.saveProfiles({ players: players(), activePlayerId: id });
  };

  const createNewPlayer = async () => {
    const newId = 'p_' + Date.now();
    const newPlayer: PlayerProfile = { id: newId, name: 'New Player', profilePic: '', theme: { ...defaultTheme }, builds: [], mounts: [] };
    const newPlayersList = [...players(), newPlayer];
    setPlayers(newPlayersList);
    setActivePlayerId(newId);
    await window.wynnApi.saveProfiles({ players: newPlayersList, activePlayerId: newId });
  };

  const promptDeletePlayer = () => {
    if (players().length <= 1) { showAlert("You must have at least one player profile!"); return; }
    setIsDeleteModalOpen(true);
  };

  const confirmDeletePlayer = async () => {
    const newPlayers = players().filter(p => p.id !== activePlayerId());
    const newActiveId = newPlayers[0].id;
    setPlayers(newPlayers);
    setActivePlayerId(newActiveId);
    setIsDeleteModalOpen(false);
    await window.wynnApi.saveProfiles({ players: newPlayers, activePlayerId: newActiveId });
  };

  const handleSaveToDisk = async () => {
    setIsSaving(true);
    await window.wynnApi.saveProfiles({ players: players(), activePlayerId: activePlayerId() });
    setTimeout(() => setIsSaving(false), 600);
  };

  const handleOpenFolder = async () => await window.wynnApi.openStorageFolder();

  const handleChangeStorageFolder = async () => {
    const res = await window.wynnApi.changeStoragePath();
    if (res.success && res.path) {
      await fetchStorageInfo();
      loadDatabaseIntoStore();
      const profileRes = await window.wynnApi.loadProfiles();
      if (profileRes.success && profileRes.data) {
        const safePlayers = profileRes.data.players.map((p: any) => ({...p, mounts: p.mounts || [], builds: p.builds || []}));
        setPlayers(safePlayers);
        setActivePlayerId(profileRes.data.activePlayerId);
      }
    }
  };

  const handleResetStorageFolder = () => {
    showConfirm("Reset storage location back to default OS AppData folder?", async () => {
      const res = await window.wynnApi.resetStoragePath();
      if (res.success) {
        await fetchStorageInfo();
        loadDatabaseIntoStore();
        const profileRes = await window.wynnApi.loadProfiles();
        if (profileRes.success && profileRes.data) {
          const safePlayers = profileRes.data.players.map((p: any) => ({...p, mounts: p.mounts || [], builds: p.builds || []}));
          setPlayers(safePlayers);
          setActivePlayerId(profileRes.data.activePlayerId);
        }
      }
    });
  };

  const downscaleImage = (file: File, maxWidth: number, maxHeight: number): Promise<string> => {
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = (event) => {
        if (file.type === 'image/gif') { resolve(event.target?.result as string); return; }
        const img = new Image();
        img.onload = () => {
          const canvas = document.createElement('canvas');
          let width = img.width; let height = img.height;
          if (width > maxWidth || height > maxHeight) {
            const ratio = Math.min(maxWidth / width, maxHeight / height);
            width = Math.round(width * ratio); height = Math.round(height * ratio);
          }
          canvas.width = width; canvas.height = height;
          const ctx = canvas.getContext('2d');
          ctx?.drawImage(img, 0, 0, width, height);
          resolve(canvas.toDataURL('image/webp', 0.8));
        };
        img.src = event.target?.result as string;
      };
      reader.readAsDataURL(file);
    });
  };

  const handleBgUpload = async (e: Event) => {
    const file = (e.target as HTMLInputElement).files?.[0];
    if (file) updatePlayer({ theme: { ...currentPlayer().theme, bgImage: await downscaleImage(file, 3840, 2160) }});
  };

  const handleProfilePicUpload = async (e: Event) => {
    const file = (e.target as HTMLInputElement).files?.[0];
    if (file) updatePlayer({ profilePic: await downscaleImage(file, 200, 200) });
  };

  const handleExportProfile = () => {
    const data = JSON.stringify(currentPlayer());
    const blob = new Blob([data], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `${currentPlayer().name.replace(/[^a-z0-9]/gi, '_')}.wtp`;
    a.click();
  };

  const handleImportProfile = (e: Event) => {
    const file = (e.target as HTMLInputElement).files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const imported = JSON.parse(event.target?.result as string);
        if (imported.id && imported.theme) {
          imported.id = 'p_' + Date.now();
          imported.mounts = imported.mounts || [];
          imported.builds = imported.builds || [];
          setPlayers([...players(), imported]);
          handleSwitchPlayer(imported.id);
        } else showAlert("Invalid .wtp file format.");
      } catch (err) { showAlert("Failed to parse the profile file."); }
    };
    reader.readAsText(file);
    (e.target as HTMLInputElement).value = '';
  };

  const [isUpdating, setIsUpdating] = createSignal(false);
  const [dbStatus, setDbStatus] = createSignal<any>({ lastUpdated: null, counts: { items: 0, ingredients: 0, recipes: 0, sets: 0, atree: false } });
  const [errorMsg, setErrorMsg] = createSignal<string | null>(null);
  const [dbFiles, setDbFiles] = createSignal<any[]>([]);

  const refreshDbFiles = async () => {
    try {
      const res = await window.wynnApi.getDbFileList();
      if (res.success && res.data) setDbFiles(res.data);
    } catch (e) {}
  };

  // Real entry counts for the wynnbuilder helper files (they are objects of arrays)
  const displayCount = (f: any) => {
    if (f.key === 'wb_items' || f.key === 'wb_tomes' || f.key === 'wb_consts') {
      const storeVal = (globalState as any)[f.key];
      if (storeVal) return flatCount(storeVal);
    }
    return f.count || 0;
  };

  createEffect(() => {
    if (activeTab() === 'settings' || activeTab() === 'dashboard') {
      window.wynnApi.getDbStatus().then((res) => { if (res.success) setDbStatus(res.data); });
    }
    if (activeTab() === 'settings') refreshDbFiles();
  });

  const handleUpdateDatabase = async () => {
    setIsUpdating(true); setErrorMsg(null);
    try {
      const res = await window.wynnApi.updateDatabases();
      if (res.success) { setDbStatus(res.data); loadDatabaseIntoStore(); refreshDbFiles(); }
      else setErrorMsg(res.error || "Failed to update database.");
    } catch (err: any) { setErrorMsg(err.message || "A fatal error occurred."); }
    finally { setIsUpdating(false); }
  };

  const NAV_GROUPS = [
    { title: 'WYNNBUILDER', items: [
      { id: 'catalogue', label: 'Item Catalogue', icon: '/wynncraft/Items/Etc/Catalogue.png' },
      { id: 'builder', label: 'Build Maker', icon: '/wynncraft/Items/Weapons/bow.png' },
      { id: 'crafting', label: 'Crafting', icon: '/wynncraft/Items/Etc/Crafting.png' },
      { id: 'saved-builds', label: 'Saved Builds', icon: '/wynncraft/Items/Etc/Saved.png' }
    ] },
    { title: 'TOOLS & UTILS', items: [
      { id: 'mounts', label: 'Mount Calculator', icon: '/wynncraft/Items/Etc/Horse.png' }
    ] },
    { title: 'INFORMATION', items: [
      { id: 'materials', label: 'Gathering', icon: '/wynncraft/Filter/Type/materials.webp' },
      { id: 'raids', label: 'Raids', icon: '/wynncraft/Filter/Type/weapons.webp' },
      { id: 'annihilation', label: 'Annihilation', icon: '/wynncraft/Items/Element/fire.png' }
    ] },
    { title: 'MINIGAMES', items: [
      { id: 'wynndle', label: 'Wynndle Minigame', icon: '/wynncraft/Items/Etc/Wynndle.png' }
    ] },
    { title: 'SYSTEM', items: [
      { id: 'settings', label: 'Settings & Data', icon: '/wynncraft/Items/Etc/Settings.png' }
    ] }
  ];

  return (
    <div class="flex h-screen w-full font-sans overflow-hidden transition-colors duration-500 relative" style={{ "background-color": currentPlayer().theme.bgImage ? '#000' : '#020617', color: '#f8fafc' }}>
      {/* TOAST NOTIFICATIONS (this is what was missing before) */}
      <Toaster />

      {/* GLOBAL MODALS */}
      <Show when={appAlertOpen()}>
        <div class="fixed inset-0 z-[300] flex items-center justify-center bg-black/60 backdrop-blur-sm" onClick={() => setAppAlertOpen(false)}>
          <div class="bg-[#181a1b] border border-[#2e3033] rounded-lg p-6 shadow-2xl flex flex-col gap-4 w-full max-w-sm mx-4" onClick={e => e.stopPropagation()}>
            <div class="flex justify-between items-center mb-2">
              <h3 class="text-white font-bold tracking-widest uppercase flex items-center gap-2">
                <AlertTriangle size={18} class="text-amber-400" /> Notice
              </h3>
              <button onClick={() => setAppAlertOpen(false)} class="text-slate-400 hover:text-white"><X size={18}/></button>
            </div>
            <p class="text-sm text-slate-300 font-medium">{appAlertMessage()}</p>
            <div class="flex justify-end mt-2 pt-4 border-t border-[#333]">
              <button class="px-6 py-2 text-xs font-bold rounded bg-[#222] border border-[#444] hover:bg-[#333] text-white transition-colors" onClick={() => setAppAlertOpen(false)}>OK</button>
            </div>
          </div>
        </div>
      </Show>
      <Show when={appConfirmOpen()}>
        <div class="fixed inset-0 z-[300] flex items-center justify-center bg-black/60 backdrop-blur-sm" onClick={() => setAppConfirmOpen(false)}>
          <div class="bg-[#181a1b] border border-[#2e3033] rounded-lg p-6 shadow-2xl flex flex-col gap-4 w-full max-w-sm mx-4" onClick={e => e.stopPropagation()}>
            <div class="flex justify-between items-center mb-2">
              <h3 class="text-white font-bold tracking-widest uppercase flex items-center gap-2">
                <AlertTriangle size={18} class="text-amber-400" /> Confirm Action
              </h3>
              <button onClick={() => setAppConfirmOpen(false)} class="text-slate-400 hover:text-white"><X size={18}/></button>
            </div>
            <p class="text-sm text-slate-300">{appConfirmMessage()}</p>
            <div class="flex justify-end gap-2 mt-4 pt-4 border-t border-[#333]">
              <button class="px-4 py-2 text-xs font-bold bg-[#222] border border-[#444] rounded hover:bg-[#333] text-white transition-colors" onClick={() => setAppConfirmOpen(false)}>Cancel</button>
              <button class="px-4 py-2 text-xs font-bold rounded bg-amber-600/20 text-amber-400 border border-amber-500/50 hover:bg-amber-600/40 transition-colors" onClick={handleConfirmAction}>Confirm</button>
            </div>
          </div>
        </div>
      </Show>
      <Show when={isDeleteModalOpen()}>
        <div class="fixed inset-0 z-[200] flex items-center justify-center bg-black/60 backdrop-blur-sm" onClick={() => setIsDeleteModalOpen(false)}>
          <div class="bg-[#181a1b] border border-[#2e3033] rounded-lg p-6 shadow-2xl flex flex-col gap-4 w-full max-w-sm mx-4" onClick={e => e.stopPropagation()}>
            <div class="flex justify-between items-center mb-2">
              <h3 class="text-white font-bold tracking-widest uppercase flex items-center gap-2">
                <Trash2 size={18} class="text-rose-400" /> Delete Profile
              </h3>
              <button onClick={() => setIsDeleteModalOpen(false)} class="text-slate-400 hover:text-white"><X size={18}/></button>
            </div>
            <p class="text-sm text-slate-300">Are you sure you want to completely remove <strong class="text-white">{currentPlayer().name}</strong>? All builds and mounts tied to this profile will be permanently deleted.</p>
            <div class="flex justify-end gap-2 mt-4 pt-4 border-t border-[#333]">
              <button class="px-4 py-2 text-xs font-bold bg-[#222] border border-[#444] rounded hover:bg-[#333] text-white transition-colors" onClick={() => setIsDeleteModalOpen(false)}>Cancel</button>
              <button class="px-4 py-2 text-xs font-bold rounded bg-rose-600/20 text-rose-400 border border-rose-500/50 hover:bg-rose-600/40 transition-colors" onClick={confirmDeletePlayer}>Delete Permanently</button>
            </div>
          </div>
        </div>
      </Show>

      <Show when={currentPlayer().theme.bgImage}>
        <div class="absolute inset-0 z-0 bg-cover bg-center transition-all duration-500" style={{ "background-image": `url(${currentPlayer().theme.bgImage})` }} />
        <div class="absolute inset-0 z-0 bg-black/40 transition-all duration-500" style={{ "backdrop-filter": `blur(${currentPlayer().theme.bgBlur}px)` }} />
      </Show>

      <Show when={isMobileMenuOpen()}><div class="fixed inset-0 bg-black/60 backdrop-blur-sm z-40 md:hidden" onClick={() => setIsMobileMenuOpen(false)} /></Show>
      <Show when={isProfileMenuOpen()}><div class="fixed inset-0 z-40" onClick={() => setIsProfileMenuOpen(false)} /></Show>

      {/* SIDEBAR */}
      <aside class={`fixed md:static inset-y-0 left-0 z-50 w-64 bg-[#0f172a]/90 backdrop-blur-md border-r border-[#1e293b]/50 flex flex-col transition-transform duration-300 ${isMobileMenuOpen() ? 'translate-x-0' : '-translate-x-full md:translate-x-0'}`}>
        <div class="h-32 w-full flex items-center justify-start border-b border-[#1e293b]/50 shrink-0 px-5 py-4">
          <img src="/Toolbox.png" class="w-full h-full object-contain object-left drop-shadow-md" alt="Wynncraft Toolbox" />
        </div>
        <nav class="flex-1 overflow-y-auto py-6 px-4 space-y-6 custom-scrollbar">
          <button onClick={() => { setActiveTab('dashboard'); setIsMobileMenuOpen(false); }} style={activeTab() === 'dashboard' ? { "background-color": currentPlayer().theme.primaryColor, "color": "white" } : {}} class={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-semibold transition-all ${activeTab() === 'dashboard' ? 'shadow-lg' : 'text-slate-400 hover:bg-[#1e293b]'}`}>
            <img src="/wynncraft/Items/Etc/Dashboard.png" class="w-5 h-5 object-contain drop-shadow-sm" style={{"image-rendering": "pixelated"}} /> Dashboard
          </button>
          <For each={NAV_GROUPS}>{group => (
            <div>
              <h3 class="px-3 mb-2 text-[11px] font-bold text-slate-500 uppercase tracking-wider">{group.title}</h3>
              <div class="space-y-1">
                <For each={group.items}>{item => (
                  <button onClick={() => { setActiveTab(item.id); setIsMobileMenuOpen(false); }} style={activeTab() === item.id ? { "background-color": currentPlayer().theme.primaryColor, "color": "white" } : {}} class={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-semibold transition-all ${activeTab() === item.id ? 'shadow-lg' : 'text-slate-400 hover:bg-[#1e293b]'}`}>
                    <img src={item.icon as string} class="w-[18px] h-[18px] object-contain drop-shadow-sm" style={{"image-rendering": "pixelated"}} /> {item.label}
                  </button>
                )}</For>
              </div>
            </div>
          )}</For>
        </nav>
        <div class="relative p-4 border-t border-[#1e293b]/50 shrink-0">
          <Show when={isProfileMenuOpen()}>
            <div class="absolute bottom-[calc(100%+8px)] left-4 right-4 bg-[#1e293b] border border-slate-600 rounded-xl shadow-2xl p-2 flex flex-col gap-1 z-50 animate-fade-in">
              <div class="px-2 py-1 text-[10px] font-bold text-slate-400 uppercase tracking-widest">Switch Profile</div>
              <For each={players()}>{p => (
                <button onClick={() => handleSwitchPlayer(p.id)} class={`flex items-center gap-2 px-2 py-2 rounded-lg text-sm font-bold transition-colors ${p.id === activePlayerId() ? 'bg-slate-700 text-white shadow-inner' : 'text-slate-300 hover:bg-slate-700/50'}`}>
                  <div class="w-6 h-6 rounded-full overflow-hidden bg-slate-800 shrink-0 flex items-center justify-center border border-slate-600">
                    <Show when={p.profilePic} fallback={<User size={12} class="text-slate-500" />}><img src={p.profilePic} class="w-full h-full object-cover" /></Show>
                  </div>
                  <span class="truncate text-left flex-1">{p.name}</span>
                </button>
              )}</For>
              <div class="h-px bg-slate-700 my-1 mx-2"></div>
              <button onClick={() => { createNewPlayer(); setIsProfileMenuOpen(false); }} class="flex items-center gap-2 px-2 py-2 text-sm font-bold text-emerald-400 hover:bg-emerald-500/10 rounded-lg transition-colors">
                <Plus size={16}/> New Profile
              </button>
            </div>
          </Show>
          <button onClick={() => setIsProfileMenuOpen(!isProfileMenuOpen())} class={`w-full flex items-center justify-between px-3 py-2 rounded-xl transition-all duration-200 text-left border ${isProfileMenuOpen() ? 'bg-[#1e293b] border-slate-600 shadow-lg' : 'bg-[#0f172a]/50 border-transparent hover:bg-[#1e293b] hover:border-slate-700'}`}>
            <div class="flex items-center gap-3 overflow-hidden">
              <div class="w-9 h-9 rounded-full bg-slate-800 border border-slate-700 flex items-center justify-center text-slate-400 shrink-0 shadow-inner overflow-hidden"><Show when={currentPlayer().profilePic} fallback={<User size={18} />}><img src={currentPlayer().profilePic} class="w-full h-full object-cover" /></Show></div>
              <div class="flex flex-col overflow-hidden">
                <span class="text-sm font-bold text-slate-200 truncate">{currentPlayer().name}</span>
                <span class="text-[10px] uppercase tracking-wider truncate font-semibold" style={{ color: currentPlayer().theme.primaryColor }}>Player Profile</span>
              </div>
            </div>
            <ChevronUp size={16} class={`text-slate-500 transition-transform duration-200 ${isProfileMenuOpen() ? 'rotate-180' : ''}`} />
          </button>
        </div>
      </aside>

      {/* MAIN CONTENT */}
      <main class="flex-1 flex flex-col min-w-0 relative z-10">
        <header class="md:hidden h-16 flex items-center px-4 border-b border-[#1e293b]/50 bg-[#0f172a]/70 backdrop-blur-md sticky top-0 z-30 shrink-0">
          <button onClick={() => setIsMobileMenuOpen(true)} class="p-2 rounded-md bg-[#1e293b] text-slate-300 border border-slate-700 hover:text-white transition-colors">
            <Menu size={18} />
          </button>
        </header>
        <div class="flex-1 overflow-y-auto p-4 md:p-8 custom-scrollbar">
          <div class="max-w-7xl mx-auto w-full space-y-6">

            <Show when={activeTab() === 'dashboard'}>
              <div class="animate-fade-in font-sans">
                <Show when={(!globalState.isLoaded || Object.keys(globalState.items || {}).length === 0) && !isUpdating()}>
                  <div class="bg-rose-900/40 border-2 border-rose-500/50 rounded-xl p-6 mb-6 flex flex-col items-center justify-center text-center shadow-[0_0_30px_rgba(244,63,94,0.15)] animate-pulse">
                    <AlertTriangle size={40} class="text-rose-400 mb-3 drop-shadow-md" />
                    <h3 class="text-xl font-black text-white mb-2 tracking-wide uppercase">Database Update Required</h3>
                    <p class="text-sm text-rose-200 mb-5 max-w-lg font-medium">Your local item database is currently empty. Most features in Wynncraft Toolbox will not function properly until you download the latest data.</p>
                    <button onClick={() => setActiveTab('settings')} class="px-8 py-3 bg-rose-600 hover:bg-rose-500 text-white text-sm font-bold uppercase tracking-widest rounded-lg transition-all shadow-lg hover:scale-105">
                      Go To Settings
                    </button>
                  </div>
                </Show>
                <h2 class="text-2xl font-bold text-slate-100 mb-6 drop-shadow-md">Welcome back, {currentPlayer().name}</h2>
                <div class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-5 mb-6 items-start">
                  <div class="bg-[#0f172a]/80 backdrop-blur-md border border-[#1e293b]/80 rounded-xl p-5 shadow-xl flex flex-col h-fit">
                    <div class="flex justify-between items-end border-b border-[#1e293b] pb-3 mb-3 shrink-0">
                      <span class="text-[11px] text-slate-400 uppercase tracking-widest font-bold">Saved Builds</span>
                      <span class="text-3xl font-mono font-black leading-none" style={{ color: currentPlayer().theme.primaryColor }}>{savedBuilds().length}</span>
                    </div>
                    <div class="flex-1 flex flex-col gap-2 pr-1">
                      <Show when={savedBuilds().length > 0} fallback={<div class="text-xs text-slate-500 text-center my-auto py-8">No builds saved yet.</div>}>
                        <For each={savedBuilds().slice(0, 8)}>{(build) => {
                          const wep = build.build?.weapon;
                          const wepName = wep?.displayName || wep?.name || 'No Weapon';
                          const className = getClassName(wep?.subType || wep?.classRequirement);
                          return (
                            <div class="bg-black/20 border border-[#1e293b] rounded-lg p-2.5 flex flex-col group cursor-pointer hover:border-slate-500 transition-colors" onClick={() => { setSavedBuildsCategory('Builds'); setActiveTab('saved-builds'); }}>
                              <div class="flex justify-between items-center mb-0.5">
                                <span class="text-sm font-bold text-slate-200 truncate">{build.name}</span>
                                <span class="text-[10px] text-slate-400 font-bold whitespace-nowrap">Lv. {build.level || '?'}</span>
                              </div>
                              <span class="text-[10px] font-mono truncate flex items-center gap-1.5" style={{ color: currentPlayer().theme.primaryColor }}>
                                <img src={getWeaponIcon(wep?.subType)} class="w-3 h-3 object-contain drop-shadow-md" style={{"image-rendering":"pixelated"}} />
                                {className} • {wepName}
                              </span>
                              <BuildCardStats buildData={build} />
                            </div>
                          );
                        }}</For>
                      </Show>
                    </div>
                  </div>
                  <div class="bg-[#0f172a]/80 backdrop-blur-md border border-[#1e293b]/80 rounded-xl p-5 shadow-xl flex flex-col h-fit">
                    <div class="flex justify-between items-end border-b border-[#1e293b] pb-3 mb-3 shrink-0">
                      <span class="text-[11px] text-slate-400 uppercase tracking-widest font-bold">Crafted Items</span>
                      <span class="text-3xl font-mono font-black text-amber-400 leading-none">{craftedItems().length}</span>
                    </div>
                    <div class="flex-1 flex flex-col gap-2 pr-1">
                      <Show when={craftedItemCounts().length > 0} fallback={<div class="text-xs text-slate-500 text-center my-auto py-8">No items crafted yet.</div>}>
                        <For each={craftedItemCounts()}>{([category, count]) => (
                          <div class="bg-black/20 border border-[#1e293b] rounded-lg p-2.5 flex justify-between items-center group cursor-pointer hover:border-slate-500 transition-colors" onClick={() => { setSavedBuildsCategory('Crafted Items'); setActiveTab('saved-builds'); }}>
                            <span class="text-[11px] text-amber-400 font-mono capitalize flex items-center gap-2">
                              <img src={getCraftCategoryIcon(category)} class="w-5 h-5 object-contain drop-shadow-md" style={{"image-rendering":"pixelated"}} /> {category}
                            </span>
                            <span class="text-sm font-bold text-white bg-[#0f172a] px-2 py-0.5 rounded border border-[#1e293b]">{count}</span>
                          </div>
                        )}</For>
                      </Show>
                    </div>
                  </div>
                  <div class="bg-[#0f172a]/80 backdrop-blur-md border border-[#1e293b]/80 rounded-xl p-5 shadow-xl flex flex-col h-fit">
                    <div class="flex justify-between items-end border-b border-[#1e293b] pb-3 mb-3 shrink-0">
                      <span class="text-[11px] text-slate-400 uppercase tracking-widest font-bold">Mounts in Stables</span>
                      <span class="text-3xl font-mono font-black text-blue-400 leading-none">{mounts().length}</span>
                    </div>
                    <div class="flex-1 flex flex-col gap-2 pr-1">
                      <Show when={mounts().length > 0} fallback={<div class="text-xs text-slate-500 text-center my-auto py-8">No mounts registered yet.</div>}>
                        <For each={mounts().slice(0, 8)}>{(m) => {
                          const avgLim = MOUNT_STATS.reduce((acc, s) => acc + (m.stats?.[s]?.limit || 0), 0) / 8;
                          const pot = MOUNT_STATS.reduce((acc, s) => acc + (m.stats?.[s]?.max || 0), 0);
                          const getMountIcon = (species: string) => {
                            const s = species?.toLowerCase() || 'horse';
                            if (s === 'wyvern') return '/wynncraft/Items/Etc/Wyvern.png';
                            if (s === 'adasaur') return '/wynncraft/Items/Etc/Adasaur.png';
                            return '/wynncraft/Items/Etc/Horse.png';
                          };
                          return (
                            <div class="bg-black/20 border border-[#1e293b] rounded-lg p-2.5 flex flex-col group cursor-pointer hover:border-slate-500 transition-colors" onClick={() => { setMountsTab('saved'); setActiveTab('mounts'); }}>
                              <span class="text-sm font-bold text-slate-200 truncate flex items-center gap-2">
                                <img src={getMountIcon(m.species)} class="w-5 h-5 object-contain drop-shadow-md" style={{ "image-rendering": "pixelated" }} /> {m.name}
                              </span>
                              <div class="flex gap-3 text-[10px] mt-1 font-mono pl-7">
                                <span class="text-slate-400">Avg Lim: <span class="text-white">{avgLim.toFixed(1)}</span></span>
                                <span class="text-slate-400">Pot: <span class="text-emerald-400">{pot}</span></span>
                              </div>
                            </div>
                          );
                        }}</For>
                      </Show>
                    </div>
                  </div>
                  <div class="bg-[#0f172a]/80 backdrop-blur-md border border-[#1e293b]/80 rounded-xl p-5 shadow-xl flex flex-col h-fit">
                    <div class="flex justify-between items-end border-b border-[#1e293b] pb-3 mb-4 shrink-0">
                      <span class="text-[11px] text-slate-400 uppercase tracking-widest font-bold">Wynndle Streaks</span>
                      <img src="/wynncraft/Items/Etc/Wynndle.png" class="w-7 h-7 object-contain drop-shadow-md" style={{ "image-rendering": "pixelated" }} />
                    </div>
                    <div class="flex-1 flex flex-col justify-center gap-4">
                      <div class="flex items-center justify-between bg-black/20 p-3 rounded-lg border border-[#1e293b]">
                        <div class="text-xs font-bold text-slate-400 uppercase tracking-wider flex items-center gap-2">
                          <img src="/wynncraft/Items/Weapons/bow.png" class="w-5 h-5 object-contain drop-shadow-md" style={{"image-rendering":"pixelated"}} /> Weapons
                        </div>
                        <div class="flex gap-4">
                          <div class="flex flex-col items-center">
                            <span class="text-xl font-black text-white">{wynndleData().weapon?.streak || 0}</span>
                            <span class="text-[9px] text-slate-500 font-bold uppercase tracking-widest flex items-center gap-0.5"><Flame size={10} class="text-rose-500"/> Cur</span>
                          </div>
                          <div class="flex flex-col items-center">
                            <span class="text-xl font-black text-amber-400">{wynndleData().weapon?.maxStreak || 0}</span>
                            <span class="text-[9px] text-slate-500 font-bold uppercase tracking-widest flex items-center gap-0.5"><Flame size={10} class="text-amber-500"/> Max</span>
                          </div>
                        </div>
                      </div>
                      <div class="flex items-center justify-between bg-black/20 p-3 rounded-lg border border-[#1e293b]">
                        <div class="text-xs font-bold text-slate-400 uppercase tracking-wider flex items-center gap-2">
                          <img src="/wynncraft/Items/Armours/chestplate.png" class="w-5 h-5 object-contain drop-shadow-md" style={{"image-rendering":"pixelated"}} /> Armors
                        </div>
                        <div class="flex gap-4">
                          <div class="flex flex-col items-center">
                            <span class="text-xl font-black text-white">{wynndleData().armor?.streak || 0}</span>
                            <span class="text-[9px] text-slate-500 font-bold uppercase tracking-widest flex items-center gap-0.5"><Flame size={10} class="text-rose-500"/> Cur</span>
                          </div>
                          <div class="flex flex-col items-center">
                            <span class="text-xl font-black text-amber-400">{wynndleData().armor?.maxStreak || 0}</span>
                            <span class="text-[9px] text-slate-500 font-bold uppercase tracking-widest flex items-center gap-0.5"><Flame size={10} class="text-amber-500"/> Max</span>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </Show>

            <Show when={activeTab() === 'catalogue'}>
              <Catalogue primaryColor={currentPlayer().theme.primaryColor} currentPlayer={currentPlayer()} />
            </Show>
            <Show when={activeTab() === 'builder'}>
              <Builder primaryColor={currentPlayer().theme.primaryColor} currentPlayer={currentPlayer()} saveProfile={saveProfileData} />
            </Show>
            <Show when={activeTab() === 'crafting'}>
              <Crafting primaryColor={currentPlayer().theme.primaryColor} currentPlayer={currentPlayer()} saveProfile={saveProfileData} />
            </Show>
            <Show when={activeTab() === 'saved-builds'}>
              <SavedBuilds primaryColor={currentPlayer().theme.primaryColor} currentPlayer={currentPlayer()} saveProfile={saveProfileData} setActiveTab={setActiveTab} category={savedBuildsCategory()} setCategory={setSavedBuildsCategory} />
            </Show>
            <Show when={activeTab() === 'mounts'}>
              <Mounts primaryColor={currentPlayer().theme.primaryColor} currentPlayer={currentPlayer()} saveProfile={saveProfileData} activeTab={mountsTab()} setActiveTab={setMountsTab} />
            </Show>
            <Show when={activeTab() === 'materials'}>
              <Materials primaryColor={currentPlayer().theme.primaryColor} />
            </Show>
            <Show when={activeTab() === 'raids'}>
              <Raids primaryColor={currentPlayer().theme.primaryColor} />
            </Show>
            <Show when={activeTab() === 'annihilation'}>
              <Annihilation primaryColor={currentPlayer().theme.primaryColor} />
            </Show>
            <Show when={activeTab() === 'wynndle'}>
              <Wynndle primaryColor={currentPlayer().theme.primaryColor} currentPlayer={currentPlayer()} saveProfile={saveProfileData} />
            </Show>

            {/* SETTINGS */}
            <Show when={activeTab() === 'settings'}>
              <div class="space-y-6 animate-fade-in pb-12 font-sans">
                <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-[#0f172a]/80 backdrop-blur-md border border-[#1e293b]/80 p-5 rounded-xl shadow-xl">
                  <div class="flex items-center gap-4">
                    <div class="p-3 rounded-lg shadow-inner text-white flex items-center justify-center" style={{ "background-color": `${currentPlayer().theme.primaryColor}33`, "border-color": currentPlayer().theme.primaryColor }}>
                      <img src="/wynncraft/Items/Etc/Settings.png" class="w-7 h-7 object-contain drop-shadow-md" style={{ "image-rendering": "pixelated" }} />
                    </div>
                    <div>
                      <h2 class="text-2xl font-bold text-slate-100 drop-shadow-md">Settings & Data</h2>
                      <p class="text-sm text-slate-400">Remember to save your changes to keep your themes and settings!</p>
                    </div>
                  </div>
                  <button onClick={handleSaveToDisk} disabled={isSaving()} style={{ "background-color": currentPlayer().theme.primaryColor }} class="flex items-center justify-center gap-2 px-6 py-3 text-white font-bold rounded-lg shadow-lg hover:brightness-110 disabled:opacity-75 transition-all">
                    <Save size={18} class={isSaving() ? "animate-bounce" : ""} /> {isSaving() ? "Saving..." : "Save Changes"}
                  </button>
                </div>

                <div class="grid grid-cols-1 xl:grid-cols-2 gap-6 items-start">
                  <div class="flex flex-col gap-6">
                    <div class="bg-[#0f172a]/80 backdrop-blur-md border border-[#1e293b]/80 rounded-xl overflow-hidden shadow-xl p-4">
                      <div class="flex flex-col mb-4">
                        <h3 class="text-base font-bold text-slate-200 leading-tight mb-1">Storage Location</h3>
                        <p class="text-xs text-slate-400">Choose where database files and profiles are saved on disk</p>
                      </div>
                      <div class="bg-[#020617]/50 border border-slate-700/80 rounded-lg p-2.5 font-mono text-[11px] text-slate-300 break-all select-all mb-3 shadow-inner">
                        {storageInfo().path || 'Resolving...'}
                      </div>
                      <div class="flex flex-wrap gap-2">
                        <button onClick={handleOpenFolder} class="flex items-center gap-1.5 px-3 py-1.5 bg-slate-800 border border-slate-600 text-slate-200 text-xs font-semibold rounded hover:bg-slate-700 transition-colors shadow-md"><FolderOpen size={14} /> Open in Explorer</button>
                        <button onClick={handleChangeStorageFolder} class="flex items-center gap-1.5 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold rounded transition-colors shadow-md"><FolderInput size={14} /> Change Directory</button>
                        <Show when={storageInfo().isCustom}><button onClick={handleResetStorageFolder} class="flex items-center gap-1.5 px-3 py-1.5 bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border border-rose-500/30 text-xs font-semibold rounded transition-colors"><RotateCcw size={14} /> Reset</button></Show>
                      </div>
                    </div>

                    <div class="bg-[#0f172a]/80 backdrop-blur-md border border-[#1e293b]/80 rounded-xl overflow-hidden shadow-xl p-4">
                      <div class="flex items-center justify-between mb-4">
                        <div class="flex flex-col">
                          <h3 class="text-base font-bold text-slate-200 leading-tight mb-1">Local Database</h3>
                          <p class="text-xs text-slate-400">Manage offline item cache and pull new data from Wynncraft API</p>
                        </div>
                        <button onClick={handleUpdateDatabase} disabled={isUpdating()} style={{ "background-color": currentPlayer().theme.primaryColor }} class="flex items-center justify-center gap-1.5 px-3 py-1.5 hover:brightness-110 disabled:opacity-50 text-white text-xs font-bold rounded shadow-md shrink-0 ml-4">
                          <RefreshCw size={14} class={isUpdating() ? "animate-spin" : ""} /> {isUpdating() ? "Fetching..." : "Update Databases"}
                        </button>
                      </div>

                      <div class="flex items-center gap-2 mb-4 bg-black/20 p-2.5 rounded border border-[#1e293b]">
                        <span class="text-[11px] font-bold text-slate-400 uppercase tracking-widest">Status:</span>
                        <Show when={globalState.isLoaded && Object.keys(globalState.items || {}).length > 0} fallback={<span class="text-xs text-amber-500 font-bold flex items-center gap-1">No data found</span>}>
                          <span class="text-xs text-emerald-400 font-bold flex items-center gap-1"><CheckCircle size={14} /> Ready Offline</span>
                        </Show>
                        <span class="text-[10px] text-slate-500 ml-auto border-l border-slate-700 pl-3">Last Updated: {dbStatus().lastUpdated ? new Date(dbStatus().lastUpdated!).toLocaleString() : 'Never'}</span>
                      </div>

                      <Show when={errorMsg()}><p class="text-xs text-rose-400 bg-rose-500/10 border border-rose-500/20 rounded p-2 mb-4">{errorMsg()}</p></Show>

                      <div class="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                        <div class="bg-[#020617]/50 border border-slate-700/80 rounded-lg p-3">
                          <h4 class="text-xs font-bold text-cyan-400 mb-2 border-b border-slate-700/50 pb-1">Wynncraft V3 API Data</h4>
                          <div class="space-y-1.5">
                            <div class="flex justify-between text-xs"><span class="text-slate-400">Items:</span> <span class="text-slate-200 font-mono font-bold">{globalState.isLoaded ? Object.keys(globalState.items).length.toLocaleString() : 0}</span></div>
                            <div class="flex justify-between text-xs"><span class="text-slate-400">Ingredients:</span> <span class="text-slate-200 font-mono font-bold">{globalState.isLoaded ? Object.keys(globalState.ingredients).length.toLocaleString() : 0}</span></div>
                            <div class="flex justify-between text-xs"><span class="text-slate-400">Recipes:</span> <span class="text-slate-200 font-mono font-bold">{globalState.isLoaded ? Object.keys(globalState.recipes).length.toLocaleString() : 0}</span></div>
                          </div>
                        </div>
                        <div class="bg-[#020617]/50 border border-slate-700/80 rounded-lg p-3">
                          <h4 class="text-xs font-bold text-emerald-400 mb-2 border-b border-slate-700/50 pb-1">Wynnbuilder Data (URL IDs only)</h4>
                          <div class="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1.5">
                            <div class="flex justify-between text-xs"><span class="text-slate-400">Item Sets:</span> <span class="text-[#55ff55] font-mono font-bold">{globalState.isLoaded ? Object.keys(globalState.sets).length.toLocaleString() : 0}</span></div>
                            <div class="flex justify-between text-xs"><span class="text-slate-400">Ability Tree:</span> <span class="text-[#55ff55] font-mono font-bold">{globalState.isLoaded && Object.keys(globalState.atree).length > 0 ? 'Loaded' : 'Missing'}</span></div>
                            <div class="flex justify-between text-xs"><span class="text-slate-400">Aspects:</span> <span class="text-[#55ff55] font-mono font-bold">{globalState.isLoaded ? Object.keys(globalState.aspects).length.toLocaleString() + ' Classes' : '0'}</span></div>
                            <div class="flex justify-between text-xs"><span class="text-slate-400">Major IDs:</span> <span class="text-[#55ff55] font-mono font-bold">{globalState.isLoaded ? Object.keys(globalState.majid).length.toLocaleString() : 0}</span></div>
                            <div class="flex justify-between text-xs"><span class="text-slate-400">WB Item IDs:</span> <span class={`font-mono font-bold ${flatCount((globalState as any).wb_items) > 0 ? 'text-[#55ff55]' : 'text-rose-400'}`}>{flatCount((globalState as any).wb_items) > 0 ? flatCount((globalState as any).wb_items).toLocaleString() : 'Missing'}</span></div>
                            <div class="flex justify-between text-xs"><span class="text-slate-400">WB Tome IDs:</span> <span class={`font-mono font-bold ${flatCount((globalState as any).wb_tomes) > 0 ? 'text-[#55ff55]' : 'text-rose-400'}`}>{flatCount((globalState as any).wb_tomes) > 0 ? flatCount((globalState as any).wb_tomes).toLocaleString() : 'Missing'}</span></div>
                          </div>
                        </div>
                      </div>

                      <div class="pt-2 border-t border-[#1e293b]">
                        <h4 class="text-[11px] font-bold text-slate-400 uppercase tracking-widest mb-3 flex items-center gap-1.5 mt-2">
                          <FileJson size={14} class="text-slate-500" /> Per-File Database Management
                        </h4>
                        <div class="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-2">
                          <Show when={dbFiles().length > 0} fallback={<span class="text-xs text-slate-500 col-span-full">Loading file info...</span>}>
                            <For each={dbFiles()}>
                              {(f) => (
                                <div class="bg-[#0f172a]/50 border border-slate-700/50 rounded-lg p-2 flex flex-col gap-2">
                                  <div class="flex items-center justify-between gap-1">
                                    <span class="text-[11px] font-bold text-slate-300 truncate">{DB_FILE_LABELS[f.key] || f.key}</span>
                                    <span class={`shrink-0 text-[9px] font-bold ${f.exists ? 'text-emerald-400' : 'text-rose-400'}`}>
                                      {f.exists ? `✓ ${(displayCount(f)).toLocaleString()}` : '✗ Missing'}
                                    </span>
                                  </div>
                                  <div class="flex gap-1 mt-auto">
                                    <button onClick={async () => {
                                      const res = await window.wynnApi.exportDbFile(f.key);
                                      if (res.success && res.data) {
                                        const blob = new Blob([res.data], { type: 'application/json' });
                                        const a = document.createElement('a');
                                        a.href = URL.createObjectURL(blob);
                                        a.download = res.filename || f.key + '.json';
                                        a.click();
                                      }
                                    }} class="flex-1 flex items-center justify-center gap-1 px-1 py-1 bg-slate-800 hover:bg-slate-700 border border-slate-600/50 text-slate-300 text-[10px] font-bold rounded transition-colors"><Download size={10} /> Export</button>
                                    <label class="flex-1 flex items-center justify-center gap-1 px-1 py-1 bg-slate-800 hover:bg-slate-700 border border-slate-600/50 text-slate-300 text-[10px] font-bold rounded cursor-pointer transition-colors"><Upload size={10} /> Import<input type="file" accept=".json" class="hidden" onChange={async (e) => {
                                      const file = (e.target as HTMLInputElement).files?.[0];
                                      if (!file) return;
                                      const reader = new FileReader();
                                      reader.onload = async (ev) => {
                                        try {
                                          const data = JSON.parse(ev.target?.result as string);
                                          await window.wynnApi.importDbFile(f.key, data);
                                          loadDatabaseIntoStore();
                                          refreshDbFiles();
                                          showAlert((DB_FILE_LABELS[f.key] || f.key) + ' imported!');
                                        } catch { showAlert('Invalid JSON'); }
                                      };
                                      reader.readAsText(file);
                                      (e.target as HTMLInputElement).value = '';
                                    }} /></label>
                                  </div>
                                </div>
                              )}
                            </For>
                          </Show>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div class="flex flex-col gap-6">
                    <div class="bg-[#0f172a]/80 backdrop-blur-md border border-[#1e293b]/80 rounded-xl overflow-hidden shadow-xl p-4 h-fit">
                      <div class="flex flex-col mb-4">
                        <h3 class="text-base font-bold text-slate-200 leading-tight mb-1">Player Profiles</h3>
                        <p class="text-xs text-slate-400">Easily switch between different save files.</p>
                      </div>
                      <div class="bg-[#020617]/50 border border-slate-700/80 rounded-lg p-3 mb-4">
                        <label class="block text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-1.5">Active Profile</label>
                        <div class="flex gap-2">
                          <select value={activePlayerId()} onChange={e => handleSwitchPlayer(e.currentTarget.value)} class="flex-1 bg-[#111] border border-slate-600 rounded px-2 py-1.5 text-sm font-bold text-white focus:outline-none focus:border-slate-400 transition-colors">
                            <For each={players()}>{p => <option value={p.id} selected={p.id === activePlayerId()}>{p.name}</option>}</For>
                          </select>
                          <button onClick={createNewPlayer} class="px-3 py-1.5 bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 rounded text-xs font-bold flex items-center gap-1 hover:bg-emerald-500/20 transition-colors"><Plus size={14}/> New</button>
                          <button onClick={promptDeletePlayer} disabled={players().length <= 1} class="px-3 py-1.5 bg-rose-500/10 text-rose-400 border border-rose-500/30 rounded text-xs font-bold flex items-center gap-1 hover:bg-rose-500/20 transition-colors disabled:opacity-50 disabled:cursor-not-allowed" title={players().length <= 1 ? "Cannot delete your only profile" : "Delete Profile"}><Trash2 size={14}/></button>
                        </div>
                      </div>
                      <div class="flex items-center gap-4 mb-4">
                        <label class="relative w-14 h-14 rounded-full bg-slate-800 border border-slate-600 flex flex-col items-center justify-center cursor-pointer hover:border-slate-400 transition-colors group overflow-hidden shadow-inner shrink-0">
                          <Show when={currentPlayer().profilePic}><img src={currentPlayer().profilePic} class="absolute inset-0 w-full h-full object-cover opacity-50 group-hover:opacity-30 transition-opacity" /></Show>
                          <Camera size={16} class="text-slate-400 relative z-10 group-hover:text-white" />
                          <input type="file" accept="image/*" class="hidden" onChange={handleProfilePicUpload} />
                        </label>
                        <div class="flex-1">
                          <label class="block text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-1.5">Edit Name</label>
                          <input type="text" value={currentPlayer().name} onInput={e => updatePlayer({ name: e.currentTarget.value })} class="w-full bg-[#111] border border-slate-600 rounded px-2 py-1.5 text-sm font-bold text-white focus:outline-none focus:border-slate-400 transition-colors" />
                        </div>
                      </div>
                      <div class="flex gap-2">
                        <button onClick={handleExportProfile} class="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 bg-slate-800 border border-slate-600 text-slate-200 text-xs font-bold rounded hover:bg-slate-700 transition-colors shadow-md"><Download size={14} /> Export (.wtp)</button>
                        <label class="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 bg-slate-800 border border-slate-600 text-slate-200 text-xs font-bold rounded cursor-pointer hover:bg-slate-700 transition-colors shadow-md"><Upload size={14} /> Import (.wtp)<input type="file" accept=".wtp,.json" class="hidden" onChange={handleImportProfile} /></label>
                      </div>
                    </div>

                    <div class="bg-[#0f172a]/80 backdrop-blur-md border border-[#1e293b]/80 rounded-xl overflow-hidden shadow-xl p-4 h-fit">
                      <div class="flex flex-col mb-4">
                        <h3 class="text-base font-bold text-slate-200 leading-tight mb-1">App Personalization</h3>
                        <p class="text-xs text-slate-400">Customize the look and feel</p>
                      </div>
                      <div class="flex flex-col gap-4">
                        <div class="flex items-center justify-between bg-[#020617]/50 border border-slate-700/80 rounded-lg p-3">
                          <div class="flex flex-col">
                            <span class="text-sm font-bold text-white mb-0.5">Primary Color</span>
                            <span class="text-[10px] text-slate-500 uppercase tracking-widest font-bold">Accent Color</span>
                          </div>
                          <div class="relative w-8 h-8 rounded border border-slate-500 shadow-inner shrink-0 cursor-pointer overflow-hidden">
                            <input type="color" value={currentPlayer().theme.primaryColor} onInput={(e) => updatePlayer({ theme: { ...currentPlayer().theme, primaryColor: e.currentTarget.value }})} class="absolute -top-2 -left-2 w-12 h-12 cursor-pointer" />
                          </div>
                        </div>
                        <div class="bg-[#020617]/50 border border-slate-700/80 rounded-lg p-3 flex flex-col gap-2">
                          <div class="flex flex-col">
                            <span class="text-sm font-bold text-white mb-0.5">Background Image</span>
                            <span class="text-[10px] text-slate-500 uppercase tracking-widest font-bold">Custom Wallpaper</span>
                          </div>
                          <div class="flex items-center gap-2 mt-1">
                            <label class="flex items-center gap-1.5 px-3 py-1.5 bg-[#111] border border-slate-600 text-slate-200 text-xs font-bold rounded cursor-pointer hover:bg-slate-700 transition-colors shadow-sm"><ImageIcon size={14} /> Choose File<input type="file" accept="image/*" class="hidden" onChange={handleBgUpload} /></label>
                            <Show when={currentPlayer().theme.bgImage}>
                              <button onClick={() => updatePlayer({ theme: { ...currentPlayer().theme, bgImage: '' }})} class="px-3 py-1.5 bg-rose-500/10 text-rose-400 border border-rose-500/30 text-xs font-bold rounded hover:bg-rose-500/20 transition-colors">Remove</button>
                            </Show>
                          </div>
                        </div>
                        <Show when={currentPlayer().theme.bgImage}>
                          <div class="flex flex-col gap-3 pt-4 border-t border-slate-700/50">
                            <div>
                              <label class="block text-sm font-bold text-slate-200 mb-1">Background Blur</label>
                              <p class="text-xs text-slate-500 mb-3">Adjust the blur intensity of the background image.</p>
                            </div>
                            <div class="flex items-center gap-4 bg-[#020617]/50 p-3 rounded-lg border border-slate-700">
                              <Sliders size={16} class="text-slate-400 shrink-0" />
                              <input type="range" min="0" max="24" step="1" value={currentPlayer().theme.bgBlur} onInput={(e) => updatePlayer({ theme: { ...currentPlayer().theme, bgBlur: parseInt(e.currentTarget.value) }})} class="w-full h-1.5 bg-slate-700 rounded appearance-none cursor-pointer accent-indigo-500" />
                              <span class="text-xs font-mono font-bold text-slate-300 w-8 text-right">{currentPlayer().theme.bgBlur}px</span>
                            </div>
                          </div>
                        </Show>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </Show>

          </div>
        </div>
      </main>
    </div>
  );
}