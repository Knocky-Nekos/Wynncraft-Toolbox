import { createSignal, createMemo, Show, For } from "solid-js";
import { Skull, MapPin, Users, KeyRound, Gift, Shield, Info, ChevronDown, ChevronUp } from "lucide-solid";

export interface Box {
	name: string;
	kind: "buff" | "debuff" | "mechanic";
	effects: string[];
}
export type Step = string | { n?: string; g?: string };
export interface Room {
	title: string;
	steps: Step[];
	boxes?: Box[];
	variant?: boolean;
}
export interface Loot {
	name: string;
	note?: string;
}
export interface Entry {
	id: string;
	name: string;
	kind?: string;
	minLevel: number;
	coords?: string;
	quest?: string;
	cost?: string;
	players?: string;
	boss: string;
	description: string;
	rooms: Room[];
	trivia?: string[];
	rewards?: { aspects?: string; tomes?: string[]; rotating?: string[]; bags?: string[]; weapons?: string[]; accessories?: string[] };
}

const KIND_STYLE: Record<Box["kind"], { border: string; text: string; tag: string; label: string }> = {
	buff: { border: "border-emerald-500/40", text: "text-emerald-400", tag: "bg-emerald-500/10", label: "BUFF" },
	debuff: { border: "border-rose-500/40", text: "text-rose-400", tag: "bg-rose-500/10", label: "DEBUFF" },
	mechanic: { border: "border-cyan-500/40", text: "text-cyan-400", tag: "bg-cyan-500/10", label: "MECHANIC" },
};

const [isGuildRaid, setIsGuildRaid] = createSignal(false);
const [showGeneralInfo, setShowGeneralInfo] = createSignal(false);

function RoomCard(props: { room: Room; idx: number; primaryColor: string }) {
	const visibleSteps = createMemo(() => {
		const guild = isGuildRaid();
		return props.room.steps
			.map((step) => {
				if (typeof step === "string") return { text: step, changed: false };
				if (guild && step.g !== undefined) return { text: step.g, changed: true };
				if (!guild && step.n !== undefined) return { text: step.n, changed: false };
				return null;
			})
			.filter((s): s is { text: string; changed: boolean } => s !== null);
	});
	return (
		<div class="bg-[#0f172a]/80 border border-[#1e293b]/80 rounded-xl p-4 flex flex-col gap-3">
			<div class="flex items-center gap-2.5">
				<span class="w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-black text-white shrink-0" style={{ "background-color": props.primaryColor }}>
					{props.idx + 1}
				</span>
				<span class="text-sm font-bold text-white">{props.room.title}</span>
			</div>
			<div class="flex flex-col gap-2">
				<For each={visibleSteps()}>
					{(step, si) => (
						<div class={`rounded-lg p-3 flex items-start gap-3 border transition-colors ${step.changed ? "bg-amber-500/10 border-amber-500/50" : "bg-[#111] border-[#222]"}`}>
							<span
								class={`w-5 h-5 rounded flex items-center justify-center text-[10px] font-black shrink-0 mt-0.5 border ${step.changed ? "bg-amber-500/20 border-amber-500/50 text-amber-300" : "bg-[#1e293b] border-[#333] text-slate-300"}`}
							>
								{si() + 1}
							</span>
							<span class={`text-[13px] leading-relaxed ${step.changed ? "text-amber-400 font-semibold" : "text-slate-300"}`}>{step.text}</span>
						</div>
					)}
				</For>
			</div>
			<Show when={props.room.boxes && props.room.boxes.length > 0}>
				<div class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2">
					<For each={props.room.boxes}>
						{(b) => (
							<div class={`bg-[#111] border ${KIND_STYLE[b.kind].border} rounded-lg p-3 flex flex-col gap-1.5`}>
								<div class="flex items-center justify-between gap-2">
									<span class={`text-[13px] font-black ${KIND_STYLE[b.kind].text}`}>{b.name}</span>
									<span class={`text-[9px] font-black uppercase tracking-widest px-1.5 py-0.5 rounded ${KIND_STYLE[b.kind].tag} ${KIND_STYLE[b.kind].text}`}>
										{KIND_STYLE[b.kind].label}
									</span>
								</div>
								<For each={b.effects}>{(eff) => <span class="text-[11px] text-slate-300 leading-snug">• {eff}</span>}</For>
							</div>
						)}
					</For>
				</div>
			</Show>
		</div>
	);
}
// Raid data
import {grootslangs, orphion, colossus, nameless, wartorn} from "../_lang/eng/raids.json"

//const RAIDS2: Entry[] = [grootslangs, orphion, colossus, nameless, wartorn];
const RAIDS = [grootslangs, orphion, colossus, nameless, wartorn];

