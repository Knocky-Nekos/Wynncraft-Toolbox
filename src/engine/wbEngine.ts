// src/engine/wbEngine.ts
// The real Wynnbuilder engine, running invisibly.
import { createSignal } from 'solid-js';
import { createStore } from 'solid-js/store';
import { BitVector, extractHash } from './wynnbuilderEncoding';

export type EngineStatus = 'loading' | 'ready' | 'error';
export type EngineHealth = 'idle' | 'busy' | 'recovering' | 'error';

export const [engineStatus, setEngineStatus] = createSignal<EngineStatus>('loading');
export const [engineError, setEngineError] = createSignal<string | null>(null);
export const [engineNotice, setEngineNotice] = createSignal<string | null>(null);
export const [engineVersion, setEngineVersion] = createSignal('');
export const [engineBusy, setEngineBusy] = createSignal(false);
export const [engineHealth, setEngineHealth] = createSignal<EngineHealth>('idle');
export const [engineDiag, setEngineDiag] = createSignal({ drives: 0, resets: 0, nodes: 0, lastMs: 0 });

export interface SliderInfo { id: string; label: string; min: number; max: number; step: number; value: number; }
export const [sliders, setSliders] = createSignal<SliderInfo[]>([]);

export interface BoostInfo { key: string; label: string; on: boolean; group: 'boost' | 'toggle'; }
export const [boosts, setBoosts] = createSignal<BoostInfo[]>([]);

export interface TreeInfo { ap: number; cap: number; arch: Record<string, number>; active: number[]; }
export const [treeInfo, setTreeInfo] = createSignal<TreeInfo>({ ap: 0, cap: 0, arch: {}, active: [] });

export type SpellKind = 'damage' | 'dps' | 'heal' | 'utility';
export interface SpellResult { name: string; label: string; cost: number; normal: number; crit: number; kind: SpellKind; }

export interface Snapshot {
  ok: boolean; note: string | null;
  stats: Record<string, number>;
  hp: number; ehp: number; ehpNoAgi: number; hpr: number; ehpr: number;
  ls: number; ms: number; mr: number; poison: number; thorns: number; expd: number; ref: number;
  defPct: number; agiPct: number;
  elements: { e: number; t: number; w: number; f: number; a: number };
  reqs: { str: number; dex: number; int: number; def: number; agi: number };
  spBase: number[]; spTotals: number[]; spBonus: number[]; spFinal: number[];
  maxMana: number; totalMana: number; manaPerHit: number;
  melee: { name: string; normal: number; crit: number; perAttack: number; total: number; atkSpd: string } | null;
  spells: SpellResult[];
  majorIds: string[]; sets: Record<string, number>; hash: string; weaponName: string;
}

const Z5 = [0, 0, 0, 0, 0];
const EMPTY: Snapshot = {
  ok: false, note: null, stats: {},
  hp: 0, ehp: 0, ehpNoAgi: 0, hpr: 0, ehpr: 0,
  ls: 0, ms: 0, mr: 0, poison: 0, thorns: 0, expd: 0, ref: 0,
  defPct: 0, agiPct: 0, elements: { e: 0, t: 0, w: 0, f: 0, a: 0 },
  reqs: { str: 0, dex: 0, int: 0, def: 0, agi: 0 },
  spBase: [...Z5], spTotals: [...Z5], spBonus: [...Z5], spFinal: [...Z5],
  maxMana: 0, totalMana: 0, manaPerHit: 0,
  melee: null, spells: [], majorIds: [], sets: {}, hash: '', weaponName: ''
};
export const [snapshot, setSnapshot] = createStore<Snapshot>({ ...EMPTY });

export interface EngineInput {
  equipment: (string | null)[];
  powders: string[];
  tomes: (string | null)[];
  level: number;
  aspects: ([string, number] | null)[];
  treeIds: number[];
  finalSp: number[] | null;
  weaponClass: string;
}

export const emptyInput = (): EngineInput => ({
  equipment: new Array(9).fill(null),
  powders: ['', '', '', '', ''],
  tomes: new Array(14).fill(null),
  level: 121,
  aspects: [null, null, null, null, null],
  treeIds: [],
  finalSp: null,
  weaponClass: ''
});

const WB_EQ = ['helmet-choice', 'chestplate-choice', 'leggings-choice', 'boots-choice', 'ring1-choice', 'ring2-choice', 'bracelet-choice', 'necklace-choice', 'weapon-choice'];
const WB_POW = ['helmet-powder', 'chestplate-powder', 'leggings-powder', 'boots-powder', 'weapon-powder'];
export const WB_TOMES = ['weaponTome1-choice', 'weaponTome2-choice', 'armorTome1-choice', 'armorTome2-choice', 'armorTome3-choice', 'armorTome4-choice', 'guildTome1-choice', 'lootrunTome1-choice', 'gatherXpTome1-choice', 'gatherXpTome2-choice', 'dungeonXpTome1-choice', 'dungeonXpTome2-choice', 'mobXpTome1-choice', 'mobXpTome2-choice'];
const WB_SP = ['str-skp', 'dex-skp', 'int-skp', 'def-skp', 'agi-skp'];

const BASE = './wb/builder/index.html';
const SUSPEND_TTL = 15000;
const WATCHDOG_MS = 60000;
const IMPORT_HARD_TIMEOUT = 26000;
const MIGRATE_HARD_TIMEOUT = 46000;

let frame: HTMLIFrameElement | null = null;
let initPromise: Promise<boolean> | null = null;
let ready = false;
let loadSeq = 0;
let importSeq = 0;
let lastClass = '';
let lastInput: EngineInput = emptyInput();
let forceReset = false;
let running = false;
let runToken = 0;
let pending: EngineInput | null = null;
let flushTimer: any = null;
let refreshTimer: any = null;
let watchdog: any = null;
let gen = 0;
let diag = { drives: 0, resets: 0, nodes: 0, lastMs: 0 };

let latestVersionNum: number | null = null;
let versionNames: string[] = [];

// CALIBRATION: which 6-bit field of the hash carries the version, discovered
// from a hash the engine itself produced. null = not calibrated = never block.
let versionOffset: number | null = null;
let referenceVersion: number | null = null;

const listeners = new Set<() => void>();
let suspendToken: symbol | null = null;
let suspendSince = 0;

const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));
const win = () => frame?.contentWindow as any;
const doc = () => frame?.contentDocument as Document | undefined;

