import { createSignal, Show, For } from 'solid-js';
import { ChevronDown, Wrench, Sparkles, MapPin, Info } from 'lucide-solid';

// Gathering tool tiers
const TOOL_TIERS = [
  { tier: 1, name: 'Wooden', min: 1, next: 5, source: 'Tool Merchant (4 Emeralds)' },
  { tier: 2, name: 'Stone', min: 5, next: 15, source: 'Tool Merchant (12 Emeralds)' },
  { tier: 3, name: 'Copper', min: 15, next: 25, source: 'Dungeon Merchant (Decrepit Sewers / Infested Pit)' },
  { tier: 4, name: 'Bronze', min: 25, next: 35, source: 'Dungeon Merchant (Underworld Crypt / Timelost Sanctum)' },
  { tier: 5, name: 'Golden', min: 35, next: 45, source: 'Dungeon Merchant (Sand-Swept Tomb)' },
  { tier: 6, name: 'Iron', min: 45, next: 55, source: 'Dungeon Merchant (Ice Barrows)' },
  { tier: 7, name: 'Steel', min: 55, next: 65, source: 'Dungeon Merchant (Undergrowth Ruins)' },
  { tier: 8, name: 'Cobalt', min: 65, next: 75, source: "Dungeon Merchant (Galleon's Graveyard)" },
  { tier: 9, name: 'Diamond', min: 75, next: 85, source: 'Dungeon Merchant (The Forgery)' },
  { tier: 10, name: 'Molten', min: 85, next: 95, source: 'Dungeon Merchant (The Forgery)' },
  { tier: 11, name: 'Void', min: 95, next: 105, source: 'Dungeon Merchant (The Forgery)' },
  { tier: 12, name: 'Dernic', min: 105, next: 115, source: 'Dungeon Merchant (The Forgery / Eldritch Outlook)' },
  { tier: 13, name: 'Titanium', min: 115, next: 133, source: 'Item Upgrader (7x Eldritch Outlook Fragments + 1 T12 Tool)' },
];

type Spot = { n?: string; c?: string; p: string; m?: string; note?: string };
type Mat = { name: string; level: string; tool: string; spots: Spot[] };
type LootEntry = { name: string; chance: string; kind: string };
type LootTable = { title: string; entries: LootEntry[] };
type SpecialNode = {
  place: string;
  map: string;
  mapNote: string;
  materials: string[];
  tool: string;
  level: string;
  refine: string;
  lootText?: string;
  lootTables?: LootTable[];
};

const KIND_COLORS: Record<string, string> = {
  'Material': 'text-emerald-400',
  'Meta-Ingredient': 'text-fuchsia-400',
  'Consumable': 'text-pink-400',
  'Key': 'text-cyan-400',
  'Trinket': 'text-amber-400',
};

const MOB_COLORS: Record<string, string> = {
  'None': 'text-[#55ff55]',
  'Very Low': 'text-[#9dff9d]',
  'Low': 'text-[#ffff55]',
  'Medium': 'text-[#ffaa00]',
  'High': 'text-[#ff7777]',
  'Very High': 'text-[#ff5555]',
};

