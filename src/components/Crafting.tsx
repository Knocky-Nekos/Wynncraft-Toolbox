// src/components/Crafting.tsx
import { createSignal, createMemo, createEffect, Show, For } from "solid-js";
import { unwrap } from "solid-js/store";
import { Search, X, Save, RotateCcw, Download, Upload } from "lucide-solid";
import { globalState } from "../store/itemStore";
import WynncraftCard from "./WynncraftCard";
import { encodeCraftUrl, decodeCraftUrl, decodeWynnbuilderUrl, decodeToolboxUrl } from "../engine/wynnbuilderEncoding";

const CRAFTING_TYPES = ["Helmet", "Chestplate", "Leggings", "Boots", "Ring", "Bracelet", "Necklace", "Spear", "Dagger", "Bow", "Wand", "Relik", "Potion", "Scroll", "Food"];

// Fallback only
const CRAFTING_SKILLS: Record<string, string[]> = {
	helmet: ["tailoring"],
	chestplate: ["tailoring"],
	leggings: ["tailoring"],
	boots: ["tailoring"],
	ring: ["jeweling"],
	bracelet: ["jeweling"],
	necklace: ["jeweling"],
	spear: ["weaponsmithing"],
	dagger: ["weaponsmithing"],
	bow: ["woodworking"],
	wand: ["woodworking"],
	relik: ["woodworking"],
	potion: ["alchemism"],
	scroll: ["scribing"],
	food: ["cooking"],
};

// WynnBuilder-accurate tier multipliers
const TIER_MULT = [0, 1, 1.25, 1.4];

// Attacks per second, used for the Base DPS range
const APS: Record<string, number> = { SLOW: 1.5, NORMAL: 2.05, FAST: 2.5 };

// ================= POWDER DATA (mirrors wynnbuilder load_ing.js / powders.js) =================
// (durability penalty, requirement bonus) per powder tier I..VII - from wynnbuilder powder_ing_info
const POWDER_ING_INFO: [number, number][] = [
	[-35, 0],
	[-52.5, 0],
	[-70, 10],
	[-91, 20],
	[-112, 28],
	[-133, 36],
	[-154, 44],
];

// Armor/accessory elemental defense bonuses per powder tier I..VII
const POWDER_DEF_PLUS = [4, 7, 11, 16, 22, 29, 37];
const POWDER_DEF_MINUS = [1, 2, 4, 5, 7, 10, 12];

// Element order used by wynnbuilder (skp_elements / skp_order)
const POWDER_ELEMENTS = ["Earth", "Thunder", "Water", "Fire", "Air"];
const POWDER_ELEMENTS_LC = ["earth", "thunder", "water", "fire", "air"];

// Which requirement each element's powder adds (Earth->str, Thunder->dex, Water->int, Fire->def, Air->agi)
const POWDER_REQ_KEYS = ["strengthRequirement", "dexterityRequirement", "intelligenceRequirement", "defenceRequirement", "agilityRequirement"];

const POWDER_ROMAN = ["I", "II", "III", "IV", "V", "VI", "VII"];

// IMPORTANT: your whole app (WynncraftCard included) stores durabilityModifier in
// milli-units (x1000) - the card divides by 1000 for display. Powders must match.
function makePowderItems(): any[] {
	const items: any[] = [];
	for (let e = 0; e < 5; e++) {
		for (let t = 0; t < 7; t++) {
			const info = POWDER_ING_INFO[t];
			const itemOnlyIDs: any = { durabilityModifier: info[0] * 1000 };
			itemOnlyIDs[POWDER_REQ_KEYS[e]] = info[1];
			items.push({
				displayName: `${POWDER_ELEMENTS[e]} ${POWDER_ROMAN[t]} Powder`,
				name: `${POWDER_ELEMENTS[e]} ${POWDER_ROMAN[t]} Powder`,
				type: "material",
				tier: "Normal",
				isPowder: true,
				element: POWDER_ELEMENTS[e],
				tierLevel: t + 1,
				requirements: { level: 0 },
				identifications: {},
				itemOnlyIDs,
				consumableIDs: { dura: 0, charges: 0 },
			});
		}
	}
	return items;
}

// Reads an ingredient's durability in REAL points, tolerating both
// milli (x1000, Wynncraft API convention) and raw values.
function ingredientDurability(ing: any): number {
	const v = ing?.itemOnlyIDs?.durabilityModifier || 0;
	return Math.abs(v) >= 1000 ? v / 1000 : v;
}

// Gathering levels
const MATERIAL_LEVELS: [string, number][] = [
	["redwood", 115],
	["cinnabar", 115],
	["heather", 115],
	["mahseer", 115],
	["maple", 110],
	["titanium", 110],
	["jute", 110],
	["sturgeon", 110],
	["dernic", 105],
	["sky", 100],
	["hemp", 100],
	["starfish", 100],
	["voidstone", 100],
	["avo", 90],
	["sorghum", 90],
	["molten", 90],
	["pine", 80],
	["rice", 80],
	["bass", 80],
	["diamond", 80],
	["light", 70],
	["decay", 70],
	["gylia", 70],
	["kanderstone", 70],
	["dark", 60],
	["millet", 60],
	["koi", 60],
	["cobalt", 60],
	["jungle", 50],
	["rye", 50],
	["piranha", 50],
	["silver", 50],
	["spruce", 40],
	["hops", 40],
	["icefish", 40],
	["iron", 40],
	["acacia", 30],
	["malt", 30],
	["carp", 30],
	["sandstone", 30],
	["willow", 20],
	["oat", 20],
	["salmon", 20],
	["gold", 20],
	["birch", 10],
	["barley", 10],
	["trout", 10],
	["granite", 10],
	["oak", 1],
	["wheat", 1],
	["gudgeon", 1],
	["copper", 1],
];

const getMaterialLevel = (name: string): number | null => {
	const lower = name.toLowerCase();
	for (const [kw, lvl] of MATERIAL_LEVELS) {
		if (lower.includes(kw)) return lvl;
	}
	return null;
};