function ev(code: string): any { try { return win()?.eval(code); } catch { return undefined; } }
function evIn(fr: HTMLIFrameElement | null, code: string): any {
  try { return (fr?.contentWindow as any)?.eval(code); } catch { return undefined; }
}
function bump(patch: Partial<typeof diag>) { diag = { ...diag, ...patch }; setEngineDiag(diag); }
function notify() { listeners.forEach(fn => { try { fn(); } catch {} }); }
export function subscribeEngine(fn: () => void) { listeners.add(fn); return () => listeners.delete(fn); }

function isSuspended(): boolean {
  if (suspendToken === null) return false;
  if (Date.now() - suspendSince > SUSPEND_TTL) { suspendToken = null; return false; }
  return true;
}

export function suspendDrive(): () => void {
  const token = Symbol('wb-drive');
  suspendToken = token;
  suspendSince = Date.now();
  let released = false;
  return () => {
    if (released) return;
    released = true;
    if (suspendToken === token) suspendToken = null;
    clearTimeout(flushTimer);
    flushTimer = setTimeout(flush, 0);
  };
}

export function resumeDrive() {
  suspendToken = null;
  clearTimeout(flushTimer);
  flushTimer = setTimeout(flush, 0);
}

export function forceFreshFrame() { forceReset = true; lastClass = ''; }

const FORCE_LIVE = `(() => { try { graph_live_update = true; return true; } catch (e) { return false; } })()`;
function forceLive() { ev(FORCE_LIVE); }

// Belt-and-braces on top of the document-start patch in preload.js.
// window.open is deliberately NOT killed: real links go to the default browser.
function neutralizeIn(fr: HTMLIFrameElement | null, acceptUpdate = false) {
  const w = fr?.contentWindow as any;
  if (!w) return;
  try { w.confirm = () => acceptUpdate; } catch {}
  try { w.alert = () => {}; } catch {}
  try { w.prompt = () => null; } catch {}
  if (!acceptUpdate) { try { if (typeof w.hardReload === 'function') w.hardReload = () => {}; } catch {} }
  try {
    w.eval('try { window.confirm = function(){ return ' + (acceptUpdate ? 'true' : 'false') + '; };' +
      ' window.alert = function(){}; window.prompt = function(){ return null; };' +
      (acceptUpdate ? '' : ' hardReload = function(){};') + ' } catch(e){}');
  } catch {}
}

function neutralizeDialogs() { neutralizeIn(frame, false); }

function type(id: string, value: string) {
  const el = doc()?.getElementById(id) as HTMLInputElement | null;
  if (!el) return;
  const v = value == null ? '' : String(value);
  if (el.value === v) return;
  el.value = v;
  el.dispatchEvent(new Event('change', { bubbles: true }));
}

function nextLoadEvent(fr: HTMLIFrameElement, ms: number): Promise<boolean> {
  return new Promise(resolve => {
    let done = false;
    const finish = (ok: boolean) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      fr.removeEventListener('load', onLoad);
      resolve(ok);
    };
    const onLoad = () => finish(true);
    const timer = setTimeout(() => finish(false), ms);
    fr.addEventListener('load', onLoad);
  });
}