// GATHERING DATABASE
const WOODCUTTING: Mat[] = [
  { name: 'Oak', level: '0-9', tool: 'T1 Axe (1-5)', spots: [{ n: '80+■', c: '-198 71 -1535', p: 'Nivla Forest', m: 'Low' }] },
  { name: 'Birch', level: '10-19', tool: 'T2 Axe (5-15)', spots: [{ n: '50+■', c: '280 67 -1586', p: 'Detlas Suburbs', m: 'Medium' }] },
  { name: 'Willow', level: '20-29', tool: 'T3 Axe (15-25)', spots: [{ n: '30+■', c: '206 53 -1884', p: 'Nemract Outskirts', m: 'Low' }] },
  { name: 'Acacia', level: '30-39', tool: 'T4 Axe (25-35)', spots: [{ n: '30+■', c: '705 70 -2096', p: 'Tribal town Upper Savannah', m: 'Medium' }, { n: '20+■', c: '828 72 -1610', p: 'Lower Savannah', m: 'Low' }] },
  { name: 'Spruce', level: '40-49', tool: 'T5 Axe (35-45)', spots: [{ n: '60+■', c: '117 70 -863', p: 'Nesaak', m: 'Low' }] },
  { name: 'Jungle', level: '50-59', tool: 'T6 Axe (45-55)', spots: [{ n: '50+■', c: '-621 99 -690', p: 'Troms Jungle, Dernel Jungle', m: 'High' }, { n: '20+■', c: '-644 -3122', p: 'Pirate Island', m: 'None' }] },
  { name: 'Dark', level: '60-69', tool: 'T7 Axe (55-65)', spots: [{ n: '120+■', c: '-1162 44 -5341', p: 'Dark Forest', m: 'High' }, { n: '20+■', c: '-1022 53 -5230', p: 'Dark Forest', m: 'Very Low' }] },
  { name: 'Light', level: '70-79', tool: 'T8 Axe (65-75)', spots: [{ n: '200+■', c: '-950 47 -4913', p: 'Light Forest', m: 'Very High' }] },
  { name: 'Pine', level: '80-89', tool: 'T9 Axe (75-85)', spots: [{ n: '200+■', c: '629 90 -5224', p: 'The Canyon of The Lost', m: 'Very High' }, { n: '26■', c: '646 78 -5057', p: 'Thesead', m: 'None' }] },
  { name: 'Avo', level: '90-99', tool: 'T10 Axe (85-95)', spots: [{ n: '60+■', c: '-1834 114 -2935', p: 'Corkus Forest', m: 'High' }] },
  { name: 'Sky', level: '100-104', tool: 'T11 Axe (95-105)', spots: [{ n: '18■', c: '1316 66 -4660', p: 'Wybel Island', m: 'Low' }, { n: '17■', c: '769 100 -4642', p: 'Kandon-Beda', m: 'None' }] },
  { name: 'Dernic', level: '105-109', tool: 'T12 Axe (105-115)', spots: [{ n: '45+■', c: '963 73 -633', p: 'Eyeball Forest', m: 'High' }] },
  { name: 'Maple', level: '110-114', tool: 'T12 Axe (105-115)', spots: [{ p: 'Auburn Forest (region-wide)', m: 'Low', note: 'Fruma' }] },
  { name: 'Redwood', level: '115+', tool: 'T13 Axe (115+)', spots: [{ p: 'Mistwoods (region-wide)', m: 'Low', note: 'Fruma' }] },
];

