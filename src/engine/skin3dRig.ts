export type V3 = [number, number, number];
export type Rect = [number, number, number, number];
export type FaceName = "top" | "bottom" | "right" | "front" | "left" | "back";
export type ModelId = "classic" | "slim";
export type SkinPose = "idle" | "walk" | "wave" | "statue";
export type WingPose = "stand" | "sneak" | "fly" | "flap";
export type CapePose = "still" | "walk" | "sneak" | "gust";
export type GearView = "none" | "elytra" | "cape" | "both";
export interface Spec {
  x: number;
  y: number;
  w: number;
  h: number;
  d: number;
}
export const FACE_NAMES: FaceName[] = [
  "top",
  "bottom",
  "right",
  "front",
  "left",
  "back",
];
export const D2R = Math.PI / 180;
export function skinLayout(model: ModelId): Record<string, Spec> {
  const aw = model === "slim" ? 3 : 4;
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
    leftLegO: { x: 0, y: 48, w: 4, h: 12, d: 4 },
  };
}
export function faceRects(s: Spec): Record<FaceName, Rect> {
  const { x, y, w, h, d } = s;
  return {
    top: [x + d, y, w, d],
    bottom: [x + d + w, y, w, d],
    right: [x, y + d, d, h],
    front: [x + d, y + d, w, h],
    left: [x + d + w, y + d, d, h],
    back: [x + d + w + d, y + d, w, h],
  };
}
export interface Box3 {
  part: string;
  layer: "base" | "overlay";
  src: "skin" | "gear";
  ghost: boolean;
  pos: V3;
  pivot: V3 | null;
  order: "zx" | "xz";
  doubleSided: boolean;
  faces: { name: FaceName; rect: Rect; corners: V3[]; normal: V3 }[];
}
export function boxFrom(
  part: string,
  layer: "base" | "overlay",
  src: "skin" | "gear",
  spec: Spec,
  size: V3,
  pos: V3,
  pivot: V3 | null,
  ghost = false,
  order: "zx" | "xz" = "zx",
  doubleSided = false,
): Box3 {
  const [w, h, dp] = size;
  const hw = w / 2,
    hh = h / 2,
    hd = dp / 2;
  const rects = faceRects(spec);
  const C = (x: number, y: number, z: number): V3 => [x, y, z];
  const faces: Box3["faces"] = [
    {
      name: "front",
      rect: rects.front,
      normal: [0, 0, 1],
      corners: [C(-hw, hh, hd), C(hw, hh, hd), C(hw, -hh, hd), C(-hw, -hh, hd)],
    },
    {
      name: "back",
      rect: rects.back,
      normal: [0, 0, -1],
      corners: [
        C(hw, hh, -hd),
        C(-hw, hh, -hd),
        C(-hw, -hh, -hd),
        C(hw, -hh, -hd),
      ],
    },
    {
      name: "right",
      rect: rects.right,
      normal: [-1, 0, 0],
      corners: [
        C(-hw, hh, -hd),
        C(-hw, hh, hd),
        C(-hw, -hh, hd),
        C(-hw, -hh, -hd),
      ],
    },
    {
      name: "left",
      rect: rects.left,
      normal: [1, 0, 0],
      corners: [C(hw, hh, hd), C(hw, hh, -hd), C(hw, -hh, -hd), C(hw, -hh, hd)],
    },
    {
      name: "top",
      rect: rects.top,
      normal: [0, 1, 0],
      corners: [C(-hw, hh, -hd), C(hw, hh, -hd), C(hw, hh, hd), C(-hw, hh, hd)],
    },
    {
      name: "bottom",
      rect: rects.bottom,
      normal: [0, -1, 0],
      corners: [
        C(-hw, -hh, -hd),
        C(hw, -hh, -hd),
        C(hw, -hh, hd),
        C(-hw, -hh, hd),
      ],
    },
  ];
  return { part, layer, src, ghost, pos, pivot, order, doubleSided, faces };
}
export const mapCorners = (b: Box3, f: (v: V3) => V3): Box3 => ({
  ...b,
  faces: b.faces.map((x) => ({
    ...x,
    corners: x.corners.map(f),
    normal: f(x.normal),
  })),
});
export const mirrorX = (b: Box3): Box3 =>
  mapCorners(b, (v) => [-v[0], v[1], v[2]]);
