// src/components/Dashboard.tsx
// The command centre. The main panel now shows ACCOUNT information from the
// live Wynncraft API snapshot (the full character roster lives in the
// Characters tab). Notes, arsenal, stable, activity and health stay as before.
import { createSignal, createMemo, createEffect, onMount, onCleanup, Show, For } from 'solid-js';
import {
  Sparkles, Plus, X, Edit, Trash2, Check, ChevronRight, Sword, Hammer,
  Bookmark, Flame, StickyNote, Activity, Database, Cpu, HardDrive,
  RefreshCw, ArrowRight, Crown, Users, User, Layers, Heart, Zap, Clock,
  TrendingUp, AlertTriangle, CheckCircle, Info, Pin, FolderOpen, Trophy, Play, Shield
} from 'lucide-solid';
import { globalState } from '../store/itemStore';
import { showToast } from '../store/toastStore';
import { loadBuildIntoBuilder } from './Builder';
import { loadCraftIntoCrafting } from './Crafting';
import { openMountSaved } from './Mounts';
import { averageLimit, totalPotential, highestTraitLevel, canBreed, limitHeadroom } from '../engine/MountCalc';
import { StatTile, InfoRow, Chip, fmtHours, timeAgo } from './Kit';

const MAX_LEVEL = 121;

const CLASSES = [
  { key: 'bow', name: 'Archer', color: '#55ff55', icon: '/wynncraft/Items/Weapons/bow.png' },
  { key: 'spear', name: 'Warrior', color: '#ff5555', icon: '/wynncraft/Items/Weapons/spear.png' },
  { key: 'wand', name: 'Mage', color: '#55ffff', icon: '/wynncraft/Items/Weapons/wand.png' },
  { key: 'dagger', name: 'Assassin', color: '#ffff55', icon: '/wynncraft/Items/Weapons/dagger.png' },
  { key: 'relik', name: 'Shaman', color: '#ff55ff', icon: '/wynncraft/Items/Weapons/relik.png' }
];

const API_CLASS: Record<string, { key: string; name: string; color: string; icon: string }> = {
  ARCHER: CLASSES[0], WARRIOR: CLASSES[1], MAGE: CLASSES[2], ASSASSIN: CLASSES[3], SHAMAN: CLASSES[4]
};
const classOfApi = (t: any) => API_CLASS[String(t || '').toUpperCase()] || { key: 'bow', name: 'Unknown', color: '#94a3b8', icon: '/wynncraft/Items/Frame/square.png' };
const classOf = (key: any) => {
  const k = String(key || '').toLowerCase();
  return CLASSES.find(c => c.key === k) || { key: 'bow', name: 'Unknown', color: '#94a3b8', icon: '/wynncraft/Items/Frame/square.png' };
};

const NOTE_COLORS = [
  { key: 'amber', bg: 'rgba(245,158,11,.10)', bd: 'rgba(245,158,11,.42)', tx: '#fbbf24', dot: '#f59e0b' },
  { key: 'emerald', bg: 'rgba(16,185,129,.10)', bd: 'rgba(16,185,129,.42)', tx: '#34d399', dot: '#10b981' },
  { key: 'cyan', bg: 'rgba(34,211,238,.10)', bd: 'rgba(34,211,238,.42)', tx: '#22d3ee', dot: '#06b6d4' },
  { key: 'rose', bg: 'rgba(244,63,94,.10)', bd: 'rgba(244,63,94,.42)', tx: '#fb7185', dot: '#f43f5e' },
  { key: 'violet', bg: 'rgba(168,85,247,.10)', bd: 'rgba(168,85,247,.42)', tx: '#c084fc', dot: '#a855f7' }
];
const noteColor = (key: any) => NOTE_COLORS.find(c => c.key === key) || NOTE_COLORS[0];

const uid = (p: string) => `${p}_${Date.now()}_${Math.floor(Math.random() * 9999)}`;
const fmt = (n: any) => (Number(n) || 0).toLocaleString();
const titleCase = (s: any) => { const v = String(s || '').toLowerCase(); return v ? v.charAt(0).toUpperCase() + v.slice(1) : ''; };
const dateFmt = (iso: any) => (iso ? new Date(iso).toLocaleDateString() : '-');
const relTime = (iso: any): string => timeAgo(iso);
const todayKey = () => { const d = new Date(); return `${d.getUTCFullYear()}-${d.getUTCMonth() + 1}-${d.getUTCDate()}`; };
const mountIcon = (species: any) => {
  const s = String(species || 'Horse').toLowerCase();
  if (s === 'wyvern') return '/wynncraft/Items/Etc/Wyvern.png';
  if (s === 'adasaur') return '/wynncraft/Items/Etc/Adasaur.png';
  return '/wynncraft/Items/Etc/Horse.png';
};
const craftIcon = (cat: any) => {
  const c = String(cat || '').toLowerCase();
  if (['potion', 'scroll', 'food'].includes(c)) return `/wynncraft/Items/Materials/${c}.png`;
  if (['bow', 'spear', 'wand', 'dagger', 'relik'].includes(c)) return `/wynncraft/Items/Weapons/${c}.png`;
  if (['helmet', 'chestplate', 'leggings', 'boots'].includes(c)) return `/wynncraft/Items/Armours/${c}.png`;
  if (['ring', 'bracelet', 'necklace'].includes(c)) return `/wynncraft/Items/Accessories/${c}.png`;
  return '/wynncraft/Items/Ingredient/ingredient.png';
};

const Styles = () => (
  <style>{`
.dash-scroll::-webkit-scrollbar{width:8px;height:8px}
.dash-scroll::-webkit-scrollbar-track{background:#0b1120;border-radius:8px}
.dash-scroll::-webkit-scrollbar-thumb{background:linear-gradient(#334155,#1e293b);border-radius:8px;border:2px solid #0b1120}
.dash-scroll::-webkit-scrollbar-thumb:hover{background:linear-gradient(#4f46e5,#22d3ee)}
@keyframes dashUp{from{opacity:0;transform:translateY(16px)}to{opacity:1;transform:none}}
.dash-up{animation:dashUp .55s cubic-bezier(.2,.8,.3,1) both}
@keyframes dashAurora{0%{transform:translate3d(-10px,-8px,0) scale(1)}50%{transform:translate3d(14px,10px,0) scale(1.12)}100%{transform:translate3d(-10px,-8px,0) scale(1)}}
.dash-aurora{animation:dashAurora 14s ease-in-out infinite}
@keyframes dashSweep{0%{transform:translateX(-120%)}100%{transform:translateX(320%)}}
.dash-sweep{animation:dashSweep 2.6s linear infinite}
.dash-grain{background-image:radial-gradient(rgba(148,163,184,.16) 1px,transparent 1px);background-size:18px 18px}
.dash-card{transition:transform .18s cubic-bezier(.2,.8,.3,1),border-color .18s,box-shadow .18s}
.dash-card:hover{transform:translateY(-3px)}
.dash-clamp3{display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}
.dash-pixel{image-rendering:pixelated}
`}</style>
);

const Panel = (p: { title: string; icon: any; accent: string; note?: string; right?: any; children: any; delay?: number; bodyClass?: string }) => (
  <div class="relative rounded-2xl border overflow-hidden shadow-[0_20px_60px_-30px_rgba(0,0,0,.95)] dash-up flex flex-col"
    style={{
      'border-color': `${p.accent}30`,
      background: 'linear-gradient(168deg, rgba(15,23,42,.92), rgba(6,10,22,.96))',
      'animation-delay': `${p.delay || 0}ms`
    }}>
    <div class="absolute inset-x-0 top-0 h-px" style={{ background: `linear-gradient(90deg,transparent,${p.accent},transparent)` }} />
    <div class="flex items-center justify-between gap-3 px-4 py-3 border-b shrink-0"
      style={{ 'border-color': `${p.accent}22`, background: `${p.accent}0d` }}>
      <div class="flex items-center gap-2.5 min-w-0">
        <span class="p-1.5 rounded-lg shrink-0" style={{ background: `${p.accent}1f`, color: p.accent }}>{p.icon}</span>
        <div class="min-w-0">
          <h3 class="text-[12px] font-black text-white uppercase tracking-[0.16em] leading-tight truncate">{p.title}</h3>
          <Show when={p.note}><p class="text-[10px] text-slate-400 font-semibold mt-0.5 truncate">{p.note}</p></Show>
        </div>
      </div>
      {p.right}
    </div>
    <div class={`p-4 flex-1 min-h-0 ${p.bodyClass || 'flex flex-col gap-3'}`}>{p.children}</div>
  </div>
);

