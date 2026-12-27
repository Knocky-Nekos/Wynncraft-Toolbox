import { createSignal, createEffect, onMount, onCleanup, Show, For } from 'solid-js';
import {
	Heart, Sparkles, Database, Info, Star, Users, History, Copy, Check,
	Shield, ChevronRight, X, ZoomIn
} from 'lucide-solid';

//  PICTURES
interface PicCfg {
	size: number;                 // box size in pixels
	zoom: number;                 // 1 = normal, 1.3 = 30% bigger, 0.7 = smaller
	x: number;                    // nudge left/right in % (-10 = left, 10 = right)
	y: number;                    // nudge up/down in %   (-10 = up,   10 = down)
	fit: 'cover' | 'contain';     // 'cover' crops, 'contain' shows everything
}
const PICTURE_SETTINGS: Record<string, Partial<PicCfg>> = {
	'/About/Nyaneko.png': { size: 90, zoom: 1, x: 0, y: 0, fit: 'cover' },
	'/About/Diamond.png': { size: 90, zoom: 1, x: 0, y: 0, fit: 'cover' },
	'/About/KoNe.png': { size: 90, zoom: 1, x: 0, y: 0, fit: 'cover' },
	'/About/CactusAcolyte.png': { size: 90, zoom: 1, x: 0, y: 0, fit: 'cover' },
};
const APP_NAME = 'Wynncraft Toolbox';
const APP_TAGLINE = 'Build maker, crafting calculator and field guide for Wynncraft - fully offline once loaded.';
const CREATOR = {
	name: 'NyanekoNNK',
	role: 'Meow :3',
	bio: 'Yo i made this shitty app xd ... Im actually just a Graphic Designer btw, and when i started this project i had no idea how much i dont understand about the cursed black magic called Programming (Send Help >.<) ... This app duct taped together with hopes an prayers and probably still full of bugs but at least everything i need is in one place and im constantly updating it :3 (its completely offline after database update unlike everything else nowadays... WHY is everything is a fucking website only thing nowadays???)',
	color: '#ff399f',
	img: '/About/Nyaneko.png'
};
interface Person {
	name: string;
	role: string;
	detail: string;
	color: string;
	img?: string;
}
const TEAM: Person[] = [
	{ name: 'Diamond Coder', role: 'Testing / Helper / Fixing', detail: 'A lot of testing and ideas for the app. Did some hotfixes and makes the Linux build', color: '#d028ff', img: '/About/Diamond.png' },
	{ name: 'CactusAcolyte', role: 'Testing', detail: 'Feedback and testing the whole app but most importantly the War Planner.', color: '#ff771c', img: '/About/CactusAcolyte.png' },
	{ name: 'Knocky Nekos [KoNe]', role: 'Guild', detail: 'The whole guild for emotional support <3 JOIN [KoNe]!', color: '#51ff0c', img: '/About/KoNe.png' }
];
const THANKS: string[] = [
	'The Wynnbuilder Team - The calculator engine behind every Builder / Crafter number in this app.',
	'The Wynntils Team - For making the most usefull an essential mod for Wynncraft.',
	'The wynncraft.wiki.gg contributors - the reference behind the raid, lootrun, mount and powder guides.',
	'The guild "Knocky Nekos [KoNe]" for existing x3'
];
const CHANGELOG: { version: string; date: string; title: string; items: string[] }[] = [
	{
		version: '1.1.3', date: '2026-12-28', title: 'Auto Crafter / War Planner Fixes',
		items: [
			"NEW LOGO :3",
			"Crafter now has a dedicated Nyaneko's Recipe book and an auto crafter for the lazy peoples",
			"Item cards Display more informations better",
			"War Planner Rebalanced and fixed to oblivion now its actualy kind of useable (Hopefully)",
			"Character tab renders player skins now",
			"Added UI scale for 'larger monitor' people >.>",
			"Other minor fixes"
		]
	},
	{
		version: '1.1.2', date: '2026-12-25', title: 'Bub fix 👍',
		items: [
			"Bub Fix 👍",
			"infinite testing and failures"
		]
	},
	{
		version: '1.1.1', date: '2026-12-23', title: 'Map / War Planner / UI Remake',
		items: [
			"Made the UI Flat instead of the ugly LiquidASS we had before. But you can change it back.",
			"Fixed some minor crafted item problems with item cards",
			"Date now shows as Day/Month/Year",
			"New World Map tab where you can see..... The Map... OH MA GAH :O",
			"New War Planner where you can calculate territory defenses... no clue if it works at all or not. (it was in fact not working xd)"
		]
	},
	{
		version: '1.1.0', date: '2026-12-21', title: 'Major catalog/Builder Fixes, Skin Maker',
		items: [
			"Catalogue:",
			"Much more reliable and some items that had missing details now also show up correctly",
			"Ascended weapons now show up as ascended not as a weird duplicate",
			"New health filter option for armors, and a new tab for aspects",
			"Set items show up even if you only filter for other rarities",
			"Builder / Crafter:",
			"Switched the database to use the wynnbuilder one for item lookup too not just for the calculation.",
			"Fixed the engine crash for a lot of tomes/items, and made things a bit more accurate.",
			"you can go back and forward steps for easier comparison",
			"Guilds:",
			"New info tab and added the actual XP beside the percentage for guild level progress.",
			"Pixel Studio:",
			"A new editor where you can create skins, cape/elytra or banners",
			"You can save them inside the profile or export them as PNG files",
			"Split mode:",
			"You can now open 2 different tab at the same time in one instance"
		]
	},
	{
		version: '1.0.1', date: '2026-12-02', title: 'Some fixes and Linux',
		items: [
			"Added Linux build",
			"Builds and source code is now vailable on Github!",
			"Fixed guild and player refresh buttons not working",
			"Made Windows build smaller ( ~83MB -> ~68MB )",
			"Note: we know Linux size significantly large, plus no icons. That will maybe fixed later."
		]
	},
	{
		version: '1.0.0', date: '2026-12-01', title: 'First release',
		items: [
			'Build Maker with full Wynnbuilder and WynnCrafter engine parity - everything gets saved localy inside your .wtp file.',
			'Item Catalogue with instant search, deep identification / major ID / set / powder filtering, AND-OR matching, stat sorting and true Wynncraft-style item cards.',
			'Characters & Guild tabs on the official Wynncraft API: professions, gamemodes, hardcore alive/dead status, member weekly streaks, season history, SR leaderboards and guild banner.',
			'Optional Wynncraft login via personal access token, unlocking your own private data (hunted characters, guild weeklies) and giving every user their own API rate limit.',
			'Mount calculator with a feeding diet planner, full kibble reference, breeding simulator and a saved stable.',
			'Field guides for gathering nodes, room-by-room raids with a guild-raid mode, lootrun camps / beacons / boons / missions / trials, and Annihilation with a boss HP estimator.',
			'Wynndle daily minigame with unlockable hints, per-mode streaks, emoji share grids and run history.',
			'A dashboard tying it together: tickable notes, arsenal rankings, stable overview, activity timeline and toolbox health.',
			'Fully offline-first: one-click database & engine updates with old-version retention and a build-update button, real .zip offline backups, portable .wtp profiles, themes and custom wallpapers.'
		]
	}
];
const initials = (name: string) =>
	name.split(/\s+/).filter(Boolean).map(w => w[0]).slice(0, 2).join('').toUpperCase() || '?';
