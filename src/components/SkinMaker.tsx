import { createSignal, createMemo, createEffect, Show, For, onMount, onCleanup, batch } from 'solid-js';
import {
  Pencil, Eraser, PaintBucket, Pipette, Sun, Moon, Download, Upload, Save, Trash2, Edit, X,
  Folder, Search, RotateCcw, Layers, Sparkles, Play, Pause, Shirt, User, Check, AlertTriangle,
  Info, SquareDashed, Scissors, Copy, ClipboardPaste, FlipHorizontal, FlipVertical, Eye, EyeOff,
  Flag, ArrowUp, ArrowDown, Shuffle, Code, Feather, Palette, ZoomIn
} from 'lucide-solid';
import { showToast } from '../store/toastStore';
import { KitStyles, Hero, Panel, Chip, TabPill, EmptyState } from './Kit';

// ---------------------------------------------------------------------------
// TYPES
// ---------------------------------------------------------------------------
type V3 = [number, number, number];
type PartId = 'head' | 'body' | 'rightArm' | 'leftArm' | 'rightLeg' | 'leftLeg';
type LayerId = 'base' | 'overlay';
type ModelId = 'classic' | 'slim';
type ToolId = 'pencil' | 'eraser' | 'fill' | 'picker' | 'lighten' | 'darken' | 'select';
type PoseId = 'idle' | 'walk' | 'wave' | 'statue';
type WingPose = 'stand' | 'sneak' | 'fly' | 'flap';
type CapePose = 'still' | 'walk' | 'sneak' | 'gust';
type SurfaceId = 'skin' | 'gear';
type ViewTab = 'skin' | 'gear' | 'banner' | 'library';
type LibKind = 'all' | 'skin' | 'banner' | 'gear';
type GearView = 'elytra' | 'cape' | 'both';
type GearFocus = 'all' | 'cape' | 'elytra';

interface Spec { x: number; y: number; w: number; h: number; d: number }
type Rect = [number, number, number, number];
type FaceName = 'top' | 'bottom' | 'right' | 'front' | 'left' | 'back';

const FACE_NAMES: FaceName[] = ['top', 'bottom', 'right', 'front', 'left', 'back'];
const SKIN_LETTER: Record<FaceName, string> = { top: 'u', bottom: 'd', right: 'r', front: 'f', left: 'l', back: 'b' };
const CAPE_LETTER: Record<FaceName, string> = { front: 'ART', back: 'in', top: 'top', bottom: 'btm', right: 'e1', left: 'e2' };
const WING_LETTER: Record<FaceName, string> = { back: 'ART', front: 'in', top: 'top', bottom: 'btm', right: 'in', left: 'out' };
const D2R = Math.PI / 180;

const PART_LABEL: Record<PartId, string> = {
  head: 'HEAD', body: 'BODY', rightArm: 'ARM R', leftArm: 'ARM L', rightLeg: 'LEG R', leftLeg: 'LEG L'
};
const PARTS: PartId[] = ['head', 'body', 'rightArm', 'leftArm', 'rightLeg', 'leftLeg'];

// Vanilla UV boxes. BOTH live on the SAME 64x32 sheet and never overlap:
//   cape   -> x 0..21,  y 0..16   (art on FRONT rect 1,1,10,16)
//   elytra -> x 22..45, y 0..21   (art on BACK rect 36,2,10,20)
const CAPE_SPEC: Spec = { x: 0, y: 0, w: 10, h: 16, d: 1 };
const ELYTRA_SPEC: Spec = { x: 22, y: 0, w: 10, h: 20, d: 2 };
const DEFAULT_SKIN = '/skinmaker/default.png';
const DEFAULT_CAPE = '/skinmaker/defaultcape.png';

function skinLayout(model: ModelId): Record<string, Spec> {
  const aw = model === 'slim' ? 3 : 4;
  return {
    head: { x: 0, y: 0, w: 8, h: 8, d: 8 },
    body: { x: 16, y: 16, w: 8, h: 12, d: 4 },
    rightArm: { x: 40, y: 16, w: aw, h: 12, d: 4 },
    leftArm: { x: 32, y: 48, w: aw, h: 12, d: 4 },
    rightLeg: { x: 0, y: 16, w: 4, h: 12, d: 4 },
    leftLeg: { x: 16, y: 48, w: 4, h: 12, d: 4 },
    headO: { x: 32, y: 0, w: 8, h: 8, d: 8 },
    bodyO: { x: 16, y: 32, w: 8, h: 12, d: 4 },
    rightArmO: { x: 40, y: 32, w: aw, h: 12, d: 4 },
    leftArmO: { x: 48, y: 48, w: aw, h: 12, d: 4 },
    rightLegO: { x: 0, y: 32, w: 4, h: 12, d: 4 },
    leftLegO: { x: 0, y: 48, w: 4, h: 12, d: 4 }
  };
}
function faceRects(s: Spec): Record<FaceName, Rect> {
  const { x, y, w, h, d } = s;
  return {
    top: [x + d, y, w, d],
    bottom: [x + d + w, y, w, d],
    right: [x, y + d, d, h],
    front: [x + d, y + d, w, h],
    left: [x + d + w, y + d, d, h],
    back: [x + d + w + d, y + d, w, h]
  };
}
const layerKey = (p: PartId, l: LayerId) => l === 'base' ? p : (p + 'O');
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

// The vanilla elytra silhouette, straight from minecraft-cape-creator's
// clearRect calls, expressed on the BACK art rect (u 0..9, v 0..19).
const wingCut = (u: number, v: number): boolean =>
  (u === 0 && v >= 14) ||
  (u === 1 && v >= 17) ||
  (u === 2 && v >= 19) ||
  (u === 6 && v === 0) ||
  (u === 7 && v <= 1) ||
  (u === 8 && v <= 4) ||
  (u === 9 && v <= 8);

// ---------------------------------------------------------------------------
// SURFACES  (both start completely blank)
// ---------------------------------------------------------------------------
interface Surface {
  id: SurfaceId; w: number; h: number;
  cv: HTMLCanvasElement; ctx: CanvasRenderingContext2D;
  undo: ImageData[]; redo: ImageData[];
}
const mkCanvas = (w: number, h: number) => {
  const c = document.createElement('canvas'); c.width = w; c.height = h; return c;
};
const makeSurface = (id: SurfaceId, w: number, h: number): Surface => {
  const cv = mkCanvas(w, h);
  return { id, w, h, cv, ctx: cv.getContext('2d', { willReadFrequently: true })!, undo: [], redo: [] };
};
const SURF: Record<SurfaceId, Surface> = {
  skin: makeSurface('skin', 64, 64),
  gear: makeSurface('gear', 64, 32)
};
const scratch = mkCanvas(64, 64);
const scratchX = scratch.getContext('2d')!;

// ---------------------------------------------------------------------------
// HOISTED STATE
// ---------------------------------------------------------------------------
const [viewTab, setViewTab] = createSignal<ViewTab>('skin');
const activeId = (): SurfaceId => viewTab() === 'gear' ? 'gear' : 'skin';
const S = () => SURF[activeId()];

const [tool, setTool] = createSignal<ToolId>('pencil');
const [color, setColor] = createSignal('#c98d63');
const [recent, setRecent] = createSignal<string[]>([]);
const [mirror, setMirror] = createSignal(false);
const [gridOn, setGridOn] = createSignal(true);
const [labelsOn, setLabelsOn] = createSignal(true);
const [part, setPart] = createSignal<PartId | 'all'>('all');
const [gearFocus, setGearFocus] = createSignal<GearFocus>('all');
const [model, setModel] = createSignal<ModelId>('classic');
const [pose, setPose] = createSignal<PoseId>('idle');
const [gearView, setGearView] = createSignal<GearView>('elytra');
const [wingPose, setWingPose] = createSignal<WingPose>('stand');
const [capePose, setCapePose] = createSignal<CapePose>('still');
const [autoRotate, setAutoRotate] = createSignal(false);
const [spinSpeed, setSpinSpeed] = createSignal(0.5);
const [lightAngle, setLightAngle] = createSignal(35);
const [pvZoom, setPvZoom] = createSignal(7);
const [showOuter, setShowOuter] = createSignal(true);
const [showBody, setShowBody] = createSignal(true);
const [bodyAlpha, setBodyAlpha] = createSignal(55);
const [bgLevel, setBgLevel] = createSignal(18);
const [autoFit, setAutoFit] = createSignal(true);
const [manualZoom, setManualZoom] = createSignal(8);
const [exportScale, setExportScale] = createSignal(1);
const [pixVer, setPixVer] = createSignal(0);
const [skinName, setSkinName] = createSignal('');
const [skinFolder, setSkinFolder] = createSignal('');
const [loadedSkinId, setLoadedSkinId] = createSignal<string | null>(null);
const [gearName, setGearName] = createSignal('');
const [gearFolder, setGearFolder] = createSignal('');
const [loadedGearId, setLoadedGearId] = createSignal<string | null>(null);
const [undoDepth, setUndoDepth] = createSignal(0);
const [redoDepth, setRedoDepth] = createSignal(0);
const [hoverPx, setHoverPx] = createSignal<{ x: number; y: number } | null>(null);
const [sel, setSel] = createSignal<Rect | null>(null);
const [floatPos, setFloatPos] = createSignal<{ x: number; y: number } | null>(null);
const [scale, setScale] = createSignal(8);
const [boardReady, setBoardReady] = createSignal(0);
const [, setPvReady] = createSignal(0);
const [winH, setWinH] = createSignal(typeof window !== 'undefined' ? window.innerHeight : 900);
const [rootW, setRootW] = createSignal(1400);

// Library
const [libKind, setLibKind] = createSignal<LibKind>('all');
const [libSearch, setLibSearch] = createSignal('');
const [libFolder, setLibFolder] = createSignal<string>('');
const [picked, setPicked] = createSignal<string[]>([]);

// Modals
const [saveOpen, setSaveOpen] = createSignal(false);
const [saveMode, setSaveMode] = createSignal<'new' | 'update'>('new');
const [saveKind, setSaveKind] = createSignal<'skin' | 'gear' | 'banner'>('skin');
const [draftName, setDraftName] = createSignal('');
const [draftFolder, setDraftFolder] = createSignal('');
const [editOpen, setEditOpen] = createSignal(false);
const [editTarget, setEditTarget] = createSignal<any>(null);
const [editName, setEditName] = createSignal('');
const [editFolder, setEditFolder] = createSignal('');
const [delTarget, setDelTarget] = createSignal<any>(null);
const [bulkOpen, setBulkOpen] = createSignal(false);
const [alertMsg, setAlertMsg] = createSignal<string | null>(null);
const [cmdOpen, setCmdOpen] = createSignal(false);
const [cmdModern, setCmdModern] = createSignal(true);
const [recipeOpen, setRecipeOpen] = createSignal(false);
const [recipeText, setRecipeText] = createSignal('');

// Banner state - default recipe (White base + 5 layers)
interface BLayer { pattern: string; color: string; hidden?: boolean }
const DEFAULT_BANNER = (): BLayer[] => [
  { pattern: 'cross', color: 'PINK' },
  { pattern: 'flower', color: 'PINK' },
  { pattern: 'stripe_bottom', color: 'WHITE' },
  { pattern: 'triangle_bottom', color: 'PINK' },
  { pattern: 'border', color: 'LIGHT_BLUE' }
];
const [bBase, setBBase] = createSignal('WHITE');
const [bLayers, setBLayers] = createSignal<BLayer[]>(DEFAULT_BANNER());
const [bName, setBName] = createSignal('');
const [bFolder, setBFolder] = createSignal('');
const [loadedBannerId, setLoadedBannerId] = createSignal<string | null>(null);
const [bSelected, setBSelected] = createSignal(0);
const [bSearch, setBSearch] = createSignal('');
const [bSize, setBSize] = createSignal(150);
const [bUndo, setBUndo] = createSignal(0);
const [bRedo, setBRedo] = createSignal(0);
let bPast: string[] = [];
let bFuture: string[] = [];
let bPresent = '';
let dragLayer = -1;

let floatBuf: ImageData | null = null;
let clipboard: ImageData | null = null;
let mirrorMap = new Int32Array(64 * 64).fill(-1);

const bump = () => setPixVer(v => v + 1);
const syncHist = () => { const s = S(); setUndoDepth(s.undo.length); setRedoDepth(s.redo.length); };
const pushUndo = () => {
  const s = S();
  s.undo.push(s.ctx.getImageData(0, 0, s.w, s.h));
  if (s.undo.length > 60) s.undo.shift();
  s.redo = []; syncHist();
};
const doUndo = () => {
  if (viewTab() === 'banner') { bannerUndo(); return; }
  const s = S(); if (!s.undo.length) return;
  s.redo.push(s.ctx.getImageData(0, 0, s.w, s.h));
  s.ctx.putImageData(s.undo.pop()!, 0, 0); bump(); syncHist();
};
const doRedo = () => {
  if (viewTab() === 'banner') { bannerRedo(); return; }
  const s = S(); if (!s.redo.length) return;
  s.undo.push(s.ctx.getImageData(0, 0, s.w, s.h));
  s.ctx.putImageData(s.redo.pop()!, 0, 0); bump(); syncHist();
};
const clearTransient = () => { floatBuf = null; setFloatPos(null); setSel(null); setHoverPx(null); };

// ---------------------------------------------------------------------------
// MIRROR MAP
// ---------------------------------------------------------------------------
function rebuildMirror() {
  const sf = S();
  mirrorMap = new Int32Array(sf.w * sf.h).fill(-1);
  const link = (a: Rect, b: Rect) => {
    const [au, av, aw, ah] = a; const [bu, bv, bw, bh] = b;
    if (aw !== bw || ah !== bh) return;
    for (let j = 0; j < ah; j++) for (let i = 0; i < aw; i++) {
      const sx = au + i, sy = av + j, dx = bu + (bw - 1 - i), dy = bv + j;
      if (sx < 0 || sy < 0 || sx >= sf.w || sy >= sf.h) continue;
      if (dx < 0 || dy < 0 || dx >= sf.w || dy >= sf.h) continue;
      mirrorMap[sy * sf.w + sx] = dy * sf.w + dx;
    }
  };
  if (sf.id === 'skin') {
    const L = skinLayout(model());
    for (const l of ['base', 'overlay'] as LayerId[]) {
      const ra = faceRects(L[layerKey('rightArm', l)]), la = faceRects(L[layerKey('leftArm', l)]);
      const rl = faceRects(L[layerKey('rightLeg', l)]), ll = faceRects(L[layerKey('leftLeg', l)]);
      for (const f of FACE_NAMES) { link(ra[f], la[f]); link(la[f], ra[f]); link(rl[f], ll[f]); link(ll[f], rl[f]); }
      for (const p of ['head', 'body'] as PartId[]) {
        const r = faceRects(L[layerKey(p, l)]);
        link(r.front, r.front); link(r.back, r.back); link(r.top, r.top); link(r.bottom, r.bottom);
        link(r.right, r.left); link(r.left, r.right);
      }
    }
  } else {
    for (const spec of [CAPE_SPEC, ELYTRA_SPEC]) {
      const r = faceRects(spec);
      for (const f of FACE_NAMES) link(r[f], r[f]);
      link(r.right, r.left); link(r.left, r.right);
    }
  }
}

// ---------------------------------------------------------------------------
// PIXEL OPS
// ---------------------------------------------------------------------------
const hexToRgb = (hex: string): [number, number, number] => {
  const h = hex.replace('#', '');
  const n = h.length === 3 ? h.split('').map(c => c + c).join('') : h;
  return [parseInt(n.slice(0, 2), 16) || 0, parseInt(n.slice(2, 4), 16) || 0, parseInt(n.slice(4, 6), 16) || 0];
};
function setPx(x: number, y: number, rgba: [number, number, number, number]) {
  const sf = S(); const ctx = sf.ctx;
  if (x < 0 || y < 0 || x >= sf.w || y >= sf.h) return;
  ctx.clearRect(x, y, 1, 1);
  if (rgba[3] > 0) {
    ctx.fillStyle = `rgba(${rgba[0]},${rgba[1]},${rgba[2]},${rgba[3] / 255})`;
    ctx.fillRect(x, y, 1, 1);
  }
  const m = mirrorMap[y * sf.w + x];
  if (mirror() && m >= 0) {
    const mx = m % sf.w, my = Math.floor(m / sf.w);
    ctx.clearRect(mx, my, 1, 1);
    if (rgba[3] > 0) ctx.fillRect(mx, my, 1, 1);
  }
}
function paintAt(x: number, y: number) {
  const t = tool(); const sf = S();
  if (t === 'pencil') { const [r, g, b] = hexToRgb(color()); setPx(x, y, [r, g, b, 255]); }
  else if (t === 'eraser') setPx(x, y, [0, 0, 0, 0]);
  else if (t === 'lighten' || t === 'darken') {
    const d = t === 'lighten' ? 18 : -18;
    const adj = (px: number, py: number) => {
      if (px < 0 || py < 0 || px >= sf.w || py >= sf.h) return;
      const p = sf.ctx.getImageData(px, py, 1, 1).data;
      if (p[3] === 0) return;
      sf.ctx.clearRect(px, py, 1, 1);
      sf.ctx.fillStyle = `rgb(${clamp(p[0] + d, 0, 255)},${clamp(p[1] + d, 0, 255)},${clamp(p[2] + d, 0, 255)})`;
      sf.ctx.fillRect(px, py, 1, 1);
    };
    adj(x, y);
    const m = mirrorMap[y * sf.w + x];
    if (mirror() && m >= 0) adj(m % sf.w, Math.floor(m / sf.w));
  }
}
function linePixels(x0: number, y0: number, x1: number, y1: number, fn: (x: number, y: number) => void) {
  const dx = Math.abs(x1 - x0), dy = Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
  let err = dx - dy, x = x0, y = y0;
  for (let g = 0; g < 8192; g++) {
    fn(x, y);
    if (x === x1 && y === y1) break;
    const e2 = 2 * err;
    if (e2 > -dy) { err -= dy; x += sx; }
    if (e2 < dx) { err += dx; y += sy; }
  }
}
function floodFill(x: number, y: number) {
  const sf = S(); const W = sf.w, H = sf.h;
  const img = sf.ctx.getImageData(0, 0, W, H); const d = img.data;
  const s = (y * W + x) * 4;
  const tr = d[s], tg = d[s + 1], tb = d[s + 2], ta = d[s + 3];
  const [fr, fg, fb] = hexToRgb(color());
  if (tr === fr && tg === fg && tb === fb && ta === 255) return;
  const stack = [y * W + x]; const seen = new Uint8Array(W * H);
  while (stack.length) {
    const i = stack.pop()!;
    if (seen[i]) continue;
    seen[i] = 1;
    const o = i * 4;
    if (d[o] !== tr || d[o + 1] !== tg || d[o + 2] !== tb || d[o + 3] !== ta) continue;
    d[o] = fr; d[o + 1] = fg; d[o + 2] = fb; d[o + 3] = 255;
    const px = i % W, py = Math.floor(i / W);
    if (px > 0) stack.push(i - 1);
    if (px < W - 1) stack.push(i + 1);
    if (py > 0) stack.push(i - W);
    if (py < H - 1) stack.push(i + W);
  }
  sf.ctx.putImageData(img, 0, 0);
}
function pickAt(x: number, y: number) {
  const p = S().ctx.getImageData(x, y, 1, 1).data;
  if (p[3] === 0) { showToast('That pixel is transparent.', 'info'); return false; }
  setColor('#' + [p[0], p[1], p[2]].map(v => v.toString(16).padStart(2, '0')).join(''));
  return true;
}
function rememberColor() {
  const c = color().toLowerCase();
  setRecent(r => [c, ...r.filter(x => x !== c)].slice(0, 12));
}

