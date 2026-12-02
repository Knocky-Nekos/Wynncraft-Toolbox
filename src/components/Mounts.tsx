// src/components/Mounts.tsx
// Guide · Feeding · Breeding · Saved.
// Kibble cards show a live "room left after this feed" number that changes on
// every click, plus the before→after avg-limit line. The Guide tab has its own
// mount picker so you can get advice without loading Feeding/Breeding first.
import { createSignal, createMemo, createEffect, Show, For, on } from 'solid-js';
import {
  Dna, Utensils, Bookmark, Save, X, Trash2, ShieldAlert, Calculator, Edit, AlertTriangle,
  BookOpen, Sparkles, Timer, Battery, CheckCircle, ArrowRight, TrendingUp, Zap, FolderOpen, Eraser, Lock
} from 'lucide-solid';
import {
  MOUNT_STATS, MAT_CATEGORIES, getBestMaterialObj, getMaterialStats, getMountMaterials,
  planFeeding, KIBBLES, STAT_INFO, MATERIAL_GROUPS,
  highestTraitLevel, averageLimit, averageLevel, totalPotential, canBreed,
  feedingMinutes, formatDuration, limitHeadroom, levelHeadroom, maxFeedableMaterialLevel,
  kibbleUnlocked, kibblePreview, applyKibble, type KibbleDef
} from '../engine/MountCalc';
import MountGuide from './MountGuide';
import { MountSpecies, MountStat } from '../types/wynncraft';
import { showToast } from '../store/toastStore';
import { KitStyles, Hero, Panel, Chip, TabPill, EmptyState, InfoRow } from './Kit';

export type MountTab = 'guide' | 'feeding' | 'breeding' | 'saved';

const generateDefaultStats = () => {
  const obj: Record<string, MountStat> = {};
  MOUNT_STATS.forEach(s => obj[s] = { level: 1, limit: 10, max: 30 });
  return obj;
};
const getMountIcon = (species: string | undefined) => {
  const s = species?.toLowerCase() || 'horse';
  if (s === 'wyvern') return '/wynncraft/Items/Etc/Wyvern.png';
  if (s === 'adasaur') return '/wynncraft/Items/Etc/Adasaur.png';
  return '/wynncraft/Items/Etc/Horse.png';
};
const cloneStats = (stats: any): Record<string, MountStat> => {
  const out = generateDefaultStats();
  MOUNT_STATS.forEach(s => {
    if (stats?.[s]) out[s] = { level: Number(stats[s].level) || 1, limit: Number(stats[s].limit) || 0, max: Number(stats[s].max) || 0 };
  });
  return out;
};

// ---- hoisted state ----
const [savedTabSpecies, setSavedTabSpecies] = createSignal<MountSpecies>('Horse');
export const openMountSaved = (species: MountSpecies) => setSavedTabSpecies(species || 'Horse');
const [feedLoadedId, setFeedLoadedId] = createSignal<string | null>(null);
const [p1LoadedId, setP1LoadedId] = createSignal<string | null>(null);
const [p2LoadedId, setP2LoadedId] = createSignal<string | null>(null);
const [p1Species, setP1Species] = createSignal<MountSpecies>('Horse');
const [p2Species, setP2Species] = createSignal<MountSpecies>('Horse');
const [p1Stats, setP1Stats] = createSignal(generateDefaultStats());
const [p2Stats, setP2Stats] = createSignal(generateDefaultStats());
const [p1Name, setP1Name] = createSignal('');
const [p2Name, setP2Name] = createSignal('');
const [simulatedOffspring, setSimulatedOffspring] = createSignal<any>(null);
const [offspringName, setOffspringName] = createSignal('');
const [feedSpecies, setFeedSpecies] = createSignal<MountSpecies>('Horse');
const [feedStats, setFeedStats] = createSignal(generateDefaultStats(), { equals: false });
const [feedName, setFeedName] = createSignal('');
const [matLevels, setMatLevels] = createSignal<Record<string, number>>({
  Wood: 1, Paper: 1, Oil: 1, String: 1, Gem: 1, Meat: 1, Ingot: 1, Grains: 1
});
const [feedBaseline, setFeedBaseline] = createSignal<{
  limits: Record<string, number>; maxes: Record<string, number>; levels: Record<string, number>;
} | null>(null);
const [fedCounts, setFedCounts] = createSignal<Record<string, number>>({});
const [kibbleFed, setKibbleFed] = createSignal<Record<string, number>>({});
// Guide-tab independent mount picker.
const [guideMountId, setGuideMountId] = createSignal<string | null>(null);

