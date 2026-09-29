import { createSignal, createMemo, createEffect, Show, For } from 'solid-js';
import { PawPrint, Dna, Utensils, Bookmark, Save, X, Trash2, ShieldAlert, Calculator, Info, Edit, AlertTriangle } from 'lucide-solid';
import { MOUNT_STATS, MAT_CATEGORIES, optimizeFeeding, getBestMaterialObj, getMaterialStats, getMountMaterials } from '../engine/MountCalc';
import { MountSpecies, MountStat } from '../types/wynncraft';

const generateDefaultStats = () => {
    const obj: Record<string, MountStat> = {};
    MOUNT_STATS.forEach(s => obj[s] = {level: 1, limit: 10, max: 30});
    return obj;
};

const getMountIcon = (species: string | undefined) => {
    const s = species?.toLowerCase() || 'horse';
    if (s === 'wyvern') return '/wynncraft/Items/Etc/Wyvern.png';
    if (s === 'adasaur') return '/wynncraft/Items/Etc/Adasaur.png';
    return '/wynncraft/Items/Etc/Horse.png';
};

// Extracted Component for Parents and Feeding
function MountStatBlock(bProps: { 
    title: string, 
    name: string, 
    setName: (n: string) => void,
    species: MountSpecies, 
    setSpecies?: (s: MountSpecies) => void, 
    stats: Record<string, MountStat>, 
    setStats?: (v: any) => void, 
    simulated?: Record<string, MountStat>, 
    readonly?: boolean, 
    primaryColor: string, 
    onSave?: () => void 
}) {
    const potential = createMemo(() => MOUNT_STATS.reduce((acc, s) => acc + (bProps.stats[s]?.max || 0), 0));
    const avgLimit = createMemo(() => MOUNT_STATS.reduce((acc, s) => acc + (bProps.stats[s]?.limit || 0), 0) / 8);
    const avgLevel = createMemo(() => MOUNT_STATS.reduce((acc, s) => acc + (bProps.stats[s]?.level || 1), 0) / 8);
    
    return (
        <div class="bg-[#181a1b] border border-[#2e3033] rounded-lg shadow-xl font-sans flex flex-col h-full w-full">
            <div class="flex items-center justify-between border-b border-[#2e3033] p-4 bg-[#1a1c1d] rounded-t-lg">
                <div class="flex items-center gap-3 flex-1 min-w-0">
                    <div class="p-2 rounded bg-black/20 text-white shrink-0 flex items-center justify-center">
                        <img src={getMountIcon(bProps.species)} class="w-5 h-5 object-contain drop-shadow-md" style={{"image-rendering": "pixelated"}} />
                    </div>
                    <div class="flex flex-col flex-1 min-w-0">
                        <span class="text-[10px] font-bold text-slate-500 uppercase tracking-widest leading-none mb-1">{bProps.title}</span>
                        <input 
                            type="text" 
                            placeholder="ENTER MOUNT NAME..." 
                            value={bProps.name} 
                            onInput={(e) => bProps.setName(e.currentTarget.value)} 
                            class="bg-transparent border-none focus:ring-0 outline-none text-sm font-bold text-white uppercase tracking-widest leading-none w-full truncate placeholder-slate-600 px-0" 
                        />
                    </div>
                </div>
                <Show when={bProps.onSave}>
                    <button onClick={bProps.onSave} class="text-slate-400 hover:text-emerald-400 transition-colors bg-[#111] p-2 rounded border border-[#333] hover:border-emerald-500/50 shadow-sm shrink-0 ml-2" title="Save Mount to Profile">
                        <Save size={16} />
                    </button>
                </Show>
            </div>
            
            <div class="p-4 flex-1 flex flex-col">
                <div class="flex gap-4 mb-4">
                    <Show when={!bProps.readonly && bProps.setSpecies} fallback={
                        <div class="flex-1 flex items-center justify-center bg-[#111] border border-[#222] py-2 rounded font-bold text-slate-300">
                            {bProps.species} Species
                        </div>
                    }>
                        <div class="flex flex-1 bg-[#111] rounded border border-[#222] p-1">
                            <For each={['Horse', 'Wyvern', 'Adasaur'] as MountSpecies[]}>{s => (
                                <button onClick={() => bProps.setSpecies!(s)} class={`flex-1 py-1 text-xs font-bold rounded transition-colors ${bProps.species === s ? 'bg-[#2a2a2a] text-white shadow-sm' : 'text-slate-500 hover:text-slate-300'}`}>
                                    {s}
                                </button>
                            )}</For>
                        </div>
                    </Show>
                </div>

                <div class="flex justify-between items-center text-[11px] font-bold text-slate-400 mb-2 px-1 uppercase tracking-wider">
                    <span class="flex-1">Stat</span>
                    <div class="flex shrink-0 justify-end gap-2">
                        <span class="w-12 sm:w-16 text-center">Lvl</span> 
                        <span class="w-12 sm:w-16 text-center text-[#55ff55]">Lim</span> 
                        <span class="w-12 sm:w-16 text-center text-emerald-400">Max</span>
                    </div>
                </div>

                <div class="flex flex-col gap-1.5 mb-4">
                    <For each={MOUNT_STATS}>{stat => {
                        const simDiff = createMemo(() => {
                            if (!bProps.simulated) return 0;
                            return bProps.simulated[stat].limit - bProps.stats[stat].limit;
                        });

                        return (
                            <div class="flex items-center justify-between text-xs bg-[#111] border border-[#222] rounded px-2 py-1.5">
                                <span class="text-slate-300 font-semibold flex-1 truncate">{stat}</span>
                                
                                <Show when={bProps.simulated && simDiff() > 0}>
                                    <span class="text-emerald-400 font-bold font-mono text-[11px] animate-pulse mr-1">+{simDiff()}</span>
                                </Show>

                                <div class="flex items-center gap-1.5 shrink-0">
                                    <Show when={!bProps.readonly && bProps.setStats} fallback={<span class="w-12 sm:w-16 text-center font-bold text-white px-1">{bProps.stats[stat]?.level || 1}</span>}>
                                        <input type="number" min="1" max="115" class="w-12 sm:w-16 bg-[#1a1c1d] border border-[#444] text-white text-center px-1 py-1 rounded outline-none focus:border-slate-500 font-mono" 
                                            value={bProps.stats[stat]?.level || 1} 
                                            onInput={(e) => bProps.setStats!({...bProps.stats, [stat]: { ...bProps.stats[stat], level: Number(e.currentTarget.value) }})} />
                                    </Show>

                                    <span class="text-slate-600 font-black">/</span>
                                    
                                    <Show when={!bProps.readonly && bProps.setStats} fallback={<span class="w-12 sm:w-16 text-center font-bold text-[#55ff55] px-1">{bProps.stats[stat]?.limit || 0}</span>}>
                                        <input type="number" min="0" max="1000" class="w-12 sm:w-16 bg-[#1a1c1d] border border-[#444] text-white text-center px-1 py-1 rounded outline-none focus:border-slate-500 font-mono" 
                                            value={bProps.stats[stat]?.limit || 0} 
                                            onInput={(e) => bProps.setStats!({...bProps.stats, [stat]: { ...bProps.stats[stat], limit: Number(e.currentTarget.value) }})} />
                                    </Show>

                                    <span class="text-slate-600 font-black">/</span>
                                    
                                    <Show when={!bProps.readonly && bProps.setStats} fallback={<span class="w-12 sm:w-16 text-center font-bold text-emerald-400 px-1">{bProps.stats[stat]?.max || 0}</span>}>
                                        <input type="number" min="0" max="1000" class="w-12 sm:w-16 bg-[#1a1c1d] border border-[#444] text-slate-300 text-center px-1 py-1 rounded outline-none focus:border-slate-500 font-mono" 
                                            value={bProps.stats[stat]?.max || 0} 
                                            onInput={(e) => bProps.setStats!({...bProps.stats, [stat]: { ...bProps.stats[stat], max: Number(e.currentTarget.value) }})} />
                                    </Show>
                                </div>
                            </div>
                        )
                    }}</For>
                </div>

                <div class="border-t border-[#333] pt-4 mt-auto flex flex-col gap-1.5">
                    <div class="flex justify-between text-sm"><span class="text-slate-400">Average Level:</span> <span class="font-bold text-white">{avgLevel().toFixed(1)}</span></div>
                    <div class="flex justify-between text-sm"><span class="text-slate-400">Average Limit:</span> <span class="font-bold text-white">{avgLimit().toFixed(1)}</span></div>
                    <div class="flex justify-between text-sm"><span class="text-slate-400">Total Potential:</span> <span class="font-bold text-[#ffaa00]">{potential()}</span></div>
                </div>
            </div>
        </div>
    )
}

