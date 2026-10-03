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
	recLevel?: string;
	coords?: string;
	quest?: string;
	cost?: string;
	difficulty?: string;
	length?: string;
	secondChance?: string;
	players?: string;
	boss: string;
	description: string;
	rooms: Room[];
	loot?: Loot[];
	tomes?: string[];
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
import {grootslangs, orphion, colossus, nameless, wartorn} from "../_lang/eng/raids.json"
// RAID DATA
const grootslangs2: Entry = {
	id: "grootslangs",
	name: "Nest of the Grootslangs",
	kind: "raid",
	minLevel: 54,
	players: "4",
	quest: "The Worm Holes",
	cost: "1 Az Rune",
	coords: "-1977, -5661",
	boss: "Grootslang Wyrmling",
	description: "The first raid - a dug-out nest in the Olux Swamp ruins. Power-ups (Tier I→III) are offered after each challenge room.",
	rooms: [
		{
			title: "Room 1 - Slimey Platform",
			variant: true,
			steps: [
				"One player stands on the slimey platform and holds it for 60s.",
				{
					n: "A Toxic Slime spawns every 10s - kill it before it hatches or the platform becomes unholdable for 5s and the hold timer +5s.",
					g: "A Toxic Slime spawns every 6s (instead of 10s) - kill it before it hatches or the platform becomes unholdable for 5s and the hold timer +5s.",
				},
			],
		},
		{
			title: "Room 1 - Tower Defense",
			variant: true,
			steps: [
				"A tower rises on a random wool patch (yellow/blue/black/gray/red); at least one player must ride it (decays in 30s unheld).",
				{
					n: "Ground players kill Grootslang Whelps (every 5s) attacking the tower. Hold 60s.",
					g: "Ground players kill Grootslang Whelps (every 3s instead of 5s) attacking the tower. Hold 60s.",
				},
			],
		},
		{
			title: "Buff Room 1",
			steps: ["Choose one of three random Tier I power-ups."],
			boxes: [
				{ name: "Lightbearer", kind: "buff", effects: ["+25 Intelligence", "+20% Healing Efficiency"] },
				{ name: "Bioluminescent", kind: "buff", effects: ["+30% Elemental Damage"] },
				{ name: "Berserk", kind: "buff", effects: ["+75% Main Attack Damage", "+Explosive Impact Major ID"] },
				{ name: "Pestilent", kind: "buff", effects: ["+20 Strength", "+6,000/3s Poison", "+250/3s Life Steal"] },
				{ name: "Bedrock", kind: "buff", effects: ["+1,000 Health", "+10/3s Mana Steal", "+150/3s Life Steal"] },
			],
		},
		{
			title: "Room 2 - Slime Gathering",
			steps: [
				"Collect 10 Slimey Goo to build the tower:",
				"Puzzle: shoot the ceiling colors in the wall-pattern order (left→right), then jump across for 2 goo.",
				"Parkour: diagonal slime pads (movement spells DISABLED) for 1 goo.",
				"Battle: kill Encroaching Tunnelers for 1 goo each.",
			],
		},
		{
			title: "Buff Room 2",
			steps: ["Choose one of three random Tier II power-ups."],
			boxes: [
				{ name: "Lightbearer", kind: "buff", effects: ["+15/5s Mana Regen", "+40% Spell Damage"] },
				{ name: "Bioluminescent", kind: "buff", effects: ["+50% Main Attack Damage", "+50% Spell Damage"] },
				{ name: "Berserk", kind: "buff", effects: ["+25% Exploding", "+100% Sprint Regen", "+500 Main Attack Damage"] },
				{ name: "Pestilent", kind: "buff", effects: ["+25 Strength", "+9,000/3s Poison", "+12/3s Mana Steal"] },
				{ name: "Bedrock", kind: "buff", effects: ["+1,250 Health", "+300/3s Life Steal", "+350 to 700 Health Regen"] },
			],
		},
		{
			title: "Room 3 - Tunnel Traversal",
			variant: true,
			steps: [
				"One player takes the Heavy Hammer (slower, can't attack/cast): click cracks to break rocks and de-shell Grubs.",
				"The other three protect the hammer wielder. If the wielder dies, they respawn at the start.",
			],
		},
		{
			title: "Room 3 - Minibosses (2 layers)",
			variant: true,
			steps: [
				"Split 2 up / 2 down. Lower players kill minibosses to raise towers; upper players then kill the same boss to spawn the next lower platform.",
				"All 4 minibosses killed on BOTH layers completes the room. Both players dying on a layer = raid fail.",
			],
		},
		{
			title: "Buff Room 3",
			steps: ["Choose one of three random Tier III power-ups (Palisade is rare)."],
			boxes: [
				{ name: "Lightbearer", kind: "buff", effects: ["+40 Intelligence", "+35% Healing Efficiency", "+Transcendence Major ID"] },
				{ name: "Bioluminescent", kind: "buff", effects: ["+10 Str/Dex/Int/Def/Agi", "+50% Elemental Damage"] },
				{ name: "Berserk", kind: "buff", effects: ["+30 Strength", "+75% Main Attack Damage", "+500 Main Attack Damage"] },
				{ name: "Pestilent", kind: "buff", effects: ["+12,500/3s Poison", "+400/3s Life Steal", "+Plague Major ID"] },
				{ name: "Bedrock", kind: "buff", effects: ["+15/3s Mana Steal", "+450 to 900 Health Regen", "+Altruism Major ID"] },
				{ name: "Palisade (rare)", kind: "buff", effects: ["+300/3s Life Steal", "-50% 4th Spell Cost", "+Intangible Major ID"] },
			],
		},
		{
			title: "Boss - Grootslang Wyrmling",
			steps: [
				{
					n: "Weak to Fire; resists Earth/Thunder/Water. Segments buff the head - kill segments (also damages head).",
					g: "Weak to Fire; resists Earth/Thunder/Water. The Wyrmling has TWICE as many segments - kill segments (also damages head).",
				},
				{
					n: "Maw Rush, Tunnel, Surfshock (green sigils → stalagmites on shockwave), Slime Puddles (poison), Devour Prey, New Brood, Death Spiral, Cannibalize (heals + regains segments).",
					g: "Maw Rush & Tunnel now create shockwaves; Death Spiral adds red sigils + two shockwaves; Surfshock creates two extra shockwaves. Also Slime Puddles, Devour Prey, New Brood, Cannibalize.",
				},
				"Edge pits deal true damage and throw you back in. AoE/piercing shines here.",
			],
		},
	],
	tomes: ["Combat Mastery", "Defensive Mastery", "Expertise", "Mysticism", "Marathon"],
	rewards: {
		aspects: "Given separately from other pulls.",
		tomes: ["Combat Mastery", "Defensive Mastery", "Expertise", "Mysticism", "Marathon"],
		rotating: ["Wards", "Liquid Emeralds", "Emerald Blocks", "Powders", "Corkian Amplifiers", "Ability Shards"],
		bags: ["The Grootslang's Heart", "Ancient Spring Water", "Worm Sign", "Bioluminescent Moss", "Big Carapace", "Tacky Goop", "Rototilled Soil", "Secret Herb", "Slate Sheet", "Shiny Gravel"],
		weapons: ["Apex Predator", "Atavistic", "Extinction", "Eyes On All", "Homeorhesis", "Symbiont"],
		accessories: ["Charm of the Worm"],
	},
	trivia: [
		"This is the introductory raid; it has been confirmed there will be no more lower-level raids.",
		"The entrance existed since Gavel release but had no use until 1.20 - most players thought it was a Naga temple.",
		"In 2.1 Rekindled World, Tower Defense originally had 3 rising platforms, and Slime Gathering merged two cut rooms (Poisonous Centipede miniboss + pattern puzzles).",
		"The original boss fight was 5 Grootslang Wyrmlings that grew stronger as the arena shrank.",
	],
};