// ---------------------------------------------------------------------------
// SELECTION
// ---------------------------------------------------------------------------
const inSel = (x: number, y: number) => {
  const s = sel(); if (!s) return false;
  return x >= s[0] && x < s[0] + s[2] && y >= s[1] && y < s[1] + s[3];
};
function commitFloat() {
  const f = floatPos();
  if (!f || !floatBuf) { setFloatPos(null); floatBuf = null; return; }
  const tmp = mkCanvas(floatBuf.width, floatBuf.height);
  tmp.getContext('2d')!.putImageData(floatBuf, 0, 0);
  S().ctx.drawImage(tmp, f.x, f.y);
  floatBuf = null; setFloatPos(null); bump();
}
function liftSelection() {
  const s = sel(); if (!s) return;
  pushUndo();
  floatBuf = S().ctx.getImageData(s[0], s[1], s[2], s[3]);
  S().ctx.clearRect(s[0], s[1], s[2], s[3]);
  setFloatPos({ x: s[0], y: s[1] });
  bump();
}
function copySel() {
  const s = sel(); if (!s) { showToast('Drag a selection first.', 'info'); return; }
  clipboard = S().ctx.getImageData(s[0], s[1], s[2], s[3]);
  showToast('Selection copied.', 'success');
}
function cutSel() {
  const s = sel(); if (!s) return;
  copySel(); pushUndo();
  S().ctx.clearRect(s[0], s[1], s[2], s[3]);
  setSel(null); bump();
}
function pasteClip() {
  if (!clipboard) { showToast('Nothing copied yet.', 'info'); return; }
  commitFloat(); pushUndo();
  const sf = S();
  const w = Math.min(clipboard.width, sf.w), h = Math.min(clipboard.height, sf.h);
  const src = mkCanvas(clipboard.width, clipboard.height);
  src.getContext('2d')!.putImageData(clipboard, 0, 0);
  floatBuf = src.getContext('2d')!.getImageData(0, 0, w, h);
  setFloatPos({ x: 0, y: 0 });
  setSel([0, 0, w, h]);
  setTool('select'); bump();
  showToast('Pasted - drag it into place, then press Enter.', 'info');
}
function deleteSel() {
  const s = sel(); if (!s) return;
  pushUndo();
  S().ctx.clearRect(s[0], s[1], s[2], s[3]);
  setSel(null); bump();
}
function flipSel(axis: 'h' | 'v') {
  const s = sel(); if (!s) { showToast('Drag a selection first.', 'info'); return; }
  pushUndo();
  const src = floatBuf && floatPos() ? floatBuf : S().ctx.getImageData(s[0], s[1], s[2], s[3]);
  const tmp = mkCanvas(s[2], s[3]); tmp.getContext('2d')!.putImageData(src, 0, 0);
  const out = mkCanvas(s[2], s[3]); const ox = out.getContext('2d')!;
  ox.save();
  if (axis === 'h') { ox.translate(s[2], 0); ox.scale(-1, 1); } else { ox.translate(0, s[3]); ox.scale(1, -1); }
  ox.drawImage(tmp, 0, 0); ox.restore();
  if (floatBuf && floatPos()) floatBuf = ox.getImageData(0, 0, s[2], s[3]);
  else { S().ctx.clearRect(s[0], s[1], s[2], s[3]); S().ctx.drawImage(out, s[0], s[1]); }
  bump();
}

// ---------------------------------------------------------------------------
// GEAR SHAPE TOOLS (not presets - they edit what you already painted)
// ---------------------------------------------------------------------------
const CAPE_R = faceRects(CAPE_SPEC);
const WING_R = faceRects(ELYTRA_SPEC);

function trimWings(ctx: CanvasRenderingContext2D) {
  const [bu, bv] = [WING_R.back[0], WING_R.back[1]];
  const [fu, fv] = [WING_R.front[0], WING_R.front[1]];
  for (let v = 0; v < 20; v++) for (let u = 0; u < 10; u++) {
    if (wingCut(u, v)) {
      ctx.clearRect(bu + u, bv + v, 1, 1);
      ctx.clearRect(fu + (9 - u), fv + v, 1, 1);
    }
  }
  ctx.clearRect(WING_R.right[0], WING_R.right[1], 2, 9);
  ctx.clearRect(WING_R.left[0], WING_R.left[1] + 9, 2, 11);
}
function borderFill(ctx: CanvasRenderingContext2D, col: string) {
  const fill = (r: Rect) => { ctx.fillStyle = col; ctx.fillRect(r[0], r[1], r[2], r[3]); };
  fill(CAPE_R.right); fill(CAPE_R.top); fill(CAPE_R.left); fill(CAPE_R.bottom); fill(CAPE_R.back);
  fill(WING_R.top); fill(WING_R.bottom); fill(WING_R.right); fill(WING_R.left); fill(WING_R.front);
  trimWings(ctx);
}

function applyImage(img: HTMLImageElement, target: SurfaceId): boolean {
  const w = (img as any).naturalWidth || img.width;
  const h = (img as any).naturalHeight || img.height;
  const sf = SURF[target];
  if (target === 'skin') {
    if (!((w === 64 && h === 64) || (w === 64 && h === 32))) return false;
  } else if (!(w === 64 && h === 32)) return false;

  const tmp = mkCanvas(64, 64); const tx = tmp.getContext('2d')!;
  tx.imageSmoothingEnabled = false;
  tx.drawImage(img, 0, 0);
  if (target === 'skin' && h === 32) {
    const L = skinLayout(model());
    const flipCopy = (src: Rect, dst: Rect) => {
      const [su, sv, sw, sh] = src; const [du, dv, dw, dh] = dst;
      if (sw !== dw || sh !== dh) return;
      for (let j = 0; j < sh; j++) for (let i = 0; i < sw; i++) {
        const p = tx.getImageData(su + i, sv + j, 1, 1).data;
        tx.clearRect(du + (dw - 1 - i), dv + j, 1, 1);
        if (p[3]) { tx.fillStyle = `rgba(${p[0]},${p[1]},${p[2]},${p[3] / 255})`; tx.fillRect(du + (dw - 1 - i), dv + j, 1, 1); }
      }
    };
    const ra = faceRects(L.rightArm), la = faceRects(L.leftArm);
    const rl = faceRects(L.rightLeg), ll = faceRects(L.leftLeg);
    for (const f of FACE_NAMES) { flipCopy(ra[f], la[f]); flipCopy(rl[f], ll[f]); }
  }
  sf.ctx.clearRect(0, 0, sf.w, sf.h);
  sf.ctx.imageSmoothingEnabled = false;
  sf.ctx.drawImage(tmp, 0, 0);
  sf.undo = []; sf.redo = [];
  clearTransient(); bump(); syncHist();
  return true;
}
/** "Template" on the Skin tab - loads public/skinmaker/default.png */
function loadSkinTemplate() {
  const img = new Image();
  img.onload = () => {
    if (applyImage(img, 'skin')) showToast('Template loaded.', 'success');
    else setAlertMsg('default.png must be 64×64 (or legacy 64×32). Nothing was changed.');
  };
  img.onerror = () => setAlertMsg('Could not load /skinmaker/default.png - put the file in public/skinmaker/. Nothing was changed.');
  img.src = DEFAULT_SKIN;
}
/** "Template" on the Cape & Elytra tab - loads public/skinmaker/defaultcape.png */
function loadGearTemplate() {
  const img = new Image();
  img.onload = () => {
    if (applyImage(img, 'gear')) showToast('Template loaded.', 'success');
    else setAlertMsg('defaultcape.png must be exactly 64×32 (cape + elytra on one sheet). Nothing was changed.');
  };
  img.onerror = () => setAlertMsg('Could not load /skinmaker/defaultcape.png - put a 64×32 PNG in public/skinmaker/. Nothing was changed.');
  img.src = DEFAULT_CAPE;
}
const surfaceDataUrl = (sf: Surface, sc: number) => {
  if (sc === 1) return sf.cv.toDataURL('image/png');
  const c = mkCanvas(sf.w * sc, sf.h * sc);
  const x = c.getContext('2d')!; x.imageSmoothingEnabled = false;
  x.drawImage(sf.cv, 0, 0, sf.w * sc, sf.h * sc);
  return c.toDataURL('image/png');
};
const download = (dataUrl: string, filename: string) => {
  const a = document.createElement('a'); a.href = dataUrl; a.download = filename; a.click();
};
const safeName = (n: string) => String(n || 'untitled').replace(/[^a-z0-9_-]/gi, '_');

// ---------------------------------------------------------------------------
// 3D RIGS
// ---------------------------------------------------------------------------
interface Box3 {
  part: string; layer: LayerId; src: SurfaceId; ghost: boolean;
  pos: V3;
  pivot: V3 | null;
  order: 'zx' | 'xz';
  doubleSided: boolean;
  faces: { name: FaceName; rect: Rect; corners: V3[]; normal: V3 }[];
}
function boxFrom(
  part: string, layer: LayerId, src: SurfaceId, spec: Spec,
  size: V3, pos: V3, pivot: V3 | null,
  ghost = false, order: 'zx' | 'xz' = 'zx', doubleSided = false
): Box3 {
  const [w, h, dp] = size; const hw = w / 2, hh = h / 2, hd = dp / 2;
  const rects = faceRects(spec);
  const C = (x: number, y: number, z: number): V3 => [x, y, z];
  const faces: Box3['faces'] = [
    { name: 'front', rect: rects.front, normal: [0, 0, 1], corners: [C(-hw, hh, hd), C(hw, hh, hd), C(hw, -hh, hd), C(-hw, -hh, hd)] },
    { name: 'back', rect: rects.back, normal: [0, 0, -1], corners: [C(hw, hh, -hd), C(-hw, hh, -hd), C(-hw, -hh, -hd), C(hw, -hh, -hd)] },
    { name: 'right', rect: rects.right, normal: [-1, 0, 0], corners: [C(-hw, hh, -hd), C(-hw, hh, hd), C(-hw, -hh, hd), C(-hw, -hh, -hd)] },
    { name: 'left', rect: rects.left, normal: [1, 0, 0], corners: [C(hw, hh, hd), C(hw, hh, -hd), C(hw, -hh, -hd), C(hw, -hh, hd)] },
    { name: 'top', rect: rects.top, normal: [0, 1, 0], corners: [C(-hw, hh, -hd), C(hw, hh, -hd), C(hw, hh, hd), C(-hw, hh, hd)] },
    { name: 'bottom', rect: rects.bottom, normal: [0, -1, 0], corners: [C(-hw, -hh, -hd), C(hw, -hh, -hd), C(hw, -hh, hd), C(-hw, -hh, hd)] }
  ];
  return { part, layer, src, ghost, pos, pivot, order, doubleSided, faces };
}
const mapCorners = (b: Box3, f: (v: V3) => V3): Box3 => ({
  ...b, faces: b.faces.map(x => ({ ...x, corners: x.corners.map(f), normal: f(x.normal) }))
});
const mirrorX = (b: Box3): Box3 => mapCorners(b, v => [-v[0], v[1], v[2]]);
const turnYpi = (b: Box3): Box3 => mapCorners(b, v => [-v[0], v[1], -v[2]]);

function buildSkinBoxes(m: ModelId, outer: boolean): Box3[] {
  const L = skinLayout(m);
  const aw = m === 'slim' ? 3 : 4;
  const defs: [PartId, LayerId, Spec, V3, V3, V3 | null][] = [
    ['head', 'base', L.head, [8, 8, 8], [0, 28, 0], [0, 24, 0]],
    ['body', 'base', L.body, [8, 12, 4], [0, 18, 0], null],
    ['rightArm', 'base', L.rightArm, [aw, 12, 4], [-(4 + aw / 2), 18, 0], [-(4 + aw / 2), 24, 0]],
    ['leftArm', 'base', L.leftArm, [aw, 12, 4], [4 + aw / 2, 18, 0], [4 + aw / 2, 24, 0]],
    ['rightLeg', 'base', L.rightLeg, [4, 12, 4], [-2, 6, 0], [-2, 12, 0]],
    ['leftLeg', 'base', L.leftLeg, [4, 12, 4], [2, 6, 0], [2, 12, 0]]
  ];
  if (outer) {
    defs.push(
      ['head', 'overlay', L.headO, [8.5, 8.5, 8.5], [0, 28, 0], [0, 24, 0]],
      ['body', 'overlay', L.bodyO, [8.5, 12.5, 4.5], [0, 18, 0], null],
      ['rightArm', 'overlay', L.rightArmO, [aw + 0.5, 12.5, 4.5], [-(4 + aw / 2), 18, 0], [-(4 + aw / 2), 24, 0]],
      ['leftArm', 'overlay', L.leftArmO, [aw + 0.5, 12.5, 4.5], [4 + aw / 2, 18, 0], [4 + aw / 2, 24, 0]],
      ['rightLeg', 'overlay', L.rightLegO, [4.5, 12.5, 4.5], [-2, 6, 0], [-2, 12, 0]],
      ['leftLeg', 'overlay', L.leftLegO, [4.5, 12.5, 4.5], [2, 6, 0], [2, 12, 0]]
    );
  }
  return defs.map(([part, layer, spec, size, pos, pivot]) => boxFrom(part, layer, 'skin', spec, size, pos, pivot));
}

// Wing pivots on its TOP-INNER corner at the shoulder line.
const WING_PX = 2, WING_PY = 22, WING_PZ = -2;
function buildElytraBoxes(): Box3[] {
  const left = boxFrom(
    'leftWing', 'base', 'gear', ELYTRA_SPEC, [12, 22, 4],
    [WING_PX + 2, WING_PY - 11, WING_PZ - 1],
    [WING_PX, WING_PY, WING_PZ],
    false, 'xz', true
  );
  const rightCore = boxFrom(
    'rightWing', 'base', 'gear', ELYTRA_SPEC, [12, 22, 4],
    [-(WING_PX + 2), WING_PY - 11, WING_PZ - 1],
    [-WING_PX, WING_PY, WING_PZ],
    false, 'xz', true
  );
  return [left, mirrorX(rightCore)];
}

const CAPE_TILT = 0.2;
const CAPE_PIVOT: V3 = [
  0,
  6.25 + 18 - 8 + 8 * Math.cos(CAPE_TILT),
  -3 - 0.5 + 8 * Math.sin(CAPE_TILT)
];
function buildCapeBoxes(pushBack = 0): Box3[] {
  const core = boxFrom('cape', 'base', 'gear', CAPE_SPEC, [10, 16, 1], [0, 0, 0], null);
  const shifted = mapCorners(core, v => [v[0], v[1] - 8, v[2]]);
  const turned = turnYpi(shifted);
  const p: V3 = [CAPE_PIVOT[0], CAPE_PIVOT[1], CAPE_PIVOT[2] - pushBack];
  return [{ ...turned, pos: p, pivot: p, order: 'zx', doubleSided: true }];
}

// ---------------------------------------------------------------------------
// BANNER DATA (same mask files the Guild tab uses)
// ---------------------------------------------------------------------------
const BANNER_DIR = '/wynncraft/banner/';
const DYES: { name: string; label: string; hex: string; id: number }[] = [
  { name: 'WHITE', label: 'White', hex: '#e9ecec', id: 0 },
  { name: 'ORANGE', label: 'Orange', hex: '#f07613', id: 1 },
  { name: 'MAGENTA', label: 'Magenta', hex: '#bd44b3', id: 2 },
  { name: 'LIGHT_BLUE', label: 'Light Blue', hex: '#3aafd9', id: 3 },
  { name: 'YELLOW', label: 'Yellow', hex: '#f8c627', id: 4 },
  { name: 'LIME', label: 'Lime', hex: '#70b919', id: 5 },
  { name: 'PINK', label: 'Pink', hex: '#ed8dac', id: 6 },
  { name: 'GRAY', label: 'Gray', hex: '#3e4447', id: 7 },
  { name: 'LIGHT_GRAY', label: 'Light Gray', hex: '#8e8e86', id: 8 },
  { name: 'CYAN', label: 'Cyan', hex: '#158991', id: 9 },
  { name: 'PURPLE', label: 'Purple', hex: '#792aac', id: 10 },
  { name: 'BLUE', label: 'Blue', hex: '#35399d', id: 11 },
  { name: 'BROWN', label: 'Brown', hex: '#724728', id: 12 },
  { name: 'GREEN', label: 'Green', hex: '#546d1b', id: 13 },
  { name: 'RED', label: 'Red', hex: '#a12722', id: 14 },
  { name: 'BLACK', label: 'Black', hex: '#141519', id: 15 }
];
const DYE_HEX: Record<string, string> = Object.fromEntries(DYES.map(d => [d.name, d.hex]));
const bc = (c: any) => DYE_HEX[String(c || '').toUpperCase()] || '#888888';
const dyeId = (c: string) => DYES.find(d => d.name === String(c).toUpperCase())?.id ?? 0;
const dyeLabel = (c: string) => DYES.find(d => d.name === String(c).toUpperCase())?.label || String(c);

interface BPattern { id: string; code: string; label: string; group: string; special?: boolean }
const BANNER_PATTERNS: BPattern[] = [
  { id: 'stripe_bottom', code: 'bs', label: 'Base', group: 'Stripes' },
  { id: 'stripe_top', code: 'ts', label: 'Chief', group: 'Stripes' },
  { id: 'stripe_left', code: 'ls', label: 'Pale dexter', group: 'Stripes' },
  { id: 'stripe_right', code: 'rs', label: 'Pale sinister', group: 'Stripes' },
  { id: 'stripe_center', code: 'cs', label: 'Pale', group: 'Stripes' },
  { id: 'stripe_middle', code: 'ms', label: 'Fess', group: 'Stripes' },
  { id: 'small_stripes', code: 'ss', label: 'Paly', group: 'Stripes' },
  { id: 'stripe_downright', code: 'drs', label: 'Bend (thin)', group: 'Diagonals' },
  { id: 'stripe_downleft', code: 'dls', label: 'Bend sinister (thin)', group: 'Diagonals' },
  { id: 'diagonal_left', code: 'ld', label: 'Bend', group: 'Diagonals' },
  { id: 'diagonal_right', code: 'rud', label: 'Bend sinister', group: 'Diagonals' },
  { id: 'diagonal_up_left', code: 'lud', label: 'Per bend sinister', group: 'Diagonals' },
  { id: 'diagonal_up_right', code: 'rd', label: 'Per bend', group: 'Diagonals' },
  { id: 'half_vertical', code: 'vh', label: 'Per pale', group: 'Halves' },
  { id: 'half_vertical_right', code: 'vhr', label: 'Per pale inverted', group: 'Halves' },
  { id: 'half_horizontal', code: 'hh', label: 'Per fess', group: 'Halves' },
  { id: 'half_horizontal_bottom', code: 'hhb', label: 'Per fess inverted', group: 'Halves' },
  { id: 'square_bottom_left', code: 'bl', label: 'Base dexter canton', group: 'Corners' },
  { id: 'square_bottom_right', code: 'br', label: 'Base sinister canton', group: 'Corners' },
  { id: 'square_top_left', code: 'tl', label: 'Chief dexter canton', group: 'Corners' },
  { id: 'square_top_right', code: 'tr', label: 'Chief sinister canton', group: 'Corners' },
  { id: 'cross', code: 'cr', label: 'Saltire', group: 'Crosses' },
  { id: 'straight_cross', code: 'sc', label: 'Cross', group: 'Crosses' },
  { id: 'triangle_bottom', code: 'bt', label: 'Chevron', group: 'Triangles' },
  { id: 'triangle_top', code: 'tt', label: 'Inverted chevron', group: 'Triangles' },
  { id: 'triangles_bottom', code: 'bts', label: 'Base indented', group: 'Triangles' },
  { id: 'triangles_top', code: 'tts', label: 'Chief indented', group: 'Triangles' },
  { id: 'circle', code: 'mc', label: 'Roundel', group: 'Shapes' },
  { id: 'rhombus', code: 'mr', label: 'Lozenge', group: 'Shapes' },
  { id: 'border', code: 'bo', label: 'Border', group: 'Shapes' },
  { id: 'curly_border', code: 'cbo', label: 'Bordure indented', group: 'Shapes' },
  { id: 'gradient', code: 'gra', label: 'Gradient', group: 'Textures' },
  { id: 'gradient_up', code: 'gru', label: 'Base gradient', group: 'Textures' },
  { id: 'bricks', code: 'bri', label: 'Field masoned', group: 'Textures' },
  { id: 'creeper', code: 'cre', label: 'Creeper charge', group: 'Charges', special: true },
  { id: 'skull', code: 'sku', label: 'Skull charge', group: 'Charges', special: true },
  { id: 'flower', code: 'flo', label: 'Flower charge', group: 'Charges', special: true },
  { id: 'mojang', code: 'moj', label: 'Thing', group: 'Charges', special: true },
  { id: 'piglin', code: 'pig', label: 'Snout', group: 'Charges', special: true },
  { id: 'globe', code: 'glb', label: 'Globe', group: 'Charges', special: true },
  { id: 'flow', code: 'flw', label: 'Flow', group: 'Charges', special: true },
  { id: 'guster', code: 'gus', label: 'Guster', group: 'Charges', special: true }
];
const P_BY_ID: Record<string, BPattern> = Object.fromEntries(BANNER_PATTERNS.map(p => [p.id, p]));
const P_GROUPS = ['Stripes', 'Diagonals', 'Halves', 'Corners', 'Crosses', 'Triangles', 'Shapes', 'Textures', 'Charges'];
const maskOf = (file: string): any => ({
  '-webkit-mask-image': `url("${BANNER_DIR}${file}.png")`,
  '-webkit-mask-size': '100% 100%',
  '-webkit-mask-repeat': 'no-repeat',
  'mask-image': `url("${BANNER_DIR}${file}.png")`,
  'mask-size': '100% 100%',
  'mask-repeat': 'no-repeat'
});
const layerStyle = (file: string, col: string): any => ({
  ...maskOf(file), 'background-color': col, 'image-rendering': 'pixelated'
});

