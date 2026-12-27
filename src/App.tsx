// src/App.tsx
import { createSignal, createEffect, onMount, onCleanup, Show, For, createMemo } from 'solid-js';
import {
	Menu, User, Users, RefreshCw, CheckCircle, Plus, Download, Upload, Image as ImageIcon, Sliders, Trash2,
	Camera, Save, FolderOpen, FolderInput, RotateCcw, AlertTriangle, X, ChevronUp,
	Cpu, Archive, ArchiveRestore, Layers, GitBranch, ShieldCheck, HardDrive, Power, Clock, TrendingUp, Palette,
	ZoomIn, ZoomOut, Monitor
} from 'lucide-solid';
import { globalState, loadDatabaseIntoStore } from './store/itemStore';
import { showToast } from './store/toastStore';
import Toaster from './components/Toaster';
import { flatCount } from './engine/wynnbuilderEncoding';
import { PlayerProfile, Theme, BackupManifest, BackupScopeData, UpdateCheckData } from './types/wynncraft';
import { KitStyles, Hero, Panel } from './components/Kit';
import Dashboard from './components/Dashboard';
import About from './components/About';
import Catalogue from './components/Catalogue';
import Builder from './components/Builder';
import SavedBuilds from './components/SavedBuilds';
import Crafting from './components/Crafting';
import Mounts, { type MountTab } from './components/Mounts';
import Materials from './components/Materials';
import WynnMap from './components/Map';
import Raids from './components/Raids';
import Lootruns from './components/Lootruns';
import Annihilation from './components/Annihilation';
import Wynndle from './components/Wynndle';
import Characters from './components/Characters';
import Guild from './components/Guild';
import WynnAccount from './components/WynnAccount';
import SkinMaker from './components/SkinMaker';
import WarPlanner from './components/WarPlanner';
const APP_VERSION = '1.1.3'; // keep in sync with package.json
const defaultTheme: Theme = { primaryColor: '#4f46e5', bgImage: '', bgBlur: 8, style: 'flat', uiScale: 100 };
const splash = (pct: number, label: string) => {
	try { (window as any).wynnApi?.splashProgress?.(pct, label); } catch { }
};
const formatBytes = (n: number): string => {
	if (!isFinite(n) || n <= 0) return '0 B';
	if (n < 1024) return `${n} B`;
	if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
	return `${(n / (1024 * 1024)).toFixed(1)} MB`;
};
const shortCommit = (c: string | null | undefined) => (c ? String(c).slice(0, 10) : '-');
const dateOnly = (d: string | null | undefined) => (d ? new Date(d).toLocaleDateString() : '-');
const readableOn = (hex: string): string => {
	const h = String(hex || '').replace('#', '');
	const n = h.length === 3 ? h.split('').map(c => c + c).join('') : h.padEnd(6, '0');
	const r = parseInt(n.slice(0, 2), 16) / 255;
	const g = parseInt(n.slice(2, 4), 16) / 255;
	const b = parseInt(n.slice(4, 6), 16) / 255;
	const L = 0.2126 * r + 0.7152 * g + 0.0722 * b;
	return L > 0.55 ? '#06101f' : '#ffffff';
};
const IconSplit = (p: { size?: number }) => (
	<svg width={p.size || 14} height={p.size || 14} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
		<rect x="3" y="4" width="18" height="16" rx="2" /><line x1="12" y1="4" x2="12" y2="20" />
	</svg>
);
const IconStack = (p: { size?: number }) => (
	<svg width={p.size || 14} height={p.size || 14} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
		<rect x="3" y="4" width="18" height="16" rx="2" /><line x1="3" y1="12" x2="21" y2="12" />
	</svg>
);
const IconSwap = (p: { size?: number }) => (
	<svg width={p.size || 14} height={p.size || 14} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
		<path d="M8 3 4 7l4 4" /><path d="M4 7h16" /><path d="m16 21 4-4-4-4" /><path d="M20 17H4" />
	</svg>
);
const IconExpand = (p: { size?: number }) => (
	<svg width={p.size || 13} height={p.size || 13} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
		<path d="M15 3h6v6" /><path d="M9 21H3v-6" /><path d="M21 3l-7 7" /><path d="M3 21l7-7" />
	</svg>
);
export default function App() {
	if (typeof window !== 'undefined' && !(window as any).__toolboxPatched) {
		(window as any).__toolboxPatched = true;
		window.alert = (message?: any) => {
			const text = String(message ?? '');
			const l = text.toLowerCase();
			const type: 'success' | 'error' | 'info' =
				(l.includes('fail') || l.includes('invalid') || l.includes('error') || l.includes('missing') || l.includes('unknown') || l.includes('empty')) ? 'error'
					: (l.includes('copied') || l.includes('success') || l.includes('imported') || l.includes('restored')) ? 'success'
						: 'info';
			showToast(text, type);
		};
		const fallbackCopy = (text: string) => {
			try {
				const ta = document.createElement('textarea');
				ta.value = text;
				ta.style.position = 'fixed';
				ta.style.opacity = '0';
				document.body.appendChild(ta);
				ta.focus();
				ta.select();
				const ok = document.execCommand('copy');
				document.body.removeChild(ta);
				return ok;
			} catch { return false; }
		};
		try {
			if (navigator.clipboard && navigator.clipboard.writeText) {
				const orig = navigator.clipboard.writeText.bind(navigator.clipboard);
				(navigator.clipboard as any).writeText = (t: string) => orig(t).catch(() => { fallbackCopy(t); });
			} else {
				(navigator as any).clipboard = { writeText: (t: string) => Promise.resolve(fallbackCopy(t)) };
			}
		} catch (e) { /* keep going */ }
	}
	const [activeTab, setActiveTab] = createSignal<string>('dashboard');
	const [isMobileMenuOpen, setIsMobileMenuOpen] = createSignal(false);
	const [savedBuildsCategory, setSavedBuildsCategory] = createSignal<'Builds' | 'Crafted Items'>('Builds');
	const [mountsTab, setMountsTab] = createSignal<MountTab>('guide');
	const [isProfileMenuOpen, setIsProfileMenuOpen] = createSignal(false);
	const [isDeleteModalOpen, setIsDeleteModalOpen] = createSignal(false);
	const [isSaving, setIsSaving] = createSignal(false);
	const [appAlertOpen, setAppAlertOpen] = createSignal(false);
	const [appAlertMessage, setAppAlertMessage] = createSignal('');
	const [appConfirmOpen, setAppConfirmOpen] = createSignal(false);
	const [appConfirmMessage, setAppConfirmMessage] = createSignal('');
	const [appConfirmCallback, setAppConfirmCallback] = createSignal<(() => void) | null>(null);
	const showAlert = (msg: string) => { setAppAlertMessage(msg); setAppAlertOpen(true); };
	const showConfirm = (msg: string, cb: () => void) => { setAppConfirmMessage(msg); setAppConfirmCallback(() => cb); setAppConfirmOpen(true); };
	const handleConfirmAction = () => { const cb = appConfirmCallback(); if (cb) cb(); setAppConfirmOpen(false); setAppConfirmCallback(null); };
	const [players, setPlayers] = createSignal<PlayerProfile[]>([
		{ id: 'p1', name: 'New Player', profilePic: '', theme: { ...defaultTheme }, builds: [], mounts: [] }
	]);
	const [activePlayerId, setActivePlayerId] = createSignal<string>('p1');
	const [storageInfo, setStorageInfo] = createSignal({ path: '', isCustom: false });
	const [isUpdating, setIsUpdating] = createSignal(false);
	const [dbStatus, setDbStatus] = createSignal<any>({ lastUpdated: null, counts: { items: 0, ingredients: 0, recipes: 0, sets: 0, atree: false } });
	const [errorMsg, setErrorMsg] = createSignal<string | null>(null);
	const [scope, setScope] = createSignal<BackupScopeData | null>(null);
	const engineInfo = createMemo(() => dbStatus().engine || scope()?.engine || null);
	// ================= DUAL VIEW STATE =================
	const [splitMode, setSplitMode] = createSignal(false);
	const [paneA, setPaneA] = createSignal('catalogue');
	const [paneB, setPaneB] = createSignal('builder');
	const [splitRatio, setSplitRatio] = createSignal(0.5);
	const [splitStacked, setSplitStacked] = createSignal(false);
	const [dragging, setDragging] = createSignal(false);
	const [winW, setWinW] = createSignal(typeof window !== 'undefined' ? window.innerWidth : 1400);
	let splitRef!: HTMLDivElement;
	const stacked = createMemo(() => splitStacked() || winW() < 900);
	const refreshStatus = async () => {
		try { const res = await window.wynnApi.getDbStatus(); if (res.success) setDbStatus(res.data); } catch { }
	};
	const refreshScope = async () => {
		try { const res = await window.wynnApi.backupScope(); if (res.success && res.data) setScope(res.data); } catch { }
	};
	const fetchStorageInfo = async () => {
		try {
			const res = await window.wynnApi.getStoragePathInfo();
			if (res.success) setStorageInfo({ path: res.path, isCustom: res.isCustom });
		} catch { }
	};
	const reloadProfiles = async () => {
		const profileRes = await window.wynnApi.loadProfiles();
		if (profileRes.success && profileRes.data) {
			const safePlayers = profileRes.data.players.map((p: any) => ({ ...p, mounts: p.mounts || [], builds: p.builds || [] }));
			setPlayers(safePlayers);
			setActivePlayerId(profileRes.data.activePlayerId);
		}
	};
	onMount(async () => {
		const t0 = Date.now();
		try {
			splash(14, 'Loading player profiles…');
			const res = await window.wynnApi.loadProfiles();
			if (res.success && res.data) {
				const safePlayers = res.data.players.map((p: any) => ({ ...p, mounts: p.mounts || [], builds: p.builds || [] }));
				setPlayers(safePlayers);
				if (safePlayers.some((p: PlayerProfile) => p.id === res.data.activePlayerId)) setActivePlayerId(res.data.activePlayerId);
				else setActivePlayerId(safePlayers[0].id);
			}
			splash(40, 'Reading local database…');
			await loadDatabaseIntoStore();
			splash(68, 'Checking engine version…');
			await refreshStatus();
			await refreshScope();
			splash(86, 'Loading storage settings…');
			await fetchStorageInfo();
		} catch (e) {
			/* the app still opens */
		} finally {
			const elapsed = Date.now() - t0;
			if (elapsed < 750) await new Promise(r => setTimeout(r, 750 - elapsed));
			splash(100, 'Ready');
			try { await (window as any).wynnApi?.appReady?.(); } catch { }
		}
	});
	const currentPlayer = () => players().find(p => p.id === activePlayerId()) || players()[0];
	const accent = () => currentPlayer().theme.primaryColor;
	const accentText = () => readableOn(accent());
	const themeStyle = () => (currentPlayer().theme.style || 'flat') as 'glass' | 'flat';
	const flat = () => themeStyle() === 'flat';
	const scrim = () => flat() ? 'bg-black/60' : 'bg-black/60 backdrop-blur-sm';
	// ================= WHOLE-APP UI SCALE =================
	// Stored per profile as a percent. Applied through webFrame zoom so it works
	// at EVERY resolution / aspect ratio (1080p, 1440p, ultrawide, small laptops)
	// and keeps canvas pointer maths correct. Never tied to a screen size.
	const uiScale = () => {
		const raw = Number(currentPlayer().theme.uiScale ?? 100);
		const n = isFinite(raw) && raw > 0 ? raw : 100;
		return Math.min(200, Math.max(50, Math.round(n)));
	};
	const setUiScale = (pct: number) => {
		const clamped = Math.min(200, Math.max(50, Math.round(Number(pct) || 100)));
		updatePlayer({ theme: { ...currentPlayer().theme, uiScale: clamped } });
	};
	createEffect(() => {
		const factor = uiScale() / 100;
		try { (window as any).wynnApi?.setUiScale?.(factor); } catch { }
	});
	const updatePlayer = async (updates: Partial<PlayerProfile>) => {
		const updatedPlayers = players().map(p => p.id === activePlayerId() ? { ...p, ...updates } : p);
		setPlayers(updatedPlayers);
		await window.wynnApi.saveProfiles({ players: updatedPlayers, activePlayerId: activePlayerId() });
	};
	const saveProfileData = async (updates: any) => {
		const updatedPlayers = players().map(p => p.id === activePlayerId() ? { ...p, ...updates } : p);
		setPlayers(updatedPlayers);
		await window.wynnApi.saveProfiles({ players: updatedPlayers, activePlayerId: activePlayerId() });
	};
	const handleSwitchPlayer = async (id: string) => {
		setActivePlayerId(id);
		setIsProfileMenuOpen(false);
		await window.wynnApi.saveProfiles({ players: players(), activePlayerId: id });
	};
	const createNewPlayer = async () => {
		const newId = 'p_' + Date.now();
		const newPlayer: PlayerProfile = { id: newId, name: 'New Player', profilePic: '', theme: { ...defaultTheme }, builds: [], mounts: [] };
		const newPlayersList = [...players(), newPlayer];
		setPlayers(newPlayersList);
		setActivePlayerId(newId);
		await window.wynnApi.saveProfiles({ players: newPlayersList, activePlayerId: newId });
	};
	const promptDeletePlayer = () => {
		if (players().length <= 1) { showAlert("You must have at least one player profile!"); return; }
		setIsDeleteModalOpen(true);
	};
	const confirmDeletePlayer = async () => {
		const newPlayers = players().filter(p => p.id !== activePlayerId());
		const newActiveId = newPlayers[0].id;
		setPlayers(newPlayers);
		setActivePlayerId(newActiveId);
		setIsDeleteModalOpen(false);
		await window.wynnApi.saveProfiles({ players: newPlayers, activePlayerId: newActiveId });
	};
	const handleSaveToDisk = async () => {
		setIsSaving(true);
		await window.wynnApi.saveProfiles({ players: players(), activePlayerId: activePlayerId() });
		setTimeout(() => setIsSaving(false), 600);
	};
	const handleOpenFolder = async () => await window.wynnApi.openStorageFolder();
	const handleChangeStorageFolder = async () => {
		const res = await window.wynnApi.changeStoragePath();
		if (res.success && res.path) {
			await fetchStorageInfo();
			await loadDatabaseIntoStore();
			await reloadProfiles();
			await refreshScope();
			setUpdateCheck(null);
		}
	};
	const handleResetStorageFolder = () => {
		showConfirm("Reset storage location back to default OS AppData folder?", async () => {
			const res = await window.wynnApi.resetStoragePath();
			if (res.success) {
				await fetchStorageInfo();
				await loadDatabaseIntoStore();
				await reloadProfiles();
				await refreshScope();
				setUpdateCheck(null);
			}
		});
	};
	const downscaleImage = (file: File, maxWidth: number, maxHeight: number): Promise<string> => {
		return new Promise((resolve) => {
			const reader = new FileReader();
			reader.onload = (event) => {
				if (file.type === 'image/gif') { resolve(event.target?.result as string); return; }
				const img = new Image();
				img.onload = () => {
					const canvas = document.createElement('canvas');
					let width = img.width; let height = img.height;
					if (width > maxWidth || height > maxHeight) {
						const ratio = Math.min(maxWidth / width, maxHeight / height);
						width = Math.round(width * ratio); height = Math.round(height * ratio);
					}
					canvas.width = width; canvas.height = height;
					const ctx = canvas.getContext('2d');
					ctx?.drawImage(img, 0, 0, width, height);
					resolve(canvas.toDataURL('image/webp', 0.8));
				};
				img.src = event.target?.result as string;
			};
			reader.readAsDataURL(file);
		});
	};
	const handleBgUpload = async (e: Event) => {
		const file = (e.target as HTMLInputElement).files?.[0];
		if (file) updatePlayer({ theme: { ...currentPlayer().theme, bgImage: await downscaleImage(file, 3840, 2160) } });
	};
	const handleProfilePicUpload = async (e: Event) => {
		const file = (e.target as HTMLInputElement).files?.[0];
		if (file) updatePlayer({ profilePic: await downscaleImage(file, 200, 200) });
	};
	const handleExportProfile = () => {
		const data = JSON.stringify(currentPlayer());
		const blob = new Blob([data], { type: 'application/json' });
		const a = document.createElement('a');
		a.href = URL.createObjectURL(blob);
		a.download = `${currentPlayer().name.replace(/[^a-z0-9]/gi, '_')}.wtp`;
		a.click();
	};
	const handleImportProfile = (e: Event) => {
		const file = (e.target as HTMLInputElement).files?.[0];
		if (!file) return;
		const reader = new FileReader();
		reader.onload = (event) => {
			try {
				const imported = JSON.parse(event.target?.result as string);
				if (imported.id && imported.theme) {
					imported.id = 'p_' + Date.now();
					imported.mounts = imported.mounts || [];
					imported.builds = imported.builds || [];
					setPlayers([...players(), imported]);
					handleSwitchPlayer(imported.id);
				} else showAlert("Invalid .wtp file format.");
			} catch (err) { showAlert("Failed to parse the profile file."); }
		};
		reader.readAsText(file);
		(e.target as HTMLInputElement).value = '';
	};
	createEffect(() => {
		if (activeTab() === 'settings' || activeTab() === 'dashboard') { refreshStatus(); refreshScope(); }
	});
	const [updateCheck, setUpdateCheck] = createSignal<UpdateCheckData | null>(null);
	const [checking, setChecking] = createSignal(false);
	const [checkError, setCheckError] = createSignal<string | null>(null);
	const checkTone = createMemo(() => {
		const c = updateCheck();
		if (!c) return null;
		if (c.neverUpdated) return { color: '#fb7185', title: 'Nothing installed yet', sub: 'Download the database and engine so the app works offline.' };
		if (c.upToDate) return { color: '#34d399', title: "You're up to date", sub: 'Your data and engine match the current live release.' };
		return { color: '#fbbf24', title: 'Update available', sub: 'A newer game data version or engine build is live.' };
	});
	const silentRecheck = async () => {
		try {
			const res = await window.wynnApi.checkForUpdates();
			if (res.success && res.data) setUpdateCheck(res.data);
		} catch { }
	};
	const handleCheckUpdates = async () => {
		setChecking(true); setCheckError(null);
		try {
			const res = await window.wynnApi.checkForUpdates();
			if (res.success && res.data) {
				setUpdateCheck(res.data);
				showToast(
					res.data.neverUpdated ? 'No database installed yet.' : res.data.upToDate ? 'Everything is up to date.' : 'An update is available.',
					res.data.neverUpdated ? 'error' : res.data.upToDate ? 'success' : 'info'
				);
			} else setCheckError(res.error || 'Could not reach the update service.');
		} catch (e: any) {
			setCheckError(e?.message || 'Could not reach the update service.');
		} finally {
			setChecking(false);
		}
	};
	const handleUpdateDatabase = async () => {
		setIsUpdating(true); setErrorMsg(null);
		try {
			const res = await window.wynnApi.updateDatabases();
			if (res.success) {
				setDbStatus(res.data);
				await loadDatabaseIntoStore();
				await refreshScope();
				await silentRecheck();
				showToast('Databases and engine updated.', 'success');
			} else setErrorMsg(res.error || "Failed to update database.");
		} catch (err: any) { setErrorMsg(err.message || "A fatal error occurred."); }
		finally { setIsUpdating(false); }
	};
	const [backupBusy, setBackupBusy] = createSignal<'idle' | 'export' | 'inspect' | 'restore'>('idle');
	const [backupNote, setBackupNote] = createSignal<string | null>(null);
	const [backupError, setBackupError] = createSignal<string | null>(null);
	const [pendingBackup, setPendingBackup] = createSignal<BackupManifest | null>(null);
	const [restoreOpen, setRestoreOpen] = createSignal(false);
	const [needsRestart, setNeedsRestart] = createSignal(false);
	const handleExportBackup = async () => {
		setBackupBusy('export'); setBackupError(null); setBackupNote(null);
		try {
			const res = await window.wynnApi.backupCreate();
			if (res.canceled) { /* user closed the dialog */ }
			else if (res.success) {
				const m = res.manifest;
				setBackupNote(`Saved ${formatBytes(res.zipBytes || 0)} - ${m?.fileCount ?? 0} files including ${m?.engineFiles ?? 0} engine files. Profiles were not included.`);
				showToast('Full offline backup saved.', 'success');
				await refreshScope();
			} else setBackupError(res.error || 'Could not create the backup.');
		} catch (e: any) { setBackupError(e?.message || 'Could not create the backup.'); }
		finally { setBackupBusy('idle'); }
	};
	const handleInspectBackup = async () => {
		setBackupBusy('inspect'); setBackupError(null); setBackupNote(null);
		try {
			const res = await window.wynnApi.backupInspect();
			if (res.success && res.manifest) { setPendingBackup(res.manifest); setRestoreOpen(true); }
			else if (!res.canceled) setBackupError(res.error || 'Could not read that backup.');
		} catch (e: any) { setBackupError(e?.message || 'Could not read that backup.'); }
		finally { setBackupBusy('idle'); }
	};
	const cancelRestore = async () => {
		setRestoreOpen(false); setPendingBackup(null);
		try { await window.wynnApi.backupCancel(); } catch { }
	};
	const executeRestore = async () => {
		setRestoreOpen(false);
		setBackupBusy('restore'); setBackupError(null);
		try {
			const res = await window.wynnApi.backupApply();
			if (res.success) {
				await loadDatabaseIntoStore();
				await refreshStatus();
				await refreshScope();
				setUpdateCheck(null);
				setBackupNote(`Restored ${res.written ?? 0} files. Your profiles were left untouched. Restart to load the restored engine.`);
				setNeedsRestart(true);
				showToast('Backup restored - restart to finish.', 'success');
			} else setBackupError(res.error || 'Restore failed.');
		} catch (e: any) { setBackupError(e?.message || 'Restore failed.'); }
		finally { setPendingBackup(null); setBackupBusy('idle'); }
	};
	const doRestart = async () => {
		try { await (window as any).wynnApi?.restartApp?.(); } catch { }
	};
	const NAV_GROUPS = [
		{
			title: 'WYNNBUILDER', items: [
				{ id: 'catalogue', label: 'Item Catalogue', icon: '/wynncraft/Items/Etc/Catalogue.png' },
				{ id: 'builder', label: 'Build Maker', icon: '/wynncraft/Items/Weapons/bow.png' },
				{ id: 'crafting', label: 'Crafting', icon: '/wynncraft/Items/Etc/Crafting.png' },
				{ id: 'saved-builds', label: 'Saved Builds', icon: '/wynncraft/Items/Etc/Saved.png' }
			]
		},
		{
			title: 'TOOLS & UTILS', items: [
				{ id: 'characters', label: 'Characters', icon: '/wynncraft/Items/Etc/Character.png' },
				{ id: 'guild', label: 'Guild', icon: '/wynncraft/Filter/Rarity/set.webp' },
				{ id: 'war-planner', label: 'War Planner', icon: '/wynncraft/Items/Etc/WarPlanner.png' },
				{ id: 'mounts', label: 'Mount Calculator', icon: '/wynncraft/Items/Etc/Horse.png' },
				{ id: 'skin-maker', label: 'Pixel Studio', icon: '/wynncraft/Items/Etc/PixelStudio.png' }
			]
		},
		{
			title: 'INFORMATION', items: [
				{ id: 'map', label: 'World Map', icon: '/wynncraft/Items/Etc/Map.png' },
				{ id: 'materials', label: 'Gathering', icon: '/wynncraft/Filter/Type/materials.webp' },
				{ id: 'raids', label: 'Raids', icon: '/wynncraft/Filter/Type/weapons.webp' },
				{ id: 'lootruns', label: 'Lootruns', icon: '/wynncraft/Items/Etc/MythicBox.png' },
				{ id: 'annihilation', label: 'Annihilation', icon: '/wynncraft/Items/Element/fire.png' }
			]
		},
		{
			title: 'MINIGAMES', items: [
				{ id: 'wynndle', label: 'Wynndle Minigame', icon: '/wynncraft/Items/Etc/Wynndle.png' }
			]
		},
		{
			title: 'SYSTEM', items: [
				{ id: 'settings', label: 'Settings & Data', icon: '/wynncraft/Items/Etc/Settings.png' },
				{ id: 'about', label: 'About', icon: '/wynncraft/Items/Charms/charm.png' }
			]
		}
	];
	const tabMeta = (id: string) => {
		if (id === 'dashboard') return { label: 'Dashboard', icon: '/wynncraft/Items/Etc/Dashboard.png' };
		for (const g of NAV_GROUPS) for (const it of g.items) if (it.id === id) return it;
		return { label: id, icon: '/wynncraft/Items/Frame/square.png' };
	};
	const navCls = (on: boolean) =>
		`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-semibold transition-all ${on ? (flat() ? '' : 'shadow-lg') : flat() ? 'text-slate-400 hover:bg-[#22252d] hover:text-slate-200' : 'text-slate-400 hover:bg-[#1e293b]'
		}`;
	const navStyle = (on: boolean) =>
		on ? { 'background-color': accent(), color: flat() ? accentText() : 'white' } : {};
	// ================= DUAL VIEW LOGIC =================
	const navigate = (tab: string) => {
		if (splitMode()) {
			if (paneA() !== tab && paneB() !== tab) setPaneA(tab);
		} else {
			setActiveTab(tab);
		}
		setIsMobileMenuOpen(false);
	};
	const enableSplit = () => {
		const cur = activeTab();
		setPaneA(cur);
		setPaneB(cur === 'builder' ? 'catalogue' : 'builder');
		setSplitRatio(0.5);
		setSplitStacked(window.innerWidth < 1000);
		setSplitMode(true);
		setIsMobileMenuOpen(false);
		setIsProfileMenuOpen(false);
		showToast('Dual view on - drag the dotted bar between the panes. Alt+S toggles it.', 'info');
	};
	const exitSplit = (keep?: string) => {
		setActiveTab(keep || paneA());
		setSplitMode(false);
		setDragging(false);
	};
	const toggleSplit = () => { splitMode() ? exitSplit() : enableSplit(); };
	const choosePane = (pane: 'a' | 'b', id: string) => {
		if (pane === 'a') {
			if (paneB() === id) setPaneB(paneA());
			setPaneA(id);
		} else {
			if (paneA() === id) setPaneA(paneB());
			setPaneB(id);
		}
	};
	const swapPanes = () => { const a = paneA(); setPaneA(paneB()); setPaneB(a); };
	const startDrag = (e: PointerEvent) => {
		e.preventDefault();
		try { (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); } catch { }
		setDragging(true);
	};
	const moveDrag = (e: PointerEvent) => {
		if (!dragging() || !splitRef) return;
		const r = splitRef.getBoundingClientRect();
		const raw = stacked() ? (e.clientY - r.top) / r.height : (e.clientX - r.left) / r.width;
		setSplitRatio(Math.min(0.75, Math.max(0.25, raw)));
	};
	const endDrag = (e: PointerEvent) => {
		setDragging(false);
		try { (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId); } catch { }
	};
	const dividerKey = (e: KeyboardEvent) => {
		const step = 0.02;
		const k = e.key;
		if (k === 'ArrowLeft' || k === 'ArrowUp') { e.preventDefault(); setSplitRatio(r => Math.max(0.25, r - step)); }
		else if (k === 'ArrowRight' || k === 'ArrowDown') { e.preventDefault(); setSplitRatio(r => Math.min(0.75, r + step)); }
		else if (k === 'Home') { e.preventDefault(); setSplitRatio(0.25); }
		else if (k === 'End') { e.preventDefault(); setSplitRatio(0.75); }
		else if (k === 'Enter' || k === ' ') { e.preventDefault(); setSplitRatio(0.5); }
	};
	onMount(() => {
		const onResize = () => setWinW(window.innerWidth);
		const onKey = (e: KeyboardEvent) => {
			if (e.altKey && (e.key === 's' || e.key === 'S')) { e.preventDefault(); toggleSplit(); }
		};
		window.addEventListener('resize', onResize);
		window.addEventListener('keydown', onKey);
		onCleanup(() => {
			window.removeEventListener('resize', onResize);
			window.removeEventListener('keydown', onKey);
		});
	});
	const infoRow = (label: string, value: any, color = '#e2e8f0') => (
		<div class="flex justify-between items-baseline gap-2 text-xs">
			<span class="text-slate-400">{label}</span>
			<span class="font-mono font-bold text-right truncate" style={{ color }}>{value}</span>
		</div>
	);
	const cmpRow = (label: string, value: any, color: string, icon?: any) => (
		<div class="flex justify-between items-baseline gap-2 text-[11px] border-b border-[#1a2333] last:border-0 pb-1 last:pb-0">
			<span class="text-slate-500 flex items-center gap-1">{icon}{label}</span>
			<span class="font-mono font-bold truncate" style={{ color }} title={String(value)}>{value}</span>
		</div>
	);
	// ================= TAB RENDERER =================
	const renderTab = (id: string) => (
		<>
			<Show when={id === 'dashboard'}>
				<Show when={(!globalState.isLoaded || Object.keys(globalState.items || {}).length === 0) && !isUpdating()}>
					<div class="bg-rose-900/40 border-2 border-rose-500/50 rounded-xl p-6 mb-6 flex flex-col items-center justify-center text-center shadow-[0_0_30px_rgba(244,63,94,0.15)] animate-pulse">
						<AlertTriangle size={40} class="text-rose-400 mb-3 drop-shadow-md" />
						<h3 class="text-xl font-black text-white mb-2 tracking-wide uppercase">Database Update Required</h3>
						<p class="text-sm text-rose-200 mb-5 max-w-lg font-medium">Your local item database is empty. Download it once, or restore a full offline backup from Settings.</p>
						<button onClick={() => navigate('settings')} class="px-8 py-3 bg-rose-600 hover:bg-rose-500 text-white text-sm font-bold uppercase tracking-widest rounded-lg transition-all shadow-lg hover:scale-105">Go To Settings</button>
					</div>
				</Show>
				<Dashboard
					primaryColor={currentPlayer().theme.primaryColor}
					currentPlayer={currentPlayer()}
					players={players()}
					saveProfile={saveProfileData}
					setActiveTab={navigate}
					openSaved={(cat) => { setSavedBuildsCategory(cat); navigate('saved-builds'); }}
					setMountsTab={setMountsTab}
					dbStatus={dbStatus()}
					scope={scope()}
					storagePath={storageInfo().path}
					onUpdateDatabases={handleUpdateDatabase}
					isUpdating={isUpdating()}
					appVersion={APP_VERSION}
				/>
			</Show>
			<Show when={id === 'catalogue'}><Catalogue primaryColor={currentPlayer().theme.primaryColor} currentPlayer={currentPlayer()} /></Show>
			<Show when={id === 'builder'}><Builder primaryColor={currentPlayer().theme.primaryColor} currentPlayer={currentPlayer()} saveProfile={saveProfileData} /></Show>
			<Show when={id === 'crafting'}><Crafting primaryColor={currentPlayer().theme.primaryColor} currentPlayer={currentPlayer()} saveProfile={saveProfileData} /></Show>
			<Show when={id === 'saved-builds'}><SavedBuilds primaryColor={currentPlayer().theme.primaryColor} currentPlayer={currentPlayer()} saveProfile={saveProfileData} setActiveTab={navigate} category={savedBuildsCategory()} setCategory={setSavedBuildsCategory} /></Show>
			<Show when={id === 'characters'}><Characters primaryColor={currentPlayer().theme.primaryColor} currentPlayer={currentPlayer()} saveProfile={saveProfileData} setActiveTab={navigate} /></Show>
			<Show when={id === 'guild'}><Guild primaryColor={currentPlayer().theme.primaryColor} currentPlayer={currentPlayer()} saveProfile={saveProfileData} /></Show>
			<Show when={id === 'war-planner'}><WarPlanner primaryColor={currentPlayer().theme.primaryColor} currentPlayer={currentPlayer()} saveProfile={saveProfileData} setActiveTab={navigate} /></Show>
			<Show when={id === 'mounts'}><Mounts primaryColor={currentPlayer().theme.primaryColor} currentPlayer={currentPlayer()} saveProfile={saveProfileData} activeTab={mountsTab()} setActiveTab={setMountsTab} /></Show>
			<Show when={id === 'skin-maker'}><SkinMaker primaryColor={currentPlayer().theme.primaryColor} currentPlayer={currentPlayer()} saveProfile={saveProfileData} /></Show>
			<Show when={id === 'map'}><WynnMap primaryColor={currentPlayer().theme.primaryColor} currentPlayer={currentPlayer()} saveProfile={saveProfileData} setActiveTab={navigate} /></Show>
			<Show when={id === 'materials'}><Materials primaryColor={currentPlayer().theme.primaryColor} currentPlayer={currentPlayer()} /></Show>
			<Show when={id === 'raids'}><Raids primaryColor={currentPlayer().theme.primaryColor} currentPlayer={currentPlayer()} /></Show>
			<Show when={id === 'lootruns'}><Lootruns primaryColor={currentPlayer().theme.primaryColor} currentPlayer={currentPlayer()} /></Show>
			<Show when={id === 'annihilation'}><Annihilation primaryColor={currentPlayer().theme.primaryColor} currentPlayer={currentPlayer()} /></Show>
			<Show when={id === 'wynndle'}><Wynndle primaryColor={currentPlayer().theme.primaryColor} currentPlayer={currentPlayer()} saveProfile={saveProfileData} /></Show>
			<Show when={id === 'about'}><About primaryColor={currentPlayer().theme.primaryColor} currentPlayer={currentPlayer()} appVersion={APP_VERSION} dbStatus={dbStatus()} scope={scope()} /></Show>
			{/* ================= SETTINGS & DATA ================= */}
			<Show when={id === 'settings'}>
				<div class="w-full flex flex-col gap-5 pb-14 font-sans">
					<Hero
						img="/wynncraft/Items/Etc/Settings.png"
						title="Settings & Data"
						sub="Profiles, themes, storage and the offline database - everything stored locally."
						accent={currentPlayer().theme.primaryColor}
						right={
							<button onClick={handleSaveToDisk} disabled={isSaving()}
								class="flex items-center gap-2 px-5 py-2.5 rounded-lg text-[11px] font-black uppercase tracking-widest transition-all hover:brightness-125 disabled:opacity-60"
								style={{ background: accent(), color: accentText() }}>
								<Save size={14} class={isSaving() ? 'animate-bounce' : ''} /> {isSaving() ? 'Saving…' : 'Save Changes'}
							</button>
						}
					/>
					<WynnAccount primaryColor={currentPlayer().theme.primaryColor} />
					<div class="grid grid-cols-1 xl:grid-cols-2 gap-5 items-start">
						<div class="flex flex-col gap-5">
							<Panel title="Storage Location" icon={<HardDrive size={15} />} accent="#38bdf8" delay={60}
								note="Where databases, the engine and profiles live on disk">
								<div class="bg-[#020617]/50 border border-slate-700/80 rounded-lg p-2.5 font-mono text-[11px] text-slate-300 break-all select-all shadow-inner">
									{storageInfo().path || 'Resolving…'}
								</div>
								<div class="flex flex-wrap gap-2">
									<button onClick={handleOpenFolder} class="flex items-center gap-1.5 px-3 py-1.5 bg-slate-800 border border-slate-600 text-slate-200 text-xs font-semibold rounded hover:bg-slate-700 transition-colors shadow-md"><FolderOpen size={14} /> Open in Explorer</button>
									<button onClick={handleChangeStorageFolder} class="flex items-center gap-1.5 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold rounded transition-colors shadow-md"><FolderInput size={14} /> Change Directory</button>
									<Show when={storageInfo().isCustom}><button onClick={handleResetStorageFolder} class="flex items-center gap-1.5 px-3 py-1.5 bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border border-rose-500/30 text-xs font-semibold rounded transition-colors"><RotateCcw size={14} /> Reset</button></Show>
								</div>
							</Panel>
							<Panel title="Local Database" icon={<Cpu size={15} />} accent="#34d399" delay={100}
								note="Offline item cache and the Wynnbuilder calculation engine"
								right={
									<button onClick={handleUpdateDatabase} disabled={isUpdating()}
										class="shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all hover:brightness-125 disabled:opacity-50"
										style={{ background: accent(), color: accentText() }}>
										<RefreshCw size={13} class={isUpdating() ? 'animate-spin' : ''} /> {isUpdating() ? 'Fetching…' : 'Update Databases'}
									</button>
								}>
								<div class="flex items-center gap-2 bg-black/20 p-2.5 rounded border border-[#1e293b]">
									<span class="text-[11px] font-bold text-slate-400 uppercase tracking-widest">Status:</span>
									<Show when={globalState.isLoaded && Object.keys(globalState.items || {}).length > 0} fallback={<span class="text-xs text-amber-500 font-bold flex items-center gap-1">No data found</span>}>
										<span class="text-xs text-emerald-400 font-bold flex items-center gap-1"><CheckCircle size={14} /> Ready Offline</span>
									</Show>
									<span class="text-[10px] text-slate-500 ml-auto border-l border-slate-700 pl-3">Last Updated: {dbStatus().lastUpdated ? new Date(dbStatus().lastUpdated!).toLocaleString() : 'Never'}</span>
								</div>
								<Show when={errorMsg()}><p class="text-xs text-rose-400 bg-rose-500/10 border border-rose-500/20 rounded p-2">{errorMsg()}</p></Show>
								<div class="grid grid-cols-1 md:grid-cols-2 gap-4">
									<div class="bg-[#020617]/50 border border-slate-700/80 rounded-lg p-3">
										<h4 class="text-xs font-bold text-cyan-400 mb-2 border-b border-slate-700/50 pb-1 flex items-center gap-1.5"><Layers size={12} /> Wynncraft V3 API</h4>
										<div class="space-y-1.5">
											{infoRow('Items', globalState.isLoaded ? Object.keys(globalState.items).length.toLocaleString() : '0')}
											{infoRow('Ingredients', globalState.isLoaded ? Object.keys(globalState.ingredients).length.toLocaleString() : '0')}
											{infoRow('Recipes', globalState.isLoaded ? Object.keys(globalState.recipes).length.toLocaleString() : '0')}
										</div>
									</div>
									<div class="bg-[#020617]/50 border border-emerald-500/30 rounded-lg p-3">
										<h4 class="text-xs font-bold text-emerald-400 mb-2 border-b border-slate-700/50 pb-1 flex items-center justify-between gap-2">
											<span class="flex items-center gap-1.5"><Cpu size={12} /> Wynnbuilder Engine</span>
											<Show when={scope()?.enginePresent} fallback={<span class="text-[9px] font-bold text-amber-400 uppercase tracking-widest">Not installed</span>}>
												<span class="text-[9px] font-bold text-emerald-400 uppercase tracking-widest flex items-center gap-1"><ShieldCheck size={10} /> Installed</span>
											</Show>
										</h4>
										<div class="space-y-1.5">
											{infoRow('Data version', engineInfo()?.version || dbStatus().dataVersion || scope()?.dataVersion || '-', '#ffaa00')}
											<div class="flex justify-between items-baseline gap-2 text-xs">
												<span class="text-slate-400 flex items-center gap-1"><GitBranch size={10} /> Commit</span>
												<span class="font-mono font-bold text-slate-300 truncate" title={engineInfo()?.commit || ''}>{shortCommit(engineInfo()?.commit)}</span>
											</div>
											{infoRow('Synced', dateOnly(engineInfo()?.syncedAt))}
											{infoRow('Engine files', scope() ? `${scope()!.engineFiles} (${formatBytes(scope()!.engineBytes)})` : '-', '#55ff55')}
										</div>
									</div>
								</div>
								<div class="bg-[#020617]/40 border border-slate-700/60 rounded-lg p-3">
									<h4 class="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2">Data supplied by the engine</h4>
									<div class="grid grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-1.5">
										{infoRow('Item Sets', globalState.isLoaded ? Object.keys(globalState.sets).length.toLocaleString() : '0', '#55ff55')}
										{infoRow('Ability Tree', globalState.isLoaded && Object.keys(globalState.atree).length > 0 ? 'Loaded' : 'Missing', globalState.isLoaded && Object.keys(globalState.atree).length > 0 ? '#55ff55' : '#fb7185')}
										{infoRow('Aspects', globalState.isLoaded ? `${Object.keys(globalState.aspects).length} classes` : '0', '#55ff55')}
										{infoRow('Major IDs', globalState.isLoaded ? Object.keys(globalState.majid).length.toLocaleString() : '0', '#55ff55')}
										{infoRow('WB Ingredients', flatCount((globalState as any).wb_ingreds) > 0 ? flatCount((globalState as any).wb_ingreds).toLocaleString() : 'Missing', flatCount((globalState as any).wb_ingreds) > 0 ? '#55ff55' : '#fb7185')}
										{infoRow('WB Recipes', flatCount((globalState as any).wb_recipes) > 0 ? flatCount((globalState as any).wb_recipes).toLocaleString() : 'Missing', flatCount((globalState as any).wb_recipes) > 0 ? '#55ff55' : '#fb7185')}
									</div>
								</div>
							</Panel>
							<Panel title="Version Check" icon={<ShieldCheck size={15} />} accent="#818cf8" delay={140}
								note="Compare your installed data and engine with the live release"
								right={
									<button onClick={handleCheckUpdates} disabled={checking()}
										class="shrink-0 flex items-center gap-1.5 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-[10px] font-black uppercase tracking-widest rounded-lg transition-colors shadow-md">
										<RefreshCw size={13} class={checking() ? 'animate-spin' : ''} /> {checking() ? 'Checking…' : 'Check for updates'}
									</button>
								}>
								<Show when={checkError()}>
									<p class="text-xs text-rose-300 bg-rose-500/10 border border-rose-500/30 rounded p-2.5 flex items-start gap-2">
										<AlertTriangle size={13} class="shrink-0 mt-0.5" />
										<span>{checkError()} <span class="text-rose-200/70">Everything keeps working offline in the meantime.</span></span>
									</p>
								</Show>
								<Show when={!updateCheck() && !checking() && !checkError()}>
									<div class="bg-[#020617]/50 border border-slate-700/60 rounded-lg p-3 flex items-start gap-2.5">
										<Clock size={14} class="text-slate-500 shrink-0 mt-0.5" />
										<p class="text-[11px] text-slate-400 leading-relaxed">
											Nothing has been checked this session. The check reads two small files from the live release -
											it never downloads the database, so it is safe to run any time.
										</p>
									</div>
								</Show>
								<Show when={checking() && !updateCheck()}>
									<div class="bg-[#020617]/50 border border-indigo-500/25 rounded-lg p-4 flex items-center gap-3">
										<RefreshCw size={16} class="text-indigo-300 animate-spin shrink-0" />
										<span class="text-[12px] text-slate-300 font-semibold">Reading the live Wynnbuilder version…</span>
									</div>
								</Show>
								<Show when={updateCheck()}>
									<div class="flex flex-col gap-3">
										<div class="rounded-lg border p-3 flex items-center gap-3"
											style={{ "border-color": `${checkTone()!.color}55`, background: `linear-gradient(100deg, ${checkTone()!.color}1f, rgba(2,6,23,.65) 65%)` }}>
											<span class="shrink-0" style={{ color: checkTone()!.color }}>
												<Show when={updateCheck()!.upToDate} fallback={
													<Show when={updateCheck()!.neverUpdated} fallback={<TrendingUp size={20} />}><AlertTriangle size={20} /></Show>
												}><CheckCircle size={20} /></Show>
											</span>
											<div class="min-w-0">
												<p class="text-[13px] font-black leading-tight" style={{ color: checkTone()!.color }}>{checkTone()!.title}</p>
												<p class="text-[11px] text-slate-400 leading-snug mt-0.5">{checkTone()!.sub}</p>
											</div>
											<span class="ml-auto shrink-0 text-[9px] font-mono text-slate-500 hidden sm:block">{new Date(updateCheck()!.checkedAt).toLocaleTimeString()}</span>
										</div>
										<div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
											<div class="bg-[#020617]/55 border border-slate-700/70 rounded-lg p-3 flex flex-col gap-1.5">
												<span class="text-[9px] font-black uppercase tracking-[0.18em] text-slate-500 mb-0.5">Installed</span>
												{cmpRow('Data', updateCheck()!.local.dataVersion || 'none', '#ffaa00', <Layers size={10} />)}
												{cmpRow('Commit', shortCommit(updateCheck()!.local.commit), '#cbd5e1', <GitBranch size={10} />)}
												{cmpRow('Synced', dateOnly(updateCheck()!.local.syncedAt), '#94a3b8', <Clock size={10} />)}
											</div>
											<div class="rounded-lg p-3 flex flex-col gap-1.5 border"
												style={{ "border-color": updateCheck()!.upToDate ? '#33415577' : '#6366f166', background: updateCheck()!.upToDate ? 'rgba(2,6,23,.55)' : 'linear-gradient(150deg, rgba(99,102,241,.12), rgba(2,6,23,.6))' }}>
												<span class="text-[9px] font-black uppercase tracking-[0.18em] mb-0.5" style={{ color: updateCheck()!.upToDate ? '#64748b' : '#a5b4fc' }}>Available</span>
												{cmpRow('Data', updateCheck()!.remote.dataVersion, updateCheck()!.dataUpToDate ? '#55ff55' : '#fbbf24', <Layers size={10} />)}
												{cmpRow('Commit', shortCommit(updateCheck()!.remote.commit), updateCheck()!.engineUpToDate ? '#55ff55' : '#fbbf24', <GitBranch size={10} />)}
												{cmpRow('Published', dateOnly(updateCheck()!.remote.committedAt), '#94a3b8', <Clock size={10} />)}
											</div>
										</div>
										<div class="bg-[#020617]/40 border border-slate-700/60 rounded-lg p-3">
											<span class="text-[9px] font-black uppercase tracking-[0.18em] text-slate-500">Details</span>
											<ul class="flex flex-col gap-1.5 mt-2">
												<For each={updateCheck()!.changes}>{line => (
													<li class="flex items-start gap-2 text-[11px] text-slate-300 leading-relaxed">
														<span class="w-1.5 h-1.5 rounded-full shrink-0 mt-1.5" style={{ background: updateCheck()!.upToDate ? '#34d399' : '#fbbf24' }} />
														<span>{line}</span>
													</li>
												)}</For>
											</ul>
										</div>
										<Show when={(updateCheck()!.local.missingFiles || []).length > 0}>
											<div class="bg-amber-500/10 border border-amber-500/30 rounded-lg p-3">
												<span class="text-[10px] font-black uppercase tracking-widest text-amber-300 flex items-center gap-1.5"><AlertTriangle size={12} /> {updateCheck()!.local.missingFiles.length} engine file(s) missing</span>
												<div class="flex flex-wrap gap-1 mt-2">
													<For each={updateCheck()!.local.missingFiles.slice(0, 8)}>{f => (
														<span class="text-[9px] font-mono px-1.5 py-0.5 rounded bg-black/40 border border-amber-500/25 text-amber-200/80">{f}</span>
													)}</For>
												</div>
												<p class="text-[10px] text-amber-200/70 mt-2">Updating repairs these automatically.</p>
											</div>
										</Show>
										<Show when={!updateCheck()!.upToDate}>
											<button onClick={handleUpdateDatabase} disabled={isUpdating()}
												class="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-[11px] font-black uppercase tracking-[0.14em] transition-all hover:brightness-110 disabled:opacity-50 shadow-md"
												style={{ background: accent(), color: accentText() }}>
												<RefreshCw size={14} class={isUpdating() ? 'animate-spin' : ''} /> {isUpdating() ? 'Updating…' : 'Update databases & engine now'}
											</button>
										</Show>
									</div>
								</Show>
							</Panel>
							<Panel title="Full Offline Backup" icon={<Archive size={15} />} accent="#22d3ee" delay={180}
								note="Everything engine related and no profiles, in one .zip archive">
								<div class="bg-[#020617]/50 border border-slate-700/70 rounded-lg p-3">
									<span class="text-[10px] font-bold text-slate-500 uppercase tracking-widest">What goes in the archive</span>
									<div class="grid grid-cols-2 gap-x-4 gap-y-1.5 mt-2">
										{infoRow('Database files', scope() ? `${scope()!.dbFiles} (${formatBytes(scope()!.dbBytes)})` : '-', '#55ffff')}
										{infoRow('Engine files', scope() ? `${scope()!.engineFiles} (${formatBytes(scope()!.engineBytes)})` : '-', '#55ff55')}
										{infoRow('Total', scope() ? `${scope()!.fileCount} files` : '-', '#ffffff')}
										{infoRow('Unpacked', scope() ? formatBytes(scope()!.totalBytes) : '-', '#ffffff')}
									</div>
									<p class="text-[10px] text-slate-500 mt-2 leading-relaxed">
										Includes the whole <strong class="text-slate-400">wb_engine</strong> folder (builder, crafter, sprites, data) plus every database and metadata file.
										<strong class="text-slate-400"> Player profiles are never included or overwritten</strong> - restoring keeps all your builds and mounts.
									</p>
								</div>
								<Show when={backupError()}>
									<p class="text-xs text-rose-300 bg-rose-500/10 border border-rose-500/30 rounded p-2 flex items-start gap-2"><AlertTriangle size={13} class="shrink-0 mt-0.5" /> {backupError()}</p>
								</Show>
								<Show when={backupNote()}>
									<p class="text-xs text-emerald-300 bg-emerald-500/10 border border-emerald-500/30 rounded p-2 flex items-start gap-2"><CheckCircle size={13} class="shrink-0 mt-0.5" /> {backupNote()}</p>
								</Show>
								<div class="flex flex-wrap gap-2">
									<button onClick={handleExportBackup} disabled={backupBusy() !== 'idle'}
										class="flex items-center gap-1.5 px-4 py-2 bg-cyan-600 hover:bg-cyan-500 disabled:opacity-50 text-white text-xs font-bold rounded transition-colors shadow-md">
										<Show when={backupBusy() === 'export'} fallback={<Download size={14} />}><RefreshCw size={14} class="animate-spin" /></Show>
										{backupBusy() === 'export' ? 'Packing…' : 'Export Backup (.zip)'}
									</button>
									<button onClick={handleInspectBackup} disabled={backupBusy() !== 'idle'}
										class="flex items-center gap-1.5 px-4 py-2 bg-slate-800 border border-slate-600 hover:bg-slate-700 disabled:opacity-50 text-slate-200 text-xs font-bold rounded transition-colors shadow-md">
										<Show when={backupBusy() === 'inspect' || backupBusy() === 'restore'} fallback={<Upload size={14} />}><RefreshCw size={14} class="animate-spin" /></Show>
										{backupBusy() === 'restore' ? 'Restoring…' : backupBusy() === 'inspect' ? 'Reading…' : 'Restore Backup (.zip)'}
									</button>
									<Show when={needsRestart()}>
										<button onClick={doRestart} class="flex items-center gap-1.5 px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold rounded transition-colors shadow-md"><Power size={14} /> Restart App</button>
									</Show>
								</div>
								<p class="text-[10px] text-slate-500 leading-relaxed flex items-start gap-1.5">
									<HardDrive size={11} class="shrink-0 mt-0.5" />
									A restored machine needs no internet at all: the calculator engine ships inside the archive.
								</p>
							</Panel>
						</div>
						<div class="flex flex-col gap-5">
							<Panel title="Player Profiles" icon={<Users size={15} />} accent="#34d399" delay={80}
								note="Easily switch between different save files">
								<div class="bg-[#020617]/50 border border-slate-700/80 rounded-lg p-3">
									<label class="block text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-1.5">Active Profile</label>
									<div class="flex gap-2">
										<select value={activePlayerId()} onChange={e => handleSwitchPlayer(e.currentTarget.value)} class="flex-1 bg-[#111] border border-slate-600 rounded px-2 py-1.5 text-sm font-bold text-white focus:outline-none focus:border-slate-400 transition-colors">
											<For each={players()}>{p => <option value={p.id} selected={p.id === activePlayerId()} class="bg-[#0f172a]">{p.name}</option>}</For>
										</select>
										<button onClick={createNewPlayer} class="px-3 py-1.5 bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 rounded text-xs font-bold flex items-center gap-1 hover:bg-emerald-500/20 transition-colors"><Plus size={14} /> New</button>
										<button onClick={promptDeletePlayer} disabled={players().length <= 1} class="px-3 py-1.5 bg-rose-500/10 text-rose-400 border border-rose-500/30 rounded text-xs font-bold flex items-center gap-1 hover:bg-rose-500/20 transition-colors disabled:opacity-50 disabled:cursor-not-allowed" title={players().length <= 1 ? "Cannot delete your only profile" : "Delete Profile"}><Trash2 size={14} /></button>
									</div>
								</div>
								<div class="flex items-center gap-4">
									<label class="relative w-14 h-14 rounded-full bg-slate-800 border border-slate-600 flex flex-col items-center justify-center cursor-pointer hover:border-slate-400 transition-colors group overflow-hidden shadow-inner shrink-0">
										<Show when={currentPlayer().profilePic}><img src={currentPlayer().profilePic} class="absolute inset-0 w-full h-full object-cover opacity-50 group-hover:opacity-30 transition-opacity" /></Show>
										<Camera size={16} class="text-slate-400 relative z-10 group-hover:text-white" />
										<input type="file" accept="image/*" class="hidden" onChange={handleProfilePicUpload} />
									</label>
									<div class="flex-1">
										<label class="block text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-1.5">Edit Name</label>
										<input type="text" value={currentPlayer().name} onInput={e => updatePlayer({ name: e.currentTarget.value })} class="w-full bg-[#111] border border-slate-600 rounded px-2 py-1.5 text-sm font-bold text-white focus:outline-none focus:border-slate-400 transition-colors" />
									</div>
								</div>
								<div class="flex gap-2">
									<button onClick={handleExportProfile} class="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 bg-slate-800 border border-slate-600 text-slate-200 text-xs font-bold rounded hover:bg-slate-700 transition-colors shadow-md"><Download size={14} /> Export (.wtp)</button>
									<label class="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 bg-slate-800 border border-slate-600 text-slate-200 text-xs font-bold rounded cursor-pointer hover:bg-slate-700 transition-colors shadow-md"><Upload size={14} /> Import (.wtp)<input type="file" accept=".wtp,.json" class="hidden" onChange={handleImportProfile} /></label>
								</div>
								<p class="text-[10px] text-slate-500 leading-relaxed">
									Profile files carry everything on this profile - builds, mounts, skins, notes, map markers and your fetched Characters / Guild data.
									Backups deliberately exclude profiles so a restore never wipes your saves. Your Wynncraft login is stored separately and never exported.
								</p>
							</Panel>
							<Panel title="App Personalization" icon={<Palette size={15} />} accent="#fb7185" delay={120}
								note="Customize the look and feel">
								{/* ---- INTERFACE STYLE: Glass vs Flat ---- */}
								<div class="bg-[#020617]/50 border border-slate-700/80 rounded-lg p-3 flex flex-col gap-2.5">
									<div class="flex items-center justify-between gap-2">
										<div class="flex flex-col">
											<span class="text-sm font-bold text-white mb-0.5">Interface Style</span>
											<span class="text-[10px] text-slate-500 uppercase tracking-widest font-bold">Glass or Flat</span>
										</div>
										<span class="text-[10px] font-mono font-bold px-2 py-0.5 rounded border uppercase"
											style={{ color: accent(), 'border-color': `${accent()}55`, background: `${accent()}14` }}>
											{themeStyle()}
										</span>
									</div>
									<div class="grid grid-cols-2 gap-2">
										<button onClick={() => updatePlayer({ theme: { ...currentPlayer().theme, style: 'glass' } })}
											class="relative text-left p-2.5 border transition-all"
											style={{
												'border-radius': '0.5rem',
												'border-color': themeStyle() === 'glass' ? accent() : '#334155',
												'background': themeStyle() === 'glass' ? `${accent()}14` : '#0b1120',
												'box-shadow': themeStyle() === 'glass' ? `0 0 10px ${accent()}33` : 'none'
											}}
											title="The original style - gradients, glow and soft translucency">
											<Show when={themeStyle() === 'glass'}>
												<span class="absolute top-1.5 right-1.5 z-10" style={{ color: accent() }}><CheckCircle size={14} /></span>
											</Show>
											<div class="overflow-hidden relative"
												style={{
													'height': '2.75rem',
													'border-radius': '0.375rem',
													'border': '1px solid rgba(255,255,255,0.15)',
													'background': 'linear-gradient(135deg, rgba(99,102,241,.5), rgba(34,211,238,.3) 60%, rgba(85,255,85,.18))'
												}}>
												<div class="absolute left-1.5 top-1.5 right-5 h-2" style={{ 'border-radius': '9999px', background: 'rgba(255,255,255,0.25)' }} />
												<div class="absolute left-1.5 top-5 w-9 h-4" style={{ 'border-radius': '0.375rem', background: 'rgba(255,255,255,0.20)', border: '1px solid rgba(255,255,255,0.25)' }} />
												<div class="absolute right-1.5 bottom-1.5 w-4 h-4" style={{ 'border-radius': '9999px', background: 'rgba(255,255,255,0.20)', border: '1px solid rgba(255,255,255,0.25)' }} />
											</div>
											<span class="block text-[11px] font-black text-white mt-2">Liquid GL(ASS)</span>
											<span class="block text-[9px] text-slate-500 font-semibold leading-snug">Old Shitty Style - glow, blur & gradients</span>
										</button>
										<button onClick={() => updatePlayer({ theme: { ...currentPlayer().theme, style: 'flat' } })}
											class="relative text-left p-2.5 border transition-all"
											style={{
												'border-radius': '0',
												'border-color': themeStyle() === 'flat' ? accent() : '#334155',
												'background': themeStyle() === 'flat' ? `${accent()}14` : '#0b1120'
											}}
											title="Sharp corners, solid surfaces, no blur">
											<Show when={themeStyle() === 'flat'}>
												<span class="absolute top-1.5 right-1.5 z-10" style={{ color: accent() }}><CheckCircle size={14} /></span>
											</Show>
											<div class="overflow-hidden relative border"
												style={{
													'height': '2.75rem',
													'border-radius': '0',
													'background': '#2d3038',
													'border-color': '#3a3e48',
													'border-left': `3px solid ${accent()}`
												}}>
												<div class="absolute left-1.5 top-1.5 right-5 h-2" style={{ background: '#3a3e48' }} />
												<div class="absolute left-1.5 top-5 w-9 h-4 border" style={{ background: '#1d1f25', 'border-color': '#3a3e48' }} />
												<div class="absolute right-1.5 bottom-1.5 w-4 h-4" style={{ background: accent() }} />
											</div>
											<span class="block text-[11px] font-black text-white mt-2">Flat</span>
											<span class="block text-[9px] text-slate-500 font-semibold leading-snug">Sharp corners, solid & flat</span>
										</button>
									</div>
								</div>
								{/* ---- UI SCALE: whole-app zoom, resolution independent ---- */}
								<div class="bg-[#020617]/50 border border-slate-700/80 rounded-lg p-3 flex flex-col gap-2.5">
									<div class="flex items-center justify-between gap-2">
										<div class="flex flex-col">
											<span class="text-sm font-bold text-white mb-0.5 flex items-center gap-1.5"><Monitor size={14} /> UI Scale</span>
											<span class="text-[10px] text-slate-500 uppercase tracking-widest font-bold">Whole-app zoom · any screen</span>
										</div>
										<span class="text-[10px] font-mono font-bold px-2 py-0.5 rounded border"
											style={{ color: accent(), 'border-color': `${accent()}55`, background: `${accent()}14` }}>
											{uiScale()}%
										</span>
									</div>
									<div class="flex items-center gap-3">
										<button onClick={() => setUiScale(uiScale() - 5)} class="shrink-0 p-1.5 rounded border border-[#334155] bg-[#0b1120] text-slate-300 hover:text-white transition-colors" title="Smaller (-5%)"><ZoomOut size={14} /></button>
										<input type="range" min="50" max="200" step="5" value={uiScale()}
											onInput={e => setUiScale(Number(e.currentTarget.value))}
											class="w-full h-1.5 bg-slate-700 rounded appearance-none cursor-pointer accent-indigo-500" />
										<button onClick={() => setUiScale(uiScale() + 5)} class="shrink-0 p-1.5 rounded border border-[#334155] bg-[#0b1120] text-slate-300 hover:text-white transition-colors" title="Bigger (+5%)"><ZoomIn size={14} /></button>
										<button onClick={() => setUiScale(100)}
											class="shrink-0 px-2.5 py-1 rounded border border-[#334155] bg-[#0b1120] text-[10px] font-bold text-slate-300 hover:text-white transition-colors"
											title="Reset to native size">100%</button>
									</div>
									<div class="flex flex-wrap gap-1.5">
										<For each={[75, 90, 100, 110, 125, 150, 175]}>{v => (
											<button onClick={() => setUiScale(v)}
												class="px-2.5 py-1 rounded-md border text-[10px] font-black uppercase tracking-widest transition-colors"
												style={uiScale() === v
													? { 'border-color': `${accent()}88`, background: `${accent()}1f`, color: '#fff' }
													: { 'border-color': '#1e293b', background: '#020617', color: '#94a3b8' }}>
												{v}%
											</button>
										)}</For>
									</div>
									<p class="text-[10px] text-slate-500 leading-relaxed">
										Scales the <strong class="text-slate-400">entire interface</strong> like browser zoom.
									</p>
								</div>
								<div class="flex items-center justify-between bg-[#020617]/50 border border-slate-700/80 rounded-lg p-3">
									<div class="flex flex-col">
										<span class="text-sm font-bold text-white mb-0.5">Primary Color</span>
										<span class="text-[10px] text-slate-500 uppercase tracking-widest font-bold">Accent Color</span>
									</div>
									<div class="relative w-8 h-8 rounded border border-slate-500 shadow-inner shrink-0 cursor-pointer overflow-hidden">
										<input type="color" value={currentPlayer().theme.primaryColor} onInput={(e) => updatePlayer({ theme: { ...currentPlayer().theme, primaryColor: e.currentTarget.value } })} class="absolute -top-2 -left-2 w-12 h-12 cursor-pointer" />
									</div>
								</div>
								<div class="bg-[#020617]/50 border border-slate-700/80 rounded-lg p-3 flex flex-col gap-2">
									<div class="flex flex-col">
										<span class="text-sm font-bold text-white mb-0.5">Background Image</span>
										<span class="text-[10px] text-slate-500 uppercase tracking-widest font-bold">Custom Wallpaper</span>
									</div>
									<div class="flex items-center gap-2 mt-1">
										<label class="flex items-center gap-1.5 px-3 py-1.5 bg-[#111] border border-slate-600 text-slate-200 text-xs font-bold rounded cursor-pointer hover:bg-slate-700 transition-colors shadow-sm"><ImageIcon size={14} /> Choose File<input type="file" accept="image/*" class="hidden" onChange={handleBgUpload} /></label>
										<Show when={currentPlayer().theme.bgImage}>
											<button onClick={() => updatePlayer({ theme: { ...currentPlayer().theme, bgImage: '' } })} class="px-3 py-1.5 bg-rose-500/10 text-rose-400 border border-rose-500/30 text-xs font-bold rounded hover:bg-rose-500/20 transition-colors">Remove</button>
										</Show>
									</div>
								</div>
								<Show when={currentPlayer().theme.bgImage}>
									<div class="flex flex-col gap-3 pt-4 border-t border-slate-700/50">
										<div>
											<label class="block text-sm font-bold text-slate-200 mb-1">Background Blur</label>
											<p class="text-xs text-slate-500 mb-3">Adjust the blur intensity of the background image.</p>
										</div>
										<div class="flex items-center gap-4 bg-[#020617]/50 p-3 rounded-lg border border-slate-700">
											<Sliders size={16} class="text-slate-400 shrink-0" />
											<input type="range" min="0" max="24" step="1" value={currentPlayer().theme.bgBlur} onInput={(e) => updatePlayer({ theme: { ...currentPlayer().theme, bgBlur: parseInt(e.currentTarget.value) } })} class="w-full h-1.5 bg-slate-700 rounded appearance-none cursor-pointer accent-indigo-500" />
											<span class="text-xs font-mono font-bold text-slate-300 w-8 text-right">{currentPlayer().theme.bgBlur}px</span>
										</div>
									</div>
								</Show>
							</Panel>
						</div>
					</div>
				</div>
			</Show>
		</>
	);
	const PaneHeader = (p: { pane: 'a' | 'b'; tab: () => string; dot: string }) => (
		<div class={`h-11 shrink-0 flex items-center gap-2 px-2.5 border-b ${flat() ? 'border-[#2a2e38] bg-[#15171c]' : 'border-[#1e293b] bg-[#0f172a]/85 backdrop-blur-md'}`}>
			<span class="w-2 h-2 rounded-full shrink-0" style={{ background: p.dot, 'box-shadow': flat() ? 'none' : `0 0 8px ${p.dot}88` }} />
			<img src={tabMeta(p.tab()).icon} class="w-4 h-4 object-contain shrink-0" style={{ 'image-rendering': 'pixelated' }} />
			<select
				value={p.tab()}
				onChange={e => choosePane(p.pane, e.currentTarget.value)}
				class="flex-1 min-w-0 bg-[#0f172a] border border-[#334155] rounded-lg px-2 py-1.5 text-[12px] font-bold text-white outline-none focus:border-slate-400 cursor-pointer"
				title="Choose which tab this side shows">
				<option value="dashboard" class="bg-[#0f172a] text-slate-200">Dashboard</option>
				<For each={NAV_GROUPS}>{g => (
					<optgroup label={g.title} class="bg-[#0f172a] text-slate-500">
						<For each={g.items}>{it => <option value={it.id} class="bg-[#0f172a] text-slate-200">{it.label}</option>}</For>
					</optgroup>
				)}</For>
			</select>
			<button onClick={() => exitSplit(p.tab())}
				class="shrink-0 p-1.5 rounded-lg border border-[#334155] bg-[#020617] text-slate-400 hover:text-white hover:border-slate-500 transition-colors"
				title="Show this tab full screen (exit dual view)">
				<IconExpand />
			</button>
		</div>
	);
	return (
		<div class={`flex h-screen w-full font-sans overflow-hidden transition-colors duration-500 relative ${flat() ? 'app-flat' : ''}`} style={{ "background-color": currentPlayer().theme.bgImage ? '#000' : '#020617', color: '#f8fafc' }}>
			<Toaster />
			<KitStyles />
			<style>{`
.wt-div-bar{transition:border-color .15s, box-shadow .15s, background .15s}
.wt-dot{transition:background .15s, transform .15s, box-shadow .15s}
.wt-div:hover .wt-div-bar{border-color:var(--wt-accent);box-shadow:0 0 10px var(--wt-accent-soft), inset 0 0 6px rgba(0,0,0,.6)}
.wt-div:hover .wt-dot{background:var(--wt-accent);transform:scale(1.3)}
.wt-div:focus-visible .wt-div-bar{border-color:var(--wt-accent);box-shadow:0 0 0 2px var(--wt-accent-soft)}
.wt-div:focus-visible .wt-dot{background:var(--wt-accent)}
.app-flat [class*="rounded"]{border-radius:0}
.app-flat .kit-card:hover{transform:none}
.app-flat .custom-scrollbar::-webkit-scrollbar-thumb{border-radius:0}
.app-flat .kit-scroll::-webkit-scrollbar-track{border-radius:0}
.app-flat .kit-scroll::-webkit-scrollbar-thumb{border-radius:0}
.app-flat .wt-div:hover .wt-dot{transform:none}
.app-flat .kit-range::-webkit-slider-thumb{border-radius:0}
.app-flat .kit-range::-moz-range-thumb{border-radius:0}
.app-flat .style-preview-glass,
.app-flat .style-preview-glass *{border-radius:inherit}
`}</style>
			{/* FLOATING DUAL-VIEW CONTROL */}
			<div class={`fixed top-2.5 right-3 z-[120] flex items-center gap-1 rounded-xl border px-1.5 py-1.5 shadow-lg transition-colors ${flat() ? '' : 'backdrop-blur-md'}`}
				style={splitMode()
					? { 'border-color': `${accent()}66`, background: flat() ? '#1d2027' : 'rgba(15,23,42,.88)', 'box-shadow': flat() ? 'none' : `0 0 16px ${accent()}33` }
					: { 'border-color': flat() ? '#3a3e48' : 'rgba(51,65,85,.7)', background: flat() ? '#1d2027' : 'rgba(15,23,42,.85)' }}>
				<Show when={splitMode()}>
					<button onClick={swapPanes}
						class="p-2 rounded-lg text-slate-300 hover:text-white hover:bg-[#1e293b] transition-colors"
						title="Swap the two tabs">
						<IconSwap />
					</button>
					<Show when={winW() >= 900}>
						<button onClick={() => setSplitStacked(v => !v)}
							class="p-2 rounded-lg text-slate-300 hover:text-white hover:bg-[#1e293b] transition-colors"
							title={stacked() ? 'Side-by-side layout' : 'Stack top / bottom'}>
							<Show when={stacked()} fallback={<IconStack />}><IconSplit /></Show>
						</button>
					</Show>
					<div class="w-px h-5 bg-[#334155] mx-0.5" />
					<button onClick={() => exitSplit()}
						class="flex items-center gap-1.5 px-3 py-2 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all hover:brightness-125"
						style={{ background: accent(), color: accentText() }}
						title="Exit dual view (Alt+S) - keeps the left tab">
						<X size={13} /> <span class="hidden sm:inline">Exit Split</span>
					</button>
				</Show>
				<Show when={!splitMode()}>
					<button onClick={enableSplit}
						class="flex items-center gap-1.5 px-3 py-2 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all hover:brightness-125"
						style={{ background: accent(), color: accentText() }}
						title="Open two tabs side by side (Alt+S)">
						<IconSplit /> Split View
					</button>
				</Show>
			</div>
			<Show when={appAlertOpen()}>
				<div class={`fixed inset-0 z-[300] flex items-center justify-center ${scrim()}`} onClick={() => setAppAlertOpen(false)}>
					<div class="bg-[#181a1b] border border-[#2e3033] rounded-lg p-6 shadow-2xl flex flex-col gap-4 w-full max-w-sm mx-4" onClick={e => e.stopPropagation()}>
						<div class="flex justify-between items-center mb-2">
							<h3 class="text-white font-bold tracking-widest uppercase flex items-center gap-2"><AlertTriangle size={18} class="text-amber-400" /> Notice</h3>
							<button onClick={() => setAppAlertOpen(false)} class="text-slate-400 hover:text-white"><X size={18} /></button>
						</div>
						<p class="text-sm text-slate-300 font-medium">{appAlertMessage()}</p>
						<div class="flex justify-end mt-2 pt-4 border-t border-[#333]">
							<button class="px-6 py-2 text-xs font-bold rounded bg-[#222] border border-[#444] hover:bg-[#333] text-white transition-colors" onClick={() => setAppAlertOpen(false)}>OK</button>
						</div>
					</div>
				</div>
			</Show>
			<Show when={appConfirmOpen()}>
				<div class={`fixed inset-0 z-[300] flex items-center justify-center ${scrim()}`} onClick={() => setAppConfirmOpen(false)}>
					<div class="bg-[#181a1b] border border-[#2e3033] rounded-lg p-6 shadow-2xl flex flex-col gap-4 w-full max-w-sm mx-4" onClick={e => e.stopPropagation()}>
						<div class="flex justify-between items-center mb-2">
							<h3 class="text-white font-bold tracking-widest uppercase flex items-center gap-2"><AlertTriangle size={18} class="text-amber-400" /> Confirm Action</h3>
							<button onClick={() => setAppConfirmOpen(false)} class="text-slate-400 hover:text-white"><X size={18} /></button>
						</div>
						<p class="text-sm text-slate-300">{appConfirmMessage()}</p>
						<div class="flex justify-end gap-2 mt-4 pt-4 border-t border-[#333]">
							<button class="px-4 py-2 text-xs font-bold bg-[#222] border border-[#444] rounded hover:bg-[#333] text-white transition-colors" onClick={() => setAppConfirmOpen(false)}>Cancel</button>
							<button class="px-4 py-2 text-xs font-bold rounded bg-amber-600/20 text-amber-400 border border-amber-500/50 hover:bg-amber-600/40 transition-colors" onClick={handleConfirmAction}>Confirm</button>
						</div>
					</div>
				</div>
			</Show>
			<Show when={restoreOpen() && pendingBackup()}>
				<div class={`fixed inset-0 z-[300] flex items-center justify-center ${scrim()}`} onClick={cancelRestore}>
					<div class="bg-[#181a1b] border border-[#2e3033] rounded-lg p-6 shadow-2xl flex flex-col gap-4 w-full max-w-md mx-4" onClick={e => e.stopPropagation()}>
						<div class="flex items-center justify-between">
							<h3 class="text-white font-bold tracking-widest uppercase flex items-center gap-2"><ArchiveRestore size={18} class="text-cyan-400" /> Restore Offline Backup</h3>
							<button onClick={cancelRestore} class="text-slate-400 hover:text-white"><X size={18} /></button>
						</div>
						<div class="bg-[#020617]/60 border border-slate-700/70 rounded-lg p-3 flex flex-col gap-1.5">
							{infoRow('Created', new Date(pendingBackup()!.createdAt).toLocaleString(), '#ffffff')}
							{infoRow('Data version', pendingBackup()!.dataVersion || 'unknown', '#ffaa00')}
							{infoRow('Total files', (pendingBackup()!.fileCount || 0).toLocaleString(), '#55ffff')}
							{infoRow('Engine files', (pendingBackup()!.engineFiles || 0).toLocaleString(), '#55ff55')}
							{infoRow('Unpacked size', formatBytes(pendingBackup()!.totalBytes || 0), '#e2e8f0')}
							{infoRow('Items', (pendingBackup()!.counts?.items ?? 0).toLocaleString(), '#55ff55')}
							{infoRow('Profiles inside', 'none - yours are kept', '#94a3b8')}
						</div>
						<p class="text-[12px] text-amber-200 leading-relaxed bg-amber-500/10 border border-amber-500/30 rounded-lg p-3">
							This <strong>replaces every database and engine file</strong> with the ones in the archive, so the app works fully offline.
							Your player profiles, builds and mounts are <strong>not touched</strong>.
						</p>
						<div class="flex justify-end gap-2 pt-4 border-t border-[#333]">
							<button class="px-4 py-2 text-xs font-bold bg-[#222] border border-[#444] rounded hover:bg-[#333] text-white transition-colors" onClick={cancelRestore}>Cancel</button>
							<button class="px-4 py-2 text-xs font-bold rounded bg-cyan-600/20 text-cyan-300 border border-cyan-500/50 hover:bg-cyan-600/40 transition-colors" onClick={executeRestore}>Restore Files</button>
						</div>
					</div>
				</div>
			</Show>
			<Show when={isDeleteModalOpen()}>
				<div class={`fixed inset-0 z-[200] flex items-center justify-center ${scrim()}`} onClick={() => setIsDeleteModalOpen(false)}>
					<div class="bg-[#181a1b] border border-[#2e3033] rounded-lg p-6 shadow-2xl flex flex-col gap-4 w-full max-w-sm mx-4" onClick={e => e.stopPropagation()}>
						<div class="flex justify-between items-center mb-2">
							<h3 class="text-white font-bold tracking-widest uppercase flex items-center gap-2"><Trash2 size={18} class="text-rose-400" /> Delete Profile</h3>
							<button onClick={() => setIsDeleteModalOpen(false)} class="text-slate-400 hover:text-white"><X size={18} /></button>
						</div>
						<p class="text-sm text-slate-300">Are you sure you want to completely remove <strong class="text-white">{currentPlayer().name}</strong>? All builds, mounts and skins tied to this profile will be permanently deleted.</p>
						<div class="flex justify-end gap-2 mt-4 pt-4 border-t border-[#333]">
							<button class="px-4 py-2 text-xs font-bold bg-[#222] border border-[#444] rounded hover:bg-[#333] text-white transition-colors" onClick={() => setIsDeleteModalOpen(false)}>Cancel</button>
							<button class="px-4 py-2 text-xs font-bold rounded bg-rose-600/20 text-rose-400 border border-rose-500/50 hover:bg-rose-600/40 transition-colors" onClick={confirmDeletePlayer}>Delete Permanently</button>
						</div>
					</div>
				</div>
			</Show>
			<Show when={currentPlayer().theme.bgImage}>
				<div class="absolute inset-0 z-0 bg-cover bg-center transition-all duration-500" style={{ "background-image": `url(${currentPlayer().theme.bgImage})` }} />
				<div class="absolute inset-0 z-0 bg-black/40 transition-all duration-500" style={{ "backdrop-filter": `blur(${currentPlayer().theme.bgBlur}px)` }} />
			</Show>
			<Show when={isMobileMenuOpen() && !splitMode()}><div class={`fixed inset-0 ${scrim()} z-40 md:hidden`} onClick={() => setIsMobileMenuOpen(false)} /></Show>
			<Show when={isProfileMenuOpen() && !splitMode()}><div class="fixed inset-0 z-40" onClick={() => setIsProfileMenuOpen(false)} /></Show>
			{/* SIDEBAR (hidden while dual view is active) */}
			<Show when={!splitMode()}>
				<aside class={`fixed md:static inset-y-0 left-0 z-50 w-64 flex flex-col transition-transform duration-300 ${flat() ? 'bg-[#15171c] border-r border-[#2a2e38]' : 'bg-[#0f172a]/90 backdrop-blur-md border-r border-[#1e293b]/50'
					} ${isMobileMenuOpen() ? 'translate-x-0' : '-translate-x-full md:translate-x-0'}`}>
					{/* Logo: centred and given more room so it reads as the brand, not a stray icon */}
					<div class={`h-[104px] w-full flex items-center justify-center shrink-0 px-4 py-2 border-b ${flat() ? 'border-[#2a2e38]' : 'border-[#1e293b]/50'}`}>
						<img src="/Toolbox.png" class="w-full h-full object-contain object-center drop-shadow-md" alt="Wynncraft Toolbox" />
					</div>
					<nav class="flex-1 overflow-y-auto py-3 px-3 space-y-4 custom-scrollbar">
						<button onClick={() => { navigate('dashboard'); setIsMobileMenuOpen(false); }}
							style={navStyle(activeTab() === 'dashboard')} class={navCls(activeTab() === 'dashboard')}>
							<img src="/wynncraft/Items/Etc/Dashboard.png" class="w-5 h-5 object-contain drop-shadow-sm" style={{ "image-rendering": "pixelated" }} /> Dashboard
						</button>
						<For each={NAV_GROUPS}>{group => (
							<div>
								<h3 class="px-3 mb-1 text-[11px] font-bold text-slate-500 uppercase tracking-wider">{group.title}</h3>
								<div class="space-y-0.5">
									<For each={group.items}>{item => (
										<button onClick={() => { navigate(item.id); setIsMobileMenuOpen(false); }}
											style={navStyle(activeTab() === item.id)} class={navCls(activeTab() === item.id)}>
											<img src={item.icon as string} class="w-[18px] h-[18px] object-contain drop-shadow-sm" style={{ "image-rendering": "pixelated" }} /> {item.label}
										</button>
									)}</For>
								</div>
							</div>
						)}</For>
					</nav>
					<div class={`relative p-3 shrink-0 border-t ${flat() ? 'border-[#2a2e38]' : 'border-[#1e293b]/50'}`}>
						<Show when={isProfileMenuOpen()}>
							<div class={`absolute bottom-[calc(100%+8px)] left-3 right-3 border rounded-xl shadow-2xl p-2 flex flex-col gap-1 z-50 animate-fade-in ${flat() ? 'bg-[#1d2027] border-[#3a3e48]' : 'bg-[#1e293b] border-slate-600'
								}`}>
								<div class="px-2 py-1 text-[10px] font-bold text-slate-400 uppercase tracking-widest">Switch Profile</div>
								<For each={players()}>{p => (
									<button onClick={() => handleSwitchPlayer(p.id)} class={`flex items-center gap-2 px-2 py-2 rounded-lg text-sm font-bold transition-colors ${p.id === activePlayerId() ? 'bg-slate-700 text-white shadow-inner' : 'text-slate-300 hover:bg-slate-700/50'}`}>
										<div class="w-6 h-6 rounded-full overflow-hidden bg-slate-800 shrink-0 flex items-center justify-center border border-slate-600">
											<Show when={p.profilePic} fallback={<User size={12} class="text-slate-500" />}><img src={p.profilePic} class="w-full h-full object-cover" /></Show>
										</div>
										<span class="truncate text-left flex-1">{p.name}</span>
									</button>
								)}</For>
								<div class="h-px bg-slate-700 my-1 mx-2"></div>
								<button onClick={() => { createNewPlayer(); setIsProfileMenuOpen(false); }} class="flex items-center gap-2 px-2 py-2 text-sm font-bold text-emerald-400 hover:bg-emerald-500/10 rounded-lg transition-colors">
									<Plus size={16} /> New Profile
								</button>
							</div>
						</Show>
						<button onClick={() => setIsProfileMenuOpen(!isProfileMenuOpen())} class={`w-full flex items-center justify-between px-3 py-2 rounded-xl transition-all duration-200 text-left border ${isProfileMenuOpen()
								? (flat() ? 'bg-[#22252d] border-[#3a3e48]' : 'bg-[#1e293b] border-slate-600 shadow-lg')
								: (flat() ? 'bg-[#1a1d23] border-transparent hover:bg-[#22252d] hover:border-[#3a3e48]' : 'bg-[#0f172a]/50 border-transparent hover:bg-[#1e293b] hover:border-slate-700')
							}`}>
							<div class="flex items-center gap-3 overflow-hidden">
								<div class="w-9 h-9 rounded-full bg-slate-800 border border-slate-700 flex items-center justify-center text-slate-400 shrink-0 shadow-inner overflow-hidden"><Show when={currentPlayer().profilePic} fallback={<User size={18} />}><img src={currentPlayer().profilePic} class="w-full h-full object-cover" /></Show></div>
								<div class="flex flex-col overflow-hidden">
									<span class="text-sm font-bold text-slate-200 truncate">{currentPlayer().name}</span>
									<span class="text-[10px] uppercase tracking-wider truncate font-semibold" style={{ color: currentPlayer().theme.primaryColor }}>Player Profile</span>
								</div>
							</div>
							<ChevronUp size={16} class={`text-slate-500 transition-transform duration-200 ${isProfileMenuOpen() ? 'rotate-180' : ''}`} />
						</button>
					</div>
				</aside>
			</Show>
			<main class="flex-1 flex flex-col min-w-0 relative z-10">
				<Show when={!splitMode()}>
					<header class={`md:hidden h-14 flex items-center px-4 sticky top-0 z-30 shrink-0 border-b ${flat() ? 'border-[#2a2e38] bg-[#15171c]' : 'border-[#1e293b]/50 bg-[#0f172a]/70 backdrop-blur-md'
						}`}>
						<button onClick={() => setIsMobileMenuOpen(true)} class="p-2 rounded-md bg-[#1e293b] text-slate-300 border border-slate-700 hover:text-white transition-colors"><Menu size={18} /></button>
					</header>
				</Show>
				{/* DUAL VIEW */}
				<Show when={splitMode()} fallback={
					<div class="flex-1 overflow-y-auto p-4 md:p-8 md:pt-12 custom-scrollbar">
						<div class="max-w-7xl mx-auto w-full space-y-6">
							<Show when={needsRestart()}>
								<div class="bg-cyan-500/10 border border-cyan-500/40 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
									<span class="text-[13px] text-cyan-200 font-semibold flex items-center gap-2"><Power size={16} /> Backup restored. Restart so the calculator loads the restored engine files.</span>
									<div class="flex gap-2">
										<button onClick={doRestart} class="px-4 py-2 text-xs font-bold rounded bg-cyan-600 hover:bg-cyan-500 text-white transition-colors">Restart Now</button>
										<button onClick={() => setNeedsRestart(false)} class="px-4 py-2 text-xs font-bold rounded bg-[#222] border border-[#444] text-slate-300 hover:text-white transition-colors">Later</button>
									</div>
								</div>
							</Show>
							{renderTab(activeTab())}
						</div>
					</div>
				}>
					<div class="flex-1 min-h-0 flex flex-col px-2 md:px-3 pb-2 md:pb-3 pt-12 kit-up">
						<div class="absolute top-2.5 left-3 md:left-5 z-[110] flex items-center gap-2">
							<span class="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-[9px] font-black uppercase tracking-[0.18em]"
								style={{ color: accent(), 'border-color': `${accent()}55`, background: flat() ? '#1d2027' : 'rgba(15,23,42,.85)' }}>
								<span class="w-1.5 h-1.5 rounded-full animate-pulse" style={{ background: accent() }} />
								Dual View
							</span>
							<span class="hidden lg:block text-[10px] text-slate-500 font-semibold">drag the dotted bar · double-click it to reset</span>
							<div class={`flex items-center gap-1.5 px-2 py-1.5 rounded-lg border border-[#334155] ${flat() ? 'bg-[#1d2027]' : 'bg-[#0f172a]/85 backdrop-blur-md'}`}>
								<User size={12} class="text-slate-500 shrink-0" />
								<select value={activePlayerId()} onChange={e => handleSwitchPlayer(e.currentTarget.value)}
									class="bg-[#0f172a] text-slate-200 text-[11px] font-bold outline-none cursor-pointer max-w-[110px] sm:max-w-[160px]"
									title="Switch profile (the sidebar is hidden in dual view)">
									<For each={players()}>{p => <option value={p.id} class="bg-[#0f172a] text-slate-200">{p.name}</option>}</For>
								</select>
							</div>
						</div>
						<Show when={needsRestart()}>
							<div class="shrink-0 mb-2 bg-cyan-500/10 border border-cyan-500/40 rounded-xl px-3 py-2 flex flex-wrap items-center justify-between gap-2">
								<span class="text-[12px] text-cyan-200 font-semibold flex items-center gap-2"><Power size={14} /> Backup restored - restart to load the restored engine.</span>
								<div class="flex gap-2">
									<button onClick={doRestart} class="px-3 py-1.5 text-[10px] font-bold rounded bg-cyan-600 hover:bg-cyan-500 text-white transition-colors">Restart Now</button>
									<button onClick={() => setNeedsRestart(false)} class="px-3 py-1.5 text-[10px] font-bold rounded bg-[#222] border border-[#444] text-slate-300 hover:text-white transition-colors">Later</button>
								</div>
							</div>
						</Show>
						<div ref={splitRef}
							class={`flex-1 min-h-0 flex ${stacked() ? 'flex-col' : 'flex-row'} ${dragging() ? 'select-none' : ''}`}>
							{/* PANE A */}
							<div class="flex flex-col min-w-0 min-h-0 rounded-xl border border-[#1e293b] overflow-hidden bg-[#020617]/55"
								style={{ flex: `0 0 ${splitRatio() * 100}%` }}>
								<PaneHeader pane="a" tab={paneA} dot={accent()} />
								<div class="flex-1 min-h-0 overflow-y-auto custom-scrollbar">
									<div class="w-full p-3 md:p-4 space-y-4">
										{renderTab(paneA())}
									</div>
								</div>
							</div>
							{/* DIVIDER */}
							<div
								role="separator"
								aria-orientation={stacked() ? 'horizontal' : 'vertical'}
								aria-label="Resize the two panes"
								tabIndex={0}
								onPointerDown={startDrag}
								onPointerMove={moveDrag}
								onPointerUp={endDrag}
								onPointerCancel={endDrag}
								onDblClick={() => setSplitRatio(0.5)}
								onKeyDown={dividerKey}
								class={`wt-div group relative shrink-0 flex items-center justify-center outline-none ${stacked() ? 'h-5 w-full cursor-row-resize' : 'w-5 self-stretch cursor-col-resize'}`}
								style={{ 'touch-action': 'none', '--wt-accent': accent(), '--wt-accent-soft': `${accent()}55` } as any}
								title="Drag to resize · double-click to reset to 50/50 · arrow keys when focused">
								<div class={`wt-div-bar absolute rounded-full border ${stacked() ? 'inset-y-[3px] left-0 right-0' : 'inset-x-[3px] top-0 bottom-0'}`}
									style={{
										background: dragging()
											? `linear-gradient(${stacked() ? '90deg' : '180deg'}, #0b1120, ${accent()}22 50%, #0b1120)`
											: `linear-gradient(${stacked() ? '90deg' : '180deg'}, #080d18, #16203a 50%, #080d18)`,
										'border-color': dragging() ? accent() : '#243044',
										'box-shadow': dragging() ? `0 0 12px ${accent()}66` : 'inset 0 0 6px rgba(0,0,0,.65)'
									}} />
								<div class={`relative flex ${stacked() ? 'flex-row' : 'flex-col'} items-center gap-[4px]`}>
									<For each={[0, 1, 2]}>{() => (
										<span class="wt-dot w-[4px] h-[4px] rounded-full"
											style={{
												background: dragging() ? accent() : '#64748b',
												'box-shadow': dragging() ? `0 0 6px ${accent()}` : '0 1px 1px rgba(0,0,0,.8)'
											}} />
									)}</For>
								</div>
								<Show when={dragging()}>
									<div class={`absolute ${stacked() ? 'right-3 -top-5' : 'left-1/2 -translate-x-1/2 -top-5'} px-1.5 py-0.5 rounded text-[9px] font-black font-mono pointer-events-none shadow-lg`}
										style={{ background: accent(), color: accentText() }}>
										{Math.round(splitRatio() * 100)}%
									</div>
								</Show>
							</div>
							{/* PANE B */}
							<div class="flex flex-col min-w-0 min-h-0 flex-1 rounded-xl border border-[#1e293b] overflow-hidden bg-[#020617]/55">
								<PaneHeader pane="b" tab={paneB} dot="#22d3ee" />
								<div class="flex-1 min-h-0 overflow-y-auto custom-scrollbar">
									<div class="w-full p-3 md:p-4 space-y-4">
										{renderTab(paneB())}
									</div>
								</div>
							</div>
						</div>
					</div>
				</Show>
			</main>
		</div>
	);
}