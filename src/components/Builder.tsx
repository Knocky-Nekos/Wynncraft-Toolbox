// src/components/Builder.tsx
import { createSignal, createMemo, createEffect, Show, For, onMount } from "solid-js";
import { unwrap } from "solid-js/store";
import { Search, X, AlertTriangle, Save, CheckCircle, ChevronDown, Download, Upload } from "lucide-solid";
import { globalState, setGlobalState } from "../store/itemStore";
import WynncraftCard from "./WynncraftCard";
import AbilityTree from "./AbilityTree";
import { getStatSuffix } from "./Catalogue";
import { aggregateStats, calculateDefenses, calculateDamages, optimizeSkillPoints, isValidBuild, getSkillPointPct, levelToSkillPoints } from "../engine/WynnbuilderCalc";
import { encodeWynnbuilderUrl, decodeWynnbuilderUrl, EQ_SLOTS, TOME_SLOTS } from "../engine/wynnbuilderEncoding";

export const [assignedSp, setAssignedSp] = createSignal({ str: 0, dex: 0, int: 0, def: 0, agi: 0 });
export const [playerLevel, setPlayerLevel] = createSignal(121);
export const [powders, setPowders] = createSignal<Record<string, string[]>>({ helmet: [], chestplate: [], leggings: [], boots: [], weapon: [] });

export const loadBuildIntoBuilder = (saved: any) => {
	setGlobalState("activeBuild", saved.build);
	setPowders(saved.powders || { helmet: [], chestplate: [], leggings: [], boots: [], weapon: [] });
	const sp = saved.skillpoints;
	if (sp && typeof sp === "object") {
		setAssignedSp({
			str: Number(sp.str) || 0,
			dex: Number(sp.dex) || 0,
			int: Number(sp.int) || 0,
			def: Number(sp.def) || 0,
			agi: Number(sp.agi) || 0,
		});
	} else {
		const loadedItems = saved.build ? Object.values(unwrap(saved.build)).filter(Boolean) : [];
		setAssignedSp(optimizeSkillPoints(loadedItems, globalState.sets));
	}
	setPlayerLevel(saved.level || 121);
	setGlobalState("activeAspects", saved.aspects || []);
	setGlobalState("activeAtree", saved.atree || []);
};

const [activeTab, setActiveTab] = createSignal<"tomes" | "tree" | "aspects">("tree");
const [activeBoosts, setActiveBoosts] = createSignal<string[]>([]);
const [activePowderSpecials, setActivePowderSpecials] = createSignal<string[]>([]);
const [hoveredNode, setHoveredNode] = createSignal<any | null>(null);

const BOOST_LIST = [
	{ name: "Radiance", desc: "+15%", color: "text-green-400" },
	{ name: "Divine Honor", desc: "+5%", color: "text-green-400" },
	{ name: "Shine", desc: "+5%", color: "text-green-400" },
	{ name: "War Scream", desc: "", color: "text-yellow-400" },
	{ name: "Emboldening Cry", desc: "+8%", color: "text-yellow-400" },
	{ name: "Vengeful Spirit", desc: "+20%", color: "text-red-400" },
	{ name: "Fortitude", desc: "+40%", color: "text-red-400" },
	{ name: "Lunatic Haunt", desc: "", color: "text-purple-400" },
	{ name: "Fanatic Haunt", desc: "+15%", color: "text-purple-400" },
	{ name: "Judgement", desc: "", color: "text-blue-400" },
];

const SET_ID_MAP: Record<string, string> = {
	hpBonus: "Health",
	hprRaw: "Health Regen",
	hprPct: "Health Regen",
	mr: "Mana Regen",
	ms: "Mana Steal",
	ls: "Life Steal",
	xpb: "XP Bonus",
	lb: "Loot Bonus",
	lq: "Loot Quality",
	ref: "Reflection",
	thorns: "Thorns",
	expd: "Exploding",
	spd: "Walk Speed",
	sprint: "Sprint",
	sprintReg: "Sprint Regen",
	jh: "Jump Height",
	poison: "Poison",
	str: "Strength",
	dex: "Dexterity",
	int: "Intelligence",
	def: "Defense",
	agi: "Agility",
	mdRaw: "Raw Main Attack Damage",
	mdPct: "Main Attack Damage",
	sdRaw: "Raw Spell Damage",
	sdPct: "Spell Damage",
	aDamPct: "Air Damage",
	tDamPct: "Thunder Damage",
	wDamPct: "Water Damage",
	fDamPct: "Fire Damage",
	eDamPct: "Earth Damage",
	aDefPct: "Air Defense",
	tDefPct: "Thunder Defense",
	wDefPct: "Water Defense",
	fDefPct: "Fire Defense",
	eDefPct: "Earth Defense",
	aDamRaw: "Air Damage",
	tDamRaw: "Thunder Damage",
	wDamRaw: "Water Damage",
	fDamRaw: "Fire Damage",
	eDamRaw: "Earth Damage",
	spPct1: "1st Spell Cost",
	spRaw1: "1st Spell Cost",
	spPct2: "2nd Spell Cost",
	spRaw2: "2nd Spell Cost",
	spPct3: "3rd Spell Cost",
	spRaw3: "3rd Spell Cost",
	spPct4: "4th Spell Cost",
	spRaw4: "4th Spell Cost",
	atkTier: "Attack Speed",
	weakenEnemy: "Weaken Enemy",
	slowEnemy: "Slow Enemy",
	rDefPct: "Elemental Defense",
	rDamPct: "Elemental Damage",
	damPct: "Damage",
	damRaw: "Damage",
	healPct: "Healing Efficiency",
	mainAttackRange: "Main Attack Range",
	eSteal: "Stealing",
};

const togglePowderSpecial = (name: string) => {
	if (activePowderSpecials().includes(name)) setActivePowderSpecials(activePowderSpecials().filter((b) => b !== name));
	else setActivePowderSpecials([...activePowderSpecials(), name]);
};

const PixelFontStyles = () => (
	<style>
		{`
@font-face { font-family: 'WynncraftFont'; src: url('/wynncraft/Fonts/wynncraft.woff') format('woff'); font-weight: normal; font-style: normal; }
@font-face { font-family: 'FiveFont'; src: url('/wynncraft/Fonts/five.woff') format('woff'); font-weight: normal; font-style: normal; }
@font-face { font-family: 'AsciiFont'; src: url('/wynncraft/Fonts/ascii.woff') format('woff'); font-weight: normal; font-style: normal; }
.font-ascii { font-family: 'AsciiFont', 'WynncraftFont', 'Courier New', monospace; }
.font-wynncraft { font-family: 'WynncraftFont', sans-serif; letter-spacing: 0.5px; }
.font-five { font-family: 'FiveFont', sans-serif; }
.wynn-scrollbar::-webkit-scrollbar { width: 6px; }
.wynn-scrollbar::-webkit-scrollbar-track { background: #16181a; border-radius: 4px; }
.wynn-scrollbar::-webkit-scrollbar-thumb { background: #3a3a3a; border-radius: 4px; }
.wb-bg { background-color: transparent; color: #dcdcdc; }
.wb-panel { background-color: #181a1b; border: 1px solid #2e3033; border-radius: 4px; }
.wb-btn { background-color: #181a1b; border: 1px solid #444; color: #fff; border-radius: 4px; cursor: pointer; transition: 0.1s; }
.wb-btn:hover { background-color: #2a2a2a; border-color: #666; }
.wb-input { background-color: #111; border: 1px solid #444; color: #fff; padding: 2px 6px; outline: none; border-radius: 2px; }
select.wb-input { -webkit-appearance: menulist !important; appearance: menulist !important; cursor: pointer; }
select.wb-input option { background-color: #111; color: #fff; }
.wb-equip-slot { background-color: #1a1c1d; border: 1px solid #2e3033; border-radius: 4px; display: flex; align-items: center; padding: 6px 8px; gap: 10px; cursor: pointer; min-height: 54px; height: auto; transition: border-color 0.1s; }
.wb-equip-slot:hover { border-color: #555; }
.wb-equip-icon { width: 28px; height: 28px; object-fit: contain; image-rendering: pixelated; }
.sp-box { background-color: #131416; border: 1px solid #2e3033; border-radius: 4px; display: flex; flex-direction: column; align-items: center; padding: 6px; font-family: sans-serif; font-size: 11px; color: #777; }
.sp-box input { background: transparent; text-align: center; border: none; border-bottom: 1px solid #555; color: #fff; font-size: 16px; font-weight: bold; width: 100%; outline: none; margin: 4px 0; }
.ability-boost { background: #111; border: 1px solid #333; padding: 2px 6px; font-size: 11px; border-radius: 2px; cursor: pointer; user-select: none; }
.ability-boost:hover { border-color: #666; }
.ability-boost.active { background: #2a4a2a; border-color: #55ff55; color: #55ff55; }
details > summary { list-style: none; }
details > summary::-webkit-details-marker { display: none; }
`}
	</style>
);