const maskCache = new Map<string, Promise<HTMLImageElement | null>>();
const loadMask = (file: string): Promise<HTMLImageElement | null> => {
  if (!maskCache.has(file)) {
    maskCache.set(file, new Promise(resolve => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = `${BANNER_DIR}${file}.png`;
    }));
  }
  return maskCache.get(file)!;
};
async function rasterizeBanner(base: string, layers: BLayer[], sc: number): Promise<string | null> {
  const baseImg = await loadMask('base');
  if (!baseImg) return null;
  const w = baseImg.naturalWidth || 20, h = baseImg.naturalHeight || 40;
  const out = mkCanvas(w * sc, h * sc);
  const ctx = out.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  const tint = (img: HTMLImageElement, col: string) => {
    const t = mkCanvas(w, h); const tc = t.getContext('2d')!;
    tc.imageSmoothingEnabled = false;
    tc.drawImage(img, 0, 0, w, h);
    tc.globalCompositeOperation = 'source-in';
    tc.fillStyle = col; tc.fillRect(0, 0, w, h);
    tc.globalCompositeOperation = 'source-over';
    return t;
  };
  ctx.drawImage(tint(baseImg, bc(base)), 0, 0, w * sc, h * sc);
  for (const l of layers) {
    if (l.hidden || !P_BY_ID[l.pattern]) continue;
    const img = await loadMask(l.pattern);
    if (!img) continue;
    ctx.drawImage(tint(img, bc(l.color)), 0, 0, w * sc, h * sc);
  }
  return out.toDataURL('image/png');
}
function bannerCommand(name: string, base: string, layers: BLayer[], modern: boolean): string {
  const vis = layers.filter(l => !l.hidden && P_BY_ID[l.pattern]);
  const item = `minecraft:${String(base).toLowerCase()}_banner`;
  const clean = String(name || '').replace(/\\/g, '\\\\').replace(/"/g, '\\"');
  if (modern) {
    const pats = vis.map(l => `{pattern:"minecraft:${l.pattern}",color:"${String(l.color).toLowerCase()}"}`).join(',');
    const comps: string[] = [];
    if (pats) comps.push(`minecraft:banner_patterns=[${pats}]`);
    if (clean) comps.push(`minecraft:item_name='{"text":"${clean}"}'`);
    return `/give @p ${item}${comps.length ? '[' + comps.join(',') + ']' : ''} 1`;
  }
  const pats = vis.map(l => `{Pattern:"${P_BY_ID[l.pattern].code}",Color:${dyeId(l.color)}}`).join(',');
  const nbt: string[] = [];
  if (pats) nbt.push(`BlockEntityTag:{Patterns:[${pats}]}`);
  if (clean) nbt.push(`display:{Name:'{"text":"${clean}"}'}`);
  return `/give @p ${item}${nbt.length ? '{' + nbt.join(',') + '}' : ''} 1`;
}
const bannerSnap = () => JSON.stringify({ base: bBase(), layers: bLayers() });
const bannerSync = () => { setBUndo(bPast.length); setBRedo(bFuture.length); };
const bannerCommit = () => {
  const now = bannerSnap();
  if (bPresent && bPresent !== now) { bPast.push(bPresent); if (bPast.length > 60) bPast.shift(); }
  bPresent = now; bFuture = []; bannerSync();
};
const bannerRestore = (json: string) => {
  try {
    const d = JSON.parse(json);
    batch(() => { setBBase(d.base || 'WHITE'); setBLayers(Array.isArray(d.layers) ? d.layers : []); });
    setBSelected(s => clamp(s, 0, Math.max(0, bLayers().length - 1)));
  } catch {}
};
const bannerUndo = () => {
  if (!bPast.length) return;
  bFuture.push(bannerSnap());
  const prev = bPast.pop()!; bPresent = prev; bannerRestore(prev); bannerSync();
};
const bannerRedo = () => {
  if (!bFuture.length) return;
  bPast.push(bannerSnap());
  const next = bFuture.pop()!; bPresent = next; bannerRestore(next); bannerSync();
};
bPresent = bannerSnap();

// ---------------------------------------------------------------------------
// SMALL UI PIECES
// ---------------------------------------------------------------------------
const PALETTE = [
  '#ffffff', '#c4c4c4', '#7a7a7a', '#3b3b3b', '#141414',
  '#f2c9a0', '#c98d63', '#a9714b', '#7a4a2b', '#4a2f1d',
  '#ff5555', '#ff8800', '#ffaa00', '#ffff55', '#88ff00',
  '#55ff55', '#00a86b', '#55ffff', '#00a8a8', '#3b5bd6',
  '#5555ff', '#8a2be2', '#ff55ff', '#ed8dac', '#5a3fd6'
];
const TOOLS: { id: ToolId; label: string; icon: any; key: string }[] = [
  { id: 'pencil', label: 'Pencil', icon: <Pencil size={15} />, key: 'B' },
  { id: 'eraser', label: 'Eraser', icon: <Eraser size={15} />, key: 'E' },
  { id: 'fill', label: 'Fill', icon: <PaintBucket size={15} />, key: 'F' },
  { id: 'picker', label: 'Picker', icon: <Pipette size={15} />, key: 'I' },
  { id: 'lighten', label: 'Lighten', icon: <Sun size={15} />, key: 'L' },
  { id: 'darken', label: 'Darken', icon: <Moon size={15} />, key: 'D' },
  { id: 'select', label: 'Select', icon: <SquareDashed size={15} />, key: 'S' }
];
const IconMirror = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
    <path d="M12 3v18" /><path d="M8 7H4v10h4" /><path d="M16 7h4v10h-4" />
  </svg>
);
const IconGrid = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
    <rect x="3" y="3" width="18" height="18" rx="2" /><path d="M3 9h18M3 15h18M9 3v18M15 3v18" />
  </svg>
);
const IconUndo = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
    <path d="M9 14 4 9l5-5" /><path d="M4 9h11a5 5 0 0 1 0 10H9" />
  </svg>
);
const IconRedo = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
    <path d="m15 14 5-5-5-5" /><path d="M20 9H9a5 5 0 0 0 0 10h6" />
  </svg>
);

const HeadThumb = (p: { url?: string; size?: number }) => {
  let cv!: HTMLCanvasElement;
  const paint = (src: CanvasImageSource) => {
    if (!cv) return;
    const s = p.size || 48;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    cv.width = Math.round(s * dpr); cv.height = Math.round(s * dpr);
    cv.style.width = s + 'px'; cv.style.height = s + 'px';
    const x = cv.getContext('2d')!;
    x.setTransform(dpr, 0, 0, dpr, 0, 0);
    x.imageSmoothingEnabled = false;
    x.clearRect(0, 0, s, s);
    x.drawImage(src, 8, 8, 8, 8, 0, 0, s, s);
    x.drawImage(src, 40, 8, 8, 8, 0, 0, s, s);
  };
  createEffect(() => {
    if (p.url) { const img = new Image(); img.onload = () => paint(img); img.src = p.url; }
    else { pixVer(); paint(SURF.skin.cv); }
  });
  return <canvas ref={cv} class="rounded-lg border border-[#1e293b] bg-[#020617] shrink-0" style={{ 'image-rendering': 'pixelated' }} />;
};

// Flat flag only - no pole, no sheen.
const BannerFlag = (p: { base: () => string; layers: () => BLayer[]; w: () => number }) => {
  const h = () => Math.round(p.w() * 2);
  return (
    <div class="shrink-0 relative overflow-hidden"
      style={{ width: p.w() + 'px', height: h() + 'px', filter: 'drop-shadow(0 10px 16px rgba(0,0,0,.5))' }}>
      <div class="absolute inset-0 overflow-hidden" style={maskOf('base')}>
        <div class="absolute inset-0" style={{ 'background-color': bc(p.base()) }} />
        <For each={p.layers().filter(l => !l.hidden && P_BY_ID[l.pattern])}>
          {l => <div class="absolute inset-0" style={layerStyle(l.pattern, bc(l.color))} />}
        </For>
      </div>
    </div>
  );
};

const DyeGrid = (p: { value: () => string; onPick: (c: string) => void; cols?: number }) => (
  <div class="grid gap-1" style={{ 'grid-template-columns': `repeat(${p.cols || 8}, minmax(0,1fr))` }}>
    <For each={DYES}>{d => (
      <button onClick={() => p.onPick(d.name)} title={d.label}
        class="aspect-square rounded-md border transition-transform hover:scale-110"
        style={{
          background: d.hex,
          'border-color': p.value().toUpperCase() === d.name ? '#ffffff' : 'rgba(0,0,0,.55)',
          'box-shadow': p.value().toUpperCase() === d.name ? '0 0 0 2px rgba(255,255,255,.35)' : 'none'
        }} />
    )}</For>
  </div>
);

