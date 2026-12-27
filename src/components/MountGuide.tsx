// src/components/MountGuide.tsx
// The mount tutorial. "What should I do right now?" has its OWN mount picker
// so you can load any saved mount directly here for personalised advice.
// The picker is fully dark (select + options + groups) so the native dropdown
// popup can never fall back to a white background with unreadable light text.
import { createMemo, Show, For } from 'solid-js';
import {
    BookOpen, Zap, Utensils, Dna, Sparkles, AlertTriangle, CheckCircle,
    Flame, Battery, Timer, ArrowRight, Info, Target, TrendingUp, Gift, FolderOpen
} from 'lucide-solid';
import {
    MOUNT_STATS, STAT_INFO, MATERIAL_GROUPS, MATERIAL_LABELS, FEEDING_TIME_TABLE,
    POWERUPS, KIBBLES, SPECIES_INFO, MAT_CATEGORIES,
    highestTraitLevel, averageLimit, averageLevel, totalPotential, canBreed,
    feedingMinutes, formatDuration, limitHeadroom, levelHeadroom, kibbleUnlocked
} from '../engine/MountCalc';
import { MountStat } from '../types/wynncraft';
import { KitStyles, Panel, Chip } from './Kit';
type Stats = Record<string, MountStat>;
export default function MountGuide(props: {
    primaryColor: string; stats?: Stats | null; species?: string;
    savedMounts?: any[]; selectedId?: string | null; onSelect?: (id: string | null) => void;
    onGoFeeding?: () => void; onGoBreeding?: () => void;
}) {
    const has = createMemo(() => !!props.stats && MOUNT_STATS.some(s => (props.stats as any)[s]));
    const list = createMemo(() => props.savedMounts || []);
    const grouped = createMemo(() =>
        (['Horse', 'Wyvern', 'Adasaur'] as const)
            .map(s => ({ label: s === 'Horse' ? 'Horses' : s === 'Wyvern' ? 'Wyverns' : 'Adasaurs', mounts: list().filter((m: any) => (m.species || 'Horse') === s) }))
            .filter(g => g.mounts.length > 0)
    );
    const facts = createMemo(() => {
        const st = (props.stats || {}) as Stats;
        return {
            highest: highestTraitLevel(st), avgLim: averageLimit(st), avgLvl: averageLevel(st),
            pot: totalPotential(st), breed: canBreed(st), limitRoom: limitHeadroom(st),
            levelRoom: levelHeadroom(st), feedMin: feedingMinutes(st)
        };
    });
    const advice = createMemo(() => {
        const f = facts();
        const out: { tone: string; title: string; body: string; action?: 'feeding' | 'breeding' }[] = [];
        if (!has()) {
            out.push({ tone: '#38bdf8', title: 'Pick a mount above to get personal advice', body: 'Choose one of your saved mounts from the dropdown at the top of this box. Everything below still applies to any mount.' });
            return out;
        }
        if (f.levelRoom > 0) out.push({ tone: '#55ff55', title: `Ride first - ${f.levelRoom} free levels are waiting`, body: `Your levels sit ${f.levelRoom} points below your limits. Powerup levels are free; feeding is not. Train to your limits before spending materials or kibble.` });
        if (f.limitRoom > 0) out.push({ tone: '#ffaa00', title: `Feed to raise limits - ${f.limitRoom} points of headroom`, body: `Limits can still grow ${f.limitRoom} points before Max. You may feed materials up to gathering Lv. ${f.highest} (your single highest trait). Each material takes about ${formatDuration(f.feedMin)}.`, action: 'feeding' });
        if (f.breed && f.limitRoom === 0) out.push({ tone: '#ff55ff', title: 'This mount is finished - breed it', body: 'Average limit is 20+ and every limit is at Max. Pair it with another maxed mount as close in average limit as possible. Both parents are consumed.', action: 'breeding' });
        else if (f.breed) out.push({ tone: '#ff55ff', title: 'Breeding unlocked, but not optimal yet', body: `You can breed now (average limit ${f.avgLim.toFixed(2)}), but you would waste ${f.limitRoom} points of headroom. Max both parents first - offspring quality uses LIMITS, not Max.` });
        else out.push({ tone: '#94a3b8', title: `Not breedable yet - average limit ${f.avgLim.toFixed(2)} / 20`, body: 'Breeding needs a true average limit of 20 (19.5 does not count). Keep feeding.' });
        if (f.highest >= 100) out.push({ tone: '#ffdf71', title: 'End-game unlocked: Golden Blend & Nosweat', body: 'With a trait at 100+ you can use every kibble. Golden Blend is the only way to raise Max (+8 Potential per feed) - save it for a keep-forever mount, never breeding stock.' });
        else if (f.highest >= 50) out.push({ tone: '#ff7755', title: 'Hearty Kibble II is now usable', body: 'A trait at 50+ unlocks Hearty II: +4 to every limit for the same 8 hours as Tier I. Prioritise it over Tier I.' });
        return out;
    });
    return (
        <div class="flex flex-col gap-5">
            <KitStyles />
            <Panel title="How mounts actually work" icon={<BookOpen size={15} />} accent={props.primaryColor}>
                <p class="text-[13px] text-slate-300 leading-relaxed">
                    Every mount has <strong class="text-white">8 traits</strong>, each with three numbers:
                    <strong class="text-white"> Level</strong> (where you are now), <strong class="text-[#55ff55]"> Limit</strong> (how far riding takes you) and
                    <strong class="text-emerald-400"> Max</strong> (the hard ceiling). The sum of all 8 Max values is
                    <strong class="text-[#ffaa00]"> Potential</strong> - a brand-new mount is always <span class="font-mono">1 / 10 / 30</span> with 240 Potential.
                </p>
                <div class="grid grid-cols-1 md:grid-cols-4 gap-2">
                    {[
                        { n: '1', t: 'RIDE', d: 'Collect powerups to raise Levels up to your Limits. Costs Energy, not items.', c: '#55ff55' },
                        { n: '2', t: 'FEED', d: 'Materials & Hearty Kibble raise Limits up to Max. Costs real time.', c: '#ffaa00' },
                        { n: '3', t: 'BREED', d: 'Two maxed parents make one better baby. Both parents are consumed.', c: '#ff55ff' },
                        { n: '4', t: 'GOLDEN', d: 'Golden Blend is the only thing that raises Max itself. +8 Potential.', c: '#ffdf71' }
                    ].map(s => (
                        <div class="rounded-lg border p-3 flex flex-col gap-1" style={{ 'border-color': `${s.c}44`, background: `${s.c}0a` }}>
                            <span class="text-[10px] font-black uppercase tracking-widest" style={{ color: s.c }}>Step {s.n} · {s.t}</span>
                            <span class="text-[11px] text-slate-300 leading-snug">{s.d}</span>
                        </div>
                    ))}
                </div>
            </Panel>
            <Panel title="What should I do right now?" icon={<Target size={15} />} accent={props.primaryColor}
                note={has() ? `Based on your ${props.species || 'mount'} - highest trait ${facts().highest}, average limit ${facts().avgLim.toFixed(2)}, Potential ${facts().pot}` : 'Pick a saved mount for personalised advice'}>
                {/* Independent mount picker - dark select AND dark options so the native
    popup never renders light text on a white background. */}
                <div class="flex items-center gap-2 rounded-lg border border-[#334155] bg-[#020617] p-2">
                    <FolderOpen size={14} class="text-slate-500 shrink-0" />
                    <select class="flex-1 min-w-0 bg-[#020617] text-slate-200 text-[12px] font-bold outline-none cursor-pointer"
                        value={props.selectedId || ''} onChange={e => props.onSelect?.(e.currentTarget.value || null)}>
                        <option value="" class="bg-[#020617] text-slate-400">{list().length > 0 ? 'Choose a saved mount…' : 'No saved mounts yet - save one in Feeding/Breeding'}</option>
                        <For each={grouped()}>{g => (
                            <optgroup label={`${g.label} (${g.mounts.length})`} class="bg-[#020617] text-slate-400">
                                <For each={g.mounts}>{(m: any) => <option value={m.id} class="bg-[#020617] text-slate-200">{m.name} · Pot {totalPotential(m.stats || {})}</option>}</For>
                            </optgroup>
                        )}</For>
                    </select>
                    <Show when={props.selectedId}>
                        <button onClick={() => props.onSelect?.(null)} class="shrink-0 text-[10px] font-bold text-slate-500 hover:text-rose-400 px-2">Clear</button>
                    </Show>
                </div>
                <For each={advice()}>{a => (
                    <div class="rounded-lg border p-3 flex flex-col gap-1.5" style={{ 'border-color': `${a.tone}44`, background: `${a.tone}0a` }}>
                        <div class="flex items-start justify-between gap-3">
                            <span class="text-[13px] font-bold" style={{ color: a.tone }}>{a.title}</span>
                            <Show when={a.action}>
                                <button onClick={() => a.action === 'feeding' ? props.onGoFeeding?.() : props.onGoBreeding?.()}
                                    class="shrink-0 flex items-center gap-1 text-[10px] font-bold px-2 py-1 rounded-lg border border-[#334155] bg-[#020617] text-slate-300 hover:text-white">Open <ArrowRight size={11} /></button>
                            </Show>
                        </div>
                        <p class="text-[12px] text-slate-300 leading-relaxed">{a.body}</p>
                    </div>
                )}</For>
            </Panel>
            <Panel title="The 8 traits & how much they matter" icon={<TrendingUp size={15} />} accent="#55ffff">
                <div class="grid grid-cols-1 md:grid-cols-2 gap-2">
                    <For each={MOUNT_STATS}>{s => (
                        <div class="rounded-lg border border-[#1e293b] bg-[#020617] p-3 flex flex-col gap-1">
                            <span class="text-[12px] font-bold" style={{ color: STAT_INFO[s].color }}>{s}</span>
                            <span class="text-[11px] text-slate-300 leading-snug">{STAT_INFO[s].what}</span>
                            <span class="text-[10px] text-slate-500 font-semibold">{STAT_INFO[s].priority}</span>
                        </div>
                    )}</For>
                </div>
                <div class="rounded-lg border border-indigo-500/30 bg-indigo-500/8 p-3 flex items-start gap-2.5">
                    <Info size={15} class="text-indigo-400 shrink-0 mt-0.5" />
                    <p class="text-[12px] text-indigo-200 leading-relaxed"><strong>Train Training first.</strong> It multiplies every level you gain from then on. Energy is the second best early investment - more Energy means longer sessions between refills.</p>
                </div>
            </Panel>
            <Panel title="Powerups while riding" icon={<Zap size={15} />} accent="#ffff55"
                note="Trait powerups cost 2 Energy and give +1 level. They only spawn for traits below their Limit, and only while you have Energy.">
                <div class="rounded-lg border border-[#1e293b] bg-[#020617] p-3 flex flex-col gap-2">
                    <span class="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Trait powerups · -2 Energy · +1 Level</span>
                    <div class="flex flex-wrap gap-1.5"><For each={MOUNT_STATS}>{s => <Chip hue={STAT_INFO[s].color}>{s}</Chip>}</For></div>
                    <p class="text-[11px] text-slate-400 leading-relaxed">Training increases <em>all</em> levels gained. Turn powerup spawns off with <strong class="text-slate-200">Mount Training</strong> in the Mount Settings menu.</p>
                </div>
                <div class="overflow-x-auto kit-scroll">
                    <table class="w-full text-left text-[11px] border-collapse min-w-[640px]">
                        <thead><tr class="bg-[#1e293b]/40 text-[9px] font-black text-slate-400 uppercase tracking-widest border-b border-[#1e293b]">
                            <th class="py-2 pl-3 w-[20%]">Powerup</th><th class="py-2 w-[12%]">Cost</th><th class="py-2 w-[38%]">Effect</th><th class="py-2 pr-3 w-[30%]">Notes</th></tr></thead>
                        <tbody><For each={POWERUPS}>{(p, i) => (
                            <tr class={`border-b border-[#1e293b]/40 align-top ${i() % 2 === 0 ? 'bg-[#020617]' : 'bg-[#0b1120]'}`}>
                                <td class="py-2 pl-3 font-bold" style={{ color: p.color }}>{p.name}</td>
                                <td class="py-2 font-mono text-slate-300 whitespace-nowrap">{p.cost}</td>
                                <td class="py-2 text-slate-300 leading-snug pr-3">{p.effect}</td>
                                <td class="py-2 pr-3 text-slate-500 leading-snug">{p.note}</td>
                            </tr>
                        )}</For></tbody>
                    </table>
                </div>
                <div class="grid grid-cols-1 md:grid-cols-2 gap-2">
                    <div class="rounded-lg border border-emerald-500/30 bg-emerald-500/8 p-3">
                        <span class="text-[11px] font-bold text-emerald-400 uppercase tracking-widest flex items-center gap-1.5"><CheckCircle size={13} /> Always grab</span>
                        <p class="text-[11px] text-slate-300 mt-1 leading-relaxed">Magnet III → Magnet II → Multiplier III → Growth Spurt → Item Bag. Free levels, free limits, or free kibble.</p>
                    </div>
                    <div class="rounded-lg border border-amber-500/30 bg-amber-500/8 p-3">
                        <span class="text-[11px] font-bold text-amber-400 uppercase tracking-widest flex items-center gap-1.5"><AlertTriangle size={13} /> Timing matters</span>
                        <p class="text-[11px] text-slate-300 mt-1 leading-relaxed">Multiplier only affects the <em>next</em> powerup. Magnet and Multiplier do not spawn while one is already active.</p>
                    </div>
                </div>
            </Panel>
            <Panel title="Energy - the fuel for training" icon={<Battery size={15} />} accent="#55ff55">
                <ul class="flex flex-col gap-1.5 text-[12px] text-slate-300 list-disc list-inside">
                    <li>Energy drains while you move. At <strong class="text-white">0 Energy</strong> your top speed drops and you <strong class="text-rose-400">stop gaining levels</strong>.</li>
                    <li>Boost powerups cannot be collected at 0 Energy - feed or dismount and refill.</li>
                    <li>Refill by feeding, or collect <strong class="text-white">Energy Boosts</strong> (+25 Energy, only at average trait level 50+).</li>
                    <li>Maximum Energy grows with the <strong class="text-white">Energy trait</strong>.</li>
                </ul>
                <div class="rounded-lg border border-[#1e293b] bg-[#020617] p-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px]">
                    <span class="font-bold text-slate-400 uppercase tracking-widest text-[10px]">Fastest refuels</span>
                    <span class="text-[#55ffaa] font-bold">Sugarcrunch II · +100 Energy · 3 min</span>
                    <span class="text-[#55ffff] font-bold">Sugarcrunch I · +40 Energy · 3 min</span>
                    <span class="text-[#ff5555] font-bold">Hearty (any) · +80 Energy · 8 h</span>
                </div>
            </Panel>
            <Panel title="Feeding rules that trip people up" icon={<Utensils size={15} />} accent="#ffaa00">
                <div class="grid grid-cols-1 md:grid-cols-2 gap-2">
                    <div class="rounded-lg border border-amber-500/30 bg-[#020617] p-3"><span class="text-[11px] font-bold text-amber-400 uppercase tracking-widest">Material level cap</span>
                        <p class="text-[12px] text-slate-300 mt-1 leading-relaxed">A material's gathering level may not exceed your <strong class="text-white">single highest trait</strong> - not your average.</p></div>
                    <div class="rounded-lg border border-[#1e293b] bg-[#020617] p-3"><span class="text-[11px] font-bold text-slate-300 uppercase tracking-widest">The queue</span>
                        <p class="text-[12px] text-slate-300 mt-1 leading-relaxed">5 slots (7 with Silverbull). Leftmost is eaten next. Emptying the queue <strong class="text-rose-400">resets the timer</strong>.</p></div>
                    <div class="rounded-lg border border-[#1e293b] bg-[#020617] p-3"><span class="text-[11px] font-bold text-slate-300 uppercase tracking-widest">Star tier does not matter</span>
                        <p class="text-[12px] text-slate-300 mt-1 leading-relaxed">Only the <strong class="text-white">level</strong> changes the points. Feed your junk-tier high-level materials.</p></div>
                    <div class="rounded-lg border border-[#1e293b] bg-[#020617] p-3"><span class="text-[11px] font-bold text-slate-300 uppercase tracking-widest">Limits stop at Max</span>
                        <p class="text-[12px] text-slate-300 mt-1 leading-relaxed">Points past Max are <strong class="text-rose-400">wasted</strong>. The Feeding tab's diet plan optimises this.</p></div>
                </div>
                <div class="grid grid-cols-1 lg:grid-cols-2 gap-3">
                    <div class="rounded-lg border border-[#1e293b] bg-[#020617] p-3 flex flex-col gap-1.5">
                        <span class="text-[10px] font-bold text-slate-400 uppercase tracking-widest flex items-center gap-1.5"><Timer size={12} /> Feeding time (average limit, rounded UP)</span>
                        <For each={FEEDING_TIME_TABLE}>{r => (<div class="flex justify-between text-[11px] border-b border-[#131f36] last:border-0 pb-0.5"><span class="text-slate-400 font-mono">Avg {r.avg}</span><span class="text-white font-bold">{r.label}</span></div>)}</For>
                        <p class="text-[10px] text-slate-500 mt-1 leading-relaxed">Breeding uses the <strong>un-rounded</strong> average: 19.5 is not enough.</p>
                    </div>
                    <div class="rounded-lg border border-[#1e293b] bg-[#020617] p-3 flex flex-col gap-1.5">
                        <span class="text-[10px] font-bold text-slate-400 uppercase tracking-widest">What each material feeds</span>
                        <For each={MAT_CATEGORIES}>{cat => (<div class="flex items-start justify-between gap-2 text-[11px] border-b border-[#131f36] last:border-0 pb-1"><span class="text-slate-300 font-semibold shrink-0">{MATERIAL_LABELS[cat]}</span><span class="text-right font-mono text-[10px]" style={{ color: STAT_INFO[MATERIAL_GROUPS[cat][0]]?.color }}>{MATERIAL_GROUPS[cat].join(' › ')}</span></div>)}</For>
                        <p class="text-[10px] text-slate-500 mt-1 leading-relaxed">Order = share of points. Lv.1 gives 12 points total, Lv.115 gives 41–42.</p>
                    </div>
                </div>
            </Panel>
            <Panel title="Kibble reference - the new foods" icon={<Sparkles size={15} />} accent="#ffdf71"
                note="All kibble comes from Item Bag powerups, rotating Raid / Lootrun chests, and (Hearty I) a Kibble Merchant for 16 Emeralds.">
                <div class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
                    <For each={KIBBLES}>{k => {
                        const unlocked = () => !has() || kibbleUnlocked(props.stats as Stats, k);
                        return (
                            <div class="rounded-lg border p-3 flex flex-col gap-2" style={{ 'border-color': `${k.color}44`, background: `${k.color}08` }}>
                                <div class="flex items-start justify-between gap-2"><span class="text-[13px] font-bold leading-tight" style={{ color: k.color }}>{k.name}</span><Chip hue={k.color}>{k.rarity}</Chip></div>
                                <div class="flex flex-wrap gap-1.5 text-[10px] font-mono">
                                    <span class="px-1.5 py-0.5 rounded bg-black/40 border border-[#334155] text-slate-300 flex items-center gap-1"><Timer size={10} /> {k.timeLabel}</span>
                                    <Show when={k.reqLevel > 0}><span class="px-1.5 py-0.5 rounded bg-black/40 border border-[#334155] text-amber-400">Trait {k.reqLevel}+</span></Show>
                                    <Show when={k.energy > 0}><span class="px-1.5 py-0.5 rounded bg-black/40 border border-[#334155] text-emerald-400 flex items-center gap-1"><Battery size={10} /> +{k.energy}</span></Show>
                                </div>
                                <div class="flex flex-col gap-0.5 text-[11px] font-bold">
                                    <Show when={k.limitAll > 0}><span class="text-[#55ff55]">+{k.limitAll} Limit · all 8 ({k.limitAll * 8} points)</span></Show>
                                    <Show when={k.levelAll > 0}><span class="text-[#55ffff]">+{k.levelAll} Level · all 8 ({k.levelAll * 8} levels)</span></Show>
                                    <Show when={k.maxAll > 0}><span class="text-[#ffdf71]">+{k.maxAll} MAX · all 8 (+{k.maxAll * 8} Potential)</span></Show>
                                    <Show when={k.limitAll === 0 && k.levelAll === 0 && k.maxAll === 0}><span class="text-slate-400">Energy only - no stat change</span></Show>
                                </div>
                                <p class="text-[11px] text-slate-300 leading-snug">{k.use}</p>
                                <Show when={has()}><span class={`text-[10px] font-bold uppercase tracking-widest ${unlocked() ? 'text-emerald-400' : 'text-rose-400'}`}>{unlocked() ? '✓ Your mount can eat this' : `✗ Needs a trait at ${k.reqLevel}+`}</span></Show>
                            </div>
                        );
                    }}</For>
                </div>
                <div class="rounded-lg border border-rose-500/30 bg-rose-500/8 p-3 flex items-start gap-2.5">
                    <AlertTriangle size={15} class="text-rose-400 shrink-0 mt-0.5" />
                    <p class="text-[12px] text-rose-200 leading-relaxed"><strong>Golden Blend rule:</strong> the only effect that raises <strong>Max</strong>. Offspring ignore the parents' Max, so feeding one to a mount you intend to breed throws it away.</p>
                </div>
                <div class="rounded-lg border border-[#1e293b] bg-[#020617] p-3">
                    <span class="text-[10px] font-bold text-slate-400 uppercase tracking-widest flex items-center gap-1.5"><Gift size={12} /> Where kibble comes from</span>
                    <ul class="text-[11px] text-slate-300 mt-1.5 flex flex-col gap-1 list-disc list-inside">
                        <li><strong class="text-white">Item Bag</strong> powerups while riding - the main source; Multipliers add extra rolls.</li>
                        <li><strong class="text-white">Kibble Merchant</strong> - Hearty Kibble I only, 16 Emeralds each.</li>
                        <li><strong class="text-white">Raid / Lootrun reward chests</strong> - which kibble appears rotates weekly.</li>
                        <li><strong class="text-white">Time Trials</strong> - Swampyard Scramble gives Hearty I, Hyloch Hustle gives Hearty III (once per character).</li>
                    </ul>
                </div>
            </Panel>
            <Panel title="Breeding - how to not ruin a good mount" icon={<Dna size={15} />} accent="#ff55ff">
                <div class="grid grid-cols-1 md:grid-cols-2 gap-2">
                    <div class="rounded-lg border border-[#1e293b] bg-[#020617] p-3"><span class="text-[11px] font-bold text-fuchsia-400 uppercase tracking-widest">Requirements</span>
                        <p class="text-[12px] text-slate-300 mt-1 leading-relaxed">First parent needs a true average limit of <strong class="text-white">20+</strong>. Same species only. Takes <strong class="text-white">6 hours</strong> and <strong class="text-rose-400">consumes both parents</strong>.</p></div>
                    <div class="rounded-lg border border-[#1e293b] bg-[#020617] p-3"><span class="text-[11px] font-bold text-fuchsia-400 uppercase tracking-widest">What is inherited</span>
                        <p class="text-[12px] text-slate-300 mt-1 leading-relaxed"><strong class="text-white">Levels</strong> come from the higher parent. <strong class="text-white">Limit & Max</strong> come from the average of both parents' limits plus a bonus, with variance.</p></div>
                </div>
                <div class="rounded-lg border border-emerald-500/30 bg-emerald-500/8 p-3">
                    <span class="text-[11px] font-bold text-emerald-400 uppercase tracking-widest flex items-center gap-1.5"><CheckCircle size={13} /> The efficient breeding recipe</span>
                    <ol class="text-[12px] text-slate-300 mt-1.5 flex flex-col gap-1 list-decimal list-inside">
                        <li>Feed <strong class="text-white">both</strong> parents until every limit sits at its Max.</li>
                        <li>Make their average limits as <strong class="text-white">close to equal</strong> as possible.</li>
                        <li>Train only <strong class="text-white">one</strong> parent to its limits.</li>
                        <li>Breed, then repeat. Each generation raises the ceiling.</li>
                    </ol>
                </div>
                <div class="rounded-lg border border-rose-500/30 bg-rose-500/8 p-3 flex items-start gap-2.5">
                    <AlertTriangle size={15} class="text-rose-400 shrink-0 mt-0.5" />
                    <p class="text-[12px] text-rose-200 leading-relaxed"><strong>Biggest mistake:</strong> breeding a maxed mount with a fresh one. The parents' <strong>Max is ignored</strong> and a large limit gap can produce a baby worse than your better parent - and you lose both.</p>
                </div>
                <p class="text-[10px] text-slate-500 leading-relaxed">The exact breeding formula is not fully known. The Breeding tab's prediction is an <strong>estimate</strong>, not a guarantee.</p>
            </Panel>
            <Panel title="Species, enclosures & free bonuses" icon={<Flame size={15} />} accent="#ffaa00">
                <div class="grid grid-cols-1 md:grid-cols-3 gap-2">
                    <For each={SPECIES_INFO}>{s => (
                        <div class="rounded-lg border border-[#1e293b] bg-[#020617] p-3 flex flex-col gap-1">
                            <span class="text-[12px] font-bold text-white">{s.id}</span>
                            <span class="text-[10px] font-mono text-slate-400">Lv. {s.level} · {s.quest}</span>
                            <span class="text-[10px] text-slate-500">{s.enclosure}</span>
                            <span class="text-[11px] text-slate-300 leading-snug mt-1">{s.traits}</span>
                        </div>
                    )}</For>
                </div>
                <ul class="text-[12px] text-slate-300 flex flex-col gap-1.5 list-disc list-inside">
                    <li>Mounts cost <strong class="text-white">24 Emerald Blocks</strong> from the Mount Merchant at each enclosure.</li>
                    <li>Stable slots: 2 by default, 3 at VIP+, 4 at HERO+, 5 at CHAMPION.</li>
                    <li>Lost your whistle/flute/ocarina? Reclaim it <strong class="text-white">free</strong> at the mount's enclosure.</li>
                    <li>Any character can ride a mount if one character meets its level & quest requirement.</li>
                    <li><strong class="text-white">Time Trials:</strong> the first clear each day permanently raises one or two limits of the mount you rode - free progress, once per mount, capped by Max.</li>
                    <li><strong class="text-white">Joint riding:</strong> passengers allowed if the owner enables it (Anyone / Party / Guild / Friends / Nobody).</li>
                </ul>
            </Panel>
        </div>
    );
}