const orphion2: Entry = {
	id: "orphion",
	name: "Orphion's Nexus of Light",
	kind: "raid",
	minLevel: 79,
	players: "4",
	quest: "The Realm of Light",
	cost: "1 Uth Rune",
	coords: "-732, -6499",
	boss: "Orphion, Fading Light → The Parasite",
	description: "A raid of light and decay high above the clouds.",
	rooms: [
		{
			title: "Room 1 - Decaying Tower",
			steps: [
				"Hold the tower top for 60s (only ONE player on the tower; launchpads at corners).",
				{
					n: "Every 11s, 2 of 6 crystals spawn parasites - kill within 10s or the crystal decays and knocks the holder off.",
					g: "Every 7s (instead of 11s), 2 of 6 crystals spawn parasites - you only get 8s to kill them or the crystal decays and knocks the holder off.",
				},
			],
		},
		{
			title: "Buff Room 1",
			steps: ["Choose one of three random Tier I power-ups."],
			boxes: [
				{ name: "Cherubim", kind: "buff", effects: ["+45% Walk Speed", "+90% Main Attack Damage"] },
				{ name: "Seraphim", kind: "buff", effects: ["+20 Agility", "+25% Spell Damage", "+30% Reflection"] },
				{ name: "Ophanim", kind: "buff", effects: ["+30 Defence", "+30% Healing Efficiency"] },
				{ name: "Throne", kind: "buff", effects: ["+35 Intelligence", "+25% Elemental Damage"] },
				{ name: "Anti", kind: "buff", effects: ["+50% Exploding", "+50% Main Attack Range"] },
			],
		},
		{
			title: "Room 2 - Cloud Decay",
			variant: true,
			steps: [
				{
					n: "3 of 9 clouds get dark beams; after 8s Crystalline Decays spawn - kill all 3 within 30s.",
					g: "3 of 9 clouds get dark beams; after 8s Crystalline Decays spawn - kill all 3 within 25s (instead of 30s).",
				},
				"Repeat for 3/3 progress. +10 Jump Height; void fall = respawn after 5s.",
			],
		},
		{
			title: "Room 2 - Light Gathering",
			variant: true,
			steps: [
				"Deliver 10 Light Crystals to the center collector:",
				"Miniboss: kill the Athanatic Witness (2 crystals).",
				"Parkour: invisible platforms marked by gold blocks from above; movement spells disabled (1 crystal).",
				"Puzzle: survive 20s, Shift to fire light rays at Decay Atriums (2 crystals).",
			],
		},
		{
			title: "Buff Room 2",
			steps: ["Choose one of three random Tier II power-ups."],
			boxes: [
				{ name: "Cherubim", kind: "buff", effects: ["+475/3s Life Steal", "+100% Thorns", "+100% Reflection"] },
				{ name: "Seraphim", kind: "buff", effects: ["+20/5s Mana Regen", "+30% Spell Damage"] },
				{ name: "Ophanim", kind: "buff", effects: ["+30 Agility", "+25% Healing Efficiency", "+40% Health Regen"] },
				{ name: "Throne", kind: "buff", effects: ["+25/5s Mana Regen", "+15/3s Mana Steal"] },
				{ name: "Anti", kind: "buff", effects: ["+30 Strength", "+20,000/3s Poison"] },
			],
		},
		{
			title: "Room 3 - Light Tower",
			variant: true,
			steps: [
				{
					n: "One player carries the Light Crystal (blind to the moving Purifying Light pillar).",
					g: "One player carries the Light Crystal (blind to the moving Purifying Light pillar - it moves faster in Guild Raids).",
				},
				{
					n: "Teammates stand in the pillar (highlighted yellow for the Holder) to fill the progress bar; mobs spawn constantly.",
					g: "Teammates stand in the pillar (highlighted yellow for the Holder) to fill the progress bar; mobs respawn faster and in larger numbers.",
				},
				"Complete 3 floors.",
			],
		},
		{
			title: "Room 3 - Invisible Maze",
			variant: true,
			steps: ["Holder sees the path and leaves a sparkle trail; party follows.", "3 checkpoints: ALL stand on them; then 2 extra platforms need 2 players (twice).", "Reach the Overseer."],
		},
		{
			title: "Buff Room 3",
			steps: ["Choose one of three random Tier III power-ups (Neophyte is rare)."],
			boxes: [
				{ name: "Cherubim", kind: "buff", effects: ["+20 All Skill Points"] },
				{ name: "Seraphim", kind: "buff", effects: ["+30 Dexterity", "+Sorcery Major ID"] },
				{ name: "Ophanim", kind: "buff", effects: ["+3,500 Health", "+600 Health Regen"] },
				{ name: "Throne", kind: "buff", effects: ["+50 Intelligence", "+Transcendence Major ID"] },
				{ name: "Anti", kind: "buff", effects: ["+50 Defense", "+300% Sprint", "+Explosive Impact Major ID"] },
				{ name: "Neophyte (rare)", kind: "buff", effects: ["+150% Main Attack Range", "+30/3s Mana Steal", "-50 tier Attack Speed"] },
			],
		},
		{
			title: "Boss - Orphion, Fading Light",
			steps: [
				"Knock the Parasite off Orphion's body.",
				"Ram, Light Expulsion, Light Cross, Wild Charge (<90%), Bellowing Eclipse (<70%).",
				"<50%: Solar Shower - sun grows then collapses into a black hole that pulls everyone in.",
				"<45%: Lightning Crash - rings smite mites; players in rings get mana-regen debuff / freeze.",
				{ g: "ALL of Orphion's attacks (except Solar Shower's black hole stage) also reduce max HP for 10 seconds." },
			],
		},
		{
			title: "Boss - The Parasite",
			steps: [
				"Power Struggle: dodge the lunge or get OVERTAKEN - cast the on-screen spell combo correctly to resist control.",
				"Parasite releases you when it loses 10% HP. Last-alive overtaken player gets a 5-input combo.",
				"Toxin Bomb: large projectile bounces around arena.",
				{
					g: "Parasite projectiles can inflict Festerance (name turns purple) - after a while the afflicted player takes heavy damage and releases a ring of projectiles that spreads Festerance.",
				},
			],
		},
	],
	tomes: ["Combat Mastery", "Expertise"],
	rewards: {
		aspects: "Given separately from other pulls.",
		tomes: ["Combat Mastery", "Expertise"],
		rotating: ["Wards", "Liquid Emeralds", "Emerald Blocks", "Powders", "Corkian Amplifier III", "Ability Shards"],
		bags: ["Giant Petal", "Je Ne Sais Quoi", "Purest Prism", "Cloudtwine", "Fluid Light", "Helio Wing", "Marble Statuette", "Zealous Illuminator", "Parasitic Chitin", "Antler Fragment"],
		weapons: ["Athanasia", "Cacophony", "Metamorphosis", "Provenance", "Reckoning", "Veneration"],
		accessories: ["Charm of the Light"],
	},
	trivia: [
		'The Invisible Maze room is nicknamed "Pog Room" by the community because of how the Overseer looks.',
		'Orphion\'s title before "Light Incarnate" was "The Light Beast" - it briefly flickered to "The Dark Beast" due to the Parasite.',
		"During Solar Shower, Orphion is trying to burn the Parasite off; the Parasite collapses the sun into the black hole.",
		"Several light mobs have dark counterparts (Antumbral Haze / Umbral Haze, Ghostly Light / Ghostly Shadow).",
	],
};

