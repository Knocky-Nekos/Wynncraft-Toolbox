// src/engine/wynnText.ts
// Readable names for every identification, and a safe formatter for Wynncraft's
// markup-laden descriptions (ability tree, major IDs). No abbreviations shown.

const ELEMENT_PREFIX: Record<string, string> = {
  n: 'Neutral', e: 'Earth', t: 'Thunder', w: 'Water', f: 'Fire', a: 'Air'
};

// Full, human-readable labels. Covers BOTH the engine's short keys and the
// Wynncraft API's long keys, so any panel can call idLabel() directly.
export const ID_LABELS: Record<string, string> = {
  // skill points
  str: 'Strength', dex: 'Dexterity', int: 'Intelligence', def: 'Defence', agi: 'Agility',
  rawStrength: 'Strength', rawDexterity: 'Dexterity', rawIntelligence: 'Intelligence',
  rawDefence: 'Defence', rawDefense: 'Defence', rawAgility: 'Agility',
  strengthRequirement: 'Strength Requirement', dexterityRequirement: 'Dexterity Requirement',
  intelligenceRequirement: 'Intelligence Requirement', defenceRequirement: 'Defence Requirement',
  defenseRequirement: 'Defence Requirement', agilityRequirement: 'Agility Requirement',

  // health & regen
  hp: 'Health', hpBonus: 'Health', rawHealth: 'Health', health: 'Health',
  hprRaw: 'Health Regen', healthRegenRaw: 'Health Regen',
  hprPct: 'Health Regen %', healthRegen: 'Health Regen %',

  // mana
  mr: 'Mana Regen', manaRegen: 'Mana Regen',
  ms: 'Mana Steal', manaSteal: 'Mana Steal',
  maxMana: 'Max Mana',

  // life steal / poison / thorns
  ls: 'Life Steal', lifeSteal: 'Life Steal',
  poison: 'Poison', thorns: 'Thorns',

  // movement
  spd: 'Walk Speed', walkSpeed: 'Walk Speed',
  sprint: 'Sprint', sprintReg: 'Sprint Regen', sprintRegen: 'Sprint Regen',
  jh: 'Jump Height', jumpHeight: 'Jump Height',

  // damage
  mdPct: 'Main Attack Damage %', mainAttackDamage: 'Main Attack Damage %',
  mdRaw: 'Main Attack Damage', rawMainAttackDamage: 'Main Attack Damage',
  sdPct: 'Spell Damage %', spellDamage: 'Spell Damage %',
  sdRaw: 'Spell Damage', rawSpellDamage: 'Spell Damage',
  damPct: 'Damage %', damage: 'Damage %',
  damRaw: 'Damage', rawDamage: 'Damage',
  rDamPct: 'Elemental Damage %', elementalDamage: 'Elemental Damage %',
  rDamRaw: 'Elemental Damage', rawElementalDamage: 'Elemental Damage',
  rSdPct: 'Elemental Spell Damage %', elementalSpellDamage: 'Elemental Spell Damage %',
  rMdPct: 'Elemental Main Attack Damage %', elementalMainAttackDamage: 'Elemental Main Attack Damage %',
  rSdRaw: 'Elemental Spell Damage', rMdRaw: 'Elemental Main Attack Damage',
  critDamPct: 'Critical Damage Bonus', criticalDamageBonus: 'Critical Damage Bonus',
  atkTier: 'Attack Speed Tier', rawAttackSpeed: 'Attack Speed Tier',
  mainAttackRange: 'Main Attack Range',

  // elemental damage
  eDamPct: 'Earth Damage %', earthDamage: 'Earth Damage %',
  tDamPct: 'Thunder Damage %', thunderDamage: 'Thunder Damage %',
  wDamPct: 'Water Damage %', waterDamage: 'Water Damage %',
  fDamPct: 'Fire Damage %', fireDamage: 'Fire Damage %',
  aDamPct: 'Air Damage %', airDamage: 'Air Damage %',
  nDamPct: 'Neutral Damage %', neutralDamage: 'Neutral Damage %',
  eDamRaw: 'Earth Damage', tDamRaw: 'Thunder Damage', wDamRaw: 'Water Damage',
  fDamRaw: 'Fire Damage', aDamRaw: 'Air Damage', nDamRaw: 'Neutral Damage',

  // elemental defence - flat vs percentage, spelled out
  eDef: 'Earth Defence', tDef: 'Thunder Defence', wDef: 'Water Defence',
  fDef: 'Fire Defence', aDef: 'Air Defence',
  eDefPct: 'Earth Defence %', earthDefence: 'Earth Defence %', earthDefense: 'Earth Defence %',
  tDefPct: 'Thunder Defence %', thunderDefence: 'Thunder Defence %', thunderDefense: 'Thunder Defence %',
  wDefPct: 'Water Defence %', waterDefence: 'Water Defence %', waterDefense: 'Water Defence %',
  fDefPct: 'Fire Defence %', fireDefence: 'Fire Defence %', fireDefense: 'Fire Defence %',
  aDefPct: 'Air Defence %', airDefence: 'Air Defence %', airDefense: 'Air Defence %',
  rDefPct: 'Elemental Defence %', elementalDefence: 'Elemental Defence %', elementalDefense: 'Elemental Defence %',

  // spell costs
  spPct1: '1st Spell Cost %', spPct2: '2nd Spell Cost %', spPct3: '3rd Spell Cost %', spPct4: '4th Spell Cost %',
  '1stSpellCost': '1st Spell Cost %', '2ndSpellCost': '2nd Spell Cost %',
  '3rdSpellCost': '3rd Spell Cost %', '4thSpellCost': '4th Spell Cost %',
  spRaw1: '1st Spell Cost', spRaw2: '2nd Spell Cost', spRaw3: '3rd Spell Cost', spRaw4: '4th Spell Cost',
  raw1stSpellCost: '1st Spell Cost', raw2ndSpellCost: '2nd Spell Cost',
  raw3rdSpellCost: '3rd Spell Cost', raw4thSpellCost: '4th Spell Cost',

  // utility / loot  ← the abbreviations players could not read
  xpb: 'Combat Experience', combatExperience: 'Combat Experience',
  lb: 'Loot Bonus', lootBonus: 'Loot Bonus',
  lq: 'Loot Quality', lootQuality: 'Loot Quality',
  eSteal: 'Stealing', stealing: 'Stealing',
  expd: 'Exploding', exploding: 'Exploding',
  ref: 'Reflection', reflection: 'Reflection',
  healPct: 'Healing Efficiency', healingEfficiency: 'Healing Efficiency',
  weakenEnemy: 'Weaken Enemy', slowEnemy: 'Slow Enemy',

  // crafting / ingredients
  durabilityModifier: 'Durability', dura: 'Durability',
  duration: 'Duration', charges: 'Charges',
  powderSlots: 'Powder Slots', slots: 'Powder Slots',
  left: 'Effectiveness Left', right: 'Effectiveness Right',
  above: 'Effectiveness Above', under: 'Effectiveness Below',
  touching: 'Effectiveness Touching', notTouching: 'Effectiveness Not Touching'
};

