import { createSignal, createMemo, createEffect, Show, For, onMount, onCleanup } from 'solid-js';
import {
	Search, ArrowUp, ArrowDown, RotateCcw, HelpCircle, Dna, Image as ImageIcon, CaseUpper,
	History, Trash2, Share2, Save, Flame, Play, Trophy, Clock, Check, X, Sparkles, Target
} from 'lucide-solid';
import { globalState } from '../store/itemStore';
import { KitStyles, Hero, Panel, Chip, TabPill, EmptyState } from './Kit';

const RARITIES = ['unique', 'rare', 'legendary', 'fabled', 'mythic'];
const SPEEDS = ['SUPER_SLOW', 'VERY_SLOW', 'SLOW', 'NORMAL', 'FAST', 'VERY_FAST', 'SUPER_FAST'];

const getSpritePath = (subType: string, type: string) => {
	const s = String(subType || '').toLowerCase();
	if (['bow', 'spear', 'wand', 'dagger', 'relik'].includes(s)) return `/wynncraft/Items/Weapons/${s}.png`;
	if (['helmet', 'chestplate', 'leggings', 'boots'].includes(s)) return `/wynncraft/Items/Armours/${s}.png`;
	if (['ring', 'bracelet', 'necklace'].includes(s)) return `/wynncraft/Items/Accessories/${s}.png`;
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
	const r = String(rarity || '').toLowerCase();
	if (r === 'unique') return '#ffff55';
	if (r === 'rare') return '#ff55ff';
	if (r === 'legendary') return '#55ffff';
	if (r === 'fabled') return '#ff5555';
	if (r === 'mythic') return '#e08ce0';
	return '#aaaaaa';
};
// Utilities for UTC Time Management
const getUTCString = () => {
	const now = new Date();
	return `${now.getUTCFullYear()}-${now.getUTCMonth() + 1}-${now.getUTCDate()}`;
};
const getUTCYesterdayString = () => {
	const now = new Date();
	const yesterday = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - 1));
	return `${yesterday.getUTCFullYear()}-${yesterday.getUTCMonth() + 1}-${yesterday.getUTCDate()}`;
};
// Stored run keys are YYYY-M-D - show them day-first like the rest of the app.
const fmtRunDate = (s: any) => {
	const parts = String(s || '').split('-');
	if (parts.length !== 3) return String(s || '');
	return `${parts[2].padStart(2, '0')}/${parts[1].padStart(2, '0')}/${parts[0]}`;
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
	const P = () => props.primaryColor || '#4f46e5';
	const flat = () => (props.currentPlayer?.theme?.style || 'flat') === 'flat';
	const [timeLeft, setTimeLeft] = createSignal('');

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
		const seed = (h1 ^ h2 ^ h3 ^ h4) >>> 0;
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
				} catch (e) {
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

	const updateStreakOnly = async (won: boolean) => {
		if (playMode() !== 'daily' || !props.saveProfile) return;
		const todayStr = getUTCString();
		const yesterdayStr = getUTCYesterdayString();
		const currentWynndle = JSON.parse(JSON.stringify(playerWynndle()));
		const modeKey = gameMode();
		if (!currentWynndle.weapon) currentWynndle.weapon = { streak: 0, maxStreak: 0, lastPlayed: '' };
		if (!currentWynndle.armor) currentWynndle.armor = { streak: 0, maxStreak: 0, lastPlayed: '' };
		const modeData = currentWynndle[modeKey];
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
		if (currentWynndle.streak !== undefined) {
			delete currentWynndle.streak;
			delete currentWynndle.maxStreak;
			delete currentWynndle.lastPlayed;
		}
		await props.saveProfile({ wynndle: currentWynndle });
	};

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
			const saveData = { guesses: newGuesses.map(g => g.internalName), state: newState };
			localStorage.setItem(`wynndle_daily_${profileId}_${gameMode()}_${todayStr}`, JSON.stringify(saveData));
			if (newState !== 'playing') {
				updateStreakOnly(newState === 'won');
			}
		}
	};

	const handleShare = () => {
		const todayStr = getUTCString();
		let text = `Wynndle ${gameMode().charAt(0).toUpperCase() + gameMode().slice(1)} ${playMode() === 'daily' ? `[${fmtRunDate(todayStr)}]` : '(Endless)'}\n`;
		text += `${gameState() === 'won' ? guesses().length : 'X'}/${MAX_GUESSES}\n`;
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
			if (checkDmg(b.baseEarthDamage) || checkDmg(item.earthDamage) || checkDef(b.baseEarthDefence) || checkDef(item.earthDefence)) arr.push('earth');
			if (checkDmg(b.baseThunderDamage) || checkDmg(item.thunderDamage) || checkDef(b.baseThunderDefence) || checkDef(item.thunderDefence)) arr.push('thunder');
			if (checkDmg(b.baseWaterDamage) || checkDmg(item.waterDamage) || checkDef(b.baseWaterDefence) || checkDef(item.waterDefence)) arr.push('water');
			if (checkDmg(b.baseFireDamage) || checkDmg(item.fireDamage) || checkDef(b.baseFireDefence) || checkDef(item.fireDefence)) arr.push('fire');
			if (checkDmg(b.baseAirDamage) || checkDmg(item.airDamage) || checkDef(b.baseAirDefence) || checkDef(item.airDefence)) arr.push('air');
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
		const baseBox: GuessEvaluation = {
			label: gameMode() === 'weapon' ? 'Weapon' : 'Armor',
			value: guess.displayName || guess.name || guess.internalName,
			status: isMatch ? 'match' : 'name_box', isName: true,
			icon: getSpritePath(guess.subType, guess.type), rarityStr: resolveRarity(guess)
		};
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
	const cellStyle = (status: string) => {
		if (status === 'match') return { background: '#10b981', 'border-color': '#059669' };
		if (status === 'partial' || status === 'up_close' || status === 'down_close') return { background: '#f59e0b', 'border-color': '#d97706' };
		if (status === 'up' || status === 'down' || status === 'wrong') return { background: '#ef4444', 'border-color': '#dc2626' };
		if (status === 'name_box') return { background: '#8b5cf6', 'border-color': '#7c3aed' };
		return { background: 'rgba(2,6,23,.55)', 'border-color': '#1e293b' };
	};
	const seg = (on: boolean, hue: string = P()) => on
		? { 'border-color': `${hue}88`, background: `${hue}1f`, color: '#fff' }
		: { 'border-color': '#1e293b', background: '#020617', color: '#94a3b8' };

	const HEADERS = () => gameMode() === 'weapon'
		? ['Weapon', 'Class', 'Level', 'Avg DPS', 'Speed', 'Rarity', 'Powders', 'Elements']
		: ['Armor', 'Type', 'Level', 'Health', 'Rarity', 'Powders', 'Elements'];
	const COLS = () => gameMode() === 'weapon' ? 8 : 7;
	const modeHue = () => gameMode() === 'weapon' ? '#55ff55' : '#55ffff';
	const streakOf = (k: 'weapon' | 'armor') => playerWynndle()?.[k] || { streak: 0, maxStreak: 0 };

	const HintCard = (p: {
		icon: any; title: string; unlockAt: number; revealed: () => boolean;
		onReveal: () => void; hue: string; children: any;
	}) => {
		const left = () => Math.max(0, p.unlockAt - guesses().length);
		const open = () => guesses().length >= p.unlockAt;
		return (
			<div class="relative overflow-hidden rounded-xl border p-3 min-h-[104px] flex flex-col items-center justify-center text-center gap-1.5 transition-colors"
				style={{ 'border-color': open() ? `${p.hue}55` : '#1e293b', background: open() ? `linear-gradient(155deg, ${p.hue}12, rgba(6,10,22,.92))` : 'rgba(2,6,23,.6)' }}>
				<span class="text-[9px] font-black uppercase tracking-[0.16em] flex items-center gap-1.5" style={{ color: open() ? p.hue : '#475569' }}>
					{p.icon} {p.title}
				</span>
				<Show when={open()} fallback={
					<span class="text-[10px] font-bold text-slate-500 leading-snug">
						Unlocks in <span class="text-white font-mono">{left()}</span> more guess{left() === 1 ? '' : 'es'}
					</span>
				}>
					<Show when={p.revealed()} fallback={
						<button onClick={p.onReveal}
							class="mt-0.5 px-3 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all hover:brightness-125"
							style={{ background: `${p.hue}22`, color: p.hue, border: `1px solid ${p.hue}55` }}>
							Click to reveal
						</button>
					}>
						{p.children}
					</Show>
				</Show>
			</div>
		);
	};

	return (
		<div class={`w-full flex flex-col gap-5 pb-14 font-sans ${flat() ? 'wynndle-flat' : ''}`}>
			<KitStyles />
			<style>{`
.wyn-scroll::-webkit-scrollbar{width:8px;height:8px}
.wyn-scroll::-webkit-scrollbar-track{background:#0b1120;border-radius:8px}
.wyn-scroll::-webkit-scrollbar-thumb{background:linear-gradient(#8b5cf6,#22d3ee);border-radius:8px;border:2px solid #0b1120}
.wyn-scroll::-webkit-scrollbar-thumb:hover{background:linear-gradient(#a78bfa,#67e8f9)}
@keyframes wynPop{from{opacity:0;transform:translateY(6px) scale(.97)}to{opacity:1;transform:none}}
.wyn-pop{animation:wynPop .32s cubic-bezier(.2,.8,.3,1) both}
/* ---- FLAT: same colours, sharp corners. Scoped to .wynndle-flat ---- */
.wynndle-flat [class*="rounded"]{border-radius:0}
.wynndle-flat .kit-card:hover{transform:none}
.wynndle-flat .wyn-scroll::-webkit-scrollbar-track{border-radius:0}
.wynndle-flat .wyn-scroll::-webkit-scrollbar-thumb{border-radius:0}
`}</style>

			<Hero
				img="/wynncraft/Items/Etc/Wynndle.png"
				title="Wynndle"
				sub={`Guess the hidden Wynncraft ${gameMode() === 'weapon' ? 'weapon' : 'armour piece'} in ${MAX_GUESSES} tries.`}
				accent="#8b5cf6"
				badges={
					<>
						<Chip hue="#fb7185"><Flame size={9} class="inline mr-1" />Weapon streak {streakOf('weapon').streak || 0}</Chip>
						<Chip hue="#38bdf8"><Flame size={9} class="inline mr-1" />Armour streak {streakOf('armor').streak || 0}</Chip>
						<Chip hue="#22d3ee"><Clock size={9} class="inline mr-1" />Next daily {timeLeft()}</Chip>
					</>
				}
				right={
					<div class="flex flex-wrap gap-1.5">
						<TabPill active={wynndleTab() === 'play'} onClick={() => setWynndleTab('play')} accent="#8b5cf6" icon={<Play size={13} />}>Play</TabPill>
						<TabPill active={wynndleTab() === 'history'} onClick={() => setWynndleTab('history')} accent="#22d3ee" icon={<History size={13} />}>Past Runs</TabPill>
					</div>
				}
			/>

			<Show when={wynndleTab() === 'play'}>
				{/* MODE TOOLBAR */}
				<div class="flex flex-wrap items-center gap-3 rounded-xl border px-3 py-2.5"
					style={{ 'border-color': '#8b5cf630', background: 'linear-gradient(120deg, #8b5cf612, rgba(6,10,22,.94))' }}>
					<div class="flex items-center gap-1.5">
						<span class="text-[9px] font-black uppercase tracking-widest text-slate-500 mr-0.5">Mode</span>
						<button onClick={() => changePlayMode('daily')} class="px-3 py-1.5 rounded-lg border text-[11px] font-bold transition-colors" style={seg(playMode() === 'daily', '#8b5cf6')}>Daily</button>
						<button onClick={() => changePlayMode('endless')} class="px-3 py-1.5 rounded-lg border text-[11px] font-bold transition-colors" style={seg(playMode() === 'endless', '#8b5cf6')}>Endless</button>
					</div>
					<div class="w-px h-6 bg-[#1e293b] hidden sm:block" />
					<div class="flex items-center gap-1.5">
						<span class="text-[9px] font-black uppercase tracking-widest text-slate-500 mr-0.5">Pool</span>
						<button onClick={() => changeGameMode('weapon')} class="px-3 py-1.5 rounded-lg border text-[11px] font-bold transition-colors" style={seg(gameMode() === 'weapon', '#55ff55')}>Weapons</button>
						<button onClick={() => changeGameMode('armor')} class="px-3 py-1.5 rounded-lg border text-[11px] font-bold transition-colors" style={seg(gameMode() === 'armor', '#55ffff')}>Armour</button>
					</div>
					<div class="ml-auto flex items-center gap-1.5">
						<span class="text-[10px] font-mono font-bold text-slate-400 px-2">
							{guesses().length} / {MAX_GUESSES} used
						</span>
						<button onClick={() => setIsHelpOpen(v => !v)}
							class="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-[10px] font-black uppercase tracking-widest transition-colors"
							style={seg(isHelpOpen(), '#fbbf24')}>
							<HelpCircle size={12} /> How to play
						</button>
						<Show when={playMode() === 'endless'}>
							<button onClick={initGame}
								class="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all hover:brightness-125"
								style={{ background: '#8b5cf6', color: '#fff' }}>
								<RotateCcw size={12} /> New item
							</button>
						</Show>
					</div>
				</div>

				{/* HELP */}
				<Show when={isHelpOpen()}>
					<Panel title="How to play" icon={<HelpCircle size={15} />} accent="#fbbf24" delay={40}
						right={
							<button onClick={() => setIsHelpOpen(false)} class="text-slate-400 hover:text-white shrink-0"><X size={16} /></button>
						}>
						<div class="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-2">
							{[
								{ c: '#10b981', t: 'Exact match', d: 'That column is identical to the hidden item.' },
								{ c: '#f59e0b', t: 'Close', d: 'Shares at least one element, or the number is within 15%.' },
								{ c: '#ef4444', t: 'Wrong way', d: 'The arrow points to where the hidden value sits - higher or lower.' },
								{ c: '#8b5cf6', t: 'Your guess', d: 'The item you tried. Its name is never colour-coded, only its rarity tag.' },
							].map(r => (
								<div class="rounded-lg border p-2.5 flex items-start gap-2.5" style={{ 'border-color': `${r.c}44`, background: `${r.c}0d` }}>
									<span class="w-4 h-4 rounded shrink-0 mt-0.5" style={{ background: r.c }} />
									<div class="min-w-0">
										<span class="text-[11px] font-black text-white block">{r.t}</span>
										<span class="text-[10px] text-slate-400 leading-snug">{r.d}</span>
									</div>
								</div>
							))}
						</div>
						<ul class="flex flex-col gap-1.5 text-[12px] text-slate-300 leading-relaxed">
							<li class="flex gap-2"><span class="text-violet-400">•</span><span>Hints unlock at <strong class="text-white">5, 7 and 9</strong> guesses - a random identification, the icon, then the first letter.</span></li>
							<li class="flex gap-2"><span class="text-violet-400">•</span><span>Rarity order: Unique &lt; Rare &lt; Legendary &lt; Fabled &lt; Mythic.</span></li>
							<Show when={gameMode() === 'weapon'}>
								<li class="flex gap-2"><span class="text-violet-400">•</span><span>Attack speed order: Super Slow &lt; Very Slow &lt; Slow &lt; Normal &lt; Fast &lt; Very Fast &lt; Super Fast.</span></li>
							</Show>
							<li class="flex gap-2"><span class="text-violet-400">•</span><span>Daily runs reset at midnight UTC and feed your streak. Endless is unranked practice.</span></li>
						</ul>
					</Panel>
				</Show>

				{/* HINTS */}
				<div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
					<HintCard icon={<Dna size={12} />} title="Random identification" unlockAt={5} hue="#34d399"
						revealed={revealHint1} onReveal={() => setRevealHint1(true)}>
						<span class="text-[12px] font-black text-emerald-300 leading-tight break-words px-1">{randomIdHint()}</span>
					</HintCard>
					<HintCard icon={<ImageIcon size={12} />} title="Item icon" unlockAt={7} hue="#38bdf8"
						revealed={revealHint2} onReveal={() => setRevealHint2(true)}>
						<img src={getSpritePath(targetItem()?.subType, targetItem()?.type)} class="w-9 h-9 object-contain drop-shadow"
							style={{ 'image-rendering': 'pixelated' }} onError={e => (e.currentTarget.style.display = 'none')} />
					</HintCard>
					<HintCard icon={<CaseUpper size={12} />} title="First letter" unlockAt={9} hue="#fbbf24"
						revealed={revealHint3} onReveal={() => setRevealHint3(true)}>
						<span class="text-3xl font-black font-mono text-amber-300 drop-shadow">
							{(targetItem()?.displayName || targetItem()?.name || targetItem()?.internalName || '?').charAt(0)}
						</span>
					</HintCard>
				</div>

				{/* RESULT */}
				<Show when={gameState() !== 'playing'}>
					<div class="relative overflow-hidden rounded-2xl border p-5 flex flex-col items-center text-center gap-3 wyn-pop"
						style={gameState() === 'won'
							? { 'border-color': '#10b98166', background: 'linear-gradient(150deg, rgba(16,185,129,.18), rgba(6,10,22,.94) 65%)' }
							: { 'border-color': '#f43f5e66', background: 'linear-gradient(150deg, rgba(244,63,94,.18), rgba(6,10,22,.94) 65%)' }}>
						<span class="text-[9px] font-black uppercase tracking-[0.3em]" style={{ color: gameState() === 'won' ? '#34d399' : '#fb7185' }}>
							{playMode() === 'daily' ? 'Daily result' : 'Endless result'}
						</span>
						<h2 class="text-2xl font-black uppercase tracking-widest" style={{ color: gameState() === 'won' ? '#34d399' : '#fb7185' }}>
							{gameState() === 'won' ? 'You got it!' : 'Out of guesses'}
						</h2>
						<p class="text-slate-300 text-sm flex items-center gap-2 flex-wrap justify-center">
							The {gameMode() === 'weapon' ? 'weapon' : 'armour'} was
							<strong class="text-white text-base px-2 py-0.5 bg-black/45 rounded border border-white/10"
								style={{ color: getRarityColor(resolveRarity(targetItem())) }}>
								{targetItem()?.displayName || targetItem()?.name || targetItem()?.internalName}
							</strong>
							<span class="font-mono font-black text-white">{gameState() === 'won' ? guesses().length : 'X'}/{MAX_GUESSES}</span>
						</p>
						<Show when={playMode() === 'daily'}>
							<span class="text-[11px] font-bold text-slate-400 flex items-center gap-1.5">
								<Clock size={12} /> Next {gameMode()} in <span class="text-white font-mono">{timeLeft()}</span>
							</span>
						</Show>
						<div class="flex flex-wrap gap-2 justify-center pt-1">
							<button onClick={handleShare}
								class="flex items-center gap-2 px-4 py-2 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all hover:brightness-125"
								style={{ background: '#3b82f6', color: '#fff' }}>
								<Share2 size={13} /> {shareText()}
							</button>
							<Show when={playMode() === 'daily'}>
								<button onClick={handleManualSave} disabled={hasSavedRun()}
									class="flex items-center gap-2 px-4 py-2 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all disabled:opacity-60"
									style={{ background: hasSavedRun() ? '#065f46' : '#10b981', color: '#fff' }}>
									<Show when={hasSavedRun()} fallback={<Save size={13} />}><Check size={13} /></Show>
									{hasSavedRun() ? 'Saved to Past Runs' : 'Save run'}
								</button>
							</Show>
							<button onClick={() => { if (playMode() === 'daily') changePlayMode('endless'); else initGame(); }}
								class="flex items-center gap-2 px-4 py-2 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all hover:brightness-125"
								style={{ background: gameState() === 'won' ? '#10b981' : '#f43f5e', color: '#fff' }}>
								<Play size={13} /> {playMode() === 'daily' ? 'Play endless' : 'Play again'}
							</button>
						</div>
					</div>
				</Show>

				{/* SEARCH */}
				<Show when={gameState() === 'playing'}>
					<div class="w-full max-w-[560px] mx-auto relative z-20">
						<div class="relative">
							<Search size={16} class="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
							<input
								type="text"
								placeholder={`Type a ${gameMode() === 'weapon' ? 'weapon' : 'armour'} name…`}
								value={searchQuery()}
								onInput={e => setSearchQuery(e.currentTarget.value)}
								class="w-full bg-[#020617] border border-[#334155] focus:border-violet-400 rounded-lg py-2.5 pl-9 pr-3 text-white font-bold outline-none shadow-lg transition-colors placeholder-slate-600 text-center text-sm"
							/>
						</div>
						<Show when={searchResults().length > 0}>
							<div class="absolute top-full left-0 right-0 mt-1 bg-[#0b1120] border border-[#334155] rounded-lg shadow-2xl overflow-hidden flex flex-col">
								<For each={searchResults()}>{(w: any) => (
									<button onClick={() => handleGuess(w)}
										class="flex items-center gap-3 px-3 py-2 hover:bg-[#1e293b] transition-colors border-b border-[#1e293b] last:border-0 text-left">
										<img src={getSpritePath(w.subType, w.type)} class="w-6 h-6 object-contain shrink-0"
											style={{ 'image-rendering': 'pixelated' }} onError={e => (e.currentTarget.style.display = 'none')} />
										<div class="flex flex-col min-w-0">
											<span class="font-bold text-white text-xs truncate">{w.displayName || w.name || w.internalName}</span>
											<span class="text-[9px] uppercase tracking-widest font-semibold" style={{ color: getRarityColor(resolveRarity(w)) }}>
												Lv. {w.requirements?.level || w.level || 0} · {w.subType || w.type} · {resolveRarity(w)}
											</span>
										</div>
									</button>
								)}</For>
							</div>
						</Show>
					</div>
				</Show>

				{/* GUESS BOARD */}
				<Panel title="Your guesses" icon={<Target size={15} />} accent={modeHue()} delay={80}
					note="Green = exact · amber = close · red = the arrow shows which way to go"
					right={<Chip hue="#8b5cf6">{guesses().length} / {MAX_GUESSES}</Chip>}
					bodyClass="p-0">
					<Show when={currentPool().length > 0} fallback={
						<div class="p-6">
							<EmptyState accent="#8b5cf6" icon={<Sparkles size={28} />} title="Database needed"
								sub="Wynndle pulls its items from your local database. Open Settings & Data and press Update Databases, then come back." />
						</div>
					}>
						<div class="overflow-x-auto wyn-scroll p-3">
							<div class="min-w-[880px] flex flex-col gap-1.5">
								<div class="grid gap-1.5 px-0.5" style={{ 'grid-template-columns': `repeat(${COLS()}, minmax(0,1fr))` }}>
									<For each={HEADERS()}>{col => (
										<div class="text-[9px] font-black text-slate-400 uppercase tracking-widest flex items-end justify-center pb-1 border-b border-[#1e293b]">{col}</div>
									)}</For>
								</div>
								<For each={Array.from({ length: MAX_GUESSES })}>{(_, idx) => {
									const guess = () => guesses()[idx()];
									const isFilled = () => !!guess();
									const evals = createMemo(() => isFilled() ? evaluateGuess(guess()) : []);
									return (
										<div class="grid gap-1.5 h-[64px]" style={{ 'grid-template-columns': `repeat(${COLS()}, minmax(0,1fr))` }}>
											<Show when={isFilled()} fallback={
												<For each={Array.from({ length: COLS() })}>{() => (
													<div class="rounded-lg border border-dashed w-full h-full"
														style={{ background: 'rgba(2,6,23,.45)', 'border-color': '#1e293b' }} />
												)}</For>
											}>
												<For each={evals()}>{(ev: GuessEvaluation) => (
													<div class="relative rounded-lg border flex items-center justify-center text-center px-1 text-white wyn-pop overflow-hidden"
														style={{ ...cellStyle(ev.status), 'animation-delay': `${idx() * 30}ms` }}>
														<Show when={ev.isName}>
															<div class="flex flex-col items-center justify-center w-full gap-0.5">
																<img src={ev.icon as string} class="w-5 h-5 object-contain drop-shadow"
																	style={{ 'image-rendering': 'pixelated' }} onError={e => (e.currentTarget.style.display = 'none')} />
																<span class="text-[9px] font-black leading-tight line-clamp-2 w-full px-0.5 text-white drop-shadow">{ev.value}</span>
																<span class="text-[7px] font-black uppercase tracking-wider px-1 rounded-sm bg-black/45"
																	style={{ color: getRarityColor(ev.rarityStr as string) }}>{ev.rarityStr}</span>
															</div>
														</Show>
														<Show when={ev.isElements}>
															<div class="flex flex-wrap items-center justify-center gap-0.5 w-full">
																<Show when={(ev.value as string[]).length > 0} fallback={<span class="text-[10px] font-bold drop-shadow">None</span>}>
																	<For each={ev.value as string[]}>{el => (
																		<img src={`/wynncraft/Items/Element/${el}.png`} class="w-4 h-4 object-contain drop-shadow"
																			style={{ 'image-rendering': 'pixelated' }} title={el} />
																	)}</For>
																</Show>
															</div>
														</Show>
														<Show when={!ev.isName && !ev.isElements}>
															<div class="flex items-center justify-center gap-0.5 w-full">
																<span class="text-[11px] font-black drop-shadow leading-tight">{ev.value}</span>
																<Show when={ev.status.includes('up')}><ArrowUp size={14} class="text-white drop-shadow shrink-0" stroke-width={3} /></Show>
																<Show when={ev.status.includes('down')}><ArrowDown size={14} class="text-white drop-shadow shrink-0" stroke-width={3} /></Show>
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
					</Show>
				</Panel>
			</Show>

			{/* HISTORY */}
			<Show when={wynndleTab() === 'history'}>
				<div class="grid grid-cols-1 md:grid-cols-2 gap-5 items-start">
					<For each={[
						{ key: 'weapon' as const, label: 'Weapon streak', hue: '#55ff55', icon: '/wynncraft/Items/Weapons/bow.png' },
						{ key: 'armor' as const, label: 'Armour streak', hue: '#55ffff', icon: '/wynncraft/Items/Armours/chestplate.png' }
					]}>{m => (
						<Panel title={m.label} icon={<Flame size={15} />} accent={m.hue} delay={60}
							right={<Chip hue={m.hue}>{streakOf(m.key).lastPlayed ? `Last ${fmtRunDate(streakOf(m.key).lastPlayed)}` : 'Not played yet'}</Chip>}>
							<div class="flex items-center gap-4">
								<img src={m.icon} class="w-8 h-8 object-contain shrink-0" style={{ 'image-rendering': 'pixelated' }} />
								<div class="flex-1 grid grid-cols-2 gap-3">
									<div class="rounded-xl border p-3" style={{ 'border-color': `${m.hue}33`, background: `${m.hue}0d` }}>
										<div class="text-[26px] leading-none font-black font-mono text-white">{streakOf(m.key).streak || 0}</div>
										<div class="text-[8px] font-black uppercase tracking-widest text-slate-500 flex items-center gap-1 mt-1.5">
											<Flame size={9} class="text-rose-500" /> Current
										</div>
									</div>
									<div class="rounded-xl border border-amber-500/30 bg-amber-500/8 p-3">
										<div class="text-[26px] leading-none font-black font-mono text-amber-400">{streakOf(m.key).maxStreak || 0}</div>
										<div class="text-[8px] font-black uppercase tracking-widest text-slate-500 flex items-center gap-1 mt-1.5">
											<Trophy size={9} class="text-amber-500" /> Best
										</div>
									</div>
								</div>
							</div>
						</Panel>
					)}</For>
				</div>

				<Panel title="Past runs" icon={<History size={15} />} accent="#22d3ee" delay={120}
					note="Saved daily runs on this profile, newest first"
					right={<Chip hue="#22d3ee">{(playerWynndle()?.history || []).length} saved</Chip>}>
					<Show when={(playerWynndle()?.history || []).length > 0} fallback={
						<EmptyState accent="#22d3ee" icon={<History size={28} />} title="No history yet"
							sub="Finish a daily run and press Save run to keep its emoji grid here."
							action="Go play" onAction={() => setWynndleTab('play')} />
					}>
						<div class="flex flex-col gap-3">
							<For each={reversedHistory()}>{(run: any, idxAccessor) => (
								<div class="rounded-xl border border-[#1e293b] p-3.5 flex flex-col gap-2.5 kit-card"
									style={{ background: 'linear-gradient(160deg, rgba(15,23,42,.85), rgba(6,10,22,.95))' }}>
									<div class="flex items-start justify-between gap-3 flex-wrap">
										<div class="min-w-0">
											<span class="text-[13px] font-black text-white flex items-center gap-2 flex-wrap">
												{fmtRunDate(run.date)}
												<span class="text-[9px] font-black uppercase tracking-widest px-1.5 py-0.5 rounded border"
													style={{ color: run.type === 'weapon' ? '#55ff55' : '#55ffff', 'border-color': run.type === 'weapon' ? '#55ff5544' : '#55ffff44', background: run.type === 'weapon' ? '#55ff5512' : '#55ffff12' }}>
													{run.type}
												</span>
												<span class="text-[9px] font-black uppercase tracking-widest px-1.5 py-0.5 rounded border"
													style={run.won
														? { color: '#34d399', 'border-color': '#34d39944', background: '#34d39912' }
														: { color: '#fb7185', 'border-color': '#fb718544', background: '#fb718512' }}>
													{run.won ? 'Won' : 'Lost'}
												</span>
											</span>
											<span class="text-[11px] text-slate-400 font-semibold block mt-0.5">
												Target: <strong class="text-white">{run.target}</strong>
											</span>
										</div>
										<div class="flex items-center gap-3 shrink-0">
											<span class="font-black text-lg font-mono" style={{ color: run.won ? '#34d399' : '#fb7185' }}>
												{run.won ? run.guesses : 'X'} / {run.maxGuesses}
											</span>
											<button onClick={() => deleteHistory((playerWynndle()?.history || []).length - 1 - idxAccessor())}
												class="p-2 rounded-lg text-rose-400 border border-rose-500/30 bg-rose-500/10 hover:bg-rose-500 hover:text-white transition-colors" title="Delete record">
												<Trash2 size={14} />
											</button>
										</div>
									</div>
									<Show when={run.emojis}>
										<div class="bg-[#020617] border border-[#1e293b] rounded-lg p-2.5 text-center text-[12px] tracking-[0.2em] whitespace-pre-wrap leading-relaxed select-all">
											{run.emojis}
										</div>
									</Show>
								</div>
							)}</For>
						</div>
					</Show>
				</Panel>
			</Show>

			<div class="flex items-center justify-center gap-2 pt-1 text-[9px] font-black uppercase tracking-[0.28em] text-slate-700">
				<Sparkles size={11} /> Wynndle · streaks and runs are stored in your profile
			</div>
		</div>
	);
}