const colossus2: Entry = {
	id: "colossus",
	name: "The Canyon Colossus",
	kind: "raid",
	minLevel: 95,
	players: "4",
	quest: "The Breaking Point",
	cost: "1 Tol Rune",
	coords: "721, -4452",
	boss: "The Canyon Colossus",
	description: "The Great Protector of the Canyon of the Lost. Multi-shard arena boss fight.",
	rooms: [
		{
			title: "Room 1 - 2 Platforms",
			variant: true,
			steps: [
				"Hold upper AND lower platforms simultaneously (60s each). Upper door only opens while upper is held.",
				{
					n: "If not both held: Security System spikes (40% true HP) - cancel by holding both again before spikes fire.",
					g: "If not both held: Security System spikes deal 65% true HP (instead of 40%) - cancel by holding both again before spikes fire.",
				},
			],
		},
		{
			title: "Room 1 - Lava Lake",
			variant: true,
			steps: [
				{
					n: "Cool overflowing lava flows with pond water before the window ends (5 penalties = raid fail).",
					g: "Cool overflowing lava flows with pond water before the window ends (5 penalties = raid fail) - flows overflow faster after one is cooled.",
				},
				"Stand on the forming platform to keep its timer running; kill the miniboss that speeds up lava spawns.",
			],
		},
		{
			title: "Buff Room 1",
			steps: ["Choose one of three random Tier I power-ups."],
			boxes: [
				{ name: "Intrepid", kind: "buff", effects: ["+40% Walk Speed", "+30% Stealing", "+Greed Major ID"] },
				{ name: "Stonewalker", kind: "buff", effects: ["+20 Strength", "+700 Main Attack Damage", "+100% Thorns"] },
				{ name: "Giant", kind: "buff", effects: ["+10 Strength", "+40 Defence"] },
				{ name: "Elder", kind: "buff", effects: ["+30 Agility", "+25% Spell Damage", "+100% Reflection"] },
				{ name: "Boulderbreaker", kind: "buff", effects: ["+20 Dexterity", "+300/3s Life Steal"] },
			],
		},
		{
			title: "Room 2 - Labyrinth",
			variant: true,
			steps: [
				"4 colored carpet paths; one player can take the wings to fly and spot the exit (ring of sparkles) and call it out.",
				"Fight Stone Golem minibosses blocking passages; all players stand in the exit circle.",
			],
		},
		{
			title: "Room 2 - Golem Escort",
			variant: true,
			steps: [
				"Activate the Inert Stone Golem and escort it (golem dies = raid fail).",
				{ g: "The Stone Golems start with half the health they have normally." },
				"Blue doors = player lever; green doors = golem platform switch.",
				"Halfway a 2nd golem wakes and paths cross-switch - split up and bring BOTH golems to the end.",
			],
		},
		{
			title: "Buff Room 2",
			steps: ["Choose one of three random Tier II power-ups."],
			boxes: [
				{ name: "Intrepid", kind: "buff", effects: ["+250 Health Regen", "+20% Health Regen", "+Altruism Major ID"] },
				{ name: "Stonewalker", kind: "buff", effects: ["+30 Strength", "+100% Main Attack Damage", "+50% Exploding"] },
				{ name: "Giant", kind: "buff", effects: ["+3,000 Health", "+400 Health Regen"] },
				{ name: "Elder", kind: "buff", effects: ["+40 Intelligence", "+12/5s Mana Regen", "+30% Elemental Damage"] },
				{ name: "Boulderbreaker", kind: "buff", effects: ["+25 Agility", "+30% Spell Damage", "+35% Walk Speed"] },
			],
		},
		{
			title: "Room 3 - Binding Seal",
			steps: [
				"DEFEND ASTAL (5 HP) from meteors: stand in the sigil behind him and Shift-shoot them down.",
				"Complete 4 sigils: Primeval Machine (kill), Boulder Rush (carry Invigorating Flame - no spells/mobility), Parkour up the right hand (Flame), Agate Axon (2-phase kill).",
			],
		},
		{
			title: "Buff Room 3",
			steps: ["Choose one of three random Tier III power-ups (Cirrus is rare)."],
			boxes: [
				{ name: "Intrepid", kind: "buff", effects: ["+25 Defence", "+25% Healing Efficiency", "+5% Weaken Enemy"] },
				{ name: "Stonewalker", kind: "buff", effects: ["+1,500 Main Attack Damage", "+100% Main Attack Damage", "+Explosive Impact Major ID"] },
				{ name: "Giant", kind: "buff", effects: ["+4,000 Health", "+500 Health Regen", "+20% Health Regen"] },
				{ name: "Elder", kind: "buff", effects: ["+18/5s Mana Regen", "+30% Spell Damage", "+30% Elemental Damage"] },
				{ name: "Boulderbreaker", kind: "buff", effects: ["+30 Strength", "+30 Dexterity", "+80% Main Attack Damage"] },
				{ name: "Cirrus (rare)", kind: "buff", effects: ["+30 Agility", "+15 Jump Height", "+30% Healing Efficiency"] },
			],
		},
		{
			title: "Boss - The Canyon Colossus",
			steps: [
				"Multi-shard arena; resists Earth/Fire; immune knockback.",
				{
					n: "Colossal Sweep (red shards = sword path), Titanic Headbutt, Neural Shedding, Sword Slam (platforms sink 20s), Magmatic Meteors (if >50 blocks away).",
					g: "Colossal Sweep (red shards = sword path, also -200/5s Mana Regen if caught), Titanic Headbutt, Neural Shedding, Sword Slam, Magmatic Meteors - attack cooldowns are drastically reduced.",
				},
				{
					n: "At 50%: Destructive Sight (permanently sinks a far platform) + Earthshattering Blade; Eyes of Extinction; Blue Fire.",
					g: "Earthshattering Blade is active from the VERY START (not 50%); Blue Fire telegraph is shorter; at 50% Destructive Sight permanently sinks a far platform; Eyes of Extinction.",
				},
				{
					n: "Kill Pesky Peridotites FIRST - they heal the boss; also Onyx Axons / Colossal Shards.",
					g: "Kill Pesky Peridotites FIRST - they heal the boss; also Onyx Axons / Colossal Shards. The main attack also reduces Healing Efficiency by 70% when hit.",
				},
				{
					g: "Flaming Cataclysm: at 75% HP two volcanoes appear behind the Colossus and activate every 30s - right volcano rains many small meteors, left volcano fires fewer heavy-damage meteors.",
				},
			],
		},
	],
	tomes: ["Defensive Mastery", "Mysticism", "Marathon"],
	rewards: {
		aspects: "Given separately from other pulls.",
		tomes: ["Defensive Mastery", "Mysticism", "Marathon"],
		rotating: ["Wards", "Liquid Emeralds", "Emerald Blocks", "Powders (T4+)", "Corkian Amplifiers (T1+)", "Ability Shards"],
		bags: [
			"Mural Shard",
			"Inactive Rune",
			"Float Stone",
			"Fissured Tablet",
			"Extremely Dense Pebble",
			"Rocky Spirit",
			"Undiscovered Plant",
			"Vista Mist",
			"Dogun Alert Sigil",
			"Giant Sword Shard",
		],
		weapons: ["Titanomachia", "Windborne", "Cannonade", "Resolution", "Antebellum", "Mazeweaver"],
		accessories: ["Charm of the Stone", "Insignia", "Abrasion", "Compliance", "Dispersion", "Obstinance", "Recalcitrance", "Succession"],
	},
	trivia: [
		"Before 1.20 Gavel Reborn it was called the Lost Colossus, with only a World Discovery hinting it was alive.",
		"The 2.1 revamp removed a 3-platform hold room, a Block Party-like minigame, and a multi-phase body-part boss fight.",
		"Falling off the arena shards bounces you back up with some damage.",
	],
};