const READ = `(() => { try {
const G = (n) => { try { return eval(n); } catch (e) { return undefined; } };
const out = { ok:false, note:null, stats:{}, def:null, sp:null, spFinal:null, reqs:null,
melee:null, spells:[], majorIds:[], sets:{}, hash:'', weaponName:'',
maxMana:0, totalMana:0, manaPerHit:0 };
try { out.hash = String(location.hash || '').replace(/^#/,''); } catch(e){}
const build = G('player_build') || (G('build_node') && G('build_node').value);
if (!build) { out.note = 'No build'; return out; }
const sn = G('stat_agg_node');
let stats = sn && sn.value;
if (!stats) {
const m = new Map(build.statMap);
const cdm = G('classDefenseMultipliers');
m.set('classDef', (cdm && cdm.get(build.weapon.statMap.get('type'))) || 1.0);
if (!m.has('agiDef')) m.set('agiDef', 90);
const z = ['hpBonus','hprRaw','hprPct','str','dex','int','def','agi','ls','ms','mr','poison','thorns',
'expd','ref','rDefPct','eDef','tDef','wDef','fDef','aDef','eDefPct','tDefPct','wDefPct','fDefPct',
'aDefPct','atkTier','healPct','critDamPct','sdPct','mdPct','damPct','sdRaw','mdRaw','damRaw',
'rSdRaw','rMdRaw','rDamRaw','rSdPct','rMdPct','rDamPct','spPct1','spPct2','spPct3','spPct4',
'spRaw1','spRaw2','spRaw3','spRaw4','maxMana'];
for (const k of z) if (!m.has(k)) m.set(k, 0);
for (const e of ['n','e','t','w','f','a'])
for (const s of ['DamPct','DamRaw','DamAddMin','DamAddMax','MdPct','MdRaw','SdPct','SdRaw'])
if (!m.has(e+s)) m.set(e+s, 0);
for (const k of ['damMult','defMult','healMult','poisonMult','manaMult'])
if (!(m.get(k) instanceof Map)) m.set(k, new Map());
if (!(m.get('activeMajorIDs') instanceof Set)) m.set('activeMajorIDs', new Set());
stats = m;
}
out.weaponName = String(build.weapon.statMap.get('displayName') || '');
for (const [k,v] of stats.entries()) if (typeof v === 'number' && isFinite(v)) out.stats[k] = v;
try {
const d = G('getDefenseStats')(stats);
out.def = { hp:d[0], ehp:d[1][0], ehpNoAgi:d[1][1], hpr:d[2], ehpr:d[3][0], defPct:d[4][0], agiPct:d[4][1], el:d[5] };
} catch(e){}

// ---- SKILL POINTS -------------------------------------------------------
// base_skillpoints / total_skillpoints are the authoritative arrays. Some
// builds never publish str/dex/... into the aggregated stat map, which used
// to leave the UI showing 0 0 0 0 0. Fall back through every source.
const baseArr = Array.isArray(build.base_skillpoints) ? build.base_skillpoints.slice(0,5) : [0,0,0,0,0];
const totArr  = Array.isArray(build.total_skillpoints) ? build.total_skillpoints.slice(0,5) : baseArr.slice();
while (baseArr.length < 5) baseArr.push(0);
while (totArr.length < 5) totArr.push(0);
const bonusArr = totArr.map((t,i) => (Number(t)||0) - (Number(baseArr[i])||0));
out.sp = { base: baseArr.map(Number), totals: totArr.map(Number), bonus: bonusArr };
const RAWK = ['rawStrength','rawDexterity','rawIntelligence','rawDefence','rawAgility'];
const RAWK2 = ['rawStr','rawDex','rawInt','rawDef','rawAgi'];
out.spFinal = ['str','dex','int','def','agi'].map((k,i) => {
const s = Number(stats.get(k));
if (isFinite(s) && s !== 0) return s;
const t = Number(totArr[i]);
if (isFinite(t) && t !== 0) return t;
const raw = Number(stats.get(RAWK[i]));
const raw2 = Number(stats.get(RAWK2[i]));
const itemBonus = (isFinite(raw) && raw !== 0) ? raw : ((isFinite(raw2) && raw2 !== 0) ? raw2 : bonusArr[i]);
const b = Number(baseArr[i]) || 0;
const sum = b + (Number(itemBonus) || 0);
if (isFinite(sum) && sum !== 0) return sum;
return isFinite(b) ? b : 0;
});

const rq = { str:0,dex:0,int:0,def:0,agi:0 };
const rk = ['strReq','dexReq','intReq','defReq','agiReq'], sk=['str','dex','int','def','agi'];
for (const it of build.items) rk.forEach((r,i)=>{ rq[sk[i]] = Math.max(rq[sk[i]], it.statMap.get(r)||0); });
out.reqs = rq;
out.sets = Object.fromEntries(build.activeSetCounts);
out.majorIds = [...(stats.get('activeMajorIDs') || [])];
out.maxMana = Number(stats.get('maxMana')) || 0;
out.manaPerHit = Math.round(((Number(stats.get('ms'))||0) / 3) * 10) / 10;
out.totalMana = out.maxMana + 110;
const acs = G('atree_collect_spells');
let defs = [];
const raw = acs && acs.value;
if (raw) {
if (typeof raw.values === 'function' && typeof raw.get === 'function') defs = [...raw.values()];
else if (Array.isArray(raw)) defs = raw;
}
if (!defs.length) {
const ds = G('default_spells');
const wt = build.weapon.statMap.get('type');
defs = (ds && ds[wt]) ? ds[wt].slice() : [];
}
const seen = new Set();
defs = defs.filter(s => {
if (!s || typeof s.base_spell !== 'number') return false;
if (seen.has(s.base_spell)) return false;
seen.add(s.base_spell);
return true;
});
defs.sort((a,b) => a.base_spell - b.base_spell);
const live = new Map();
try {
const creator = G('atree_graph_creator');
if (creator && creator.passthrough) {
const brk = creator.passthrough.get_node('build');
for (const n of (brk.children || [])) {
const m = String(n.name||'').match(/^builder-spell(\\d+)-calc$/);
if (m && n.value && n.dirty === 0) live.set(Number(m[1]), n.value);
}
}
} catch(e){}
const calcDirect = (sp) => {
const fn = G('calculateSpellDamage'); if (!fn) return null;
const res = {};
for (const p of (sp.parts||[])) {
if (!p.multipliers) continue;
const us = ('use_str' in p) ? p.use_str : true;
const usp = ('scaling' in p) ? p.scaling==='spell' : (('scaling' in sp)? sp.scaling==='spell' : true);
const uas = ('use_atkspd' in p) ? p.use_atkspd : (('use_atkspd' in sp)? sp.use_atkspd : true);
const r = fn(stats, build.weapon.statMap, p.multipliers, usp, !uas, sp.base_spell+'.'+p.name, !us, p.ignored_mults||[]);
res[p.name] = { type:'damage', normal_total:r[0], crit_total:r[1] };
}
for (let k=0;k<5;k++) for (const p of (sp.parts||[])) {
if (!p.hits) continue;
const a = { type:'damage', normal_total:[0,0], crit_total:[0,0] };
for (const [s,h] of Object.entries(p.hits)) {
const q = res[s]; if (!q) continue;
let n = Number(h); if (!isFinite(n)) n = 0;
a.normal_total[0]+=q.normal_total[0]*n; a.normal_total[1]+=q.normal_total[1]*n;
a.crit_total[0]+=q.crit_total[0]*n; a.crit_total[1]+=q.crit_total[1]*n;
}
res[p.name]=a;
}
for (const p of (sp.parts||[])) {
if (p.power !== undefined && !res[p.name]) {
let heal = 1;
const hm = stats.get('healMult');
if (hm && typeof hm.values === 'function') for (const v of hm.values()) heal *= (1 + v/100);
heal *= (1 + (Number(stats.get('healPct'))||0)/100);
res[p.name] = { type:'heal', heal_amount: p.power * (out.def ? out.def.hp : 0) * heal };
}
}
return (sp.parts||[]).map(p => Object.assign({ name:p.name, display:p.display!==false },
res[p.name] || { type:'damage', normal_total:[0,0], crit_total:[0,0] }));
};
const intPct = G('skillPointsToPercentage')(Number(out.spFinal[2])||0) * G('skillpoint_final_mult')[2];
const speeds = G('attackSpeeds')||[], mults = G('baseDamageMultiplier')||[];
for (const sp of defs) {
let parts = live.get(sp.base_spell) || null;
if (!parts) { try { parts = calcDirect(sp); } catch(e) { parts = null; } }
parts = parts || [];
const d = parts.find(p=>p.name===sp.display) || parts.find(p=>p.display!==false) || parts[0] || null;
if (sp.base_spell === 0) {
if (!d || d.type !== 'damage') continue;
const n=(d.normal_total[0]+d.normal_total[1])/2, c=(d.crit_total[0]+d.crit_total[1])/2;
const crit = G('skillPointsToPercentage')(Number(out.spFinal[1])||0);
const per=(1-crit)*n+crit*c;
const idx=speeds.indexOf(build.weapon.statMap.get('atkSpd'));
const adj=Math.max(0,Math.min(6, idx+(Number(stats.get('atkTier'))||0)));
let dps; try { dps=G('calculateMeleeAverageDps')(stats, sp, parts, per, adj); } catch(e){ dps=per*(mults[adj]||1); }
out.melee={ name:sp.name, normal:n, crit:c, perAttack:per, total:dps, atkSpd:speeds[adj]||'NORMAL' };
continue;
}
const i = sp.base_spell - 1;
const base = Number(sp.cost)||0;
const pct = Number(stats.get('spPct'+(i+1)))||0;
const rawc = Number(stats.get('spRaw'+(i+1)))||0;
const cost = base <= 0 ? 0 : Math.max(1, base * (1-intPct) * (1+pct/100) + rawc);
let normal = 0, crit = 0, kind = 'utility';
if (d && d.type === 'damage') {
normal=(d.normal_total[0]+d.normal_total[1])/2;
crit=(d.crit_total[0]+d.crit_total[1])/2;
kind = /bleed|hound|dps/i.test(sp.name||'') ? 'dps' : 'damage';
if (normal === 0 && crit === 0) kind = 'utility';
} else if (d && d.type === 'heal') {
normal=d.heal_amount||0; crit=normal; kind='heal';
}
out.spells.push({ name: sp.name || ('Spell ' + sp.base_spell), label: sp.display || '', cost, normal, crit, kind });
}
out.ok = true;
return out;
} catch (e) { return { ok:false, note: String(e && e.message || e) }; } })()`;

