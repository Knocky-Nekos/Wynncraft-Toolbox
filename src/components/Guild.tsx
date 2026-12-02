// src/components/Guild.tsx
// Live guild data from the Wynncraft API.
// Two sub-tabs, exactly like Characters:
//   My Guild     - the guild bound to this profile; Request Data saves it.
//   Guild Lookup - any guild, identical panels, NEVER saved to the profile.
// The guild lock freezes the NAME only: the input is disabled, but
// Request Data stays enabled and refreshes the bound guild's data.
import { createSignal, createMemo, createEffect, on, Show, For, type JSX } from 'solid-js';
import {
  Shield, RefreshCw, Users, Search, Crown, MapPin, Sword, Gift, Clock,
  Calendar, Flag, Info, AlertTriangle, Trophy, X, ChevronRight, User,
  Activity, BookOpen, Skull, Heart, Layers, TrendingUp, Flame, Lock, Unlock, Sparkles,
  Eye, History
} from 'lucide-solid';
import { showToast } from '../store/toastStore';
import {
  useRecentGuilds, rememberGuild, forgetGuild, clearRecentGuilds
} from '../store/lookupHistoryStore';
import { KitStyles, Hero, Panel, Chip, StatTile, EmptyState, TabPill, fmtNum, fmtHours, timeAgo } from './Kit';

const RANK_TIERS = [
  { key: 'owner', label: 'Owner', stars: '★★★★★', color: '#ffaa00' },
  { key: 'chief', label: 'Chief', stars: '★★★★', color: '#ff5555' },
  { key: 'strategist', label: 'Strategist', stars: '★★★', color: '#c084fc' },
  { key: 'captain', label: 'Captain', stars: '★★', color: '#55ffff' },
  { key: 'recruiter', label: 'Recruiter', stars: '★', color: '#55ff55' },
  { key: 'recruit', label: 'Recruit', stars: '', color: '#94a3b8' }
];

const BANNER_COLORS: Record<string, string> = {
  WHITE: '#e9ecec', ORANGE: '#f07613', MAGENTA: '#bd44b3', LIGHT_BLUE: '#3aafd9',
  YELLOW: '#f8c627', LIME: '#70b919', PINK: '#ed8dac', GRAY: '#3e4447',
  LIGHT_GRAY: '#8e8e86', CYAN: '#158991', PURPLE: '#792aac', BLUE: '#35399d',
  BROWN: '#724728', GREEN: '#546d1b', RED: '#a12722', BLACK: '#141519'
};
const bc = (c: any) => BANNER_COLORS[String(c || '').toUpperCase()] || '#888888';
const BANNER_DIR = '/wynncraft/banner/';

const PATTERN_FILE: Record<string, string> = {
  BASE: 'base', BORDER: 'border', BRICKS: 'bricks', CIRCLE: 'circle',
  CREEPER: 'creeper', CROSS: 'cross', CURLY_BORDER: 'curly_border',
  DIAGONAL_LEFT: 'diagonal_left', DIAGONAL_RIGHT: 'diagonal_right',
  DIAGONAL_UP_LEFT: 'diagonal_up_left', DIAGONAL_UP_RIGHT: 'diagonal_up_right',
  FLOW: 'flow', FLOWER: 'flower', GLOBE: 'globe', GRADIENT: 'gradient',
  GRADIENT_UP: 'gradient_up', GUSTER: 'guster',
  HALF_HORIZONTAL: 'half_horizontal', HALF_HORIZONTAL_BOTTOM: 'half_horizontal_bottom',
  HALF_VERTICAL: 'half_vertical', HALF_VERTICAL_RIGHT: 'half_vertical_right',
  MOJANG: 'mojang', PIGLIN: 'piglin', RHOMBUS: 'rhombus', SKULL: 'skull',
  SMALL_STRIPES: 'small_stripes', STRIPE_SMALL: 'small_stripes',
  SQUARE_BOTTOM_LEFT: 'square_bottom_left', SQUARE_BOTTOM_RIGHT: 'square_bottom_right',
  SQUARE_TOP_LEFT: 'square_top_left', SQUARE_TOP_RIGHT: 'square_top_right',
  STRAIGHT_CROSS: 'straight_cross',
  STRIPE_BOTTOM: 'stripe_bottom', STRIPE_CENTER: 'stripe_center',
  STRIPE_DOWNLEFT: 'stripe_downleft', STRIPE_DOWNRIGHT: 'stripe_downright',
  STRIPE_LEFT: 'stripe_left', STRIPE_MIDDLE: 'stripe_middle',
  STRIPE_RIGHT: 'stripe_right', STRIPE_TOP: 'stripe_top',
  TRIANGLE_BOTTOM: 'triangle_bottom', TRIANGLE_TOP: 'triangle_top',
  TRIANGLES_BOTTOM: 'triangles_bottom', TRIANGLES_TOP: 'triangles_top'
};

const PATTERN_LABELS: Record<string, string> = {
  BASE: 'Base', BORDER: 'Border', BRICKS: 'Field masoned', CIRCLE: 'Roundel',
  CREEPER: 'Creeper charge', CROSS: 'Saltire', CURLY_BORDER: 'Bordure indented',
  DIAGONAL_LEFT: 'Bend', DIAGONAL_RIGHT: 'Bend sinister',
  DIAGONAL_UP_LEFT: 'Per bend sinister', DIAGONAL_UP_RIGHT: 'Per bend',
  FLOW: 'Flow', FLOWER: 'Flower charge', GLOBE: 'Globe', GRADIENT: 'Gradient',
  GRADIENT_UP: 'Base gradient', GUSTER: 'Guster',
  HALF_HORIZONTAL: 'Per fess', HALF_HORIZONTAL_BOTTOM: 'Per fess inverted',
  HALF_VERTICAL: 'Per pale', HALF_VERTICAL_RIGHT: 'Per pale inverted',
  MOJANG: 'Thing', PIGLIN: 'Snout', RHOMBUS: 'Lozenge', SKULL: 'Skull charge',
  SMALL_STRIPES: 'Paly', STRIPE_SMALL: 'Paly',
  SQUARE_BOTTOM_LEFT: 'Base dexter canton', SQUARE_BOTTOM_RIGHT: 'Base sinister canton',
  SQUARE_TOP_LEFT: 'Chief dexter canton', SQUARE_TOP_RIGHT: 'Chief sinister canton',
  STRAIGHT_CROSS: 'Cross', STRIPE_BOTTOM: 'Base', STRIPE_CENTER: 'Pale',
  STRIPE_DOWNLEFT: 'Bend (thin)', STRIPE_DOWNRIGHT: 'Bend sinister (thin)',
  STRIPE_LEFT: 'Pale dexter', STRIPE_MIDDLE: 'Fess', STRIPE_RIGHT: 'Pale sinister',
  STRIPE_TOP: 'Chief', TRIANGLE_BOTTOM: 'Chevron', TRIANGLE_TOP: 'Inverted chevron',
  TRIANGLES_BOTTOM: 'Base indented', TRIANGLES_TOP: 'Chief indented'
};
const patternLabel = (p: any) => PATTERN_LABELS[String(p || '').toUpperCase()] || String(p || '');
const patternFile = (p: any): string | undefined => PATTERN_FILE[String(p || '').toUpperCase()];

const maskOf = (file: string): JSX.CSSProperties => ({
  '-webkit-mask-image': `url("${BANNER_DIR}${file}.png")`,
  '-webkit-mask-size': '100% 100%',
  '-webkit-mask-repeat': 'no-repeat',
  'mask-image': `url("${BANNER_DIR}${file}.png")`,
  'mask-size': '100% 100%',
  'mask-repeat': 'no-repeat'
});
const layerStyle = (file: string, color: string): JSX.CSSProperties => ({
  ...maskOf(file),
  'background-color': color,
  'image-rendering': 'pixelated'
});

