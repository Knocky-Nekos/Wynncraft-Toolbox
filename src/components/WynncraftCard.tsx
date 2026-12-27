import { Show, For, createMemo } from 'solid-js';
import { globalState } from '../store/itemStore';
import { getStatSuffix } from './Catalogue';
import { idLabel, majorLabel, formatWynnHtml } from '../engine/wynnText';
import {
	ELEMENTS, readAttackSpeed, readDamage, readDamageLow, readHealth, readHealthLow,
	readDefence, readDurability, readPowderSlots, readLevel, readDps
} from '../engine/itemNormalize';
const ROMAN = ['I', 'II', 'III', 'IV', 'V'];
const LABEL_FIX: Record<string, string> = {
	gXp: 'Gathering XP Bonus',
	gXpBonus: 'Gathering XP Bonus',
	gatherXp: 'Gathering XP Bonus',
	gatherXpBonus: 'Gathering XP Bonus',
	gSpd: 'Gathering Speed',
	gSpeed: 'Gathering Speed',
	gatherSpeed: 'Gathering Speed'
};
// Percentage stats. Covers BOTH the Wynncraft API long keys AND the Wynnbuilder
// engine short keys (spd / sprintReg / hprPct / ...) so crafted items - whose
// identifications come from the engine - show the % suffix just like API items.
const PERCENT_KEYS = new Set([
	// long / API
	'spellDamage', 'mainAttackDamage', 'damage', 'elementalDamage',
	'earthDamage', 'thunderDamage', 'waterDamage', 'fireDamage', 'airDamage',
	'elementalSpellDamage', 'elementalMainAttackDamage',
	'elementalDefence', 'earthDefence', 'thunderDefence', 'waterDefence', 'fireDefence', 'airDefence',
	'earthDefense', 'thunderDefense', 'waterDefense', 'fireDefense', 'airDefense',
	'1stSpellCost', '2ndSpellCost', '3rdSpellCost', '4thSpellCost',
	'combatExperience', 'lootBonus', 'lootQuality', 'stealing',
	'walkSpeed', 'sprint', 'sprintRegen',
	'healthRegen', 'exploding', 'reflection', 'thorns', 'healingEfficiency',
	'weakenEnemy', 'slowEnemy',
	'gXp', 'gXpBonus', 'gatherXp', 'gatherXpBonus', 'gSpd', 'gSpeed', 'gatherSpeed',
	// short / engine
	'sdPct', 'mdPct', 'damPct', 'rDamPct', 'eDamPct', 'tDamPct', 'wDamPct', 'fDamPct', 'aDamPct',
	'rSdPct', 'rMdPct', 'rDefPct', 'eDefPct', 'tDefPct', 'wDefPct', 'fDefPct', 'aDefPct',
	'spPct1', 'spPct2', 'spPct3', 'spPct4',
	'xpb', 'lb', 'lq', 'eSteal', 'hprPct', 'expd', 'ref', 'healPct',
	'spd', 'sprintReg', 'jhPct'
]);
const statLabel = (key: string): string => LABEL_FIX[key] || idLabel(key);
const statSuffix = (key: string): string => PERCENT_KEYS.has(key) ? '%' : getStatSuffix(key);
const RARITY_THEMES: Record<string, { main: string; shadow: string; tag1: string; tag2: string; border: string; req: string; grad: string }> = {
	normal: { main: 'rgb(252, 252, 252)', shadow: 'rgb(68, 68, 68)', tag1: 'rgb(252, 252, 252)', tag2: 'rgb(252, 252, 252)', border: 'normal', req: 'unique', grad: 'rgba(252, 252, 252, 0.25)' },
	unique: { main: 'rgb(252, 252, 84)', shadow: 'rgb(68, 68, 19)', tag1: 'rgb(252, 252, 72)', tag2: 'rgb(255, 240, 179)', border: 'unique', req: 'unique', grad: 'rgba(252, 252, 84, 0.25)' },
	rare: { main: 'rgb(255, 85, 255)', shadow: 'rgb(68, 19, 68)', tag1: 'rgb(255, 85, 255)', tag2: 'rgb(255, 170, 255)', border: 'rare', req: 'rare', grad: 'rgba(255, 85, 255, 0.25)' },
	legendary: { main: 'rgb(13, 252, 252)', shadow: 'rgb(3, 68, 68)', tag1: 'rgb(13, 252, 252)', tag2: 'rgb(190, 246, 246)', border: 'legendary', req: 'legendary', grad: 'rgba(13, 252, 252, 0.25)' },
	fabled: { main: 'rgb(255, 92, 92)', shadow: 'rgb(68, 24, 24)', tag1: 'rgb(255, 92, 92)', tag2: 'rgb(255, 196, 196)', border: 'fabled', req: 'fabled', grad: 'rgba(255, 92, 92, 0.25)' },
	mythic: { main: 'rgb(170, 0, 170)', shadow: 'rgb(42, 0, 42)', tag1: 'rgb(170, 0, 170)', tag2: 'rgb(200, 80, 200)', border: 'mythic', req: 'mythic', grad: 'rgba(170, 0, 170, 0.4)' },
	set: { main: 'rgb(85, 255, 85)', shadow: 'rgb(19, 68, 19)', tag1: 'rgb(85, 255, 85)', tag2: 'rgb(170, 255, 170)', border: 'ingredient', req: 'unique', grad: 'rgba(85, 255, 85, 0.3)' },
	ingredient: { main: 'rgb(85, 255, 85)', shadow: 'rgb(19, 68, 19)', tag1: 'rgb(85, 255, 85)', tag2: 'rgb(170, 255, 170)', border: 'ingredient', req: 'unique', grad: 'rgba(85, 255, 85, 0.3)' },
	crafted: { main: 'rgb(0, 170, 170)', shadow: 'rgb(0, 42, 42)', tag1: 'rgb(0, 170, 170)', tag2: 'rgb(0, 210, 210)', border: 'legendary', req: 'legendary', grad: 'rgba(0, 170, 170, 0.25)' },
};
const INGREDIENT_STAR_COLORS: Record<number, string> = {
	0: 'rgb(170, 170, 170)', 1: 'rgb(255, 170, 0)', 2: 'rgb(170, 0, 170)', 3: 'rgb(0, 170, 170)'
};
const REVERSED_IDS = new Set([
	'1stSpellCost', '2ndSpellCost', '3rdSpellCost', '4thSpellCost',
	'raw1stSpellCost', 'raw2ndSpellCost', 'raw3rdSpellCost', 'raw4thSpellCost',
	'spPct1', 'spPct2', 'spPct3', 'spPct4', 'spRaw1', 'spRaw2', 'spRaw3', 'spRaw4',
	'sprintRegenCost', 'rawSprintRegenCost'
]);
const MAJOR_FIELDS = ['majorIds', 'majorIDs', 'majorId', 'majorID', 'majors', 'majorIdentifications'];
const setLookupMap = createMemo(() => {
	const map = new Map<string, string[]>();
	const setsDb = globalState.sets || {};
	for (const [sName, setDef] of Object.entries(setsDb)) {
		const items = (setDef as any).items || [];
		for (let i = 0; i < items.length; i++) {
			const itName = items[i];
			if (!map.has(itName)) map.set(itName, []);
			map.get(itName)!.push(sName);
		}
	}
	return map;
});
export const formatWynnText = (text: string) => formatWynnHtml(text);
const labelFor = (key: string): string => {
	const raw = statLabel(key);
	return statSuffix(key) === '%' ? raw.replace(/\s%$/, '') : raw;
};
const labelSize = (label: string, base = 16): number =>
	label.length > 30 ? base - 4 : label.length > 24 ? base - 3 : label.length > 18 ? base - 2 : base;
