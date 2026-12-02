// src/components/WynnAccount.tsx
// The Wynncraft login panel at the TOP of Settings & Data.
// Uses a personal ACCESS TOKEN (Dashboard -> Access Tokens): no application to
// register, no browser round-trip - each user pastes their own token once and
// every Wynncraft API request (characters, guild AND database updates) is
// authenticated as them. Public Mode must stay OFF.
import { createSignal, onMount, Show } from 'solid-js';
import {
  Shield, KeyRound, RefreshCw, CheckCircle, AlertTriangle, Trash2,
  ExternalLink, Eye, EyeOff, Lock, Flame, LogIn
} from 'lucide-solid';
import { showToast } from '../store/toastStore';
import { Panel, Chip } from './Kit';

export default function WynnAccount(props: { primaryColor: string }) {
  const [status, setStatus] = createSignal<any>(null);
  const [busy, setBusy] = createSignal<'idle' | 'save' | 'verify' | 'remove'>('idle');
  const [error, setError] = createSignal<string | null>(null);
  const [draft, setDraft] = createSignal('');
  const [reveal, setReveal] = createSignal(false);

  const refresh = async () => {
    try { setStatus(await window.wynnApi.authStatus()); }
    catch (e: any) { setError(e?.message || 'Could not read the login state.'); }
  };
  onMount(refresh);

  const connect = async () => {
    const t = draft().trim();
    if (!t) { setError('Paste your access token first (step 3 below).'); return; }
    setBusy('save'); setError(null);
    try {
      const res = await window.wynnApi.authSetToken(t);
      if (res.success && res.hasToken) {
        setStatus(res);
        setDraft(''); setReveal(false);
        showToast(
          res.username
            ? `Connected as ${res.username}. Re-request Characters & Guild to refresh with full access.`
            : 'Token saved & verified. Re-request Characters & Guild to refresh.',
          'success'
        );
      } else {
        setError(res.error || 'That token was not accepted.');
        await refresh();
      }
    } catch (e: any) {
      setError(e?.message || 'Could not save the token.');
    } finally {
      setBusy('idle');
    }
  };

  const verify = async () => {
    setBusy('verify'); setError(null);
    try {
      const res = await window.wynnApi.authVerify();
      if (res.success) { setStatus(res); showToast('Token is valid.', 'success'); }
      else { setError(res.error || 'Verification failed.'); await refresh(); }
    } catch (e: any) {
      setError(e?.message || 'Verification failed.');
    } finally {
      setBusy('idle');
    }
  };

  const remove = async () => {
    setBusy('remove'); setError(null);
    try {
      const s = await window.wynnApi.authLogout();
      setStatus(s);
      showToast('Token removed. Requests are anonymous again.', 'info');
    } finally {
      setBusy('idle');
    }
  };

  const openDashboard = () => {
    window.open(status()?.dashboardUrl || 'https://wynncraft.com/account/dashboard', '_blank');
  };

  const connected = () => !!status()?.hasToken;
  const verified = () => !!status()?.verifiedAt && !status()?.lastError;
  const displayName = () => status()?.username || (status()?.verifiedAt ? 'Token verified' : 'Token saved');

  return (
    <Panel
      title="Wynncraft Account"
      icon={<Shield size={15} />}
      accent={connected() ? '#34d399' : '#fbbf24'}
      note={connected()
        ? 'Connected - characters, guild and database updates are authenticated as you'
        : 'Paste a personal access token to unlock your hunted characters and guild weekly streaks'}
      right={
        <div class="flex items-center gap-1.5 shrink-0">
          <Show when={verified()}>
            <Chip hue="#34d399"><CheckCircle size={9} class="inline mr-1" />Verified</Chip>
          </Show>
          <Show when={connected()}>
            <Chip hue="#34d399">Connected</Chip>
          </Show>
        </div>
      }
    >
      <Show when={error() || status()?.lastError}>
        <div class="rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 flex items-start gap-2.5">
          <AlertTriangle size={15} class="text-amber-400 shrink-0 mt-0.5" />
          <p class="text-[12px] text-amber-200 leading-relaxed">{error() || status()?.lastError}</p>
        </div>
      </Show>

      {/* CONNECTED */}
      <Show when={connected()}>
        <div class="flex items-center gap-3 flex-wrap rounded-xl border border-emerald-500/30 bg-emerald-500/8 p-3">
          <span class="w-10 h-10 rounded-xl bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center shrink-0">
            <Shield size={18} class="text-emerald-300" />
          </span>
          <div class="min-w-0 flex-1">
            <span class="text-[15px] font-black text-white block truncate">{displayName()}</span>
            <span class="text-[10px] font-mono text-slate-500 truncate block">
              {status()?.uuid || (status()?.savedAt ? `Saved ${new Date(status().savedAt).toLocaleString()}` : '')}
            </span>
          </div>
          <div class="flex gap-1.5 flex-wrap">
            <button onClick={verify} disabled={busy() !== 'idle'}
              class="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#334155] bg-[#020617] text-[10px] font-black uppercase tracking-widest text-slate-300 hover:text-white transition-colors disabled:opacity-50">
              <RefreshCw size={12} class={busy() === 'verify' ? 'animate-spin' : ''} /> Test
            </button>
            <button onClick={remove} disabled={busy() !== 'idle'}
              class="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-rose-500/40 bg-rose-500/10 text-[10px] font-black uppercase tracking-widest text-rose-300 hover:bg-rose-500/25 transition-colors disabled:opacity-50">
              <Trash2 size={12} /> Remove
            </button>
          </div>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <div class="rounded-lg border border-emerald-500/25 bg-emerald-500/5 p-2.5 flex items-start gap-2">
            <Eye size={13} class="text-emerald-400 shrink-0 mt-0.5" />
            <p class="text-[11px] text-slate-300 leading-snug"><strong class="text-emerald-300">Hunted characters</strong> now show their real Alive / Died status in the Characters tab.</p>
          </div>
          <div class="rounded-lg border border-amber-500/25 bg-amber-500/5 p-2.5 flex items-start gap-2">
            <Flame size={13} class="text-amber-400 shrink-0 mt-0.5" />
            <p class="text-[11px] text-slate-300 leading-snug"><strong class="text-amber-300">Guild weekly streaks</strong> are visible for guilds where you are Strategist or higher.</p>
          </div>
        </div>
        <p class="text-[10px] text-slate-500 leading-relaxed">
          Press <strong class="text-slate-400">Request Data</strong> again in Characters and Guild to pull the unlocked data.
          <strong class="text-slate-400"> Update Databases</strong> also uses your token, so every user gets their own rate limit.
          Tokens stay valid until you delete them in the dashboard - if one is ever rejected, the app will ask you to paste a new one.
        </p>
      </Show>

      {/* NOT CONNECTED */}
      <Show when={!connected()}>
        <div class="rounded-xl border border-[#1e293b] bg-[#020617] p-3 flex flex-col gap-2.5">
          <span class="text-[11px] font-black uppercase tracking-widest text-slate-300 flex items-center gap-2">
            <KeyRound size={13} class="text-amber-400" /> One-time setup (about 20 seconds)
          </span>
          <ol class="flex flex-col gap-2 text-[12px] text-slate-300 leading-relaxed list-none">
            <li class="flex gap-2">
              <span class="w-5 h-5 rounded-md bg-amber-500/20 text-amber-300 font-black text-[10px] flex items-center justify-center shrink-0">1</span>
              <span>Open your <button onClick={openDashboard} class="text-cyan-300 underline font-bold">Wynncraft account dashboard</button> and find the <strong class="text-white">Access Tokens</strong> section (the top one, not "My Applications").</span>
            </li>
            <li class="flex gap-2">
              <span class="w-5 h-5 rounded-md bg-amber-500/20 text-amber-300 font-black text-[10px] flex items-center justify-center shrink-0">2</span>
              <span>Press <strong class="text-white">Add Token</strong>, name it anything (e.g. "Toolbox"), keep <strong class="text-white">Public Mode OFF</strong> and create it. <strong class="text-amber-300">Copy the token immediately - it is only shown once.</strong></span>
            </li>
            <li class="flex gap-2">
              <span class="w-5 h-5 rounded-md bg-amber-500/20 text-amber-300 font-black text-[10px] flex items-center justify-center shrink-0">3</span>
              <span>Paste it below and press <strong class="text-white">Save &amp; Connect</strong>. Done - no browser approval needed.</span>
            </li>
          </ol>

          <div class="flex items-center gap-2 flex-wrap pt-1">
            <div class="relative flex-1 min-w-[220px]">
              <KeyRound size={13} class="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-500" />
              <input
                type={reveal() ? 'text' : 'password'}
                value={draft()}
                placeholder="Paste your access token…"
                onInput={e => setDraft(e.currentTarget.value)}
                onKeyDown={e => { if (e.key === 'Enter') connect(); }}
                class="w-full bg-[#0b1120] border border-[#334155] rounded-lg pl-8 pr-9 py-2 text-[12px] font-mono font-bold text-white outline-none focus:border-slate-400"
              />
              <button onClick={() => setReveal(v => !v)}
                class="absolute right-2 top-1/2 -translate-y-1/2 text-slate-500 hover:text-white transition-colors"
                title={reveal() ? 'Hide token' : 'Show token'}>
                <Show when={reveal()} fallback={<Eye size={14} />}><EyeOff size={14} /></Show>
              </button>
            </div>
            <button onClick={connect} disabled={busy() !== 'idle'}
              class="flex items-center gap-2 px-4 py-2 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all hover:brightness-125 disabled:opacity-60"
              style={{ background: 'linear-gradient(100deg, #34d399, #22d3ee)', color: '#06101f' }}>
              <Show when={busy() === 'save'} fallback={<LogIn size={13} />}>
                <RefreshCw size={13} class="animate-spin" />
              </Show>
              {busy() === 'save' ? 'Checking…' : 'Save & Connect'}
            </button>
            <button onClick={openDashboard}
              class="flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#334155] bg-[#020617] text-[10px] font-bold text-slate-400 hover:text-white transition-colors">
              <ExternalLink size={12} /> Dashboard
            </button>
          </div>
        </div>

        <div class="rounded-lg border border-rose-500/25 bg-rose-500/5 p-2.5 flex items-start gap-2">
          <AlertTriangle size={13} class="text-rose-400 shrink-0 mt-0.5" />
          <p class="text-[11px] text-slate-400 leading-relaxed">
            <strong class="text-rose-300">Never share your token with anyone</strong> - it reads your account data.
            Each person using this app creates their own token. Without a token the app still works, just with public data only.
          </p>
        </div>
        <div class="rounded-lg border border-indigo-500/25 bg-indigo-500/5 p-2.5 flex items-start gap-2">
          <Lock size={13} class="text-indigo-400 shrink-0 mt-0.5" />
          <p class="text-[11px] text-slate-400 leading-relaxed">
            Your token is stored <strong class="text-slate-300">only on this computer</strong> (encrypted when your OS supports it),
            is <strong class="text-slate-300">never</strong> included in profile exports or backups, and is only ever sent to
            <strong class="text-slate-300"> api.wynncraft.com</strong> - never to GitHub or any other host.
          </p>
        </div>
      </Show>
    </Panel>
  );
}