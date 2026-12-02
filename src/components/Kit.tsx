// src/components/Kit.tsx
// Shared UI kit so every tab speaks the same visual language: gradient panels,
// hero headers, tab pills, chips, stat tiles, empty states and live countdowns.
import { Show, createSignal, onCleanup, type JSX } from 'solid-js';
import { formatCountdown } from '../engine/resetTimers';

export const fmtNum = (n: any): string => (Number(n) || 0).toLocaleString();

export const fmtHours = (n: any): string => {
  const h = Number(n) || 0;
  return h >= 100 ? `${Math.round(h).toLocaleString()} h` : `${h.toFixed(1)} h`;
};

export const timeAgo = (iso: any): string => {
  if (!iso) return 'unknown';
  const t = new Date(iso).getTime();
  if (!isFinite(t)) return 'unknown';
  const diff = Date.now() - t;
  if (diff < 60_000) return 'just now';
  const m = Math.floor(diff / 60_000);
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  if (d < 30) return `${d}d ago`;
  return new Date(iso).toLocaleDateString();
};

export const KitStyles = () => (
  <style>{`
.kit-scroll::-webkit-scrollbar{width:8px;height:8px}
.kit-scroll::-webkit-scrollbar-track{background:#0b1120;border-radius:8px}
.kit-scroll::-webkit-scrollbar-thumb{background:linear-gradient(#334155,#1e293b);border-radius:8px;border:2px solid #0b1120}
.kit-scroll::-webkit-scrollbar-thumb:hover{background:linear-gradient(#4f46e5,#22d3ee)}
@keyframes kitUp{from{opacity:0;transform:translateY(14px)}to{opacity:1;transform:none}}
.kit-up{animation:kitUp .5s cubic-bezier(.2,.8,.3,1) both}
@keyframes kitAurora{0%{transform:translate3d(-10px,-8px,0) scale(1)}50%{transform:translate3d(14px,10px,0) scale(1.12)}100%{transform:translate3d(-10px,-8px,0) scale(1)}}
.kit-aurora{animation:kitAurora 14s ease-in-out infinite}
.kit-grain{background-image:radial-gradient(rgba(148,163,184,.16) 1px,transparent 1px);background-size:18px 18px}
.kit-card{transition:transform .18s cubic-bezier(.2,.8,.3,1),border-color .18s,box-shadow .18s}
.kit-card:hover{transform:translateY(-3px)}
.kit-range{-webkit-appearance:none;appearance:none;height:6px;border-radius:6px;outline:none;cursor:pointer;background:#1e293b}
.kit-range::-webkit-slider-thumb{-webkit-appearance:none;width:18px;height:18px;border-radius:50%;background:#fff;border:3px solid currentColor;cursor:pointer;box-shadow:0 0 10px rgba(0,0,0,.6)}
.kit-range::-moz-range-thumb{width:16px;height:16px;border-radius:50%;background:#fff;border:3px solid currentColor;cursor:pointer}
`}</style>
);

export const Panel = (p: {
  title: string; icon?: JSX.Element; accent: string; note?: string; right?: JSX.Element;
  children: JSX.Element; delay?: number; class?: string; bodyClass?: string;
}) => (
  <div
    class={`relative rounded-2xl border overflow-hidden shadow-[0_20px_60px_-30px_rgba(0,0,0,.95)] kit-up flex flex-col ${p.class || ''}`}
    style={{
      'border-color': `${p.accent}30`,
      background: 'linear-gradient(168deg, rgba(15,23,42,.92), rgba(6,10,22,.96))',
      'animation-delay': `${p.delay || 0}ms`
    }}
  >
    <div class="absolute inset-x-0 top-0 h-px" style={{ background: `linear-gradient(90deg,transparent,${p.accent},transparent)` }} />
    <div class="flex items-center justify-between gap-3 px-4 py-3 border-b shrink-0"
      style={{ 'border-color': `${p.accent}22`, background: `${p.accent}0d` }}>
      <div class="flex items-center gap-2.5 min-w-0">
        <Show when={p.icon}>
          <span class="p-1.5 rounded-lg shrink-0" style={{ background: `${p.accent}1f`, color: p.accent }}>{p.icon}</span>
        </Show>
        <div class="min-w-0">
          <h3 class="text-[12px] font-black text-white uppercase tracking-[0.16em] leading-tight truncate">{p.title}</h3>
          <Show when={p.note}><p class="text-[10px] text-slate-400 font-semibold mt-0.5 truncate">{p.note}</p></Show>
        </div>
      </div>
      {p.right}
    </div>
    <div class={`p-4 flex-1 min-h-0 ${p.bodyClass || 'flex flex-col gap-3'}`}>{p.children}</div>
  </div>
);

