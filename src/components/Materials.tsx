import { createSignal, Show, For } from "solid-js";
import { ChevronDown, Wrench, Sparkles, Info } from "lucide-solid";

import { TOOL_TIERS, WOODCUTTING, MINING, FARMING, FISHING, SPECIAL_NODES } from "../_lang/eng/materials.json";

type Spot = { n?: string; c?: string; p: string; m?: string; note?: string };
type Mat = { name: string; level: string; tool: string; spots: Spot[] };

const KIND_COLORS: Record<string, string> = {
	Material: "text-emerald-400",
	"Meta-Ingredient": "text-fuchsia-400",
	Consumable: "text-pink-400",
	Key: "text-cyan-400",
	Trinket: "text-amber-400",
};

const MOB_COLORS: Record<string, string> = {
	None: "text-[#55ff55]",
	"Very Low": "text-[#9dff9d]",
	Low: "text-[#ffff55]",
	Medium: "text-[#ffaa00]",
	High: "text-[#ff7777]",
	"Very High": "text-[#ff5555]",
};

const TABS = [
	{ id: "Woodcutting", img: "/wynncraft/Filter/Gethering Type/Woodcutting.webp", color: "#22c55e" },
	{ id: "Mining", img: "/wynncraft/Filter/Gethering Type/Mining.webp", color: "#eab308" },
	{ id: "Farming", img: "/wynncraft/Filter/Gethering Type/Farming.webp", color: "#f97316" },
	{ id: "Fishing", img: "/wynncraft/Filter/Gethering Type/Fishing.webp", color: "#3b82f6" },
	{ id: "Special Nodes", img: "/wynncraft/Filter/Type/materials.webp", color: "#a855f7" },
];

const DATA: Record<string, Mat[]> = { Woodcutting: WOODCUTTING, Mining: MINING, Farming: FARMING, Fishing: FISHING };

const SpotLine = (props: { s: Spot }) => (
	<div class="flex flex-wrap items-baseline gap-x-2 leading-relaxed">
		<Show when={props.s.n}>
			<span class="text-[#ffaa00] font-bold">[{props.s.n}]</span>
		</Show>
		<Show when={props.s.c}>
			<span class="text-white font-bold font-mono">{props.s.c}</span>
		</Show>
		<span class="text-slate-300">{props.s.p}</span>
		<Show when={props.s.m}>
			<span class={`${MOB_COLORS[props.s.m!] || "text-slate-400"} font-semibold`}>[Mobs: {props.s.m}]</span>
		</Show>
		<Show when={props.s.note}>
			<span class="text-slate-500 italic">({props.s.note})</span>
		</Show>
	</div>
);