const SLIDER_READ = `(() => {
const out = []; const seen = new Set();
const host = document.getElementById('boost-sliders') || document;
for (const inp of host.querySelectorAll('input[type=range]')) {
const id = String(inp.id || '');
if (!id || seen.has(id) || /_boost_armor/.test(id)) continue;
seen.add(id);
let label = '';
let p = inp.parentElement;
for (let i = 0; i < 4 && p; i++, p = p.parentElement) {
const t = String(p.textContent || '').replace(/\\s+/g, ' ').trim();
if (t && t.length > 2) { label = t; break; }
}
out.push({ id, label: (label || id).slice(0, 70),
min: Number(inp.min) || 0, max: Number(inp.max) || 100,
step: Number(inp.step) || 1, value: Number(inp.value) || 0 });
}
return out;
})()`;

const BOOST_READ = `(() => {
const out = [];
const host = document.getElementById('ability-boosts');
if (host) for (const b of host.querySelectorAll('button')) {
const id = String(b.id || '');
if (!id.endsWith('-boost')) continue;
out.push({ key: 'b:' + id, label: String(b.textContent||'').replace(/\\s+/g,' ').trim(),
on: b.classList.contains('toggleOn'), group: 'boost' });
}
const tp = document.getElementById('boost-toggles');
if (tp) { const kids = Array.from(tp.children);
for (let i = 0; i < kids.length; i++) {
if (kids[i].tagName !== 'BUTTON') continue;
out.push({ key: 't:' + i, label: String(kids[i].textContent||'').replace(/\\s+/g,' ').trim(),
on: kids[i].classList.contains('toggleOn'), group: 'toggle' });
}
}
return out;
})()`;

const TREE_INFO = `(() => {
const out = { ap: 0, cap: 0, arch: {}, active: [] };
try {
const c = document.getElementById('active_AP_cost');
const m = document.getElementById('active_AP_cap');
out.ap = c ? (parseInt(c.textContent) || 0) : 0;
out.cap = m ? (parseInt(m.textContent) || 0) : 0;
const st = (typeof atree_state_node !== 'undefined') && atree_state_node.value;
if (st) for (const [id, nw] of st.entries()) {
if (!nw || !nw.active) continue;
out.active.push(id);
const a = nw.ability && nw.ability.archetype;
if (a) out.arch[a] = (out.arch[a] || 0) + 1;
}
} catch (e) {}
return out;
})()`;

const STATE_READ = `(() => {
const G = (n) => { try { return eval(n); } catch (e) { return undefined; } };
const val = (id) => { const el = document.getElementById(id); return el ? String(el.value || '') : ''; };
const EQ = ${JSON.stringify(WB_EQ)};
const POW = ${JSON.stringify(WB_POW)};
const TOMES = ${JSON.stringify(WB_TOMES)};
const SP = ${JSON.stringify(WB_SP)};
let wt = '';
try {
const b = G('build_node') && G('build_node').value;
if (b && b.weapon && b.weapon.statMap) wt = String(b.weapon.statMap.get('type') || '');
} catch (e) {}
if (!wt) { try { const t = G('itemMap') && G('itemMap').get(val('weapon-choice')); if (t) wt = String(t.type || ''); } catch (e) {} }
const ids = [];
try {
const st = G('atree_state_node') && G('atree_state_node').value;
if (st) for (const [k, v] of st.entries()) if (v && v.active) ids.push(k);
} catch (e) {}
return {
equipment: EQ.map(val),
powders: POW.map(val),
tomes: TOMES.map(val),
level: Number(val('level-choice')) || 121,
aspects: [0,1,2,3,4].map(i => [val('aspect'+(i+1)+'-choice'), Number(val('aspect'+(i+1)+'-tier-choice')) || 0]),
sp: SP.map(id => Number(val(id)) || 0),
atreeIds: ids,
weaponType: (wt || '').toLowerCase()
};
})()`;

function ingest(raw: any) {
  if (!raw || !raw.ok) return false;
  const d = raw.def || {}, el = d.el || [0, 0, 0, 0, 0];
  const f = (n: any) => Math.floor(Number(n) || 0);
  const arr = (a: any) => (Array.isArray(a) ? a.map((v: any) => Number(v) || 0) : [...Z5]);
  const base = arr(raw.sp?.base);
  const totals = arr(raw.sp?.totals);
  const bonus = arr(raw.sp?.bonus);
  // Never let a partially-populated read wipe numbers we already know.
  const final = arr(raw.spFinal).map((v: number, i: number) =>
    v !== 0 ? v : (totals[i] !== 0 ? totals[i] : base[i] + bonus[i])
  );
  setSnapshot({
    ok: true, note: raw.note || null, stats: raw.stats || {},
    hp: f(d.hp), ehp: f(d.ehp), ehpNoAgi: f(d.ehpNoAgi), hpr: f(d.hpr), ehpr: f(d.ehpr),
    ls: raw.stats.ls || 0, ms: raw.stats.ms || 0, mr: raw.stats.mr || 0,
    poison: raw.stats.poison || 0, thorns: raw.stats.thorns || 0,
    expd: raw.stats.expd || 0, ref: raw.stats.ref || 0,
    defPct: d.defPct || 0, agiPct: d.agiPct || 0,
    elements: { e: el[0] || 0, t: el[1] || 0, w: el[2] || 0, f: el[3] || 0, a: el[4] || 0 },
    reqs: raw.reqs || EMPTY.reqs,
    spBase: base, spTotals: totals, spBonus: bonus, spFinal: final,
    maxMana: f(raw.maxMana), totalMana: f(raw.totalMana), manaPerHit: Number(raw.manaPerHit) || 0,
    melee: raw.melee ? {
      name: raw.melee.name, normal: f(raw.melee.normal), crit: f(raw.melee.crit),
      perAttack: f(raw.melee.perAttack), total: f(raw.melee.total), atkSpd: raw.melee.atkSpd
    } : null,
    spells: (raw.spells || []).map((s: any) => ({
      name: s.name, label: s.label || '',
      cost: Math.round((Number(s.cost) || 0) * 100) / 100,
      normal: f(s.normal), crit: f(s.crit),
      kind: (s.kind === 'dps' || s.kind === 'heal' || s.kind === 'utility') ? s.kind : 'damage'
    })),
    majorIds: raw.majorIds || [], sets: raw.sets || {}, hash: raw.hash || '',
    weaponName: raw.weaponName || ''
  });
  return true;
}

