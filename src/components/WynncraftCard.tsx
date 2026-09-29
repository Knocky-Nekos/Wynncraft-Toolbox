import { Show, For, createMemo } from 'solid-js';
import { globalState } from '../store/itemStore';
import { getStatSuffix } from './Catalogue';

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
  0: 'rgb(170, 170, 170)',
  1: 'rgb(255, 170, 0)',
  2: 'rgb(170, 0, 170)',
  3: 'rgb(0, 170, 170)'
};

const REVERSED_IDS = new Set([
  '1stSpellCost', '2ndSpellCost', '3rdSpellCost', '4thSpellCost',
  'raw1stSpellCost', 'raw2ndSpellCost', 'raw3rdSpellCost', 'raw4thSpellCost',
  'sprintRegenCost'
]);

// Instant Lookup Map for Items belonging to Sets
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

export const formatWynnText = (text: string) => {
  if (!text) return "";
  return text
    .replace(/\[neutral\]\s*([+-]?\d+%?)?/gi, (m, val) => `<span class="text-[#FFAA00] font-wynncraft"><span class="font-ascii text-[18px] leading-none">✣</span> ${val || ''}</span>`)
    .replace(/\[earth\]\s*([+-]?\d+%?)?/gi, (m, val) => `<span class="text-[#55FF55] font-wynncraft"><span class="font-ascii text-[18px] leading-none">✤</span> ${val || ''}</span>`)
    .replace(/\[thunder\]\s*([+-]?\d+%?)?/gi, (m, val) => `<span class="text-[#FFFF55] font-wynncraft"><span class="font-ascii text-[18px] leading-none">✦</span> ${val || ''}</span>`)
    .replace(/\[water\]\s*([+-]?\d+%?)?/gi, (m, val) => `<span class="text-[#55FFFF] font-wynncraft"><span class="font-ascii text-[18px] leading-none">❇</span> ${val || ''}</span>`)
    .replace(/\[fire\]\s*([+-]?\d+%?)?/gi, (m, val) => `<span class="text-[#FF5555] font-wynncraft"><span class="font-ascii text-[18px] leading-none">✹</span> ${val || ''}</span>`)
    .replace(/\[air\]\s*([+-]?\d+%?)?/gi, (m, val) => `<span class="text-[#FFFFFF] font-wynncraft"><span class="font-ascii text-[18px] leading-none">❋</span> ${val || ''}</span>`)
    .replace(/✣|&#10019;/g, '<span class="text-[#FFAA00] font-ascii text-[18px] leading-none">✣</span>')
    .replace(/✤|&#10020;/g, '<span class="text-[#55FF55] font-ascii text-[18px] leading-none">✤</span></span>')
    .replace(/✦|&#10022;/g, '<span class="text-[#FFFF55] font-ascii text-[18px] leading-none">✦</span></span>')
    .replace(/❇|&#10055;/g, '<span class="text-[#55FFFF] font-ascii text-[18px] leading-none">❇</span></span>')
    .replace(/✹|&#10040;/g, '<span class="text-[#FF5555] font-ascii text-[18px] leading-none">✹</span></span>')
    .replace(/❋|&#10059;/g, '<span class="text-[#FFFFFF] font-ascii text-[18px] leading-none">❋</span></span>')
    .replace(/✺/g, '<span class="font-ascii text-[16px] leading-none">✺</span>');
};

const formatIdName = (key: string) => {
  if (!key) return '';
  let cleaned = String(key).replace(/_/g, ' ');
  cleaned = cleaned.replace(/([a-z])([A-Z])/g, '$1 $2');
  cleaned = cleaned.replace(/([rR]aw)([0-9])/g, '$1 $2');
  return cleaned.split(' ').map(w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()).join(' ');
};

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
  // Crafted items carry the WynnBuilder-style Base DPS roll range (e.g. "546.325→553.500")
  if (item.dpsRange) return item.dpsRange;
  if (item.averageDps) return item.averageDps;
  if (item.dps) return item.dps;
  const dmg = item.base?.baseDamage || item.base?.damage || item.damage;
  if (typeof dmg === 'object' && dmg !== null) {
    if (dmg.min !== undefined && dmg.max !== undefined) {
      if (dmg.min === dmg.max) return `${dmg.min}`;
      return `${dmg.min}-${dmg.max}`;
    }
    if (dmg.min !== undefined) return `${dmg.min}`;
  }
  return dmg || '0';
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
  if (t === 'weapon' || ['bow', 'spear', 'wand', 'dagger', 'relik'].includes(st)) return `/wynncraft/Items/Weapons/${st || 'wand'}.png`;
  if (t === 'armour' || t === 'armor' || ['helmet', 'chestplate', 'leggings', 'boots'].includes(st)) return `/wynncraft/Items/Armours/${st || 'chestplate'}.png`;
  if (t === 'accessory' || ['ring', 'necklace', 'bracelet'].includes(st)) return `/wynncraft/Items/Accessories/${st || 'ring'}.png`;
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
  if (t === 'weapon' || ['bow', 'spear', 'wand', 'dagger', 'relik'].includes(st)) return '/wynncraft/Items/Frame/diamond_6.png';
  if (t === 'armour' || t === 'armor' || ['helmet', 'chestplate', 'leggings', 'boots'].includes(st)) return '/wynncraft/Items/Frame/shield_6.png';
  if (t === 'accessory' || t === 'charm' || ['ring', 'necklace', 'bracelet', 'charm'].includes(st)) return '/wynncraft/Items/Frame/sticker_6.png';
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
    if (item.itemOnlyIDs.strengthRequirement) res.push(['Min. Strength', item.itemOnlyIDs.strengthRequirement]);
    if (item.itemOnlyIDs.dexterityRequirement) res.push(['Min. Dexterity', item.itemOnlyIDs.dexterityRequirement]);
    if (item.itemOnlyIDs.intelligenceRequirement) res.push(['Min. Intelligence', item.itemOnlyIDs.intelligenceRequirement]);
    if (item.itemOnlyIDs.defenceRequirement || item.itemOnlyIDs.defenseRequirement) res.push(['Min. Defence', item.itemOnlyIDs.defenceRequirement || item.itemOnlyIDs.defenseRequirement]);
    if (item.itemOnlyIDs.agilityRequirement) res.push(['Min. Agility', item.itemOnlyIDs.agilityRequirement]);
  }
  return res;
};

const getMajorIds = (majorIds: any): [string, any][] => {
  if (!majorIds) return [];
  if (Array.isArray(majorIds)) return majorIds.map(id => [String(id), ''] as [string, any]);
  if (typeof majorIds === 'object') return Object.entries(majorIds);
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
  const typeInfo = () => getTypeDetails(item(), isIngredient());

  // Set Lookup
  const allSets = () => {
    const name = rawItemName();
    const dynamicSets = setLookupMap().get(name) || [];
    return Array.from(new Set([...(item().sets || []), ...(item().set ? [item().set] : []), ...dynamicSets]));
  };
  const isSet = () => !isIngredient() && allSets().length > 0;
  const rawRarity = () => String(item().rarity || item().tier || 'normal').toLowerCase();
  const itemRarity = () => isSet() ? 'set' : rawRarity();
  // Theme for the RARITY TAG uses the item's ORIGINAL rarity (not the set theme)
  const rarityTheme = () => RARITY_THEMES[rawRarity()] || RARITY_THEMES['normal'];
  const theme = () => isIngredient() ? RARITY_THEMES['ingredient'] : (RARITY_THEMES[itemRarity()] || RARITY_THEMES['normal']);
  const isUntradable = () => item().restriction === 'untradable';
  const healthVal = () => item().base?.baseHealth || item().health || item().rawHealth;
  const healthLow = () => item().base?.baseHealthLow;
  const level = () => item().requirements?.level || item().level || 0;
  const skills = () => Array.isArray(item().requirements?.skills) ? item().requirements.skills : (Array.isArray(item().skills) ? item().skills : []);
  const atkSpeed = () => item().base?.baseAttackSpeed || item().attackSpeed || item().baseAttackSpeed;
  const baseElements = () => {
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

  // Optional `low` renders the crafted roll-range "lowMin-lowMax→min-max" (WynnBuilder style)
  const renderDmg = (iconImg: string, val: any, low?: any) => {
    if (!val) return null;
    const min = val.min !== undefined ? val.min : val;
    const max = val.max !== undefined ? val.max : val;
    if (min === 0 && max === 0) return null;
    const text = low ? `${low.min}-${low.max}→${min}-${max}` : (min === max ? `${min}` : `${min}-${max}`);
    return (
      <div class="flex flex-row items-center justify-start mr-[16px] mb-[4px]">
        <img src={`/wynncraft/Items/Element/${iconImg}.png`} decoding="async" style={{ width: "16px", height: "16px", "image-rendering": "pixelated", "object-fit": "contain", "margin-right": "6px" }} />
        <span class="font-wynncraft" style={{ color: "rgb(174, 174, 174)", "text-shadow": "rgb(46, 46, 46) 2px 2px 0px", "font-size": "15px", transform: "translateY(1px)" }}>
          {text}
        </span>
      </div>
    );
  };

  const renderDef = (iconImg: string, val: any) => {
    if (!val) return null;
    const num = Number(val);
    if (num === 0) return null;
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
    const calc = (dirVal: number | undefined, proxVal: number | undefined) => {
      const d = dirVal || 0;
      const p = proxVal || 0;
      return d !== 0 ? d : p;
    };
    const above1 = calc(mods.above, mods.touching);
    const above2 = calc(mods.above, mods.notTouching);
    const under1 = calc(mods.under, mods.touching);
    const under2 = calc(mods.under, mods.notTouching);
    const left1 = calc(mods.left, mods.touching);
    const right1 = calc(mods.right, mods.touching);
    const nt = mods.notTouching || 0;
    const formatMod = (val: number) => {
      if (val === 0) return <span class="font-wynncraft" style={{ color: '#AAAAAA' }}>0%</span>;
      if (val > 0) return <span class="font-wynncraft" style={{ color: 'rgb(131, 247, 198)' }}>+{val}%</span>;
      return <span class="font-wynncraft" style={{ color: 'rgb(255, 176, 176)' }}>{val}%</span>;
    };
    return (
      <div class="mt-[6px] flex flex-col w-full">
        <div class="font-five" style={{ "background-color": theme().tag1, "color": "#000", padding: "2px 5px", "border-radius": "1px", "width": "fit-content", "font-size": "10px", "text-transform": "uppercase", "margin-bottom": "4px" }}>
          Effectiveness
        </div>
        <p class="font-wynncraft" style={{ color: "rgb(174, 174, 174)", "text-shadow": "rgb(46, 46, 46) 2px 2px 0px", "font-size": "15px", "line-height": "1.3" }}>
          Grants an effectiveness multiplier to nearby ingredients when used in a Crafted Item recipe
        </p>
        <div class="relative w-[214px] h-[99px] mx-auto mt-4 mb-2">
          <img src="/wynncraft/Items/Ingredient/effectiveness.webp" decoding="async" class="absolute inset-0 w-full h-full object-fill" style={{ "image-rendering": "pixelated" }} />
          <div class="absolute inset-0 grid grid-cols-3 grid-rows-5 text-center items-center font-bold" style={{ "font-size": "14px", "text-shadow": "rgb(46, 46, 46) 2px 2px 0px", padding: "4px" }}>
            <div>{formatMod(nt)}</div><div>{formatMod(above2)}</div><div>{formatMod(nt)}</div>
            <div>{formatMod(nt)}</div><div>{formatMod(above1)}</div><div>{formatMod(nt)}</div>
            <div>{formatMod(left1)}</div>
            <div></div>
            <div>{formatMod(right1)}</div>
            <div>{formatMod(nt)}</div><div>{formatMod(under1)}</div><div>{formatMod(nt)}</div>
            <div>{formatMod(nt)}</div><div>{formatMod(under2)}</div><div>{formatMod(nt)}</div>
          </div>
        </div>
      </div>
    );
  };

  // Correctly checks both US and UK spellings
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

  return (
    <div
      class="relative flex flex-col shadow-2xl h-fit font-wynncraft"
      style={{
        "color": "rgb(252, 252, 252)",
        "letter-spacing": "0.5px",
        "width": "100%",
        "box-sizing": "border-box",
        "content-visibility": "auto",
        "contain": "style layout"
      }}
    >
      {/* SOLID BACKGROUND LAYER */}
      <div
        class="absolute z-0"
        style={{
          "top": "8px", "bottom": "3px", "left": "10px", "right": "10px",
          "background": `linear-gradient(180deg, #050404 0%, ${theme().grad} 100%)`,
          "border-radius": "4px"
        }}
      />
      {/* CHUNKY BORDER LAYER */}
      <div
        class="absolute inset-0 z-10 pointer-events-none"
        style={{
          "border-style": "solid",
          "border-width": "53px 22px",
          "border-image": `url('/wynncraft/Items/Border/${theme().border === 'normal' ? 'unique' : theme().border}.webp') 25 10 / 53px 22px / 0px stretch`,
          "image-rendering": "pixelated"
        }}
      />
      {/* CONTENT LAYER */}
      <div class="relative z-20 flex flex-col px-[28px] pt-[32px] pb-[46px] h-full w-full">
        {/* HEADER */}
        <div class="flex flex-row gap-[10px] mb-[12px] items-center">
          <div class="relative min-w-[72px] mr-[6px] h-[72px]">
            <img src={getFramePath(typeInfo().subType, typeInfo().type, isIngredient())} decoding="async" class="absolute inset-0 w-[72px] h-[72px]" style={{ "image-rendering": "pixelated", transform: "scale(1.2)" }} />
            <div class="absolute top-0 left-0 w-[72px] h-[72px] flex flex-col justify-center items-center">
              <img src={getSpritePath(typeInfo().subType, typeInfo().type, isIngredient())} decoding="async" class="w-[42px] h-[42px]" style={{ "image-rendering": "pixelated" }} onError={(e) => e.currentTarget.src = '/wynncraft/Items/Frame/square.png'} />
            </div>
          </div>
          <div class="flex flex-col justify-center min-w-0 flex-1">
            <span class="block leading-tight break-words whitespace-normal font-wynncraft" style={{ color: isIngredient() ? INGREDIENT_STAR_COLORS[getIngredientTier(item())] || INGREDIENT_STAR_COLORS[0] : theme().main, "text-shadow": `${isIngredient() ? 'rgba(0,0,0,0.8)' : theme().shadow} 2px 2px 0px`, "font-size": "20px", "margin-bottom": "4px" }}>
              {rawItemName()}
            </span>
            <div class="flex flex-row flex-wrap gap-[5px] uppercase font-bold font-five" style={{ "font-size": "10px", "line-height": "14px" }}>
              <Show when={isSet()}>
                <div style={{ "background-color": theme().main, "color": "#000", padding: "2px 5px", "border-radius": "1px" }}>
                  {allSets()[0]} SET
                </div>
              </Show>
              {/* Rarity tag ALWAYS shows the item's ORIGINAL rarity */}
              <div style={{ "background-color": isIngredient() ? INGREDIENT_STAR_COLORS[getIngredientTier(item())] || INGREDIENT_STAR_COLORS[0] : rarityTheme().tag1, "color": isIngredient() ? "#000" : (rawRarity() === 'mythic' ? '#fff' : '#000'), "padding": "2px 5px", "border-radius": "1px" }}>
                {isIngredient() ? (getIngredientTier(item()) > 0 ? "★".repeat(getIngredientTier(item())) : "☆") : rawRarity()}
              </div>
              <div style={{ "background-color": theme().tag2, "color": "#000", padding: "2px 5px", "border-radius": "1px" }}>
                {typeInfo().displayType}
              </div>
              <Show when={isUntradable()}>
                <div style={{ "background-color": "rgb(255, 80, 110)", padding: "2px 5px", "border-radius": "1px", "display": "flex", "align-items": "center", "justify-content": "center" }}>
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

        {/* --- INGREDIENT SPECIFIC BODY --- */}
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
            <Show when={level() > 0 || skills().length > 0}>
              <div class="mx-auto w-[240px] h-[12px] flex justify-center my-[8px]" style={{ "-webkit-mask-image": "url('/wynncraft/Items/line.webp')", "-webkit-mask-size": "contain", "-webkit-mask-repeat": "no-repeat", "-webkit-mask-position": "center", "background-color": theme().tag1 }}></div>
            </Show>
            <Show when={getItemOnlyIds(item()).length > 0 || (item().consumableOnlyIDs && (item().consumableOnlyIDs.duration !== 0 || item().consumableOnlyIDs.charges !== 0))}>
              <div class="flex flex-col w-full gap-y-[4px]">
                <Show when={item().itemOnlyIDs && item().itemOnlyIDs.durabilityModifier !== undefined}>
                  <div class="flex flex-row justify-between items-center w-full my-[1px] gap-[8px]">
                    <div class="flex-1 break-words whitespace-normal font-wynncraft" style={{ color: "rgb(252, 252, 252)", "text-shadow": "rgb(68, 68, 68) 2px 2px 0px", "font-size": "16px", "line-height": "1.15" }}>Durability</div>
                    <div class="shrink-0 text-right whitespace-nowrap font-wynncraft" style={{ color: item().itemOnlyIDs.durabilityModifier > 0 ? 'rgb(131, 247, 198)' : 'rgb(255, 176, 176)', "text-shadow": `${item().itemOnlyIDs.durabilityModifier > 0 ? 'rgb(35, 66, 53)' : 'rgb(68, 47, 47)'} 2px 2px 0px`, "font-size": "16px" }}>{item().itemOnlyIDs.durabilityModifier > 0 ? '+' : ''}{item().itemOnlyIDs.durabilityModifier / 1000}</div>
                  </div>
                </Show>
                <For each={getItemOnlyIds(item())}>
                  {([key, val]: [string, any]) => {
                    let displayVal = Number(val);
                    const formattedKey = formatIdName(key);
                    const isReversed = REVERSED_IDS.has(key) || REVERSED_IDS.has(formattedKey);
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
                        <div class="flex-1 break-words whitespace-normal font-wynncraft" style={{ color: "rgb(252, 252, 252)", "text-shadow": "rgb(68, 68, 68) 2px 2px 0px", "font-size": formattedKey.length > 22 ? "14px" : "16px", "line-height": "1.15" }}>
                          {formattedKey}
                        </div>
                        <div class="shrink-0 text-right whitespace-nowrap font-wynncraft" style={{ color: color, "text-shadow": `${shadow} 2px 2px 0px`, "font-size": "16px" }}>
                          {prefix}{displayVal}
                        </div>
                      </div>
                    );
                  }}
                </For>
                <Show when={item().consumableOnlyIDs && (item().consumableOnlyIDs.duration !== 0 || item().consumableOnlyIDs.charges !== 0)}>
                  <Show when={getItemOnlyIds(item()).length > 0 || (item().itemOnlyIDs && item().itemOnlyIDs.durabilityModifier !== undefined)}>
                    <div class="mx-auto w-[240px] h-[12px] flex justify-center my-[8px]" style={{ "-webkit-mask-image": "url('/wynncraft/Items/line.webp')", "-webkit-mask-size": "contain", "-webkit-mask-repeat": "no-repeat", "-webkit-mask-position": "center", "background-color": theme().tag1 }}></div>
                  </Show>
                  <div class="flex flex-row justify-between items-start w-full my-0 leading-snug">
                    <div class="capitalize mt-[2px] font-wynncraft" style={{ color: "rgb(252, 252, 252)", "text-shadow": "rgb(68, 68, 68) 2px 2px 0px", "font-size": "16px" }}>Duration</div>
                    <div class="flex flex-col items-end gap-[2px]">
                      <Show when={item().consumableOnlyIDs.duration !== 0}>
                        <span class="font-wynncraft" style={{ color: item().consumableOnlyIDs.duration > 0 ? "rgb(131, 247, 198)" : "rgb(255, 176, 176)", "text-shadow": item().consumableOnlyIDs.duration > 0 ? "rgb(35, 66, 53) 2px 2px 0px" : "rgb(68, 47, 47) 2px 2px 0px", "font-size": "16px", "line-height": "1" }}>
                          {item().consumableOnlyIDs.duration > 0 ? `+${item().consumableOnlyIDs.duration}` : item().consumableOnlyIDs.duration}
                        </span>
                      </Show>
                      <Show when={item().consumableOnlyIDs.charges !== 0}>
                        <span class="font-wynncraft" style={{ color: item().consumableOnlyIDs.charges > 0 ? "rgb(131, 247, 198)" : "rgb(255, 176, 176)", "text-shadow": item().consumableOnlyIDs.charges > 0 ? "rgb(35, 66, 53) 2px 2px 0px" : "rgb(68, 47, 47) 2px 2px 0px", "font-size": "16px", "line-height": "1" }}>
                          {item().consumableOnlyIDs.charges > 0 ? `+${item().consumableOnlyIDs.charges}` : item().consumableOnlyIDs.charges}
                        </span>
                      </Show>
                    </div>
                  </div>
                </Show>
              </div>
              <div class="mx-auto w-[240px] h-[12px] flex justify-center my-[8px]" style={{ "-webkit-mask-image": "url('/wynncraft/Items/line.webp')", "-webkit-mask-size": "contain", "-webkit-mask-repeat": "no-repeat", "-webkit-mask-position": "center", "background-color": theme().tag1 }}></div>
            </Show>
          </div>
        </Show>

        {/* --- ARMOUR/WEAPON/CRAFTED SPECIFIC BODY --- */}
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
            <Show when={item().base || item().damage || item().dps || item().averageDps || item().dpsRange || item().earthDefence || item().base?.baseEarthDefence}>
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
                    {renderDmg('neutral', item().base?.baseDamage || item().damage, item().base?.baseDamageLow)}
                    {renderDmg('earth', item().base?.baseEarthDamage || item().base?.earthDamage || item().earthDamage)}
                    {renderDmg('thunder', item().base?.baseThunderDamage || item().base?.thunderDamage || item().thunderDamage)}
                    {renderDmg('water', item().base?.baseWaterDamage || item().base?.waterDamage || item().waterDamage)}
                    {renderDmg('fire', item().base?.baseFireDamage || item().base?.fireDamage || item().fireDamage)}
                    {renderDmg('air', item().base?.baseAirDamage || item().base?.airDamage || item().airDamage)}
                  </Show>
                  <Show when={!typeInfo().isWeapon && !isIngredient() && typeInfo().type !== 'potion' && typeInfo().type !== 'scroll' && typeInfo().type !== 'food' && typeInfo().type !== 'consumable'}>
                    {renderDef('earth', item().base?.baseEarthDefence || item().earthDefence)}
                    {renderDef('thunder', item().base?.baseThunderDefence || item().thunderDefence)}
                    {renderDef('water', item().base?.baseWaterDefence || item().waterDefence)}
                    {renderDef('fire', item().base?.baseFireDefence || item().fireDefence)}
                    {renderDef('air', item().base?.baseAirDefence || item().airDefence)}
                  </Show>
                </div>
              </div>
            </Show>
            <Show when={!typeInfo().isWeapon && !isIngredient() && typeInfo().type !== 'potion' && typeInfo().type !== 'scroll' && typeInfo().type !== 'food' && typeInfo().type !== 'consumable' && healthVal()}>
              <div class="mx-auto w-[240px] h-[12px] flex justify-center my-[8px]" style={{ "-webkit-mask-image": "url('/wynncraft/Items/line.webp')", "-webkit-mask-size": "contain", "-webkit-mask-repeat": "no-repeat", "-webkit-mask-position": "center", "background-color": theme().tag1 }}></div>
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
            <Show when={level() > 0 || item().classRequirement}>
              <Show when={level() > 0}>
                <div class="flex items-center gap-[8px] mb-[6px]">
                  <span class="font-wynncraft" style={{ color: "rgb(252, 252, 252)", "text-shadow": "rgb(68, 68, 68) 2px 2px 0px", "font-size": "16px" }}>
                    {typeInfo().type === 'tome' ? "Level Minimum" : "Combat Level"}
                  </span>
                  <span class="ml-auto font-wynncraft" style={{ color: theme().tag2, "text-shadow": `${theme().shadow} 2px 2px 0px`, "font-size": "16px" }}>{level()}</span>
                </div>
              </Show>
              {/* --- CRAFTED SPECIFIC STATS --- */}
              <Show when={item().rarity === 'crafted' || item().tier === 'Crafted'}>
                <Show when={item().itemOnlyIDs && item().itemOnlyIDs.durabilityModifier !== undefined}>
                  <div class="flex items-center gap-[8px] mb-[6px]">
                    <span class="font-wynncraft" style={{ color: "rgb(252, 252, 252)", "text-shadow": "rgb(68, 68, 68) 2px 2px 0px", "font-size": "16px" }}>Durability</span>
                    <span class="ml-auto font-wynncraft" style={{ color: theme().tag2, "text-shadow": `${theme().shadow} 2px 2px 0px`, "font-size": "16px" }}>{Math.max(1, Math.floor(item().itemOnlyIDs.durabilityModifier / 1000))}</span>
                  </div>
                </Show>
                <Show when={item().consumableOnlyIDs && item().consumableOnlyIDs.duration !== undefined}>
                  <div class="flex items-center gap-[8px] mb-[6px]">
                    <span class="font-wynncraft" style={{ color: "rgb(252, 252, 252)", "text-shadow": "rgb(68, 68, 68) 2px 2px 0px", "font-size": "16px" }}>Duration</span>
                    <span class="ml-auto font-wynncraft" style={{ color: theme().tag2, "text-shadow": `${theme().shadow} 2px 2px 0px`, "font-size": "16px" }}>{item().consumableOnlyIDs.duration} s.</span>
                  </div>
                </Show>
                <Show when={item().consumableOnlyIDs && item().consumableOnlyIDs.charges !== undefined}>
                  <div class="flex items-center gap-[8px] mb-[6px]">
                    <span class="font-wynncraft" style={{ color: "rgb(252, 252, 252)", "text-shadow": "rgb(68, 68, 68) 2px 2px 0px", "font-size": "16px" }}>Charges</span>
                    <span class="ml-auto font-wynncraft" style={{ color: theme().tag2, "text-shadow": `${theme().shadow} 2px 2px 0px`, "font-size": "16px" }}>{item().consumableOnlyIDs.charges}</span>
                  </div>
                </Show>
              </Show>
              <Show when={item().classRequirement}>
                <div class="flex flex-row justify-between items-center mb-[6px]">
                  <span class="font-wynncraft" style={{ color: "rgb(252, 252, 252)", "text-shadow": "rgb(68, 68, 68) 2px 2px 0px", "font-size": "16px" }}>Class Type</span>
                  <span class="font-wynncraft" style={{ color: "rgb(174, 174, 174)", "text-shadow": "rgb(46, 46, 46) 2px 2px 0px", "font-size": "16px" }}>{item().classRequirement}</span>
                </div>
              </Show>
              <div class="mx-auto w-[240px] h-[12px] flex justify-center my-[8px]" style={{ "-webkit-mask-image": "url('/wynncraft/Items/line.webp')", "-webkit-mask-size": "contain", "-webkit-mask-repeat": "no-repeat", "-webkit-mask-position": "center", "background-color": theme().tag1 }}></div>
            </Show>
          </div>
        </Show>

        {/* ALL: IDENTIFICATIONS */}
        <Show when={item().identifications && Object.keys(item().identifications).length > 0}>
          <div class="flex flex-col w-full flex-1 gap-y-[4px]">
            <For each={getIdentifications(item().identifications)}>
              {([key, val]: [string, any]) => {
                let valStr = "";
                let prefix = "";
                let checkVal = 0;
                const suffix = getStatSuffix(key);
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
                const formattedKey = formatIdName(key);
                const isReversed = REVERSED_IDS.has(key) || REVERSED_IDS.has(formattedKey);
                let color = 'rgb(252, 252, 252)';
                let shadow = 'rgb(68, 68, 68)';
                if (checkVal > 0) {
                  color = isReversed ? 'rgb(255, 176, 176)' : 'rgb(131, 247, 198)';
                  shadow = isReversed ? 'rgb(35, 66, 53)' : 'rgb(68, 47, 47)';
                } else if (checkVal < 0) {
                  color = isReversed ? 'rgb(131, 247, 198)' : 'rgb(255, 176, 176)';
                  shadow = isReversed ? 'rgb(35, 66, 53)' : 'rgb(68, 47, 47)';
                }
                return (
                  <div class="flex flex-row justify-between items-center w-full my-[1px] gap-[8px]">
                    <div class="flex-1 break-words whitespace-normal font-wynncraft" style={{ color: "rgb(252, 252, 252)", "text-shadow": "rgb(68, 68, 68) 2px 2px 0px", "font-size": formattedKey.length > 22 ? "14px" : "16px", "line-height": "1.15" }}>
                      {formattedKey}
                    </div>
                    <div class="shrink-0 text-right whitespace-nowrap font-wynncraft" style={{ color: color, "text-shadow": `${shadow} 2px 2px 0px`, "font-size": "16px" }}>
                      {prefix}{valStr}
                    </div>
                  </div>
                );
              }}
            </For>
          </div>
          <Show when={isIngredient() && hasEffectiveness(item())}>
            <div class="mx-auto w-[240px] h-[12px] flex justify-center my-[8px]" style={{ "-webkit-mask-image": "url('/wynncraft/Items/line.webp')", "-webkit-mask-size": "contain", "-webkit-mask-repeat": "no-repeat", "-webkit-mask-position": "center", "background-color": theme().tag1 }}></div>
          </Show>
        </Show>

        {/* INGREDIENTS ONLY: EFFECTIVENESS GRID */}
        <Show when={isIngredient() && hasEffectiveness(item())}>
          {renderEffectiveness()}
        </Show>

        {/* ITEMS ONLY: POWDER SLOTS & MAJOR IDS */}
        <Show when={!isIngredient() && (item().powderSlots || (item().majorIds && Object.keys(item().majorIds).length > 0))}>
          <div class="pt-[16px] mt-auto">
            <Show when={item().powderSlots}>
              <div class="flex flex-row justify-between mb-[8px]">
                <span class="font-wynncraft" style={{ color: "rgb(174, 174, 174)", "text-shadow": "rgb(46, 46, 46) 2px 2px 0px", "font-size": "16px" }}>Powder Slots</span>
                <div class="flex flex-row gap-[10px]">
                  <span class="font-wynncraft" style={{ color: "rgb(252, 252, 252)", "text-shadow": "rgb(68, 68, 68) 2px 2px 0px", "font-size": "16px" }}>{item().powderSlots}</span>
                </div>
              </div>
            </Show>
            <Show when={item().majorIds}>
              <For each={getMajorIds(item().majorIds)}>
                {([majorKey, majorDesc]: [string, any]) => {
                  const cleanId = majorKey.toLowerCase().replace(/[^a-z0-9]/g, '');
                  const db = globalState.majid || {};
                  const safeId = Object.keys(db).find(k => k.toLowerCase().replace(/[^a-z0-9]/g, '') === cleanId);
                  let actualDescription = typeof majorDesc === 'string' && majorDesc.length > 5 ? majorDesc : formatIdName(majorKey);
                  if (safeId && db[safeId] && db[safeId].description) {
                    actualDescription = db[safeId].description;
                  }
                  actualDescription = formatWynnText(actualDescription);
                  return (
                    <div class="mt-[16px] mb-[6px]">
                      <div style={{ "font-size": "15px" }} class="flex items-start leading-tight">
                        <span class="relative w-[14px] h-[14px] mr-[8px] shrink-0 mt-[2px]">
                          <span class="absolute inset-0" style={{ "-webkit-mask-image": "url('/wynncraft/Items/major.webp')", "-webkit-mask-size": "contain", "-webkit-mask-repeat": "no-repeat", "-webkit-mask-position": "center", "background-color": theme().shadow, transform: "translate(2px, 2px)" }}></span>
                          <span class="absolute inset-0" style={{ "-webkit-mask-image": "url('/wynncraft/Items/major.webp')", "-webkit-mask-size": "contain", "-webkit-mask-repeat": "no-repeat", "-webkit-mask-position": "center", "background-color": theme().tag2 }}></span>
                        </span>
                        <div>
                          <span class="uppercase font-bold font-five" style={{ color: theme().tag2, "text-shadow": `${theme().shadow} 2px 2px 0px`, "margin-right": "6px" }}>
                            {formatIdName(majorKey)}:
                          </span>
                          <span
                            class="font-wynncraft"
                            style={{ color: "rgb(174, 174, 174)", "text-shadow": "rgb(46, 46, 46) 2px 2px 0px", "line-height": "1.3" }}
                            innerHTML={actualDescription}
                          />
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