import { unwrap } from 'solid-js/store';
import { globalState } from '../store/itemStore';

export const MOUNT_STATS = [
    "Speed", "Acceleration", "Altitude", "Energy", "Handling", "Toughness", "Boost", "Training"
];

export const MAT_CATEGORIES = ['Wood', 'Paper', 'Oil', 'String', 'Gem', 'Meat', 'Ingot', 'Grains'];

export interface MaterialMapping {
    name: string;
    tier: number;
    level: number;
    category: string;
}

export function getMountMaterials(maxLevel: number = 115): MaterialMapping[] {
    if (!globalState.isLoaded) return [];
    
    const items = Object.values(unwrap(globalState.ingredients) || {}).concat(Object.values(unwrap(globalState.items) || {}));
    const materials: MaterialMapping[] = [];
    
    for (const item of items) {
        const typeStr = item.type?.toLowerCase() || '';
        const subTypeStr = item.subType?.toLowerCase() || '';
        const level = item.requirements?.level || item.level || 1;
        
        if (level <= maxLevel && (typeStr === 'material' || subTypeStr === 'material')) {
            const name = String(item.displayName || item.name || item.internalName || '');
            const nameLower = name.toLowerCase();
            let matchedCat = '';
            
            if (nameLower.endsWith(' wood') || nameLower.endsWith(' plank')) matchedCat = 'Wood';
            else if (nameLower.endsWith(' paper')) matchedCat = 'Paper';
            else if (nameLower.endsWith(' meat')) matchedCat = 'Meat';
            else if (nameLower.endsWith(' oil')) matchedCat = 'Oil';
            else if (nameLower.endsWith(' grains') || nameLower.endsWith(' grain')) matchedCat = 'Grains';
            else if (nameLower.endsWith(' string')) matchedCat = 'String';
            else if (nameLower.endsWith(' ingot')) matchedCat = 'Ingot';
            else if (nameLower.endsWith(' gem')) matchedCat = 'Gem';

            if (matchedCat) {
                let tier = 0;
                if (item.tier === 'TIER_1' || item.tier === 1) tier = 1;
                else if (item.tier === 'TIER_2' || item.tier === 2) tier = 2;
                else if (item.tier === 'TIER_3' || item.tier === 3) tier = 3;

                materials.push({ name, tier, level, category: matchedCat });
            }
        }
    }
    
    const uniqueMaterials = Array.from(new Map(materials.map(m => [m.name, m])).values());
    return uniqueMaterials.sort((a, b) => b.level - a.level || b.tier - a.tier);
}

export function getBestMaterialObj(category: string, maxLevel: number) {
    const mats = getMountMaterials(maxLevel).filter(m => m.category === category);
    if (mats.length === 0) return null;
    return mats[0]; 
}