const TITLE = (w: string) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase();

/** Readable label for any identification key - never an abbreviation. */
export function idLabel(key: string): string {
  const k = String(key || '');
  if (!k) return '';
  if (ID_LABELS[k]) return ID_LABELS[k];

  // elemental families the engine emits, e.g. eMdPct / tSdRaw / aDamAddMin
  const fam = k.match(/^([netwfa])(Md|Sd|Dam)(Pct|Raw|AddMin|AddMax)$/);
  if (fam) {
    const el = ELEMENT_PREFIX[fam[1]] || '';
    const kind = fam[2] === 'Md' ? 'Main Attack Damage' : fam[2] === 'Sd' ? 'Spell Damage' : 'Damage';
    const suffix = fam[3] === 'Pct' ? ' %' : fam[3] === 'AddMin' ? ' (min added)' : fam[3] === 'AddMax' ? ' (max added)' : '';
    return `${el} ${kind}${suffix}`.trim();
  }

  let cleaned = k.replace(/_/g, ' ').replace(/([a-z])([A-Z])/g, '$1 $2').replace(/([rR]aw)([0-9])/g, '$1 $2');
  cleaned = cleaned.replace(/\braw\b/gi, '').replace(/\s+/g, ' ').trim();
  return cleaned.split(' ').map(TITLE).join(' ');
}

/** Major ID / special identification name - underscores become spaces. */
export function majorLabel(key: string): string {
  const k = String(key || '');
  if (!k) return '';
  const cleaned = k.replace(/_/g, ' ').replace(/([a-z])([A-Z])/g, '$1 $2').replace(/\s+/g, ' ').trim();
  return cleaned.split(' ').map(TITLE).join(' ');
}