export default function Materials(props: { primaryColor: string }) {
	const [tab, setTab] = createSignal("Woodcutting");
	const [showTiers, setShowTiers] = createSignal(false);

	return (
		<div class="h-full w-full animate-fade-in pb-12 flex flex-col gap-6">
			{/* HEADER */}
			<div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-[#0f172a]/80 backdrop-blur-md border border-[#1e293b]/80 p-5 rounded-xl shadow-xl">
				<div class="flex items-center gap-4">
					<div class="p-3 rounded-lg shadow-inner text-white flex items-center justify-center" style={{ "background-color": `${props.primaryColor}33`, "border-color": props.primaryColor }}>
						<img src="/wynncraft/Filter/Type/materials.webp" class="w-7 h-7 object-contain drop-shadow-md" style={{ "image-rendering": "pixelated" }} />
					</div>
					<div>
						<h2 class="text-2xl font-bold text-slate-100 drop-shadow-md">Materials & Gathering</h2>
						<p class="text-sm text-slate-400 font-semibold">Complete node placement guide, coordinates, and tool requirements.</p>
					</div>
				</div>
			</div>

			{/* PRO TIP */}
			<div class="bg-indigo-500/10 border border-indigo-500/30 p-3 rounded-lg flex items-start gap-3 shadow-sm text-indigo-300 text-sm">
				<Info size={20} class="shrink-0 mt-0.5 text-indigo-400" />
				<p>
					<strong>Tip:</strong> It is highly recommended to reach Combat Level 120 before seriously grinding gathering and crafting, to unlock the highest tier resource nodes efficiently.
				</p>
			</div>

			{/* TOOL TIERS (toggleable list only - fully readable) */}
			<div class="bg-[#0f172a]/80 backdrop-blur-md border border-[#1e293b]/80 p-4 rounded-xl shadow-xl flex flex-col gap-3">
				<div class="flex items-center justify-between gap-3">
					<span class="flex items-center gap-2 text-sm font-bold text-white">
						<Wrench size={16} class="text-amber-400" /> Gathering Tool Tiers
					</span>
					<button onClick={() => setShowTiers(!showTiers())} class="flex items-center gap-1 text-xs font-bold text-slate-400 hover:text-white transition-colors shrink-0">
						<ChevronDown size={14} class={`transition-transform ${showTiers() ? "rotate-180" : ""}`} />
						{showTiers() ? "Hide Tool Tiers" : "All Tool Tiers"}
					</button>
				</div>
				<Show when={showTiers()}>
					<div class="flex flex-col gap-1.5">
						<For each={TOOL_TIERS}>
							{(t) => (
								<div class="bg-[#111] border border-[#222] rounded px-3 py-2 flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
									<span class="font-black text-xs w-10 shrink-0" style={{ color: props.primaryColor }}>
										T{t.tier}
									</span>
									<span class="text-white font-bold text-xs w-20 shrink-0">{t.name}</span>
									<span class="text-slate-400 font-mono text-[11px] w-16 shrink-0">
										({t.min}
										{t.next <= 132 ? `-${t.next}` : "+"})
									</span>
									<span class="text-slate-400 text-[11px] italic leading-relaxed">{t.source}</span>
								</div>
							)}
						</For>
					</div>
				</Show>
			</div>

			{/* TABS */}
			<div class="flex flex-wrap gap-2">
				<For each={TABS}>
					{(t) => (
						<button
							onClick={() => setTab(t.id)}
							class={`flex items-center gap-2.5 px-4 py-2.5 rounded-xl border transition-all font-bold text-sm ${tab() === t.id ? "bg-[#1e293b] text-white shadow-lg" : "bg-[#0f172a]/60 border-[#1e293b] text-slate-400 hover:text-slate-200 hover:border-slate-600"}`}
							style={tab() === t.id ? { "border-color": t.color } : {}}
						>
							<img src={t.img} class="w-6 h-6 object-contain drop-shadow-sm" />
							{t.id}
						</button>
					)}
				</For>
			</div>

			{/* PROFESSION TABLES */}
			<Show when={tab() !== "Special Nodes"}>
				<div class="bg-[#0f172a]/80 backdrop-blur-md border border-[#1e293b]/80 rounded-xl shadow-xl overflow-hidden">
					<div class="border-b border-[#1e293b] py-3 px-5 flex items-center gap-3" style={{ "background-color": `${TABS.find((x) => x.id === tab())?.color}12` }}>
						<img src={TABS.find((x) => x.id === tab())?.img} class="w-6 h-6 object-contain" />
						<h3 class="text-lg font-bold text-white tracking-wide">{tab()}</h3>
					</div>
					<div class="overflow-x-auto">
						<table class="w-full text-left text-sm border-collapse">
							<thead>
								<tr class="bg-[#1e293b]/50 text-[10px] font-bold text-slate-400 uppercase tracking-widest border-b border-[#1e293b]">
									<th class="py-2.5 pl-5 w-[14%]">Material</th>
									<th class="py-2.5 w-[56%]">Amount / Place / Mob density</th>
									<th class="py-2.5 w-[18%]">Suggested Tool</th>
									<th class="py-2.5 pr-5 w-[12%] text-center">Level</th>
								</tr>
							</thead>
							<tbody>
								<For each={DATA[tab()] || []}>
									{(mat, idx) => (
										<tr class={`border-b border-[#1e293b]/40 hover:bg-[#1e293b]/30 transition-colors align-top ${idx() % 2 === 0 ? "bg-[#0f172a]/40" : "bg-[#020617]/40"}`}>
											<td class="py-2.5 pl-5 font-bold text-white">{mat.name}</td>
											<td class="py-2.5 pr-4 text-xs font-mono flex flex-col gap-0.5">
												<For each={mat.spots}>{(s) => <SpotLine s={s} />}</For>
											</td>
											<td class="py-2.5 text-slate-400 font-semibold text-xs">{mat.tool}</td>
											<td class="py-2.5 pr-5 text-center font-bold font-mono text-[#55ff55]">{mat.level}</td>
										</tr>
									)}
								</For>
							</tbody>
						</table>
					</div>
				</div>
			</Show>

			{/* SPECIAL NODES: map + caption + refine + loot tables */}
			<Show when={tab() === "Special Nodes"}>
				<div class="grid grid-cols-1 xl:grid-cols-2 gap-6">
					<For each={SPECIAL_NODES}>
						{(node) => (
							<div class="bg-[#0f172a]/80 backdrop-blur-md border border-purple-500/30 rounded-xl shadow-xl overflow-hidden flex flex-col">
								<div class="border-b border-purple-500/30 py-3 px-5 flex items-center justify-between bg-purple-500/10">
									<div class="flex items-center gap-3">
										<Sparkles size={18} class="text-purple-400" />
										<h3 class="text-base font-bold text-purple-200 tracking-wide">{node.place}</h3>
									</div>
									<span class="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Lv. {node.level}</span>
								</div>
								<div class="p-4 flex flex-col gap-3">
									{/* BOX: MAP + CAPTION */}
									<div class="bg-[#111] border border-[#2e3033] rounded-lg p-3 flex flex-col gap-2">
										<img src={node.map} alt={`${node.place} minimap`} class="w-full rounded border border-[#222] bg-black/40" style={{ "image-rendering": "pixelated" }} />
										<span class="text-[11px] text-slate-400 leading-relaxed">{node.mapNote}</span>
									</div>
									{/* BOX: MATERIALS */}
									<div class="bg-[#111] border border-[#2e3033] rounded-lg p-3 flex flex-col gap-1">
										<span class="text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-0.5">Materials</span>
										<For each={node.materials}>{(line) => <span class="text-purple-200 font-bold text-xs">{line}</span>}</For>
									</div>
									{/* BOX: TOOL */}
									<div class="bg-[#111] border border-[#2e3033] rounded-lg p-3 flex items-center justify-between">
										<span class="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Tool</span>
										<span class="text-slate-300 text-xs font-semibold">{node.tool}</span>
									</div>
									{/* BOX: REFINE / TRADE */}
									<div class="bg-[#111] border border-[#2e3033] rounded-lg p-3 flex flex-col gap-1">
										<span class="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Refine / Trade</span>
										<span class="text-slate-300 text-xs font-mono">{node.refine}</span>
									</div>
									{/* BOX: LOOT NOTE (preserved texts) */}
									<Show when={node.lootText}>
										<div class="bg-[#111] border border-amber-500/30 rounded-lg p-3">
											<span class="text-amber-300 text-xs leading-relaxed">{node.lootText}</span>
										</div>
									</Show>
									{/* BOXES: LOOT TABLES */}
									<For each={node.lootTables || []}>
										{(table) => (
											<div class="bg-[#111] border border-[#2e3033] rounded-lg p-3 flex flex-col gap-1.5">
												<span class="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-0.5">{table.title}</span>
												<For each={table.entries}>
													{(e) => (
														<div class="flex items-center justify-between gap-2 text-[11px] border-b border-[#1a1a1a] last:border-0 pb-1 last:pb-0">
															<span class="text-slate-200 font-semibold">{e.name}</span>
															<span class="flex items-center gap-2 shrink-0">
																<span class="text-slate-400 font-mono">{e.chance}</span>
																<span class={`font-bold ${KIND_COLORS[e.kind] || "text-slate-400"}`}>{e.kind}</span>
															</span>
														</div>
													)}
												</For>
											</div>
										)}
									</For>
								</div>
							</div>
						)}
					</For>
				</div>
			</Show>
		</div>
	);
}