// Extracted Component for Breeding Offspring Simulation
function PredictedOffspring(props: {
    name: string;
    setName: (n: string) => void;
    simulatedData: any;
    primaryColor: string;
    onSave?: () => void;
    species: MountSpecies;
}) {
    const ranges = () => props.simulatedData;

    const handleSave = () => {
        if (!props.onSave) return;
        props.onSave();
    };

    return (
        <div class="bg-[#181a1b] border border-[#2e3033] rounded-lg shadow-xl font-sans flex flex-col h-full overflow-hidden w-full">
            <div class="flex items-center justify-between border-b border-[#2e3033] p-3 bg-[#1a1c1d]">
                <div class="flex items-center gap-3 flex-1 min-w-0">
                    <div class="p-2 rounded bg-black/20 text-white shrink-0 flex items-center justify-center">
                        <img src={getMountIcon(props.species)} class="w-4 h-4 object-contain drop-shadow-md" style={{"image-rendering": "pixelated"}} />
                    </div>
                    <div class="flex flex-col flex-1 min-w-0">
                        <span class="text-[10px] font-bold text-slate-500 uppercase tracking-widest leading-none mb-1">Predicted Offspring</span>
                        <input 
                            type="text" 
                            placeholder="ENTER MOUNT NAME..." 
                            value={props.name} 
                            onInput={(e) => props.setName(e.currentTarget.value)} 
                            class="bg-transparent border-none focus:ring-0 outline-none text-sm font-bold text-white uppercase tracking-widest leading-none w-full truncate placeholder-slate-600 px-0" 
                        />
                    </div>
                </div>
                <Show when={props.onSave}>
                    <button onClick={handleSave} class="text-slate-400 hover:text-emerald-400 transition-colors bg-[#111] p-2 rounded border border-[#333] hover:border-emerald-500/50 shadow-sm shrink-0 ml-2" title="Save Predicted Mount (Uses Mean Values)">
                        <Save size={16} />
                    </button>
                </Show>
            </div>

            <div class="p-3 bg-[#1e293b]/30 flex gap-6 border-b border-[#2e3033]">
                <div class="flex flex-col">
                    <span class="text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-1">Minimum Potential</span>
                    <span class="text-xl font-black text-emerald-500 font-mono">{ranges().minPotential}</span>
                </div>
                <div class="flex flex-col border-l border-[#2e3033] pl-6">
                    <span class="text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-1">Average Potential</span>
                    <span class="text-xl font-black text-emerald-400 font-mono">{ranges().avgPotential}</span>
                </div>
            </div>
            
            <div class="flex-1 flex flex-col overflow-x-auto">
                <table class="w-full text-left border-collapse table-fixed min-w-[280px]">
                    <thead>
                        <tr class="bg-[#243046]/50 text-[9px] font-bold text-slate-400 uppercase tracking-widest border-b border-[#2e3033]">
                            <th class="py-1.5 pl-4 font-semibold w-[28%]">Stat</th>
                            <th class="py-1.5 font-semibold w-[18%]">Field</th>
                            <th class="py-1.5 font-semibold text-center w-[18%]">Min</th>
                            <th class="py-1.5 font-semibold text-center text-white w-[18%]">Mean</th>
                            <th class="py-1.5 font-semibold text-center w-[18%]">Max</th>
                        </tr>
                    </thead>
                    <tbody class="text-xs font-semibold">
                        <For each={MOUNT_STATS}>{stat => {
                            const data = ranges().stats[stat];
                            return (
                                <>
                                    <tr class="hover:bg-[#1a1c1d] transition-colors">
                                        <td class="py-1 pl-4 text-[#55ff55] font-bold text-[11px]" rowspan="2">{stat}</td>
                                        <td class="py-1 text-slate-400 font-bold text-[10px]">MAX</td>
                                        <td class="py-1 text-center text-slate-300 font-mono text-[11px]">{data.max.min}</td>
                                        <td class="py-1 text-center text-white font-mono text-[11px]">{data.max.mean}</td>
                                        <td class="py-1 text-center text-slate-300 font-mono text-[11px]">{data.max.max}</td>
                                    </tr>
                                    <tr class="border-b border-[#2e3033] hover:bg-[#1a1c1d] transition-colors bg-black/10">
                                        <td class="py-0.5 text-slate-500 font-bold text-[10px]">LIM</td>
                                        <td class="py-0.5 text-center text-slate-400 font-mono text-[11px]">{data.lim.min}</td>
                                        <td class="py-0.5 text-center text-slate-200 font-mono text-[11px]">{data.lim.mean}</td>
                                        <td class="py-0.5 text-center text-slate-400 font-mono text-[11px]">{data.lim.max}</td>
                                    </tr>
                                </>
                            );
                        }}</For>
                    </tbody>
                </table>
            </div>
        </div>
    );
}

