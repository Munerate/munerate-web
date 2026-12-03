/**
 * Engraved machines — the stage.
 *
 * Framework-agnostic: give it a canvas and a scene id and it draws procedural
 * machines as a living engraving that dissolves into the page (see engrave.ts
 * for the look; rigs.ts and monuments.ts for what is drawn). three.js is
 * imported here, so a caller that loads this module lazily keeps three out of
 * the page's first load.
 *
 *   const stage = createMachineStage(canvas, { scene: "colossus" });
 *   stage?.setProgress(0.4);   // scroll position through the section
 *   stage?.destroy();
 *
 * Every stage on a page draws through ONE shared WebGL context and copies its
 * picture to its own 2D canvas, so a page can carry many stages without
 * running into the browser's limit on live WebGL contexts.
 */
import * as THREE from "three";
import { createShared, type Drawable, type Machine, type Palette, type RGB, type Shared, type V3 } from "./engrave";
import { vitruvian } from "./figure";
import { line, LINE_FIT, type LineController, type LineInput } from "./line";

export type { LineCellInput, LineInput } from "./line";

export { VITRUVIAN_ACTS, VITRUVIAN_LOOP_S, type VitruvianAct } from "./figure";
import { city, colossus, conveyor, dice, exchange, halls, ledger, press, sentinel, vault, voyage } from "./monuments";
import { aircraft, house, locomotive } from "./timeline";
import { weave, WEAVE_HALF, WEAVE_LENGTH } from "./weave";
import { Builder, L_FAINT, L_HAIR, L_TEAL, TEAL } from "./engrave";
import { arm, cell, datahall, drone, gpu, humanoid, quadruped, rack, rosette, track, tug } from "./rigs";

export type { Palette, RGB } from "./engrave";

export const SCENE_IDS = [
  "arm",
  "humanoid",
  "quadruped",
  "drone",
  "gpu",
  "rack",
  "datahall",
  "tug",
  "cell",
  "parade",
  "fleet",
  "swarm",
  "colossus",
  "city",
  "works",
  "convoy",
  "voyage",
  "dice",
  "ledger",
  "exchange",
  "trustee",
  "sentinel",
  "press",
  "vitruvian",
  "locomotive",
  "house",
  "aircraft",
  "weave",
  "line",
] as const;

export type SceneId = (typeof SCENE_IDS)[number];

export interface MachineStageOptions {
  scene: SceneId;
  /** 0 = one still frame and no loop, 1 = full motion. */
  motion?: 0 | 1;
  colors?: Palette;
  /**
   * The canvas is larger than the layout box it decorates (by 12% each
   * side): keep the subject sized to the box and let the surplus be the
   * vignette. Default false here; the React component turns it on.
   */
  bleed?: boolean;
}

export interface MachineStage {
  setMotion(motion: 0 | 1): void;
  setPalette(colors: Palette): void;
  /** Scroll position of the stage through the viewport, 0..1. */
  setProgress(progress: number): void;
  /**
   * How much of the stage's box is inside the viewport, 0..1: rising as it
   * enters, 1 while it is wholly on screen, falling as it leaves. Scenes
   * that form on scroll (the Vitruvian) are driven by this; others ignore
   * it. `immediate` skips the smoothing.
   */
  setVisibility(visible: number, immediate?: boolean): void;
  /** Pointer in -1..1 on both axes, for a little parallax. */
  setPointer(x: number, y: number): void;
  /** A drag offset in -1..1; the view orbits toward it and eases back at 0,0. */
  setDrag(x: number, y: number): void;
  /** Pause or resume the loop (off-screen, hidden tab). */
  setActive(active: boolean): void;
  /**
   * The "line" scene only: show this state of the factory twin's line.
   * Call it whenever the twin's state changes.
   */
  setLine(input: LineInput): void;
  /**
   * The "line" scene only: where to put each cell's label, as fractions of
   * the canvas (0..1 from its top left). `x, y` is above the robot; `px, py`
   * is its pad. Stable until the canvas is resized.
   */
  lineAnchors(): Array<{ id: string; x: number; y: number; px: number; py: number }>;
  /** The "line" scene only: the cell at this point of the canvas (fractions), if any. */
  pickLine(x: number, y: number): string | null;
  /** Jump the scene's clock to `seconds` (for captures and tests). */
  setTime(seconds: number): void;
  /** Draw one frame now. */
  render(): void;
  destroy(): void;
}

export const LIGHT_PALETTE: Palette = {
  ink: [0x0a / 255, 0x1b / 255, 0x2e / 255],
  ground: [0xf7 / 255, 0xf3 / 255, 0xe9 / 255],
  teal: [0x10 / 255, 0xb3 / 255, 0x9e / 255],
  mint: [0x7e / 255, 0xe6 / 255, 0xd1 / 255],
};