const Kpi = (p: { icon: any; label: string; value: string; sub: string; accent: string; onClick?: () => void; delay: number }) => (
  <button onClick={() => p.onClick?.()}
    class="group relative overflow-hidden rounded-2xl border p-3.5 text-left dash-card dash-up"
    style={{
      'border-color': `${p.accent}33`,
      background: `linear-gradient(158deg, ${p.accent}16, rgba(8,12,24,.94) 68%)`,
      'animation-delay': `${p.delay}ms`
    }}>
    <div class="absolute inset-x-0 bottom-0 h-[2px] overflow-hidden opacity-60">
      <div class="h-full w-1/3 dash-sweep" style={{ background: `linear-gradient(90deg,transparent,${p.accent},transparent)` }} />
    </div>
    <div class="flex items-start justify-between gap-2">
      <span class="p-1.5 rounded-lg shrink-0" style={{ background: `${p.accent}22`, color: p.accent }}>{p.icon}</span>
      <Show when={p.onClick}>
        <ArrowRight size={13} class="text-slate-600 group-hover:text-white transition-colors shrink-0 mt-1" />
      </Show>
    </div>
    <div class="mt-2.5 text-[26px] leading-none font-black font-wynncraft text-white drop-shadow">{p.value}</div>
    <div class="mt-1.5 text-[9px] font-black uppercase tracking-[0.16em]" style={{ color: p.accent }}>{p.label}</div>
    <div class="text-[10px] text-slate-500 font-semibold truncate mt-0.5">{p.sub}</div>
  </button>
);

const GuildKpi = (p: { prefix: string; name: string; level: any; onClick: () => void; delay: number }) => {
  const c = '#ffaa00';
  return (
    <button onClick={p.onClick}
      class="group relative overflow-hidden rounded-2xl border p-3.5 text-left dash-card dash-up"
      style={{
        'border-color': `${c}33`,
        background: `linear-gradient(158deg, ${c}16, rgba(8,12,24,.94) 68%)`,
        'animation-delay': `${p.delay}ms`
      }}>
      <div class="absolute inset-x-0 bottom-0 h-[2px] overflow-hidden opacity-60">
        <div class="h-full w-1/3 dash-sweep" style={{ background: `linear-gradient(90deg,transparent,${c},transparent)` }} />
      </div>
      <div class="flex items-start justify-between gap-2">
        <span class="p-1.5 rounded-lg shrink-0" style={{ background: `${c}22`, color: c }}><Shield size={14} /></span>
        <ArrowRight size={13} class="text-slate-600 group-hover:text-white transition-colors shrink-0 mt-1" />
      </div>
      <Show when={p.prefix} fallback={
        <>
          <div class="mt-2.5 text-[22px] leading-none font-black font-wynncraft text-slate-600">[???]</div>
          <div class="mt-1.5 text-[9px] font-black uppercase tracking-[0.16em]" style={{ color: c }}>Guild</div>
          <div class="text-[10px] text-slate-500 font-semibold truncate mt-0.5">Click to request guild data</div>
        </>
      }>
        <div class="mt-2.5 text-[22px] leading-none font-black font-wynncraft drop-shadow truncate" style={{ color: c }}>[{p.prefix}]</div>
        <div class="mt-1.5 text-[9px] font-black uppercase tracking-[0.16em]" style={{ color: c }}>
          Guild{p.level ? ` · Lv. ${p.level}` : ''}
        </div>
        <div class="text-[10px] text-slate-400 font-semibold truncate mt-0.5">{p.name || 'Open the Guild tab'}</div>
      </Show>
    </button>
  );
};

const MiniBar = (p: { pct: number; color: string }) => (
  <div class="h-1.5 rounded-full bg-[#111827] overflow-hidden border border-[#1f2937]">
    <div class="h-full rounded-full transition-all duration-700"
      style={{ width: `${Math.max(0, Math.min(100, p.pct))}%`, background: `linear-gradient(90deg, ${p.color}88, ${p.color})`, 'box-shadow': `0 0 8px ${p.color}66` }} />
  </div>
);

const Empty = (p: { icon: any; title: string; sub: string; action?: string; onAction?: () => void; accent: string }) => (
  <div class="flex flex-col items-center justify-center text-center gap-2 py-8 px-4 rounded-xl border-2 border-dashed"
    style={{ 'border-color': `${p.accent}2e`, background: `${p.accent}08` }}>
    <span style={{ color: `${p.accent}` }} class="opacity-70">{p.icon}</span>
    <span class="text-[12px] font-black text-slate-300 uppercase tracking-widest">{p.title}</span>
    <span class="text-[11px] text-slate-500 leading-relaxed max-w-[260px]">{p.sub}</span>
    <Show when={p.action}>
      <button onClick={() => p.onAction?.()}
        class="mt-1 flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all hover:brightness-125"
        style={{ background: `${p.accent}22`, color: p.accent, border: `1px solid ${p.accent}55` }}>
        <Plus size={12} /> {p.action}
      </button>
    </Show>
  </div>
);