const getSpeedText = (speed: string) => {
	if (!speed) return { main: '', sub: '' };
	const s = String(speed).toUpperCase().replace(/_/g, '');
	if (s === 'SUPERSLOW') return { main: 'Super Slow', sub: '(0.51 hits/s)' };
	if (s === 'VERYSLOW') return { main: 'Very Slow', sub: '(0.83 hits/s)' };
	if (s === 'SLOW') return { main: 'Slow', sub: '(1.5 hits/s)' };
	if (s === 'NORMAL') return { main: 'Normal', sub: '(2.05 hits/s)' };
	if (s === 'FAST') return { main: 'Fast', sub: '(2.5 hits/s)' };
	if (s === 'VERYFAST') return { main: 'Very Fast', sub: '(3.1 hits/s)' };
	if (s === 'SUPERFAST') return { main: 'Super Fast', sub: '(4.3 hits/s)' };
	const formatted = String(speed).charAt(0).toUpperCase() + String(speed).slice(1);
	return { main: formatted, sub: '' };
};
const getDpsText = (item: any) => {
	const info = readDps(item);
	if (info) {
		if (info.range) return info.range;
		return String(Math.round(info.average));
	}
	const p = readDamage(item, 'neutral');
	if (p && (p.min !== 0 || p.max !== 0)) return p.min === p.max ? `${p.min}` : `${p.min}-${p.max}`;
	return '0';
};
const getTypeDetails = (item: any, isIngredient?: boolean) => {
	if (isIngredient) return { displayType: 'Ingredient', isWeapon: false, subType: 'ingredient', type: 'ingredient' };
	const rawSub = String(item.subType || '').toLowerCase();
	const rawType = String(item.type || '').toLowerCase();
	if (item.rarity === 'crafted' || item.tier === 'Crafted') {
		if (['potion', 'scroll', 'food'].includes(rawSub)) {
			return { displayType: rawSub.charAt(0).toUpperCase() + rawSub.slice(1), isWeapon: false, subType: rawSub, type: 'consumable' };
		}
	}
	let displayType = rawSub || rawType || 'Item';
	displayType = displayType.replace(/_/g, ' ');
	displayType = displayType.split(' ').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
	const isWeapon = rawType === 'weapon' || ['bow', 'spear', 'wand', 'dagger', 'relik'].includes(rawSub);
	return { displayType, isWeapon, subType: rawSub, type: rawType };
};
const getSpritePath = (subType: string, type: string, isIngredient?: boolean): string => {
	if (isIngredient) return '/wynncraft/Items/Ingredient/ingredient.png';
	const st = subType.toLowerCase();
	const t = type.toLowerCase();
	if (['potion', 'scroll', 'food'].includes(st)) return `/wynncraft/Items/Materials/${st}.png`;
	if (t === 'potion' || t === 'scroll' || t === 'food' || t === 'consumable') {
		if (['potion', 'scroll', 'food'].includes(st)) return `/wynncraft/Items/Materials/${st}.png`;
		return '/wynncraft/Items/Materials/potion.png';
	}
	if (['bow', 'spear', 'wand', 'dagger', 'relik'].includes(st)) return `/wynncraft/Items/Weapons/${st}.png`;
	if (['ring', 'necklace', 'bracelet'].includes(st)) return `/wynncraft/Items/Accessories/${st}.png`;
	if (['helmet', 'chestplate', 'leggings', 'boots'].includes(st)) return `/wynncraft/Items/Armours/${st}.png`;
	if (t === 'weapon') return `/wynncraft/Items/Weapons/${st || 'wand'}.png`;
	if (t === 'accessory') return `/wynncraft/Items/Accessories/${st || 'ring'}.png`;
	if (t === 'armour' || t === 'armor') return `/wynncraft/Items/Armours/${st || 'chestplate'}.png`;
	if (t === 'tool' || ['axe', 'pickaxe', 'rod', 'scythe'].includes(st)) return `/wynncraft/Items/Tools/${st || 'pickaxe'}.png`;
	if (t === 'tome' || st.includes('tome')) {
		if (st.includes('weapon')) return '/wynncraft/Filter/Tome Type/weaponTome.webp';
		if (st.includes('armor') || st.includes('armour')) return '/wynncraft/Filter/Tome Type/armourTome.webp';
		if (st.includes('guild')) return '/wynncraft/Filter/Tome Type/guildTome.webp';
		if (st.includes('expertise')) return '/wynncraft/Filter/Tome Type/expertiseTome.webp';
		if (st.includes('mysticism')) return '/wynncraft/Filter/Tome Type/mysticismTome.webp';
		if (st.includes('marathon')) return '/wynncraft/Filter/Tome Type/marathonTome.webp';
		if (st.includes('lootrun')) return '/wynncraft/Filter/Tome Type/lootrunTome.webp';
		return '/wynncraft/Items/Tomes/tome.png';
	}
	if (t === 'charm' || st === 'charm') return '/wynncraft/Items/Charms/charm.png';
	return '/wynncraft/Items/Frame/square.png';
};
const getFramePath = (subType: string, type: string, isIngredient?: boolean): string => {
	if (isIngredient) return '/wynncraft/Items/Frame/square.png';
	const st = subType.toLowerCase();
	const t = type.toLowerCase();
	if (['potion', 'scroll', 'food'].includes(st) || ['potion', 'scroll', 'food', 'consumable'].includes(t)) return '/wynncraft/Items/Frame/square.png';
	if (['bow', 'spear', 'wand', 'dagger', 'relik'].includes(st)) return '/wynncraft/Items/Frame/diamond_6.png';
	if (['ring', 'necklace', 'bracelet', 'charm'].includes(st)) return '/wynncraft/Items/Frame/sticker_6.png';
	if (['helmet', 'chestplate', 'leggings', 'boots'].includes(st)) return '/wynncraft/Items/Frame/shield_6.png';
	if (t === 'weapon') return '/wynncraft/Items/Frame/diamond_6.png';
	if (t === 'accessory' || t === 'charm') return '/wynncraft/Items/Frame/sticker_6.png';
	if (t === 'armour' || t === 'armor') return '/wynncraft/Items/Frame/shield_6.png';
	return '/wynncraft/Items/Frame/square_6.png';
};
const getIngredientTier = (item: any): number => {
	if (typeof item.tier === 'number') return item.tier;
	if (typeof item.tier === 'string') {
		if (item.tier.includes('3')) return 3;
		if (item.tier.includes('2')) return 2;
		if (item.tier.includes('1')) return 1;
		if (item.tier.includes('0')) return 0;
		const parsed = parseInt(item.tier, 10);
		if (!isNaN(parsed)) return parsed;
	}
	const r = (item.rarity || item.tier || '').toLowerCase();
	if (r === 'legendary') return 3;
	if (r === 'rare') return 2;
	if (r === 'unique') return 1;
	return 0;
};
const getIdentifications = (idents: any): [string, any][] => {
	if (!idents) return [];
	if (Array.isArray(idents)) return idents.map(id => [String(id), ''] as [string, any]);
	if (typeof idents === 'object') return Object.entries(idents);
	return [];
};
const getItemOnlyIds = (item: any): [string, any][] => {
	const res: [string, any][] = [];
	if (item.itemOnlyIDs) {
		if (item.itemOnlyIDs.strengthRequirement) res.push(['strengthRequirement', item.itemOnlyIDs.strengthRequirement]);
		if (item.itemOnlyIDs.dexterityRequirement) res.push(['dexterityRequirement', item.itemOnlyIDs.dexterityRequirement]);
		if (item.itemOnlyIDs.intelligenceRequirement) res.push(['intelligenceRequirement', item.itemOnlyIDs.intelligenceRequirement]);
		if (item.itemOnlyIDs.defenceRequirement || item.itemOnlyIDs.defenseRequirement) res.push(['defenceRequirement', item.itemOnlyIDs.defenceRequirement || item.itemOnlyIDs.defenseRequirement]);
		if (item.itemOnlyIDs.agilityRequirement) res.push(['agilityRequirement', item.itemOnlyIDs.agilityRequirement]);
	}
	return res;
};
const getMajorIds = (item: any): [string, any][] => {
	for (const field of MAJOR_FIELDS) {
		const m = item?.[field];
		if (!m) continue;
		if (Array.isArray(m)) return m.map((id: any) => [String(id), ''] as [string, any]);
		if (m instanceof Set) return Array.from(m).map(id => [String(id), ''] as [string, any]);
		if (typeof m === 'object') return Object.entries(m);
		if (typeof m === 'string' && m.trim()) return [[m, '']];
	}
	return [];
};
const hasEffectiveness = (item: any): boolean => {
	if (!item.ingredientPositionModifiers) return false;
	return Object.values(item.ingredientPositionModifiers).some(v => v !== 0);
};
export default function WynncraftCard(props: { item: any; isIngredient?: boolean }) {
	return (
		<Show when={props.item}>
			<CardInner item={props.item} isIngredient={props.isIngredient} />
		</Show>
	);
}
function CardInner(props: { item: any; isIngredient?: boolean }) {
	const item = () => props.item;
	const isIngredient = () => props.isIngredient;
	const rawItemName = () => String(item().displayName || item().name || item().internalName || 'Unknown Item');
	const prettyName = () => String(item().prettyName || rawItemName());
	const isTome = () => {
		const t = String(item().type || '').toLowerCase();
		const s = String(item().subType || '').toLowerCase();
		return t === 'tome' || s.includes('tome');
	};
	const headerName = () => isTome()
		? String(item().cleanName || rawItemName()).replace(/[Ã–Å½Ãƒâ€“\uFFFD]/g, '').trim()
		: prettyName();
	const isAscended = () => !!item().ascended && !isTome();
	const ascensionLevel = () => Number(item().ascensionLevel || 0);
	const ascensionTag = () => 'ASCENDED' + (ascensionLevel() > 1 ? ' ' + (ROMAN[ascensionLevel() - 1] || ascensionLevel()) : '');
	const typeInfo = () => getTypeDetails(item(), isIngredient());
	const allSets = () => {
		const name = rawItemName();
		const dynamicSets = setLookupMap().get(name) || [];
		return Array.from(new Set([...(item().sets || []), ...(item().set ? [item().set] : []), ...dynamicSets]));
	};
	const isSet = () => !isIngredient() && !isTome() && allSets().length > 0;
	const rawRarity = () => String(item().rarity || item().tier || 'normal').toLowerCase();
	const itemRarity = () => isSet() ? 'set' : rawRarity();
	const rarityTheme = () => RARITY_THEMES[rawRarity()] || RARITY_THEMES['normal'];
	const theme = () => isIngredient() ? RARITY_THEMES['ingredient'] : (RARITY_THEMES[itemRarity()] || RARITY_THEMES['normal']);
	const isUntradable = () => {
		const r = String(item().restriction || item().restrictions || '').toLowerCase();
		return r === 'untradable';
	};
	const healthVal = () => readHealth(item());
	const healthLow = () => readHealthLow(item());
	const level = () => readLevel(item());
	const powderSlots = () => readPowderSlots(item());
	const durability = () => readDurability(item());
	const skills = () => Array.isArray(item().requirements?.skills) ? item().requirements.skills : (Array.isArray(item().skills) ? item().skills : []);
	const atkSpeed = () => readAttackSpeed(item());
	const classReq = () => item().classRequirement || item().requirements?.classRequirement || '';
	const anyDamage = () => ELEMENTS.some((el: any) => { const p = readDamage(item(), el); return !!p && (p.min !== 0 || p.max !== 0); });
	const anyDefence = () => ELEMENTS.some((el: any) => el !== 'neutral' && (readDefence(item(), el) || 0) !== 0);
	const hasBaseBlock = () => typeInfo().isWeapon
		? (getDpsText(item()) !== '0' || !!atkSpeed() || anyDamage())
		: anyDefence();
	const isCrafted = () => rawRarity() === 'crafted' || String(item().tier || '').toLowerCase() === 'crafted';
	const isConsumableCard = () => ['potion', 'scroll', 'food'].includes(String(item().subType || '').toLowerCase());
	const junk = () => {
		if (!isCrafted() || isIngredient()) return false;
		if (item().junk) return true;
		if (isConsumableCard()) return Number(item().consumableOnlyIDs?.duration ?? 1) <= 0;
		const d = durability();
		return d !== null && d <= 0;
	};
	const baseElements = () => {
		if (isTome()) return [];
		if (Array.isArray(item().elements) && item().elements.length > 0) {
			return item().elements.map((e: any) => String(e).toLowerCase());
		}
		const arr: string[] = [];
		const req = item().requirements || {};
		if ((req.strength || 0) > 0) arr.push('earth');
		if ((req.dexterity || 0) > 0) arr.push('thunder');
		if ((req.intelligence || 0) > 0) arr.push('water');
		if ((req.defense || req.defence || 0) > 0) arr.push('fire');
		if ((req.agility || 0) > 0) arr.push('air');
		if (arr.length === 0 && !isIngredient()) arr.push('neutral');
		return arr;
	};
	const renderDmg = (iconImg: string, val: { min: number; max: number } | null, low?: { min: number; max: number } | null) => {
		if (!val) return null;
		const { min, max } = val;
		if (min === 0 && max === 0) return null;
		const text = low ? `${low.min}-${low.max}\u2192${min}-${max}` : (min === max ? `${min}` : `${min}-${max}`);
		return (
			<div class="flex flex-row items-center justify-start mr-[16px] mb-[4px]">
				<img src={`/wynncraft/Items/Element/${iconImg}.png`} decoding="async" style={{ width: "16px", height: "16px", "image-rendering": "pixelated", "object-fit": "contain", "margin-right": "6px" }} />
				<span class="font-wynncraft" style={{ color: "rgb(174, 174, 174)", "text-shadow": "rgb(46, 46, 46) 2px 2px 0px", "font-size": "15px", transform: "translateY(1px)" }}>
					{text}
				</span>
			</div>
		);
	};
	const renderDef = (iconImg: string, val: number | null) => {
		if (val === null || val === undefined) return null;
		const num = Number(val);
		if (!isFinite(num) || num === 0) return null;
		return (
			<div class="flex flex-row items-center justify-start mr-[16px] mb-[4px]">
				<img src={`/wynncraft/Items/Element/${iconImg}.png`} decoding="async" style={{ width: "16px", height: "16px", "image-rendering": "pixelated", "object-fit": "contain", "margin-right": "6px" }} />
				<span class="font-wynncraft" style={{ color: "rgb(174, 174, 174)", "text-shadow": "rgb(46, 46, 46) 2px 2px 0px", "font-size": "15px", transform: "translateY(1px)" }}>
					{num > 0 ? '+' : ''}{num}
				</span>
			</div>
		);
	};
	const renderReq = (val: number, statName: string) => {
		const reqBg = theme().req === 'normal' ? 'unique' : (theme().req || 'unique');
		return (
			<div class="flex flex-col relative items-center justify-start w-[40px]">
				<div class="flex items-center justify-center h-[40px] w-full relative">
					<img src={`/wynncraft/Items/Req/${val ? reqBg : 'disabled'}.webp`} decoding="async" class="absolute inset-0 w-full h-full object-contain" style={{ "image-rendering": "pixelated" }} />
					<img src={`/wynncraft/Items/Req/${statName}${val ? '' : '_off'}.png`} decoding="async" class="relative w-[26px] object-contain" style={{ "image-rendering": "pixelated", "z-index": "1", transform: "translateY(-6px)" }} />
				</div>
				<div class="flex flex-row items-center mt-[4px] mx-auto w-fit">
					<span class="align-center font-wynncraft" style={{ color: val ? "rgb(131, 247, 198)" : "rgb(92, 92, 92)", "text-shadow": val ? "rgb(35, 66, 53) 2px 2px 0px" : "rgb(24, 24, 24) 2px 2px 0px", "font-size": "15px", "line-height": "1" }}>{val || 0}</span>
				</div>
			</div>
		);
	};
	const renderEffectiveness = () => {
		const mods = item().ingredientPositionModifiers;
		if (!mods) return null;
		const dir = (k: string) => Number(mods[k]) || 0;
		const touch = dir('touching');
		const notTouch = dir('notTouching');
		const aboveNear = 100 + dir('above') + touch;
		const aboveFar = 100 + dir('above') + notTouch;
		const underNear = 100 + dir('under') + touch;
		const underFar = 100 + dir('under') + notTouch;
		const leftNear = 100 + dir('left') + touch;
		const rightNear = 100 + dir('right') + touch;
		const corner = 100 + notTouch;
		const cell = (v: number) => {
			const reversed = v < 0;
			const color = reversed ? 'rgb(216, 180, 254)'
				: v > 100 ? 'rgb(131, 247, 198)'
					: v < 100 ? 'rgb(255, 176, 176)'
						: 'rgb(170, 170, 170)';
			const shadow = reversed ? 'rgb(59, 29, 74)'
				: v > 100 ? 'rgb(35, 66, 53)'
					: v < 100 ? 'rgb(68, 47, 47)'
						: 'rgb(46, 46, 46)';
			return (
				<span class="font-wynncraft" style={{ color, "text-shadow": `${shadow} 2px 2px 0px` }}>
					{Math.round(v)}%
				</span>
			);
		};
		const rawMods = ([
			['Left', dir('left')], ['Right', dir('right')],
			['Above', dir('above')], ['Under', dir('under')],
			['Touching', touch], ['Not touching', notTouch]
		] as [string, number][]).filter(([, v]) => v !== 0);
		return (
			<div class="mt-[6px] flex flex-col w-full">
				<div class="font-five" style={{ "background-color": theme().tag1, "color": "#000", padding: "2px 5px", "border-radius": "1px", "width": "fit-content", "font-size": "10px", "text-transform": "uppercase", "margin-bottom": "4px" }}>
					Effectiveness
				</div>
				<p class="font-wynncraft" style={{ color: "rgb(174, 174, 174)", "text-shadow": "rgb(46, 46, 46) 2px 2px 0px", "font-size": "15px", "line-height": "1.3" }}>
					Effectiveness given to an ingredient placed at each position around this one. 100% is unchanged.
				</p>
				<div class="relative w-[214px] h-[99px] mx-auto mt-4 mb-2">
					<img src="/wynncraft/Items/Ingredient/effectiveness.webp" decoding="async" class="absolute inset-0 w-full h-full object-fill" style={{ "image-rendering": "pixelated" }} />
					<div class="absolute inset-0 grid grid-cols-3 grid-rows-5 text-center items-center font-bold" style={{ "font-size": "14px", "text-shadow": "rgb(46, 46, 46) 2px 2px 0px", padding: "4px" }}>
						<div>{cell(corner)}</div><div>{cell(aboveFar)}</div><div>{cell(corner)}</div>
						<div>{cell(corner)}</div><div>{cell(aboveNear)}</div><div>{cell(corner)}</div>
						<div>{cell(leftNear)}</div>
						<div></div>
						<div>{cell(rightNear)}</div>
						<div>{cell(corner)}</div><div>{cell(underNear)}</div><div>{cell(corner)}</div>
						<div>{cell(corner)}</div><div>{cell(underFar)}</div><div>{cell(corner)}</div>
					</div>
				</div>
				<div class="flex flex-wrap justify-center gap-x-[10px] gap-y-[2px] mb-[6px]" style={{ "font-size": "11px" }}>
					<span class="font-wynncraft" style={{ color: 'rgb(170,170,170)', "text-shadow": "rgb(46,46,46) 2px 2px 0px" }}>Unaffected</span>
					<span class="font-wynncraft" style={{ color: 'rgb(131,247,198)', "text-shadow": "rgb(35,66,53) 2px 2px 0px" }}>Amplified</span>
					<span class="font-wynncraft" style={{ color: 'rgb(255,176,176)', "text-shadow": "rgb(68,47,47) 2px 2px 0px" }}>Weakened</span>
					<span class="font-wynncraft" style={{ color: 'rgb(216,180,254)', "text-shadow": "rgb(59,29,74) 2px 2px 0px" }}>Reversed</span>
				</div>
				<Show when={rawMods.length > 0}>
					<div class="flex flex-col gap-y-[2px]">
						<For each={rawMods}>{([label, v]) => (
							<div class="flex flex-row justify-between items-center w-full gap-[8px]">
								<span class="font-wynncraft" style={{ color: "rgb(252, 252, 252)", "text-shadow": "rgb(68, 68, 68) 2px 2px 0px", "font-size": "14px" }}>
									{label}
								</span>
								<span class="font-wynncraft" style={{ color: v > 0 ? 'rgb(131, 247, 198)' : 'rgb(255, 176, 176)', "text-shadow": `${v > 0 ? 'rgb(35, 66, 53)' : 'rgb(68, 47, 47)'} 2px 2px 0px`, "font-size": "14px" }}>
									{v > 0 ? '+' : ''}{v}%
								</span>
							</div>
						)}</For>
					</div>
				</Show>
			</div>
		);
	};
	const hasStatsReqs = () => {
		const req = item().requirements;
		if (!req) return false;
		return (req.strength || 0) > 0 ||
			(req.dexterity || 0) > 0 ||
			(req.intelligence || 0) > 0 ||
			(req.defense || 0) > 0 ||
			(req.defence || 0) > 0 ||
			(req.agility || 0) > 0;
	};
	const divider = () => (
		<div class="mx-auto w-[240px] h-[12px] flex justify-center my-[8px]" style={{ "-webkit-mask-image": "url('/wynncraft/Items/line.webp')", "-webkit-mask-size": "contain", "-webkit-mask-repeat": "no-repeat", "-webkit-mask-position": "center", "background-color": theme().tag1 }}></div>
	);
	return (
		<div
			class="relative flex flex-col shadow-2xl h-fit font-wynncraft"
			style={{
				"color": "rgb(252, 252, 252)", "letter-spacing": "0.5px", "width": "100%",
				"box-sizing": "border-box", "content-visibility": "auto", "contain": "style layout"
			}}
		>
			<div class="absolute z-0" style={{ "top": "8px", "bottom": "3px", "left": "10px", "right": "10px", "background": `linear-gradient(180deg, #050404 0%, ${theme().grad} 100%)`, "border-radius": "4px" }} />
			<div class="absolute inset-0 z-10 pointer-events-none" style={{ "border-style": "solid", "border-width": "53px 22px", "border-image": `url('/wynncraft/Items/Border/${theme().border === 'normal' ? 'unique' : theme().border}.webp') 25 10 / 53px 22px / 0px stretch`, "image-rendering": "pixelated" }} />
			<div class="relative z-20 flex flex-col px-[28px] pt-[32px] pb-[46px] h-full w-full">
				{/* HEADER */}
				<div class="flex flex-row gap-[10px] mb-[12px] items-center">
					<div class="relative min-w-[72px] mr-[6px] h-[72px]">
						<img src={getFramePath(typeInfo().subType, typeInfo().type, isIngredient())} decoding="async" class="absolute inset-0 w-[72px] h-[72px]" style={{ "image-rendering": "pixelated", transform: "scale(1.2)" }} />
						<div class="absolute top-0 left-0 w-[72px] h-[72px] flex flex-col justify-center items-center">
							<img src={getSpritePath(typeInfo().subType, typeInfo().type, isIngredient())} decoding="async" class="w-[42px] h-[42px]" style={{ "image-rendering": "pixelated" }} onError={(e) => (e.currentTarget.src = '/wynncraft/Items/Frame/square.png')} />
						</div>
					</div>
					<div class="flex flex-col justify-center min-w-0 flex-1">
						<span class="block leading-tight break-words whitespace-normal font-wynncraft" style={{ color: isIngredient() ? INGREDIENT_STAR_COLORS[getIngredientTier(item())] || INGREDIENT_STAR_COLORS[0] : theme().main, "text-shadow": `${isIngredient() ? 'rgba(0,0,0,0.8)' : theme().shadow} 2px 2px 0px`, "font-size": "20px", "margin-bottom": "4px" }}>
							{headerName()}
						</span>
						<div class="flex flex-row flex-wrap gap-[5px] uppercase font-bold font-five" style={{ "font-size": "10px", "line-height": "14px" }}>
							<Show when={junk()}>
								<div style={{ "background-color": "rgb(244, 63, 94)", "color": "#fff", padding: "2px 5px", "border-radius": "1px", "box-shadow": "0 0 8px rgba(244,63,94,0.6)" }}>
									JUNK · UNUSABLE
								</div>
							</Show>
							<Show when={isAscended()}>
								<div style={{ "background-color": "rgb(255, 170, 0)", "color": "#000", padding: "2px 5px", "border-radius": "1px", "box-shadow": "0 0 8px rgba(255,170,0,0.5)" }}>
									{ascensionTag()}
								</div>
							</Show>
							<Show when={isSet()}>
								<div style={{ "background-color": theme().main, "color": "#000", padding: "2px 5px", "border-radius": "1px" }}>
									{allSets()[0]} SET
								</div>
							</Show>
							<div style={{ "background-color": isIngredient() ? INGREDIENT_STAR_COLORS[getIngredientTier(item())] || INGREDIENT_STAR_COLORS[0] : rarityTheme().tag1, "color": isIngredient() ? "#000" : (rawRarity() === 'mythic' ? '#fff' : '#000'), "padding": "2px 5px", "border-radius": "1px" }}>
								{isIngredient() ? (getIngredientTier(item()) > 0 ? "\u2605".repeat(getIngredientTier(item())) : "\u2606") : rawRarity()}
							</div>
							<div style={{ "background-color": theme().tag2, "color": "#000", padding: "2px 5px", "border-radius": "1px" }}>
								{typeInfo().displayType}
							</div>
							<Show when={isUntradable()}>
								<div style={{ "background-color": "rgb(255, 80, 110)", padding: "2px 5px", "border-radius": "1px", display: "flex", "align-items": "center", "justify-content": "center" }}>
									<img src="/wynncraft/Items/untradable.png" decoding="async" style={{ "height": "10px", "width": "10px", "image-rendering": "pixelated" }} />
								</div>
							</Show>
						</div>
						<Show when={baseElements().length > 0}>
							<div class="flex flex-row gap-[4px] mt-[6px]" style={{ "background-color": theme().tag2, padding: "2px 4px", "border-radius": "1px", "width": "fit-content" }}>
								<For each={baseElements()}>
									{el => <img src={`/wynncraft/Items/Element/${el}.png`} decoding="async" class="w-[12px] h-[12px] object-contain" style={{ "image-rendering": "pixelated" }} />}
								</For>
							</div>
						</Show>
					</div>
				</div>
				{/* JUNK WARNING STRIP */}
				<Show when={junk()}>
					<div class="mb-[10px] px-[10px] py-[8px]" style={{ background: 'rgba(244,63,94,.14)', border: '1px solid rgba(244,63,94,.55)', 'border-radius': '3px' }}>
						<span class="font-wynncraft" style={{ color: 'rgb(255,176,176)', 'text-shadow': 'rgb(68,47,47) 2px 2px 0px', 'font-size': '14px', 'line-height': '1.3' }}>
							This craft has 0 {isConsumableCard() ? 'duration' : 'durability'} and cannot be used.
						</span>
					</div>
				</Show>
				{/* INGREDIENT BODY */}
				<Show when={isIngredient()}>
					<div class="mt-[6px] flex flex-col flex-1 h-fit">
						<Show when={level() > 0}>
							<div class="flex items-center gap-[8px] mb-[6px]">
								<span class="font-wynncraft" style={{ color: theme().tag2, "text-shadow": `${theme().shadow} 2px 2px 0px`, "font-size": "24px" }}>{level()}</span>
								<span class="font-wynncraft" style={{ color: "rgb(252, 252, 252)", "text-shadow": "rgb(68, 68, 68) 2px 2px 0px", "font-size": "16px" }}>Crafting Level</span>
							</div>
						</Show>
						<Show when={skills().length > 0}>
							<span class="font-wynncraft" style={{ color: "rgb(174, 174, 174)", "text-shadow": "rgb(46, 46, 46) 2px 2px 0px", "font-size": "15px" }}> Can be used in recipes for </span>
							<div class="flex flex-row flex-wrap gap-x-[12px] gap-y-[4px] mt-[4px] mb-[10px]">
								<For each={skills()}>{(skill: string) => {
									const cleanedSkill = skill.charAt(0).toUpperCase() + skill.slice(1).toLowerCase();
									return (
										<div class="flex items-center gap-[6px]" style={{ color: "rgb(174, 174, 174)", "text-shadow": "rgb(46, 46, 46) 2px 2px 0px", "font-size": "15px" }}>
											<img src={`/wynncraft/Items/Ingredient/${skill.toLowerCase()}.png`} decoding="async" class="w-[16px] h-[16px] object-contain" style={{ "image-rendering": "pixelated" }} onError={(e) => e.currentTarget.style.display = 'none'} />
											<span class="capitalize font-wynncraft">{cleanedSkill}</span>
										</div>
									);
								}}</For>
							</div>
						</Show>
						<Show when={level() > 0 || skills().length > 0}>{divider()}</Show>
						<Show when={getItemOnlyIds(item()).length > 0 || durability() !== null || (item().consumableOnlyIDs && (item().consumableOnlyIDs.duration !== 0 || item().consumableOnlyIDs.charges !== 0))}>
							<div class="flex flex-col w-full gap-y-[4px]">
								<Show when={durability() !== null}>
									<div class="flex flex-row justify-between items-center w-full my-[1px] gap-[8px]">
										<div class="flex-1 break-words whitespace-normal font-wynncraft" style={{ color: "rgb(252, 252, 252)", "text-shadow": "rgb(68, 68, 68) 2px 2px 0px", "font-size": "16px", "line-height": "1.15" }}>Durability</div>
										<div class="shrink-0 text-right whitespace-nowrap font-wynncraft" style={{ color: (durability() || 0) > 0 ? 'rgb(131, 247, 198)' : 'rgb(255, 176, 176)', "text-shadow": `${(durability() || 0) > 0 ? 'rgb(35, 66, 53)' : 'rgb(68, 47, 47)'} 2px 2px 0px`, "font-size": "16px" }}>{(durability() || 0) > 0 ? '+' : ''}{durability()}</div>
									</div>
								</Show>
								<For each={getItemOnlyIds(item())}>
									{([key, val]: [string, any]) => {
										const displayVal = Number(val);
										const label = statLabel(key);
										const isReversed = REVERSED_IDS.has(key);
										let color = 'rgb(252, 252, 252)';
										let shadow = 'rgb(68, 68, 68)';
										let prefix = '';
										if (displayVal > 0) {
											color = isReversed ? 'rgb(255, 176, 176)' : 'rgb(131, 247, 198)';
											shadow = isReversed ? 'rgb(68, 47, 47)' : 'rgb(35, 66, 53)';
											prefix = '+';
										} else if (displayVal < 0) {
											color = isReversed ? 'rgb(131, 247, 198)' : 'rgb(255, 176, 176)';
											shadow = isReversed ? 'rgb(35, 66, 53)' : 'rgb(68, 47, 47)';
										}
										return (
											<div class="flex flex-row justify-between items-center w-full my-[1px] gap-[8px]">
												<div class="flex-1 break-words whitespace-normal font-wynncraft" style={{ color: "rgb(252, 252, 252)", "text-shadow": "rgb(68, 68, 68) 2px 2px 0px", "font-size": labelSize(label) + "px", "line-height": "1.15" }}>
													{label}
												</div>
												<div class="shrink-0 text-right whitespace-nowrap font-wynncraft" style={{ color: color, "text-shadow": `${shadow} 2px 2px 0px`, "font-size": "16px" }}>
													{prefix}{displayVal}
												</div>
											</div>
										);
									}}
								</For>
								<Show when={item().consumableOnlyIDs && (item().consumableOnlyIDs.duration !== 0 || item().consumableOnlyIDs.charges !== 0)}>
									<Show when={getItemOnlyIds(item()).length > 0 || durability() !== null}>
										{divider()}
									</Show>
									<Show when={item().consumableOnlyIDs.duration !== undefined && item().consumableOnlyIDs.duration !== 0}>
										<div class="flex flex-row justify-between items-center w-full my-[1px] gap-[8px]">
											<div class="flex-1 break-words whitespace-normal font-wynncraft" style={{ color: "rgb(252, 252, 252)", "text-shadow": "rgb(68, 68, 68) 2px 2px 0px", "font-size": "16px", "line-height": "1.15" }}>Duration</div>
											<div class="shrink-0 text-right whitespace-nowrap font-wynncraft" style={{ color: item().consumableOnlyIDs.duration > 0 ? "rgb(131, 247, 198)" : "rgb(255, 176, 176)", "text-shadow": item().consumableOnlyIDs.duration > 0 ? "rgb(35, 66, 53) 2px 2px 0px" : "rgb(68, 47, 47) 2px 2px 0px", "font-size": "16px" }}>
												{item().consumableOnlyIDs.duration > 0 ? `+${item().consumableOnlyIDs.duration}` : item().consumableOnlyIDs.duration}
											</div>
										</div>
									</Show>
									<Show when={item().consumableOnlyIDs.charges !== undefined && item().consumableOnlyIDs.charges !== 0}>
										<div class="flex flex-row justify-between items-center w-full my-[1px] gap-[8px]">
											<div class="flex-1 break-words whitespace-normal font-wynncraft" style={{ color: "rgb(252, 252, 252)", "text-shadow": "rgb(68, 68, 68) 2px 2px 0px", "font-size": "16px", "line-height": "1.15" }}>Charges</div>
											<div class="shrink-0 text-right whitespace-nowrap font-wynncraft" style={{ color: item().consumableOnlyIDs.charges > 0 ? "rgb(131, 247, 198)" : "rgb(255, 176, 176)", "text-shadow": item().consumableOnlyIDs.charges > 0 ? "rgb(35, 66, 53) 2px 2px 0px" : "rgb(68, 47, 47) 2px 2px 0px", "font-size": "16px" }}>
												{item().consumableOnlyIDs.charges > 0 ? `+${item().consumableOnlyIDs.charges}` : item().consumableOnlyIDs.charges}
											</div>
										</div>
									</Show>
								</Show>
							</div>
							{divider()}
						</Show>
					</div>
				</Show>
				{/* GEAR / TOME BODY */}
				<Show when={!isIngredient()}>
					<div class="mt-[6px] flex flex-col flex-1 h-fit">
						<Show when={healthVal()}>
							<p class="mb-[6px] flex items-center">
								<span class="font-wynncraft" style={{ color: theme().tag2, "text-shadow": `${theme().shadow} 2px 2px 0px`, "font-size": "24px" }}>
									{healthLow() !== undefined && healthLow() !== null ? `${healthLow()}-${healthVal()}` : (healthVal() > 0 ? `+${healthVal()}` : healthVal())}
								</span>
								<span class="font-wynncraft" style={{ color: "rgb(252, 252, 252)", "text-shadow": "rgb(68, 68, 68) 2px 2px 0px", "font-size": "16px", "margin-left": "8px" }}>Health</span>
							</p>
						</Show>
						<Show when={hasBaseBlock()}>
							<div class="mb-[6px]">
								<Show when={typeInfo().isWeapon && getDpsText(item()) !== '0'}>
									<p class="mb-[4px] flex items-center">
										<span class="font-wynncraft" style={{ color: theme().tag2, "text-shadow": `${theme().shadow} 2px 2px 0px`, "font-size": "24px" }}>{getDpsText(item())}</span>
										<span class="font-wynncraft" style={{ color: "rgb(252, 252, 252)", "text-shadow": "rgb(68, 68, 68) 2px 2px 0px", "font-size": "16px", "margin-left": "8px" }}>DPS</span>
									</p>
								</Show>
								<Show when={typeInfo().isWeapon && atkSpeed()}>
									<div class="flex items-center gap-[6px] mb-[6px]">
										<img src={`/wynncraft/Filter/Attack Speed/${getSpeedText(atkSpeed()).main}.webp`} decoding="async" class="w-[18px] h-[18px] object-contain" style={{ "image-rendering": "pixelated" }} onError={(e) => e.currentTarget.style.display = 'none'} />
										<span class="font-wynncraft" style={{ color: "rgb(252, 252, 252)", "text-shadow": "rgb(68, 68, 68) 2px 2px 0px", "font-size": "16px" }}>{getSpeedText(atkSpeed()).main}</span>
										<span class="font-wynncraft" style={{ color: "rgb(174, 174, 174)", "text-shadow": "rgb(46, 46, 46) 2px 2px 0px", "font-size": "16px" }}>{getSpeedText(atkSpeed()).sub}</span>
									</div>
								</Show>
								<div class="flex flex-row flex-wrap w-full">
									<Show when={typeInfo().isWeapon}>
										{renderDmg('neutral', readDamage(item(), 'neutral'), readDamageLow(item(), 'neutral'))}
										{renderDmg('earth', readDamage(item(), 'earth'))}
										{renderDmg('thunder', readDamage(item(), 'thunder'))}
										{renderDmg('water', readDamage(item(), 'water'))}
										{renderDmg('fire', readDamage(item(), 'fire'))}
										{renderDmg('air', readDamage(item(), 'air'))}
									</Show>
									<Show when={!typeInfo().isWeapon && !isIngredient() && typeInfo().type !== 'potion' && typeInfo().type !== 'scroll' && typeInfo().type !== 'food' && typeInfo().type !== 'consumable'}>
										{renderDef('earth', readDefence(item(), 'earth'))}
										{renderDef('thunder', readDefence(item(), 'thunder'))}
										{renderDef('water', readDefence(item(), 'water'))}
										{renderDef('fire', readDefence(item(), 'fire'))}
										{renderDef('air', readDefence(item(), 'air'))}
									</Show>
								</div>
							</div>
						</Show>
						<Show when={!typeInfo().isWeapon && !isIngredient() && typeInfo().type !== 'potion' && typeInfo().type !== 'scroll' && typeInfo().type !== 'food' && typeInfo().type !== 'consumable' && healthVal()}>
							{divider()}
						</Show>
						<Show when={hasStatsReqs()}>
							<div class="flex flex-row justify-around w-full mb-[12px]">
								{renderReq(item().requirements?.strength || 0, 'strength')}
								{renderReq(item().requirements?.dexterity || 0, 'dexterity')}
								{renderReq(item().requirements?.intelligence || 0, 'intelligence')}
								{renderReq(item().requirements?.defense || item().requirements?.defence || 0, 'defence')}
								{renderReq(item().requirements?.agility || 0, 'agility')}
							</div>
						</Show>
						<Show when={level() > 0 || classReq()}>
							<Show when={level() > 0}>
								<div class="flex items-center gap-[8px] mb-[6px]">
									<span class="font-wynncraft" style={{ color: "rgb(252, 252, 252)", "text-shadow": "rgb(68, 68, 68) 2px 2px 0px", "font-size": "16px" }}>
										{typeInfo().type === 'tome' ? "Level Minimum" : "Combat Level"}
									</span>
									<span class="ml-auto font-wynncraft" style={{ color: theme().tag2, "text-shadow": `${theme().shadow} 2px 2px 0px`, "font-size": "16px" }}>{level()}</span>
								</div>
							</Show>
							<Show when={isCrafted()}>
								<Show when={durability() !== null}>
									<div class="flex items-center gap-[8px] mb-[6px]">
										<span class="font-wynncraft" style={{ color: "rgb(252, 252, 252)", "text-shadow": "rgb(68, 68, 68) 2px 2px 0px", "font-size": "16px" }}>Durability</span>
										<span class="ml-auto font-wynncraft" style={{ color: (durability() || 0) <= 0 ? 'rgb(255, 120, 120)' : theme().tag2, "text-shadow": `${(durability() || 0) <= 0 ? 'rgb(68,47,47)' : theme().shadow} 2px 2px 0px`, "font-size": "16px" }}>{Math.max(0, Math.floor(durability() || 0))}</span>
									</div>
								</Show>
								<Show when={item().consumableOnlyIDs && item().consumableOnlyIDs.duration !== undefined}>
									<div class="flex items-center gap-[8px] mb-[6px]">
										<span class="font-wynncraft" style={{ color: "rgb(252, 252, 252)", "text-shadow": "rgb(68, 68, 68) 2px 2px 0px", "font-size": "16px" }}>Duration</span>
										<span class="ml-auto font-wynncraft" style={{ color: Number(item().consumableOnlyIDs.duration) <= 0 ? 'rgb(255, 120, 120)' : theme().tag2, "text-shadow": `${Number(item().consumableOnlyIDs.duration) <= 0 ? 'rgb(68,47,47)' : theme().shadow} 2px 2px 0px`, "font-size": "16px" }}>{Math.max(0, Number(item().consumableOnlyIDs.duration) || 0)} s.</span>
									</div>
								</Show>
								<Show when={item().consumableOnlyIDs && item().consumableOnlyIDs.charges !== undefined}>
									<div class="flex items-center gap-[8px] mb-[6px]">
										<span class="font-wynncraft" style={{ color: "rgb(252, 252, 252)", "text-shadow": "rgb(68, 68, 68) 2px 2px 0px", "font-size": "16px" }}>Charges</span>
										<span class="ml-auto font-wynncraft" style={{ color: theme().tag2, "text-shadow": `${theme().shadow} 2px 2px 0px`, "font-size": "16px" }}>{item().consumableOnlyIDs.charges}</span>
									</div>
								</Show>
							</Show>
							<Show when={classReq()}>
								<div class="flex flex-row justify-between items-center mb-[6px]">
									<span class="font-wynncraft" style={{ color: "rgb(252, 252, 252)", "text-shadow": "rgb(68, 68, 68) 2px 2px 0px", "font-size": "16px" }}>Class Type</span>
									<span class="font-wynncraft" style={{ color: "rgb(174, 174, 174)", "text-shadow": "rgb(46, 46, 46) 2px 2px 0px", "font-size": "16px" }}>{classReq()}</span>
								</div>
							</Show>
							{divider()}
						</Show>
					</div>
				</Show>
				{/* IDENTIFICATIONS */}
				<Show when={item().identifications && Object.keys(item().identifications).length > 0}>
					<div class="flex flex-col w-full flex-1 gap-y-[4px]">
						<For each={getIdentifications(item().identifications)}>
							{([key, val]: [string, any]) => {
								let valStr = "";
								let prefix = "";
								let checkVal = 0;
								const suffix = statSuffix(key);
								if (val !== null && typeof val === 'object') {
									if (val.max !== undefined && val.min !== undefined) {
										if (val.min === val.max) {
											checkVal = val.max;
											if (checkVal > 0) prefix = "+";
											valStr = `${checkVal}${suffix}`;
										} else {
											checkVal = val.max;
											valStr = `${val.min}${suffix} to ${val.max}${suffix}`;
										}
									} else if (val.raw !== undefined) {
										checkVal = val.raw;
										if (checkVal > 0) prefix = "+";
										valStr = `${checkVal}${suffix}`;
									}
								} else {
									checkVal = Number(val);
									if (checkVal > 0) prefix = "+";
									valStr = `${checkVal}${suffix}`;
								}
								const label = labelFor(key);
								const isReversed = REVERSED_IDS.has(key);
								let color = 'rgb(252, 252, 252)';
								let shadow = 'rgb(68, 68, 68)';
								if (checkVal > 0) {
									color = isReversed ? 'rgb(255, 176, 176)' : 'rgb(131, 247, 198)';
									shadow = isReversed ? 'rgb(68, 47, 47)' : 'rgb(35, 66, 53)';
								} else if (checkVal < 0) {
									color = isReversed ? 'rgb(131, 247, 198)' : 'rgb(255, 176, 176)';
									shadow = isReversed ? 'rgb(35, 66, 53)' : 'rgb(68, 47, 47)';
								}
								return (
									<div class="flex flex-row justify-between items-center w-full my-[1px] gap-[8px]">
										<div class="flex-1 break-words whitespace-normal font-wynncraft" style={{ color: "rgb(252, 252, 252)", "text-shadow": "rgb(68, 68, 68) 2px 2px 0px", "font-size": labelSize(label) + "px", "line-height": "1.15" }}>
											{label}
										</div>
										<div class="shrink-0 text-right whitespace-nowrap font-wynncraft" style={{ color: color, "text-shadow": `${shadow} 2px 2px 0px`, "font-size": "16px" }}>
											{prefix}{valStr}
										</div>
									</div>
								);
							}}
						</For>
					</div>
					<Show when={isIngredient() && hasEffectiveness(item())}>{divider()}</Show>
				</Show>
				<Show when={isIngredient() && hasEffectiveness(item())}>
					{renderEffectiveness()}
				</Show>
				{/* POWDER SLOTS & MAJOR IDS */}
				<Show when={!isIngredient() && (powderSlots() || getMajorIds(item()).length > 0)}>
					<div class="pt-[16px] mt-auto">
						<Show when={powderSlots()}>
							<div class="flex flex-row justify-between mb-[8px]">
								<span class="font-wynncraft" style={{ color: "rgb(174, 174, 174)", "text-shadow": "rgb(46, 46, 46) 2px 2px 0px", "font-size": "16px" }}>Powder Slots</span>
								<div class="flex flex-row gap-[10px]">
									<span class="font-wynncraft" style={{ color: "rgb(252, 252, 252)", "text-shadow": "rgb(68, 68, 68) 2px 2px 0px", "font-size": "16px" }}>{powderSlots()}</span>
								</div>
							</div>
						</Show>
						<Show when={getMajorIds(item()).length > 0}>
							<For each={getMajorIds(item())}>
								{([majorKey, majorDesc]: [string, any]) => {
									const cleanId = majorKey.toLowerCase().replace(/[^a-z0-9]/g, '');
									const db = globalState.majid || {};
									const safeId = Object.keys(db).find(k => k.toLowerCase().replace(/[^a-z0-9]/g, '') === cleanId);
									let actualDescription = typeof majorDesc === 'string' && majorDesc.length > 5 ? majorDesc : majorLabel(majorKey);
									if (safeId && db[safeId] && db[safeId].description) {
										actualDescription = db[safeId].description;
									}
									return (
										<div class="mt-[16px] mb-[6px]">
											<div style={{ "font-size": "15px" }} class="flex items-start leading-tight">
												<span class="relative w-[14px] h-[14px] mr-[8px] shrink-0 mt-[2px]">
													<span class="absolute inset-0" style={{ "-webkit-mask-image": "url('/wynncraft/Items/major.webp')", "-webkit-mask-size": "contain", "-webkit-mask-repeat": "no-repeat", "-webkit-mask-position": "center", "background-color": theme().shadow, transform: "translate(2px, 2px)" }}></span>
													<span class="absolute inset-0" style={{ "-webkit-mask-image": "url('/wynncraft/Items/major.webp')", "-webkit-mask-size": "contain", "-webkit-mask-repeat": "no-repeat", "-webkit-mask-position": "center", "background-color": theme().tag2 }}></span>
												</span>
												<div>
													<span class="uppercase font-bold font-five" style={{ color: theme().tag2, "text-shadow": `${theme().shadow} 2px 2px 0px`, "margin-right": "6px" }}>
														{majorLabel(majorKey)}:
													</span>
													<span class="font-wynncraft" style={{ color: "rgb(174, 174, 174)", "text-shadow": "rgb(46, 46, 46) 2px 2px 0px", "line-height": "1.3" }}
														innerHTML={formatWynnHtml(actualDescription)} />
												</div>
											</div>
										</div>
									);
								}}
							</For>
						</Show>
					</div>
				</Show>
			</div>
		</div>
	);
}