// ---------------------------------------------------------------------------
// VERSION CALIBRATION
// ---------------------------------------------------------------------------
function fieldAt(hash: string, offset: number): number | null {
  try {
    if (!hash || !/^[0-9A-Za-z+-]+$/.test(hash)) return null;
    return new BitVector(hash).slice(offset, offset + 6);
  } catch { return null; }
}

function calibrateVersionOffset() {
  if (versionOffset !== null || latestVersionNum === null) return;
  const h = currentHash();
  if (!h) return;
  for (const off of [1, 0]) {
    if (fieldAt(h, off) === latestVersionNum) {
      versionOffset = off;
      referenceVersion = latestVersionNum;
      return;
    }
  }
}

export function versionCheckReady(): boolean { return versionOffset !== null && referenceVersion !== null; }

export function versionLabel(n: number | null): string {
  if (n === null) return 'unknown';
  return versionNames[n] || ('v' + n);
}

function linkVersionOf(hash: string): number | null {
  if (versionOffset === null) return null;
  return fieldAt(hash, versionOffset);
}

export interface OutdatedInfo {
  hash: string;
  fromVersion: number;
  toVersion: number;
  fromName: string;
  toName: string;
}

function refreshPanels() {
  setSliders((ev(SLIDER_READ) as SliderInfo[]) || []);
  setBoosts((ev(BOOST_READ) as BoostInfo[]) || []);
  const info = ev(TREE_INFO);
  if (info) setTreeInfo({ ap: info.ap || 0, cap: info.cap || 0, arch: info.arch || {}, active: info.active || [] });
  calibrateVersionOffset();
}

export function getTreeIds(): number[] {
  return (ev(`(() => { try {
const st = (typeof atree_state_node!=='undefined') && atree_state_node.value;
if (!st) return []; const a=[]; for (const [k,v] of st.entries()) if (v.active) a.push(k); return a;
} catch(e){ return []; } })()`) as number[]) || [];
}

function writeTree(ids: number[]) {
  ev(`(() => { try {
const G=(n)=>{try{return eval(n)}catch(e){return undefined}};
const st=G('atree_state_node')&&G('atree_state_node').value;
const set=G('atree_set_state');
if(st&&set){
const want=new Set(${JSON.stringify(ids || [])});
let changed=false;
for(const n of st.values()){
const on = want.has(n.ability.id);
if(!!n.active !== on){ set(n, on); changed=true; }
}
if(changed) G('atree_state_node').mark_dirty().update();
}
} catch(e){} })()`);
  forceLive();
}

function clickBoostKey(key: string) {
  const d = doc();
  if (!d) return;
  if (key.startsWith('b:')) {
    const el = d.getElementById(key.slice(2));
    if (el) (el as HTMLElement).click();
  } else if (key.startsWith('t:')) {
    const el = d.getElementById('boost-toggles')?.children[Number(key.slice(2))] as HTMLElement | undefined;
    if (el) el.click();
  }
  forceLive();
}

export function toggleBoost(key: string) {
  if (!ready || isSuspended()) return;
  clickBoostKey(key);
  scheduleRefresh();
}

export function setSlider(id: string, value: number) {
  if (isSuspended()) return;
  const el = doc()?.getElementById(id) as HTMLInputElement | null;
  if (!el) return;
  el.value = String(value);
  el.dispatchEvent(new Event('input', { bubbles: true }));
  el.dispatchEvent(new Event('change', { bubbles: true }));
  forceLive();
  setSliders(s => s.map(x => x.id === id ? { ...x, value } : x));
  scheduleRefresh();
}

async function refreshFromEngine() {
  if (running || isSuspended() || !ready) return;
  forceLive();
  await sleep(160);
  forceLive();
  await sleep(110);
  if (ingest(ev(READ))) { refreshPanels(); notify(); }
}

function scheduleRefresh() {
  if (running || isSuspended()) return;
  clearTimeout(refreshTimer);
  refreshTimer = setTimeout(() => { refreshFromEngine(); }, 190);
}

function attachInteraction() {
  const d = doc();
  if (!d) return;
  try {
    d.addEventListener('change', () => scheduleRefresh(), true);
    d.addEventListener('input', () => scheduleRefresh(), true);
  } catch {}
}

function placeTomes(names: (string | null)[]) {
  const target = new Array(WB_TOMES.length).fill('');
  const used = new Set<number>();
  for (const nm of names.filter(Boolean) as string[]) {
    let cat: string | null = null;
    try { cat = ev(`(() => { const t = (typeof tomeMap!=='undefined') && tomeMap.get(${JSON.stringify(nm)}); return t ? (t.type||null) : null; })()`) || null; } catch {}
    let idx = -1;
    if (cat) {
      for (let i = 0; i < WB_TOMES.length; i++) {
        if (WB_TOMES[i].replace(/[0-9]+-choice$/, '') === String(cat).replace(/[0-9]+$/, '') && !used.has(i)) { idx = i; break; }
      }
    }
    if (idx < 0) { for (let i = 0; i < WB_TOMES.length; i++) if (!used.has(i)) { idx = i; break; } }
    if (idx >= 0) { used.add(idx); target[idx] = nm; }
  }
  WB_TOMES.forEach((id, i) => type(id, target[i]));
}

function typeEverything(input: EngineInput) {
  forceLive();
  input.equipment.forEach((n, i) => type(WB_EQ[i], n || ''));
  input.powders.forEach((p, i) => type(WB_POW[i], p || ''));
  placeTomes(input.tomes);
  type('level-choice', String(input.level || 121));
  for (let i = 0; i < 5; i++) {
    const a = input.aspects[i];
    type(`aspect${i + 1}-choice`, a ? a[0] : '');
    type(`aspect${i + 1}-tier-choice`, a ? String(a[1]) : '');
  }
  forceLive();
}

