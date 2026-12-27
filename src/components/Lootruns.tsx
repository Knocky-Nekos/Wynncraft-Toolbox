import { createSignal, createMemo, createEffect, Show, For, on, onMount, onCleanup } from 'solid-js';
import {
	Compass, MapPin, Users, Timer, TrendingUp, Gift, Sparkles, Skull, Layers,
	AlertTriangle, Info, Crown, Target, Zap, ShieldAlert, Flame, Route, ScrollText, ChevronRight, Clock
} from 'lucide-solid';
import { KitStyles, Hero, Panel, Chip, TabPill, Bullet, Countdown, ResetTimer } from './Kit';
import { RESETS } from '../engine/resetTimers';
type ChallengeKind = 'Spelunk' | 'Slay Mobs' | 'Slay Target' | 'Destroy' | 'Defend';
interface Challenge { name: string; note?: string }
interface Camp {
	id: string; name: string; region: string; level: number;
	coords: string; quests: string[]; caves: string[];
	timer: string | null; start: number; complete: number;
	dmg: number; hp: number; hue: string;
	blurb: string; mechanic?: string; scalingNote?: string;
	challenges: Record<ChallengeKind, Challenge[]>;
	incomplete?: boolean;
}
const KIND_HUE: Record<ChallengeKind, string> = {
	'Spelunk': '#38bdf8', 'Slay Mobs': '#f59e0b', 'Slay Target': '#fb7185', 'Destroy': '#a855f7', 'Defend': '#34d399',
};
const KIND_ICON: Record<ChallengeKind, any> = {
	'Spelunk': <Layers size={13} />, 'Slay Mobs': <Skull size={13} />, 'Slay Target': <Target size={13} />,
	'Destroy': <Flame size={13} />, 'Defend': <ShieldAlert size={13} />,
};
const KIND_RULE: Record<ChallengeKind, string> = {
	'Spelunk': 'Loot every Tier III / IV chest in the cave. Only locked chests count.',
	'Slay Mobs': 'Clear every wave. Die before the last wave and the challenge fails.',
	'Slay Target': 'Kill the marked target - it usually spawns in a later wave.',
	'Destroy': 'Burn down a static objective with a fixed HP pool. It has no AI.',
	'Defend': 'Keep the objective alive until its timer hits 0. Only some mobs target it.',
};
const CAMPS: Camp[] = [
	{
		id: 'canyon-s', name: 'Canyon of the Lost Excursion (South)', region: 'Southern Canyon of the Lost',
		level: 85, coords: '578, 79, -5017', hue: '#f59e0b',
		quests: ["A Marauder's Dues", 'The Canyon Guides', 'The Lost', 'Beyond the Grave'],
		caves: ['Voltaic Crag', 'Rocky Peril', 'Seismic Bore Hole', "Chiseler's Cavern", 'Demolition Derby', 'Natural Sanctuary', 'Colossi Infection'],
		timer: '4:00', start: 60, complete: 90, dmg: 10, hp: 15,
		blurb: 'The entry-level lootrun, on the outskirts of Thesead. Shares its camp with the North excursion.',
		challenges: {
			'Spelunk': [
				{ name: 'Voltaic Crag', note: 'Kill the Voltaic Seal → Tier 3 chest.' },
				{ name: 'Rocky Peril', note: 'Kill 8–9 nearby mobs → Tier 4 chest.' },
				{ name: 'Seismic Bore Hole', note: 'Kill the Seismic Seal → Tier 3 chest.' },
				{ name: "Chiseler's Cavern", note: 'Kill 8–10 nearby mobs → Tier 4 chest.' },
				{ name: 'Demolition Derby', note: 'Kill 1 nearby mob → Tier 4 chest.' },
				{ name: 'Natural Sanctuary', note: 'Two Tier 3 chests: 7 mobs midway, Sanctuary Guardian at the end.' },
				{ name: 'Colossi Infection', note: 'Kill the Enraged Axon → Tier 4 chest.' },
			],
			'Slay Mobs': [
				{ name: 'The Armory', note: '4 waves in a buried forge. Random event can reveal an extra Tier 3 chest.' },
				{ name: 'Mycelial Alcove', note: '4 waves among the canyon mushrooms.' },
				{ name: "Sorcerer's Rave", note: "3 waves at the base of Dramele's tower." },
				{ name: 'Troll Den', note: '4 waves of canyon trolls.' },
			],
			'Slay Target': [{ name: 'Colossal Synapse', note: 'Kill the Colossi Synapse at the arch west of the Colossus.' }],
			'Destroy': [
				{ name: 'Absorbing Slime', note: 'A villager trapped in a giant slime, defended by Parasitic Slimes.' },
				{ name: 'Rogue Intel Core', note: '450,000 HP objective guarded by Ruby Hillocks and Myelin Sheaths.' },
			],
			'Defend': [
				{ name: "Farmer's Harvest", note: 'The Harvest (50,000 HP) - Elefolk try to steal the produce.' },
				{ name: 'Elemental Spring', note: 'Bantisu Totem (50,000 HP) at the Air Temple.' },
			],
		},
	},
	{
		id: 'canyon-n', name: 'Canyon of the Lost Excursion (North)', region: 'Northern Canyon of the Lost',
		level: 90, coords: '578, 79, -5017', hue: '#eab308',
		quests: ['Canyon region questline'], caves: ['All northern Canyon caves'],
		timer: null, start: 60, complete: 90, dmg: 10, hp: 15,
		blurb: 'The northern half of the canyon, sharing the Thesead camp. Nine spelunk caves make it chest-dense.',
		challenges: {
			'Spelunk': [
				{ name: 'Abyssal Shine', note: 'Kill the Abyssal Seal → Tier 3.' },
				{ name: 'Blaze Springs', note: '8–9 mobs → Tier 3.' },
				{ name: "Broodmother's Bestiary", note: 'Two Tier 3 (3–4 mobs each) + Harpy Broodmother → Tier 4.' },
				{ name: 'Cyclonic Spirit Trap', note: 'Kill the Cyclonic Seal → Tier 3.' },
				{ name: "Deserter's Camp", note: '6–7 mobs → Tier 4.' },
				{ name: 'Gorgon Gorge', note: '5 Gorgon Dwellers → Tier 3.' },
				{ name: 'Plasmatic Gouge', note: 'Kill the Plasmatic Seal → Tier 3.' },
				{ name: 'Troll Burrows', note: 'Tier 3 (6–7 mobs) + two Troll Brutes → Tier 4.' },
				{ name: 'Tributary Waterfall', note: 'Two Tier 3 chests, 4–5 mobs each.' },
			],
			'Slay Mobs': [
				{ name: 'Training Exercise', note: '4 waves in the Qira Hive.' },
				{ name: 'Flock Gathering', note: '3 waves on a mountain peak - harpies.' },
			],
			'Slay Target': [
				{ name: 'Black & White', note: 'Kill the Ailuropoda King in the bamboo below Sakura Dojo.' },
				{ name: 'Entombed Elementals', note: 'Kill the Overloaded Construct at the Molten Heights Gate.' },
				{ name: 'Tuff & Rumble', note: 'Kill two Dire Tuffers by the overgrown lodge.' },
			],
			'Destroy': [
				{ name: 'Impending Eviction', note: 'Destroy a boulder above a house. A sleeping Troll Brute charges if awoken.' },
				{ name: 'Eltom Discoverers', note: 'Destroy the abandoned drill. No mobs - but falling rocks hit hard.' },
			],
			'Defend': [
				{ name: 'Ozoth Poachers', note: "Protect Ozoth's egg atop the Spire from dwarven poachers." },
				{ name: "Canary's Recall", note: 'Protect an incapacitated villager in the mineshaft.' },
			],
		},
	},
	{
		id: 'corkus', name: 'The Corkus Traversal', region: 'Corkus Island',
		level: 90, coords: '-1555, 97, -2668', hue: '#22d3ee',
		quests: ['The Envoy Part I', 'The Envoy Part II'],
		caves: ['Builder-Bot Central', 'Corkus Quarry', 'The Warehouse', 'Avos Animation Totem', 'Junk Pit', 'Pirate Lattice', 'Aquaculture Aquifer', 'Steamworks'],
		timer: '5:00', start: 60, complete: 120, dmg: 5, hp: 10,
		blurb: 'Eleven non-spelunk challenges. The gentlest scaling and the biggest completion time bonus make it the classic long-run camp.',
		mechanic: 'The Warehouse has Red / Lime energy-key paths and a Purple key chest - both key paths lead to the same Tier 3.',
		challenges: {
			'Spelunk': [
				{ name: 'Aquaculture Aquifer', note: 'Kill Plague Bot-1346 → Tier 4.' },
				{ name: 'Avos Animation Totem', note: 'One kill opens 1× Tier 3 + 2× Tier 4.' },
				{ name: 'Builder-Bot Central', note: '2× Tier 3 (Crazed Machinist / Ornithopter) + Architect-430 → Tier 4.' },
				{ name: 'Corkus Quarry', note: '2× Tier 3 (11 and 6 mobs) + L.A.Z.E.R. Driller → Tier 4.' },
				{ name: 'Junk Pit', note: '3× Tier 3, 8 mobs each.' },
				{ name: 'Pirate Lattice', note: '4× Tier 3. Random event breaks a wall open but spawns Guardian Prototypes.' },
				{ name: 'Steamworks', note: 'Tier 3 (6 mobs) + Fission Guardian → Tier 4.' },
				{ name: 'The Warehouse', note: '3× Tier 3 across energy-key paths and a labyrinth.' },
			],
			'Slay Mobs': [
				{ name: "Brigands' Hideaway", note: '4 waves. Camping above the entrance spawns Brigand War Machines.' },
				{ name: 'Fanatic Nest', note: '4 waves in Avos Territory. High safespots spawn Bronze Avia Bots.' },
				{ name: 'Relos Underpass', note: '4 waves. Pendant Teslas do not need to be killed.' },
			],
			'Slay Target': [
				{ name: 'Cable Coolers', note: '6 waves; the Cooling Unit becomes an Overheated Unit.' },
				{ name: 'Fort Corkia', note: 'Kill the Fort Corkia Leader in wave 2.' },
				{ name: 'Pirate Toll', note: 'Kill the Commodroid. Camping spawns Bronze Avia Bots.' },
			],
			'Destroy': [
				{ name: 'Communication Monopole', note: '350,000 HP, no attacks - but Blade Hypomatons hit very hard.' },
				{ name: 'Shackles of the Past', note: 'A soul-anchoring totem. Broken Peoples self-destruct.' },
			],
			'Defend': [
				{ name: 'Armistice Sapling', note: '50s. Burning Men prioritise the sapling.' },
				{ name: 'Fruit Basket', note: '50s. Hangry Bushpigs and Starved Cortriches go for the basket.' },
				{ name: 'Treasure Trove', note: '50s against pirate mobs and Cannon Carts.' },
			],
		},
	},
	{
		id: 'molten', name: 'Molten Heights Hike', region: 'Lower Molten Heights',
		level: 95, coords: '1272, 10, -5135', hue: '#ff6b35',
		quests: ['Dwarves and Doguns Part IV'],
		caves: ['Azer Athenaeum', 'Cryovern Covert', 'Cave of Doom', 'Dragon Delta', 'Nest & Bones', 'Shadow Altar'],
		timer: '4:00', start: 60, complete: 90, dmg: 10, hp: 20,
		blurb: 'The harshest health scaling in the game (+20% per challenge). Short, brutal runs - not a marathon camp.',
		mechanic: 'Geysers launch you up to several challenges and into Nest & Bones / Shadow Altar.',
		challenges: {
			'Spelunk': [
				{ name: 'Azer Athenaeum', note: 'Kill the Azer Taskmaster → Tier 4.' },
				{ name: 'Cryovern Covert', note: '3 mobs → Tier 4.' },
				{ name: 'Cave of Doom', note: '15 mobs → Tier 4. Archvile has 200,000 base HP.' },
				{ name: 'Dragon Delta', note: 'Open with Dragon Food. 3× Tier 3 + 2× Tier 4 across five minibosses.' },
				{ name: 'Nest & Bones', note: 'Geyser access. 5 mobs → Tier 3.' },
				{ name: 'Shadow Altar', note: 'Byrnic Imp Priest drops the Ritual Stone → Shadow Dwarf → Tier 4.' },
			],
			'Slay Mobs': [
				{ name: 'Azer Arsenal', note: '4 waves. Camping spawns Subjugated Flamelings.' },
				{ name: 'Draconic Graveyard', note: '4 waves near the Ice Drake skeleton. Camping spawns Drakesouls.' },
				{ name: 'Flammagenitus', note: '4 waves. Camping spawns Flash Points - 999,000 HP each.' },
			],
			'Slay Target': [
				{ name: 'Entombed Elementals', note: 'Overloaded Construct (210,000 HP). Volcanic meteors in wave 1.' },
				{ name: 'Frigid Hollow', note: 'Permafrost Drake in the Freezing Heights.' },
			],
			'Destroy': [
				{ name: 'Overflowing Magma', note: 'The pool retaliates with fireball spew.' },
				{ name: 'Pyreant Anthill', note: 'Spews ants. Camping spawns Swarm Drones.' },
			],
			'Defend': [
				{ name: 'Flerisi Sapling', note: '50s against wood eaters.' },
				{ name: 'Rare Dragon Bone', note: 'Greedy dwarves - including a 424,500 HP Dwarven Excavator.' },
				{ name: 'Supply Wagon', note: 'Azer raiders near Rodoroc.' },
			],
		},
	},
	{
		id: 'sky', name: 'Sky Islands Exploration', region: 'Sky Islands',
		level: 100, coords: '1035, 135, -4420', hue: '#818cf8',
		quests: ['Sky Islands questline'], caves: ['Sky Islands caves'],
		timer: null, start: 60, complete: 90, dmg: 5, hp: 15,
		blurb: 'Vertical, flying-mob heavy. Several challenges launch you into the air or into The Void.',
		mechanic: 'Beanstalks, launch boulders and a UFW trampoline move you between elevations.',
		incomplete: true,
		challenges: {
			'Spelunk': [],
			'Slay Mobs': [
				{ name: 'Debris of Furcation', note: '4 waves in The Void. Void Barnacles are a natural anti-camp mechanic.' },
				{ name: 'Floating Aerie', note: '4 waves on a ring of boulders, all flying mobs.' },
				{ name: "Raiders' Plaza", note: "4 waves in Raiders' Port. Camping spawns Mini Airships." },
				{ name: 'Kandon-Beda Beanstalk', note: '4 waves up a beanstalk. Farcor is visible in the background.' },
			],
			'Slay Target': [
				{ name: "Astralaus' Comet", note: '7 waves in space; Darkness Between The Stars (Lv.125).' },
				{ name: 'Colossus Islet', note: 'Fractured Sentinel (Lv.130, 260,000 HP) + 12 Rogue Fragments after.' },
				{ name: 'Phantasmic Field', note: 'Double boss: Immaterial Phantasm + Corporeal Splinter. Falling junk is telegraphed by shadows.' },
			],
			'Destroy': [{ name: 'Colossi Rune', note: '500,000 HP - the only Destroy challenge here.' }],
			'Defend': [
				{ name: 'Wybel Satellite', note: 'A UFW (the Orange Wybel) assists, then deploys a trampoline back up.' },
				{ name: 'Scared Wybel', note: 'Wybel carnivores. Camping spawns Wybeleaters.' },
				{ name: 'Empty Nest', note: 'Dragonling eggs vs Skyraider Poachers.' },
			],
		},
	},
	{
		id: 'silent', name: 'Silent Expanse Expedition', region: 'Silent Expanse',
		level: 101, coords: '991, 77, -781', hue: '#c04bff',
		quests: ['A Journey Further'],
		caves: ['Eyeball Gauntlet', 'The Gwanari', 'Statue Opening', 'Spiteful Crossing', 'The Place Condensed', 'The Place Coalesced', 'Haze Cave', 'Loot Symposium', 'Caged Creatures', "The Lantern Keeper's Abode", 'The Place Conglomerated', 'Blind Burrow'],
		timer: '4:00', start: 90, complete: 120, dmg: 10, hp: 15,
		blurb: 'Thirteen non-spelunk challenges across four sub-regions. Very chest-dense - 12 spelunk caves.',
		scalingNote: 'The wiki overview table lists 5% damage / 10% health, but this camp page and the wiki footnote both say 10% damage / 15% health. Values shown follow the camp page.',
		mechanic: 'Known bug: the hole opened by the Haze Cave random event currently does nothing when entered.',
		challenges: {
			'Spelunk': [
				{ name: 'Eyeball Gauntlet', note: 'Give 6 eyes to the altar → 2× Tier 3 + Tier 4. Random event adds the Ichorous Eye.' },
				{ name: 'Spiteful Crossing' }, { name: 'Statue Opening' }, { name: 'The Gwanari' },
				{ name: 'The Place Condensed' }, { name: 'Haze Cave' }, { name: 'Loot Symposium' },
				{ name: 'The Place Coalesced' }, { name: 'Blind Burrow' }, { name: 'Caged Creatures' },
				{ name: "The Lantern Keeper's Abode" }, { name: 'The Place Conglomerated' },
			],
			'Slay Mobs': [
				{ name: 'Statue Necropolis', note: '4 waves in the Ruined Olmic City - Gravekeepers have 210,000 base HP.' },
				{ name: 'Reject Grove', note: 'Eyeball Forest.' },
				{ name: 'Exiled Garden', note: 'Void Valley.' },
			],
			'Slay Target': [
				{ name: 'Sludge Locus', note: 'Toxic Wastes.' },
				{ name: 'False Respite', note: 'Void Valley.' },
				{ name: 'Graveyard of the Thousand', note: 'Void Valley.' },
			],
			'Destroy': [
				{ name: 'Puppetry Performance', note: 'The Puppeteer - 500,000 HP, immobile. Camping spawns Drift Dolls.' },
				{ name: 'Spire of Eyes', note: 'Eyeball Forest.' },
				{ name: 'Gateway to Nothing', note: 'Void Valley.' },
			],
			'Defend': [
				{ name: 'City Statue', note: '160,000 HP, 50s. Wisps/Whispers swarm it; keep Susurraters away from the centre.' },
				{ name: 'Forlorn Library', note: 'Eyeball Forest.' },
				{ name: 'Collapsed Passage', note: 'Toxic Wastes.' },
				{ name: 'Melting Architecture', note: 'Toxic Wastes.' },
			],
		},
	},
	{
		id: 'fruma-w', name: 'The Fruma Foray (West)', region: 'Auburn Forest & Industrial District',
		level: 110, coords: '-2021, 4, -775', hue: '#f97316',
		quests: ['Revelations in Fall'],
		caves: ['Ancient Arthropods', 'Electrifying Outpost', 'Auburn Lumbermill', 'Water Tower', 'Abandoned Steelworks', 'Weapons Factory', 'Freight Interchange', 'The Flush', 'Siltswimmer Den'],
		timer: null, start: 90, complete: 210, dmg: 5, hp: 5,
		blurb: 'The softest scaling in the game (5% / 5%) and a huge +210s completion bonus - built for very long runs.',
		mechanic: 'The camp is a Fruma Underground fast-travel point; Timasca is the nearest city but is a fair distance away.',
		incomplete: true,
		challenges: {
			'Spelunk': [
				{ name: 'Ancient Arthropods' }, { name: 'Electrifying Outpost' }, { name: 'Auburn Lumbermill' },
				{ name: 'Water Tower' }, { name: 'Abandoned Steelworks' }, { name: 'Weapons Factory' },
				{ name: 'Freight Interchange' }, { name: 'The Flush' },
			],
			'Slay Mobs': [
				{ name: 'Auburn Patrol', note: 'Northern Auburn road vs the Auburn Guard.' },
				{ name: 'Bogged Spirits', note: 'Southern Frog Bog.' },
				{ name: 'Thug Ambush', note: 'Industrial District crossroads.' },
			],
			'Slay Target': [
				{ name: 'Marsh Assault', note: 'Three large Mudspring Crabs in the Frog Bog.' },
				{ name: 'Autumnal Ruins', note: 'A forgotten temple; target is the spectral fox Presh ah Atlahas.' },
			],
			'Destroy': [
				{ name: 'Railway Furnace', note: 'Spews fire projectiles. An ULTRAKILL reference.' },
				{ name: 'Pesticide Ventilation', note: 'Emits noxious fumes that rapidly drain health.' },
			],
			'Defend': [
				{ name: 'Propaganda Vandal', note: 'Protect a denizen vandalising a poster from the District Guard.' },
				{ name: 'Biofilm Overgrowth', note: 'Sewer pipes attacked by microbial colonies.' },
			],
		},
	},
	{
		id: 'fruma-e', name: 'The Fruma Foray (East)', region: 'Mistwoods & Highlands',
		level: 115, coords: '-1294, 75, -1146', hue: '#34d399',
		quests: ['True Colours'],
		caves: ['Nesting Place', 'Citadel Catacombs', 'Entozoon Takeover', 'Estalis Gallery', 'Krisa Manor', 'Liftal Castle', 'Tericen Stables', 'Saltpetre Mine', 'Glacier Tunnels', 'Northern Outpost'],
		timer: null, start: 90, complete: 210, dmg: 5, hp: 5,
		blurb: 'The highest-level lootrun, at the Hyloch train station. Same soft scaling as West - the other marathon camp.',
		incomplete: true,
		challenges: {
			'Spelunk': [
				{ name: 'Nesting Place' }, { name: 'Citadel Catacombs' }, { name: 'Entozoon Takeover' },
				{ name: 'Estalis Gallery' }, { name: 'Krisa Manor' }, { name: 'Liftal Castle' },
				{ name: 'Tericen Stables' }, { name: 'Saltpetre Mine' }, { name: 'Glacier Tunnels' },
				{ name: 'Northern Outpost' },
			],
			'Slay Mobs': [
				{ name: 'Canopy Ambush', note: 'The Canopy mistakes you for a Changeling.' },
				{ name: 'Fort Hegea Defense', note: 'Guards at the lower entrance to Fort Hegea.' },
			],
			'Slay Target': [{ name: 'Aelumia Gatekeepers', note: 'Wings soldiers - Vanguard has 755,000 base HP.' }],
			'Destroy': [
				{ name: 'Hornet Nest', note: 'Spews hornets to defend itself.' },
				{ name: "Queen's Statue", note: 'Guarded by Wings soldiers and Knights.' },
				{ name: 'Guard Supply Wagon', note: 'Highlands crossroads, defended by the Highlands Guard.' },
			],
			'Defend': [
				{ name: 'Sleeping Fox', note: 'Mistwoods wildlife attacks a sleeping fox.' },
				{ name: 'Aldwell Invasion', note: 'The bridge to Aldwell vs the Mistwoods Guard.' },
			],
		},
	},
];
const RANKS = [
	{ r: 1, t: 'Rookie I', xp: 0, total: 0, perk: 'Base kit - Blue, Purple and Yellow Beacons' },
	{ r: 2, t: 'Rookie II', xp: 100, total: 100, perk: '+ Aqua Beacon' },
	{ r: 3, t: 'Rookie III', xp: 100, total: 200, perk: '+ Orange Beacon' },
	{ r: 4, t: 'Assistant I', xp: 100, total: 300, perk: '+1 Beacon Reroll per run' },
	{ r: 5, t: 'Assistant II', xp: 100, total: 400, perk: '+ Green Beacon' },
	{ r: 6, t: 'Assistant III', xp: 120, total: 520, perk: '+50% Walk Speed in interludes, +5% Vibrant chance' },
	{ r: 7, t: 'Sentinel I', xp: 150, total: 670, perk: '+ Red Beacon' },
	{ r: 8, t: 'Sentinel II', xp: 190, total: 860, perk: '+1 default Beacon Choice, +1 default Boon Choice' },
	{ r: 9, t: 'Sentinel III', xp: 240, total: 1100, perk: '+ White Beacon' },
	{ r: 10, t: 'Elite I', xp: 300, total: 1400, perk: '+ Grey Beacon (Missions)' },
	{ r: 11, t: 'Elite II', xp: 380, total: 1780, perk: '+5% Vibrant (10% total), +1 daily free End Reroll, + Pink Beacon' },
	{ r: 12, t: 'Elite III', xp: 480, total: 2260, perk: '+ Violet Beacon' },
	{ r: 13, t: 'Admiral', xp: 600, total: 2860, perk: '+ Dark Grey Beacon, +1 Beacon Reroll per run' },
	{ r: 14, t: 'Commander', xp: 750, total: 3610, perk: '+ Rainbow Beacon' },
	{ r: 15, t: 'Master', xp: 1000, total: 4610, perk: '+ Crimson Beacon (Trials)' },
	{ r: 16, t: 'Grandmaster', xp: 4000, total: 8610, perk: 'Prestige rank - no further perks' },
];
const BEACONS = [
	{ n: 'Blue', c: '#5555ff', rank: 'Rookie I', max: '30', e: 'Choose a Boon at 100 / 200 / 300 / 400% Potency', note: 'One of the three common beacons; rarer deep into a long run.' },
	{ n: 'Purple', c: '#aa00aa', rank: 'Rookie I', max: '-', e: '+2 / 4 / 6 / 8 Curses AND +2 / 4 / 6 / 8 End Reward Pulls', note: 'The core risk-for-reward engine of every run.' },
	{ n: 'Yellow', c: '#ffff55', rank: 'Rookie I', max: '-', e: 'Spawn 2 / 3 / 4 / 5 Flying Chests', note: 'Next beacon offer is blocked until the flying chests are opened or abandoned.' },
	{ n: 'Aqua', c: '#55ffff', rank: 'Rookie II', max: '-', e: 'Empower / Greatly / Maximally Empower the NEXT beacon (+1/+2/+3 tiers)', note: 'Stacks with itself and with Vibrant, capped at +3 tiers. Dying wipes the stored boost.' },
	{ n: 'Orange', c: '#ffaa00', rank: 'Rookie III', max: '-', e: '+1 Beacon choice for the next 10 / 15 / 20 / 25 challenges', note: 'Hard cap of 6 choices at once. Rarer after challenge 10.' },
	{ n: 'Green', c: '#55ff55', rank: 'Assistant II', max: '-', e: '+210 / 330 / 450 / 570s time. Mobs gain NO buffs this challenge', note: 'The only way past the 15-minute timer cap. Never appears twice in a row.' },
	{ n: 'Red', c: '#ff5555', rank: 'Sentinel I', max: '-', e: '+6 / 9 / 12 / 15 challenges, but NO time bonus for completing them', note: 'Never twice in a row. Removed once you hit the 100-challenge cap.' },
	{ n: 'White', c: '#ffffff', rank: 'Sentinel III', max: '1', e: '+15 / 20 / 25 / 30 challenges', note: 'One per run. Becomes one of the rarest beacons after challenge 10.' },
	{ n: 'Grey', c: '#aaaaaa', rank: 'Elite I', max: '3', e: 'Choose a Mission out of 3 / 4 / 5 / 5', note: 'Skipping it ~10–12 times removes it from the pool. Take them early.' },
	{ n: 'Pink', c: '#ff55ff', rank: 'Elite II', max: '-', e: '+2 / 3 / 4 / 5 Beacon Rerolls', note: 'Rarer after challenge 10.' },
	{ n: 'Violet', c: '#8b5cf6', rank: 'Elite III', max: '-', e: '+10 / 8 / 6 / 4 Curses, +10 End Reward Pulls', note: 'Cannot appear before challenge 10. Higher tier = FEWER curses. Never twice in a row.' },
	{ n: 'Dark Grey', c: '#555555', rank: 'Admiral', max: '2', e: 'Remove a completed Mission (of 2/3/4/5), then add a Grey Beacon to the pool', note: 'Only from challenge 15 onward. The removed mission is never offered again.' },
	{ n: 'Rainbow', c: '#ff8ae2', rank: 'Master', max: '-', e: 'Guaranteed Vibrant Beacons for the next 15 / 20 / 25 / 30 challenges', note: 'Not before challenge 10; gets less rare the longer you go without one.' },
	{ n: 'Crimson', c: '#b80000', rank: 'Master', max: '2', e: 'Choose a Trial out of 2 / 3 / 4 / 4', note: 'Skipping ~5–7 times removes it from the pool.' },
];
const BOONS = [
	{ n: 'Persnickety', t: 'Dynamic', d: 'Once you have been offered a Blue or Purple Beacon more than 20 times, gain the effect.', max: '-' },
	{ n: 'Picky Looter', t: 'Dynamic', d: 'Gain the effect every time you are offered a Yellow Beacon.', max: 'x15' },
	{ n: 'Heavensent', t: 'Dynamic', d: 'Gain the effect for each Beacon offered.', max: 'x15' },
	{ n: 'Slowrunner', t: 'Dynamic', d: 'Gain the effect while under 6 minutes remain on the timer.', max: '-' },
	{ n: 'Clockworker', t: 'Dynamic', d: 'Gain the effect for every minute left on the timer.', max: 'x15' },
	{ n: 'Looter', t: 'Dynamic', d: 'Gain the effect for every 4 items offered from a chest.', max: 'x15' },
	{ n: 'Serendipity', t: 'Dynamic', d: 'Gain the effect every time you open a chest.', max: 'x15' },
	{ n: 'Bad Omen', t: 'Dynamic', d: 'Gain the effect every time you get a Curse.', max: 'x8' },
	{ n: 'Midas Touch', t: 'Dynamic', d: 'Gain the effect every time you get a Boon.', max: 'x8' },
	{ n: 'Killstreak', t: 'Dynamic', d: 'Gain the effect for 60s every 10 mobs killed; duration resets on each kill.', max: '-' },
	{ n: 'Persistent Champion', t: 'Dynamic', d: 'Gain the effect every time you complete a challenge.', max: 'x15' },
	{ n: 'Patient Champion', t: 'Dynamic', d: 'Once you reach 20 challenges completed, gain the effect.', max: '-' },
	{ n: 'Parsimonious', t: 'Static', d: 'Immediately gain the effect for every 10 items offered from chests so far.', max: 'x15' },
	{ n: 'Madman', t: 'Static', d: 'Immediately gain the effect for every Curse you currently have.', max: 'x8' },
	{ n: 'Lightbringer', t: 'Static', d: 'Immediately gain the effect for every Boon you currently have.', max: 'x5' },
	{ n: 'Mob Slaughter', t: 'Static', d: 'Immediately gain the effect for every 10 mobs killed this run.', max: 'x15' },
	{ n: 'Retrograde Champion', t: 'Static', d: 'Immediately gain the effect for every challenge completed this run.', max: 'x10' },
];
const MISSIONS = [
	{ n: 'Cleansing Greed', d: 'Opening a Flying Chest removes one Curse.' },
	{ n: 'Materialism', d: 'Every challenge additionally spawns 2 Flying Chests.' },
	{ n: 'Hoarder', d: 'Opening 1 non-flying chest spawns a Flying Chest after your next challenge (max 4).' },
	{ n: "Jester's Trick", d: 'Every 25 items offered from Flying Chests: random +3 pulls, +1 challenge, +1 curse or +60s.' },
	{ n: 'Interest Scheme', d: 'Gaining 3 pulls adds +1 Flying Chest to your next Yellow Beacon (max 15).' },
	{ n: "Orphion's Grace", d: 'Boons are 50% more effective (multiplicative).' },
	{ n: 'Opal Offering', d: 'On gaining a Curse, consume 1 Boon for +1 pull, +2 extra per 50% potency over 100%.' },
	{ n: 'Gourmand', d: '+3 Beacon Choice when you use a Reroll (global cap 6). Resets when a challenge starts.' },
	{ n: 'Route Indigo', d: 'Purple and Blue Beacons are obscured but always Greatly Empowered.' },
	{ n: 'Ostinato', d: 'Duplicate Boon types give +2 pulls each, but permanently lose 50% potency per duplicate.' },
	{ n: 'Equilibrium', d: 'Gaining a Curse boosts your next Boon potency by +100% (max +600%).' },
	{ n: 'Balancing Act', d: 'Cleanse 2 Curses per challenge, most-stacked type first.' },
	{ n: 'Porphyrophobia', d: 'Being offered a Violet Beacon gives +6 Curses; Purple Beacons give double pulls.' },
	{ n: 'Radiant Hunter', d: 'Killing a Radiant challenge mob gives +1 pull (5/challenge); cleanses Radiance curses per 15 pulls.' },
	{ n: 'Inner Peace', d: 'Curses are 33% less effective.' },
	{ n: 'Brass Tacks', d: 'After an Orange Beacon, cleanse 2 Curses per Beacon Choice you have.' },
	{ n: 'Exorcist', d: 'Violet Beacons cleanse Curses instead of granting them.' },
	{ n: 'Optimism', d: 'Rerolled beacons are not re-offered unless you run out of options.' },
	{ n: 'High Spirits', d: '+50% Vibrancy chance.' },
	{ n: 'Beleza Pura', d: 'If an Aqua Beacon is offered, all other offered beacons get +1 tier.' },
	{ n: 'Backup Beat', d: 'Every +300s added to the timer gives +1 Beacon Reroll.' },
	{ n: 'Requiem', d: 'For 15 minutes, enemy scaling and Curses are voided.' },
	{ n: 'Stasis', d: 'Timer does not decrease while picking a Beacon (max 5m saved).' },
	{ n: 'Chronokinesis', d: 'Non-flying chests give +1 pull but cost 10s (+5s per chest). Completing a challenge refunds 15s.' },
	{ n: 'Training Arc', d: 'Gaining 90s adds +1 pull to your next Violet Beacon (max +15).' },
	{ n: 'Thrill Seeker', d: '+1 pull per Red Beacon challenge, +1 more per 6 challenges (max 4). Reset by a Green Beacon.' },
	{ n: 'Knife Edge', d: 'After a challenge gain +7 pulls, minus 1 per challenge you have remaining.' },
	{ n: "King's Court", d: '+1 Crimson Beacon permanently added to your pool.' },
	{ n: 'Temporal Spur', d: 'After a challenge, spend 120s for a random +3 pulls, +1 challenge, or 2–3 Flying Chests.' },
	{ n: 'High Roller', d: '+1 End Reward Reroll (kept if the mission is removed).' },
	{ n: 'Redemption', d: '+1 End Reward Sacrifice (kept if the mission is removed).' },
	{ n: 'Sacrificial Ritual', d: 'After a challenge, consume 1 pull to gain +3 challenges.' },
	{ n: 'Complete Chaos', d: 'After a challenge, get an extra random Beacon reward.' },
];
const TRIALS = [
	{ n: 'Adrenaline Junkie', t: 'Until you gain 30 pulls, lose 100% potency from a random Boon every 15s during interludes.', r: '+2 End Reward Rerolls' },
	{ n: 'Dying Light', t: 'Until you reach +800% total Boon Potency, boons drain 5% potency per 5s.', r: 'Rainbow Beacons also grant +1 End Reward Sacrifice' },
	{ n: 'Monochromokopia', t: 'Until you gain +30 pulls, completed beacons become Obscured for 7 challenges.', r: 'Extra White, Grey and Dark Grey Beacon in your pool' },
	{ n: 'Chronotrigger', t: 'For 12 challenges you cannot gain time in any way.', r: 'Regain all lost time; Green Beacons now remove time and give +1.5% pulls per 120s lost' },
	{ n: 'All In', t: 'For 12 challenges, curse effects are doubled.', r: 'Each End Reward Sacrifice converts into +3 End Reward Rerolls' },
	{ n: 'Gambling Beast', t: 'After each challenge, consume 300s (+90s more each time) from the timer.', r: '+1 End Reward Reroll per activation' },
	{ n: 'Hubris', t: 'For 12 challenges, dying ends your lootrun instantly.', r: '+1 End Reward Reroll and +1 End Reward Sacrifice' },
	{ n: 'Imperitia', t: 'Until you gain +25 pulls, spell costs rise +5 mana per challenge completed.', r: '+2 End Reward Sacrifices' },
	{ n: 'Lights Out', t: 'Until you defeat 25 Radiant challenge mobs, gain 2 Radiance Chance Curses per challenge.', r: '+3 pulls per Radiance curse you have, then cleanse them' },
	{ n: 'Side Hustle', t: 'Until you open 30 chests, starting/completing/failing a challenge sets your timer to 75s.', r: '+2 End Reward Rerolls' },
	{ n: 'Sprezzatura', t: 'Until you gain 10 Curses, taking damage deals at least 5% of your HP (+1% per challenge).', r: '+1 End Reward Reroll per 5 challenges during the trial, −1 per death' },
	{ n: 'Treasury Bill', t: 'Lose 1 pull every 40s until you reach current pulls +25.', r: 'Boost your current pulls by +60%' },
	{ n: 'Ultimate Sacrifice', t: 'For 12 challenges your boons are disabled.', r: '+2 End Reward Sacrifices' },
	{ n: 'Warmth Devourer', t: 'Until you gain 25 pulls, consume 3 challenges after every challenge.', r: '+1 End Reward Reroll and +1 End Reward Sacrifice' },
];
const REWARD_ORDER = [
	{ n: 'Shiny Mythic Items', h: '#ffdf71', note: 'Lootrun-exclusive. Enchanted glint + a cosmetic stat counter. ~1 in 100,000 per pull.' },
	{ n: 'Normal Mythic Items', h: '#e08ce0', note: '~1 in 25,000 per pull, per specific item.' },
	{ n: 'Corkian Insulators & Simulators', h: '#55ffff', note: '~1 in 6,000 each, per item.' },
	{ n: 'Wards', h: '#55ffff', note: '~1 in 6,000 each, per item.' },
	{ n: 'Liquid Emeralds (10–20)', h: '#55ff55' },
	{ n: 'Liquid Emeralds (1–3)', h: '#55ff55' },
	{ n: 'Lootrun-Exclusive Fabled & Legendary', h: '#ff5555' },
	{ n: 'Lootrunning Mastery Tomes', h: '#ffaa00' },
	{ n: 'Normal Fabled Items', h: '#ff7777' },
	{ n: 'Normal Legendary Items', h: '#55ffff' },
	{ n: 'Ek Runes (Fruma camps only)', h: '#c084fc' },
	{ n: 'Tol / Uth / Nii Runes', h: '#c084fc' },
	{ n: 'Emerald Blocks', h: '#55ff55' },
	{ n: 'Broken Corrupted Dungeon Keys', h: '#94a3b8' },
	{ n: 'Rare Items', h: '#ff55ff' },
	{ n: 'Unique Items', h: '#ffff55' },
];
const CheckListIcon = () => (
	<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
		<path d="M9 11l3 3L22 4" /><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" />
	</svg>
);
const ResetPill = (p: { label: string; target: () => Date; hue: string }) => (
	<span class="flex items-center gap-1.5 px-2 py-1 rounded-lg border text-[10px] font-bold shrink-0"
		style={{ color: p.hue, 'border-color': `${p.hue}44`, background: `${p.hue}12` }}>
		<Timer size={10} class="shrink-0" />
		<span class="uppercase tracking-wider opacity-80">{p.label}</span>
		<Countdown target={p.target} accent={p.hue} class="text-[11px]" />
	</span>
);
type GuideTab = 'basics' | 'beacons' | 'boons' | 'missions' | 'trials' | 'rewards' | 'division' | 'strategy';
const [selectedId, setSelectedId] = createSignal<string>('guide');
const [tab, setTab] = createSignal<GuideTab>('basics');
export default function Lootruns(props: { primaryColor: string; currentPlayer?: any }) {
	const P = () => props.primaryColor || '#4f46e5';
	const flat = () => (props.currentPlayer?.theme?.style || 'flat') === 'flat';
	const camp = createMemo(() => CAMPS.find(c => c.id === selectedId()) || null);
	const accent = () => camp()?.hue || P();
	let detailRef!: HTMLDivElement;
	let listRef!: HTMLDivElement;
	let headerRef!: HTMLDivElement;
	const [headerH, setHeaderH] = createSignal(0);
	onMount(() => {
		const measure = () => setHeaderH(headerRef?.offsetHeight || 0);
		measure();
		const ro = new ResizeObserver(measure);
		if (headerRef) ro.observe(headerRef);
		onCleanup(() => ro.disconnect());
	});
	// NO SCROLL MEMORY: entering the tab, switching camps, or switching guide
	// sub-tabs ALWAYS jumps to the absolute very top of the page.
	const jumpToPageTop = () => {
		requestAnimationFrame(() => requestAnimationFrame(() => {
			let node: HTMLElement | null = (listRef || detailRef)?.parentElement || null;
			while (node) {
				if (node.scrollHeight > node.clientHeight + 1) node.scrollTop = 0;
				node = node.parentElement;
			}
			window.scrollTo(0, 0);
			const se = document.scrollingElement as HTMLElement | null;
			if (se) se.scrollTop = 0;
		}));
	};
	// Non-deferred: fires on mount (tab switch) AND on every entry / sub-tab change.
	createEffect(on([selectedId, tab], jumpToPageTop));
	const TABS: { id: GuideTab; label: string; icon: any }[] = [
		{ id: 'basics', label: 'How It Works', icon: <Info size={13} /> },
		{ id: 'beacons', label: 'Beacons', icon: <Compass size={13} /> },
		{ id: 'boons', label: 'Boons', icon: <Sparkles size={13} /> },
		{ id: 'missions', label: 'Missions', icon: <ScrollText size={13} /> },
		{ id: 'trials', label: 'Trials', icon: <ShieldAlert size={13} /> },
		{ id: 'rewards', label: 'Rewards', icon: <Gift size={13} /> },
		{ id: 'division', label: 'Division', icon: <Crown size={13} /> },
		{ id: 'strategy', label: 'Short vs Long', icon: <Route size={13} /> },
	];
	const kindKeys = (c: Camp): ChallengeKind[] =>
		(['Spelunk', 'Slay Mobs', 'Slay Target', 'Destroy', 'Defend'] as ChallengeKind[]).filter(k => c.challenges[k].length > 0);
	const totalChallenges = (c: Camp) => kindKeys(c).reduce((a, k) => a + c.challenges[k].length, 0);
	return (
		<div class={`w-full flex flex-col gap-4 font-sans pb-10 pt-2 ${flat() ? 'loot-flat' : ''}`}>
			<KitStyles />
			<style>{`
.loot-flat [class*="rounded"]{border-radius:0}
.loot-flat .kit-card:hover{transform:none}
.loot-flat .kit-scroll::-webkit-scrollbar-track{border-radius:0}
.loot-flat .kit-scroll::-webkit-scrollbar-thumb{border-radius:0}
`}</style>
			{/* STICKY HEADER */}
			<div ref={headerRef}
				class="sticky top-0 z-30 -mx-2 px-2 pt-2 pb-2">
				<Hero
					solid
					img="/wynncraft/Items/Etc/MythicBox.png"
					title="Lootruns"
					sub="Procedural cave-and-challenge runs for Mythics, Emeralds and Shiny Mythics. Start with the guide, then pick a camp."
					accent={P()}
					badges={
						<>
							<ResetPill label="Chest pool" target={RESETS.lootrunPool} hue="#ffdf71" />
							<ResetPill label="Daily bonus" target={RESETS.lootrunDaily} hue="#38bdf8" />
							<Chip hue="#94a3b8">8 camps · 10 min cooldown</Chip>
						</>
					}
				/>
			</div>
			<div class="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start pt-1">
				{/* STICKY LIST */}
				<div ref={listRef} class="xl:col-span-3 xl:sticky self-start w-full" style={{ top: (headerH() + 8) + 'px', 'scroll-margin-top': (headerH() + 12) + 'px' }}>
					<div class="rounded-2xl border overflow-hidden flex flex-col"
						style={{
							'border-color': `${P()}30`,
							background: 'linear-gradient(168deg, rgba(15,23,42,.92), rgba(6,10,22,.96))',
							'max-height': `calc(100vh - ${headerH() + 28}px)`
						}}>
						<div class="px-3 py-2.5 border-b shrink-0 flex items-center gap-2"
							style={{ 'border-color': `${P()}22`, background: `${P()}0d` }}>
							<Compass size={14} style={{ color: P() }} />
							<span class="text-[11px] font-black text-white uppercase tracking-[0.16em]">Lootrun Guide</span>
						</div>
						<div class="overflow-y-auto kit-scroll p-2 flex flex-col gap-1.5 max-h-[40vh] xl:max-h-none xl:flex-1">
							<button onClick={() => setSelectedId('guide')}
								class="relative overflow-hidden flex flex-col gap-1 px-3 py-2.5 rounded-xl border text-left transition-all"
								style={selectedId() === 'guide'
									? { 'border-color': `${P()}88`, background: `linear-gradient(140deg, ${P()}22, rgba(6,10,22,.9))` }
									: { 'border-color': `${P()}33`, background: `${P()}0d` }}>
								<div class="flex items-center justify-between gap-2 w-full">
									<span class="text-[13px] font-bold flex items-center gap-2" style={{ color: selectedId() === 'guide' ? '#fff' : P() }}>
										<Info size={14} /> General Guide
									</span>
									<Chip hue="#22d3ee">Start here</Chip>
								</div>
								<span class="text-[10px] text-slate-400 font-semibold">Beacons, boons, missions, trials, rewards & meta</span>
							</button>
							<span class="text-[9px] font-black text-slate-500 uppercase tracking-[0.18em] px-1 pt-1">The eight camps</span>
							<For each={CAMPS}>{c => {
								const on = () => selectedId() === c.id;
								return (
									<button onClick={() => setSelectedId(c.id)}
										class="relative overflow-hidden flex flex-col gap-1 px-3 py-2.5 rounded-xl border text-left transition-all"
										style={on()
											? { 'border-color': `${c.hue}88`, background: `linear-gradient(140deg, ${c.hue}20, rgba(6,10,22,.9))` }
											: { 'border-color': '#1e293b', background: 'rgba(15,23,42,.5)' }}>
										<Show when={on()}><span class="absolute inset-y-0 left-0 w-0.5" style={{ background: c.hue }} /></Show>
										<div class="flex items-center justify-between gap-2 w-full">
											<span class={`text-[13px] font-bold truncate ${on() ? 'text-white' : 'text-slate-300'}`}>
												{c.name.replace('Canyon of the Lost Excursion ', 'Canyon ').replace('The ', '')}
											</span>
											<span class="text-[10px] font-mono font-black px-1.5 py-0.5 rounded border shrink-0"
												style={{ color: c.hue, 'border-color': `${c.hue}55`, background: `${c.hue}15` }}>Lv.{c.level}</span>
										</div>
										<span class="text-[10px] text-slate-500 font-semibold truncate flex items-center gap-1.5">
											<MapPin size={10} /> {c.region}
										</span>
									</button>
								);
							}}</For>
						</div>
					</div>
				</div>
				{/* DETAIL */}
				<div ref={detailRef} class="xl:col-span-9 flex flex-col gap-4 min-w-0"
					style={{ 'scroll-margin-top': (headerH() + 12) + 'px' }}>
					{/* STICKY tab / meta bar */}
					<div class="sticky z-20" style={{ top: headerH() + 'px' }}>
						<Show when={selectedId() === 'guide'} fallback={
							<div class="rounded-xl border px-3 py-2.5 flex flex-wrap items-center gap-2"
								style={{ 'border-color': `${accent()}66`, background: `linear-gradient(120deg, ${accent()}1f, rgba(34,211,238,.10)), #0b1120` }}>
								<span class="text-[13px] font-black text-white mr-1">{camp()?.name}</span>
								<Chip hue={accent()}>Lv. {camp()?.level}+</Chip>
								<Chip hue="#94a3b8"><MapPin size={9} class="inline mr-1" />{camp()?.coords}</Chip>
								<Show when={camp()?.timer}><Chip hue="#22d3ee"><Timer size={9} class="inline mr-1" />Start {camp()!.timer}</Chip></Show>
								<Chip hue="#34d399">+{camp()?.start}s start · +{camp()?.complete}s clear</Chip>
								<Chip hue="#fb7185">+{camp()?.dmg}% dmg · +{camp()?.hp}% HP</Chip>
								<Chip hue="#a855f7">{camp() ? totalChallenges(camp()!) : 0} challenges</Chip>
							</div>
						}>
							<div class="flex flex-wrap gap-1.5 rounded-xl border px-2 py-2"
								style={{ 'border-color': `${P()}55`, background: `linear-gradient(120deg, ${P()}1f, rgba(34,211,238,.10)), #0b1120` }}>
								<For each={TABS}>{t => (
									<TabPill active={tab() === t.id} onClick={() => setTab(t.id)} accent={P()} icon={t.icon}>{t.label}</TabPill>
								)}</For>
							</div>
						</Show>
					</div>
					{/* GUIDE */}
					<Show when={selectedId() === 'guide'}>
						<Show when={tab() === 'basics'}>
							<Panel title="Live reset timers" icon={<Clock size={15} />} accent="#ffdf71" note="Countdowns follow your local clock and roll over automatically">
								<div class="grid grid-cols-1 md:grid-cols-2 gap-2">
									<ResetTimer label="Reward chest pool" target={RESETS.lootrunPool} accent="#ffdf71" note="Friday 18:00 UTC · new Mythics & Shiny" icon={<Gift size={10} />} />
									<ResetTimer label="Daily camp bonus" target={RESETS.lootrunDaily} accent="#38bdf8" note="Midnight Eastern · per camp" icon={<Sparkles size={10} />} />
								</div>
							</Panel>
							<div class="grid grid-cols-1 md:grid-cols-2 gap-4">
								<Panel title="Getting in" icon={<Users size={14} />} accent={P()}>
									<ul class="flex flex-col gap-2">
										<Bullet hue={P()}>Join the <strong class="text-white">Lootrun Division</strong> for free - Lootrun Chief, Silverbull HQ east of Cinfras.</Bullet>
										<Bullet hue={P()}>Each region needs its quests and most of its caves completed first.</Bullet>
										<Bullet hue={P()}>You <strong class="text-white">verify your loadout</strong> at the Lootrun Master. Armour, weapon, accessories and potions <strong class="text-rose-300">cannot be changed mid-run</strong>.</Bullet>
										<Bullet hue={P()}><strong class="text-white">10-minute cooldown</strong> after starting a run before you can attempt it again.</Bullet>
										<Bullet hue="#fb7185"><strong class="text-rose-300">Pulls expire 2 hours after the run. Claim them.</strong></Bullet>
										<Bullet hue="#ffdf71">First run at each camp each day: <strong class="text-white">+100 Division XP, +10 Reward Pulls, +1 Reroll</strong> (Elite II+). Doubled with Silverbull.</Bullet>
									</ul>
								</Panel>
								<Panel title="The timer" icon={<Timer size={14} />} accent="#22d3ee" note="The run ends the instant it hits zero">
									<ul class="flex flex-col gap-2">
										<Bullet hue="#22d3ee">Time is gained when a challenge <strong class="text-white">starts</strong> and when it <strong class="text-white">completes</strong>.</Bullet>
										<Bullet hue="#fb7185">Failing a challenge or dying: back to camp, <strong class="text-white">−1 minute</strong>, and −1 attemptable challenge (except dying outside a challenge).</Bullet>
										<Bullet hue="#22d3ee">Timer is capped at <strong class="text-white">15 minutes</strong>. Only <strong class="text-emerald-300">Green Beacons</strong> can push past it.</Bullet>
										<Bullet hue="#f59e0b">While above 15 minutes, start/complete time bonuses are skipped entirely - they do not count for missions either.</Bullet>
										<Bullet hue="#34d399"><strong class="text-white">4 completed challenges</strong> minimum to open the Reward Chest.</Bullet>
									</ul>
								</Panel>
								<Panel title="Challenge types" icon={<Layers size={14} />} accent="#a855f7">
									<For each={['Spelunk', 'Slay Mobs', 'Slay Target', 'Destroy', 'Defend'] as ChallengeKind[]}>{k => (
										<div class="rounded-xl border p-2.5" style={{ 'border-color': `${KIND_HUE[k]}33`, background: `${KIND_HUE[k]}0a` }}>
											<span class="text-[11px] font-black flex items-center gap-1.5" style={{ color: KIND_HUE[k] }}>{KIND_ICON[k]} {k}</span>
											<p class="text-[11px] text-slate-300 mt-0.5 leading-snug">{KIND_RULE[k]}</p>
										</div>
									)}</For>
								</Panel>
								<Panel title="Mob scaling & curses" icon={<TrendingUp size={14} />} accent="#fb7185" note="Every challenge makes the next one harder">
									<div class="rounded-xl border border-[#3a2a3f] bg-[#120b14] p-3 font-mono text-[11px] text-slate-300">
										<div>b + (b × m × x) + (b × c × n) = s</div>
										<div class="text-[10px] text-slate-500 mt-1.5 leading-relaxed">b = base stat · m = camp modifier · x = challenges attempted · c = curse modifier · n = number of that curse</div>
									</div>
									<ul class="flex flex-col gap-2">
										<Bullet hue="#fb7185">Each curse adds one of: <strong class="text-white">+25% Health</strong>, <strong class="text-white">+25% Damage</strong>, <strong class="text-white">+2.5% Damage Resistance</strong>, <strong class="text-white">+2.5% Radiant Chance</strong>, <strong class="text-white">+1 Radiant Power</strong>.</Bullet>
										<Bullet hue="#fb7185">Curses stack additively with each other and apply <em>before</em> scaling.</Bullet>
										<Bullet hue="#f59e0b">Caps: Damage Resistance <strong class="text-white">+70%</strong>, Radiant Chance <strong class="text-white">+100%</strong>. Past a cap you only roll the other types.</Bullet>
										<Bullet hue="#34d399">A <strong class="text-emerald-300">Green Beacon</strong> challenge applies no scaling at all.</Bullet>
									</ul>
								</Panel>
								<Panel title="Radiance - the run killer" icon={<AlertTriangle size={14} />} accent="#ffdf71">
									<ul class="flex flex-col gap-2">
										<Bullet hue="#ffdf71">Radiant Chance curses make a share of mobs Radiant - tougher and harder-hitting. Destroy objectives are exempt.</Bullet>
										<Bullet hue="#f59e0b">Radiant Power <strong class="text-white">5+</strong>: they <strong class="text-rose-300">explode on death</strong>, radius growing with power.</Bullet>
										<Bullet hue="#fb7185">Power <strong class="text-white">10+</strong>: they spread Radiance on death.</Bullet>
										<Bullet hue="#b80000">Power <strong class="text-white">15+</strong>: their stat bonuses scale <strong class="text-white">exponentially</strong>. This is where runs end.</Bullet>
									</ul>
								</Panel>
								<Panel title="Last-challenge Guide" icon={<Info size={14} />} accent="#94a3b8" note="The run ends before the final challenge resolves">
									<div class="rounded-xl border border-emerald-500/30 bg-emerald-500/8 p-2.5">
										<span class="text-[10px] font-black text-emerald-300 uppercase tracking-widest">Still works</span>
										<p class="text-[11px] text-slate-300 mt-0.5">Extra challenges from Red / White Beacons · Pulls from Purple / Dark Grey Beacons</p>
									</div>
									<div class="rounded-xl border border-rose-500/30 bg-rose-500/8 p-2.5">
										<span class="text-[10px] font-black text-rose-300 uppercase tracking-widest">Does NOT work</span>
										<p class="text-[11px] text-slate-300 mt-0.5 leading-snug">Curses from Purple / Dark Grey · Blue Beacons · Grey & Crimson Beacons · Yellow flying chests · Chronokinesis pulls · Sacrificial Ritual · Gambling Beast · completing pending missions or trials.</p>
									</div>
									<p class="text-[11px] text-amber-200 leading-relaxed">Plan your last challenge accordingly - do not bank on a mission finishing there.</p>
								</Panel>
							</div>
						</Show>
						<Show when={tab() === 'beacons'}>
							<Panel title="Beacon reference" icon={<Compass size={14} />} accent={P()} note="2 offered by default, 3 at Sentinel II+. Hard cap of 6 choices. Rerolls change both the challenge and the colour.">
								<div class="grid grid-cols-1 md:grid-cols-2 gap-2.5">
									<For each={BEACONS}>{b => (
										<div class="rounded-xl border p-3 flex flex-col gap-1.5" style={{ 'border-color': `${b.c}44`, background: `linear-gradient(150deg, ${b.c}12, rgba(6,10,22,.9))` }}>
											<div class="flex items-center justify-between gap-2">
												<span class="text-[13px] font-black flex items-center gap-2" style={{ color: b.c }}>
													<span class="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: b.c, 'box-shadow': `0 0 8px ${b.c}` }} />{b.n}
												</span>
												<div class="flex gap-1"><Chip hue="#94a3b8">{b.rank}</Chip><Show when={b.max !== '-'}><Chip hue="#fb7185">max {b.max}</Chip></Show></div>
											</div>
											<p class="text-[11px] text-white font-semibold leading-snug">{b.e}</p>
											<p class="text-[10px] text-slate-400 leading-snug">{b.note}</p>
										</div>
									)}</For>
								</div>
								<div class="rounded-xl border border-cyan-500/30 bg-cyan-500/8 p-3">
									<span class="text-[10px] font-black text-cyan-300 uppercase tracking-widest">Vibrant & tiers</span>
									<p class="text-[11px] text-slate-300 mt-1 leading-relaxed">From Assistant III, beacons can be <strong class="text-white">Vibrant</strong> (+1 tier). Aqua stacks with Vibrant up to +3 tiers. Chat colour tells you the tier: <span class="text-white font-bold">white 0</span> · <span class="text-cyan-300 font-bold">aqua 1</span> · <span class="text-fuchsia-300 font-bold">purple 2</span> · <span class="text-pink-300 font-bold">rainbow 3</span>.</p>
								</div>
							</Panel>
						</Show>
						<Show when={tab() === 'boons'}>
							<Panel title="Boons" icon={<Sparkles size={14} />} accent="#5555ff" note="Offered after a Blue Beacon. Dynamic = ongoing trigger. Static = one immediate payout based on progress so far.">
								<div class="grid grid-cols-1 md:grid-cols-2 gap-2">
									<For each={BOONS}>{b => (
										<div class="rounded-xl border p-2.5 flex flex-col gap-1" style={{ 'border-color': b.t === 'Dynamic' ? '#5555ff44' : '#22d3ee44', background: b.t === 'Dynamic' ? 'rgba(85,85,255,.07)' : 'rgba(34,211,238,.07)' }}>
											<div class="flex items-center justify-between gap-2">
												<span class="text-[12px] font-black text-white">{b.n}</span>
												<div class="flex gap-1"><Chip hue={b.t === 'Dynamic' ? '#818cf8' : '#22d3ee'}>{b.t}</Chip><Show when={b.max !== '-'}><Chip hue="#94a3b8">{b.max}</Chip></Show></div>
											</div>
											<p class="text-[11px] text-slate-300 leading-snug">{b.d}</p>
										</div>
									)}</For>
								</div>
								<p class="text-[11px] text-slate-400 leading-relaxed">Boons can roll Skill Points, Loot Bonus / Quality, Damage %, Spell Damage %, Health Bonus, Health Regen, Mana Regen / Steal / Max, Walk Speed and Enemy Weakness. Stacking boons have hard caps - a Looter boon caps at +150% Walk Speed no matter how many items you find.</p>
							</Panel>
						</Show>
						<Show when={tab() === 'missions'}>
							<Panel title="Missions" icon={<ScrollText size={14} />} accent="#aaaaaa" note="Offered after 4 challenges and via Grey Beacons. One active at a time, max 4 completed per run.">
								<div class="rounded-xl border border-amber-500/30 bg-amber-500/8 p-3">
									<p class="text-[11px] text-amber-200 leading-relaxed">Objectives are randomised: gain time, earn pulls, open chests, collect boons/curses, or be offered beacons. <strong class="text-white"> Missions that reward Rerolls or Sacrifices do not pay out if completed on the last challenge.</strong></p>
								</div>
								<div class="grid grid-cols-1 md:grid-cols-2 gap-2">
									<For each={MISSIONS}>{m => (
										<div class="rounded-xl border border-slate-600/40 bg-slate-500/6 p-2.5">
											<span class="text-[12px] font-black text-slate-100">{m.n}</span>
											<p class="text-[11px] text-slate-300 leading-snug mt-0.5">{m.d}</p>
										</div>
									)}</For>
								</div>
							</Panel>
						</Show>
						<Show when={tab() === 'trials'}>
							<Panel title="Trials" icon={<ShieldAlert size={14} />} accent="#b80000" note="Crimson Beacons, challenge 20+. One active at a time, 2 Crimson Beacons per run by default.">
								<div class="rounded-xl border border-rose-500/30 bg-rose-500/8 p-3">
									<p class="text-[11px] text-rose-200 leading-relaxed">Trials are the only reliable route to <strong class="text-white">End Reward Rerolls and Sacrifices</strong> - the multipliers that actually decide whether you see a Mythic. Objectives are fixed, not random. Vibrant / Aqua can raise the choice count to 4.</p>
								</div>
								<For each={TRIALS}>{t => (
									<div class="rounded-xl border border-rose-500/25 p-3 flex flex-col gap-1.5" style={{ background: 'linear-gradient(150deg, rgba(184,0,0,.10), rgba(6,10,22,.9))' }}>
										<span class="text-[13px] font-black text-rose-200">{t.n}</span>
										<div class="flex items-start gap-2"><span class="text-[9px] font-black uppercase tracking-widest text-rose-400 shrink-0 mt-0.5 w-12">Trial</span><span class="text-[11px] text-slate-300 leading-snug">{t.t}</span></div>
										<div class="flex items-start gap-2"><span class="text-[9px] font-black uppercase tracking-widest text-emerald-400 shrink-0 mt-0.5 w-12">Reward</span><span class="text-[11px] text-emerald-200 leading-snug font-semibold">{t.r}</span></div>
									</div>
								)}</For>
							</Panel>
						</Show>
						<Show when={tab() === 'rewards'}>
							<div class="grid grid-cols-1 md:grid-cols-2 gap-4">
								<Panel title="How pulls work" icon={<Gift size={14} />} accent="#34d399">
									<ResetTimer label="Chest pool reroll" target={RESETS.lootrunPool} accent="#ffdf71" note="Friday 18:00 UTC · every camp" icon={<Clock size={10} />} />
									<ul class="flex flex-col gap-2">
										<Bullet hue="#34d399">Most challenges give <strong class="text-white">1 pull</strong>; a few long or hard ones give <strong class="text-white">2</strong>.</Bullet>
										<Bullet hue="#34d399">The Reward Chest is <strong class="text-white">unaffected by Loot Bonus and Loot Quality</strong>.</Bullet>
										<Bullet hue="#22d3ee">Only <strong class="text-white">36 slots</strong> - but items are sorted by priority, so a rolled Mythic always survives truncation. 100 pulls still means 100 Mythic chances.</Bullet>
										<Bullet hue="#f59e0b">Effective pulls = <strong class="text-white">Pulls × (Rerolls used + 1)</strong>. Rerolls are the real multiplier.</Bullet>
										<Bullet hue="#fb7185"><strong class="text-rose-300">Pulls expire 2 hours after the run. Claim them.</strong></Bullet>
										<Bullet hue="#a855f7">The pool resets weekly, including a new Shiny Mythic per camp.</Bullet>
									</ul>
								</Panel>
								<Panel title="Drop priority" icon={<Layers size={14} />} accent="#ffdf71" note="Highest priority first - this is the truncation order">
									<For each={REWARD_ORDER}>{(r, i) => (
										<div class="flex items-start gap-2.5 border-b border-[#131f36] last:border-0 pb-1.5 last:pb-0">
											<span class="text-[10px] font-mono font-black text-slate-600 w-5 shrink-0 mt-0.5">{i() + 1}</span>
											<div class="min-w-0">
												<span class="text-[11px] font-bold block" style={{ color: r.h }}>{r.n}</span>
												<Show when={r.note}><span class="text-[10px] text-slate-500 leading-snug">{r.note}</span></Show>
											</div>
										</div>
									)}</For>
								</Panel>
							</div>
						</Show>
						<Show when={tab() === 'division'}>
							<Panel title="Lootrun Division" icon={<Crown size={14} />} accent="#f59e0b" note="XP scales with challenges completed. Failed runs give nothing. Capped at 500 XP per run (700 with the daily bonus).">
								<ResetTimer label="Daily bonus refresh" target={RESETS.lootrunDaily} accent="#38bdf8" note="+100 XP, +10 pulls, +1 reroll per camp" icon={<Clock size={10} />} />
								<div class="overflow-x-auto kit-scroll">
									<table class="w-full text-left text-[11px] border-collapse min-w-[560px]">
										<thead><tr class="text-[9px] font-black text-slate-500 uppercase tracking-[0.16em] border-b border-[#1e293b]">
											<th class="py-2 pr-3 w-[6%]">#</th><th class="py-2 pr-3 w-[18%]">Title</th><th class="py-2 pr-3 w-[10%]">XP</th><th class="py-2 pr-3 w-[10%]">Total</th><th class="py-2">Perks</th></tr></thead>
										<tbody><For each={RANKS}>{(r, i) => (
											<tr class="border-b border-[#131f36] last:border-0" style={{ background: i() % 2 === 0 ? 'rgba(15,23,42,.45)' : 'transparent' }}>
												<td class="py-2 pr-3 font-black text-slate-600">{r.r}</td>
												<td class="py-2 pr-3 font-bold text-white">{r.t}</td>
												<td class="py-2 pr-3 font-mono text-slate-400">{r.xp.toLocaleString()}</td>
												<td class="py-2 pr-3 font-mono text-amber-300">{r.total.toLocaleString()}</td>
												<td class="py-2 text-slate-300">{r.perk}</td>
											</tr>
										)}</For></tbody>
									</table>
								</div>
							</Panel>
						</Show>
						<Show when={tab() === 'strategy'}>
							<div class="grid grid-cols-1 md:grid-cols-2 gap-4">
								<Panel title="Short runs" icon={<Zap size={14} />} accent="#22d3ee" note="Daily bonus farming · 4–12 challenges">
									<ul class="flex flex-col gap-2">
										<Bullet hue="#22d3ee">Goal: hit the <strong class="text-white">4-challenge minimum</strong>, bank the daily bonus, move to the next camp. Eight camps a day is eight daily bonuses.</Bullet>
										<Bullet hue="#22d3ee">Prioritise <strong class="text-white">Purple</strong> for raw pulls and <strong class="text-white">Yellow</strong> for flying chests - both pay out immediately.</Bullet>
										<Bullet hue="#22d3ee">Skip Green entirely. You do not need time; you need pulls per minute.</Bullet>
										<Bullet hue="#22d3ee">Skip Grey / Crimson too - missions and trials rarely pay off inside 12 challenges.</Bullet>
										<Bullet hue="#f59e0b">Best camps: <strong class="text-white">Corkus</strong> (+120s per completion, gentle scaling) and <strong class="text-white">Canyon South</strong> for speed.</Bullet>
										<Bullet hue="#fb7185">Never take Radiance curses on a short run - you have no boon engine to offset them.</Bullet>
									</ul>
								</Panel>
								<Panel title="Long runs" icon={<Route size={14} />} accent="#a855f7" note="Mythic hunting · 40–100 challenges">
									<ul class="flex flex-col gap-2">
										<Bullet hue="#a855f7">Best camps: <strong class="text-white">Fruma West / East</strong> (5%/5% scaling, +210s per completion) then <strong class="text-white">Corkus</strong>. Avoid Molten Heights (+20% HP).</Bullet>
										<Bullet hue="#a855f7">Build the engine first: <strong class="text-white">Orange</strong> to reach 6 choices, then <strong class="text-white">Pink</strong> for rerolls. More choices = better beacons every single interlude.</Bullet>
										<Bullet hue="#a855f7">Take <strong class="text-white">Grey early</strong> - its offer rate decays and skipping it ~10–12 times removes it entirely.</Bullet>
										<Bullet hue="#a855f7">Chain <strong class="text-white">Aqua</strong> into a high-value beacon. Three Aquas in a row max out the next tier.</Bullet>
										<Bullet hue="#a855f7"><strong class="text-white">White</strong> once, <strong class="text-white">Red</strong> to extend, <strong class="text-white">Green</strong> to stay under the cap. Red gives challenges but no time - you need both.</Bullet>
										<Bullet hue="#a855f7">From challenge 20, take <strong class="text-white">Crimson</strong> trials for Rerolls / Sacrifices. Effective pulls = pulls × (rerolls + 1) - this is where Mythics actually come from.</Bullet>
										<Bullet hue="#fb7185">Manage Radiance deliberately. Use <strong class="text-white">Balancing Act</strong>, <strong class="text-white">Inner Peace</strong>, <strong class="text-white">Exorcist</strong> or <strong class="text-white">Cleansing Greed</strong> before Power hits 10.</Bullet>
									</ul>
								</Panel>
								<Panel title="Universal rules" icon={<CheckListIcon />} accent="#34d399">
									<ul class="flex flex-col gap-2">
										<Bullet hue="#34d399"><strong class="text-white">Do not die.</strong> A death costs a minute, a challenge slot, and any stored Aqua boost.</Bullet>
										<Bullet hue="#34d399">Most camps spawn <strong class="text-white">anti-camp mobs</strong> if you sit in a safespot - Flash Points in Molten Heights have 999,000 HP.</Bullet>
										<Bullet hue="#34d399">Bring your potions <em>before</em> verifying - you cannot swap gear or consumables mid-run.</Bullet>
										<Bullet hue="#34d399">Stack <strong class="text-white">Walk Speed</strong> and mobility. Interlude travel is dead time, and Assistant III gives +50% there.</Bullet>
										<Bullet hue="#34d399">Check the reward pool at <em>any</em> camp before committing - pools differ per camp and rotate weekly.</Bullet>
										<Bullet hue="#34d399">Claim within 2 hours or the pulls are gone.</Bullet>
									</ul>
								</Panel>
								<Panel title="Camp picker" icon={<Compass size={14} />} accent={P()} note="Sorted by how far a run can realistically go">
									<div class="overflow-x-auto kit-scroll">
										<table class="w-full text-left text-[11px] border-collapse min-w-[420px]">
											<thead><tr class="text-[9px] font-black text-slate-500 uppercase tracking-[0.16em] border-b border-[#1e293b]">
												<th class="py-2 pr-3">Camp</th><th class="py-2 pr-3">Lv.</th><th class="py-2 pr-3">+Time</th><th class="py-2 pr-3">Dmg</th><th class="py-2">HP</th></tr></thead>
											<tbody><For each={[...CAMPS].sort((a, b) => (a.dmg + a.hp) - (b.dmg + b.hp))}>{c => (
												<tr class="border-b border-[#131f36] last:border-0 cursor-pointer hover:bg-[#1e293b]/40 transition-colors" onClick={() => setSelectedId(c.id)}>
													<td class="py-2 pr-3 font-bold" style={{ color: c.hue }}>{c.name.replace('Canyon of the Lost Excursion ', 'Canyon ').replace('The ', '')}</td>
													<td class="py-2 pr-3 font-mono text-slate-400">{c.level}</td>
													<td class="py-2 pr-3 font-mono text-emerald-300">+{c.complete}s</td>
													<td class="py-2 pr-3 font-mono text-amber-300">{c.dmg}%</td>
													<td class="py-2 font-mono text-rose-300">{c.hp}%</td>
												</tr>
											)}</For></tbody>
										</table>
									</div>
									<p class="text-[10px] text-slate-500 leading-relaxed">Lower combined scaling = longer viable runs. Fruma's 5%/5% is in a different league from Molten Heights' 10%/20%. Click a row to open that camp.</p>
								</Panel>
							</div>
						</Show>
					</Show>
					{/* CAMP */}
					<Show when={camp()}>
						<div class="relative overflow-hidden rounded-2xl border p-4 kit-up"
							style={{ 'border-color': `${camp()!.hue}33`, background: `linear-gradient(160deg, ${camp()!.hue}18, rgba(6,10,22,.94) 60%)` }}>
							<div class="absolute inset-x-0 top-0 h-px" style={{ background: `linear-gradient(90deg,transparent,${camp()!.hue},transparent)` }} />
							<h3 class="text-xl font-black text-white leading-tight">{camp()!.name}</h3>
							<p class="text-[12.5px] text-slate-300 mt-1 leading-relaxed">{camp()!.blurb}</p>
							<Show when={camp()!.scalingNote}>
								<div class="mt-2 rounded-xl border border-amber-500/30 bg-amber-500/8 p-2.5 flex items-start gap-2">
									<AlertTriangle size={13} class="text-amber-400 shrink-0 mt-0.5" />
									<p class="text-[11px] text-amber-200 leading-relaxed">{camp()!.scalingNote}</p>
								</div>
							</Show>
							<Show when={camp()!.incomplete}>
								<p class="text-[10px] text-slate-500 mt-2 leading-relaxed">The wiki page for this camp is still under construction - some challenge details are not published yet.</p>
							</Show>
							<div class="mt-3">
								<ResetTimer label="This camp's reward chest pool rerolls" target={RESETS.lootrunPool} accent="#ffdf71" note="Friday 18:00 UTC - new Mythics, Augments, Wards and a new Shiny Mythic" icon={<Gift size={10} />} />
							</div>
						</div>
						<div class="grid grid-cols-1 md:grid-cols-2 gap-4">
							<Panel title="Required quests" icon={<ScrollText size={14} />} accent="#818cf8">
								<ul class="flex flex-col gap-2"><For each={camp()!.quests}>{q => <Bullet hue="#818cf8">{q}</Bullet>}</For></ul>
							</Panel>
							<Panel title="Required caves" icon={<Layers size={14} />} accent="#38bdf8" note={`${camp()!.caves.length} listed`}>
								<div class="flex flex-wrap gap-1.5"><For each={camp()!.caves}>{c => <Chip hue="#38bdf8">{c}</Chip>}</For></div>
							</Panel>
						</div>
						<For each={kindKeys(camp()!)}>{k => (
							<Panel title={`${k} challenges`} icon={KIND_ICON[k]} accent={KIND_HUE[k]}
								note={KIND_RULE[k]} right={<Chip hue={KIND_HUE[k]}>{camp()!.challenges[k].length}</Chip>}>
								<div class="grid grid-cols-1 md:grid-cols-2 gap-2">
									<For each={camp()!.challenges[k]}>{ch => (
										<div class="rounded-xl border p-2.5 flex flex-col gap-0.5" style={{ 'border-color': `${KIND_HUE[k]}2e`, background: `${KIND_HUE[k]}08` }}>
											<span class="text-[12px] font-bold text-white flex items-center gap-1.5">
												<ChevronRight size={11} style={{ color: KIND_HUE[k] }} class="shrink-0" />{ch.name}
											</span>
											<Show when={ch.note}><span class="text-[10px] text-slate-400 leading-snug pl-4">{ch.note}</span></Show>
										</div>
									)}</For>
								</div>
							</Panel>
						)}</For>
					</Show>
				</div>
			</div>
		</div>
	);
}