const PixelFontStyles = () => (
	<style>
		{`
.font-ascii { font-family: 'WynncraftFont', 'Courier New', monospace; }
.wynn-scrollbar::-webkit-scrollbar { width: 6px; }
.wynn-scrollbar::-webkit-scrollbar-track { background: #16181a; border-radius: 4px; }
.wynn-scrollbar::-webkit-scrollbar-thumb { background: #3a3a3a; border-radius: 4px; }
.wb-bg { background-color: transparent; color: #dcdcdc; }
.wb-panel { background-color: #181a1b; border: 1px solid #2e3033; border-radius: 4px; }
.wb-btn { background-color: #1a1c1d; border: 1px solid #444; color: #fff; border-radius: 4px; cursor: pointer; transition: 0.1s; }
.wb-btn:hover { background-color: #2a2a2a; border-color: #666; }
.wb-btn.active { background-color: #2a2a2a; border-color: #55ff55; color: #55ff55; }
.wb-input { background-color: #111; border: 1px solid #444; color: #fff; outline: none; border-radius: 2px; }
.wb-equip-slot { background-color: #1a1c1d; border: 1px solid #2e3033; border-radius: 4px; display: flex; align-items: center; padding: 6px 8px; gap: 10px; cursor: pointer; height: 50px; transition: border-color 0.1s; }
.wb-equip-slot:hover { border-color: #555; }
`}
	</style>
);

const getRecipeIcon = (type: string) => {
	const t = type.toLowerCase();
	if (["potion", "scroll", "food"].includes(t)) return `/wynncraft/Items/Materials/${t}.png`;
	if (["spear", "dagger", "bow", "wand", "relik"].includes(t)) return `/wynncraft/Items/Weapons/${t}.png`;
	if (["helmet", "chestplate", "leggings", "boots"].includes(t)) return `/wynncraft/Items/Armours/${t}.png`;
	if (["ring", "bracelet", "necklace"].includes(t)) return `/wynncraft/Items/Accessories/${t}.png`;
	return "/wynncraft/Items/Frame/square.png";
};

