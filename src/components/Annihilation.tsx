// src/components/Annihilation.tsx
// Prelude to Annihilation - verified against wynncraft.wiki.gg/wiki/Annihilation
// and /wiki/Prelude_to_Annihilation. All names, numbers, thresholds, rewards and
// death messages are the exact in-game text. Every ability is always listed.
import { createSignal, createMemo, Show, For } from 'solid-js';
import {
  Flame, Skull, Users, MapPin, Clock, Gift, Info, AlertTriangle, Sword, Shield,
  Sparkles, ScrollText, Target, Gauge, Crosshair, Layers, Zap
} from 'lucide-solid';

// ---------------------------------------------------------------------------
// PALETTE - war, ember and corruption
// ---------------------------------------------------------------------------
const C = {
  crimson: '#ff3b47',
  blood: '#b80000',
  ember: '#ff8a1f',
  amber: '#ffcf4d',
  corrupt: '#c04bff',
  ash: '#8b7f86',
  good: '#35d39a',
  info: '#4cc9f0',
};

type Danger = 'melee' | 'aoe' | 'adds' | 'phase';

const DANGER: Record<Danger, { border: string; text: string; tag: string; label: string; hue: string }> = {
  melee: { border: 'border-[#ff3b47]/45', text: 'text-[#ff6b73]', tag: 'bg-[#ff3b47]/12', label: 'MELEE', hue: C.crimson },
  aoe:   { border: 'border-[#ff8a1f]/45', text: 'text-[#ffab5e]', tag: 'bg-[#ff8a1f]/12', label: 'AREA', hue: C.ember },
  adds:  { border: 'border-[#c04bff]/45', text: 'text-[#d593ff]', tag: 'bg-[#c04bff]/12', label: 'SUMMONS', hue: C.corrupt },
  phase: { border: 'border-[#4cc9f0]/45', text: 'text-[#8adcf7]', tag: 'bg-[#4cc9f0]/12', label: 'PHASE', hue: C.info },
};

interface Ability {
  name: string;
  danger: Danger;
  when?: string;
  desc: string;
  priority?: boolean;
}

const ABILITIES: Ability[] = [
  { name: 'Rake', danger: 'melee', when: 'Target in range',
    desc: 'Smacks the player with its right hand for a notable amount of damage.' },
  { name: 'Flense', danger: 'melee', when: 'Target in range',
    desc: 'Smacks the player with its left hand for a large amount of damage.' },
  { name: 'Secare', danger: 'melee', when: 'In range, below an undocumented HP threshold',
    desc: 'Claps both of its hands together, afflicting the player with a massive amount of damage.' },
  { name: 'Cauterize Masses', danger: 'aoe', when: 'Below an undocumented HP threshold',
    desc: 'Raises its right index finger and causes 3 waves of 5 meteors to rain down.' },
  { name: 'Cauterize Them All', danger: 'aoe', when: 'Below an undocumented HP threshold',
    desc: 'Raises its right index finger, causing 3 large meteors aimed at players independently to rain down, exploding into smaller meteors upon impact for a massive amount of damage. Move AWAY from Annihilation to dodge the first set, then CLOSER to dodge the other two volleys.' },
  { name: 'Cleansing Inferno', danger: 'aoe', when: 'Three distance-based variations',
    desc: 'Spews out fire in one of three ways: short-ranged in an arc around itself when players are close, straight down the centre of the bridge, or long-ranged at players in the back.' },
  { name: 'Stoke the Blaze', danger: 'phase', when: 'At an undocumented HP threshold',
    desc: 'Creates a sigil between its horns, buffing its other abilities.' },
  { name: 'Apocalyptic Sigil', danger: 'aoe', when: 'Throughout the fight',
    desc: "Summons a red ring on the player's current spot that follows them around. It eventually stops following, right before creating a red beam that chips away at HP rapidly if you stand within. Move in a circle to avoid it." },
  { name: 'Exhort', danger: 'aoe', when: 'Players positioned above it',
    desc: 'Shouts into the air as players get knocked back and drained of their mana.' },
  { name: 'Caustic Phlegm', danger: 'adds', when: 'Throughout the fight',
    desc: 'Summons several mobs called Caustic Phlegm. They act like standard Jumper AI mobs, but can perform an attack which gives their target -25% Healing Efficiency.' },
  { name: 'Death Beams', danger: 'aoe', when: 'Throughout the fight',
    desc: 'Lifts its left hand and emits a loud noise, before 3 massive apocalyptic sigils with a skull symbol are summoned in the central path of the arena. They activate one after another. Players inside get a warning before the beams are summoned, dealing massive damage.' },
  { name: 'Blossoming Chaos', danger: 'adds', when: 'Below 70% HP', priority: true,
    desc: 'Raises its left hand as a sigil appears in the palm. Mayhem Imps, Bighorn Devils and Magma Hulks spawn on the bridge - but most importantly an Infernal Subjugate appears at the end of the bridge opposite Annihilation. The Infernal Subjugate can heal Annihilation quickly for a large amount.' },
  { name: 'Eyes of War', danger: 'adds', when: 'Throughout the fight',
    desc: "Bows down and puts its arms to the side of the portal as 2 Devil's Gazes and 4 Burning Irises are summoned to the sides of the arena symmetrically. They constantly fire beams of fire at players." },
  { name: 'New Sun', danger: 'phase', when: 'At 50% HP and again at 20% HP', priority: true,
    desc: "Annihilation's ultimate ability. Raises both of its arms and opens its mouth as it summons a ball of light from itself that gradually grows. This enemy is called the New Sun and travels down the bridge - it MUST be killed quickly or else all players participating in the fight will instantly die once it reaches its full size. New Sun can also rapidly shoot fireballs after it reaches a certain size. Additionally, two Infernal Subjugates spawn at the far-left and far-right sides of the arena. Aim for the centre - the hitbox stays small even as it grows." },
];

