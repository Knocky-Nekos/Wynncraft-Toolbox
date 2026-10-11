import { For, Show } from "solid-js";
import { Flame, Skull, Users, MapPin, Clock, Gift, Info, AlertTriangle, Sword, Shield, Sparkles, ScrollText } from "lucide-solid";

// Data
import { ABILITIES, MOBS, TIPS, TRIVIA, DEATH_MESSAGES } from "../_lang/eng/annihilation.json";

const CACHE_MYTHICS = [
	{ name: "Bloodbath", cls: "Spear - Warrior" },
	{ name: "Resonance", cls: "Relik - Shaman" },
	{ name: "Trance", cls: "Wand - Mage" },
	{ name: "Hanafubuki", cls: "Dagger - Assassin" },
	{ name: "Labyrinth", cls: "Bow - Archer" },
];

const EXCLUSIVE_GEAR = [
	{ name: "Mephistophelian", note: "Fabled Relik (Lv. 98)" },
	{ name: "Watchman's Vendetta", note: "Fabled Bow (Lv. 105)" },
	{ name: "Malevolent Urge", note: "Fabled Wand (Lv. 103)" },
	{ name: "Cnidarian Hellspawn", note: "Legendary Helmet (Lv. 103)" },
	{ name: "Syncope", note: "Exclusive item" },
	{ name: "Adherence", note: "Exclusive item" },
	{ name: "Blunt Force", note: "Exclusive item" },
	{ name: "Third Clarion", note: "Fabled Utility Trinket" },
];