const Banner = (p: { banner: any }) => {
  const layers = () => (Array.isArray(p.banner?.layers) ? p.banner.layers : []);
  return (
    <div class="flex items-start gap-4 flex-wrap">
      <div class="shrink-0 flex flex-col items-center">
        <div class="w-[104px] h-[7px] rounded-sm border border-black/60 relative"
          style={{ background: 'linear-gradient(180deg,#8a6a43,#5d4527 60%,#3e2d18)' }}>
          <span class="absolute -left-[3px] -top-[2px] w-[4px] h-[11px] rounded-sm bg-[#3e2d18] border border-black/60" />
          <span class="absolute -right-[3px] -top-[2px] w-[4px] h-[11px] rounded-sm bg-[#3e2d18] border border-black/60" />
        </div>
        <div class="relative -mt-[1px]" style={{ width: '84px', height: '168px', filter: 'drop-shadow(0 12px 16px rgba(0,0,0,.55))' }}>
          <div class="absolute inset-0 overflow-hidden" style={maskOf('base')}>
            <div class="absolute inset-0" style={{ 'background-color': bc(p.banner?.base) }} />
            <For each={layers()}>{(l: any) => {
              const file = patternFile(l?.pattern);
              return (
                <Show when={file}>
                  <div class="absolute inset-0" style={layerStyle(file!, bc(l?.colour))} />
                </Show>
              );
            }}</For>
            <div class="absolute inset-0 pointer-events-none"
              style={{ background: 'linear-gradient(105deg, rgba(255,255,255,.10), transparent 32%, rgba(0,0,0,.20) 92%)' }} />
          </div>
        </div>
      </div>
      <div class="flex flex-col gap-1.5 min-w-0 flex-1">
        <div class="flex items-center gap-2 text-[11px] text-slate-300">
          <span class="w-3.5 h-3.5 rounded border border-black/40 shrink-0" style={{ background: bc(p.banner?.base) }} />
          <span class="font-bold">Base</span>
          <span class="text-slate-500 capitalize">{String(p.banner?.base || '').toLowerCase().replace(/_/g, ' ')}</span>
        </div>
        <For each={layers()}>{(l: any, i) => {
          const file = patternFile(l?.pattern);
          return (
            <div class="flex items-center gap-2 text-[11px] text-slate-300">
              <span class="text-[9px] font-mono font-black text-slate-600 w-3 shrink-0">{i() + 1}</span>
              <Show when={file} fallback={
                <span class="w-3.5 h-3.5 rounded border border-black/40 shrink-0" style={{ background: bc(l?.colour) }} />
              }>
                <span class="relative w-[18px] h-[36px] rounded-[2px] border border-black/40 shrink-0 overflow-hidden"
                  style={{ background: bc(p.banner?.base) }}>
                  <span class="absolute inset-0" style={layerStyle(file!, bc(l?.colour))} />
                </span>
              </Show>
              <span class="font-bold truncate">{patternLabel(l?.pattern)}</span>
              <span class="text-slate-500 capitalize truncate">{String(l?.colour || '').toLowerCase().replace(/_/g, ' ')}</span>
            </div>
          );
        }}</For>
      </div>
    </div>
  );
};

const flattenMembers = (data: any) => {
  const out: { name: string; rank: string; stars: string; color: string; tier: number; m: any }[] = [];
  const members = data?.members;
  if (!members || typeof members !== 'object') return out;
  RANK_TIERS.forEach((tier, ti) => {
    const group = members[tier.key];
    if (!group || typeof group !== 'object') return;
    for (const [name, m] of Object.entries(group)) {
      out.push({ name, rank: tier.label, stars: tier.stars, color: tier.color, tier: ti, m });
    }
  });
  return out;
};

// Weekly objective helpers. The API leaves 'weekly' as {} for anonymous
// requesters (it requires an authenticated STRATEGIST+), so 'known' is false
// in that case and we render a Private lock instead of inventing numbers.
const weeklyOf = (m: any) => {
  const w = m?.weekly || {};
  const streak = Number(w.streak) || 0;
  const completed = w.completed === true;
  const known = typeof w.streak === 'number' || typeof w.completed === 'boolean';
  return { streak, completed, known };
};

const agoLong = (iso: any): string => {
  if (!iso) return 'unknown';
  const t = new Date(iso).getTime();
  if (!isFinite(t)) return 'unknown';
  const diff = Date.now() - t;
  if (diff < 60_000) return 'just now';
  const m = Math.floor(diff / 60_000);
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  if (d < 30) return `${d}d ago`;
  const mo = Math.floor(d / 30);
  const rd = d % 30;
  if (mo < 12) return rd > 0 ? `${mo}mo ${rd}d ago` : `${mo}mo ago`;
  const y = Math.floor(mo / 12);
  const rm = mo % 12;
  return rm > 0 ? `${y}y ${rm}mo ago` : `${y}y ago`;
};
const dateShort = (iso: any) => (iso ? new Date(iso).toLocaleDateString() : '-');
const stat = (v: any) => (v === null || v === undefined ? '-' : fmtNum(v));

const CLASS_META: Record<string, { name: string; color: string; icon: string }> = {
  archer: { name: 'Archer', color: '#55ff55', icon: '/wynncraft/Items/Weapons/bow.png' },
  warrior: { name: 'Warrior', color: '#ff5555', icon: '/wynncraft/Items/Weapons/spear.png' },
  mage: { name: 'Mage', color: '#55ffff', icon: '/wynncraft/Items/Weapons/wand.png' },
  assassin: { name: 'Assassin', color: '#ffff55', icon: '/wynncraft/Items/Weapons/dagger.png' },
  shaman: { name: 'Shaman', color: '#ff55ff', icon: '/wynncraft/Items/Weapons/relik.png' }
};
const classMeta = (t: any) => CLASS_META[String(t || '').toLowerCase()] || { name: 'Unknown', color: '#94a3b8', icon: '/wynncraft/Items/Frame/square.png' };

const MODE_ORDER = ['hardcore', 'ironman', 'ultimate_ironman', 'craftsman', 'hunted'] as const;
const MODE_META: Record<string, { name: string; color: string }> = {
  hardcore: { name: 'Hardcore', color: '#ff5555' },
  ironman: { name: 'Ironman', color: '#55ffff' },
  ultimate_ironman: { name: 'Ultimate Ironman', color: '#c084fc' },
  craftsman: { name: 'Craftsman', color: '#ffaa00' },
  hunted: { name: 'Hunted', color: '#fb7185' }
};
const modesOf = (c: any): string[] => {
  const arr: string[] = Array.isArray(c?.gamemode) ? c.gamemode.map((m: any) => String(m).toLowerCase()) : [];
  const has = (k: string) => arr.includes(k);
  return MODE_ORDER.filter(k => has(k) && !(k === 'ironman' && has('ultimate_ironman')));
};
const diedOf = (c: any): boolean => c?.meta?.died === true;
const isHardcore = (c: any): boolean => modesOf(c).includes('hardcore');

const GUILD_RANK_LABELS: Record<string, string> = {
  guildTotalRaids: 'Total Raids',
  grootslangSrGuilds: 'Grootslang SR',
  orphionSrGuilds: 'Orphion SR',
  colossusSrGuilds: 'Colossus SR',
  namelessSrGuilds: 'Nameless SR',
  frumaSrGuilds: 'Wartorn SR'
};
// Total first, then each raid in release order. Anything else follows.
const LB_ORDER = ['guildTotalRaids', 'grootslangSrGuilds', 'orphionSrGuilds', 'colossusSrGuilds', 'namelessSrGuilds', 'frumaSrGuilds'];
const guildRankLabel = (k: string) => {
  const season = /^guildSeason(\d+)$/.exec(k);
  if (season) return `Season ${season[1]}`;
  return GUILD_RANK_LABELS[k] || String(k).replace(/([a-z])([A-Z])/g, '$1 $2').replace(/^./, c => c.toUpperCase());
};

// Shared across BOTH sub-tabs - keyed by player name, so a lookup of someone
// you already inspected is instant.
const playerCache = new Map<string, any>();

type MemberSort = 'rank' | 'name' | 'xp' | 'joined' | 'seen' | 'weekly';
const SORTS: { id: MemberSort; label: string }[] = [
  { id: 'rank', label: 'Rank' },
  { id: 'name', label: 'Name' },
  { id: 'xp', label: 'XP' },
  { id: 'joined', label: 'Joined' },
  { id: 'seen', label: 'Last online' },
  { id: 'weekly', label: 'Weekly' }
];