export const DARK_PALETTE: Palette = {
  ink: [0xe8 / 255, 0xec / 255, 0xef / 255],
  ground: [0x07 / 255, 0x12 / 255, 0x20 / 255],
  teal: [0x10 / 255, 0xb3 / 255, 0x9e / 255],
  mint: [0x7e / 255, 0xe6 / 255, 0xd1 / 255],
};

/**
 * Read the palette from CSS custom properties on `el` (--ink, --ground,
 * --teal, --mint). Works for any CSS colour syntax, color-mix() included.
 */
export function paletteFromCss(el: HTMLElement): Palette {
  const probe = document.createElement("span");
  probe.style.display = "none";
  el.appendChild(probe);
  const c = document.createElement("canvas");
  c.width = c.height = 1;
  const g = c.getContext("2d", { willReadFrequently: true });
  const get = (name: string, fallback: RGB): RGB => {
    if (!g) return fallback;
    probe.style.color = "";
    probe.style.color = `var(${name})`;
    const css = getComputedStyle(probe).color;
    if (!css) return fallback;
    g.clearRect(0, 0, 1, 1);
    g.fillStyle = css;
    g.fillRect(0, 0, 1, 1);
    const d = g.getImageData(0, 0, 1, 1).data;
    return (d[3] ?? 0) === 0 ? fallback : [(d[0] ?? 0) / 255, (d[1] ?? 0) / 255, (d[2] ?? 0) / 255];
  };
  const out: Palette = {
    ink: get("--ink", LIGHT_PALETTE.ink),
    ground: get("--ground", LIGHT_PALETTE.ground),
    teal: get("--teal", LIGHT_PALETTE.teal),
    mint: get("--mint", LIGHT_PALETTE.mint),
  };
  probe.remove();
  return out;
}

// ------------------------------------------------------------------- scenes

interface Camera {
  /** Angle around y from +z toward +x, radians. */
  az: number;
  /** Elevation, radians (negative looks up from below). */
  el: number;
  fov: number;
  /** >1 leaves air around the subject, <1 crops into it. */
  margin: number;
  /** How far the camera orbits as the stage scrolls through the viewport. */
  sweep: number;
  /** Shift the aim point, in units of the subject's height. */
  lift?: number;
  /** In wide frames, how far to set the subject off-centre (+ is right), 0..1. */
  shift?: number;
  /** Still-frame time for reduced motion: a moment when the pose reads well. */
  still: number;
  /** Pen weight for the scene: crowded or distant subjects want a finer pen. */
  pen?: number;
  /** Weight of the line-relief shading, 0..1 (default 1). */
  relief?: number;
  /** Spacing of the relief lines, as a multiple of the default. */
  pitch?: number;
  /** How far the relief lines step with the surface, 0..1 (default 1). */
  bend?: number;
  /** Light direction in view space, when the default (upper left) will not do. */
  light?: V3;
  /** A different view for frames narrower than about 5:4 (phones). */
  narrow?: { az: number; el: number; margin?: number };
}

interface Fade {
  /** World heights between which everything dissolves downward. */
  y?: [number, number];
  /** Where the distance fade starts and ends, in subject depths beyond its centre. */
  depth?: [number, number];
  /** Where the foreground fades in, in subject depths before its centre (far to near). */
  near?: [number, number];
  /** Floor fade radii as multiples of the subject's footprint radius. */
  floor?: [number, number];
}

interface Placed {
  m: Drawable;
  at?: V3;
  rotY?: number;
  scale?: number;
  /** Excluded from the camera fit (floors, far dressing). */
  dressing?: boolean;
}

interface SceneDef {
  camera: Camera;
  fade?: Fade;
  /** Frame exactly this box [min, max] instead of the solids' bounds. */
  fit?: [V3, V3];
  /**
   * The scene forms as it scrolls into view: its drawables are given the
   * stage's visibility (0..1) instead of its scroll progress, and its act is
   * announced on window as "munerate:act" at each change.
   */
  forms?: boolean;
  build(s: Shared): Placed[];
}

const cam = (c: Partial<Camera>): Camera => ({ az: 0.6, el: 0.2, fov: 26, margin: 1.12, sweep: 0.5, still: 1.6, ...c });