export default function Mounts(props: { primaryColor: string, currentPlayer: any, saveProfile: (updates: any) => Promise<void>, activeTab?: 'breeding' | 'feeding' | 'saved', setActiveTab?: (t: 'breeding' | 'feeding' | 'saved') => void }) {
    const [internalTab, setInternalTab] = createSignal<'breeding' | 'feeding' | 'saved'>('feeding');
    const activeTab = () => props.activeTab || internalTab();
    const setActiveTab = (t: 'breeding' | 'feeding' | 'saved') => props.setActiveTab ? props.setActiveTab(t) : setInternalTab(t);

    // ID Tracking to identify loaded mounts
    const [feedLoadedId, setFeedLoadedId] = createSignal<string | null>(null);
    const [p1LoadedId, setP1LoadedId] = createSignal<string | null>(null);
    const [p2LoadedId, setP2LoadedId] = createSignal<string | null>(null);

    // Breeding State
    const [p1Species, setP1Species] = createSignal<MountSpecies>('Horse');
    const [p2Species, setP2Species] = createSignal<MountSpecies>('Horse');
    const [p1Stats, setP1Stats] = createSignal(generateDefaultStats());
    const [p2Stats, setP2Stats] = createSignal(generateDefaultStats());
    const [p1Name, setP1Name] = createSignal('');
    const [p2Name, setP2Name] = createSignal('');
    
    const [simulatedOffspring, setSimulatedOffspring] = createSignal<any>(null);
    const [offspringName, setOffspringName] = createSignal('');
    
    const canBreedType = createMemo(() => p1Species() === p2Species());

    // Clear simulated offspring
    createEffect(() => {
        p1Stats(); p2Stats(); p1Species(); p2Species();
        setSimulatedOffspring(null);
    });

    const handleSimulate = () => {
        const result: Record<string, any> = {};
        let minPotential = 0;
        let avgPotential = 0;

        const p1 = p1Stats();
        const p2 = p2Stats();
        const spec = p1Species(); 

        MOUNT_STATS.forEach(s => {
            // Isolates parents limits stat by stat perfectly
            const l1 = p1[s]?.limit || 0;
            const l2 = p2[s]?.limit || 0;
            const statAvgLim = (l1 + l2) / 2;

            // Apply Wynncraft species base stat limit bonuses
            const baseLim = 10;
            let bonusLim = 0;
            if (spec === 'Wyvern' && (s === 'Acceleration' || s === 'Altitude')) bonusLim = 10;
            if (spec === 'Adasaur' && (s === 'Speed' || s === 'Toughness')) bonusLim = 10;

            const limMean = Math.floor(statAvgLim) + baseLim + bonusLim;
            const limMin = Math.max(0, limMean - 11);
            const limMax = limMean + 10;

            // Offspring's Max is calculated purely from its Limit mean
            const baseMax = 30;
            const maxMean = limMean + baseMax - 10; 
            const maxMin = Math.max(0, maxMean - 25);
            const maxMax = maxMean + 38;

            result[s] = {
                lim: { min: limMin, mean: limMean, max: limMax },
                max: { min: maxMin, mean: maxMean, max: maxMax }
            };

            minPotential += maxMin;
            avgPotential += maxMean;
        });

        setSimulatedOffspring({ stats: result, minPotential, avgPotential });
    };

    // Feeding State
    const [feedSpecies, setFeedSpecies] = createSignal<MountSpecies>('Horse');
    const [feedStats, setFeedStats] = createSignal(generateDefaultStats());
    const [feedName, setFeedName] = createSignal('');
    
    const [matLevels, setMatLevels] = createSignal<Record<string, number>>({
        Wood: 1, Paper: 1, Oil: 1, String: 1, Gem: 1, Meat: 1, Ingot: 1, Grains: 1
    });

    // Sync material level caps to average mount level
    const feedAvgLevel = createMemo(() => {
        let sum = 0;
        MOUNT_STATS.forEach(s => sum += feedStats()[s]?.level || 1);
        return Math.max(1, Math.floor(sum / 8));
    });

    createEffect(() => {
        const lvl = feedAvgLevel();
        setMatLevels(prev => {
            const next = {...prev};
            MAT_CATEGORIES.forEach(c => next[c] = lvl);
            return next;
        });
    });

    const isAnyStatBelow10 = createMemo(() => MOUNT_STATS.some(s => (feedStats()[s]?.level || 1) < 10));

    const dietPlan = createMemo(() => {
        const curLimits: Record<string, number> = {};
        const maxLimits: Record<string, number> = {};
        MOUNT_STATS.forEach(s => {
            curLimits[s] = feedStats()[s]?.limit || 0;
            maxLimits[s] = feedStats()[s]?.max || 0;
        });
        return optimizeFeeding(curLimits, maxLimits, matLevels());
    });

    const simulatedStats = createMemo(() => {
        const current = JSON.parse(JSON.stringify(feedStats()));
        dietPlan().forEach(plan => {
            if (plan.count > 0) {
                const gains = getMaterialStats(plan.category, matLevels()[plan.category] || 1);
                for (const [stat, val] of Object.entries(gains)) {
                    if (current[stat]) {
                        current[stat].limit += val * plan.count;
                        if (current[stat].limit > current[stat].max) current[stat].limit = current[stat].max;
                    }
                }
            }
        });
        return current;
    });

    // Interactive Feeding Action
    const handleFeed = (category: string) => {
        const level = matLevels()[category] || 1;
        const gains = getMaterialStats(category, level);
        
        setFeedStats(prev => {
            const next = JSON.parse(JSON.stringify(prev));
            for (const [stat, val] of Object.entries(gains)) {
                if (next[stat]) {
                    next[stat].limit = Math.min(next[stat].max, next[stat].limit + val);
                }
            }
            return next;
        });
    };

    // Advanced Save Logic
    const [isSaveModalOpen, setIsSaveModalOpen] = createSignal(false);
    const [saveMode, setSaveMode] = createSignal<'new' | 'feeding_update' | 'offspring'>('new');
    const [saveTargetStats, setSaveTargetStats] = createSignal<any>(null);
    const [saveTargetSpecies, setSaveTargetSpecies] = createSignal<MountSpecies>('Horse');
    const [saveNameProxy, setSaveNameProxy] = createSignal('');

    // Custom Error/Alert Modal
    const [isAlertModalOpen, setIsAlertModalOpen] = createSignal(false);
    const [alertMessage, setAlertMessage] = createSignal('');

    const handleOpenSave = (stats: any, species: MountSpecies, name: string, source: 'feeding' | 'p1' | 'p2' | 'offspring') => {
        if (!name.trim()) {
            setAlertMessage("Please enter a name for this mount before saving!");
            setIsAlertModalOpen(true);
            return;
        }
        setSaveTargetStats(stats);
        setSaveTargetSpecies(species);
        setSaveNameProxy(name);
        
        if (source === 'feeding' && feedLoadedId()) {
            setSaveMode('feeding_update');
        } else if (source === 'offspring' && (p1LoadedId() || p2LoadedId())) {
            setSaveMode('offspring');
        } else {
            setSaveMode('new');
        }
        
        setIsSaveModalOpen(true);
    };

    const executeSave = async (action: 'new' | 'update' | 'consume' | 'keep') => {
        if (!saveNameProxy().trim() || !saveTargetStats()) return;
        
        try {
            const currentMounts = props.currentPlayer?.mounts || [];
            let newMounts = [...currentMounts];
            
            if (action === 'update' && feedLoadedId()) {
                newMounts = newMounts.map(m => m.id === feedLoadedId() ? { 
                    ...m, 
                    name: saveNameProxy().trim(), 
                    species: saveTargetSpecies(), 
                    stats: JSON.parse(JSON.stringify(saveTargetStats())) 
                } : m);
            } else {
                const newMount = {
                    id: 'mount_' + Date.now(),
                    name: saveNameProxy().trim(),
                    species: saveTargetSpecies(),
                    stats: JSON.parse(JSON.stringify(saveTargetStats())),
                    createdAt: new Date().toISOString()
                };
                
                if (action === 'consume') {
                    newMounts = newMounts.filter(m => m.id !== p1LoadedId() && m.id !== p2LoadedId());
                    setP1LoadedId(null);
                    setP2LoadedId(null);
                    setP1Name(''); setP2Name('');
                    setP1Stats(generateDefaultStats()); setP2Stats(generateDefaultStats());
                    setSimulatedOffspring(null); setOffspringName('');
                }
                
                newMounts.push(newMount);
                
                if (saveMode() === 'feeding_update' && action === 'new') {
                    setFeedLoadedId(newMount.id); // Latch onto the new ID
                }
            }
            
            await props.saveProfile({ mounts: newMounts });
        } finally {
            setIsSaveModalOpen(false);
        }
    };

    // Custom Delete Confirmation Modal
    const [isDeleteModalOpen, setIsDeleteModalOpen] = createSignal(false);
    const [deleteTargetId, setDeleteTargetId] = createSignal<string | null>(null);

    const promptDeleteMount = (id: string) => {
        setDeleteTargetId(id);
        setIsDeleteModalOpen(true);
    };

    const executeDeleteMount = async () => {
        const id = deleteTargetId();
        if (!id) return;
        
        try {
            const currentMounts = props.currentPlayer?.mounts || [];
            await props.saveProfile({ mounts: currentMounts.filter((m: any) => m.id !== id) });
            if (feedLoadedId() === id) setFeedLoadedId(null);
            if (p1LoadedId() === id) setP1LoadedId(null);
            if (p2LoadedId() === id) setP2LoadedId(null);
        } finally {
            setIsDeleteModalOpen(false);
            setDeleteTargetId(null);
        }
    };

    // Edit Name Logic
    const [editModalOpen, setEditModalOpen] = createSignal(false);
    const [editTarget, setEditTarget] = createSignal<any>(null);
    const [editName, setEditName] = createSignal('');

    const openEdit = (mount: any) => {
        setEditTarget(mount);
        setEditName(mount.name);
        setEditModalOpen(true);
    };

    const saveEdit = async () => {
        if (!editTarget() || !editName().trim()) return;
        try {
            const updated = (props.currentPlayer?.mounts || []).map((m: any) => 
                m.id === editTarget().id ? { ...m, name: editName().trim() } : m
            );
            await props.saveProfile({ mounts: updated });
        } finally {
            setEditModalOpen(false);
        }
    };

    // Saved Tab Sorting
    const [savedTabSpecies, setSavedTabSpecies] = createSignal<MountSpecies>('Horse');
    const filteredMounts = createMemo(() => {
        return (props.currentPlayer?.mounts || []).filter((m: any) => m.species === savedTabSpecies() || (!m.species && savedTabSpecies() === 'Horse'));
    });

    return (
        <div class="h-full w-full bg-transparent animate-fade-in p-6 overflow-y-auto wynn-scrollbar font-sans relative">
            
            {/* ALERT MODAL */}
            <Show when={isAlertModalOpen()}>
                <div class="fixed inset-0 z-[300] flex items-center justify-center bg-black/60 backdrop-blur-sm" onClick={() => setIsAlertModalOpen(false)}>
                    <div class="bg-[#181a1b] border border-[#2e3033] rounded-lg p-6 shadow-2xl flex flex-col gap-4 w-full max-w-sm" onClick={e => e.stopPropagation()}>
                        <div class="flex justify-between items-center mb-2">
                            <h3 class="text-white font-bold tracking-widest uppercase mb-2 flex items-center gap-2">
                                <AlertTriangle size={18} class="text-amber-400" /> Notice
                            </h3>
                            <button onClick={() => setIsAlertModalOpen(false)} class="text-slate-400 hover:text-white"><X size={18}/></button>
                        </div>
                        <p class="text-sm text-slate-300 font-medium">{alertMessage()}</p>
                        <div class="flex justify-end mt-2 pt-4 border-t border-[#333]">
                            <button class="px-6 py-2 text-xs font-bold rounded bg-[#222] border border-[#444] hover:bg-[#333] text-white transition-colors" onClick={() => setIsAlertModalOpen(false)}>OK</button>
                        </div>
                    </div>
                </div>
            </Show>

            {/* DELETE CONFIRMATION MODAL */}
            <Show when={isDeleteModalOpen()}>
                <div class="fixed inset-0 z-[200] flex items-center justify-center bg-black/60 backdrop-blur-sm" onClick={() => setIsDeleteModalOpen(false)}>
                    <div class="bg-[#181a1b] border border-[#2e3033] rounded-lg p-6 shadow-2xl flex flex-col gap-4 w-full max-w-sm" onClick={e => e.stopPropagation()}>
                        <div class="flex justify-between items-center mb-2">
                            <h3 class="text-white font-bold tracking-widest uppercase mb-2 flex items-center gap-2">
                                <Trash2 size={18} class="text-rose-400" /> Delete Mount
                            </h3>
                            <button onClick={() => setIsDeleteModalOpen(false)} class="text-slate-400 hover:text-white"><X size={18}/></button>
                        </div>
                        <p class="text-sm text-slate-300">Are you sure you want to permanently delete this saved mount? This action cannot be undone.</p>
                        <div class="flex justify-end gap-2 mt-4 pt-4 border-t border-[#333]">
                            <button class="px-4 py-2 text-xs font-bold bg-[#222] border border-[#444] rounded hover:bg-[#333] text-white transition-colors" onClick={() => setIsDeleteModalOpen(false)}>Cancel</button>
                            <button class="px-4 py-2 text-xs font-bold rounded bg-rose-600/20 text-rose-400 border border-rose-500/50 hover:bg-rose-600/40 transition-colors" onClick={executeDeleteMount}>Delete Permanently</button>
                        </div>
                    </div>
                </div>
            </Show>

            {/* EDIT NAME MODAL */}
            <Show when={editModalOpen()}>
                <div class="fixed inset-0 z-[200] flex items-center justify-center bg-black/60 backdrop-blur-sm" onClick={() => setEditModalOpen(false)}>
                    <div class="bg-[#181a1b] border border-[#2e3033] rounded-lg p-6 shadow-2xl flex flex-col gap-4 w-full max-w-sm" onClick={e => e.stopPropagation()}>
                        <div class="flex justify-between items-center mb-2">
                            <h3 class="text-white font-bold tracking-widest uppercase mb-2">Edit Mount Name</h3>
                            <button onClick={() => setEditModalOpen(false)} class="text-slate-400 hover:text-white"><X size={18}/></button>
                        </div>
                        <input 
                            type="text" 
                            value={editName()} 
                            onInput={(e) => setEditName(e.currentTarget.value)} 
                            class="w-full bg-[#111] border border-[#444] text-white rounded px-3 py-2 outline-none focus:border-slate-500 font-bold" 
                            autofocus
                        />
                        <div class="flex justify-end gap-2 mt-4 pt-4 border-t border-[#333]">
                            <button class="px-4 py-2 text-xs font-bold bg-[#222] border border-[#444] rounded hover:bg-[#333] text-white transition-colors" onClick={() => setEditModalOpen(false)}>Cancel</button>
                            <button class="px-4 py-2 text-xs font-bold rounded bg-blue-600/20 text-blue-400 border border-blue-500/50 hover:bg-blue-600/40 transition-colors" onClick={saveEdit}>Save Changes</button>
                        </div>
                    </div>
                </div>
            </Show>

            {/* MAIN SAVE MODAL */}
            <Show when={isSaveModalOpen()}>
                <div class="fixed inset-0 z-[200] flex items-center justify-center bg-black/60 backdrop-blur-sm" onClick={() => setIsSaveModalOpen(false)}>
                    <div class="bg-[#181a1b] border border-[#2e3033] rounded-lg p-6 shadow-2xl flex flex-col gap-4 w-full max-w-sm" onClick={e => e.stopPropagation()}>
                        <div class="flex justify-between items-center mb-2">
                            <h3 class="text-white font-bold tracking-widest uppercase mb-2">
                                {saveMode() === 'offspring' ? 'Save Offspring' : (saveMode() === 'feeding_update' ? 'Update Mount' : 'Confirm Save')}
                            </h3>
                            <button onClick={() => setIsSaveModalOpen(false)} class="text-slate-400 hover:text-white"><X size={18}/></button>
                        </div>
                        
                        <Show when={saveMode() === 'offspring'}>
                            <p class="text-sm text-slate-300">Saving <strong class="text-emerald-400">{saveNameProxy()}</strong> usually consumes its parents in-game. Would you like to remove the parents from your saved mounts?</p>
                            <div class="flex flex-col gap-2 mt-4 pt-4 border-t border-[#333]">
                                <button class="px-4 py-2 text-xs font-bold rounded bg-emerald-600/20 text-emerald-400 border border-emerald-500/50 hover:bg-emerald-600/40 transition-colors" onClick={() => executeSave('consume')}>Save & Consume Parents</button>
                                <button class="px-4 py-2 text-xs font-bold rounded bg-blue-600/20 text-blue-400 border border-blue-500/50 hover:bg-blue-600/40 transition-colors" onClick={() => executeSave('keep')}>Save & Keep Parents</button>
                                <button class="px-4 py-2 text-xs font-bold bg-[#222] border border-[#444] rounded hover:bg-[#333] text-white transition-colors" onClick={() => setIsSaveModalOpen(false)}>Cancel</button>
                            </div>
                        </Show>

                        <Show when={saveMode() === 'feeding_update'}>
                            <p class="text-sm text-slate-300">Do you want to update the existing mount or save this as a new mount?</p>
                            <div class="flex flex-col gap-2 mt-4 pt-4 border-t border-[#333]">
                                <button class="px-4 py-2 text-xs font-bold rounded bg-emerald-600/20 text-emerald-400 border border-emerald-500/50 hover:bg-emerald-600/40 transition-colors" onClick={() => executeSave('update')}>Update Existing</button>
                                <button class="px-4 py-2 text-xs font-bold rounded bg-blue-600/20 text-blue-400 border border-blue-500/50 hover:bg-blue-600/40 transition-colors" onClick={() => executeSave('new')}>Save as New</button>
                                <button class="px-4 py-2 text-xs font-bold bg-[#222] border border-[#444] rounded hover:bg-[#333] text-white transition-colors" onClick={() => setIsSaveModalOpen(false)}>Cancel</button>
                            </div>
                        </Show>

                        <Show when={saveMode() === 'new'}>
                            <p class="text-sm text-slate-300">Are you sure you want to save <strong class="text-emerald-400">{saveNameProxy()}</strong> to your profile?</p>
                            <div class="flex justify-end gap-2 mt-4 pt-4 border-t border-[#333]">
                                <button class="px-4 py-2 text-xs font-bold bg-[#222] border border-[#444] rounded hover:bg-[#333] text-white transition-colors" onClick={() => setIsSaveModalOpen(false)}>Cancel</button>
                                <button class="px-4 py-2 text-xs font-bold rounded bg-emerald-600/20 text-emerald-400 border border-emerald-500/50 hover:bg-emerald-600/40 transition-colors" onClick={() => executeSave('new')}>Save</button>
                            </div>
                        </Show>
                    </div>
                </div>
            </Show>

            {/* HEADER */}
            <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-[#0f172a]/80 backdrop-blur-md border border-[#1e293b]/80 p-5 rounded-xl shadow-xl mb-6">
                <div class="flex items-center gap-4">
                    <div class="p-3 rounded-lg shadow-inner text-white flex items-center justify-center" style={{ "background-color": `${props.primaryColor}33`, "border-color": props.primaryColor }}>
                        <img src="/wynncraft/Items/Etc/Horse.png" class="w-7 h-7 object-contain drop-shadow-md" style={{"image-rendering":"pixelated"}} />
                    </div>
                    <div>
                        <h2 class="text-2xl font-bold text-slate-100 drop-shadow-md">Mount Calculator</h2>
                        <p class="text-sm text-slate-400 font-semibold">Breed, feed, and organize your Wynncraft mounts.</p>
                    </div>
                </div>

                <div class="flex bg-[#020617]/50 p-1.5 rounded-lg border border-slate-700/50">
                    <button onClick={() => setActiveTab('feeding')} class={`px-4 py-2 text-sm font-bold rounded-md transition-colors flex items-center gap-2 ${activeTab() === 'feeding' ? 'bg-[#1e293b] text-white shadow-sm' : 'text-slate-400 hover:text-slate-200'}`}>
                        <Utensils size={16} /> Feeding
                    </button>
                    <button onClick={() => setActiveTab('breeding')} class={`px-4 py-2 text-sm font-bold rounded-md transition-colors flex items-center gap-2 ${activeTab() === 'breeding' ? 'bg-[#1e293b] text-white shadow-sm' : 'text-slate-400 hover:text-slate-200'}`}>
                        <Dna size={16} /> Breeding
                    </button>
                    <button onClick={() => setActiveTab('saved')} class={`px-4 py-2 text-sm font-bold rounded-md transition-colors flex items-center gap-2 ${activeTab() === 'saved' ? 'bg-[#1e293b] text-white shadow-sm' : 'text-slate-400 hover:text-slate-200'}`}>
                        <Bookmark size={16} /> Saved
                    </button>
                </div>
            </div>

            {/* TAB 1: FEEDING (Diet Calculator) */}
            <Show when={activeTab() === 'feeding'}>
                <div class="max-w-7xl mx-auto grid grid-cols-1 xl:grid-cols-12 gap-6 animate-fade-in">
                    <div class="xl:col-span-5 flex flex-col gap-4">
                        <MountStatBlock 
                            title="Target Mount" 
                            name={feedName()}
                            setName={setFeedName}
                            species={feedSpecies()} 
                            setSpecies={setFeedSpecies}
                            stats={feedStats()} 
                            setStats={setFeedStats} 
                            simulated={simulatedStats()}
                            primaryColor={props.primaryColor} 
                            onSave={() => handleOpenSave(feedStats(), feedSpecies(), feedName(), 'feeding')} 
                        />
                    </div>

                    <div class="xl:col-span-7 flex flex-col gap-4">
                        <div class="bg-[#181a1b] border border-[#2e3033] rounded-lg p-6 shadow-xl h-full flex flex-col">
                            
                            <Show when={isAnyStatBelow10()}>
                                <div class="bg-indigo-500/10 border border-indigo-500/30 p-3 rounded-lg flex items-start gap-3 shadow-sm text-indigo-300 text-sm mb-5">
                                    <Info size={20} class="shrink-0 mt-0.5 text-indigo-400" />
                                    <p><strong>Tip:</strong> It is highly recommended to level all your mount's stats to <strong>Level 10</strong> before feeding! This saves significant time and limits material waste.</p>
                                </div>
                            </Show>

                            <h3 class="text-lg font-bold text-white mb-1">Recommended Diet Plan</h3>
                            <p class="text-sm text-slate-400 mb-6 pb-4 border-b border-[#333]">Automatically calculated to minimize material waste and hit your max limits. Choose the material you want to use, then click a box to feed.</p>
                            
                            <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <For each={dietPlan()}>{plan => {
                                    const cat = plan.category;
                                    const count = plan.count;
                                    const matLevel = matLevels()[cat];
                                    const matObj = getBestMaterialObj(cat, matLevel);
                                    const allMats = getMountMaterials(115).filter((m: any) => m.category === cat);

                                    return (
                                        <div 
                                            class={`bg-[#111] border p-4 rounded-lg flex items-center justify-between transition-all group ${count > 0 ? 'border-emerald-500/30 shadow-sm' : 'border-[#222] opacity-50 grayscale'}`}
                                        >
                                            <div class="flex items-center gap-3">
                                                <div class="flex flex-col min-w-0">
                                                    <span class="font-bold text-slate-200 text-lg leading-tight flex items-center gap-2">
                                                        {cat}
                                                        <span class={count > 0 ? 'text-emerald-400 font-black text-sm' : 'text-slate-600 font-black text-sm'}>x{count}</span>
                                                    </span>
                                                    <div class="mt-1">
                                                        <select 
                                                            class="bg-transparent text-slate-400 font-semibold border-b border-slate-600 outline-none text-xs focus:border-emerald-400 max-w-full w-[150px] truncate cursor-pointer"
                                                            value={matObj?.name || ''}
                                                            onChange={e => {
                                                                const sel = allMats.find((m: any) => m.name === e.currentTarget.value);
                                                                if (sel) setMatLevels({...matLevels(), [cat]: sel.level});
                                                            }}
                                                        >
                                                            <For each={allMats}>{m => 
                                                                <option value={m.name} class="bg-[#181a1b]">{m.name} (Lv. {m.level})</option>
                                                            }</For>
                                                        </select>
                                                    </div>
                                                </div>
                                            </div>
                                            <button 
                                                class={`shrink-0 px-4 py-2 rounded font-bold text-xs transition-colors shadow-sm ${count > 0 ? 'bg-emerald-600/20 text-emerald-400 border border-emerald-500/50 hover:bg-emerald-600/40 cursor-pointer' : 'bg-slate-800 text-slate-500 border border-slate-700 cursor-not-allowed'}`}
                                                disabled={count === 0}
                                                onClick={() => handleFeed(cat)}
                                                title={count > 0 ? `Feed 1x ${matObj?.name || cat}` : 'Limit reached'}
                                            >
                                                Feed
                                            </button>
                                        </div>
                                    )
                                }}</For>
                            </div>
                        </div>
                    </div>
                </div>
            </Show>

            {/* TAB 2: BREEDING */}
            <Show when={activeTab() === 'breeding'}>
                <div class="w-full mx-auto space-y-6 animate-fade-in">
                    <div class="bg-[#181a1b] border border-[#2e3033] p-4 rounded-lg flex items-center gap-3 shadow-md max-w-7xl mx-auto">
                        <Calculator size={24} class="text-amber-400 shrink-0" />
                        <p class="text-sm text-slate-300">Input the exact <strong class="text-white">Limit</strong> and <strong class="text-[#55ff55]">Max</strong> stats of your two parent mounts to predict the ranges and potential of their offspring.</p>
                    </div>
                    
                    <Show when={!canBreedType()}>
                        <div class="bg-rose-500/10 border border-rose-500/30 p-4 rounded-lg flex items-center justify-center gap-2 shadow-md text-rose-400 font-bold max-w-7xl mx-auto">
                            <ShieldAlert size={20} /> You cannot cross-breed different species!
                        </div>
                    </Show>

                    {/* NEW LAYOUT: ALL 3 CARDS IN 1 ROW ON XL SCREENS */}
                    <div class="grid grid-cols-1 xl:grid-cols-3 gap-6 items-start">
                        
                        {/* Column 1: Parent A */}
                        <MountStatBlock title="Parent 1" name={p1Name()} setName={setP1Name} species={p1Species()} setSpecies={setP1Species} stats={p1Stats()} setStats={setP1Stats} primaryColor={props.primaryColor} onSave={() => handleOpenSave(p1Stats(), p1Species(), p1Name(), 'p1')} />
                        
                        {/* Column 2: Parent B */}
                        <MountStatBlock title="Parent 2" name={p2Name()} setName={setP2Name} species={p2Species()} setSpecies={setP2Species} stats={p2Stats()} setStats={setP2Stats} primaryColor={props.primaryColor} onSave={() => handleOpenSave(p2Stats(), p2Species(), p2Name(), 'p2')} />
                        
                        {/* Column 3: Simulate Button + Predicted Offspring */}
                        <div class="flex flex-col gap-4 h-full w-full">
                            <button 
                                class="w-full py-4 rounded-lg font-black text-sm uppercase tracking-widest transition-all duration-200 shadow-lg flex items-center justify-center gap-3"
                                classList={{
                                    "bg-emerald-600/20 text-emerald-400 border border-emerald-500/50 hover:bg-emerald-600/40 cursor-pointer": canBreedType(),
                                    "bg-[#111] text-slate-600 border border-[#222] cursor-not-allowed": !canBreedType()
                                }}
                                disabled={!canBreedType()}
                                onClick={handleSimulate}
                            >
                                <Dna size={20} /> Simulate Breeding
                            </button>

                            <Show when={simulatedOffspring()} fallback={
                                <div class="flex-1 border-2 border-dashed border-[#2e3033] rounded-lg flex flex-col items-center justify-center text-slate-500 p-8 text-center bg-[#111] min-h-[300px]">
                                    <Calculator size={48} class="mb-4 opacity-50" />
                                    <p class="font-bold uppercase tracking-widest mb-2">Awaiting Simulation</p>
                                    <p class="text-xs">Enter parent stats and click Simulate Breeding to see predicted offspring.</p>
                                </div>
                            }>
                                <PredictedOffspring 
                                    name={offspringName()} 
                                    setName={setOffspringName} 
                                    species={p1Species()}
                                    simulatedData={simulatedOffspring()}
                                    primaryColor="#ffaa00" 
                                    onSave={canBreedType() ? () => {
                                        const meanStats: Record<string, MountStat> = {};
                                        MOUNT_STATS.forEach(s => {
                                            const lvl1 = p1Stats()[s]?.level || 1;
                                            const lvl2 = p2Stats()[s]?.level || 1;
                                            meanStats[s] = {
                                                level: Math.max(lvl1, lvl2),
                                                limit: simulatedOffspring().stats[s].lim.mean,
                                                max: simulatedOffspring().stats[s].max.mean
                                            };
                                        });
                                        handleOpenSave(meanStats, p1Species(), offspringName(), 'offspring');
                                    } : undefined} 
                                />
                            </Show>
                        </div>
                    </div>
                </div>
            </Show>

            {/* TAB 3: SAVED MOUNTS */}
            <Show when={activeTab() === 'saved'}>
                <div class="max-w-7xl mx-auto animate-fade-in">
                    
                    <div class="flex bg-[#020617]/50 p-1.5 rounded-lg border border-slate-700/50 w-fit mb-6 mx-auto shadow-md">
                        <button onClick={() => setSavedTabSpecies('Horse')} class={`px-6 py-2 text-sm font-bold rounded-md transition-colors ${savedTabSpecies() === 'Horse' ? 'bg-[#1e293b] text-white shadow-sm' : 'text-slate-400 hover:text-slate-200'}`}>Horses</button>
                        <button onClick={() => setSavedTabSpecies('Wyvern')} class={`px-6 py-2 text-sm font-bold rounded-md transition-colors ${savedTabSpecies() === 'Wyvern' ? 'bg-[#1e293b] text-white shadow-sm' : 'text-slate-400 hover:text-slate-200'}`}>Wyverns</button>
                        <button onClick={() => setSavedTabSpecies('Adasaur')} class={`px-6 py-2 text-sm font-bold rounded-md transition-colors ${savedTabSpecies() === 'Adasaur' ? 'bg-[#1e293b] text-white shadow-sm' : 'text-slate-400 hover:text-slate-200'}`}>Adasaurs</button>
                    </div>

                    <Show when={filteredMounts().length > 0} fallback={
                        <div class="flex flex-col items-center justify-center text-slate-500 font-semibold uppercase tracking-widest bg-black/20 rounded-xl border-2 border-dashed border-slate-700/50 min-h-[400px]">
                            <Bookmark size={48} class="mb-4 opacity-30" />
                            <span>No {savedTabSpecies()}s found.</span>
                            <span class="text-xs mt-2 normal-case tracking-normal">Save a {savedTabSpecies().toLowerCase()} from the Breeding or Feeding tabs.</span>
                        </div>
                    }>
                        <div class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
                            <For each={filteredMounts()}>{(mount: any) => {
                                const pot = MOUNT_STATS.reduce((acc, s) => acc + (mount.stats[s]?.max || 0), 0);
                                const avgLim = MOUNT_STATS.reduce((acc, s) => acc + (mount.stats[s]?.limit || 0), 0) / 8;
                                const avgLvl = MOUNT_STATS.reduce((acc, s) => acc + (mount.stats[s]?.level || 1), 0) / 8;

                                return (
                                <div class="bg-[#181a1b] border border-[#2e3033] hover:border-slate-500/80 transition-colors duration-300 rounded-xl p-5 shadow-xl flex flex-col gap-4 group">
                                    <div class="flex justify-between items-start border-b border-slate-700/50 pb-3">
                                        <div class="flex flex-col min-w-0">
                                            <h3 class="text-lg font-bold text-white truncate drop-shadow-sm flex items-center gap-2" title={mount.name}>
                                                {mount.name}
                                                <button onClick={() => openEdit(mount)} class="text-slate-500 hover:text-white transition-colors" title="Rename Mount">
                                                    <Edit size={14} />
                                                </button>
                                            </h3>
                                            <span class="text-[10px] text-slate-500 font-semibold uppercase tracking-widest mt-0.5 flex items-center gap-2">
                                                <span class="text-emerald-400 flex items-center gap-1.5"><img src={getMountIcon(mount.species)} class="w-3 h-3 object-contain drop-shadow-md" style={{"image-rendering":"pixelated"}} /> {mount.species || 'Horse'}</span>
                                                <span class="text-amber-400 border-l border-slate-700 pl-2">Avg Lv. {Math.floor(avgLvl)}</span>
                                            </span>
                                        </div>
                                        <button onClick={() => promptDeleteMount(mount.id)} class="text-rose-400 hover:text-white bg-rose-500/10 hover:bg-rose-500 p-2 rounded-lg transition-colors border border-rose-500/30 hover:border-rose-500 shadow-sm shrink-0" title="Delete Mount">
                                            <Trash2 size={16} />
                                        </button>
                                    </div>

                                    <div class="flex justify-between text-sm bg-black/20 p-2 rounded border border-[#222]">
                                        <span class="text-slate-400">Total Potential:</span>
                                        <span class="font-bold text-[#ffaa00]">{pot}</span>
                                    </div>
                                    <div class="flex justify-between text-sm bg-black/20 p-2 rounded border border-[#222]">
                                        <span class="text-slate-400">Average Limit:</span>
                                        <span class="font-bold text-white">{avgLim.toFixed(1)}</span>
                                    </div>

                                    <div class="mt-auto pt-2 grid grid-cols-3 gap-2">
                                        <button onClick={() => { setP1Name(mount.name); setP1Stats(JSON.parse(JSON.stringify(mount.stats))); setP1Species(mount.species || 'Horse'); setP1LoadedId(mount.id); setActiveTab('breeding'); }} class="bg-[#1e293b]/50 text-slate-300 text-xs font-bold py-2 rounded-lg border border-slate-700/50 hover:bg-indigo-500/20 hover:text-indigo-400 hover:border-indigo-500/50 transition-colors shadow-inner" title="Load as Parent 1">Load P1</button>
                                        <button onClick={() => { setP2Name(mount.name); setP2Stats(JSON.parse(JSON.stringify(mount.stats))); setP2Species(mount.species || 'Horse'); setP2LoadedId(mount.id); setActiveTab('breeding'); }} class="bg-[#1e293b]/50 text-slate-300 text-xs font-bold py-2 rounded-lg border border-slate-700/50 hover:bg-indigo-500/20 hover:text-indigo-400 hover:border-indigo-500/50 transition-colors shadow-inner" title="Load as Parent 2">Load P2</button>
                                        <button onClick={() => { setFeedName(mount.name); setFeedStats(JSON.parse(JSON.stringify(mount.stats))); setFeedSpecies(mount.species || 'Horse'); setFeedLoadedId(mount.id); setActiveTab('feeding'); }} class="bg-[#1e293b]/50 text-slate-300 text-xs font-bold py-2 rounded-lg border border-slate-700/50 hover:bg-emerald-500/20 hover:text-emerald-400 hover:border-emerald-500/50 transition-colors shadow-inner" title="Load as Target">Feed</button>
                                    </div>
                                </div>
                            )}}</For>
                        </div>
                    </Show>
                </div>
            </Show>

        </div>
    );
}