export const Hero = (p: {
  img?: string; icon?: JSX.Element; title: string; sub?: string; accent: string;
  right?: JSX.Element; badges?: JSX.Element;
}) => (
  <div class="relative overflow-hidden rounded-2xl border p-5 shadow-2xl kit-up shrink-0"
    style={{
      'border-color': `${p.accent}44`,
      background: `linear-gradient(120deg, ${p.accent}2e, rgba(10,14,26,.94) 45%, rgba(34,211,238,.12))`
    }}>
    <div class="absolute inset-x-0 top-0 h-px" style={{ background: `linear-gradient(90deg, transparent, ${p.accent}, #22d3ee, transparent)` }} />
    <div class="flex flex-col sm:flex-row sm:items-center gap-4">
      <Show when={p.img || p.icon}>
        <div class="p-3 rounded-xl shrink-0 border flex items-center justify-center"
          style={{ 'background-color': `${p.accent}26`, 'border-color': `${p.accent}66`, color: p.accent }}>
          <Show when={p.img} fallback={p.icon}>
            <img src={p.img} class="w-8 h-8 object-contain drop-shadow-lg" style={{ 'image-rendering': 'pixelated' }} />
          </Show>
        </div>
      </Show>
      <div class="flex-1 min-w-0">
        <h2 class="text-2xl font-black text-white tracking-tight drop-shadow">{p.title}</h2>
        <Show when={p.sub}><p class="text-[13px] text-slate-300 font-semibold mt-0.5">{p.sub}</p></Show>
        <Show when={p.badges}><div class="flex flex-wrap gap-2 mt-2">{p.badges}</div></Show>
      </div>
      <Show when={p.right}>
        <div class="shrink-0 flex items-center gap-2 flex-wrap">{p.right}</div>
      </Show>
    </div>
  </div>
);

export const TabPill = (p: {
  active: boolean; onClick: () => void; accent: string;
  icon?: JSX.Element; children: JSX.Element; small?: boolean;
}) => (
  <button onClick={p.onClick}
    class={`flex items-center gap-1.5 ${p.small ? 'px-3 py-1.5 text-[11px]' : 'px-3.5 py-2 text-[12px]'} rounded-lg border font-bold transition-all ${
      p.active ? 'text-white' : 'bg-[#0f172a]/60 border-[#1e293b] text-slate-400 hover:text-slate-200 hover:border-slate-600'
    }`}
    style={p.active ? { 'border-color': `${p.accent}88`, background: `${p.accent}1f`, 'box-shadow': `0 0 10px ${p.accent}22` } : {}}>
    {p.icon}{p.children}
  </button>
);

export const Chip = (p: { children: JSX.Element; hue: string }) => (
  <span class="text-[10px] font-bold px-2 py-0.5 rounded border shrink-0"
    style={{ color: p.hue, 'border-color': `${p.hue}44`, background: `${p.hue}12` }}>
    {p.children}
  </span>
);

export const Bullet = (p: { children: JSX.Element; hue?: string }) => (
  <li class="flex items-start gap-2.5 text-[12px] text-slate-300 leading-relaxed">
    <span class="w-1.5 h-1.5 rounded-full shrink-0 mt-1.5" style={{ background: p.hue || '#64748b' }} />
    <span>{p.children}</span>
  </li>
);