const MOBS = [
  { name: 'Annihilation', lvl: '250', note: 'The boss. Devil species - HP scales with party size and player levels.', boss: true },
  { name: 'Infernal Subjugate', lvl: '30', note: 'Heals Annihilation for massive amounts - TOP PRIORITY.', priority: true },
  { name: 'Mayhem Imp', lvl: '60', note: 'Imp AI - Implosion.' },
  { name: 'Burning Iris', lvl: '60', note: 'Devil Eye - beam attacks, knockback immune.' },
  { name: 'Bighorn Devil', lvl: '62', note: 'Incinerate, Meteor.' },
  { name: 'Magma Hulk', lvl: '65', note: 'Pulverize.' },
  { name: "Devil's Gaze", lvl: '65', note: 'Devil Eye - beam attacks, knockback immune.' },
  { name: 'Caustic Phlegm', lvl: '-', note: 'Jumper mob - attacks apply -25% Healing Efficiency.' },
  { name: 'New Sun', lvl: '-', note: 'The growing ball of light. Kill it before it reaches full size.', priority: true },
];

const CACHE_MYTHICS = [
  { name: 'Bloodbath', cls: 'Spear · Warrior' },
  { name: 'Resonance', cls: 'Relik · Shaman' },
  { name: 'Trance', cls: 'Wand · Mage' },
  { name: 'Hanafubuki', cls: 'Dagger · Assassin' },
  { name: 'Labyrinth', cls: 'Bow · Archer' },
];

const EXCLUSIVE_GEAR = [
  { name: 'Mephistophelian', note: 'Fabled Relik · Lv. 98' },
  { name: "Watchman's Vendetta", note: 'Fabled Bow · Lv. 105' },
  { name: 'Malevolent Urge', note: 'Fabled Wand · Lv. 103' },
  { name: 'Cnidarian Hellspawn', note: 'Legendary Helmet · Lv. 103' },
  { name: 'Syncope', note: 'Event-exclusive item' },
  { name: 'Adherence', note: 'Event-exclusive item' },
  { name: 'Blunt Force', note: 'Event-exclusive item' },
  { name: 'Third Clarion', note: 'Fabled Utility Trinket' },
];

const TIPS = [
  'Crafted Scrolls should be used in parties 20–30 seconds before the fight, alongside other consumables.',
  'Stay together as a team to receive supporting effects from other party members.',
  'During Cauterize Them All, move away from Annihilation to dodge the first set of meteors, then move closer to dodge the other two volleys.',
  'Move in a circle to prevent being hit by Apocalyptic Sigil.',
  'New Sun should be prioritised above all else. Aim for the centre as its hitbox is small despite it getting bigger. After the sun is destroyed, prioritise the Infernal Subjugates on the left and right sides.',
  'Infernal Subjugates should be prioritised as they can heal Annihilation by a massive amount.',
];