const MINING: Mat[] = [
  { name: 'Copper', level: '0-9', tool: 'T1 Pickaxe (1-5)', spots: [{ n: '10■', c: '-545 67 -1520', p: 'Emerald Trail', m: 'Low' }] },
  { name: 'Granite', level: '10-19', tool: 'T2 Pickaxe (5-15)', spots: [{ n: '20■', c: '785 86 -1242', p: 'Abandoned Mines', m: 'None' }, { n: '15■', c: '-880 112 -1315', p: 'Pigman Ravines', m: 'None' }] },
  { name: 'Gold', level: '20-29', tool: 'T3 Pickaxe (15-25)', spots: [{ n: '24■', c: '963 52 -2196', p: 'Desert West Upper', m: 'Very High' }] },
  { name: 'Sandstone', level: '30-39', tool: 'T4 Pickaxe (25-35)', spots: [{ n: '19■', c: '963 52 -2196', p: 'Desert West Upper', m: 'Very High' }, { n: '18■', c: '1480 94 -1420', p: 'Rymek East Mid', m: 'Very Low' }] },
  { name: 'Iron', level: '40-49', tool: 'T5 Pickaxe (35-45)', spots: [{ n: '20■', c: '-463 33 -386', p: 'Tower of Ascension', m: 'Low' }] },
  { name: 'Silver', level: '50-59', tool: 'T6 Pickaxe (45-55)', spots: [{ n: '18■', c: '-640 86 -1030', p: 'Temple of Legends', m: 'None' }] },
  { name: 'Cobalt', level: '60-69', tool: 'T7 Pickaxe (55-65)', spots: [{ n: '17■', c: '-625 25 -385', p: 'Dernel Jungle', m: 'High' }, { n: '13■', c: '-150 33 -5120', p: 'Lake Gylia', m: 'Low' }] },
  { name: 'Kanderstone', level: '70-79', tool: 'T8 Pickaxe (65-75)', spots: [{ n: '22■', c: '-790 53 -5380', p: 'Viscera Pits East', m: 'Medium' }, { n: '12■', c: '-790 110 -5637', p: 'Kander Mountains', m: 'None' }] },
  { name: 'Diamond', level: '80-89', tool: 'T9 Pickaxe (75-85)', spots: [{ n: '19■', c: '1540 62 -5340', p: 'Maex Resource Mine (+50% XP)', m: 'None' }] },
  { name: 'Molten', level: '90-99', tool: 'T10 Pickaxe (85-95)', spots: [{ n: '28■', c: '1540 62 -5340', p: 'Maex Resource Mine (+50% XP)', m: 'None' }] },
  { name: 'Voidstone', level: '100-104', tool: 'T11 Pickaxe (95-105)', spots: [{ n: '16■', c: '13695 115 -3950', p: 'The Void', m: 'Very Low' }] },
  { name: 'Dernic', level: '105-109', tool: 'T12 Pickaxe (105-115)', spots: [{ n: '15■', c: '650 94 -285', p: 'Forgotten Town (Ruined Olmic City)', m: 'None' }, { n: '14■', c: '485 93 -530', p: 'Grey Ruins', m: 'Very Low' }, { n: '13■', c: '660 84 -635', p: 'Ruined Olmic City', m: 'Very Low' }] },
  { name: 'Titanium', level: '110-114', tool: 'T12 Pickaxe (105-115)', spots: [
    { n: '57■', c: '-1612 37 -455', p: "Soosu's Depot (+13 Cinnabar)", m: 'None', note: 'Quest: Through the Pipes' },
    { n: '19■', c: '-1330 64 -1415', p: 'Timasca', m: 'Low' },
    { n: '13■', c: '-1040 64 -985', p: 'Timasca', m: 'Low' },
    { n: '11■', c: '-1820 64 -1320', p: 'Forts in Fall', m: 'Low' },
    { n: '10■', c: '-1760 64 -1650', p: 'Xima Valley', m: 'Low' },
    { n: '10■', c: '-1655 64 -1160', p: 'Royal Dam', m: 'Low' },
  ] },
  { name: 'Cinnabar', level: '115+', tool: 'T13 Pickaxe (115+)', spots: [
    { n: '15■', c: '-2290 69 -455', p: 'Water Processing Sector', m: 'None' },
    { n: '14■', c: '-2200 64 -540', p: 'Water Processing Sector', m: 'None' },
    { n: '13■', c: '-1612 37 -455', p: "Soosu's Depot (+57 Titanium)", m: 'None' },
    { n: '8■', c: '-1945 20 -570', p: 'Industrial Sector', m: 'Low' },
    { n: '7■', c: '-1250 64 -530', p: 'Fort Hegea', m: 'High' },
  ] },
];