// ---------------------------------------------------------------------------
// Shared view - used by BOTH sub-tabs so the information is identical.
// ---------------------------------------------------------------------------
interface GuildViewProps {
  api: () => any;
  loading: () => boolean;
  error: () => string | null;
  input: () => string;
  setInput: (v: string) => void;
  onRequest: () => void;
  requestLabel: string;
  accent: string;
  savedHint: string;
  currentPlayer: any;
  sort: () => MemberSort;
  setSort: (s: MemberSort) => void;
  emptyTitle: string;
  emptySub: string;
  // My Guild only: freeze the bound NAME (refresh still allowed).
  locked?: () => boolean;
  boundName?: () => string;
  onToggleLock?: () => void;
  onGoLookup?: () => void;
  // Lookup only: last 5 names, names only.
  recent?: () => string[];
  onPickRecent?: (name: string) => void;
  onForgetRecent?: (name: string) => void;
  onClearRecent?: () => void;
}

function GuildView(p: GuildViewProps) {
  const [memberSearch, setMemberSearch] = createSignal('');
  const api = createMemo(() => p.api() || null);
  const guild = createMemo(() => api()?.data || null);
  const sr = createMemo(() => api()?.sr || null);
  const isLocked = () => !!p.locked?.();
  const recent = () => p.recent?.() || [];
  const fieldValue = () => isLocked() ? (p.boundName?.() || '') : p.input();

  const [selectedMember, setSelectedMember] = createSignal<string | null>(null);
  const [charData, setCharData] = createSignal<any | null>(null);
  const [charLoading, setCharLoading] = createSignal(false);
  const [charError, setCharError] = createSignal<string | null>(null);
  const [charSelected, setCharSelected] = createSignal<string | null>(null);

  const allMembers = createMemo(() => flattenMembers(guild()));
  const weeklyAllPrivate = createMemo(() => allMembers().length > 0 && allMembers().every(x => !weeklyOf(x.m).known));

  // If the snapshot changes (profile switch / new guild) and the inspected
  // member no longer exists, close the inspector instead of showing a ghost.
  createEffect(() => {
    const sel = selectedMember();
    if (sel && !allMembers().some(x => x.name === sel)) {
      setSelectedMember(null);
      setCharData(null);
      setCharError(null);
      setCharSelected(null);
    }
  });

  const members = createMemo(() => {
    const q = memberSearch().toLowerCase();
    let list = allMembers();
    if (q) list = list.filter(x => x.name.toLowerCase().includes(q));
    const s = p.sort();
    const arr = [...list];
    if (s === 'name') arr.sort((a, b) => a.name.localeCompare(b.name));
    else if (s === 'xp') arr.sort((a, b) => (Number(b.m?.contributed) || 0) - (Number(a.m?.contributed) || 0));
    else if (s === 'joined') arr.sort((a, b) => new Date(a.m?.joined || 0).getTime() - new Date(b.m?.joined || 0).getTime());
    else if (s === 'seen') arr.sort((a, b) => new Date(b.m?.lastJoin || 0).getTime() - new Date(a.m?.lastJoin || 0).getTime());
    else if (s === 'weekly') arr.sort((a, b) =>
      (weeklyOf(b.m).streak - weeklyOf(a.m).streak) ||
      ((weeklyOf(b.m).completed ? 1 : 0) - (weeklyOf(a.m).completed ? 1 : 0)) ||
      ((Number(a.m?.contributionRank) || 999) - (Number(b.m?.contributionRank) || 999)));
    else arr.sort((a, b) => a.tier - b.tier || (Number(a.m?.contributionRank) || 999) - (Number(b.m?.contributionRank) || 999));
    return arr;
  });

  const seasons = createMemo(() => {
    const srk = guild()?.seasonRanks || {};
    return Object.entries(srk)
      .map(([s, v]: [string, any]) => ({
        season: Number(s),
        rating: Number(v?.rating) || 0,
        territories: Number(v?.finalTerritories) || 0,
        rank: guild()?.ranking?.['guildSeason' + s] ?? null
      }))
      .sort((a, b) => b.season - a.season);
  });

  // Total first, then raids in order; seasons live in their own panel.
  const guildRanks = createMemo(() => {
    const ranking = guild()?.ranking || {};
    const entries = Object.entries(ranking).filter(([k]) => !/^guildSeason\d+$/.test(k));
    const idx = (k: string) => { const i = LB_ORDER.indexOf(k); return i === -1 ? LB_ORDER.length : i; };
    entries.sort((a, b) => idx(a[0]) - idx(b[0]) || a[0].localeCompare(b[0]));
    return entries.map(([k, v]) => {
      const raidKey = k.replace('SrGuilds', '');
      const record = k === 'guildTotalRaids' ? sr()?.total : sr()?.raids?.[raidKey];
      return { key: k, label: guildRankLabel(k), value: Number(v) || 0, sr: record || null, isTotal: k === 'guildTotalRaids' };
    });
  });

  // ---- inspector: embedded data, instant ----
  const selectedInfo = createMemo(() => allMembers().find(x => x.name === selectedMember()) || null);
  const m = () => selectedInfo()?.m || null;
  const gd = () => m()?.globalData || {};
  const rs = () => gd().raidStats || null;
  const contentList = (kind: 'dungeons' | 'raids' | 'guildRaids'): [string, number][] => {
    const list = gd()?.[kind]?.list || {};
    return Object.entries(list).map(([k, v]) => [k, Number(v) || 0] as [string, number]).sort((a, b) => b[1] - a[1]);
  };

  const openMember = (name: string) => {
    setSelectedMember(name);
    setCharError(null);
    setCharSelected(null);
    const key = name.toLowerCase();
    if (playerCache.has(key)) setCharData(playerCache.get(key));
    else setCharData(null);
  };
  const closeInspector = () => {
    setSelectedMember(null);
    setCharData(null);
    setCharError(null);
    setCharSelected(null);
  };

  const loadCharacters = async (force = false) => {
    const name = selectedMember();
    if (!name) return;
    const key = name.toLowerCase();
    if (!force && playerCache.has(key)) { setCharData(playerCache.get(key)); return; }
    const own = p.currentPlayer?.apiPlayer;
    if (!force && own && String(own.username || '').toLowerCase() === key) {
      playerCache.set(key, own);
      setCharData(own);
      return;
    }
    setCharLoading(true); setCharError(null);
    try {
      const res = await window.wynnApi.fetchPlayer(name);
      if (selectedMember() !== name) return;
      if (res.success && res.data) {
        playerCache.set(key, res.data);
        setCharData(res.data);
        setCharSelected(null);
        if (force) showToast(`Refreshed ${res.data.username}.`, 'success');
      } else {
        setCharError(res.error || 'Could not fetch that player.');
      }
    } catch (e: any) {
      if (selectedMember() === name) setCharError(e?.message || 'Could not reach the Wynncraft API.');
    } finally {
      if (selectedMember() === name) setCharLoading(false);
    }
  };

  const charRoster = createMemo<{ uuid: string; c: any }[]>(() => {
    const chars = charData()?.characters;
    if (!chars || typeof chars !== 'object') return [];
    return Object.entries(chars)
      .map(([uuid, c]: [string, any]) => ({ uuid, c }))
      .sort((a, b) => (Number(b.c?.level) || 0) - (Number(a.c?.level) || 0));
  });
  const charSel = createMemo(() => {
    const list = charRoster();
    if (!list.length) return null;
    return list.find(x => x.uuid === charSelected()) || list[0];
  });
  const charContent = (kind: 'dungeons' | 'raids'): [string, number][] => {
    const list = charSel()?.c?.[kind]?.list || {};
    return Object.entries(list).map(([k, v]) => [k, Number(v) || 0] as [string, number]).sort((a, b) => b[1] - a[1]);
  };

  const RequestBar = () => (
    <div class="flex items-center gap-2 flex-wrap">
      <Show when={p.onToggleLock}>
        <button onClick={() => p.onToggleLock?.()}
          class="flex items-center gap-1.5 px-3 py-2 rounded-lg border text-[10px] font-black uppercase tracking-widest transition-all shrink-0"
          style={isLocked()
            ? { color: '#fbbf24', 'border-color': '#fbbf2466', background: 'rgba(245,158,11,.14)', 'box-shadow': '0 0 12px rgba(245,158,11,.18)' }
            : { color: '#94a3b8', 'border-color': '#334155', background: '#020617' }}
          title={isLocked()
            ? 'Name locked - Refresh Data still updates the saved guild. Click to unlock the name.'
            : 'Unlocked - Request Data can bind a different guild. Click to lock the name.'}>
          <Show when={isLocked()} fallback={<Unlock size={13} />}><Lock size={13} /></Show>
          {isLocked() ? 'Locked' : 'Lock'}
        </button>
      </Show>
      <div class="relative">
        <Shield size={13} class="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-500" />
        <input
          type="text" value={fieldValue()} placeholder="Guild name (e.g. Knocky Nekos)"
          disabled={isLocked()}
          onInput={e => p.setInput(e.currentTarget.value)}
          onKeyDown={e => { if (e.key === 'Enter') p.onRequest(); }}
          class="w-[220px] bg-[#020617] border rounded-lg pl-8 pr-3 py-2 text-[12px] font-bold text-white outline-none transition-colors disabled:cursor-not-allowed disabled:text-amber-200/90"
          style={isLocked()
            ? { 'border-color': '#fbbf2440', background: 'rgba(245,158,11,.06)' }
            : { 'border-color': '#334155' }}
          title={isLocked() ? 'Name locked - unlock to change the bound guild. Refresh Data still works.' : undefined}
        />
      </div>
      <button onClick={p.onRequest} disabled={p.loading()}
        class="flex items-center gap-1.5 px-4 py-2 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all hover:brightness-125 disabled:opacity-60 disabled:hover:brightness-100"
        style={{ background: `linear-gradient(100deg, ${p.accent}, #22d3ee)`, color: '#06101f' }}
        title={isLocked() ? 'The name is locked - this refreshes the saved guild without changing it.' : undefined}>
        <RefreshCw size={13} class={p.loading() ? 'animate-spin' : ''} />
        {p.loading() ? (isLocked() ? 'Refreshing…' : 'Requesting…') : isLocked() ? 'Refresh Data' : p.requestLabel}
      </button>
      <Chip hue="#64748b">{p.savedHint}</Chip>
      {/* QUICK ACCESS - last 5 looked-up guild names (names only) */}
      <Show when={recent().length > 0}>
        <div class="flex items-center gap-1.5 flex-wrap ml-auto">
          <span class="flex items-center gap-1 text-[9px] font-black uppercase tracking-[0.16em] text-slate-500 shrink-0">
            <History size={10} /> Recent
          </span>
          <For each={recent()}>{name => (
            <span class="group flex items-center rounded-lg border overflow-hidden transition-all hover:brightness-125"
              style={{ 'border-color': `${p.accent}44`, background: `${p.accent}10` }}>
              <button onClick={() => p.onPickRecent?.(name)} disabled={p.loading()}
                class="flex items-center gap-1.5 pl-2 pr-1 py-1 text-[11px] font-bold max-w-[160px] disabled:opacity-50"
                style={{ color: p.accent }}
                title={`Look up ${name} again`}>
                <Shield size={10} class="shrink-0 opacity-70" />
                <span class="truncate">{name}</span>
              </button>
              <button onClick={() => p.onForgetRecent?.(name)}
                class="pr-1.5 pl-0.5 py-1 text-slate-600 hover:text-rose-400 opacity-0 group-hover:opacity-100 transition-opacity"
                title={`Remove ${name} from recent`}>
                <X size={10} />
              </button>
            </span>
          )}</For>
          <button onClick={() => p.onClearRecent?.()}
            class="text-[9px] font-black uppercase tracking-widest text-slate-600 hover:text-rose-400 transition-colors px-1 shrink-0">
            Clear
          </button>
        </div>
      </Show>
    </div>
  );

  return (
    <div class="flex flex-col gap-5">
      <RequestBar />
      {/* LOCK EXPLANATION */}
      <Show when={isLocked()}>
        <div class="rounded-xl border border-amber-500/35 bg-amber-500/8 px-3 py-2.5 flex items-center gap-2.5 flex-wrap kit-up">
          <Lock size={14} class="text-amber-400 shrink-0" />
          <p class="text-[11px] text-amber-200 leading-relaxed flex-1 min-w-[220px]">
            <strong class="text-amber-300">{p.boundName?.() || 'This guild'}</strong>'s name is locked.
            Refresh Data still updates this exact guild - it can never be replaced with a different guild by accident.
            Lookups still work normally.
          </p>
          <Show when={p.onGoLookup}>
            <button onClick={() => p.onGoLookup?.()}
              class="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-cyan-500/40 bg-cyan-500/10 text-[10px] font-black uppercase tracking-widest text-cyan-300 hover:bg-cyan-500/25 transition-colors shrink-0">
              <Eye size={12} /> Guild Lookup
            </button>
          </Show>
        </div>
      </Show>
      <Show when={p.error()}>
        <div class="rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 flex items-start gap-2.5 kit-up">
          <AlertTriangle size={15} class="text-rose-400 shrink-0 mt-0.5" />
          <p class="text-[12px] text-rose-200 leading-relaxed">{p.error()}</p>
        </div>
      </Show>
      <Show when={guild()} fallback={
        <Panel title="No guild data yet" icon={<Shield size={15} />} accent={p.accent} delay={80}>
          <EmptyState accent={p.accent} icon={<Users size={30} />} title={p.emptyTitle} sub={p.emptySub} />
        </Panel>
      }>
        {g => (
          <>
            <Panel title={`${g().name} [${g().prefix}]`} icon={<Crown size={15} />} accent="#ffaa00" delay={60}
              note={`Snapshot from ${timeAgo(api()!.fetchedAt)}`}
              right={
                <div class="flex items-center gap-1.5 shrink-0">
                  <Show when={isLocked()}>
                    <Chip hue="#fbbf24"><Lock size={9} class="inline mr-1" />Locked</Chip>
                  </Show>
                  <Chip hue="#34d399">{fmtNum(g().online)} online</Chip>
                </div>
              }>
              <div class="flex items-center justify-between text-[12px]">
                <span class="text-slate-400 font-semibold">Guild level {g().level} progress</span>
                <span class="font-mono font-bold text-white">{g().xpPercent ?? 0}%</span>
              </div>
              <div class="h-2 rounded-full bg-[#111827] overflow-hidden border border-[#1f2937]">
                <div class="h-full rounded-full transition-all duration-700"
                  style={{ width: `${Math.min(100, Number(g().xpPercent) || 0)}%`, background: 'linear-gradient(90deg,#ffaa00,#ffdf71)' }} />
              </div>
              <div class="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-2">
                <StatTile icon={<Crown size={10} />} label="Level" value={g().level ?? '-'} hue="#ffaa00" />
                <StatTile icon={<Users size={10} />} label="Members" value={fmtNum(g().members?.total ?? allMembers().length)} hue="#55ff55" sub={`${fmtNum(g().online)} online now`} />
                <StatTile icon={<MapPin size={10} />} label="Territories" value={fmtNum(g().territories)} hue="#22d3ee" />
                <StatTile icon={<Sword size={10} />} label="Wars" value={fmtNum(g().wars)} hue="#fb7185" />
                <StatTile icon={<Gift size={10} />} label="Raids" value={fmtNum(g().raids)} hue="#c084fc" />
                <StatTile icon={<Calendar size={10} />} label="Founded" value={g().created ? new Date(g().created).toLocaleDateString() : '-'} hue="#94a3b8" />
              </div>
            </Panel>
            <div class="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
              <div class="xl:col-span-8">
                <Panel title="Members" icon={<Users size={15} />} accent="#55ff55" delay={120}
                  note={`${allMembers().length} members · sorted by ${SORTS.find(s => s.id === p.sort())?.label} · click a member for their full stats`}
                  right={
                    <div class="relative shrink-0">
                      <Search size={12} class="absolute left-2 top-1/2 -translate-y-1/2 text-slate-500" />
                      <input type="text" placeholder="Find member…" value={memberSearch()}
                        onInput={e => setMemberSearch(e.currentTarget.value)}
                        class="w-[140px] bg-[#020617] border border-[#334155] rounded-lg pl-7 pr-2 py-1.5 text-[11px] font-bold text-white outline-none focus:border-slate-400" />
                    </div>
                  }>
                  <div class="flex flex-wrap gap-1.5">
                    <span class="text-[9px] font-black text-slate-500 uppercase tracking-widest self-center mr-1">Sort by</span>
                    <For each={SORTS}>{s => (
                      <TabPill small active={p.sort() === s.id} onClick={() => p.setSort(s.id)} accent="#55ff55">{s.label}</TabPill>
                    )}</For>
                  </div>
                  <Show when={weeklyAllPrivate()}>
                    <div class="rounded-lg border border-slate-600/40 bg-slate-500/8 p-2.5 flex items-start gap-2">
                      <Lock size={13} class="text-slate-400 shrink-0 mt-0.5" />
                      <p class="text-[11px] text-slate-400 leading-relaxed">
                        Weekly streak &amp; completion are <strong class="text-slate-300">private</strong> in this snapshot.
                        The Wynncraft API only shares them with an authenticated requester who is at least <strong class="text-slate-300">Strategist</strong> in the guild.
                      </p>
                    </div>
                  </Show>
                  <Show when={members().length > 0} fallback={<span class="text-[11px] text-slate-600">No members match that search.</span>}>
                    <div class="overflow-x-auto kit-scroll">
                      <table class="w-full text-left border-collapse min-w-[700px]">
                        <thead>
                          <tr class="text-[9px] font-black uppercase tracking-[0.16em] text-slate-500 border-b border-[#1e293b]">
                            <th class="py-2 pr-2 w-[4%]">#</th>
                            <th class="py-2 pr-3 w-[26%]">Player</th>
                            <th class="py-2 pr-3 w-[15%] text-right">Contributed XP</th>
                            <th class="py-2 pr-3 w-[15%]">Weekly</th>
                            <th class="py-2 pr-3 w-[14%]">Joined</th>
                            <th class="py-2 w-[26%]">Last online</th>
                          </tr>
                        </thead>
                        <tbody>
                          <For each={members()}>{(x, i) => {
                            const on = () => selectedMember() === x.name;
                            const w = () => weeklyOf(x.m);
                            return (
                              <tr class="border-b border-[#131f36] last:border-0 align-middle cursor-pointer transition-colors hover:bg-[#1e293b]/50"
                                style={{ background: on() ? 'rgba(85,255,85,.08)' : i() % 2 === 0 ? 'rgba(15,23,42,.4)' : 'transparent' }}
                                onClick={() => openMember(x.name)}
                                title={`Inspect ${x.name}'s activity`}>
                                <td class="py-2 pr-2 font-mono text-[10px] font-black text-slate-600">{x.m?.contributionRank ?? i() + 1}</td>
                                <td class="py-2 pr-3">
                                  <div class="flex items-center gap-1.5 min-w-0">
                                    <span class="w-1.5 h-1.5 rounded-full shrink-0"
                                      style={{ background: x.m?.online ? '#34d399' : '#334155', 'box-shadow': x.m?.online ? '0 0 6px #34d39988' : 'none' }}
                                      title={x.m?.online ? `Online${x.m?.server ? ' · ' + x.m.server : ''}` : 'Offline'} />
                                    <span class={`text-[12px] font-bold truncate ${on() ? 'text-[#55ff55]' : 'text-white'}`}>{x.name}</span>
                                    <Show when={on()}><ChevronRight size={12} class="text-[#55ff55] shrink-0" /></Show>
                                  </div>
                                  <span class="text-[9px] font-black uppercase tracking-wider" style={{ color: x.color }}>
                                    {x.rank}{x.stars ? ` ${x.stars}` : ''}
                                  </span>
                                </td>
                                <td class="py-2 pr-3 text-right font-mono text-[11px] font-bold text-amber-300">{fmtNum(x.m?.contributed)}</td>
                                <td class="py-2 pr-3">
                                  <Show when={w().known} fallback={
                                    <span class="inline-flex items-center gap-1 text-[9px] font-bold text-slate-600" title="Weekly objectives are private (requires authenticated Strategist+)">
                                      <Lock size={9} /> Private
                                    </span>
                                  }>
                                    <div class="flex items-center gap-1.5 flex-wrap">
                                      <span class="inline-flex items-center gap-0.5 text-[10px] font-black px-1.5 py-0.5 rounded border border-amber-500/40 bg-amber-500/10 text-amber-300"
                                        title={`Weekly mission streak: ${w().streak}`}>
                                        <Flame size={9} /> {w().streak}w
                                      </span>
                                      <Show when={w().completed} fallback={
                                        <span class="text-[8px] font-black uppercase tracking-wider px-1.5 py-0.5 rounded border border-slate-600/50 bg-slate-500/10 text-slate-500">Not yet</span>
                                      }>
                                        <span class="text-[8px] font-black uppercase tracking-wider px-1.5 py-0.5 rounded border border-emerald-500/40 bg-emerald-500/10 text-emerald-300">✓ Done</span>
                                      </Show>
                                    </div>
                                  </Show>
                                </td>
                                <td class="py-2 pr-3 text-[10px] font-mono text-slate-500">{dateShort(x.m?.joined)}</td>
                                <td class="py-2">
                                  <div class="text-[10px] font-mono font-bold text-slate-300">{agoLong(x.m?.lastJoin)}</div>
                                  <div class="text-[9px] font-mono text-slate-600">{dateShort(x.m?.lastJoin)}</div>
                                </td>
                              </tr>
                            );
                          }}</For>
                        </tbody>
                      </table>
                    </div>
                  </Show>
                </Panel>
              </div>
              <div class="xl:col-span-4 flex flex-col gap-5">
                <Panel title="Guild Banner" icon={<Flag size={15} />} accent="#ed8dac" delay={160}
                  note={g().banner?.tier ? `Tier ${g().banner.tier} banner` : undefined}>
                  <Show when={g().banner} fallback={<span class="text-[11px] text-slate-600">No banner data.</span>}>
                    <Banner banner={g().banner} />
                  </Show>
                </Panel>
                <Panel title="Season History" icon={<Trophy size={15} />} accent="#ffdf71" delay={200}
                  note="Rating & final territories per season">
                  <Show when={seasons().length > 0} fallback={<span class="text-[11px] text-slate-600">No season history yet.</span>}>
                    <div class="flex flex-col gap-1">
                      <For each={seasons()}>{s => (
                        <div class="flex items-center justify-between gap-2 text-[11px] border-b border-[#131f36] last:border-0 pb-1">
                          <span class="font-black text-white shrink-0">S{s.season}</span>
                          <span class="font-mono text-amber-300 font-bold">{fmtNum(s.rating)} SR</span>
                          <span class="font-mono text-slate-500">{s.territories} terr.</span>
                          <Show when={s.rank}>
                            <span class="text-[9px] font-black px-1.5 py-0.5 rounded border border-cyan-500/40 bg-cyan-500/10 text-cyan-300 shrink-0">#{s.rank}</span>
                          </Show>
                        </div>
                      )}</For>
                    </div>
                  </Show>
                </Panel>
                <Show when={guildRanks().length > 0}>
                  <Panel title="Guild Leaderboards" icon={<TrendingUp size={15} />} accent="#38bdf8" delay={240}
                    note="Ranking position + SR earned">
                    <div class="flex flex-col gap-1.5">
                      <For each={guildRanks()}>{r => (
                        <div class="rounded-lg border p-2.5 flex flex-col gap-1"
                          style={r.isTotal
                            ? { 'border-color': '#ffaa0044', background: 'linear-gradient(150deg, rgba(255,170,0,.10), rgba(6,10,22,.9))' }
                            : { 'border-color': '#1e293b', background: 'rgba(2,6,23,.6)' }}>
                          <div class="flex items-center justify-between gap-2">
                            <span class={`text-[12px] font-black truncate ${r.isTotal ? 'text-amber-300' : 'text-slate-200'}`}>{r.label}</span>
                            <span class="font-mono font-bold text-sky-300 shrink-0 text-[11px]">#{fmtNum(r.value)}</span>
                          </div>
                          <Show when={r.sr} fallback={
                            <span class="text-[9px] text-slate-600 font-semibold">SR not in public top 1000</span>
                          }>
                            <div class="flex items-center justify-between gap-2 flex-wrap">
                              <span class="inline-flex items-center gap-1 text-[11px] font-black text-emerald-300">
                                <Sparkles size={10} /> {fmtNum(r.sr!.sr)} SR
                              </span>
                              <span class="text-[9px] font-mono text-slate-500">
                                {fmtNum(r.sr!.completions)} clears · {fmtNum(r.sr!.gambits)} gambits
                              </span>
                            </div>
                          </Show>
                        </div>
                      )}</For>
                    </div>
                    <Show when={sr()?.season}>
                      <div class="rounded-lg border border-indigo-500/30 bg-indigo-500/8 p-2.5 mt-1">
                        <span class="text-[9px] font-black uppercase tracking-widest text-indigo-300 flex items-center gap-1.5">
                          <Info size={10} /> Season {sr()!.season!.number} SR rates
                        </span>
                        <div class="flex flex-wrap gap-x-4 gap-y-1 mt-1.5 text-[11px] font-mono">
                          <span class="text-slate-300">Wars <strong class="text-amber-300">+{fmtNum(sr()!.season!.srPerWar)} SR</strong> each</span>
                          <span class="text-slate-300">Territories <strong class="text-amber-300">+{fmtNum(sr()!.season!.territoryHoldingSrPerHour)} SR</strong>/hour</span>
                        </div>
                        <p class="text-[9px] text-slate-500 mt-1.5 leading-relaxed">
                          Raid SR = 200 per clear, +10/+20/+30 per gambit. SR shown above is fetched live from the leaderboards.
                        </p>
                      </div>
                    </Show>
                  </Panel>
                </Show>
              </div>
            </div>
            {/* ================= MEMBER INSPECTOR ================= */}
            <Show when={selectedMember()}>
              <Panel title={`Inspecting ${selectedMember()}`} icon={<User size={15} />} accent="#55ff55" delay={80}
                note={selectedInfo()
                  ? `${selectedInfo()!.rank}${selectedInfo()!.stars ? ' ' + selectedInfo()!.stars : ''} · contributed ${fmtNum(selectedInfo()!.m?.contributed)} XP · joined ${dateShort(selectedInfo()!.m?.joined)} · last online ${agoLong(selectedInfo()!.m?.lastJoin)}`
                  : 'Everything below comes straight from the guild snapshot - instant, even offline.'}
                right={
                  <div class="flex items-center gap-1.5 shrink-0">
                    <Show when={selectedInfo()?.m?.online} fallback={<Chip hue="#64748b">Offline</Chip>}>
                      <Chip hue="#34d399">Online{selectedInfo()!.m?.server ? ` · ${selectedInfo()!.m.server}` : ''}</Chip>
                    </Show>
                    <button onClick={closeInspector}
                      class="p-1.5 rounded-lg border border-[#334155] bg-[#020617] text-slate-400 hover:text-rose-400 hover:border-rose-500/40 transition-colors"
                      title="Close inspector">
                      <X size={14} />
                    </button>
                  </div>
                }>
                {/* WEEKLY OBJECTIVE */}
                <Show when={weeklyOf(m()).known}>
                  <div class="rounded-xl border border-amber-500/30 bg-amber-500/8 p-3 flex items-center gap-3 flex-wrap">
                    <span class="inline-flex items-center gap-1.5 text-[13px] font-black text-amber-300">
                      <Flame size={15} /> {weeklyOf(m()).streak} week streak
                    </span>
                    <Show when={weeklyOf(m()).completed} fallback={<Chip hue="#64748b">Not done this week</Chip>}>
                      <Chip hue="#34d399">✓ Weekly mission done</Chip>
                    </Show>
                  </div>
                </Show>
                {/* ACCOUNT TOTALS FROM GUILD SNAPSHOT */}
                <div class="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-2">
                  <StatTile label="Total Level" value={stat(gd().totalLevel)} hue="#55ff55" />
                  <StatTile label="Playtime" value={fmtHours(gd().playtime)} hue="#22d3ee" />
                  <StatTile label="Mobs Killed" value={stat(gd().mobsKilled)} hue="#ff5555" />
                  <StatTile label="Chests Found" value={stat(gd().chestsFound)} hue="#ffaa00" />
                  <StatTile label="Quests Done" value={stat(gd().completedQuests)} hue="#c084fc" />
                  <StatTile label="Content" value={`${stat(gd().contentCompletion)} pts`} hue="#a855f7" />
                  <StatTile label="Wars" value={stat(gd().wars)} hue="#fb7185" />
                  <StatTile label="World Events" value={stat(gd().worldEvents)} hue="#38bdf8" />
                  <StatTile label="Lootruns" value={stat(gd().lootruns)} hue="#ffdf71" />
                  <StatTile label="Caves" value={stat(gd().caves)} hue="#34d399" />
                  <StatTile label="Dungeons / Raids" value={`${stat(gd().dungeons?.total)} / ${stat(gd().raids?.total)}`} hue="#55ffff" />
                  <StatTile label="Guild Raids" value={stat(gd().guildRaids?.total)} hue="#55ff55" />
                </div>
                <div class="flex flex-wrap gap-1.5">
                  <Chip hue="#94a3b8">PvP {stat(gd().pvp?.kills)} kills / {stat(gd().pvp?.deaths)} deaths</Chip>
                  <Show when={weeklyOf(m()).known && weeklyOf(m()).streak > 0}>
                    <Chip hue="#fbbf24"><Flame size={9} class="inline mr-1" />Weekly streak {weeklyOf(m()).streak}</Chip>
                  </Show>
                  <Show when={weeklyOf(m()).completed}><Chip hue="#34d399">Weekly mission done</Chip></Show>
                  <Show when={gd().currentGuildRaids?.total != null && gd().currentGuildRaids?.total !== gd().guildRaids?.total}>
                    <Chip hue="#38bdf8">This season: {stat(gd().currentGuildRaids?.total)} guild raids</Chip>
                  </Show>
                </div>
                {/* RAID STATS */}
                <Show when={rs()}>
                  <div class="rounded-xl border border-rose-500/25 bg-rose-500/5 p-3 flex flex-col gap-2">
                    <span class="text-[9px] font-black uppercase tracking-[0.18em] text-rose-300 flex items-center gap-1.5">
                      <Sword size={10} /> Raid statistics
                    </span>
                    <div class="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-2">
                      <StatTile label="Damage Dealt" value={stat(rs().damageDealt)} hue="#55ff55" />
                      <StatTile label="Damage Taken" value={stat(rs().damageTaken)} hue="#ff5555" />
                      <StatTile label="Health Healed" value={stat(rs().healthHealed)} hue="#34d399" />
                      <StatTile label="Deaths" value={stat(rs().deaths)} hue="#fb7185" />
                      <StatTile label="Buffs Taken" value={stat(rs().buffsTaken)} hue="#38bdf8" />
                      <StatTile label="Gambits Used" value={stat(rs().gambitsUsed)} hue="#fbbf24" />
                    </div>
                  </div>
                </Show>
                {/* CONTENT LISTS */}
                <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div class="rounded-xl border border-cyan-500/25 bg-cyan-500/5 p-3 flex flex-col gap-1">
                    <span class="text-[9px] font-black uppercase tracking-[0.18em] text-cyan-400 flex items-center gap-1.5">
                      <BookOpen size={10} /> Dungeons · {stat(gd().dungeons?.total)}
                    </span>
                    <Show when={contentList('dungeons').length > 0} fallback={<span class="text-[11px] text-slate-600">None yet</span>}>
                      <div class="flex flex-col gap-0.5 max-h-[240px] overflow-y-auto kit-scroll pr-1">
                        <For each={contentList('dungeons')}>{([name, n]) => (
                          <div class="flex justify-between items-baseline gap-2 text-[11px] border-b border-[#131f36] last:border-0 pb-0.5">
                            <span class="text-slate-300 truncate">{name}</span>
                            <span class="font-mono font-bold text-cyan-300 shrink-0">{n}</span>
                          </div>
                        )}</For>
                      </div>
                    </Show>
                  </div>
                  <div class="rounded-xl border border-purple-500/25 bg-purple-500/5 p-3 flex flex-col gap-1">
                    <span class="text-[9px] font-black uppercase tracking-[0.18em] text-purple-400 flex items-center gap-1.5">
                      <Sword size={10} /> Raids · {stat(gd().raids?.total)}
                    </span>
                    <Show when={contentList('raids').length > 0} fallback={<span class="text-[11px] text-slate-600">None yet</span>}>
                      <div class="flex flex-col gap-0.5 max-h-[240px] overflow-y-auto kit-scroll pr-1">
                        <For each={contentList('raids')}>{([name, n]) => (
                          <div class="flex justify-between items-baseline gap-2 text-[11px] border-b border-[#131f36] last:border-0 pb-0.5">
                            <span class="text-slate-300 truncate">{name}</span>
                            <span class="font-mono font-bold text-purple-300 shrink-0">{n}</span>
                          </div>
                        )}</For>
                      </div>
                    </Show>
                  </div>
                  <div class="rounded-xl border border-emerald-500/25 bg-emerald-500/5 p-3 flex flex-col gap-1">
                    <span class="text-[9px] font-black uppercase tracking-[0.18em] text-emerald-400 flex items-center gap-1.5">
                      <Shield size={10} /> Guild Raids · {stat(gd().guildRaids?.total)}
                    </span>
                    <Show when={contentList('guildRaids').length > 0} fallback={<span class="text-[11px] text-slate-600">None yet</span>}>
                      <div class="flex flex-col gap-0.5 max-h-[240px] overflow-y-auto kit-scroll pr-1">
                        <For each={contentList('guildRaids')}>{([name, n]) => (
                          <div class="flex justify-between items-baseline gap-2 text-[11px] border-b border-[#131f36] last:border-0 pb-0.5">
                            <span class="text-slate-300 truncate">{name}</span>
                            <span class="font-mono font-bold text-emerald-300 shrink-0">{n}</span>
                          </div>
                        )}</For>
                      </div>
                    </Show>
                  </div>
                </div>
                {/* OPTIONAL: CHARACTERS */}
                <div class="border-t border-[#1e293b] pt-4 flex flex-col gap-3">
                  <div class="flex items-center justify-between gap-2 flex-wrap">
                    <span class="text-[9px] font-black uppercase tracking-[0.18em] text-slate-500 flex items-center gap-1.5">
                      <Users size={11} /> Characters & full profile (optional - needs internet)
                    </span>
                    <div class="flex gap-1.5">
                      <button onClick={() => loadCharacters(false)} disabled={charLoading()}
                        class="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#334155] bg-[#020617] text-[10px] font-black uppercase tracking-widest text-slate-300 hover:text-white hover:border-slate-500 transition-colors disabled:opacity-50">
                        <RefreshCw size={12} class={charLoading() ? 'animate-spin' : ''} />
                        {charData() ? 'Reload' : 'Load characters'}
                      </button>
                      <Show when={charData()}>
                        <button onClick={() => loadCharacters(true)} disabled={charLoading()}
                          class="px-3 py-1.5 rounded-lg border border-[#334155] bg-[#020617] text-[10px] font-black uppercase tracking-widest text-slate-500 hover:text-white transition-colors disabled:opacity-50">
                          Force refresh
                        </button>
                      </Show>
                    </div>
                  </div>
                  <Show when={charError()}>
                    <div class="rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 flex items-start gap-2.5">
                      <AlertTriangle size={14} class="text-rose-400 shrink-0 mt-0.5" />
                      <p class="text-[11px] text-rose-200 leading-relaxed">{charError()}</p>
                    </div>
                  </Show>
                  <Show when={charData()}>
                    <div class="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-2">
                      <For each={charRoster()}>{({ uuid, c }) => {
                        const meta = () => classMeta(c?.type);
                        const on = () => charSel()?.uuid === uuid;
                        const dead = () => diedOf(c) && isHardcore(c);
                        return (
                          <button onClick={() => setCharSelected(uuid)}
                            class="rounded-xl border p-2.5 text-left transition-all kit-card"
                            style={dead()
                              ? { 'border-color': on() ? '#fb7185' : '#fb718544', background: 'linear-gradient(150deg, rgba(244,63,94,.10), rgba(6,10,22,.95))' }
                              : on()
                                ? { 'border-color': meta().color, background: `linear-gradient(150deg, ${meta().color}18, rgba(6,10,22,.95))`, 'box-shadow': `0 0 12px ${meta().color}22` }
                                : { 'border-color': '#1e293b', background: 'rgba(2,6,23,.7)' }}>
                            <div class="flex items-center gap-2">
                              <img src={meta().icon} class={`w-5 h-5 object-contain shrink-0 ${dead() ? 'grayscale opacity-50' : ''}`} style={{ 'image-rendering': 'pixelated' }} />
                              <div class="min-w-0 flex-1">
                                <span class={`text-[12px] font-black truncate block ${dead() ? 'line-through text-slate-500' : 'text-white'}`}>{c?.nickname || meta().name}</span>
                                <span class="text-[9px] font-black uppercase tracking-widest" style={{ color: dead() ? '#64748b' : meta().color }}>{meta().name}</span>
                              </div>
                              <span class={`text-[15px] font-black font-mono shrink-0 ${dead() ? 'text-slate-500' : 'text-white'}`}>{c?.level ?? '-'}</span>
                            </div>
                            <div class="mt-1.5 flex flex-wrap gap-1 items-center">
                              <Show when={modesOf(c).length > 0} fallback={<Chip hue="#475569">Standard</Chip>}>
                                <For each={modesOf(c)}>{mode => {
                                  const mm = MODE_META[mode] || { name: mode, color: '#94a3b8' };
                                  return (
                                    <span class="text-[8px] font-black uppercase tracking-[0.12em] px-1.5 py-0.5 rounded border shrink-0"
                                      style={dead()
                                        ? { color: '#94a3b8', 'border-color': '#334155', background: '#0b1120', 'text-decoration': 'line-through' }
                                        : { color: mm.color, 'border-color': `${mm.color}55`, background: `${mm.color}12` }}>
                                      {mm.name}
                                    </span>
                                  );
                                }}</For>
                                <Show when={isHardcore(c)}>
                                  <span class="inline-flex items-center gap-1 text-[8px] font-black uppercase tracking-[0.12em] px-1.5 py-0.5 rounded border shrink-0"
                                    style={dead()
                                      ? { color: '#fda4af', 'border-color': '#fb718566', background: 'rgba(244,63,94,.14)' }
                                      : { color: '#6ee7b7', 'border-color': '#34d39966', background: 'rgba(16,185,129,.14)' }}>
                                    <Show when={dead()} fallback={<Heart size={8} />}><Skull size={8} /></Show>
                                    {dead() ? 'Died' : 'Alive'}
                                  </span>
                                </Show>
                              </Show>
                            </div>
                          </button>
                        );
                      }}</For>
                    </div>
                    <Show when={charSel()}>
                      {cs => (
                        <div class="rounded-xl border border-[#1e293b] bg-[#020617] p-3 flex flex-col gap-2">
                          <div class="flex items-center gap-2 flex-wrap">
                            <ChevronRight size={13} style={{ color: classMeta(cs().c?.type).color }} />
                            <span class="text-[11px] font-black uppercase tracking-[0.18em] text-slate-400">
                              <span class="text-white">{cs().c?.nickname || classMeta(cs().c?.type).name}</span>
                              <span style={{ color: classMeta(cs().c?.type).color }}> · Lv. {cs().c?.level}</span>
                            </span>
                            <Chip hue="#c084fc">{stat(cs().c?.contentCompletion)} content pts</Chip>
                            <Chip hue="#ffdf71">{stat(Array.isArray(cs().c?.quests) ? cs().c.quests.length : null)} quests</Chip>
                          </div>
                          <div class="grid grid-cols-2 md:grid-cols-4 xl:grid-cols-8 gap-2">
                            <StatTile label="Playtime" value={fmtHours(cs().c?.playtime)} hue="#22d3ee" />
                            <StatTile label="Mobs" value={stat(cs().c?.mobsKilled)} hue="#ff5555" />
                            <StatTile label="Chests" value={stat(cs().c?.chestsFound)} hue="#ffaa00" />
                            <StatTile label="Deaths" value={stat(cs().c?.deaths)} hue="#fb7185" />
                            <StatTile label="Wars" value={stat(cs().c?.wars)} hue="#fb7185" />
                            <StatTile label="Lootruns" value={stat(cs().c?.lootruns)} hue="#ffdf71" />
                            <StatTile label="Caves" value={stat(cs().c?.caves)} hue="#34d399" />
                            <StatTile label="Discoveries" value={stat(cs().c?.discoveries)} hue="#38bdf8" />
                          </div>
                          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div class="flex flex-col gap-0.5">
                              <span class="text-[9px] font-black uppercase tracking-[0.18em] text-cyan-400">Dungeons · {stat(cs().c?.dungeons?.total)}</span>
                              <div class="flex flex-col gap-0.5 max-h-[180px] overflow-y-auto kit-scroll pr-1">
                                <For each={charContent('dungeons')}>{([name, n]) => (
                                  <div class="flex justify-between gap-2 text-[11px] border-b border-[#131f36] last:border-0 pb-0.5">
                                    <span class="text-slate-300 truncate">{name}</span>
                                    <span class="font-mono font-bold text-cyan-300 shrink-0">{n}</span>
                                  </div>
                                )}</For>
                              </div>
                            </div>
                            <div class="flex flex-col gap-0.5">
                              <span class="text-[9px] font-black uppercase tracking-[0.18em] text-purple-400">Raids · {stat(cs().c?.raids?.total)}</span>
                              <div class="flex flex-col gap-0.5 max-h-[180px] overflow-y-auto kit-scroll pr-1">
                                <For each={charContent('raids')}>{([name, n]) => (
                                  <div class="flex justify-between gap-2 text-[11px] border-b border-[#131f36] last:border-0 pb-0.5">
                                    <span class="text-slate-300 truncate">{name}</span>
                                    <span class="font-mono font-bold text-purple-300 shrink-0">{n}</span>
                                  </div>
                                )}</For>
                              </div>
                            </div>
                          </div>
                        </div>
                      )}
                    </Show>
                  </Show>
                </div>
              </Panel>
            </Show>
          </>
        )}
      </Show>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Hoisted state so both sub-tabs survive tab switches.
// ---------------------------------------------------------------------------
const [viewTab, setViewTab] = createSignal<'mine' | 'lookup'>('mine');
const [guildInput, setGuildInput] = createSignal('');
// Seed the suggestion ONCE per session. After that the field belongs to the
// user - clearing it must never auto-refill it.
let guildInputSeeded = false;
const [memberSort, setMemberSort] = createSignal<MemberSort>('rank');
const [lookupInput, setLookupInput] = createSignal('');
const [lookupData, setLookupData] = createSignal<any | null>(null);
const [lookupLoading, setLookupLoading] = createSignal(false);
const [lookupError, setLookupError] = createSignal<string | null>(null);
const [lookupMemberSort, setLookupMemberSort] = createSignal<MemberSort>('rank');

export default function Guild(props: {
  primaryColor: string;
  currentPlayer: any;
  saveProfile: (updates: any) => Promise<void>;
}) {
  const [loading, setLoading] = createSignal(false);
  const [error, setError] = createSignal<string | null>(null);
  const [lastProfileId, setLastProfileId] = createSignal(props.currentPlayer?.id);

  // The lock is stored ON the profile: it persists across restarts and travels
  // with .wtp exports. It freezes the bound NAME only - the input is disabled,
  // but Request Data stays enabled and refreshes the same guild.
  // Lookups are never affected by it.
  const locked = () => !!props.currentPlayer?.guildLock;
  const boundName = () => props.currentPlayer?.apiGuild?.name || props.currentPlayer?.apiPlayer?.main?.guild?.name || '';

  const toggleLock = async () => {
    const next = !locked();
    await props.saveProfile({ guildLock: next });
    showToast(
      next
        ? `Guild name locked - ${boundName() || 'this guild'} cannot be replaced, but Refresh Data still updates it.`
        : 'My Guild unlocked - Request Data can bind a different guild again.',
      next ? 'success' : 'info'
    );
  };

  createEffect(on(() => props.currentPlayer?.id, (id) => {
    if (id && id !== lastProfileId()) {
      setLastProfileId(id);
      setGuildInput(props.currentPlayer?.apiGuild?.name || props.currentPlayer?.apiPlayer?.main?.guild?.name || '');
      setError(null);
    }
  }, { defer: true }));

  // One-time suggestion only - never re-fill after the user edits or clears it.
  createEffect(() => {
    if (guildInputSeeded) return;
    if (guildInput()) { guildInputSeeded = true; return; }
    const suggestion = props.currentPlayer?.apiGuild?.name || props.currentPlayer?.apiPlayer?.main?.guild?.name || '';
    if (suggestion) {
      setGuildInput(suggestion);
      guildInputSeeded = true;
    }
  });

  const requestBound = async () => {
    // Locked = the NAME is frozen, not the data. Always refresh the bound
    // guild itself, so the lock can never block a data update.
    const name = (locked() ? boundName() : guildInput()).trim();
    if (!name) {
      setError(locked()
        ? 'This profile has no bound guild name yet - unlock it to set one.'
        : 'Enter a guild name first - the full name, not the tag.');
      return;
    }
    setLoading(true); setError(null);
    try {
      const res = await window.wynnApi.fetchGuild(name);
      if (res.success && res.data) {
        await props.saveProfile({ apiGuild: res.data });
        showToast(
          locked()
            ? `Refreshed [${res.data.data?.prefix || '?'}] ${res.data.name} (name stays locked).`
            : `Loaded [${res.data.data?.prefix || '?'}] ${res.data.name} and saved it to this profile.`,
          'success'
        );
      } else {
        setError(res.error || 'Could not fetch that guild.');
      }
    } catch (e: any) {
      setError(e?.message || 'Could not reach the Wynncraft API.');
    } finally {
      setLoading(false);
    }
  };

  const requestLookup = async (nameArg?: string) => {
    const name = String(nameArg ?? lookupInput()).trim();
    if (!name) { setLookupError('Enter a guild name first - the full name, not the tag.'); return; }
    setLookupInput(name);
    setLookupLoading(true); setLookupError(null);
    try {
      const res = await window.wynnApi.fetchGuild(name);
      if (res.success && res.data) {
        setLookupData(res.data);
        rememberGuild(res.data.name || name);
        showToast(`Looked up [${res.data.data?.prefix || '?'}] ${res.data.name} (not saved).`, 'info');
      } else {
        setLookupError(res.error || 'Could not fetch that guild.');
      }
    } catch (e: any) {
      setLookupError(e?.message || 'Could not reach the Wynncraft API.');
    } finally {
      setLookupLoading(false);
    }
  };

  return (
    <div class="w-full flex flex-col gap-5 pb-14 font-sans">
      <KitStyles />
      <Hero
        img="/wynncraft/Filter/Rarity/set.webp"
        title="Guild"
        sub="Check your guild or lookup any guild."
        accent="#55ff55"
        right={
          <div class="flex flex-wrap gap-1.5">
            <TabPill active={viewTab() === 'mine'} onClick={() => setViewTab('mine')} accent="#55ff55" icon={<Shield size={13} />}>My Guild</TabPill>
            <TabPill active={viewTab() === 'lookup'} onClick={() => setViewTab('lookup')} accent="#22d3ee" icon={<Eye size={13} />}>Guild Lookup</TabPill>
          </div>
        }
      />
      <Show when={viewTab() === 'mine'}>
        <GuildView
          api={() => props.currentPlayer?.apiGuild || null}
          loading={loading}
          error={error}
          input={guildInput}
          setInput={setGuildInput}
          onRequest={requestBound}
          requestLabel="Request Data"
          accent="#55ff55"
          savedHint="Saved into this profile"
          currentPlayer={props.currentPlayer}
          sort={memberSort}
          setSort={setMemberSort}
          emptyTitle="Fetch your guild"
          emptySub="Type the full guild name above (like Knocky Nekos, not the tag KoNe) and press Request Data. Members, banner, wars, raids and season ratings are stored in this profile and travel with .wtp exports."
          locked={locked}
          boundName={boundName}
          onToggleLock={toggleLock}
          onGoLookup={() => setViewTab('lookup')}
        />
      </Show>
      <Show when={viewTab() === 'lookup'}>
        <GuildView
          api={lookupData}
          loading={lookupLoading}
          error={lookupError}
          input={lookupInput}
          setInput={setLookupInput}
          onRequest={() => requestLookup()}
          requestLabel="Lookup Guild"
          accent="#22d3ee"
          savedHint="Quick lookup - never saved"
          currentPlayer={props.currentPlayer}
          sort={lookupMemberSort}
          setSort={setLookupMemberSort}
          emptyTitle="Look up any guild"
          emptySub="Type any guild's full name above and press Lookup Guild. You get the exact same panels - members, banner, seasons and SR - without anything being written to your profile."
          recent={useRecentGuilds()}
          onPickRecent={(n) => requestLookup(n)}
          onForgetRecent={forgetGuild}
          onClearRecent={clearRecentGuilds}
        />
      </Show>
      <div class="flex items-center justify-center gap-2 pt-1 text-[9px] font-black uppercase tracking-[0.28em] text-slate-700">
        <Clock size={11} /> Data from api.wynncraft.com · bound guild stored in your profile
      </div>
    </div>
  );
}