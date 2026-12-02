// src/components/Characters.tsx
// Two sub-tabs:
//   My Account    - the player bound to this profile; Request Data saves it.
//   Player Lookup - any player, identical panels, NEVER saved to the profile.
// The account lock freezes the NAME only: the input is disabled, but
// Request Data stays enabled and refreshes the bound account's data.
import { createSignal, createMemo, createEffect, on, Show, For } from 'solid-js';
import {
  User, Users, RefreshCw, Search, Shield, Clock, Activity, ScrollText,
  AlertTriangle, ChevronRight, Sword, BookOpen, Layers, TrendingUp, Skull, Heart, Trophy,
  Eye, EyeOff, Lock, Unlock, History, X
} from 'lucide-solid';
import { showToast } from '../store/toastStore';
import {
  useRecentPlayers, rememberPlayer, forgetPlayer, clearRecentPlayers
} from '../store/lookupHistoryStore';
import { KitStyles, Hero, Panel, Chip, StatTile, InfoRow, EmptyState, TabPill, fmtNum, fmtHours, timeAgo } from './Kit';

const PROFESSIONS: { key: string; label: string; icon: string }[] = [
  { key: 'farming', label: 'Farming', icon: '/wynncraft/Filter/Gethering Type/Farming.webp' },
  { key: 'mining', label: 'Mining', icon: '/wynncraft/Filter/Gethering Type/Mining.webp' },
  { key: 'woodcutting', label: 'Woodcutting', icon: '/wynncraft/Filter/Gethering Type/Woodcutting.webp' },
  { key: 'fishing', label: 'Fishing', icon: '/wynncraft/Filter/Gethering Type/Fishing.webp' },
  { key: 'alchemism', label: 'Alchemism', icon: '/wynncraft/Items/Ingredient/alchemism.png' },
  { key: 'armouring', label: 'Armouring', icon: '/wynncraft/Items/Ingredient/armouring.png' },
  { key: 'cooking', label: 'Cooking', icon: '/wynncraft/Items/Ingredient/cooking.png' },
  { key: 'jeweling', label: 'Jeweling', icon: '/wynncraft/Items/Ingredient/jeweling.png' },
  { key: 'scribing', label: 'Scribing', icon: '/wynncraft/Items/Ingredient/scribing.png' },
  { key: 'tailoring', label: 'Tailoring', icon: '/wynncraft/Items/Ingredient/tailoring.png' },
  { key: 'weaponsmithing', label: 'Weaponsmithing', icon: '/wynncraft/Items/Ingredient/weaponsmithing.png' },
  { key: 'woodworking', label: 'Woodworking', icon: '/wynncraft/Items/Ingredient/woodworking.png' }
];

const CLASS_META: Record<string, { name: string; color: string; icon: string }> = {
  archer: { name: 'Archer', color: '#55ff55', icon: '/wynncraft/Items/Weapons/bow.png' },
  warrior: { name: 'Warrior', color: '#ff5555', icon: '/wynncraft/Items/Weapons/spear.png' },
  mage: { name: 'Mage', color: '#55ffff', icon: '/wynncraft/Items/Weapons/wand.png' },
  assassin: { name: 'Assassin', color: '#ffff55', icon: '/wynncraft/Items/Weapons/dagger.png' },
  shaman: { name: 'Shaman', color: '#ff55ff', icon: '/wynncraft/Items/Weapons/relik.png' }
};
const classMeta = (t: any) => CLASS_META[String(t || '').toLowerCase()] || { name: 'Unknown', color: '#94a3b8', icon: '/wynncraft/Items/Frame/square.png' };

const SKILLS = [
  { key: 'strength', label: 'Strength', img: 'strength', color: '#55ff55' },
  { key: 'dexterity', label: 'Dexterity', img: 'dexterity', color: '#ffff55' },
  { key: 'intelligence', label: 'Intelligence', img: 'intelligence', color: '#55ffff' },
  { key: 'defense', label: 'Defence', img: 'defence', color: '#ff5555' },
  { key: 'agility', label: 'Agility', img: 'agility', color: '#ffffff' }
];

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
const isHardcore = (c: any): boolean => modesOf(c).includes('hardcore');

// The API's own death flag. 'hidden' means the flag is not publicly visible
// (hunted / private characters), so we must NOT claim alive or dead.
type LifeState = 'alive' | 'died' | 'hidden' | null;
const lifeState = (c: any): LifeState => {
  if (!isHardcore(c)) return null;
  const d = c?.meta?.died;
  if (d === true) return 'died';
  if (d === false) return 'alive';
  return 'hidden';
};
const diedOf = (c: any): boolean => lifeState(c) === 'died';

const isMiniQuest = (q: string) => /^mini-quest/i.test(q) || /^miniquest_/i.test(q);
const profTotalOf = (c: any): number => PROFESSIONS.reduce((a, p) => a + (Number(c?.professions?.[p.key]?.level) || 0), 0);
const stat = (v: any) => (v === null || v === undefined ? '-' : fmtNum(v));
const titleCase = (s: any) => { const v = String(s || '').toLowerCase(); return v ? v.charAt(0).toUpperCase() + v.slice(1) : ''; };
const dateFmt = (iso: any) => (iso ? new Date(iso).toLocaleDateString() : '-');
const rankLabel = (k: string) => String(k || '')
  .replace(/([a-z])([A-Z])/g, '$1 $2')
  .replace(/\bSr\b/g, 'SR')
  .replace(/^./, ch => ch.toUpperCase());

const ModeChip = (p: { mode: string; died: boolean }) => {
  const meta = () => MODE_META[p.mode] || { name: p.mode, color: '#94a3b8' };
  const failed = () => p.died;
  return (
    <span class="text-[9px] font-black uppercase tracking-[0.12em] px-2 py-0.5 rounded border shrink-0"
      style={failed()
        ? { color: '#94a3b8', 'border-color': '#334155', background: '#0b1120', 'text-decoration': 'line-through' }
        : { color: meta().color, 'border-color': `${meta().color}55`, background: `${meta().color}12` }}
      title={failed() ? `${meta().name} - this character died` : meta().name}>
      {meta().name}
    </span>
  );
};

