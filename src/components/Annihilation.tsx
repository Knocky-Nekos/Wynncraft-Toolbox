import { For, Show } from 'solid-js';
import { Flame, Skull, Users, MapPin, Clock, Gift, Info, AlertTriangle, Sword, Shield, Sparkles, ScrollText } from 'lucide-solid';

// DATA
const ABILITIES: { name: string; when?: string; desc: string; danger?: 'melee' | 'aoe' | 'adds' | 'phase' }[] = [
  { name: 'Rake', when: 'In melee range', danger: 'melee', desc: 'Smacks the player with its right hand for notable damage.' },
  { name: 'Flense', when: 'In melee range', danger: 'melee', desc: 'Smacks the player with its left hand for a large amount of damage.' },
  { name: 'Secare', when: 'In range, low HP', danger: 'melee', desc: 'Claps both hands together, afflicting massive damage.' },
  { name: 'Cauterize Masses', danger: 'aoe', desc: 'Raises its right index finger - 3 waves of 5 meteors rain down.' },
  { name: 'Cauterize Them All', danger: 'aoe', desc: '3 large meteors aimed at players rain down and explode into smaller meteors on impact for massive damage. Move AWAY for the first volley, then CLOSER for the other two.' },
  { name: 'Cleansing Inferno', danger: 'aoe', desc: 'Spews fire in 3 variations: an arc around itself (players close), down the center of the bridge, or long-ranged at players in the back.' },
  { name: 'Stoke the Blaze', danger: 'phase', desc: 'Creates a sigil between its horns, buffing its other abilities.' },
  { name: 'Apocalyptic Sigil', danger: 'aoe', desc: 'A red ring spawns on your spot and follows you, then stops and fires a red beam that rapidly chips HP if you stand inside. Keep moving in circles.' },
  { name: 'Exhort', when: 'Players above it', danger: 'aoe', desc: 'Shouts into the air - players get knocked back and drained of mana.' },
  { name: 'Caustic Phlegm', danger: 'adds', desc: 'Summons jumper mobs whose attacks apply -25% Healing Efficiency.' },
  { name: 'Death Beams', danger: 'aoe', desc: 'Lifts its left hand with a loud noise - 3 massive skull sigils appear on the central path and activate one after another. Massive damage inside.' },
  { name: 'Blossoming Chaos', when: 'Below 70% HP', danger: 'adds', desc: 'Spawns Mayhem Imps, Bighorn Devils and Magma Hulks on the bridge - and an Infernal Subjugate at the far end that rapidly heals Annihilation. Kill the Subjugate first!' },
  { name: 'Eyes of War', danger: 'adds', desc: "Bows down and summons 2 Devil's Gazes + 4 Burning Irises symmetrically on the arena sides, constantly firing beams at players." },
  { name: 'New Sun', when: 'At 50% HP and again at 20% HP', danger: 'phase', desc: 'Raises both arms and summons a growing ball of light that travels down the bridge. It MUST be killed quickly or ALL players instantly die at full size. Also spawns 2 Infernal Subjugates at the far-left and far-right. Aim for the center - the hitbox is small.' },
];

const MOBS = [
  { name: 'Annihilation', lvl: '250', note: 'The boss - Devil species, HP scales with party size & level' },
  { name: 'Infernal Subjugate', lvl: '30', note: 'Heals Annihilation for massive amounts - TOP PRIORITY' },
  { name: 'Mayhem Imp', lvl: '60', note: 'Imp AI - Implosion' },
  { name: 'Burning Iris', lvl: '60', note: 'Devil Eye - beam attacks, knockback immune' },
  { name: 'Bighorn Devil', lvl: '62', note: 'Incinerate, Meteor' },
  { name: 'Magma Hulk', lvl: '65', note: 'Pulverize' },
  { name: "Devil's Gaze", lvl: '65', note: 'Devil Eye - beam attacks, knockback immune' },
  { name: 'Caustic Phlegm', lvl: '-', note: 'Jumper mob - attacks apply -25% Healing Efficiency' },
  { name: 'New Sun', lvl: '-', note: 'The growing ball of light - kill before it reaches full size' },
];