export default function Crafting(props: { primaryColor: string; currentPlayer: any; saveProfile: (updates: any) => Promise<void> }) {
	const [recipeType, setRecipeType] = createSignal("Spear");
	const [recipeLevel, setRecipeLevel] = createSignal("");
	const [attackSpeed, setAttackSpeed] = createSignal("NORMAL");
	const [mat1Tier, setMat1Tier] = createSignal(1);
	const [mat2Tier, setMat2Tier] = createSignal(1);
	const [customItemName, setCustomItemName] = createSignal("");
	const [ingredients, setIngredients] = createSignal<(any | null)[]>([null, null, null, null, null, null], { equals: false });
	const [activeSlot, setActiveSlot] = createSignal<number | null>(null);
	const [modalSearch, setModalSearch] = createSignal("");
	const [isSaveModalOpen, setIsSaveModalOpen] = createSignal(false);
	const [newBuildFolder, setNewBuildFolder] = createSignal("");
	const [isImportOpen, setIsImportOpen] = createSignal(false);
	const [importText, setImportText] = createSignal("");

	const powderItems = createMemo(() => makePowderItems());

	const availableRecipes = createMemo(() => {
		if (!globalState.isLoaded) return [];
		const t = recipeType().toLowerCase();
		const arr: any[] = [];
		Object.values(globalState.recipes).forEach((r: any) => {
			if (r.type && r.type.toLowerCase() === t) arr.push(r);
		});
		return arr.sort((a, b) => (a.level?.minimum || 0) - (b.level?.minimum || 0));
	});

	const selectedRecipe = createMemo(() => {
		const recipes = availableRecipes();
		if (recipes.length === 0) return null;
		let r = recipes.find((x) => `${x.level?.minimum}-${x.level?.maximum}` === recipeLevel());
		return r || recipes[recipes.length - 1];
	});

	createEffect(() => {
		const r = selectedRecipe();
		if (r) {
			const expectedLevel = `${r.level?.minimum}-${r.level?.maximum}`;
			if (expectedLevel !== recipeLevel()) setRecipeLevel(expectedLevel);
		}
	});

	// WynnBuilder: matmult = weighted average of tier multipliers by recipe material amounts
	const matMult = createMemo(() => {
		const recipe = selectedRecipe();
		const mats = recipe?.materials || [];
		const a1 = Number(mats[0]?.amount) || 1;
		const a2 = Number(mats[1]?.amount) || 1;
		return (TIER_MULT[mat1Tier()] * a1 + TIER_MULT[mat2Tier()] * a2) / (a1 + a2);
	});

	// The materials the selected recipe needs (index 0 = Mat 1, index 1 = Mat 2)
	const recipeMaterials = createMemo(() => {
		const recipe = selectedRecipe();
		if (!recipe) return [];
		return (recipe.materials || []).map((m: any) => {
			const raw = String(m.item || "");
			const clean = raw.replace(/^refined\s+/i, "").trim();
			const lvl = getMaterialLevel(clean) ?? (recipe.level?.minimum || 0);
			return { name: clean, level: lvl, amount: m.amount || 0 };
		});
	});

	// Position-effectiveness grid
	const effectiveness = createMemo(() => {
		const eff = [100, 100, 100, 100, 100, 100];
		const ings = ingredients();
		ings.forEach((ing, i) => {
			if (!ing || !ing.ingredientPositionModifiers) return;
			const mods = ing.ingredientPositionModifiers;
			const r = Math.floor(i / 2);
			const c = i % 2;
			const add = (idx: number, v: number) => {
				if (idx >= 0 && idx < 6) eff[idx] += v;
			};
			if (mods.left && c === 1) add(i - 1, mods.left);
			if (mods.right && c === 0) add(i + 1, mods.right);
			if (mods.above) for (let k = r - 1; k >= 0; k--) add(k * 2 + c, mods.above);
			if (mods.under) for (let k = r + 1; k < 3; k++) add(k * 2 + c, mods.under);
			if (mods.touching) {
				if (c === 1) add(i - 1, mods.touching);
				if (c === 0) add(i + 1, mods.touching);
				if (r > 0) add(i - 2, mods.touching);
				if (r < 2) add(i + 2, mods.touching);
			}
			if (mods.notTouching) {
				for (let j = 0; j < 6; j++) {
					if (i === j) continue;
					const r2 = Math.floor(j / 2);
					const c2 = j % 2;
					const isTouching = Math.abs(r - r2) + Math.abs(c - c2) === 1;
					if (!isTouching) add(j, mods.notTouching);
				}
			}
		});
		return eff;
	});

	const craftedItem = createMemo(() => {
		const recipe = selectedRecipe();
		if (!recipe) return null;
		const isConsumable = ["potion", "scroll", "food"].includes(recipeType().toLowerCase());
		const isWeapon = ["spear", "dagger", "bow", "wand", "relik"].includes(recipeType().toLowerCase());
		const ings = ingredients();
		const effs = effectiveness();
		const multi = matMult();
		const baseName = "Crafted " + recipe.type;
		const item: any = {
			name: customItemName().trim() || baseName,
			displayName: customItemName().trim() || baseName,
			type: isConsumable ? recipe.type.toLowerCase() : isWeapon ? "weapon" : "armour",
			subType: recipe.type.toLowerCase(),
			tier: "Crafted",
			rarity: "crafted",
			identifications: {},
			requirements: { level: recipe.level?.maximum || 1, strength: 0, dexterity: 0, intelligence: 0, defence: 0, agility: 0 },
			base: {},
		};
		const low = recipe.healthOrDamage?.minimum || 0;
		const high = recipe.healthOrDamage?.maximum || 0;

		// FIX: The Wynncraft API returns recipe durability in milli-units (x1000).
		// Normalize to real units before applying the tier multiplier.
		const rawDurMin = recipe.durability?.minimum || 0;
		const rawDurMax = recipe.durability?.maximum || 0;
		const normDurMin = Math.abs(rawDurMin) >= 10000 ? rawDurMin / 1000 : rawDurMin;
		const normDurMax = Math.abs(rawDurMax) >= 10000 ? rawDurMax / 1000 : rawDurMax;
		let durMin = Math.round(normDurMin * multi);
		let durMax = Math.round(normDurMax * multi);

		let durationMin = Math.round((recipe.duration?.minimum || 0) * multi);
		let durationMax = Math.round((recipe.duration?.maximum || 0) * multi);
		let charges = recipe.basicString ? 3 : 1;
		let powderSlots = 0;

		// Powder elemental defenses become BASE defenses (icon row on the card),
		// exactly like wynnbuilder / ingame crafted items.
		const baseDef: Record<string, number> = { earth: 0, thunder: 0, water: 0, fire: 0, air: 0 };

		ings.forEach((ing, i) => {
			if (!ing) return;
			const effMult = Number((effs[i] / 100).toFixed(2));

			if (ing.requirements?.level && ing.requirements.level > item.requirements.level) {
				item.requirements.level = ing.requirements.level;
			}

			if (isConsumable) {
				if (ing.consumableOnlyIDs) {
					durationMin += ing.consumableOnlyIDs.duration || 0;
					durationMax += ing.consumableOnlyIDs.duration || 0;
					charges += ing.consumableOnlyIDs.charges || 0;
				}
			} else {
				if (ing.itemOnlyIDs) {
					// Durability is NEVER affected by effectiveness (also for powders)
					const dura = ingredientDurability(ing);
					durMin += dura;
					durMax += dura;

					// Powder requirements are added RAW in wynnbuilder; normal ingredients scale with effectiveness
					const reqMult = ing.isPowder ? 1 : effMult;
					item.requirements.strength += Math.round((ing.itemOnlyIDs.strengthRequirement || 0) * reqMult + 1e-9);
					item.requirements.dexterity += Math.round((ing.itemOnlyIDs.dexterityRequirement || 0) * reqMult + 1e-9);
					item.requirements.intelligence += Math.round((ing.itemOnlyIDs.intelligenceRequirement || 0) * reqMult + 1e-9);
					item.requirements.defence += Math.round((ing.itemOnlyIDs.defenceRequirement || 0) * reqMult + 1e-9);
					item.requirements.agility += Math.round((ing.itemOnlyIDs.agilityRequirement || 0) * reqMult + 1e-9);
				}
			}

			// Powder elemental defenses on armor/accessories (wynnbuilder initCraftStats):
			// +defPlus to its own element, -defMinus to the countered element (index+4 mod 5), added raw.
			if (ing.isPowder && !isConsumable && !isWeapon) {
				const eIdx = POWDER_ELEMENTS_LC.indexOf(String(ing.element || "").toLowerCase());
				const tIdx = Math.min(Math.max((Number(ing.tierLevel) || 1) - 1, 0), 6);
				if (eIdx >= 0) {
					baseDef[POWDER_ELEMENTS_LC[eIdx]] += POWDER_DEF_PLUS[tIdx];
					baseDef[POWDER_ELEMENTS_LC[(eIdx + 4) % 5]] -= POWDER_DEF_MINUS[tIdx];
				}
			}

			if (ing.identifications) {
				Object.entries(ing.identifications).forEach(([k, v]: [string, any]) => {
					if (k === "powderSlots") {
						const num = typeof v === "object" ? v.max || v.raw || 0 : Number(v) || 0;
						powderSlots += Math.floor(num * effMult);
						return;
					}
					let min = 0,
						max = 0;
					if (typeof v === "object" && v !== null) {
						min = v.min !== undefined ? v.min : v.minimum || 0;
						max = v.max !== undefined ? v.max : v.maximum || 0;
					} else {
						min = Number(v) || 0;
						max = Number(v) || 0;
					}
					if (!item.identifications[k]) item.identifications[k] = { min: 0, max: 0 };
					const rolls = [Math.floor(min * effMult), Math.floor(max * effMult)].sort((a, b) => a - b);
					item.identifications[k].min += rolls[0];
					item.identifications[k].max += rolls[1];
				});
			}
		});

		Object.keys(item.identifications).forEach((k) => {
			const min = Math.floor(item.identifications[k].min);
			const max = Math.floor(item.identifications[k].max);
			if (min === 0 && max === 0) delete item.identifications[k];
			else {
				item.identifications[k].min = min;
				item.identifications[k].max = max;
			}
		});

		if (isConsumable) {
			item.consumableOnlyIDs = {
				duration: Math.max(1, durationMax),
				charges: Math.max(1, charges),
			};
		} else {
			// The card displays crafted durability as durabilityModifier / 1000 -> store milli-units
			item.itemOnlyIDs = {
				durabilityModifier: Math.max(0, Math.floor(durMax)) * 1000,
			};
			if (isWeapon) {
				let ratio = 2.05;
				if (attackSpeed() === "SLOW") ratio /= 1.5;
				else if (attackSpeed() === "NORMAL") ratio = 1;
				else if (attackSpeed() === "FAST") ratio /= 2.5;
				const nBaseLow = Math.floor(Math.floor(low * multi) * ratio);
				const nBaseHigh = Math.floor(Math.floor(high * multi) * ratio);
				const lowRoll = { min: Math.floor(nBaseLow * 0.9), max: Math.floor(nBaseLow * 1.1) };
				const highRoll = { min: Math.floor(nBaseHigh * 0.9), max: Math.floor(nBaseHigh * 1.1) };
				item.base.baseDamage = highRoll;
				item.base.baseDamageLow = lowRoll;
				item.base.baseAttackSpeed = attackSpeed();
				const aps = APS[attackSpeed()] || 2.05;
				const dpsLow = ((lowRoll.min + lowRoll.max) / 2) * aps;
				const dpsHigh = ((highRoll.min + highRoll.max) / 2) * aps;
				item.dpsRange = `${dpsLow.toFixed(3)}→${dpsHigh.toFixed(3)}`;
				item.averageDps = dpsHigh;
				item.base.baseEarthDamage = { min: 0, max: 0 };
				item.base.baseThunderDamage = { min: 0, max: 0 };
				item.base.baseWaterDamage = { min: 0, max: 0 };
				item.base.baseFireDamage = { min: 0, max: 0 };
				item.base.baseAirDamage = { min: 0, max: 0 };
			} else {
				item.base.baseHealth = Math.floor(high * multi);
				item.base.baseHealthLow = Math.floor(low * multi);
				// Base elemental defenses from powder ingredients (rendered as the icon row)
				item.base.baseEarthDefence = baseDef.earth;
				item.base.baseThunderDefence = baseDef.thunder;
				item.base.baseWaterDefence = baseDef.water;
				item.base.baseFireDefence = baseDef.fire;
				item.base.baseAirDefence = baseDef.air;
			}
		}

		if (powderSlots > 0) {
			item.powderSlots = Math.min(powderSlots, 3);
		}

		return item;
	});

	// Crafted Items!
	const existingFolders = createMemo(() => {
		const builds = props.currentPlayer?.builds || [];
		const folders = new Set<string>();
		builds.forEach((b: any) => {
			if (b.mainCategory === "Crafted Items") {
				if (b.folder && b.folder.trim() !== "") folders.add(b.folder.trim());
			}
		});
		return Array.from(folders).sort();
	});

	const handleSaveCrafted = async () => {
		const folder = newBuildFolder().trim();
		const crafted = craftedItem();
		if (!crafted) return;
		const buildId = "craft_" + Date.now();
		const buildData = {
			id: buildId,
			name: crafted.name || "Crafted Item",
			mainCategory: "Crafted Items",
			folder: folder,
			category: recipeType().toLowerCase(),
			build: crafted,
			ingredients: unwrap(ingredients()),
			createdAt: new Date().toISOString(),
		};
		const currentBuilds = props.currentPlayer?.builds || [];
		await props.saveProfile({ builds: [...currentBuilds, buildData] });
		setIsSaveModalOpen(false);
	};

	// ============ CRAFT LINK EXPORT (wynnbuilder WynnCrafter link) ============
	const handleExportWb = () => {
		const crafted = craftedItem();
		if (!crafted) {
			alert("Nothing to export yet - pick a recipe and ingredients first.");
			return;
		}
		const names = ingredients().map((i) => (i ? i.displayName || i.name || null : null));
		try {
			const url = encodeCraftUrl(names, (globalState as any).wb_ingreds, (globalState as any).wb_recipes, [mat1Tier(), mat2Tier()], attackSpeed(), selectedRecipe());
			navigator.clipboard.writeText(url);
			alert("Crafting URL copied to clipboard!");
		} catch (e: any) {
			alert("Export failed: " + (e?.message || "Unknown error"));
		}
	};

	// ============ IMPORT (crafting link -> crafting tab) ============
	const handleOpenImport = () => {
		setImportText("");
		setIsImportOpen(true);
	};

	const confirmImport = () => {
		const url = importText().trim();
		if (!url) return;
		try {
			// Legacy toolbox craft links still work
			if (url.startsWith("wynncrafttoolbox://")) {
				const legacy = decodeToolboxUrl(url);
				if (legacy && legacy.type === "craft" && legacy.data) {
					const d = legacy.data;
					if (d.recipeType) setRecipeType(d.recipeType);
					if (d.attackSpeed) setAttackSpeed(d.attackSpeed);
					if (d.mat1Tier) setMat1Tier(d.mat1Tier);
					if (d.mat2Tier) setMat2Tier(d.mat2Tier);
					if (d.customName !== undefined) setCustomItemName(d.customName);
					if (Array.isArray(d.ingredientNames)) {
						const allIngs: any[] = Object.values(unwrap(globalState.ingredients));
						const restored = d.ingredientNames.map((n: string | null) => (n ? allIngs.find((i) => (i.displayName || i.name) === n) || null : null));
						while (restored.length < 6) restored.push(null);
						setIngredients(restored.slice(0, 6));
					}
					setIsImportOpen(false);
					alert("Crafted item imported!");
					return;
				}
				alert("Invalid crafting link.");
				return;
			}

			// 1) Try a crafting link (crafter URL, CR- hash or raw craft hash)
			let c = decodeCraftUrl(url, (globalState as any).wb_ingreds, (globalState as any).wb_recipes);

			// 2) Fallback: full builder link that contains a crafted item
			if (!c) {
				const decoded = decodeWynnbuilderUrl(
					url,
					(globalState as any).wb_items,
					(globalState as any).wb_tomes,
					globalState.atree,
					globalState.aspects,
					(globalState as any).wb_ingreds,
					(globalState as any).wb_recipes,
				);
				if (!decoded) {
					alert("Invalid Wynnbuilder URL.");
					return;
				}
				c = decoded.crafted;
				if (!c) {
					alert("This Wynnbuilder link contains a gear build, not a crafted item. Use the Build Maker to import it.");
					return;
				}
			}

			const allIngs: any[] = Object.values(unwrap(globalState.ingredients));
			const restored = c.ingredientNames.map((n) => (n ? [...allIngs, ...powderItems()].find((i) => (i.displayName || i.name) === n) || null : null));
			while (restored.length < 6) restored.push(null);
			const rt = c.recipeType || (c.slot === "weapon" ? c.weaponType || "bow" : c.slot);
			setRecipeType(rt.charAt(0).toUpperCase() + rt.slice(1));
			setAttackSpeed(c.attackSpeed || "NORMAL");
			if (c.recipeLevel) setRecipeLevel(c.recipeLevel);
			if (c.matTiers) {
				setMat1Tier(c.matTiers[0] || 1);
				setMat2Tier(c.matTiers[1] || 1);
			}
			setIngredients(restored.slice(0, 6));
			setIsImportOpen(false);
			const missing = restored.filter((r) => !r).length;
			alert(missing > 0 ? `Crafted item imported, but ${missing} ingredient(s) could not be found in your database.` : "Crafted item imported!");
		} catch (e: any) {
			alert("Import failed: " + (e?.message || "Unknown error"));
		}
	};

	const modalItems = createMemo(() => {
		if (activeSlot() === null || !globalState.isLoaded) return [];
		const dbItems = Object.values(globalState.ingredients);
		const items = [...dbItems, ...powderItems()];
		const query = modalSearch().toLowerCase();
		const recipe = selectedRecipe();
		const reqSkills = recipe?.skill ? [String(recipe.skill).toLowerCase()] : (CRAFTING_SKILLS[recipeType().toLowerCase()] || []).map((s) => s.toLowerCase());
		const maxLvl = recipe ? recipe.level?.maximum || 130 : 130;
		return items
			.filter((item: any) => {
				const itemName = String(item.displayName || item.name || item.internalName || "").toLowerCase();
				if (query && !itemName.includes(query)) return false;
				const itemLvl = item.requirements?.level || item.level || 0;
				if (!item.isPowder && itemLvl > maxLvl) return false;
				const itemSkills: string[] = Array.isArray(item.requirements?.skills) ? item.requirements.skills : Array.isArray(item.skills) ? item.skills : [];
				if (reqSkills.length > 0 && !item.isPowder) {
					const hasSkill = itemSkills.some((s: string) => reqSkills.includes(s.toLowerCase()));
					if (!hasSkill && itemSkills.length > 0) return false;
				}
				return true;
			})
			.sort((a: any, b: any) => (b.requirements?.level || b.level || 0) - (a.requirements?.level || a.level || 0))
			.slice(0, 50);
	});

	return (
		<div class="h-full w-full wb-bg animate-fade-in p-4 md:p-6 overflow-y-auto wynn-scrollbar relative font-sans">
			<PixelFontStyles />

			{/* SAVE MODAL */}
			<Show when={isSaveModalOpen()}>
				<div class="fixed inset-0 z-[200] flex items-center justify-center bg-black/60 backdrop-blur-sm" onClick={() => setIsSaveModalOpen(false)}>
					<div class="bg-[#181a1b] border border-[#2e3033] rounded-xl p-6 shadow-2xl flex flex-col gap-4 font-sans w-full max-w-sm" onClick={(e) => e.stopPropagation()}>
						<div class="flex justify-between items-center mb-2">
							<h3 class="text-white font-bold tracking-widest uppercase mb-2">Save Crafted Item</h3>
							<button onClick={() => setIsSaveModalOpen(false)} class="text-slate-400 hover:text-white">
								<X size={18} />
							</button>
						</div>
						<div class="flex flex-col gap-1 mt-4">
							<label class="text-xs text-slate-400 font-semibold uppercase tracking-wider mb-1">Save to Folder</label>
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
								class="w-full bg-[#111] border border-[#444] text-white rounded py-2 px-3 text-sm focus:outline-none focus:border-slate-400"
							/>
						</div>
						<div class="flex justify-end gap-2 mt-4 pt-4 border-t border-[#333]">
							<button class="px-4 py-2 text-xs font-bold bg-[#222] border border-[#444] rounded hover:bg-[#333] text-white transition-colors" onClick={() => setIsSaveModalOpen(false)}>
								Cancel
							</button>
							<button
								class="px-4 py-2 text-xs font-bold rounded bg-emerald-600/20 text-emerald-400 border border-emerald-500/50 hover:bg-emerald-600/40 transition-colors"
								onClick={handleSaveCrafted}
							>
								Save to Profile
							</button>
						</div>
					</div>
				</div>
			</Show>

			{/* IMPORT MODAL */}
			<Show when={isImportOpen()}>
				<div class="fixed inset-0 z-[200] flex items-center justify-center bg-black/60 backdrop-blur-sm" onClick={() => setIsImportOpen(false)}>
					<div class="bg-[#181a1b] border border-[#2e3033] rounded-lg p-6 shadow-2xl flex flex-col gap-4 w-full max-w-lg mx-4" onClick={(e) => e.stopPropagation()}>
						<div class="flex justify-between items-center mb-2">
							<h3 class="text-white font-bold tracking-widest uppercase">Import Crafted Item</h3>
							<button onClick={() => setIsImportOpen(false)} class="text-slate-400 hover:text-white">
								<X size={18} />
							</button>
						</div>
						<p class="text-xs text-slate-400 font-sans">Paste a Wynnbuilder crafting link.</p>
						<input
							type="text"
							placeholder="https://wynnbuilder.github.io/crafter/#..."
							value={importText()}
							onInput={(e) => setImportText(e.currentTarget.value)}
							class="w-full bg-[#111] border border-[#444] text-white rounded py-2 px-3 text-sm font-sans outline-none focus:border-slate-400"
							autofocus
						/>
						<div class="flex justify-end gap-2 mt-2 pt-4 border-t border-[#333]">
							<button class="px-4 py-2 text-xs font-bold bg-[#222] border border-[#444] rounded hover:bg-[#333] text-white transition-colors" onClick={() => setIsImportOpen(false)}>
								Cancel
							</button>
							<button
								class="px-4 py-2 text-xs font-bold rounded bg-indigo-600/20 text-indigo-400 border border-indigo-500/50 hover:bg-indigo-600/40 transition-colors"
								onClick={confirmImport}
							>
								Import
							</button>
						</div>
					</div>
				</div>
			</Show>

			{/* INGREDIENT MODAL */}
			<Show when={activeSlot() !== null}>
				<div class="fixed inset-y-0 right-0 left-0 md:left-64 z-[100] flex items-center justify-center p-4 sm:p-8 animate-fade-in">
					<div class="absolute inset-0 bg-black/80 backdrop-blur-sm" onClick={() => setActiveSlot(null)} />
					<div class="relative bg-[#181a1b] border border-[#2e3033] rounded-md w-full max-w-6xl max-h-full flex flex-col shadow-2xl overflow-hidden font-ascii">
						<div class="p-3 border-b border-[#2e3033] bg-[#1a1c1d]">
							<div class="relative max-w-xl mx-auto flex items-center">
								<Search size={16} class="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
								<input
									type="text"
									placeholder="Search for ingredient or powder..."
									value={modalSearch()}
									onInput={(e) => setModalSearch(e.currentTarget.value)}
									class="w-full bg-[#111] border border-[#444] text-white rounded py-2 pl-9 pr-8 text-sm font-bold outline-none placeholder-slate-600 focus:border-slate-300"
									autofocus
								/>
							</div>
						</div>
						<div class="flex-1 overflow-y-auto p-4 bg-[#0f1115] wynn-scrollbar">
							<Show
								when={modalItems().length > 0}
								fallback={<div class="h-full w-full flex items-center justify-center text-slate-600 font-bold tracking-widest uppercase">No ingredients found.</div>}
							>
								<div class="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-4">
									<For each={modalItems()}>
										{(item) => (
											<div
												class="cursor-pointer hover:scale-[1.02] transition-transform"
												onClick={() => {
													const newArr = [...ingredients()];
													newArr[activeSlot()!] = item;
													setIngredients(newArr);
													setActiveSlot(null);
													setModalSearch("");
												}}
											>
												<WynncraftCard item={item} isIngredient={true} />
											</div>
										)}
									</For>
								</div>
							</Show>
						</div>
					</div>
				</div>
			</Show>

			<div class="max-w-5xl mx-auto flex flex-col xl:flex-row gap-6 pb-20">
				{/* LEFT SIDE: CONTROLS & INGREDIENTS */}
				<div class="flex-1 flex flex-col gap-4">
					<div class="flex flex-col sm:flex-row gap-4">
						{/* Top Params */}
						<div class="wb-panel p-4 flex flex-col gap-3 w-full sm:w-auto">
							<div class="flex items-center justify-between gap-3 text-sm">
								<span class="text-slate-400 font-bold font-ascii">Name:</span>
								<input
									type="text"
									placeholder="Default Name"
									value={customItemName()}
									onInput={(e) => setCustomItemName(e.currentTarget.value)}
									class="wb-input flex-1 py-1 px-2 font-ascii text-xs"
								/>
							</div>
							<div class="flex gap-4">
								<div class="w-16 h-16 shrink-0 bg-[#111] border border-[#333] rounded flex items-center justify-center">
									<img
										src={getRecipeIcon(recipeType())}
										class="w-10 h-10 object-contain"
										style={{ "image-rendering": "pixelated" }}
										onError={(e) => (e.currentTarget.src = "/wynncraft/Items/Frame/square.png")}
									/>
								</div>
								<div class="flex flex-col gap-2 font-bold font-ascii flex-1 justify-center">
									<div class="flex items-center justify-between gap-3 text-sm">
										<span class="text-slate-400">Type:</span>
										<select
											class="wb-input flex-1 py-1 px-2 text-right"
											value={recipeType()}
											onChange={(e) => {
												const newType = e.currentTarget.value;
												setRecipeType(newType);
												setIngredients([null, null, null, null, null, null]);
												const arr = Object.values(globalState.recipes)
													.filter((r: any) => r.type?.toLowerCase() === newType.toLowerCase())
													.sort((a: any, b: any) => (a.level?.minimum || 0) - (b.level?.minimum || 0));
												if (arr.length > 0) {
													const highest = arr[arr.length - 1];
													setRecipeLevel(`${highest.level?.minimum}-${highest.level?.maximum}`);
												}
											}}
										>
											<For each={CRAFTING_TYPES}>
												{(t) => (
													<option value={t} selected={recipeType() === t}>
														{t}
													</option>
												)}
											</For>
										</select>
									</div>
									<div class="flex items-center justify-between gap-3 text-sm">
										<span class="text-slate-400">Lv:</span>
										<select
											class="wb-input flex-1 py-1 px-2 text-right"
											value={recipeLevel()}
											onChange={(e) => {
												const newLevelStr = e.currentTarget.value;
												setRecipeLevel(newLevelStr);
												const newRecipe = availableRecipes().find((x) => `${x.level?.minimum}-${x.level?.maximum}` === newLevelStr);
												const newMaxLvl = newRecipe?.level?.maximum || 130;
												setIngredients((prev) =>
													prev.map((ing) => {
														if (!ing) return null;
														const itemLvl = ing.requirements?.level || ing.level || 0;
														if (itemLvl > newMaxLvl) return null;
														return ing;
													}),
												);
											}}
										>
											<For each={availableRecipes()}>
												{(r) => (
													<option value={`${r.level?.minimum}-${r.level?.maximum}`} selected={recipeLevel() === `${r.level?.minimum}-${r.level?.maximum}`}>
														{r.level?.minimum}-{r.level?.maximum}
													</option>
												)}
											</For>
										</select>
									</div>
								</div>
							</div>
						</div>

						{/* Attack Speed Box */}
						<Show when={["spear", "dagger", "bow", "wand", "relik"].includes(recipeType().toLowerCase())}>
							<div class="wb-panel p-4 flex flex-col gap-2 w-full sm:w-auto flex-1">
								<span class="text-white font-bold font-ascii text-center text-sm">Attack Speed</span>
								<div class="flex items-center justify-center gap-2 mt-auto">
									<button class={`wb-btn px-3 py-1 font-ascii text-xs ${attackSpeed() === "SLOW" ? "active" : ""}`} onClick={() => setAttackSpeed("SLOW")}>
										Slow
									</button>
									<button class={`wb-btn px-3 py-1 font-ascii text-xs ${attackSpeed() === "NORMAL" ? "active" : ""}`} onClick={() => setAttackSpeed("NORMAL")}>
										Normal
									</button>
									<button class={`wb-btn px-3 py-1 font-ascii text-xs ${attackSpeed() === "FAST" ? "active" : ""}`} onClick={() => setAttackSpeed("FAST")}>
										Fast
									</button>
								</div>
							</div>
						</Show>
					</div>

					{/* REQUIRED MATERIALS (above the tier pickers) */}
					<Show when={recipeMaterials().length > 0}>
						<div class="wb-panel p-3 flex flex-col gap-2">
							<span class="text-white font-bold font-ascii text-sm">Required Materials:</span>
							<div class="flex flex-wrap gap-2">
								<For each={recipeMaterials()}>
									{(m, idx) => (
										<div class="flex items-center gap-2 bg-[#111] border border-[#333] rounded px-2.5 py-1.5">
											<span class="text-[10px] font-ascii font-black text-slate-500">MAT {idx() + 1}</span>
											<span class="text-slate-200 font-ascii text-xs font-bold">{m.name}</span>
											<span class="text-slate-500 font-ascii text-[10px] font-bold">Lv. {m.level}</span>
											<span class="font-ascii text-xs font-black" style={{ color: props.primaryColor }}>
												×{m.amount}
											</span>
										</div>
									)}
								</For>
							</div>
						</div>
					</Show>

					{/* Grid Wrapper */}
					<div class="grid grid-cols-1 md:grid-cols-2 gap-6 mt-2">
						{/* Column 1 (Mat 1) */}
						<div class="flex flex-col gap-3">
							<div class="flex items-center justify-between bg-[#181a1b] border border-[#2e3033] rounded px-4 py-2 font-ascii font-bold text-sm">
								<div class="flex flex-col min-w-0 mr-2">
									<span class="text-white">Mat 1 Tier:</span>
									<Show when={recipeMaterials()[0]}>
										<span class="text-[10px] text-slate-400 truncate">
											{recipeMaterials()[0].name} <span style={{ color: props.primaryColor }}>×{recipeMaterials()[0].amount}</span>
										</span>
									</Show>
								</div>
								<div class="flex gap-1">
									<button class={`wb-btn px-2 py-0.5 ${mat1Tier() === 1 ? "active" : ""}`} onClick={() => setMat1Tier(1)}>
										1★
									</button>
									<button class={`wb-btn px-2 py-0.5 ${mat1Tier() === 2 ? "active" : ""}`} onClick={() => setMat1Tier(2)}>
										2★
									</button>
									<button class={`wb-btn px-2 py-0.5 ${mat1Tier() === 3 ? "active" : ""}`} onClick={() => setMat1Tier(3)}>
										3★
									</button>
								</div>
							</div>
							<For each={[0, 2, 4]}>
								{(i) => (
									<div class="wb-equip-slot relative group" onClick={() => setActiveSlot(i)}>
										<div class="relative w-8 h-8 shrink-0 bg-[#111] border border-[#333] rounded flex items-center justify-center overflow-hidden">
											<img
												src={ingredients()[i] ? "/wynncraft/Items/Ingredient/ingredient.png" : "/wynncraft/Items/Frame/square.png"}
												class={`w-6 h-6 object-contain ${!ingredients()[i] ? "opacity-20" : ""}`}
												style={{ "image-rendering": "pixelated" }}
											/>
										</div>
										<div class="flex flex-col flex-1 justify-center min-w-0">
											<span class={`font-ascii text-sm font-bold truncate ${ingredients()[i] ? "text-white" : "text-slate-500"}`}>
												{ingredients()[i] ? ingredients()[i]!.displayName || ingredients()[i]!.name : `No Ingredient`}
											</span>
										</div>
										<span
											class={`font-ascii font-bold text-xs shrink-0 ${effectiveness()[i] < 100 ? "text-rose-400" : effectiveness()[i] > 100 ? "text-emerald-400" : "text-slate-500"}`}
										>
											{Math.round(effectiveness()[i])}%
										</span>
										{/* ALWAYS-VISIBLE tiny remove badge, pinned to the TOP-LEFT corner (over the icon, never over the text) */}
										<Show when={ingredients()[i]}>
											<button
												onClick={(e) => {
													e.stopPropagation();
													const n = [...ingredients()];
													n[i] = null;
													setIngredients(n);
												}}
												class="absolute top-[3px] left-[3px] z-10 p-[3px] rounded bg-[#1a1c1d]/95 border border-rose-500/50 text-rose-400 hover:bg-rose-500 hover:text-white hover:border-rose-500 transition-colors shadow-sm"
												title="Remove ingredient"
											>
												<X size={10} />
											</button>
										</Show>
									</div>
								)}
							</For>
						</div>

						{/* Column 2 (Mat 2) */}
						<div class="flex flex-col gap-3">
							<div class="flex items-center justify-between bg-[#181a1b] border border-[#2e3033] rounded px-4 py-2 font-ascii font-bold text-sm">
								<div class="flex flex-col min-w-0 mr-2">
									<span class="text-white">Mat 2 Tier:</span>
									<Show when={recipeMaterials()[1]}>
										<span class="text-[10px] text-slate-400 truncate">
											{recipeMaterials()[1].name} <span style={{ color: props.primaryColor }}>×{recipeMaterials()[1].amount}</span>
										</span>
									</Show>
								</div>
								<div class="flex gap-1">
									<button class={`wb-btn px-2 py-0.5 ${mat2Tier() === 1 ? "active" : ""}`} onClick={() => setMat2Tier(1)}>
										1★
									</button>
									<button class={`wb-btn px-2 py-0.5 ${mat2Tier() === 2 ? "active" : ""}`} onClick={() => setMat2Tier(2)}>
										2★
									</button>
									<button class={`wb-btn px-2 py-0.5 ${mat2Tier() === 3 ? "active" : ""}`} onClick={() => setMat2Tier(3)}>
										3★
									</button>
								</div>
							</div>
							<For each={[1, 3, 5]}>
								{(i) => (
									<div class="wb-equip-slot relative group" onClick={() => setActiveSlot(i)}>
										<div class="relative w-8 h-8 shrink-0 bg-[#111] border border-[#333] rounded flex items-center justify-center overflow-hidden">
											<img
												src={ingredients()[i] ? "/wynncraft/Items/Ingredient/ingredient.png" : "/wynncraft/Items/Frame/square.png"}
												class={`w-6 h-6 object-contain ${!ingredients()[i] ? "opacity-20" : ""}`}
												style={{ "image-rendering": "pixelated" }}
											/>
										</div>
										<div class="flex flex-col flex-1 justify-center min-w-0">
											<span class={`font-ascii text-sm font-bold truncate ${ingredients()[i] ? "text-white" : "text-slate-500"}`}>
												{ingredients()[i] ? ingredients()[i]!.displayName || ingredients()[i]!.name : `No Ingredient`}
											</span>
										</div>
										<span
											class={`font-ascii font-bold text-xs shrink-0 ${effectiveness()[i] < 100 ? "text-rose-400" : effectiveness()[i] > 100 ? "text-emerald-400" : "text-slate-500"}`}
										>
											{Math.round(effectiveness()[i])}%
										</span>
										{/* ALWAYS-VISIBLE tiny remove badge, pinned to the TOP-LEFT corner (over the icon, never over the text) */}
										<Show when={ingredients()[i]}>
											<button
												onClick={(e) => {
													e.stopPropagation();
													const n = [...ingredients()];
													n[i] = null;
													setIngredients(n);
												}}
												class="absolute top-[3px] left-[3px] z-10 p-[3px] rounded bg-[#1a1c1d]/95 border border-rose-500/50 text-rose-400 hover:bg-rose-500 hover:text-white hover:border-rose-500 transition-colors shadow-sm"
												title="Remove ingredient"
											>
												<X size={10} />
											</button>
										</Show>
									</div>
								)}
							</For>
						</div>
					</div>

					{/* Action Buttons */}
					<div class="wb-panel p-3 mt-4 flex items-center justify-between flex-wrap gap-2">
						<div class="flex gap-2">
							<button
								class="wb-btn px-6 py-2 font-ascii font-bold text-sm flex gap-2 items-center text-rose-400 border-rose-900/50 hover:bg-rose-500/10"
								onClick={() => {
									setIngredients([null, null, null, null, null, null]);
									setCustomItemName("");
								}}
							>
								<RotateCcw size={16} /> Reset
							</button>
							<button
								class="wb-btn px-6 py-2 font-ascii font-bold text-sm flex gap-2 items-center text-emerald-400 border-emerald-900/50 hover:bg-emerald-500/10"
								onClick={() => setIsSaveModalOpen(true)}
							>
								<Save size={16} /> Save Item to Profile
							</button>
						</div>
						<div class="flex gap-2">
							<button class="wb-btn px-4 py-2 font-ascii font-bold text-sm flex gap-2 items-center text-cyan-400 border-cyan-900/50 hover:bg-cyan-500/10" onClick={handleExportWb}>
								<Download size={16} /> Export URL
							</button>
							<button
								class="wb-btn px-4 py-2 font-ascii font-bold text-sm flex gap-2 items-center text-indigo-400 border-indigo-900/50 hover:bg-indigo-500/10"
								onClick={handleOpenImport}
							>
								<Upload size={16} /> Import URL
							</button>
						</div>
					</div>

					{/* USED INGREDIENTS PANEL (cards, catalogue-style) */}
					<Show when={ingredients().some((ing) => ing)}>
						<div class="wb-panel p-4 mt-2 flex flex-col gap-3">
							<h3 class="text-white font-bold font-ascii text-sm uppercase tracking-widest border-b border-[#2e3033] pb-2">Ingredients</h3>
							<div class="columns-1 md:columns-2 gap-6 space-y-6 w-full">
								<For each={ingredients().filter((ing) => ing)}>
									{(ing) => (
										<div class="w-full flex justify-center break-inside-avoid">
											<WynncraftCard item={ing} isIngredient={true} />
										</div>
									)}
								</For>
							</div>
						</div>
					</Show>
				</div>

				{/* RIGHT SIDE: CRAFTED CARD */}
				<div class="w-full xl:w-[400px] shrink-0 flex justify-center mt-6 xl:mt-0">
					<Show when={craftedItem()} fallback={<div class="text-slate-500 font-ascii">Select a recipe type to start crafting.</div>}>
						<WynncraftCard item={craftedItem()!} />
					</Show>
				</div>
			</div>
		</div>
	);
}