async function waitReady(ms: number): Promise<boolean> {
  const t0 = Date.now();
  while (Date.now() - t0 < ms) {
    await sleep(100);
    const w = win();
    if (!w) continue;
    let href = '';
    try { href = String(w.location?.href || ''); } catch {}
    if (!href || href === 'about:blank') continue;
    try { if (w.document?.getElementById('root')) { setEngineStatus('error'); setEngineError('Engine frame loaded the app itself.'); return false; } } catch {}
    neutralizeDialogs();
    const live = ev(`typeof graph_live_update !== 'undefined' && graph_live_update === true`);
    const graphThere = ev(`typeof build_node !== 'undefined' && typeof stat_agg_node !== 'undefined'`);
    if (live === true || (graphThere === true && Date.now() - t0 > 2200)) {
      ready = true;
      forceLive();
      try {
        const vn = ev(`(typeof WYNN_VERSION_LATEST !== 'undefined') ? Number(WYNN_VERSION_LATEST) : -1`);
        if (typeof vn === 'number' && isFinite(vn) && vn >= 0) latestVersionNum = vn;
        const names = ev(`(typeof wynn_version_names !== 'undefined') ? wynn_version_names.slice() : []`);
        if (Array.isArray(names) && names.length) versionNames = names.map((x: any) => String(x));
      } catch {}
      setEngineVersion(ev(`(typeof wynn_version_names!=='undefined') ? wynn_version_names[WYNN_VERSION_LATEST] : ''`) || '');
      setEngineStatus('ready');
      return true;
    }
  }
  return false;
}

// ---------------------------------------------------------------------------
// FRAME LIFECYCLE
// ---------------------------------------------------------------------------
function destroyLiveFrame(cancelInFlight: boolean) {
  clearTimeout(watchdog);
  clearTimeout(refreshTimer);
  ready = false;
  lastClass = '';
  forceReset = false;
  initPromise = null;
  if (frame) { try { frame.remove(); } catch {} frame = null; }
  if (cancelInFlight) {
    gen++;
    runToken++;
    running = false;
    pending = null;
    clearTimeout(flushTimer);
  }
}

async function createLiveFrame(): Promise<boolean> {
  if (frame) { try { frame.remove(); } catch {} frame = null; }
  const f = document.createElement('iframe');
  f.setAttribute('aria-hidden', 'true');
  f.title = 'Wynnbuilder engine';
  f.style.cssText = 'position:fixed;left:-99999px;top:0;width:1400px;height:1400px;border:0;visibility:hidden;pointer-events:none;';
  loadSeq++;
  const loaded = nextLoadEvent(f, 20000);
  f.src = `${BASE}?r=${loadSeq}`;
  document.body.appendChild(f);
  frame = f;
  await loaded;
  neutralizeDialogs();
  const ok = await waitReady(20000);
  if (ok) { attachInteraction(); neutralizeDialogs(); forceLive(); refreshPanels(); }
  return ok;
}

async function reloadFrame(_hash: string): Promise<boolean> {
  destroyLiveFrame(false);
  const ok = await createLiveFrame();
  bump({ resets: diag.resets + 1 });
  return ok;
}

async function readUntilValid(input: EngineInput, ms: number): Promise<any | null> {
  const want = input.equipment[8] || '';
  const craftedWant = /^C[RI]-/.test(want);
  const t0 = Date.now();
  let best: any = null;
  while (Date.now() - t0 < ms) {
    await sleep(50);
    forceLive();
    const raw = ev(READ);
    if (raw && raw.ok) {
      best = raw;
      if (!want || craftedWant || !raw.weaponName || raw.weaponName === want) return raw;
    }
  }
  return best;
}

async function driveOnce(input: EngineInput): Promise<boolean> {
  typeEverything(input);
  const raw = await readUntilValid(input, 4000);
  if (!raw) return false;
  writeTree(input.treeIds || []);
  await sleep(170);
  forceLive();
  await sleep(150);
  if (input.finalSp) {
    input.finalSp.forEach((v, i) => type(WB_SP[i], String(Math.round(v))));
    forceLive();
    await sleep(250);
    forceLive();
    await sleep(130);
  }
  const after = ev(READ);
  ingest(after && after.ok ? after : raw);
  refreshPanels();
  notify();
  return true;
}

function armWatchdog(myGen: number) {
  clearTimeout(watchdog);
  watchdog = setTimeout(() => {
    if (myGen !== gen) return;
    gen++;
    runToken++;
    running = false;
    setEngineBusy(false);
    setEngineHealth('error');
    setEngineNotice(null);
    setEngineError('This build stalled the calculator - it stopped returning numbers.');
  }, WATCHDOG_MS);
}

async function performDrive(input: EngineInput) {
  const myGen = ++gen;
  const t0 = performance.now();
  armWatchdog(myGen);
  setEngineBusy(true);
  try {
    if (!ready) {
      const ok = await initEngine();
      if (!ok) {
        if (myGen !== gen) return;
        setEngineHealth('error');
        setEngineError('Calculator unavailable. Open Settings & Data → Update Databases, then restart.');
        return;
      }
    }
    if (myGen !== gen) return;

    const hasGear = input.equipment.some(Boolean) || input.tomes.some(Boolean);
    if (!hasGear) {
      typeEverything(input);
      writeTree([]);
      try { win().history.replaceState(null, '', win().location.pathname + win().location.search); } catch {}
      await sleep(280);
      if (myGen !== gen) return;
      setSnapshot({ ...EMPTY });
      setSliders([]); setBoosts([]);
      setTreeInfo({ ap: 0, cap: 0, arch: {}, active: [] });
      lastClass = '';
      setEngineError(null); setEngineNotice(null); setEngineHealth('idle');
      notify();
      return;
    }

    const wanted = String(input.weaponClass || '').toLowerCase();
    const classChanged = !!lastClass && !!wanted && lastClass !== wanted;

    if (forceReset || classChanged) {
      forceReset = false;
      setEngineHealth('recovering');
      setEngineNotice(classChanged
        ? 'Weapon class changed - building a fresh calculator for the new ability tree.'
        : 'Building a clean calculator for this build.');
      const ok = await reloadFrame('');
      if (myGen !== gen) return;
      if (!ok) {
        setEngineHealth('error');
        setEngineNotice(null);
        setEngineError('Could not restart the calculator.');
        return;
      }
      armWatchdog(myGen);
    } else {
      setEngineHealth('busy');
    }

    let ok = await driveOnce(input);
    if (myGen !== gen) return;
    if (!ok) {
      setEngineHealth('recovering');
      setEngineNotice('Rebuilding the calculator and re-applying your build.');
      const rebuilt = await reloadFrame('');
      if (myGen !== gen) return;
      if (rebuilt) { armWatchdog(myGen); ok = await driveOnce(input); }
    }
    if (myGen !== gen) return;
    if (!ok) {
      setEngineHealth('error');
      setEngineNotice(null);
      setEngineError('This build stalled the calculator - it stopped returning numbers even in a fresh engine.');
      return;
    }
    lastClass = wanted || lastClass;
    setEngineError(null);
    setEngineNotice(null);
    setEngineHealth('idle');
    bump({ drives: diag.drives + 1, lastMs: Math.round(performance.now() - t0) });
  } catch (e: any) {
    if (myGen !== gen) return;
    setEngineHealth('error');
    setEngineNotice(null);
    setEngineError('Calculator error: ' + (e?.message || String(e)));
  } finally {
    if (myGen === gen) { clearTimeout(watchdog); setEngineBusy(false); }
  }
}

