/**
 * Engraved machines — the stage.
 *
 * Framework-agnostic: give it a canvas and a scene id and it draws procedural
 * machines as a living engraving (see engrave.ts for the look, rigs.ts for
 * the machines). three.js is imported here, so a caller that loads this
 * module lazily keeps three out of the page's first load.
 *
 *   const stage = createMachineStage(canvas, { scene: "arm" });
 *   stage?.setProgress(0.4);   // scroll position through the section
 *   stage?.destroy();
 */
import * as THREE from "three";
import { createShared, type Machine, type Palette, type RGB, type Shared, type V3 } from "./engrave";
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
] as const;

export type SceneId = (typeof SCENE_IDS)[number];

export interface MachineStageOptions {
  scene: SceneId;
  /** 0 = one still frame and no loop, 1 = full motion. */
  motion?: 0 | 1;
  colors?: Palette;
}

export interface MachineStage {
  setMotion(motion: 0 | 1): void;
  setPalette(colors: Palette): void;
  /** Scroll position of the stage through the viewport, 0..1. */
  setProgress(progress: number): void;
  /** Pointer in -1..1 on both axes, for a little parallax. */
  setPointer(x: number, y: number): void;
  /** Pause or resume the loop (off-screen, hidden tab). */
  setActive(active: boolean): void;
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
  /** Elevation, radians. */
  el: number;
  fov: number;
  /** >1 leaves air around the subject, <1 crops into it. */
  margin: number;
  /** How far the camera orbits as the stage scrolls through the viewport. */
  sweep: number;
  /** Shift the aim point, in units of the subject's height. */
  lift?: number;
  /** Still-frame time for reduced motion: a moment when the pose reads well. */
  still: number;
  /** Pen weight for the scene: crowded or distant subjects want a finer pen. */
  pen?: number;
}

interface Placed {
  m: Machine;
  at?: V3;
  rotY?: number;
  scale?: number;
  /** Excluded from the camera fit (floors, far dressing). */
  dressing?: boolean;
  /** Extra hover for placed drones. */
  bob?: number;
}

interface SceneDef {
  camera: Camera;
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
    // One-point perspective straight down the aisle.
    camera: cam({ az: 1.515, el: 0.045, fov: 38, margin: 0.7, sweep: 0.09, lift: -0.04, still: 1, pen: 0.8 }),
    build: (s) => [{ m: datahall(s) }],
  },
  tug: {
    camera: cam({ az: 0.66, el: 0.26, margin: 1.34, still: 1 }),
    build: (s) => [{ m: tug(s) }, { m: track(s, 3.4, 0.5, 5), dressing: true }],
  },
  cell: {
    camera: cam({ az: 0.52, el: 0.26, margin: 1.08, sweep: 0.45, still: 2 }),
    build: (s) => [{ m: cell(s) }, { m: rosette(s, 1.5, 4), dressing: true }],
  },
  parade: {
    camera: cam({ az: 0.26, el: 0.13, fov: 20, margin: 1.03, sweep: 0.2, still: 1.3, pen: 0.72 }),
    build: (s) => {
      const out: Placed[] = [{ m: track(s, 12.5, 1.1, 9), dressing: true }];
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
        return { m: d, at: [p[0]!, p[1]!, p[2]!] as V3, scale: p[3]!, rotY: i * 0.7 };
      }),
  },
};

// -------------------------------------------------------------------- stage

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
/** Moments sampled to find how far a machine reaches while it works. */
const SAMPLES = Array.from({ length: 28 }, (_, i) => i * 0.83);