// Exact stat lookups scraped directly from the Wynncraft Wiki
const EXACT_STATS: Record<number, Record<string, Record<string, number>>> = {
    1: {
      Ingot: { Energy: 4, Toughness: 8 }, Gem: { Speed: 4, Energy: 2, Training: 6 },
      Wood: { Speed: 2, Acceleration: 6, Toughness: 4 }, Paper: { Altitude: 8, Boost: 4 },
      String: { Acceleration: 2, Handling: 4, Boost: 6 }, Grains: { Speed: 8, Altitude: 4 },
      Oil: { Altitude: 2, Handling: 6, Training: 4 }, Meat: { Acceleration: 4, Energy: 8 }
    },
    10: {
      Ingot: { Energy: 5, Toughness: 10 }, Gem: { Speed: 5, Energy: 2, Training: 8 },
      Wood: { Speed: 2, Acceleration: 8, Toughness: 5 }, Paper: { Altitude: 10, Boost: 5 },
      String: { Acceleration: 2, Handling: 5, Boost: 8 }, Grains: { Speed: 10, Altitude: 5 },
      Oil: { Altitude: 2, Handling: 8, Training: 5 }, Meat: { Acceleration: 5, Energy: 10 }
    },
    20: {
      Ingot: { Energy: 5, Toughness: 12 }, Gem: { Speed: 6, Energy: 3, Training: 9 },
      Wood: { Speed: 3, Acceleration: 9, Toughness: 6 }, Paper: { Altitude: 12, Boost: 5 },
      String: { Acceleration: 3, Handling: 6, Boost: 9 }, Grains: { Speed: 12, Altitude: 5 },
      Oil: { Altitude: 3, Handling: 9, Training: 6 }, Meat: { Acceleration: 5, Energy: 12 }
    },
    30: {
      Ingot: { Energy: 6, Toughness: 14 }, Gem: { Speed: 6, Energy: 3, Training: 11 },
      Wood: { Speed: 3, Acceleration: 11, Toughness: 6 }, Paper: { Altitude: 14, Boost: 6 },
      String: { Acceleration: 3, Handling: 6, Boost: 11 }, Grains: { Speed: 14, Altitude: 6 },
      Oil: { Altitude: 3, Handling: 11, Training: 6 }, Meat: { Acceleration: 6, Energy: 14 }
    },
    40: {
      Ingot: { Energy: 6, Toughness: 16 }, Gem: { Speed: 7, Energy: 3, Training: 12 },
      Wood: { Speed: 3, Acceleration: 12, Toughness: 7 }, Paper: { Altitude: 16, Boost: 6 },
      String: { Acceleration: 3, Handling: 7, Boost: 12 }, Grains: { Speed: 16, Altitude: 6 },
      Oil: { Altitude: 3, Handling: 12, Training: 7 }, Meat: { Acceleration: 6, Energy: 16 }
    },
    50: {
      Ingot: { Energy: 7, Toughness: 18 }, Gem: { Speed: 8, Energy: 4, Training: 14 },
      Wood: { Speed: 4, Acceleration: 14, Toughness: 8 }, Paper: { Altitude: 18, Boost: 7 },
      String: { Acceleration: 4, Handling: 8, Boost: 14 }, Grains: { Speed: 18, Altitude: 7 },
      Oil: { Altitude: 4, Handling: 14, Training: 8 }, Meat: { Acceleration: 7, Energy: 18 }
    },
    60: {
      Ingot: { Energy: 8, Toughness: 20 }, Gem: { Speed: 9, Energy: 4, Training: 15 },
      Wood: { Speed: 4, Acceleration: 15, Toughness: 9 }, Paper: { Altitude: 20, Boost: 8 },
      String: { Acceleration: 4, Handling: 9, Boost: 15 }, Grains: { Speed: 20, Altitude: 8 },
      Oil: { Altitude: 4, Handling: 15, Training: 9 }, Meat: { Acceleration: 8, Energy: 20 }
    },
    70: {
      Ingot: { Energy: 8, Toughness: 22 }, Gem: { Speed: 10, Energy: 4, Training: 17 },
      Wood: { Speed: 4, Acceleration: 17, Toughness: 10 }, Paper: { Altitude: 22, Boost: 8 },
      String: { Acceleration: 4, Handling: 10, Boost: 17 }, Grains: { Speed: 22, Altitude: 8 },
      Oil: { Altitude: 4, Handling: 17, Training: 10 }, Meat: { Acceleration: 8, Energy: 22 }
    },
    80: {
      Ingot: { Energy: 9, Toughness: 24 }, Gem: { Speed: 10, Energy: 4, Training: 18 },
      Wood: { Speed: 4, Acceleration: 18, Toughness: 10 }, Paper: { Altitude: 24, Boost: 9 },
      String: { Acceleration: 4, Handling: 10, Boost: 18 }, Grains: { Speed: 24, Altitude: 9 },
      Oil: { Altitude: 4, Handling: 18, Training: 10 }, Meat: { Acceleration: 9, Energy: 24 }
    },
    90: {
      Ingot: { Energy: 9, Toughness: 26 }, Gem: { Speed: 11, Energy: 5, Training: 20 },
      Wood: { Speed: 5, Acceleration: 20, Toughness: 11 }, Paper: { Altitude: 26, Boost: 9 },
      String: { Acceleration: 5, Handling: 11, Boost: 20 }, Grains: { Speed: 26, Altitude: 9 },
      Oil: { Altitude: 5, Handling: 20, Training: 11 }, Meat: { Acceleration: 9, Energy: 26 }
    },
    100: {
      Ingot: { Energy: 10, Toughness: 28 }, Gem: { Speed: 12, Energy: 5, Training: 21 },
      Wood: { Speed: 5, Acceleration: 21, Toughness: 12 }, Paper: { Altitude: 28, Boost: 10 },
      String: { Acceleration: 5, Handling: 12, Boost: 21 }, Grains: { Speed: 28, Altitude: 10 },
      Oil: { Altitude: 5, Handling: 21, Training: 12 }, Meat: { Acceleration: 10, Energy: 28 }
    },
    105: {
      Ingot: { Energy: 10, Toughness: 29 }, Gem: { Speed: 12, Energy: 5, Training: 22 },
      Wood: { Speed: 5, Acceleration: 22, Toughness: 12 }, Paper: { Altitude: 29, Boost: 10 },
      String: { Acceleration: 5, Handling: 12, Boost: 22 }, Grains: { Speed: 29, Altitude: 10 },
      Oil: { Altitude: 5, Handling: 22, Training: 12 }, Meat: { Acceleration: 10, Energy: 29 }
    },
    110: {
      Ingot: { Energy: 11, Toughness: 30 }, Gem: { Speed: 13, Energy: 5, Training: 23 },
      Wood: { Speed: 5, Acceleration: 23, Toughness: 13 }, Paper: { Altitude: 30, Boost: 11 },
      String: { Acceleration: 5, Handling: 13, Boost: 23 }, Grains: { Speed: 30, Altitude: 11 },
      Oil: { Altitude: 5, Handling: 23, Training: 13 }, Meat: { Acceleration: 11, Energy: 30 }
    },
    115: {
      Ingot: { Energy: 11, Toughness: 31 }, Gem: { Speed: 13, Energy: 5, Training: 23 },
      Wood: { Speed: 5, Acceleration: 23, Toughness: 13 }, Paper: { Altitude: 31, Boost: 11 },
      String: { Acceleration: 5, Handling: 13, Boost: 23 }, Grains: { Speed: 31, Altitude: 11 },
      Oil: { Altitude: 5, Handling: 23, Training: 13 }, Meat: { Acceleration: 11, Energy: 31 }
    }
};

