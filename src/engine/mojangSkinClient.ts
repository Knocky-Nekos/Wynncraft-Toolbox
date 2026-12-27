export interface FetchedSkin {
  canvas: HTMLCanvasElement;
  slim: boolean;
  slimKnown: boolean;
  source: "Mojang" | "default";
  username: string;
  uuid: string | null;
}
type Rect = [number, number, number, number];
const mkCanvas = (w: number, h: number) => {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c;
};
export const bareUuid = (u: string | null | undefined) =>
  String(u || "").replace(/-/g, "");
export const skinKey = (name: string, uuid?: string | null) =>
  String(uuid || name || "").toLowerCase();
const aliasKeys = (name: string, uuid?: string | null): string[] => {
  const out: string[] = [];
  const u = bareUuid(uuid).toLowerCase();
  const n = String(name || "")
    .trim()
    .toLowerCase();
  if (u) out.push(u);
  if (n && !out.includes(n)) out.push(n);
  return out;
};
function loadImg(url: string, ms = 9000): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    if (/^https?:/i.test(url)) img.crossOrigin = "anonymous";
    let done = false;
    const fin = (v: HTMLImageElement | null) => {
      if (done) return;
      done = true;
      clearTimeout(t);
      resolve(v);
    };
    const t = setTimeout(() => fin(null), ms);
    img.onload = () => {
      const w = img.naturalWidth,
        h = img.naturalHeight;
      fin(w === 64 && (h === 64 || h === 32) ? img : null);
    };
    img.onerror = () => fin(null);
    img.src = url;
  });
}
// Permissive loader for bundled local icons (any size).
function loadAnyImg(url: string, ms = 6000): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    let done = false;
    const fin = (v: HTMLImageElement | null) => {
      if (done) return;
      done = true;
      clearTimeout(t);
      resolve(v);
    };
    const t = setTimeout(() => fin(null), ms);
    img.onload = () => fin((img.naturalWidth || 0) >= 2 ? img : null);
    img.onerror = () => fin(null);
    img.src = url;
  });
}
// Classic-layout arm/leg rects, only needed to mirror legacy 64x32 skins.
const LEGACY: Record<string, Rect> = {
  raF: [44, 20, 4, 12],
  raB: [52, 20, 4, 12],
  raR: [40, 20, 4, 12],
  raL: [48, 20, 4, 12],
  raT: [44, 16, 4, 4],
  raD: [48, 16, 4, 4],
  laF: [36, 52, 4, 12],
  laB: [44, 52, 4, 12],
  laR: [32, 52, 4, 12],
  laL: [40, 52, 4, 12],
  laT: [36, 48, 4, 4],
  laD: [40, 48, 4, 4],
  rlF: [4, 20, 4, 12],
  rlB: [12, 20, 4, 12],
  rlR: [0, 20, 4, 12],
  rlL: [8, 20, 4, 12],
  rlT: [4, 16, 4, 4],
  rlD: [8, 16, 4, 4],
  llF: [20, 52, 4, 12],
  llB: [28, 52, 4, 12],
  llR: [16, 52, 4, 12],
  llL: [24, 52, 4, 12],
  llT: [20, 48, 4, 4],
  llD: [24, 48, 4, 4],
};
export function normalizeSkin(
  img: HTMLImageElement,
  knownSlim: boolean | null,
): { canvas: HTMLCanvasElement; slim: boolean; slimKnown: boolean } {
  const cv = mkCanvas(64, 64);
  const ctx = cv.getContext("2d", { willReadFrequently: true })!;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(img, 0, 0);
  const h = img.naturalHeight || img.height;
  if (h === 32) {
    try {
      const flipCopy = (src: Rect, dst: Rect) => {
        const [su, sv, sw, sh] = src;
        const [du, dv, dw, dh] = dst;
        if (sw !== dw || sh !== dh) return;
        for (let j = 0; j < sh; j++)
          for (let i = 0; i < sw; i++) {
            const p = ctx.getImageData(su + i, sv + j, 1, 1).data;
            ctx.clearRect(du + (dw - 1 - i), dv + j, 1, 1);
            if (p[3]) {
              ctx.fillStyle = `rgba(${p[0]},${p[1]},${p[2]},${p[3] / 255})`;
              ctx.fillRect(du + (dw - 1 - i), dv + j, 1, 1);
            }
          }
      };
      const pairs: [Rect, Rect][] = [
        [LEGACY.raF, LEGACY.laF],
        [LEGACY.raB, LEGACY.laB],
        [LEGACY.raR, LEGACY.laR],
        [LEGACY.raL, LEGACY.laL],
        [LEGACY.raT, LEGACY.laT],
        [LEGACY.raD, LEGACY.laD],
        [LEGACY.rlF, LEGACY.llF],
        [LEGACY.rlB, LEGACY.llB],
        [LEGACY.rlR, LEGACY.llR],
        [LEGACY.rlL, LEGACY.llL],
        [LEGACY.rlT, LEGACY.llT],
        [LEGACY.rlD, LEGACY.llD],
      ];
      for (const [s, d] of pairs) flipCopy(s, d);
    } catch {
      /* keep the base draw */
    }
    return { canvas: cv, slim: false, slimKnown: true };
  }
  if (knownSlim !== null)
    return { canvas: cv, slim: knownSlim, slimKnown: true };
  let slim = false;
  try {
    const d = ctx.getImageData(0, 0, 64, 64).data;
    const alpha = (x: number, y: number) => d[(y * 64 + x) * 4 + 3];
    slim = alpha(54, 20) === 0 && alpha(46, 52) === 0;
  } catch {
    /* keep classic */
  }
  return { canvas: cv, slim, slimKnown: false };
}
/** Cut the head out of a full skin locally: front face + hat layer, 64x64. */
export function composeHead(skin: HTMLCanvasElement): HTMLCanvasElement {
  const cv = mkCanvas(64, 64);
  const ctx = cv.getContext("2d")!;
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, 64, 64);
  ctx.drawImage(skin, 8, 8, 8, 8, 0, 0, 64, 64);
  ctx.drawImage(skin, 40, 8, 8, 8, 0, 0, 64, 64);
  return cv;
}
function canvasToImage(
  cv: HTMLCanvasElement,
): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = cv.toDataURL("image/png");
  });
}
const skinCache = new Map<string, FetchedSkin>();
const skinPending = new Map<string, Promise<FetchedSkin | null>>();
const skinErrors = new Map<string, string>();
const headPending = new Map<string, Promise<HTMLImageElement | null>>();
function remember(entry: FetchedSkin, keys: string[]) {
  const all = new Set(keys);
  if (entry.uuid) all.add(bareUuid(entry.uuid).toLowerCase());
  if (entry.username) all.add(String(entry.username).trim().toLowerCase());
  for (const k of all) skinCache.set(k, entry);
  while (skinCache.size > 90) {
    const oldest = skinCache.keys().next().value as string | undefined;
    if (oldest === undefined) break;
    skinCache.delete(oldest);
  }
}
export function getCachedSkin(
  name: string,
  uuid?: string | null,
): FetchedSkin | null {
  for (const k of aliasKeys(name, uuid)) {
    const hit = skinCache.get(k);
    if (hit) return hit;
  }
  return null;
}
export function forgetSkin(name: string, uuid?: string | null) {
  for (const k of aliasKeys(name, uuid)) {
    skinCache.delete(k);
    skinErrors.delete(k);
  }
}
export function skinErrorFor(
  name: string,
  uuid?: string | null,
): string | null {
  for (const k of aliasKeys(name, uuid)) {
    const e = skinErrors.get(k);
    if (e) return e;
  }
  return null;
}
export function fetchSkin(
  name: string,
  uuid?: string | null,
  allowDefault = false,
  force = false,
): Promise<FetchedSkin | null> {
  const keys = aliasKeys(name, uuid);
  if (!keys.length) return Promise.resolve(null);
  if (!force) {
    for (const k of keys) {
      const hit = skinCache.get(k);
      if (hit) {
        remember(hit, keys);
        return Promise.resolve(hit);
      }
    }
    for (const k of keys) {
      const pend = skinPending.get(k);
      if (pend) return pend;
    }
  }
  for (const k of keys) skinErrors.delete(k);
  const p = (async (): Promise<FetchedSkin | null> => {
    const cleanName = String(name || "").trim();
    const bare = bareUuid(uuid);
    let err = "Mojang could not be reached.";
    // OFFICIAL MOJANG - through the main process (Wynncraft backs up the UUID).
    const api = (window as any).wynnApi;
    if (typeof api?.mojangSkin === "function") {
      try {
        const res = await api.mojangSkin({
          username: cleanName,
          uuid: bare || null,
          force,
        });
        if (res?.success && res.data?.dataUrl) {
          const img = await loadImg(res.data.dataUrl);
          if (img) {
            const known =
              res.data.model === "slim"
                ? true
                : res.data.model === "classic"
                  ? false
                  : null;
            const n = normalizeSkin(img, known);
            const out: FetchedSkin = {
              ...n,
              source: "Mojang",
              username: res.data.username || cleanName,
              uuid: res.data.uuid || uuid || null,
            };
            remember(out, keys);
            return out;
          }
          err = "The downloaded texture could not be read.";
        } else if (res?.error) {
          err = String(res.error);
        }
      } catch (e: any) {
        err = e?.message || err;
      }
    } else {
      err = "The skin service is not registered yet - restart the app once.";
    }
    // Optional bundled template. The Characters panel never asks for it.
    if (allowDefault) {
      const d = await loadImg("/skinmaker/default.png");
      if (d) {
        const n = normalizeSkin(d, null);
        return {
          ...n,
          source: "default",
          username: cleanName,
          uuid: uuid || null,
        };
      }
    }
    for (const k of keys) skinErrors.set(k, err);
    return null;
  })();
  for (const k of keys) skinPending.set(k, p);
  p.finally(() => {
    for (const k of keys) skinPending.delete(k);
  }).catch(() => {});
  return p;
}
/** Fire-and-forget warm-up, run in PARALLEL with the Wynncraft stats request. */
export function prefetchSkin(name: string, uuid?: string | null): void {
  const n = String(name || "").trim();
  if (!n && !bareUuid(uuid)) return;
  void fetchSkin(n, uuid, false, false).catch(() => {});
}
export function refetchSkin(
  name: string,
  uuid?: string | null,
  allowDefault = false,
): Promise<FetchedSkin | null> {
  forgetSkin(name, uuid);
  return fetchSkin(name, uuid, allowDefault, true);
}
/** Player head for map markers: cut locally from the official Mojang skin. */
export function fetchHeadImage(
  name: string,
  uuid?: string | null,
): Promise<HTMLImageElement | null> {
  const key = aliasKeys(name, uuid)[0];
  if (!key) return Promise.resolve(null);
  const pend = headPending.get(key);
  if (pend) return pend;
  const p = (async (): Promise<HTMLImageElement | null> => {
    const skin = await fetchSkin(name, uuid, false);
    if (skin) {
      const img = await canvasToImage(composeHead(skin.canvas));
      if (img) return img;
    }
    // Bundled local head icon - the only fallback, never a third-party service.
    return loadAnyImg("/wynncraft/mapicons/player_head.png");
  })();
  headPending.set(key, p);
  p.finally(() => headPending.delete(key)).catch(() => {});
  return p;
}