const TRIVIA = [
  'The event was originally planned to run once per week, but was changed to roughly every 3 days after feedback that the wait was too long.',
  'Annihilation is nicknamed "Annie" / "Anni" by the community because of its long name.',
  'Its texture is based on raw ground ostrich meat - the word "HELL" is hidden in the muscle fibres.',
  'It has a red boss bar, shared only with Bane of the Great Bridge, Her Majesty, Lesser Rifts and Anathema.',
  'Lore: around 900 AP it was supposedly driven back through the Portal singlehandedly by Bob. In the winter of 985 AP, the year after Bob\'s death, earthquakes around the Roots of Corruption alerted the province to its imminent reemergence. It was repelled again by the combined armies of Wynn, led from the front lines by Admiral Aegis of Detlas, Commander Takan of Nemract and General Eveni of Troms - although not without massive loss of life. Since 1000 AP it has begun to regularly attempt to reemerge.',
  'Multiple silhouetted Annihilations can be seen in the background of The Wartorn Palace raid - it is unknown whether the Annihilation fought by Bob, Admiral Aegis and the player are all the same being, or different members of the species.',
];

const DEATH_MESSAGES = [
  '{Player} became another casualty of War.',
  "Hellfire burns {Player}'s corpse.",
  '{Player} succumbed to madness.',
  '{Player} was annihilated.',
  '{Player} fell to inevitable extinction.',
  '{Player} was reduced to ashes.',
  "{Player}'s soul was extinguished.",
  '{Player} was entirely corrupted.',
];

// ---------------------------------------------------------------------------
// HP MODEL - anchored to the three documented data points
// ---------------------------------------------------------------------------
const HP_POINTS = [
  { level: 30, party: 1, hp: 300_000 },
  { level: 105, party: 1, hp: 30_000_000 },
  { level: 105, party: 10, hp: 185_000_000 },
];
const PER_LEVEL = Math.pow(HP_POINTS[1].hp / HP_POINTS[0].hp, 1 / (HP_POINTS[1].level - HP_POINTS[0].level));
const PARTY_STEP = (HP_POINTS[2].hp / HP_POINTS[1].hp - 1) / 9;

function estimateHp(level: number, party: number): number {
  const base = HP_POINTS[0].hp * Math.pow(PER_LEVEL, Math.max(0, level - 30));
  return Math.round(base * (1 + Math.max(0, party - 1) * PARTY_STEP));
}

const fmtHp = (n: number) =>
  n >= 1_000_000 ? `${(n / 1_000_000).toFixed(n >= 10_000_000 ? 0 : 1)}M`
  : n >= 1_000 ? `${Math.round(n / 1_000)}K` : String(n);

// Static reference - the three documented phase thresholds.
const PHASES = [
  { at: 70, label: 'Blossoming Chaos', hue: C.corrupt, note: 'Adds + healing Subjugate' },
  { at: 50, label: 'New Sun I', hue: C.info, note: 'Kill the sun or wipe' },
  { at: 20, label: 'New Sun II', hue: C.crimson, note: 'Second sun + 2 Subjugates' },
];