const fmtBytes = (n: number): string => {
	if (!isFinite(n) || n <= 0) return '0 B';
	if (n < 1024) return `${n} B`;
	if (n < 1048576) return `${(n / 1024).toFixed(1)} KB`;
	return `${(n / 1048576).toFixed(1)} MB`;
};
// Static changelog dates are stored YYYY-MM-DD - show them day-first.
const dmy = (s: string) => {
	const [y, m, d] = String(s || '').split('-');
	return y && m && d ? `${d}/${m}/${y}` : s;
};
// Full-size picture viewer state (opened by clicking any avatar).
const [pictureViewer, setPictureViewer] = createSignal<{ src: string; name: string; color: string } | null>(null);
const resolveCfg = (src: string | undefined, big?: boolean): PicCfg => {
	const base: PicCfg = { size: big ? 72 : 56, zoom: 1, x: 0, y: 0, fit: 'cover' };
	const override = src ? PICTURE_SETTINGS[src] : undefined;
	return { ...base, ...(override || {}) };
};
// Avatar with the entry's colour glow. Shows the picture when it loads,
// falls back to initials if the file is missing. Click to view full size.
const Avatar = (p: { src?: string; name: string; color: string; big?: boolean }) => {
	const [failed, setFailed] = createSignal(false);
	const cfg = () => resolveCfg(p.src, p.big);
	const hasPic = () => !!p.src && !failed();
	return (
		<button
			type="button"
			disabled={!hasPic()}
			onClick={() => { if (hasPic()) setPictureViewer({ src: p.src!, name: p.name, color: p.color }); }}
			class={`group relative shrink-0 flex items-center justify-center font-black border-2 overflow-hidden transition-transform ${hasPic() ? 'cursor-zoom-in hover:scale-[1.04]' : 'cursor-default'}`}
			style={{
				width: `${cfg().size}px`,
				height: `${cfg().size}px`,
				'border-radius': `${Math.max(10, Math.round(cfg().size * 0.24))}px`,
				'font-size': `${Math.max(12, Math.round(cfg().size * 0.3))}px`,
				background: `${p.color}1c`,
				color: p.color,
				'border-color': `${p.color}${p.big ? '66' : '55'}`,
				'box-shadow': `0 0 ${p.big ? '22px' : '14px'} ${p.color}${p.big ? '33' : '22'}`
			}}
			title={hasPic() ? `View ${p.name}'s picture full size` : p.name}
		>
			<Show when={hasPic()} fallback={<span>{initials(p.name)}</span>}>
				<img
					src={p.src}
					alt={p.name}
					draggable={false}
					decoding="async"
					class="absolute inset-0 w-full h-full"
					style={{
						'object-fit': cfg().fit,
						transform: `translate(${cfg().x}%, ${cfg().y}%) scale(${cfg().zoom})`,
						'transform-origin': 'center'
					}}
					onError={() => setFailed(true)}
				/>
				<span class="absolute inset-0 flex items-center justify-center bg-black/45 opacity-0 group-hover:opacity-100 transition-opacity">
					<ZoomIn size={Math.max(14, Math.round(cfg().size * 0.3))} class="text-white drop-shadow-lg" />
				</span>
			</Show>
		</button>
	);
};
// Full-size picture viewer - shows the ORIGINAL file and its real dimensions.
const PictureViewer = (p: { flat: () => boolean }) => {
	const [nat, setNat] = createSignal<{ w: number; h: number } | null>(null);
	createEffect(() => {
		pictureViewer()?.src;
		setNat(null);
	});
	return (
		<Show when={pictureViewer()}>
			{v => (
				<div class={`fixed inset-0 z-[300] flex items-center justify-center ${p.flat() ? 'bg-black/70' : 'bg-black/75 backdrop-blur-sm'} p-4`}
					onClick={() => setPictureViewer(null)}>
					<div class="relative bg-[#0b1120] border rounded-2xl shadow-2xl overflow-hidden w-full max-w-[640px] about-up"
						style={{ 'border-color': `${v().color}55` }}
						onClick={e => e.stopPropagation()}>
						<div class="flex items-center justify-between gap-3 px-4 py-3 border-b border-[#1e293b]"
							style={{ background: `${v().color}0d` }}>
							<div class="flex items-center gap-2.5 min-w-0">
								<span class="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: v().color, 'box-shadow': p.flat() ? 'none' : `0 0 8px ${v().color}` }} />
								<span class="text-[13px] font-black text-white truncate">{v().name}</span>
							</div>
							<button onClick={() => setPictureViewer(null)}
								class="shrink-0 p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-[#1e293b] transition-colors"
								title="Close (Esc)">
								<X size={16} />
							</button>
						</div>
						<div class="p-4 flex items-center justify-center bg-[#020617]">
							<img
								src={v().src}
								alt={v().name}
								class="max-w-full max-h-[62vh] object-contain rounded-lg border border-[#1e293b]"
								onLoad={e => setNat({ w: e.currentTarget.naturalWidth, h: e.currentTarget.naturalHeight })}
							/>
						</div>
						<div class="px-4 py-2.5 border-t border-[#1e293b] flex items-center justify-between gap-3 flex-wrap">
							<span class="text-[10px] font-mono text-slate-500 truncate">{v().src}</span>
							<Show when={nat()}>
								<span class="text-[10px] font-mono font-bold shrink-0" style={{ color: v().color }}>
									Original: {nat()!.w} × {nat()!.h} px
								</span>
							</Show>
						</div>
					</div>
				</div>
			)}
		</Show>
	);
};
const Styles = () => (
	<style>{`
.about-scroll::-webkit-scrollbar{width:8px;height:8px}
.about-scroll::-webkit-scrollbar-track{background:#0b1120;border-radius:8px}
.about-scroll::-webkit-scrollbar-thumb{background:linear-gradient(#4f46e5,#22d3ee);border-radius:8px;border:2px solid #0b1120}
.about-scroll::-webkit-scrollbar-thumb:hover{background:linear-gradient(#6366f1,#67e8f9)}
@keyframes aboutUp{from{opacity:0;transform:translateY(16px)}to{opacity:1;transform:none}}
.about-up{animation:aboutUp .55s cubic-bezier(.2,.8,.3,1) both}
@keyframes aboutAurora{0%{transform:translate3d(-10px,-8px,0) scale(1)}50%{transform:translate3d(14px,10px,0) scale(1.12)}100%{transform:translate3d(-10px,-8px,0) scale(1)}}
.about-aurora{animation:aboutAurora 14s ease-in-out infinite}
.about-card{transition:transform .18s cubic-bezier(.2,.8,.3,1),border-color .18s,box-shadow .18s}
.about-card:hover{transform:translateY(-3px)}
.about-grain{background-image:radial-gradient(rgba(148,163,184,.16) 1px,transparent 1px);background-size:18px 18px}
/* ---- FLAT: same colours, sharp corners. Scoped to .about-flat ---- */
.about-flat [class*="rounded"]{border-radius:0}
.about-flat .about-card:hover{transform:none}
.about-flat .about-scroll::-webkit-scrollbar-track{border-radius:0}
.about-flat .about-scroll::-webkit-scrollbar-thumb{border-radius:0}
`}</style>
);
const Panel = (p: { title: string; icon: any; accent: string; note?: string; children: any; delay?: number; right?: any }) => (
	<div class="relative rounded-2xl border overflow-hidden shadow-[0_20px_60px_-30px_rgba(0,0,0,.95)] about-up flex flex-col"
		style={{ 'border-color': `${p.accent}30`, background: 'linear-gradient(168deg, rgba(15,23,42,.92), rgba(6,10,22,.96))', 'animation-delay': `${p.delay || 0}ms` }}>
		<div class="absolute inset-x-0 top-0 h-px" style={{ background: `linear-gradient(90deg,transparent,${p.accent},transparent)` }} />
		<div class="flex items-center justify-between gap-3 px-4 py-3 border-b shrink-0"
			style={{ 'border-color': `${p.accent}22`, background: `${p.accent}0d` }}>
			<div class="flex items-center gap-2.5 min-w-0">
				<span class="p-1.5 rounded-lg shrink-0" style={{ background: `${p.accent}1f`, color: p.accent }}>{p.icon}</span>
				<div class="min-w-0">
					<h3 class="text-[12px] font-black text-white uppercase tracking-[0.16em] leading-tight truncate">{p.title}</h3>
					<Show when={p.note}><p class="text-[10px] text-slate-400 font-semibold mt-0.5 truncate">{p.note}</p></Show>
				</div>
			</div>
			{p.right}
		</div>
		<div class="p-4 flex-1 flex flex-col gap-3">{p.children}</div>
	</div>
);
const PersonCard = (p: { person: Person; delay: number }) => {
	const c = () => p.person.color;
	return (
		<div class="relative rounded-xl border p-3.5 flex items-start gap-3 about-card about-up"
			style={{
				'border-color': `${c()}33`,
				background: `linear-gradient(150deg, ${c()}10, rgba(6,10,22,.94) 70%)`,
				'animation-delay': `${p.delay}ms`
			}}>
			<Avatar src={p.person.img} name={p.person.name} color={c()} />
			<div class="min-w-0 flex-1">
				<span class="text-[13px] font-black text-white truncate block">{p.person.name}</span>
				<span class="text-[10px] font-black uppercase tracking-widest" style={{ color: c() }}>{p.person.role}</span>
				<p class="text-[11px] text-slate-400 leading-relaxed mt-1">{p.person.detail}</p>
			</div>
		</div>
	);
};
export default function About(props: {
	primaryColor: string;
	currentPlayer?: any;
	appVersion: string;
	dbStatus?: any;
	scope?: any;
}) {
	const P = () => props.primaryColor || '#4f46e5';
	const flat = () => (props.currentPlayer?.theme?.style || 'flat') === 'flat';
	const [copied, setCopied] = createSignal(false);
	const dataVersion = () => props.dbStatus?.dataVersion || props.scope?.dataVersion || '-';
	const engineCommit = () => props.dbStatus?.engine?.commit ? String(props.dbStatus.engine.commit).slice(0, 10) : '-';
	const lastUpdated = () => props.dbStatus?.lastUpdated ? new Date(props.dbStatus.lastUpdated).toLocaleString() : 'Never';
	const copyBuildInfo = () => {
		const lines = [
			`${APP_NAME} v${props.appVersion}`,
			`Game data: ${dataVersion()}`,
			`Engine commit: ${engineCommit()}`,
			`Database updated: ${lastUpdated()}`,
			`Engine files: ${props.scope?.engineFiles ?? '-'} (${fmtBytes(props.scope?.engineBytes || 0)})`,
			`Platform: ${navigator.platform}`
		];
		navigator.clipboard.writeText(lines.join('\n'));
		setCopied(true);
		setTimeout(() => setCopied(false), 2200);
	};
	// Esc closes the full-size picture viewer.
	onMount(() => {
		const onKey = (e: KeyboardEvent) => {
			if (e.key === 'Escape') setPictureViewer(null);
		};
		window.addEventListener('keydown', onKey);
		onCleanup(() => window.removeEventListener('keydown', onKey));
	});
	const infoRow = (label: string, value: any, color = '#e2e8f0') => (
		<div class="flex justify-between items-baseline gap-3 text-[12px] border-b border-[#131f36] last:border-0 pb-1.5 last:pb-0">
			<span class="text-slate-500 font-semibold">{label}</span>
			<span class="font-mono font-bold text-right truncate" style={{ color }} title={String(value)}>{value}</span>
		</div>
	);
	return (
		<div class={`w-full flex flex-col gap-5 pb-14 font-sans ${flat() ? 'about-flat' : ''}`}>
			<Styles />
			<PictureViewer flat={flat} />
			{/* ================= HERO ================= */}
			<div class="relative overflow-hidden rounded-3xl border p-6 md:p-8 shadow-2xl about-up"
				style={{
					'border-color': `${P()}44`,
					background: `linear-gradient(125deg, ${P()}30 0%, rgba(9,14,28,.96) 44%, rgba(34,211,238,.14) 78%, rgba(85,255,85,.10) 100%)`
				}}>
				<div class="pointer-events-none absolute inset-0 overflow-hidden">
					<div class="absolute -top-36 -left-24 w-[440px] h-[440px] rounded-full blur-3xl about-aurora"
						style={{ background: `radial-gradient(circle, ${P()}${flat() ? '3d' : '55'}, transparent 66%)` }} />
					<div class="absolute -bottom-44 right-4 w-[400px] h-[400px] rounded-full blur-3xl about-aurora"
						style={{ background: `radial-gradient(circle, rgba(34,211,238,${flat() ? '.20' : '.28'}), transparent 66%)`, 'animation-delay': '2.4s' }} />
				</div>
				<div class="absolute inset-0 about-grain opacity-30 pointer-events-none" />
				<div class="absolute inset-x-0 top-0 h-px" style={{ background: `linear-gradient(90deg,transparent,${P()},#22d3ee,#55ff55,transparent)` }} />
				<div class="relative flex flex-col lg:flex-row items-start lg:items-center gap-6">
					<img src="/Toolbox.png" alt="Wynncraft Toolbox" class="w-full max-w-[280px] object-contain drop-shadow-2xl shrink-0" />
					<div class="flex-1 min-w-0">
						<span class="text-[9px] font-black uppercase tracking-[0.3em] text-slate-400">About this app</span>
						<h1 class="text-3xl md:text-4xl font-black text-white tracking-tight drop-shadow leading-tight mt-1">{APP_NAME}</h1>
						<p class="text-[13px] text-slate-300 font-semibold leading-relaxed mt-2 max-w-xl">{APP_TAGLINE}</p>
						<div class="flex flex-wrap gap-2 mt-4">
							<span class="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-widest px-2.5 py-1 rounded-lg border"
								style={{ color: P(), 'border-color': `${P()}55`, background: `${P()}14` }}>
								<Star size={11} /> v{props.appVersion}
							</span>
							<span class="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-widest px-2.5 py-1 rounded-lg border border-amber-500/40 bg-amber-500/10 text-amber-300">
								<Database size={11} /> Data {dataVersion()}
							</span>
							<span class="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-widest px-2.5 py-1 rounded-lg border border-emerald-500/40 bg-emerald-500/10 text-emerald-300">
								<Shield size={11} /> Offline-first
							</span>
						</div>
						<div class="flex flex-wrap gap-2 mt-4">
							<button onClick={copyBuildInfo}
								class="flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-[10px] font-black uppercase tracking-widest text-white transition-all hover:brightness-125"
								style={{ background: `linear-gradient(100deg, ${P()}, #22d3ee)` }}>
								<Show when={copied()} fallback={<><Copy size={12} /> Copy build info</>}>
									<><Check size={12} /> Copied</>
								</Show>
							</button>
						</div>
						<p class="text-[10px] text-slate-500 mt-2.5 leading-relaxed">
							"Copy build info" puts your exact versions on the clipboard - paste it into any bug report.
						</p>
					</div>
				</div>
			</div>
			{/* ================= CREATOR ================= */}
			<div class="relative rounded-2xl border overflow-hidden p-5 about-up about-card"
				style={{ 'border-color': `${CREATOR.color}44`, background: `linear-gradient(140deg, ${CREATOR.color}1a, rgba(6,10,22,.95) 65%)`, 'animation-delay': '100ms' }}>
				<div class="absolute inset-x-0 top-0 h-px" style={{ background: `linear-gradient(90deg,transparent,${CREATOR.color},transparent)` }} />
				<div class="flex flex-col sm:flex-row items-start sm:items-center gap-4">
					<Avatar src={CREATOR.img} name={CREATOR.name} color={CREATOR.color} big />
					<div class="min-w-0 flex-1">
						<span class="text-[9px] font-black uppercase tracking-[0.24em] text-slate-500 flex items-center gap-1.5">
							Made by
						</span>
						<h2 class="text-xl font-black text-white leading-tight mt-0.5">{CREATOR.name}</h2>
						<span class="text-[11px] font-black uppercase tracking-widest" style={{ color: CREATOR.color }}>{CREATOR.role}</span>
						<p class="text-[12px] text-slate-300 leading-relaxed mt-1.5">{CREATOR.bio}</p>
					</div>
				</div>
			</div>
			{/* ================= TEAM ================= */}
			<Panel title="Helpers" icon={<Users size={15} />} accent={P()} delay={140}
				note="Everyone and everything that helped build it <3">
				<div class="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-2.5">
					<For each={TEAM}>{(person, i) => <PersonCard person={person} delay={160 + i() * 50} />}</For>
				</div>
			</Panel>
			{/* ================= THANKS + BUILD INFO ================= */}
			<div class="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
				<div class="xl:col-span-7">
					<Panel title="Special Thanks" icon={<Sparkles size={15} />} accent="#fb7185" delay={220}>
						<ul class="flex flex-col gap-2.5">
							<For each={THANKS}>{line => (
								<li class="flex items-start gap-2.5 text-[12px] text-slate-300 leading-relaxed">
									<Heart size={12} class="shrink-0 mt-1 text-rose-400" />
									<span>{line}</span>
								</li>
							)}</For>
						</ul>
					</Panel>
				</div>
				<div class="xl:col-span-5">
					<Panel title="Build Information" icon={<Info size={15} />} accent="#34d399" delay={260}
						note="Your installed versions right now">
						{infoRow('App version', `v${props.appVersion}`, '#ffffff')}
						{infoRow('Game data', dataVersion(), '#ffaa00')}
						{infoRow('Engine commit', engineCommit(), '#22d3ee')}
						{infoRow('Engine files', props.scope ? `${props.scope.engineFiles} (${fmtBytes(props.scope.engineBytes || 0)})` : '-', '#55ff55')}
						{infoRow('Database updated', lastUpdated(), '#94a3b8')}
						{infoRow('Storage on disk', props.scope ? fmtBytes(props.scope.totalBytes || 0) : '-', '#e2e8f0')}
					</Panel>
				</div>
			</div>
			{/* ================= CHANGELOG ================= */}
			<Panel title="Changelog" icon={<History size={15} />} accent="#a855f7" delay={300}
				note="What changed in each version">
				<div class="relative pl-5">
					<div class="absolute left-[7px] top-2 bottom-2 w-px bg-gradient-to-b from-[#a855f7]/60 via-[#334155] to-transparent" />
					<div class="flex flex-col gap-4">
						<For each={CHANGELOG}>{entry => (
							<div class="relative">
								<span class="absolute -left-[17px] top-1.5 w-2.5 h-2.5 rounded-full border-2 border-[#0b1120] bg-[#a855f7]"
									style={{ 'box-shadow': flat() ? 'none' : '0 0 8px rgba(168,85,247,.6)' }} />
								<div class="flex items-center gap-2 flex-wrap">
									<span class="text-[13px] font-black text-white">v{entry.version}</span>
									<span class="text-[10px] font-black uppercase tracking-widest px-2 py-0.5 rounded border border-purple-500/40 bg-purple-500/10 text-purple-300">{entry.title}</span>
									<span class="text-[10px] font-mono text-slate-500">{dmy(entry.date)}</span>
								</div>
								<ul class="mt-1.5 flex flex-col gap-1">
									<For each={entry.items}>{item => (
										<li class="flex items-start gap-2 text-[11px] text-slate-400 leading-relaxed">
											<ChevronRight size={11} class="shrink-0 mt-0.5 text-purple-400" />
											<span>{item}</span>
										</li>
									)}</For>
								</ul>
							</div>
						)}</For>
					</div>
				</div>
			</Panel>
			{/* ================= DISCLAIMER ================= */}
			<div class="rounded-2xl border border-[#1e293b] bg-[#0b1120]/80 p-4 flex items-start gap-3 about-up" style={{ 'animation-delay': '340ms' }}>
				<Shield size={16} class="text-slate-500 shrink-0 mt-0.5" />
				<p class="text-[11px] text-slate-500 leading-relaxed">
					<strong class="text-slate-400">{APP_NAME} is an unofficial, fan-made tool.</strong> It is not affiliated with or endorsed by the
					Wynncraft team or Mojang. All game names, item data and pixel assets belong to their respective owners.
					Calculation results are provided by the open-source Wynnbuilder engine and are estimates - the game itself always has the final word.
				</p>
			</div>
			<div class="flex items-center justify-center gap-2 pt-1 text-[9px] font-black uppercase tracking-[0.28em] text-slate-700">
				<Heart size={11} /> {APP_NAME} v{props.appVersion} · thank you for using it
			</div>
		</div>
	);
}