// ALIVE / DIED / HIDDEN - hardcore characters only.
const LifeBadge = (p: { c: any; big?: boolean }) => {
  const st = () => lifeState(p.c);
  return (
    <Show when={st()}>
      <span class={`inline-flex items-center gap-1.5 font-black uppercase tracking-[0.14em] rounded-lg border shrink-0 ${p.big ? 'px-3 py-1.5 text-[11px]' : 'px-2 py-0.5 text-[9px]'}`}
        style={st() === 'died'
          ? { color: '#fda4af', 'border-color': '#fb718566', background: 'rgba(244,63,94,.14)', 'box-shadow': '0 0 12px rgba(244,63,94,.18)' }
          : st() === 'alive'
            ? { color: '#6ee7b7', 'border-color': '#34d39966', background: 'rgba(16,185,129,.14)', 'box-shadow': '0 0 12px rgba(16,185,129,.18)' }
            : { color: '#94a3b8', 'border-color': '#33415566', background: 'rgba(100,116,139,.12)' }}
        title={st() === 'died' ? 'meta.died = true - this hardcore character died.'
          : st() === 'alive' ? 'meta.died = false - this hardcore character is still alive.'
          : "The alive/dead flag is hidden by this character's privacy settings (hunted characters are Guild & Friends by default)."}>
        <Show when={st() === 'died'} fallback={
          <Show when={st() === 'alive'} fallback={<EyeOff size={p.big ? 13 : 10} />}>
            <Heart size={p.big ? 13 : 10} />
          </Show>
        }>
          <Skull size={p.big ? 13 : 10} />
        </Show>
        {st() === 'died' ? 'Died' : st() === 'alive' ? 'Alive' : 'Hidden'}
      </span>
    </Show>
  );
};

const LifeStrip = (p: { c: any }) => {
  const st = () => lifeState(p.c);
  return (
    <Show when={st()}>
      <div class="mt-2 rounded-lg border px-2.5 py-1.5 flex items-center gap-2"
        style={st() === 'died'
          ? { 'border-color': '#fb718555', background: 'linear-gradient(120deg, rgba(244,63,94,.16), rgba(6,10,22,.6))' }
          : st() === 'alive'
            ? { 'border-color': '#34d39955', background: 'linear-gradient(120deg, rgba(16,185,129,.16), rgba(6,10,22,.6))' }
            : { 'border-color': '#33415555', background: 'linear-gradient(120deg, rgba(100,116,139,.12), rgba(6,10,22,.6))' }}>
        <Show when={st() === 'died'} fallback={
          <Show when={st() === 'alive'} fallback={<EyeOff size={13} class="text-slate-400 shrink-0" />}>
            <Heart size={13} class="text-emerald-400 shrink-0" />
          </Show>
        }>
          <Skull size={13} class="text-rose-400 shrink-0" />
        </Show>
        <span class={`text-[10px] font-black uppercase tracking-[0.16em] ${st() === 'died' ? 'text-rose-300' : st() === 'alive' ? 'text-emerald-300' : 'text-slate-400'}`}>
          {st() === 'died' ? 'Died' : st() === 'alive' ? 'Alive' : 'Hidden'}
        </span>
        <span class="text-[10px] text-slate-400 font-semibold truncate">
          {st() === 'died' ? 'Hardcore run over - this character is dead.'
            : st() === 'alive' ? 'Hardcore run still going.'
            : 'Status hidden by privacy settings (hunted).'}
        </span>
      </div>
    </Show>
  );
};

