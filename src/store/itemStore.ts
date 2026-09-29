// src/store/itemStore.ts
import { createStore } from 'solid-js/store';

export interface SavedBuild {
    id: string;
    name: string;
    category: string;
    build: Record<string, any | null>;
    powders: Record<string, string[]>;
    skillpoints: { str: number; dex: number; int: number; def: number; agi: number };
    level: number;
    aspects: [string, number][];
    atree: number[];
    createdAt: string;
}

export const [globalState, setGlobalState] = createStore({
    isLoaded: false,
    items: {} as Record<string, any>,
    ingredients: {} as Record<string, any>,
    recipes: {} as Record<string, any>,
    sets: {} as Record<string, any>,
    atree: {} as Record<string, any>,
    aspects: {} as Record<string, any>,
    majid: {} as Record<string, any>,
    wb_items: null as any,
    wb_tomes: null as any,
    wb_consts: null as any,
    wb_version: null as any,
    wb_ingreds: null as any,
    wb_recipes: null as any,
    error: null as string | null,
    activeBuild: {
        helmet: null, chestplate: null, leggings: null, boots: null,
        ring1: null, ring2: null, bracelet: null, necklace: null,
        weapon: null, weaponTome1: null, weaponTome2: null,
        armorTome1: null, armorTome2: null, armorTome3: null, armorTome4: null,
        marathonTome1: null, marathonTome2: null,
        mysticismTome1: null, mysticismTome2: null,
        expertiseTome1: null, expertiseTome2: null,
        guildTome: null, lootrunTome: null
    } as Record<string, any | null>,
    activeAspects: [] as [string, number][],
    activeAtree: [] as number[],
    savedBuilds: [] as SavedBuild[],
});

export const loadDatabaseIntoStore = async () => {
    try {
        const res = await window.wynnApi.loadDatabases();
        if (res.success && res.data) {
            setGlobalState({
                isLoaded: true,
                items: res.data.items || {},
                ingredients: res.data.ingredients || {},
                recipes: res.data.recipes || {},
                sets: res.data.sets || {},
                atree: res.data.atree || {},
                aspects: res.data.aspects || {},
                majid: res.data.majid || {},
                wb_items: res.data.wb_items || null,
                wb_tomes: res.data.wb_tomes || null,
                wb_consts: res.data.wb_consts || null,
                wb_version: res.data.wb_version || null,
                wb_ingreds: res.data.wb_ingreds || null,
                wb_recipes: res.data.wb_recipes || null,
                error: null
            });
        } else {
            setGlobalState({ error: res.error || "Failed to load database. Please go to settings and hit 'Update Databases'." });
        }
    } catch (err: any) {
        setGlobalState({ error: err.message });
    }
};

export const loadSavedBuildsIntoStore = async () => {
    try {
        const res = await window.wynnApi.loadSavedBuilds();
        if (res.success && res.data) {
            setGlobalState('savedBuilds', res.data);
        }
    } catch (err: any) {
        console.error('Failed to load saved builds:', err);
    }
};