export const InfoRow = (p: { label: string; value: any; color?: string }) => (
  <div class="flex justify-between items-baseline gap-3 text-[12px] border-b border-[#131f36] last:border-0 pb-1.5 last:pb-0">
    <span class="text-slate-500 font-semibold">{p.label}</span>
    <span class="font-mono font-bold text-right truncate" style={{ color: p.color || '#e2e8f0' }} title={String(p.value)}>{p.value}</span>
  </div>
);

export const StatTile = (p: { icon?: JSX.Element; label: string; value: any; hue: string; sub?: string }) => (
  <div class="relative overflow-hidden rounded-xl border p-3 flex flex-col gap-1"
    style={{ 'border-color': `${p.hue}33`, background: `linear-gradient(155deg, ${p.hue}12, rgba(8,12,24,.85) 65%)` }}>
    <span class="text-[9px] font-black uppercase tracking-[0.18em] flex items-center gap-1.5" style={{ color: p.hue }}>
      {p.icon} {p.label}
    </span>
    <span class="text-[15px] text-slate-100 font-black font-mono leading-snug truncate" title={String(p.value)}>{p.value}</span>
    <Show when={p.sub}><span class="text-[10px] text-slate-500 font-semibold truncate">{p.sub}</span></Show>
  </div>
);

export const EmptyState = (p: {
  icon?: JSX.Element; title: string; sub?: string;
  action?: string; onAction?: () => void; accent: string;
}) => (
  <div class="flex flex-col items-center justify-center text-center gap-2 py-8 px-4 rounded-xl border-2 border-dashed"
    style={{ 'border-color': `${p.accent}2e`, background: `${p.accent}08` }}>
    <Show when={p.icon}><span style={{ color: p.accent }} class="opacity-70">{p.icon}</span></Show>
    <span class="text-[12px] font-black text-slate-300 uppercase tracking-widest">{p.title}</span>
    <Show when={p.sub}><span class="text-[11px] text-slate-500 leading-relaxed max-w-[300px]">{p.sub}</span></Show>
    <Show when={p.action}>
      <button onClick={() => p.onAction?.()}
        class="mt-1 flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all hover:brightness-125"
        style={{ background: `${p.accent}22`, color: p.accent, border: `1px solid ${p.accent}55` }}>
        + {p.action}
      </button>
    </Show>
  </div>
);

/** Live ticking countdown. target() is re-evaluated every second, so weekly
 *  targets automatically roll over to the next occurrence when they hit zero. */
export const Countdown = (p: { target: () => Date; accent?: string; class?: string }) => {
  const [ms, setMs] = createSignal(Math.max(0, p.target().getTime() - Date.now()));
  const t = setInterval(() => setMs(Math.max(0, p.target().getTime() - Date.now())), 1000);
  onCleanup(() => clearInterval(t));
  return (
    <span class={`font-mono font-black tabular-nums ${p.class || ''}`} style={{ color: p.accent || '#22d3ee' }}>
      {formatCountdown(ms())}
    </span>
  );
};

export const ResetTimer = (p: { label: string; target: () => Date; accent?: string; note?: string; icon?: JSX.Element }) => (
  <div class="rounded-xl border p-3 flex items-center justify-between gap-3"
    style={{ 'border-color': `${p.accent || '#22d3ee'}33`, background: `${p.accent || '#22d3ee'}0a` }}>
    <div class="min-w-0">
      <span class="text-[10px] font-black uppercase tracking-[0.16em] flex items-center gap-1.5" style={{ color: p.accent || '#22d3ee' }}>
        {p.icon}{p.label}
      </span>
      <Show when={p.note}><p class="text-[10px] text-slate-500 font-semibold mt-0.5">{p.note}</p></Show>
    </div>
    <Countdown target={p.target} accent={p.accent} class="text-[15px] shrink-0" />
  </div>
);