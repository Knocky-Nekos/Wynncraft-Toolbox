// src/engine/resetTimers.ts
// Live countdown targets for everything in Wynncraft that resets on a schedule.
// Eastern Time targets are DST-safe (America/New_York), computed via Intl.
// Verified against wynncraft.wiki.gg: raid daily bonus 12:00 AM ET, gambits
// 1:00 PM ET daily, aspect pool Friday 1:00 PM ET, lootrun chest pool Friday
// 18:00 UTC. Lootrun daily bonus is assumed midnight ET (same as raids).

const WEEKDAY_INDEX: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };

interface ZonedParts {
  year: number; month: number; day: number;
  hour: number; minute: number; second: number; weekday: number;
}

function zonedParts(d: Date, tz: string): ZonedParts {
  const dtf = new Intl.DateTimeFormat('en-US', {
    timeZone: tz, hourCycle: 'h23', weekday: 'short',
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit'
  });
  const o: Record<string, string> = {};
  for (const p of dtf.formatToParts(d)) if (p.type !== 'literal') o[p.type] = p.value;
  return {
    year: Number(o.year), month: Number(o.month), day: Number(o.day),
    hour: Number(o.hour), minute: Number(o.minute), second: Number(o.second),
    weekday: WEEKDAY_INDEX[o.weekday] ?? 0
  };
}

/** Next occurrence of hour:minute in the given timezone (optionally on a weekday, 0=Sun..5=Fri). */
export function nextReset(tz: string, hour: number, minute = 0, weekday?: number): Date {
  const now = Date.now();
  for (let i = 0; i < 9; i++) {
    const probe = new Date(now + i * 86400000);
    const p = zonedParts(probe, tz);
    if (weekday !== undefined && p.weekday !== weekday) continue;
    const wallNow = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
    const offset = probe.getTime() - wallNow;
    let t = Date.UTC(p.year, p.month - 1, p.day, hour, minute, 0) + offset;
    // DST correction: verify which wall-clock time t actually lands on.
    for (let k = 0; k < 3; k++) {
      const q = zonedParts(new Date(t), tz);
      const driftMin = (q.hour * 60 + q.minute) - (hour * 60 + minute);
      const driftDay = Date.UTC(q.year, q.month - 1, q.day) - Date.UTC(p.year, p.month - 1, p.day);
      if (driftMin === 0 && driftDay === 0) break;
      t -= driftMin * 60000 + driftDay;
    }
    if (t > now) return new Date(t);
  }
  return new Date(now);
}

export const RESETS = {
  raidDailyBonus: () => nextReset('America/New_York', 0, 0),
  raidGambits: () => nextReset('America/New_York', 13, 0),
  raidAspects: () => nextReset('America/New_York', 13, 0, 5),
  lootrunPool: () => nextReset('UTC', 18, 0, 5),
  lootrunDaily: () => nextReset('America/New_York', 0, 0),
  wynndle: () => nextReset('UTC', 0, 0)
};

export function formatCountdown(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const d = Math.floor(total / 86400);
  const h = Math.floor((total % 86400) / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return d > 0 ? `${d}d ${pad(h)}h ${pad(m)}m ${pad(s)}s` : `${pad(h)}h ${pad(m)}m ${pad(s)}s`;
}