export function createMachineStage(canvas: HTMLCanvasElement, options: MachineStageOptions): MachineStage | null {
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, premultipliedAlpha: true, powerPreference: "high-performance" });
  } catch {
    return null; // no WebGL2: the caller's layout stays intact with nothing drawn
  }
  renderer.setClearColor(0x000000, 0);
  renderer.sortObjects = true;

  const def = SCENES[options.scene];
  const shared = createShared();
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(def.camera.fov, 1, 0.1, 200);

  const placed = def.build(shared);
  const fit = new THREE.Box3();
  const tmp = new THREE.Box3();
  for (const p of placed) {
    const g = p.m.group;
    if (p.at) g.position.set(p.at[0], p.at[1], p.at[2]);
    if (p.rotY) g.rotation.y = p.rotY;
    if (p.scale) g.scale.setScalar(p.scale);
    g.updateMatrixWorld(true);
    scene.add(g);
    if (!p.dressing) p.m.measure(SAMPLES);
    if (!p.dressing) fit.union(tmp.copy(p.m.bounds).applyMatrix4(g.matrixWorld));
  }
  const centre = fit.getCenter(new THREE.Vector3());
  const size = fit.getSize(new THREE.Vector3());
  centre.y += (def.camera.lift ?? 0) * size.y;
  const corners: THREE.Vector3[] = [];
  for (let i = 0; i < 8; i++)
    corners.push(new THREE.Vector3(i & 1 ? fit.max.x : fit.min.x, i & 2 ? fit.max.y : fit.min.y, i & 4 ? fit.max.z : fit.min.z));

  let motion: 0 | 1 = options.motion ?? 1;
  let active = true;
  let progress = 0.5;
  let shownProgress = 0.5;
  const pointer = { x: 0, y: 0, sx: 0, sy: 0 };
  let dist = 10;
  let time = def.camera.still;
  let last = 0;
  let raf = 0;
  let dead = false;

  const dir = new THREE.Vector3();
  const right = new THREE.Vector3();
  const up = new THREE.Vector3();
  const aim = (az: number, el: number) => dir.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el));

  /** Distance at which the subject fills the frame at the scene's base angle. */
  function fitDistance(aspect: number): number {
    aim(def.camera.az, def.camera.el);
    right.set(Math.cos(def.camera.az), 0, -Math.sin(def.camera.az));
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
    return Math.max(hu / t, hr / (t * aspect)) * def.camera.margin + hd * 0.6;
  }

  function resize(): boolean {
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(1, Math.round(rect.width));
    const h = Math.max(1, Math.round(rect.height));
    const bw = Math.round(w * dpr);
    const bh = Math.round(h * dpr);
    if (canvas.width === bw && canvas.height === bh) return false;
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    dist = fitDistance(camera.aspect);
    // A tight depth range keeps hidden-line removal exact on small parts.
    const reach = size.length();
    camera.near = Math.max(0.05, dist - reach * 1.6);
    camera.far = dist + reach * 2.2;
    camera.updateProjectionMatrix();
    // Line weight follows the plate size a little, so a phone-width stage is
    // not drawn with a poster's pen.
    const k = clamp(Math.min(w, h * 1.6) / 760, 0.62, 1.2);
    shared.uDpr.value = dpr;
    shared.uRes.value.set(bw, bh);
    const pen = def.camera.pen ?? 1;
    shared.uLine.value = 1.15 * dpr * k * pen;
    shared.uHull.value = 1.7 * dpr * k * pen;
    return true;
  }

  function draw(): void {
    if (dead) return;
    resize();
    shownProgress += (progress - shownProgress) * (motion ? 0.12 : 1);
    pointer.sx += (pointer.x - pointer.sx) * (motion ? 0.06 : 1);
    pointer.sy += (pointer.y - pointer.sy) * (motion ? 0.06 : 1);
    const az = def.camera.az + (shownProgress - 0.5) * def.camera.sweep + pointer.sx * 0.07;
    const el = def.camera.el + (0.5 - shownProgress) * 0.05 - pointer.sy * 0.035;
    aim(az, el);
    camera.position.copy(centre).addScaledVector(dir, dist);
    camera.lookAt(centre);
    shared.uTime.value = time;
    for (const p of placed) p.m.update(time, shownProgress);
    renderer.render(scene, camera);
  }

  function frame(now: number): void {
    raf = 0;
    if (dead || !active || !motion) return;
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
    last = now;
    time += dt;
    draw();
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
    if (!raf) draw();
  }

  // Colours are authored as sRGB and the shaders write them straight to the
  // canvas, so no colour-space conversion is wanted anywhere.
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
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
    setActive(a) {
      if (a === active) return;
      active = a;
      schedule();
    },
    render: draw,
    destroy() {
      dead = true;
      if (raf) cancelAnimationFrame(raf);
      ro.disconnect();
      for (const p of placed) p.m.dispose();
      renderer.dispose();
    },
  };
}