// ---------------------------------------------------------------------------
// DESCRIPTION FORMATTING
// Wynncraft descriptions arrive with </br>, <span class='tDam'>, &emsp; and
// [earth] markers. Render them as real formatting instead of raw code.
// ---------------------------------------------------------------------------
const CLASS_COLOR: Record<string, string> = {
  ndam: '#ffaa00', edam: '#55ff55', tdam: '#ffff55', wdam: '#55ffff', fdam: '#ff5555', adam: '#ffffff',
  'mc-white': '#ffffff', 'mc-yellow': '#ffff55', 'mc-gold': '#ffaa00',
  'mc-green': '#55ff55', 'mc-dark_green': '#00aa00',
  'mc-aqua': '#55ffff', 'mc-dark_aqua': '#00aaaa',
  'mc-red': '#ff5555', 'mc-dark_red': '#aa0000',
  'mc-light_purple': '#ff55ff', 'mc-dark_purple': '#aa00aa',
  'mc-blue': '#5555ff', 'mc-dark_blue': '#0000aa',
  'mc-gray': '#aaaaaa', 'mc-grey': '#aaaaaa', 'mc-dark_gray': '#555555', 'mc-black': '#000000'
};

const ELEMENT_GLYPH: Record<string, { glyph: string; color: string }> = {
  neutral: { glyph: '✣', color: '#ffaa00' },
  earth: { glyph: '✤', color: '#55ff55' },
  thunder: { glyph: '✦', color: '#ffff55' },
  water: { glyph: '❇', color: '#55ffff' },
  fire: { glyph: '✹', color: '#ff5555' },
  air: { glyph: '❋', color: '#ffffff' }
};

const TOKEN_RE = /<\/?[a-zA-Z][^>]*>|\[[a-zA-Z_]+\]|&[a-zA-Z#0-9]+;/g;

const escapeText = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** Safe HTML: only whitelisted colours, bold/italic and line breaks survive. */
export function formatWynnHtml(input: string): string {
  const src = String(input ?? '');
  if (!src) return '';
  let out = '';
  let last = 0;
  const stack: (string | null)[] = [];

  for (const m of src.matchAll(TOKEN_RE)) {
    const idx = m.index ?? 0;
    if (idx > last) out += escapeText(src.slice(last, idx));
    const tok = m[0];
    last = idx + tok.length;
    const lower = tok.toLowerCase();

    if (tok.startsWith('[')) {
      const el = ELEMENT_GLYPH[tok.slice(1, -1).toLowerCase()];
      if (el) out += `<span style="color:${el.color}">${el.glyph}</span>`;
      continue;
    }

    if (tok.startsWith('&')) {
      if (lower === '&emsp;') { out += '&emsp;'; continue; }
      if (lower === '&nbsp;') { out += '&nbsp;'; continue; }
      if (lower === '&amp;') { out += '&amp;'; continue; }
      if (lower === '&lt;') { out += '&lt;'; continue; }
      if (lower === '&gt;') { out += '&gt;'; continue; }
      if (lower === '&quot;') { out += '&quot;'; continue; }
      if (lower === '&#39;' || lower === '&apos;') { out += '&#39;'; continue; }
      out += escapeText(tok);
      continue;
    }

    if (/^<\/?br\s*\/?>$/.test(lower)) { out += '<br>'; continue; }

    if (lower.startsWith('<span')) {
      const cm = tok.match(/class\s*=\s*['"]?([^'"\s>]+)/i);
      const color = cm ? (CLASS_COLOR[cm[1].toLowerCase()] || null) : null;
      stack.push(color);
      if (color) out += `<span style="color:${color}">`;
      continue;
    }
    if (lower === '</span>') {
      if (stack.pop()) out += '</span>';
      continue;
    }
    if (lower === '<b>' || lower === '<strong>') { out += '<b>'; continue; }
    if (lower === '</b>' || lower === '</strong>') { out += '</b>'; continue; }
    if (lower === '<i>' || lower === '<em>') { out += '<i>'; continue; }
    if (lower === '</i>' || lower === '</em>') { out += '</i>'; continue; }
    // every other tag is dropped, its text is kept
  }

  if (last < src.length) out += escapeText(src.slice(last));
  while (stack.length) { if (stack.pop()) out += '</span>'; }
  return out;
}

/** Plain-text version for tooltips / titles. */
export function formatWynnPlain(input: string): string {
  return String(input ?? '')
    .replace(/<\/?br\s*\/?>/gi, '\n')
    .replace(/<[^>]*>/g, '')
    .replace(/\[[a-zA-Z_]+\]/g, '')
    .replace(/&emsp;/gi, '  ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&amp;/gi, '&')
    .replace(/[ \t]+\n/g, '\n')
    .trim();
}