const SCENES: Record<SceneId, SceneDef> = {
  arm: {
    camera: cam({ az: 0.55, el: 0.2, margin: 1.02, still: 2.2 }),
    build: (s) => [{ m: arm(s) }, { m: rosette(s, 0.62), dressing: true }],
  },
  humanoid: {
    camera: cam({ az: 0.82, el: 0.12, margin: 1.1, still: 0.9 }),
    build: (s) => [{ m: humanoid(s) }, { m: rosette(s, 0.6), dressing: true }],
  },
  quadruped: {
    camera: cam({ az: 0.62, el: 0.24, margin: 1.2, still: 0.4 }),
    build: (s) => [{ m: quadruped(s) }, { m: rosette(s, 0.62), dressing: true }],
  },
  drone: {
    camera: cam({ az: 0.55, el: 0.3, margin: 1.08, lift: -0.35, still: 0.7 }),
    build: (s) => [{ m: drone(s), at: [0, 0.62, 0], scale: 1.5 }, { m: rosette(s, 0.5, 4), dressing: true }],
  },
  gpu: {
    camera: cam({ az: 0.0, el: 0.12, margin: 1.22, sweep: 0.35, still: 1.2 }),
    build: (s) => [{ m: gpu(s) }, { m: rosette(s, 0.62), dressing: true }],
  },
  rack: {
    camera: cam({ az: 0.62, el: 0.14, margin: 1.06, sweep: 0.45, still: 1 }),
    build: (s) => [{ m: rack(s) }, { m: rosette(s, 0.95), dressing: true }],
  },
  datahall: {
    // One-point perspective straight down the aisle; it dissolves at every edge.
    camera: cam({ az: 1.515, el: 0.045, fov: 38, margin: 0.6, sweep: 0.09, lift: -0.04, still: 1, pen: 0.8 }),
    fade: { depth: [0.5, 1.5], near: [0.45, 1.0], floor: [0.5, 1.1] },
    build: (s) => [{ m: datahall(s) }],
  },
  tug: {
    camera: cam({ az: 0.66, el: 0.26, margin: 1.34, still: 1 }),
    fade: { floor: [1.1, 2.6] },
    build: (s) => [{ m: tug(s) }, { m: track(s, 3.4, 0.5, 5), dressing: true }],
  },
  cell: {
    camera: cam({ az: 0.52, el: 0.26, margin: 1.08, sweep: 0.45, still: 2 }),
    build: (s) => [{ m: cell(s) }, { m: rosette(s, 1.5, 4), dressing: true }],
  },
  parade: {
    camera: cam({ az: 0.26, el: 0.13, fov: 20, margin: 1.03, sweep: 0.2, still: 1.3, pen: 0.72 }),
    fade: { floor: [0.75, 1.2] },
    build: (s) => {
      const out: Placed[] = [{ m: track(s, 14.5, 1.1, 9), dressing: true }];
      const walkers: Array<[() => Machine, number, number]> = [
        [() => tug(s), -5.35, 0.05],
        [() => quadruped(s), -3.9, 0.25],
        [() => humanoid(s), -2.75, -0.1],
        [() => quadruped(s), -1.7, -0.3],
        [() => humanoid(s), -0.65, 0.2],
        [() => tug(s), 0.75, -0.05],
        [() => humanoid(s), 2.0, -0.2],
        [() => quadruped(s), 3.0, 0.3],
        [() => humanoid(s), 4.0, 0.1],
        [() => tug(s), 5.3, -0.1],
      ];
      walkers.forEach(([make, x, z], i) => {
        const m = make();
        m.offset = i * 1.37;
        out.push({ m, at: [x, 0, z] });
      });
      [
        [-4.1, 2.25, -0.3],
        [-1.2, 2.6, 0.2],
        [1.5, 2.3, -0.4],
        [4.6, 2.55, 0.1],
      ].forEach((p, i) => {
        const m = drone(s);
        m.offset = i * 2.1;
        out.push({ m, at: p as V3, scale: 1.15 });
      });
      return out;
    },
  },
  fleet: {
    camera: cam({ az: 0.7, el: 0.17, fov: 24, margin: 0.9, sweep: 0.4, still: 1.1, pen: 0.9 }),
    build: (s) => {
      const out: Placed[] = [{ m: rosette(s, 2.1, 6), dressing: true }];
      // Placed by where they fall in the frame: walker in front, the dog and
      // the tug flanking, the two arms working behind, drones overhead.
      out.push({ m: humanoid(s), at: [0.19, 0, 0.23] });
      const q = quadruped(s);
      q.offset = 0.8;
      out.push({ m: q, at: [1.3, 0, 0.15], rotY: -0.3 });
      out.push({ m: tug(s), at: [-0.75, 0, 1.7], rotY: 0.2 });
      out.push({ m: arm(s, { pedestal: 0.45 }), at: [-1.6, 0, 0.0], rotY: 2.6 });
      const a2 = arm(s, { pedestal: 0.3 });
      a2.offset = 3.3;
      out.push({ m: a2, at: [0.4, 0, -1.65], rotY: 2.0 });
      [
        [-1.0, 2.15, -0.5],
        [1.1, 2.35, -0.9],
      ].forEach((p, i) => {
        const d = drone(s);
        d.offset = i * 2.6;
        out.push({ m: d, at: p as V3, scale: 1.2 });
      });
      return out;
    },
  },
  swarm: {
    camera: cam({ az: 0.45, el: 0.16, margin: 0.96, sweep: 0.5, still: 0.8 }),
    build: (s) =>
      [
        [0, 0, 0, 1.5],
        [-1.25, 0.5, -0.9, 1.1],
        [1.3, 0.35, -0.6, 1.2],
        [-0.75, -0.55, 0.7, 1.0],
        [0.9, -0.45, 0.9, 0.95],
        [0.15, 0.95, -1.5, 0.9],
      ].map((p, i) => {
        const d = drone(s);
        d.offset = i * 1.9;
        return { m: d, at: [p[0]!, p[1]! + 2, p[2]!] as V3, scale: p[3]!, rotY: i * 0.7 };
      }),
  },

  // ---- monuments and vignettes

  colossus: {
    // From below, so it towers. The shoulders dissolve downward into the page.
    camera: cam({ az: 0.34, el: -0.12, fov: 30, margin: 0.8, sweep: 0.26, lift: 0.2, shift: 0.5, still: 3 }),
    fade: { y: [-0.12, 0.62] },
    build: (s) => [{ m: colossus(s) }],
  },
  city: {
    camera: cam({ az: 0.1, el: 0.03, fov: 24, margin: 0.66, sweep: 0.12, lift: 0.1, still: 4, pen: 0.8 }),
    fade: { y: [0.0, 1.5], depth: [0.9, 2.6] },
    build: (s) => {
      const out: Placed[] = [{ m: city(s) }];
      [
        [-3.2, 4.1, 1.2],
        [2.4, 3.3, 1.6],
        [5.6, 4.9, 0.6],
      ].forEach((p, i) => {
        const d = drone(s);
        d.offset = i * 2.3;
        out.push({ m: d, at: p as V3, scale: 0.9, dressing: true });
      });
      return out;
    },
  },
  works: {
    camera: cam({ az: 0.2, el: 0.09, fov: 20, margin: 0.84, sweep: 0.16, lift: 0.22, still: 2, pen: 0.8 }),
    fade: { depth: [3.5, 14], floor: [0.9, 1.5] },
    build: (s) => {
      const out: Placed[] = [
        { m: halls(s), at: [-1.6, -0.4, -11], dressing: true },
        { m: conveyor(s, 10.5), at: [0, 0, 1.15] },
      ];
      for (let i = 0; i < 5; i++) {
        const a = arm(s, { pedestal: 0.5 });
        a.offset = i * 2.7;
        out.push({ m: a, at: [-3.6 + i * 1.8, 0, 0], rotY: -Math.PI / 2 });
      }
      return out;
    },
  },
  convoy: {
    // The column comes toward the viewer and thins into the distance.
    camera: cam({ az: 0.7, el: 0.12, fov: 24, margin: 0.86, sweep: 0.12, lift: 0.1, still: 1, pen: 0.85 }),
    fade: { depth: [0.25, 1.25], near: [0.75, 1.15], floor: [0.6, 1.2] },
    build: (s) => {
      const out: Placed[] = [{ m: track(s, 16, 0.5, 5), dressing: true }];
      for (let i = 0; i < 7; i++) {
        const t = tug(s);
        t.offset = i * 0.9;
        out.push({ m: t, at: [5.2 - i * 1.75, 0, i % 2 ? 0.06 : -0.06], scale: i % 3 === 1 ? 1.12 : 1 });
      }
      return out;
    },
  },
  voyage: {
    camera: cam({ az: 0.55, el: 0.13, margin: 1.06, sweep: 0.3, lift: -0.06, still: 2 }),
    fade: { floor: [0.9, 2.3] },
    build: (s) => [{ m: voyage(s) }],
  },
  dice: {
    camera: cam({ az: 0.5, el: 0.44, margin: 1.0, sweep: 0.3, still: 6.6 }),
    build: (s) => [{ m: dice(s) }, { m: rosette(s, 0.95, 5), dressing: true }],
  },
  ledger: {
    camera: cam({ az: 0.3, el: 0.6, margin: 1.02, sweep: 0.25, still: 1.4 }),
    build: (s) => [{ m: ledger(s) }, { m: rosette(s, 1.5, 5), dressing: true }],
  },
  exchange: {
    camera: cam({ az: 0.2, el: 0.02, margin: 1.2, sweep: 0.3, still: 1 }),
    build: (s) => [{ m: exchange(s) }],
  },
  trustee: {
    camera: cam({ az: 0.32, el: 0.03, margin: 1.02, sweep: 0.3, still: 1.6 }),
    build: (s) => [{ m: vault(s) }],
  },
  sentinel: {
    camera: cam({ az: 0.5, el: 0.2, margin: 1.12, sweep: 0.35, still: 2 }),
    fade: { floor: [1.0, 3.3] },
    build: (s) => [{ m: sentinel(s) }],
  },
  press: {
    camera: cam({ az: 0.4, el: 0.14, margin: 1.04, sweep: 0.3, still: 9 }),
    build: (s) => [{ m: press(s) }, { m: rosette(s, 1.9, 5), dressing: true }],
  },
  vitruvian: {
    // Seen square-on, like the sheet it is drawn on; the scroll turns it a hair.
    camera: cam({ az: 0, el: 0, fov: 24, margin: 1.0, sweep: 0.16, still: 0.6, relief: 0.85, pitch: 0.72, bend: 0.1, light: [-0.86, 0.3, 0.42] }),
    fit: [
      [-1.26, -0.42, -0.1],
      [1.26, 2.34, 0.1],
    ],
    forms: true,
    build: (s) => vitruvian(s).map((m, i) => ({ m, dressing: i > 0 })),
  },
  locomotive: {
    camera: cam({ az: 0.5, el: 0.1, margin: 1.02, sweep: 0.25, lift: 0.14, still: 2.4 }),
    fade: { floor: [0.75, 1.5] },
    build: (s) => [{ m: locomotive(s) }],
  },
  house: {
    camera: cam({ az: 0.6, el: 0.24, margin: 1.0, sweep: 0.25, lift: 0.04, still: 3 }),
    fade: { floor: [0.8, 1.7] },
    build: (s) => [{ m: house(s) }],
  },
  aircraft: {
    camera: cam({ az: 0.62, el: 0.07, margin: 1.02, sweep: 0.25, lift: -0.55, still: 2, bend: 0.3 }),
    fade: { floor: [1.0, 2.6] },
    build: (s) => [{ m: aircraft(s) }],
  },
  line: {
    // Three-quarter view from the near side; fixed, so labels hung on it
    // stay put. Steeper on a phone, so both rows still read.
    camera: cam({ az: 0.36, el: 0.52, fov: 24, margin: 0.8, sweep: 0, still: 0, pen: 0.66, narrow: { az: 0.16, el: 0.86, margin: 0.9 } }),
    fade: { floor: [1.6, 2.4] },
    fit: LINE_FIT,
    build: () => [],
  },
  weave: {
    // Flat on, fitted to the width exactly: the four markers fall at 0, 25,
    // 50 and 75% of the layout box whatever its shape (up to about 6:1).
    camera: cam({ az: 0, el: 0, fov: 10, margin: 1.0, sweep: 0, still: 0, pen: 1.7 }),
    fade: { floor: [50, 60] },
    fit: [
      [-WEAVE_LENGTH / 2, -WEAVE_HALF - 0.28, 0],
      [WEAVE_LENGTH / 2, WEAVE_HALF + 0.28, 0],
    ],
    build: (s) => [{ m: weave(s) }, { m: weaveMarkers(s), dressing: true }],
  },
};

