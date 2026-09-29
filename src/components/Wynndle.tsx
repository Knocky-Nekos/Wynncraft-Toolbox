import { createSignal, createMemo, createEffect, Show, For, onMount, onCleanup } from 'solid-js';
import { Search, ArrowUp, ArrowDown, RotateCcw, HelpCircle, Dna, Image as ImageIcon, CaseUpper, History, Trash2, Share2, Save, Flame } from 'lucide-solid';
import { globalState } from '../store/itemStore';

const RARITIES = ['unique', 'rare', 'legendary', 'fabled', 'mythic'];
const SPEEDS = ['SUPER_SLOW', 'VERY_SLOW', 'SLOW', 'NORMAL', 'FAST', 'VERY_FAST', 'SUPER_FAST'];

const getSpritePath = (subType: string, type: string) => {
    const s = String(subType || '').toLowerCase();
    if (['bow', 'spear', 'wand', 'dagger', 'relik'].includes(s)) return `/wynncraft/Items/Weapons/${s}.png`;
    if (s === 'helmet') return `/wynncraft/Items/Armours/helmet.png`;
    if (s === 'chestplate') return `/wynncraft/Items/Armours/chestplate.png`;
    if (s === 'leggings') return `/wynncraft/Items/Armours/leggings.png`;
    if (s === 'boots') return `/wynncraft/Items/Armours/boots.png`;
    return '/wynncraft/Items/Frame/square.png';
};

const formatSpeed = (s: string) => {
    if (!s) return 'Normal';
    return s.split('_').map(w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()).join(' ');
};

const formatIdName = (key: string) => {
    if (!key) return '';
    let cleaned = String(key).replace(/_/g, ' ');
    cleaned = cleaned.replace(/([a-z])([A-Z])/g, '$1 $2');
    cleaned = cleaned.replace(/([rR]aw)([0-9])/g, '$1 $2');
    return cleaned.split(' ').map(w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()).join(' ');
};

const resolveRarity = (item: any) => {
    let r = String(item.rarity || item.tier || '').toLowerCase();
    if (r === 'set') return 'unique'; 
    return r;
};

const getRarityColor = (rarity: string) => {
    const r = rarity.toLowerCase();
    if (r === 'unique') return '#ffff55';
    if (r === 'rare') return '#ff55ff';
    if (r === 'legendary') return '#55ffff';
    if (r === 'fabled') return '#ff5555';
    if (r === 'mythic') return '#aa00aa';
    return '#aaaaaa';
};

// Utilities for UTC Time Management
const getUTCString = () => {
    const now = new Date();
    return `${now.getUTCFullYear()}-${now.getUTCMonth()+1}-${now.getUTCDate()}`;
};

const getUTCYesterdayString = () => {
    const now = new Date();
    const yesterday = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - 1));
    return `${yesterday.getUTCFullYear()}-${yesterday.getUTCMonth()+1}-${yesterday.getUTCDate()}`;
};

// Hoisted state signals to preserve state across tab changes
const [wynndleTab, setWynndleTab] = createSignal<'play' | 'history'>('play');
const [playMode, setPlayMode] = createSignal<'daily' | 'endless'>('daily');
const [gameMode, setGameMode] = createSignal<'weapon' | 'armor'>('weapon');
const [targetItem, setTargetItem] = createSignal<any>(null);
const [guesses, setGuesses] = createSignal<any[]>([]);
const [searchQuery, setSearchQuery] = createSignal('');
const [gameState, setGameState] = createSignal<'playing' | 'won' | 'lost'>('playing');
const [isHelpOpen, setIsHelpOpen] = createSignal(false);
const [randomIdHint, setRandomIdHint] = createSignal<string>('');
const [shareText, setShareText] = createSignal('Share Result');

// Hint Reveal States
const [revealHint1, setRevealHint1] = createSignal(false);
const [revealHint2, setRevealHint2] = createSignal(false);
const [revealHint3, setRevealHint3] = createSignal(false);

interface GuessEvaluation {
    label: string;
    value: any;
    status: string;
    isName?: boolean;
    isElements?: boolean;
    icon?: string;
    rarityStr?: string;
}