const getSlotImage = (slotType: string, item: any) => {
	if (item) {
		const rawSub = String(item.subType || "").toLowerCase();
		const rawType = String(item.type || "").toLowerCase();
		if (rawType === "weapon" || ["bow", "spear", "wand", "dagger", "relik"].includes(rawSub)) return `/wynncraft/Items/Weapons/${rawSub || "wand"}.png`;
		if (rawType === "armour" || rawType === "armor" || ["helmet", "chestplate", "leggings", "boots"].includes(rawSub)) return `/wynncraft/Items/Armours/${rawSub || "chestplate"}.png`;
		if (rawType === "accessory" || ["ring", "necklace", "bracelet"].includes(rawSub)) return `/wynncraft/Items/Accessories/${rawSub || "ring"}.png`;
		if (rawType === "tome" || rawSub.includes("tome")) {
			if (rawSub.includes("weapon")) return "/wynncraft/Filter/Tome Type/weaponTome.webp";
			if (rawSub.includes("armor") || rawSub.includes("armour")) return "/wynncraft/Filter/Tome Type/armourTome.webp";
			if (rawSub.includes("guild")) return "/wynncraft/Filter/Tome Type/guildTome.webp";
			if (rawSub.includes("expertise")) return "/wynncraft/Filter/Tome Type/expertiseTome.webp";
			if (rawSub.includes("mysticism")) return "/wynncraft/Filter/Tome Type/mysticismTome.webp";
			if (rawSub.includes("marathon")) return "/wynncraft/Filter/Tome Type/marathonTome.webp";
			if (rawSub.includes("lootrun")) return "/wynncraft/Filter/Tome Type/lootrunTome.webp";
			return "/wynncraft/Items/Tomes/tome.png";
		}
	}
	if (slotType === "helmet") return "/wynncraft/Items/Armours/helmet.png";
	if (slotType === "chestplate") return "/wynncraft/Items/Armours/chestplate.png";
	if (slotType === "leggings") return "/wynncraft/Items/Armours/leggings.png";
	if (slotType === "boots") return "/wynncraft/Items/Armours/boots.png";
	if (slotType.startsWith("ring")) return "/wynncraft/Items/Accessories/ring.png";
	if (slotType === "bracelet") return "/wynncraft/Items/Accessories/bracelet.png";
	if (slotType === "necklace") return "/wynncraft/Items/Accessories/necklace.png";
	if (slotType === "weapon") return "/wynncraft/Items/Weapons/spear.png";
	if (slotType.startsWith("weaponTome")) return "/wynncraft/Filter/Tome Type/weaponTome.webp";
	if (slotType.startsWith("armorTome")) return "/wynncraft/Filter/Tome Type/armourTome.webp";
	if (slotType.startsWith("marathonTome")) return "/wynncraft/Filter/Tome Type/marathonTome.webp";
	if (slotType.startsWith("mysticismTome")) return "/wynncraft/Filter/Tome Type/mysticismTome.webp";
	if (slotType.startsWith("expertiseTome")) return "/wynncraft/Filter/Tome Type/expertiseTome.webp";
	if (slotType === "guildTome") return "/wynncraft/Filter/Tome Type/guildTome.webp";
	if (slotType === "lootrunTome") return "/wynncraft/Filter/Tome Type/lootrunTome.webp";
	return "/wynncraft/Items/Frame/square.png";
};

const getRarityColor = (rarity: string) => {
	const r = String(rarity || "normal").toLowerCase();
	if (r === "unique") return "#ffff55";
	if (r === "rare") return "#ff55ff";
	if (r === "legendary") return "#55ffff";
	if (r === "fabled") return "#ff5555";
	if (r === "mythic") return "#aa00aa";
	if (r === "set") return "#55ff55";
	if (r === "crafted") return "#00aaaa";
	return "#aaaaaa";
};

const formatIdName = (key: string) => {
	if (!key) return "";
	let cleaned = String(key).replace(/([a-z])([A-Z])/g, "$1 $2");
	cleaned = cleaned.replace(/([rR]aw)([0-9a-zA-Z])/g, "Raw $2");
	return cleaned
		.split(" ")
		.map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
		.join(" ");
};

const getPowderColorText = (p: string) => {
	const lower = p.toLowerCase();
	if (lower.startsWith("e")) return "text-[#55ff55]";
	if (lower.startsWith("t")) return "text-[#ffff55]";
	if (lower.startsWith("w")) return "text-[#55ffff]";
	if (lower.startsWith("f")) return "text-[#ff5555]";
	if (lower.startsWith("a")) return "text-[#ffffff]";
	return "text-slate-600";
};

const getPowderColor = (p: string) => {
	const lower = p.toLowerCase();
	if (lower.startsWith("e")) return "#55ff55";
	if (lower.startsWith("t")) return "#ffff55";
	if (lower.startsWith("w")) return "#55ffff";
	if (lower.startsWith("f")) return "#ff5555";
	if (lower.startsWith("a")) return "#ffffff";
	return "#111";
};

export const formatWynnText = (text: string) => {
	if (!text) return "";
	return text
		.replace(/\[neutral\]\s*([+-]?\d+%?)?/gi, (m, val) => `<span class="text-[#FFAA00] font-wynncraft"><span class="font-ascii text-[18px] leading-none">✣</span> ${val || ""}</span>`)
		.replace(/\[earth\]\s*([+-]?\d+%?)?/gi, (m, val) => `<span class="text-[#55FF55] font-wynncraft"><span class="font-ascii text-[18px] leading-none">✤</span> ${val || ""}</span>`)
		.replace(/\[thunder\]\s*([+-]?\d+%?)?/gi, (m, val) => `<span class="text-[#FFFF55] font-wynncraft"><span class="font-ascii text-[18px] leading-none">✦</span> ${val || ""}</span>`)
		.replace(/\[water\]\s*([+-]?\d+%?)?/gi, (m, val) => `<span class="text-[#55FFFF] font-wynncraft"><span class="font-ascii text-[18px] leading-none">❧</span> ${val || ""}</span>`)
		.replace(/\[fire\]\s*([+-]?\d+%?)?/gi, (m, val) => `<span class="text-[#FF5555] font-wynncraft"><span class="font-ascii text-[18px] leading-none">✹</span> ${val || ""}</span>`)
		.replace(/\[air\]\s*([+-]?\d+%?)?/gi, (m, val) => `<span class="text-[#FFFFFF] font-wynncraft"><span class="font-ascii text-[18px] leading-none">❋</span> ${val || ""}</span>`)
		.replace(/✺/g, '<span class="font-ascii text-[16px] leading-none">✺</span>');
};

const EMPTY_BUILD = () =>
	({
		helmet: null,
		chestplate: null,
		leggings: null,
		boots: null,
		ring1: null,
		ring2: null,
		bracelet: null,
		necklace: null,
		weapon: null,
		weaponTome1: null,
		weaponTome2: null,
		armorTome1: null,
		armorTome2: null,
		armorTome3: null,
		armorTome4: null,
		marathonTome1: null,
		marathonTome2: null,
		mysticismTome1: null,
		mysticismTome2: null,
		expertiseTome1: null,
		expertiseTome2: null,
		guildTome: null,
		lootrunTome: null,
	}) as Record<string, any | null>;