const FARMING: Mat[] = [
  { name: 'Wheat', level: '0-9', tool: 'T1 Scythe (1-5)', spots: [{ n: '37■', c: '775 79 -5150', p: 'Thesead Suburbs', m: 'None' }, { n: '21■', c: '-685 54 -1925', p: 'Ragni Plains', m: 'Low' }] },
  { name: 'Barley', level: '10-19', tool: 'T2 Scythe (5-15)', spots: [{ n: '41■', c: '-1705 59 -5490', p: 'Olux', m: 'None' }, { n: '14■', c: '-516 102 -1298', p: 'Time Valley', m: 'Low' }] },
  { name: 'Oat', level: '20-29', tool: 'T3 Scythe (15-25)', spots: [{ n: '12■', c: '515 42 -2820', p: 'Durum Isles', m: 'Low' }] },
  { name: 'Malt', level: '30-39', tool: 'T4 Scythe (25-35)', spots: [{ n: '15■', c: '370 39 -2830', p: 'Durum Isles', m: 'Low' }] },
  { name: 'Hops', level: '40-49', tool: 'T5 Scythe (35-45)', spots: [{ n: '16■', c: '-1606 54 -5453', p: 'Lizardman Lake (Olux)', m: 'None' }, { n: '16■', c: '-1510 47 -4700', p: 'Entrance to Bucie', m: 'None' }, { n: '11■', c: '-1650 52 -4985', p: 'Iron Road', m: 'Low' }] },
  { name: 'Rye', level: '50-59', tool: 'T6 Scythe (45-55)', spots: [{ n: '17■', c: '-2065 53 -5470', p: 'Naga Lake', m: 'None' }, { n: '14■', c: '-2406 11 -6829', p: 'Resource Tunnels (+50% XP)', m: 'None' }] },
  { name: 'Millet', level: '60-69', tool: 'T7 Scythe (55-65)', spots: [{ n: '17■', c: '-734 44 -5030', p: 'Mesquis Tower', m: 'Medium' }, { n: '16■', c: '-1386 43 -4548', p: 'Fleris Trail', m: 'Low' }] },
  { name: 'Decay Roots', level: '70-79', tool: 'T8 Scythe (65-75)', spots: [{ n: '19■', c: '-730 44 -5040', p: 'Mesquis Tower', m: 'Medium' }, { n: '15■', c: '-515 49 -5420', p: 'Decayed Basin', m: 'High' }] },
  { name: 'Rice', level: '80-89', tool: 'T9 Scythe (75-85)', spots: [{ n: '55■', c: '80 42 -4838', p: 'Burning Farm', m: 'None' }, { n: '16■', c: '-820 49 -6120', p: 'Field of Life', m: 'Low' }] },
  { name: 'Sorghum', level: '90-99', tool: 'T10 Scythe (85-95)', spots: [{ n: '15■', c: '-1445 75 -2255', p: 'Southern Outpost', m: 'None' }, { n: '14■', c: '-1820 107 -3265', p: 'Avos Workshop', m: 'Low' }] },
  { name: 'Hemp', level: '100-104', tool: 'T11 Scythe (95-105)', spots: [{ n: '14■', c: '1215 136 -4525', p: 'Sky Island Ascent', m: 'Low' }, { n: '10■', c: '855 86 -4515', p: 'Kandon-Beda', m: 'None' }] },
  { name: 'Dernic Seed', level: '105-109', tool: 'T12 Scythe (105-115)', spots: [{ n: '20■', c: '1090 135 -1135', p: 'Void Valley', m: 'None' }, { n: '7■', c: '1170 102 -1055', p: 'Gateway to Nothing', m: 'None' }] },
  { name: 'Jute', level: '110-114', tool: 'T12 Scythe (105-115)', spots: [{ n: '18■', c: '-1830 64 -875', p: 'Residence Sector', m: 'Low' }, { n: '17■', c: '-2080 64 -760', p: 'Agricultural Sector', m: 'Low' }, { n: '10■', c: '-1935 64 -670', p: 'Industrial Sector', m: 'Low' }] },
  { name: 'Heather', level: '115+', tool: 'T13 Scythe (115+)', spots: [{ n: '13■', c: '-1605 64 -1070', p: "Citadel's Shadow", m: 'Low' }, { n: '9■', c: '-1130 64 -1045', p: 'Feuding Houses', m: 'Low' }, { n: '7■', c: '-970 64 -1340', p: "Citadel's Shadow", m: 'Low' }] },
];