export function getMaterialStats(category: string, level: number): Record<string, number> {
    if (EXACT_STATS[level] && EXACT_STATS[level][category]) {
        return EXACT_STATS[level][category];
    }
    
    const tiers = Object.keys(EXACT_STATS).map(Number).sort((a,b) => a-b);
    let lower = 1; let upper = 115;
    
    for (let i = 0; i < tiers.length - 1; i++) {
        if (level >= tiers[i] && level <= tiers[i+1]) {
            lower = tiers[i];
            upper = tiers[i+1];
            break;
        }
    }

    const lowerStats = EXACT_STATS[lower][category];
    const upperStats = EXACT_STATS[upper][category];
    const res: Record<string, number> = {};

    const progress = (level - lower) / (upper - lower);

    for (const [stat, lowerVal] of Object.entries(lowerStats)) {
        const upperVal = upperStats[stat];
        res[stat] = Math.round(lowerVal + (upperVal - lowerVal) * progress);
    }
    
    return res;
}

export function optimizeFeeding(currentLimits: Record<string, number>, maxLimits: Record<string, number>, materialLevels: Record<string, number>) {
    const missing: Record<string, number> = {};
    let totalMissing = 0;
    
    MOUNT_STATS.forEach(s => {
        const diff = Math.max(0, (maxLimits[s] || 0) - (currentLimits[s] || 0));
        missing[s] = diff;
        totalMissing += diff;
    });

    if (totalMissing === 0) return [];

    const activeStats: Record<string, Record<string, number>> = {};
    for (const cat of MAT_CATEGORIES) {
        activeStats[cat] = getMaterialStats(cat, materialLevels[cat] || 1);
    }

    const feedPlan: string[] = [];
    let iterations = 0;
    
    while(Object.values(missing).some(v => v > 0) && iterations < 150) {
        iterations++;
        let bestCat = '';
        let bestScore = -1;
        
        for (const [cat, gains] of Object.entries(activeStats)) {
            let score = 0;
            let waste = 0;
            
            for (const [stat, val] of Object.entries(gains)) {
                if (missing[stat] > 0) {
                    score += Math.min(missing[stat], val);
                } else {
                    waste += val; 
                }
            }
            
            const netScore = score - (waste * 0.1); 
            
            if (netScore > bestScore && score > 0) {
                bestScore = netScore;
                bestCat = cat;
            }
        }
        
        if (bestScore <= 0 || !bestCat) break;
        
        feedPlan.push(bestCat);
        for (const [stat, val] of Object.entries(activeStats[bestCat])) {
            missing[stat] -= val;
        }
    }
    
    const countMap = feedPlan.reduce((acc, f) => { acc[f] = (acc[f] || 0) + 1; return acc; }, {} as Record<string, number>);
    return MAT_CATEGORIES.map(category => ({ 
        category, 
        count: countMap[category] || 0 
    }));
}