/** Four hairline markers across the weave, a teal dot on each. */
function weaveMarkers(s: Shared): Machine {
  const b = new Builder();
  const top = WEAVE_HALF + 0.2;
  for (let i = 0; i < 4; i++) {
    const x = -WEAVE_LENGTH / 2 + (i * WEAVE_LENGTH) / 4 + 0.012;
    b.line(b.base, [[x, -top, 0], [x, top, 0]], { w: 0.5, col: L_FAINT });
    b.line(b.base, [[x - 0.05, -top, 0], [x + 0.05, -top, 0]], { w: 0.5, col: L_HAIR });
    b.cyl(b.base, 0.03, 0.004, { at: [x, top + 0.035, 0], axis: "z", seg: 20, accent: TEAL, edges: false });
    b.circle(b.base, 0.055, { at: [x, top + 0.035, 0], axis: "z", w: 0.45, col: L_TEAL, seg: 28 });
  }
  return b.build(s);
}

// ----------------------------------------------------------- shared renderer

interface Hub {
  renderer: THREE.WebGLRenderer;
  canvas: HTMLCanvasElement;
  users: number;
  w: number;
  h: number;
}

let hub: Hub | null = null;

function acquire(): Hub | null {
  if (hub) {
    hub.users++;
    return hub;
  }
  try {
    const canvas = document.createElement("canvas");
    const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, premultipliedAlpha: true, powerPreference: "high-performance" });
    renderer.setClearColor(0x000000, 0);
    renderer.setPixelRatio(1);
    renderer.autoClear = false;
    // Colours are authored as sRGB and the shaders write them straight to the
    // canvas, so no colour-space conversion is wanted anywhere.
    renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
    hub = { renderer, canvas, users: 1, w: 0, h: 0 };
    return hub;
  } catch {
    return null; // no WebGL2
  }
}