const FISHING: Mat[] = [
  { name: 'Gudgeon', level: '0-9', tool: 'T1 Rod (1-5)', spots: [{ n: '11■', c: '-635 -1540', p: 'Emerald Trail (Gudgeon Lake)', m: 'Very Low' }] },
  { name: 'Trout', level: '10-19', tool: 'T2 Rod (5-15)', spots: [{ n: '16■', c: '48 -1569', p: 'Nivla Forest Bridge', m: 'Low' }] },
  { name: 'Salmon', level: '20-29', tool: 'T3 Rod (15-25)', spots: [{ n: '25■', c: '-690 -1320', p: "Top of Pigmen's Ravine", m: 'None' }] },
  { name: 'Carp', level: '30-39', tool: 'T4 Rod (25-35)', spots: [{ n: '18■', c: '1190 -2245', p: 'Almuj river waterfall source', m: 'None' }, { n: '10■', c: '1300 -1865', p: 'Sand Swept Tomb', m: 'Low' }] },
  { name: 'Icefish', level: '40-49', tool: 'T5 Rod (35-45)', spots: [{ n: '45■', c: '1135 -3385', p: 'Icy Island', m: 'None' }, { n: '11■', c: '-225 -460', p: 'Lusuco river', m: 'Medium' }] },
  { name: 'Piranha', level: '50-59', tool: 'T6 Rod (45-55)', spots: [{ n: '15■', c: '-640 -915', p: 'The City of Troms lake', m: 'None' }, { n: '9■', c: '-2044 -5390', p: 'Resource Tunnels (+50% XP)', m: 'None' }] },
  { name: 'Koi', level: '60-69', tool: 'T7 Rod (55-65)', spots: [{ n: '22■', c: '-610 -505', p: 'Dernel Jungle Lower', m: 'Medium' }, { n: '12■', c: '-620 -530', p: 'Dernel Jungle', m: 'Medium' }] },
  { name: 'Gylia Fish', level: '70-79', tool: 'T8 Rod (65-75)', spots: [{ n: '110■', c: '-205 -5170', p: 'Lake Gylia (all around edge)', m: 'Very Low' }] },
  { name: 'Bass', level: '80-89', tool: 'T9 Rod (85-95)', spots: [{ n: '36■', c: '-1835 -2220', p: 'Relos Bay / Phinas Farm', m: 'None' }, { n: '14■', c: '-1225 -3100', p: 'Corkus Island', m: 'None' }] },
  { name: 'Molten Eel', level: '90-99', tool: 'T10 Rod (85-95)', spots: [{ n: '11■', c: '1455 -5550', p: 'Lava Lake', m: 'None' }] },
  { name: 'Starfish', level: '100-104', tool: 'T11 Rod (95-105)', spots: [{ n: '12■', c: '760 -4365', p: 'Kandon-Beda / Molten Reach', m: 'None' }] },
  { name: 'Dernic Fish', level: '105-109', tool: 'T12 Rod (105-115)', spots: [{ n: '23■', c: '985 -1090', p: 'Toxic Caves', m: 'Medium' }, { n: '10■', c: '1060 -920', p: 'Toxic Drip', m: 'Low' }] },
  { name: 'Sturgeon', level: '110-114', tool: 'T12 Rod (105-115)', spots: [{ n: '9■', c: '-1725 64 -1635', p: 'Xima Valley', m: 'Low' }, { n: '9■', p: 'Royal Dam', m: 'Low' }, { n: '8■', p: 'Festival Grounds', m: 'Low' }] },
  { name: 'Mahseer', level: '115+', tool: 'T13 Rod (115+)', spots: [{ n: '6■', c: '-1220 64 -1295', p: 'Lake Rieke', m: 'Low' }, { n: '6■', p: 'Lake Gitephe', m: 'Low' }, { n: '3■', p: 'Hyloch', m: 'Low' }] },
];