const CACHE_MYTHICS = [
  { name: 'Bloodbath', cls: 'Spear - Warrior' },
  { name: 'Resonance', cls: 'Relik - Shaman' },
  { name: 'Trance', cls: 'Wand - Mage' },
  { name: 'Hanafubuki', cls: 'Dagger - Assassin' },
  { name: 'Labyrinth', cls: 'Bow - Archer' },
];

const EXCLUSIVE_GEAR = [
  { name: 'Mephistophelian', note: 'Fabled Relik (Lv. 98)' },
  { name: 'Watchman\'s Vendetta', note: 'Fabled Bow (Lv. 105)' },
  { name: 'Malevolent Urge', note: 'Fabled Wand (Lv. 103)' },
  { name: 'Cnidarian Hellspawn', note: 'Legendary Helmet (Lv. 103)' },
  { name: 'Syncope', note: 'Exclusive item' },
  { name: 'Adherence', note: 'Exclusive item' },
  { name: 'Blunt Force', note: 'Exclusive item' },
  { name: 'Third Clarion', note: 'Fabled Utility Trinket' },
];

const TIPS = [
  'Use crafted Scrolls 20-30 seconds before the fight, alongside other consumables.',
  'Stay together as a team to receive supporting effects from party members.',
  'During Cauterize Them All: move away for the first meteor volley, then closer for the next two.',
  'Move in circles to avoid being hit by Apocalyptic Sigil.',
  'New Sun is priority #1 - aim for its center. After it dies, switch to the Infernal Subjugates on the sides.',
  'Infernal Subjugates must die fast - they heal Annihilation for massive amounts.',
];

const TRIVIA = [
  'The event was originally planned to run once per week, but was changed to ~every 3 days after feedback that it was too long.',
  'Annihilation is nicknamed "Annie" / "Anni" by the community due to its long name.',
  'Its texture is based on raw ground ostrich meat - the word "HELL" is hidden in the muscle fibers.',
  'It has a red bossbar, shared only with Bane of the Great Bridge, Her Majesty, Lesser Rifts and Anathema.',
  'Lore: ~900 AP it was supposedly repelled singlehandedly by Bob; in 985 AP by the combined armies of Wynn led by Admiral Aegis; since 1000 AP it reemerges regularly.',
  'Multiple silhouetted Annihilations can be seen in the background of The Wartorn Palace raid - it is unknown if they are the same being.',
];

const DEATH_MESSAGES = [
  '{Player} became another casualty of War.',
  'Hellfire burns {Player}\'s corpse.',
  '{Player} was annihilated.',
  '{Player} fell to inevitable extinction.',
  '{Player} was reduced to ashes.',
  '{Player} was entirely corrupted.',
];

const DANGER_STYLE: Record<string, { border: string; text: string; tag: string; label: string }> = {
  melee: { border: 'border-rose-500/40', text: 'text-rose-400', tag: 'bg-rose-500/10', label: 'MELEE' },
  aoe: { border: 'border-amber-500/40', text: 'text-amber-400', tag: 'bg-amber-500/10', label: 'AOE' },
  adds: { border: 'border-fuchsia-500/40', text: 'text-fuchsia-400', tag: 'bg-fuchsia-500/10', label: 'SUMMONS' },
  phase: { border: 'border-cyan-500/40', text: 'text-cyan-400', tag: 'bg-cyan-500/10', label: 'PHASE' },
};

