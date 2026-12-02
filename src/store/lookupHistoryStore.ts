// src/store/lookupHistoryStore.ts
// Quick-access history for the LOOKUP tabs ONLY: the last 5 NAMES you looked up.
// No API payloads, no character data, no guild data - just strings, kept in
// localStorage so the chips survive a restart. This is never written into a
// .wtp profile, never exported, and never included in a backup.
import { createSignal } from 'solid-js';

const MAX = 5;
const KEY_PLAYER = 'wt_lookup_recent_players';
const KEY_GUILD = 'wt_lookup_recent_guilds';

const norm = (s: any) => String(s || '').trim().toLowerCase();

function read(key: string): string[] {
  try {
    const raw = JSON.parse(localStorage.getItem(key) || '[]');
    if (!Array.isArray(raw)) return [];
    const out: string[] = [];
    for (const v of raw) {
      const name = String(v || '').trim();
      if (!name || out.some(x => norm(x) === norm(name))) continue;
      out.push(name);
      if (out.length >= MAX) break;
    }
    return out;
  } catch { return []; }
}

function write(key: string, list: string[]) {
  try { localStorage.setItem(key, JSON.stringify(list.slice(0, MAX))); } catch {}
}

const [recentPlayers, setRecentPlayers] = createSignal<string[]>(read(KEY_PLAYER));
const [recentGuilds, setRecentGuilds] = createSignal<string[]>(read(KEY_GUILD));

export const useRecentPlayers = () => recentPlayers;
export const useRecentGuilds = () => recentGuilds;

function push(list: string[], name: string): string[] {
  const clean = String(name || '').trim();
  if (!clean) return list;
  return [clean, ...list.filter(x => norm(x) !== norm(clean))].slice(0, MAX);
}

export function rememberPlayer(name: string) {
  setRecentPlayers(l => { const next = push(l, name); write(KEY_PLAYER, next); return next; });
}
export function rememberGuild(name: string) {
  setRecentGuilds(l => { const next = push(l, name); write(KEY_GUILD, next); return next; });
}
export function forgetPlayer(name: string) {
  setRecentPlayers(l => { const next = l.filter(x => norm(x) !== norm(name)); write(KEY_PLAYER, next); return next; });
}
export function forgetGuild(name: string) {
  setRecentGuilds(l => { const next = l.filter(x => norm(x) !== norm(name)); write(KEY_GUILD, next); return next; });
}
export function clearRecentPlayers() { setRecentPlayers([]); write(KEY_PLAYER, []); }
export function clearRecentGuilds() { setRecentGuilds([]); write(KEY_GUILD, []); }