// SPECIAL NODES
const SPECIAL_NODES: SpecialNode[] = [
  {
    place: 'Molten Heights',
    map: '/wynncraft/Items/Special%20Nodes/Molten%20Heights.png',
    mapNote: 'A map of all Flerisi Trees/Trunks in the Molten Heights. The greens are the Trunks, the blues are the ones down and the cyans are the upper ones.',
    materials: ['Smouldering Wood (Flerisi Trees) - 120s Cooldown', 'Smouldering Chunk (Flerisi Trunks) - 90s Cooldown'],
    tool: 'T10 Axe',
    level: '85',
    refine: 'Maex - 1446 -5263 (Maex Refinery Machine)',
    lootTables: [
      {
        title: 'Products from Unrefined Smouldering Wood',
        entries: [
          { name: 'Charcoal Lump', chance: '~47%', kind: 'Material' },
          { name: 'Igneous Thread', chance: '~38%', kind: 'Material' },
          { name: 'Flerisi Bark', chance: '~14%', kind: 'Material' },
          { name: 'Amber-Encased Fleris', chance: '~1%', kind: 'Material' },
        ]
      },
      {
        title: 'Products from Unrefined Smouldering Chunk',
        entries: [
          { name: 'Chunky Ash', chance: '~51%', kind: 'Material' },
          { name: 'Obsidian Shards', chance: '~34%', kind: 'Material' },
          { name: 'Flerisi Bark', chance: '~14%', kind: 'Material' },
          { name: 'Searing Heartwood', chance: '~1%', kind: 'Material' },
        ]
      },
    ]
  },
  {
    place: 'Jofash Docks',
    map: '/wynncraft/Items/Special%20Nodes/Jofash%20Docks.png',
    mapNote: 'A map of all Abyssal Matter gathering nodes in the vicinity of Jofash Docks',
    materials: ['Abyssal Matter (undersea debris) - 180s Cooldown'],
    tool: 'T10 Rod',
    level: '90',
    refine: 'AUTO CONVERT',
    lootText: 'You get one of these automatically',
    lootTables: [
      {
        title: 'Products from Abyssal Matter',
        entries: [
          { name: 'Twisted Coral', chance: '~40%', kind: 'Material' },
          { name: 'Sunken Scales', chance: '~37%', kind: 'Material' },
          { name: "Angler's Light", chance: '~10%', kind: 'Material' },
          { name: 'Deepborn Scavenger', chance: '~9%', kind: 'Material' },
          { name: 'Bioluminescent Blood', chance: '~2%', kind: 'Material' },
          { name: 'Epipelagic Eye', chance: '~1%', kind: 'Material' },
          { name: 'Fathomflooded Flesh', chance: '~1%', kind: 'Material' },
          { name: "Depthseeker's Boon", chance: '~0.2%', kind: 'Consumable' },
        ]
      },
    ]
  },
  {
    place: 'The Void',
    map: '/wynncraft/Items/Special%20Nodes/The%20Void.png',
    mapNote: 'A map of all Voidgloom gathering nodes in the Void (excluding Voidstone Sanctuary, the darker ones are upside down)',
    materials: ['Gloomy Rose (Voidgloom) - 180s Cooldown'],
    tool: 'T12 Scythe',
    level: '105',
    refine: 'The Void - 14078 -4239 (The Hoarder)',
    lootTables: [
      {
        title: 'Products from Gloomy Rose',
        entries: [
          { name: 'Withered Root', chance: '~25%', kind: 'Material' },
          { name: 'Void Essence', chance: '~25%', kind: 'Material' },
          { name: 'Impure Nullity', chance: '~12.5%', kind: 'Material' },
          { name: 'Essence of Dissolution', chance: '~12.5%', kind: 'Material' },
          { name: 'Psionic Quill', chance: '~5%', kind: 'Material' },
          { name: 'Peculiar Oddity', chance: '~4.5%', kind: 'Material' },
          { name: 'Remnant of the Ruined', chance: '~0.5%', kind: 'Material' },
          { name: 'Voidtossed Memory', chance: '~0.5%', kind: 'Material' },
          { name: 'Purified Void Essence', chance: '~5%', kind: 'Consumable' },
          { name: 'Perfectly Generic Item', chance: '~4%', kind: 'Consumable' },
          { name: 'Void Vodka', chance: '~3%', kind: 'Consumable' },
          { name: 'Voidsoaked Quartz', chance: '~1%', kind: 'Key' },
          { name: 'Hopeful Lantern', chance: '~0.5%', kind: 'Trinket' },
        ]
      },
    ]
  },
  {
    place: 'Lutho',
    map: '/wynncraft/Items/Special%20Nodes/Lutho.png',
    mapNote: 'A map of all Larbonic Geodes in the Toxic Wastes. The orange pin is the level 110 Geode that spawns the Refusal of Death',
    materials: ['Foul Larbonic Shell (Larbonic Geodes) - 120s Cooldown'],
    tool: 'T12 Pickaxe',
    level: '105',
    refine: 'Eyeball Forest - 1075 -480 (Cancereater)',
    lootText: 'Items below AND also has a 30% chance to spawn a unique hostile mob that has rare and exclusive drops like "Eyes Yet Open"',
    lootTables: [
      {
        title: 'Products from Foul Larbonic Shell',
        entries: [
          { name: 'Crystallized Organ', chance: '~18.5%', kind: 'Material' },
          { name: 'Cystic Lard', chance: '~21%', kind: 'Material' },
          { name: 'Toxic Lumps', chance: '~21%', kind: 'Material' },
          { name: 'Lactic Acid Crystal', chance: '~16%', kind: 'Material' },
          { name: 'Larbonic Sheddings', chance: '~8%', kind: 'Material' },
          { name: 'Pluripotent Tissue', chance: '~6%', kind: 'Material' },
          { name: 'Giant Teratoma', chance: '~8%', kind: 'Material' },
          { name: 'Rejected Geode', chance: '~1%', kind: 'Material' },
          { name: 'Depurinated Genome', chance: '~0.5%', kind: 'Material' },
        ]
      },
    ]
  },
];