const nameless2: Entry = {
	id: "nameless",
	name: "The Nameless Anomaly",
	kind: "raid",
	minLevel: 103,
	players: "4",
	quest: "A Journey Further",
	cost: "1 Tol Rune",
	coords: "1071, -830",
	boss: "The Nameless",
	description: "A reality-bending anomaly beyond the Void.",
	rooms: [
		{
			title: "Room 1 - Flooding Canyon",
			variant: true,
			steps: [
				"Kill the 1-HP Berserker Berry - the killer gains the power to destroy Malefic Void Rifts (but is blinded/slowed/no spells).",
				{ n: "Destroy ALL rifts within 120s or the canyon floods and the raid fails.", g: "Destroy ALL rifts within 90s (instead of 120s) or the canyon floods and the raid fails." },
			],
		},
		{
			title: "Room 1 - Sunken Grotto",
			variant: true,
			steps: [
				{
					n: "Hold the purple plate on the stump for 60s while the party defends from projectiles/waves.",
					g: "Hold the purple plate on the stump for 60s while the party defends - Void Holes spawn every 7.5s.",
				},
				"Only one player can be on the stump at a time. Stand on top-left or bottom-right tiles to avoid void hole damage.",
				"Then all 4 players enter the large Void Hole.",
			],
		},
		{
			title: "Buff Room 1",
			steps: ["Choose one of three random Tier I power-ups."],
			boxes: [
				{ name: "Hollowed", kind: "buff", effects: ["+20 Defence", "+2,000 Health", "+50% Reflection"] },
				{ name: "Sojourner", kind: "buff", effects: ["+20 Agility", "+20/5s Mana Regen", "+80% Sprint Regen"] },
				{ name: "Fading", kind: "buff", effects: ["+25% Health Regen", "+30% Walk Speed", "+Altruism Major ID"] },
				{ name: "Insidious", kind: "buff", effects: ["+30 Intelligence", "+12/3s Mana Steal", "+25% Spell Damage"] },
				{ name: "Hopeless", kind: "buff", effects: ["+20 Strength", "+30% Main Attack Range", "+75% Main Attack Damage"] },
			],
		},
		{
			title: "Room 2 - Nameless Cave",
			variant: true,
			steps: [
				{
					n: "One player becomes the lightbearer - the other 3 must CONSTANTLY stay inside the light or take heavy forced damage.",
					g: "One player becomes the lightbearer - the other 3 must CONSTANTLY stay inside the light (safe zone radius is reduced) or take heavy forced damage.",
				},
				"Kill 3 Shadowlings (purple eyes, can pull players away from lightbearer), then the Chiropterror miniboss; exit via the Void Hole.",
			],
		},
		{
			title: "Room 2 - Weeping Soulroot",
			variant: true,
			steps: [
				"Destroy Soul Shrubs to gain souls; deposit them at the altar (stand on center for 5s) to open the tree doors.",
				"Inside the maze: find and kill the Interdimensional Isoptera, carry 2 hearts back to the altar slots.",
			],
		},
		{
			title: "Buff Room 2",
			steps: ["Choose one of three random Tier II power-ups."],
			boxes: [
				{ name: "Hollowed", kind: "buff", effects: ["+30/5s Mana Regen", "+400 Health Regen", "+50% Thorns"] },
				{ name: "Sojourner", kind: "buff", effects: ["+40 Defence", "-100% Sprint", "+Freerunner Major ID"] },
				{ name: "Fading", kind: "buff", effects: ["+25 Agility", "+15/3s Mana Steal", "+25% Healing Efficiency"] },
				{ name: "Insidious", kind: "buff", effects: ["+325/3s Life Steal", "+40% Spell Damage", "+50 Max Mana"] },
				{ name: "Hopeless", kind: "buff", effects: ["+25 Dexterity", "+50% Exploding", "+Fission Major ID"] },
			],
		},
		{
			title: "Room 3 - Blueshift Wilds",
			variant: true,
			steps: [
				"Kill Orange Bulb Keepers; carry the red bulb to the central Blue Bulb 3 times.",
				"While carrying the red bulb, attacks/spells are unusable and Face Eaters spawn around you.",
				"Protect the Blue Bulb from mobs in between.",
			],
		},
		{
			title: "Room 3 - Twisted Jungle",
			variant: true,
			steps: [
				{ n: "Defend the Giant Void Hole (10 HP; blue-named mobs chip it; 0 HP = raid fail).", g: "Defend the Giant Void Hole (only 5 HP; blue-named mobs chip it; 0 HP = raid fail)." },
				"4 paths for 4 Void Matters: Void Pedestals (parkour), Crimson Neuron (kill Dendrite Drifter), Hatchling (egg parkour), Tangled (kill Malformed Void Hole).",
				"Finally the Despairing Crawler spawns (invulnerable until it holds a Void Hole shield) - kill it for the 5th Void Matter.",
			],
		},
		{
			title: "Buff Room 3",
			steps: ["Choose one of three random Tier III power-ups (Manic is rare)."],
			boxes: [
				{ name: "Hollowed", kind: "buff", effects: ["+5,000 Health", "+500 Health Regen", "-30% Damage"] },
				{ name: "Sojourner", kind: "buff", effects: ["+30 Strength", "+30 Dexterity", "-250 Health Regen"] },
				{ name: "Fading", kind: "buff", effects: ["+400 Damage", "+40% Damage", "-10 Str/Dex/Int/Def/Agi"] },
				{ name: "Insidious", kind: "buff", effects: ["+60% Spell Damage", "-40% Walk Speed", "+Sorcery Major ID"] },
				{ name: "Hopeless", kind: "buff", effects: ["+135% Main Attack Damage", "+60% Walk Speed", "-15/5s Mana Regen"] },
				{ name: "Manic (rare)", kind: "buff", effects: ["+20/5s Mana Regen", "-100% Elemental Defence", "+Madness Major ID"] },
			],
		},
		{
			title: "Boss - The Nameless",
			steps: [
				"Deals/resists Thunder/Water/Air; some true-damage spells (Sunder, Earthshatter, Rend the Barrier, The Void Claims).",
				"Void Holes teleport you high (fall damage + 2,500-3,500 neutral) - can spawn Little Ones: kill them before they become Greater Ones.",
				{
					n: "The Watched (66% and 33% HP): grey beams target players twice, then fiery beam explosion (50% max HP true damage).",
					g: "The Watched happens 3 times (75%, 50%, 25%): it spawns 4 obelisks - hide behind them while the beams fire to destroy them (or survive 2 min). Beams also inflict Slowness.",
				},
				{ g: "Below 75%: Eyes of Oblivion (fast homing eyeballs). Below 50%: Timeless Black Hole + Portalium. Below 25%: reduced cooldown between abilities." },
			],
		},
	],
	tomes: ["Combat Mastery", "Expertise"],
	rewards: {
		aspects: "Given separately from other pulls.",
		tomes: ["Combat Mastery", "Expertise"],
		rotating: ["Wards", "Liquid Emeralds", "Emerald Blocks", "Powders (T4+, any element)", "Corkian Amplifiers (T1+)", "Ability Shards"],
		bags: [
			"Neon Seawater",
			"Dernic Hydroid",
			"Extremophile Pelt",
			"Migratory Coconut",
			"Ultramarine Minnow",
			"Photophobic Kelp",
			"Psych Starfruit",
			"Negative Rafflesia",
			"Blueshift Beacon",
			"Solid Ultraviolet Ray",
		],
		weapons: ["Breakthrough", "Collection", "Detachment", "Forbearance", "Ingress", "Simulacrum"],
		accessories: ["Charm of the Void", "Nonexistence", "Aleph Null", "Continuum", "Recursion", "Divergence", "Infinitesimal", "Fractal"],
	},
	trivia: [
		'The community nicknamed the boss "Greg".',
		"The \"Nameless\" part of the nametag is obfuscated text saying '12345'.",
		"The boss room background is upside-down.",
		'The arena has Ancient Wynnic carved into the stone: "I WANT OUT.", "IT\'S HERE.", "OUT LIE IN."',
	],
};