// ---------------------------------------------------------------------------
// MAIN
// ---------------------------------------------------------------------------
export default function SkinMaker(props: {
  primaryColor: string;
  currentPlayer: any;
  saveProfile: (updates: any) => Promise<void>;
}) {
  const P = () => props.primaryColor || '#4f46e5';
  const skins = createMemo<any[]>(() => props.currentPlayer?.skins || []);
  const capes = createMemo<any[]>(() => props.currentPlayer?.capes || []);
  const banners = createMemo<any[]>(() => props.currentPlayer?.banners || []);

  let rootRef!: HTMLDivElement;
  const wide = () => rootW() >= 1120;
  const mid = () => rootW() >= 760;
  const editorCols = () => wide() ? '3fr 6fr 3fr' : mid() ? '1fr 1fr' : '1fr';
  const bannerCols = () => wide() ? '4fr 5fr 3fr' : mid() ? '1fr 1fr' : '1fr';

  // ---- background tone ----
  const mix = (a: number[], b: number[], t: number) =>
    `rgb(${Math.round(a[0] + (b[0] - a[0]) * t)},${Math.round(a[1] + (b[1] - a[1]) * t)},${Math.round(a[2] + (b[2] - a[2]) * t)})`;
  const tone = () => bgLevel() / 100;
  const checkerA = () => mix([13, 20, 36], [250, 251, 253], tone());
  const checkerB = () => mix([20, 29, 50], [222, 228, 238], tone());
  const previewBg = () => mix([8, 13, 26], [235, 239, 246], tone());
  const lightBoard = () => bgLevel() > 55;
  const gridInk = () => lightBoard() ? 'rgba(15,23,42,' : 'rgba(148,163,184,';
  const inkCape = () => lightBoard() ? '#b45309' : '#ffdf71';
  const inkWing = () => lightBoard() ? '#7e22ce' : '#c084fc';
  const inkBase = () => lightBoard() ? '#b45309' : '#ffdf71';
  const inkOver = () => lightBoard() ? '#0e7490' : '#55ffff';

  // ---- board refs / measurement ----
  let editHostEl: HTMLDivElement | null = null;
  let editCvEl: HTMLCanvasElement | null = null;
  let boardRO: ResizeObserver | null = null;
  let rootRO: ResizeObserver | null = null;

  const measure = () => {
    const host = editHostEl;
    if (!host || !host.isConnected) return;
    const cw = host.clientWidth;
    if (cw < 40) return;
    if (!autoFit()) { setScale(clamp(Math.round(manualZoom()), 2, 20)); return; }
    const sf = S();
    const availW = Math.max(64, cw - 2);
    const availH = Math.max(120, Math.floor(winH() * (sf.h > 40 ? 0.72 : 0.44)));
    setScale(clamp(Math.min(Math.floor(availW / sf.w), Math.floor(availH / sf.h)), 2, 14));
  };
  const attachHost = (el: HTMLDivElement) => {
    editHostEl = el;
    boardRO?.disconnect();
    boardRO = new ResizeObserver(() => measure());
    boardRO.observe(el);
    requestAnimationFrame(() => { measure(); setBoardReady(v => v + 1); });
  };
  const attachBoard = (el: HTMLCanvasElement) => {
    editCvEl = el;
    setBoardReady(v => v + 1);
    requestAnimationFrame(measure);
  };

  // ---- drawing board ----
  const rigSpecs = () => {
    if (activeId() === 'skin') {
      const L = skinLayout(model());
      const out: { spec: Spec; label: string; ink: string; tag: string; letters: Record<FaceName, string> }[] = [];
      for (const l of ['base', 'overlay'] as LayerId[])
        for (const p of PARTS) out.push({
          spec: L[layerKey(p, l)], label: PART_LABEL[p],
          ink: l === 'base' ? inkBase() : inkOver(), tag: l === 'base' ? 'IN' : 'OUT', letters: SKIN_LETTER
        });
      return out;
    }
    return [
      { spec: CAPE_SPEC, label: 'CAPE', ink: inkCape(), tag: '', letters: CAPE_LETTER },
      { spec: ELYTRA_SPEC, label: 'ELYTRA', ink: inkWing(), tag: '', letters: WING_LETTER }
    ];
  };

  const redraw = () => {
    const cv = editCvEl; if (!cv || !cv.isConnected) return;
    const sf = S(); const W = sf.w, H = sf.h; const s = scale();
    if (cv.width !== W * s || cv.height !== H * s) {
      cv.width = W * s; cv.height = H * s;
      cv.style.width = (W * s) + 'px'; cv.style.height = (H * s) + 'px';
    }
    const x = cv.getContext('2d')!;
    x.setTransform(1, 0, 0, 1, 0, 0);
    x.imageSmoothingEnabled = false;
    const a = checkerA(), b = checkerB();
    for (let j = 0; j < H; j += 4) for (let i = 0; i < W; i += 4) {
      x.fillStyle = ((i + j) / 4) % 2 === 0 ? a : b;
      x.fillRect(i * s, j * s, 4 * s, 4 * s);
    }
    x.drawImage(sf.cv, 0, 0, W * s, H * s);

    const fp = floatPos();
    if (fp && floatBuf) {
      const tmp = mkCanvas(floatBuf.width, floatBuf.height);
      tmp.getContext('2d')!.putImageData(floatBuf, 0, 0);
      x.drawImage(tmp, fp.x * s, fp.y * s, floatBuf.width * s, floatBuf.height * s);
    }
    if (gridOn() && s >= 5) {
      x.strokeStyle = gridInk() + '0.14)'; x.lineWidth = 1; x.beginPath();
      for (let i = 1; i < W; i++) { x.moveTo(i * s + .5, 0); x.lineTo(i * s + .5, H * s); }
      for (let j = 1; j < H; j++) { x.moveTo(0, j * s + .5); x.lineTo(W * s, j * s + .5); }
      x.stroke();
      x.strokeStyle = gridInk() + '0.32)'; x.beginPath();
      for (let i = 8; i < W; i += 8) { x.moveTo(i * s + .5, 0); x.lineTo(i * s + .5, H * s); }
      for (let j = 8; j < H; j += 8) { x.moveTo(0, j * s + .5); x.lineTo(W * s, j * s + .5); }
      x.stroke();
    }
    if (labelsOn() && s >= 6) {
      x.lineWidth = 1;
      for (const rs of rigSpecs()) {
        const rects = faceRects(rs.spec);
        x.strokeStyle = rs.ink; x.globalAlpha = 0.55;
        for (const f of FACE_NAMES) {
          const [u, v, w, h] = rects[f];
          x.strokeRect(u * s + .5, v * s + .5, w * s - 1, h * s - 1);
        }
        x.globalAlpha = 0.95;
        x.fillStyle = rs.ink;
        x.textAlign = 'center'; x.textBaseline = 'middle';
        for (const f of FACE_NAMES) {
          const [u, v, w, h] = rects[f];
          if (w * s < 14 || h * s < 10) continue;
          const txt = rs.letters[f];
          const fs = txt.length > 1
            ? Math.max(6, Math.round(s * (sf.id === 'skin' ? 0.6 : 0.42)))
            : Math.max(7, Math.round(s * (sf.id === 'skin' ? 0.9 : 0.68)));
          x.font = `bold ${fs}px ui-monospace, monospace`;
          x.fillText(txt, (u + w / 2) * s, (v + h / 2) * s);
        }
        x.textAlign = 'left'; x.textBaseline = 'top';
        x.font = `bold ${Math.max(6, Math.round(s * 0.58))}px ui-sans-serif, system-ui`;
        x.fillText(`${rs.tag ? rs.tag + ' ' : ''}${rs.label}`, rs.spec.x * s + 2, rs.spec.y * s + 1);
        x.globalAlpha = 1;
      }
    }
    if (sf.id === 'skin' && part() !== 'all') {
      const L = skinLayout(model());
      x.save(); x.strokeStyle = P(); x.lineWidth = 2.5;
      for (const l of ['base', 'overlay'] as LayerId[]) {
        const rects = faceRects(L[layerKey(part() as PartId, l)]);
        for (const f of FACE_NAMES) {
          const [u, v, w, h] = rects[f];
          x.strokeRect(u * s + 1.5, v * s + 1.5, w * s - 3, h * s - 3);
        }
      }
      x.restore();
    }
    if (sf.id === 'gear' && gearFocus() !== 'all') {
      const spec = gearFocus() === 'cape' ? CAPE_SPEC : ELYTRA_SPEC;
      const rects = faceRects(spec);
      x.save(); x.strokeStyle = P(); x.lineWidth = 2.5;
      for (const f of FACE_NAMES) {
        const [u, v, w, h] = rects[f];
        x.strokeRect(u * s + 1.5, v * s + 1.5, w * s - 3, h * s - 3);
      }
      x.restore();
    }
    const sl = sel();
    if (sl) {
      x.save();
      x.strokeStyle = lightBoard() ? '#0f172a' : '#ffffff';
      x.lineWidth = 2; x.setLineDash([6, 5]);
      x.lineDashOffset = -(Date.now() / 60) % 11;
      x.strokeRect(sl[0] * s + 1, sl[1] * s + 1, sl[2] * s - 2, sl[3] * s - 2);
      x.restore();
    }
    const hov = hoverPx();
    if (hov) {
      const t = tool();
      if (t === 'pencil' || t === 'fill' || t === 'lighten' || t === 'darken') {
        x.fillStyle = color(); x.fillRect(hov.x * s, hov.y * s, s, s);
      }
      const [r, g, bl] = hexToRgb(color());
      x.strokeStyle = `rgb(${255 - r},${255 - g},${255 - bl})`;
      x.lineWidth = 2; x.strokeRect(hov.x * s - 1, hov.y * s - 1, s + 2, s + 2);
      const m = mirrorMap[hov.y * sf.w + hov.x];
      if (mirror() && m >= 0) {
        x.strokeStyle = P();
        x.strokeRect((m % sf.w) * s + 1, Math.floor(m / sf.w) * s + 1, s - 2, s - 2);
      }
    }
  };

  createEffect(() => {
    pixVer(); scale(); gridOn(); labelsOn(); part(); gearFocus(); model(); mirror();
    hoverPx(); sel(); floatPos(); color(); tool(); bgLevel(); boardReady(); viewTab();
    redraw();
  });
  createEffect(() => {
    viewTab(); boardReady(); winH(); autoFit(); manualZoom(); rootW();
    requestAnimationFrame(measure);
  });
  createEffect(() => { activeId(); model(); mirror(); rebuildMirror(); });
  createEffect(() => {
    const t = viewTab();
    if (t === 'skin' || t === 'gear') { clearTransient(); syncHist(); setPart('all'); setGearFocus('all'); }
  });

  // ---- pointer on board ----
  let strokeOn = false;
  let lastPx: { x: number; y: number } | null = null;
  let marquee: { x: number; y: number } | null = null;
  let dragFloat: { dx: number; dy: number } | null = null;

  const pxFromEvent = (e: PointerEvent) => {
    const cv = editCvEl!; const r = cv.getBoundingClientRect();
    const s = scale(); const sf = S();
    return {
      x: clamp(Math.floor((e.clientX - r.left) / s), 0, sf.w - 1),
      y: clamp(Math.floor((e.clientY - r.top) / s), 0, sf.h - 1)
    };
  };
  const onDown = (e: PointerEvent) => {
    claimScope();
    if (!editCvEl) return;
    editCvEl.setPointerCapture(e.pointerId);
    const p = pxFromEvent(e);
    if (e.button === 2 || e.altKey) { if (pickAt(p.x, p.y)) rememberColor(); return; }
    if (e.button !== 0) return;
    const t = tool();
    if (t === 'picker') { if (pickAt(p.x, p.y)) { rememberColor(); setTool('pencil'); } return; }
    if (t === 'select') {
      const fp = floatPos();
      if (fp && floatBuf && inSel(p.x, p.y)) { dragFloat = { dx: p.x - fp.x, dy: p.y - fp.y }; return; }
      if (fp) { commitFloat(); setSel(null); return; }
      if (inSel(p.x, p.y)) { liftSelection(); dragFloat = { dx: p.x - sel()![0], dy: p.y - sel()![1] }; return; }
      marquee = p; setSel([p.x, p.y, 1, 1]); return;
    }
    pushUndo();
    if (t === 'fill') { floodFill(p.x, p.y); bump(); rememberColor(); return; }
    strokeOn = true; lastPx = p; paintAt(p.x, p.y); bump();
  };
  const onMove = (e: PointerEvent) => {
    if (!editCvEl) return;
    const p = pxFromEvent(e);
    const prev = hoverPx();
    if (!prev || prev.x !== p.x || prev.y !== p.y) setHoverPx(p);
    if (dragFloat && floatBuf) {
      const sf = S();
      const nx = clamp(p.x - dragFloat.dx, 0, sf.w - floatBuf.width);
      const ny = clamp(p.y - dragFloat.dy, 0, sf.h - floatBuf.height);
      setFloatPos({ x: nx, y: ny });
      setSel([nx, ny, floatBuf.width, floatBuf.height]);
      return;
    }
    if (marquee) {
      const x0 = Math.min(marquee.x, p.x), y0 = Math.min(marquee.y, p.y);
      setSel([x0, y0, Math.abs(p.x - marquee.x) + 1, Math.abs(p.y - marquee.y) + 1]);
      return;
    }
    if (!strokeOn || !lastPx) return;
    linePixels(lastPx.x, lastPx.y, p.x, p.y, (a, b) => paintAt(a, b));
    lastPx = p; bump();
  };
  const onUp = (e: PointerEvent) => {
    try { editCvEl?.releasePointerCapture(e.pointerId); } catch {}
    marquee = null; dragFloat = null;
    if (strokeOn) { strokeOn = false; lastPx = null; rememberColor(); }
  };
  const onWheel = (e: WheelEvent) => {
    e.preventDefault();
    const i = TOOLS.findIndex(t => t.id === tool());
    setTool(TOOLS[(i + (e.deltaY > 0 ? 1 : -1) + TOOLS.length) % TOOLS.length].id);
  };

  // ---- 3D preview ----
  let pvWrapEl: HTMLDivElement | null = null;
  let pvCvEl: HTMLCanvasElement | null = null;
  let yaw = 0.5, pitch = 0.12, yawT = 0.5, pitchT = 0.12, sc = 8, scT = 8;
  let drag3 = false, moved3 = 0, lx = 0, ly = 0;
  let raf = 0, lastT = 0;

  const rigBoxes = createMemo<Box3[]>(() => {
    viewTab(); model(); showOuter(); showBody(); gearView();
    if (activeId() === 'skin') return buildSkinBoxes(model(), showOuter());
    const ghost = showBody() ? buildSkinBoxes(model(), false).map(b => ({ ...b, ghost: true })) : [];
    const v = gearView();
    const wings = (v === 'elytra' || v === 'both') ? buildElytraBoxes() : [];
    const cape = (v === 'cape' || v === 'both') ? buildCapeBoxes(v === 'both' ? 6 : 0) : [];
    return [...ghost, ...cape, ...wings];
  });

  const poseAngles = (t: number): Record<string, { rx: number; rz: number; dy?: number }> => {
    const z0 = { rx: 0, rz: 0 };
    const breathe = Math.sin(t * 1.7) * 0.06;
    const skinIdle: Record<string, { rx: number; rz: number; dy?: number }> = {
      head: { rx: Math.sin(t * 0.9) * 0.04, rz: 0 }, body: z0,
      rightArm: { rx: breathe, rz: 0 }, leftArm: { rx: -breathe, rz: 0 },
      rightLeg: z0, leftLeg: z0
    };
    if (activeId() === 'skin') {
      const p = pose();
      if (p === 'walk') {
        const sw = Math.sin(t * 5) * 0.75;
        return {
          head: { rx: Math.sin(t * 2.5) * 0.06, rz: 0 }, body: z0,
          rightArm: { rx: -sw, rz: 0 }, leftArm: { rx: sw, rz: 0 },
          rightLeg: { rx: sw, rz: 0 }, leftLeg: { rx: -sw, rz: 0 }
        };
      }
      if (p === 'wave') return { ...skinIdle, head: { rx: 0, rz: 0.08 }, rightArm: { rx: 0, rz: -2.3 + Math.sin(t * 7) * 0.28 } };
      if (p === 'statue') return { head: z0, body: z0, rightArm: { rx: 0, rz: -1.57 }, leftArm: { rx: 0, rz: 1.57 }, rightLeg: z0, leftLeg: z0 };
      return skinIdle;
    }

    const v = gearView();
    const out: Record<string, { rx: number; rz: number; dy?: number }> = { ...skinIdle };

    if (v === 'elytra' || v === 'both') {
      const wp = wingPose();
      let rx = 15 * D2R, rz = 8 * D2R, dy = 0;
      if (wp === 'sneak') { rx = 40 * D2R; rz = 45 * D2R; dy = -3; }
      else if (wp === 'fly') { rx = 20 * D2R; rz = 90 * D2R; }
      else if (wp === 'flap') {
        const f = Math.sin(t * 4);
        rx = (20 + f * 7) * D2R;
        rz = (72 + f * 26) * D2R;
      }
      out.leftWing = { rx, rz: rz, dy };
      out.rightWing = { rx, rz: -rz, dy };
      if (wp === 'fly' || wp === 'flap') {
        out.rightLeg = { rx: 0.12, rz: -0.05 };
        out.leftLeg = { rx: 0.12, rz: 0.05 };
        out.rightArm = { rx: 0.2, rz: -0.12 };
        out.leftArm = { rx: 0.2, rz: 0.12 };
      }
    }
    if (v === 'cape' || v === 'both') {
      const cp = capePose();
      let rx = CAPE_TILT, rz = 0, dy = 0;
      if (cp === 'walk') { rx = CAPE_TILT + Math.abs(Math.sin(t * 3)) * 0.34; rz = Math.sin(t * 1.6) * 0.05; }
      else if (cp === 'sneak') { rx = 0.52; dy = -2; }
      else if (cp === 'gust') { rx = CAPE_TILT + 0.28 + Math.sin(t * 3) * 0.24; rz = Math.sin(t * 2.2) * 0.13; }
      out.cape = { rx, rz, dy };
    }
    return out;
  };

  const render3D = (t: number) => {
    raf = requestAnimationFrame(render3D);
    const cv = pvCvEl, wrap = pvWrapEl;
    if (!cv || !wrap || !cv.isConnected) { lastT = t; return; }
    const dt = Math.min(0.05, (t - lastT) / 1000 || 0.016); lastT = t;
    if (autoRotate() && !drag3) yawT += spinSpeed() * dt;
    yaw += (yawT - yaw) * 0.16; pitch += (pitchT - pitch) * 0.16;
    scT = pvZoom(); sc += (scT - sc) * 0.2;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const cw = wrap.clientWidth || 260;
    const ch = activeId() === 'skin' ? 270 : 280;
    if (cv.width !== Math.round(cw * dpr) || cv.height !== Math.round(ch * dpr)) {
      cv.width = Math.round(cw * dpr); cv.height = Math.round(ch * dpr);
      cv.style.width = cw + 'px'; cv.style.height = ch + 'px';
    }
    const ctx = cv.getContext('2d')!;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, cv.width, cv.height);
    ctx.imageSmoothingEnabled = false;

    const cx = cv.width / 2, cy = cv.height / 2 + 14 * dpr;
    const s = sc * dpr;
    const cyaw = Math.cos(yaw), syaw = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
    const rot = (p: V3): V3 => {
      const [x, y, z] = p;
      const x1 = x * cyaw + z * syaw, z1 = -x * syaw + z * cyaw;
      return [x1, y * cp - z1 * sp, y * sp + z1 * cp];
    };
    const proj = (p: V3) => ({ x: cx + p[0] * s, y: cy - (p[1] - 16) * s, z: p[2] });
    const time = t / 1000;
    const ang = poseAngles(time);
    const la = lightAngle() * Math.PI / 180;
    const Ld: V3 = [Math.sin(la), 0.55, Math.cos(la)];
    const Ll = Math.hypot(Ld[0], Ld[1], Ld[2]); Ld[0] /= Ll; Ld[1] /= Ll; Ld[2] /= Ll;
    const ghostA = clamp(bodyAlpha() / 100, 0.08, 1);

    interface DF {
      box: Box3; rect: Rect; pts: { x: number; y: number; z: number }[];
      depth: number; shade: number; back: boolean;
    }
    const out: DF[] = [];
    for (const box of rigBoxes()) {
      const a = ang[box.part] || { rx: 0, rz: 0 };
      const dy = a.dy || 0;
      const rotOnly = (v: V3): V3 => {
        let [x, y, z] = v;
        const doZ = () => { if (a.rz) { const c = Math.cos(a.rz), sn = Math.sin(a.rz); const nx = x * c - y * sn, ny = x * sn + y * c; x = nx; y = ny; } };
        const doX = () => { if (a.rx) { const c = Math.cos(a.rx), sn = Math.sin(a.rx); const ny = y * c - z * sn, nz = y * sn + z * c; y = ny; z = nz; } };
        if (box.order === 'xz') { doX(); doZ(); } else { doZ(); doX(); }
        return [x, y, z];
      };
      const limb = (p: V3): V3 => {
        if (!box.pivot || (!a.rx && !a.rz)) return [p[0], p[1] + dy, p[2]];
        const [px, py, pz] = box.pivot;
        const r = rotOnly([p[0] - px, p[1] - py, p[2] - pz]);
        return [r[0] + px, r[1] + py + dy, r[2] + pz];
      };
      for (const f of box.faces) {
        const n = rot(rotOnly(f.normal));
        const back = n[2] <= 0.0001;
        // Cape + elytra are DOUBLE SIDED - never culled, at any angle.
        if (back && !box.doubleSided) continue;
        const pts = f.corners.map(c => proj(rot(limb([c[0] + box.pos[0], c[1] + box.pos[1], c[2] + box.pos[2]]))));
        const nx = back ? -n[0] : n[0], ny = back ? -n[1] : n[1], nz = back ? -n[2] : n[2];
        const dot = Math.max(0, nx * Ld[0] + ny * Ld[1] + nz * Ld[2]);
        const depth = (pts[0].z + pts[1].z + pts[2].z + pts[3].z) / 4 - (back ? 0.004 : 0);
        out.push({ box, rect: f.rect, pts, depth, shade: 0.58 + 0.42 * dot, back });
      }
    }
    out.sort((a, b) => a.depth - b.depth);
    const sel2 = part();
    const focus = gearFocus();
    for (const f of out) {
      const [u, v, w, h] = f.rect;
      const src = SURF[f.box.src].cv;
      scratchX.setTransform(1, 0, 0, 1, 0, 0);
      scratchX.globalCompositeOperation = 'source-over';
      scratchX.globalAlpha = 1;
      scratchX.clearRect(0, 0, 64, 64);
      scratchX.imageSmoothingEnabled = false;
      scratchX.drawImage(src, u, v, w, h, 0, 0, w, h);
      scratchX.globalCompositeOperation = 'source-atop';
      scratchX.fillStyle = `rgba(4,8,18,${(1 - f.shade) * 0.45})`;
      scratchX.fillRect(0, 0, w, h);
      scratchX.globalCompositeOperation = 'source-over';
      const p0 = f.pts[0], p1 = f.pts[1], p3 = f.pts[3];
      ctx.globalAlpha = f.box.ghost ? ghostA : 1;
      ctx.setTransform((p1.x - p0.x) / w, (p1.y - p0.y) / w, (p3.x - p0.x) / h, (p3.y - p0.y) / h, p0.x, p0.y);
      ctx.drawImage(scratch, 0, 0, w, h, 0, 0, w, h);
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalAlpha = 1;
      const isSkinHit = activeId() === 'skin' && sel2 !== 'all' && f.box.part === sel2 && f.box.layer === 'base';
      const isGearHit = activeId() === 'gear' && focus !== 'all' && !f.box.ghost && !f.back &&
        ((focus === 'cape' && f.box.part === 'cape') || (focus === 'elytra' && f.box.part !== 'cape'));
      if (isSkinHit || isGearHit) {
        ctx.strokeStyle = P(); ctx.lineWidth = 1.5 * dpr;
        ctx.beginPath(); ctx.moveTo(f.pts[0].x, f.pts[0].y);
        for (let i = 1; i < 4; i++) ctx.lineTo(f.pts[i].x, f.pts[i].y);
        ctx.closePath(); ctx.stroke();
      }
    }
    (cv as any).__faces = out.filter(f => !f.back);
  };

  const hitPart = (cx2: number, cy2: number): string | null => {
    if (!pvCvEl) return null;
    const r = pvCvEl.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const x = (cx2 - r.left) * dpr, y = (cy2 - r.top) * dpr;
    const faces: any[] = (pvCvEl as any).__faces || [];
    for (let i = faces.length - 1; i >= 0; i--) {
      const f = faces[i]; if (f.box.ghost) continue;
      const p = f.pts;
      let inside = false;
      for (let a = 0, b = 3; a < 4; b = a++) {
        if ((p[a].y > y) !== (p[b].y > y) && x < ((p[b].x - p[a].x) * (y - p[a].y)) / (p[b].y - p[a].y) + p[a].x) inside = !inside;
      }
      if (inside) return f.box.part;
    }
    return null;
  };
  const onPvDown = (e: PointerEvent) => { claimScope(); pvCvEl?.setPointerCapture(e.pointerId); drag3 = true; moved3 = 0; lx = e.clientX; ly = e.clientY; };
  const onPvMove = (e: PointerEvent) => {
    if (!drag3) return;
    const dx = e.clientX - lx, dy = e.clientY - ly;
    moved3 += Math.abs(dx) + Math.abs(dy); lx = e.clientX; ly = e.clientY;
    yawT += dx * 0.011;
    pitchT = clamp(pitchT + dy * 0.011, -1.5, 1.5);
  };
  const onPvUp = (e: PointerEvent) => {
    try { pvCvEl?.releasePointerCapture(e.pointerId); } catch {}
    if (drag3 && moved3 < 5) {
      const p = hitPart(e.clientX, e.clientY);
      if (p) {
        if (activeId() === 'skin') setPart(cur => cur === p ? 'all' : (p as PartId));
        else {
          const region: GearFocus = p === 'cape' ? 'cape' : 'elytra';
          setGearFocus(cur => cur === region ? 'all' : region);
        }
      }
    }
    drag3 = false;
  };
  const onPvWheel = (e: WheelEvent) => { e.preventDefault(); setPvZoom(z => clamp(z * Math.exp(-e.deltaY * 0.0012), 3, 20)); };
  const setCam = (where: 'back' | 'front' | 'side' | 'top') => {
    if (where === 'back') { yawT = Math.PI; pitchT = 0.1; }
    else if (where === 'front') { yawT = 0; pitchT = 0.1; }
    else if (where === 'side') { yawT = Math.PI / 2; pitchT = 0.1; }
    else { yawT = Math.PI; pitchT = 1.05; }
  };
  const resetView = () => {
    if (activeId() === 'gear') { yawT = Math.PI; pitchT = 0.1; setPvZoom(7); }
    else { yawT = 0.5; pitchT = 0.12; setPvZoom(8); }
  };

  // ---- keyboard scope ----
  const claimScope = () => { try { (window as any).__wtHistoryScope = 'skin'; } catch {} };
  const mine = () => { try { return (window as any).__wtHistoryScope === 'skin'; } catch { return true; } };
  const typing = (t: EventTarget | null) => {
    const el = t as HTMLElement | null; if (!el || !el.tagName) return false;
    const tag = el.tagName.toUpperCase();
    if (tag === 'TEXTAREA' || tag === 'SELECT' || (el as any).isContentEditable) return true;
    if (tag === 'INPUT') { const ty = String((el as HTMLInputElement).type || 'text').toLowerCase(); return !['number', 'range', 'checkbox', 'button', 'color'].includes(ty); }
    return false;
  };

  onMount(() => {
    claimScope();
    rebuildMirror(); syncHist();
    const measureRoot = () => setRootW(rootRef?.clientWidth || 1400);
    measureRoot();
    rootRO = new ResizeObserver(measureRoot);
    if (rootRef) rootRO.observe(rootRef);
    measure();
    if (raf) cancelAnimationFrame(raf);
    raf = requestAnimationFrame(render3D);

    const onResize = () => { setWinH(window.innerHeight); measure(); };
    window.addEventListener('resize', onResize);
    const ants = setInterval(() => { if (sel() && editCvEl?.isConnected) redraw(); }, 90);

    const onKey = (e: KeyboardEvent) => {
      if (!mine()) return;
      const k = e.key.toLowerCase();
      if ((e.ctrlKey || e.metaKey) && !e.altKey) {
        if (k === 'z' || k === 'y') {
          if (typing(e.target)) return;
          e.preventDefault(); e.stopPropagation();
          if (k === 'y' || e.shiftKey) doRedo(); else doUndo();
          return;
        }
        if (viewTab() === 'banner' || viewTab() === 'library') return;
        if (typing(e.target)) return;
        if (k === 'c') { e.preventDefault(); copySel(); return; }
        if (k === 'x') { e.preventDefault(); cutSel(); return; }
        if (k === 'v') { e.preventDefault(); pasteClip(); return; }
        if (k === 'a') { e.preventDefault(); const sf = S(); setTool('select'); setSel([0, 0, sf.w, sf.h]); return; }
        if (k === 's') { e.preventDefault(); openSave(); return; }
        return;
      }
      if (typing(e.target)) return;
      if (viewTab() === 'banner' || viewTab() === 'library') return;
      if (e.key === 'Enter') { commitFloat(); return; }
      if (e.key === 'Escape') { commitFloat(); setSel(null); return; }
      if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); deleteSel(); return; }
      const map: Record<string, ToolId> = { b: 'pencil', p: 'pencil', e: 'eraser', f: 'fill', g: 'fill', i: 'picker', l: 'lighten', d: 'darken', s: 'select' };
      const t = map[k];
      if (t) { setTool(t); return; }
      if (k === 'm') setMirror(v => !v);
      if (k === 't') setLabelsOn(v => !v);
    };
    const onMD = (e: MouseEvent) => {
      if ((e.button === 3 || e.button === 4) && mine()) {
        e.preventDefault(); e.stopPropagation();
        if (e.button === 3) doUndo(); else doRedo();
      }
    };
    const block = (e: MouseEvent) => { if ((e.button === 3 || e.button === 4) && mine()) { e.preventDefault(); e.stopPropagation(); } };
    window.addEventListener('keydown', onKey, true);
    window.addEventListener('mousedown', onMD, true);
    window.addEventListener('mouseup', block, true);
    window.addEventListener('auxclick', block, true);
    onCleanup(() => {
      cancelAnimationFrame(raf); raf = 0;
      rootRO?.disconnect(); boardRO?.disconnect();
      clearInterval(ants);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('keydown', onKey, true);
      window.removeEventListener('mousedown', onMD, true);
      window.removeEventListener('mouseup', block, true);
      window.removeEventListener('auxclick', block, true);
    });
  });

  // ---- file import ----
  let fileInput!: HTMLInputElement;
  const onImportFile = (file: File) => {
    if (!file) return;
    const target = activeId();
    const img = new Image();
    img.onload = () => {
      if (applyImage(img, target)) {
        if (target === 'skin') { setLoadedSkinId(null); setSkinName(file.name.replace(/\.png$/i, '')); setViewTab('skin'); }
        else { setLoadedGearId(null); setGearName(file.name.replace(/\.png$/i, '')); setViewTab('gear'); }
        showToast(`${target === 'skin' ? 'Skin' : 'Cape + elytra'} PNG imported.`, 'success');
      } else {
        setAlertMsg(target === 'skin'
          ? 'That PNG is not a Minecraft skin. Expected 64×64 (or legacy 64×32).'
          : 'A cape + elytra sheet must be exactly 64×32 pixels.');
      }
      URL.revokeObjectURL(img.src);
    };
    img.onerror = () => setAlertMsg('Could not read that image file.');
    img.src = URL.createObjectURL(file);
  };
  const doExport = () => {
    commitFloat();
    const sf = S();
    const nm = sf.id === 'skin' ? skinName() : gearName();
    download(surfaceDataUrl(sf, exportScale()), `${safeName(nm || sf.id)}${exportScale() > 1 ? '@' + exportScale() + 'x' : ''}.png`);
    showToast(`Exported ${sf.w}×${sf.h}${exportScale() > 1 ? ` at ${exportScale()}×` : ''}.`, 'success');
  };
  const doBlank = () => {
    pushUndo();
    const sf = S();
    sf.ctx.clearRect(0, 0, sf.w, sf.h);
    clearTransient();
    if (sf.id === 'skin') { setLoadedSkinId(null); setSkinName(''); }
    else { setLoadedGearId(null); setGearName(''); }
    bump();
  };

  // ---- banner actions ----
  const addLayer = (pattern: string) => {
    bannerCommit();
    const last = bLayers()[bLayers().length - 1];
    const col = last && last.color !== bBase() ? last.color : (bBase() === 'LIME' ? 'WHITE' : 'LIME');
    setBLayers(l => [...l, { pattern, color: col }]);
    setBSelected(bLayers().length - 1);
  };
  const patchLayer = (i: number, patch: Partial<BLayer>) => {
    bannerCommit();
    setBLayers(l => l.map((x, k) => k === i ? { ...x, ...patch } : x));
  };
  const removeLayer = (i: number) => {
    bannerCommit();
    setBLayers(l => l.filter((_, k) => k !== i));
    setBSelected(s => clamp(s, 0, Math.max(0, bLayers().length - 1)));
  };
  const duplicateLayer = (i: number) => {
    bannerCommit();
    setBLayers(l => { const n = [...l]; n.splice(i + 1, 0, { ...l[i] }); return n; });
    setBSelected(i + 1);
  };
  const moveLayer = (from: number, to: number) => {
    if (to < 0 || to >= bLayers().length || from === to) return;
    bannerCommit();
    setBLayers(l => { const n = [...l]; const [it] = n.splice(from, 1); n.splice(to, 0, it); return n; });
    setBSelected(to);
  };
  const setBase = (c: string) => { bannerCommit(); setBBase(c); };
  const randomBanner = () => {
    bannerCommit();
    const pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];
    const base = pick(DYES).name;
    const pool = BANNER_PATTERNS.filter(p => !p.special || Math.random() < 0.35);
    const n = 2 + Math.floor(Math.random() * 4);
    const cols = DYES.map(d => d.name).filter(c => c !== base);
    const layers: BLayer[] = [];
    for (let i = 0; i < n; i++) layers.push({ pattern: pick(pool).id, color: pick(cols) });
    batch(() => { setBBase(base); setBLayers(layers); setBSelected(0); });
    showToast('Rolled a random banner.', 'info');
  };
  const clearBanner = () => { bannerCommit(); setBLayers([]); setBSelected(0); };
  const resetBanner = () => {
    bannerCommit();
    batch(() => { setBBase('WHITE'); setBLayers(DEFAULT_BANNER()); setBSelected(0); });
    showToast('Default banner restored.', 'success');
  };
  const exportBanner = async () => {
    const url = await rasterizeBanner(bBase(), bLayers(), exportScale());
    if (!url) { setAlertMsg('Banner mask images could not be loaded from /wynncraft/banner/.'); return; }
    download(url, `${safeName(bName() || 'banner')}${exportScale() > 1 ? '@' + exportScale() + 'x' : ''}.png`);
    showToast('Banner PNG exported.', 'success');
  };
  const copyText = (txt: string, msg: string) => {
    try { navigator.clipboard.writeText(txt); showToast(msg, 'success'); }
    catch { setAlertMsg('Clipboard unavailable - select the text and copy manually.'); }
  };
  const importRecipe = () => {
    try {
      const d = JSON.parse(recipeText());
      const base = String(d.base || 'WHITE').toUpperCase();
      const layers = (Array.isArray(d.layers) ? d.layers : [])
        .filter((l: any) => l && P_BY_ID[String(l.pattern)])
        .map((l: any) => ({ pattern: String(l.pattern), color: String(l.color || 'WHITE').toUpperCase(), hidden: !!l.hidden }));
      bannerCommit();
      batch(() => {
        setBBase(DYE_HEX[base] ? base : 'WHITE');
        setBLayers(layers);
        setBSelected(0);
        if (d.name) setBName(String(d.name));
      });
      setRecipeOpen(false); setRecipeText('');
      showToast('Banner recipe imported.', 'success');
    } catch { setAlertMsg('That is not a valid banner recipe JSON.'); }
  };

  // ---- library ----
  type LibItem = { key: string; kind: 'skin' | 'banner' | 'gear'; id: string; name: string; folder: string; at: number; data: any };
  const allItems = createMemo<LibItem[]>(() => {
    const out: LibItem[] = [];
    for (const s of skins()) out.push({ key: 'skin:' + s.id, kind: 'skin', id: s.id, name: s.name || 'Untitled', folder: (s.folder || '').trim(), at: new Date(s.updatedAt || s.createdAt || 0).getTime(), data: s });
    for (const c of capes()) out.push({ key: 'gear:' + c.id, kind: 'gear', id: c.id, name: c.name || 'Untitled', folder: (c.folder || '').trim(), at: new Date(c.updatedAt || c.createdAt || 0).getTime(), data: c });
    for (const b of banners()) out.push({ key: 'banner:' + b.id, kind: 'banner', id: b.id, name: b.name || 'Untitled', folder: (b.folder || '').trim(), at: new Date(b.updatedAt || b.createdAt || 0).getTime(), data: b });
    return out;
  });
  const kindItems = createMemo(() => libKind() === 'all' ? allItems() : allItems().filter(i => i.kind === libKind()));
  const folders = createMemo<string[]>(() => {
    const s = new Set<string>(); let uncat = false;
    for (const i of kindItems()) { if (i.folder) s.add(i.folder); else uncat = true; }
    const arr = Array.from(s).sort(); if (uncat) arr.unshift(''); return arr;
  });
  createEffect(() => { const f = folders(); if (f.length && !f.includes(libFolder())) setLibFolder(f[0] ?? ''); });
  const shown = createMemo(() => {
    const q = libSearch().trim().toLowerCase();
    return kindItems()
      .filter(i => i.folder === libFolder())
      .filter(i => !q || i.name.toLowerCase().includes(q))
      .sort((a, b) => b.at - a.at);
  });
  const togglePick = (key: string) => setPicked(p => p.includes(key) ? p.filter(x => x !== key) : [...p, key]);
  const clearPicked = () => setPicked([]);
  createEffect(() => { libKind(); libFolder(); setPicked([]); });

  const persist = async (patch: any) => { await props.saveProfile(patch); };
  const deleteItems = async (keys: string[]) => {
    const ids = new Set(keys);
    await persist({
      skins: skins().filter(s => !ids.has('skin:' + s.id)),
      capes: capes().filter(c => !ids.has('gear:' + c.id)),
      banners: banners().filter(b => !ids.has('banner:' + b.id))
    });
    for (const k of keys) {
      const id = k.split(':')[1];
      if (loadedSkinId() === id) setLoadedSkinId(null);
      if (loadedGearId() === id) setLoadedGearId(null);
      if (loadedBannerId() === id) setLoadedBannerId(null);
    }
    setPicked([]);
  };
  const openItem = (i: LibItem) => {
    if (i.kind === 'banner') {
      bannerCommit();
      batch(() => {
        setBBase(String(i.data.base || 'WHITE').toUpperCase());
        setBLayers(Array.isArray(i.data.layers) ? i.data.layers : []);
        setBName(i.data.name || ''); setBFolder(i.data.folder || '');
        setLoadedBannerId(i.data.id); setBSelected(0);
      });
      bPresent = bannerSnap();
      setViewTab('banner');
      showToast(`Banner "${i.data.name}" loaded.`, 'success');
      return;
    }
    const img = new Image();
    img.onload = () => {
      const target: SurfaceId = i.kind === 'skin' ? 'skin' : 'gear';
      if (!applyImage(img, target)) { setAlertMsg('That saved texture is damaged or the wrong size.'); return; }
      if (target === 'skin') {
        setModel(i.data.model === 'slim' ? 'slim' : 'classic');
        setSkinName(i.data.name || ''); setSkinFolder(i.data.folder || ''); setLoadedSkinId(i.data.id);
        setViewTab('skin');
      } else {
        setGearName(i.data.name || ''); setGearFolder(i.data.folder || ''); setLoadedGearId(i.data.id);
        setViewTab('gear');
      }
      setPart('all'); setGearFocus('all');
      resetView();
      showToast(`"${i.data.name}" loaded.`, 'success');
    };
    img.src = i.data.dataUrl;
  };
  const duplicateItem = async (i: LibItem) => {
    const now = new Date().toISOString();
    const name = i.name + ' copy';
    if (i.kind === 'skin') await persist({ skins: [...skins(), { ...i.data, id: 'skin_' + Date.now(), name, createdAt: now, updatedAt: now }] });
    else if (i.kind === 'banner') await persist({ banners: [...banners(), { ...i.data, id: 'banner_' + Date.now(), name, createdAt: now, updatedAt: now }] });
    else await persist({ capes: [...capes(), { ...i.data, id: 'gear_' + Date.now(), kind: 'gear', name, createdAt: now, updatedAt: now }] });
    showToast('Duplicated.', 'success');
  };
  const exportItem = async (i: LibItem) => {
    if (i.kind === 'banner') {
      const url = await rasterizeBanner(i.data.base, i.data.layers || [], exportScale());
      if (!url) { setAlertMsg('Banner mask images could not be loaded.'); return; }
      download(url, `${safeName(i.name)}.png`);
    } else download(i.data.dataUrl, `${safeName(i.name)}.png`);
  };

  // ---- save / edit ----
  const openSave = () => {
    const t = viewTab();
    if (t === 'banner') {
      const ex = loadedBannerId() ? banners().find(b => b.id === loadedBannerId()) : null;
      setSaveKind('banner');
      setDraftName(ex?.name || bName() || '');
      setDraftFolder(ex?.folder ?? bFolder());
      setSaveMode(ex ? 'update' : 'new');
      setSaveOpen(true);
      return;
    }
    if (t !== 'skin' && t !== 'gear') return;
    commitFloat();
    if (activeId() === 'skin') {
      const ex = loadedSkinId() ? skins().find(s => s.id === loadedSkinId()) : null;
      setSaveKind('skin');
      setDraftName(ex?.name || skinName() || '');
      setDraftFolder(ex?.folder ?? skinFolder());
      setSaveMode(ex ? 'update' : 'new');
    } else {
      const ex = loadedGearId() ? capes().find(c => c.id === loadedGearId()) : null;
      setSaveKind('gear');
      setDraftName(ex?.name || gearName() || '');
      setDraftFolder(ex?.folder ?? gearFolder());
      setSaveMode(ex ? 'update' : 'new');
    }
    setSaveOpen(true);
  };
  const doSave = async (mode: 'new' | 'update') => {
    const name = draftName().trim();
    if (!name) { setAlertMsg('Give it a name first.'); return; }
    const folder = draftFolder().trim();
    const now = new Date().toISOString();
    const kind = saveKind();
    try {
      if (kind === 'banner') {
        const payload = { base: bBase(), layers: JSON.parse(JSON.stringify(bLayers())) };
        if (mode === 'update' && loadedBannerId()) {
          await persist({ banners: banners().map(b => b.id === loadedBannerId() ? { ...b, name, folder, ...payload, updatedAt: now } : b) });
        } else {
          const e = { id: 'banner_' + Date.now(), name, folder, ...payload, createdAt: now, updatedAt: now };
          await persist({ banners: [...banners(), e] });
          setLoadedBannerId(e.id);
        }
        setBName(name); setBFolder(folder);
      } else if (kind === 'skin') {
        const dataUrl = SURF.skin.cv.toDataURL('image/png');
        if (mode === 'update' && loadedSkinId()) {
          await persist({ skins: skins().map(s => s.id === loadedSkinId() ? { ...s, name, folder, model: model(), dataUrl, updatedAt: now } : s) });
        } else {
          const e = { id: 'skin_' + Date.now(), name, folder, model: model(), dataUrl, createdAt: now, updatedAt: now };
          await persist({ skins: [...skins(), e] });
          setLoadedSkinId(e.id);
        }
        setSkinName(name); setSkinFolder(folder);
      } else {
        const dataUrl = SURF.gear.cv.toDataURL('image/png');
        if (mode === 'update' && loadedGearId()) {
          await persist({ capes: capes().map(c => c.id === loadedGearId() ? { ...c, name, folder, kind: 'gear', dataUrl, updatedAt: now } : c) });
        } else {
          const e = { id: 'gear_' + Date.now(), name, folder, kind: 'gear', dataUrl, createdAt: now, updatedAt: now };
          await persist({ capes: [...capes(), e] });
          setLoadedGearId(e.id);
        }
        setGearName(name); setGearFolder(folder);
      }
      showToast(`"${name}" saved to your profile.`, 'success');
      setSaveOpen(false);
    } catch (e: any) {
      setAlertMsg('Could not save: ' + (e?.message || 'unknown error'));
    }
  };
  const saveEdit = async () => {
    const t = editTarget(); if (!t) return;
    const name = editName().trim(); if (!name) return;
    const folder = editFolder().trim();
    const now = new Date().toISOString();
    if (t.kind === 'skin') await persist({ skins: skins().map(s => s.id === t.id ? { ...s, name, folder, updatedAt: now } : s) });
    else if (t.kind === 'banner') await persist({ banners: banners().map(b => b.id === t.id ? { ...b, name, folder, updatedAt: now } : b) });
    else await persist({ capes: capes().map(c => c.id === t.id ? { ...c, name, folder, updatedAt: now } : c) });
    if (loadedSkinId() === t.id) { setSkinName(name); setSkinFolder(folder); }
    if (loadedGearId() === t.id) { setGearName(name); setGearFolder(folder); }
    if (loadedBannerId() === t.id) { setBName(name); setBFolder(folder); }
    setEditOpen(false);
    showToast('Renamed.', 'success');
  };

  // ---- derived UI ----
  const surfaceLabel = () => activeId() === 'skin' ? 'Skin' : 'Cape & Elytra';
  const currentName = () => activeId() === 'skin' ? skinName() : gearName();
  const currentFolder = () => activeId() === 'skin' ? skinFolder() : gearFolder();
  const currentLoaded = () => activeId() === 'skin' ? loadedSkinId() : loadedGearId();
  const seg = (on: boolean) => on
    ? { 'border-color': `${P()}88`, background: `${P()}1f`, color: '#fff' }
    : { 'border-color': '#1e293b', background: '#020617', color: '#94a3b8' };
  const toolBtn = 'flex items-center justify-center gap-1 px-2 py-1.5 rounded-lg border border-[#334155] bg-[#020617] text-[10px] font-bold text-slate-300 hover:text-white hover:border-slate-500 transition-colors disabled:opacity-35';
  const modalBtn = 'px-4 py-2 text-xs font-bold bg-[#111827] border border-[#334155] rounded-lg hover:bg-[#1e293b] text-white transition-colors';
  const filteredPatterns = createMemo(() => {
    const q = bSearch().trim().toLowerCase();
    return BANNER_PATTERNS.filter(p => !q || p.label.toLowerCase().includes(q) || p.id.includes(q) || p.code === q);
  });
  const selLayer = () => bLayers()[bSelected()] || null;
  const visibleCount = () => bLayers().filter(l => !l.hidden).length;

  return (
    <div ref={rootRef} class="w-full flex flex-col gap-5 pb-14 font-sans"
      onPointerEnter={claimScope} onPointerDown={claimScope} onFocusIn={claimScope}>
      <KitStyles />
      <style>{`
        .skin-scroll::-webkit-scrollbar{width:9px;height:9px}
        .skin-scroll::-webkit-scrollbar-track{background:#080d18;border-radius:8px}
        .skin-scroll::-webkit-scrollbar-thumb{background:${P()};border-radius:8px;border:2px solid #080d18}
        .skin-scroll::-webkit-scrollbar-thumb:hover{background:#22d3ee}
        .skin-range{-webkit-appearance:none;appearance:none;height:5px;border-radius:3px;background:#1e293b;outline:none;cursor:pointer}
        .skin-range::-webkit-slider-thumb{-webkit-appearance:none;width:14px;height:14px;border-radius:50%;background:${P()};border:2px solid #0b1120;cursor:pointer}
        .skin-range::-moz-range-thumb{width:12px;height:12px;border-radius:50%;background:${P()};border:2px solid #0b1120;cursor:pointer}
        .tone-range{-webkit-appearance:none;appearance:none;height:6px;border-radius:4px;outline:none;cursor:pointer;
          background:linear-gradient(90deg,#0b1120,#334155 45%,#94a3b8 72%,#f8fafc)}
        .tone-range::-webkit-slider-thumb{-webkit-appearance:none;width:16px;height:16px;border-radius:50%;background:#fff;border:3px solid ${P()};cursor:pointer}
        .tone-range::-moz-range-thumb{width:14px;height:14px;border-radius:50%;background:#fff;border:3px solid ${P()};cursor:pointer}
        .lay-row{transition:background .12s,border-color .12s,transform .12s}
        .lay-row.dragover{border-color:${P()};transform:translateY(-1px)}
      `}</style>

      <input ref={fileInput} type="file" accept="image/png" class="hidden"
        onChange={e => { const f = e.currentTarget.files?.[0]; if (f) onImportFile(f); e.currentTarget.value = ''; }} />

      {/* ---------------- MODALS ---------------- */}
      <Show when={alertMsg()}>
        <div class="fixed inset-0 z-[300] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4" onClick={() => setAlertMsg(null)}>
          <div class="bg-[#0f172a] border border-amber-500/40 rounded-2xl p-6 shadow-2xl flex flex-col gap-4 w-full max-w-sm" onClick={e => e.stopPropagation()}>
            <h3 class="text-white font-black tracking-widest uppercase text-sm flex items-center gap-2"><AlertTriangle size={17} class="text-amber-400" /> Notice</h3>
            <p class="text-sm text-slate-300 leading-relaxed">{alertMsg()}</p>
            <div class="flex justify-end pt-3 border-t border-[#1e293b]"><button class={modalBtn} onClick={() => setAlertMsg(null)}>OK</button></div>
          </div>
        </div>
      </Show>

      <Show when={saveOpen()}>
        <div class="fixed inset-0 z-[300] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4" onClick={() => setSaveOpen(false)}>
          <div class="bg-[#0f172a] border border-[#334155] rounded-2xl p-6 shadow-2xl flex flex-col gap-4 w-full max-w-sm" onClick={e => e.stopPropagation()}>
            <div class="flex items-center justify-between">
              <h3 class="text-white font-black tracking-widest uppercase text-sm">
                Save {saveKind() === 'gear' ? 'cape + elytra' : saveKind()}
              </h3>
              <button onClick={() => setSaveOpen(false)} class="text-slate-400 hover:text-white"><X size={18} /></button>
            </div>
            <div class="flex items-center gap-3 rounded-xl border border-[#1e293b] bg-[#020617] p-3">
              <Show when={saveKind() === 'banner'} fallback={
                <Show when={saveKind() === 'skin'} fallback={
                  <img src={SURF.gear.cv.toDataURL('image/png')} class="w-[88px] rounded border border-[#1e293b]" style={{ 'image-rendering': 'pixelated' }} />
                }>
                  <HeadThumb size={48} />
                </Show>
              }>
                <BannerFlag base={bBase} layers={bLayers} w={() => 40} />
              </Show>
              <div class="min-w-0">
                <span class="text-[11px] font-bold text-white block truncate">{draftName() || 'Untitled'}</span>
                <span class="text-[9px] font-black uppercase tracking-widest text-slate-500">
                  {saveKind() === 'banner' ? `${visibleCount()} patterns` : saveKind() === 'skin' ? `${model()} · 64 × 64` : '64 × 32 · one sheet'}
                </span>
              </div>
            </div>
            <input type="text" placeholder="Name" value={draftName()} onInput={e => setDraftName(e.currentTarget.value)} autofocus
              class="w-full bg-[#020617] border border-[#334155] rounded-lg px-3 py-2.5 text-sm font-bold text-white outline-none focus:border-slate-400" />
            <div class="flex flex-wrap gap-2">
              <button onClick={() => setDraftFolder('')} class="px-3 py-1.5 text-xs font-bold rounded-lg border" style={seg(draftFolder() === '')}>Uncategorized</button>
              <For each={Array.from(new Set(allItems().map(i => i.folder).filter(Boolean))).sort()}>{f => (
                <button onClick={() => setDraftFolder(f)} class="px-3 py-1.5 text-xs font-bold rounded-lg border" style={seg(draftFolder() === f)}>{f}</button>
              )}</For>
            </div>
            <input type="text" placeholder="Or type a new folder…" value={draftFolder()} onInput={e => setDraftFolder(e.currentTarget.value)}
              class="w-full bg-[#020617] border border-[#334155] rounded-lg px-3 py-2 text-sm text-white outline-none focus:border-slate-400" />
            <div class="flex flex-col gap-2 pt-3 border-t border-[#1e293b]">
              <Show when={saveMode() === 'update'}>
                <button class="px-4 py-2 text-xs font-bold rounded-lg bg-emerald-600/20 text-emerald-300 border border-emerald-500/50 hover:bg-emerald-600/40" onClick={() => doSave('update')}>Update Existing</button>
              </Show>
              <button class="px-4 py-2 text-xs font-bold rounded-lg bg-blue-600/20 text-blue-300 border border-blue-500/50 hover:bg-blue-600/40" onClick={() => doSave('new')}>Save as New</button>
              <button class={modalBtn} onClick={() => setSaveOpen(false)}>Cancel</button>
            </div>
          </div>
        </div>
      </Show>

      <Show when={editOpen() && editTarget()}>
        <div class="fixed inset-0 z-[300] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4" onClick={() => setEditOpen(false)}>
          <div class="bg-[#0f172a] border border-[#334155] rounded-2xl p-6 shadow-2xl flex flex-col gap-4 w-full max-w-sm" onClick={e => e.stopPropagation()}>
            <h3 class="text-white font-black tracking-widest uppercase text-sm">Rename / Move</h3>
            <input type="text" value={editName()} onInput={e => setEditName(e.currentTarget.value)}
              class="w-full bg-[#020617] border border-[#334155] rounded-lg px-3 py-2 text-sm font-bold text-white outline-none focus:border-slate-400" />
            <input type="text" placeholder="Folder" value={editFolder()} onInput={e => setEditFolder(e.currentTarget.value)}
              class="w-full bg-[#020617] border border-[#334155] rounded-lg px-3 py-2 text-sm text-white outline-none focus:border-slate-400" />
            <div class="flex justify-end gap-2 pt-3 border-t border-[#1e293b]">
              <button class={modalBtn} onClick={() => setEditOpen(false)}>Cancel</button>
              <button class="px-4 py-2 text-xs font-bold rounded-lg bg-emerald-600/20 text-emerald-300 border border-emerald-500/50 hover:bg-emerald-600/40" onClick={saveEdit}>Save</button>
            </div>
          </div>
        </div>
      </Show>

      <Show when={delTarget()}>
        <div class="fixed inset-0 z-[300] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4" onClick={() => setDelTarget(null)}>
          <div class="bg-[#0f172a] border border-rose-500/40 rounded-2xl p-6 shadow-2xl flex flex-col gap-4 w-full max-w-sm" onClick={e => e.stopPropagation()}>
            <h3 class="text-white font-black tracking-widest uppercase text-sm flex items-center gap-2"><Trash2 size={17} class="text-rose-400" /> Delete</h3>
            <p class="text-sm text-slate-300">Permanently delete <strong class="text-white">{delTarget().name}</strong>?</p>
            <div class="flex justify-end gap-2 pt-3 border-t border-[#1e293b]">
              <button class={modalBtn} onClick={() => setDelTarget(null)}>Cancel</button>
              <button class="px-4 py-2 text-xs font-bold rounded-lg bg-rose-600/20 text-rose-300 border border-rose-500/50 hover:bg-rose-600/40"
                onClick={async () => { const t = delTarget(); setDelTarget(null); await deleteItems([t.key]); showToast('Deleted.', 'success'); }}>Delete</button>
            </div>
          </div>
        </div>
      </Show>

      <Show when={bulkOpen()}>
        <div class="fixed inset-0 z-[300] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4" onClick={() => setBulkOpen(false)}>
          <div class="bg-[#0f172a] border border-rose-500/40 rounded-2xl p-6 shadow-2xl flex flex-col gap-4 w-full max-w-sm" onClick={e => e.stopPropagation()}>
            <h3 class="text-white font-black tracking-widest uppercase text-sm flex items-center gap-2"><Trash2 size={17} class="text-rose-400" /> Delete {picked().length} items</h3>
            <p class="text-sm text-slate-300">This cannot be undone.</p>
            <div class="flex justify-end gap-2 pt-3 border-t border-[#1e293b]">
              <button class={modalBtn} onClick={() => setBulkOpen(false)}>Cancel</button>
              <button class="px-4 py-2 text-xs font-bold rounded-lg bg-rose-600/20 text-rose-300 border border-rose-500/50 hover:bg-rose-600/40"
                onClick={async () => { const n = picked().length; setBulkOpen(false); await deleteItems(picked()); showToast(`${n} item(s) deleted.`, 'success'); }}>Delete all</button>
            </div>
          </div>
        </div>
      </Show>

      <Show when={cmdOpen()}>
        <div class="fixed inset-0 z-[300] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4" onClick={() => setCmdOpen(false)}>
          <div class="bg-[#0f172a] border border-[#334155] rounded-2xl p-6 shadow-2xl flex flex-col gap-4 w-full max-w-2xl" onClick={e => e.stopPropagation()}>
            <div class="flex items-center justify-between">
              <h3 class="text-white font-black tracking-widest uppercase text-sm flex items-center gap-2"><Code size={17} style={{ color: P() }} /> Minecraft command</h3>
              <button onClick={() => setCmdOpen(false)} class="text-slate-400 hover:text-white"><X size={18} /></button>
            </div>
            <div class="flex gap-2">
              <button onClick={() => setCmdModern(true)} class="px-3 py-1.5 rounded-lg border text-[10px] font-black uppercase tracking-widest" style={seg(cmdModern())}>1.20.5+ components</button>
              <button onClick={() => setCmdModern(false)} class="px-3 py-1.5 rounded-lg border text-[10px] font-black uppercase tracking-widest" style={seg(!cmdModern())}>1.13 – 1.20.4 NBT</button>
            </div>
            <textarea readonly rows={5} value={bannerCommand(bName(), bBase(), bLayers(), cmdModern())}
              class="w-full bg-[#020617] border border-[#334155] rounded-lg px-3 py-2.5 text-[11px] font-mono text-emerald-200 outline-none resize-none skin-scroll" />
            <p class="text-[11px] text-slate-400 leading-relaxed">
              Run it in a world with cheats enabled (or paste it into a command block). Special charges
              (Creeper, Skull, Flower, Thing, Snout, Globe, Flow, Guster) need their pattern item at a loom in survival.
            </p>
            <div class="flex flex-wrap justify-end gap-2 pt-3 border-t border-[#1e293b]">
              <button class={modalBtn} onClick={() => copyText(JSON.stringify({ name: bName(), base: bBase(), layers: bLayers() }, null, 2), 'Recipe JSON copied.')}>Copy recipe JSON</button>
              <button class="px-4 py-2 text-xs font-black uppercase tracking-widest rounded-lg"
                style={{ background: P(), color: '#06101f' }}
                onClick={() => copyText(bannerCommand(bName(), bBase(), bLayers(), cmdModern()), 'Command copied.')}>Copy command</button>
            </div>
          </div>
        </div>
      </Show>

      <Show when={recipeOpen()}>
        <div class="fixed inset-0 z-[300] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4" onClick={() => setRecipeOpen(false)}>
          <div class="bg-[#0f172a] border border-[#334155] rounded-2xl p-6 shadow-2xl flex flex-col gap-4 w-full max-w-lg" onClick={e => e.stopPropagation()}>
            <h3 class="text-white font-black tracking-widest uppercase text-sm">Import banner recipe</h3>
            <p class="text-[11px] text-slate-400 leading-relaxed">Paste a recipe JSON: <code class="text-slate-300">{`{ "base": "BLACK", "layers": [{ "pattern": "flower", "color": "LIME" }] }`}</code></p>
            <textarea rows={7} value={recipeText()} onInput={e => setRecipeText(e.currentTarget.value)}
              placeholder='{ "base": "BLACK", "layers": [] }'
              class="w-full bg-[#020617] border border-[#334155] rounded-lg px-3 py-2.5 text-[11px] font-mono text-slate-200 outline-none focus:border-slate-400 resize-none skin-scroll" />
            <div class="flex justify-end gap-2 pt-3 border-t border-[#1e293b]">
              <button class={modalBtn} onClick={() => setRecipeOpen(false)}>Cancel</button>
              <button class="px-4 py-2 text-xs font-bold rounded-lg bg-emerald-600/20 text-emerald-300 border border-emerald-500/50 hover:bg-emerald-600/40" onClick={importRecipe}>Import</button>
            </div>
          </div>
        </div>
      </Show>

      {/* ---------------- HERO ---------------- */}
      <Hero
        img={viewTab() === 'banner' ? '/wynncraft/Items/Etc/PixelStudio.png' : '/wynncraft/Items/Etc/PixelStudio.png'}
        title="Pixel Studio"
        sub="Paint skins, make a cape + elytra sheet and design guild banners - all saved to your profile."
        accent={P()}
        badges={
          <Chip hue="#94a3b8">
            {viewTab() === 'banner' ? `${visibleCount()} / 6 loom patterns` : `${S().w} × ${S().h} PNG`}
          </Chip>
        }
        right={
          <div class="flex flex-wrap gap-1.5">
            <TabPill active={viewTab() === 'skin'} onClick={() => { setViewTab('skin'); resetView(); }} accent={P()} icon={<Shirt size={13} />}>Skin</TabPill>
            <TabPill active={viewTab() === 'gear'} onClick={() => { setViewTab('gear'); resetView(); }} accent="#c084fc" icon={<Feather size={13} />}>Cape & Elytra</TabPill>
            <TabPill active={viewTab() === 'banner'} onClick={() => setViewTab('banner')} accent="#ffaa00" icon={<Flag size={13} />}>Banners</TabPill>
            <TabPill active={viewTab() === 'library'} onClick={() => setViewTab('library')} accent="#22d3ee" icon={<Folder size={13} />}>Library ({allItems().length})</TabPill>
          </div>
        }
      />

      {/* ================= PIXEL EDITORS ================= */}
      <Show when={viewTab() === 'skin' || viewTab() === 'gear'}>
        <div class="grid gap-5 items-start" style={{ 'grid-template-columns': editorCols() }}>
          {/* TOOLS */}
          <div class="flex flex-col gap-5 min-w-0">
            <Panel title="Tools" icon={<Pencil size={15} />} accent={P()} delay={40} note="Your Tools">
              <div class="grid grid-cols-3 gap-1.5">
                <For each={TOOLS}>{t => (
                  <button onClick={() => setTool(t.id)}
                    class="flex flex-col items-center gap-1 px-1 py-2 rounded-lg border text-[9px] font-black uppercase tracking-wider transition-all"
                    style={tool() === t.id ? { 'border-color': `${P()}88`, background: `${P()}1f`, color: '#fff' } : { 'border-color': '#1e293b', background: '#020617', color: '#94a3b8' }}
                    title={`${t.label} (${t.key})`}>
                    {t.icon}{t.label}
                  </button>
                )}</For>
              </div>
              <div class="grid grid-cols-3 gap-1.5">
                <button onClick={() => setMirror(v => !v)} class="flex items-center justify-center gap-1 px-1 py-2 rounded-lg border text-[9px] font-black uppercase tracking-widest" style={seg(mirror())} title="Mirror (M)"><IconMirror /> Mir</button>
                <button onClick={() => setGridOn(v => !v)} class="flex items-center justify-center gap-1 px-1 py-2 rounded-lg border text-[9px] font-black uppercase tracking-widest" style={seg(gridOn())} title="Grid"><IconGrid /> Grid</button>
                <button onClick={() => setLabelsOn(v => !v)} class="flex items-center justify-center gap-1 px-1 py-2 rounded-lg border text-[9px] font-black uppercase tracking-widest" style={seg(labelsOn())} title="Face map (T)"><Layers size={12} /> Map</button>
              </div>
              <div class="flex flex-col gap-1.5">
                <span class="text-[9px] font-black uppercase tracking-widest text-slate-500">Selection</span>
                <div class="grid grid-cols-3 gap-1.5">
                  <button class={toolBtn} onClick={copySel} disabled={!sel()} title="Copy (Ctrl+C)"><Copy size={12} /></button>
                  <button class={toolBtn} onClick={cutSel} disabled={!sel()} title="Cut (Ctrl+X)"><Scissors size={12} /></button>
                  <button class={toolBtn} onClick={pasteClip} disabled={!clipboard} title="Paste (Ctrl+V)"><ClipboardPaste size={12} /></button>
                  <button class={toolBtn} onClick={() => flipSel('h')} disabled={!sel()} title="Flip horizontal"><FlipHorizontal size={12} /></button>
                  <button class={toolBtn} onClick={() => flipSel('v')} disabled={!sel()} title="Flip vertical"><FlipVertical size={12} /></button>
                  <button class={toolBtn} onClick={deleteSel} disabled={!sel()} title="Delete (Del)"><Trash2 size={12} /></button>
                </div>
                <Show when={floatPos()}>
                  <button onClick={commitFloat} class="w-full px-2 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-widest"
                    style={{ background: P(), color: '#06101f' }}>Drop selection (Enter)</button>
                </Show>
              </div>
              <Show when={activeId() === 'skin'} fallback={
                <div class="flex flex-col gap-1.5">
                  <span class="text-[9px] font-black uppercase tracking-widest text-slate-500">Highlight region</span>
                  <div class="grid grid-cols-3 gap-1">
                    <button onClick={() => setGearFocus('all')} class="px-2 py-1 rounded-md border text-[9px] font-black uppercase" style={seg(gearFocus() === 'all')}>None</button>
                    <button onClick={() => setGearFocus(g => g === 'cape' ? 'all' : 'cape')} class="px-2 py-1 rounded-md border text-[9px] font-black uppercase" style={seg(gearFocus() === 'cape')}>Cape</button>
                    <button onClick={() => setGearFocus(g => g === 'elytra' ? 'all' : 'elytra')} class="px-2 py-1 rounded-md border text-[9px] font-black uppercase" style={seg(gearFocus() === 'elytra')}>Elytra</button>
                  </div>
                </div>
              }>
                <div class="flex flex-col gap-1.5">
                  <span class="text-[9px] font-black uppercase tracking-widest text-slate-500">Highlight part</span>
                  <div class="flex flex-wrap gap-1">
                    <button onClick={() => setPart('all')} class="px-2 py-1 rounded-md border text-[9px] font-black uppercase" style={seg(part() === 'all')}>None</button>
                    <For each={PARTS}>{p => (
                      <button onClick={() => setPart(cur => cur === p ? 'all' : p)} class="px-2 py-1 rounded-md border text-[9px] font-black uppercase" style={seg(part() === p)}>{PART_LABEL[p]}</button>
                    )}</For>
                  </div>
                </div>
              </Show>
            </Panel>

            <Panel title="Color" icon={<Palette size={15} />} accent="#ffdf71" delay={80} note="Select your color">
              <div class="flex items-center gap-3">
                <label class="relative w-12 h-12 rounded-xl border-2 border-[#334155] overflow-hidden shrink-0 cursor-pointer shadow-inner" style={{ background: color() }}>
                  <input type="color" value={color()} onInput={e => setColor(e.currentTarget.value)} class="absolute -top-2 -left-2 w-20 h-20 cursor-pointer opacity-0" />
                </label>
                <input type="text" value={color()} onInput={e => { const v = e.currentTarget.value; if (/^#[0-9a-fA-F]{6}$/.test(v)) setColor(v); }}
                  class="flex-1 min-w-0 bg-[#020617] border border-[#334155] rounded-lg px-2 py-1.5 text-[12px] font-mono font-bold text-white outline-none focus:border-slate-400" />
              </div>
              <div class="grid grid-cols-10 gap-1">
                <For each={PALETTE}>{c => (
                  <button onClick={() => setColor(c)} class="w-full aspect-square rounded-md border transition-transform hover:scale-110"
                    style={{ background: c, 'border-color': color().toLowerCase() === c ? '#ffffff' : 'rgba(0,0,0,.5)' }} title={c} />
                )}</For>
              </div>
              <Show when={recent().length > 0}>
                <span class="text-[9px] font-black uppercase tracking-widest text-slate-500">Recent</span>
                <div class="grid grid-cols-10 gap-1">
                  <For each={recent()}>{c => (
                    <button onClick={() => setColor(c)} class="w-full aspect-square rounded-md border border-black/50 hover:scale-110 transition-transform" style={{ background: c }} title={c} />
                  )}</For>
                </div>
              </Show>
            </Panel>
          </div>

          {/* BOARD */}
          <div class="flex flex-col gap-5 min-w-0">
            <Panel title={`${surfaceLabel()} Drawing Board`} icon={<Layers size={15} />} accent={P()} delay={60}
              note={activeId() === 'skin' ? 'Make your skin here' : 'One 64×32 sheet: cape on the left, elytra on the right'}
              right={
                <div class="flex items-center gap-1 shrink-0">
                  <button onClick={doUndo} disabled={undoDepth() === 0} class="p-1.5 rounded-lg border border-[#334155] bg-[#020617] text-slate-300 hover:text-white disabled:opacity-30 transition-colors" title="Undo (Ctrl+Z / mouse back)"><IconUndo /></button>
                  <button onClick={doRedo} disabled={redoDepth() === 0} class="p-1.5 rounded-lg border border-[#334155] bg-[#020617] text-slate-300 hover:text-white disabled:opacity-30 transition-colors" title="Redo (Ctrl+Y / mouse forward)"><IconRedo /></button>
                  <span class="text-[9px] font-mono font-bold text-slate-500 px-1">{undoDepth()}</span>
                </div>
              }>
              <div class="flex flex-wrap gap-1.5 items-center">
                {/* 1st = Blank (the starting state) · 2nd = Template (our file) */}
                <button onClick={doBlank}
                  class="px-2.5 py-1.5 rounded-lg border border-[#334155] bg-[#020617] text-[10px] font-black uppercase tracking-widest text-slate-300 hover:text-white hover:border-slate-500 transition-colors">
                  Blank
                </button>
                <Show when={activeId() === 'skin'} fallback={
                  <button onClick={() => { pushUndo(); loadGearTemplate(); }}
                    class="px-2.5 py-1.5 rounded-lg border text-[10px] font-black uppercase tracking-widest" style={seg(true)}
                    title="Load public/skinmaker/defaultcape.png">Template</button>
                }>
                  <button onClick={() => { pushUndo(); loadSkinTemplate(); }}
                    class="px-2.5 py-1.5 rounded-lg border text-[10px] font-black uppercase tracking-widest" style={seg(true)}
                    title="Load public/skinmaker/default.png">Template</button>
                </Show>
                <div class="ml-auto flex gap-1.5">
                  <button onClick={() => fileInput.click()} class="flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#334155] bg-[#020617] text-[10px] font-bold text-slate-300 hover:text-white transition-colors"><Upload size={11} /> Import</button>
                  <button onClick={doExport} class="flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-cyan-500/40 bg-cyan-500/10 text-[10px] font-bold text-cyan-300 hover:bg-cyan-500/25 transition-colors"><Download size={11} /> Save PNG</button>
                </div>
              </div>

              <Show when={activeId() === 'gear'}>
                <div class="grid grid-cols-2 gap-2">
                  <div class="rounded-lg border px-2.5 py-1.5" style={{ 'border-color': `${inkCape()}44`, background: `${inkCape()}0f` }}>
                    <span class="text-[9px] font-black uppercase tracking-widest block" style={{ color: inkCape() }}>Cape block</span>
                    <span class="text-[10px] font-mono text-slate-400">x 0–21 · art at 1,1</span>
                  </div>
                  <div class="rounded-lg border px-2.5 py-1.5" style={{ 'border-color': `${inkWing()}44`, background: `${inkWing()}0f` }}>
                    <span class="text-[9px] font-black uppercase tracking-widest block" style={{ color: inkWing() }}>Elytra block</span>
                    <span class="text-[10px] font-mono text-slate-400">x 22–45 · art at 36,2</span>
                  </div>
                </div>
                <div class="flex flex-wrap gap-1.5">
                  <button onClick={() => { pushUndo(); trimWings(SURF.gear.ctx); bump(); showToast('Vanilla wing silhouette re-applied.', 'success'); }}
                    class="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-purple-500/40 bg-purple-500/10 text-[10px] font-black uppercase tracking-widest text-purple-300 hover:bg-purple-500/25 transition-colors"
                    title="Cut the wing corners back to the exact vanilla elytra shape">
                    <Scissors size={12} /> Trim wings
                  </button>
                  <button onClick={() => { pushUndo(); borderFill(SURF.gear.ctx, color()); bump(); showToast('Borders filled with the current colour.', 'success'); }}
                    class="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#334155] bg-[#020617] text-[10px] font-black uppercase tracking-widest text-slate-300 hover:text-white transition-colors"
                    title="Fill every non-art face (edges, back, top, bottom) with the current colour">
                    <PaintBucket size={12} /> Border fill
                  </button>
                </div>
              </Show>

              <div ref={attachHost} class="w-full">
                <div class="rounded-xl border border-[#1e293b] overflow-hidden flex justify-center"
                  style={{ background: checkerA() }}
                  onDrop={e => { e.preventDefault(); const f = e.dataTransfer?.files?.[0]; if (f) onImportFile(f); }}
                  onDragOver={e => e.preventDefault()}>
                  <canvas ref={attachBoard}
                    class="cursor-crosshair touch-none block"
                    style={{ 'image-rendering': 'pixelated' }}
                    onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp}
                    onPointerLeave={() => setHoverPx(null)}
                    onContextMenu={e => e.preventDefault()}
                    onWheel={onWheel} />
                </div>
              </div>

              <div class="flex items-center justify-between gap-2 flex-wrap text-[10px] font-mono">
                <span class="text-slate-500">
                  {hoverPx() ? `x ${hoverPx()!.x} · y ${hoverPx()!.y}` : 'hover the board'} · {scale()}× {autoFit() ? 'auto-fit' : 'manual'}
                </span>
                <Show when={sel()}>
                  <span class="font-bold" style={{ color: P() }}>sel {sel()![2]}×{sel()![3]} @ {sel()![0]},{sel()![1]}</span>
                </Show>
              </div>
              <p class="text-[10px] text-slate-500 leading-relaxed flex items-start gap-1.5">
                <Info size={11} class="shrink-0 mt-[2px] text-slate-600" />
                <span>
                  B pencil · E eraser · F fill · I picker · L/D shade · S select · M mirror · T map · Ctrl+A/C/X/V/S · Del · Enter drops a selection.
                </span>
              </p>
            </Panel>
          </div>

          {/* PREVIEW + CONTROLS */}
          <div class="flex flex-col gap-5 min-w-0">
            <Panel title="3D Preview" icon={<User size={15} />} accent="#22d3ee" delay={100} note="Drag to orbit, click to focus">
              <div ref={el => { pvWrapEl = el; setPvReady(v => v + 1); }}
                class="relative rounded-xl border border-[#1e293b] overflow-hidden transition-colors"
                style={{ background: previewBg() }}>
                <canvas ref={el => { pvCvEl = el; setPvReady(v => v + 1); }}
                  class="block w-full cursor-grab active:cursor-grabbing touch-none"
                  onPointerDown={onPvDown} onPointerMove={onPvMove} onPointerUp={onPvUp} onWheel={onPvWheel} />
                <div class="absolute top-2 left-2 flex gap-1">
                  <button onClick={() => setAutoRotate(v => !v)} class="p-1.5 rounded-lg border border-[#334155] bg-[#020617]/85 text-slate-300 hover:text-white transition-colors" title={autoRotate() ? 'Pause spin' : 'Auto-spin'}>
                    <Show when={autoRotate()} fallback={<Play size={13} />}><Pause size={13} /></Show>
                  </button>
                  <button onClick={resetView} class="p-1.5 rounded-lg border border-[#334155] bg-[#020617]/85 text-slate-300 hover:text-white transition-colors" title="Reset view"><RotateCcw size={13} /></button>
                  <Show when={activeId() === 'skin'} fallback={
                    <button onClick={() => setShowBody(v => !v)} class="p-1.5 rounded-lg border border-[#334155] bg-[#020617]/85 text-slate-300 hover:text-white transition-colors" title={showBody() ? 'Hide body' : 'Show body'}>
                      <Show when={showBody()} fallback={<EyeOff size={13} />}><Eye size={13} /></Show>
                    </button>
                  }>
                    <button onClick={() => setShowOuter(v => !v)} class="p-1.5 rounded-lg border border-[#334155] bg-[#020617]/85 text-slate-300 hover:text-white transition-colors" title={showOuter() ? 'Hide outer layer' : 'Show outer layer'}>
                      <Show when={showOuter()} fallback={<EyeOff size={13} />}><Eye size={13} /></Show>
                    </button>
                  </Show>
                </div>
                <Show when={activeId() === 'skin' && part() !== 'all'}>
                  <button onClick={() => setPart('all')} class="absolute bottom-2 left-2 text-[9px] font-black uppercase tracking-widest px-2 py-1 rounded-lg border"
                    style={{ color: P(), 'border-color': `${P()}55`, background: 'rgba(2,6,23,.8)' }}>{PART_LABEL[part() as PartId]} ✕</button>
                </Show>
                <Show when={activeId() === 'gear' && gearFocus() !== 'all'}>
                  <button onClick={() => setGearFocus('all')} class="absolute bottom-2 left-2 text-[9px] font-black uppercase tracking-widest px-2 py-1 rounded-lg border"
                    style={{ color: P(), 'border-color': `${P()}55`, background: 'rgba(2,6,23,.8)' }}>{gearFocus()} ✕</button>
                </Show>
              </div>

              <div class="grid grid-cols-4 gap-1">
                <For each={[['back', 'Back'], ['side', 'Side'], ['front', 'Front'], ['top', 'Top']] as [any, string][]}>{([k, l]) => (
                  <button onClick={() => setCam(k)} class="px-1 py-1.5 rounded-lg border border-[#1e293b] bg-[#020617] text-[10px] font-bold text-slate-300 hover:text-white hover:border-slate-500 transition-colors">{l}</button>
                )}</For>
              </div>

              <Show when={activeId() === 'skin'} fallback={
                <>
                  <div class="grid grid-cols-3 gap-1.5">
                    <button onClick={() => setGearView('elytra')} class="px-2 py-1.5 rounded-lg border text-[10px] font-black uppercase tracking-widest" style={seg(gearView() === 'elytra')}>Elytra</button>
                    <button onClick={() => setGearView('cape')} class="px-2 py-1.5 rounded-lg border text-[10px] font-black uppercase tracking-widest" style={seg(gearView() === 'cape')}>Cape</button>
                    <button onClick={() => setGearView('both')} class="px-2 py-1.5 rounded-lg border text-[10px] font-black uppercase tracking-widest" style={seg(gearView() === 'both')}>Both</button>
                  </div>
                  <Show when={gearView() !== 'cape'}>
                    <div class="grid grid-cols-4 gap-1">
                      <For each={[['stand', 'Stand'], ['sneak', 'Sneak'], ['fly', 'Fly'], ['flap', 'Flap']] as [WingPose, string][]}>{([id, label]) => (
                        <button onClick={() => setWingPose(id)} class="px-1 py-1.5 rounded-lg border text-[10px] font-bold" style={seg(wingPose() === id)}>{label}</button>
                      )}</For>
                    </div>
                  </Show>
                  <Show when={gearView() !== 'elytra'}>
                    <div class="grid grid-cols-4 gap-1">
                      <For each={[['still', 'Still'], ['walk', 'Walk'], ['sneak', 'Sneak'], ['gust', 'Gust']] as [CapePose, string][]}>{([id, label]) => (
                        <button onClick={() => setCapePose(id)} class="px-1 py-1.5 rounded-lg border text-[10px] font-bold" style={seg(capePose() === id)}>{label}</button>
                      )}</For>
                    </div>
                  </Show>
                </>
              }>
                <div class="grid grid-cols-2 gap-1.5">
                  <button onClick={() => setModel('classic')} class="px-2 py-1.5 rounded-lg border text-[10px] font-black uppercase tracking-widest" style={seg(model() === 'classic')}>Classic 4px</button>
                  <button onClick={() => setModel('slim')} class="px-2 py-1.5 rounded-lg border text-[10px] font-black uppercase tracking-widest" style={seg(model() === 'slim')}>Slim 3px</button>
                </div>
                <div class="grid grid-cols-4 gap-1">
                  <For each={[['idle', 'Idle'], ['walk', 'Walk'], ['wave', 'Wave'], ['statue', 'T']] as [PoseId, string][]}>{([id, label]) => (
                    <button onClick={() => setPose(id)} class="px-1 py-1.5 rounded-lg border text-[10px] font-bold" style={seg(pose() === id)}>{label}</button>
                  )}</For>
                </div>
              </Show>

              <div class="flex flex-col gap-2">
                <div class="flex items-center gap-2">
                  <span class="text-[9px] font-black uppercase tracking-widest text-slate-500 w-12 shrink-0">Zoom</span>
                  <input type="range" min="3" max="20" step="0.5" value={pvZoom()} onInput={e => setPvZoom(Number(e.currentTarget.value))} class="skin-range flex-1" />
                </div>
                <div class="flex items-center gap-2">
                  <span class="text-[9px] font-black uppercase tracking-widest text-slate-500 w-12 shrink-0">Spin</span>
                  <input type="range" min="0" max="2" step="0.1" value={spinSpeed()} onInput={e => setSpinSpeed(Number(e.currentTarget.value))} class="skin-range flex-1" />
                </div>
                <div class="flex items-center gap-2">
                  <span class="text-[9px] font-black uppercase tracking-widest text-slate-500 w-12 shrink-0">Light</span>
                  <input type="range" min="0" max="360" step="5" value={lightAngle()} onInput={e => setLightAngle(Number(e.currentTarget.value))} class="skin-range flex-1" />
                </div>
                <Show when={activeId() === 'gear' && showBody()}>
                  <div class="flex items-center gap-2">
                    <span class="text-[9px] font-black uppercase tracking-widest text-slate-500 w-12 shrink-0">Body</span>
                    <input type="range" min="10" max="100" step="5" value={bodyAlpha()} onInput={e => setBodyAlpha(Number(e.currentTarget.value))} class="skin-range flex-1" />
                    <span class="text-[10px] font-mono font-bold text-white w-9 text-right shrink-0">{bodyAlpha()}%</span>
                  </div>
                </Show>
              </div>
            </Panel>

            <Panel title="Studio Controls" icon={<Sparkles size={15} />} accent="#34d399" delay={130} note="Edit the board">
              <div class="flex flex-col gap-1.5">
                <div class="flex items-center justify-between">
                  <span class="text-[9px] font-black uppercase tracking-widest text-slate-500">Board background</span>
                  <span class="text-[10px] font-mono font-bold text-white">{bgLevel()}%</span>
                </div>
                <input type="range" min="0" max="100" step="1" value={bgLevel()} onInput={e => setBgLevel(Number(e.currentTarget.value))} class="tone-range w-full" />
                <div class="grid grid-cols-4 gap-1">
                  <For each={[[8, 'Dark'], [35, 'Dim'], [65, 'Light'], [96, 'White']] as [number, string][]}>{([v, l]) => (
                    <button onClick={() => setBgLevel(v)} class="px-1 py-1 rounded-md border text-[9px] font-black uppercase" style={seg(bgLevel() === v)}>{l}</button>
                  )}</For>
                </div>
                <p class="text-[10px] text-slate-500 leading-snug">Brighten the board when your texture uses dark colors.</p>
              </div>

              <div class="flex flex-col gap-1.5 pt-2 border-t border-[#1e293b]">
                <div class="flex items-center justify-between">
                  <span class="text-[9px] font-black uppercase tracking-widest text-slate-500">Board zoom</span>
                  <button onClick={() => setAutoFit(v => !v)} class="px-2 py-0.5 rounded-md border text-[9px] font-black uppercase tracking-widest" style={seg(autoFit())}>
                    <ZoomIn size={9} class="inline mr-1" />{autoFit() ? 'Auto-fit' : 'Manual'}
                  </button>
                </div>
                <input type="range" min="2" max="20" step="1" value={autoFit() ? scale() : manualZoom()}
                  onInput={e => { setAutoFit(false); setManualZoom(Number(e.currentTarget.value)); }} class="skin-range w-full" />
              </div>

              <div class="grid grid-cols-3 gap-1.5 pt-2 border-t border-[#1e293b]">
                <button onClick={() => setGridOn(v => !v)} class="px-1 py-1.5 rounded-lg border text-[9px] font-black uppercase tracking-widest" style={seg(gridOn())}>Grid</button>
                <button onClick={() => setLabelsOn(v => !v)} class="px-1 py-1.5 rounded-lg border text-[9px] font-black uppercase tracking-widest" style={seg(labelsOn())}>Map</button>
                <button onClick={() => setMirror(v => !v)} class="px-1 py-1.5 rounded-lg border text-[9px] font-black uppercase tracking-widest" style={seg(mirror())}>Mirror</button>
              </div>

              <div class="flex items-center gap-2 pt-2 border-t border-[#1e293b]">
                <span class="text-[9px] font-black uppercase tracking-widest text-slate-500 shrink-0">Export size</span>
                <select value={exportScale()} onChange={e => setExportScale(Number(e.currentTarget.value))}
                  class="flex-1 bg-[#020617] border border-[#334155] text-slate-200 rounded-lg px-2 py-1.5 text-[11px] font-bold outline-none cursor-pointer">
                  <option value={1}>1× native (use this in game)</option>
                  <option value={4}>4× upscaled</option>
                  <option value={8}>8× upscaled</option>
                </select>
              </div>
              <button onClick={resetView} class="w-full px-2 py-1.5 rounded-lg border border-[#334155] bg-[#020617] text-[10px] font-black uppercase tracking-widest text-slate-300 hover:text-white transition-colors">Reset camera</button>
            </Panel>

            <Panel title="Save to Profile" icon={<Save size={15} />} accent="#34d399" delay={160}>
              <div class="flex items-center gap-2 rounded-lg border border-[#1e293b] bg-[#020617] px-3 py-2">
                <Show when={activeId() === 'skin'} fallback={
                  <img src={SURF.gear.cv.toDataURL('image/png')} class="w-[64px] rounded border border-[#1e293b]" style={{ 'image-rendering': 'pixelated' }} />
                }>
                  <HeadThumb size={40} />
                </Show>
                <div class="min-w-0 flex-1">
                  <span class="text-[12px] font-bold text-white truncate block">{currentName() || `Untitled ${surfaceLabel().toLowerCase()}`}</span>
                  <span class="text-[9px] font-semibold text-slate-500 uppercase tracking-widest">{currentFolder() || 'Uncategorized'}</span>
                </div>
              </div>
              <button onClick={openSave} class="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-[11px] font-black uppercase tracking-widest transition-all hover:brightness-125"
                style={{ background: P(), color: '#06101f' }}>
                <Save size={14} /> {currentLoaded() ? 'Save / Update' : 'Save to Profile'}
              </button>
              <Show when={currentLoaded()}>
                <button onClick={() => { if (activeId() === 'skin') setLoadedSkinId(null); else setLoadedGearId(null); showToast('Detached - saving will create a new entry.', 'info'); }}
                  class="w-full px-3 py-1.5 rounded-lg border border-[#334155] bg-[#020617] text-[10px] font-bold text-slate-400 hover:text-white transition-colors">Detach as new</button>
              </Show>
              <p class="text-[10px] text-slate-500 leading-relaxed">
                {activeId() === 'skin'
                  ? 'Save PNG to upload it to Minecraft.'
                  : 'One 64×32 PNG holding both the cape and the elytra - exactly the format MinecraftCapes and other cape/elytra mods expect.'}
              </p>
            </Panel>
          </div>
        </div>
      </Show>

      {/* ================= BANNER MAKER ================= */}
      <Show when={viewTab() === 'banner'}>
        <div class="grid gap-5 items-start" style={{ 'grid-template-columns': bannerCols() }}>
          <div class="flex flex-col gap-5 min-w-0">
            <Panel title="Base color" icon={<Flag size={15} />} accent="#ffaa00" delay={40} note={`${dyeLabel(bBase())} banner`}>
              <DyeGrid value={bBase} onPick={setBase} />
            </Panel>
            <Panel title="Add a pattern" icon={<Layers size={15} />} accent={P()} delay={80}
              note="Click a pattern to stack it on top"
              right={<Chip hue="#94a3b8">{BANNER_PATTERNS.length}</Chip>}>
              <div class="relative">
                <Search size={13} class="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-500" />
                <input type="text" placeholder="Search patterns…" value={bSearch()} onInput={e => setBSearch(e.currentTarget.value)}
                  class="w-full bg-[#020617] border border-[#334155] rounded-lg pl-8 pr-3 py-2 text-[12px] font-bold text-white outline-none focus:border-slate-400" />
              </div>
              <div class="max-h-[440px] overflow-y-auto skin-scroll pr-1 flex flex-col gap-3">
                <For each={P_GROUPS}>{g => {
                  const list = () => filteredPatterns().filter(p => p.group === g);
                  return (
                    <Show when={list().length > 0}>
                      <div class="flex flex-col gap-1.5">
                        <span class="text-[9px] font-black uppercase tracking-[0.18em] text-slate-500">{g}</span>
                        <div class="grid grid-cols-4 gap-1.5">
                          <For each={list()}>{p => (
                            <button onClick={() => addLayer(p.id)} title={`${p.label} (${p.code})`}
                              class="group flex flex-col items-center gap-1 p-1.5 rounded-lg border border-[#1e293b] bg-[#020617] hover:border-slate-500 transition-colors">
                              <div class="relative w-full" style={{ height: '46px' }}>
                                <div class="absolute inset-0 flex justify-center">
                                  <div class="relative overflow-hidden" style={{ width: '23px', height: '46px' }}>
                                    <div class="absolute inset-0 overflow-hidden" style={maskOf('base')}>
                                      <div class="absolute inset-0" style={{ background: bc(bBase()) }} />
                                      <div class="absolute inset-0" style={layerStyle(p.id, bc(selLayer()?.color || (bBase() === 'LIME' ? 'WHITE' : 'LIME')))} />
                                    </div>
                                  </div>
                                </div>
                              </div>
                              <span class="text-[8px] font-bold text-slate-400 group-hover:text-white leading-tight text-center line-clamp-2">{p.label}</span>
                              <Show when={p.special}><span class="text-[7px] font-black uppercase tracking-wider text-amber-400">item</span></Show>
                            </button>
                          )}</For>
                        </div>
                      </div>
                    </Show>
                  );
                }}</For>
                <Show when={filteredPatterns().length === 0}>
                  <span class="text-[11px] text-slate-600">No pattern matches that search.</span>
                </Show>
              </div>
            </Panel>
          </div>

          <div class="flex flex-col gap-5 min-w-0">
            <Panel title="Banner Preview" icon={<Sparkles size={15} />} accent="#ffaa00" delay={60}
              right={
                <div class="flex items-center gap-1 shrink-0">
                  <button onClick={bannerUndo} disabled={bUndo() === 0} class="p-1.5 rounded-lg border border-[#334155] bg-[#020617] text-slate-300 hover:text-white disabled:opacity-30 transition-colors" title="Undo"><IconUndo /></button>
                  <button onClick={bannerRedo} disabled={bRedo() === 0} class="p-1.5 rounded-lg border border-[#334155] bg-[#020617] text-slate-300 hover:text-white disabled:opacity-30 transition-colors" title="Redo"><IconRedo /></button>
                </div>
              }>
              <div class="rounded-xl border border-[#1e293b] p-5 flex items-center justify-center transition-colors"
                style={{ background: previewBg() }}>
                <BannerFlag base={bBase} layers={bLayers} w={bSize} />
              </div>
              <div class="flex flex-wrap gap-1.5">
                <button onClick={randomBanner} class="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-[10px] font-black uppercase tracking-widest" style={seg(true)}>
                  <Shuffle size={12} /> Randomize
                </button>
                <button onClick={resetBanner} class="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#334155] bg-[#020617] text-[10px] font-bold text-slate-300 hover:text-white transition-colors">
                  <RotateCcw size={12} /> Default
                </button>
                <button onClick={clearBanner} class="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#334155] bg-[#020617] text-[10px] font-bold text-slate-300 hover:text-white transition-colors">
                  <X size={12} /> Clear layers
                </button>
                <button onClick={() => { setRecipeText(''); setRecipeOpen(true); }} class="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#334155] bg-[#020617] text-[10px] font-bold text-slate-300 hover:text-white transition-colors">
                  <Upload size={12} /> Import recipe
                </button>
                <div class="ml-auto flex gap-1.5">
                  <button onClick={exportBanner} class="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-cyan-500/40 bg-cyan-500/10 text-[10px] font-bold text-cyan-300 hover:bg-cyan-500/25 transition-colors">
                    <Download size={12} /> Save PNG
                  </button>
                  <button onClick={() => setCmdOpen(true)} class="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/10 text-[10px] font-bold text-emerald-300 hover:bg-emerald-500/25 transition-colors">
                    <Code size={12} /> Command
                  </button>
                </div>
              </div>
              <Show when={visibleCount() > 6}>
                <div class="rounded-lg border border-amber-500/35 bg-amber-500/10 p-2.5 flex items-start gap-2">
                  <AlertTriangle size={13} class="text-amber-400 shrink-0 mt-0.5" />
                  <p class="text-[11px] text-amber-200 leading-relaxed">
                    The in-game loom stops at <strong>6 patterns</strong>. You have {visibleCount()} - creative commands still accept them,
                    but a survival loom will not.
                  </p>
                </div>
              </Show>
              <div class="flex items-center gap-2 rounded-lg border border-[#1e293b] bg-[#020617] px-3 py-2">
                <input type="text" placeholder="Banner name…" value={bName()} onInput={e => setBName(e.currentTarget.value)}
                  class="flex-1 min-w-0 bg-transparent text-[13px] font-black text-white uppercase tracking-widest outline-none placeholder-slate-600" />
                <button onClick={openSave} class="shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-widest"
                  style={{ background: P(), color: '#06101f' }}>
                  <Save size={12} /> {loadedBannerId() ? 'Save / Update' : 'Save'}
                </button>
              </div>
              <Show when={loadedBannerId()}>
                <button onClick={() => { setLoadedBannerId(null); showToast('Detached - saving will create a new banner.', 'info'); }}
                  class="w-full px-3 py-1.5 rounded-lg border border-[#334155] bg-[#020617] text-[10px] font-bold text-slate-400 hover:text-white transition-colors">Detach as new</button>
              </Show>
            </Panel>
          </div>

          {/* RIGHT COLUMN: Studio Controls FIRST (fixed height), Layers below */}
          <div class="flex flex-col gap-5 min-w-0">
            <Panel title="Studio Controls" icon={<Sparkles size={15} />} accent="#34d399" delay={100} note="Live preview settings">
              <div class="flex flex-col gap-1.5">
                <div class="flex items-center justify-between">
                  <span class="text-[9px] font-black uppercase tracking-widest text-slate-500">Backdrop</span>
                  <span class="text-[10px] font-mono font-bold text-white">{bgLevel()}%</span>
                </div>
                <input type="range" min="0" max="100" step="1" value={bgLevel()} onInput={e => setBgLevel(Number(e.currentTarget.value))} class="tone-range w-full" />
              </div>
              <div class="flex flex-col gap-1.5">
                <div class="flex items-center justify-between">
                  <span class="text-[9px] font-black uppercase tracking-widest text-slate-500">Preview size</span>
                  <span class="text-[10px] font-mono font-bold text-white">{bSize()}px</span>
                </div>
                <input type="range" min="70" max="240" step="2" value={bSize()} onInput={e => setBSize(Number(e.currentTarget.value))} class="skin-range w-full" />
              </div>
              <div class="flex items-center gap-2 pt-2 border-t border-[#1e293b]">
                <span class="text-[9px] font-black uppercase tracking-widest text-slate-500 shrink-0">Export size</span>
                <select value={exportScale()} onChange={e => setExportScale(Number(e.currentTarget.value))}
                  class="flex-1 bg-[#020617] border border-[#334155] text-slate-200 rounded-lg px-2 py-1.5 text-[11px] font-bold outline-none cursor-pointer">
                  <option value={1}>1× native mask</option>
                  <option value={4}>4× upscaled</option>
                  <option value={8}>8× upscaled</option>
                  <option value={16}>16× poster</option>
                </select>
              </div>
              <button onClick={randomBanner} class="w-full flex items-center justify-center gap-1.5 px-2 py-1.5 rounded-lg border text-[10px] font-black uppercase tracking-widest" style={seg(true)}>
                <Shuffle size={12} /> Randomize banner
              </button>
            </Panel>

            <Panel title="Layers" icon={<Layers size={15} />} accent={P()} delay={140}
              note="Bottom of the list paints last (on top)."
              right={<Chip hue="#94a3b8">{bLayers().length}</Chip>}>
              <Show when={bLayers().length > 0} fallback={
                <EmptyState accent={P()} icon={<Flag size={26} />} title="Plain banner" sub="Pick a pattern on the left to start layering." />
              }>
                <div class="flex flex-col gap-1.5 max-h-[320px] overflow-y-auto skin-scroll pr-1">
                  <For each={bLayers()}>{(l, i) => {
                    const on = () => bSelected() === i();
                    const p = () => P_BY_ID[l.pattern];
                    return (
                      <div
                        class="lay-row flex items-center gap-2 rounded-lg border px-2 py-1.5 cursor-pointer"
                        style={on() ? { 'border-color': `${P()}88`, background: `${P()}14` } : { 'border-color': '#1e293b', background: '#020617' }}
                        draggable={true}
                        onDragStart={() => { dragLayer = i(); }}
                        onDragOver={e => { e.preventDefault(); (e.currentTarget as HTMLElement).classList.add('dragover'); }}
                        onDragLeave={e => (e.currentTarget as HTMLElement).classList.remove('dragover')}
                        onDrop={e => { e.preventDefault(); (e.currentTarget as HTMLElement).classList.remove('dragover'); moveLayer(dragLayer, i()); dragLayer = -1; }}
                        onClick={() => setBSelected(i())}>
                        <span class="text-[9px] font-mono font-black text-slate-600 w-4 shrink-0">{i() + 1}</span>
                        <div class="relative shrink-0 overflow-hidden rounded-[2px] border border-black/50" style={{ width: '16px', height: '32px' }}>
                          <div class="absolute inset-0 overflow-hidden" style={maskOf('base')}>
                            <div class="absolute inset-0" style={{ background: bc(bBase()) }} />
                            <div class="absolute inset-0" style={layerStyle(l.pattern, bc(l.color))} />
                          </div>
                        </div>
                        <div class="min-w-0 flex-1">
                          <span class="text-[11px] font-bold text-white truncate block">{p()?.label || l.pattern}</span>
                          <span class="text-[9px] font-semibold uppercase tracking-wider flex items-center gap-1" style={{ color: bc(l.color) }}>
                            <span class="w-2 h-2 rounded-sm border border-black/50" style={{ background: bc(l.color) }} />
                            {dyeLabel(l.color)}
                          </span>
                        </div>
                        <div class="flex items-center gap-0.5 shrink-0">
                          <button onClick={e => { e.stopPropagation(); moveLayer(i(), i() - 1); }} disabled={i() === 0}
                            class="p-1 rounded text-slate-500 hover:text-white disabled:opacity-25" title="Move down the stack"><ArrowUp size={11} /></button>
                          <button onClick={e => { e.stopPropagation(); moveLayer(i(), i() + 1); }} disabled={i() === bLayers().length - 1}
                            class="p-1 rounded text-slate-500 hover:text-white disabled:opacity-25" title="Move up the stack"><ArrowDown size={11} /></button>
                          <button onClick={e => { e.stopPropagation(); patchLayer(i(), { hidden: !l.hidden }); }}
                            class="p-1 rounded text-slate-500 hover:text-white" title={l.hidden ? 'Show' : 'Hide'}>
                            <Show when={l.hidden} fallback={<Eye size={11} />}><EyeOff size={11} /></Show>
                          </button>
                          <button onClick={e => { e.stopPropagation(); duplicateLayer(i()); }} class="p-1 rounded text-slate-500 hover:text-white" title="Duplicate"><Copy size={11} /></button>
                          <button onClick={e => { e.stopPropagation(); removeLayer(i()); }} class="p-1 rounded text-rose-400 hover:text-rose-300" title="Delete"><Trash2 size={11} /></button>
                        </div>
                      </div>
                    );
                  }}</For>
                </div>
              </Show>
              <Show when={selLayer()}>
                <div class="flex flex-col gap-1.5 pt-2 border-t border-[#1e293b]">
                  <span class="text-[9px] font-black uppercase tracking-widest text-slate-500">
                    Layer {bSelected() + 1} color · {P_BY_ID[selLayer()!.pattern]?.label}
                  </span>
                  <DyeGrid value={() => selLayer()!.color} onPick={c => patchLayer(bSelected(), { color: c })} />
                </div>
              </Show>
            </Panel>
          </div>
        </div>
      </Show>

      {/* ================= LIBRARY ================= */}
      <Show when={viewTab() === 'library'}>
        <div class="grid gap-5 items-start" style={{ 'grid-template-columns': wide() ? '3fr 9fr' : '1fr' }}>
          <div class="flex flex-col gap-5 min-w-0">
            <Panel title="Library" icon={<Folder size={15} />} accent={P()} delay={40}>
              <div class="relative">
                <Search size={13} class="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-500" />
                <input type="text" placeholder="Search everything…" value={libSearch()} onInput={e => setLibSearch(e.currentTarget.value)}
                  class="w-full bg-[#020617] border border-[#334155] rounded-lg pl-8 pr-3 py-2 text-[12px] font-bold text-white outline-none focus:border-slate-400" />
              </div>
              <div class="flex flex-wrap gap-1">
                <For each={[['all', 'All'], ['skin', 'Skins'], ['gear', 'Cape+Elytra'], ['banner', 'Banners']] as [LibKind, string][]}>{([k, l]) => (
                  <button onClick={() => setLibKind(k)} class="px-2 py-1 rounded-md border text-[9px] font-black uppercase tracking-widest" style={seg(libKind() === k)}>
                    {l} ({k === 'all' ? allItems().length : allItems().filter(i => i.kind === k).length})
                  </button>
                )}</For>
              </div>
              <div class="flex flex-col gap-1.5">
                <For each={folders()}>{f => (
                  <button onClick={() => setLibFolder(f)}
                    class="flex items-center justify-between px-3 py-2.5 rounded-xl border transition-all text-left"
                    style={libFolder() === f ? { 'border-color': `${P()}66`, background: `${P()}14`, color: '#fff' } : { 'border-color': '#1e293b', background: '#020617', color: '#94a3b8' }}>
                    <span class="flex items-center gap-2.5 min-w-0">
                      <Folder size={15} class="shrink-0" style={libFolder() === f ? { color: P() } : {}} />
                      <span class="font-semibold text-[13px] truncate">{f || 'Uncategorized'}</span>
                    </span>
                    <span class="text-[10px] font-mono font-bold text-slate-500">{kindItems().filter(i => i.folder === f).length}</span>
                  </button>
                )}</For>
                <Show when={folders().length === 0}><span class="text-[11px] text-slate-600">No folders yet.</span></Show>
              </div>
            </Panel>
          </div>

          <div class="flex flex-col gap-4 min-w-0">
            <Show when={picked().length > 0}>
              <div class="flex flex-wrap items-center gap-2 rounded-xl border px-3 py-2"
                style={{ 'border-color': `${P()}55`, background: `${P()}12` }}>
                <span class="text-[11px] font-black text-white">{picked().length} selected</span>
                <button onClick={() => setPicked(shown().map(i => i.key))} class="px-2.5 py-1 rounded-lg border border-[#334155] bg-[#020617] text-[10px] font-bold text-slate-300 hover:text-white">Select all here</button>
                <button onClick={clearPicked} class="px-2.5 py-1 rounded-lg border border-[#334155] bg-[#020617] text-[10px] font-bold text-slate-300 hover:text-white">Clear</button>
                <button onClick={() => setBulkOpen(true)} class="ml-auto flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-600/20 text-rose-300 border border-rose-500/50 text-[10px] font-black uppercase tracking-widest hover:bg-rose-600/40">
                  <Trash2 size={12} /> Delete selected
                </button>
              </div>
            </Show>

            <Show when={shown().length > 0} fallback={
              <Panel title="Nothing here" icon={<Folder size={15} />} accent={P()} delay={80}>
                <EmptyState accent={P()} icon={<Shirt size={30} />} title="Empty folder"
                  sub={libSearch() ? 'Nothing matches your search.' : 'Paint a skin, make a cape + elytra sheet or design a banner, then press Save.'}
                  action="Open editor" onAction={() => setViewTab('skin')} />
              </Panel>
            }>
              <div class="grid gap-4" style={{ 'grid-template-columns': `repeat(${rootW() >= 1400 ? 3 : rootW() >= 900 ? 2 : 1}, minmax(0,1fr))` }}>
                <For each={shown()}>{i => {
                  const on = () => picked().includes(i.key);
                  const kindColor = i.kind === 'banner' ? '#ffaa00' : i.kind === 'skin' ? '#55ffff' : '#c084fc';
                  return (
                    <div class="rounded-2xl border p-4 flex flex-col gap-3 kit-card relative"
                      style={{ 'border-color': on() ? P() : '#1e293b', background: 'linear-gradient(160deg, rgba(15,23,42,.85), rgba(6,10,22,.95))' }}>
                      <button onClick={() => togglePick(i.key)}
                        class="absolute top-3 right-3 w-5 h-5 rounded-md border-2 flex items-center justify-center transition-all z-10"
                        style={{ 'border-color': on() ? P() : '#475569', background: on() ? P() : 'rgba(2,6,23,.8)' }}
                        title="Select">
                        <Show when={on()}><Check size={12} class="text-[#06101f]" stroke-width={4} /></Show>
                      </button>
                      <div class="flex items-start gap-3 pr-7">
                        <Show when={i.kind === 'banner'} fallback={
                          <Show when={i.kind === 'skin'} fallback={
                            <img src={i.data.dataUrl} class="w-[72px] rounded-lg border border-[#1e293b] bg-[#020617]" style={{ 'image-rendering': 'pixelated' }} />
                          }>
                            <HeadThumb url={i.data.dataUrl} size={56} />
                          </Show>
                        }>
                          <BannerFlag base={() => i.data.base} layers={() => i.data.layers || []} w={() => 32} />
                        </Show>
                        <div class="min-w-0 flex-1">
                          <span class="text-[14px] font-bold text-white truncate block">{i.name}</span>
                          <span class="text-[9px] font-black uppercase tracking-widest" style={{ color: kindColor }}>
                            {i.kind === 'skin' ? (i.data.model === 'slim' ? 'Skin · slim' : 'Skin · classic') : i.kind === 'banner' ? `Banner · ${(i.data.layers || []).length} layers` : 'Cape + elytra · 64×32'}
                          </span>
                          <div class="text-[9px] text-slate-500 font-semibold mt-0.5">{i.folder || 'Uncategorized'}</div>
                        </div>
                      </div>
                      <div class="rounded-lg border border-[#131f36] p-2 flex justify-center items-center min-h-[110px]"
                        style={{ background: checkerA() }}>
                        <Show when={i.kind === 'banner'} fallback={
                          <img src={i.data.dataUrl} class="max-w-full max-h-[120px] rounded" style={{ 'image-rendering': 'pixelated' }} alt={i.name} />
                        }>
                          <BannerFlag base={() => i.data.base} layers={() => i.data.layers || []} w={() => 52} />
                        </Show>
                      </div>
                      <div class="grid grid-cols-2 gap-2">
                        <button onClick={() => openItem(i)} class="flex items-center justify-center gap-1.5 px-2 py-2 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all hover:brightness-125"
                          style={{ background: P(), color: '#06101f' }}><Pencil size={12} /> Open</button>
                        <button onClick={() => exportItem(i)} class="flex items-center justify-center gap-1.5 px-2 py-2 rounded-lg border border-cyan-500/40 bg-cyan-500/10 text-[10px] font-black uppercase tracking-widest text-cyan-300 hover:bg-cyan-500/25 transition-colors">
                          <Download size={12} /> PNG
                        </button>
                      </div>
                      <div class="grid grid-cols-3 gap-2">
                        <button onClick={() => { setEditTarget(i); setEditName(i.name); setEditFolder(i.folder); setEditOpen(true); }}
                          class="flex items-center justify-center gap-1 px-2 py-1.5 rounded-lg border border-blue-500/30 bg-blue-500/10 text-[10px] font-bold text-blue-300 hover:bg-blue-500 hover:text-white transition-colors"><Edit size={11} /> Rename</button>
                        <button onClick={() => duplicateItem(i)}
                          class="flex items-center justify-center gap-1 px-2 py-1.5 rounded-lg border border-[#334155] bg-[#020617] text-[10px] font-bold text-slate-300 hover:text-white transition-colors"><Copy size={11} /> Copy</button>
                        <button onClick={() => setDelTarget(i)}
                          class="flex items-center justify-center gap-1 px-2 py-1.5 rounded-lg border border-rose-500/30 bg-rose-500/10 text-[10px] font-bold text-rose-300 hover:bg-rose-500 hover:text-white transition-colors"><Trash2 size={11} /> Delete</button>
                      </div>
                    </div>
                  );
                }}</For>
              </div>
            </Show>
          </div>
        </div>
      </Show>

      <div class="flex items-center justify-center gap-2 pt-1 text-[9px] font-black uppercase tracking-[0.28em] text-slate-700">
        <Shirt size={11} /> Skins · cape + elytra · banners - all stored in your profile
      </div>
    </div>
  );
}