const TABS = [
  { id: 'Woodcutting', img: '/wynncraft/Filter/Gethering Type/Woodcutting.webp', color: '#22c55e' },
  { id: 'Mining', img: '/wynncraft/Filter/Gethering Type/Mining.webp', color: '#eab308' },
  { id: 'Farming', img: '/wynncraft/Filter/Gethering Type/Farming.webp', color: '#f97316' },
  { id: 'Fishing', img: '/wynncraft/Filter/Gethering Type/Fishing.webp', color: '#3b82f6' },
  { id: 'Special Nodes', img: '/wynncraft/Filter/Type/materials.webp', color: '#a855f7' },
];

const DATA: Record<string, Mat[]> = { Woodcutting: WOODCUTTING, Mining: MINING, Farming: FARMING, Fishing: FISHING };

const SpotLine = (props: { s: Spot }) => (
  <div class="flex flex-wrap items-baseline gap-x-2 leading-relaxed">
    <Show when={props.s.n}><span class="text-[#ffaa00] font-bold">[{props.s.n}]</span></Show>
    <Show when={props.s.c}><span class="text-white font-bold font-mono">{props.s.c}</span></Show>
    <span class="text-slate-300">{props.s.p}</span>
    <Show when={props.s.m}><span class={`${MOB_COLORS[props.s.m!] || 'text-slate-400'} font-semibold`}>[Mobs: {props.s.m}]</span></Show>
    <Show when={props.s.note}><span class="text-slate-500 italic">({props.s.note})</span></Show>
  </div>
);