export default function Builder(props: { primaryColor: string; currentPlayer: any; saveProfile: (updates: any) => Promise<void> }) {
	const [activeSlot, setActiveSlot] = createSignal<string | null>(null);
	const [modalSearch, setModalSearch] = createSignal("");
	const [activePowderSlot, setActivePowderSlot] = createSignal<string | null>(null);
	const [isSaveModalOpen, setIsSaveModalOpen] = createSignal(false);
	const [newBuildName, setNewBuildName] = createSignal("");
	const [newBuildFolder, setNewBuildFolder] = createSignal("");
	const [isImportModalOpen, setIsImportModalOpen] = createSignal(false);
	const [importUrlInput, setImportUrlInput] = createSignal("");

	const existingFolders = createMemo(() => {
		const builds = props.currentPlayer?.builds || [];
		const folders = new Set<string>();
		builds.forEach((b: any) => {
			if (b.mainCategory === "Builds" || !b.mainCategory) {
				if (b.folder && b.folder.trim() !== "") folders.add(b.folder.trim());
			}
		});
		return Array.from(folders).sort();
	});

	const confirmSaveBuild = async () => {
		const name = newBuildName().trim();
		const folder = newBuildFolder().trim();
		if (!name) return;
		const buildId = "build_" + Date.now();
		const buildData = {
			id: buildId,
			name,
			mainCategory: "Builds",
			folder,
			category: globalState.activeBuild.weapon ? globalState.activeBuild.weapon.subType || "bow" : "general",
			build: { ...unwrap(globalState.activeBuild) },
			powders: { ...powders() },
			skillpoints: { ...assignedSp() },
			level: playerLevel(),
			aspects: [...unwrap(globalState.activeAspects)],
			atree: [...unwrap(globalState.activeAtree)],
			createdAt: new Date().toISOString(),
		};
		const currentBuilds = props.currentPlayer?.builds || [];
		await props.saveProfile({ builds: [...currentBuilds, buildData] });
		setIsSaveModalOpen(false);
		setNewBuildName("");
	};

	const handleExportToWynnbuilder = () => {
		try {
			const bonuses = aggregatedData().spBonuses;
			const assigned = assignedSp();
			const totalSp = {
				str: Math.max(0, Math.min(2047, assigned.str + (bonuses.str || 0))),
				dex: Math.max(0, Math.min(2047, assigned.dex + (bonuses.dex || 0))),
				int: Math.max(0, Math.min(2047, assigned.int + (bonuses.int || 0))),
				def: Math.max(0, Math.min(2047, assigned.def + (bonuses.def || 0))),
				agi: Math.max(0, Math.min(2047, assigned.agi + (bonuses.agi || 0))),
			};
			const url = encodeWynnbuilderUrl(
				unwrap(globalState.activeBuild),
				powders(),
				totalSp,
				playerLevel(),
				unwrap(globalState.activeAtree) || [],
				unwrap(globalState.activeAspects) || [],
				(globalState as any).wb_items || null,
				(globalState as any).wb_tomes || null,
				globalState.atree || {},
			);
			navigator.clipboard.writeText(url);
			alert("Wynnbuilder URL copied to clipboard!");
		} catch (e: any) {
			alert("Export failed: " + (e?.message || "Unknown error"));
		}
	};

	const handleImportFromUrl = () => {
		setIsImportModalOpen(true);
		setImportUrlInput("");
	};

	const confirmImport = () => {
		const url = importUrlInput().trim();
		if (!url) return;
		try {
			const decoded = decodeWynnbuilderUrl(url, (globalState as any).wb_items || null, (globalState as any).wb_tomes || null, globalState.atree || {}, globalState.aspects || {});
			if (!decoded) {
				alert("Failed to decode URL. Make sure it is a valid Wynnbuilder URL.");
				return;
			}
			const allItems: any[] = Object.values(unwrap(globalState.items));
			const findByName = (name: string) => allItems.find((it) => (it.displayName || it.name) === name);
			const newBuild = EMPTY_BUILD();
			const unmatched: string[] = [];
			for (const slot of EQ_SLOTS) {
				const name = decoded.build[slot];
				if (name) {
					const found = findByName(name);
					if (found) newBuild[slot] = JSON.parse(JSON.stringify(found));
					else unmatched.push(name);
				}
			}
			decoded.tomes.forEach((name, i) => {
				if (name) {
					const found = findByName(name);
					if (found && TOME_SLOTS[i]) newBuild[TOME_SLOTS[i]] = JSON.parse(JSON.stringify(found));
					else if (!found) unmatched.push(name);
				}
			});
			setGlobalState("activeBuild", newBuild as any);
			setPowders(decoded.powders || { helmet: [], chestplate: [], leggings: [], boots: [], weapon: [] });
			setPlayerLevel(decoded.level || 121);
			setGlobalState("activeAspects", (decoded.aspects || []) as any);
			setGlobalState("activeAtree", (decoded.atree || []) as any);
			if (!decoded.spAutomatic && (decoded.assignedSp.str || decoded.assignedSp.dex || decoded.assignedSp.int || decoded.assignedSp.def || decoded.assignedSp.agi)) {
				setAssignedSp(decoded.assignedSp);
			} else {
				const items = Object.values(newBuild).filter(Boolean);
				setAssignedSp(optimizeSkillPoints(items, globalState.sets));
			}
			setIsImportModalOpen(false);
			alert(unmatched.length > 0 ? `Build imported, but ${unmatched.length} item(s) could not be found in your database.` : "Build imported successfully!");
		} catch (e: any) {
			alert("Import failed: " + (e?.message || "Unknown error"));
		}
	};

	const handleEquip = (item: any) => {
		if (activeSlot()) {
			const oldWeaponType = globalState.activeBuild.weapon?.subType;
			const clonedItem = JSON.parse(JSON.stringify(unwrap(item)));
			setGlobalState("activeBuild", activeSlot()!, undefined);
			setGlobalState("activeBuild", activeSlot()!, clonedItem);
			const reqLvl = clonedItem.requirements?.level || clonedItem.level || 0;
			if (reqLvl > playerLevel()) setPlayerLevel(reqLvl);
			const newPowderCount = clonedItem.powderSlots || 0;
			setPowders((p) => {
				const current = p[activeSlot()!] || [];
				return { ...p, [activeSlot()!]: current.slice(0, newPowderCount) };
			});
			if (activeSlot() === "weapon" && oldWeaponType !== clonedItem.subType) {
				setGlobalState("activeAspects", []);
				setGlobalState("activeAtree", []);
			}
			queueMicrotask(() => {
				const currentItems = Object.values(unwrap(globalState.activeBuild)).filter(Boolean);
				const newAssigned = optimizeSkillPoints(currentItems, globalState.sets);
				setAssignedSp(newAssigned);
			});
			setActiveSlot(null);
			setModalSearch("");
		}
	};

	const handleAddPowder = (slot: string, powder: string) => {
		const current = [...(powders()[slot] || [])];
		const max = globalState.activeBuild[slot]?.powderSlots || 0;
		if (current.length < max) {
			current.push(powder.toLowerCase());
			setPowders((p) => ({ ...p, [slot]: current }));
		}
	};

	const handleRemovePowder = (slot: string, index: number) => {
		const current = [...(powders()[slot] || [])];
		if (index < current.length) {
			current.splice(index, 1);
			setPowders((p) => ({ ...p, [slot]: current }));
		}
	};

	const toggleBoost = (name: string) => {
		if (activeBoosts().includes(name)) setActiveBoosts(activeBoosts().filter((b) => b !== name));
		else setActiveBoosts([...activeBoosts(), name]);
	};

	const getActivePowderSpecialsList = createMemo(() => {
		const activeMap: Record<string, { name: string; type: string; level: number; elem: string }> = {};
		const wPowders = powders()["weapon"] || [];
		const calcSpecial = (pList: string[], isWeapon: boolean) => {
			const seen: Record<string, number[]> = { e: [], t: [], w: [], f: [], a: [] };
			for (const p of pList) {
				const elem = p.charAt(0).toLowerCase();
				const tier = parseInt(p.charAt(1));
				if (tier >= 4) {
					seen[elem].push(tier);
					if (seen[elem].length === 2) {
						const level = seen[elem][0] + seen[elem][1] - 7;
						let name = "";
						if (isWeapon) {
							if (elem === "e") name = "Quake";
							else if (elem === "t") name = "Chain Lightning";
							else if (elem === "w") name = "Curse";
							else if (elem === "f") name = "Courage";
							else if (elem === "a") name = "Wind Prison";
						} else {
							if (elem === "e") name = "Rage";
							else if (elem === "t") name = "Kill Strike";
							else if (elem === "w") name = "Concentration";
							else if (elem === "f") name = "Endurance";
							else if (elem === "a") name = "Dodge";
						}
						const key = `${name}-${isWeapon}`;
						if (activeMap[key]) {
							activeMap[key].level += level;
						} else {
							activeMap[key] = { name, type: isWeapon ? "Weapon" : "Armor", level, elem };
						}
						return;
					}
				}
			}
		};
		calcSpecial(wPowders, true);
		["helmet", "chestplate", "leggings", "boots"].forEach((slot) => calcSpecial(powders()[slot] || [], false));
		return Object.values(activeMap);
	});

	const getPowderSpecialDesc = (name: string, level: number) => {
		if (name === "Quake") return `Smash the ground, creating an earthquake that deals ${150 + (level - 1) * 60}% Earth damage to enemies in a radius.`;
		if (name === "Chain Lightning") return `Shoots a lightning bolt that chains between enemies, dealing ${100 + (level - 1) * 50}% Thunder damage.`;
		if (name === "Curse") return `Curses enemies, increasing the damage they take by ${90 + (level - 1) * 20}% for ${5 + (level - 1)} seconds.`;
		if (name === "Courage") return `Grants +${50 + level * 15}% damage and defense for a short duration.`;
		if (name === "Wind Prison") return `Traps an enemy in a vortex, dealing ${250 + (level - 1) * 100}% Air damage and launching them upwards.`;
		return "Powder special effect.";
	};

	const getMajorIdDesc = (id: string) => {
		const db = unwrap(globalState.majid) || {};
		const cleanId = id.toLowerCase().replace(/[^a-z0-9]/g, "");
		const safeId = Object.keys(db).find((k) => k.toLowerCase().replace(/[^a-z0-9]/g, "") === cleanId);
		let desc = "No description available.";
		if (safeId && db[safeId] && db[safeId].description) desc = db[safeId].description;
		return formatWynnText(desc);
	};

	const equippedToggleableSpecials = createMemo(() => {
		const equipped = getActivePowderSpecialsList();
		const toggleable: { name: string; desc: string; color: string }[] = [];
		const uniqueEquipped = Array.from(new Map(equipped.map((item) => [item.name, item])).values());
		uniqueEquipped.forEach((s) => {
			if (s.name === "Courage") toggleable.push({ name: "Courage", desc: "Damage Boost", color: "text-red-400" });
			if (s.name === "Endurance") toggleable.push({ name: "Endurance", desc: "Defense Boost", color: "text-orange-400" });
			if (s.name === "Curse") toggleable.push({ name: "Curse", desc: "Damage vs Cursed", color: "text-blue-400" });
			if (s.name === "Concentration") toggleable.push({ name: "Concentration", desc: "-1 to -4 Spell Costs", color: "text-blue-400" });
		});
		return toggleable;
	});

	const activeItems = createMemo(() =>
		[
			globalState.activeBuild.helmet,
			globalState.activeBuild.chestplate,
			globalState.activeBuild.leggings,
			globalState.activeBuild.boots,
			globalState.activeBuild.ring1,
			globalState.activeBuild.ring2,
			globalState.activeBuild.bracelet,
			globalState.activeBuild.necklace,
			globalState.activeBuild.weapon,
			globalState.activeBuild.weaponTome1,
			globalState.activeBuild.weaponTome2,
			globalState.activeBuild.armorTome1,
			globalState.activeBuild.armorTome2,
			globalState.activeBuild.armorTome3,
			globalState.activeBuild.armorTome4,
			globalState.activeBuild.marathonTome1,
			globalState.activeBuild.marathonTome2,
			globalState.activeBuild.mysticismTome1,
			globalState.activeBuild.mysticismTome2,
			globalState.activeBuild.expertiseTome1,
			globalState.activeBuild.expertiseTome2,
			globalState.activeBuild.guildTome,
			globalState.activeBuild.lootrunTome,
		].filter(Boolean),
	);

	// === SET BONUSES (excluding Hive sets) ===
	const activeSets = createMemo(() => {
		const counts: Record<string, number> = {};
		activeItems().forEach((item) => {
			if (item.sets && Array.isArray(item.sets)) item.sets.forEach((s: string) => (counts[s] = (counts[s] || 0) + 1));
			else if (item.set) counts[item.set] = (counts[item.set] || 0) + 1;
		});
		const setsDb = unwrap(globalState.sets) || {};
		const result: { name: string; count: number; max: number; bonus: Record<string, number> }[] = [];
		for (const [setName, count] of Object.entries(counts)) {
			if (setName.toLowerCase().includes("hive")) continue;
			const setDef: any = setsDb[setName];
			if (setDef && setDef.bonuses && !setDef.hidden) {
				const maxItems = setDef.items ? setDef.items.length : setDef.bonuses.length;
				const clampCount = Math.min(count, setDef.bonuses.length);
				const actualBonus = clampCount > 0 ? setDef.bonuses[clampCount - 1] : {};
				result.push({ name: setName, count, max: maxItems, bonus: actualBonus });
			}
		}
		return result;
	});

	const activeSpecialsData = createMemo(() => getActivePowderSpecialsList().filter((s) => activePowderSpecials().includes(s.name)));

	const aggregatedData = createMemo(() =>
		aggregateStats(
			activeItems(),
			globalState.sets || {},
			powders(),
			globalState.activeAspects || [],
			globalState.activeAtree || [],
			globalState.aspects || {},
			globalState.atree || {},
			activeSpecialsData(),
			activeBoosts(),
			globalState.majid || {},
			playerLevel(),
		),
	);

	const activeTotalSpMap = createMemo(() => {
		const bonuses = aggregatedData().spBonuses;
		const assigned = assignedSp();
		return {
			str: Math.max(0, assigned.str + bonuses.str),
			dex: Math.max(0, assigned.dex + bonuses.dex),
			int: Math.max(0, assigned.int + bonuses.int),
			def: Math.max(0, assigned.def + bonuses.def),
			agi: Math.max(0, assigned.agi + bonuses.agi),
		};
	});

	const ehpData = createMemo(() => calculateDefenses(aggregatedData(), activeTotalSpMap(), playerLevel()));
	const damageData = createMemo(() => calculateDamages(aggregatedData(), activeTotalSpMap(), powders()["weapon"] || []));

	const modalItems = createMemo(() => {
		if (!activeSlot() || !globalState.isLoaded) return [];
		const craftedItems = (props.currentPlayer?.builds || []).filter((b: any) => b.mainCategory === "Crafted Items" && b.build).map((b: any) => b.build);
		const items = [...Object.values(globalState.items), ...craftedItems];
		const query = modalSearch().toLowerCase();
		const slot = activeSlot()!;
		let targetKeywords: string[] = [];
		if (slot === "helmet") targetKeywords = ["helmet", "helm", "hat"];
		else if (slot === "chestplate") targetKeywords = ["chestplate", "chest", "plate", "shirt"];
		else if (slot === "leggings") targetKeywords = ["leggings", "legging", "pants", "leg"];
		else if (slot === "boots") targetKeywords = ["boots", "boot", "shoe", "shoes"];
		else if (slot === "ring1" || slot === "ring2") targetKeywords = ["ring"];
		else if (slot === "bracelet") targetKeywords = ["bracelet"];
		else if (slot === "necklace") targetKeywords = ["necklace"];
		else if (slot === "weapon") targetKeywords = ["bow", "spear", "wand", "dagger", "relik", "weapon"];
		else if (slot.startsWith("weaponTome")) targetKeywords = ["weapontome"];
		else if (slot.startsWith("armorTome")) targetKeywords = ["armourtome", "armortome"];
		else if (slot.startsWith("marathonTome")) targetKeywords = ["marathontome"];
		else if (slot.startsWith("mysticismTome")) targetKeywords = ["mysticismtome"];
		else if (slot.startsWith("expertiseTome")) targetKeywords = ["expertisetome"];
		else if (slot === "guildTome") targetKeywords = ["guildtome"];
		else if (slot === "lootrunTome") targetKeywords = ["lootruntome"];
		return items
			.filter((item: any) => {
				if (item.type === "ingredient" || item.type === "Ingredient") return false;
				const itemName = String(item.displayName || item.name || item.internalName || "").toLowerCase();
				const rawType = String(item.type || "")
					.toLowerCase()
					.replace(/_/g, "");
				const rawSubType = String(item.subType || "")
					.toLowerCase()
					.replace(/_/g, "");
				const matchesType = targetKeywords.some((k) => rawType.includes(k) || rawSubType.includes(k));
				if (!matchesType) return false;
				if (query && !itemName.includes(query)) return false;
				return true;
			})
			.sort((a: any, b: any) => (b.requirements?.level || 0) - (a.requirements?.level || 0))
			.slice(0, 50);
	});

	const BuilderSlot = (props: { type: string; placeholder: string }) => {
		const item = () => globalState.activeBuild[props.type];
		const powderList = () => powders()[props.type] || [];
		const handleRemoveItem = (e: any) => {
			e.stopPropagation();
			if (item()) {
				setGlobalState("activeBuild", props.type, undefined);
				setPowders((p) => ({ ...p, [props.type]: [] }));
			}
		};
		const hpDmgBase = () => {
			if (!item()) return "";
			const rawType = String(item().type || "").toLowerCase();
			const rawSub = String(item().subType || "").toLowerCase();
			const isWep = rawType === "weapon" || ["bow", "spear", "wand", "dagger", "relik"].includes(rawSub);
			if (isWep) {
				let dmg = item().averageDps;
				if (!dmg) {
					const b = item().base || item();
					const getAvg = (d: any) => {
						if (d === undefined || d === null) return 0;
						return typeof d === "object" ? ((d.min || 0) + (d.max || 0)) / 2 : Number(d) || 0;
					};
					dmg =
						getAvg(b.baseDamage || b.damage) +
						getAvg(b.baseEarthDamage || b.earthDamage) +
						getAvg(b.baseThunderDamage || b.thunderDamage) +
						getAvg(b.baseWaterDamage || b.waterDamage) +
						getAvg(b.baseFireDamage || b.fireDamage) +
						getAvg(b.baseAirDamage || b.airDamage);
				}
				return `⚔ ${Math.floor(dmg || 0)}`;
			}
			let extraHp = 0;
			if (item().identifications?.rawHealth) {
				let v = item().identifications.rawHealth;
				extraHp = typeof v === "object" ? (v.max !== undefined ? v.max : v.raw || 0) : Number(v) || 0;
			}
			return `❤ ${Math.floor((item().base?.baseHealth || item().health || 0) + extraHp)}`;
		};
		return (
			<div
				class="wb-equip-slot group relative"
				onClick={() => {
					setActiveSlot(props.type);
					setModalSearch("");
				}}
			>
				<div class="relative shrink-0">
					<img src={getSlotImage(props.type, item())} class={`wb-equip-icon ${item() ? "" : "opacity-20 grayscale"}`} />
				</div>
				<div class="flex flex-col flex-1 h-full justify-center min-w-0">
					<Show when={item()} fallback={<span class="text-xs text-slate-500 font-sans">{props.placeholder}</span>}>
						<div class="flex justify-between items-start w-full font-wynncraft mb-0.5 gap-2">
							<span class={`text-[12px] font-bold mt-0.5 shrink-0 ${hpDmgBase().includes("❤") ? "text-[#ff5555]" : "text-[#ffff55]"}`}>{hpDmgBase()}</span>
							<span
								class={`font-bold text-right whitespace-normal break-words leading-tight ${(item().displayName || item().name).length > 18 ? "text-[10px]" : "text-[12px]"}`}
								style={{ color: getRarityColor(item().rarity || item().tier) }}
							>
								{item().displayName || item().name}
							</span>
						</div>
						<div class="flex justify-between items-center w-full font-wynncraft">
							<span class="text-[11px] font-bold text-white shrink-0">Lv. {item()?.requirements?.level || 0}</span>
							<Show
								when={item().powderSlots > 0}
								fallback={<span class="text-[10px] text-slate-600 font-sans tracking-widest">{props.type.toLowerCase().includes("tome") ? "" : "0 slots"}</span>}
							>
								<div
									class="flex gap-1 items-center bg-[#111] px-1.5 py-0.5 rounded border border-[#333] hover:border-white transition-colors cursor-pointer ml-auto"
									onClick={(e) => {
										e.stopPropagation();
										setActivePowderSlot(props.type);
									}}
								>
									<Show when={powderList().length > 0} fallback={<span class="text-slate-500 text-[9px] font-sans">0/{item().powderSlots} slots</span>}>
										<For each={powderList()}>
											{(powder) => <span class={`text-[12px] font-bold leading-none font-wynncraft uppercase ${getPowderColorText(powder)}`}>{powder}</span>}
										</For>
									</Show>
								</div>
							</Show>
						</div>
					</Show>
				</div>
				{/* ALWAYS-VISIBLE tiny remove badge, pinned to the TOP-LEFT corner.
Absolutely positioned => takes NO layout space, text never shifts.
Sits over the icon side so the item name stays fully readable. */}
				<Show when={item()}>
					<button
						onClick={handleRemoveItem}
						class="absolute top-[3px] left-[3px] z-10 p-[3px] rounded bg-[#1a1c1d]/95 border border-rose-500/50 text-rose-400 hover:bg-rose-500 hover:text-white hover:border-rose-500 transition-colors shadow-sm"
						title="Remove item"
					>
						<X size={10} />
					</button>
				</Show>
			</div>
		);
	};

	const SpBlock = (props: { img: string; label: string; color: string; req: number; bonus: number; val: number; setVal: (v: number) => void; pctLabel: () => string }) => {
		const total = () => props.val + props.bonus;
		return (
			<div class="sp-box">
				<div class="flex items-center justify-center gap-1.5 font-bold mb-1 text-[11px]" style={{ color: props.color }}>
					<img src={props.img} class="w-[14px] h-[14px] object-contain" style={{ "image-rendering": "pixelated" }} /> <span class="tracking-wider">{props.label}</span>
				</div>
				<span class={`text-[18px] font-bold font-wynncraft ${(props.req > 0 && total() < props.req) || total() < 0 ? "text-[#ff5555]" : "text-white"}`}>{total()}</span>
				<div class="flex justify-between w-full px-1 mt-1 text-[10px]">
					<span>Assign:</span>{" "}
					<input type="number" value={props.val} class="w-8 text-right bg-transparent text-white outline-none font-bold" onInput={(e) => props.setVal(Number(e.currentTarget.value) || 0)} />
				</div>
				<div class="flex justify-between w-full px-1 text-[10px]">
					<span class="text-slate-400">Req:</span> <span class="text-white">{props.req}</span>
				</div>
				<div class="text-[9px] text-white font-bold mt-1.5 text-center truncate">{props.pctLabel()}</div>
			</div>
		);
	};

	const assignedTotal = () => assignedSp().str + assignedSp().dex + assignedSp().int + assignedSp().def + assignedSp().agi;
	const availableSp = () => levelToSkillPoints(playerLevel());
	const remainingSp = () => availableSp() - assignedTotal();
	const isOverSp = () => remainingSp() < 0;

	const buildWarnings = createMemo(() => {
		const w: string[] = [];
		const sp = assignedSp();
		if (sp.str > 200 || sp.dex > 200 || sp.int > 200 || sp.def > 200 || sp.agi > 200) w.push("Cannot assign >200 points to a single skill manually.");
		if (isOverSp()) w.push(`Requires ${-remainingSp()} more skillpoints than available at level ${playerLevel()}.`);
		const totals = activeTotalSpMap();
		if (totals.str < 0 || totals.dex < 0 || totals.int < 0 || totals.def < 0 || totals.agi < 0) w.push("Negative skillpoint penalties triggered (Multiple Hive Sets?).");
		if (!isValidBuild(activeItems(), assignedSp(), globalState.sets)) {
			w.push("Item stat requirements are not met (Items cannot use their own stats to equip themselves).");
		}
		return w;
	});

	return (
		<div class="h-full w-full wb-bg animate-fade-in p-6 overflow-y-auto wynn-scrollbar relative">
			<PixelFontStyles />

			{/* IMPORT URL MODAL */}
			<Show when={isImportModalOpen()}>
				<div class="fixed inset-0 z-[200] flex items-center justify-center bg-black/60 backdrop-blur-sm" onClick={() => setIsImportModalOpen(false)}>
					<div class="bg-[#181a1b] border border-[#2e3033] rounded-lg p-6 shadow-2xl flex flex-col gap-4 w-full max-w-lg mx-4" onClick={(e) => e.stopPropagation()}>
						<div class="flex justify-between items-center mb-2">
							<h3 class="text-white font-bold tracking-widest uppercase">Import Build URL</h3>
							<button onClick={() => setIsImportModalOpen(false)} class="text-slate-400 hover:text-white">
								<X size={18} />
							</button>
						</div>
						<p class="text-xs text-slate-400 font-sans">Paste a Wynnbuilder URL here.</p>
						<input
							type="text"
							placeholder="https://wynnbuilder.github.io/#..."
							value={importUrlInput()}
							onInput={(e) => setImportUrlInput(e.currentTarget.value)}
							class="wb-input w-full py-2 px-3 text-sm font-sans"
							autofocus
						/>
						<div class="flex justify-end gap-2 mt-2 pt-4 border-t border-[#333]">
							<button class="wb-btn px-4 py-2 text-xs font-sans font-bold hover:bg-slate-800" onClick={() => setIsImportModalOpen(false)}>
								Cancel
							</button>
							<button class="wb-btn px-4 py-2 text-xs font-sans font-bold bg-indigo-600/20 text-indigo-400 border-indigo-500/50 hover:bg-indigo-600/40" onClick={confirmImport}>
								Import Build
							</button>
						</div>
					</div>
				</div>
			</Show>

			{/* SAVE BUILD MODAL */}
			<Show when={isSaveModalOpen()}>
				<div class="fixed inset-0 z-[200] flex items-center justify-center bg-black/60 backdrop-blur-sm" onClick={() => setIsSaveModalOpen(false)}>
					<div class="bg-[#181a1b] border border-[#2e3033] rounded-lg p-6 shadow-2xl flex flex-col gap-4 font-wynncraft w-full max-w-sm" onClick={(e) => e.stopPropagation()}>
						<div class="flex justify-between items-center mb-2">
							<h3 class="text-white font-bold tracking-widest uppercase mb-2">Save Build</h3>
							<button onClick={() => setIsSaveModalOpen(false)} class="text-slate-400 hover:text-white">
								<X size={18} />
							</button>
						</div>
						<div class="flex flex-col gap-1">
							<label class="text-xs text-slate-400 font-sans font-bold">Build Name</label>
							<input
								type="text"
								placeholder="e.g. Thunder Archer Level 100"
								value={newBuildName()}
								onInput={(e) => setNewBuildName(e.currentTarget.value)}
								class="wb-input w-full py-2 px-3 text-sm font-sans"
								autofocus
							/>
						</div>
						<div class="flex flex-col gap-1 mt-4">
							<label class="text-xs text-slate-400 font-sans font-bold uppercase tracking-wider mb-1">Save to Folder</label>
							<div class="flex flex-wrap gap-2 mb-2">
								<button
									onClick={() => setNewBuildFolder("")}
									class={`px-3 py-1.5 text-xs font-bold rounded-lg border transition-colors ${newBuildFolder() === "" ? "shadow-sm" : "bg-[#111] text-slate-400 border-[#333] hover:text-white"}`}
									style={newBuildFolder() === "" ? { "background-color": `${props.primaryColor}33`, "border-color": `${props.primaryColor}80`, color: props.primaryColor } : {}}
								>
									Uncategorized
								</button>
								<For each={existingFolders()}>
									{(f) => (
										<button
											onClick={() => setNewBuildFolder(f)}
											class={`px-3 py-1.5 text-xs font-bold rounded-lg border transition-colors ${newBuildFolder() === f ? "shadow-sm" : "bg-[#111] text-slate-400 border-[#333] hover:text-white"}`}
											style={
												newBuildFolder() === f ? { "background-color": `${props.primaryColor}33`, "border-color": `${props.primaryColor}80`, color: props.primaryColor } : {}
											}
										>
											{f}
										</button>
									)}
								</For>
							</div>
							<input
								type="text"
								placeholder="Or type a new folder name..."
								value={newBuildFolder()}
								onInput={(e) => setNewBuildFolder(e.currentTarget.value)}
								class="w-full bg-[#111] border border-[#444] text-white rounded py-2 px-3 text-sm focus:outline-none focus:border-slate-400 font-sans"
							/>
						</div>
						<div class="flex justify-end gap-2 mt-4 pt-4 border-t border-[#333]">
							<button class="wb-btn px-4 py-2 text-xs font-sans font-bold hover:bg-slate-800" onClick={() => setIsSaveModalOpen(false)}>
								Cancel
							</button>
							<button class="wb-btn px-4 py-2 text-xs font-sans font-bold bg-emerald-600/20 text-emerald-400 border-emerald-500/50 hover:bg-emerald-600/40" onClick={confirmSaveBuild}>
								Save to Profile
							</button>
						</div>
					</div>
				</div>
			</Show>

			{/* POWDER MODAL */}
			<Show when={activePowderSlot()}>
				<div class="fixed inset-0 z-[200] flex items-center justify-center bg-black/60 backdrop-blur-sm" onClick={() => setActivePowderSlot(null)}>
					<div class="bg-[#181a1b] border border-[#2e3033] rounded-lg p-6 shadow-2xl flex flex-col gap-4 font-wynncraft min-w-[300px]" onClick={(e) => e.stopPropagation()}>
						<h3 class="text-white font-bold text-center text-sm tracking-widest uppercase mb-2">Manage Powders</h3>
						<div class="flex gap-2 justify-center bg-[#111] p-4 rounded border border-[#2e3033] min-h-[64px]">
							<For each={Array.from({ length: globalState.activeBuild[activePowderSlot()!]?.powderSlots || 0 })}>
								{(_, indexAccessor) => {
									const powder = () => (powders()[activePowderSlot()!] || [])[indexAccessor()];
									return (
										<div
											onClick={() => handleRemovePowder(activePowderSlot()!, indexAccessor())}
											class="w-8 h-8 rounded border border-[#444] flex items-center justify-center cursor-pointer hover:border-red-500 transition-colors"
											style={{ "background-color": powder() ? getPowderColor(powder()!) : "#1a1a1a" }}
										>
											<Show when={powder()}>
												<span class="font-wynncraft font-bold text-black text-xs uppercase">{powder()!}</span>
											</Show>
										</div>
									);
								}}
							</For>
						</div>
						<div class="flex flex-col gap-2.5">
							<For each={["E", "T", "W", "F", "A"]}>
								{(elem) => (
									<div class="flex items-center gap-2">
										<img
											src={`/wynncraft/Items/Element/${elem === "E" ? "earth" : elem === "T" ? "thunder" : elem === "W" ? "water" : elem === "F" ? "fire" : "air"}.png`}
											class="w-6 h-6 object-contain"
											style={{ "image-rendering": "pixelated" }}
										/>
										<div class="flex gap-1.5 ml-2">
											<For each={[1, 2, 3, 4, 5, 6, 7]}>
												{(tier) => (
													<button
														onClick={() => handleAddPowder(activePowderSlot()!, `${elem}${tier}`)}
														class="w-6 h-6 rounded border border-black/50 font-bold text-black text-xs hover:scale-110 shadow-inner font-wynncraft"
														style={{ "background-color": getPowderColor(`${elem}${tier}`) }}
													>
														{tier}
													</button>
												)}
											</For>
										</div>
									</div>
								)}
							</For>
						</div>
						<button onClick={() => setActivePowderSlot(null)} class="mt-2 w-full py-2 bg-[#222] border border-[#555] rounded text-white font-bold hover:bg-[#333] transition-colors">
							Done
						</button>
					</div>
				</div>
			</Show>

			{/* ITEM MODAL */}
			<Show when={activeSlot()}>
				<div class="fixed inset-y-0 right-0 left-0 md:left-64 z-[100] flex items-center justify-center p-4 sm:p-8 animate-fade-in">
					<div class="absolute inset-0 bg-black/80 backdrop-blur-sm" onClick={() => setActiveSlot(null)} />
					<div class="relative bg-[#181a1b] border border-[#2e3033] rounded-md w-full max-w-6xl max-h-full flex flex-col shadow-2xl overflow-hidden font-wynncraft">
						<div class="p-3 border-b border-[#2e3033] bg-[#1a1c1d]">
							<div class="relative max-w-xl mx-auto flex items-center">
								<Search size={16} class="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
								<input
									ref={(el) => setTimeout(() => el && el.focus(), 50)}
									type="text"
									placeholder={`Search for ${activeSlot()}...`}
									value={modalSearch()}
									onInput={(e) => setModalSearch(e.currentTarget.value)}
									class="w-full bg-[#111] border border-[#444] text-white rounded py-2 pl-9 pr-8 text-sm font-bold outline-none placeholder-slate-600 focus:border-slate-300"
								/>
							</div>
						</div>
						<div class="flex-1 overflow-y-auto p-4 bg-[#0f1115] wynn-scrollbar">
							<Show
								when={modalItems().length > 0}
								fallback={<div class="h-full w-full flex items-center justify-center text-slate-600 font-bold tracking-widest uppercase">No matching items found.</div>}
							>
								<div class="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-4">
									<For each={modalItems()}>
										{(item) => (
											<div class="cursor-pointer hover:scale-[1.02] transition-transform flex justify-center w-full" style={{ zoom: 0.8 }} onClick={() => handleEquip(item)}>
												<WynncraftCard item={item} />
											</div>
										)}
									</For>
								</div>
							</Show>
						</div>
					</div>
				</div>
			</Show>

			{/* BUILD MANAGEMENT BAR */}
			<div class="mb-4 flex justify-between items-center bg-[#1a1c1d] border border-[#2e3033] p-2 rounded-lg shadow-md flex-wrap gap-2">
				<div class="flex gap-2">
					<button
						class="wb-btn px-5 py-2 text-sm font-bold flex items-center gap-2 bg-[#2a2a2a] hover:bg-[#3a3a3a] text-white font-sans transition-colors"
						onClick={() => setIsSaveModalOpen(true)}
					>
						<Save size={16} /> Save to Profile
					</button>
					<button class="wb-btn px-4 py-2 text-xs font-bold flex items-center gap-1.5" onClick={handleExportToWynnbuilder}>
						<Upload size={14} /> Export URL
					</button>
					<button class="wb-btn px-4 py-2 text-xs font-bold flex items-center gap-1.5" onClick={handleImportFromUrl}>
						<Download size={14} /> Import URL
					</button>
				</div>
				<div class="flex items-center gap-2 px-3">
					<Show
						when={buildWarnings().length === 0}
						fallback={
							<div class="flex items-center gap-2 text-rose-400 font-sans font-bold text-sm cursor-help" title={buildWarnings().join("\n")}>
								<AlertTriangle size={18} /> Impossible Build
							</div>
						}
					>
						<div class="flex items-center gap-2 text-emerald-400 font-sans font-bold text-sm">
							<CheckCircle size={18} /> Possible Build
						</div>
					</Show>
				</div>
			</div>

			{/* MAIN WYNNBUILDER LAYOUT */}
			<div class="max-w-[1440px] mx-auto grid grid-cols-12 gap-5 items-start">
				{/* LEFT COLUMN */}
				<div class="col-span-12 lg:col-span-5 flex flex-col gap-4 min-h-0">
					<div class="grid grid-cols-2 gap-3">
						<div class="flex flex-col gap-2.5">
							<BuilderSlot type="helmet" placeholder="No helmet" />
							<BuilderSlot type="chestplate" placeholder="No chestplate" />
							<BuilderSlot type="leggings" placeholder="No leggings" />
							<BuilderSlot type="boots" placeholder="No boots" />
							<BuilderSlot type="weapon" placeholder="No Weapon" />
						</div>
						<div class="flex flex-col gap-2.5">
							<BuilderSlot type="ring1" placeholder="No ring" />
							<BuilderSlot type="ring2" placeholder="No ring" />
							<BuilderSlot type="bracelet" placeholder="No bracelet" />
							<BuilderSlot type="necklace" placeholder="No necklace" />
							<div class="flex flex-col justify-end mt-auto gap-1.5 pb-0.5">
								<div class="flex items-center justify-between w-full font-sans text-sm font-bold pl-1 text-white">
									<span class="flex items-center gap-2">
										Level:{" "}
										<input
											type="number"
											value={playerLevel()}
											onInput={(e) => setPlayerLevel(Number(e.currentTarget.value) || 106)}
											class="wb-input w-[60px] font-bold text-center"
										/>
									</span>
									<button
										class="wb-btn px-4 py-1.5 text-xs text-white bg-[#1a1c1d] font-sans font-bold"
										onClick={() => {
											setGlobalState("activeBuild", EMPTY_BUILD() as any);
											setPowders({ helmet: [], chestplate: [], leggings: [], boots: [], weapon: [] });
											setAssignedSp({ str: 0, dex: 0, int: 0, def: 0, agi: 0 });
											setGlobalState("activeAspects", []);
											setGlobalState("activeAtree", []);
										}}
									>
										Reset Builder
									</button>
								</div>
							</div>
						</div>
					</div>

					<div class="grid grid-cols-5 gap-1.5 mt-1">
						<SpBlock
							img="/wynncraft/Items/Req/strength.png"
							label="Strength"
							color="#55ff55"
							req={aggregatedData().reqs.str}
							bonus={aggregatedData().spBonuses.str}
							val={assignedSp().str}
							setVal={(v) => setAssignedSp((p) => ({ ...p, str: v }))}
							pctLabel={() => `${(getSkillPointPct(assignedSp().str + aggregatedData().spBonuses.str, "str") * 100).toFixed(1)}% damage`}
						/>
						<SpBlock
							img="/wynncraft/Items/Req/dexterity.png"
							label="Dexterity"
							color="#ffff55"
							req={aggregatedData().reqs.dex}
							bonus={aggregatedData().spBonuses.dex}
							val={assignedSp().dex}
							setVal={(v) => setAssignedSp((p) => ({ ...p, dex: v }))}
							pctLabel={() => `${(getSkillPointPct(assignedSp().dex + aggregatedData().spBonuses.dex, "dex") * 100).toFixed(1)}% crit`}
						/>
						<SpBlock
							img="/wynncraft/Items/Req/intelligence.png"
							label="Intelligence"
							color="#55ffff"
							req={aggregatedData().reqs.int}
							bonus={aggregatedData().spBonuses.int}
							val={assignedSp().int}
							setVal={(v) => setAssignedSp((p) => ({ ...p, int: v }))}
							pctLabel={() => `${(getSkillPointPct(assignedSp().int + aggregatedData().spBonuses.int, "int") * 100).toFixed(1)}% cost red.`}
						/>
						<SpBlock
							img="/wynncraft/Items/Req/defence.png"
							label="Defense"
							color="#ff5555"
							req={aggregatedData().reqs.def}
							bonus={aggregatedData().spBonuses.def}
							val={assignedSp().def}
							setVal={(v) => setAssignedSp((p) => ({ ...p, def: v }))}
							pctLabel={() => `${(getSkillPointPct(assignedSp().def + aggregatedData().spBonuses.def, "def") * 100).toFixed(1)}% resist`}
						/>
						<SpBlock
							img="/wynncraft/Items/Req/agility.png"
							label="Agility"
							color="#ffffff"
							req={aggregatedData().reqs.agi}
							bonus={aggregatedData().spBonuses.agi}
							val={assignedSp().agi}
							setVal={(v) => setAssignedSp((p) => ({ ...p, agi: v }))}
							pctLabel={() => `${(getSkillPointPct(assignedSp().agi + aggregatedData().spBonuses.agi, "agi") * 100).toFixed(1)}% dodge`}
						/>
					</div>

					<div
						class={`w-full text-center py-2 mt-1 bg-[#1a1c1d] border ${isOverSp() ? "border-[#ff5555] text-[#ff5555] shadow-[0_0_8px_rgba(255,85,85,0.2)]" : "border-[#2e3033] text-slate-300"} rounded text-[13px] font-bold font-sans transition-colors`}
					>
						<Show
							when={isOverSp()}
							fallback={
								<span>
									Assigned {assignedTotal()} skillpoints. Remaining skillpoints: {remainingSp()}
								</span>
							}
						>
							<span class="flex items-center justify-center gap-2">
								<AlertTriangle size={16} /> WARNING: Impossible Build! You need {assignedTotal()} skillpoints, but only have {availableSp()} available.
							</span>
						</Show>
					</div>

					{/* BOOSTS */}
					<div class="wb-panel p-2 flex flex-col gap-2 font-sans mt-2">
						<div class="flex justify-between text-[11px] font-bold text-slate-400 border-b border-[#2e3033] pb-1 px-4">
							<span>Ability Boosts</span> <span>Powder Specials</span>
						</div>
						<div class="flex flex-wrap justify-center gap-1.5 px-2 pb-1">
							<For each={BOOST_LIST}>
								{(boost) => (
									<div class={`ability-boost ${boost.color} border-[#222] ${activeBoosts().includes(boost.name) ? "active" : ""}`} onClick={() => toggleBoost(boost.name)}>
										{boost.name} {boost.desc && `(${boost.desc})`}
									</div>
								)}
							</For>
						</div>
						<div class="flex flex-wrap justify-center gap-1.5 px-2 pb-1 border-t border-[#2e3033] pt-2">
							<Show when={equippedToggleableSpecials().length > 0} fallback={<span class="text-slate-600 text-xs">No active powder specials</span>}>
								<For each={equippedToggleableSpecials()}>
									{(ps) => (
										<div class={`ability-boost ${ps.color} border-[#222] ${activePowderSpecials().includes(ps.name) ? "active" : ""}`} onClick={() => togglePowderSpecial(ps.name)}>
											{ps.name} ({ps.desc})
										</div>
									)}
								</For>
							</Show>
						</div>
					</div>

					<div class="flex gap-2 mt-1">
						<button
							onClick={() => setActiveTab("tomes")}
							class={`wb-btn flex-1 py-2 text-xs font-bold font-sans ${activeTab() === "tomes" ? "bg-[#2a2a2a] text-[#55ff55] border-[#55ff55]" : ""}`}
						>
							Tomes
						</button>
						<button
							onClick={() => setActiveTab("tree")}
							class={`wb-btn flex-1 py-2 text-xs font-bold font-sans ${activeTab() === "tree" ? "bg-[#2a2a2a] text-[#55ff55] border-[#55ff55]" : ""}`}
						>
							Ability Tree
						</button>
						<button
							onClick={() => setActiveTab("aspects")}
							class={`wb-btn flex-1 py-2 text-xs font-bold font-sans ${activeTab() === "aspects" ? "bg-[#2a2a2a] text-[#55ff55] border-[#55ff55]" : ""}`}
						>
							Aspects
						</button>
					</div>

					{/* TAB RENDERING */}
					<div class="flex flex-col gap-4">
						<div class="wb-panel flex flex-col relative bg-[#131416] font-sans overflow-hidden h-[400px] lg:h-[480px] shrink-0">
							<Show when={activeTab() === "tree"}>
								<div class="absolute top-2 right-2 flex flex-col items-end z-10 gap-1.5">
									<div class="flex gap-1 mt-1">
										<button class="wb-btn px-2 py-1 text-[11px] font-sans" onClick={() => setGlobalState("activeAtree", [])}>
											Clear Tree
										</button>
									</div>
								</div>
								<div class="flex-1 overflow-hidden">
									<AbilityTree classType={String(globalState.activeBuild.weapon?.subType || "bow")} onHover={setHoveredNode} />
								</div>
							</Show>
							<Show when={activeTab() === "tomes"}>
								<div class="p-4 grid grid-cols-2 gap-3 h-full overflow-y-auto wynn-scrollbar content-start">
									<BuilderSlot type="weaponTome1" placeholder="Weapon Tome" />
									<BuilderSlot type="weaponTome2" placeholder="Weapon Tome" />
									<BuilderSlot type="armorTome1" placeholder="Armor Tome" />
									<BuilderSlot type="armorTome2" placeholder="Armor Tome" />
									<BuilderSlot type="armorTome3" placeholder="Armor Tome" />
									<BuilderSlot type="armorTome4" placeholder="Armor Tome" />
									<BuilderSlot type="marathonTome1" placeholder="Marathon Tome" />
									<BuilderSlot type="marathonTome2" placeholder="Marathon Tome" />
									<BuilderSlot type="mysticismTome1" placeholder="Mysticism Tome" />
									<BuilderSlot type="mysticismTome2" placeholder="Mysticism Tome" />
									<BuilderSlot type="expertiseTome1" placeholder="Expertise Tome" />
									<BuilderSlot type="expertiseTome2" placeholder="Expertise Tome" />
									<BuilderSlot type="guildTome" placeholder="Guild Tome" />
									<BuilderSlot type="lootrunTome" placeholder="Lootrun Tome" />
								</div>
							</Show>
							<Show when={activeTab() === "aspects"}>
								<div class="p-4 h-full overflow-y-auto wynn-scrollbar flex flex-col gap-3 font-wynncraft">
									<p class="text-slate-500 text-xs text-center">Select up to 5 Aspects.</p>
									<For each={[0, 1, 2, 3, 4]}>
										{(i) => {
											const classType = () => String(globalState.activeBuild.weapon?.subType || "bow").toLowerCase();
											const className = () => (({ bow: "Archer", spear: "Warrior", wand: "Mage", dagger: "Assassin", relik: "Shaman" }) as any)[classType()] || "Archer";
											const classAspects = () => (globalState.aspects[className()] || []) as any[];
											const current = () => (globalState.activeAspects[i] || ["", 0]) as [string, number];
											const currentAspectData = () => classAspects().find((a) => a.displayName === current()[0]);
											const maxTier = () => (currentAspectData() && currentAspectData().tiers ? currentAspectData().tiers.length : 1);
											return (
												<div class="flex items-center gap-2 w-full min-w-0 overflow-hidden">
													<span class="text-slate-400 text-xs font-bold w-12 shrink-0">Slot {i + 1}:</span>
													<select
														class="wb-input flex-1 text-[11px] min-w-0 truncate"
														style={{ color: currentAspectData() ? getRarityColor(currentAspectData()?.tier) : "#ffffff" }}
														value={current()[0]}
														onChange={(e) => {
															const name = e.currentTarget.value;
															const newAspects = [...globalState.activeAspects];
															while (newAspects.length <= i) newAspects.push(["", 0] as [string, number]);
															newAspects[i] = [name, name ? 1 : 0] as [string, number];
															setGlobalState("activeAspects", newAspects);
														}}
													>
														<option value="" style={{ color: "#ffffff" }}>
															None
														</option>
														<For each={classAspects()}>
															{(a: any) => (
																<option value={a.displayName} style={{ color: getRarityColor(a.tier || "normal") }}>
																	{a.displayName}
																</option>
															)}
														</For>
													</select>
													<select
														class="wb-input w-16 text-xs shrink-0"
														value={current()[1] || 1}
														disabled={!current()[0]}
														onChange={(e) => {
															const tier = parseInt(e.currentTarget.value);
															const newAspects = [...globalState.activeAspects];
															while (newAspects.length <= i) newAspects.push(["", 0] as [string, number]);
															newAspects[i] = [current()[0], tier] as [string, number];
															setGlobalState("activeAspects", newAspects);
														}}
													>
														<For each={Array.from({ length: maxTier() }, (_, index) => index + 1)}>{(tier) => <option value={tier}>T{tier}</option>}</For>
													</select>
												</div>
											);
										}}
									</For>
								</div>
							</Show>
						</div>

						{/* NODE INFO CARD */}
						<Show when={activeTab() === "tree"}>
							<div
								class={`wb-panel h-fit min-h-[120px] shrink-0 bg-[#181a1b] p-4 flex flex-col transition-all duration-200 ${!hoveredNode() ? "items-center justify-center text-center" : ""}`}
							>
								<Show
									when={hoveredNode()}
									fallback={
										<>
											<span class="text-white font-bold text-[14px] font-wynncraft">Ability Name</span>
											<span class="text-slate-400 text-[12px] max-w-sm mt-1 font-wynncraft">Hover over an ability in the tree to see its description here.</span>
										</>
									}
								>
									<div class="flex items-center gap-2 mb-1.5 shrink-0">
										<span class="text-white font-bold text-[14px] font-wynncraft">{hoveredNode().display_name}</span>
										<span class="text-[#55ff55] font-bold text-[10px] uppercase font-sans border border-[#55ff55] px-1 rounded">
											Cost: {hoveredNode().cost} <span class="font-ascii">✺</span>
										</span>
									</div>
									<p class="text-slate-300 text-[12px] font-wynncraft leading-relaxed text-left" innerHTML={formatWynnText(hoveredNode().desc)} />
								</Show>
							</div>
						</Show>
					</div>
				</div>

				{/* MIDDLE COLUMN */}
				<div class="col-span-12 lg:col-span-4 flex flex-col gap-4 min-h-0">
					<div class="wb-panel flex flex-col shrink-0">
						<div class="border-b border-[#2e3033] py-2 text-center font-wynncraft text-[14px] font-bold text-white bg-[#1a1c1d] tracking-wider">Survivability & Utility</div>
						<div class="p-5 font-wynncraft text-[15px] flex flex-col gap-2">
							<div class="flex justify-between">
								<span class="text-[#ff5555]">Total HP:</span> <span class="font-bold text-white">{ehpData().hp.toLocaleString()}</span>
							</div>
							<div class="flex justify-between">
								<span class="text-[#55ffff]">Effective HP:</span> <span class="font-bold text-white">{ehpData().ehp.toLocaleString()}</span>
							</div>
							<div class="h-[1px] bg-[#2e3033] my-0.5"></div>
							<div class="flex justify-between">
								<span class="text-[#ff5555]">HP Regen:</span> <span class="font-bold text-white">{ehpData().hpr.toLocaleString()}</span>
							</div>
							<div class="flex justify-between">
								<span class="text-[#55ffff]">Effective HP Regen:</span> <span class="font-bold text-white">{ehpData().ehpr.toLocaleString()}</span>
							</div>
							<div class="flex justify-between">
								<span class="text-[#ff5555]">Life Steal:</span> <span class="font-bold text-white">{ehpData().ls.toLocaleString()}/3s</span>
							</div>
							<div class="flex justify-between">
								<span class="text-[#55ffff]">Mana Steal:</span> <span class="font-bold text-white">{ehpData().ms.toLocaleString()}/3s</span>
							</div>
							<div class="flex justify-between">
								<span class="text-[#55ffff]">Mana Regen:</span> <span class="font-bold text-white">{aggregatedData().totals["manaRegen"] || 0}/5s</span>
							</div>
							<div class="h-[1px] bg-[#2e3033] my-0.5"></div>
							<div class="flex justify-between text-sm">
								<span class="text-slate-400">Walk Speed:</span> <span class="font-bold text-white">{aggregatedData().totals["walkSpeed"] || 0}%</span>
							</div>
							<div class="flex justify-between text-sm">
								<span class="text-slate-400">Sprint:</span> <span class="font-bold text-white">{aggregatedData().totals["sprint"] || 0}%</span>
							</div>
							<div class="h-[1px] bg-[#2e3033] my-0.5 mt-1"></div>
							<span class="text-slate-500 text-center text-[10px] uppercase tracking-widest font-sans font-bold my-1">Elemental Defenses</span>
							<div class="flex items-center justify-between text-[14px] font-bold px-2">
								<span class="flex flex-col items-center gap-1.5">
									<img src="/wynncraft/Items/Element/earth.png" class="w-[18px] h-[18px] object-contain" style={{ "image-rendering": "pixelated" }} />{" "}
									<span class="text-[#55ff55] font-wynncraft text-[15px]">{ehpData().elements.e}</span>
								</span>
								<span class="flex flex-col items-center gap-1.5">
									<img src="/wynncraft/Items/Element/thunder.png" class="w-[18px] h-[18px] object-contain" style={{ "image-rendering": "pixelated" }} />{" "}
									<span class="text-[#ffff55] font-wynncraft text-[15px]">{ehpData().elements.t}</span>
								</span>
								<span class="flex flex-col items-center gap-1.5">
									<img src="/wynncraft/Items/Element/water.png" class="w-[18px] h-[18px] object-contain" style={{ "image-rendering": "pixelated" }} />{" "}
									<span class="text-[#55ffff] font-wynncraft text-[15px]">{ehpData().elements.w}</span>
								</span>
								<span class="flex flex-col items-center gap-1.5">
									<img src="/wynncraft/Items/Element/fire.png" class="w-[18px] h-[18px] object-contain" style={{ "image-rendering": "pixelated" }} />{" "}
									<span class="text-[#ff5555] font-wynncraft text-[15px]">{ehpData().elements.f}</span>
								</span>
								<span class="flex flex-col items-center gap-1.5">
									<img src="/wynncraft/Items/Element/air.png" class="w-[18px] h-[18px] object-contain" style={{ "image-rendering": "pixelated" }} />{" "}
									<span class="text-[#ffffff] font-wynncraft text-[15px]">{ehpData().elements.a}</span>
								</span>
							</div>
						</div>
					</div>

					{/* SET BONUSES PANEL (below Damage & Stats in the right column) */}

					{/* Identifications */}
					<Show when={Object.keys(aggregatedData().totals).length > 0 || aggregatedData().majorIds.length > 0}>
						<div class="wb-panel flex flex-col flex-1 min-h-[300px] max-h-[850px]">
							<div class="border-b border-[#2e3033] py-2 text-center font-wynncraft text-[14px] font-bold text-white bg-[#1a1c1d] shrink-0 tracking-wider">Identifications</div>
							<div class="p-5 font-wynncraft text-[13px] flex flex-col overflow-y-auto wynn-scrollbar">
								<div class="flex flex-col gap-1.5">
									<For each={Object.entries(aggregatedData().totals).sort((a, b) => formatIdName(a[0]).localeCompare(formatIdName(b[0])))}>
										{([key, val]) => {
											if (val === 0) return null;
											if (
												key.includes("damMult") ||
												key.includes("healMult") ||
												key.includes("ConvBase") ||
												key.includes("AddMin") ||
												key.includes("AddMax") ||
												key.includes("spPct") ||
												key.startsWith("activate") ||
												key.includes("DamageBonus") ||
												key.includes("CostRaw") ||
												key.includes("CostPct")
											)
												return null;
											if (key.includes("rawE") || key.includes("rawT") || key.includes("rawW") || key.includes("rawF") || key.includes("rawA")) {
												if (key.includes("Defense") && key.length === 11) return null;
												if (key.includes("Defence") && key.length === 11) return null;
											}
											const isPos = val > 0;
											const suffix = getStatSuffix(key);
											return (
												<div class="flex justify-between border-b border-[#222] pb-1.5">
													<span class="text-slate-400">{formatIdName(key)}</span>
													<span class={`font-bold ${isPos ? "text-[#55ff55]" : "text-[#ff5555]"}`}>
														{isPos ? "+" : ""}
														{val}
														{suffix}
													</span>
												</div>
											);
										}}
									</For>
								</div>
							</div>
						</div>
					</Show>
				</div>

				{/* RIGHT COLUMN */}
				<div class="col-span-12 lg:col-span-3 flex flex-col gap-4 font-sans min-h-0">
					<div class="wb-panel flex flex-col min-h-[300px]">
						<div class="border-b border-[#2e3033] py-2 text-center font-wynncraft text-[14px] font-bold text-white bg-[#1a1c1d] tracking-wider">Damage & Stats</div>
						<div class="p-5 font-wynncraft text-[15px] flex flex-col gap-3 h-full">
							<Show
								when={globalState.activeBuild.weapon && damageData()}
								fallback={<div class="h-full flex items-center justify-center text-slate-500 font-sans font-bold text-sm">Equip a weapon to view damage</div>}
							>
								<div class="flex justify-between items-center">
									<span class="text-slate-300 text-[14px]">{damageData()!.melee.name}</span>
								</div>
								<div class="flex justify-between">
									<span class="text-slate-400">Average DPS:</span> <span class="font-bold text-[#55ff55]">{damageData()!.melee.total.toLocaleString()}</span>
								</div>
								<div class="flex justify-between">
									<span class="text-slate-400">Non-Crit Average:</span> <span class="font-bold text-[#ffffff]">{damageData()!.melee.normal.toLocaleString()}</span>
								</div>
								<div class="flex justify-between">
									<span class="text-slate-400">Crit Average:</span> <span class="font-bold text-[#ffff55]">{damageData()!.melee.crit.toLocaleString()}</span>
								</div>
								<Show when={damageData()!.spells.length > 0}>
									<div class="h-[1px] bg-[#2e3033] my-2"></div>
									<span class="text-slate-500 text-center text-[10px] uppercase tracking-widest font-sans font-bold mb-1">SPELL DAMAGE</span>
									<For each={damageData()!.spells}>
										{(spell) => (
											<div class="flex flex-col gap-0.5 mt-2">
												<div class="flex justify-between items-center">
													<span class="text-slate-300 text-[14px]">
														{spell.name}{" "}
														<span class="text-cyan-500 text-[11px] ml-1 font-wynncraft">
															[{spell.cost} <span class="font-ascii">✺</span>]
														</span>
													</span>
												</div>
												<div class="flex justify-end items-center">
													<span class="font-bold text-[#55ffff] text-[15px]">
														{spell.normal.toLocaleString()} <span class="text-slate-500 text-[12px] ml-1">({spell.crit.toLocaleString()} crit)</span>
													</span>
												</div>
											</div>
										)}
									</For>
								</Show>
								<div class="mt-auto border-t border-[#2e3033] pt-4 flex flex-col gap-2">
									<div class="flex justify-between text-sm">
										<span class="text-slate-400">Attack Speed:</span> <span class="font-bold text-white">{damageData()!.attackSpeed.replace("_", " ")}</span>
									</div>
									<div class="flex justify-between text-sm">
										<span class="text-slate-400">Main Atk %:</span> <span class="font-bold text-[#55ff55]">{aggregatedData().totals["mainAttackDamage"] || 0}%</span>
									</div>
									<div class="flex justify-between text-sm">
										<span class="text-slate-400">Spell %:</span> <span class="font-bold text-[#55ffff]">{aggregatedData().totals["spellDamage"] || 0}%</span>
									</div>
								</div>
							</Show>
						</div>
					</div>

					{/* SET BONUSES PANEL */}
					<Show when={activeSets().length > 0}>
						<div class="wb-panel flex flex-col shrink-0">
							<div class="border-b border-[#2e3033] py-2 text-center font-wynncraft text-[14px] font-bold text-white bg-[#1a1c1d] tracking-wider">Set Bonuses</div>
							<div class="p-4 flex flex-col gap-3">
								<For each={activeSets()}>
									{(set) => (
										<div class="bg-[#111] border border-[#2e3033] rounded-lg p-3">
											<div class="flex items-center justify-between mb-2">
												<span class="font-wynncraft font-bold text-[#55ff55] text-[14px]">{set.name}</span>
												<span class="text-xs font-sans font-bold text-slate-400">
													{set.count}/{set.max} items
												</span>
											</div>
											<Show when={Object.keys(set.bonus).length > 0}>
												<div class="flex flex-col gap-1">
													<For each={Object.entries(set.bonus)}>
														{([key, val]: [string, any]) => {
															const label = SET_ID_MAP[key] || formatIdName(key);
															const numVal = Number(val);
															if (numVal === 0) return null;
															const isPos = numVal > 0;
															return (
																<div class="flex justify-between text-[12px] font-wynncraft">
																	<span class="text-slate-400">{label}</span>
																	<span class={`font-bold ${isPos ? "text-[#55ff55]" : "text-[#ff5555]"}`}>
																		{isPos ? "+" : ""}
																		{numVal}
																		{getStatSuffix(key)}
																	</span>
																</div>
															);
														}}
													</For>
												</div>
											</Show>
										</div>
									)}
								</For>
							</div>
						</div>
					</Show>
				</div>
			</div>

			{/* EQUIPPED GEAR CARDS - FULL WIDTH BOTTOM SECTION (3-4 cards per row) */}
			<Show when={activeItems().length > 0}>
				<div class="max-w-[1440px] mx-auto mt-6 pb-4">
					<div class="wb-panel flex flex-col">
						<div class="border-b border-[#2e3033] py-2 text-center font-wynncraft text-[14px] font-bold text-white bg-[#1a1c1d] shrink-0 tracking-wider">Equipped Gear</div>
						<div class="p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4 gap-4 items-start">
							<For each={activeItems()}>
								{(item) => (
									<div class="w-full flex justify-center">
										<WynncraftCard item={item} />
									</div>
								)}
							</For>
						</div>
					</div>
				</div>
			</Show>
		</div>
	);
}