const DANGER_STYLE: Record<string, { border: string; text: string; tag: string; label: string }> = {
	melee: { border: "border-rose-500/40", text: "text-rose-400", tag: "bg-rose-500/10", label: "MELEE" },
	aoe: { border: "border-amber-500/40", text: "text-amber-400", tag: "bg-amber-500/10", label: "AOE" },
	summons: { border: "border-fuchsia-500/40", text: "text-fuchsia-400", tag: "bg-fuchsia-500/10", label: "SUMMONS" },
	phase: { border: "border-cyan-500/40", text: "text-cyan-400", tag: "bg-cyan-500/10", label: "PHASE" },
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
				<span class="hidden md:flex items-center gap-2 text-[10px] font-bold px-3 py-1.5 rounded border border-rose-500/40 text-rose-400 bg-rose-500/10 uppercase tracking-widest">
					Major World Event
				</span>
			</div>

			{/* AT A GLANCE */}
			<div class="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
				<div class="bg-[#0f172a]/80 border border-[#1e293b]/80 rounded-xl p-3 flex flex-col gap-1">
					<span class="text-[10px] font-bold text-slate-500 uppercase tracking-widest flex items-center gap-1">
						<MapPin size={11} /> Location
					</span>
					<span class="text-xs text-slate-200 font-semibold">Corruption Portal, Roots of Corruption (313, -1289)</span>
				</div>
				<div class="bg-[#0f172a]/80 border border-[#1e293b]/80 rounded-xl p-3 flex flex-col gap-1">
					<span class="text-[10px] font-bold text-slate-500 uppercase tracking-widest flex items-center gap-1">
						<Clock size={11} /> Frequency
					</span>
					<span class="text-xs text-slate-200 font-semibold">~Once every 3 days • 30 min fight</span>
				</div>
				<div class="bg-[#0f172a]/80 border border-[#1e293b]/80 rounded-xl p-3 flex flex-col gap-1">
					<span class="text-[10px] font-bold text-slate-500 uppercase tracking-widest flex items-center gap-1">
						<Users size={11} /> Parties
					</span>
					<span class="text-xs text-slate-200 font-semibold">Up to 10 players • Lv. 30+</span>
				</div>
				<div class="bg-[#0f172a]/80 border border-[#1e293b]/80 rounded-xl p-3 flex flex-col gap-1">
					<span class="text-[10px] font-bold text-slate-500 uppercase tracking-widest flex items-center gap-1">
						<Skull size={11} /> Boss
					</span>
					<span class="text-xs text-slate-200 font-semibold">Annihilation (Lv. 250)</span>
				</div>
				<div class="bg-[#0f172a]/80 border border-[#1e293b]/80 rounded-xl p-3 flex flex-col gap-1">
					<span class="text-[10px] font-bold text-slate-500 uppercase tracking-widest flex items-center gap-1">
						<Sword size={11} /> Attack
					</span>
					<span class="text-xs text-slate-200 font-semibold">Thunder + Fire</span>
				</div>
				<div class="bg-[#0f172a]/80 border border-[#1e293b]/80 rounded-xl p-3 flex flex-col gap-1">
					<span class="text-[10px] font-bold text-slate-500 uppercase tracking-widest flex items-center gap-1">
						<Shield size={11} /> Defense
					</span>
					<span class="text-xs text-slate-200 font-semibold">Earth + Fire</span>
				</div>
			</div>

			{/* PRELUDE + SCALING */}
			<div class="grid grid-cols-1 xl:grid-cols-2 gap-6">
				<div class="bg-[#0f172a]/80 border border-[#1e293b]/80 rounded-xl p-5 flex flex-col gap-3">
					<h3 class="text-sm font-black text-white uppercase tracking-widest flex items-center gap-2">
						<ScrollText size={15} class="text-rose-400" /> How The Event Starts
					</h3>
					<p class="text-[13px] text-slate-300 leading-relaxed">When the event is about to happen, this message appears in chat:</p>
					<div class="bg-black/40 border border-[#222] rounded-lg p-3 text-[13px] font-wynncraft text-slate-200 leading-relaxed">
						<span class="text-[#b80000]">Hateful echoes erupt from the Portal. Wynn faces Annihilation. Prepare to defend the province at the Corruption Portal in</span>{" "}
						<span class="text-[#ffff55]">(Time)</span>!
					</div>
					<ul class="list-disc list-inside flex flex-col gap-1.5 text-[12px] text-slate-300">
						<li>
							Only <strong class="text-white">1 wave</strong> spawns - Annihilation itself.
						</li>
						<li>30 minutes to kill it. Boss Health & Damage scale with party size and the Highest Level Player.</li>
						<li>
							Known HP: <strong class="text-white">300,000</strong> (Lv.30 solo) • <strong class="text-white">30,000,000</strong> (Lv.105 solo) •{" "}
							<strong class="text-white">185,000,000</strong> (Lv.105 ×10).
						</li>
						<li>Crowd control: Immune to Knockback & Slowness, resistant to Blindness.</li>
					</ul>
				</div>
				<div class="bg-[#0f172a]/80 border border-[#1e293b]/80 rounded-xl p-5 flex flex-col gap-3">
					<h3 class="text-sm font-black text-white uppercase tracking-widest flex items-center gap-2">
						<AlertTriangle size={15} class="text-amber-400" /> Fight Tips
					</h3>
					<ul class="list-disc list-inside flex flex-col gap-1.5 text-[12px] text-slate-300">
						<For each={TIPS}>{(t) => <li>{t}</li>}</For>
					</ul>
				</div>
			</div>

			{/* ABILITIES */}
			<div class="bg-[#0f172a]/80 border border-[#1e293b]/80 rounded-xl p-5 flex flex-col gap-4">
				<h3 class="text-sm font-black text-white uppercase tracking-widest flex items-center gap-2">
					<Flame size={15} class="text-rose-400" /> Boss Attacks
				</h3>
				<div class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
					<For each={ABILITIES}>
						{(a) => {
							const s = DANGER_STYLE[a.danger || "aoe"];
							return (
								<div class={`bg-[#111] border ${s.border} rounded-lg p-3 flex flex-col gap-1.5`}>
									<div class="flex items-center justify-between gap-2">
										<span class="text-[13px] font-black text-white">{a.name}</span>
										<span class={`text-[9px] font-black uppercase tracking-widest px-1.5 py-0.5 rounded ${s.tag} ${s.text}`}>{s.label}</span>
									</div>
									<Show when={a.when}>
										<span class={`text-[10px] font-bold ${s.text}`}>{a.when}</span>
									</Show>
									<span class="text-[11px] text-slate-300 leading-relaxed">{a.desc}</span>
								</div>
							);
						}}
					</For>
				</div>
			</div>

			{/* MOBS */}
			<div class="bg-[#0f172a]/80 border border-[#1e293b]/80 rounded-xl p-5 flex flex-col gap-3">
				<h3 class="text-sm font-black text-white uppercase tracking-widest flex items-center gap-2">
					<Skull size={15} class="text-fuchsia-400" /> Mobs In The Event
				</h3>
				<div class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2">
					<For each={MOBS}>
						{(m) => (
							<div class="bg-[#111] border border-[#222] rounded-lg p-3 flex flex-col gap-0.5">
								<div class="flex items-center justify-between gap-2">
									<span class="text-[13px] font-bold text-slate-200">{m.name}</span>
									<span class="text-[10px] font-mono font-black text-rose-400">Lv. {m.lvl}</span>
								</div>
								<span class="text-[11px] text-slate-500">{m.note}</span>
							</div>
						)}
					</For>
				</div>
			</div>

			{/* REWARDS */}
			<div class="grid grid-cols-1 xl:grid-cols-2 gap-6">
				<div class="bg-[#0f172a]/80 border border-[#1e293b]/80 rounded-xl p-5 flex flex-col gap-3">
					<h3 class="text-sm font-black text-white uppercase tracking-widest flex items-center gap-2">
						<Gift size={15} class="text-emerald-400" /> End Rewards
					</h3>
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
								<For each={CACHE_MYTHICS}>
									{(w) => (
										<span class="text-[10px] font-bold px-2 py-1 rounded border border-[#aa00aa]/50 text-[#d673d6] bg-[#aa00aa]/10">
											{w.name} <span class="text-slate-400">({w.cls})</span>
										</span>
									)}
								</For>
							</div>
						</div>
					</div>
				</div>
				<div class="bg-[#0f172a]/80 border border-[#1e293b]/80 rounded-xl p-5 flex flex-col gap-3">
					<h3 class="text-sm font-black text-white uppercase tracking-widest flex items-center gap-2">
						<Sparkles size={15} class="text-cyan-400" /> Event-Exclusive Items
					</h3>
					<div class="grid grid-cols-1 md:grid-cols-2 gap-2">
						<For each={EXCLUSIVE_GEAR}>
							{(i) => (
								<div class="bg-[#111] border border-[#222] rounded-lg p-2.5 flex flex-col gap-0.5">
									<span class="text-[12px] font-bold text-slate-200">{i.name}</span>
									<span class="text-[10px] text-slate-500">{i.note}</span>
								</div>
							)}
						</For>
					</div>
					<div class="bg-[#111] border border-[#222] rounded-lg p-3">
						<span class="text-[11px] font-bold text-slate-400 uppercase">Exclusive Ingredients</span>
						<div class="flex flex-wrap gap-1.5 mt-2">
							<For each={["Scorching Horn", "Claw of Demise", "Frenetic Heart"]}>
								{(ing) => <span class="text-[10px] font-bold px-2 py-1 rounded border border-emerald-500/40 text-emerald-300 bg-emerald-500/10">{ing}</span>}
							</For>
						</div>
					</div>
				</div>
			</div>

			{/* LORE & TRIVIA */}
			<div class="bg-[#0f172a]/80 border border-[#1e293b]/80 rounded-xl p-5 flex flex-col gap-3">
				<h3 class="text-sm font-black text-white uppercase tracking-widest flex items-center gap-2">
					<Info size={15} class="text-indigo-400" /> Lore & Trivia
				</h3>
				<ul class="list-disc list-inside flex flex-col gap-1.5 text-[12px] text-slate-300">
					<For each={TRIVIA}>{(t) => <li>{t}</li>}</For>
				</ul>
				<div class="border-t border-[#1e293b] pt-3 flex flex-col gap-1">
					<span class="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Death Messages</span>
					<div class="flex flex-wrap gap-1.5 mt-1">
						<For each={DEATH_MESSAGES}>{(d) => <span class="text-[10px] text-rose-300/80 bg-rose-500/5 border border-rose-500/20 rounded px-2 py-1">{d}</span>}</For>
					</div>
				</div>
			</div>
		</div>
	);
}
