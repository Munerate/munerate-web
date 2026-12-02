/**
 * Poses — art direction for the field at runtime.
 *
 * A pose is a partial description of where the sheaf sits and how loud the
 * engraving is. The engine eases from the current pose to the target with a
 * critically damped spring, so a pose change is always a movement of the same
 * sheet, never a cut. Anything a pose leaves out falls back to the instance's
 * own config (what `createGuillocheField` was given).
 *
 * Units are world units: x spans ±worldHalfWidth across the viewport, y is up,
 * 0 is the viewport centre.
 */
import type { GuillocheConfig } from "./config";

export interface FieldPose {
  band?: {
    /** Vertical centre of the sheaf. */
    centerY?: number;
    /** Half-extent of the sheaf. */
    height?: number;
    /** Slope of the sheaf's axis; positive rises to the right. */
    tilt?: number;
    opacity?: number;
  };
  lattice?: { opacity?: number };
  /** The eye. `thin: 0, push: 0` closes it. */
  clearing?: {
    center?: [number, number];
    radius?: [number, number];
    push?: number;
    thin?: number;
  };
  /** Phase offset (radians) added to the scroll-driven flow. */
  flow?: number;
  /** 0..1 — how far the sheaf roams on its own path as the page scrolls. */
  wander?: number;
}

/** Flat order used by the engine's springs. */
export const POSE_KEYS = [
  "bandY",
  "bandH",
  "tilt",
  "bandOpacity",
  "latOpacity",
  "cx",
  "cy",
  "rx",
  "ry",
  "push",
  "thin",
  "flow",
  "wander",
] as const;

export type PoseVector = Float32Array;

export function basePose(cfg: GuillocheConfig): PoseVector {
  return Float32Array.of(
    cfg.band.centerY,
    cfg.band.height,
    cfg.band.tilt,
    cfg.band.opacity,
    cfg.lattice.opacity,
    cfg.clearing.center[0],
    cfg.clearing.center[1],
    cfg.clearing.radius[0],
    cfg.clearing.radius[1],
    cfg.clearing.push,
    cfg.clearing.thin,
    0,
    cfg.scroll.wander,
  );
}

/** `pose` over `base`; missing fields keep the base value. */
export function resolvePose(base: PoseVector, pose: FieldPose): PoseVector {
  const v = Float32Array.from(base);
  const set = (i: number, x: number | undefined) => {
    if (typeof x === "number" && Number.isFinite(x)) v[i] = x;
  };
  set(0, pose.band?.centerY);
  set(1, pose.band?.height);
  set(2, pose.band?.tilt);
  set(3, pose.band?.opacity);
  set(4, pose.lattice?.opacity);
  set(5, pose.clearing?.center?.[0]);
  set(6, pose.clearing?.center?.[1]);
  set(7, pose.clearing?.radius?.[0]);
  set(8, pose.clearing?.radius?.[1]);
  set(9, pose.clearing?.push);
  set(10, pose.clearing?.thin);
  set(11, pose.flow);
  set(12, pose.wander);
  return v;
}

const CLOSED = { push: 0, thin: 0 } as const;

/**
 * Named presets for `data-field-pose`. "cover" is deliberately empty: it is
 * the instance's own config, i.e. the original landing composition.
 */
export const POSES = {
  /** The landing: the sheaf through the middle, the eye open on the wordmark. */
  cover: { wander: 0 },
  /** Behind long-form text: faint ground, a low thin sheaf, no eye. */
  quiet: {
    lattice: { opacity: 0.1 },
    band: { opacity: 0.26, height: 0.34, centerY: -0.55, tilt: 0 },
    clearing: CLOSED,
    wander: 0.7,
  },
  /** Quieter still: the ground and a whisper of the sheaf. */
  calm: {
    lattice: { opacity: 0.08 },
    band: { opacity: 0.14, height: 0.26, centerY: -0.2, tilt: 0 },
    clearing: CLOSED,
    wander: 0.5,
  },
  /** The sheaf crosses the left half, falling away to the right. */
  left: {
    lattice: { opacity: 0.12 },
    band: { opacity: 0.4, height: 0.4, centerY: -0.42, tilt: -0.42 },
    clearing: CLOSED,
    wander: 0.35,
  },
  /** The sheaf crosses the right half, rising out of the left. */
  right: {
    lattice: { opacity: 0.12 },
    band: { opacity: 0.4, height: 0.4, centerY: -0.42, tilt: 0.42 },
    clearing: CLOSED,
    wander: 0.35,
  },
  /** Along the foot of the screen. */
  low: {
    lattice: { opacity: 0.12 },
    band: { opacity: 0.42, height: 0.36, centerY: -0.82, tilt: 0.04 },
    clearing: CLOSED,
    wander: 0.25,
  },
  /** Along the head of the screen. */
  high: {
    lattice: { opacity: 0.12 },
    band: { opacity: 0.42, height: 0.36, centerY: 0.82, tilt: -0.04 },
    clearing: CLOSED,
    wander: 0.25,
  },
  /** The sheaf parts wide around the centre: a stage for a figure or a plate. */
  split: {
    lattice: { opacity: 0.13 },
    band: { opacity: 0.5, height: 0.62, centerY: 0, tilt: 0 },
    clearing: { center: [0, 0], radius: [1.5, 0.62], push: 0.6, thin: 0.92 },
    wander: 0,
  },
  /** Dense and loud, for a dramatic plate. Not for behind body text. */
  storm: {
    lattice: { opacity: 0.24 },
    band: { opacity: 0.78, height: 0.95, centerY: 0, tilt: 0.1 },
    clearing: CLOSED,
    wander: 1,
  },
} satisfies Record<string, FieldPose>;

export type PoseName = keyof typeof POSES;

/** A preset name, a JSON object, or a pose object → a pose. Unknown → null. */
export function parsePose(value: string | FieldPose | null | undefined): FieldPose | null {
  if (!value) return null;
  if (typeof value !== "string") return value;
  const key = value.trim();
  if (key in POSES) return POSES[key as PoseName];
  if (key.startsWith("{")) {
    try {
      const parsed: unknown = JSON.parse(key);
      if (parsed && typeof parsed === "object") return parsed as FieldPose;
    } catch {
      /* fall through */
    }
  }
  return null;
}

/** A quiet zone in CSS pixels relative to the canvas's top-left corner. */
export interface QuietRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export const MAX_QUIET = 6;
