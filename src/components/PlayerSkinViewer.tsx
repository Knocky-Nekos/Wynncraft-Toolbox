import { createSignal, createEffect, onCleanup, Show } from 'solid-js';
import { RefreshCw, Download, Play, Pause, Eye, EyeOff, Shirt, AlertTriangle } from 'lucide-solid';
import { Panel, Chip } from './Kit';
import { fetchSkin, refetchSkin, getCachedSkin, skinErrorFor, type FetchedSkin } from '../engine/mojangSkinClient';
import Skin3DCanvas from './Skin3DCanvas';
// Hoisted so the two toggles survive tab switches, like the rest of the app.
const [spin, setSpin] = createSignal(true);
const [showOuter, setShowOuter] = createSignal(true);
export default function PlayerSkinViewer(props: {
	username: string;
	uuid?: string | null;
	accent: string;
}) {
	const P = () => props.accent || '#4f46e5';
	const [skin, setSkin] = createSignal<FetchedSkin | null>(null);
	const [status, setStatus] = createSignal<'loading' | 'ready' | 'error'>('loading');
	const [failMsg, setFailMsg] = createSignal<string | null>(null);
	const [zoom, setZoom] = createSignal(7.5);
	const [tick, setTick] = createSignal(0);
	createEffect(() => {
		const name = String(props.username || '').trim();
		const uuid = props.uuid ? String(props.uuid) : null;
		const t = tick();
		if (!name && !uuid) return;
		// Cached (or already prefetched and finished) -> show it with NO loading flash.
		if (t === 0) {
			const hit = getCachedSkin(name, uuid);
			if (hit) { setSkin(hit); setFailMsg(null); setStatus('ready'); return; }
		}
		let cancelled = false;
		setSkin(null);
		setFailMsg(null);
		setStatus('loading');
		(async () => {
			const res = t > 0
				? await refetchSkin(name, uuid, false)
				: await fetchSkin(name, uuid, false);
			if (cancelled) return;
			if (res) { setSkin(res); setStatus('ready'); }
			else { setFailMsg(skinErrorFor(name, uuid)); setStatus('error'); }
		})();
		onCleanup(() => { cancelled = true; });
	});
	const iconBtn = 'p-1.5 rounded-lg border border-[#334155] bg-[#020617]/85 text-slate-300 hover:text-white transition-colors';
	const stageBg = () => ({
		height: '380px',
		background: `radial-gradient(ellipse at 50% 30%, ${P()}1f, transparent 62%), radial-gradient(#1e293b 1px, transparent 1px), linear-gradient(180deg, #0b1120, #020617)`,
		'background-size': 'auto, 22px 22px, auto'
	});
	const downloadSkin = () => {
		const s = skin(); if (!s) return;
		try {
			const a = document.createElement('a');
			a.href = s.canvas.toDataURL('image/png');
			a.download = `${String(props.username || 'player').replace(/[^a-z0-9_-]/gi, '_')}-skin.png`;
			a.click();
		} catch { /* nothing to save */ }
	};
	const note = () =>
		status() === 'ready' ? 'Drag to orbit · scroll to zoom'
			: status() === 'loading' ? 'Downloading in the background - the rest of the page is already live'
				: 'Could not load this player\'s skin';
	return (
		<Panel
			title={`${props.username || 'Player'} - 3D Skin`}
			icon={<Shirt size={15} />}
			accent={P()}
			delay={90}
			note={note()}
			right={
				<div class="flex items-center gap-1.5 shrink-0">
					<Show when={status() === 'loading'}>
						<Chip hue="#38bdf8"><RefreshCw size={9} class="inline mr-1 animate-spin" />Fetching</Chip>
					</Show>
					<Show when={status() === 'ready'}>
						<Chip hue="#34d399">Loaded</Chip>
					</Show>
					<Show when={status() === 'error'}>
						<Chip hue="#fb7185">Unavailable</Chip>
					</Show>
					<button onClick={() => setTick(v => v + 1)} class={iconBtn} title="Re-download the skin">
						<RefreshCw size={13} class={status() === 'loading' ? 'animate-spin' : ''} />
					</button>
				</div>
			}
		>
			<style>{`
.psv-skel{position:relative;overflow:hidden}
.psv-skel::after{content:'';position:absolute;inset:-20%;
background:linear-gradient(100deg,transparent 25%,rgba(255,255,255,.10) 50%,transparent 75%);
transform:translateX(-100%);animation:psvSweep 1.7s ease-in-out infinite}
@keyframes psvSweep{0%{transform:translateX(-100%)}100%{transform:translateX(100%)}}
@keyframes psvBreathe{0%,100%{opacity:.55}50%{opacity:.9}}
.psv-block{background:#131c30;border:1px solid #1e293b;animation:psvBreathe 2.4s ease-in-out infinite}
`}</style>

			{/* ---------- LOADING: placeholder, no canvas, no default skin ---------- */}
			<Show when={status() === 'loading'}>
				<div
					class="relative rounded-xl border border-dashed overflow-hidden flex flex-col items-center justify-center gap-4 px-6 text-center"
					style={{ ...stageBg(), 'border-color': `${P()}44` }}
				>
					<div class="psv-skel flex flex-col items-center gap-[3px] p-2" aria-hidden="true">
						<div class="psv-block rounded-[3px]" style={{ width: '30px', height: '30px' }} />
						<div class="flex gap-[3px]">
							<div class="psv-block rounded-[2px]" style={{ width: '15px', height: '45px', 'animation-delay': '.15s' }} />
							<div class="psv-block rounded-[2px]" style={{ width: '30px', height: '45px', 'animation-delay': '.3s' }} />
							<div class="psv-block rounded-[2px]" style={{ width: '15px', height: '45px', 'animation-delay': '.45s' }} />
						</div>
						<div class="flex gap-[3px]">
							<div class="psv-block rounded-[2px]" style={{ width: '14px', height: '45px', 'animation-delay': '.6s' }} />
							<div class="psv-block rounded-[2px]" style={{ width: '14px', height: '45px', 'animation-delay': '.75s' }} />
						</div>
					</div>
					<div class="flex items-center gap-2">
						<RefreshCw size={16} class="animate-spin shrink-0" style={{ color: P() }} />
						<span class="text-[13px] font-black text-white tracking-tight">Skin is downloading please wait…</span>
					</div>
					<p class="text-[11px] text-slate-400 leading-relaxed max-w-[320px]">
						Fetching <strong class="text-slate-200">{props.username || 'this player'}</strong>'s texture from Mojang's official servers.
					</p>
					<span class="text-[9px] font-mono text-slate-600 leading-snug">
						api.mojang.com → sessionserver.mojang.com → textures.minecraft.net
					</span>
				</div>
			</Show>

			{/* ---------- ERROR: honest message + retry, never a stand-in skin ---------- */}
			<Show when={status() === 'error'}>
				<div
					class="relative rounded-xl border overflow-hidden flex flex-col items-center justify-center gap-3 px-6 text-center"
					style={{ ...stageBg(), 'border-color': '#fb718544' }}
				>
					<AlertTriangle size={26} class="text-rose-400" />
					<span class="text-[12px] font-black text-slate-200 uppercase tracking-widest">Skin unavailable</span>
					<p class="text-[11px] text-slate-400 leading-relaxed max-w-[300px]">
						{failMsg() || 'Mojang could not be reached, or this account has no uploaded skin.'}
					</p>
					<button onClick={() => setTick(v => v + 1)}
						class="flex items-center gap-1.5 px-3.5 py-2 rounded-lg border text-[10px] font-black uppercase tracking-widest transition-colors"
						style={{ 'border-color': `${P()}88`, background: `${P()}1f`, color: '#fff' }}>
						<RefreshCw size={12} /> Retry download
					</button>
					<span class="text-[9px] text-slate-600">Everything else on this page keeps working.</span>
				</div>
			</Show>

			{/* ---------- READY: the real 3D stage ---------- */}
			<Show when={status() === 'ready' && skin()}>
				<div class="relative rounded-xl border border-[#1e293b] overflow-hidden" style={stageBg()}>
					<Skin3DCanvas
						skin={() => skin()?.canvas || null}
						model={() => (skin()?.slim ? 'slim' : 'classic')}
						gearView={() => 'none'}
						skinPose={() => 'idle'}
						showOuter={showOuter}
						spin={spin}
						zoom={zoom}
						onZoom={z => setZoom(z)}
						onResetView={() => setZoom(7.5)}
						height={380}
						accent={P()}
					/>
					{/* The ONLY two viewer controls: auto-spin + outer layer */}
					<div class="absolute top-2 left-2 flex gap-1">
						<button onClick={() => setSpin(v => !v)} class={iconBtn} title={spin() ? 'Pause auto-spin' : 'Auto-spin'}>
							<Show when={spin()} fallback={<Play size={13} />}><Pause size={13} /></Show>
						</button>
						<button onClick={() => setShowOuter(v => !v)} class={iconBtn} title={showOuter() ? 'Hide outer layer (hat / jacket)' : 'Show outer layer'}>
							<Show when={showOuter()} fallback={<EyeOff size={13} />}><Eye size={13} /></Show>
						</button>
					</div>
					<div class="absolute bottom-2 left-2 text-[9px] font-black uppercase tracking-widest px-2 py-1 rounded-lg border border-[#334155] bg-[#020617]/85 text-slate-300 pointer-events-none">
						{skin()!.slim ? 'Slim arms' : 'Classic arms'}{skin()!.slimKnown ? '' : ' · auto'}
					</div>
					<div class="absolute bottom-2 right-2 text-[9px] font-mono font-bold px-2 py-1 rounded-lg border border-[#334155] bg-[#020617]/85 text-slate-400 pointer-events-none">
						{Math.round(zoom() * 10)}% zoom
					</div>
				</div>
				<div class="flex items-center justify-between gap-2 flex-wrap pt-2 border-t border-[#1e293b]">
					<span class="text-[10px] text-slate-500 leading-snug flex items-center gap-1.5 min-w-0 flex-1">
						<span class="w-1.5 h-1.5 rounded-full shrink-0" style={{ background: '#34d399' }} />
						<span class="truncate" title="Fetched from Mojang's official servers.">
							Fetched from Mojang's official servers.
						</span>
					</span>
					<button onClick={downloadSkin}
						class="shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-cyan-500/40 bg-cyan-500/10 text-[10px] font-black uppercase tracking-widest text-cyan-300 hover:bg-cyan-500/25 transition-colors">
						<Download size={11} /> Skin PNG
					</button>
				</div>
			</Show>
		</Panel>
	);
}