export default function Materials(props: { primaryColor: string }) {
  const [tab, setTab] = createSignal('Woodcutting');
  const [showTiers, setShowTiers] = createSignal(false);

  return (
    <div class="h-full w-full animate-fade-in pb-12 flex flex-col gap-6">
      {/* HEADER */}
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-[#0f172a]/80 backdrop-blur-md border border-[#1e293b]/80 p-5 rounded-xl shadow-xl">
        <div class="flex items-center gap-4">
          <div class="p-3 rounded-lg shadow-inner text-white flex items-center justify-center" style={{ "background-color": `${props.primaryColor}33`, "border-color": props.primaryColor }}>
            <img src="/wynncraft/Filter/Type/materials.webp" class="w-7 h-7 object-contain drop-shadow-md" style={{"image-rendering":"pixelated"}} />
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
        <p><strong>Tip:</strong> It is highly recommended to reach Combat Level 120 before seriously grinding gathering and crafting, to unlock the highest tier resource nodes efficiently.</p>
      </div>

      {/* TOOL TIERS (toggleable list only - fully readable) */}
      <div class="bg-[#0f172a]/80 backdrop-blur-md border border-[#1e293b]/80 p-4 rounded-xl shadow-xl flex flex-col gap-3">
        <div class="flex items-center justify-between gap-3">
          <span class="flex items-center gap-2 text-sm font-bold text-white">
            <Wrench size={16} class="text-amber-400" /> Gathering Tool Tiers
          </span>
          <button onClick={() => setShowTiers(!showTiers())} class="flex items-center gap-1 text-xs font-bold text-slate-400 hover:text-white transition-colors shrink-0">
            <ChevronDown size={14} class={`transition-transform ${showTiers() ? 'rotate-180' : ''}`} />
            {showTiers() ? 'Hide Tool Tiers' : 'All Tool Tiers'}
          </button>
        </div>
        <Show when={showTiers()}>
          <div class="flex flex-col gap-1.5">
            <For each={TOOL_TIERS}>{(t) => (
              <div class="bg-[#111] border border-[#222] rounded px-3 py-2 flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
                <span class="font-black text-xs w-10 shrink-0" style={{ color: props.primaryColor }}>T{t.tier}</span>
                <span class="text-white font-bold text-xs w-20 shrink-0">{t.name}</span>
                <span class="text-slate-400 font-mono text-[11px] w-16 shrink-0">({t.min}{t.next <= 132 ? `-${t.next}` : '+'})</span>
                <span class="text-slate-400 text-[11px] italic leading-relaxed">{t.source}</span>
              </div>
            )}</For>
          </div>
        </Show>
      </div>

      {/* TABS */}
      <div class="flex flex-wrap gap-2">
        <For each={TABS}>{t => (
          <button
            onClick={() => setTab(t.id)}
            class={`flex items-center gap-2.5 px-4 py-2.5 rounded-xl border transition-all font-bold text-sm ${tab() === t.id ? 'bg-[#1e293b] text-white shadow-lg' : 'bg-[#0f172a]/60 border-[#1e293b] text-slate-400 hover:text-slate-200 hover:border-slate-600'}`}
            style={tab() === t.id ? { "border-color": t.color } : {}}
          >
            <img src={t.img} class="w-6 h-6 object-contain drop-shadow-sm" />
            {t.id}
          </button>
        )}</For>
      </div>

      {/* PROFESSION TABLES */}
      <Show when={tab() !== 'Special Nodes'}>
        <div class="bg-[#0f172a]/80 backdrop-blur-md border border-[#1e293b]/80 rounded-xl shadow-xl overflow-hidden">
          <div class="border-b border-[#1e293b] py-3 px-5 flex items-center gap-3" style={{ "background-color": `${TABS.find(x => x.id === tab())?.color}12` }}>
            <img src={TABS.find(x => x.id === tab())?.img} class="w-6 h-6 object-contain" />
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
                <For each={DATA[tab()] || []}>{(mat, idx) => (
                  <tr class={`border-b border-[#1e293b]/40 hover:bg-[#1e293b]/30 transition-colors align-top ${idx() % 2 === 0 ? 'bg-[#0f172a]/40' : 'bg-[#020617]/40'}`}>
                    <td class="py-2.5 pl-5 font-bold text-white">{mat.name}</td>
                    <td class="py-2.5 pr-4 text-xs font-mono flex flex-col gap-0.5">
                      <For each={mat.spots}>{s => <SpotLine s={s} />}</For>
                    </td>
                    <td class="py-2.5 text-slate-400 font-semibold text-xs">{mat.tool}</td>
                    <td class="py-2.5 pr-5 text-center font-bold font-mono text-[#55ff55]">{mat.level}</td>
                  </tr>
                )}</For>
              </tbody>
            </table>
          </div>
        </div>
      </Show>

      {/* SPECIAL NODES: map + caption + refine + loot tables */}
      <Show when={tab() === 'Special Nodes'}>
        <div class="grid grid-cols-1 xl:grid-cols-2 gap-6">
          <For each={SPECIAL_NODES}>{(node) => (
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
                  <For each={node.materials}>
                    {(line) => <span class="text-purple-200 font-bold text-xs">{line}</span>}
                  </For>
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
                              <span class={`font-bold ${KIND_COLORS[e.kind] || 'text-slate-400'}`}>{e.kind}</span>
                            </span>
                          </div>
                        )}
                      </For>
                    </div>
                  )}
                </For>
              </div>
            </div>
          )}</For>
        </div>
      </Show>
    </div>
  );
}