const wartorn2: Entry = {
	id: "wartorn",
	name: "The Wartorn Palace",
	kind: "raid",
	minLevel: 119,
	players: "4",
	quest: "Apotheosis (13-part Fruma storyline)",
	cost: "1 Ek Rune",
	coords: "-1625, -674",
	boss: "Anathema",
	description: "The fifth and highest-level Raid, in the Aelumia Citadel (The Palace), added in the 2.2.0 Fruma Expansion. Culmination of the Fruma storyline.",
	rooms: [
		{
			title: "Room 1 - Regal Ballroom",
			steps: [
				"Wielder takes the Sonic Amplifier on the balcony; shoot the glass cracks (6 hits = 100%; miss = -33%).",
				"Party corrals Jagaubis; kill the Gendarme Caster to pull them together; at full charge lock the sigil → blast strips their resistance.",
				'Kill 25 Jagaubis ("SLAY" bar).',
			],
		},
		{
			title: "Room 1 - Grand Aisles",
			steps: [
				"Choose 1 of 2 elements per door; clear all spawns (consider party ele defs).",
				"After 3 sub-rooms the path splits L/R - 2 sub-rooms each, keys auto-collect (party can split).",
				'Gallehaut ("Hubert") breaches the center door; clear it + waves + final room.',
			],
		},
		{
			title: "Buff Room 1",
			steps: ["Choose one of three random Tier I power-ups. Blacksmith on the right."],
			boxes: [
				{ name: "Relentless", kind: "buff", effects: ["+30% Walk Speed", "+600 Main Attack Dmg", "+35% Exploding"] },
				{ name: "Ingenious", kind: "buff", effects: ["+3,000 Health", "-40% 4th Spell Cost", "+25% Healing Efficiency"] },
				{ name: "Unrestrained", kind: "buff", effects: ["-5 3rd / -5 1st Spell Cost", "+25 Intelligence"] },
				{ name: "Opulent", kind: "buff", effects: ["+25/5s Mana Regen", "+40 Max Mana", "+25% Elemental Damage"] },
				{ name: "Omniscient", kind: "buff", effects: ["+650/3s Life Steal", "+40 Max Mana", "+20 Dexterity"] },
			],
		},
		{
			title: "Room 2 - Statuary Hall",
			steps: [
				{
					n: "Knightmare starts with 95% damage resistance from 5 Corrupt Shields atop the statue.",
					g: "Knightmare starts with 6 Corrupt Shields and frontloaded resistance (99% > 89% > 80% > ...).",
				},
				"Holder rides the Blistering Pustule; mash Shift to beam shields (dodge red spike glyphs).",
				{
					n: "Resistance by shields alive: 5=95%, 4=75%, 3=50%, 2=30%, 1=15%, 0=0%. Shields respawn periodically.",
					g: "Shields respawn periodically - keep breaking them while the party DPSes Knightmare.",
				},
			],
		},
		{
			title: "Room 2 - Intruding Rifts",
			steps: [
				"Defend 8 Gendarme Soldiers the whole room - all dead = raid fail.",
				"Close 10 Lesser Rifts via: SLAY (9 highlighted mobs / Murderous Intent), HOLD (moving purple particle spot / cycling runic circles), TRACE (walk the sea-lantern line).",
			],
		},
		{
			title: "Buff Room 2",
			steps: ["Choose one of three random Tier II power-ups. Scared Blacksmith in the right corner."],
			boxes: [
				{ name: "Relentless", kind: "buff", effects: ["+8% Weaken Enemy", "-75% 2nd Spell Cost", "+25 Agility"] },
				{ name: "Ingenious", kind: "buff", effects: ["+30 Defence", "+1,000 Health Regen", "+Phoenix-Born Major ID"] },
				{ name: "Unrestrained", kind: "buff", effects: ["+250 Damage", "+250% Main Attack Dmg", "+30,000/3s Poison"] },
				{ name: "Opulent", kind: "buff", effects: ["+200 Elemental Damage", "+30% Elemental Damage", "+Transcendence Major ID"] },
				{ name: "Omniscient", kind: "buff", effects: ["+20/3s Mana Steal", "+75% Main Attack Range", "+20 Strength"] },
			],
		},
		{
			title: "Room 3 - The Spire's Shadow",
			steps: [
				"Pull the Artifact (Bane of Binding) from the center platform to become the Wielder.",
				"9 Hardened Crust patches (1 center + 8 around): break one to expose an Anchor of Hate; a player must stand on it to hold it (erupts in flames).",
				{
					n: "Wielder dashes (right-click) to destroy Anchors; each dash discharges a Carnifex that tethers the Wielder - kill it to recharge.",
					g: "Held Anchors can't be dashed and re-bury 1s faster - time dashes on unheld Anchors; each dash discharges a Carnifex that tethers the Wielder - kill it to recharge.",
				},
				"Destroy all 9 Anchors to open the exit.",
			],
		},
		{
			title: "Buff Room 3 (Corruptions - forced)",
			steps: ["ALL players are FORCED to take one of the three random Corruptions. Blacksmith Devil opposite the chests."],
			boxes: [
				{ name: "Restless", kind: "debuff", effects: ["-35% Spell Damage", "-25 Max Mana"] },
				{ name: "Apathetic", kind: "debuff", effects: ["-45% Walk Speed", "-40% Main Attack Damage"] },
				{ name: "Faceless", kind: "debuff", effects: ["-10 Str / -10 Dex / -10 Def", "-10 Agi"] },
				{ name: "Prideful", kind: "debuff", effects: ["-3,000 Health", "-50% Elemental Defence"] },
				{ name: "Isolated", kind: "debuff", effects: ["-375 Health Regen", "-10/5s Mana Regen"] },
			],
		},
		{ title: "Interlude", steps: ["Ride the growing Blistering Pustules up the Spire to its Crown."] },
		{
			title: "Boss - Anathema",
			steps: [
				"Saltation (lunge + shockwave + 4 mines), Headbutt, Barrage, Minelaying, Missile Bombardment; flying: Quaking Wingbeats / Charging Influence / Grenadier.",
				{
					n: 'MOAB ("Mother of All Bombs", 8M HP): kill within 30s or 95% max-HP true damage to everyone + 75% healing reduction.',
					g: 'MOAB ("Mother of All Bombs", 8M HP): kill within 30s or its explosion deals 99% max-HP true damage to everyone + 75% healing reduction.',
				},
				"Upādāna (3s unavoidable corrupt), Metastasis (1/8 arena corrupted).",
				{
					n: "HP<60%: Malignancy buzzsaws on the red lines. HP<50%: Anima Sola - she flies; damage Her Shackles so they bind her (50%→350% damage taken with 0-6 shackles).",
					g: "HP<60%: Malignancy buzzsaws on the red lines. HP<50%: Anima Sola - she flies; damaged shackles that bind her give reduced damage multipliers (50% base with 0 shackles).",
				},
			],
		},
	],
	tomes: ["Defensive Mastery", "Mysticism", "Marathon"],
	rewards: {
		aspects: "Given separately from other pulls.",
		tomes: ["Defensive Mastery", "Mysticism", "Marathon"],
		rotating: ["Wards", "Liquid Emeralds", "Emerald Blocks", "Powders (T4+)", "Corkian Amplifiers (T3+)", "Ability Shards"],
		bags: [
			"Rusted Operating Scissors",
			"Moth Antennae",
			"Ancient Scripture",
			"Wrathful Catalyst",
			"Mulched Devil Wurst",
			"Forsaken Catalyst",
			"Manifestation of Agony",
			"Veil of Hatred",
			"Jewel of Sin",
		],
		weapons: ["Nasins' Nadir", "Renascence", "Excision of Trust", "Unforeseen Ends", "Arbiter of Iridescence", "Rewritten History"],
		accessories: ["Charm of the Corruption", "Frightful Fragment"],
	},
	trivia: [
		'The Gallehaut is community-nicknamed "Hubert".',
		"First clear after Apotheosis permanently frees Fruma's skies of the Corruption Rift (re-enable via Frightful Fragment).",
		"Buffs/corruptions and accessories are themed after Fruma's Sovereigns.",
		"Statuary Hall contains UNDERTALE/DELTARUNE references (SAVE point mural / Knightmare = Roaring Knight).",
	],
};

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
				<div class="xl:col-span-4 2xl:col-span-3 flex flex-col gap-1.5 xl:max-h-[calc(100vh-160px)] xl:overflow-y-auto custom-scrollbar pr-1">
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
							<Show when={selected().difficulty}>
								<span class="text-[10px] font-bold px-2 py-1 rounded border border-rose-500/40 text-rose-400 bg-rose-500/10">{selected().difficulty}</span>
							</Show>
							<Show when={selected().length}>
								<span class="text-[10px] font-bold px-2 py-1 rounded border border-slate-600 text-slate-300 bg-slate-600/10">{selected().length}</span>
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

					{/* TOMES */}
					<Show when={selected().tomes && selected().tomes!.length > 0}>
						<div class="bg-[#0f172a]/80 border border-[#1e293b]/80 rounded-xl p-5 flex flex-col gap-2">
							<h4 class="text-xs font-black text-slate-400 uppercase tracking-widest">Mastery Tomes</h4>
							<div class="flex flex-wrap gap-2">
								<For each={selected().tomes}>{(t) => <span class="text-[11px] font-bold px-2 py-1 rounded border border-cyan-500/40 text-cyan-400 bg-cyan-500/10">{t}</span>}</For>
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