function release(): void {
  if (!hub) return;
  hub.users--;
  if (hub.users <= 0) {
    hub.renderer.dispose();
    hub.renderer.forceContextLoss();
    hub = null;
  }
}

// -------------------------------------------------------------------- stage

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
/** Moments sampled to find how far a machine reaches while it works. */
const SAMPLES = Array.from({ length: 28 }, (_, i) => i * 0.83);
/** Each side of a bleeding canvas extends this far beyond its layout box. */
const BLEED = 0.12;

export function createMachineStage(canvas: HTMLCanvasElement, options: MachineStageOptions): MachineStage | null {
  const ctx = canvas.getContext("2d");
  const shared3d = ctx ? acquire() : null;
  if (!ctx || !shared3d) return null; // layout stays intact with nothing drawn
  const { renderer } = shared3d;

  const def = SCENES[options.scene];
  const bleed = options.bleed ? 1 + 2 * BLEED : 1;
  const shared = createShared();
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(def.camera.fov, 1, 0.1, 200);

  // The line is built with a controller the stage can hand state to.
  let lineControl: LineController | null = null;
  let placed: Placed[];
  if (options.scene === "line") {
    const built = line(shared);
    lineControl = built.control;
    placed = built.drawables;
  } else placed = def.build(shared);
  const fit = new THREE.Box3();
  const tmp = new THREE.Box3();
  for (const p of placed) {
    const g = p.m.group;
    if (p.at) g.position.set(p.at[0], p.at[1], p.at[2]);
    if (p.rotY) g.rotation.y = p.rotY;
    if (p.scale) g.scale.setScalar(p.scale);
    g.updateMatrixWorld(true);
    scene.add(g);
    if (!p.dressing) {
      p.m.measure(SAMPLES);
      fit.union(tmp.copy(p.m.bounds).applyMatrix4(g.matrixWorld));
    }
  }
  if (def.fit) fit.set(new THREE.Vector3(...def.fit[0]), new THREE.Vector3(...def.fit[1]));
  const subject = fit.getCenter(new THREE.Vector3());
  const size = fit.getSize(new THREE.Vector3());
  const centre = subject.clone();
  centre.y += (def.camera.lift ?? 0) * size.y;
  const corners: THREE.Vector3[] = [];
  for (let i = 0; i < 8; i++)
    corners.push(new THREE.Vector3(i & 1 ? fit.max.x : fit.min.x, i & 2 ? fit.max.y : fit.min.y, i & 4 ? fit.max.z : fit.min.z));

  // Where the scene dissolves.
  const foot = Math.hypot(size.x, size.z) / 2;
  const floor = def.fade?.floor ?? [0.8, 1.7];
  shared.uFadeR.value.set(subject.x, subject.z, foot * floor[0] + 0.2, foot * floor[1] + 0.9);
  if (def.fade?.y) shared.uFadeY.value.set(def.fade.y[0], def.fade.y[1]);
  shared.uVig.value = options.bleed ? BLEED / bleed + 0.02 : 0.07;
  shared.uRelief.value = def.camera.relief ?? 1;
  shared.uBend.value = def.camera.bend ?? 1;
  if (def.camera.light) shared.uLight.value.set(...def.camera.light).normalize();

  let motion: 0 | 1 = options.motion ?? 1;
  let active = true;
  let progress = 0.5;
  let shownProgress = 0.5;
  const pointer = { x: 0, y: 0, sx: 0, sy: 0 };
  const drag = { x: 0, y: 0, sx: 0, sy: 0 };
  let dist = 10;
  let shiftBy = 0;
  let time = def.camera.still;
  let last = 0;
  let raf = 0;
  let dead = false;
  let bw = 1;
  let bh = 1;
  let frameDt = 0;

  // Narrative scenes say which act they are in, once at each change.
  let lastAct = "";
  const narrator = placed.find((p) => p.m.act)?.m;
  function announce(): void {
    if (!narrator?.act || typeof window === "undefined") return;
    const now = narrator.act();
    if (now.act === lastAct) return;
    lastAct = now.act;
    window.dispatchEvent(new CustomEvent("munerate:act", { detail: now }));
  }

  // Forming on scroll: the raw visibility is eased, then followed closely
  // (critically damped), so scroll jitter is smoothed without the figure
  // ever trailing far behind the page.
  const forms = !!def.forms;
  let visTarget = forms ? 0 : 1;
  let formedness = forms ? 0 : 1;
  let intro = -1; // seconds into a first formation that began on screen
  const shape = (v: number) => {
    // `v` is how settled the stage is in the middle of the screen (0 = still
    // arriving or leaving, 1 = centred; MachineStage computes it). The card
    // is held while the stage comes on and goes off, and the change happens
    // as it lands in the centre.
    const x = clamp(v, 0, 1);
    return x * x * (3 - 2 * x);
  };


  const dir = new THREE.Vector3();
  const right = new THREE.Vector3();
  const up = new THREE.Vector3();
  const target = new THREE.Vector3();
  const aim = (az: number, el: number) => dir.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el));

  /** Distance at which the subject fills the layout box at the scene's base angle. */
  let baseAz = def.camera.az;
  let baseEl = def.camera.el;
  let baseMargin = def.camera.margin;
  function fitDistance(aspect: number): void {
    const narrow = aspect < 1.25 ? def.camera.narrow : undefined;
    baseAz = narrow?.az ?? def.camera.az;
    baseEl = narrow?.el ?? def.camera.el;
    baseMargin = narrow?.margin ?? def.camera.margin;
    aim(baseAz, baseEl);
    right.set(Math.cos(baseAz), 0, -Math.sin(baseAz));
    up.crossVectors(dir, right).normalize();
    let hr = 0;
    let hu = 0;
    let hd = 0;
    for (const c of corners) {
      const v = c.clone().sub(centre);
      hr = Math.max(hr, Math.abs(v.dot(right)));
      hu = Math.max(hu, Math.abs(v.dot(up)));
      hd = Math.max(hd, Math.abs(v.dot(dir)));
    }
    const t = Math.tan(THREE.MathUtils.degToRad(def.camera.fov) / 2);
    dist = Math.max(hu / t, hr / (t * aspect)) * baseMargin * bleed + hd * 0.6;
    // In a wide frame the subject steps aside to leave room for words.
    const wide = clamp((aspect - 1.5) / 0.5, 0, 1);
    shiftBy = (def.camera.shift ?? 0) * wide * Math.max(0, dist * t * aspect - hr * 1.05);
    const reach = size.length();
    const depth = def.fade?.depth;
    if (depth) shared.uFadeD.value.set(dist + hd * depth[0], dist + hd * depth[1]);
    const near = def.fade?.near;
    if (near) shared.uFadeN.value.set(dist - hd * near[1], dist - hd * near[0]);
    // A tight depth range keeps hidden-line removal exact on small parts.
    camera.near = Math.max(0.05, dist - reach * 1.6);
    camera.far = dist + reach * 3;
  }

  function resize(): void {
    const rect = canvas.getBoundingClientRect();
    let dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(1, Math.round(rect.width));
    const h = Math.max(1, Math.round(rect.height));
    // Keep any one stage's buffer within reason on very large screens.
    dpr = Math.min(dpr, 2600 / Math.max(w, h));
    const nw = Math.round(w * dpr);
    const nh = Math.round(h * dpr);
    if (canvas.width !== nw || canvas.height !== nh) {
      canvas.width = nw;
      canvas.height = nh;
    }
    if (nw === bw && nh === bh && shared.uDpr.value === dpr) return;
    bw = nw;
    bh = nh;
    camera.aspect = w / h;
    fitDistance(camera.aspect);
    camera.updateProjectionMatrix();
    // Line weight follows the plate size a little, so a phone-width stage is
    // not drawn with a poster's pen.
    const k = clamp(Math.min(w, h * 1.6) / bleed / 760, 0.62, 1.2);
    const pen = def.camera.pen ?? 1;
    shared.uDpr.value = dpr;
    shared.uRes.value.set(bw, bh);
    shared.uLine.value = 1.05 * dpr * k * pen;
    shared.uHull.value = 1.05 * dpr * k * pen;
    shared.uPitch.value = 4.0 * clamp(k * 1.05, 0.8, 1.15) * (def.camera.pitch ?? 1);
  }

  function draw(): void {
    if (dead || !hub) return;
    resize();
    shownProgress += (progress - shownProgress) * (motion ? 0.12 : 1);
    pointer.sx += (pointer.x - pointer.sx) * (motion ? 0.06 : 1);
    pointer.sy += (pointer.y - pointer.sy) * (motion ? 0.06 : 1);
    const mayTurn = forms && formedness < 1 ? 0 : 1;
    drag.sx += (drag.x * mayTurn - drag.sx) * (motion ? 0.1 : 1);
    drag.sy += (drag.y * mayTurn - drag.sy) * (motion ? 0.1 : 1);
    const still = def.camera.sweep === 0;
    const az = baseAz + (still ? 0 : (shownProgress - 0.5) * def.camera.sweep + pointer.sx * 0.07 - drag.sx * 0.55);
    const el = baseEl + (still ? 0 : (0.5 - shownProgress) * 0.05 - pointer.sy * 0.035 + drag.sy * 0.3);
    aim(az, el);
    right.set(Math.cos(az), 0, -Math.sin(az));
    target.copy(centre).addScaledVector(right, -shiftBy);
    camera.position.copy(target).addScaledVector(dir, dist);
    camera.lookAt(target);
    shared.uTime.value = time;
    if (forms) {
      const want = motion ? shape(visTarget) : 1;
      if (!motion) formedness = 1;
      else if (intro >= 0) {
        // Arrived already on screen: form once, in time, then follow scroll.
        intro += frameDt;
        const u = clamp(intro / 2.6, 0, 1);
        formedness = Math.min(want, u * u * (3 - 2 * u));
        if (u >= 1 || want < 0.5) intro = -1;
      } else {
        formedness += (want - formedness) * (1 - Math.exp(-frameDt * 14));
        if (Math.abs(want - formedness) < 0.004) formedness = want;
      }
    }
    for (const p of placed) p.m.update(time, forms ? formedness : shownProgress);
    announce();

    // Draw into the shared context, then copy the picture across.
    if (hub.w < bw || hub.h < bh) {
      hub.w = Math.max(hub.w, bw);
      hub.h = Math.max(hub.h, bh);
      renderer.setSize(hub.w, hub.h, false);
    }
    renderer.setViewport(0, 0, bw, bh);
    renderer.setScissor(0, 0, bw, bh);
    renderer.setScissorTest(true);
    renderer.clear(true, true, true);
    renderer.render(scene, camera);
    ctx!.clearRect(0, 0, bw, bh);
    ctx!.drawImage(hub.canvas, 0, hub.h - bh, bw, bh, 0, 0, bw, bh);
  }

  function frame(now: number): void {
    raf = 0;
    if (dead || !active || !motion) return;
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
    last = now;
    time += dt;
    frameDt = dt;
    draw();
    frameDt = 0;
    raf = requestAnimationFrame(frame);
  }

  function schedule(): void {
    if (dead) return;
    if (motion && active) {
      if (!raf) {
        last = 0;
        raf = requestAnimationFrame(frame);
      }
    } else {
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
      if (active) draw();
    }
  }

  const ro = new ResizeObserver(() => {
    if (!raf) draw();
  });
  ro.observe(canvas);

  function setPalette(c: Palette): void {
    shared.uInk.value.setRGB(c.ink[0], c.ink[1], c.ink[2]);
    shared.uGround.value.setRGB(c.ground[0], c.ground[1], c.ground[2]);
    shared.uTeal.value.setRGB(c.teal[0], c.teal[1], c.teal[2]);
    shared.uMint.value.setRGB(c.mint[0], c.mint[1], c.mint[2]);
    // A dark plate carries light lines: the lit side takes the weight.
    const lum = (v: RGB) => 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2];
    shared.uInvert.value = lum(c.ground) < lum(c.ink) ? 1 : 0;
    // The alarm tone, as tokens.css has it for each ground.
    if (shared.uInvert.value) shared.uAlarm.value.setRGB(1, 0.61, 0.58);
    else shared.uAlarm.value.setRGB(0.7, 0.15, 0.12);
    if (!raf) draw();
  }

  setPalette(options.colors ?? LIGHT_PALETTE);
  schedule();

  return {
    setMotion(m) {
      motion = m;
      if (!m) time = def.camera.still;
      schedule();
    },
    setPalette,
    setProgress(p) {
      progress = clamp(p, 0, 1);
      if (!raf && active) draw();
    },
    setPointer(x, y) {
      pointer.x = clamp(x, -1, 1);
      pointer.y = clamp(y, -1, 1);
      if (!raf && active && motion) draw();
    },
    setVisibility(v, immediate = false) {
      const first = visTarget === 0 && formedness === 0 && intro < 0;
      visTarget = clamp(v, 0, 1);
      if (!forms) return;
      if (immediate) {
        formedness = shape(visTarget);
        intro = -1;
      } else if (first && visTarget >= 0.999 && motion) intro = 0;
      if (!raf && active) draw();
    },
    setDrag(x, y) {
      drag.x = clamp(x, -1, 1);
      drag.y = clamp(y, -1, 1);
      if (!raf && active) draw();
    },
    setActive(a) {
      if (a === active) return;
      active = a;
      schedule();
    },
    setLine(input) {
      lineControl?.set(input);
      if (!raf && active) draw();
    },
    lineAnchors() {
      if (!lineControl) return [];
      draw();
      camera.updateMatrixWorld();
      const v = new THREE.Vector3();
      const to = (p: V3) => {
        v.set(p[0], p[1], p[2]).project(camera);
        return [(v.x + 1) / 2, (1 - v.y) / 2] as const;
      };
      return lineControl.anchors().map((a) => {
        const [x, y] = to(a.at);
        const [px, py] = to(a.pad);
        return { id: a.id, x, y, px, py };
      });
    },
    pickLine(x, y) {
      if (!lineControl) return null;
      const aspect = bw / bh;
      let best: string | null = null;
      let bestD = 0.085;
      for (const a of this.lineAnchors()) {
        // Nearest of the robot's body or its pad, measured in widths.
        const body = Math.hypot(a.x - x, ((a.y + a.py) / 2 - y) / aspect);
        const padD = Math.hypot(a.px - x, (a.py - y) / aspect);
        const d = Math.min(body, padD);
        if (d < bestD) {
          bestD = d;
          best = a.id;
        }
      }
      return best;
    },
    setTime(seconds) {
      time = seconds;
      for (const p of placed) p.m.seek?.(seconds);
      if (!raf) draw();
    },
    render: draw,
    destroy() {
      dead = true;
      if (raf) cancelAnimationFrame(raf);
      ro.disconnect();
      for (const p of placed) p.m.dispose();
      release();
    },
  };
}
