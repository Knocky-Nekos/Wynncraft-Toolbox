import { createSignal, createMemo, createEffect, Show, For, on, onMount, onCleanup } from 'solid-js';
import {
	Skull, MapPin, Users, KeyRound, Gift, Shield, Info, Timer, Layers, TrendingUp,
	Sparkles, AlertTriangle, CheckCircle, Sword, BookOpen, Percent, Crown, ChevronRight, Clock
} from 'lucide-solid';
import { KitStyles, Hero, Panel, Chip, TabPill, Bullet, Countdown, ResetTimer } from './Kit';
import { RESETS } from '../engine/resetTimers';
export interface Box { name: string; kind: 'buff' | 'debuff' | 'mechanic'; effects: string[] }
export type Step = string | { n?: string; g?: string };
export interface Room { title: string; steps: Step[]; boxes?: Box[]; variant?: boolean }
export interface Loot { name: string; note?: string }
export interface Entry {
	id: string; name: string; kind?: string;
	minLevel: number; recLevel?: string; coords?: string; quest?: string; cost?: string;
	difficulty?: string; length?: string; players?: string;
	boss: string; bossHp?: string; bossElements?: string; bossCC?: string;
	description: string; rooms: Room[]; loot?: Loot[]; tomes?: string[];
	trivia?: string[]; runeSource?: string;
	rewards?: { aspects?: string; tomes?: string[]; rotating?: string[]; bags?: string[]; weapons?: string[]; accessories?: string[] };
}
const KIND_STYLE: Record<Box['kind'], { hue: string; label: string }> = {
	buff: { hue: '#34d399', label: 'BUFF' },
	debuff: { hue: '#fb7185', label: 'DEBUFF' },
	mechanic: { hue: '#22d3ee', label: 'MECHANIC' },
};
const [isGuildRaid, setIsGuildRaid] = createSignal(false);
const [selectedId, setSelectedId] = createSignal<string>('general');
const [generalTab, setGeneralTab] = createSignal<'basics' | 'rewards' | 'division' | 'guild'>('basics');
function RoomCard(props: { room: Room; idx: number; accent: string }) {
	const visibleSteps = createMemo(() => {
		const guild = isGuildRaid();
		return props.room.steps
			.map((step) => {
				if (typeof step === 'string') return { text: step, changed: false };
				if (guild && step.g !== undefined) return { text: step.g, changed: true };
				if (!guild && step.n !== undefined) return { text: step.n, changed: false };
				return null;
			})
			.filter((s): s is { text: string; changed: boolean } => s !== null);
	});
	return (
		<div class="relative rounded-2xl border overflow-hidden kit-up"
			style={{ 'border-color': '#1e293b', background: 'linear-gradient(165deg, rgba(15,23,42,.85), rgba(6,10,22,.95))' }}>
			<div class="flex items-center gap-2.5 px-4 py-2.5 border-b border-[#1e293b]" style={{ background: `${props.accent}0d` }}>
				<span class="w-6 h-6 rounded-lg flex items-center justify-center text-[11px] font-black shrink-0"
					style={{ background: props.accent, color: '#06101f' }}>{props.idx + 1}</span>
				<span class="text-[13px] font-black text-white leading-tight">{props.room.title}</span>
			</div>
			<div class="p-3 flex flex-col gap-2">
				<For each={visibleSteps()}>{(step, si) => (
					<div class="rounded-xl p-3 flex items-start gap-3 border transition-colors"
						style={step.changed
							? { 'border-color': '#fbbf2455', background: 'rgba(245,158,11,.10)' }
							: { 'border-color': '#1e293b', background: 'rgba(2,6,23,.6)' }}>
						<span class="w-5 h-5 rounded-md flex items-center justify-center text-[10px] font-black shrink-0 mt-0.5 border"
							style={step.changed
								? { 'border-color': '#fbbf2466', background: 'rgba(245,158,11,.2)', color: '#fcd34d' }
								: { 'border-color': '#334155', background: '#1e293b', color: '#cbd5e1' }}>{si() + 1}</span>
						<span class={`text-[12.5px] leading-relaxed ${step.changed ? 'text-amber-200 font-semibold' : 'text-slate-300'}`}>{step.text}</span>
					</div>
				)}</For>
				<Show when={props.room.boxes && props.room.boxes.length > 0}>
					<div class="grid grid-cols-1 md:grid-cols-2 2xl:grid-cols-3 gap-2 pt-1">
						<For each={props.room.boxes}>{b => {
							const k = KIND_STYLE[b.kind];
							return (
								<div class="rounded-xl border p-3 flex flex-col gap-1.5"
									style={{ 'border-color': `${k.hue}44`, background: `linear-gradient(150deg, ${k.hue}10, rgba(6,10,22,.9))` }}>
									<div class="flex items-center justify-between gap-2">
										<span class="text-[12px] font-black leading-tight" style={{ color: k.hue }}>{b.name}</span>
										<span class="text-[8px] font-black uppercase tracking-[0.16em] px-1.5 py-0.5 rounded shrink-0"
											style={{ color: k.hue, background: `${k.hue}1f` }}>{k.label}</span>
									</div>
									<For each={b.effects}>{eff => (
										<span class="text-[11px] text-slate-300 leading-snug flex items-start gap-1.5">
											<span class="w-1 h-1 rounded-full shrink-0 mt-1.5" style={{ background: k.hue }} />{eff}
										</span>
									)}</For>
								</div>
							);
						}}</For>
					</div>
				</Show>
			</div>
		</div>
	);
}
// ---------------------------------------------------------------------------
// GENERAL REFERENCE DATA
// ---------------------------------------------------------------------------
const DIVISION_RANKS = [
	{ rank: 1, title: 'Rookie I', xp: 0, total: 0, perk: 'Access to a Raid Gambit slot' },
	{ rank: 2, title: 'Rookie II', xp: 150, total: 150, perk: '+1 Aspect Pull from Guild Raids' },
	{ rank: 3, title: 'Rookie III', xp: 300, total: 450, perk: '+1 Raid Buff Choice (3 chests instead of 2)' },
	{ rank: 4, title: 'Sentinel I', xp: 500, total: 950, perk: '+2 Base Reward Pulls, +1 Raid Gambit choice' },
	{ rank: 5, title: 'Sentinel II', xp: 750, total: 1700, perk: '+1 Aspect Pull from Guild Raids' },
	{ rank: 6, title: 'Sentinel III', xp: 1150, total: 2850, perk: '+1 Aspect slot' },
	{ rank: 7, title: 'Admiral', xp: 1700, total: 4550, perk: '+1 Raid Gambit choice' },
	{ rank: 8, title: 'Commander', xp: 2400, total: 6950, perk: '+2 Base Reward Pulls' },
	{ rank: 9, title: 'Master', xp: 3400, total: 10350, perk: '+1 Raid Gambit choice' },
	{ rank: 10, title: 'Grandmaster', xp: 10350, total: 20700, perk: 'Prestige rank - no further perks' },
];
const GAMBITS = [
	{ name: "Anemic's", desc: 'You cannot heal more than 10% max health over 1 second.' },
	{ name: "Arcane Incontinent's", desc: 'Main Attacks now cost 5 mana to use.' },
	{ name: "Bleeding Warrior's", desc: 'For each 1% health you lack, your attacks are 1% weaker.' },
	{ name: "Burdened Pacifist's", desc: 'Every 2 mobs killed reduces your received healing by 10% for 10 seconds.' },
	{ name: "Cursed Alchemist's", desc: 'Cannot use more than 3 consumables throughout the raid (potions & crafted consumables count; trinkets do not).' },
	{ name: "Dull Blade's", desc: "Your attacks cannot deal more than 30% of a mob's max health per hit." },
	{ name: "Eroded Speedster's", desc: 'Lose 3% of your max health every 25 seconds while in a challenge room (persists for the raid; paused while dead).' },
	{ name: "Farsighted's", desc: 'You do 90% less damage to mobs 3 blocks or less away from you.' },
	{ name: "Foreseen Swordsman's", desc: 'Hitting a mob 30 times over 3s grants it 75% resistance to your attacks for 0.5s.' },
	{ name: "Famished's", desc: 'You have 1 less Raid Buff choice.' },
	{ name: "Hemophiliac's", desc: 'Every hit you take deals at least 5% of your max health as damage.' },
	{ name: "Ingenuous Mage's", desc: 'Your mana can only regenerate by up to +10 per second (hard limit, all sources).' },
	{ name: "Leaden Fighter's", desc: 'For every 1% mana above 40% of your max, spell mana costs increase by 1%.' },
	{ name: "Maddening Mage's", desc: "Every 15 spells your spell misfires, casting your class's 2nd spell instead." },
	{ name: "Myopic's", desc: 'You do 90% less damage to mobs 12 blocks or more away from you.' },
	{ name: "Outworn Soldier's", desc: 'Your spells cost at least 20 mana (Transcendence still works; not applied to Madness casts).' },
	{ name: "Shattered Mortal's", desc: 'Each time you die, deal -15% damage for the rest of the raid.' },
	{ name: "Fallen Angel's", desc: 'After 3 seconds airborne you cannot gain health at all; persists 5 seconds after landing.' },
	{ name: "Fatalist's", desc: 'Taking damage deals 2% more damage per second since last being hit (max 40%).' },
	{ name: "Sadist's", desc: 'You lose 2% of current HP per second after 6 seconds of not dealing damage.' },
	{ name: "Empath's", desc: 'When a player within 6 blocks takes damage, you also take 25% of that damage.' },
];
const REWARD_POOL = ['Mastery Tomes', 'Raid-Exclusive Equipment', 'Wards', 'Emeralds', 'Crafter Bags', 'Charms', 'Powders', 'Corkian Amplifiers', 'Ability Shards'];
// ---------------------------------------------------------------------------
// RAID DATA
// ---------------------------------------------------------------------------
const grootslangs: Entry = {
	id: 'grootslangs', name: 'Nest of the Grootslangs', kind: 'raid',
	minLevel: 54, players: '4', quest: 'The Worm Holes', cost: '1 Az Rune', coords: '-1977, -5661',
	boss: 'Grootslang Wyrmling (Lv. 100)', bossHp: '1,800,000',
	bossElements: 'Deals & resists Earth; resists Thunder & Water; weak to Fire',
	bossCC: 'Immune to Blindness & Knockback; segments resist Slowness',
	runeSource: 'Az Runes drop from Combat Level 50–75 World Events, or buy them on the Trade Market.',
	description: 'The first and lowest-level raid - a dug-out nest beneath the ruined temple in Olux Swamp. The entrance existed since Gavel released but had no use until 1.20.',
	rooms: [
		{
			title: 'Room 1 - Slimey Platform', variant: true, steps: [
				'One player stands on the slimey platform and holds it for 60 seconds.',
				{
					n: 'A Toxic Slime spawns every 10s - kill it before it hatches, or the platform becomes unholdable for 5s and the required hold time increases by 5s.',
					g: 'A Toxic Slime spawns every 6s (instead of 10s) and you have less time to destroy it before it hatches.'
				}]
		},
		{
			title: 'Room 1 - Tower Defense', variant: true, steps: [
				'5 wool patches (yellow / blue / black / gray / red). A white particle ring marks where a tower rises in 5s - stand in the ring to ride up with it.',
				'At least one player must hold the tower or it decays in 30s. Decayed from abandonment = 5s before it retries; natural decay = retries immediately. Destroyed tower = new one in 10s.',
				{
					n: 'Ground players kill Grootslang Whelps (every 5s) that attack the tower. Hold for 60s total.',
					g: 'Grootslang Whelps spawn every 3s instead of 5s - the ground team is under far more pressure.'
				}]
		},
		{
			title: 'Buff Room 1', steps: ['Pick ONE of two offered chests (three at Rookie III+). Each rolls a random Tier I power-up. Blacksmith available.'], boxes: [
				{ name: 'Lightbearer', kind: 'buff', effects: ['+25 Intelligence', '+20% Healing Efficiency'] },
				{ name: 'Bioluminescent', kind: 'buff', effects: ['+30% Elemental Damage'] },
				{ name: 'Berserk', kind: 'buff', effects: ['+75% Main Attack Damage', '+Explosive Impact Major ID'] },
				{ name: 'Pestilent', kind: 'buff', effects: ['+20 Strength', '+6,000/3s Poison', '+250/3s Life Steal'] },
				{ name: 'Bedrock', kind: 'buff', effects: ['+1,000 Health', '+10/3s Mana Steal', '+150/3s Life Steal'] }]
		},
		{
			title: 'Room 2 - Slime Gathering', steps: [
				'Collect 10 Slimey Goo to build the tower and open the way onward.',
				'Puzzle: read the 5-colour pattern on the left wall, shoot the ceiling platforms in that order (left → right), then jump across for 2 goo. Movement spells ARE allowed here.',
				'Parkour: diagonal slime pads and wall slime blocks (movement spells DISABLED) - 1 goo.',
				'Battle: each Encroaching Tunneler killed drops 1 goo.']
		},
		{
			title: 'Buff Room 2', steps: ['Pick ONE of two offered chests (three at Rookie III+). Each rolls a random Tier II power-up.'], boxes: [
				{ name: 'Lightbearer', kind: 'buff', effects: ['+15/5s Mana Regen', '+40% Spell Damage'] },
				{ name: 'Bioluminescent', kind: 'buff', effects: ['+50% Main Attack Damage', '+50% Spell Damage'] },
				{ name: 'Berserk', kind: 'buff', effects: ['+25% Exploding', '+100% Sprint Regen', '+500 Main Attack Damage'] },
				{ name: 'Pestilent', kind: 'buff', effects: ['+25 Strength', '+9,000/3s Poison', '+12/3s Mana Steal'] },
				{ name: 'Bedrock', kind: 'buff', effects: ['+1,250 Health', '+300/3s Life Steal', '+350 to 700 Health Regen'] }]
		},
		{
			title: 'Room 3 - Tunnel Traversal', variant: true, steps: [
				'One player takes the Heavy Hammer: slower, cannot attack or cast spells. Click the cracks to break rocks and de-shell Grubs (very tanky until unshelled).',
				'The other three protect the hammer wielder. If the wielder dies the hammer respawns at the start of the room.']
		},
		{
			title: 'Room 3 - Minibosses (2 layers)', variant: true, steps: [
				'Split 2 up / 2 down. Lower players dodge Lost Nagas & Lizardmen and kill minibosses to raise towers; upper players do parkour and kill the same boss on their layer.',
				'Each upper-layer kill spawns the next lower platform. All 4 minibosses must die on BOTH layers.',
				'If both players on one layer die, the raid fails.']
		},
		{
			title: 'Buff Room 3', steps: ['Pick ONE of two offered chests (three at Rookie III+). Palisade is a rare Tier III offer.'], boxes: [
				{ name: 'Lightbearer', kind: 'buff', effects: ['+40 Intelligence', '+35% Healing Efficiency', '+Transcendence Major ID'] },
				{ name: 'Bioluminescent', kind: 'buff', effects: ['+10 Str / Dex / Int / Def / Agi', '+50% Elemental Damage'] },
				{ name: 'Berserk', kind: 'buff', effects: ['+30 Strength', '+75% Main Attack Damage', '+500 Main Attack Damage'] },
				{ name: 'Pestilent', kind: 'buff', effects: ['+12,500/3s Poison', '+400/3s Life Steal', '+Plague Major ID'] },
				{ name: 'Bedrock', kind: 'buff', effects: ['+15/3s Mana Steal', '+450 to 900 Health Regen', '+Altruism Major ID'] },
				{ name: 'Palisade (rare)', kind: 'buff', effects: ['+300/3s Life Steal', '-50% 4th Spell Cost', '+Intangible Major ID'] }]
		},
		{ title: 'Interlude', steps: ['A long horizontal tunnel carved by the Grootslang leads to the Hatchery.'] },
		{
			title: 'Boss - Grootslang Wyrmling', steps: [
				'Segments each have their own HP and buff the head while alive. Killing a segment also damages the head. It always keeps at least 3 segments and can have up to 21.',
				{
					n: 'Green sigils are dormant stalagmites - any shockwave that touches one erupts for high damage.',
					g: 'Red sigils also appear (sometimes under players): a shockwave on one erupts a large stalagmite plus rocks for extremely high damage. The Wyrmling has TWICE as many segments.'
				},
				'A pit rings the arena: falling in deals true damage and throws you back to the centre, and repeated falls hurt more each time.',
				{
					n: 'Maw Rush (5 chained charges), Tunnel, Surfshock (telegraphed by a large green ring), Slime Puddles (poison, destroyable), Devour Prey (sigil under a player → stunlock), New Brood (whelps + carnivorous plants), Death Spiral, Cannibalize (eats a whelp to heal and regain 2 segments).',
					g: 'Tunnel now creates a shockwave on exit; Maw Rush creates one when it rams a wall; Death Spiral adds red sigils and two shockwaves; Surfshock creates two extra shockwaves.'
				},
				'Area damage and multi-hit builds shine here because segments and the head can be hit together.']
		},
	],
	tomes: ['Combat Mastery', 'Defensive Mastery', 'Expertise', 'Mysticism', 'Marathon'],
	rewards: {
		aspects: 'Rolled separately from the reward pulls. Pool = 3 Mythic, 5–6 Fabled, 8–9 Legendary, rerolled weekly.',
		tomes: ['Combat Mastery', 'Defensive Mastery', 'Expertise', 'Mysticism', 'Marathon'],
		rotating: ['Wards', 'Liquid Emeralds', 'Emerald Blocks', 'Powders', 'Corkian Amplifiers', 'Ability Shards'],
		bags: ["The Grootslang's Heart", 'Ancient Spring Water', 'Worm Sign', 'Bioluminescent Moss', 'Big Carapace', 'Tacky Goop', 'Rototilled Soil', 'Secret Herb', 'Slate Sheet', 'Shiny Gravel'],
		weapons: ['Apex Predator', 'Atavistic', 'Extinction', 'Eyes On All', 'Homeorhesis', 'Symbiont'],
		accessories: ['Charm of the Worm'],
	},
	trivia: [
		'This is the introductory raid; it has been confirmed there will be no more lower-level raids.',
		'Most players assumed the entrance was a Naga temple for years before 1.20 gave it a use.',
		'In the 2.1 revamp, Tower Defense originally had 3 rising platforms, and Slime Gathering merged two cut rooms.',
		'The original boss fight was 5 Grootslang Wyrmlings that grew stronger as the arena shrank.',
		'Below level 105, +x/3s Poison buffs are scaled down by raid scaling.',
	],
};
const orphion: Entry = {
	id: 'orphion', name: "Orphion's Nexus of Light", kind: 'raid',
	minLevel: 79, players: '4', quest: 'The Realm of Light', cost: '1 Uth Rune', coords: '-732, -6499',
	boss: 'Orphion, Fading Light → The Parasite', bossHp: '6,500,000 → 4,000,000',
	bossElements: 'Orphion deals Light-flavoured damage; both bosses are weak to their opposing element',
	bossCC: 'Orphion: Blindness resist, Knockback & Slowness immune. Parasite: all three immune',
	description: 'A raid of light and decay above the clouds. The only raid with TWO bosses - the first counts as an extra challenge for reward pulls.',
	rooms: [
		{
			title: 'Room 1 - Decaying Tower', variant: true, steps: [
				'Hold the tower top for 60s. Only ONE player can stand on it - extras get knocked off. Reach it via the corner gold launchpads or movement spells.',
				{
					n: 'Every 11s, 2 of the 6 light crystals spawn a parasite. Kill them within 10s or the crystal decays, knocking the holder off and blocking holds for 10s.',
					g: 'Parasites spawn every 7s and you only get 8s to kill them before the crystal decays.'
				}]
		},
		{
			title: 'Room 1 - Cloud Decay', variant: true, steps: [
				'9 white clouds. Each wave, 3 get a darkness beam marking where Crystalline Decays spawn after 8s.',
				{
					n: 'Kill all 3 within 30s for 1/3 progress. Failure gives no progress. Reach 3/3 to clear.',
					g: 'You only get 25s to kill the Crystalline Decays instead of 30s.'
				},
				'Everyone has +10 Jump Height here. Falling into the void respawns you after 5s with the health you had left.']
		},
		{
			title: 'Buff Room 1', steps: ['Pick ONE of two offered chests (three at Rookie III+). Each rolls a random Tier I power-up.'], boxes: [
				{ name: 'Cherubim', kind: 'buff', effects: ['+45% Walk Speed', '+90% Main Attack Damage'] },
				{ name: 'Seraphim', kind: 'buff', effects: ['+20 Agility', '+25% Spell Damage', '+30% Reflection'] },
				{ name: 'Ophanim', kind: 'buff', effects: ['+30 Defence', '+30% Healing Efficiency'] },
				{ name: 'Throne', kind: 'buff', effects: ['+35 Intelligence', '+25% Elemental Damage'] },
				{ name: 'Anti', kind: 'buff', effects: ['+50% Exploding', '+50% Main Attack Range'] }]
		},
		{
			title: 'Room 2 - Light Gathering', variant: true, steps: [
				'Deliver 10 Light Crystals to the collector in the centre.',
				'Miniboss (straight ahead): kill the Athanatic Witness for 2 crystals.',
				'Parkour (left): invisible platforms revealed by gold blocks from above; +9,999 2nd spell cost disables movement spells - 1 crystal.',
				'Puzzle (right): survive 20s of Decay Atriums falling from above; press Shift to fire a light ray (0.5s cooldown) - 2 crystals.']
		},
		{
			title: 'Room 2 - Evolved Parasites', variant: true, steps: [
				'Everyone takes a Light Cannon from the tutorial room to blast the rubble blocking the path.',
				'Cleanse 6 Evolved Parasite infestations across four rooms. Bombardier: hold a spot twice to break its shield. Hider: hit it directly with the Light Cannon. Juggernaut: very high health, kill normally. Runner: hit it with the cannon while it rolls, then kill it. Plated: shielded variant.',
				'Room hazards - Gallery: paintings attack from above. Library: Monographs & Enchanted Books. Reliquary / Terrarium: Witnesses can launch players across the room.',
				{ g: 'Multiple infestations can appear in a single room at once.' }]
		},
		{
			title: 'Buff Room 2', steps: ['Pick ONE of two offered chests (three at Rookie III+). Each rolls a random Tier II power-up.'], boxes: [
				{ name: 'Cherubim', kind: 'buff', effects: ['+475/3s Life Steal', '+100% Thorns', '+100% Reflection'] },
				{ name: 'Seraphim', kind: 'buff', effects: ['+20/5s Mana Regen', '+30% Spell Damage'] },
				{ name: 'Ophanim', kind: 'buff', effects: ['+30 Agility', '+25% Healing Efficiency', '+40% Health Regen'] },
				{ name: 'Throne', kind: 'buff', effects: ['+25/5s Mana Regen', '+15/3s Mana Steal'] },
				{ name: 'Anti', kind: 'buff', effects: ['+30 Strength', '+20,000/3s Poison'] }]
		},
		{
			title: 'Room 3 - Light Tower', variant: true, steps: [
				{
					n: 'One player carries the Light Crystal. The Holder cannot see the moving Purifying Light pillar.',
					g: 'Same, but the Purifying Light pillar moves faster.'
				},
				{
					n: "Teammates stand inside the pillar (they glow yellow from the Holder's view) to fill the progress bar while mobs spawn constantly.",
					g: 'Mobs respawn faster and in larger numbers - the guide team needs real defence.'
				},
				'Fill the bar to launch to the next floor. Clear 3 floors. If the Holder disconnects the room pauses until someone else picks up the crystal.']
		},
		{
			title: 'Room 3 - Invisible Maze', variant: true, steps: [
				'Only the Holder sees the path; they leave a sparkle trail for the party to follow.',
				'At each Checkpoint everyone must stand on it. The traced path then reveals itself and two extra platforms appear - two other players must stand on them, twice.',
				'Only 2 players alive = only one extra platform. If the Holder dies the challenge resets and someone else can take the crystal.',
				'After the 3rd checkpoint you reach the Overseer and clear the room.']
		},
		{
			title: 'Buff Room 3', steps: ['Pick ONE of two offered chests (three at Rookie III+). Neophyte is a rare Tier III offer.'], boxes: [
				{ name: 'Cherubim', kind: 'buff', effects: ['+20 All Skill Points'] },
				{ name: 'Seraphim', kind: 'buff', effects: ['+30 Dexterity', '+Sorcery Major ID'] },
				{ name: 'Ophanim', kind: 'buff', effects: ['+3,500 Health', '+600 Health Regen'] },
				{ name: 'Throne', kind: 'buff', effects: ['+50 Intelligence', '+Transcendence Major ID'] },
				{ name: 'Anti', kind: 'buff', effects: ['+50 Defense', '+300% Sprint', '+Explosive Impact Major ID'] },
				{ name: 'Neophyte (rare)', kind: 'buff', effects: ['+150% Main Attack Range', '+30/3s Mana Steal', '-50 tier Attack Speed'] }]
		},
		{ title: 'Interlude', steps: ["A gate rises in the centre - it can be skipped if ALL players press F. Beyond it, a stairway to the Light's Throne."] },
		{
			title: 'Boss 1 - Orphion, Fading Light (counts as Challenge 4)', steps: [
				"Goal: knock the Parasite off Orphion's body. His physical body survives the fight.",
				'Ram (leaves beams of light), Light Expulsion (spheres spewing particles), Light Cross (four homing beams).',
				'Below 90%: Wild Charge - rampages leaving beams. Below 70%: Bellowing Eclipse - a damaging cone from his mouth.',
				'Below 50%: Solar Shower - a sun grows, then collapses into a black hole that pulls EVERYONE in regardless of position and deals rapid massive damage. Stay away from him while it charges.',
				"Below 45%: Lightning Crash - rings of lightning smite Parasitic Mites. Players inside Orphion's ring get -75/5s Mana Regen and -6 tiers Attack Speed (decays); players in mite rings are frozen in place.",
				'Minions: Pearl Overwatches (basic), Crystallines (spawn at 70% and 40% - killing one can Crystallize you; kill ALL Crystallines to free trapped players), Infection Ad Infinitums (split into smaller, more dangerous copies if not killed).',
				'At 0% he uses Final Struggle, then forces the Parasite off - starting phase two.',
				{ g: "All of Orphion's attacks (except Solar Shower's black hole stage) also reduce your max HP for 10 seconds." }]
		},
		{
			title: 'Boss 2 - The Parasite', steps: [
				'Main attack swipes and fires projectiles. Toxin Bomb: a large projectile bounces around the arena.',
				'Power Struggle: it lunges at a target. Fail to dodge and you are OVERTAKEN - the Parasite controls you and casts your class spells at your own party.',
				"Resist by casting the on-screen spell combo correctly (+10% progress per success). Wrong or too slow casts the Parasite's spell instead.",
				'It releases you once it has lost 10% HP. If you are the last player alive you get a 5-input combo - succeed and it is knocked off instantly.',
				{ g: 'Parasite projectiles can inflict Festerance (your name turns purple). After a while it deals notable damage and releases a ring of projectiles that spreads Festerance to others.' }]
		},
		{ title: 'Epilogue', steps: ['Orphion speaks to the party, then can be pet up to 3 times before you are sent to the reward room.'] },
	],
	tomes: ['Combat Mastery', 'Expertise'],
	rewards: {
		aspects: 'Rolled separately. Pool = 3 Mythic, 5–6 Fabled, 8–9 Legendary, rerolled weekly.',
		tomes: ['Combat Mastery', 'Expertise'],
		rotating: ['Wards', 'Liquid Emeralds', 'Emerald Blocks', 'Powders', 'Corkian Amplifier III', 'Ability Shards'],
		bags: ['Giant Petal', 'Je Ne Sais Quoi', 'Purest Prism', 'Cloudtwine', 'Fluid Light', 'Helio Wing', 'Marble Statuette', 'Zealous Illuminator', 'Parasitic Chitin', 'Antler Fragment'],
		weapons: ['Athanasia', 'Cacophony', 'Metamorphosis', 'Provenance', 'Reckoning', 'Veneration'],
		accessories: ['Charm of the Light'],
	},
	trivia: [
		'The Invisible Maze is nicknamed "Pog Room" by the community because of how the Overseer looks.',
		'Orphion\'s title before "Light Incarnate" was "The Light Beast" - it briefly flickered to "The Dark Beast" while infected.',
		'During Solar Shower Orphion is trying to burn the Parasite off; the Parasite collapses his sun into the black hole.',
		'Several light mobs have dark counterparts: Antumbral Haze / Umbral Haze, Ghostly Light / Ghostly Shadow, Luminous / Lightless Apparition.',
		'"Infection Ad Infinitum" roughly translates from Latin as "Infection to Infinity".',
	],
};
const colossus: Entry = {
	id: 'colossus', name: 'The Canyon Colossus', kind: 'raid',
	minLevel: 95, players: '4', quest: 'The Breaking Point', cost: '1 Tol Rune', coords: '721, -4452',
	boss: 'The Canyon Colossus',
	bossElements: 'Deals & resists Earth and Fire',
	bossCC: 'Immune to Knockback; resists Blindness & Slowness',
	description: 'The Great Protector of the Canyon of the Lost. The entrance is inside the Colossus itself; the boss fight takes place on floating shards.',
	rooms: [
		{
			title: 'Room 1 - 2 Platforms', variant: true, steps: [
				'Hold the upper AND lower platforms simultaneously (60s each). The upper door only opens while the upper platform is held.',
				{
					n: 'If both are not held, the Security System charges spikes dealing 40% true HP - cancel it by holding both again before it fires.',
					g: 'Security System spikes deal 65% true HP instead of 40%.'
				}]
		},
		{
			title: 'Room 1 - Lava Lake', variant: true, steps: [
				{
					n: 'Cool overflowing lava flows with pond water before the window ends. 5 penalties = raid fail.',
					g: 'Same, but flows overflow faster after one is cooled - the room accelerates.'
				},
				'Stand on the forming platform to keep its timer running; kill the miniboss that speeds up lava spawns.']
		},
		{
			title: 'Buff Room 1', steps: ['Pick ONE of two offered chests (three at Rookie III+). Each rolls a random Tier I power-up.'], boxes: [
				{ name: 'Intrepid', kind: 'buff', effects: ['+40% Walk Speed', '+30% Stealing', '+Greed Major ID'] },
				{ name: 'Stonewalker', kind: 'buff', effects: ['+20 Strength', '+700 Main Attack Damage', '+100% Thorns'] },
				{ name: 'Giant', kind: 'buff', effects: ['+10 Strength', '+40 Defence'] },
				{ name: 'Elder', kind: 'buff', effects: ['+30 Agility', '+25% Spell Damage', '+100% Reflection'] },
				{ name: 'Boulderbreaker', kind: 'buff', effects: ['+20 Dexterity', '+300/3s Life Steal'] }]
		},
		{
			title: 'Room 2 - Labyrinth', variant: true, steps: [
				'4 coloured carpet paths. One player can take the wings to fly, spot the exit (a ring of sparkles) and call it out.',
				'Fight Stone Golem minibosses blocking passages; then all players stand in the exit circle.']
		},
		{
			title: 'Room 2 - Golem Escort', variant: true, steps: [
				'Activate the Inert Stone Golem and escort it - if it dies, the raid fails.',
				{ g: 'The Stone Golems start with HALF their normal health.' },
				"Blue doors need a player lever; green doors need the golem's platform switch.",
				'Halfway a second golem wakes and the paths cross-switch - split up and bring BOTH golems to the end.']
		},
		{
			title: 'Buff Room 2', steps: ['Pick ONE of two offered chests (three at Rookie III+). Each rolls a random Tier II power-up.'], boxes: [
				{ name: 'Intrepid', kind: 'buff', effects: ['+250 Health Regen', '+20% Health Regen', '+Altruism Major ID'] },
				{ name: 'Stonewalker', kind: 'buff', effects: ['+30 Strength', '+100% Main Attack Damage', '+50% Exploding'] },
				{ name: 'Giant', kind: 'buff', effects: ['+3,000 Health', '+400 Health Regen'] },
				{ name: 'Elder', kind: 'buff', effects: ['+40 Intelligence', '+12/5s Mana Regen', '+30% Elemental Damage'] },
				{ name: 'Boulderbreaker', kind: 'buff', effects: ['+25 Agility', '+30% Spell Damage', '+35% Walk Speed'] }]
		},
		{
			title: 'Room 3 - Binding Seal', steps: [
				'DEFEND ASTAL (5 HP) from meteors: stand in the sigil behind him and Shift-shoot them down.',
				'Complete 4 sigils: Primeval Machine (kill), Boulder Rush (carry the Invigorating Flame - no spells or mobility), parkour up the right hand (Flame), Agate Axon (two-phase kill).']
		},
		{
			title: 'Buff Room 3', steps: ['Pick ONE of two offered chests (three at Rookie III+). Cirrus is a rare Tier III offer.'], boxes: [
				{ name: 'Intrepid', kind: 'buff', effects: ['+25 Defence', '+25% Healing Efficiency', '+5% Weaken Enemy'] },
				{ name: 'Stonewalker', kind: 'buff', effects: ['+1,500 Main Attack Damage', '+100% Main Attack Damage', '+Explosive Impact Major ID'] },
				{ name: 'Giant', kind: 'buff', effects: ['+4,000 Health', '+500 Health Regen', '+20% Health Regen'] },
				{ name: 'Elder', kind: 'buff', effects: ['+18/5s Mana Regen', '+30% Spell Damage', '+30% Elemental Damage'] },
				{ name: 'Boulderbreaker', kind: 'buff', effects: ['+30 Strength', '+30 Dexterity', '+80% Main Attack Damage'] },
				{ name: 'Cirrus (rare)', kind: 'buff', effects: ['+30 Agility', '+15 Jump Height', '+30% Healing Efficiency'] }]
		},
		{
			title: 'Boss - The Canyon Colossus', steps: [
				'The arena is several floating shards. Falling off bounces you back up with some damage.',
				'COLOSSAL CORE: one occasionally spawns in a far corner, announced in chat. While it lives the Colossus takes SUBSTANTIALLY less damage - send someone to kill it immediately.',
				'Kill Pesky Peridotites FIRST - they heal the boss. Onyx Axons fire homing projectiles and Colossal Shards fire lasers.',
				{
					n: 'Colossal Sweep (shards on the sword path turn red; the back shard stays blue), Titanic Headbutt (huge knockback), Neural Shedding (spews 3 minions), Sword Slam (sinks platforms for 20s, ≥20s cooldown), Magmatic Meteors (5 meteors if you are >50 blocks away).',
					g: 'Same kit but attack cooldowns are drastically reduced, and Colossal Sweep also applies -200/5s Mana Regen if it catches you.'
				},
				{
					n: 'At 50% HP: Destructive Sight permanently sinks a far platform, and Earthshattering Blade begins hovering and striking (red sigil telegraph + shockwave). Eyes of Extinction fires lasers 5 times; Blue Fire drops purging beams on marked spots.',
					g: 'Earthshattering Blade is active from the VERY START rather than 50%, and the Blue Fire telegraph is shorter.'
				},
				{ g: 'Flaming Cataclysm: at 75% HP two volcanoes appear behind the Colossus and fire every 30s - the right one rains many small meteors, the left fires fewer heavy ones.' }]
		},
	],
	tomes: ['Defensive Mastery', 'Mysticism', 'Marathon'],
	rewards: {
		aspects: 'Rolled separately. Pool = 3 Mythic, 5–6 Fabled, 8–9 Legendary, rerolled weekly.',
		tomes: ['Defensive Mastery', 'Mysticism', 'Marathon'],
		rotating: ['Wards', 'Liquid Emeralds', 'Emerald Blocks', 'Powders (T4+)', 'Corkian Amplifiers (T1+)', 'Ability Shards'],
		bags: ['Mural Shard', 'Inactive Rune', 'Float Stone', 'Fissured Tablet', 'Extremely Dense Pebble', 'Rocky Spirit', 'Undiscovered Plant', 'Vista Mist', 'Dogun Alert Sigil', 'Giant Sword Shard'],
		weapons: ['Titanomachia', 'Windborne', 'Cannonade', 'Resolution', 'Antebellum', 'Mazeweaver'],
		accessories: ['Charm of the Stone', 'Insignia', 'Abrasion', 'Compliance', 'Dispersion', 'Obstinance', 'Recalcitrance', 'Succession'],
	},
	trivia: [
		'Before 1.20 Gavel Reborn it was called the Lost Colossus, hinted at only by a World Discovery.',
		'The 2.1 revamp removed a 3-platform hold room, a Block Party-like minigame and a multi-phase body-part boss fight.',
		'The nearest town is Kandon-Beda, reached through a passage south of the entrance - restock and repair there.',
	],
};
const nameless: Entry = {
	id: 'nameless', name: 'The Nameless Anomaly', kind: 'raid',
	minLevel: 103, players: '4', quest: 'A Journey Further', cost: '1 Tol Rune', coords: '1071, -830',
	boss: 'The Nameless',
	bossElements: 'Deals & resists Thunder, Water and Air',
	bossCC: 'Immune to Knockback; resists Blindness & Slowness',
	description: 'A reality-bending anomaly on the border of the Toxic Wastes and Void Valley, near The Gateway to Nothing. Several attacks deal unavoidable TRUE damage.',
	rooms: [
		{
			title: 'Room 1 - Flooding Canyon', variant: true, steps: [
				'Kill the 1-HP Berserker Berry - the killer gains the power to destroy Malefic Void Rifts, but is blinded, slowed and cannot cast spells.',
				{
					n: 'Destroy ALL rifts within 120s or the canyon floods and the raid fails.',
					g: 'You only get 90s instead of 120s.'
				}]
		},
		{
			title: 'Room 1 - Sunken Grotto', variant: true, steps: [
				{
					n: 'Hold the purple plate on the stump for 60s while the party defends from projectiles and waves.',
					g: 'Same hold, but Void Holes spawn every 7.5s.'
				},
				'Only one player can be on the stump. Stand on the top-left or bottom-right tiles to avoid void hole damage.',
				'Then all 4 players enter the large Void Hole.']
		},
		{
			title: 'Buff Room 1', steps: ['Pick ONE of two offered chests (three at Rookie III+). Each rolls a random Tier I power-up.'], boxes: [
				{ name: 'Hollowed', kind: 'buff', effects: ['+20 Defence', '+2,000 Health', '+50% Reflection'] },
				{ name: 'Sojourner', kind: 'buff', effects: ['+20 Agility', '+20/5s Mana Regen', '+80% Sprint Regen'] },
				{ name: 'Fading', kind: 'buff', effects: ['+25% Health Regen', '+30% Walk Speed', '+Altruism Major ID'] },
				{ name: 'Insidious', kind: 'buff', effects: ['+30 Intelligence', '+12/3s Mana Steal', '+25% Spell Damage'] },
				{ name: 'Hopeless', kind: 'buff', effects: ['+20 Strength', '+30% Main Attack Range', '+75% Main Attack Damage'] }]
		},
		{
			title: 'Room 2 - Nameless Cave', variant: true, steps: [
				{
					n: 'One player becomes the lightbearer - the other three must CONSTANTLY stay inside the light or take heavy forced damage.',
					g: 'Same, but the safe-zone radius is reduced.'
				},
				'Kill 3 Shadowlings (purple eyes; they pull players away from the lightbearer), then the Chiropterror miniboss, and exit via the Void Hole.']
		},
		{
			title: 'Room 2 - Weeping Soulroot', variant: true, steps: [
				'Destroy Soul Shrubs for souls; deposit them at the altar (stand on the centre for 5s) to open the tree doors.',
				'Inside the maze, find and kill the Interdimensional Isoptera and carry 2 hearts back to the altar slots.']
		},
		{
			title: 'Buff Room 2', steps: ['Pick ONE of two offered chests (three at Rookie III+). Each rolls a random Tier II power-up.'], boxes: [
				{ name: 'Hollowed', kind: 'buff', effects: ['+30/5s Mana Regen', '+400 Health Regen', '+50% Thorns'] },
				{ name: 'Sojourner', kind: 'buff', effects: ['+40 Defence', '-100% Sprint', '+Freerunner Major ID'] },
				{ name: 'Fading', kind: 'buff', effects: ['+25 Agility', '+15/3s Mana Steal', '+25% Healing Efficiency'] },
				{ name: 'Insidious', kind: 'buff', effects: ['+325/3s Life Steal', '+40% Spell Damage', '+50 Max Mana'] },
				{ name: 'Hopeless', kind: 'buff', effects: ['+25 Dexterity', '+50% Exploding', '+Fission Major ID'] }]
		},
		{
			title: 'Room 3 - Blueshift Wilds', variant: true, steps: [
				'Kill Orange Bulb Keepers, then carry the red bulb to the central Blue Bulb - three times.',
				'While carrying the red bulb you cannot attack or cast spells, and Face Eaters spawn around you.',
				'Protect the Blue Bulb from mobs between deliveries.']
		},
		{
			title: 'Room 3 - Twisted Jungle', variant: true, steps: [
				{
					n: 'Defend the Giant Void Hole (10 HP). Blue-named mobs chip it; at 0 HP the raid fails.',
					g: 'The Giant Void Hole only has 5 HP.'
				},
				'4 paths give 4 Void Matters: Void Pedestals (parkour), Crimson Neuron (kill Dendrite Drifter), Hatchling (egg parkour), Tangled (kill Malformed Void Hole).',
				'Finally the Despairing Crawler spawns - invulnerable until it holds a Void Hole shield. Kill it for the 5th Void Matter.']
		},
		{
			title: 'Buff Room 3', steps: ['Pick ONE of two offered chests (three at Rookie III+). Manic is a rare Tier III offer.'], boxes: [
				{ name: 'Hollowed', kind: 'buff', effects: ['+5,000 Health', '+500 Health Regen', '-30% Damage'] },
				{ name: 'Sojourner', kind: 'buff', effects: ['+30 Strength', '+30 Dexterity', '-250 Health Regen'] },
				{ name: 'Fading', kind: 'buff', effects: ['+400 Damage', '+40% Damage', '-10 Str / Dex / Int / Def / Agi'] },
				{ name: 'Insidious', kind: 'buff', effects: ['+60% Spell Damage', '-40% Walk Speed', '+Sorcery Major ID'] },
				{ name: 'Hopeless', kind: 'buff', effects: ['+135% Main Attack Damage', '+60% Walk Speed', '-15/5s Mana Regen'] },
				{ name: 'Manic (rare)', kind: 'buff', effects: ['+20/5s Mana Regen', '-100% Elemental Defence', '+Madness Major ID'] }]
		},
		{
			title: 'Boss - The Nameless', steps: [
				'Fought on a large stone tablet; leaving the arena pulls you back with strong force. Several spells deal TRUE damage (ignores Defence and Agility).',
				'Sunder: a vortex bomb at every player. Earthshatter: leaps and crashes, opening a Void Hole - 1,100–2,100 Neutral within 10 blocks, +2,100 Water & 1,100 Thunder within 8, +3,100 Air within 3. Chains longer at low HP.',
				'Rend the Barrier: charges forward leaving Void Holes - 2,100 Neutral within 8 blocks, +2,000 Water, 1,100 Thunder and 1,100 Air within 6. Longer chains at low HP.',
				'The Void Claims: a Void Hole follows a target, then a hand grasps down - 2,000 Water & 2,000 Air within 10 blocks, plus 2,000 Water / Thunder / Air within 6. It hits bystanders too.',
				'Grasp of the Forgotten: spawns 3 Armless that deal significant damage.',
				{
					n: 'The Watched at 66% and 33% HP: it becomes invulnerable, targets everyone with grey beams twice, then a fiery beam - 50% max HP as TRUE damage within 8 blocks plus 30% max HP within 6. Six beams total. Void Holes reset afterwards.',
					g: 'The Watched happens 3 times (75%, 50%, 25%) and spawns 4 obelisks in the corners. Stand BEHIND an obelisk as the beams fire to destroy it; destroy all four (or survive 2 minutes) to end it. Beams also inflict Slowness and deal extra damage on an obelisk hit.'
				},
				{
					n: 'Below 50%: Denial of Freedom (4 dark skulls per living player, up to 16; each dashes up to 3 times, more when airborne; being hit gives -50% Healing Efficiency), The Void Bleeds (a 15-block line dealing 1% max HP + 1,000 Water to crossers), The Void Howls (purple sigils that trap and damage - often paired with Denial of Freedom).',
					g: 'Also gains Eyes of Oblivion below 75% (fast homing eyeballs), Timeless Black Hole and Portalium below 50%, and reduced ability cooldowns below 25%.'
				}]
		},
	],
	tomes: ['Combat Mastery', 'Expertise'],
	rewards: {
		aspects: 'Rolled separately. Pool = 3 Mythic, 5–6 Fabled, 8–9 Legendary, rerolled weekly.',
		tomes: ['Combat Mastery', 'Expertise'],
		rotating: ['Wards', 'Liquid Emeralds', 'Emerald Blocks', 'Powders (T4+, any element)', 'Corkian Amplifiers (T1+)', 'Ability Shards'],
		bags: ['Neon Seawater', 'Dernic Hydroid', 'Extremophile Pelt', 'Migratory Coconut', 'Ultramarine Minnow', 'Photophobic Kelp', 'Psych Starfruit', 'Negative Rafflesia', 'Blueshift Beacon', 'Solid Ultraviolet Ray'],
		weapons: ['Breakthrough', 'Collection', 'Detachment', 'Forbearance', 'Ingress', 'Simulacrum'],
		accessories: ['Charm of the Void', 'Nonexistence', 'Aleph Null', 'Continuum', 'Recursion', 'Divergence', 'Infinitesimal', 'Fractal'],
	},
	trivia: [
		'The community nicknamed the boss "Greg".',
		'The "Nameless" part of the nametag is obfuscated text reading \'12345\'.',
		'The boss room background is upside-down.',
		'Ancient Wynnic carved into the arena reads: "I WANT OUT.", "IT\'S HERE.", "OUT LIE IN."',
		'The Boundless Set accessories all drop from this raid\'s rotating pool.',
		'There is a Tol Altar nearby in the Ruined Olmic City to convert lesser runes.',
	],
};
const wartorn: Entry = {
	id: 'wartorn', name: 'The Wartorn Palace', kind: 'raid',
	minLevel: 119, players: '4', quest: 'Apotheosis', cost: '1 Ek Rune', coords: '-1625, -674',
	boss: 'Anathema',
	bossElements: 'Deals Fire, Thunder and Air',
	bossCC: 'Immune to Blindness & Knockback; resists Slowness',
	runeSource: 'Ek Runes drop from level 105–120 World Events, or buy them on the Trade Market.',
	description: 'The fifth and highest-level raid, inside The Palace at Aelumia Citadel - added in the 2.2.0 Fruma Expansion and the culmination of the Fruma storyline.',
	rooms: [
		{
			title: 'Room 1 - Regal Ballroom', variant: true, steps: [
				'One player climbs the balcony for the Sonic Amplifier - the Wielder.',
				'Jagaubis spawn highlighted red (high damage resistance). The Gendarme Caster miniboss (purple outline) pulls all Jagaubis to its death position when killed.',
				'Herd them together and blast them with the Amplifier. Kill 25 Jagaubis to fill the "SLAY" bar.']
		},
		{
			title: 'Room 1 - Grand Aisles', variant: true, steps: [
				'Before each door pick one of two elements - that decides which enemies spawn inside. Clear them all to advance; leftovers get highlighted.',
				"After the third sub-room the path splits left and right, two sub-rooms each - the party can split up, and each side's key auto-collects at its end.",
				'A Gallehaut slams the centre door open; clear it plus its waves, then make the final element choice and clear the last room.']
		},
		{
			title: 'Buff Room 1', steps: ['Pick ONE of two offered chests (three at Rookie III+). Blacksmith on the right.'], boxes: [
				{ name: 'Relentless', kind: 'buff', effects: ['+30% Walk Speed', '+600 Main Attack Damage', '+35% Exploding'] },
				{ name: 'Ingenious', kind: 'buff', effects: ['+3,000 Health', '-40% 4th Spell Cost', '+25% Healing Efficiency'] },
				{ name: 'Unrestrained', kind: 'buff', effects: ['-5 3rd Spell Cost', '-5 1st Spell Cost', '+25 Intelligence'] },
				{ name: 'Opulent', kind: 'buff', effects: ['+25/5s Mana Regen', '+40 Max Mana', '+25% Elemental Damage'] },
				{ name: 'Omniscient', kind: 'buff', effects: ['+650/3s Life Steal', '+40 Max Mana', '+20 Dexterity'] }]
		},
		{
			title: 'Room 2 - Statuary Hall', variant: true, steps: [
				{
					n: 'Knightmare starts at 95% damage resistance from 5 Corrupt Shields atop the statue.',
					g: 'Knightmare starts with 6 Corrupt Shields and front-loaded resistance.'
				},
				'The Holder rides the Blistering Pustule up to the platform and presses Shift to beam a puff of smoke that instantly destroys a shield.',
				{
					n: 'Resistance by shields alive: 5 = 95%, 4 = 75%, 3 = 50%, 2 = 30%, 1 = 15%, 0 = 0%. Shields respawn periodically.',
					g: 'Shields respawn periodically - keep breaking them while the party burns Knightmare down.'
				}]
		},
		{
			title: 'Room 2 - Intruding Rifts', variant: true, steps: [
				'Defend 8 Gendarme Soldiers for the whole room - if all die, the raid fails.',
				'Close 10 Lesser Rifts via SLAY (9 highlighted mobs / Murderous Intent), HOLD (a moving purple particle spot / cycling runic circles) or TRACE (walk the sea-lantern line).']
		},
		{
			title: 'Buff Room 2', steps: ['Pick ONE of two offered chests (three at Rookie III+). Scared Blacksmith in the right corner.'], boxes: [
				{ name: 'Relentless', kind: 'buff', effects: ['+8% Weaken Enemy', '-75% 2nd Spell Cost', '+25 Agility'] },
				{ name: 'Ingenious', kind: 'buff', effects: ['+30 Defence', '+1,000 Health Regen', '+Phoenix-Born Major ID'] },
				{ name: 'Unrestrained', kind: 'buff', effects: ['+250 Damage', '+250% Main Attack Damage', '+30,000/3s Poison'] },
				{ name: 'Opulent', kind: 'buff', effects: ['+200 Elemental Damage', '+30% Elemental Damage', '+Transcendence Major ID'] },
				{ name: 'Omniscient', kind: 'buff', effects: ['+20/3s Mana Steal', '+75% Main Attack Range', '+20 Strength'] }]
		},
		{
			title: "Room 3 - The Spire's Shadow", steps: [
				'Pull the Artifact (Bane of Binding) from the centre platform to become the Wielder.',
				'9 Hardened Crust patches (1 centre + 8 around). Breaking one exposes an Anchor of Hate; a player must stand on it to hold it down or it re-buries and re-forms its crust.',
				{
					n: 'The Wielder dashes to destroy Anchors - line up several held Anchors for one dash. Each dash discharges a Carnifex that tethers the Wielder; kill it to recharge.',
					g: 'Held Anchors cannot be dashed and re-bury 1s faster - time your dashes on unheld Anchors.'
				},
				'Destroy all 9 Anchors of Hate to open the exit.']
		},
		{
			title: 'Buff Room 3 - Corruptions (forced)', steps: ['ALL players are FORCED to take one of the offered Corruptions. Blacksmith Devil opposite the chests.'], boxes: [
				{ name: 'Restless', kind: 'debuff', effects: ['-35% Spell Damage', '-25 Max Mana'] },
				{ name: 'Apathetic', kind: 'debuff', effects: ['-45% Walk Speed', '-40% Main Attack Damage'] },
				{ name: 'Faceless', kind: 'debuff', effects: ['-10 Strength / Dexterity / Defence', '-10 Agility'] },
				{ name: 'Prideful', kind: 'debuff', effects: ['-3,000 Health', '-50% Elemental Defence'] },
				{ name: 'Isolated', kind: 'debuff', effects: ['-375 Health Regen', '-10/5s Mana Regen'] }]
		},
		{
			title: 'Interlude', steps: [
				'The "boss door" slams shut and is bound in scorching chains - you are kicked out.',
				'Ride the growing Blistering Pustules up the outside of the Spire to its Crown.']
		},
		{
			title: 'Boss - Anathema', steps: [
				'A circular platform above a crimson abyss. Falling in teleports you to the centre with NO damage penalty.',
				'Escorted by melee Devils: Kalasutras, Killing Intents, Menaces and Weights of Suffering.',
				'Saltation (lunge + red shockwave + 4 mines), Headbutt, Barrage (rapid arrows), Minelaying (walks a line leaving mines), Missile Bombardment (5 homing missiles).',
				'While flying: Quaking Wingbeats (shockwaves below), Charging Influence (meteors + Corruption spikes), Grenadier (grenades that burst into shrapnel).',
				'Mines explode on a timer or prematurely if a player is near. Corruption (from spikes, Upādāna or Metastasis) deals true damage over time and tints your screen red.',
				'Mutually Assured Destruction: the "Mother of All Bombs" warhead spawns near the centre with an on-screen warning - kill it fast or everyone suffers heavy true damage and healing reduction.',
				'Upādāna: unavoidably corrupts one player over 3 seconds ("CORRUPTING" countdown on their screen). Metastasis: one-eighth of the arena is gradually corrupted (red blocks).',
				{
					n: 'Below 60%: Malignancy - 8 buzzsaws run along the red dividing lines to the centre, dealing rapid damage ticks.',
					g: 'Same Malignancy phase, with tighter timing across the whole fight.'
				},
				{
					n: 'Below 50%: Anima Sola - she flies for the rest of the fight and 6 huge chains orbit the arena. They crash down as damageable "Her Shackles". Your damage to her is HALVED (50% multiplier) and rises as you destroy shackles.',
					g: 'Anima Sola as normal, but the shackle-binding damage multipliers are reduced - destroying shackles matters even more.'
				}]
		},
	],
	tomes: ['Defensive Mastery', 'Mysticism', 'Marathon'],
	rewards: {
		aspects: 'Rolled separately. Pool = 3 Mythic, 5–6 Fabled, 8–9 Legendary, rerolled weekly.',
		tomes: ['Defensive Mastery', 'Mysticism', 'Marathon'],
		rotating: ['Wards', 'Liquid Emeralds', 'Emerald Blocks', 'Powders (T4+)', 'Corkian Amplifiers (T3+)', 'Ability Shards'],
		bags: ['Rusted Operating Scissors', 'Moth Antennae', 'Ancient Scripture', 'Wrathful Catalyst', 'Mulched Devil Wurst', 'Forsaken Catalyst', 'Manifestation of Agony', 'Veil of Hatred', 'Jewel of Sin'],
		weapons: ["Nasins' Nadir", 'Renascence', 'Excision of Trust', 'Unforeseen Ends', 'Arbiter of Iridescence', 'Rewritten History'],
		accessories: ['Charm of the Corruption', 'Frightful Fragment'],
	},
	trivia: [
		'The Gallehaut is community-nicknamed "Hubert".',
		"First clear after Apotheosis permanently frees Fruma's skies of the Corruption Rift (re-enable it with a Frightful Fragment).",
		"Buffs, corruptions and accessories are themed after Fruma's Sovereigns.",
		'Statuary Hall contains UNDERTALE / DELTARUNE references (a SAVE-point mural; Knightmare as the Roaring Knight).',
		'Fruma access is traditionally from A Journey Home, but opening the Royal Gate via Fort Torann on a character that has finished Apotheosis unlocks the province account-wide.',
		'Multiple silhouetted Annihilations can be seen in the background while you are in the Realm of War.',
	],
};
const RAIDS: Entry[] = [grootslangs, orphion, colossus, nameless, wartorn];
const RAID_HUE: Record<string, string> = {
	grootslangs: '#55ff55', orphion: '#ffdf71', colossus: '#f59e0b', nameless: '#c084fc', wartorn: '#fb7185'
};
const ResetPill = (p: { label: string; target: () => Date; hue: string }) => (
	<span class="flex items-center gap-1.5 px-2 py-1 rounded-lg border text-[10px] font-bold shrink-0"
		style={{ color: p.hue, 'border-color': `${p.hue}44`, background: `${p.hue}12` }}>
		<Timer size={10} class="shrink-0" />
		<span class="uppercase tracking-wider opacity-95">{p.label}</span>
		<Countdown target={p.target} accent={p.hue} class="text-[11px]" />
	</span>
);
const LootBox = (p: { title: string; hue: string; note?: string; items?: string[]; text?: string }) => (
	<div class="rounded-xl border p-3 flex flex-col gap-1.5"
		style={{ 'border-color': `${p.hue}33`, background: `linear-gradient(150deg, ${p.hue}0d, rgba(6,10,22,.9))` }}>
		<span class="text-[10px] font-black uppercase tracking-[0.16em]" style={{ color: p.hue }}>{p.title}</span>
		<Show when={p.note}><p class="text-[11px] text-slate-400 leading-snug">{p.note}</p></Show>
		<Show when={p.text}><p class="text-[12px] text-slate-300 leading-relaxed">{p.text}</p></Show>
		<Show when={(p.items || []).length > 0}>
			<div class="flex flex-wrap gap-1 mt-0.5">
				<For each={p.items}>{i => (
					<span class="text-[10px] font-bold px-1.5 py-0.5 rounded border"
						style={{ color: p.hue, 'border-color': `${p.hue}33`, background: `${p.hue}12` }}>{i}</span>
				)}</For>
			</div>
		</Show>
	</div>
);
const GENERAL_TABS = [
	{ id: 'basics' as const, label: 'How Raids Work', icon: <BookOpen size={13} /> },
	{ id: 'rewards' as const, label: 'Rewards & Pulls', icon: <Gift size={13} /> },
	{ id: 'division' as const, label: 'Division & Gambits', icon: <Crown size={13} /> },
	{ id: 'guild' as const, label: 'Guild Raids', icon: <Shield size={13} /> },
];
export default function Raids(props: { primaryColor: string; currentPlayer?: any }) {
	const P = () => props.primaryColor || '#4f46e5';
	const flat = () => (props.currentPlayer?.theme?.style || 'flat') === 'flat';
	const selected = createMemo(() => RAIDS.find(e => e.id === selectedId()) || null);
	const hue = () => (selected() ? RAID_HUE[selected()!.id] || P() : P());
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
	// NO SCROLL MEMORY: entering the tab, switching raids, or switching the
	// general-info sub-tabs ALWAYS jumps to the absolute very top of the page.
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
	createEffect(on([selectedId, generalTab], jumpToPageTop));
	const roomGroups = createMemo(() => {
		const groups: { key: string; label: string | null; rooms: { room: Room; idx: number }[] }[] = [];
		(selected()?.rooms || []).forEach((room, idx) => {
			const m = room.title.match(/^(Room \d+)/);
			const key = m && room.variant ? m[1] : `solo-${idx}`;
			let g = groups.find(x => x.key === key);
			if (!g) { g = { key, label: m && room.variant ? `${m[1]} - you get ONE of these at random` : null, rooms: [] }; groups.push(g); }
			g.rooms.push({ room, idx });
		});
		return groups;
	});
	return (
		<div class={`w-full flex flex-col gap-4 font-sans pb-10 pt-2 ${flat() ? 'raids-flat' : ''}`}>
			<KitStyles />
			<style>{`
.raids-flat [class*="rounded"]{border-radius:0}
.raids-flat .kit-card:hover{transform:none}
.raids-flat .kit-scroll::-webkit-scrollbar-track{border-radius:0}
.raids-flat .kit-scroll::-webkit-scrollbar-thumb{border-radius:0}
`}</style>
			{/* STICKY HEADER */}
			<div ref={headerRef}
				class="sticky top-0 z-30 -mx-2 px-2 pt-2 pb-2">
				<Hero
					solid
					img="/wynncraft/Filter/Type/weapons.webp"
					title="Raids"
					sub="Start with General Info, then pick a raid for its room-by-room walkthrough."
					accent={P()}
					badges={
						<>
							<ResetPill label="Daily bonus" target={RESETS.raidDailyBonus} hue="#38bdf8" />
							<ResetPill label="Gambits" target={RESETS.raidGambits} hue="#fb7185" />
							<ResetPill label="Aspect pool" target={RESETS.raidAspects} hue="#c084fc" />
						</>
					}
					right={
						<button onClick={() => setIsGuildRaid(!isGuildRaid())}
							class="shrink-0 flex items-center gap-2 px-4 py-2.5 rounded-lg border text-[11px] font-black uppercase tracking-widest transition-all"
							style={isGuildRaid()
								? { 'border-color': '#fbbf2488', background: 'rgba(245,158,11,.18)', color: '#fcd34d', 'box-shadow': '0 0 14px rgba(245,158,11,.25)' }
								: { 'border-color': '#334155', background: '#0b1120', color: '#94a3b8' }}
							title="Guild Raids add mechanics and change boss behaviour. Toggle to see the differences highlighted.">
							<Shield size={14} /> {isGuildRaid() ? 'Guild Raid: ON' : 'Toggle Guild Raid'}
						</button>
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
							<Sword size={14} style={{ color: P() }} />
							<span class="text-[11px] font-black text-white uppercase tracking-[0.16em]">Raid Guide</span>
						</div>
						<div class="overflow-y-auto kit-scroll p-2 flex flex-col gap-1.5 max-h-[40vh] xl:max-h-none xl:flex-1">
							<button onClick={() => setSelectedId('general')}
								class="relative overflow-hidden flex flex-col gap-1 px-3 py-2.5 rounded-xl border text-left transition-all"
								style={selectedId() === 'general'
									? { 'border-color': '#22d3ee88', background: 'linear-gradient(140deg, rgba(34,211,238,.18), rgba(6,10,22,.9))' }
									: { 'border-color': '#22d3ee33', background: 'rgba(34,211,238,.06)' }}>
								<div class="flex items-center justify-between gap-2 w-full">
									<span class="text-[13px] font-bold flex items-center gap-2" style={{ color: selectedId() === 'general' ? '#fff' : '#67e8f9' }}>
										<Info size={14} /> General Info
									</span>
									<Chip hue="#22d3ee">Start here</Chip>
								</div>
								<span class="text-[10px] text-slate-400 font-semibold">Rules, rewards, ranks, gambits & guild mode</span>
							</button>
							<span class="text-[9px] font-black text-slate-500 uppercase tracking-[0.18em] px-1 pt-1">The five raids</span>
							<For each={RAIDS}>{e => {
								const on = () => selected()?.id === e.id;
								const c = RAID_HUE[e.id] || P();
								return (
									<button onClick={() => setSelectedId(e.id)}
										class="relative overflow-hidden flex flex-col gap-1 px-3 py-2.5 rounded-xl border text-left transition-all"
										style={on()
											? { 'border-color': `${c}88`, background: `linear-gradient(140deg, ${c}1f, rgba(6,10,22,.9))` }
											: { 'border-color': '#1e293b', background: 'rgba(15,23,42,.5)' }}>
										<Show when={on()}><span class="absolute inset-y-0 left-0 w-0.5" style={{ background: c }} /></Show>
										<div class="flex items-center justify-between gap-2 w-full">
											<span class={`text-[13px] font-bold truncate ${on() ? 'text-white' : 'text-slate-300'}`}>
												{e.name.replace('Nest of the ', '').replace('The ', '')}
											</span>
											<span class="text-[10px] font-mono font-black px-1.5 py-0.5 rounded border shrink-0"
												style={{ color: c, 'border-color': `${c}55`, background: `${c}15` }}>Lv.{e.minLevel}+</span>
										</div>
										<span class="text-[10px] text-slate-500 font-semibold truncate flex items-center gap-1.5">
											<Skull size={10} /> {e.boss.split(' (')[0]}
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
						<Show when={selectedId() === 'general'} fallback={
							<div class="rounded-xl border px-3 py-2.5 flex flex-wrap items-center gap-2"
								style={{ 'border-color': `${hue()}66`, background: `linear-gradient(120deg, ${hue()}1f, rgba(34,211,238,.10)), #0b1120` }}>
								<span class="text-[13px] font-black text-white mr-1">{selected()?.name}</span>
								<Show when={selected()?.players}><Chip hue="#94a3b8"><Users size={9} class="inline mr-1" />{selected()!.players} players</Chip></Show>
								<Show when={selected()?.cost}><Chip hue="#fbbf24"><KeyRound size={9} class="inline mr-1" />{selected()!.cost}</Chip></Show>
								<Show when={selected()?.coords}><Chip hue="#94a3b8"><MapPin size={9} class="inline mr-1" />{selected()!.coords}</Chip></Show>
								<Show when={selected()?.quest}><Chip hue="#818cf8">Quest: {selected()!.quest}</Chip></Show>
								<Show when={selected()?.difficulty}><Chip hue="#fb7185">{selected()!.difficulty}</Chip></Show>
								<Show when={selected()?.length}><Chip hue="#94a3b8">{selected()!.length}</Chip></Show>
								<Show when={isGuildRaid()}><Chip hue="#fbbf24"><Shield size={9} class="inline mr-1" />Guild mode</Chip></Show>
							</div>
						}>
							<div class="flex flex-wrap gap-1.5 rounded-xl border px-2 py-2"
								style={{ 'border-color': `${P()}55`, background: `linear-gradient(120deg, ${P()}1f, rgba(34,211,238,.10)), #0b1120` }}>
								<For each={GENERAL_TABS}>{t => (
									<TabPill active={generalTab() === t.id} onClick={() => setGeneralTab(t.id)} accent={P()} icon={t.icon}>{t.label}</TabPill>
								)}</For>
							</div>
						</Show>
					</div>
					{/* GENERAL INFO */}
					<Show when={selectedId() === 'general'}>
						<Show when={generalTab() === 'basics'}>
							<Panel title="Live reset timers" icon={<Clock size={15} />} accent="#22d3ee" note="Countdowns follow your local clock and roll over automatically">
								<div class="grid grid-cols-1 md:grid-cols-3 gap-2">
									<ResetTimer label="Daily bonus" target={RESETS.raidDailyBonus} accent="#38bdf8" note="12:00 AM Eastern · every raid" icon={<Gift size={10} />} />
									<ResetTimer label="Gambit options" target={RESETS.raidGambits} accent="#fb7185" note="1:00 PM Eastern · daily" icon={<TrendingUp size={10} />} />
									<ResetTimer label="Aspect pool" target={RESETS.raidAspects} accent="#c084fc" note="Friday 1:00 PM Eastern" icon={<Sparkles size={10} />} />
								</div>
							</Panel>
							<div class="grid grid-cols-1 md:grid-cols-2 gap-4">
								<Panel title="What raids are for" icon={<Sparkles size={14} />} accent="#a855f7">
									<ul class="flex flex-col gap-2">
										<Bullet hue="#a855f7">Team-focused dungeons introduced in 1.20 Gavel Reborn and revamped in 2.1 Rekindled World.</Bullet>
										<Bullet hue="#a855f7">The <strong class="text-white">only source of Aspects</strong> and of most <strong class="text-white">Mastery Tomes</strong>.</Bullet>
										<Bullet hue="#a855f7">Also the source of raid-exclusive weapons, accessories, charms and crafter bags.</Bullet>
										<Bullet hue="#a855f7">Raid Combat XP goes straight to the player - it <strong class="text-white">cannot</strong> be contributed to a guild.</Bullet>
									</ul>
								</Panel>
								<Panel title="Getting in" icon={<KeyRound size={14} />} accent="#f59e0b">
									<ul class="flex flex-col gap-2">
										<Bullet hue="#f59e0b">Party of <strong class="text-white">4</strong>. Open the raid interface at the Raid Keeper, or queue via Party Finder.</Bullet>
										<Bullet hue="#f59e0b">Everyone must hold the raid's <strong class="text-white">rune in their inventory</strong> to Ready Up. Runes are consumed on start.</Bullet>
										<Bullet hue="#f59e0b">Fewer than 4 slots filled? You are queued to fill them; matched parties temporarily merge and are restored afterwards.</Bullet>
										<Bullet hue="#f59e0b">Under Combat Level 65 you can join freely. <strong class="text-white">Past 65 you must join the Raid Syndicate</strong> - talk to the Raid Chief in the South wing of Silverbull HQ.</Bullet>
										<Bullet hue="#f59e0b">The entry quest only needs finishing <strong class="text-white">once per account</strong> (A Journey Further is the exception).</Bullet>
									</ul>
								</Panel>
								<Panel title="Structure" icon={<Layers size={14} />} accent="#22d3ee">
									<ul class="flex flex-col gap-2">
										<Bullet hue="#22d3ee"><strong class="text-white">3 Challenge Rooms + 1 Boss Room.</strong> Instructions precede each challenge.</Bullet>
										<Bullet hue="#22d3ee">Die in a challenge and you spectate until that room is complete.</Bullet>
										<Bullet hue="#22d3ee">After each challenge comes a <strong class="text-white">Buff Room</strong>: pick <strong class="text-white">ONE of TWO</strong> chests (three at Rookie III+). Each chest rolls one of the raid's five buffs, and the offers differ per player. Unchosen chests close. A Blacksmith is there to repair crafted gear.</Bullet>
										<Bullet hue="#22d3ee">After the third buff room comes a short Interlude, then the boss. Beat it and the Rewards Chest unlocks.</Bullet>
										<Bullet hue="#22d3ee"><strong class="text-white">Orphion is the outlier</strong> - two bosses, and the first counts as an extra challenge for pulls.</Bullet>
									</ul>
								</Panel>
								<Panel title="Timer & scaling" icon={<Timer size={14} />} accent="#34d399">
									<ul class="flex flex-col gap-2">
										<Bullet hue="#34d399">You start with an initial timer. It <strong class="text-white">does not tick down</strong> during instructions, buff rooms or interludes.</Bullet>
										<Bullet hue="#34d399">Starting a challenge adds time; completing it adds another minute.</Bullet>
										<Bullet hue="#fb7185"><strong class="text-rose-300">Timer hits zero = raid failed immediately.</strong></Bullet>
										<Bullet hue="#34d399">Mobs scale per player by Combat Level, including the damage you take - a level 60 and a level 100 player have the <strong class="text-white">same relative impact</strong>. Low-level friends are not a liability.</Bullet>
									</ul>
								</Panel>
								<Panel title="Look out for these!" icon={<AlertTriangle size={14} />} accent="#fb7185">
									<ul class="flex flex-col gap-2">
										<Bullet hue="#fb7185">Only <strong class="text-white">one party per raid per server</strong> - you are auto-transferred if it is occupied.</Bullet>
										<Bullet hue="#fb7185">Disconnecting makes you a spectator until the next room transition. <strong class="text-rose-300">You can still pick a buff, but living members can progress and deny you.</strong></Bullet>
										<Bullet hue="#fb7185"><strong class="text-rose-300">Claim your chest before starting another raid - completing a new raid discards the previous rewards.</strong></Bullet>
										<Bullet hue="#fb7185">Buffs are randomly offered, so a Tier II you take does not guarantee its Tier III appears next.</Bullet>
									</ul>
								</Panel>
								<Panel title="Raid comparison" icon={<Sword size={14} />} accent={P()}>
									<div class="overflow-x-auto kit-scroll">
										<table class="w-full text-left text-[11px] border-collapse min-w-[420px]">
											<thead><tr class="text-[9px] font-black text-slate-500 uppercase tracking-[0.16em] border-b border-[#1e293b]">
												<th class="py-1.5 pr-3">Raid</th><th class="py-1.5 pr-3">Lv.</th><th class="py-1.5 pr-3">Rune</th><th class="py-1.5">Tomes</th></tr></thead>
											<tbody><For each={RAIDS}>{r => (
												<tr class="border-b border-[#131f36] last:border-0 cursor-pointer hover:bg-[#1e293b]/40 transition-colors" onClick={() => setSelectedId(r.id)}>
													<td class="py-1.5 pr-3 font-semibold" style={{ color: RAID_HUE[r.id] }}>
														{r.name.replace('Nest of the ', '').replace("Orphion's Nexus of Light", 'Orphion').replace('The Canyon Colossus', 'Colossus').replace('The Nameless Anomaly', 'Nameless').replace('The Wartorn Palace', 'Wartorn Palace')}
													</td>
													<td class="py-1.5 pr-3 font-mono text-[#55ff55]">{r.minLevel}</td>
													<td class="py-1.5 pr-3 text-amber-300">{r.cost?.replace('1 ', '')}</td>
													<td class="py-1.5 text-slate-400">{(r.tomes || []).length}</td>
												</tr>
											)}</For></tbody>
										</table>
									</div>
									<p class="text-[10px] text-slate-500">Click any row to jump straight to that raid.</p>
								</Panel>
							</div>
						</Show>
						<Show when={generalTab() === 'rewards'}>
							<div class="grid grid-cols-1 md:grid-cols-2 gap-4">
								<Panel title="Reward pulls" icon={<Gift size={14} />} accent="#34d399" note="Pulls scale to your Combat Level">
									<div class="flex flex-col gap-1.5">
										{[
											{ l: 'Challenge completed alive', v: '+1 Aspect · +3 Reward', c: '#34d399', strong: 'alive' },
											{ l: 'Challenge completed dead', v: '+2 Reward', c: '#94a3b8', strong: 'dead' },
											{ l: '1st Gambit', v: '+1 Aspect · +1 Reward', c: '#fbbf24', strong: '' },
											{ l: '2nd Gambit', v: '+2 Aspect · +3 Reward', c: '#fbbf24', strong: '' },
											{ l: '3rd Gambit', v: '+3 Aspect · +5 Reward', c: '#fbbf24', strong: '' },
										].map(row => (
											<div class="flex justify-between items-center gap-2 text-[12px] rounded-lg px-3 py-2 border"
												style={{ 'border-color': `${row.c}33`, background: `${row.c}0a` }}>
												<span class="text-slate-300">{row.strong ? <>{row.l.replace(row.strong, '')}<strong style={{ color: row.c }}>{row.strong}</strong></> : row.l}</span>
												<span class="font-mono font-bold shrink-0" style={{ color: row.c }}>{row.v}</span>
											</div>
										))}
										<p class="text-[10px] text-slate-500 mt-1 leading-relaxed">Gambits stack increasingly - the third is worth far more than the first. Base pulls also rise with Division rank.</p>
									</div>
								</Panel>
								<Panel title="Daily bonuses" icon={<CheckCircle size={14} />} accent="#38bdf8" note="First clear of each raid, per day">
									<ResetTimer label="Next daily refresh" target={RESETS.raidDailyBonus} accent="#38bdf8" note="12:00 AM Eastern Time" icon={<Clock size={10} />} />
									<ul class="flex flex-col gap-2">
										<Bullet hue="#38bdf8"><strong class="text-white">+60 Raiding XP</strong></Bullet>
										<Bullet hue="#38bdf8"><strong class="text-white">+5 Reward Pulls</strong></Bullet>
										<Bullet hue="#38bdf8"><strong class="text-white">+1 Aspect Pull</strong></Bullet>
										<Bullet hue="#38bdf8"><strong class="text-white">+1 Reward Reroll</strong></Bullet>
										<Bullet hue="#38bdf8">The Ready button turns <strong class="text-sky-300">blue</strong> and says "Daily Bonuses Available".</Bullet>
										<Bullet hue="#38bdf8">A <strong class="text-white">Silverbull Subscription doubles</strong> these bonuses.</Bullet>
										<Bullet hue="#38bdf8">Raid Daily Bonus Refresh tokens can raise the bonus up to <strong class="text-white">3× per raid</strong>.</Bullet>
									</ul>
								</Panel>
								<Panel title="Aspects" icon={<Sparkles size={14} />} accent="#a855f7">
									<ResetTimer label="Aspect pool reroll" target={RESETS.raidAspects} accent="#c084fc" note="Friday 1:00 PM Eastern Time" icon={<Clock size={10} />} />
									<ul class="flex flex-col gap-2">
										<Bullet hue="#a855f7">Rolled <strong class="text-white">separately</strong> from the reward chest, shown at the top of the reward UI.</Bullet>
										<Bullet hue="#a855f7">Each raid's pool = <strong class="text-white">3 Mythic, 5–6 Fabled, 8–9 Legendary</strong> aspects.</Bullet>
										<Bullet hue="#a855f7">Aspects are not inventory items: they live in the Ability Tree and are <strong class="text-white">shared across all classes on your account</strong>.</Bullet>
										<Bullet hue="#a855f7">They modify class and archetype abilities - check the Aspects tab in Build Maker to plan around them.</Bullet>
									</ul>
								</Panel>
								<Panel title="Reward pool contents" icon={<Percent size={14} />} accent="#f59e0b">
									<div class="flex flex-wrap gap-1.5"><For each={REWARD_POOL}>{r => <Chip hue="#fbbf24">{r}</Chip>}</For></div>
									<ul class="flex flex-col gap-2">
										<Bullet hue="#f59e0b">Viewable from <strong class="text-white">any</strong> raid's interface.</Bullet>
										<Bullet hue="#f59e0b"><strong class="text-white">Unaffected by Loot Bonus and Loot Quality.</strong></Bullet>
										<Bullet hue="#f59e0b">Amount and tier always scale to your current Combat Level.</Bullet>
										<Bullet hue="#f59e0b">Tome priority: Mythic → Fabled → Legendary.</Bullet>
										<Bullet hue="#f59e0b">Wards can be absent from a given week's pool.</Bullet>
									</ul>
								</Panel>
							</div>
						</Show>
						<Show when={generalTab() === 'division'}>
							<Panel title="The Raid Division" icon={<Crown size={14} />} accent="#f59e0b" note="A Silverbull Trading Company syndicate - 100 Raiding XP per completed raid, 0 for a failure">
								<div class="overflow-x-auto kit-scroll">
									<table class="w-full text-left text-[11px] border-collapse min-w-[560px]">
										<thead><tr class="text-[9px] font-black text-slate-500 uppercase tracking-[0.16em] border-b border-[#1e293b]">
											<th class="py-2 pr-3 w-[6%]">#</th><th class="py-2 pr-3 w-[18%]">Title</th><th class="py-2 pr-3 w-[12%]">XP</th><th class="py-2 pr-3 w-[12%]">Total</th><th class="py-2">Perks</th></tr></thead>
										<tbody><For each={DIVISION_RANKS}>{(r, i) => (
											<tr class="border-b border-[#131f36] last:border-0" style={{ background: i() % 2 === 0 ? 'rgba(15,23,42,.45)' : 'transparent' }}>
												<td class="py-2 pr-3 font-black text-slate-600">{r.rank}</td>
												<td class="py-2 pr-3 font-bold text-white">{r.title}</td>
												<td class="py-2 pr-3 font-mono text-slate-400">{r.xp.toLocaleString()}</td>
												<td class="py-2 pr-3 font-mono text-amber-300">{r.total.toLocaleString()}</td>
												<td class="py-2 text-slate-300">{r.perk}</td>
											</tr>
										)}</For></tbody>
									</table>
								</div>
							</Panel>
							<Panel title="Silverbull Gambits" icon={<TrendingUp size={14} />} accent="#fb7185" note="Optional self-imposed handicaps for bigger rewards">
								<ResetTimer label="New gambit options" target={RESETS.raidGambits} accent="#fb7185" note="1:00 PM Eastern Time, every day" icon={<Clock size={10} />} />
								<ul class="flex flex-col gap-2">
									<Bullet hue="#fb7185">Open them from the banner in the raid interface - the "gambit crystals". Click to enable, click again to disable.</Bullet>
									<Bullet hue="#fb7185"><strong class="text-white">4 options are offered, you may take up to 3</strong> - the fourth is just an extra choice. Options are the same for everyone.</Bullet>
									<Bullet hue="#fb7185">Slots unlock at: joining (1st), <strong class="text-white">Sentinel I</strong> (2nd), <strong class="text-white">Admiral</strong> (3rd), <strong class="text-white">Master</strong> (4th).</Bullet>
									<Bullet hue="#fb7185">Each enabled gambit adds Reward and Aspect Pulls, and stacking them pays <strong class="text-white">increasingly</strong> more.</Bullet>
								</ul>
								<div class="grid grid-cols-1 md:grid-cols-2 2xl:grid-cols-3 gap-2">
									<For each={GAMBITS}>{g => (
										<div class="rounded-xl border p-2.5 flex flex-col gap-1" style={{ 'border-color': '#fb718533', background: 'linear-gradient(150deg, rgba(251,113,133,.08), rgba(6,10,22,.9))' }}>
											<span class="text-[12px] font-black text-rose-300">{g.name}</span>
											<span class="text-[11px] text-slate-300 leading-snug">{g.desc}</span>
										</div>
									)}</For>
								</div>
							</Panel>
						</Show>
						<Show when={generalTab() === 'guild'}>
							<div class="grid grid-cols-1 md:grid-cols-2 gap-4">
								<Panel title="Starting a Guild Raid" icon={<Shield size={14} />} accent="#f59e0b">
									<ul class="flex flex-col gap-2">
										<Bullet hue="#f59e0b">All four members from the <strong class="text-white">same guild</strong>, or from guilds with a <strong class="text-white">mutual diplomatic alliance</strong>.</Bullet>
										<Bullet hue="#f59e0b">The Raid Sigil changes from the bull to a <strong class="text-amber-300">flame</strong> and Guild Raid is enabled by default.</Bullet>
										<Bullet hue="#f59e0b">Click the sigil to opt in or out - if <strong class="text-white">even one player opts out</strong>, a standard raid runs instead.</Bullet>
									</ul>
								</Panel>
								<Panel title="What changes" icon={<AlertTriangle size={14} />} accent="#fb7185">
									<ul class="flex flex-col gap-2">
										<Bullet hue="#fb7185">Mobs gain <strong class="text-white">more health and deal more damage</strong>.</Bullet>
										<Bullet hue="#fb7185">Some rooms are adjusted with extra mechanics.</Bullet>
										<Bullet hue="#fb7185">Bosses gain new attacks and reworked existing ones - often with <strong class="text-white">shorter cooldowns</strong>.</Bullet>
										<Bullet hue="#fb7185">Use the <strong class="text-amber-300">Toggle Guild Raid</strong> button at the top of this page: every changed step is highlighted amber inside each raid.</Bullet>
									</ul>
								</Panel>
								<Panel title="Guild rewards" icon={<Gift size={14} />} accent="#34d399">
									<ul class="flex flex-col gap-2">
										<Bullet hue="#34d399"><strong class="text-white">Season Rating (SR)</strong> for the guild.</Bullet>
										<Bullet hue="#34d399"><strong class="text-white">Aspects</strong> for the guild bank - a guild can hold a maximum of <strong class="text-white">40</strong> at a time.</Bullet>
										<Bullet hue="#34d399"><strong class="text-white">0.1% of the Guild XP</strong> needed for the next guild level.</Bullet>
										<Bullet hue="#34d399">Owner and Chiefs distribute guild aspects and tomes at their discretion.</Bullet>
										<Bullet hue="#34d399">Mixed-guild parties get rewards <strong class="text-white">proportionally</strong> per guild.</Bullet>
										<Bullet hue="#34d399">Rookie II and Sentinel II each add <strong class="text-white">+1 Aspect Pull</strong> from Guild Raids.</Bullet>
									</ul>
								</Panel>
								<Panel title="Is it worth it?" icon={<Info size={14} />} accent="#38bdf8">
									<ul class="flex flex-col gap-2">
										<Bullet hue="#38bdf8">Guild raids are <strong class="text-white">markedly harder</strong> - go in with a coordinated party and a real build, not a levelling one.</Bullet>
										<Bullet hue="#38bdf8">The payoff is guild progression plus aspect income your guild can hand out.</Bullet>
										<Bullet hue="#38bdf8">If your party is under-geared, a standard raid with 3 gambits often out-earns a failed guild attempt - a failed raid gives <strong class="text-white">zero</strong> Raiding XP.</Bullet>
									</ul>
								</Panel>
							</div>
						</Show>
					</Show>
					{/* RAID DETAIL */}
					<Show when={selected()}>
						<div class="relative overflow-hidden rounded-2xl border p-4 flex flex-col gap-3 kit-up"
							style={{ 'border-color': `${hue()}33`, background: `linear-gradient(160deg, ${hue()}18, rgba(6,10,22,.94) 62%)` }}>
							<div class="absolute inset-x-0 top-0 h-px" style={{ background: `linear-gradient(90deg,transparent,${hue()},transparent)` }} />
							<h3 class="text-xl font-black text-white leading-tight">{selected()!.name}</h3>
							<p class="text-[12.5px] text-slate-300 leading-relaxed">{selected()!.description}</p>
							<Show when={selected()!.runeSource}>
								<p class="text-[11px] text-amber-200/90 leading-relaxed bg-amber-500/8 border border-amber-500/25 rounded-lg p-2.5">{selected()!.runeSource}</p>
							</Show>
							<div class="border-t border-[#1e293b] pt-3 flex flex-col gap-1.5">
								<div class="flex items-center gap-2 text-xs text-slate-400 flex-wrap">
									<Skull size={12} class="text-rose-400" />
									<span class="font-bold text-slate-200">Boss:</span> {selected()!.boss}
									<Show when={selected()!.bossHp}><span class="text-[10px] font-mono px-1.5 py-0.5 rounded border border-rose-500/30 text-rose-300 bg-rose-500/10">{selected()!.bossHp} HP</span></Show>
								</div>
								<Show when={selected()!.bossElements}><span class="text-[11px] text-slate-400"><strong class="text-slate-300">Elements:</strong> {selected()!.bossElements}</span></Show>
								<Show when={selected()!.bossCC}><span class="text-[11px] text-slate-400"><strong class="text-slate-300">Crowd control:</strong> {selected()!.bossCC}</span></Show>
							</div>
							<Show when={selected()!.rewards?.aspects}>
								<ResetTimer label="This raid's aspect pool rerolls" target={RESETS.raidAspects} accent="#c084fc" note="Friday 1:00 PM Eastern Time" icon={<Sparkles size={10} />} />
							</Show>
						</div>
						<Show when={isGuildRaid()}>
							<div class="rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 flex items-start gap-2.5">
								<Shield size={16} class="text-amber-400 shrink-0 mt-0.5" />
								<p class="text-[12px] text-amber-200 leading-relaxed">Guild Raid mode is on - steps that change are highlighted in <strong>amber</strong>. Mobs have more health and damage, and the boss gains new mechanics.</p>
							</div>
						</Show>
						<For each={roomGroups()}>{group => (
							<Show when={group.rooms.length > 1} fallback={<RoomCard room={group.rooms[0].room} idx={group.rooms[0].idx} accent={hue()} />}>
								<div class="flex flex-col gap-2">
									<span class="text-[10px] font-black text-slate-500 uppercase tracking-[0.18em] px-1 flex items-center gap-1.5">
										<ChevronRight size={11} />{group.label}
									</span>
									<div class="grid grid-cols-1 2xl:grid-cols-2 gap-4 items-start">
										<For each={group.rooms}>{r => <RoomCard room={r.room} idx={r.idx} accent={hue()} />}</For>
									</div>
								</div>
							</Show>
						)}</For>
						<Show when={selected()!.rewards}>
							<Panel title="Rewards & Loot Tables" icon={<Gift size={14} />} accent="#34d399">
								<div class="grid grid-cols-1 md:grid-cols-2 gap-3">
									<Show when={selected()!.rewards?.aspects}><LootBox title="Aspects" hue="#c084fc" text={selected()!.rewards?.aspects} /></Show>
									<Show when={(selected()!.rewards?.tomes || []).length > 0}><LootBox title="Mastery Tomes" hue="#22d3ee" note="Priority: Mythic > Fabled > Legendary" items={selected()!.rewards?.tomes} /></Show>
									<Show when={(selected()!.rewards?.rotating || []).length > 0}><LootBox title="Weekly Rotating Pool" hue="#fbbf24" items={selected()!.rewards?.rotating} /></Show>
									<Show when={(selected()!.rewards?.bags || []).length > 0}><LootBox title="Crafter Bags" hue="#34d399" note="Stuffed / Packed / Varied bags containing:" items={selected()!.rewards?.bags} /></Show>
									<Show when={(selected()!.rewards?.weapons || []).length > 0}><LootBox title="Raid Weapons" hue="#fb7185" items={selected()!.rewards?.weapons} /></Show>
									<Show when={(selected()!.rewards?.accessories || []).length > 0}><LootBox title="Accessories & Misc" hue="#818cf8" items={selected()!.rewards?.accessories} /></Show>
								</div>
							</Panel>
						</Show>
						<Show when={(selected()!.trivia || []).length > 0}>
							<Panel title="Trivia & Hidden Details" icon={<Info size={14} />} accent="#a855f7">
								<ul class="flex flex-col gap-2"><For each={selected()!.trivia}>{t => <Bullet hue="#a855f7">{t}</Bullet>}</For></ul>
							</Panel>
						</Show>
					</Show>
				</div>
			</div>
		</div>
	);
}