function flush() {
  if (running) { flushTimer = setTimeout(flush, 60); return; }
  if (isSuspended()) { flushTimer = setTimeout(flush, 120); return; }
  const input = pending;
  if (!input) return;
  pending = null;
  running = true;
  const token = ++runToken;
  performDrive(input).finally(() => {
    if (token !== runToken) return;
    running = false;
    if (pending) flushTimer = setTimeout(flush, 0);
  });
}

export function requestInput(input: EngineInput) {
  lastInput = input;
  pending = input;
  clearTimeout(flushTimer);
  flushTimer = setTimeout(flush, 110);
}

export function applyInput(input: EngineInput): Promise<void> {
  requestInput(input);
  return Promise.resolve();
}

export function setTree(ids: number[]) {
  lastInput = { ...lastInput, treeIds: [...ids] };
  pending = lastInput;
  clearTimeout(flushTimer);
  flushTimer = setTimeout(flush, 60);
}

export function clearTree() { setTree([]); }

/** Rebuild the frame, then re-apply the SAME build. */
export function recoverEngine() {
  suspendToken = null;
  destroyLiveFrame(true);
  setEngineStatus('loading');
  setEngineHealth('recovering');
  setEngineBusy(false);
  setEngineError(null);
  setEngineNotice('Building a fresh calculator…');
  pending = lastInput || emptyInput();
  clearTimeout(flushTimer);
  flushTimer = setTimeout(flush, 0);
}

/** Throw the stuck frame away and drive a brand-new one with a DIFFERENT input. */
export function restartWithInput(input: EngineInput, note?: string) {
  suspendToken = null;
  destroyLiveFrame(true);
  setEngineStatus('loading');
  setEngineHealth('recovering');
  setEngineBusy(false);
  setEngineError(null);
  setEngineNotice(note || 'Starting a brand-new calculator…');
  setSnapshot({ ...EMPTY });
  setSliders([]); setBoosts([]);
  setTreeInfo({ ap: 0, cap: 0, arch: {}, active: [] });
  lastInput = input;
  pending = input;
  clearTimeout(flushTimer);
  flushTimer = setTimeout(flush, 0);
}

/**
 * REFRESH. Re-apply an input so the engine publishes numbers again.
 * soft = re-drive the existing frame (fast). hard = brand-new frame.
 */
export function recalculate(input?: EngineInput, hard = false) {
  const next = input || lastInput || emptyInput();
  if (hard) { restartWithInput(next, 'Rebuilding the calculator to refresh your numbers…'); return; }
  suspendToken = null;
  lastInput = next;
  pending = next;
  setEngineError(null);
  clearTimeout(flushTimer);
  flushTimer = setTimeout(flush, 0);
}

export function applyTree(ids: number[]): Promise<void> {
  setTree(ids);
  return Promise.resolve();
}