// UI
export default function Annihilation(props: { primaryColor: string }) {
  return (
    <div class="h-full w-full animate-fade-in pb-12 flex flex-col gap-6">
      {/* HEADER */}
      <div class="flex items-center gap-4 bg-[#0f172a]/80 backdrop-blur-md border border-rose-500/30 p-5 rounded-xl shadow-xl">
        <div class="p-3 rounded-lg shadow-inner text-white flex items-center justify-center" style={{ "background-color": `${props.primaryColor}33`, "border-color": props.primaryColor }}>
          <img src="/wynncraft/Items/Element/fire.png" class="w-7 h-7 object-contain drop-shadow-md" />
        </div>
        <div class="flex-1">
          <h2 class="text-2xl font-bold text-slate-100 drop-shadow-md">Annihilation</h2>
          <p class="text-sm text-slate-400 font-semibold">Prelude to Annihilation - the Major World Event at the Corruption Portal, Roots of Corruption.</p>
        </div>
        <span class="hidden md:flex items-center gap-2 text-[10px] font-bold px-3 py-1.5 rounded border border-rose-500/40 text-rose-400 bg-rose-500/10 uppercase tracking-widest">Major World Event</span>
      </div>

      {/* AT A GLANCE */}
      <div class="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
        <div class="bg-[#0f172a]/80 border border-[#1e293b]/80 rounded-xl p-3 flex flex-col gap-1">
          <span class="text-[10px] font-bold text-slate-500 uppercase tracking-widest flex items-center gap-1"><MapPin size={11} /> Location</span>
          <span class="text-xs text-slate-200 font-semibold">Corruption Portal, Roots of Corruption (313, -1289)</span>
        </div>
        <div class="bg-[#0f172a]/80 border border-[#1e293b]/80 rounded-xl p-3 flex flex-col gap-1">
          <span class="text-[10px] font-bold text-slate-500 uppercase tracking-widest flex items-center gap-1"><Clock size={11} /> Frequency</span>
          <span class="text-xs text-slate-200 font-semibold">~Once every 3 days • 30 min fight</span>
        </div>
        <div class="bg-[#0f172a]/80 border border-[#1e293b]/80 rounded-xl p-3 flex flex-col gap-1">
          <span class="text-[10px] font-bold text-slate-500 uppercase tracking-widest flex items-center gap-1"><Users size={11} /> Parties</span>
          <span class="text-xs text-slate-200 font-semibold">Up to 10 players • Lv. 30+</span>
        </div>
        <div class="bg-[#0f172a]/80 border border-[#1e293b]/80 rounded-xl p-3 flex flex-col gap-1">
          <span class="text-[10px] font-bold text-slate-500 uppercase tracking-widest flex items-center gap-1"><Skull size={11} /> Boss</span>
          <span class="text-xs text-slate-200 font-semibold">Annihilation (Lv. 250)</span>
        </div>
        <div class="bg-[#0f172a]/80 border border-[#1e293b]/80 rounded-xl p-3 flex flex-col gap-1">
          <span class="text-[10px] font-bold text-slate-500 uppercase tracking-widest flex items-center gap-1"><Sword size={11} /> Attack</span>
          <span class="text-xs text-slate-200 font-semibold">Thunder + Fire</span>
        </div>
        <div class="bg-[#0f172a]/80 border border-[#1e293b]/80 rounded-xl p-3 flex flex-col gap-1">
          <span class="text-[10px] font-bold text-slate-500 uppercase tracking-widest flex items-center gap-1"><Shield size={11} /> Defense</span>
          <span class="text-xs text-slate-200 font-semibold">Earth + Fire</span>
        </div>
      </div>

      {/* PRELUDE + SCALING */}
      <div class="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <div class="bg-[#0f172a]/80 border border-[#1e293b]/80 rounded-xl p-5 flex flex-col gap-3">
          <h3 class="text-sm font-black text-white uppercase tracking-widest flex items-center gap-2"><ScrollText size={15} class="text-rose-400" /> How The Event Starts</h3>
          <p class="text-[13px] text-slate-300 leading-relaxed">When the event is about to happen, this message appears in chat:</p>
          <div class="bg-black/40 border border-[#222] rounded-lg p-3 text-[13px] font-wynncraft text-slate-200 leading-relaxed">
            <span class="text-[#b80000]">Hateful echoes erupt from the Portal. Wynn faces Annihilation. Prepare to defend the province at the Corruption Portal in</span> <span class="text-[#ffff55]">(Time)</span>!
          </div>
          <ul class="list-disc list-inside flex flex-col gap-1.5 text-[12px] text-slate-300">
            <li>Only <strong class="text-white">1 wave</strong> spawns - Annihilation itself.</li>
            <li>30 minutes to kill it. Boss Health & Damage scale with party size and the Highest Level Player.</li>
            <li>Known HP: <strong class="text-white">300,000</strong> (Lv.30 solo) • <strong class="text-white">30,000,000</strong> (Lv.105 solo) • <strong class="text-white">185,000,000</strong> (Lv.105 ×10).</li>
            <li>Crowd control: Immune to Knockback & Slowness, resistant to Blindness.</li>
          </ul>
        </div>
        <div class="bg-[#0f172a]/80 border border-[#1e293b]/80 rounded-xl p-5 flex flex-col gap-3">
          <h3 class="text-sm font-black text-white uppercase tracking-widest flex items-center gap-2"><AlertTriangle size={15} class="text-amber-400" /> Fight Tips</h3>
          <ul class="list-disc list-inside flex flex-col gap-1.5 text-[12px] text-slate-300">
            <For each={TIPS}>{t => <li>{t}</li>}</For>
          </ul>
        </div>
      </div>

      {/* ABILITIES */}
      <div class="bg-[#0f172a]/80 border border-[#1e293b]/80 rounded-xl p-5 flex flex-col gap-4">
        <h3 class="text-sm font-black text-white uppercase tracking-widest flex items-center gap-2"><Flame size={15} class="text-rose-400" /> Boss Attacks</h3>
        <div class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
          <For each={ABILITIES}>{(a) => {
            const s = DANGER_STYLE[a.danger || 'aoe'];
            return (
              <div class={`bg-[#111] border ${s.border} rounded-lg p-3 flex flex-col gap-1.5`}>
                <div class="flex items-center justify-between gap-2">
                  <span class="text-[13px] font-black text-white">{a.name}</span>
                  <span class={`text-[9px] font-black uppercase tracking-widest px-1.5 py-0.5 rounded ${s.tag} ${s.text}`}>{s.label}</span>
                </div>
                <Show when={a.when}><span class={`text-[10px] font-bold ${s.text}`}>{a.when}</span></Show>
                <span class="text-[11px] text-slate-300 leading-relaxed">{a.desc}</span>
              </div>
            );
          }}</For>
        </div>
      </div>

      {/* MOBS */}
      <div class="bg-[#0f172a]/80 border border-[#1e293b]/80 rounded-xl p-5 flex flex-col gap-3">
        <h3 class="text-sm font-black text-white uppercase tracking-widest flex items-center gap-2"><Skull size={15} class="text-fuchsia-400" /> Mobs In The Event</h3>
        <div class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2">
          <For each={MOBS}>{(m) => (
            <div class="bg-[#111] border border-[#222] rounded-lg p-3 flex flex-col gap-0.5">
              <div class="flex items-center justify-between gap-2">
                <span class="text-[13px] font-bold text-slate-200">{m.name}</span>
                <span class="text-[10px] font-mono font-black text-rose-400">Lv. {m.lvl}</span>
              </div>
              <span class="text-[11px] text-slate-500">{m.note}</span>
            </div>
          )}</For>
        </div>
      </div>

      {/* REWARDS */}
      <div class="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <div class="bg-[#0f172a]/80 border border-[#1e293b]/80 rounded-xl p-5 flex flex-col gap-3">
          <h3 class="text-sm font-black text-white uppercase tracking-widest flex items-center gap-2"><Gift size={15} class="text-emerald-400" /> End Rewards</h3>
          <div class="grid grid-cols-1 gap-2">
            <div class="bg-[#111] border border-emerald-500/30 rounded-lg p-3">
              <span class="text-[11px] font-bold text-emerald-400 uppercase">Guaranteed</span>
              <p class="text-[12px] text-slate-300 mt-1">15,000 Combat XP + 15–50 Liquid Emeralds in the reward chest.</p>
            </div>
            <div class="bg-[#111] border border-amber-500/30 rounded-lg p-3">
              <span class="text-[11px] font-bold text-amber-400 uppercase">Chest Chance Rolls</span>
              <p class="text-[12px] text-slate-300 mt-1">Az / Nii / Uth / Tol Runes • Ability Shards • Tier VI Powders • Broken Corrupted Dungeon Keys.</p>
            </div>
            <div class="bg-[#111] border border-rose-500/30 rounded-lg p-3">
              <span class="text-[11px] font-bold text-rose-400 uppercase">Corrupted Cache (rare drop)</span>
              <p class="text-[12px] text-slate-300 mt-1 mb-2">Opening it guarantees ONE of five exclusive Mythic weapons (one per class):</p>
              <div class="flex flex-wrap gap-1.5">
                <For each={CACHE_MYTHICS}>{(w) => (
                  <span class="text-[10px] font-bold px-2 py-1 rounded border border-[#aa00aa]/50 text-[#d673d6] bg-[#aa00aa]/10">{w.name} <span class="text-slate-400">({w.cls})</span></span>
                )}</For>
              </div>
            </div>
          </div>
        </div>
        <div class="bg-[#0f172a]/80 border border-[#1e293b]/80 rounded-xl p-5 flex flex-col gap-3">
          <h3 class="text-sm font-black text-white uppercase tracking-widest flex items-center gap-2"><Sparkles size={15} class="text-cyan-400" /> Event-Exclusive Items</h3>
          <div class="grid grid-cols-1 md:grid-cols-2 gap-2">
            <For each={EXCLUSIVE_GEAR}>{(i) => (
              <div class="bg-[#111] border border-[#222] rounded-lg p-2.5 flex flex-col gap-0.5">
                <span class="text-[12px] font-bold text-slate-200">{i.name}</span>
                <span class="text-[10px] text-slate-500">{i.note}</span>
              </div>
            )}</For>
          </div>
          <div class="bg-[#111] border border-[#222] rounded-lg p-3">
            <span class="text-[11px] font-bold text-slate-400 uppercase">Exclusive Ingredients</span>
            <div class="flex flex-wrap gap-1.5 mt-2">
              <For each={['Scorching Horn', 'Claw of Demise', 'Frenetic Heart']}>{(ing) => (
                <span class="text-[10px] font-bold px-2 py-1 rounded border border-emerald-500/40 text-emerald-300 bg-emerald-500/10">{ing}</span>
              )}</For>
            </div>
          </div>
        </div>
      </div>

      {/* LORE & TRIVIA */}
      <div class="bg-[#0f172a]/80 border border-[#1e293b]/80 rounded-xl p-5 flex flex-col gap-3">
        <h3 class="text-sm font-black text-white uppercase tracking-widest flex items-center gap-2"><Info size={15} class="text-indigo-400" /> Lore & Trivia</h3>
        <ul class="list-disc list-inside flex flex-col gap-1.5 text-[12px] text-slate-300">
          <For each={TRIVIA}>{t => <li>{t}</li>}</For>
        </ul>
        <div class="border-t border-[#1e293b] pt-3 flex flex-col gap-1">
          <span class="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Death Messages</span>
          <div class="flex flex-wrap gap-1.5 mt-1">
            <For each={DEATH_MESSAGES}>{(d) => (
              <span class="text-[10px] text-rose-300/80 bg-rose-500/5 border border-rose-500/20 rounded px-2 py-1">{d}</span>
            )}</For>
          </div>
        </div>
      </div>
    </div>
  );
}