export const turnYpi = (b: Box3): Box3 =>
  mapCorners(b, (v) => [-v[0], v[1], -v[2]]);
export function buildSkinBoxes(m: ModelId, outer: boolean): Box3[] {
  const L = skinLayout(m);
  const aw = m === "slim" ? 3 : 4;
  const defs: [string, "base" | "overlay", Spec, V3, V3, V3 | null][] = [
    ["head", "base", L.head, [8, 8, 8], [0, 28, 0], [0, 24, 0]],
    ["body", "base", L.body, [8, 12, 4], [0, 18, 0], null],
    [
      "rightArm",
      "base",
      L.rightArm,
      [aw, 12, 4],
      [-(4 + aw / 2), 18, 0],
      [-(4 + aw / 2), 24, 0],
    ],
    [
      "leftArm",
      "base",
      L.leftArm,
      [aw, 12, 4],
      [4 + aw / 2, 18, 0],
      [4 + aw / 2, 24, 0],
    ],
    ["rightLeg", "base", L.rightLeg, [4, 12, 4], [-2, 6, 0], [-2, 12, 0]],
    ["leftLeg", "base", L.leftLeg, [4, 12, 4], [2, 6, 0], [2, 12, 0]],
  ];
  if (outer) {
    defs.push(
      ["head", "overlay", L.headO, [8.5, 8.5, 8.5], [0, 28, 0], [0, 24, 0]],
      ["body", "overlay", L.bodyO, [8.5, 12.5, 4.5], [0, 18, 0], null],
      [
        "rightArm",
        "overlay",
        L.rightArmO,
        [aw + 0.5, 12.5, 4.5],
        [-(4 + aw / 2), 18, 0],
        [-(4 + aw / 2), 24, 0],
      ],
      [
        "leftArm",
        "overlay",
        L.leftArmO,
        [aw + 0.5, 12.5, 4.5],
        [4 + aw / 2, 18, 0],
        [4 + aw / 2, 24, 0],
      ],
      [
        "rightLeg",
        "overlay",
        L.rightLegO,
        [4.5, 12.5, 4.5],
        [-2, 6, 0],
        [-2, 12, 0],
      ],
      [
        "leftLeg",
        "overlay",
        L.leftLegO,
        [4.5, 12.5, 4.5],
        [2, 6, 0],
        [2, 12, 0],
      ],
    );
  }
  return defs.map(([part, layer, spec, size, pos, pivot]) =>
    boxFrom(part, layer, "skin", spec, size, pos, pivot),
  );
}
// ---- CAPE + ELYTRA (vanilla sheet: cape left, elytra right) ----
export const CAPE_SPEC: Spec = { x: 0, y: 0, w: 10, h: 16, d: 1 };
export const ELYTRA_SPEC: Spec = { x: 22, y: 0, w: 10, h: 20, d: 2 };
// The vanilla elytra silhouette (minecraft-cape-creator clearRect calls),
// expressed on the BACK art rect (u 0..9, v 0..19).
export const wingCut = (u: number, v: number): boolean =>
  (u === 0 && v >= 14) ||
  (u === 1 && v >= 17) ||
  (u === 2 && v >= 19) ||
  (u === 6 && v === 0) ||
  (u === 7 && v <= 1) ||
  (u === 8 && v <= 4) ||
  (u === 9 && v <= 8);
export const WING_PX = 2,
  WING_PY = 22,
  WING_PZ = -2;