export default function Dashboard(props: {
  primaryColor: string;
  currentPlayer: any;
  players?: any[];
  saveProfile: (updates: any) => Promise<void>;
  setActiveTab: (tab: string) => void;
  openSaved?: (category: 'Builds' | 'Crafted Items') => void;
  setMountsTab?: (tab: any) => void;
  dbStatus?: any;
  scope?: any;
  storagePath?: string;
  onUpdateDatabases?: () => void;
  isUpdating?: boolean;
  appVersion?: string;
}) {
  const P = () => props.primaryColor || '#4f46e5';
  const [now, setNow] = createSignal(new Date());
  const [noteModal, setNoteModal] = createSignal(false);
  const [noteDraft, setNoteDraft] = createSignal<any>(null);
  const [confirmDel, setConfirmDel] = createSignal<any>(null);
  const [arsenalSort, setArsenalSort] = createSignal<'dps' | 'hp' | 'recent'>('dps');

  const player = createMemo(() => props.currentPlayer || {});
  const apiPlayer = createMemo(() => player().apiPlayer || null);
  const apiMain = createMemo(() => apiPlayer()?.main || null);
  const apiGuild = createMemo(() => player().apiGuild?.data || null);
  const gd = () => apiMain()?.globalData || {};

  const roster = createMemo(() => {
    const chars = apiPlayer()?.characters;
    if (!chars || typeof chars !== 'object') return [];
    const activeUuid = apiMain()?.activeCharacter;
    return Object.entries(chars)
      .map(([uuid, c]: [string, any]) => ({ uuid, c, active: uuid === activeUuid }))
      .sort((a, b) => (b.active ? 1 : 0) - (a.active ? 1 : 0) || (Number(b.c?.level) || 0) - (Number(a.c?.level) || 0));
  });
  const activeChar = createMemo(() => roster().find(x => x.active) || roster()[0] || null);

  const notes = createMemo<any[]>(() => Array.isArray(player().notes) ? player().notes : []);
  const allBuilds = createMemo<any[]>(() => (player().builds || []).filter((b: any) => b.mainCategory === 'Builds' || !b.mainCategory));
  const crafts = createMemo<any[]>(() => (player().builds || []).filter((b: any) => b.mainCategory === 'Crafted Items'));
  const mounts = createMemo<any[]>(() => player().mounts || []);
  const wynndle = createMemo<any>(() => player().wynndle || {});

  const guildPrefix = () => apiGuild()?.prefix || apiMain()?.guild?.prefix || '';
  const guildName = () => apiGuild()?.name || apiMain()?.guild?.name || '';
  const guildLevel = () => apiGuild()?.level ?? null;

  const persist = async (patch: any) => {
    try {
      if (!props.saveProfile) return;
      await props.saveProfile(patch);
    } catch (e: any) {
      showToast('Could not save to your profile: ' + (e?.message || 'unknown error'), 'error');
    }
  };

  const goSaved = (cat: 'Builds' | 'Crafted Items') => {
    if (props.openSaved) props.openSaved(cat);
    else props.setActiveTab('saved-builds');
  };
  const goMounts = (tab: any, species?: any) => {
    if (species) openMountSaved(species);
    props.setMountsTab?.(tab);
    props.setActiveTab('mounts');
  };
  const loadBuild = (b: any) => {
    if (!b) { showToast('That build no longer exists.', 'error'); return; }
    loadBuildIntoBuilder(b);
    props.setActiveTab('builder');
    showToast(`Loaded "${b.name}" into Build Maker.`, 'success');
  };
  const loadCraft = (c: any) => {
    if (!c) return;
    loadCraftIntoCrafting(c);
    props.setActiveTab('crafting');
  };

  const peakDps = createMemo(() => {
    let best = 0, name = 'No builds yet';
    for (const b of allBuilds()) {
      const v = Number(b.summary?.dps) || 0;
      if (v > best) { best = v; name = b.name; }
    }
    return { value: best, name };
  });
  const peakHp = createMemo(() => {
    let best = 0, name = 'No builds yet';
    for (const b of allBuilds()) {
      const v = Number(b.summary?.hp) || 0;
      if (v > best) { best = v; name = b.name; }
    }
    return { value: best, name };
  });
  const classStats = createMemo(() => {
    const counts: Record<string, number> = {};
    for (const b of allBuilds()) {
      const k = String(b.build?.weapon?.subType || b.category || '').toLowerCase();
      counts[k] = (counts[k] || 0) + 1;
    }
    const total = allBuilds().length || 1;
    return CLASSES.map(c => ({ ...c, count: counts[c.key] || 0, pct: Math.round(((counts[c.key] || 0) / total) * 100) }));
  });
  const rankedBuilds = createMemo(() => {
    const list = [...allBuilds()];
    const s = arsenalSort();
    if (s === 'recent') list.sort((a, b) => new Date(b.updatedAt || b.createdAt || 0).getTime() - new Date(a.updatedAt || a.createdAt || 0).getTime());
    else list.sort((a, b) => (Number(b.summary?.[s]) || 0) - (Number(a.summary?.[s]) || 0));
    return list.slice(0, 5);
  });
  const topMounts = createMemo(() =>
    [...mounts()].sort((a, b) => totalPotential(b.stats || {}) - totalPotential(a.stats || {})).slice(0, 3)
  );
  const doneNotes = createMemo(() => notes().filter(n => n.done));
  const sortedNotes = createMemo(() =>
    [...notes()].sort((a, b) =>
      (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) ||
      (a.done ? 1 : 0) - (b.done ? 1 : 0) ||
      new Date(b.updatedAt || 0).getTime() - new Date(a.updatedAt || 0).getTime())
  );
  const activity = createMemo(() => {
    const out: any[] = [];
    for (const b of allBuilds()) out.push({
      kind: 'build', id: b.id, name: b.name, at: b.updatedAt || b.createdAt, data: b,
      icon: classOf(b.build?.weapon?.subType).icon,
      sub: `${classOf(b.build?.weapon?.subType).name} · Lv. ${b.level || '?'}`,
      color: classOf(b.build?.weapon?.subType).color, verb: b.updatedAt ? 'Build updated' : 'Build saved'
    });
    for (const c of crafts()) out.push({
      kind: 'craft', id: c.id, name: c.name, at: c.updatedAt || c.createdAt, data: c,
      icon: craftIcon(c.category), sub: titleCase(c.category), color: '#00aaaa',
      verb: c.updatedAt ? 'Craft updated' : 'Craft saved'
    });
    for (const m of mounts()) out.push({
      kind: 'mount', id: m.id, name: m.name, at: m.createdAt, data: m,
      icon: mountIcon(m.species), sub: `${m.species || 'Horse'} · Pot ${totalPotential(m.stats || {})}`,
      color: '#38bdf8', verb: 'Mount registered'
    });
    return out.filter(x => x.at).sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime()).slice(0, 8);
  });
  const playedToday = (mode: 'weapon' | 'armor') => {
    const w = wynndle();
    if (w?.[mode]?.lastPlayed === todayKey()) return true;
    return (w?.history || []).some((h: any) => h.date === todayKey() && h.type === mode);
  };
  const dataReady = createMemo(() => globalState.isLoaded && Object.keys(globalState.items || {}).length > 0);
  const engineVersion = createMemo(() => props.dbStatus?.engine?.version || props.dbStatus?.dataVersion || props.scope?.dataVersion || '-');
  const lastUpdated = createMemo(() => props.dbStatus?.lastUpdated ? relTime(props.dbStatus.lastUpdated) : 'Never');

  const openNewNote = () => { setNoteDraft({ id: '', title: '', body: '', color: 'amber', pinned: false, done: false }); setNoteModal(true); };
  const openEditNote = (n: any) => { setNoteDraft(JSON.parse(JSON.stringify(n))); setNoteModal(true); };
  const saveNote = async () => {
    const d = noteDraft();
    if (!d) return;
    if (!String(d.title || '').trim() && !String(d.body || '').trim()) { showToast('Write something in the note first.', 'error'); return; }
    const isNew = !d.id;
    const entry = { ...d, id: d.id || uid('note'), title: String(d.title || '').trim() || 'Untitled note', updatedAt: new Date().toISOString() };
    const list = isNew ? [...notes(), entry] : notes().map(n => n.id === entry.id ? entry : n);
    await persist({ notes: list });
    setNoteModal(false); setNoteDraft(null);
    showToast(isNew ? 'Note pinned to your dashboard.' : 'Note updated.', 'success');
  };
  const togglePin = async (id: string) => {
    await persist({ notes: notes().map(n => n.id === id ? { ...n, pinned: !n.pinned } : n) });
  };
  const toggleNoteDone = async (id: string) => {
    await persist({ notes: notes().map(n => n.id === id ? { ...n, done: !n.done } : n) });
  };
  const clearDoneNotes = async () => {
    const left = notes().filter(n => !n.done);
    if (left.length === notes().length) return;
    await persist({ notes: left });
    showToast('Ticked-off notes cleared.', 'success');
  };
  const askDelete = (id: string, label: string) => setConfirmDel({ id, label });
  const doDelete = async () => {
    const c = confirmDel();
    if (!c) return;
    await persist({ notes: notes().filter(x => x.id !== c.id) });
    setConfirmDel(null);
    showToast('Deleted.', 'success');
  };

  onMount(() => {
    const t = setInterval(() => setNow(new Date()), 1000);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (confirmDel()) setConfirmDel(null);
        else if (noteModal()) setNoteModal(false);
      }
    };
    window.addEventListener('keydown', onKey);
    onCleanup(() => { clearInterval(t); window.removeEventListener('keydown', onKey); });
  });
  createEffect(() => {
    const id = player().id;
    if (id) { setNoteModal(false); setConfirmDel(null); }
  });

  const clock = () => now().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  const dateLabel = () => now().toLocaleDateString([], { weekday: 'long', day: 'numeric', month: 'long' });
  const btnGhost = 'flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[#334155] bg-[#0b1120] text-[10px] font-bold text-slate-300 hover:text-white hover:border-slate-500 transition-colors';

  return (
    <div class="w-full flex flex-col gap-5 pb-14 font-sans">
      <Styles />

      {/* DELETE CONFIRM */}
      <Show when={confirmDel()}>
        <div class="fixed inset-0 z-[300] flex items-center justify-center bg-black/70 backdrop-blur-sm p-4" onClick={() => setConfirmDel(null)}>
          <div class="bg-[#0f172a] border border-rose-500/40 rounded-2xl p-6 shadow-2xl flex flex-col gap-4 w-full max-w-sm" onClick={e => e.stopPropagation()}>
            <div class="flex items-center justify-between">
              <h3 class="text-white font-black tracking-widest uppercase text-sm flex items-center gap-2">
                <Trash2 size={17} class="text-rose-400" /> Delete
              </h3>
              <button onClick={() => setConfirmDel(null)} class="text-slate-400 hover:text-white"><X size={18} /></button>
            </div>
            <p class="text-sm text-slate-300 leading-relaxed">
              Remove <strong class="text-white">{confirmDel().label}</strong>? This cannot be undone.
            </p>
            <div class="flex justify-end gap-2 pt-4 border-t border-[#1e293b]">
              <button class="px-4 py-2 text-xs font-bold bg-[#111827] border border-[#334155] rounded-lg hover:bg-[#1e293b] text-white transition-colors" onClick={() => setConfirmDel(null)}>Cancel</button>
              <button class="px-4 py-2 text-xs font-bold rounded-lg bg-rose-600/20 text-rose-300 border border-rose-500/50 hover:bg-rose-600/40 transition-colors" onClick={doDelete}>Delete</button>
            </div>
          </div>
        </div>
      </Show>

      {/* NOTE MODAL */}
      <Show when={noteModal() && noteDraft()}>
        <div class="fixed inset-0 z-[250] flex items-center justify-center bg-black/75 backdrop-blur-sm p-4" onClick={() => setNoteModal(false)}>
          <div class="bg-[#0b1120] border rounded-2xl shadow-2xl w-full max-w-lg flex flex-col overflow-hidden"
            style={{ 'border-color': noteColor(noteDraft().color).bd }} onClick={e => e.stopPropagation()}>
            <div class="flex items-center justify-between px-5 py-3.5 border-b border-[#1e293b]" style={{ background: noteColor(noteDraft().color).bg }}>
              <h3 class="text-sm font-black text-white uppercase tracking-widest flex items-center gap-2">
                <StickyNote size={16} style={{ color: noteColor(noteDraft().color).tx }} />
                {noteDraft().id ? 'Edit Note' : 'New Note'}
              </h3>
              <button onClick={() => setNoteModal(false)} class="text-slate-400 hover:text-white"><X size={18} /></button>
            </div>
            <div class="p-5 flex flex-col gap-4">
              <input type="text" placeholder="Title" value={noteDraft().title}
                onInput={e => setNoteDraft((d: any) => ({ ...d, title: e.currentTarget.value }))}
                class="w-full bg-[#020617] border border-[#334155] rounded-lg px-3 py-2.5 text-sm font-bold text-white outline-none focus:border-slate-400" />
              <textarea rows={6} placeholder="Reminder, drop list, trade prices, raid plan… tick it off on the dashboard when it's done." value={noteDraft().body}
                onInput={e => setNoteDraft((d: any) => ({ ...d, body: e.currentTarget.value }))}
                class="w-full bg-[#020617] border border-[#334155] rounded-lg px-3 py-2.5 text-[13px] text-slate-200 outline-none focus:border-slate-400 resize-none dash-scroll leading-relaxed" />
              <div class="flex items-center justify-between gap-3 flex-wrap">
                <div class="flex items-center gap-2">
                  <span class="text-[10px] font-black text-slate-500 uppercase tracking-widest">Colour</span>
                  <For each={NOTE_COLORS}>{c => (
                    <button onClick={() => setNoteDraft((d: any) => ({ ...d, color: c.key }))}
                      class="w-6 h-6 rounded-full border-2 transition-transform hover:scale-110"
                      style={{ background: c.dot, 'border-color': noteDraft().color === c.key ? '#ffffff' : 'transparent' }} />
                  )}</For>
                </div>
                <button onClick={() => setNoteDraft((d: any) => ({ ...d, pinned: !d.pinned }))}
                  class="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-[10px] font-bold transition-colors"
                  style={{ 'border-color': noteDraft().pinned ? '#fbbf2466' : '#334155', color: noteDraft().pinned ? '#fbbf24' : '#94a3b8', background: noteDraft().pinned ? 'rgba(245,158,11,.12)' : '#020617' }}>
                  <Pin size={12} /> {noteDraft().pinned ? 'Pinned' : 'Pin to top'}
                </button>
              </div>
            </div>
            <div class="flex justify-end gap-2 px-5 py-3.5 border-t border-[#1e293b] bg-[#020617]">
              <button class="px-4 py-2 text-xs font-bold bg-[#111827] border border-[#334155] rounded-lg hover:bg-[#1e293b] text-white transition-colors" onClick={() => setNoteModal(false)}>Cancel</button>
              <button class="px-5 py-2 text-xs font-black uppercase tracking-widest rounded-lg text-white transition-all hover:brightness-125"
                style={{ background: `linear-gradient(100deg, ${P()}, #22d3ee)` }} onClick={saveNote}>Save note</button>
            </div>
          </div>
        </div>
      </Show>

      {/* HERO */}
      <div class="relative overflow-hidden rounded-3xl border p-5 md:p-6 shadow-2xl dash-up"
        style={{
          'border-color': `${P()}44`,
          background: `linear-gradient(125deg, ${P()}30 0%, rgba(9,14,28,.96) 44%, rgba(34,211,238,.14) 78%, rgba(85,255,85,.10) 100%)`
        }}>
        <div class="pointer-events-none absolute inset-0 overflow-hidden">
          <div class="absolute -top-36 -left-24 w-[440px] h-[440px] rounded-full blur-3xl dash-aurora"
            style={{ background: `radial-gradient(circle, ${P()}55, transparent 66%)` }} />
          <div class="absolute -bottom-44 right-4 w-[400px] h-[400px] rounded-full blur-3xl dash-aurora"
            style={{ background: 'radial-gradient(circle, rgba(34,211,238,.28), transparent 66%)', 'animation-delay': '2.4s' }} />
        </div>
        <div class="absolute inset-0 dash-grain opacity-30 pointer-events-none" />
        <div class="absolute inset-x-0 top-0 h-px" style={{ background: `linear-gradient(90deg,transparent,${P()},#22d3ee,#55ff55,transparent)` }} />
        <div class="relative flex flex-col lg:flex-row lg:items-center gap-5">
          <div class="flex items-center gap-4 flex-1 min-w-0">
            <div class="w-16 h-16 rounded-2xl overflow-hidden border-2 flex items-center justify-center bg-[#020617] shrink-0"
              style={{ 'border-color': `${P()}88`, 'box-shadow': `0 0 24px ${P()}44` }}>
              <Show when={player().profilePic} fallback={<User size={26} class="text-slate-500" />}>
                <img src={player().profilePic} class="w-full h-full object-cover" />
              </Show>
            </div>
            <div class="min-w-0 flex-1">
              <span class="text-[9px] font-black uppercase tracking-[0.3em] text-slate-400">Welcome back</span>
              <h1 class="text-2xl md:text-3xl font-black text-white tracking-tight drop-shadow leading-tight truncate">{player().name || 'Player'}</h1>
              <div class="mt-1 flex items-center gap-2 flex-wrap">
                <Show when={apiPlayer()}>
                  <span class="flex items-center gap-1.5 px-2 py-1 rounded-lg border text-[10px] font-black uppercase tracking-wider"
                    style={apiMain()?.online
                      ? { 'border-color': '#34d39955', background: '#34d39914', color: '#34d399' }
                      : { 'border-color': '#33415566', background: '#0b112014', color: '#64748b' }}>
                    <span class="w-1.5 h-1.5 rounded-full" style={{ background: apiMain()?.online ? '#34d399' : '#475569' }} />
                    {apiMain()?.online ? `Online${apiMain()?.server ? ' · ' + apiMain().server : ''}` : 'Offline'}
                  </span>
                </Show>
                <Show when={activeChar()}>
                  <span class="flex items-center gap-1.5 px-2 py-1 rounded-lg border text-[10px] font-black uppercase tracking-wider"
                    style={{ 'border-color': `${classOfApi(activeChar().c?.type).color}55`, background: `${classOfApi(activeChar().c?.type).color}14`, color: classOfApi(activeChar().c?.type).color }}>
                    <img src={classOfApi(activeChar().c?.type).icon} class="w-3.5 h-3.5 object-contain dash-pixel" />
                    {activeChar().c?.nickname || classOfApi(activeChar().c?.type).name} · Lv. {activeChar().c?.level}
                  </span>
                </Show>
                <Show when={guildPrefix()}>
                  <span class="text-[11px] font-wynncraft font-black text-[#ffaa00]">[{guildPrefix()}]</span>
                </Show>
                <Show when={!apiPlayer()}>
                  <button onClick={() => props.setActiveTab('characters')} class="flex items-center gap-1.5 text-[11px] font-bold text-slate-400 hover:text-white transition-colors">
                    <RefreshCw size={12} /> Fetch your account from Wynncraft
                  </button>
                </Show>
              </div>
            </div>
          </div>
          <div class="flex flex-col items-start lg:items-end gap-2.5 shrink-0">
            <div class="flex items-center gap-2.5">
              <span class="text-[10px] font-bold text-slate-400 flex items-center gap-1.5"><Clock size={11} /> {dateLabel()}</span>
              <span class="text-[13px] font-mono font-black px-2 py-0.5 rounded-md border"
                style={{ color: '#22d3ee', 'border-color': '#22d3ee44', background: '#22d3ee12' }}>{clock()}</span>
            </div>
            <div class="flex flex-wrap gap-2">
              <button onClick={() => props.setActiveTab('builder')} class={btnGhost}><Sword size={13} /> Build Maker</button>
              <button onClick={() => props.setActiveTab('crafting')} class={btnGhost}><Hammer size={13} /> Crafting</button>
              <button onClick={() => goSaved('Builds')} class={btnGhost}><Bookmark size={13} /> Saved</button>
              <button onClick={() => props.onUpdateDatabases?.()} disabled={props.isUpdating}
                class="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-widest text-white transition-all hover:brightness-125 disabled:opacity-60"
                style={{ background: `linear-gradient(100deg, ${P()}, #22d3ee)` }}>
                <RefreshCw size={13} class={props.isUpdating ? 'animate-spin' : ''} />
                {props.isUpdating ? 'Updating' : 'Update data'}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* KPI STRIP */}
      <div class="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
        <Kpi delay={80} icon={<Users size={14} />} label="Characters" value={String(roster().length)}
          sub={activeChar() ? `${activeChar().c?.nickname || classOfApi(activeChar().c?.type).name} active` : 'Fetch from Wynncraft'}
          accent={P()} onClick={() => props.setActiveTab('characters')} />
        <Kpi delay={120} icon={<Sword size={14} />} label="Builds" value={String(allBuilds().length)} sub={`${classStats().filter(c => c.count > 0).length} classes used`} accent="#55ff55" onClick={() => goSaved('Builds')} />
        <Kpi delay={160} icon={<Hammer size={14} />} label="Crafted" value={String(crafts().length)} sub={crafts().length ? 'Custom gear saved' : 'Nothing crafted yet'} accent="#00aaaa" onClick={() => goSaved('Crafted Items')} />
        <Kpi delay={200} icon={<Crown size={14} />} label="Mounts" value={String(mounts().length)} sub={mounts().length ? `Best ${totalPotential(topMounts()[0]?.stats || {})} potential` : 'Stable is empty'} accent="#38bdf8" onClick={() => goMounts('saved', 'Horse')} />
        <GuildKpi delay={240} prefix={guildPrefix()} name={guildName()} level={guildLevel()} onClick={() => props.setActiveTab('guild')} />
        <Kpi delay={280} icon={<Flame size={14} />} label="Wynndle" value={String(Math.max(Number(wynndle().weapon?.streak) || 0, Number(wynndle().armor?.streak) || 0))} sub="Best current streak" accent="#fb7185" onClick={() => props.setActiveTab('wynndle')} />
      </div>

      {/* ROW 1 : ACCOUNT + NOTES */}
      <div class="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        <div class="xl:col-span-8">
          <Panel title={apiMain()?.username || apiPlayer()?.username || 'Wynncraft Account'} icon={<User size={15} />} accent={P()} delay={320}
            note={apiPlayer() ? `Snapshot from ${relTime(apiPlayer()!.fetchedAt)} - refresh it in the Characters tab` : 'Live account stats from the Wynncraft API'}
            right={
              <button onClick={() => props.setActiveTab('characters')}
                class="shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-widest text-white transition-all hover:brightness-125"
                style={{ background: `linear-gradient(100deg, ${P()}, #22d3ee)` }}>
                <Users size={12} /> Characters
              </button>
            }>
            <Show when={apiPlayer()} fallback={
              <Empty accent={P()} icon={<User size={30} />} title="No account data yet"
                sub="Open the Characters tab and press Request Data. Your account totals, playtime and progress are pulled from Wynncraft and saved to this profile."
                action="Fetch account" onAction={() => props.setActiveTab('characters')} />
            }>
              <div class="flex flex-wrap gap-1.5">
                <Show when={apiMain()?.supportRank && apiMain().supportRank !== 'none'}>
                  <Chip hue={apiMain()?.legacyRankColour?.main || '#ffaa00'}>{titleCase(apiMain().supportRank)}</Chip>
                </Show>
                <Show when={apiMain()?.veteran}><Chip hue="#ffdf71">Veteran</Chip></Show>
                <Show when={apiMain()?.guild?.name}>
                  <button onClick={() => props.setActiveTab('guild')}
                    class="text-[10px] font-bold px-2 py-0.5 rounded border shrink-0 hover:brightness-125 transition-all flex items-center gap-1"
                    style={{ color: '#55ff55', 'border-color': '#55ff5544', background: '#55ff5512' }}>
                    <Shield size={10} /> [{apiMain().guild.prefix}] {apiMain().guild.name}
                    <Show when={apiMain().guild.rankStars}><span class="font-mono">{apiMain().guild.rankStars}</span></Show>
                  </button>
                </Show>
                <Show when={apiMain()?.online} fallback={<Chip hue="#64748b">Offline</Chip>}>
                  <Chip hue="#34d399">Online{apiMain()?.server ? ` · ${apiMain().server}` : ''}</Chip>
                </Show>
              </div>
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1.5">
                <InfoRow label="First join" value={dateFmt(apiMain()?.firstJoin)} />
                <InfoRow label="Last join" value={relTime(apiMain()?.lastJoin)} />
                <InfoRow label="Content completion" value={`${fmt(gd().contentCompletion)} pts`} color="#c084fc" />
                <InfoRow label="PvP kills / deaths" value={`${fmt(gd().pvp?.kills)} / ${fmt(gd().pvp?.deaths)}`} />
              </div>
              <div class="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-2">
                <StatTile label="Total Level" value={fmt(gd().totalLevel)} hue="#55ff55" />
                <StatTile label="Playtime" value={fmtHours(apiMain()?.playtime)} hue="#22d3ee" />
                <StatTile label="Mobs Killed" value={fmt(gd().mobsKilled)} hue="#ff5555" />
                <StatTile label="Chests Found" value={fmt(gd().chestsFound)} hue="#ffaa00" />
                <StatTile label="Quests Done" value={fmt(gd().completedQuests)} hue="#c084fc" />
                <StatTile label="Wars" value={fmt(gd().wars)} hue="#fb7185" />
                <StatTile label="World Events" value={fmt(gd().worldEvents)} hue="#38bdf8" />
                <StatTile label="Lootruns" value={fmt(gd().lootruns)} hue="#ffdf71" />
                <StatTile label="Caves" value={fmt(gd().caves)} hue="#34d399" />
                <StatTile label="Dungeons / Raids" value={`${fmt(gd().dungeons?.total)} / ${fmt(gd().raids?.total)}`} hue="#55ffff" />
              </div>
              <Show when={gd().guildRaids?.total > 0}>
                <InfoRow label="Guild raids completed" value={fmt(gd().guildRaids?.total)} color="#55ff55" />
              </Show>
            </Show>
          </Panel>
        </div>

        {/* NOTES */}
        <div class="xl:col-span-4">
          <Panel title="Notes" icon={<StickyNote size={15} />} accent="#fbbf24" delay={360}
            note={`${notes().length} saved · ${doneNotes().length} ticked off`}
            right={
              <div class="flex items-center gap-2 shrink-0">
                <Show when={doneNotes().length > 0}>
                  <button onClick={clearDoneNotes} class="text-[9px] font-black uppercase tracking-widest text-slate-500 hover:text-rose-400 transition-colors">Clear done</button>
                </Show>
                <button onClick={openNewNote} class="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-amber-500/40 bg-amber-500/12 text-[10px] font-black uppercase tracking-widest text-amber-300 hover:bg-amber-500/25 transition-colors">
                  <Plus size={13} /> Note
                </button>
              </div>
            }>
            <Show when={sortedNotes().length > 0} fallback={
              <Empty accent="#fbbf24" icon={<StickyNote size={28} />} title="Nothing written down"
                sub="Drop lists, trade prices, raid plans, things to farm tonight - write a note and tick it off when it's done."
                action="Write a note" onAction={openNewNote} />
            }>
              <div class="flex flex-col gap-2.5 max-h-[560px] overflow-y-auto dash-scroll pr-1">
                <For each={sortedNotes()}>{(n, i) => {
                  const c = () => noteColor(n.color);
                  return (
                    <div class="group relative rounded-xl border p-3 flex flex-col gap-1.5 dash-up transition-opacity"
                      style={{ 'border-color': c().bd, background: c().bg, opacity: n.done ? .55 : 1, 'animation-delay': `${380 + i() * 40}ms` }}>
                      <div class="flex items-start justify-between gap-2">
                        <div class="flex items-center gap-2 min-w-0">
                          <button onClick={() => toggleNoteDone(n.id)}
                            class="w-5 h-5 rounded-md border-2 flex items-center justify-center shrink-0 transition-all"
                            title={n.done ? 'Mark as not done' : 'Tick off'}
                            style={{ 'border-color': n.done ? c().dot : '#475569', background: n.done ? c().dot : 'transparent' }}>
                            <Show when={n.done}><Check size={12} class="text-[#06101f]" stroke-width={4} /></Show>
                          </button>
                          <Show when={n.pinned}>
                            <span class="flex items-center gap-1 text-[7px] font-black uppercase tracking-[0.16em] px-1.5 py-0.5 rounded-full bg-amber-400 text-[#0b1120] shrink-0" title="Pinned to top">
                              <Pin size={8} /> Pinned
                            </span>
                          </Show>
                          <span class={`text-[12px] font-black truncate ${n.done ? 'line-through text-slate-500' : ''}`}
                            style={n.done ? {} : { color: c().tx }}>{n.title}</span>
                        </div>
                        <div class="flex items-center gap-1 shrink-0 opacity-0 group-hover:opacity-100 transition-opacity">
                          <button onClick={() => togglePin(n.id)} class="p-1 rounded hover:bg-white/10 transition-colors" title={n.pinned ? 'Unpin' : 'Pin'}>
                            <Pin size={12} style={{ color: n.pinned ? '#fbbf24' : '#94a3b8' }} />
                          </button>
                          <button onClick={() => openEditNote(n)} class="p-1 rounded hover:bg-white/10 text-slate-400 hover:text-white transition-colors" title="Edit"><Edit size={12} /></button>
                          <button onClick={() => askDelete(n.id, n.title)} class="p-1 rounded hover:bg-rose-500/20 text-rose-400 transition-colors" title="Delete"><Trash2 size={12} /></button>
                        </div>
                      </div>
                      <p class={`text-[11px] leading-relaxed whitespace-pre-wrap dash-clamp3 pl-7 ${n.done ? 'text-slate-600 line-through' : 'text-slate-300'}`}>{n.body}</p>
                      <span class="text-[9px] text-slate-500 font-semibold mt-0.5 pl-7">{n.done ? 'Done · ' : ''}{relTime(n.updatedAt)}</span>
                    </div>
                  );
                }}</For>
              </div>
            </Show>
          </Panel>
        </div>
      </div>

      {/* ROW 2 : ARSENAL + STABLE */}
      <div class="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        <div class="xl:col-span-7">
          <Panel title="Arsenal" icon={<TrendingUp size={15} />} accent="#55ff55" delay={420}
            note="Class spread and your strongest saved builds">
            <div class="flex flex-col gap-2">
              <For each={classStats()}>{c => (
                <div class="flex items-center gap-2.5">
                  <img src={c.icon} class="w-4 h-4 object-contain dash-pixel shrink-0" style={{ opacity: c.count ? 1 : .3 }} />
                  <span class="text-[10px] font-black uppercase tracking-wider w-[62px] shrink-0" style={{ color: c.count ? c.color : '#475569' }}>{c.name}</span>
                  <div class="flex-1"><MiniBar pct={c.pct} color={c.color} /></div>
                  <span class="text-[11px] font-mono font-bold w-6 text-right shrink-0" style={{ color: c.count ? '#fff' : '#475569' }}>{c.count}</span>
                </div>
              )}</For>
            </div>
            <div class="flex items-center gap-1 pt-1 border-t border-[#1e293b]">
              <span class="text-[9px] font-black text-slate-500 uppercase tracking-widest mr-auto">Rank by</span>
              <For each={[['dps', 'DPS'], ['hp', 'HP'], ['recent', 'Recent']] as [any, string][]}>{([k, label]) => (
                <button onClick={() => setArsenalSort(k)}
                  class="px-2.5 py-1 rounded-md border text-[9px] font-black uppercase tracking-widest transition-colors"
                  style={arsenalSort() === k
                    ? { 'border-color': '#55ff5588', background: '#55ff5518', color: '#55ff55' }
                    : { 'border-color': '#1e293b', background: '#020617', color: '#64748b' }}>
                  {label}
                </button>
              )}</For>
            </div>
            <Show when={rankedBuilds().length > 0} fallback={
              <Empty accent="#55ff55" icon={<Sword size={26} />} title="No builds saved"
                sub="Make a build in the Build Maker and save it to your profile to see it ranked here."
                action="Open Build Maker" onAction={() => props.setActiveTab('builder')} />
            }>
              <div class="flex flex-col gap-1.5">
                <For each={rankedBuilds()}>{(b, i) => {
                  const meta = () => classOf(b.build?.weapon?.subType);
                  const medal = ['#ffdf71', '#cbd5e1', '#d97706'];
                  return (
                    <button onClick={() => loadBuild(b)}
                      class="group flex items-center gap-2.5 rounded-xl border border-[#1e293b] bg-[#020617] p-2.5 hover:border-slate-600 transition-colors text-left">
                      <span class="w-5 h-5 rounded-md flex items-center justify-center text-[10px] font-black shrink-0"
                        style={{ background: i() < 3 ? medal[i()] : '#1e293b', color: i() < 3 ? '#06101f' : '#64748b' }}>{i() + 1}</span>
                      <img src={meta().icon} class="w-5 h-5 object-contain dash-pixel shrink-0" />
                      <div class="min-w-0 flex-1">
                        <div class="text-[12px] font-bold text-white truncate">{b.name}</div>
                        <div class="text-[9px] font-semibold uppercase tracking-wider" style={{ color: meta().color }}>
                          {meta().name} · Lv.{b.level || '?'}
                        </div>
                      </div>
                      <div class="text-right shrink-0">
                        <Show when={arsenalSort() === 'hp'} fallback={
                          <div class="text-[12px] font-mono font-black text-[#55ff55]">{fmt(b.summary?.dps)}</div>
                        }>
                          <div class="text-[12px] font-mono font-black text-[#ff5555]">{fmt(b.summary?.hp)}</div>
                        </Show>
                        <div class="text-[8px] font-black uppercase tracking-widest text-slate-600">
                          {arsenalSort() === 'recent' ? relTime(b.updatedAt || b.createdAt) : arsenalSort() === 'hp' ? 'health' : 'dps'}
                        </div>
                      </div>
                      <ArrowRight size={13} class="text-slate-700 group-hover:text-white transition-colors shrink-0" />
                    </button>
                  );
                }}</For>
              </div>
            </Show>
            <div class="grid grid-cols-2 gap-2 pt-1">
              <div class="rounded-xl border border-[#ff555533] bg-[#ff55550d] p-2.5">
                <span class="text-[9px] font-black uppercase tracking-widest text-[#ff5555] flex items-center gap-1"><Heart size={10} /> Most HP</span>
                <div class="text-[16px] font-wynncraft font-black text-white mt-0.5">{fmt(peakHp().value)}</div>
                <div class="text-[9px] text-slate-500 font-semibold truncate">{peakHp().name}</div>
              </div>
              <div class="rounded-xl border border-[#ffaa0033] bg-[#ffaa000d] p-2.5">
                <span class="text-[9px] font-black uppercase tracking-widest text-[#ffaa00] flex items-center gap-1"><Zap size={10} /> Biggest Main Attack</span>
                <div class="text-[16px] font-wynncraft font-black text-white mt-0.5">{fmt(peakDps().value)}</div>
                <div class="text-[9px] text-slate-500 font-semibold truncate">{peakDps().name}</div>
              </div>
            </div>
          </Panel>
        </div>

        {/* STABLE */}
        <div class="xl:col-span-5">
          <Panel title="Stable" icon={<Crown size={15} />} accent="#38bdf8" delay={460}
            note="Your highest potential mounts"
            right={
              <button onClick={() => goMounts('guide')} class="shrink-0 text-[9px] font-black uppercase tracking-widest text-slate-500 hover:text-white transition-colors">Open</button>
            }>
            <Show when={topMounts().length > 0} fallback={
              <Empty accent="#38bdf8" icon={<Crown size={26} />} title="Empty stable"
                sub="Register a mount in the Mount Calculator to track potential and breeding here."
                action="Mount Calculator" onAction={() => goMounts('feeding')} />
            }>
              <div class="flex flex-col gap-2">
                <For each={topMounts()}>{m => {
                  const st = m.stats || {};
                  const ready = canBreed(st);
                  const room = limitHeadroom(st);
                  return (
                    <button onClick={() => goMounts('saved', m.species || 'Horse')}
                      class="group rounded-xl border border-[#1e293b] bg-[#020617] p-2.5 hover:border-sky-500/50 transition-colors text-left">
                      <div class="flex items-center gap-2">
                        <img src={mountIcon(m.species)} class="w-5 h-5 object-contain dash-pixel shrink-0" />
                        <span class="text-[12px] font-bold text-white truncate flex-1">{m.name}</span>
                        <span class="text-[13px] font-wynncraft font-black text-[#ffaa00] shrink-0">{totalPotential(st)}</span>
                      </div>
                      <div class="mt-1.5"><MiniBar pct={(averageLimit(st) / 40) * 100} color="#38bdf8" /></div>
                      <div class="mt-1.5 flex items-center gap-1.5 flex-wrap">
                        <span class="text-[9px] font-mono text-slate-500">avg {averageLimit(st).toFixed(1)}</span>
                        <span class="text-[9px] font-mono text-slate-500">top {highestTraitLevel(st)}</span>
                        <span class="text-[8px] font-black uppercase tracking-widest px-1.5 py-0.5 rounded border"
                          style={ready
                            ? { color: '#f0abfc', 'border-color': '#e879f955', background: '#e879f912' }
                            : { color: '#64748b', 'border-color': '#1e293b', background: '#0b1120' }}>
                          {ready ? (room === 0 ? 'Breed ready' : 'Breedable') : 'Growing'}
                        </span>
                      </div>
                    </button>
                  );
                }}</For>
              </div>
            </Show>
          </Panel>
        </div>
      </div>

      {/* ROW 3 : ACTIVITY + WYNNDLE */}
      <div class="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        <div class="xl:col-span-8">
          <Panel title="Recent Activity" icon={<Activity size={15} />} accent="#a855f7" delay={500}
            note="Everything you saved on this profile, newest first">
            <Show when={activity().length > 0} fallback={
              <Empty accent="#a855f7" icon={<Activity size={26} />} title="Nothing saved yet"
                sub="Builds, crafted items and mounts all show up here the moment you save them." />
            }>
              <div class="relative pl-4">
                <div class="absolute left-[7px] top-2 bottom-2 w-px bg-gradient-to-b from-[#a855f7]/60 via-[#334155] to-transparent" />
                <div class="flex flex-col gap-2">
                  <For each={activity()}>{(a, i) => (
                    <button
                      onClick={() => {
                        if (a.kind === 'build') loadBuild(a.data);
                        else if (a.kind === 'craft') loadCraft(a.data);
                        else if (a.kind === 'mount') goMounts('saved', a.data.species || 'Horse');
                      }}
                      class="group relative flex items-center gap-3 rounded-xl border border-[#1e293b] bg-[#020617] px-3 py-2.5 hover:border-slate-600 transition-colors text-left dash-up"
                      style={{ 'animation-delay': `${520 + i() * 35}ms` }}>
                      <span class="absolute -left-[13px] w-2.5 h-2.5 rounded-full border-2 border-[#0b1120] shrink-0"
                        style={{ background: a.color, 'box-shadow': `0 0 8px ${a.color}88` }} />
                      <img src={a.icon} class="w-6 h-6 object-contain dash-pixel shrink-0" onError={e => (e.currentTarget.style.display = 'none')} />
                      <div class="min-w-0 flex-1">
                        <div class="text-[12px] font-bold text-white truncate">{a.name}</div>
                        <div class="text-[10px] text-slate-500 font-semibold truncate">
                          <span style={{ color: a.color }}>{a.verb}</span> · {a.sub}
                        </div>
                      </div>
                      <span class="text-[10px] font-mono text-slate-600 shrink-0">{relTime(a.at)}</span>
                      <ArrowRight size={13} class="text-slate-700 group-hover:text-white transition-colors shrink-0" />
                    </button>
                  )}</For>
                </div>
              </div>
            </Show>
          </Panel>
        </div>
        <div class="xl:col-span-4">
          <Panel title="Wynndle" icon={<Flame size={15} />} accent="#fb7185" delay={540}
            note="Daily streaks - resets at midnight UTC"
            right={
              <button onClick={() => props.setActiveTab('wynndle')}
                class="shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-rose-500/40 bg-rose-500/12 text-[10px] font-black uppercase tracking-widest text-rose-300 hover:bg-rose-500/25 transition-colors">
                <Play size={12} /> Play
              </button>
            }>
            <div class="grid grid-cols-2 gap-3">
              <For each={[
                { key: 'weapon', label: 'Weapons', icon: '/wynncraft/Items/Weapons/bow.png', color: '#55ff55' },
                { key: 'armor', label: 'Armour', icon: '/wynncraft/Items/Armours/chestplate.png', color: '#55ffff' }
              ] as any[]}>{m => {
                const data = () => wynndle()[m.key] || { streak: 0, maxStreak: 0 };
                const done = () => playedToday(m.key);
                return (
                  <div class="rounded-xl border p-3 flex flex-col gap-2"
                    style={{ 'border-color': `${m.color}33`, background: `linear-gradient(155deg, ${m.color}10, rgba(6,10,22,.9))` }}>
                    <div class="flex items-center gap-2">
                      <img src={m.icon} class="w-4 h-4 object-contain dash-pixel" />
                      <span class="text-[10px] font-black uppercase tracking-widest" style={{ color: m.color }}>{m.label}</span>
                    </div>
                    <div class="flex items-end gap-3">
                      <div>
                        <div class="text-[24px] leading-none font-wynncraft font-black text-white">{data().streak || 0}</div>
                        <div class="text-[8px] font-black uppercase tracking-widest text-slate-500 flex items-center gap-1 mt-1">
                          <Flame size={9} class="text-rose-500" /> Current
                        </div>
                      </div>
                      <div class="ml-auto text-right">
                        <div class="text-[16px] leading-none font-wynncraft font-black text-amber-400">{data().maxStreak || 0}</div>
                        <div class="text-[8px] font-black uppercase tracking-widest text-slate-500 flex items-center gap-1 mt-1 justify-end">
                          <Trophy size={9} class="text-amber-500" /> Best
                        </div>
                      </div>
                    </div>
                    <span class="text-[9px] font-black uppercase tracking-widest px-2 py-1 rounded-md border text-center"
                      style={done()
                        ? { color: '#34d399', 'border-color': '#34d39944', background: '#34d39912' }
                        : { color: '#fbbf24', 'border-color': '#fbbf2444', background: '#fbbf2412' }}>
                      {done() ? 'Played today' : 'Not played yet'}
                    </span>
                  </div>
                );
              }}</For>
            </div>
            <div class="rounded-xl border border-[#1e293b] bg-[#020617] p-3 flex items-start gap-2.5">
              <Info size={14} class="text-slate-500 shrink-0 mt-0.5" />
              <p class="text-[11px] text-slate-400 leading-relaxed">
                Guess the Wynncraft item in 10 tries. Hints unlock at 5, 7 and 9 guesses.
                Keep both streaks alive to beat your record of{' '}
                <strong class="text-white">{Math.max(Number(wynndle().weapon?.maxStreak) || 0, Number(wynndle().armor?.maxStreak) || 0)}</strong>.
              </p>
            </div>
          </Panel>
        </div>
      </div>

      {/* SYSTEM HEALTH */}
      <div class="relative rounded-2xl border overflow-hidden shadow-xl dash-up"
        style={{ 'border-color': dataReady() ? '#33415566' : '#fbbf2455', background: 'linear-gradient(150deg, rgba(15,23,42,.9), rgba(6,10,22,.96))', 'animation-delay': '580ms' }}>
        <div class="absolute inset-x-0 top-0 h-px" style={{ background: 'linear-gradient(90deg,transparent,#334155,#22d3ee,transparent)' }} />
        <div class="flex items-center justify-between gap-3 px-4 py-3 border-b border-[#1e293b] flex-wrap">
          <div class="flex items-center gap-2.5">
            <span class="p-1.5 rounded-lg bg-slate-500/15 text-slate-300"><HardDrive size={15} /></span>
            <div>
              <h3 class="text-[12px] font-black text-white uppercase tracking-[0.16em] leading-tight">Toolbox Health</h3>
              <p class="text-[10px] text-slate-400 font-semibold mt-0.5">Offline database, calculator engine and storage</p>
            </div>
          </div>
          <div class="flex items-center gap-2">
            <span class="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-widest px-2.5 py-1 rounded-lg border"
              style={dataReady()
                ? { color: '#34d399', 'border-color': '#34d39944', background: '#34d39912' }
                : { color: '#fbbf24', 'border-color': '#fbbf2444', background: '#fbbf2412' }}>
              <Show when={dataReady()} fallback={<><AlertTriangle size={11} /> Update required</>}>
                <><CheckCircle size={11} /> Ready offline</>
              </Show>
            </span>
            <button onClick={() => props.setActiveTab('settings')} class={btnGhost}><FolderOpen size={12} /> Settings & Data</button>
          </div>
        </div>
        <div class="grid grid-cols-2 md:grid-cols-4 gap-px bg-[#131f36]">
          <div class="bg-[#060a16] p-4">
            <span class="text-[9px] font-black uppercase tracking-widest text-cyan-400 flex items-center gap-1.5"><Database size={11} /> Item database</span>
            <div class="mt-2 flex flex-col gap-1">
              <div class="flex justify-between text-[11px]"><span class="text-slate-500">Items</span><span class="font-mono font-bold text-white">{fmt(Object.keys(globalState.items || {}).length)}</span></div>
              <div class="flex justify-between text-[11px]"><span class="text-slate-500">Ingredients</span><span class="font-mono font-bold text-white">{fmt(Object.keys(globalState.ingredients || {}).length)}</span></div>
              <div class="flex justify-between text-[11px]"><span class="text-slate-500">Recipes</span><span class="font-mono font-bold text-white">{fmt(Object.keys(globalState.recipes || {}).length)}</span></div>
            </div>
          </div>
          <div class="bg-[#060a16] p-4">
            <span class="text-[9px] font-black uppercase tracking-widest text-emerald-400 flex items-center gap-1.5"><Cpu size={11} /> Calculator engine</span>
            <div class="mt-2 flex flex-col gap-1">
              <div class="flex justify-between text-[11px]"><span class="text-slate-500">Data version</span><span class="font-mono font-bold text-[#ffaa00]">{engineVersion()}</span></div>
              <div class="flex justify-between text-[11px]"><span class="text-slate-500">Engine files</span><span class="font-mono font-bold text-white">{props.scope ? fmt(props.scope.engineFiles) : '-'}</span></div>
              <div class="flex justify-between text-[11px]"><span class="text-slate-500">Updated</span><span class="font-mono font-bold text-white">{lastUpdated()}</span></div>
            </div>
          </div>
          <div class="bg-[#060a16] p-4">
            <span class="text-[9px] font-black uppercase tracking-widest text-violet-400 flex items-center gap-1.5"><Layers size={11} /> This profile</span>
            <div class="mt-2 flex flex-col gap-1">
              <div class="flex justify-between text-[11px]"><span class="text-slate-500">Characters (API)</span><span class="font-mono font-bold text-white">{roster().length}</span></div>
              <div class="flex justify-between text-[11px]"><span class="text-slate-500">Notes / done</span><span class="font-mono font-bold text-white">{notes().length} / {doneNotes().length}</span></div>
              <div class="flex justify-between text-[11px]"><span class="text-slate-500">Profiles</span><span class="font-mono font-bold text-white">{(props.players || []).length || 1}</span></div>
            </div>
          </div>
          <div class="bg-[#060a16] p-4">
            <span class="text-[9px] font-black uppercase tracking-widest text-sky-400 flex items-center gap-1.5"><HardDrive size={11} /> Storage</span>
            <div class="mt-2 flex flex-col gap-1">
              <div class="flex justify-between text-[11px]"><span class="text-slate-500">Backup files</span><span class="font-mono font-bold text-white">{props.scope ? fmt(props.scope.fileCount) : '-'}</span></div>
              <div class="flex justify-between text-[11px]"><span class="text-slate-500">On disk</span><span class="font-mono font-bold text-white">{props.scope ? `${((props.scope.totalBytes || 0) / 1048576).toFixed(1)} MB` : '-'}</span></div>
              <div class="text-[9px] font-mono text-slate-600 truncate mt-0.5" title={props.storagePath || ''}>{props.storagePath || 'Default location'}</div>
            </div>
          </div>
        </div>
        <Show when={!dataReady()}>
          <div class="px-4 py-3 border-t border-amber-500/25 bg-amber-500/10 flex items-center justify-between gap-3 flex-wrap">
            <span class="text-[11px] text-amber-200 font-semibold flex items-center gap-2">
              <AlertTriangle size={13} /> Your item database is empty - the catalogue and calculators need it.
            </span>
            <button onClick={() => props.onUpdateDatabases?.()} disabled={props.isUpdating}
              class="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500 text-[#0b1120] text-[10px] font-black uppercase tracking-widest hover:brightness-110 transition-all disabled:opacity-60">
              <RefreshCw size={12} class={props.isUpdating ? 'animate-spin' : ''} /> Download now
            </button>
          </div>
        </Show>
      </div>

      <div class="flex items-center justify-center gap-2 pt-1 text-[9px] font-black uppercase tracking-[0.28em] text-slate-700">
        <Sparkles size={11} /> Wynncraft Toolbox {props.appVersion || '1.0.0'} · everything stored locally
      </div>
    </div>
  );
}