// ---------------------------------------------------------------------------
// UI
// ---------------------------------------------------------------------------
export default function Annihilation(props: { primaryColor: string }) {
  const [party, setParty] = createSignal(10);
  const [level, setLevel] = createSignal(105);

  const estimated = createMemo(() => estimateHp(level(), party()));

  const Stat = (p: { icon: any; label: string; value: string; hue: string }) => (
    <div class="relative overflow-hidden rounded-xl border p-3 flex flex-col gap-1"
      style={{ "border-color": `${p.hue}33`, background: `linear-gradient(155deg, ${p.hue}12, rgba(11,7,8,.85) 65%)` }}>
      <span class="text-[9px] font-black uppercase tracking-[0.18em] flex items-center gap-1.5" style={{ color: p.hue }}>
        {p.icon} {p.label}
      </span>
      <span class="text-[12px] text-slate-100 font-semibold leading-snug">{p.value}</span>
    </div>
  );

  const Panel = (p: { title: string; icon: any; hue: string; children: any; note?: string; right?: any }) => (
    <div class="relative rounded-2xl border overflow-hidden shadow-[0_18px_50px_-24px_rgba(0,0,0,.9)]"
      style={{ "border-color": `${p.hue}2e`, background: 'linear-gradient(170deg, rgba(20,13,16,.94), rgba(11,7,8,.96))' }}>
      <div class="absolute inset-x-0 top-0 h-px" style={{ background: `linear-gradient(90deg, transparent, ${p.hue}, transparent)` }} />
      <div class="flex items-center justify-between gap-3 px-5 py-3 border-b" style={{ "border-color": `${p.hue}22`, background: `${p.hue}0d` }}>
        <div class="flex items-center gap-2.5 min-w-0">
          <span style={{ color: p.hue }}>{p.icon}</span>
          <div class="min-w-0">
            <h3 class="text-[12px] font-black text-white uppercase tracking-[0.18em] leading-tight">{p.title}</h3>
            <Show when={p.note}><p class="text-[10px] text-[#8b7f86] font-semibold mt-0.5">{p.note}</p></Show>
          </div>
        </div>
        {p.right}
      </div>
      <div class="p-5 flex flex-col gap-3">{p.children}</div>
    </div>
  );

  return (
    <div class="h-full w-full animate-fade-in pb-14 flex flex-col gap-6 relative">
      <style>{`
.anni-scroll::-webkit-scrollbar{width:8px;height:8px}
.anni-scroll::-webkit-scrollbar-track{background:#140d10;border-radius:8px}
.anni-scroll::-webkit-scrollbar-thumb{background:linear-gradient(#b80000,#ff8a1f);border-radius:8px;border:2px solid #140d10}
.anni-scroll::-webkit-scrollbar-thumb:hover{background:linear-gradient(#ff3b47,#ffcf4d)}
.anni-lvl{-webkit-appearance:none;appearance:none;height:6px;border-radius:6px;outline:none;cursor:pointer;
background:linear-gradient(90deg,#4cc9f0,#c04bff)}
.anni-lvl::-webkit-slider-thumb{-webkit-appearance:none;width:16px;height:16px;border-radius:50%;
background:#fff;border:3px solid #c04bff;cursor:pointer}
.anni-lvl::-moz-range-thumb{width:16px;height:16px;border-radius:50%;background:#fff;border:3px solid #c04bff;cursor:pointer}
@keyframes anniPulse{0%,100%{opacity:.35}50%{opacity:.85}}
.anni-ember{animation:anniPulse 3.4s ease-in-out infinite}
`}</style>

      {/* ATMOSPHERE */}
      <div class="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
        <div class="absolute -top-40 -left-24 w-[520px] h-[520px] rounded-full blur-3xl anni-ember"
          style={{ background: 'radial-gradient(circle, rgba(184,0,0,.30), transparent 68%)' }} />
        <div class="absolute top-1/3 -right-32 w-[460px] h-[460px] rounded-full blur-3xl anni-ember"
          style={{ background: 'radial-gradient(circle, rgba(192,75,255,.20), transparent 68%)', "animation-delay": '1.2s' }} />
        <div class="absolute inset-0 opacity-[.28]"
          style={{ "background-image": 'radial-gradient(#2a1a1f 1px, transparent 1px)', "background-size": '22px 22px' }} />
      </div>

      {/* HEADER */}
      <div class="relative overflow-hidden rounded-2xl border border-[#ff3b47]/30 p-5 shadow-2xl"
        style={{ background: 'linear-gradient(120deg, rgba(184,0,0,.28), rgba(20,13,16,.92) 42%, rgba(192,75,255,.16))' }}>
        <div class="absolute inset-x-0 top-0 h-px" style={{ background: `linear-gradient(90deg, transparent, ${C.crimson}, ${C.ember}, ${C.corrupt}, transparent)` }} />
        <div class="flex flex-col sm:flex-row sm:items-center gap-4">
          <div class="p-3 rounded-xl shrink-0 border flex items-center justify-center"
            style={{ "background-color": `${props.primaryColor}26`, "border-color": `${props.primaryColor}66` }}>
            <img src="/wynncraft/Items/Element/fire.png" class="w-8 h-8 object-contain drop-shadow-lg" style={{ "image-rendering": 'pixelated' }} />
          </div>
          <div class="flex-1 min-w-0">
            <h2 class="text-2xl font-black text-white tracking-tight drop-shadow">Annihilation</h2>
            <p class="text-[13px] text-[#c9b8bd] font-semibold mt-0.5">
              Prelude to Annihilation - the Major World Event at the Corruption Portal, Roots of Corruption.
            </p>
          </div>
          <div class="flex flex-col items-start sm:items-end gap-1.5 shrink-0">
            <span class="text-[9px] font-black px-3 py-1.5 rounded-lg border uppercase tracking-[0.2em]"
              style={{ color: C.crimson, "border-color": `${C.crimson}55`, background: `${C.crimson}14` }}>
              Major World Event
            </span>
            <span class="text-[9px] font-bold uppercase tracking-[0.18em]" style={{ color: C.amber }}>
              Lv. 250 boss · 30 minute limit
            </span>
          </div>
        </div>
      </div>

      {/* AT A GLANCE */}
      <div class="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
        <Stat icon={<MapPin size={11} />} label="Location" hue={C.info} value="Corruption Portal · 313, -1289" />
        <Stat icon={<Clock size={11} />} label="Cadence" hue={C.amber} value="~Every 3 days · 30 min fight" />
        <Stat icon={<Users size={11} />} label="Party" hue={C.good} value="Up to 10 · Combat Lv. 30+" />
        <Stat icon={<Sword size={11} />} label="Deals" hue={C.ember} value="Thunder + Fire" />
        <Stat icon={<Shield size={11} />} label="Resists" hue={C.corrupt} value="Earth + Fire" />
        <Stat icon={<Skull size={11} />} label="Crowd control" hue={C.crimson} value="Knockback & Slowness immune · Blindness resistant" />
      </div>

      {/* HOW IT STARTS */}
      <Panel title="How the event starts" icon={<ScrollText size={15} />} hue={C.blood}
        note="Only one wave spawns - Annihilation itself, plus everything it summons.">
        <p class="text-[12px] text-[#c9b8bd] leading-relaxed">When the event is about to happen, this message appears in chat:</p>
        <div class="bg-black/50 border border-[#3a2a2f] rounded-lg p-3 text-[13px] font-wynncraft leading-relaxed">
          <span style={{ color: '#b80000' }}>Hateful echoes erupt from the Portal. Wynn faces Annihilation. Prepare to defend the province at the Corruption Portal in </span>
          <span style={{ color: '#ffff55' }}>(Time)</span>
          <span style={{ color: '#b80000' }}>!</span>
        </div>
        <ul class="list-disc list-inside flex flex-col gap-1.5 text-[12px] text-[#c9b8bd]">
          <li>Players are given <strong class="text-white">30 minutes</strong> to defeat Annihilation.</li>
          <li>Boss Health &amp; Damage scale with party size and the levels of the players in it.</li>
          <li>Known HP: <strong class="text-white">300,000</strong> (Lv. 30 solo) · <strong class="text-white">30,000,000</strong> (Lv. 105 solo) · <strong class="text-white">185,000,000</strong> (Lv. 105 × 10).</li>
          <li>The fight is meant for groups due to its extremely high HP at level 105 - lower levels can attempt it, but rewards are designed for endgame players.</li>
        </ul>
      </Panel>

      {/* BOSS HP ESTIMATOR */}
      <Panel title="Boss HP Estimator" icon={<Gauge size={15} />} hue={C.ember}
        note="HP scales with party size and the highest combat level in the party.">
        <div class="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* CONTROLS */}
          <div class="flex flex-col gap-4 rounded-xl border border-[#3a2a2f] bg-[#120b0e] p-4">
            <div class="flex flex-col gap-2">
              <span class="text-[10px] font-black uppercase tracking-[0.18em] text-[#8b7f86]">Party size</span>
              <div class="flex items-center gap-2">
                <button onClick={() => setParty(p => Math.max(1, p - 1))}
                  class="w-8 h-8 rounded-lg border border-[#3a2a2f] bg-[#1a1013] text-white font-black hover:border-[#ff8a1f]/60 transition-colors">−</button>
                <div class="flex-1 flex gap-1">
                  <For each={Array.from({ length: 10 }, (_, i) => i + 1)}>{n => (
                    <button onClick={() => setParty(n)}
                      class="flex-1 h-8 rounded-md text-[10px] font-black transition-all border"
                      style={n <= party()
                        ? { background: `linear-gradient(180deg, ${C.ember}, ${C.blood})`, color: '#fff', "border-color": `${C.ember}88` }
                        : { background: '#1a1013', color: '#6f636a', "border-color": '#2a1a1f' }}>
                      {n}
                    </button>
                  )}</For>
                </div>
                <button onClick={() => setParty(p => Math.min(10, p + 1))}
                  class="w-8 h-8 rounded-lg border border-[#3a2a2f] bg-[#1a1013] text-white font-black hover:border-[#ff8a1f]/60 transition-colors">+</button>
              </div>
            </div>
            <div class="flex flex-col gap-2">
              <div class="flex items-baseline justify-between">
                <span class="text-[10px] font-black uppercase tracking-[0.18em] text-[#8b7f86]">Highest combat level</span>
                <span class="text-sm font-black font-mono" style={{ color: C.corrupt }}>{level()}</span>
              </div>
              <input type="range" class="anni-lvl w-full" min="30" max="120" step="1"
                value={level()} onInput={e => setLevel(Number(e.currentTarget.value))} />
            </div>
          </div>

          {/* READOUT */}
          <div class="flex flex-col gap-3">
            <div class="rounded-xl border border-[#ff3b47]/30 bg-[#150d10] p-4 flex items-center justify-between gap-3">
              <div>
                <span class="text-[9px] font-black uppercase tracking-[0.16em] text-[#8b7f86]">Estimated boss HP</span>
                <p class="text-3xl font-black font-mono mt-0.5" style={{ color: C.crimson }}>{fmtHp(estimated())}</p>
              </div>
              <span class="text-[10px] font-mono font-bold text-[#8b7f86] text-right shrink-0">
                {party()} player{party() > 1 ? 's' : ''} · Lv. {level()}
              </span>
            </div>

            {/* STATIC PHASE REFERENCE */}
            <div class="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <For each={PHASES}>{p => (
                <div class="rounded-lg border p-2.5"
                  style={{ "border-color": `${p.hue}44`, background: `${p.hue}0d` }}>
                  <div class="flex items-baseline justify-between gap-2">
                    <span class="text-[11px] font-black" style={{ color: p.hue }}>{p.label}</span>
                    <span class="text-[10px] font-mono font-black" style={{ color: p.hue }}>{p.at}%</span>
                  </div>
                  <span class="text-[10px] text-[#8b7f86] font-semibold">{p.note}</span>
                </div>
              )}</For>
            </div>

            <div class="rounded-xl border border-[#ffcf4d]/25 bg-[#1a1408] p-3 flex items-start gap-2.5">
              <Info size={14} class="shrink-0 mt-0.5" style={{ color: C.amber }} />
              <p class="text-[11px] text-[#e8d9a8] leading-relaxed">
                HP is an <strong>estimate</strong> interpolated from the three documented values: 300K at Lv.30 solo,
                30M at Lv.105 solo, and 185M at Lv.105 with 10 players. Real HP varies depending on how large the party is and the levels of players in it.
              </p>
            </div>
          </div>
        </div>
      </Panel>

      {/* ABILITIES - always all of them */}
      <Panel title="Boss abilities" icon={<Flame size={15} />} hue={C.crimson}
        note="Every ability it can use - the trigger line tells you when it appears."
        right={
          <span class="shrink-0 text-[9px] font-black uppercase tracking-[0.16em] px-2 py-1 rounded border"
            style={{ color: C.ember, "border-color": `${C.ember}44`, background: `${C.ember}12` }}>
            {ABILITIES.length} abilities
          </span>
        }>
        <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
          <For each={ABILITIES}>{a => {
            const d = DANGER[a.danger];
            return (
              <div class={`relative rounded-xl border p-3.5 flex flex-col gap-2 ${d.border}`}
                style={{ background: `linear-gradient(160deg, ${d.hue}14, rgba(18,11,14,.92) 70%)` }}>
                <Show when={a.priority}>
                  <span class="absolute -top-2 left-3 text-[8px] font-black uppercase tracking-[0.18em] px-2 py-0.5 rounded-full flex items-center gap-1"
                    style={{ background: C.crimson, color: '#fff' }}>
                    <Crosshair size={9} /> Priority
                  </span>
                </Show>
                <div class="flex items-start justify-between gap-2">
                  <span class="text-[13px] font-black text-white leading-tight">{a.name}</span>
                  <span class={`text-[8px] font-black uppercase tracking-[0.16em] px-1.5 py-0.5 rounded shrink-0 ${d.tag} ${d.text}`}>{d.label}</span>
                </div>
                <Show when={a.when}>
                  <span class="text-[10px] font-bold" style={{ color: d.hue }}>{a.when}</span>
                </Show>
                <p class="text-[11px] text-[#c9b8bd] leading-relaxed">{a.desc}</p>
              </div>
            );
          }}</For>
        </div>
      </Panel>

      {/* PRIORITY + TIPS */}
      <div class="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div class="xl:col-span-5 flex flex-col gap-6">
          <Panel title="Kill order" icon={<Target size={15} />} hue={C.crimson} note="What to focus, in order, the moment it appears.">
            {[
              { n: 1, name: 'New Sun', hue: C.crimson, why: 'If it reaches full size, all players participating in the fight instantly die. Aim for the centre - the hitbox stays small.' },
              { n: 2, name: 'Infernal Subjugates', hue: C.ember, why: 'They heal Annihilation by a massive amount. After the sun dies, clear the left and right sides of the arena.' },
              { n: 3, name: 'Caustic Phlegm', hue: C.corrupt, why: 'Their attacks apply -25% Healing Efficiency, which quietly ruins your sustain.' },
              { n: 4, name: 'Eyes of War adds', hue: C.info, why: "Devil's Gazes and Burning Irises fire constant beams of fire from the arena sides." },
            ].map(row => (
              <div class="flex items-start gap-3 rounded-xl border p-3"
                style={{ "border-color": `${row.hue}33`, background: `linear-gradient(150deg, ${row.hue}10, rgba(18,11,14,.9))` }}>
                <span class="w-7 h-7 rounded-lg flex items-center justify-center text-[12px] font-black shrink-0"
                  style={{ background: row.hue, color: '#0b0708' }}>{row.n}</span>
                <div class="min-w-0">
                  <span class="text-[12px] font-black block" style={{ color: row.hue }}>{row.name}</span>
                  <span class="text-[11px] text-[#c9b8bd] leading-relaxed">{row.why}</span>
                </div>
              </div>
            ))}
          </Panel>

          <Panel title="Fight tips" icon={<AlertTriangle size={15} />} hue={C.amber}>
            <ul class="flex flex-col gap-2">
              <For each={TIPS}>{tip => (
                <li class="flex items-start gap-2.5 text-[12px] text-[#c9b8bd] leading-relaxed">
                  <Zap size={12} class="shrink-0 mt-1" style={{ color: C.amber }} />
                  <span>{tip}</span>
                </li>
              )}</For>
            </ul>
          </Panel>
        </div>

        <div class="xl:col-span-7">
          <Panel title="Mobs in the event" icon={<Skull size={15} />} hue={C.corrupt} note="Only one wave spawns - Annihilation itself, plus everything it summons.">
            <div class="overflow-x-auto anni-scroll">
              <table class="w-full text-left border-collapse min-w-[420px]">
                <thead>
                  <tr class="text-[9px] font-black uppercase tracking-[0.16em] text-[#8b7f86] border-b border-[#3a2a2f]">
                    <th class="py-2 pr-3 w-[34%]">Mob</th>
                    <th class="py-2 pr-3 w-[12%]">Level</th>
                    <th class="py-2">Notes</th>
                  </tr>
                </thead>
                <tbody>
                  <For each={MOBS}>{(m, i) => (
                    <tr class="border-b border-[#241619] last:border-0 align-top"
                      style={{ background: i() % 2 === 0 ? 'rgba(26,16,19,.55)' : 'transparent' }}>
                      <td class="py-2.5 pr-3">
                        <span class="text-[12px] font-bold flex items-center gap-1.5"
                          style={{ color: m.boss ? C.crimson : m.priority ? C.ember : '#e6dce0' }}>
                          {m.name}
                          <Show when={m.priority}><Crosshair size={10} style={{ color: C.ember }} /></Show>
                        </span>
                      </td>
                      <td class="py-2.5 pr-3 font-mono text-[11px] font-black" style={{ color: C.amber }}>{m.lvl}</td>
                      <td class="py-2.5 text-[11px] text-[#9c8f96] leading-snug">{m.note}</td>
                    </tr>
                  )}</For>
                </tbody>
              </table>
            </div>
          </Panel>
        </div>
      </div>

      {/* REWARDS */}
      <div class="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <Panel title="End rewards" icon={<Gift size={15} />} hue={C.good}>
          <div class="rounded-xl border p-3.5" style={{ "border-color": `${C.good}44`, background: `linear-gradient(150deg, ${C.good}12, rgba(18,11,14,.9))` }}>
            <span class="text-[10px] font-black uppercase tracking-[0.16em]" style={{ color: C.good }}>Guaranteed</span>
            <p class="text-[13px] text-white font-semibold mt-1">15,000 Combat XP</p>
            <p class="text-[11px] text-[#9c8f96] mt-0.5">The reward chest also contains 15–50 Liquid Emeralds.</p>
          </div>
          <div class="rounded-xl border p-3.5" style={{ "border-color": `${C.amber}44`, background: `linear-gradient(150deg, ${C.amber}12, rgba(18,11,14,.9))` }}>
            <span class="text-[10px] font-black uppercase tracking-[0.16em]" style={{ color: C.amber }}>Chest chance rolls</span>
            <div class="flex flex-wrap gap-1.5 mt-2">
              <For each={['Az Rune', 'Nii Rune', 'Uth Rune', 'Tol Rune', 'Ability Shards', 'Tier VI Powders', 'Broken Corrupted Dungeon Keys']}>{r => (
                <span class="text-[10px] font-bold px-2 py-1 rounded border" style={{ color: C.amber, "border-color": `${C.amber}44`, background: `${C.amber}12` }}>{r}</span>
              )}</For>
            </div>
          </div>
          <div class="rounded-xl border p-3.5" style={{ "border-color": `${C.corrupt}44`, background: `linear-gradient(150deg, ${C.corrupt}12, rgba(18,11,14,.9))` }}>
            <span class="text-[10px] font-black uppercase tracking-[0.16em] flex items-center gap-1.5" style={{ color: C.corrupt }}>
              <Sparkles size={11} /> Corrupted Cache - rare drop
            </span>
            <p class="text-[11px] text-[#c9b8bd] mt-1 leading-relaxed">
              Prelude to Annihilation is the only World Event that awards Corrupted Caches. Opening one is guaranteed to award
              <strong class="text-white"> one of five exclusive Mythic weapons</strong>.
            </p>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-1.5 mt-2.5">
              <For each={CACHE_MYTHICS}>{w => (
                <div class="rounded-lg border px-2.5 py-1.5" style={{ "border-color": '#aa00aa66', background: 'rgba(170,0,170,.12)' }}>
                  <span class="text-[11px] font-black block" style={{ color: '#e08ce0' }}>{w.name}</span>
                  <span class="text-[9px] font-bold uppercase tracking-[0.12em] text-[#8b7f86]">{w.cls}</span>
                </div>
              )}</For>
            </div>
          </div>
        </Panel>

        <Panel title="Event-exclusive items" icon={<Layers size={15} />} hue={C.info} note="These can only be obtained as rewards from this event.">
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <For each={EXCLUSIVE_GEAR}>{i => (
              <div class="rounded-lg border border-[#3a2a2f] bg-[#1a1013] p-2.5">
                <span class="text-[12px] font-bold text-white block leading-tight">{i.name}</span>
                <span class="text-[10px] text-[#8b7f86] font-semibold">{i.note}</span>
              </div>
            )}</For>
          </div>
          <div class="rounded-xl border p-3.5 mt-1" style={{ "border-color": `${C.good}33`, background: `${C.good}0d` }}>
            <span class="text-[10px] font-black uppercase tracking-[0.16em]" style={{ color: C.good }}>Exclusive ingredients</span>
            <div class="flex flex-wrap gap-1.5 mt-2">
              <For each={['Scorching Horn', 'Claw of Demise', 'Frenetic Heart']}>{ing => (
                <span class="text-[10px] font-bold px-2 py-1 rounded border" style={{ color: C.good, "border-color": `${C.good}44`, background: `${C.good}12` }}>{ing}</span>
              )}</For>
            </div>
          </div>
        </Panel>
      </div>

      {/* LORE */}
      <Panel title="Lore & trivia" icon={<ScrollText size={15} />} hue={C.corrupt}>
        <ul class="flex flex-col gap-2">
          <For each={TRIVIA}>{line => (
            <li class="flex items-start gap-2.5 text-[12px] text-[#c9b8bd] leading-relaxed">
              <span class="w-1.5 h-1.5 rounded-full shrink-0 mt-1.5" style={{ background: C.corrupt }} />
              <span>{line}</span>
            </li>
          )}</For>
        </ul>
        <div class="border-t border-[#3a2a2f] pt-3 mt-1">
          <span class="text-[10px] font-black uppercase tracking-[0.18em] text-[#8b7f86] flex items-center gap-1.5">
            <Info size={11} /> Death messages
          </span>
          <div class="flex flex-wrap gap-1.5 mt-2">
            <For each={DEATH_MESSAGES}>{line => (
              <span class="text-[10px] px-2 py-1 rounded border font-semibold"
                style={{ color: '#e8a3a9', "border-color": `${C.crimson}2e`, background: `${C.crimson}0d` }}>
                {line}
              </span>
            )}</For>
          </div>
        </div>
      </Panel>
    </div>
  );
}