// ---------------------------------------------------------------------------
// STAT BLOCK
// ---------------------------------------------------------------------------
function MountStatBlock(b: {
  title: string; name: string; setName: (n: string) => void;
  species: MountSpecies; setSpecies?: (s: MountSpecies) => void; speciesLocked?: boolean;
  stats: Record<string, MountStat>; setStats?: (v: any) => void;
  simulated?: Record<string, MountStat>; readonly?: boolean; primaryColor: string;
  onSave?: () => void; savedMounts?: any[]; loadedId?: string | null;
  onLoad?: (m: any) => void; onClear?: () => void;
}) {
  const potential = createMemo(() => totalPotential(b.stats));
  const avgLimit = createMemo(() => averageLimit(b.stats));
  const avgLevel = createMemo(() => averageLevel(b.stats));
  const highest = createMemo(() => highestTraitLevel(b.stats));
  const list = createMemo(() => b.savedMounts || []);
  const grouped = createMemo(() =>
    (['Horse', 'Wyvern', 'Adasaur'] as MountSpecies[])
      .map(s => ({ species: s, label: s === 'Horse' ? 'Horses' : s === 'Wyvern' ? 'Wyverns' : 'Adasaurs', mounts: list().filter((m: any) => (m.species || 'Horse') === s) }))
      .filter(g => g.mounts.length > 0)
  );
  return (
    <div class="relative rounded-2xl border overflow-hidden shadow-xl flex flex-col kit-up"
      style={{ 'border-color': `${b.primaryColor}30`, background: 'linear-gradient(168deg, rgba(15,23,42,.92), rgba(6,10,22,.96))' }}>
      <div class="absolute inset-x-0 top-0 h-px" style={{ background: `linear-gradient(90deg,transparent,${b.primaryColor},transparent)` }} />
      <div class="flex items-center justify-between gap-3 px-4 py-3 border-b" style={{ 'border-color': `${b.primaryColor}22`, background: `${b.primaryColor}0d` }}>
        <div class="flex items-center gap-2.5 flex-1 min-w-0">
          <img src={getMountIcon(b.species)} class="w-5 h-5 object-contain shrink-0" style={{ 'image-rendering': 'pixelated' }} />
          <div class="flex flex-col flex-1 min-w-0">
            <span class="text-[9px] font-black text-slate-500 uppercase tracking-[0.18em] leading-none mb-1">{b.title}</span>
            <input type="text" placeholder="MOUNT NAME…" value={b.name} onInput={e => b.setName(e.currentTarget.value)}
              class="bg-transparent outline-none text-[13px] font-black text-white uppercase tracking-widest leading-none w-full truncate placeholder-slate-600" />
          </div>
        </div>
        <Show when={b.onSave}>
          <button onClick={b.onSave} class="shrink-0 p-2 rounded-lg border border-emerald-500/40 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/25 transition-colors" title="Save to profile"><Save size={15} /></button>
        </Show>
      </div>

      <Show when={b.onLoad}>
        <div class="px-4 pt-3 flex items-center gap-2">
          <FolderOpen size={13} class="text-slate-500 shrink-0" />
          <select class="flex-1 min-w-0 bg-[#020617] border border-[#334155] text-slate-300 rounded-lg px-2 py-1.5 text-[11px] font-bold outline-none focus:border-slate-500 cursor-pointer"
            value={b.loadedId || ''} onChange={e => { const m = list().find((x: any) => x.id === e.currentTarget.value); if (m) b.onLoad!(m); }}>
            <option value="">{list().length > 0 ? 'Load a saved mount…' : 'No saved mounts yet'}</option>
            <For each={grouped()}>{g => (
              <optgroup label={`${g.label} (${g.mounts.length})`}>
                <For each={g.mounts}>{(m: any) => <option value={m.id}>{m.name} · Pot {totalPotential(m.stats || {})}</option>}</For>
              </optgroup>
            )}</For>
          </select>
          <Show when={b.loadedId}>
            <button onClick={() => b.onClear?.()} class="shrink-0 p-1.5 rounded-lg border border-[#334155] bg-[#020617] text-slate-500 hover:text-rose-400 hover:border-rose-500/40 transition-colors" title="Detach (unlocks species)"><Eraser size={13} /></button>
          </Show>
        </div>
      </Show>

      <div class="p-4 flex-1 flex flex-col">
        <div class="mb-3">
          <Show when={!b.readonly && b.setSpecies && !b.speciesLocked} fallback={
            <div class="flex items-center justify-center gap-2 bg-[#020617] border border-[#1e293b] py-2 rounded-lg font-bold text-slate-300 text-[12px]"
              title={b.speciesLocked ? 'Species locked to the loaded mount. Press the eraser to detach.' : undefined}>
              <Show when={b.speciesLocked}><Lock size={12} class="text-slate-500" /></Show>{b.species} Species
            </div>
          }>
            <div class="flex bg-[#020617] rounded-lg border border-[#1e293b] p-1">
              <For each={['Horse', 'Wyvern', 'Adasaur'] as MountSpecies[]}>{s => (
                <button onClick={() => b.setSpecies!(s)} class={`flex-1 py-1 text-[11px] font-bold rounded-md transition-colors ${b.species === s ? 'bg-[#1e293b] text-white' : 'text-slate-500 hover:text-slate-300'}`}>{s}</button>
              )}</For>
            </div>
          </Show>
        </div>

        <div class="flex justify-between items-center text-[10px] font-black text-slate-500 mb-2 px-1 uppercase tracking-wider">
          <span class="flex-1">Stat</span>
          <div class="flex shrink-0 justify-end gap-2">
            <span class="w-12 sm:w-14 text-center">Lvl</span>
            <span class="w-12 sm:w-14 text-center text-[#55ff55]">Lim</span>
            <span class="w-12 sm:w-14 text-center text-emerald-400">Max</span>
          </div>
        </div>
        <div class="flex flex-col gap-1.5 mb-4">
          <For each={MOUNT_STATS}>{stat => {
            const simDiff = createMemo(() => b.simulated ? (b.simulated[stat]?.limit || 0) - (b.stats[stat]?.limit || 0) : 0);
            const room = createMemo(() => Math.max(0, (b.stats[stat]?.limit || 0) - (b.stats[stat]?.level || 0)));
            return (
              <div class="flex items-center justify-between text-xs bg-[#020617] border border-[#1e293b] rounded-lg px-2 py-1.5">
                <span class="font-semibold flex-1 truncate flex items-center gap-1.5" style={{ color: STAT_INFO[stat]?.color || '#cbd5e1' }}>
                  {stat}
                  <Show when={room() > 0}><span class="text-[9px] font-bold text-slate-500 font-mono">+{room()} free</span></Show>
                </span>
                <Show when={b.simulated && simDiff() > 0}><span class="text-emerald-400 font-bold font-mono text-[11px] mr-1">+{simDiff()}</span></Show>
                <div class="flex items-center gap-1.5 shrink-0">
                  <Show when={!b.readonly && b.setStats} fallback={<span class="w-12 sm:w-14 text-center font-bold text-white">{b.stats[stat]?.level || 1}</span>}>
                    <input type="number" min="1" max="1000" class="w-12 sm:w-14 bg-[#0b1120] border border-[#334155] text-white text-center px-1 py-1 rounded outline-none focus:border-slate-500 font-mono"
                      value={b.stats[stat]?.level || 1} onInput={e => b.setStats!({ ...b.stats, [stat]: { ...b.stats[stat], level: Number(e.currentTarget.value) } })} />
                  </Show>
                  <span class="text-slate-600 font-black">/</span>
                  <Show when={!b.readonly && b.setStats} fallback={<span class="w-12 sm:w-14 text-center font-bold text-[#55ff55]">{b.stats[stat]?.limit || 0}</span>}>
                    <input type="number" min="0" max="1000" class="w-12 sm:w-14 bg-[#0b1120] border border-[#334155] text-white text-center px-1 py-1 rounded outline-none focus:border-slate-500 font-mono"
                      value={b.stats[stat]?.limit || 0} onInput={e => b.setStats!({ ...b.stats, [stat]: { ...b.stats[stat], limit: Number(e.currentTarget.value) } })} />
                  </Show>
                  <span class="text-slate-600 font-black">/</span>
                  <Show when={!b.readonly && b.setStats} fallback={<span class="w-12 sm:w-14 text-center font-bold text-emerald-400">{b.stats[stat]?.max || 0}</span>}>
                    <input type="number" min="0" max="1000" class="w-12 sm:w-14 bg-[#0b1120] border border-[#334155] text-slate-300 text-center px-1 py-1 rounded outline-none focus:border-slate-500 font-mono"
                      value={b.stats[stat]?.max || 0} onInput={e => b.setStats!({ ...b.stats, [stat]: { ...b.stats[stat], max: Number(e.currentTarget.value) } })} />
                  </Show>
                </div>
              </div>
            );
          }}</For>
        </div>
        <div class="border-t border-[#1e293b] pt-3 mt-auto flex flex-col gap-1.5">
          <InfoRow label="Highest Trait" value={highest()} color="#55ffff" />
          <InfoRow label="Average Level" value={avgLevel().toFixed(2)} />
          <InfoRow label="Average Limit" value={avgLimit().toFixed(2)} />
          <InfoRow label="Total Potential" value={potential()} color="#ffaa00" />
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// PREDICTED OFFSPRING
// ---------------------------------------------------------------------------
function PredictedOffspring(p: { name: string; setName: (n: string) => void; simulatedData: any; species: MountSpecies; onSave?: () => void }) {
  const ranges = () => p.simulatedData;
  return (
    <div class="relative rounded-2xl border border-amber-500/30 overflow-hidden shadow-xl flex flex-col kit-up" style={{ background: 'linear-gradient(168deg, rgba(26,20,8,.9), rgba(6,10,22,.96))' }}>
      <div class="absolute inset-x-0 top-0 h-px" style={{ background: 'linear-gradient(90deg,transparent,#ffaa00,transparent)' }} />
      <div class="flex items-center justify-between gap-3 px-4 py-3 border-b border-amber-500/20 bg-amber-500/8">
        <div class="flex items-center gap-2.5 flex-1 min-w-0">
          <img src={getMountIcon(p.species)} class="w-4 h-4 object-contain" style={{ 'image-rendering': 'pixelated' }} />
          <div class="flex flex-col flex-1 min-w-0">
            <span class="text-[9px] font-black text-amber-400/80 uppercase tracking-[0.18em] leading-none mb-1">Predicted Offspring</span>
            <input type="text" placeholder="MOUNT NAME…" value={p.name} onInput={e => p.setName(e.currentTarget.value)}
              class="bg-transparent outline-none text-[13px] font-black text-white uppercase tracking-widest leading-none w-full truncate placeholder-slate-600" />
          </div>
        </div>
        <Show when={p.onSave}>
          <button onClick={() => p.onSave!()} class="shrink-0 p-2 rounded-lg border border-emerald-500/40 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/25 transition-colors" title="Save (mean values)"><Save size={15} /></button>
        </Show>
      </div>
      <div class="p-3 flex gap-6 border-b border-[#1e293b]">
        <div class="flex flex-col"><span class="text-[9px] font-black text-slate-500 uppercase tracking-widest mb-1">Min Potential</span><span class="text-xl font-black text-emerald-500 font-mono">{ranges().minPotential}</span></div>
        <div class="flex flex-col border-l border-[#1e293b] pl-6"><span class="text-[9px] font-black text-slate-500 uppercase tracking-widest mb-1">Avg Potential</span><span class="text-xl font-black text-emerald-400 font-mono">{ranges().avgPotential}</span></div>
      </div>
      <div class="px-3 py-2 bg-amber-500/10 border-b border-amber-500/20">
        <p class="text-[10px] text-amber-300 leading-relaxed"><strong>Estimate only.</strong> The exact breeding formula is not public - these are expected ranges.</p>
      </div>
      <div class="flex-1 overflow-x-auto kit-scroll">
        <table class="w-full text-left border-collapse table-fixed min-w-[280px]">
          <thead><tr class="bg-[#1e293b]/40 text-[9px] font-black text-slate-400 uppercase tracking-widest border-b border-[#1e293b]">
            <th class="py-1.5 pl-4 w-[28%]">Stat</th><th class="py-1.5 w-[18%]">Field</th><th class="py-1.5 text-center w-[18%]">Min</th><th class="py-1.5 text-center text-white w-[18%]">Mean</th><th class="py-1.5 text-center w-[18%]">Max</th>
          </tr></thead>
          <tbody class="text-xs font-semibold">
            <For each={MOUNT_STATS}>{stat => { const d = ranges().stats[stat]; return (
              <>
                <tr><td class="py-1 pl-4 font-bold text-[11px] align-top" rowspan="2" style={{ color: STAT_INFO[stat]?.color }}>{stat}</td>
                  <td class="py-1 text-slate-400 font-bold text-[10px]">MAX</td><td class="py-1 text-center text-slate-300 font-mono text-[11px]">{d.max.min}</td><td class="py-1 text-center text-white font-mono text-[11px]">{d.max.mean}</td><td class="py-1 text-center text-slate-300 font-mono text-[11px]">{d.max.max}</td></tr>
                <tr class="border-b border-[#1e293b] bg-black/10"><td class="py-0.5 text-slate-500 font-bold text-[10px]">LIM</td><td class="py-0.5 text-center text-slate-400 font-mono text-[11px]">{d.lim.min}</td><td class="py-0.5 text-center text-slate-200 font-mono text-[11px]">{d.lim.mean}</td><td class="py-0.5 text-center text-slate-400 font-mono text-[11px]">{d.lim.max}</td></tr>
              </>
            ); }}</For>
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// MAIN
// ---------------------------------------------------------------------------
export default function Mounts(props: {
  primaryColor: string; currentPlayer: any; saveProfile: (u: any) => Promise<void>;
  activeTab?: MountTab; setActiveTab?: (t: MountTab) => void;
}) {
  const P = () => props.primaryColor || '#4f46e5';
  const [internalTab, setInternalTab] = createSignal<MountTab>('guide');
  const activeTab = () => props.activeTab || internalTab();
  const setActiveTab = (t: MountTab) => props.setActiveTab ? props.setActiveTab(t) : setInternalTab(t);
  const allSaved = createMemo(() => props.currentPlayer?.mounts || []);

  const captureBaseline = (stats: Record<string, MountStat>, levels: Record<string, number>) => {
    const limits: Record<string, number> = {}; const maxes: Record<string, number> = {};
    MOUNT_STATS.forEach(s => { limits[s] = stats[s]?.limit || 0; maxes[s] = stats[s]?.max || 0; });
    setFeedBaseline({ limits, maxes, levels: { ...levels } });
    setFedCounts({});
  };
  const loadIntoFeed = (m: any) => {
    const st = cloneStats(m.stats);
    setFeedName(m.name || ''); setFeedStats(st); setFeedSpecies((m.species || 'Horse') as MountSpecies);
    setFeedLoadedId(m.id); setKibbleFed({}); captureBaseline(st, matLevels());
  };
  const loadIntoP1 = (m: any) => { setP1Name(m.name || ''); setP1Stats(cloneStats(m.stats)); setP1Species((m.species || 'Horse') as MountSpecies); setP1LoadedId(m.id); };
  const loadIntoP2 = (m: any) => { setP2Name(m.name || ''); setP2Stats(cloneStats(m.stats)); setP2Species((m.species || 'Horse') as MountSpecies); setP2LoadedId(m.id); };
  const clearFeed = () => { const st = generateDefaultStats(); setFeedName(''); setFeedStats(st); setFeedLoadedId(null); setKibbleFed({}); captureBaseline(st, matLevels()); };
  const clearP1 = () => { setP1Name(''); setP1Stats(generateDefaultStats()); setP1LoadedId(null); };
  const clearP2 = () => { setP2Name(''); setP2Stats(generateDefaultStats()); setP2LoadedId(null); };
  const editFeedStats = (v: any) => { setFeedStats(v); setKibbleFed({}); captureBaseline(v, matLevels()); };

  // Guide picker: independent of Feeding/Breeding.
  const guideMount = createMemo(() => allSaved().find((m: any) => m.id === guideMountId()) || null);
  const guideStats = createMemo(() => guideMount() ? cloneStats(guideMount().stats) : null);
  const guideSpecies = createMemo(() => (guideMount()?.species || 'Horse') as string);

  const canBreedType = createMemo(() => p1Species() === p2Species());
  const p1Ready = createMemo(() => canBreed(p1Stats()));
  const p2Ready = createMemo(() => canBreed(p2Stats()));
  const limitGap = createMemo(() => Math.abs(averageLimit(p1Stats()) - averageLimit(p2Stats())));
  const p1Maxed = createMemo(() => limitHeadroom(p1Stats()) === 0);
  const p2Maxed = createMemo(() => limitHeadroom(p2Stats()) === 0);

  createEffect(on([p1Stats, p2Stats, p1Species, p2Species], () => setSimulatedOffspring(null), { defer: true }));
  const handleSimulate = () => {
    if (p1Species() !== p2Species()) return;
    const result: Record<string, any> = {}; let minPotential = 0, avgPotential = 0;
    const p1 = p1Stats(), p2 = p2Stats(), spec = p1Species();
    MOUNT_STATS.forEach(s => {
      const avgLim = ((p1[s]?.limit || 0) + (p2[s]?.limit || 0)) / 2;
      let bonus = 0;
      if (spec === 'Wyvern' && (s === 'Acceleration' || s === 'Altitude')) bonus = 10;
      if (spec === 'Adasaur' && (s === 'Speed' || s === 'Toughness')) bonus = 10;
      const limMean = Math.floor(avgLim) + 10 + bonus; const maxMean = limMean + 20;
      result[s] = { lim: { min: Math.max(0, limMean - 11), mean: limMean, max: limMean + 10 }, max: { min: Math.max(0, maxMean - 25), mean: maxMean, max: maxMean + 38 } };
      minPotential += result[s].max.min; avgPotential += maxMean;
    });
    setSimulatedOffspring({ stats: result, minPotential, avgPotential });
  };

  const feedHighest = createMemo(() => highestTraitLevel(feedStats()));
  const matCap = createMemo(() => Math.min(115, maxFeedableMaterialLevel(feedStats())));
  const feedAvgLimit = createMemo(() => averageLimit(feedStats()));
  const feedMinutesPerItem = createMemo(() => feedingMinutes(feedStats()));
  const feedBreedReady = createMemo(() => canBreed(feedStats()));
  const feedLimitRoom = createMemo(() => limitHeadroom(feedStats()));
  const feedLevelRoom = createMemo(() => levelHeadroom(feedStats()));

  createEffect(() => {
    const cap = matCap();
    setMatLevels(prev => {
      const next = { ...prev }; let changed = false;
      MAT_CATEGORIES.forEach(c => { const cl = Math.max(1, Math.min(next[c] || 1, cap)); if (cl !== next[c]) { next[c] = cl; changed = true; } });
      if (changed) captureBaseline(feedStats(), next);
      return changed ? next : prev;
    });
  });
  createEffect(() => { if (!feedBaseline()) captureBaseline(feedStats(), matLevels()); });

  const plan = createMemo(() => {
    const base = feedBaseline(); const limits: Record<string, number> = {}; const maxes: Record<string, number> = {};
    MOUNT_STATS.forEach(s => { limits[s] = base ? base.limits[s] : (feedStats()[s]?.limit || 0); maxes[s] = base ? base.maxes[s] : (feedStats()[s]?.max || 0); });
    return planFeeding(limits, maxes, base ? base.levels : matLevels());
  });
  const dietPlan = createMemo(() => MAT_CATEGORIES.map(category => {
    const planned = plan().counts[category] || 0; const fed = fedCounts()[category] || 0;
    return { category, planned, fed, count: Math.max(0, planned - fed) };
  }));
  const totalFeedings = createMemo(() => dietPlan().reduce((a, p) => a + p.count, 0));
  const totalPlanned = createMemo(() => dietPlan().reduce((a, p) => a + p.planned, 0));
  const totalFed = createMemo(() => dietPlan().reduce((a, p) => a + p.fed, 0));
  const remainingMinutes = createMemo(() => {
    const p = plan(); const skip: Record<string, number> = { ...fedCounts() };
    const levels = feedBaseline()?.levels || matLevels();
    const limits: Record<string, number> = {}; const maxes: Record<string, number> = {};
    MOUNT_STATS.forEach(s => { limits[s] = feedStats()[s]?.limit || 0; maxes[s] = feedStats()[s]?.max || 0; });
    let minutes = 0;
    for (const cat of p.order) {
      if ((skip[cat] || 0) > 0) { skip[cat] = (skip[cat] || 0) - 1; continue; }
      const avg = MOUNT_STATS.reduce((a, s) => a + limits[s], 0) / 8;
      minutes += feedingMinutes({ Speed: { level: 0, limit: avg, max: 0 } } as any);
      const gains = getMaterialStats(cat, levels[cat] || 1);
      for (const [stat, val] of Object.entries(gains)) limits[stat] = Math.min(maxes[stat] || 0, limits[stat] + val);
    }
    return minutes;
  });
  const simulatedStats = createMemo(() => {
    const current = JSON.parse(JSON.stringify(feedStats()));
    const levels = feedBaseline()?.levels || matLevels();
    dietPlan().forEach(p => {
      if (p.count > 0) { const gains = getMaterialStats(p.category, levels[p.category] || 1);
        for (const [stat, val] of Object.entries(gains)) if (current[stat]) current[stat].limit = Math.min(current[stat].max, current[stat].limit + val * p.count); }
    });
    return current;
  });
  const selectMatLevel = (cat: string, level: number) => { const next = { ...matLevels(), [cat]: level }; setMatLevels(next); captureBaseline(feedStats(), next); };
  const handleFeed = (category: string) => {
    const levels = feedBaseline()?.levels || matLevels();
    const level = Math.min(levels[category] || 1, matCap());
    const gains = getMaterialStats(category, level);
    setFeedStats(prev => { const next = JSON.parse(JSON.stringify(prev));
      for (const [stat, val] of Object.entries(gains)) if (next[stat]) next[stat].limit = Math.min(next[stat].max, next[stat].limit + val);
      return next; });
    setFedCounts(c => ({ ...c, [category]: (c[category] || 0) + 1 }));
  };
  const handleKibble = (k: KibbleDef) => {
    if (!kibbleUnlocked(feedStats(), k)) return;
    const next = applyKibble(feedStats(), k);
    setFeedStats(next);
    setKibbleFed(c => ({ ...c, [k.id]: (c[k.id] || 0) + 1 }));
    captureBaseline(next, matLevels());
    showToast(`${k.short} fed - average limit is now ${averageLimit(next).toFixed(2)}.`, 'success');
  };

  // ---- save / delete / rename ----
  const [isSaveModalOpen, setIsSaveModalOpen] = createSignal(false);
  const [saveMode, setSaveMode] = createSignal<'new' | 'feeding_update' | 'offspring'>('new');
  const [saveTargetStats, setSaveTargetStats] = createSignal<any>(null);
  const [saveTargetSpecies, setSaveTargetSpecies] = createSignal<MountSpecies>('Horse');
  const [saveNameProxy, setSaveNameProxy] = createSignal('');
  const [isAlertModalOpen, setIsAlertModalOpen] = createSignal(false);
  const [alertMessage, setAlertMessage] = createSignal('');
  const handleOpenSave = (stats: any, species: MountSpecies, name: string, source: 'feeding' | 'p1' | 'p2' | 'offspring') => {
    if (!name.trim()) { setAlertMessage('Please enter a name for this mount before saving!'); setIsAlertModalOpen(true); return; }
    setSaveTargetStats(stats); setSaveTargetSpecies(species); setSaveNameProxy(name);
    if (source === 'feeding' && feedLoadedId()) setSaveMode('feeding_update');
    else if (source === 'offspring' && (p1LoadedId() || p2LoadedId())) setSaveMode('offspring');
    else setSaveMode('new');
    setIsSaveModalOpen(true);
  };
  const executeSave = async (action: 'new' | 'update' | 'consume' | 'keep') => {
    if (!saveNameProxy().trim() || !saveTargetStats()) return;
    try {
      let newMounts = [...(props.currentPlayer?.mounts || [])];
      if (action === 'update' && feedLoadedId()) {
        newMounts = newMounts.map(m => m.id === feedLoadedId() ? { ...m, name: saveNameProxy().trim(), species: saveTargetSpecies(), stats: JSON.parse(JSON.stringify(saveTargetStats())) } : m);
      } else {
        const newMount = { id: 'mount_' + Date.now(), name: saveNameProxy().trim(), species: saveTargetSpecies(), stats: JSON.parse(JSON.stringify(saveTargetStats())), createdAt: new Date().toISOString() };
        if (action === 'consume') { newMounts = newMounts.filter(m => m.id !== p1LoadedId() && m.id !== p2LoadedId()); clearP1(); clearP2(); setSimulatedOffspring(null); setOffspringName(''); }
        newMounts.push(newMount);
        if (saveMode() === 'feeding_update' && action === 'new') setFeedLoadedId(newMount.id);
      }
      await props.saveProfile({ mounts: newMounts });
      showToast('Mount saved to your profile.', 'success');
    } finally { setIsSaveModalOpen(false); }
  };
  const [isDeleteModalOpen, setIsDeleteModalOpen] = createSignal(false);
  const [deleteTargetId, setDeleteTargetId] = createSignal<string | null>(null);
  const promptDeleteMount = (id: string) => { setDeleteTargetId(id); setIsDeleteModalOpen(true); };
  const executeDeleteMount = async () => {
    const id = deleteTargetId(); if (!id) return;
    try {
      await props.saveProfile({ mounts: (props.currentPlayer?.mounts || []).filter((m: any) => m.id !== id) });
      if (feedLoadedId() === id) setFeedLoadedId(null);
      if (p1LoadedId() === id) setP1LoadedId(null);
      if (p2LoadedId() === id) setP2LoadedId(null);
      if (guideMountId() === id) setGuideMountId(null);
    } finally { setIsDeleteModalOpen(false); setDeleteTargetId(null); }
  };
  const [editModalOpen, setEditModalOpen] = createSignal(false);
  const [editTarget, setEditTarget] = createSignal<any>(null);
  const [editName, setEditName] = createSignal('');
  const openEdit = (m: any) => { setEditTarget(m); setEditName(m.name); setEditModalOpen(true); };
  const saveEdit = async () => {
    if (!editTarget() || !editName().trim()) return;
    try { await props.saveProfile({ mounts: (props.currentPlayer?.mounts || []).map((m: any) => m.id === editTarget().id ? { ...m, name: editName().trim() } : m) }); }
    finally { setEditModalOpen(false); }
  };
  const filteredMounts = createMemo(() => allSaved().filter((m: any) => m.species === savedTabSpecies() || (!m.species && savedTabSpecies() === 'Horse')));

  const TABS: { id: MountTab; label: string; icon: any }[] = [
    { id: 'guide', label: 'Guide', icon: <BookOpen size={14} /> },
    { id: 'feeding', label: 'Feeding', icon: <Utensils size={14} /> },
    { id: 'breeding', label: 'Breeding', icon: <Dna size={14} /> },
    { id: 'saved', label: 'Saved', icon: <Bookmark size={14} /> }
  ];
  const modalBtn = 'px-4 py-2 text-xs font-bold bg-[#111827] border border-[#334155] rounded-lg hover:bg-[#1e293b] text-white transition-colors';

  return (
    <div class="w-full flex flex-col gap-5 pb-14 font-sans">
      <KitStyles />

      {/* MODALS */}
      <Show when={isAlertModalOpen()}>
        <div class="fixed inset-0 z-[300] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4" onClick={() => setIsAlertModalOpen(false)}>
          <div class="bg-[#0f172a] border border-amber-500/40 rounded-2xl p-6 shadow-2xl flex flex-col gap-4 w-full max-w-sm" onClick={e => e.stopPropagation()}>
            <h3 class="text-white font-black tracking-widest uppercase text-sm flex items-center gap-2"><AlertTriangle size={17} class="text-amber-400" /> Notice</h3>
            <p class="text-sm text-slate-300">{alertMessage()}</p>
            <div class="flex justify-end pt-3 border-t border-[#1e293b]"><button class={modalBtn} onClick={() => setIsAlertModalOpen(false)}>OK</button></div>
          </div>
        </div>
      </Show>
      <Show when={isDeleteModalOpen()}>
        <div class="fixed inset-0 z-[200] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4" onClick={() => setIsDeleteModalOpen(false)}>
          <div class="bg-[#0f172a] border border-rose-500/40 rounded-2xl p-6 shadow-2xl flex flex-col gap-4 w-full max-w-sm" onClick={e => e.stopPropagation()}>
            <h3 class="text-white font-black tracking-widest uppercase text-sm flex items-center gap-2"><Trash2 size={17} class="text-rose-400" /> Delete Mount</h3>
            <p class="text-sm text-slate-300">Permanently delete this saved mount? This cannot be undone.</p>
            <div class="flex justify-end gap-2 pt-3 border-t border-[#1e293b]">
              <button class={modalBtn} onClick={() => setIsDeleteModalOpen(false)}>Cancel</button>
              <button class="px-4 py-2 text-xs font-bold rounded-lg bg-rose-600/20 text-rose-300 border border-rose-500/50 hover:bg-rose-600/40" onClick={executeDeleteMount}>Delete</button>
            </div>
          </div>
        </div>
      </Show>
      <Show when={editModalOpen()}>
        <div class="fixed inset-0 z-[200] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4" onClick={() => setEditModalOpen(false)}>
          <div class="bg-[#0f172a] border border-[#334155] rounded-2xl p-6 shadow-2xl flex flex-col gap-4 w-full max-w-sm" onClick={e => e.stopPropagation()}>
            <h3 class="text-white font-black tracking-widest uppercase text-sm">Edit Mount Name</h3>
            <input type="text" value={editName()} onInput={e => setEditName(e.currentTarget.value)} class="w-full bg-[#020617] border border-[#334155] text-white rounded-lg px-3 py-2 outline-none focus:border-slate-500 font-bold" autofocus />
            <div class="flex justify-end gap-2 pt-3 border-t border-[#1e293b]">
              <button class={modalBtn} onClick={() => setEditModalOpen(false)}>Cancel</button>
              <button class="px-4 py-2 text-xs font-bold rounded-lg bg-blue-600/20 text-blue-300 border border-blue-500/50 hover:bg-blue-600/40" onClick={saveEdit}>Save</button>
            </div>
          </div>
        </div>
      </Show>
      <Show when={isSaveModalOpen()}>
        <div class="fixed inset-0 z-[200] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4" onClick={() => setIsSaveModalOpen(false)}>
          <div class="bg-[#0f172a] border border-[#334155] rounded-2xl p-6 shadow-2xl flex flex-col gap-4 w-full max-w-sm" onClick={e => e.stopPropagation()}>
            <h3 class="text-white font-black tracking-widest uppercase text-sm">{saveMode() === 'offspring' ? 'Save Offspring' : saveMode() === 'feeding_update' ? 'Update Mount' : 'Confirm Save'}</h3>
            <Show when={saveMode() === 'offspring'}>
              <p class="text-sm text-slate-300">Saving <strong class="text-emerald-400">{saveNameProxy()}</strong> usually consumes its parents in-game. Remove them from your saved mounts?</p>
              <div class="flex flex-col gap-2 pt-3 border-t border-[#1e293b]">
                <button class="px-4 py-2 text-xs font-bold rounded-lg bg-emerald-600/20 text-emerald-300 border border-emerald-500/50 hover:bg-emerald-600/40" onClick={() => executeSave('consume')}>Save & Consume Parents</button>
                <button class="px-4 py-2 text-xs font-bold rounded-lg bg-blue-600/20 text-blue-300 border border-blue-500/50 hover:bg-blue-600/40" onClick={() => executeSave('keep')}>Save & Keep Parents</button>
                <button class={modalBtn} onClick={() => setIsSaveModalOpen(false)}>Cancel</button>
              </div>
            </Show>
            <Show when={saveMode() === 'feeding_update'}>
              <p class="text-sm text-slate-300">Update the existing mount, or save as a new one?</p>
              <div class="flex flex-col gap-2 pt-3 border-t border-[#1e293b]">
                <button class="px-4 py-2 text-xs font-bold rounded-lg bg-emerald-600/20 text-emerald-300 border border-emerald-500/50 hover:bg-emerald-600/40" onClick={() => executeSave('update')}>Update Existing</button>
                <button class="px-4 py-2 text-xs font-bold rounded-lg bg-blue-600/20 text-blue-300 border border-blue-500/50 hover:bg-blue-600/40" onClick={() => executeSave('new')}>Save as New</button>
                <button class={modalBtn} onClick={() => setIsSaveModalOpen(false)}>Cancel</button>
              </div>
            </Show>
            <Show when={saveMode() === 'new'}>
              <p class="text-sm text-slate-300">Save <strong class="text-emerald-400">{saveNameProxy()}</strong> to your profile?</p>
              <div class="flex justify-end gap-2 pt-3 border-t border-[#1e293b]">
                <button class={modalBtn} onClick={() => setIsSaveModalOpen(false)}>Cancel</button>
                <button class="px-4 py-2 text-xs font-bold rounded-lg bg-emerald-600/20 text-emerald-300 border border-emerald-500/50 hover:bg-emerald-600/40" onClick={() => executeSave('new')}>Save</button>
              </div>
            </Show>
          </div>
        </div>
      </Show>

      {/* HERO + TABS */}
      <Hero img="/wynncraft/Items/Etc/Horse.png" title="Mount Calculator"
        sub="Learn, feed, breed and organize your mounts - updated for the Fruma kibble." accent={P()}
        right={<div class="flex flex-wrap gap-1.5"><For each={TABS}>{t => <TabPill active={activeTab() === t.id} onClick={() => setActiveTab(t.id)} accent={P()} icon={t.icon}>{t.label}</TabPill>}</For></div>} />

      {/* GUIDE */}
      <Show when={activeTab() === 'guide'}>
        <MountGuide primaryColor={P()} stats={guideStats()} species={guideSpecies()}
          savedMounts={allSaved()} selectedId={guideMountId()} onSelect={setGuideMountId}
          onGoFeeding={() => setActiveTab('feeding')} onGoBreeding={() => setActiveTab('breeding')} />
      </Show>

      {/* FEEDING */}
      <Show when={activeTab() === 'feeding'}>
        <div class="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
          <div class="xl:col-span-5 flex flex-col gap-5">
            <MountStatBlock title="Target Mount" name={feedName()} setName={setFeedName}
              species={feedSpecies()} setSpecies={setFeedSpecies} speciesLocked={!!feedLoadedId()}
              stats={feedStats()} setStats={editFeedStats} simulated={simulatedStats()} primaryColor={P()}
              onSave={() => handleOpenSave(feedStats(), feedSpecies(), feedName(), 'feeding')}
              savedMounts={allSaved()} loadedId={feedLoadedId()} onLoad={loadIntoFeed} onClear={clearFeed} />
            <Panel title="What the game allows right now" icon={<Zap size={15} />} accent="#fbbf24"
              right={<button onClick={() => setActiveTab('guide')} class="text-[10px] font-bold text-slate-400 hover:text-white flex items-center gap-1">Guide <ArrowRight size={11} /></button>}>
              <InfoRow label="Highest trait" value={feedHighest()} color="#55ffff" />
              <InfoRow label="Can eat materials up to" value={`Lv. ${matCap()}`} color="#ffaa00" />
              <InfoRow label="Time per material" value={formatDuration(feedMinutesPerItem())} />
              <InfoRow label="Average limit (breeding needs 20)" value={feedAvgLimit().toFixed(2)} color={feedBreedReady() ? '#55ff55' : '#ff5555'} />
              <InfoRow label="Free levels from riding" value={feedLevelRoom()} color={feedLevelRoom() > 0 ? '#55ff55' : '#64748b'} />
              <InfoRow label="Limit points left to feed" value={feedLimitRoom()} color={feedLimitRoom() > 0 ? '#ffaa00' : '#64748b'} />
              <div class={`rounded-lg p-2.5 border text-[11px] leading-relaxed ${feedBreedReady() ? 'bg-fuchsia-500/10 border-fuchsia-500/30 text-fuchsia-200' : 'bg-[#020617] border-[#1e293b] text-slate-400'}`}>
                <Show when={feedBreedReady()} fallback={<span>Breeding locked - a <strong class="text-white">true</strong> average limit of 20 is required (19.5 does not count).</span>}>
                  <span><strong>Breeding unlocked.</strong> {feedLimitRoom() === 0 ? 'Every limit is at Max - ideal breeding stock.' : `Max the remaining ${feedLimitRoom()} limit points first.`}</span>
                </Show>
              </div>
            </Panel>
          </div>

          <div class="xl:col-span-7 flex flex-col gap-5">
            <Panel title="Recommended Diet Plan" icon={<Utensils size={15} />} accent="#34d399"
              note="Shows the most ideal feeding plan"
              right={<button onClick={() => setActiveTab('guide')} class="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#334155] bg-[#020617] text-[10px] font-bold text-slate-300 hover:text-white"><BookOpen size={12} /> Guide</button>}>
              <div class="flex flex-wrap gap-2">
                <Chip hue="#94a3b8"><Timer size={10} class="inline mr-1" />{formatDuration(feedMinutesPerItem())} each</Chip>
                <Chip hue="#34d399">{totalFeedings()} feedings left</Chip>
                <Show when={totalFed() > 0}><Chip hue="#22d3ee">fed {totalFed()} / {totalPlanned()}</Chip></Show>
                <Show when={plan().wasted > 0}><Chip hue="#fb7185">{plan().wasted} pts unavoidable waste</Chip></Show>
              </div>
              <Show when={totalFeedings() > 0} fallback={
                <div class="rounded-lg border border-emerald-500/30 bg-emerald-500/8 p-4 text-center">
                  <CheckCircle size={22} class="text-emerald-400 mx-auto mb-2" />
                  <p class="text-sm font-bold text-emerald-300">{totalFed() > 0 ? 'Plan complete - every limit is at Max.' : 'Every limit is already at Max.'}</p>
                  <p class="text-[11px] text-slate-400 mt-1">Ride to fill levels, then breed - or use a Golden Blend to raise Max.</p>
                </div>
              }>
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <For each={dietPlan()}>{p => {
                    const cat = p.category; const count = p.count;
                    const matObj = () => getBestMaterialObj(cat, matLevels()[cat] || 1);
                    const allMats = () => getMountMaterials(matCap()).filter(m => m.category === cat);
                    return (
                      <div class={`rounded-xl border p-3 flex items-center justify-between gap-2 transition-all ${count > 0 ? 'border-emerald-500/30 bg-emerald-500/5' : 'border-[#1e293b] bg-[#020617] opacity-50'}`}>
                        <div class="flex flex-col min-w-0">
                          <span class="font-bold text-slate-200 text-[15px] leading-tight flex items-center gap-2">{cat}
                            <span class={count > 0 ? 'text-emerald-400 font-black text-sm' : 'text-slate-600 font-black text-sm'}>×{count}</span>
                            <Show when={p.fed > 0}><span class="text-[9px] font-bold text-cyan-400 font-mono">✓{p.fed}</span></Show>
                          </span>
                          <span class="text-[9px] font-mono text-slate-500 truncate">{MATERIAL_GROUPS[cat].join(' › ')}</span>
                          <select class="mt-1 bg-transparent text-slate-400 font-semibold border-b border-slate-600 outline-none text-xs focus:border-emerald-400 max-w-full w-[160px] truncate cursor-pointer"
                            value={matObj()?.name || ''} onChange={e => { const sel = allMats().find(m => m.name === e.currentTarget.value); if (sel) selectMatLevel(cat, sel.level); }}>
                            <For each={allMats()}>{m => <option value={m.name} class="bg-[#0f172a]">{m.name} (Lv. {m.level})</option>}</For>
                          </select>
                        </div>
                        <button class={`shrink-0 px-4 py-2 rounded-lg font-bold text-xs transition-colors ${count > 0 ? 'bg-emerald-600/20 text-emerald-300 border border-emerald-500/50 hover:bg-emerald-600/40' : 'bg-[#111827] text-slate-600 border border-[#1e293b] cursor-not-allowed'}`}
                          disabled={count === 0} onClick={() => handleFeed(cat)}>Feed</button>
                      </div>
                    );
                  }}</For>
                </div>
              </Show>
              <p class="text-[10px] text-slate-500 leading-relaxed">Material level is capped by your <strong class="text-slate-400">single highest trait</strong> (Lv. {matCap()}), not your average. Star tier makes no difference.</p>
            </Panel>

            {/* KIBBLE - live room-after-feed number changes on EVERY click */}
            <Panel title="Kibble & Special Foods" icon={<Sparkles size={15} />} accent="#ffdf71"
              note="Click Feed to simulate one. The room-left number drops on every feed."
              right={<button onClick={() => setActiveTab('guide')} class="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#334155] bg-[#020617] text-[10px] font-bold text-slate-300 hover:text-white"><BookOpen size={12} /> When to use what</button>}>
              <div class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
                <For each={KIBBLES}>{k => {
                  const unlocked = () => kibbleUnlocked(feedStats(), k);
                  const gain = () => kibblePreview(feedStats(), k);
                  const fed = () => kibbleFed()[k.id] || 0;
                  const after = () => applyKibble(feedStats(), k);
                  const avgNow = () => averageLimit(feedStats());
                  const avgAfter = () => averageLimit(after());
                  const roomNow = () => limitHeadroom(feedStats());
                  const roomAfter = () => limitHeadroom(after());
                  const useful = () => gain().limit > 0 || gain().level > 0 || gain().max > 0 || k.energy > 0;
                  return (
                    <div class="rounded-xl border p-3 flex flex-col gap-2" style={{ 'border-color': unlocked() ? `${k.color}55` : '#1e293b', background: unlocked() ? `linear-gradient(150deg, ${k.color}0d, rgba(6,10,22,.9))` : 'rgba(6,10,22,.9)' }}>
                      <div class="flex items-start justify-between gap-2">
                        <span class="text-[13px] font-bold leading-tight" style={{ color: unlocked() ? k.color : '#64748b' }}>{k.name}</span>
                        <Chip hue={k.color}>{k.rarity}</Chip>
                      </div>
                      <div class="flex flex-wrap gap-1.5 text-[10px] font-mono">
                        <span class="px-1.5 py-0.5 rounded bg-black/40 border border-[#334155] text-slate-300 flex items-center gap-1"><Timer size={10} /> {k.timeLabel}</span>
                        <Show when={k.reqLevel > 0}><span class={`px-1.5 py-0.5 rounded bg-black/40 border border-[#334155] ${unlocked() ? 'text-emerald-400' : 'text-rose-400'}`}>Trait {k.reqLevel}+</span></Show>
                        <Show when={k.energy > 0}><span class="px-1.5 py-0.5 rounded bg-black/40 border border-[#334155] text-emerald-400 flex items-center gap-1"><Battery size={10} /> +{k.energy}</span></Show>
                        <Show when={fed() > 0}><span class="px-1.5 py-0.5 rounded bg-cyan-500/15 border border-cyan-500/40 text-cyan-300 font-black">×{fed()} fed</span></Show>
                      </div>
                      <div class="flex flex-col gap-0.5 text-[11px] font-bold">
                        <Show when={k.limitAll > 0}><span class="text-[#55ff55]">+{k.limitAll} Limit to all 8 → {roomAfter()} room left after feed</span></Show>
                        <Show when={k.levelAll > 0}><span class="text-[#55ffff]">+{k.levelAll} Level to all 8 → {gain().level} usable now</span></Show>
                        <Show when={k.maxAll > 0}><span class="text-[#ffdf71]">+{k.maxAll} MAX to all 8 → +{gain().max} Potential</span></Show>
                        <Show when={k.limitAll === 0 && k.levelAll === 0 && k.maxAll === 0}><span class="text-slate-400">Energy only - no stat change</span></Show>
                      </div>
                      <Show when={k.limitAll > 0 || k.levelAll > 0 || k.maxAll > 0}>
                        <div class="rounded-lg bg-black/30 border border-[#1e293b] px-2 py-1.5 flex flex-col gap-0.5 text-[10px] font-mono">
                          <span class="text-slate-400">Avg limit <span class="text-white font-bold">{avgNow().toFixed(1)}</span> → <span class="text-emerald-400 font-bold">{avgAfter().toFixed(1)}</span></span>
                          <Show when={k.limitAll > 0}><span class="text-slate-500">Room left <span class="text-amber-300 font-bold">{roomNow()}</span> → <span class="text-amber-300 font-bold">{roomAfter()}</span></span></Show>
                        </div>
                      </Show>
                      <p class="text-[10px] text-slate-500 leading-snug flex-1">{k.use}</p>
                      <Show when={!unlocked()}><span class="text-[10px] font-bold text-rose-400 uppercase tracking-widest">Locked · needs trait {k.reqLevel}+</span></Show>
                      <Show when={unlocked() && !useful()}><span class="text-[10px] font-bold text-amber-400 uppercase tracking-widest">No room - would be wasted</span></Show>
                      <button class={`w-full py-2 rounded-lg font-bold text-xs transition-colors border ${unlocked() && useful() ? 'bg-emerald-600/20 text-emerald-300 border-emerald-500/50 hover:bg-emerald-600/40' : 'bg-[#111827] text-slate-600 border-[#1e293b] cursor-not-allowed'}`}
                        disabled={!unlocked() || !useful()} onClick={() => handleKibble(k)}>Feed {k.short}</button>
                    </div>
                  );
                }}</For>
              </div>
              <div class="rounded-lg border border-rose-500/30 bg-rose-500/8 p-3 flex items-start gap-2.5">
                <AlertTriangle size={15} class="text-rose-400 shrink-0 mt-0.5" />
                <p class="text-[11px] text-rose-200 leading-relaxed"><strong>Golden Blend is the only way to raise Max beside Breeding.</strong> Offspring ignore their parents' Max, so never spend one on a mount you plan to breed away. The "room left after feed" number drops on every feed until it hits 0.</p>
              </div>
            </Panel>
          </div>
        </div>
      </Show>

      {/* BREEDING */}
      <Show when={activeTab() === 'breeding'}>
        <div class="flex flex-col gap-5">
          <Panel title="Breeding Simulator" icon={<Calculator size={15} />} accent="#fbbf24"
            note="Load or type both parents, then Simulate. Offspring quality comes from their LIMITS - Max is ignored."
            right={<button onClick={() => setActiveTab('guide')} class="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#334155] bg-[#020617] text-[10px] font-bold text-slate-300 hover:text-white"><BookOpen size={12} /> Rules</button>}>
            <Show when={!canBreedType()}><div class="rounded-lg border border-rose-500/30 bg-rose-500/8 p-3 flex items-center gap-2 text-rose-300 font-bold text-[12px]"><ShieldAlert size={16} /> You cannot cross-breed different species!</div></Show>
            <Show when={canBreedType() && (!p1Ready() || !p2Ready())}>
              <div class="rounded-lg border border-amber-500/30 bg-amber-500/8 p-3 flex items-start gap-2.5"><AlertTriangle size={15} class="text-amber-400 shrink-0 mt-0.5" />
                <p class="text-[12px] text-amber-200 leading-relaxed">{!p1Ready() ? 'Parent 1' : 'Parent 2'} is below a true average limit of 20 (currently {(!p1Ready() ? averageLimit(p1Stats()) : averageLimit(p2Stats())).toFixed(2)}). You can still simulate to preview.</p></div>
            </Show>
            <Show when={canBreedType() && p1Ready() && p2Ready() && (!p1Maxed() || !p2Maxed())}>
              <div class="rounded-lg border border-amber-500/30 bg-amber-500/8 p-3 flex items-start gap-2.5"><TrendingUp size={15} class="text-amber-400 shrink-0 mt-0.5" />
                <p class="text-[12px] text-amber-200 leading-relaxed">{!p1Maxed() ? 'Parent 1' : 'Parent 2'} still has limit headroom. Feed to Max first - every skipped point is Potential the offspring never gets.</p></div>
            </Show>
            <Show when={canBreedType() && p1Ready() && p2Ready() && limitGap() >= 3}>
              <div class="rounded-lg border border-rose-500/30 bg-rose-500/8 p-3 flex items-start gap-2.5"><ShieldAlert size={15} class="text-rose-400 shrink-0 mt-0.5" />
                <p class="text-[12px] text-rose-200 leading-relaxed">Average limits differ by <strong>{limitGap().toFixed(2)}</strong>. A big gap can produce a baby worse than your better parent - and both are consumed.</p></div>
            </Show>
          </Panel>
          <div class="grid grid-cols-1 xl:grid-cols-3 gap-5 items-start">
            <MountStatBlock title="Parent 1" name={p1Name()} setName={setP1Name} species={p1Species()} setSpecies={setP1Species} speciesLocked={!!p1LoadedId()}
              stats={p1Stats()} setStats={setP1Stats} primaryColor={P()} onSave={() => handleOpenSave(p1Stats(), p1Species(), p1Name(), 'p1')}
              savedMounts={allSaved()} loadedId={p1LoadedId()} onLoad={loadIntoP1} onClear={clearP1} />
            <MountStatBlock title="Parent 2" name={p2Name()} setName={setP2Name} species={p2Species()} setSpecies={setP2Species} speciesLocked={!!p2LoadedId()}
              stats={p2Stats()} setStats={setP2Stats} primaryColor={P()} onSave={() => handleOpenSave(p2Stats(), p2Species(), p2Name(), 'p2')}
              savedMounts={allSaved()} loadedId={p2LoadedId()} onLoad={loadIntoP2} onClear={clearP2} />
            <div class="flex flex-col gap-4">
              <button class="w-full py-4 rounded-xl font-black text-sm uppercase tracking-widest transition-all shadow-lg flex items-center justify-center gap-3"
                classList={{ 'text-white hover:brightness-125': canBreedType(), 'bg-[#111827] text-slate-600 border border-[#1e293b] cursor-not-allowed': !canBreedType() }}
                style={canBreedType() ? { background: 'linear-gradient(100deg,#34d399,#22d3ee)', color: '#06101f' } : {}}
                disabled={!canBreedType()} onClick={handleSimulate}><Dna size={20} /> Simulate Breeding</button>
              <Show when={simulatedOffspring()} fallback={
                <div class="border-2 border-dashed border-[#1e293b] rounded-xl flex flex-col items-center justify-center text-slate-500 p-8 text-center bg-[#020617] min-h-[300px]">
                  <Calculator size={44} class="mb-4 opacity-50" />
                  <p class="font-bold uppercase tracking-widest mb-2 text-[12px]">Awaiting Simulation</p>
                  <p class="text-xs">Load or enter both parents, then click Simulate Breeding.</p>
                </div>
              }>
                <PredictedOffspring name={offspringName()} setName={setOffspringName} species={p1Species()} simulatedData={simulatedOffspring()}
                  onSave={canBreedType() ? () => {
                    const sim = simulatedOffspring(); if (!sim) return;
                    const mean: Record<string, MountStat> = {};
                    MOUNT_STATS.forEach(s => { mean[s] = { level: Math.max(p1Stats()[s]?.level || 1, p2Stats()[s]?.level || 1), limit: sim.stats[s].lim.mean, max: sim.stats[s].max.mean }; });
                    handleOpenSave(mean, p1Species(), offspringName(), 'offspring');
                  } : undefined} />
              </Show>
            </div>
          </div>
        </div>
      </Show>

      {/* SAVED */}
      <Show when={activeTab() === 'saved'}>
        <div class="flex flex-col gap-5">
          <div class="flex flex-wrap gap-1.5 justify-center">
            <For each={['Horse', 'Wyvern', 'Adasaur'] as MountSpecies[]}>{s => (
              <TabPill active={savedTabSpecies() === s} onClick={() => setSavedTabSpecies(s)} accent={P()}
                icon={<img src={getMountIcon(s)} class="w-4 h-4 object-contain" style={{ 'image-rendering': 'pixelated' }} />}>
                {s === 'Horse' ? 'Horses' : s === 'Wyvern' ? 'Wyverns' : 'Adasaurs'}
              </TabPill>
            )}</For>
          </div>
          <Show when={filteredMounts().length > 0} fallback={
            <EmptyState accent={P()} icon={<Bookmark size={30} />} title={`No ${savedTabSpecies()}s found`} sub="Save one from the Breeding or Feeding tabs." />
          }>
            <div class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
              <For each={filteredMounts()}>{(mount: any) => {
                const st = mount.stats || {}; const ready = canBreed(st); const room = limitHeadroom(st);
                return (
                  <div class="rounded-2xl border border-[#1e293b] p-4 flex flex-col gap-3 kit-card" style={{ background: 'linear-gradient(160deg, rgba(15,23,42,.8), rgba(6,10,22,.95))' }}>
                    <div class="flex justify-between items-start border-b border-[#1e293b] pb-3">
                      <div class="flex flex-col min-w-0">
                        <h3 class="text-[15px] font-bold text-white truncate flex items-center gap-2">{mount.name}
                          <button onClick={() => openEdit(mount)} class="text-slate-500 hover:text-white" title="Rename"><Edit size={13} /></button></h3>
                        <span class="text-[10px] text-slate-500 font-semibold uppercase tracking-widest mt-0.5 flex items-center gap-2">
                          <span class="text-emerald-400 flex items-center gap-1.5"><img src={getMountIcon(mount.species)} class="w-3 h-3 object-contain" style={{ 'image-rendering': 'pixelated' }} /> {mount.species || 'Horse'}</span>
                          <span class="text-amber-400 border-l border-[#1e293b] pl-2">Avg Lv. {averageLevel(st).toFixed(1)}</span>
                        </span>
                      </div>
                      <button onClick={() => promptDeleteMount(mount.id)} class="text-rose-400 hover:text-white bg-rose-500/10 hover:bg-rose-500 p-2 rounded-lg border border-rose-500/30 shrink-0" title="Delete"><Trash2 size={15} /></button>
                    </div>
                    <div class="flex flex-col gap-1.5">
                      <InfoRow label="Total Potential" value={totalPotential(st)} color="#ffaa00" />
                      <InfoRow label="Average Limit" value={averageLimit(st).toFixed(2)} />
                      <InfoRow label="Highest Trait" value={highestTraitLevel(st)} color="#55ffff" />
                    </div>
                    <div class="flex flex-wrap gap-1.5">
                      <Chip hue={ready ? '#f0abfc' : '#64748b'}>{ready ? 'Breed ready' : 'Not breedable'}</Chip>
                      <Chip hue={room === 0 ? '#34d399' : '#fbbf24'}>{room === 0 ? 'Limits maxed' : `${room} limit pts left`}</Chip>
                      <Chip hue="#94a3b8"><Timer size={9} class="inline mr-1" />{formatDuration(feedingMinutes(st))}/feed</Chip>
                    </div>
                    <div class="mt-auto pt-2 grid grid-cols-3 gap-2">
                      <button onClick={() => { loadIntoP1(mount); setActiveTab('breeding'); }} class="bg-[#020617] text-slate-300 text-xs font-bold py-2 rounded-lg border border-[#334155] hover:bg-indigo-500/20 hover:text-indigo-300 hover:border-indigo-500/50 transition-colors">Load P1</button>
                      <button onClick={() => { loadIntoP2(mount); setActiveTab('breeding'); }} class="bg-[#020617] text-slate-300 text-xs font-bold py-2 rounded-lg border border-[#334155] hover:bg-indigo-500/20 hover:text-indigo-300 hover:border-indigo-500/50 transition-colors">Load P2</button>
                      <button onClick={() => { loadIntoFeed(mount); setActiveTab('feeding'); }} class="bg-[#020617] text-slate-300 text-xs font-bold py-2 rounded-lg border border-[#334155] hover:bg-emerald-500/20 hover:text-emerald-300 hover:border-emerald-500/50 transition-colors">Feed</button>
                    </div>
                  </div>
                );
              }}</For>
            </div>
          </Show>
        </div>
      </Show>
    </div>
  );
}