// UI
export default function Raids(props: { primaryColor: string }) {
	const [selectedId, setSelectedId] = createSignal<string | null>(null);
	const selected = createMemo(() => RAIDS.find((e) => e.id === selectedId()) || RAIDS[0]);

	const roomGroups = createMemo(() => {
		const groups: { key: string; label: string | null; rooms: { room: any; idx: number }[] }[] = [];
		(selected().rooms || []).forEach((room:any, idx) => {
			const m = room.title.match(/^(Room \d+)/);
			const key = m && room.variants ? m[1] : `solo-${idx}`;
			let g = groups.find((x) => x.key === key);
			if (!g) {
				g = { key, label: m && room.variant ? `${m[1]} - you get ONE of these at random` : null, rooms: [] };
				groups.push(g);
			}
			g.rooms.push({ room, idx });
		});
		return groups;
	});

	return (
		<div class="h-full w-full animate-fade-in pb-12 flex flex-col gap-6">
			{/* PAGE HEADER */}
			<div class="flex items-center gap-4 bg-[#0f172a]/80 backdrop-blur-md border border-[#1e293b]/80 p-5 rounded-xl shadow-xl">
				<div class="p-3 rounded-lg shadow-inner text-white flex items-center justify-center" style={{ "background-color": `${props.primaryColor}33`, "border-color": props.primaryColor }}>
					<img src="/wynncraft/Filter/Type/weapons.webp" class="w-7 h-7 object-contain drop-shadow-md" />
				</div>
				<div class="flex-1">
					<h2 class="text-2xl font-bold text-slate-100 drop-shadow-md">Raids</h2>
					<p class="text-sm text-slate-400 font-semibold">Room by room walkthroughs, mechanics and loot for all {RAIDS.length} raids.</p>
				</div>
				<button
					onClick={() => setShowGeneralInfo(!showGeneralInfo())}
					class="flex items-center gap-2 px-4 py-2 bg-[#1e293b] hover:bg-[#2e3033] text-slate-200 text-xs font-bold rounded-lg border border-slate-600 transition-colors"
				>
					<Info size={14} /> {showGeneralInfo() ? "Hide General Info" : "General Raid Info"}
					{showGeneralInfo() ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
				</button>
			</div>

			{/* GENERAL INFO */}
			<Show when={showGeneralInfo()}>
				<div class="bg-[#0f172a]/80 border border-cyan-500/20 rounded-xl p-5 grid grid-cols-1 md:grid-cols-2 gap-4 text-sm text-slate-300 animate-fade-in">
					<div class="bg-[#111] border border-[#222] rounded-lg p-4">
						<h4 class="font-bold text-white mb-2 flex items-center gap-2">
							<Info size={14} class="text-cyan-400" /> Structure
						</h4>
						<p>
							Every raid = <strong class="text-white">3 Challenge Rooms + 1 Boss Room</strong>. After each challenge you enter a <strong class="text-white">Buff room</strong>: pick 1 of
							3 chests, each rolling one of the raid's buffs. A Blacksmith is present.
						</p>
						<p class="mt-2">
							Players above <strong class="text-white">Combat Level 65</strong> must join the <strong class="text-white">Raid Syndicate</strong> (Raid Chief, South wing of Silverbull
							HQ).
						</p>
					</div>
					<div class="bg-[#111] border border-[#222] rounded-lg p-4">
						<h4 class="font-bold text-white mb-2 flex items-center gap-2">
							<Gift size={14} class="text-amber-400" /> Reward Pulls
						</h4>
						<p>
							Challenge Completed Alive: <strong class="text-emerald-400">+1 Aspect +3 Reward pulls</strong>
						</p>
						<p class="mt-2">Challenge Completed Dead: +2 Reward</p>
						<p class="mt-3">Gambits Active: (1 = +1 A / +1 R) - (2 = +2 A / +3 R) - (3 = +3 A / +5 R)</p>
					</div>
					<div class="bg-[#111] border border-amber-500/30 rounded-lg p-4 md:col-span-2">
						<h4 class="font-bold text-amber-400 mb-2 flex items-center gap-2">
							<Shield size={14} /> Guild Raids
						</h4>
						<p>Harder version for parties of the same guild - the Raid Sigil turns into a flame.</p>
						<p class="mt-2">Mobs gain HP/damage, rooms get extra mechanics, bosses gain new attacks.</p>
						<p class="mt-3">
							Rewards: <strong class="text-amber-400">Season Rating, Aspects and Guild XP</strong>
						</p>
					</div>
				</div>
			</Show>

			<div class="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
				{/* LEFT: RAID LIST */}
				<div class="xl:col-span-4 2xl:col-span-3 flex flex-col gap-1.5 xl:max-h-[calc(100vh-160px)] xl:overflow-y-auto custom-scrollbar pr-1"style="position: sticky; top: 0;">
					<For each={RAIDS}>
						{(e) => (
							<button
								onClick={() => setSelectedId(e.id)}
								class={`flex flex-col gap-1 px-3 py-2.5 rounded-lg border text-left transition-all ${selected().id === e.id ? "bg-[#1e293b] border-slate-600 shadow-lg" : "bg-[#0f172a]/50 border-transparent hover:bg-[#1e293b]/60"}`}
								style={selected().id === e.id ? { "border-color": props.primaryColor } : {}}
							>
								<div class="flex items-center justify-between gap-2 w-full">
									<span class={`text-sm font-bold truncate ${selected().id === e.id ? "text-white" : "text-slate-300"}`}>{e.name}</span>
									<span
										class="text-[10px] font-mono font-black px-1.5 py-0.5 rounded border shrink-0"
										style={{ color: props.primaryColor, "border-color": `${props.primaryColor}55`, "background-color": `${props.primaryColor}15` }}
									>
										Lv. {e.minLevel}+
									</span>
								</div>
								<span class="text-[10px] text-slate-500 font-semibold truncate flex items-center gap-1.5">
									<Skull size={10} /> {e.boss}
								</span>
							</button>
						)}
					</For>
				</div>

				{/* RIGHT: DETAIL */}
				<div class="xl:col-span-8 2xl:col-span-9 flex flex-col gap-4">
					{/* HEADER */}
					<div class="bg-[#0f172a]/80 backdrop-blur-md border border-[#1e293b]/80 rounded-xl shadow-xl p-5 flex flex-col gap-3">
						<div class="flex items-center justify-between gap-4 flex-wrap">
							<h3 class="text-xl font-black text-white">{selected().name}</h3>
							<button
								onClick={() => setIsGuildRaid(!isGuildRaid())}
								class={`flex items-center gap-2 px-3 py-1.5 rounded-lg border text-xs font-bold transition-all ${isGuildRaid() ? "bg-amber-600/20 border-amber-500/50 text-amber-400 shadow-[0_0_10px_rgba(245,158,11,0.2)]" : "bg-[#111] border-[#333] text-slate-400 hover:border-amber-500/30 hover:text-amber-400"}`}
							>
								<Shield size={14} /> {isGuildRaid() ? "Guild Raid Mode: ON" : "Toggle Guild Raid"}
							</button>
						</div>
						<div class="flex flex-wrap gap-2">
							<Show when={selected().players}>
								<span class="text-[10px] font-bold px-2 py-1 rounded border border-slate-600 text-slate-300 bg-slate-600/10 flex items-center gap-1">
									<Users size={10} /> {selected().players}
								</span>
							</Show>
							<Show when={selected().cost}>
								<span class="text-[10px] font-bold px-2 py-1 rounded border border-amber-500/40 text-amber-400 bg-amber-500/10 flex items-center gap-1">
									<KeyRound size={10} /> {selected().cost}
								</span>
							</Show>
							<Show when={selected().coords}>
								<span class="text-[10px] font-bold px-2 py-1 rounded border border-slate-600 text-slate-300 bg-slate-600/10 flex items-center gap-1">
									<MapPin size={10} /> {selected().coords}
								</span>
							</Show>
							<Show when={selected().quest}>
								<span class="text-[10px] font-bold px-2 py-1 rounded border border-indigo-500/40 text-indigo-400 bg-indigo-500/10">Quest: {selected().quest}</span>
							</Show>
						</div>
						<p class="text-sm text-slate-300 leading-relaxed">{selected().description}</p>
						<div class="flex items-center gap-2 text-xs text-slate-400 border-t border-[#1e293b] pt-3">
							<Skull size={12} class="text-rose-400" /> <span class="font-bold text-slate-200">Boss:</span> {selected().boss}
						</div>
					</div>

					{/* ROOMS */}
					<For each={roomGroups()}>
						{(group) => (
							<Show when={group.rooms.length > 1} fallback={<RoomCard room={group.rooms[0].room} idx={group.rooms[0].idx} primaryColor={props.primaryColor} />}>
								<div class="flex flex-col gap-2">
									<span class="text-[10px] font-bold text-slate-500 uppercase tracking-widest px-1">{group.label}</span>
									<div class="grid grid-cols-1 xl:grid-cols-2 gap-4 items-start">
										<For each={group.rooms}>{(r) => <RoomCard room={r.room} idx={r.idx} primaryColor={props.primaryColor} />}</For>
									</div>
								</div>
							</Show>
						)}
					</For>

					{/* LOOT */}
					<Show when={selected().rewards}>
						<div class="bg-[#0f172a]/80 border border-[#1e293b]/80 rounded-xl p-5 flex flex-col gap-3">
							<h4 class="text-xs font-black text-slate-400 uppercase tracking-widest flex items-center gap-2">
								<Gift size={14} /> Rewards & Loot Tables
							</h4>
							<div class="grid grid-cols-1 md:grid-cols-2 gap-3">
								<Show when={selected().rewards?.aspects}>
									<div class="bg-[#111] border border-purple-500/30 rounded-lg p-3">
										<span class="text-[11px] font-bold text-purple-400 uppercase">Aspects</span>
										<p class="text-[12px] text-slate-300 mt-1">{selected().rewards?.aspects}</p>
									</div>
								</Show>
								<Show when={selected().rewards?.tomes && selected().rewards!.tomes!.length > 0}>
									<div class="bg-[#111] border border-cyan-500/30 rounded-lg p-3">
										<span class="text-[11px] font-bold text-cyan-400 uppercase">Mastery Tomes</span>
										<p class="text-[11px] text-slate-400 mt-1">Priority: Mythic &gt; Fabled &gt; Legendary</p>
										<div class="flex flex-wrap gap-1 mt-2">
											<For each={selected().rewards?.tomes}>{(t) => <span class="text-[10px] bg-cyan-500/10 text-cyan-300 px-1.5 py-0.5 rounded">{t}</span>}</For>
										</div>
									</div>
								</Show>
								<Show when={selected().rewards?.rotating && selected().rewards!.rotating!.length > 0}>
									<div class="bg-[#111] border border-amber-500/30 rounded-lg p-3">
										<span class="text-[11px] font-bold text-amber-400 uppercase">Weekly Rotating Pool</span>
										<div class="flex flex-wrap gap-1 mt-2">
											<For each={selected().rewards?.rotating}>{(r) => <span class="text-[10px] bg-amber-500/10 text-amber-300 px-1.5 py-0.5 rounded">{r}</span>}</For>
										</div>
									</div>
								</Show>
								<Show when={selected().rewards?.bags && selected().rewards!.bags!.length > 0}>
									<div class="bg-[#111] border border-emerald-500/30 rounded-lg p-3">
										<span class="text-[11px] font-bold text-emerald-400 uppercase">Crafter Bags</span>
										<p class="text-[11px] text-slate-400 mt-1">Stuffed / Packed / Varied bags containing:</p>
										<div class="flex flex-wrap gap-1 mt-2">
											<For each={selected().rewards?.bags}>{(b) => <span class="text-[10px] bg-emerald-500/10 text-emerald-300 px-1.5 py-0.5 rounded">{b}</span>}</For>
										</div>
									</div>
								</Show>
								<Show when={selected().rewards?.weapons && selected().rewards!.weapons!.length > 0}>
									<div class="bg-[#111] border border-rose-500/30 rounded-lg p-3">
										<span class="text-[11px] font-bold text-rose-400 uppercase">Raid Weapons</span>
										<div class="flex flex-wrap gap-1 mt-2">
											<For each={selected().rewards?.weapons}>{(w) => <span class="text-[10px] bg-rose-500/10 text-rose-300 px-1.5 py-0.5 rounded">{w}</span>}</For>
										</div>
									</div>
								</Show>
								<Show when={selected().rewards?.accessories && selected().rewards!.accessories!.length > 0}>
									<div class="bg-[#111] border border-indigo-500/30 rounded-lg p-3">
										<span class="text-[11px] font-bold text-indigo-400 uppercase">Accessories & Misc</span>
										<div class="flex flex-wrap gap-1 mt-2">
											<For each={selected().rewards?.accessories}>{(a) => <span class="text-[10px] bg-indigo-500/10 text-indigo-300 px-1.5 py-0.5 rounded">{a}</span>}</For>
										</div>
									</div>
								</Show>
							</div>
						</div>
					</Show>

					{/* TRIVIA */}
					<Show when={selected().trivia && selected().trivia!.length > 0}>
						<div class="bg-[#0f172a]/80 border border-[#1e293b]/80 rounded-xl p-5 flex flex-col gap-2">
							<h4 class="text-xs font-black text-slate-400 uppercase tracking-widest flex items-center gap-2">
								<Info size={14} /> Trivia & Hidden Details
							</h4>
							<ul class="list-disc list-inside flex flex-col gap-1.5 text-[12px] text-slate-300">
								<For each={selected().trivia}>{(t) => <li>{t}</li>}</For>
							</ul>
						</div>
					</Show>
				</div>
			</div>
		</div>
	);
}