export function buildElytraBoxes(): Box3[] {
  const left = boxFrom(
    "leftWing",
    "base",
    "gear",
    ELYTRA_SPEC,
    [12, 22, 4],
    [WING_PX + 2, WING_PY - 11, WING_PZ - 1],
    [WING_PX, WING_PY, WING_PZ],
    false,
    "xz",
    true,
  );
  const rightCore = boxFrom(
    "rightWing",
    "base",
    "gear",
    ELYTRA_SPEC,
    [12, 22, 4],
    [-(WING_PX + 2), WING_PY - 11, WING_PZ - 1],
    [-WING_PX, WING_PY, WING_PZ],
    false,
    "xz",
    true,
  );
  return [left, mirrorX(rightCore)];
}
export const CAPE_TILT = 0.2;
export const CAPE_PIVOT: V3 = [
  0,
  6.25 + 18 - 8 + 8 * Math.cos(CAPE_TILT),
  -3 - 0.5 + 8 * Math.sin(CAPE_TILT),
];
export function buildCapeBoxes(pushBack = 0): Box3[] {
  const core = boxFrom(
    "cape",
    "base",
    "gear",
    CAPE_SPEC,
    [10, 16, 1],
    [0, 0, 0],
    null,
  );
  const shifted = mapCorners(core, (v) => [v[0], v[1] - 8, v[2]]);
  const turned = turnYpi(shifted);
  const p: V3 = [CAPE_PIVOT[0], CAPE_PIVOT[1], CAPE_PIVOT[2] - pushBack];
  return [{ ...turned, pos: p, pivot: p, order: "zx", doubleSided: true }];
}
// ---- POSES ----
export interface Angles {
  rx: number;
  rz: number;
  dy?: number;
}
export function rigAngles(
  t: number,
  cfg: {
    mode: "skin" | "gear";
    gearView?: GearView;
    skinPose?: SkinPose;
    wingPose?: WingPose;
    capePose?: CapePose;
  },
): Record<string, Angles> {
  const z0: Angles = { rx: 0, rz: 0 };
  const breathe = Math.sin(t * 1.7) * 0.06;
  const idle: Record<string, Angles> = {
    head: { rx: Math.sin(t * 0.9) * 0.04, rz: 0 },
    body: z0,
    rightArm: { rx: breathe, rz: 0 },
    leftArm: { rx: -breathe, rz: 0 },
    rightLeg: z0,
    leftLeg: z0,
  };
  const out: Record<string, Angles> = { ...idle };
  if (cfg.mode === "skin") {
    const p = cfg.skinPose || "idle";
    if (p === "walk") {
      const sw = Math.sin(t * 5) * 0.75;
      return {
        head: { rx: Math.sin(t * 2.5) * 0.06, rz: 0 },
        body: z0,
        rightArm: { rx: -sw, rz: 0 },
        leftArm: { rx: sw, rz: 0 },
        rightLeg: { rx: sw, rz: 0 },
        leftLeg: { rx: -sw, rz: 0 },
      };
    }
    if (p === "wave")
      return {
        ...idle,
        head: { rx: 0, rz: 0.08 },
        rightArm: { rx: 0, rz: -2.3 + Math.sin(t * 7) * 0.28 },
      };
    if (p === "statue")
      return {
        head: z0,
        body: z0,
        rightArm: { rx: 0, rz: -1.57 },
        leftArm: { rx: 0, rz: 1.57 },
        rightLeg: z0,
        leftLeg: z0,
      };
    return idle;
  }
  const v = cfg.gearView || "none";
  if (v === "elytra" || v === "both") {
    const wp = cfg.wingPose || "stand";
    let rx = 15 * D2R,
      rz = 8 * D2R,
      dy = 0;
    if (wp === "sneak") {
      rx = 40 * D2R;
      rz = 45 * D2R;
      dy = -3;
    } else if (wp === "fly") {
      rx = 20 * D2R;
      rz = 90 * D2R;
    } else if (wp === "flap") {
      const f = Math.sin(t * 4);
      rx = (20 + f * 7) * D2R;
      rz = (72 + f * 26) * D2R;
    }
    out.leftWing = { rx, rz, dy };
    out.rightWing = { rx, rz: -rz, dy };
    if (wp === "fly" || wp === "flap") {
      out.rightLeg = { rx: 0.12, rz: -0.05 };
      out.leftLeg = { rx: 0.12, rz: 0.05 };
      out.rightArm = { rx: 0.2, rz: -0.12 };
      out.leftArm = { rx: 0.2, rz: 0.12 };
    }
  }
  if (v === "cape" || v === "both") {
    const cp = cfg.capePose || "still";
    let rx = CAPE_TILT,
      rz = 0,
      dy = 0;
    if (cp === "walk") {
      rx = CAPE_TILT + Math.abs(Math.sin(t * 3)) * 0.34;
      rz = Math.sin(t * 1.6) * 0.05;
    } else if (cp === "sneak") {
      rx = 0.52;
      dy = -2;
    } else if (cp === "gust") {
      rx = CAPE_TILT + 0.28 + Math.sin(t * 3) * 0.24;
      rz = Math.sin(t * 2.2) * 0.13;
    }
    out.cape = { rx, rz, dy };
  }
  return out;
}