// ---------------------------------------------------------------------------
// Shared view - used by BOTH sub-tabs so the information is identical.
// ---------------------------------------------------------------------------
interface ViewProps {
  api: () => any;
  loading: () => boolean;
  error: () => string | null;
  input: () => string;
  setInput: (v: string) => void;
  onRequest: () => void;
  requestLabel: string;
  accent: string;
  allowNav: boolean;
  onNavGuild?: () => void;
  selectedId: () => string | null;
  setSelectedId: (v: string | null) => void;
  savedHint: string;
  // My Account only: freeze the bound NAME (refresh still allowed).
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

function PlayerView(p: ViewProps) {
  const [questSearch, setQuestSearch] = createSignal('');
  const [showMini, setShowMini] = createSignal(false);
  const [showAllRanks, setShowAllRanks] = createSignal(false);
  const isLocked = () => !!p.locked?.();
  const recent = () => p.recent?.() || [];
  const fieldValue = () => isLocked() ? (p.boundName?.() || '') : p.input();

  const main = createMemo(() => p.api()?.main || null);
  const gd = () => main()?.globalData || {};
  const roster = createMemo<{ uuid: string; c: any }[]>(() => {
    const chars = p.api()?.characters;
    if (!chars || typeof chars !== 'object') return [];
    return Object.entries(chars)
      .map(([uuid, c]: [string, any]) => ({ uuid, c }))
      .sort((a, b) => (Number(b.c?.level) || 0) - (Number(a.c?.level) || 0));
  });
  const selected = createMemo(() => {
    const list = roster();
    if (!list.length) return null;
    return list.find(x => x.uuid === p.selectedId())
      || list.find(x => x.uuid === main()?.activeCharacter)
      || list[0];
  });
  createEffect(on(() => p.selectedId(), () => { setQuestSearch(''); setShowMini(false); }));
  const sel = () => selected()?.c || null;
  const hasDetail = () => !!sel()?.professions;
  const quests = createMemo<string[]>(() => (Array.isArray(sel()?.quests) ? sel().quests : []));
  const mainQuests = createMemo(() => {
    const q = questSearch().toLowerCase();
    return quests().filter(x => !isMiniQuest(x) && (!q || x.toLowerCase().includes(q)));
  });
  const miniQuests = createMemo(() => {
    const q = questSearch().toLowerCase();
    return quests().filter(x => isMiniQuest(x) && (!q || x.toLowerCase().includes(q)));
  });
  const contentList = (kind: 'dungeons' | 'raids'): [string, number][] => {
    const list = sel()?.[kind]?.list || {};
    return Object.entries(list).map(([k, v]) => [k, Number(v) || 0] as [string, number]).sort((a, b) => b[1] - a[1]);
  };
  const ranks = createMemo(() =>
    Object.entries(main()?.ranking || {})
      .map(([k, v]) => ({ key: k, label: rankLabel(k), value: Number(v) || 0 }))
      .sort((a, b) => a.value - b.value)
  );
  const rs = () => gd().raidStats || null;

  return (
    <div class="flex flex-col gap-5">
      {/* REQUEST BAR */}
      <div class="flex items-center gap-2 flex-wrap">
        <Show when={p.onToggleLock}>
          <button onClick={() => p.onToggleLock?.()}
            class="flex items-center gap-1.5 px-3 py-2 rounded-lg border text-[10px] font-black uppercase tracking-widest transition-all shrink-0"
            style={isLocked()
              ? { color: '#fbbf24', 'border-color': '#fbbf2466', background: 'rgba(245,158,11,.14)', 'box-shadow': '0 0 12px rgba(245,158,11,.18)' }
              : { color: '#94a3b8', 'border-color': '#334155', background: '#020617' }}
            title={isLocked()
              ? 'Name locked - Refresh Data still updates the saved account. Click to unlock the name.'
              : 'Unlocked - Request Data can bind a different account. Click to lock the name.'}>
            <Show when={isLocked()} fallback={<Unlock size={13} />}><Lock size={13} /></Show>
            {isLocked() ? 'Locked' : 'Lock'}
          </button>
        </Show>
        <div class="relative">
          <User size={13} class="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-500" />
          <input
            type="text" value={fieldValue()} placeholder="Player name…"
            disabled={isLocked()}
            onInput={e => p.setInput(e.currentTarget.value)}
            onKeyDown={e => { if (e.key === 'Enter') p.onRequest(); }}
            class="w-[190px] bg-[#020617] border rounded-lg pl-8 pr-3 py-2 text-[12px] font-bold text-white outline-none transition-colors disabled:cursor-not-allowed disabled:text-amber-200/90"
            style={isLocked()
              ? { 'border-color': '#fbbf2440', background: 'rgba(245,158,11,.06)' }
              : { 'border-color': '#334155' }}
            title={isLocked() ? 'Name locked - unlock to change the bound account. Refresh Data still works.' : undefined}
          />
        </div>
        <button onClick={p.onRequest} disabled={p.loading()}
          class="flex items-center gap-1.5 px-4 py-2 rounded-lg text-[10px] font-black uppercase tracking-widest text-white transition-all hover:brightness-125 disabled:opacity-60 disabled:hover:brightness-100"
          style={{ background: `linear-gradient(100deg, ${p.accent}, #22d3ee)` }}
          title={isLocked() ? 'The name is locked - this refreshes the saved account without changing it.' : undefined}>
          <RefreshCw size={13} class={p.loading() ? 'animate-spin' : ''} />
          {p.loading() ? (isLocked() ? 'Refreshing…' : 'Requesting…') : isLocked() ? 'Refresh Data' : p.requestLabel}
        </button>
        <Chip hue="#64748b">{p.savedHint}</Chip>
        {/* QUICK ACCESS - last 5 looked-up names (names only) */}
        <Show when={recent().length > 0}>
          <div class="flex items-center gap-1.5 flex-wrap ml-auto">
            <span class="flex items-center gap-1 text-[9px] font-black uppercase tracking-[0.16em] text-slate-500 shrink-0">
              <History size={10} /> Recent
            </span>
            <For each={recent()}>{name => (
              <span class="group flex items-center rounded-lg border overflow-hidden transition-all hover:brightness-125"
                style={{ 'border-color': `${p.accent}44`, background: `${p.accent}10` }}>
                <button onClick={() => p.onPickRecent?.(name)} disabled={p.loading()}
                  class="flex items-center gap-1.5 pl-2 pr-1 py-1 text-[11px] font-bold max-w-[150px] disabled:opacity-50"
                  style={{ color: p.accent }}
                  title={`Look up ${name} again`}>
                  <User size={10} class="shrink-0 opacity-70" />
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
      {/* LOCK EXPLANATION */}
      <Show when={isLocked()}>
        <div class="rounded-xl border border-amber-500/35 bg-amber-500/8 px-3 py-2.5 flex items-center gap-2.5 flex-wrap kit-up">
          <Lock size={14} class="text-amber-400 shrink-0" />
          <p class="text-[11px] text-amber-200 leading-relaxed flex-1 min-w-[220px]">
            <strong class="text-amber-300">{p.boundName?.() || 'This account'}</strong>'s name is locked.
            Refresh Data still updates this exact account - it can never be replaced with a different player by accident.
            Lookups still work normally.
          </p>
          <Show when={p.onGoLookup}>
            <button onClick={() => p.onGoLookup?.()}
              class="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-cyan-500/40 bg-cyan-500/10 text-[10px] font-black uppercase tracking-widest text-cyan-300 hover:bg-cyan-500/25 transition-colors shrink-0">
              <Eye size={12} /> Player Lookup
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
      <Show when={p.api()} fallback={
        <Panel title="No player data yet" icon={<User size={15} />} accent={p.accent} delay={80}>
          <EmptyState accent={p.accent} icon={<Users size={30} />} title="Fetch a player"
            sub="Type a Wynncraft player name above and press the button. Levels, professions, gamemodes, dungeons, raids, raid statistics and quests are pulled from the official API." />
        </Panel>
      }>
        {/* ACCOUNT OVERVIEW */}
        <Panel title={main()?.username || p.api()!.username} icon={<User size={15} />} accent={p.accent} delay={60}
          note={`Snapshot from ${timeAgo(p.api()!.fetchedAt)}`}
          right={
            <div class="flex items-center gap-1.5 shrink-0">
              <Show when={isLocked()}>
                <Chip hue="#fbbf24"><Lock size={9} class="inline mr-1" />Locked</Chip>
              </Show>
              <Show when={main()?.online} fallback={<Chip hue="#64748b">Offline</Chip>}>
                <Chip hue="#34d399">Online{main()?.server ? ` · ${main().server}` : ''}</Chip>
              </Show>
            </div>
          }>
          <div class="flex flex-wrap gap-1.5">
            <Show when={main()?.supportRank && main().supportRank !== 'none'}>
              <Chip hue={main()?.legacyRankColour?.main || '#ffaa00'}>{titleCase(main().supportRank)}</Chip>
            </Show>
            <Show when={main()?.veteran}><Chip hue="#ffdf71">Veteran</Chip></Show>
            <Show when={main()?.guild?.name}>
              <Show when={p.allowNav} fallback={
                <span class="text-[10px] font-bold px-2 py-0.5 rounded border shrink-0 flex items-center gap-1"
                  style={{ color: '#55ff55', 'border-color': '#55ff5544', background: '#55ff5512' }}>
                  <Shield size={10} /> [{main().guild.prefix}] {main().guild.name}
                  <Show when={main().guild.rankStars}><span class="font-mono">{main().guild.rankStars}</span></Show>
                </span>
              }>
                <button onClick={() => p.onNavGuild?.()}
                  class="text-[10px] font-bold px-2 py-0.5 rounded border shrink-0 hover:brightness-125 transition-all flex items-center gap-1"
                  style={{ color: '#55ff55', 'border-color': '#55ff5544', background: '#55ff5512' }}
                  title="Open the Guild tab">
                  <Shield size={10} /> [{main().guild.prefix}] {main().guild.name}
                  <Show when={main().guild.rankStars}><span class="font-mono">{main().guild.rankStars}</span></Show>
                </button>
              </Show>
            </Show>
          </div>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1.5">
            <InfoRow label="First join" value={dateFmt(main()?.firstJoin)} />
            <InfoRow label="Last join" value={timeAgo(main()?.lastJoin)} />
            <InfoRow label="Content completion" value={`${stat(gd().contentCompletion)} pts`} color="#c084fc" />
            <InfoRow label="PvP kills / deaths" value={`${stat(gd().pvp?.kills)} / ${stat(gd().pvp?.deaths)}`} />
          </div>
          <div class="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-2">
            <StatTile label="Total Level" value={stat(gd().totalLevel)} hue="#55ff55" />
            <StatTile label="Playtime" value={fmtHours(main()?.playtime)} hue="#22d3ee" />
            <StatTile label="Mobs Killed" value={stat(gd().mobsKilled)} hue="#ff5555" />
            <StatTile label="Chests Found" value={stat(gd().chestsFound)} hue="#ffaa00" />
            <StatTile label="Quests Done" value={stat(gd().completedQuests)} hue="#c084fc" />
            <StatTile label="Wars" value={stat(gd().wars)} hue="#fb7185" />
            <StatTile label="World Events" value={stat(gd().worldEvents)} hue="#38bdf8" />
            <StatTile label="Lootruns" value={stat(gd().lootruns)} hue="#ffdf71" />
            <StatTile label="Caves" value={stat(gd().caves)} hue="#34d399" />
            <StatTile label="Dungeons / Raids" value={`${stat(gd().dungeons?.total)} / ${stat(gd().raids?.total)}`} hue="#55ffff" />
          </div>
          <Show when={p.api()!.charactersNote}>
            <p class="text-[11px] text-amber-200 bg-amber-500/10 border border-amber-500/30 rounded-lg p-2.5 leading-relaxed">
              {p.api()!.charactersNote}
            </p>
          </Show>
        </Panel>
        {/* RAID STATS + RANKINGS */}
        <Show when={rs() || ranks().length > 0}>
          <div class="grid grid-cols-1 xl:grid-cols-2 gap-5 items-start">
            <Show when={rs()}>
              <Panel title="Raid Statistics (account-wide)" icon={<Sword size={15} />} accent="#fb7185" delay={90}>
                <div class="grid grid-cols-2 md:grid-cols-3 gap-2">
                  <StatTile label="Damage Dealt" value={stat(rs().damageDealt)} hue="#55ff55" />
                  <StatTile label="Damage Taken" value={stat(rs().damageTaken)} hue="#ff5555" />
                  <StatTile label="Health Healed" value={stat(rs().healthHealed)} hue="#34d399" />
                  <StatTile label="Deaths" value={stat(rs().deaths)} hue="#fb7185" />
                  <StatTile label="Buffs Taken" value={stat(rs().buffsTaken)} hue="#38bdf8" />
                  <StatTile label="Gambits Used" value={stat(rs().gambitsUsed)} hue="#fbbf24" />
                </div>
              </Panel>
            </Show>
            <Show when={ranks().length > 0}>
              <Panel title="Leaderboard Rankings" icon={<Trophy size={15} />} accent="#ffdf71" delay={110}
                note={`${ranks().length} leaderboards - lower is better`}
                right={
                  <button onClick={() => setShowAllRanks(v => !v)}
                    class="text-[9px] font-black uppercase tracking-widest text-slate-500 hover:text-white transition-colors shrink-0">
                    {showAllRanks() ? 'Show less' : 'Show all'}
                  </button>
                }>
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-0.5">
                  <For each={showAllRanks() ? ranks() : ranks().slice(0, 12)}>{r => (
                    <div class="flex justify-between items-baseline gap-2 text-[11px] border-b border-[#131f36] last:border-0 pb-0.5">
                      <span class="text-slate-400 truncate">{r.label}</span>
                      <span class="font-mono font-bold text-amber-300 shrink-0">#{fmtNum(r.value)}</span>
                    </div>
                  )}</For>
                </div>
              </Panel>
            </Show>
          </div>
        </Show>
        {/* ROSTER */}
        <Panel title="Character Roster" icon={<Users size={15} />} accent="#55ff55" delay={120}
          note="Click a character to inspect it"
          right={<Chip hue="#55ff55">{roster().length} characters</Chip>}>
          <Show when={roster().length > 0} fallback={
            <EmptyState accent="#55ff55" icon={<Users size={26} />} title="No characters returned"
              sub="This account has no visible characters, or the API withheld them." />
          }>
            <div class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2.5">
              <For each={roster()}>{({ uuid, c }) => {
                const meta = () => classMeta(c?.type);
                const active = () => main()?.activeCharacter === uuid;
                const on = () => selected()?.uuid === uuid;
                const modes = () => modesOf(c);
                const dead = () => diedOf(c);
                return (
                  <button onClick={() => p.setSelectedId(uuid)}
                    class="relative rounded-xl border p-3 text-left transition-all kit-card overflow-hidden"
                    style={dead()
                      ? { 'border-color': on() ? '#fb7185' : '#fb718544', background: 'linear-gradient(150deg, rgba(244,63,94,.10), rgba(6,10,22,.95))', 'box-shadow': on() ? '0 0 14px rgba(244,63,94,.25)' : 'none' }
                      : on()
                        ? { 'border-color': meta().color, background: `linear-gradient(150deg, ${meta().color}18, rgba(6,10,22,.95))`, 'box-shadow': `0 0 14px ${meta().color}22` }
                        : { 'border-color': '#1e293b', background: 'linear-gradient(150deg, rgba(15,23,42,.7), rgba(6,10,22,.95))' }}>
                    <Show when={active()}>
                      <span class="absolute top-0 right-0 text-[8px] font-black uppercase tracking-[0.2em] px-2 py-0.5 rounded-bl-lg"
                        style={{ background: dead() ? '#fb7185' : meta().color, color: '#06101f' }}>Active</span>
                    </Show>
                    <div class="flex items-center gap-2.5">
                      <img src={meta().icon} class={`w-6 h-6 object-contain shrink-0 ${dead() ? 'grayscale opacity-50' : ''}`} style={{ 'image-rendering': 'pixelated' }} />
                      <div class="min-w-0 flex-1">
                        <span class={`text-[13px] font-black truncate block ${dead() ? 'line-through text-slate-500' : 'text-white'}`}>{c?.nickname || meta().name}</span>
                        <span class="text-[9px] font-black uppercase tracking-widest" style={{ color: dead() ? '#64748b' : meta().color }}>
                          {meta().name}{c?.reskin ? ` · ${titleCase(c.reskin)}` : ''}
                        </span>
                      </div>
                      <div class="text-right shrink-0">
                        <div class={`text-[18px] leading-none font-black font-mono ${dead() ? 'text-slate-500' : 'text-white'}`}>{c?.level ?? '-'}</div>
                        <div class="text-[8px] font-black uppercase tracking-widest text-slate-500">combat</div>
                      </div>
                    </div>
                    <div class="mt-2 h-1.5 rounded-full bg-[#111827] overflow-hidden border border-[#1f2937]">
                      <div class="h-full rounded-full" style={{ width: `${Math.min(100, Number(c?.xpPercent) || 0)}%`, background: dead() ? '#475569' : meta().color }} />
                    </div>
                    <LifeStrip c={c} />
                    <div class="mt-2 flex flex-wrap gap-1">
                      <Show when={modes().length > 0} fallback={<Chip hue="#475569">Standard</Chip>}>
                        <For each={modes()}>{m => <ModeChip mode={m} died={dead()} />}</For>
                      </Show>
                    </div>
                    <div class="mt-2 flex items-center justify-between text-[10px] font-mono text-slate-500">
                      <span>Total Lv <span class={`font-bold ${dead() ? 'text-slate-500' : 'text-emerald-400'}`}>{c?.totalLevel ?? '-'}</span></span>
                      <Show when={c?.playtime != null}><span>{fmtHours(c.playtime)}</span></Show>
                    </div>
                  </button>
                );
              }}</For>
            </div>
          </Show>
        </Panel>
        {/* SELECTED CHARACTER */}
        <Show when={selected()}>
          {s => (
            <div class="flex flex-col gap-5">
              <div class="flex items-center gap-2 px-1 flex-wrap">
                <ChevronRight size={14} style={{ color: classMeta(s().c?.type).color }} />
                <span class="text-[11px] font-black uppercase tracking-[0.2em] text-slate-400">
                  Inspecting <span class="text-white">{s().c?.nickname || classMeta(s().c?.type).name}</span>
                  <span style={{ color: classMeta(s().c?.type).color }}> · {classMeta(s().c?.type).name} Lv. {s().c?.level}</span>
                </span>
                <LifeBadge c={s().c} big />
                <div class="flex flex-wrap gap-1 ml-auto">
                  <Show when={modesOf(s().c).length > 0} fallback={<Chip hue="#475569">Standard</Chip>}>
                    <For each={modesOf(s().c)}>{m => <ModeChip mode={m} died={diedOf(s().c)} />}</For>
                  </Show>
                </div>
              </div>
              <Show when={hasDetail()} fallback={
                <Panel title="Summary only" icon={<AlertTriangle size={15} />} accent="#fbbf24">
                  <p class="text-[12px] text-slate-300 leading-relaxed">
                    This character's detailed data (professions, skills, quests) is hidden by the player's API privacy settings,
                    so only the public summary above is available.
                  </p>
                </Panel>
              }>
                <div class="grid grid-cols-1 xl:grid-cols-2 gap-5 items-start">
                  <Panel title="Combat & Skills" icon={<Sword size={15} />} accent={classMeta(s().c?.type).color}
                    note={`${s().c?.reskin ? titleCase(s().c.reskin) + ' reskin · ' : ''}${fmtNum(s().c?.xp)} XP total`}>
                    <Show when={lifeState(s().c)}>
                      <div class="rounded-xl border p-3 flex items-center gap-3"
                        style={lifeState(s().c) === 'died'
                          ? { 'border-color': '#fb718555', background: 'linear-gradient(120deg, rgba(244,63,94,.16), rgba(6,10,22,.7))' }
                          : lifeState(s().c) === 'alive'
                            ? { 'border-color': '#34d39955', background: 'linear-gradient(120deg, rgba(16,185,129,.16), rgba(6,10,22,.7))' }
                            : { 'border-color': '#33415555', background: 'linear-gradient(120deg, rgba(100,116,139,.12), rgba(6,10,22,.7))' }}>
                        <span class="p-2 rounded-lg shrink-0"
                          style={lifeState(s().c) === 'died' ? { background: 'rgba(244,63,94,.2)', color: '#fda4af' }
                            : lifeState(s().c) === 'alive' ? { background: 'rgba(16,185,129,.2)', color: '#6ee7b7' }
                            : { background: 'rgba(100,116,139,.2)', color: '#94a3b8' }}>
                          <Show when={lifeState(s().c) === 'died'} fallback={
                            <Show when={lifeState(s().c) === 'alive'} fallback={<EyeOff size={18} />}>
                              <Heart size={18} />
                            </Show>
                          }>
                            <Skull size={18} />
                          </Show>
                        </span>
                        <div class="min-w-0">
                          <p class={`text-[12px] font-black uppercase tracking-[0.16em] ${lifeState(s().c) === 'died' ? 'text-rose-300' : lifeState(s().c) === 'alive' ? 'text-emerald-300' : 'text-slate-400'}`}>
                            {lifeState(s().c) === 'died' ? 'Died - run over' : lifeState(s().c) === 'alive' ? 'Alive - run active' : 'Status hidden'}
                          </p>
                          <p class="text-[11px] text-slate-400 leading-snug mt-0.5">
                            {lifeState(s().c) === 'died'
                              ? `This character's hardcore run ended in death (meta.died = true).`
                              : lifeState(s().c) === 'alive'
                                ? `Still alive on hardcore. One life - no mistakes.`
                                : `The alive/dead flag is private for this character (hunted characters are Guild & Friends by default), so it cannot be read publicly.`}
                          </p>
                        </div>
                      </div>
                    </Show>
                    <div class="flex items-center justify-between text-[12px]">
                      <span class="text-slate-400 font-semibold">Level {s().c?.level} progress</span>
                      <span class="font-mono font-bold text-white">{s().c?.xpPercent ?? 0}%</span>
                    </div>
                    <div class="h-2 rounded-full bg-[#111827] overflow-hidden border border-[#1f2937]">
                      <div class="h-full rounded-full transition-all duration-700"
                        style={{ width: `${Math.min(100, Number(s().c?.xpPercent) || 0)}%`, background: classMeta(s().c?.type).color }} />
                    </div>
                    <div class="grid grid-cols-5 gap-1.5 mt-1">
                      <For each={SKILLS}>{sk => {
                        const v = () => Number(s().c?.skillPoints?.[sk.key] ?? s().c?.skillPoints?.[sk.key === 'defense' ? 'defence' : sk.key]) || 0;
                        return (
                          <div class="flex flex-col items-center gap-1 rounded-lg border border-[#1e293b] bg-[#020617] py-2">
                            <img src={`/wynncraft/Items/Req/${sk.img}.png`} class="w-4 h-4 object-contain" style={{ 'image-rendering': 'pixelated' }} />
                            <span class="text-[14px] font-black font-mono" style={{ color: sk.color }}>{v()}</span>
                            <span class="text-[7px] font-black uppercase tracking-widest text-slate-500">{sk.label}</span>
                          </div>
                        );
                      }}</For>
                    </div>
                    <InfoRow label="Total level (combat + professions)" value={stat(s().c?.totalLevel)} color="#55ff55" />
                    <InfoRow label="Content completion" value={`${stat(s().c?.contentCompletion)} pts`} color="#c084fc" />
                  </Panel>
                  <Panel title="Professions" icon={<Layers size={15} />} accent="#34d399"
                    right={<Chip hue="#34d399">{profTotalOf(s().c)} / {132 * 12}</Chip>}>
                    <div class="grid grid-cols-2 sm:grid-cols-3 gap-2">
                      <For each={PROFESSIONS}>{pr => {
                        const lv = () => Number(s().c?.professions?.[pr.key]?.level) || 1;
                        const xp = () => Number(s().c?.professions?.[pr.key]?.xpPercent) || 0;
                        const col = () => lv() >= 132 ? '#ffaa00' : lv() >= 100 ? '#55ffff' : lv() >= 50 ? '#55ff55' : '#94a3b8';
                        return (
                          <div class="rounded-lg border border-[#1e293b] bg-[#020617] p-2 flex flex-col gap-1" title={`${pr.label} · ${xp()}% to next level`}>
                            <div class="flex items-center gap-1.5">
                              <img src={pr.icon} class="w-4 h-4 object-contain shrink-0" style={{ 'image-rendering': 'pixelated' }} onError={e => (e.currentTarget.style.display = 'none')} />
                              <span class="text-[9px] font-bold text-slate-400 truncate flex-1">{pr.label}</span>
                              <span class="text-[12px] font-mono font-black" style={{ color: col() }}>{lv()}</span>
                            </div>
                            <div class="h-1 rounded-full bg-[#111827] overflow-hidden">
                              <div class="h-full rounded-full" style={{ width: `${Math.min(100, xp())}%`, background: col() }} />
                            </div>
                          </div>
                        );
                      }}</For>
                    </div>
                  </Panel>
                </div>
                <div class="grid grid-cols-1 xl:grid-cols-2 gap-5 items-start">
                  <Panel title="Character Activity" icon={<Activity size={15} />} accent="#22d3ee">
                    <InfoRow label="Playtime" value={fmtHours(s().c?.playtime)} color="#22d3ee" />
                    <InfoRow label="Mobs killed" value={stat(s().c?.mobsKilled)} />
                    <InfoRow label="Chests found" value={stat(s().c?.chestsFound)} />
                    <InfoRow label="Deaths" value={stat(s().c?.deaths)} color="#fb7185" />
                    <InfoRow label="Logins" value={stat(s().c?.logins)} />
                    <InfoRow label="Discoveries" value={stat(s().c?.discoveries)} />
                    <InfoRow label="Wars" value={stat(s().c?.wars)} />
                    <InfoRow label="Lootruns / caves" value={`${stat(s().c?.lootruns)} / ${stat(s().c?.caves)}`} />
                    <InfoRow label="World events" value={stat(s().c?.worldEvents)} />
                    <Show when={Number(s().c?.blocksWalked) >= 0}>
                      <InfoRow label="Blocks walked" value={stat(s().c?.blocksWalked)} />
                    </Show>
                  </Panel>
                  <Panel title="Dungeons & Raids" icon={<TrendingUp size={15} />} accent="#a855f7"
                    note={`${stat(s().c?.dungeons?.total)} dungeons · ${stat(s().c?.raids?.total)} raids`}>
                    <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div class="flex flex-col gap-1">
                        <span class="text-[9px] font-black uppercase tracking-[0.18em] text-cyan-400 flex items-center gap-1.5"><BookOpen size={10} /> Dungeons</span>
                        <Show when={contentList('dungeons').length > 0} fallback={<span class="text-[11px] text-slate-600">None yet</span>}>
                          <div class="flex flex-col gap-0.5 max-h-[550px] overflow-y-auto kit-scroll pr-1">
                            <For each={contentList('dungeons')}>{([name, n]) => (
                              <div class="flex justify-between items-baseline gap-2 text-[11px] border-b border-[#131f36] last:border-0 pb-0.5">
                                <span class="text-slate-300 truncate">{name}</span>
                                <span class="font-mono font-bold text-cyan-300 shrink-0">{n}</span>
                              </div>
                            )}</For>
                          </div>
                        </Show>
                      </div>
                      <div class="flex flex-col gap-1">
                        <span class="text-[9px] font-black uppercase tracking-[0.18em] text-purple-400 flex items-center gap-1.5"><Sword size={10} /> Raids</span>
                        <Show when={contentList('raids').length > 0} fallback={<span class="text-[11px] text-slate-600">None yet</span>}>
                          <div class="flex flex-col gap-0.5 max-h-[220px] overflow-y-auto kit-scroll pr-1">
                            <For each={contentList('raids')}>{([name, n]) => (
                              <div class="flex justify-between items-baseline gap-2 text-[11px] border-b border-[#131f36] last:border-0 pb-0.5">
                                <span class="text-slate-300 truncate">{name}</span>
                                <span class="font-mono font-bold text-purple-300 shrink-0">{n}</span>
                              </div>
                            )}</For>
                          </div>
                        </Show>
                      </div>
                    </div>
                  </Panel>
                </div>
                <Panel title="Completed Quests" icon={<ScrollText size={15} />} accent="#ffdf71"
                  note={`${mainQuests().length} quests · ${miniQuests().length} mini-quests`}
                  right={
                    <div class="relative shrink-0">
                      <Search size={12} class="absolute left-2 top-1/2 -translate-y-1/2 text-slate-500" />
                      <input type="text" placeholder="Search quests…" value={questSearch()}
                        onInput={e => setQuestSearch(e.currentTarget.value)}
                        class="w-[160px] bg-[#020617] border border-[#334155] rounded-lg pl-7 pr-2 py-1.5 text-[11px] font-bold text-white outline-none focus:border-slate-400" />
                    </div>
                  }>
                  <Show when={quests().length > 0} fallback={<span class="text-[11px] text-slate-600">No quests recorded.</span>}>
                    <div class="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-x-4 gap-y-0.5 max-h-[300px] overflow-y-auto kit-scroll pr-1">
                      <For each={mainQuests()}>{q => (
                        <div class="flex items-center gap-1.5 text-[11px] text-slate-300 border-b border-[#131f36] pb-0.5">
                          <span class="w-1 h-1 rounded-full bg-amber-400 shrink-0" />
                          <span class="truncate">{q}</span>
                        </div>
                      )}</For>
                    </div>
                    <Show when={miniQuests().length > 0}>
                      <button onClick={() => setShowMini(v => !v)}
                        class="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-widest text-slate-500 hover:text-white transition-colors">
                        <ChevronRight size={12} class={`transition-transform ${showMini() ? 'rotate-90' : ''}`} />
                        {showMini() ? 'Hide' : 'Show'} {miniQuests().length} mini-quests
                      </button>
                      <Show when={showMini()}>
                        <div class="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-x-4 gap-y-0.5 max-h-[220px] overflow-y-auto kit-scroll pr-1">
                          <For each={miniQuests()}>{q => (
                            <div class="flex items-center gap-1.5 text-[11px] text-slate-500 border-b border-[#131f36] pb-0.5">
                              <span class="w-1 h-1 rounded-full bg-slate-600 shrink-0" />
                              <span class="truncate">{q}</span>
                            </div>
                          )}</For>
                        </div>
                      </Show>
                    </Show>
                  </Show>
                </Panel>
              </Show>
            </div>
          )}
        </Show>
      </Show>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Hoisted state so both sub-tabs survive tab switches.
// ---------------------------------------------------------------------------
const [viewTab, setViewTab] = createSignal<'mine' | 'lookup'>('mine');
const [charInput, setCharInput] = createSignal('');
// Seed the suggestion ONCE per session. After that the field belongs to the
// user - clearing it must never auto-refill it.
let charInputSeeded = false;
const [selectedId, setSelectedId] = createSignal<string | null>(null);
const [lookupInput, setLookupInput] = createSignal('');
const [lookupData, setLookupData] = createSignal<any | null>(null);
const [lookupLoading, setLookupLoading] = createSignal(false);
const [lookupError, setLookupError] = createSignal<string | null>(null);
const [lookupSelectedId, setLookupSelectedId] = createSignal<string | null>(null);

export default function Characters(props: {
  primaryColor: string;
  currentPlayer: any;
  saveProfile: (updates: any) => Promise<void>;
  setActiveTab: (tab: string) => void;
}) {
  const P = () => props.primaryColor || '#4f46e5';
  const [loading, setLoading] = createSignal(false);
  const [error, setError] = createSignal<string | null>(null);
  const [lastProfileId, setLastProfileId] = createSignal(props.currentPlayer?.id);

  // The lock is stored ON the profile: it persists across restarts and travels
  // with .wtp exports. It freezes the bound NAME only - the input is disabled,
  // but Request Data stays enabled and refreshes the same account.
  // Lookups are never affected by it.
  const locked = () => !!props.currentPlayer?.accountLock;
  const boundName = () => props.currentPlayer?.apiPlayer?.username || props.currentPlayer?.name || '';

  const toggleLock = async () => {
    const next = !locked();
    await props.saveProfile({ accountLock: next });
    showToast(
      next
        ? `Account name locked - ${boundName() || 'this profile'} cannot be replaced, but Refresh Data still updates it.`
        : 'My Account unlocked - Request Data can bind a different account again.',
      next ? 'success' : 'info'
    );
  };

  createEffect(on(() => props.currentPlayer?.id, (id) => {
    if (id && id !== lastProfileId()) {
      setLastProfileId(id);
      setCharInput(props.currentPlayer?.apiPlayer?.username || props.currentPlayer?.name || '');
      setSelectedId(null);
      setError(null);
    }
  }, { defer: true }));

  // One-time suggestion only - never re-fill after the user edits or clears it.
  createEffect(() => {
    if (charInputSeeded) return;
    if (charInput()) { charInputSeeded = true; return; }
    const suggestion = props.currentPlayer?.apiPlayer?.username || props.currentPlayer?.name || '';
    if (suggestion && suggestion !== 'New Player') {
      setCharInput(suggestion);
      charInputSeeded = true;
    }
  });

  const requestBound = async () => {
    // Locked = the NAME is frozen, not the data. Always refresh the bound
    // account itself, so the lock can never block a data update.
    const name = (locked() ? boundName() : charInput()).trim();
    if (!name) {
      setError(locked()
        ? 'This profile has no bound account name yet - unlock it to set one.'
        : 'Enter a player name first.');
      return;
    }
    setLoading(true); setError(null);
    try {
      const res = await window.wynnApi.fetchPlayer(name);
      if (res.success && res.data) {
        await props.saveProfile({ apiPlayer: res.data });
        setSelectedId(null);
        showToast(
          locked()
            ? `Refreshed ${res.data.username} (name stays locked).`
            : `Loaded ${res.data.username} and saved it to this profile.`,
          'success'
        );
      } else {
        setError(res.error || 'Could not fetch that player.');
      }
    } catch (e: any) {
      setError(e?.message || 'Could not reach the Wynncraft API.');
    } finally {
      setLoading(false);
    }
  };

  const requestLookup = async (nameArg?: string) => {
    const name = String(nameArg ?? lookupInput()).trim();
    if (!name) { setLookupError('Enter a player name first.'); return; }
    setLookupInput(name);
    setLookupLoading(true); setLookupError(null);
    try {
      const res = await window.wynnApi.fetchPlayer(name);
      if (res.success && res.data) {
        setLookupData(res.data);
        setLookupSelectedId(null);
        rememberPlayer(res.data.username || name);
        showToast(`Looked up ${res.data.username} (not saved).`, 'info');
      } else {
        setLookupError(res.error || 'Could not fetch that player.');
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
        img="/wynncraft/Items/Etc/Character.png"
        title="Characters"
        sub="Check your profile or lookup any player."
        accent={P()}
        right={
          <div class="flex flex-wrap gap-1.5">
            <TabPill active={viewTab() === 'mine'} onClick={() => setViewTab('mine')} accent={P()} icon={<User size={13} />}>My Account</TabPill>
            <TabPill active={viewTab() === 'lookup'} onClick={() => setViewTab('lookup')} accent="#22d3ee" icon={<Eye size={13} />}>Player Lookup</TabPill>
          </div>
        }
      />
      <Show when={viewTab() === 'mine'}>
        <PlayerView
          api={() => props.currentPlayer?.apiPlayer || null}
          loading={loading}
          error={error}
          input={charInput}
          setInput={setCharInput}
          onRequest={requestBound}
          requestLabel="Request Data"
          accent={P()}
          allowNav={true}
          onNavGuild={() => props.setActiveTab('guild')}
          selectedId={selectedId}
          setSelectedId={setSelectedId}
          savedHint="Saved into this profile"
          locked={locked}
          boundName={boundName}
          onToggleLock={toggleLock}
          onGoLookup={() => setViewTab('lookup')}
        />
      </Show>
      <Show when={viewTab() === 'lookup'}>
        <PlayerView
          api={lookupData}
          loading={lookupLoading}
          error={lookupError}
          input={lookupInput}
          setInput={setLookupInput}
          onRequest={() => requestLookup()}
          requestLabel="Lookup Player"
          accent="#22d3ee"
          allowNav={false}
          selectedId={lookupSelectedId}
          setSelectedId={setLookupSelectedId}
          savedHint="Quick lookup - never saved"
          recent={useRecentPlayers()}
          onPickRecent={(n) => requestLookup(n)}
          onForgetRecent={forgetPlayer}
          onClearRecent={clearRecentPlayers}
        />
      </Show>
      <div class="flex items-center justify-center gap-2 pt-1 text-[9px] font-black uppercase tracking-[0.28em] text-slate-700">
        <Clock size={11} /> Data from api.wynncraft.com · bound account stored in your profile
      </div>
    </div>
  );
}