export default function Wynndle(props: { primaryColor: string, currentPlayer?: any, saveProfile?: (updates: any) => Promise<void> }) {
    const MAX_GUESSES = 10;
    const [timeLeft, setTimeLeft] = createSignal('');

    // Directly memoize Wynndle data from the currentPlayer profile
    const playerWynndle = createMemo(() => {
        return props.currentPlayer?.wynndle || { 
            history: [], 
            weapon: { streak: 0, maxStreak: 0, lastPlayed: '' }, 
            armor: { streak: 0, maxStreak: 0, lastPlayed: '' } 
        };
    });

    const hasSavedRun = createMemo(() => {
        return (playerWynndle().history || []).some((h: any) => h.date === getUTCString() && h.type === gameMode());
    });
    
    const reversedHistory = createMemo(() => [...(playerWynndle().history || [])].reverse());

    // Filter pools
    const weapons = createMemo(() => {
        if (!globalState.isLoaded) return [];
        return Object.values(globalState.items).filter((item: any) => {
            const r = String(item.rarity || item.tier || '').toLowerCase();
            if (r === 'normal') return false; 
            const t = String(item.type || '').toLowerCase();
            const st = String(item.subType || '').toLowerCase();
            return t === 'weapon' || ['bow', 'spear', 'wand', 'dagger', 'relik'].includes(st);
        });
    });

    const armors = createMemo(() => {
        if (!globalState.isLoaded) return [];
        return Object.values(globalState.items).filter((item: any) => {
            const r = String(item.rarity || item.tier || '').toLowerCase();
            if (r === 'normal') return false; 
            const t = String(item.type || '').toLowerCase();
            const st = String(item.subType || '').toLowerCase();
            return t === 'armour' || t === 'armor' || ['helmet', 'chestplate', 'leggings', 'boots'].includes(st);
        });
    });

    const currentPool = createMemo(() => gameMode() === 'weapon' ? weapons() : armors());
    
    // Seeded Random Generator for Daily Runs
    const getDailyItem = (pool: any[], mode: string, dateStr: string) => {
        const sorted = [...pool].sort((a, b) => (a.internalName || "").localeCompare(b.internalName || ""));
        const str = `wynndle_${mode}_${dateStr}`;
        let h1 = 1779033703, h2 = 3144134277, h3 = 1013904242, h4 = 2773480762;
        for (let i = 0, k; i < str.length; i++) {
            k = str.charCodeAt(i);
            h1 = h2 ^ Math.imul(h1 ^ k, 597399067);
            h2 = h3 ^ Math.imul(h2 ^ k, 2869860233);
            h3 = h4 ^ Math.imul(h3 ^ k, 951274213);
            h4 = h1 ^ Math.imul(h4 ^ k, 2716044179);
        }
        h1 = Math.imul(h3 ^ (h1 >>> 18), 597399067);
        h2 = Math.imul(h4 ^ (h2 >>> 22), 2869860233);
        h3 = Math.imul(h1 ^ (h3 >>> 17), 951274213);
        h4 = Math.imul(h2 ^ (h4 >>> 19), 2716044179);
        const seed = (h1^h2^h3^h4) >>> 0;
        
        let t = seed + 0x6D2B79F5;
        t = Math.imul(t ^ t >>> 15, t | 1);
        t ^= t + Math.imul(t ^ t >>> 7, t | 61);
        const rand = ((t ^ t >>> 14) >>> 0) / 4294967296;
        
        return sorted[Math.floor(rand * sorted.length)];
    };

    const initGame = () => {
        const pool = currentPool();
        if (pool.length === 0) return;
        
        setRevealHint1(false);
        setRevealHint2(false);
        setRevealHint3(false);
        
        let target: any;
        const todayStr = getUTCString();
        const profileId = props.currentPlayer?.id || 'default';
        
        if (playMode() === 'daily') {
            target = getDailyItem(pool, gameMode(), todayStr);
            setTargetItem(target);
            
            let saved = localStorage.getItem(`wynndle_daily_${profileId}_${gameMode()}_${todayStr}`);
            
            // Fallback to legacy key
            if (!saved) {
                const legacy = localStorage.getItem(`wynndle_daily_${gameMode()}_${todayStr}`);
                if (legacy) {
                    saved = legacy;
                    localStorage.setItem(`wynndle_daily_${profileId}_${gameMode()}_${todayStr}`, legacy);
                    localStorage.removeItem(`wynndle_daily_${gameMode()}_${todayStr}`);
                }
            }

            if (saved) {
                try {
                    const parsed = JSON.parse(saved);
                    const restoredGuesses = parsed.guesses.map((id: string) => pool.find((i: any) => i.internalName === id)).filter(Boolean);
                    setGuesses(restoredGuesses);
                    setGameState(parsed.state);

                    if (parsed.state !== 'playing') {
                        updateStreakOnly(parsed.state === 'won');
                    }
                } catch(e) {
                    setGuesses([]);
                    setGameState('playing');
                }
            } else {
                const runInHistory = (playerWynndle().history || []).find((h: any) => h.date === todayStr && h.type === gameMode());
                if (runInHistory) {
                    setGuesses([]);
                    setGameState(runInHistory.won ? 'won' : 'lost');
                } else {
                    setGuesses([]);
                    setGameState('playing');
                }
            }
        } else {
            target = pool[Math.floor(Math.random() * pool.length)];
            setTargetItem(target);
            setGuesses([]);
            setGameState('playing');
        }
        
        setSearchQuery('');
        setShareText('Share Result');
        
        const idents = Object.keys(target?.identifications || {});
        if (idents.length > 0) {
            // Use a deterministic hash based on the item's internalName so the hint never changes for this specific item
            let hash = 0;
            const str = target?.internalName || 'unknown';
            for (let i = 0; i < str.length; i++) {
                hash = str.charCodeAt(i) + ((hash << 5) - hash);
            }
            const index = Math.abs(hash) % idents.length;
            setRandomIdHint(formatIdName(idents[index]));
        } else {
            setRandomIdHint('No Identifications');
        }
    };
    
    onMount(() => { 
        if (currentPool().length > 0 && !targetItem()) initGame(); 

        const updateTimer = () => {
            const now = new Date();
            const tomorrow = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1));
            const diff = tomorrow.getTime() - now.getTime();
            const h = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
            const m = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
            const s = Math.floor((diff % (1000 * 60)) / 1000);
            setTimeLeft(`${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`);
        };
        updateTimer();
        const interval = setInterval(updateTimer, 1000);
        onCleanup(() => clearInterval(interval));
    });

    const [lastPlayerId, setLastPlayerId] = createSignal(props.currentPlayer?.id);
    createEffect(() => {
        if (props.currentPlayer?.id && props.currentPlayer.id !== lastPlayerId()) {
            setLastPlayerId(props.currentPlayer.id);
            initGame();
        }
    });
    
    createEffect(() => {
        if (currentPool().length > 0 && !targetItem()) initGame();
    });

    const changePlayMode = (m: 'daily' | 'endless') => {
        if (m === playMode()) return;
        setPlayMode(m);
        initGame();
    };

    const changeGameMode = (m: 'weapon' | 'armor') => {
        if (m === gameMode()) return;
        setGameMode(m);
        initGame();
    };
    
    const searchResults = createMemo(() => {
        if (!searchQuery().trim()) return [];
        const q = searchQuery().toLowerCase();
        return currentPool()
            .filter((w: any) => {
                const name = String(w.displayName || w.name || w.internalName || '').toLowerCase();
                return name.includes(q);
            })
            .filter((w: any) => !guesses().some(g => g.internalName === w.internalName))
            .sort((a, b) => {
                const aName = String(a.displayName || a.name || '').toLowerCase();
                const bName = String(b.displayName || b.name || '').toLowerCase();
                if (aName.startsWith(q) && !bName.startsWith(q)) return -1;
                if (!aName.startsWith(q) && bName.startsWith(q)) return 1;
                return 0;
            })
            .slice(0, 8);
    });

    const getEmojiGrid = () => {
        let grid = '';
        guesses().forEach(guess => {
            const evals = evaluateGuess(guess);
            let row = '';
            evals.forEach(ev => {
                if (ev.isName) row += '🟪';
                else if (ev.status === 'match') row += '🟩';
                else if (ev.status.includes('close') || ev.status === 'partial') row += '🟨';
                else row += '🟥';
            });
            grid += row + '\n';
        });
        return grid.trim();
    };

    // Auto-update streak logic (silently updates the save file on game over)
    const updateStreakOnly = async (won: boolean) => {
        if (playMode() !== 'daily' || !props.saveProfile) return;
        
        const todayStr = getUTCString();
        const yesterdayStr = getUTCYesterdayString();
        const currentWynndle = JSON.parse(JSON.stringify(playerWynndle()));
        const modeKey = gameMode(); // 'weapon' or 'armor'

        if (!currentWynndle.weapon) currentWynndle.weapon = { streak: 0, maxStreak: 0, lastPlayed: '' };
        if (!currentWynndle.armor) currentWynndle.armor = { streak: 0, maxStreak: 0, lastPlayed: '' };
        
        const modeData = currentWynndle[modeKey];

        // If we've already tracked a win/loss for today, don't update the streak again
        if (modeData.lastPlayed === todayStr) return;

        let newStreak = 0;
        if (!won) {
            newStreak = 0; 
        } else if (modeData.lastPlayed === yesterdayStr) {
            newStreak = (modeData.streak || 0) + 1; 
        } else {
            newStreak = 1; 
        }

        currentWynndle[modeKey] = {
            streak: newStreak,
            maxStreak: Math.max(modeData.maxStreak || 0, newStreak),
            lastPlayed: todayStr
        };

        // Migrate legacy flat streak format if present
        if (currentWynndle.streak !== undefined) {
            delete currentWynndle.streak;
            delete currentWynndle.maxStreak;
            delete currentWynndle.lastPlayed;
        }

        await props.saveProfile({ wynndle: currentWynndle });
    };

    // Handle the user clicking the "Save Run" button (appends the history log with emojis)
    const handleManualSave = async () => {
        if (hasSavedRun() || !props.saveProfile) return;
        
        const todayStr = getUTCString();
        const currentWynndle = JSON.parse(JSON.stringify(playerWynndle()));
        const modeKey = gameMode();
        
        if (!currentWynndle.history) currentWynndle.history = [];
        
        currentWynndle.history.push({
            date: todayStr,
            type: modeKey,
            target: targetItem()?.displayName || targetItem()?.name || targetItem()?.internalName,
            guesses: guesses().length,
            maxGuesses: MAX_GUESSES,
            won: gameState() === 'won',
            emojis: getEmojiGrid()
        });

        await props.saveProfile({ wynndle: currentWynndle });
    };
    
    const handleGuess = (item: any) => {
        if (gameState() !== 'playing') return;
        const newGuesses = [...guesses(), item];
        setGuesses(newGuesses);
        setSearchQuery('');
        
        let newState: 'playing' | 'won' | 'lost' = 'playing';
        if (item.internalName === targetItem()?.internalName) {
            newState = 'won';
        } else if (newGuesses.length >= MAX_GUESSES) {
            newState = 'lost';
        }
        setGameState(newState);

        if (playMode() === 'daily') {
            const todayStr = getUTCString();
            const profileId = props.currentPlayer?.id || 'default';
            const saveData = {
                guesses: newGuesses.map(g => g.internalName),
                state: newState
            };
            localStorage.setItem(`wynndle_daily_${profileId}_${gameMode()}_${todayStr}`, JSON.stringify(saveData));

            // Silently update the streak if the game is over
            if (newState !== 'playing') {
                updateStreakOnly(newState === 'won');
            }
        }
    };

    const handleShare = () => {
        const todayStr = getUTCString();
        let text = `Wynndle ${gameMode().charAt(0).toUpperCase() + gameMode().slice(1)} ${playMode() === 'daily' ? `[${todayStr}]` : '(Endless)'}\n`;
        text += `${gameState() === 'won' ? guesses().length : 'X'}/${MAX_GUESSES}\n\n`;
        text += getEmojiGrid();

        navigator.clipboard.writeText(text);
        setShareText('Copied to Clipboard!');
        setTimeout(() => setShareText('Share Result'), 3000);
    };

    const deleteHistory = async (index: number) => {
        const currentWynndle = JSON.parse(JSON.stringify(playerWynndle()));
        if (!currentWynndle || !props.saveProfile) return;
        
        const newHistory = [...currentWynndle.history];
        newHistory.splice(index, 1);
        currentWynndle.history = newHistory;

        await props.saveProfile({ wynndle: currentWynndle });
    };

    // Helper extractors
    const getLvl = (item: any) => item.requirements?.level || item.level || 0;
    const getRarIdx = (item: any) => Math.max(0, RARITIES.indexOf(resolveRarity(item)));
    
    const getSpdIdx = (item: any) => {
        let s = String(item.base?.baseAttackSpeed || item.attackSpeed || 'NORMAL').toUpperCase().replace(/_/g, '').replace(/ /g, '');
        if (s === 'SUPERSLOW') s = 'SUPER_SLOW';
        else if (s === 'VERYSLOW') s = 'VERY_SLOW';
        else if (s === 'VERYFAST') s = 'VERY_FAST';
        else if (s === 'SUPERFAST') s = 'SUPER_FAST';
        return Math.max(0, SPEEDS.indexOf(s));
    };

    const getDps = (item: any) => {
        if (item.averageDps) return item.averageDps;
        if (item.dps) return item.dps;
        
        const b = item.base || item;
        const getAvg = (d: any) => {
            if (d === undefined || d === null) return 0;
            return typeof d === 'object' ? ((d.min || 0) + (d.max || 0)) / 2 : (Number(d) || 0);
        };
        
        const dmg = getAvg(b.baseDamage || b.damage) 
            + getAvg(b.baseEarthDamage || b.earthDamage)
            + getAvg(b.baseThunderDamage || b.thunderDamage)
            + getAvg(b.baseWaterDamage || b.waterDamage)
            + getAvg(b.baseFireDamage || b.fireDamage)
            + getAvg(b.baseAirDamage || b.airDamage);
            
        return dmg;
    };

    const getHp = (item: any) => {
        let hp = item.base?.baseHealth || item.health || 0;
        return Number(hp) || 0;
    };

    const getPows = (item: any) => item.powderSlots || 0;

    const getElems = (item: any) => {
        const arr: string[] = [];
        const id = item.identifications || {};
        const b = item.base || {};

        const checkDmg = (val: any) => val && ((val.min !== undefined && val.min > 0) || (val.max !== undefined && val.max > 0) || val > 0);
        const checkDef = (val: any) => val && val > 0;

        if (checkDmg(b.baseDamage) || checkDmg(item.damage) || (item.elements && item.elements.includes('neutral'))) {
            arr.push('neutral');
        }

        if (item.elements && item.elements.length > 0) {
            item.elements.forEach((e: string) => {
                const lower = e.toLowerCase();
                if (lower !== 'neutral' && !arr.includes(lower)) arr.push(lower);
            });
        } else {
            if(checkDmg(b.baseEarthDamage) || checkDmg(item.earthDamage) || checkDef(b.baseEarthDefence) || checkDef(item.earthDefence)) arr.push('earth');
            if(checkDmg(b.baseThunderDamage) || checkDmg(item.thunderDamage) || checkDef(b.baseThunderDefence) || checkDef(item.thunderDefence)) arr.push('thunder');
            if(checkDmg(b.baseWaterDamage) || checkDmg(item.waterDamage) || checkDef(b.baseWaterDefence) || checkDef(item.waterDefence)) arr.push('water');
            if(checkDmg(b.baseFireDamage) || checkDmg(item.fireDamage) || checkDef(b.baseFireDefence) || checkDef(item.fireDefence)) arr.push('fire');
            if(checkDmg(b.baseAirDamage) || checkDmg(item.airDamage) || checkDef(b.baseAirDefence) || checkDef(item.airDefence)) arr.push('air');
        }
        return arr;
    };
    
    const getWeaponClass = (item: any) => {
        if (item.classRequirement) return item.classRequirement;
        const st = String(item.subType || '').toLowerCase();
        if (st === 'bow') return 'Archer';
        if (st === 'spear') return 'Warrior';
        if (st === 'wand') return 'Mage';
        if (st === 'dagger') return 'Assassin';
        if (st === 'relik') return 'Shaman';
        return 'Unknown';
    };

    const getArmorType = (item: any) => {
        const st = String(item.subType || item.type || '').toLowerCase();
        return st.charAt(0).toUpperCase() + st.slice(1);
    };

    const evalNum = (gVal: number, tVal: number, closeThreshold: number = 0) => {
        if (gVal === tVal) return 'match';
        if (gVal < tVal) return (tVal - gVal <= closeThreshold) ? 'up_close' : 'up';
        return (gVal - tVal <= closeThreshold) ? 'down_close' : 'down';
    };

    const evalElem = (gElems: string[], tElems: string[]) => {
        const intersection = gElems.filter((e: string) => tElems.includes(e));
        if (gElems.length === tElems.length && intersection.length === tElems.length) return 'match';
        if (intersection.length > 0) return 'partial';
        if (gElems.length === 0 && tElems.length === 0) return 'match';
        return 'wrong';
    };

    const evaluateGuess = (guess: any): GuessEvaluation[] => {
        const target = targetItem();
        if (!target) return [];

        const isMatch = guess.internalName === target.internalName;
        const gLvl = getLvl(guess); const tLvl = getLvl(target);
        const gRarIdx = getRarIdx(guess); const tRarIdx = getRarIdx(target);
        const gPows = getPows(guess); const tPows = getPows(target);
        const gElems = getElems(guess); const tElems = getElems(target);
        
        const baseBox: GuessEvaluation = { label: gameMode() === 'weapon' ? 'Weapon' : 'Armor', value: guess.displayName || guess.name || guess.internalName, status: isMatch ? 'match' : 'name_box', isName: true, icon: getSpritePath(guess.subType, guess.type), rarityStr: resolveRarity(guess) };

        if (gameMode() === 'weapon') {
            const gClass = getWeaponClass(guess); const tClass = getWeaponClass(target);
            const gDps = getDps(guess); const tDps = getDps(target);
            const gSpdIdx = getSpdIdx(guess); const tSpdIdx = getSpdIdx(target);

            return [
                baseBox,
                { label: 'Class', value: gClass, status: gClass === tClass ? 'match' : 'wrong' },
                { label: 'Level', value: gLvl, status: evalNum(gLvl, tLvl, 5) },
                { label: 'Avg DPS', value: Math.round(gDps).toLocaleString(), status: evalNum(gDps, tDps, tDps * 0.15) },
                { label: 'Speed', value: formatSpeed(SPEEDS[gSpdIdx]), status: evalNum(gSpdIdx, tSpdIdx, 1) },
                { label: 'Rarity', value: resolveRarity(guess).toUpperCase(), status: evalNum(gRarIdx, tRarIdx, 1) },
                { label: 'Powders', value: gPows, status: evalNum(gPows, tPows, 1) },
                { label: 'Elements', value: gElems, status: evalElem(gElems, tElems), isElements: true }
            ];
        } else {
            const gType = getArmorType(guess); const tType = getArmorType(target);
            const gHp = getHp(guess); const tHp = getHp(target);

            return [
                baseBox,
                { label: 'Type', value: gType, status: gType === tType ? 'match' : 'wrong' },
                { label: 'Level', value: gLvl, status: evalNum(gLvl, tLvl, 5) },
                { label: 'Health', value: Math.round(gHp).toLocaleString(), status: evalNum(gHp, tHp, Math.abs(tHp * 0.15)) },
                { label: 'Rarity', value: resolveRarity(guess).toUpperCase(), status: evalNum(gRarIdx, tRarIdx, 1) },
                { label: 'Powders', value: gPows, status: evalNum(gPows, tPows, 1) },
                { label: 'Elements', value: gElems, status: evalElem(gElems, tElems), isElements: true }
            ];
        }
    };

    const getStatusColor = (status: string) => {
        if (status === 'match') return 'bg-[#10b981] border-[#059669] text-white shadow-md'; 
        if (status === 'partial' || status === 'up_close' || status === 'down_close') return 'bg-[#f59e0b] border-[#d97706] text-white shadow-md'; 
        if (status === 'up' || status === 'down' || status === 'wrong') return 'bg-[#ef4444] border-[#dc2626] text-white shadow-md'; 
        if (status === 'name_box') return 'bg-[#8b5cf6] border-[#7c3aed] text-white shadow-md'; 
        return 'bg-[#1e293b] border-[#334155] text-slate-300';
    };

    return (
        <div class="h-full w-full bg-transparent animate-fade-in p-4 md:p-6 overflow-y-auto wynn-scrollbar relative font-sans flex flex-col items-center">
            
            {/* Header */}
            <div class="w-full max-w-5xl flex flex-col sm:flex-row items-center justify-between gap-4 bg-[#0f172a]/80 backdrop-blur-md border border-[#1e293b]/80 p-5 rounded-xl shadow-xl mb-6 shrink-0">
                <div class="flex items-center gap-4">
                    <div class="p-3 rounded-lg shadow-inner text-white flex items-center justify-center" style={{ "background-color": `${props.primaryColor}33`, "border-color": props.primaryColor }}>
                        <img src="/wynncraft/Items/Etc/Wynndle.png" class="w-7 h-7 object-contain drop-shadow-md" style={{ "image-rendering": "pixelated" }} />
                    </div>
                    <div>
                        <h2 class="text-2xl font-bold text-slate-100 drop-shadow-md tracking-wider">WYNNDLE</h2>
                        <p class="text-sm text-slate-400 font-semibold">Guess the item.</p>
                    </div>
                </div>

                <div class="flex bg-[#020617]/50 p-1.5 rounded-lg border border-slate-700/50">
                    <button onClick={() => setWynndleTab('play')} class={`px-4 py-2 text-sm font-bold rounded-md transition-colors flex items-center gap-2 ${wynndleTab() === 'play' ? 'bg-[#1e293b] text-white shadow-sm' : 'text-slate-400 hover:text-slate-200'}`}>
                        Play
                    </button>
                    <button onClick={() => setWynndleTab('history')} class={`px-4 py-2 text-sm font-bold rounded-md transition-colors flex items-center gap-2 ${wynndleTab() === 'history' ? 'bg-[#1e293b] text-white shadow-sm' : 'text-slate-400 hover:text-slate-200'}`}>
                        <History size={16} /> Past Runs
                    </button>
                </div>
            </div>

            <Show when={wynndleTab() === 'play'}>
                {/* Mode Selectors */}
                <div class="w-full max-w-5xl flex flex-col sm:flex-row items-center justify-between mb-6 shrink-0">
                    <div class="flex items-center gap-2 mb-4 sm:mb-0">
                        <div class="flex bg-[#111] p-1 rounded-lg border border-[#333] shadow-md">
                            <button onClick={() => changePlayMode('daily')} class={`px-4 py-1.5 text-xs font-bold rounded transition-colors flex items-center gap-2 ${playMode() === 'daily' ? 'bg-[#2a2a2a] text-white shadow-sm' : 'text-slate-500 hover:text-slate-300'}`}>Daily Mode</button>
                            <button onClick={() => changePlayMode('endless')} class={`px-4 py-1.5 text-xs font-bold rounded transition-colors flex items-center gap-2 ${playMode() === 'endless' ? 'bg-[#2a2a2a] text-white shadow-sm' : 'text-slate-500 hover:text-slate-300'}`}>Endless</button>
                        </div>
                        <div class="flex bg-[#111] p-1 rounded-lg border border-[#333] shadow-md">
                            <button onClick={() => changeGameMode('weapon')} class={`px-4 py-1.5 text-xs font-bold rounded transition-colors flex items-center gap-2 ${gameMode() === 'weapon' ? 'bg-[#2a2a2a] text-white shadow-sm' : 'text-slate-500 hover:text-slate-300'}`}>Weapons</button>
                            <button onClick={() => changeGameMode('armor')} class={`px-4 py-1.5 text-xs font-bold rounded transition-colors flex items-center gap-2 ${gameMode() === 'armor' ? 'bg-[#2a2a2a] text-white shadow-sm' : 'text-slate-500 hover:text-slate-300'}`}>Armors</button>
                        </div>
                    </div>
                    
                    <div class="flex items-center gap-2">
                        <button onClick={() => setIsHelpOpen(!isHelpOpen())} class="p-1.5 rounded-lg bg-[#222] border border-[#333] text-slate-400 hover:text-white hover:bg-[#2a2a2a] transition-colors" title="How to play">
                            <HelpCircle size={18} />
                        </button>
                        <Show when={playMode() === 'endless'}>
                            <button onClick={initGame} class="flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-bold text-white transition-all shadow-md" style={{ "background-color": props.primaryColor }}>
                                <RotateCcw size={14} /> <span class="hidden sm:inline">Restart</span>
                            </button>
                        </Show>
                    </div>
                </div>

                {/* Help Overlay */}
                <Show when={isHelpOpen()}>
                    <div class="w-full max-w-5xl bg-[#181a1b] border border-[#2e3033] p-3 rounded-lg mb-4 text-xs text-slate-300 shadow-md">
                        <h3 class="font-bold text-white mb-1.5 uppercase tracking-widest flex items-center gap-2">
                            <HelpCircle size={14} /> How to play Wynndle
                        </h3>
                        <ul class="list-disc pl-5 space-y-1">
                            <li>Guess the randomly selected Wynncraft {gameMode()} in {MAX_GUESSES} tries.</li>
                            <li><strong class="text-emerald-400">Green</strong> cells indicate an exact match.</li>
                            <li><strong class="text-amber-400">Yellow</strong> cells indicate a close match (sharing at least one element, or stats within 15%).</li>
                            <li><strong class="text-rose-400">Red</strong> cells with arrows indicate the target's value is Higher (Up Arrow) or Lower (Down Arrow).</li>
                            <li>Rarity order: Unique &lt; Rare &lt; Legendary &lt; Fabled &lt; Mythic.</li>
                            <Show when={gameMode() === 'weapon'}><li>Attack Speed order: Super Slow &lt; Very Slow &lt; Slow &lt; Normal &lt; Fast &lt; Very Fast &lt; Super Fast.</li></Show>
                        </ul>
                    </div>
                </Show>

                {/* Hints Section */}
                <div class="w-full max-w-5xl flex justify-center gap-3 md:gap-6 mb-6 shrink-0">
                    <div class="bg-[#1a1c1d] border border-[#333] rounded-lg p-2 w-[120px] md:w-[140px] flex flex-col items-center justify-center text-center shadow-md h-20 relative overflow-hidden group">
                        <div class="absolute inset-0 bg-[#222] flex flex-col items-center justify-center transition-transform duration-500" classList={{"-translate-y-full": guesses().length >= 5}}>
                            <Dna size={16} class="text-slate-400 mb-1" />
                            <span class="text-[9px] font-bold text-slate-500 uppercase tracking-widest leading-tight">Random ID<br/>in {Math.max(0, 5 - guesses().length)} guesses</span>
                        </div>
                        <Show when={guesses().length >= 5}>
                            <Show when={revealHint1()} fallback={
                                <button onClick={() => setRevealHint1(true)} class="absolute inset-0 flex flex-col items-center justify-center bg-[#1e293b] hover:bg-[#334155] transition-colors cursor-pointer z-10">
                                    <span class="text-[10px] font-bold text-emerald-400 uppercase tracking-widest px-2">Click to Reveal</span>
                                </button>
                            }>
                                <span class="text-[11px] font-bold text-emerald-400 animate-fade-in break-words w-full leading-tight">{randomIdHint()}</span>
                            </Show>
                        </Show>
                    </div>

                    <div class="bg-[#1a1c1d] border border-[#333] rounded-lg p-2 w-[120px] md:w-[140px] flex flex-col items-center justify-center text-center shadow-md h-20 relative overflow-hidden group">
                        <div class="absolute inset-0 bg-[#222] flex flex-col items-center justify-center transition-transform duration-500" classList={{"-translate-y-full": guesses().length >= 7}}>
                            <ImageIcon size={16} class="text-slate-400 mb-1" />
                            <span class="text-[9px] font-bold text-slate-500 uppercase tracking-widest leading-tight">Icon<br/>in {Math.max(0, 7 - guesses().length)} guesses</span>
                        </div>
                        <Show when={guesses().length >= 7}>
                            <Show when={revealHint2()} fallback={
                                <button onClick={() => setRevealHint2(true)} class="absolute inset-0 flex flex-col items-center justify-center bg-[#1e293b] hover:bg-[#334155] transition-colors cursor-pointer z-10">
                                    <span class="text-[10px] font-bold text-emerald-400 uppercase tracking-widest px-2">Click to Reveal</span>
                                </button>
                            }>
                                <img src={getSpritePath(targetItem()?.subType, targetItem()?.type)} class="w-8 h-8 object-contain animate-fade-in drop-shadow-md" style={{ "image-rendering": "pixelated" }} onError={(e) => e.currentTarget.style.display = 'none'} />
                            </Show>
                        </Show>
                    </div>

                    <div class="bg-[#1a1c1d] border border-[#333] rounded-lg p-2 w-[120px] md:w-[140px] flex flex-col items-center justify-center text-center shadow-md h-20 relative overflow-hidden group">
                        <div class="absolute inset-0 bg-[#222] flex flex-col items-center justify-center transition-transform duration-500" classList={{"-translate-y-full": guesses().length >= 9}}>
                            <CaseUpper size={16} class="text-slate-400 mb-1" />
                            <span class="text-[9px] font-bold text-slate-500 uppercase tracking-widest leading-tight">First Letter<br/>in {Math.max(0, 9 - guesses().length)} guesses</span>
                        </div>
                        <Show when={guesses().length >= 9}>
                            <Show when={revealHint3()} fallback={
                                <button onClick={() => setRevealHint3(true)} class="absolute inset-0 flex flex-col items-center justify-center bg-[#1e293b] hover:bg-[#334155] transition-colors cursor-pointer z-10">
                                    <span class="text-[10px] font-bold text-emerald-400 uppercase tracking-widest px-2">Click to Reveal</span>
                                </button>
                            }>
                                <span class="text-2xl font-black text-amber-400 font-mono animate-fade-in drop-shadow-lg">{(targetItem()?.displayName || targetItem()?.name || targetItem()?.internalName || '?').charAt(0)}</span>
                            </Show>
                        </Show>
                    </div>
                </div>

                {/* Game End Banner */}
                <Show when={gameState() !== 'playing'}>
                    <div class={`w-full max-w-5xl p-4 rounded-xl border mb-6 flex flex-col items-center text-center shadow-xl animate-fade-in ${gameState() === 'won' ? 'bg-[#0f3d2e]/80 border-[#10b981]' : 'bg-[#40131e]/80 border-[#f43f5e]'}`}>
                        <h2 class={`text-2xl font-black mb-1 uppercase tracking-widest ${gameState() === 'won' ? 'text-[#10b981]' : 'text-[#f43f5e]'}`}>
                            {gameState() === 'won' ? 'You Won!' : 'Game Over'}
                        </h2>
                        <p class="text-slate-300 text-sm mb-4">
                            The {gameMode()} was <strong class="text-white text-base ml-1 px-2 py-0.5 bg-black/40 rounded border border-white/10 shadow-inner">{targetItem()?.displayName || targetItem()?.name || targetItem()?.internalName}</strong>
                        </p>

                        <Show when={playMode() === 'daily'}>
                            <div class="mb-4 text-xs font-bold text-slate-400">
                                Next {gameMode()} in <span class="text-white font-mono">{timeLeft()}</span>
                            </div>
                        </Show>

                        <div class="flex flex-wrap gap-3 justify-center">
                            <button onClick={handleShare} class="flex items-center gap-2 px-4 py-2 rounded font-bold text-white shadow-lg transition-all hover:scale-105 uppercase tracking-wider text-xs bg-blue-600 hover:brightness-110">
                                <Share2 size={14} /> {shareText()}
                            </button>
                            
                            <Show when={playMode() === 'daily'}>
                                <button 
                                    onClick={handleManualSave} 
                                    disabled={hasSavedRun()}
                                    class={`flex items-center gap-2 px-4 py-2 rounded font-bold text-white shadow-lg transition-all hover:scale-105 uppercase tracking-wider text-xs ${hasSavedRun() ? 'bg-emerald-700 opacity-60 cursor-not-allowed hover:scale-100' : 'bg-emerald-600 hover:brightness-110'}`}
                                >
                                    <Save size={14} /> {hasSavedRun() ? 'Saved to Past Runs!' : 'Save Run'}
                                </button>
                            </Show>

                            <button onClick={() => {
                                if (playMode() === 'daily') changePlayMode('endless');
                                else initGame();
                            }} class={`px-4 py-2 rounded font-bold text-white shadow-lg transition-all hover:scale-105 uppercase tracking-wider text-xs ${gameState() === 'won' ? 'bg-[#10b981] hover:brightness-110' : 'bg-[#f43f5e] hover:brightness-110'}`}>
                                {playMode() === 'daily' ? 'Play Endless Mode' : 'Play Again'}
                            </button>
                        </div>
                    </div>
                </Show>

                {/* Search Input */}
                <Show when={gameState() === 'playing'}>
                    <div class="w-full max-w-[500px] relative z-20 mb-6 shrink-0">
                        <div class="relative">
                            <Search size={16} class="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                            <input 
                                type="text" 
                                placeholder={`Type a ${gameMode()} name...`} 
                                value={searchQuery()} 
                                onInput={(e) => setSearchQuery(e.currentTarget.value)} 
                                class="w-full bg-[#111] border border-[#333] focus:border-slate-500 rounded py-2 pl-9 pr-3 text-white font-bold outline-none shadow-lg transition-colors placeholder-slate-600 text-center text-sm"
                            />
                        </div>
                        
                        <Show when={searchResults().length > 0}>
                            <div class="absolute top-full left-0 right-0 mt-1 bg-[#181a1b] border border-[#2e3033] rounded shadow-2xl overflow-hidden flex flex-col">
                                <For each={searchResults()}>{(w: any) => (
                                    <button 
                                        onClick={() => handleGuess(w)}
                                        class="flex items-center gap-3 px-3 py-2 hover:bg-[#2a2a2a] transition-colors border-b border-[#2e3033] last:border-0 text-left"
                                    >
                                        <img src={getSpritePath(w.subType, w.type)} class="w-6 h-6 object-contain opacity-80" style={{ "image-rendering": "pixelated" }} onError={(e) => e.currentTarget.style.display = 'none'} />
                                        <div class="flex flex-col">
                                            <span class="font-bold text-white text-xs" style={{ color: getRarityColor(resolveRarity(w)) }}>{w.displayName || w.name || w.internalName}</span>
                                            <span class="text-[9px] text-slate-500 uppercase tracking-widest font-semibold">Lv. {w.requirements?.level || w.level || 0} • {w.subType || w.type}</span>
                                        </div>
                                    </button>
                                )}</For>
                            </div>
                        </Show>
                    </div>
                </Show>

                {/* Guesses Grid */}
                <div class="w-full max-w-7xl flex-1 flex flex-col gap-1.5 overflow-x-auto pb-8 custom-scrollbar">
                    <div class={`min-w-[800px] ${gameMode() === 'weapon' ? 'grid-cols-8' : 'grid-cols-7'}`}>
                        
                        {/* Header Row */}
                        <div class={`grid gap-1.5 mb-1.5 px-2 ${gameMode() === 'weapon' ? 'grid-cols-8' : 'grid-cols-7'}`}>
                            <For each={gameMode() === 'weapon' ? ['Weapon', 'Class', 'Level', 'Avg DPS', 'Speed', 'Rarity', 'Powders', 'Elements'] : ['Armor', 'Type', 'Level', 'Health', 'Rarity', 'Powders', 'Elements']}>{col => (
                                <div class="text-[9px] font-bold text-slate-400 uppercase tracking-widest flex items-end justify-center pb-0.5 border-b border-[#333]">{col}</div>
                            )}</For>
                        </div>

                        {/* Guesses */}
                        <div class="flex flex-col gap-1.5 px-2">
                            <For each={Array.from({length: MAX_GUESSES})}>{(_, idx) => {
                                const guess = () => guesses()[idx()];
                                const isFilled = () => !!guess();
                                const evals = createMemo(() => isFilled() ? evaluateGuess(guess()) : []);

                                return (
                                    <div class={`grid gap-1.5 h-[56px] ${gameMode() === 'weapon' ? 'grid-cols-8' : 'grid-cols-7'}`}>
                                        <Show when={isFilled()} fallback={
                                            <For each={Array.from({length: gameMode() === 'weapon' ? 8 : 7})}>{() => (
                                                <div class="bg-[#111]/50 border border-[#222] rounded w-full h-full shadow-inner"></div>
                                            )}</For>
                                        }>
                                            <For each={evals()}>{(ev: GuessEvaluation) => (
                                                <div class={`relative rounded border flex items-center justify-center transition-all duration-500 animate-fade-in text-center px-1 ${getStatusColor(ev.status)}`}>
                                                    
                                                    <Show when={ev.isName}>
                                                        <div class="flex flex-col items-center justify-center w-full">
                                                            <img src={ev.icon as string} class="w-6 h-6 object-contain mb-0.5 drop-shadow-md" style={{ "image-rendering": "pixelated" }} onError={(e) => e.currentTarget.style.display = 'none'} />
                                                            <span class="text-[9px] font-black leading-tight truncate w-full px-0.5 drop-shadow-md" style={{ color: getRarityColor(ev.rarityStr as string) }}>{ev.value}</span>
                                                        </div>
                                                    </Show>

                                                    <Show when={ev.isElements}>
                                                        <div class="flex flex-wrap items-center justify-center gap-0.5 w-full">
                                                            <Show when={(ev.value as string[]).length > 0} fallback={<span class="text-[10px] font-bold drop-shadow-md">None</span>}>
                                                                <For each={ev.value as string[]}>{el => (
                                                                    <img src={`/wynncraft/Items/Element/${el}.png`} class="w-4 h-4 object-contain drop-shadow-md" style={{ "image-rendering": "pixelated" }} title={el} />
                                                                )}</For>
                                                            </Show>
                                                        </div>
                                                    </Show>

                                                    <Show when={!ev.isName && !ev.isElements}>
                                                        <div class="flex items-center justify-center gap-0.5 w-full">
                                                            <span class="text-xs font-black drop-shadow-md leading-tight">{ev.value}</span>
                                                            <Show when={ev.status.includes('up')}>
                                                                <ArrowUp size={14} class="text-white drop-shadow-md shrink-0 ml-1" stroke-width={3} />
                                                            </Show>
                                                            <Show when={ev.status.includes('down')}>
                                                                <ArrowDown size={14} class="text-white drop-shadow-md shrink-0 ml-1" stroke-width={3} />
                                                            </Show>
                                                        </div>
                                                    </Show>
                                                </div>
                                            )}</For>
                                        </Show>
                                    </div>
                                );
                            }}</For>
                        </div>
                    </div>
                </div>
            </Show>

            <Show when={wynndleTab() === 'history'}>
                <div class="w-full max-w-5xl flex-1 flex flex-col items-center">
                    <div class="flex gap-8 mb-8 bg-[#181a1b] border border-[#2e3033] rounded-xl px-10 py-6 shadow-xl text-center">
                        <div class="flex flex-col items-center">
                            <span class="text-slate-400 font-bold text-xs uppercase mb-3 border-b border-[#333] pb-1">Weapon Streak</span>
                            <div class="flex gap-6">
                                <div class="flex flex-col">
                                    <span class="text-3xl font-black text-white">{playerWynndle()?.weapon?.streak || 0}</span>
                                    <span class="text-[9px] text-slate-500 font-bold uppercase tracking-widest flex items-center gap-1 justify-center"><Flame size={12} class="text-rose-500"/> Current</span>
                                </div>
                                <div class="flex flex-col">
                                    <span class="text-3xl font-black text-amber-400">{playerWynndle()?.weapon?.maxStreak || 0}</span>
                                    <span class="text-[9px] text-slate-500 font-bold uppercase tracking-widest flex items-center gap-1 justify-center"><Flame size={12} class="text-amber-500"/> Max</span>
                                </div>
                            </div>
                        </div>
                        <div class="w-px bg-[#333]"></div>
                        <div class="flex flex-col items-center">
                            <span class="text-slate-400 font-bold text-xs uppercase mb-3 border-b border-[#333] pb-1">Armor Streak</span>
                            <div class="flex gap-6">
                                <div class="flex flex-col">
                                    <span class="text-3xl font-black text-white">{playerWynndle()?.armor?.streak || 0}</span>
                                    <span class="text-[9px] text-slate-500 font-bold uppercase tracking-widest flex items-center gap-1 justify-center"><Flame size={12} class="text-rose-500"/> Current</span>
                                </div>
                                <div class="flex flex-col">
                                    <span class="text-3xl font-black text-amber-400">{playerWynndle()?.armor?.maxStreak || 0}</span>
                                    <span class="text-[9px] text-slate-500 font-bold uppercase tracking-widest flex items-center gap-1 justify-center"><Flame size={12} class="text-amber-500"/> Max</span>
                                </div>
                            </div>
                        </div>
                    </div>

                    <Show when={(playerWynndle()?.history || []).length > 0} fallback={
                        <div class="flex flex-col items-center justify-center text-slate-500 p-8 text-center bg-[#111] rounded-xl border border-dashed border-[#333] w-full min-h-[300px]">
                            <History size={48} class="mb-4 opacity-50" />
                            <p class="font-bold uppercase tracking-widest mb-2">No History</p>
                            <p class="text-xs">Play the daily mode to record your past runs here.</p>
                        </div>
                    }>
                        <div class="w-full flex flex-col gap-4">
                            <For each={reversedHistory()}>{(run: any, idxAccessor) => (
                                <div class="bg-[#181a1b] border border-[#2e3033] rounded-lg p-4 flex flex-col shadow-md gap-3">
                                    <div class="flex items-center justify-between">
                                        <div class="flex flex-col">
                                            <span class="text-sm font-bold text-white">{run.date} - {run.type.charAt(0).toUpperCase() + run.type.slice(1)}</span>
                                            <span class="text-xs text-slate-400 font-semibold">Target: <strong class="text-white">{run.target}</strong></span>
                                        </div>
                                        <div class="flex items-center gap-6">
                                            <span class={`font-black text-lg ${run.won ? 'text-emerald-400' : 'text-rose-400'}`}>
                                                {run.won ? run.guesses : 'X'} / {run.maxGuesses}
                                            </span>
                                            <button onClick={() => deleteHistory((playerWynndle()?.history || []).length - 1 - idxAccessor())} class="p-2 text-rose-500 hover:bg-rose-500/10 rounded transition-colors" title="Delete record">
                                                <Trash2 size={16} />
                                            </button>
                                        </div>
                                    </div>
                                    <Show when={run.emojis}>
                                        <div class="bg-[#111] border border-[#222] rounded p-2 text-center text-[11px] tracking-[0.2em] whitespace-pre-wrap leading-relaxed select-all">
                                            {run.emojis}
                                        </div>
                                    </Show>
                                </div>
                            )}</For>
                        </div>
                    </Show>
                </div>
            </Show>

        </div>
    );
}