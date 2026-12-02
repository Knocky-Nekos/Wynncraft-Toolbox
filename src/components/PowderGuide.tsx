// src/components/PowderGuide.tsx
// The powder tutorial that opens from the button beside the Level field.
// Numbers verified against wynncraft.wiki.gg/wiki/Powders.
import { createSignal, createMemo, Show, For } from 'solid-js';
import { X, BookOpen, Zap, Shield, Layers, Sparkles, Info, Timer } from 'lucide-solid';
import {
  POWDER_ELEMENTS, POWDER_MIN_ITEM_LEVEL, POWDER_ARMOUR_HP, POWDER_ARMOUR_DEF,
  POWDER_ARMOUR_PENALTY, POWDER_WEAKENS, POWDER_WEAPON_DAMAGE, POWDER_WEAPON_CONVERT,
  HITS_TO_CHARGE, WEAPON_SPECIALS, ARMOUR_SPECIALS, SPECIAL_LEVEL_TIERS,
  ELEMENT_NAME, SLOT_LABEL, POWDER_COMBOS, POWDER_RULES, specialsFromPowders
} from '../engine/powderData';

const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];
type GuideTab = 'basics' | 'weapon' | 'armour' | 'table' | 'combos';

export default function PowderGuide(props: {
  primaryColor: string;
  powders: Record<string, string[]>;
  onClose: () => void;
}) {
  const [tab, setTab] = createSignal<GuideTab>('basics');
  const mine = createMemo(() => specialsFromPowders(props.powders || {}));

  const TABS: { id: GuideTab; label: string; icon: any }[] = [
    { id: 'basics', label: 'Basics', icon: <Info size={13} /> },
    { id: 'weapon', label: 'Weapon Specials', icon: <Zap size={13} /> },
    { id: 'armour', label: 'Armour Specials', icon: <Shield size={13} /> },
    { id: 'table', label: 'Powder Table', icon: <Layers size={13} /> },
    { id: 'combos', label: 'Good Combos', icon: <Sparkles size={13} /> }
  ];

  return (
    <div class="fixed inset-0 z-[250] flex items-center justify-center p-3 sm:p-6" onClick={props.onClose}>
      <div class="absolute inset-0 bg-black/80 backdrop-blur-sm" />
      <div
        class="relative bg-[#181a1b] border border-[#2e3033] rounded-lg w-full max-w-5xl max-h-full flex flex-col shadow-2xl overflow-hidden"
        onClick={e => e.stopPropagation()}
      >
        <style>{`
          .pg-scroll::-webkit-scrollbar{width:7px;height:7px}
          .pg-scroll::-webkit-scrollbar-track{background:#111;border-radius:6px}
          .pg-scroll::-webkit-scrollbar-thumb{background:#3a3a3a;border-radius:6px}
          .pg-scroll::-webkit-scrollbar-thumb:hover{background:#555}
        `}</style>

        {/* HEADER */}
        <div class="flex items-center justify-between gap-3 px-5 py-3 border-b border-[#2e3033] bg-[#1a1c1d] shrink-0">
          <div class="flex items-center gap-3 min-w-0">
            <div class="p-1.5 rounded shrink-0" style={{ "background-color": `${props.primaryColor}22`, color: props.primaryColor }}>
              <BookOpen size={16} />
            </div>
            <div class="min-w-0">
              <h3 class="text-sm font-bold text-white uppercase tracking-widest leading-tight">Powder Guide</h3>
              <p class="text-[11px] text-slate-400 font-semibold mt-0.5">What powders do, what specials exist, and which combos are worth it.</p>
            </div>
          </div>
          <button onClick={props.onClose} class="text-slate-400 hover:text-white shrink-0"><X size={18} /></button>
        </div>

        {/* YOUR CURRENT SPECIALS */}
        <div class="px-5 py-3 border-b border-[#2e3033] bg-[#111] shrink-0">
          <span class="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Your build right now</span>
          <Show when={mine().length > 0} fallback={
            <p class="text-[11px] text-slate-400 mt-1 leading-relaxed">
              No powder special unlocked yet. Put <strong class="text-white">two powders of Tier IV or higher of the same element</strong> on one item.
            </p>
          }>
            <div class="flex flex-wrap gap-2 mt-1.5">
              <For each={mine()}>{s => (
                <span class="text-[10px] font-bold px-2 py-1 rounded border flex items-center gap-1.5"
                  style={{ color: s.scope === 'weapon' ? '#ffaa00' : '#55ffff', "border-color": '#333', "background-color": '#0d0f11' }}>
                  {SLOT_LABEL[s.slot]}: {s.name} Lv.{s.level}
                  <span class="text-slate-400 font-mono">{s.primary}{s.primaryUnit.startsWith('%') ? '%' : ''}</span>
                </span>
              )}</For>
            </div>
          </Show>
        </div>

        {/* SUB-TABS */}
        <div class="flex flex-wrap gap-1.5 px-5 py-2.5 border-b border-[#2e3033] shrink-0">
          <For each={TABS}>{t => (
            <button onClick={() => setTab(t.id)}
              class={`flex items-center gap-1.5 px-3 py-1.5 rounded border text-[11px] font-bold transition-colors ${
                tab() === t.id ? 'bg-[#2a2a2a] text-white border-[#666]' : 'bg-[#111] text-slate-400 border-[#333] hover:text-white hover:border-[#555]'
              }`}>
              {t.icon} {t.label}
            </button>
          )}</For>
        </div>

        {/* BODY */}
        <div class="flex-1 overflow-y-auto pg-scroll p-5 flex flex-col gap-4">

          <Show when={tab() === 'basics'}>
            <div class="bg-[#111] border border-[#222] rounded-lg p-4">
              <h4 class="text-[11px] font-bold text-white uppercase tracking-widest mb-2">The rules that matter</h4>
              <ul class="flex flex-col gap-1.5 text-[12px] text-slate-300 list-disc list-inside">
                <For each={POWDER_RULES}>{r => <li>{r}</li>}</For>
              </ul>
            </div>

            <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div class="bg-[#111] border border-amber-500/30 rounded-lg p-4">
                <h4 class="text-[11px] font-bold text-amber-400 uppercase tracking-widest mb-2 flex items-center gap-1.5"><Zap size={12} /> Using a weapon special</h4>
                <p class="text-[12px] text-slate-300 leading-relaxed">
                  Hit mobs with your main attack to charge the bar. At 100%, <strong class="text-white">Shift-Click</strong> to fire it.
                  Charging is scaled so any attack speed takes about 5 seconds of continuous attacking.
                </p>
                <p class="text-[11px] text-slate-400 mt-2 leading-relaxed">
                  Activating counts as an attack and applies Mana / Life Steal at a Super Slow rate.
                  Archers fire an arrow that triggers the special where it lands (except Courage, which stays around you).
                </p>
              </div>
              <div class="bg-[#111] border border-[#222] rounded-lg p-4">
                <h4 class="text-[11px] font-bold text-slate-300 uppercase tracking-widest mb-2 flex items-center gap-1.5"><Timer size={12} /> Hits to charge</h4>
                <div class="flex flex-col gap-1">
                  <For each={Object.entries(HITS_TO_CHARGE)}>{([speed, hits]) => (
                    <div class="flex justify-between text-[11px] border-b border-[#1a1a1a] last:border-0 pb-0.5">
                      <span class="text-slate-400">{speed.split('_').map(w => w.charAt(0) + w.slice(1).toLowerCase()).join(' ')}</span>
                      <span class="text-white font-bold font-mono">{hits} hits</span>
                    </div>
                  )}</For>
                </div>
              </div>
            </div>

            <div class="bg-[#111] border border-[#222] rounded-lg p-4">
              <h4 class="text-[11px] font-bold text-slate-300 uppercase tracking-widest mb-2">Special strength levels</h4>
              <p class="text-[12px] text-slate-300 leading-relaxed mb-2">
                The average tier of your two qualifying powders decides the level. Two Tier IV is the weakest, two Tier VII the strongest.
              </p>
              <div class="flex flex-wrap gap-1.5">
                <For each={SPECIAL_LEVEL_TIERS}>{(avg, i) => (
                  <span class="text-[10px] font-bold px-2 py-1 rounded border border-[#333] bg-[#0d0f11] text-slate-300">
                    Lv.{i() + 1} <span class="text-slate-500">avg {avg}</span>
                  </span>
                )}</For>
              </div>
            </div>

            <div class="bg-indigo-500/10 border border-indigo-500/30 rounded-lg p-3 flex items-start gap-2.5">
              <Info size={15} class="text-indigo-400 shrink-0 mt-0.5" />
              <p class="text-[11px] text-indigo-200 leading-relaxed">
                On weapons, <strong>powder order</strong> changes how much neutral damage is converted to each element - the first powder
                you slot also decides which special you get when several elements qualify. Armour specials are passive and each has a hard cap.
              </p>
            </div>
          </Show>

          <Show when={tab() === 'weapon'}>
            <For each={POWDER_ELEMENTS}>{el => {
              const s = WEAPON_SPECIALS[el.id];
              return (
                <div class="bg-[#111] border rounded-lg p-4" style={{ "border-color": `${el.color}44` }}>
                  <div class="flex items-center gap-2.5 mb-1.5">
                    <img src={`/wynncraft/Items/Element/${el.id}.png`} class="w-5 h-5 object-contain" style={{ "image-rendering": "pixelated" }} />
                    <span class="text-[14px] font-bold" style={{ color: el.color }}>{s.name}</span>
                    <span class="text-[10px] font-bold text-slate-500 uppercase tracking-widest">{el.name} · Weapon</span>
                  </div>
                  <p class="text-[12px] text-slate-300 leading-relaxed">{s.summary}</p>
                  <p class="text-[10px] text-slate-500 leading-relaxed mt-1">{s.notes}</p>
                  <div class="overflow-x-auto pg-scroll mt-2.5">
                    <table class="w-full text-left text-[11px] border-collapse min-w-[420px]">
                      <thead>
                        <tr class="text-[9px] font-bold text-slate-500 uppercase tracking-widest border-b border-[#222]">
                          <th class="py-1.5 pr-3">Level</th>
                          <th class="py-1.5 pr-3">Powders</th>
                          <th class="py-1.5 pr-3">{s.primaryUnit}</th>
                          <Show when={s.secondary}><th class="py-1.5">{s.secondaryUnit}</th></Show>
                        </tr>
                      </thead>
                      <tbody>
                        <For each={s.primary}>{(v, i) => (
                          <tr class="border-b border-[#1a1a1a] last:border-0">
                            <td class="py-1 pr-3 font-bold text-white">{i() + 1}</td>
                            <td class="py-1 pr-3 font-mono text-slate-400">avg {SPECIAL_LEVEL_TIERS[i()]}</td>
                            <td class="py-1 pr-3 font-mono font-bold" style={{ color: el.color }}>{v}</td>
                            <Show when={s.secondary}><td class="py-1 font-mono text-slate-300">{s.secondary![i()]}</td></Show>
                          </tr>
                        )}</For>
                      </tbody>
                    </table>
                  </div>
                </div>
              );
            }}</For>
          </Show>

          <Show when={tab() === 'armour'}>
            <For each={POWDER_ELEMENTS}>{el => {
              const s = ARMOUR_SPECIALS[el.id];
              return (
                <div class="bg-[#111] border rounded-lg p-4" style={{ "border-color": `${el.color}44` }}>
                  <div class="flex items-center justify-between gap-2 mb-1.5 flex-wrap">
                    <div class="flex items-center gap-2.5">
                      <img src={`/wynncraft/Items/Element/${el.id}.png`} class="w-5 h-5 object-contain" style={{ "image-rendering": "pixelated" }} />
                      <span class="text-[14px] font-bold" style={{ color: el.color }}>{s.name}</span>
                      <span class="text-[10px] font-bold text-slate-500 uppercase tracking-widest">{el.name} · Armour</span>
                    </div>
                    <span class="text-[10px] font-bold px-2 py-0.5 rounded border border-rose-500/40 bg-rose-500/10 text-rose-300">
                      Cap +{s.cap}% {el.name} damage
                    </span>
                  </div>
                  <p class="text-[12px] text-slate-300 leading-relaxed">{s.summary}</p>
                  <div class="flex flex-wrap gap-1.5 mt-2.5">
                    <For each={s.primary}>{(v, i) => (
                      <span class="text-[10px] font-bold px-2 py-1 rounded border border-[#333] bg-[#0d0f11]">
                        <span class="text-slate-500">Lv.{i() + 1}</span>{' '}
                        <span class="font-mono" style={{ color: el.color }}>{v}%</span>
                      </span>
                    )}</For>
                  </div>
                  <p class="text-[10px] text-slate-500 mt-2">{s.primaryUnit}</p>
                </div>
              );
            }}</For>
            <div class="bg-amber-500/10 border border-amber-500/30 rounded-lg p-3 flex items-start gap-2.5">
              <Info size={15} class="text-amber-400 shrink-0 mt-0.5" />
              <p class="text-[11px] text-amber-200 leading-relaxed">
                The same armour special on several pieces <strong>cannot exceed the cap</strong> - it only reaches it faster.
                The bonus stacks additively with your identification boosts.
              </p>
            </div>
          </Show>

          <Show when={tab() === 'table'}>
            <For each={POWDER_ELEMENTS}>{el => (
              <div class="bg-[#111] border border-[#222] rounded-lg p-4">
                <div class="flex items-center gap-2.5 mb-2">
                  <img src={`/wynncraft/Items/Element/${el.id}.png`} class="w-5 h-5 object-contain" style={{ "image-rendering": "pixelated" }} />
                  <span class="text-[13px] font-bold" style={{ color: el.color }}>{el.name} Powders</span>
                  <span class="text-[10px] text-slate-500">reduces {ELEMENT_NAME[POWDER_WEAKENS[el.id]]} defence</span>
                </div>
                <div class="overflow-x-auto pg-scroll">
                  <table class="w-full text-left text-[11px] border-collapse min-w-[620px]">
                    <thead>
                      <tr class="text-[9px] font-bold text-slate-500 uppercase tracking-widest border-b border-[#222]">
                        <th class="py-1.5 pr-3">Tier</th>
                        <th class="py-1.5 pr-3">Min item Lv.</th>
                        <th class="py-1.5 pr-3">Armour Health</th>
                        <th class="py-1.5 pr-3">Armour {el.name} Def</th>
                        <th class="py-1.5 pr-3">Armour {ELEMENT_NAME[POWDER_WEAKENS[el.id]]} Def</th>
                        <th class="py-1.5 pr-3">Weapon Damage</th>
                        <th class="py-1.5">Neutral → {el.name}</th>
                      </tr>
                    </thead>
                    <tbody>
                      <For each={ROMAN}>{(r, i) => (
                        <tr class="border-b border-[#1a1a1a] last:border-0">
                          <td class="py-1 pr-3 font-bold text-white">{r}</td>
                          <td class="py-1 pr-3 font-mono text-slate-400">{POWDER_MIN_ITEM_LEVEL[i()]}</td>
                          <td class="py-1 pr-3 font-mono text-[#ff5555]">+{POWDER_ARMOUR_HP[i()]}</td>
                          <td class="py-1 pr-3 font-mono" style={{ color: el.color }}>+{POWDER_ARMOUR_DEF[el.id][i()]}</td>
                          <td class="py-1 pr-3 font-mono text-rose-400">-{POWDER_ARMOUR_PENALTY[el.id][i()]}</td>
                          <td class="py-1 pr-3 font-mono text-slate-300">
                            +{POWDER_WEAPON_DAMAGE[el.id][i()][0]}–{POWDER_WEAPON_DAMAGE[el.id][i()][1]}
                          </td>
                          <td class="py-1 font-mono text-slate-300">+{POWDER_WEAPON_CONVERT[el.id][i()]}%</td>
                        </tr>
                      )}</For>
                    </tbody>
                  </table>
                </div>
              </div>
            )}</For>
            <p class="text-[10px] text-slate-500 leading-relaxed">
              Used as crafting ingredients, powders apply half of these values, add a durability cost, and Tier III+ adds a skill point requirement.
            </p>
          </Show>

          <Show when={tab() === 'combos'}>
            <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
              <For each={POWDER_COMBOS}>{c => (
                <div class="bg-[#111] border border-[#222] rounded-lg p-3 flex flex-col gap-1.5">
                  <div class="flex items-center justify-between gap-2">
                    <span class="text-[12px] font-bold text-white">{c.title}</span>
                    <span class="text-[9px] font-bold px-1.5 py-0.5 rounded border uppercase tracking-widest shrink-0"
                      style={{ color: c.scope === 'weapon' ? '#ffaa00' : '#55ffff', "border-color": '#333' }}>
                      {c.scope}
                    </span>
                  </div>
                  <div class="flex gap-1">
                    <For each={c.combo.split(' ')}>{p => (
                      <span class="text-[11px] font-black font-mono px-2 py-0.5 rounded border border-black/50 text-black"
                        style={{ "background-color": ({ E: '#55ff55', T: '#ffff55', W: '#55ffff', F: '#ff5555', A: '#ffffff' } as any)[p.charAt(0)] || '#888' }}>
                        {p}
                      </span>
                    )}</For>
                  </div>
                  <p class="text-[11px] text-slate-300 leading-snug">{c.why}</p>
                </div>
              )}</For>
            </div>
            <div class="bg-[#111] border border-[#222] rounded-lg p-3">
              <span class="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Reading the notation</span>
              <p class="text-[11px] text-slate-300 mt-1 leading-relaxed">
                <strong class="text-white">E6 E6</strong> means two Tier VI Earth powders on the same item.
                E = Earth, T = Thunder, W = Water, F = Fire, A = Air. The number is the tier (1–7).
              </p>
            </div>
          </Show>
        </div>

        {/* FOOTER */}
        <div class="px-5 py-3 border-t border-[#2e3033] bg-[#1a1c1d] flex justify-end shrink-0">
          <button onClick={props.onClose}
            class="px-5 py-2 text-xs font-bold rounded bg-[#222] border border-[#444] hover:bg-[#333] text-white transition-colors">
            Close
          </button>
        </div>
      </div>
    </div>
  );
}