export function currentHash(): string {
  try { return String(win()?.location?.hash || '').replace(/^#/, ''); } catch { return ''; }
}

export function readUiState(): any {
  return evIn(frame, STATE_READ) || null;
}

// ---------------------------------------------------------------------------
// ISOLATED IMPORT
// ---------------------------------------------------------------------------
export interface ImportedBuild {
  equipment: (string | null)[];
  powders: string[];
  tomes: (string | null)[];
  level: number;
  aspects: [string, number][];
  sp: number[];
  atreeIds: number[];
  weaponType: string;
}

export interface GearOnlyBuild {
  equipment: (string | null)[];
  powders: string[];
  level: number;
  weaponType: string;
  weaponName: string;
}

export type ImportOutcome =
  | { ok: true; build: ImportedBuild; versionNote: string | null }
  | { ok: false; reason: 'invalid' }
  | { ok: false; reason: 'engine-down' }
  | { ok: false; reason: 'outdated'; info: OutdatedInfo }
  | { ok: false; reason: 'unreadable'; info: OutdatedInfo | null };

function stillOnOurBuilder(fr: HTMLIFrameElement): boolean {
  try {
    const href = String((fr.contentWindow as any)?.location?.href || '');
    if (!href || href.startsWith('about:')) return true;
    if (/^https?:/i.test(href) && !/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?\//i.test(href)) return false;
    return href.includes('/wb/builder/');
  } catch { return false; }
}

async function readDisposable(hash: string, acceptMigration: boolean): Promise<any | null> {
  let fr: HTMLIFrameElement | null = null;
  try {
    fr = document.createElement('iframe');
    fr.setAttribute('aria-hidden', 'true');
    fr.title = 'Wynnbuilder link reader';
    fr.style.cssText = 'position:fixed;left:-99999px;top:0;width:1200px;height:1000px;border:0;visibility:hidden;pointer-events:none;';
    importSeq++;
    const loaded = nextLoadEvent(fr, 14000);
    fr.src = `${BASE}?${acceptMigration ? 'gear' : 'imp'}=${importSeq}#${hash}`;
    document.body.appendChild(fr);
    await loaded;
    neutralizeIn(fr, acceptMigration);

    const t0 = Date.now();
    let live = false;
    while (Date.now() - t0 < 13000) {
      await sleep(110);
      neutralizeIn(fr, acceptMigration);
      const w = fr.contentWindow as any;
      if (!w) continue;
      if (!stillOnOurBuilder(fr)) return null;
      let href = '';
      try { href = String(w.location?.href || ''); } catch { return null; }
      if (!href || href === 'about:blank') continue;
      try { if (w.document?.getElementById('root')) return null; } catch {}
      const ok = evIn(fr, `typeof graph_live_update !== 'undefined' && graph_live_update === true`);
      const graph = evIn(fr, `typeof build_node !== 'undefined' && typeof stat_agg_node !== 'undefined'`);
      if (ok === true || (graph === true && Date.now() - t0 > 2200)) { live = true; break; }
    }
    if (!live && !acceptMigration) return null;

    evIn(fr, FORCE_LIVE);

    if (acceptMigration) {
      const t2 = Date.now();
      while (Date.now() - t2 < 16000) {
        if (!stillOnOurBuilder(fr)) return null;
        neutralizeIn(fr, true);
        const st = evIn(fr, STATE_READ);
        if (st && (st.equipment || []).some(Boolean)) {
          await sleep(700);
          evIn(fr, FORCE_LIVE);
          await sleep(300);
          return evIn(fr, STATE_READ) || st;
        }
        evIn(fr, FORCE_LIVE);
        await sleep(150);
      }
      return evIn(fr, STATE_READ);
    }

    const t1 = Date.now();
    while (Date.now() - t1 < 6000) {
      if (!stillOnOurBuilder(fr)) return null;
      const raw = evIn(fr, READ);
      if (raw && raw.ok) break;
      evIn(fr, FORCE_LIVE);
      await sleep(110);
    }
    evIn(fr, FORCE_LIVE);
    await sleep(160);
    return evIn(fr, STATE_READ);
  } catch {
    return null;
  } finally {
    if (fr) { try { fr.remove(); } catch {} }
  }
}

function withTimeout<T>(p: Promise<T>, ms: number): Promise<T | null> {
  return new Promise(resolve => {
    let done = false;
    const finish = (v: T | null) => { if (!done) { done = true; clearTimeout(timer); resolve(v); } };
    const timer = setTimeout(() => finish(null), ms);
    p.then(v => finish(v)).catch(() => finish(null));
  });
}

function mapFull(st: any): ImportedBuild {
  return {
    equipment: (st.equipment || []).map((v: string) => v || null),
    powders: st.powders || [],
    tomes: (st.tomes || []).map((v: string) => v || null),
    level: Number(st.level) || 121,
    aspects: (st.aspects || []).map((a: any) => [a?.[0] || '', Number(a?.[1]) || 0] as [string, number]),
    sp: st.sp || [0, 0, 0, 0, 0],
    atreeIds: st.atreeIds || [],
    weaponType: String(st.weaponType || '').toLowerCase()
  };
}

export async function importBuildLink(raw: string): Promise<ImportOutcome> {
  const clean = extractHash(String(raw || '')).trim().replace(/^#/, '');
  if (!clean || !/^[0-9A-Za-z+-]+$/.test(clean)) return { ok: false, reason: 'invalid' };
  try { if (window.self !== window.top) return { ok: false, reason: 'invalid' }; } catch { return { ok: false, reason: 'invalid' }; }

  if (!ready) {
    const ok = await initEngine();
    if (!ok) return { ok: false, reason: 'engine-down' };
  }
  calibrateVersionOffset();

  const ver = linkVersionOf(clean);
  const info: OutdatedInfo | null = (ver !== null && referenceVersion !== null) ? {
    hash: clean,
    fromVersion: ver,
    toVersion: referenceVersion,
    fromName: versionLabel(ver),
    toName: versionLabel(referenceVersion)
  } : null;

  // FAIL-OPEN: no calibration, no verdict, no blocking.
  if (info && ver !== null && ver < referenceVersion!) {
    return { ok: false, reason: 'outdated', info };
  }

  const st = await withTimeout(readDisposable(clean, false), IMPORT_HARD_TIMEOUT);
  if (!st || !(st.equipment || []).some(Boolean)) {
    return { ok: false, reason: 'unreadable', info };
  }

  const versionNote = info
    ? `Link data ${info.fromName} matches your engine - imported in full.`
    : (versionCheckReady() ? 'Imported in full.' : 'Imported in full (version could not be verified - nothing was reset).');

  return { ok: true, build: mapFull(st), versionNote };
}

export async function importUpdatedLink(raw: string): Promise<{ ok: true; build: ImportedBuild } | { ok: false; error: string }> {
  const clean = extractHash(String(raw || '')).trim().replace(/^#/, '');
  if (!clean || !/^[0-9A-Za-z+-]+$/.test(clean)) return { ok: false, error: 'That does not look like a Wynnbuilder link.' };
  try { if (window.self !== window.top) return { ok: false, error: 'Cannot read links from inside a frame.' }; } catch { return { ok: false, error: 'Cannot read links from inside a frame.' }; }

  const st = await withTimeout(readDisposable(clean, true), MIGRATE_HARD_TIMEOUT);
  if (!st || !(st.equipment || []).some(Boolean)) {
    return { ok: false, error: 'The calculator could not update that link. Nothing was changed - try updating it on the Wynnbuilder site.' };
  }
  return { ok: true, build: mapFull(st) };
}

export async function convertGearOnly(raw: string): Promise<{ ok: true; build: GearOnlyBuild } | { ok: false; error: string }> {
  const clean = extractHash(String(raw || '')).trim().replace(/^#/, '');
  if (!clean || !/^[0-9A-Za-z+-]+$/.test(clean)) return { ok: false, error: 'That does not look like a Wynnbuilder link.' };
  try { if (window.self !== window.top) return { ok: false, error: 'Cannot read links from inside a frame.' }; } catch { return { ok: false, error: 'Cannot read links from inside a frame.' }; }

  const st = await withTimeout(readDisposable(clean, true), MIGRATE_HARD_TIMEOUT);
  const equipment: (string | null)[] = ((st?.equipment || []) as string[]).map(v => v || null);
  if (!equipment.some(Boolean)) {
    return { ok: false, error: 'No gear could be read from that link. Nothing was changed.' };
  }
  return {
    ok: true,
    build: {
      equipment,
      powders: (st?.powders || []) as string[],
      level: Number(st?.level) || 121,
      weaponType: String(st?.weaponType || '').toLowerCase(),
      weaponName: String(equipment[8] || '')
    }
  };
}

export function initEngine(): Promise<boolean> {
  if (initPromise) return initPromise;
  try { if (window.self !== window.top) return Promise.resolve(false); } catch { return Promise.resolve(false); }
  setEngineStatus('loading');
  const p = (async () => {
    const ok = await createLiveFrame();
    if (ok) { setEngineHealth('idle'); setEngineNotice(null); }
    else {
      setEngineStatus('error');
      setEngineError('Calculator did not start. Open Settings & Data → Update Databases, then restart.');
      setEngineHealth('error');
    }
    return ok;
  })();
  initPromise = p;
  p.then(ok => { if (!ok && initPromise === p) initPromise = null; })
   .catch(() => { if (initPromise === p) initPromise = null; });
  return p;
}

if (typeof document !== 'undefined') {
  let nested = true;
  try { nested = window.self !== window.top; } catch {}
  if (!nested) {
    if (document.body) initEngine();
    else document.addEventListener('DOMContentLoaded', () => initEngine());
  }
}