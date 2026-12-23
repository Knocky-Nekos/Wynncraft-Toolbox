import { createSignal, createMemo, Show, For } from 'solid-js';
import {
Flame, Skull, Users, MapPin, Clock, Gift, Info, AlertTriangle, Sword, Shield,
Sparkles, ScrollText, Target, Gauge, Crosshair, Layers, Zap, RotateCcw, Filter
} from 'lucide-solid';
import { KitStyles, Hero, Panel, Chip, Bullet } from './Kit';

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

const DANGER: Record<Danger, { label: string; hue: string }> = {
melee: { label: 'MELEE', hue: C.crimson },
aoe:   { label: 'AREA', hue: C.ember },
adds:  { label: 'SUMMONS', hue: C.corrupt },
phase: { label: 'PHASE', hue: C.info },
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

const PHASES = [
{ at: 70, label: 'Blossoming Chaos', hue: C.corrupt, note: 'Adds + healing Subjugate' },
{ at: 50, label: 'New Sun I', hue: C.info, note: 'Kill the sun or wipe' },
{ at: 20, label: 'New Sun II', hue: C.crimson, note: 'Second sun + 2 Subjugates' },
];

const PRESETS = [
{ label: 'Solo · 105', party: 1, level: 105 },
{ label: 'Trio · 105', party: 3, level: 105 },
{ label: 'Full · 120', party: 10, level: 120 },
];

const KILL_ORDER = [
{ n: 1, name: 'New Sun', hue: C.crimson, why: 'If it reaches full size, all players participating in the fight instantly die. Aim for the centre - the hitbox stays small.' },
{ n: 2, name: 'Infernal Subjugates', hue: C.ember, why: 'They heal Annihilation by a massive amount. After the sun dies, clear the left and right sides of the arena.' },
{ n: 3, name: 'Caustic Phlegm', hue: C.corrupt, why: 'Their attacks apply -25% Healing Efficiency, which quietly ruins your sustain.' },
{ n: 4, name: 'Eyes of War adds', hue: C.info, why: "Devil's Gazes and Burning Irises fire constant beams of fire from the arena sides." },
];

// ---------------------------------------------------------------------------
// UI
// ---------------------------------------------------------------------------
export default function Annihilation(props: { primaryColor: string; currentPlayer?: any }) {
const flat = () => (props.currentPlayer?.theme?.style || 'flat') === 'flat';
const [party, setParty] = createSignal(10);
const [level, setLevel] = createSignal(105);
const [dangerFilter, setDangerFilter] = createSignal<'all' | Danger>('all');

const estimated = createMemo(() => estimateHp(level(), party()));
const shownAbilities = createMemo(() =>
dangerFilter() === 'all' ? ABILITIES : ABILITIES.filter(a => a.danger === dangerFilter())
);
const clampLevel = (v: number) => Math.max(30, Math.min(120, Math.round(v) || 30));

const Fact = (p: { icon: any; label: string; value: string; hue: string }) => (
<div class="relative overflow-hidden rounded-xl border p-3 flex flex-col gap-1 kit-card"
style={{ 'border-color': `${p.hue}33`, background: `linear-gradient(155deg, ${p.hue}12, rgba(11,7,8,.88) 65%)` }}>
<span class="text-[9px] font-black uppercase tracking-[0.18em] flex items-center gap-1.5" style={{ color: p.hue }}>
{p.icon} {p.label}
</span>
<span class="text-[12px] text-slate-100 font-semibold leading-snug">{p.value}</span>
</div>
);

const seg = (on: boolean, hue: string) => on
? { 'border-color': `${hue}88`, background: `${hue}22`, color: '#fff' }
: { 'border-color': '#2a1a1f', background: '#140d10', color: '#8b7f86' };

return (
<div class={`w-full flex flex-col gap-5 pb-14 font-sans relative ${flat() ? 'anni-flat' : ''}`}>
<KitStyles />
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
@keyframes anniPulse{0%,100%{opacity:.3}50%{opacity:.7}}
.anni-ember{animation:anniPulse 3.4s ease-in-out infinite}
/* ---- FLAT: same colours, sharp corners. Scoped to .anni-flat ---- */
.anni-flat [class*="rounded"]{border-radius:0}
.anni-flat .kit-card:hover{transform:none}
.anni-flat .anni-scroll::-webkit-scrollbar-track{border-radius:0}
.anni-flat .anni-scroll::-webkit-scrollbar-thumb{border-radius:0}
.anni-flat .anni-lvl{border-radius:0}
.anni-flat .anni-lvl::-webkit-slider-thumb{border-radius:0}
.anni-flat .anni-lvl::-moz-range-thumb{border-radius:0}
`}</style>

{/* ATMOSPHERE */}
<div class="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
<div class="absolute -top-40 -left-24 w-[520px] h-[520px] rounded-full blur-3xl anni-ember"
style={{ background: 'radial-gradient(circle, rgba(184,0,0,.26), transparent 68%)' }} />
<div class="absolute top-1/3 -right-32 w-[460px] h-[460px] rounded-full blur-3xl anni-ember"
style={{ background: 'radial-gradient(circle, rgba(192,75,255,.16), transparent 68%)', 'animation-delay': '1.2s' }} />
</div>

{/* HERO */}
<Hero
img="/wynncraft/Items/Element/fire.png"
title="Annihilation"
sub="Prelude to Annihilation - the Major World Event at the Corruption Portal, Roots of Corruption."
accent={C.crimson}
badges={
<>
<Chip hue={C.crimson}>Major World Event</Chip>
<Chip hue={C.amber}>Lv. 250 boss</Chip>
<Chip hue={C.info}>30 minute limit</Chip>
<Chip hue={C.corrupt}>~Every 3 days</Chip>
</>
}
/>

{/* AT A GLANCE */}
<div class="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
<Fact icon={<MapPin size={11} />} label="Location" hue={C.info} value="Corruption Portal · 313, -1289" />
<Fact icon={<Clock size={11} />} label="Cadence" hue={C.amber} value="~Every 3 days · 30 min fight" />
<Fact icon={<Users size={11} />} label="Party" hue={C.good} value="Up to 10 · Combat Lv. 30+" />
<Fact icon={<Sword size={11} />} label="Deals" hue={C.ember} value="Thunder + Fire" />
<Fact icon={<Shield size={11} />} label="Resists" hue={C.corrupt} value="Earth + Fire" />
<Fact icon={<Skull size={11} />} label="Crowd control" hue={C.crimson} value="Knockback & Slowness immune · Blindness resistant" />
</div>

{/* HOW IT STARTS */}
<Panel title="How the event starts" icon={<ScrollText size={15} />} accent={C.blood} delay={60}
note="Only one wave spawns - Annihilation itself, plus everything it summons.">
<p class="text-[12px] text-slate-300 leading-relaxed">When the event is about to happen, this message appears in chat:</p>
<div class="bg-black/50 border border-[#3a2a2f] rounded-lg p-3 text-[13px] font-wynncraft leading-relaxed">
<span style={{ color: '#b80000' }}>Hateful echoes erupt from the Portal. Wynn faces Annihilation. Prepare to defend the province at the Corruption Portal in </span>
<span style={{ color: '#ffff55' }}>(Time)</span>
<span style={{ color: '#b80000' }}>!</span>
</div>
<ul class="flex flex-col gap-2">
<Bullet hue={C.amber}>Players are given <strong class="text-white">30 minutes</strong> to defeat Annihilation.</Bullet>
<Bullet hue={C.amber}>Boss Health &amp; Damage scale with party size and the levels of the players in it.</Bullet>
<Bullet hue={C.crimson}>Known HP: <strong class="text-white">300,000</strong> (Lv. 30 solo) · <strong class="text-white">30,000,000</strong> (Lv. 105 solo) · <strong class="text-white">185,000,000</strong> (Lv. 105 × 10).</Bullet>
<Bullet hue={C.info}>The fight is meant for groups due to its extremely high HP at level 105 - lower levels can attempt it, but rewards are designed for endgame players.</Bullet>
</ul>
</Panel>

{/* BOSS HP ESTIMATOR */}
<Panel title="Boss HP Estimator" icon={<Gauge size={15} />} accent={C.ember} delay={100}
note="HP scales with party size and the highest combat level in the party."
right={
<button onClick={() => { setParty(10); setLevel(105); }}
class="shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#3a2a2f] bg-[#140d10] text-[10px] font-black uppercase tracking-widest text-slate-300 hover:text-white transition-colors">
<RotateCcw size={12} /> Reset
</button>
}>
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
? { background: `linear-gradient(180deg, ${C.ember}, ${C.blood})`, color: '#fff', 'border-color': `${C.ember}88` }
: { background: '#1a1013', color: '#6f636a', 'border-color': '#2a1a1f' }}>
{n}
</button>
)}</For>
</div>
<button onClick={() => setParty(p => Math.min(10, p + 1))}
class="w-8 h-8 rounded-lg border border-[#3a2a2f] bg-[#1a1013] text-white font-black hover:border-[#ff8a1f]/60 transition-colors">+</button>
</div>
</div>

<div class="flex flex-col gap-2">
<div class="flex items-baseline justify-between gap-2">
<span class="text-[10px] font-black uppercase tracking-[0.18em] text-[#8b7f86]">Highest combat level</span>
<input type="number" min="30" max="120" value={level()}
onInput={e => setLevel(clampLevel(Number(e.currentTarget.value)))}
class="w-16 bg-[#1a1013] border border-[#3a2a2f] rounded px-2 py-1 text-right text-[12px] font-black font-mono outline-none focus:border-[#c04bff]"
style={{ color: C.corrupt }} />
</div>
<input type="range" class="anni-lvl w-full" min="30" max="120" step="1"
value={level()} onInput={e => setLevel(Number(e.currentTarget.value))} />
<div class="flex justify-between text-[9px] font-mono text-[#6f636a]"><span>30</span><span>120</span></div>
</div>

<div class="flex flex-wrap gap-1.5 pt-1 border-t border-[#2a1a1f]">
<span class="text-[9px] font-black uppercase tracking-widest text-[#6f636a] self-center mr-1">Presets</span>
<For each={PRESETS}>{p => (
<button onClick={() => { setParty(p.party); setLevel(p.level); }}
class="px-2.5 py-1 rounded-md border text-[10px] font-bold transition-colors"
style={seg(party() === p.party && level() === p.level, C.ember)}>
{p.label}
</button>
)}</For>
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

<div class="grid grid-cols-1 sm:grid-cols-3 gap-2">
<For each={PHASES}>{p => (
<div class="rounded-lg border p-2.5" style={{ 'border-color': `${p.hue}44`, background: `${p.hue}0d` }}>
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

{/* ABILITIES */}
<Panel title="Boss abilities" icon={<Flame size={15} />} accent={C.crimson} delay={140}
note="Every ability it can use - the trigger line tells you when it appears."
right={
<div class="flex items-center gap-1.5 flex-wrap justify-end">
<span class="text-[9px] font-black uppercase tracking-widest text-[#6f636a] flex items-center gap-1"><Filter size={10} /> Filter</span>
<button onClick={() => setDangerFilter('all')}
class="px-2 py-1 rounded-md border text-[9px] font-black uppercase tracking-widest transition-colors"
style={seg(dangerFilter() === 'all', C.amber)}>All {ABILITIES.length}</button>
<For each={Object.entries(DANGER) as [Danger, any][]}>{([k, d]) => (
<button onClick={() => setDangerFilter(k)}
class="px-2 py-1 rounded-md border text-[9px] font-black uppercase tracking-widest transition-colors"
style={seg(dangerFilter() === k, d.hue)}>{d.label}</button>
)}</For>
</div>
}>
<div class="grid grid-cols-1 md:grid-cols-2 gap-3">
<For each={shownAbilities()}>{a => {
const d = DANGER[a.danger];
return (
<div class="relative rounded-xl border p-3.5 flex flex-col gap-2 kit-card"
style={{ 'border-color': `${d.hue}45`, background: `linear-gradient(160deg, ${d.hue}14, rgba(18,11,14,.92) 70%)` }}>
<Show when={a.priority}>
<span class="absolute -top-2 left-3 text-[8px] font-black uppercase tracking-[0.18em] px-2 py-0.5 rounded-full flex items-center gap-1"
style={{ background: C.crimson, color: '#fff' }}>
<Crosshair size={9} /> Priority
</span>
</Show>
<div class="flex items-start justify-between gap-2">
<span class="text-[13px] font-black text-white leading-tight">{a.name}</span>
<span class="text-[8px] font-black uppercase tracking-[0.16em] px-1.5 py-0.5 rounded shrink-0"
style={{ color: d.hue, background: `${d.hue}1f` }}>{d.label}</span>
</div>
<Show when={a.when}><span class="text-[10px] font-bold" style={{ color: d.hue }}>{a.when}</span></Show>
<p class="text-[11px] text-slate-300 leading-relaxed">{a.desc}</p>
</div>
);
}}</For>
</div>
<Show when={shownAbilities().length === 0}>
<p class="text-[11px] text-[#8b7f86]">No abilities in that category.</p>
</Show>
</Panel>

{/* KILL ORDER + TIPS + MOBS */}
<div class="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
<div class="xl:col-span-5 flex flex-col gap-5">
<Panel title="Kill order" icon={<Target size={15} />} accent={C.crimson} delay={180}
note="What to focus, in order, the moment it appears.">
<For each={KILL_ORDER}>{row => (
<div class="flex items-start gap-3 rounded-xl border p-3"
style={{ 'border-color': `${row.hue}33`, background: `linear-gradient(150deg, ${row.hue}10, rgba(18,11,14,.9))` }}>
<span class="w-7 h-7 rounded-lg flex items-center justify-center text-[12px] font-black shrink-0"
style={{ background: row.hue, color: '#0b0708' }}>{row.n}</span>
<div class="min-w-0">
<span class="text-[12px] font-black block" style={{ color: row.hue }}>{row.name}</span>
<span class="text-[11px] text-slate-300 leading-relaxed">{row.why}</span>
</div>
</div>
)}</For>
</Panel>

<Panel title="Fight tips" icon={<AlertTriangle size={15} />} accent={C.amber} delay={220}>
<ul class="flex flex-col gap-2">
<For each={TIPS}>{tip => (
<li class="flex items-start gap-2.5 text-[12px] text-slate-300 leading-relaxed">
<Zap size={12} class="shrink-0 mt-1" style={{ color: C.amber }} />
<span>{tip}</span>
</li>
)}</For>
</ul>
</Panel>
</div>

<div class="xl:col-span-7">
<Panel title="Mobs in the event" icon={<Skull size={15} />} accent={C.corrupt} delay={200}
note="Only one wave spawns - Annihilation itself, plus everything it summons." bodyClass="p-0">
<div class="overflow-x-auto anni-scroll">
<table class="w-full text-left border-collapse min-w-[420px]">
<thead>
<tr class="text-[9px] font-black uppercase tracking-[0.16em] text-[#8b7f86] border-b border-[#3a2a2f]">
<th class="py-2 pl-4 pr-3 w-[34%]">Mob</th>
<th class="py-2 pr-3 w-[12%]">Level</th>
<th class="py-2 pr-4">Notes</th>
</tr>
</thead>
<tbody>
<For each={MOBS}>{(m, i) => (
<tr class="border-b border-[#241619] last:border-0 align-top"
style={{ background: i() % 2 === 0 ? 'rgba(26,16,19,.55)' : 'transparent' }}>
<td class="py-2.5 pl-4 pr-3">
<span class="text-[12px] font-bold flex items-center gap-1.5"
style={{ color: m.boss ? C.crimson : m.priority ? C.ember : '#e6dce0' }}>
{m.name}
<Show when={m.priority}><Crosshair size={10} style={{ color: C.ember }} /></Show>
</span>
</td>
<td class="py-2.5 pr-3 font-mono text-[11px] font-black" style={{ color: C.amber }}>{m.lvl}</td>
<td class="py-2.5 pr-4 text-[11px] text-[#9c8f96] leading-snug">{m.note}</td>
</tr>
)}</For>
</tbody>
</table>
</div>
</Panel>
</div>
</div>

{/* REWARDS */}
<div class="grid grid-cols-1 xl:grid-cols-2 gap-5 items-start">
<Panel title="End rewards" icon={<Gift size={15} />} accent={C.good} delay={240}>
<div class="rounded-xl border p-3.5" style={{ 'border-color': `${C.good}44`, background: `linear-gradient(150deg, ${C.good}12, rgba(18,11,14,.9))` }}>
<span class="text-[10px] font-black uppercase tracking-[0.16em]" style={{ color: C.good }}>Guaranteed</span>
<p class="text-[13px] text-white font-semibold mt-1">15,000 Combat XP</p>
<p class="text-[11px] text-[#9c8f96] mt-0.5">The reward chest also contains 15–50 Liquid Emeralds.</p>
</div>
<div class="rounded-xl border p-3.5" style={{ 'border-color': `${C.amber}44`, background: `linear-gradient(150deg, ${C.amber}12, rgba(18,11,14,.9))` }}>
<span class="text-[10px] font-black uppercase tracking-[0.16em]" style={{ color: C.amber }}>Chest chance rolls</span>
<div class="flex flex-wrap gap-1.5 mt-2">
<For each={['Az Rune', 'Nii Rune', 'Uth Rune', 'Tol Rune', 'Ability Shards', 'Tier VI Powders', 'Broken Corrupted Dungeon Keys']}>{r => (
<Chip hue={C.amber}>{r}</Chip>
)}</For>
</div>
</div>
<div class="rounded-xl border p-3.5" style={{ 'border-color': `${C.corrupt}44`, background: `linear-gradient(150deg, ${C.corrupt}12, rgba(18,11,14,.9))` }}>
<span class="text-[10px] font-black uppercase tracking-[0.16em] flex items-center gap-1.5" style={{ color: C.corrupt }}>
<Sparkles size={11} /> Corrupted Cache - rare drop
</span>
<p class="text-[11px] text-slate-300 mt-1 leading-relaxed">
Prelude to Annihilation is the only World Event that awards Corrupted Caches. Opening one is guaranteed to award
<strong class="text-white"> one of five exclusive Mythic weapons</strong>.
</p>
<div class="grid grid-cols-1 sm:grid-cols-2 gap-1.5 mt-2.5">
<For each={CACHE_MYTHICS}>{w => (
<div class="rounded-lg border px-2.5 py-1.5" style={{ 'border-color': '#aa00aa66', background: 'rgba(170,0,170,.12)' }}>
<span class="text-[11px] font-black block" style={{ color: '#e08ce0' }}>{w.name}</span>
<span class="text-[9px] font-bold uppercase tracking-[0.12em] text-[#8b7f86]">{w.cls}</span>
</div>
)}</For>
</div>
</div>
</Panel>

<Panel title="Event-exclusive items" icon={<Layers size={15} />} accent={C.info} delay={280}
note="These can only be obtained as rewards from this event.">
<div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
<For each={EXCLUSIVE_GEAR}>{i => (
<div class="rounded-lg border border-[#3a2a2f] bg-[#1a1013] p-2.5">
<span class="text-[12px] font-bold text-white block leading-tight">{i.name}</span>
<span class="text-[10px] text-[#8b7f86] font-semibold">{i.note}</span>
</div>
)}</For>
</div>
<div class="rounded-xl border p-3.5 mt-1" style={{ 'border-color': `${C.good}33`, background: `${C.good}0d` }}>
<span class="text-[10px] font-black uppercase tracking-[0.16em]" style={{ color: C.good }}>Exclusive ingredients</span>
<div class="flex flex-wrap gap-1.5 mt-2">
<For each={['Scorching Horn', 'Claw of Demise', 'Frenetic Heart']}>{ing => (
<Chip hue={C.good}>{ing}</Chip>
)}</For>
</div>
</div>
</Panel>
</div>

{/* LORE */}
<Panel title="Lore & trivia" icon={<ScrollText size={15} />} accent={C.corrupt} delay={320}>
<ul class="flex flex-col gap-2">
<For each={TRIVIA}>{line => <Bullet hue={C.corrupt}>{line}</Bullet>}</For>
</ul>
<div class="border-t border-[#3a2a2f] pt-3 mt-1">
<span class="text-[10px] font-black uppercase tracking-[0.18em] text-[#8b7f86] flex items-center gap-1.5">
<Info size={11} /> Death messages
</span>
<div class="flex flex-wrap gap-1.5 mt-2">
<For each={DEATH_MESSAGES}>{line => (
<span class="text-[10px] px-2 py-1 rounded border font-semibold"
style={{ color: '#e8a3a9', 'border-color': `${C.crimson}2e`, background: `${C.crimson}0d` }}>
{line}
</span>
)}</For>
</div>
</div>
</Panel>

<div class="flex items-center justify-center gap-2 pt-1 text-[9px] font-black uppercase tracking-[0.28em] text-slate-700">
<Flame size={11} /> Prelude to Annihilation · the game always has the final word
</div>
</div>
);
}