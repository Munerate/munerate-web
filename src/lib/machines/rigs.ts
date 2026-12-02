/**
 * The machines. Each is a procedural rig built from primitives and drawn
 * detail, with a slow idle that reads as work. No vendor or product likeness:
 * these are archetypes — the arm, the walker, the dog, the drone, the card,
 * the rack, the tug, the cell.
 *
 * Conventions: metres, y up, walkers face +x, rack fronts face +z.
 */
import { Builder, DARK, L_FAINT, L_INK, L_TEAL, LIGHT, TEAL, type Link, type Machine, type Shared, type V3 } from "./engrave";

const TAU = Math.PI * 2;
const sin = Math.sin;
const cos = Math.cos;
const smooth = (x: number) => {
  const t = Math.max(0, Math.min(1, x));
  return t * t * (3 - 2 * t);
};
/** Deterministic 0..1 from an integer, so builds are identical every load. */
const rnd = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

// ---------------------------------------------------------------- the arm

export function arm(shared: Shared, opts: { pedestal?: number } = {}): Machine {
  const b = new Builder();
  const B = b.base;
  const ped = opts.pedestal ?? 0;
  if (ped > 0) {
    b.box(B, 0.62, ped, 0.62, { at: [0, ped / 2, 0] });
    b.box(B, 0.7, 0.04, 0.7, { at: [0, 0.02, 0] });
    for (let i = 0; i < 4; i++) b.line(B, [[-0.31, 0.1 + i * 0.07, 0.312], [0.31, 0.1 + i * 0.07, 0.312]], { w: 0.5, col: L_FAINT });
    b.line(B, [[-0.24, ped - 0.08, 0.312], [0.24, ped - 0.08, 0.312], [0.24, ped * 0.45, 0.312], [-0.24, ped * 0.45, 0.312]], { closed: true, w: 0.6 });
  }
  const F = b.link(B, [0, ped, 0]);
  // Base: a bolted plate with a rosette, then a ribbed column.
  b.cyl(F, 0.3, 0.04, { at: [0, 0.02, 0], seg: 32 });
  b.bolts(F, 0.262, 10, 0.014, { at: [0, 0.046, 0] });
  b.circle(F, 0.232, { at: [0, 0.042, 0], scallop: [20, 0.035], w: 0.5, seg: 120 });
  b.circle(F, 0.218, { at: [0, 0.042, 0], scallop: [20, -0.035], w: 0.5, seg: 120 });
  b.cyl(F, 0.19, 0.2, { at: [0, 0.14, 0], seg: 28, rTop: 0.17 });
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    b.box(F, 0.06, 0.17, 0.018, { at: [cos(a) * 0.2, 0.13, sin(a) * 0.2], rot: [0, -a, 0.16], w: 0.6 });
  }
  b.torus(F, 0.172, 0.012, { at: [0, 0.245, 0], accent: TEAL });

  // J1: the turret.
  const j1 = b.link(F, [0, 0.25, 0]);
  b.cyl(j1, 0.168, 0.12, { at: [0, 0.06, 0], seg: 28 });
  b.box(j1, 0.27, 0.26, 0.26, { at: [0.0, 0.25, 0] });
  b.line(j1, [[-0.1, 0.16, 0.131], [0.1, 0.16, 0.131], [0.1, 0.34, 0.131], [-0.1, 0.34, 0.131]], { closed: true, w: 0.5 });
  for (let i = 0; i < 5; i++) b.line(j1, [[-0.07, 0.2 + i * 0.025, 0.131], [0.07, 0.2 + i * 0.025, 0.131]], { w: 0.45, col: L_FAINT });
  // Drive motor on the back of the turret, finned.
  b.cyl(j1, 0.075, 0.2, { at: [-0.2, 0.2, 0], axis: "x", seg: 20 });
  for (let i = 0; i < 6; i++) b.circle(j1, 0.078, { at: [-0.13 - i * 0.03, 0.2, 0], axis: "x", w: 0.5 });
  b.cyl(j1, 0.03, 0.05, { at: [-0.31, 0.2, 0], axis: "x", seg: 10, accent: TEAL });
  // Shoulder drum.
  b.cyl(j1, 0.105, 0.42, { at: [0.03, 0.31, 0], axis: "z", seg: 24 });
  b.torus(j1, 0.108, 0.011, { at: [0.03, 0.31, 0.2], axis: "z", accent: TEAL });
  b.torus(j1, 0.108, 0.011, { at: [0.03, 0.31, -0.2], axis: "z", accent: TEAL });
  b.bolts(j1, 0.075, 8, 0.01, { at: [0.03, 0.31, 0.213], axis: "z" });
  b.bolts(j1, 0.075, 8, 0.01, { at: [0.03, 0.31, -0.213], axis: "z" });

  // J2: the upper arm, two plates with lightening holes.
  const j2 = b.link(j1, [0.03, 0.31, 0]);
  const UA = 0.66;
  for (const s of [1, -1]) {
    b.box(j2, 0.13, UA, 0.03, { at: [0, UA / 2, s * 0.165] });
    for (let i = 0; i < 3; i++) b.circle(j2, 0.034 - i * 0.004, { at: [0, 0.18 + i * 0.15, s * 0.181], axis: "z", w: 0.6 });
    b.line(j2, [[-0.05, 0.08, s * 0.181], [-0.05, UA - 0.08, s * 0.181]], { w: 0.45, col: L_FAINT });
    b.line(j2, [[0.05, 0.08, s * 0.181], [0.05, UA - 0.08, s * 0.181]], { w: 0.45, col: L_FAINT });
  }
  b.cyl(j2, 0.045, UA - 0.2, { at: [0, UA / 2, 0], seg: 14 });
  b.box(j2, 0.05, UA - 0.24, 0.3, { at: [-0.02, UA / 2, 0], w: 0.6 });
  // Cable run with a service loop.
  const cable: V3[] = [];
  for (let i = 0; i <= 14; i++) {
    const u = i / 14;
    cable.push([-0.085 - 0.03 * sin(u * Math.PI), 0.04 + u * (UA - 0.06), 0.1 * cos(u * 2.2)]);
  }
  b.line(j2, cable, { w: 1.3, col: L_TEAL });
  b.line(j2, cable.map((p) => [p[0] - 0.014, p[1], p[2] + 0.02] as V3), { w: 0.8 });
  // Elbow drum.
  b.cyl(j2, 0.09, 0.4, { at: [0, UA, 0], axis: "z", seg: 22 });
  b.torus(j2, 0.093, 0.01, { at: [0, UA, 0.19], axis: "z", accent: TEAL });
  b.torus(j2, 0.093, 0.01, { at: [0, UA, -0.19], axis: "z", accent: TEAL });
  b.bolts(j2, 0.062, 6, 0.009, { at: [0, UA, 0.204], axis: "z" });
  b.bolts(j2, 0.062, 6, 0.009, { at: [0, UA, -0.204], axis: "z" });

  // J3: forearm housing.
  const j3 = b.link(j2, [0, UA, 0]);
  b.box(j3, 0.24, 0.17, 0.2, { at: [0.07, 0, 0] });
  b.cyl(j3, 0.06, 0.16, { at: [-0.12, 0.0, 0], axis: "x", seg: 16 });
  for (let i = 0; i < 4; i++) b.circle(j3, 0.063, { at: [-0.08 - i * 0.03, 0, 0], axis: "x", w: 0.5 });
  b.line(j3, [[-0.02, 0.086, -0.07], [0.16, 0.086, -0.07], [0.16, 0.086, 0.07], [-0.02, 0.086, 0.07]], { closed: true, w: 0.5 });
  for (let i = 0; i < 5; i++) b.line(j3, [[0.0 + i * 0.035, 0.086, -0.05], [0.0 + i * 0.035, 0.086, 0.05]], { w: 0.4, col: L_FAINT });

  // J4: the forearm tube, rolling.
  const j4 = b.link(j3, [0.19, 0, 0]);
  b.cyl(j4, 0.062, 0.4, { at: [0.2, 0, 0], axis: "x", seg: 20, rTop: 0.052 });
  for (let i = 0; i < 7; i++) b.circle(j4, 0.064 - i * 0.0012, { at: [0.04 + i * 0.05, 0, 0], axis: "x", w: 0.5 });
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU + 0.4;
    b.box(j4, 0.3, 0.012, 0.02, { at: [0.2, cos(a) * 0.062, sin(a) * 0.062], rot: [a, 0, 0], w: 0.5 });
  }
  b.box(j4, 0.1, 0.13, 0.03, { at: [0.44, 0, 0.068] });
  b.box(j4, 0.1, 0.13, 0.03, { at: [0.44, 0, -0.068] });

  // J5: wrist pitch.
  const j5 = b.link(j4, [0.46, 0, 0]);
  b.cyl(j5, 0.05, 0.105, { axis: "z", seg: 18, accent: TEAL });
  b.box(j5, 0.09, 0.085, 0.09, { at: [0.055, 0, 0] });

  // J6: tool flange and a two-finger gripper that opens and closes.
  const j6 = b.link(j5, [0.105, 0, 0]);
  b.cyl(j6, 0.052, 0.024, { at: [0.012, 0, 0], axis: "x", seg: 20 });
  b.bolts(j6, 0.038, 6, 0.007, { at: [0.026, 0, 0], axis: "x" });
  b.box(j6, 0.05, 0.075, 0.19, { at: [0.052, 0, 0] });
  b.line(j6, [[0.078, 0.02, -0.08], [0.078, 0.02, 0.08]], { w: 0.5 });
  b.line(j6, [[0.078, -0.02, -0.08], [0.078, -0.02, 0.08]], { w: 0.5 });
  const fingers: Link[] = [];
  for (const s of [1, -1]) {
    const f = b.link(j6, [0.078, 0, s * 0.06]);
    b.box(f, 0.12, 0.034, 0.018, { at: [0.06, 0, 0] });
    b.box(f, 0.05, 0.05, 0.008, { at: [0.095, 0, -s * 0.012], accent: TEAL });
    for (let i = 0; i < 4; i++) b.line(f, [[0.075 + i * 0.012, -0.022, -s * 0.017], [0.075 + i * 0.012, 0.022, -s * 0.017]], { w: 0.4 });
    fingers.push(f);
  }

  const m = b.build(shared);
  m.animate = (t, p) => {
    const reach = smooth(p);
    j1.rotation.y = 0.5 * sin(t * 0.34) + 0.25;
    j2.rotation.z = -0.42 - 0.26 * sin(t * 0.47) - 0.18 * reach;
    j3.rotation.z = 0.36 + 0.4 * sin(t * 0.47 + 1.15) - 0.3 * reach;
    j4.rotation.x = 0.9 * sin(t * 0.6);
    j5.rotation.z = -0.5 + 0.45 * sin(t * 0.58 + 0.6);
    j6.rotation.x = t * 0.5;
    const grip = 0.5 + 0.5 * sin(t * 1.1);
    fingers[0]!.position.z = 0.03 + 0.045 * grip;
    fingers[1]!.position.z = -(0.03 + 0.045 * grip);
  };
  return m;
}

// ------------------------------------------------------------ the humanoid

export function humanoid(shared: Shared): Machine {
  const b = new Builder();
  const P = b.link(b.base, [0, 1.0, 0]);
  // Pelvis: a tapered girdle with the hip drive through it.
  b.taper(P, 0.17, 0.25, 0.2, 0.31, 0.14, { at: [0, 0.01, 0] });
  b.cyl(P, 0.068, 0.37, { at: [0, -0.04, 0], axis: "z", seg: 18 });
  b.torus(P, 0.07, 0.009, { at: [0, -0.04, 0.176], axis: "z", accent: TEAL });
  b.torus(P, 0.07, 0.009, { at: [0, -0.04, -0.176], axis: "z", accent: TEAL });
  b.taper(P, 0.05, 0.12, 0.06, 0.2, 0.12, { at: [0.1, 0.0, 0], w: 0.6 });
  for (let i = 0; i < 4; i++) b.line(P, [[0.131, -0.02 + i * 0.018, -0.06], [0.131, -0.02 + i * 0.018, 0.06]], { w: 0.4, col: L_FAINT });

  // Torso: bellows waist, a chest that widens to the shoulders, finned pack.
  const T = b.link(P, [0, 0.08, 0]);
  b.cyl(T, 0.09, 0.14, { at: [0, 0.07, 0], seg: 18, rTop: 0.105 });
  for (let i = 0; i < 6; i++) b.circle(T, 0.092 + i * 0.003, { at: [0, 0.015 + i * 0.022, 0], w: 0.5 });
  b.taper(T, 0.2, 0.25, 0.27, 0.46, 0.34, { at: [0, 0.3, 0] });
  // Breastplate with its seams and the core port.
  b.taper(T, 0.03, 0.15, 0.03, 0.3, 0.24, { at: [0.118, 0.33, 0], lean: [0.028, 0] });
  b.line(T, [[0.141, 0.23, -0.06], [0.163, 0.43, -0.13], [0.163, 0.43, 0.13], [0.141, 0.23, 0.06]], { closed: true, w: 0.5 });
  b.line(T, [[0.146, 0.23, 0], [0.165, 0.3, 0]], { w: 0.5 });
  b.cyl(T, 0.032, 0.014, { at: [0.158, 0.355, 0], axis: "x", seg: 16, accent: TEAL, rot: [0, 0, 0.11] });
  b.circle(T, 0.048, { at: [0.166, 0.355, 0], axis: "x", scallop: [12, 0.08], w: 0.5, seg: 144, rot: [0, 0, 0.11] });
  b.circle(T, 0.062, { at: [0.166, 0.355, 0], axis: "x", w: 0.45, rot: [0, 0, 0.11] });
  for (let i = 0; i < 5; i++) b.line(T, [[0.106 + i * 0.002, 0.15 + i * 0.013, -0.1 - i * 0.004], [0.106 + i * 0.002, 0.15 + i * 0.013, 0.1 + i * 0.004]], { w: 0.4, col: L_FAINT });
  // Back pack with cooling fins.
  b.taper(T, 0.1, 0.24, 0.11, 0.32, 0.28, { at: [-0.165, 0.31, 0] });
  for (let i = 0; i < 9; i++) b.box(T, 0.022, 0.22, 0.007, { at: [-0.225, 0.31, -0.108 + i * 0.027], w: 0.4 });
  b.box(T, 0.012, 0.012, 0.012, { at: [-0.13, 0.458, 0.1], accent: LIGHT, phase: 0.2, edges: false });
  b.box(T, 0.012, 0.012, 0.012, { at: [-0.13, 0.458, 0.07], accent: LIGHT, phase: 0.7, edges: false });
  // Collar.
  b.cyl(T, 0.075, 0.035, { at: [0, 0.482, 0], seg: 16, rTop: 0.06 });
  b.torus(T, 0.064, 0.008, { at: [0, 0.5, 0], accent: TEAL });

  // Head: a faceted helm, visor band, sensor ears, crest.
  const H = b.link(T, [0, 0.5, 0]);
  b.cyl(H, 0.04, 0.07, { at: [0, 0.03, 0], seg: 12 });
  for (let i = 0; i < 3; i++) b.circle(H, 0.042, { at: [0, 0.015 + i * 0.018, 0], w: 0.45 });
  b.taper(H, 0.17, 0.17, 0.2, 0.2, 0.1, { at: [0.012, 0.115, 0] });
  b.taper(H, 0.2, 0.2, 0.15, 0.15, 0.13, { at: [0.012, 0.23, 0], lean: [-0.012, 0] });
  b.taper(H, 0.1, 0.11, 0.07, 0.15, 0.06, { at: [0.07, 0.07, 0], lean: [0.02, 0] });
  b.box(H, 0.03, 0.05, 0.21, { at: [0.105, 0.172, 0], accent: TEAL });
  b.line(H, [[0.121, 0.172, -0.1], [0.121, 0.172, 0.1]], { w: 0.5 });
  b.line(H, [[0.121, 0.185, -0.1], [0.121, 0.185, 0.1]], { w: 0.4, col: L_FAINT });
  b.cyl(H, 0.048, 0.25, { at: [-0.005, 0.17, 0], axis: "z", seg: 16 });
  for (const s of [1, -1]) {
    b.circle(H, 0.032, { at: [-0.005, 0.17, s * 0.127], axis: "z", w: 0.5 });
    b.circle(H, 0.018, { at: [-0.005, 0.17, s * 0.127], axis: "z", scallop: [8, 0.12], w: 0.45, seg: 64 });
  }
  b.taper(H, 0.19, 0.03, 0.13, 0.02, 0.05, { at: [-0.005, 0.31, 0] });
  b.line(H, [[-0.07, 0.3, 0.06], [-0.085, 0.43, 0.066]], { w: 0.7 });
  b.sph(H, 0.008, { at: [-0.085, 0.435, 0.066], seg: 6, accent: LIGHT, phase: 0.4, edges: false });
  for (let i = 0; i < 4; i++) b.line(H, [[0.123, 0.055 + i * 0.011, -0.035], [0.123, 0.055 + i * 0.011, 0.035]], { w: 0.4 });

  // Arms.
  const shoulders: Link[] = [];
  const elbows: Link[] = [];
  for (const s of [1, -1]) {
    const S = b.link(T, [0, 0.42, s * 0.275]);
    b.sph(S, 0.082, { seg: 16 });
    b.torus(S, 0.083, 0.008, { axis: "z", accent: TEAL });
    // Pauldron.
    b.taper(S, 0.17, 0.13, 0.12, 0.08, 0.06, { at: [0, 0.075, s * 0.012] });
    b.taper(S, 0.075, 0.075, 0.1, 0.1, 0.25, { at: [0, -0.18, s * 0.012] });
    b.cyl(S, 0.016, 0.2, { at: [-0.06, -0.17, s * 0.012], seg: 8 });
    b.line(S, [[0.051, -0.08, s * 0.012], [0.04, -0.29, s * 0.012]], { w: 0.45, col: L_FAINT });
    const E = b.link(S, [0, -0.33, s * 0.012]);
    b.cyl(E, 0.048, 0.1, { axis: "z", seg: 16, accent: TEAL });
    b.bolts(E, 0.03, 5, 0.006, { at: [0, 0, s * 0.052], axis: "z" });
    b.taper(E, 0.062, 0.062, 0.085, 0.085, 0.23, { at: [0.005, -0.15, 0] });
    for (let i = 0; i < 4; i++) {
      const y = -0.07 - i * 0.04;
      const hw = 0.043 - i * 0.003;
      b.line(E, [[0.005 + hw, y, -hw], [0.005 + hw, y, hw]], { w: 0.4 });
    }
    b.cyl(E, 0.032, 0.028, { at: [0.005, -0.278, 0], seg: 12 });
    b.taper(E, 0.035, 0.07, 0.045, 0.075, 0.08, { at: [0.01, -0.332, 0] });
    for (let f = 0; f < 3; f++) b.box(E, 0.026, 0.058, 0.015, { at: [0.024, -0.398, -0.025 + f * 0.025], rot: [0, 0, 0.35], w: 0.5 });
    b.box(E, 0.022, 0.042, 0.015, { at: [0.03, -0.345, s * 0.043], rot: [0.4 * s, 0, 0.3], w: 0.5 });
    shoulders.push(S);
    elbows.push(E);
  }

  // Legs.
  const hips: Link[] = [];
  const knees: Link[] = [];
  const ankles: Link[] = [];
  for (const s of [1, -1]) {
    const Hp = b.link(P, [0, -0.04, s * 0.105]);
    b.taper(Hp, 0.1, 0.095, 0.14, 0.125, 0.36, { at: [0.005, -0.21, 0] });
    b.taper(Hp, 0.02, 0.06, 0.03, 0.09, 0.26, { at: [0.068, -0.2, 0], lean: [0.012, 0], w: 0.6 });
    b.cyl(Hp, 0.02, 0.28, { at: [-0.07, -0.2, 0], seg: 8 });
    b.cyl(Hp, 0.013, 0.12, { at: [-0.068, -0.36, 0], seg: 8, accent: TEAL });
    for (let i = 0; i < 5; i++) b.line(Hp, [[0.09 - i * 0.003, -0.1 - i * 0.04, -0.03], [0.09 - i * 0.003, -0.1 - i * 0.04, 0.03]], { w: 0.4, col: L_FAINT });
    const K = b.link(Hp, [0, -0.42, 0]);
    b.cyl(K, 0.058, 0.125, { axis: "z", seg: 18, accent: TEAL });
    b.bolts(K, 0.038, 6, 0.007, { at: [0, 0, s * 0.065], axis: "z" });
    b.taper(K, 0.022, 0.07, 0.03, 0.09, 0.09, { at: [0.062, 0.0, 0], w: 0.6 });
    b.taper(K, 0.075, 0.075, 0.11, 0.1, 0.34, { at: [-0.005, -0.21, 0] });
    b.taper(K, 0.02, 0.05, 0.03, 0.075, 0.22, { at: [0.05, -0.17, 0], lean: [0.01, 0], w: 0.6 });
    b.cyl(K, 0.016, 0.26, { at: [-0.058, -0.2, 0], seg: 8 });
    const A = b.link(K, [0, -0.41, 0]);
    b.cyl(A, 0.038, 0.105, { axis: "z", seg: 14 });
    b.taper(A, 0.27, 0.115, 0.17, 0.09, 0.06, { at: [0.05, -0.062, 0], lean: [-0.035, 0] });
    b.box(A, 0.07, 0.035, 0.1, { at: [0.2, -0.075, 0], accent: DARK });
    b.box(A, 0.3, 0.012, 0.12, { at: [0.06, -0.097, 0], accent: DARK, w: 0.5 });
    hips.push(Hp);
    knees.push(K);
    ankles.push(A);
  }

  const m = b.build(shared);
  m.animate = (t) => {
    const ph = t * 2.3;
    P.position.y = 0.985 + 0.014 * cos(ph * 2);
    P.rotation.y = 0.05 * sin(ph);
    T.rotation.y = -0.1 * sin(ph);
    T.rotation.z = -0.03;
    H.rotation.y = 0.32 * sin(t * 0.37) + 0.06 * sin(ph);
    H.rotation.z = 0.05 * sin(t * 0.23);
    for (let i = 0; i < 2; i++) {
      const s = i === 0 ? 1 : -1;
      const a = sin(ph) * s;
      const swing = Math.max(0, cos(ph) * s);
      hips[i]!.rotation.z = 0.4 * a + 0.06;
      knees[i]!.rotation.z = -(0.12 + 0.75 * swing);
      ankles[i]!.rotation.z = -(hips[i]!.rotation.z + knees[i]!.rotation.z) * 0.85;
      shoulders[i]!.rotation.z = -0.36 * a;
      shoulders[i]!.rotation.x = -0.07 * s;
      elbows[i]!.rotation.z = 0.32 + 0.22 * Math.max(0, -a);
    }
  };
  return m;
}

// ----------------------------------------------------------- the quadruped

export function quadruped(shared: Shared): Machine {
  const b = new Builder();
  const Bd = b.link(b.base, [0, 0.46, 0]);
  b.box(Bd, 0.56, 0.12, 0.2, {});
  b.box(Bd, 0.15, 0.15, 0.3, { at: [0.25, -0.005, 0] });
  b.box(Bd, 0.15, 0.15, 0.3, { at: [-0.25, -0.005, 0] });
  b.box(Bd, 0.3, 0.045, 0.15, { at: [0, -0.08, 0], accent: DARK });
  // Top rail and deck detail.
  for (const s of [1, -1]) {
    b.cyl(Bd, 0.008, 0.36, { at: [0, 0.085, s * 0.07], axis: "x", seg: 6 });
    b.cyl(Bd, 0.007, 0.03, { at: [0.17, 0.072, s * 0.07], seg: 6 });
    b.cyl(Bd, 0.007, 0.03, { at: [-0.17, 0.072, s * 0.07], seg: 6 });
    for (let i = 0; i < 9; i++) b.line(Bd, [[-0.14 + i * 0.035, -0.04, s * 0.101], [-0.14 + i * 0.035, 0.04, s * 0.101]], { w: 0.4, col: L_FAINT });
  }
  b.line(Bd, [[-0.15, 0.061, -0.05], [0.15, 0.061, -0.05], [0.15, 0.061, 0.05], [-0.15, 0.061, 0.05]], { closed: true, w: 0.5 });
  b.box(Bd, 0.012, 0.012, 0.012, { at: [-0.12, 0.066, 0.0], accent: LIGHT, phase: 0.1, edges: false });
  b.box(Bd, 0.012, 0.012, 0.012, { at: [-0.09, 0.066, 0.0], accent: LIGHT, phase: 0.55, edges: false });
  b.line(Bd, [[-0.3, 0.07, 0.04], [-0.33, 0.2, 0.05]], { w: 0.7 });
  // Sensor head.
  const Hd = b.link(Bd, [0.33, 0.03, 0]);
  b.box(Hd, 0.11, 0.11, 0.17, { at: [0.04, 0, 0] });
  b.box(Hd, 0.02, 0.05, 0.15, { at: [0.097, 0.012, 0], accent: TEAL });
  b.cyl(Hd, 0.02, 0.014, { at: [0.108, 0.012, 0.04], axis: "x", seg: 12, accent: DARK });
  b.cyl(Hd, 0.02, 0.014, { at: [0.108, 0.012, -0.04], axis: "x", seg: 12, accent: DARK });
  b.circle(Hd, 0.012, { at: [0.116, 0.012, 0.04], axis: "x", w: 0.45 });
  b.circle(Hd, 0.012, { at: [0.116, 0.012, -0.04], axis: "x", w: 0.45 });
  b.cyl(Hd, 0.03, 0.03, { at: [0.03, 0.07, 0], seg: 12 });
  b.cyl(Hd, 0.026, 0.02, { at: [0.03, 0.095, 0], seg: 12, accent: TEAL });

  const upper: Link[] = [];
  const lower: Link[] = [];
  for (const fx of [0.25, -0.25]) {
    for (const s of [1, -1]) {
      const U = b.link(Bd, [fx, -0.005, s * 0.165]);
      b.cyl(U, 0.058, 0.07, { axis: "z", seg: 18, at: [0, 0, s * 0.01] });
      b.torus(U, 0.059, 0.007, { axis: "z", at: [0, 0, s * 0.045], accent: TEAL });
      b.bolts(U, 0.038, 6, 0.006, { at: [0, 0, s * 0.047], axis: "z" });
      b.box(U, 0.055, 0.26, 0.032, { at: [0, -0.13, s * 0.022] });
      b.line(U, [[0, -0.08, s * 0.039], [0, -0.22, s * 0.039]], { w: 0.45, col: L_FAINT });
      b.cyl(U, 0.012, 0.2, { at: [-0.04, -0.13, s * 0.03], seg: 6 });
      const Lw = b.link(U, [0, -0.26, s * 0.03]);
      b.cyl(Lw, 0.03, 0.06, { axis: "z", seg: 14, accent: TEAL });
      b.cyl(Lw, 0.017, 0.27, { at: [0, -0.14, 0], seg: 10, rTop: 0.021 });
      b.sph(Lw, 0.03, { at: [0, -0.285, 0], seg: 10, accent: DARK });
      upper.push(U);
      lower.push(Lw);
    }
  }

  const m = b.build(shared);
  m.animate = (t) => {
    const ph = t * 3.1;
    Bd.position.y = 0.455 + 0.008 * sin(ph * 2);
    Bd.rotation.z = 0.02 * sin(ph);
    Bd.rotation.x = 0.025 * sin(ph + 1);
    Hd.rotation.y = 0.45 * sin(t * 0.5);
    Hd.rotation.z = 0.1 * sin(t * 0.31);
    for (let i = 0; i < 4; i++) {
      // Diagonal pairs move together: a trot.
      const lead = i === 0 || i === 3 ? 0 : Math.PI;
      const a = sin(ph + lead);
      const lift = Math.max(0, cos(ph + lead));
      upper[i]!.rotation.z = -0.62 + 0.3 * a;
      lower[i]!.rotation.z = 1.2 + 0.36 * lift - 0.12 * a;
    }
  };
  return m;
}

// ---------------------------------------------------------------- the drone

export function drone(shared: Shared): Machine {
  const b = new Builder();
  const D = b.link(b.base, [0, 0, 0]);
  b.cyl(D, 0.13, 0.07, { seg: 8, rot: [0, Math.PI / 8, 0] });
  b.cyl(D, 0.1, 0.03, { at: [0, 0.05, 0], seg: 8, rTop: 0.07, rot: [0, Math.PI / 8, 0] });
  b.box(D, 0.17, 0.035, 0.085, { at: [-0.01, 0.078, 0] });
  b.line(D, [[-0.08, 0.097, -0.03], [0.06, 0.097, -0.03], [0.06, 0.097, 0.03], [-0.08, 0.097, 0.03]], { closed: true, w: 0.45 });
  b.circle(D, 0.085, { at: [0, 0.066, 0], scallop: [16, 0.05], w: 0.45, seg: 96 });
  b.box(D, 0.012, 0.012, 0.012, { at: [0.11, 0.0, 0.03], accent: LIGHT, phase: 0.0, edges: false });
  b.box(D, 0.012, 0.012, 0.012, { at: [0.11, 0.0, -0.03], accent: LIGHT, phase: 0.5, edges: false });
  b.line(D, [[-0.09, 0.09, 0.02], [-0.13, 0.2, 0.03]], { w: 0.6 });
  b.line(D, [[-0.09, 0.09, -0.02], [-0.13, 0.2, -0.03]], { w: 0.6 });

  const rotors: Link[] = [];
  for (let i = 0; i < 4; i++) {
    const a = Math.PI / 4 + (i * Math.PI) / 2;
    const cx = cos(a);
    const cz = sin(a);
    b.box(D, 0.27, 0.022, 0.034, { at: [cx * 0.22, 0.0, cz * 0.22], rot: [0, -a, 0] });
    b.box(D, 0.2, 0.01, 0.012, { at: [cx * 0.2, -0.02, cz * 0.2], rot: [0, -a, 0], w: 0.5 });
    b.cyl(D, 0.032, 0.06, { at: [cx * 0.35, 0.02, cz * 0.35], seg: 14 });
    b.circle(D, 0.034, { at: [cx * 0.35, 0.03, cz * 0.35], w: 0.45 });
    b.circle(D, 0.034, { at: [cx * 0.35, 0.012, cz * 0.35], w: 0.45 });
    // Prop guard: a ring on three stays.
    b.torus(D, 0.16, 0.006, { at: [cx * 0.35, 0.062, cz * 0.35], seg: 30 });
    for (let k = 0; k < 3; k++) {
      const g = a + Math.PI + (k - 1) * 0.9;
      b.line(D, [[cx * 0.35, 0.03, cz * 0.35], [cx * 0.35 + cos(g) * 0.16, 0.062, cz * 0.35 + sin(g) * 0.16]], { w: 0.6 });
    }
    b.sph(D, 0.01, { at: [cx * 0.35, -0.018, cz * 0.35], seg: 6, accent: LIGHT, phase: i * 0.25, edges: false });
    const R = b.link(D, [cx * 0.35, 0.062, cz * 0.35]);
    b.cyl(R, 0.016, 0.022, { seg: 10, accent: TEAL });
    b.box(R, 0.29, 0.004, 0.026, { rot: [0.18, 0, 0], w: 0.6 });
    b.circle(R, 0.145, { w: 0.4, col: L_FAINT, seg: 48 });
    b.circle(R, 0.1, { w: 0.35, col: L_FAINT, seg: 40 });
    rotors.push(R);
  }
  // Skids.
  for (const s of [1, -1]) {
    b.cyl(D, 0.008, 0.3, { at: [0, -0.15, s * 0.1], axis: "x", seg: 6 });
    b.line(D, [[0.07, -0.035, s * 0.06], [0.1, -0.15, s * 0.1]], { w: 0.8 });
    b.line(D, [[-0.07, -0.035, s * 0.06], [-0.1, -0.15, s * 0.1]], { w: 0.8 });
  }
  // Gimbal and camera.
  const G = b.link(D, [0.05, -0.05, 0]);
  b.cyl(G, 0.022, 0.03, { at: [0, 0, 0], seg: 10 });
  b.box(G, 0.012, 0.07, 0.09, { at: [-0.01, -0.045, 0], w: 0.5 });
  b.box(G, 0.07, 0.055, 0.06, { at: [0.025, -0.055, 0] });
  b.cyl(G, 0.022, 0.02, { at: [0.066, -0.055, 0], axis: "x", seg: 14, accent: TEAL });
  b.circle(G, 0.013, { at: [0.077, -0.055, 0], axis: "x", w: 0.45 });

  const m = b.build(shared);
  m.animate = (t) => {
    D.position.y = 0.05 * sin(t * 1.25);
    D.rotation.z = 0.06 * sin(t * 0.9 + 0.5);
    D.rotation.x = 0.05 * cos(t * 0.75);
    D.rotation.y = 0.25 * sin(t * 0.22);
    for (let i = 0; i < 4; i++) rotors[i]!.rotation.y = (i % 2 ? -1 : 1) * t * 31 + i;
    G.rotation.z = -D.rotation.z + 0.12 * sin(t * 0.4);
    G.rotation.y = 0.5 * sin(t * 0.3);
  };
  return m;
}

// -------------------------------------------------------------- the GPU card

export function gpu(shared: Shared): Machine {
  const b = new Builder();
  const C = b.link(b.base, [0, 0.42, 0]);
  const L = 1.1;
  const Hh = 0.44;
  // Board and backplate.
  b.box(C, L, Hh, 0.012, { at: [0, 0, -0.085], accent: DARK });
  b.box(C, L, Hh, 0.01, { at: [0, 0, -0.1] });
  for (let i = 0; i < 4; i++) b.line(C, [[-L / 2 + 0.05, -0.15 + i * 0.1, -0.106], [L / 2 - 0.05, -0.15 + i * 0.1, -0.106]], { w: 0.45, col: L_FAINT });
  // Heat-sink fin stack between board and shroud.
  const fins = 52;
  for (let i = 0; i < fins; i++) b.box(C, 0.006, 0.36, 0.105, { at: [-L / 2 + 0.06 + (i * (L - 0.12)) / (fins - 1), 0, -0.022], w: 0.35 });
  // Heat pipes.
  for (const y of [-0.13, -0.045, 0.045, 0.13]) b.cyl(C, 0.011, L - 0.08, { at: [0, y, -0.07], axis: "x", seg: 8, accent: TEAL, w: 0.5 });
  // Edge connector with its contacts.
  b.box(C, 0.52, 0.035, 0.012, { at: [-0.12, -Hh / 2 - 0.017, -0.085], accent: TEAL });
  for (let i = 0; i < 40; i++) b.line(C, [[-0.37 + i * 0.0128, -Hh / 2 - 0.003, -0.078], [-0.37 + i * 0.0128, -Hh / 2 - 0.033, -0.078]], { w: 0.4 });
  // Bracket with ports.
  b.box(C, 0.012, Hh + 0.08, 0.2, { at: [-L / 2 - 0.006, 0.02, -0.02] });
  for (let i = 0; i < 4; i++) {
    const y = -0.15 + i * 0.1;
    b.line(C, [[-L / 2 - 0.013, y, -0.07], [-L / 2 - 0.013, y + 0.05, -0.07], [-L / 2 - 0.013, y + 0.05, 0.03], [-L / 2 - 0.013, y, 0.03]], { closed: true, w: 0.5 });
  }
  // Power connectors.
  b.box(C, 0.14, 0.035, 0.07, { at: [L / 2 - 0.16, Hh / 2 + 0.017, -0.045] });
  for (let i = 0; i < 6; i++) b.line(C, [[L / 2 - 0.22 + i * 0.024, Hh / 2 + 0.036, -0.07], [L / 2 - 0.22 + i * 0.024, Hh / 2 + 0.036, -0.02]], { w: 0.45 });

  // Shroud: floats off the fin stack as the section scrolls.
  const S = b.link(C, [0, 0, 0.04]);
  const fx = [-0.36, 0, 0.36];
  b.box(S, L, 0.04, 0.13, { at: [0, Hh / 2 - 0.02, 0] });
  b.box(S, L, 0.04, 0.13, { at: [0, -Hh / 2 + 0.02, 0] });
  b.box(S, 0.04, Hh, 0.13, { at: [L / 2 - 0.02, 0, 0] });
  b.box(S, 0.04, Hh, 0.13, { at: [-L / 2 + 0.02, 0, 0] });
  for (const x of [-0.18, 0.18]) {
    b.box(S, 0.035, Hh - 0.06, 0.03, { at: [x, 0, 0.05] });
    b.line(S, [[x - 0.04, Hh / 2 - 0.04, 0.066], [x, 0, 0.066], [x - 0.04, -Hh / 2 + 0.04, 0.066]], { w: 0.5 });
    b.line(S, [[x + 0.04, Hh / 2 - 0.04, 0.066], [x, 0, 0.066], [x + 0.04, -Hh / 2 + 0.04, 0.066]], { w: 0.5 });
  }
  b.line(S, [[-L / 2 + 0.05, Hh / 2 - 0.006, 0.066], [L / 2 - 0.05, Hh / 2 - 0.006, 0.066]], { w: 0.45, col: L_TEAL });
  b.line(S, [[-L / 2 + 0.05, -Hh / 2 + 0.006, 0.066], [L / 2 - 0.05, -Hh / 2 + 0.006, 0.066]], { w: 0.45, col: L_TEAL });
  const fans: Link[] = [];
  for (let k = 0; k < 3; k++) {
    b.torus(S, 0.158, 0.012, { at: [fx[k]!, 0, 0.052], axis: "z", seg: 36 });
    b.circle(S, 0.172, { at: [fx[k]!, 0, 0.066], axis: "z", scallop: [18, 0.02], w: 0.45, seg: 108 });
    for (let j = 0; j < 4; j++) {
      const a = Math.PI / 4 + (j * Math.PI) / 2;
      b.cyl(S, 0.007, 0.006, { at: [fx[k]! + cos(a) * 0.19, sin(a) * 0.19, 0.066], axis: "z", seg: 6 });
    }
    const F = b.link(S, [fx[k]!, 0, 0.04]);
    b.cyl(F, 0.05, 0.03, { axis: "z", seg: 18 });
    b.cyl(F, 0.03, 0.006, { at: [0, 0, 0.017], axis: "z", seg: 14, accent: TEAL });
    b.circle(F, 0.04, { at: [0, 0, 0.021], axis: "z", scallop: [9, 0.06], w: 0.45, seg: 72 });
    for (let j = 0; j < 9; j++) {
      const a = (j / 9) * TAU;
      b.box(F, 0.1, 0.05, 0.004, { at: [cos(a) * 0.097, sin(a) * 0.097, 0], rot: [0.5, 0, a], w: 0.5 });
    }
    fans.push(F);
  }

  const m = b.build(shared);
  m.animate = (t, p) => {
    C.rotation.y = -0.35 + 0.28 * sin(t * 0.3);
    C.rotation.x = 0.1 + 0.06 * sin(t * 0.23);
    C.position.y = 0.42 + 0.015 * sin(t * 0.6);
    S.position.z = 0.04 + 0.3 * smooth((p - 0.35) * 1.6);
    for (let k = 0; k < 3; k++) fans[k]!.rotation.z = (k % 2 ? 1 : -1) * t * 5.5 + k;
  };
  return m;
}

// ----------------------------------------------------------------- the rack

const RACK_W = 0.6;
const RACK_H = 2.0;
const RACK_D = 1.0;

/** Build one rack under `R`. `slide`, when given, receives the sled that pulls out. */
function rackInto(b: Builder, R: Link, seed: number, slide: Link | null, detail = true): void {
  const w = RACK_W;
  const h = RACK_H;
  const d = RACK_D;
  b.box(R, w, 0.06, d, { at: [0, 0.03, 0] });
  b.box(R, w, 0.04, d, { at: [0, h - 0.02, 0] });
  for (const sx of [1, -1]) {
    for (const sz of [1, -1]) b.box(R, 0.04, h - 0.1, 0.04, { at: [sx * (w / 2 - 0.02), h / 2, sz * (d / 2 - 0.02)] });
    b.box(R, 0.012, h - 0.1, d - 0.08, { at: [sx * (w / 2 - 0.006), h / 2, 0], w: 0.6 });
    // Perforated side panel: a banknote border of fine dashes.
    if (detail) {
      for (let r = 0; r < 14; r++) {
        const y = 0.2 + r * 0.125;
        b.line(R, [[sx * (w / 2 + 0.002), y, -d / 2 + 0.1], [sx * (w / 2 + 0.002), y, d / 2 - 0.1]], { w: 0.4, col: L_FAINT });
      }
      b.line(R, [[sx * (w / 2 + 0.002), 0.12, -d / 2 + 0.06], [sx * (w / 2 + 0.002), h - 0.1, -d / 2 + 0.06], [sx * (w / 2 + 0.002), h - 0.1, d / 2 - 0.06], [sx * (w / 2 + 0.002), 0.12, d / 2 - 0.06]], { closed: true, w: 0.5 });
      // The maker's medallion: a rosette cut into the end panel.
      const mx = sx * (w / 2 + 0.003);
      b.circle(R, 0.27, { at: [mx, h * 0.56, 0], axis: "x", scallop: [18, 0.045], w: 0.5, seg: 252 });
      b.circle(R, 0.27, { at: [mx, h * 0.56, 0], axis: "x", scallop: [18, -0.045], w: 0.5, seg: 252 });
      b.circle(R, 0.2, { at: [mx, h * 0.56, 0], axis: "x", scallop: [12, 0.06], w: 0.45, seg: 168 });
      b.circle(R, 0.2, { at: [mx, h * 0.56, 0], axis: "x", scallop: [12, -0.06], w: 0.45, seg: 168 });
      b.circle(R, 0.31, { at: [mx, h * 0.56, 0], axis: "x", w: 0.6, seg: 72 });
      b.circle(R, 0.12, { at: [mx, h * 0.56, 0], axis: "x", w: 0.5, col: L_TEAL, seg: 48 });
    }
  }
  b.box(R, w - 0.06, h - 0.12, 0.012, { at: [0, h / 2, -d / 2 + 0.01] });
  // Power strip down the back corner.
  b.box(R, 0.04, h - 0.4, 0.04, { at: [w / 2 - 0.06, h / 2, -d / 2 + 0.06] });

  const sleds = 9;
  const pitch = 0.2;
  const sw = w - 0.1;
  const zf = d / 2 - 0.03;
  for (let i = 0; i < sleds; i++) {
    const y = 0.17 + i * pitch;
    const isSlide = slide !== null && i === 5;
    const Lk = isSlide ? slide! : R;
    const oy = isSlide ? 0 : y;
    const sd = d - 0.1;
    b.box(Lk, sw, 0.17, sd, { at: [0, oy, -0.02] });
    // Front plate.
    for (let k = 0; k < 3; k++) {
      const x = -0.15 + k * 0.15;
      b.torus(Lk, 0.058, 0.007, { at: [x, oy + 0.005, zf], axis: "z", seg: detail ? 20 : 12 });
      if (detail) {
        b.circle(Lk, 0.018, { at: [x, oy + 0.005, zf + 0.004], axis: "z", w: 0.45, seg: 14 });
        for (let j = 0; j < 7; j++) {
          const a = (j / 7) * TAU + i;
          b.line(Lk, [[x + cos(a) * 0.018, oy + 0.005 + sin(a) * 0.018, zf + 0.004], [x + cos(a + 0.7) * 0.052, oy + 0.005 + sin(a + 0.7) * 0.052, zf + 0.004]], { w: 0.4 });
        }
      } else {
        b.line(Lk, [[x - 0.04, oy + 0.005, zf + 0.004], [x + 0.04, oy + 0.005, zf + 0.004]], { w: 0.4 });
        b.line(Lk, [[x, oy - 0.035, zf + 0.004], [x, oy + 0.045, zf + 0.004]], { w: 0.4 });
      }
    }
    for (const sx of [1, -1]) b.box(Lk, 0.016, 0.1, 0.03, { at: [sx * (sw / 2 - 0.016), oy, zf + 0.012], w: 0.5 });
    for (let k = 0; k < 3; k++) b.box(Lk, 0.01, 0.01, 0.006, { at: [sw / 2 - 0.05 - k * 0.018, oy + 0.068, zf + 0.002], accent: LIGHT, phase: rnd(seed * 31 + i * 7 + k), edges: false });
    b.box(Lk, 0.03, 0.012, 0.008, { at: [-sw / 2 + 0.06, oy + 0.068, zf + 0.002], accent: TEAL, w: 0.4 });
    if (detail) for (let k = 0; k < 3; k++) b.line(Lk, [[-0.2, oy - 0.068 + k * 0.007, zf + 0.004], [0.2, oy - 0.068 + k * 0.007, zf + 0.004]], { w: 0.35, col: L_FAINT });
    if (isSlide) {
      // What is inside: cards on edge under a fin stack.
      for (let k = 0; k < 4; k++) {
        const x = -0.18 + k * 0.12;
        b.box(Lk, 0.03, 0.13, 0.6, { at: [x, 0.012, -0.1], accent: DARK, w: 0.6 });
        b.box(Lk, 0.05, 0.012, 0.56, { at: [x, 0.082, -0.1], accent: TEAL, w: 0.5 });
      }
      for (let k = 0; k < 26; k++) b.line(Lk, [[-0.22, 0.087, -0.38 + k * 0.022], [0.22, 0.087, -0.38 + k * 0.022]], { w: 0.4 });
      b.line(Lk, [[-sw / 2 + 0.01, 0.087, -sd / 2], [sw / 2 - 0.01, 0.087, -sd / 2], [sw / 2 - 0.01, 0.087, sd / 2 - 0.04], [-sw / 2 + 0.01, 0.087, sd / 2 - 0.04]], { closed: true, w: 0.5 });
    }
  }
  // Cabling: a bundle up the front post and over the top.
  if (detail) {
    for (let k = 0; k < 5; k++) {
      const x = -w / 2 + 0.035 + k * 0.007;
      const pts: V3[] = [];
      for (let i = 0; i <= 12; i++) {
        const u = i / 12;
        pts.push([x + 0.012 * sin(u * 9 + k), 0.25 + u * (h - 0.25), d / 2 + 0.012 + 0.006 * sin(u * 14 + k * 2)]);
      }
      pts.push([x + 0.02, h + 0.14, d / 2 - 0.08], [x + 0.05, h + 0.3, d / 2 - 0.2]);
      b.line(R, pts, { w: k === 2 ? 1.1 : 0.7, col: k === 2 ? L_TEAL : L_INK });
    }
  }
}

export function rack(shared: Shared): Machine {
  const b = new Builder();
  const R = b.link(b.base, [0, 0, 0]);
  const S = b.link(R, [0, 0.17 + 5 * 0.2, 0]);
  rackInto(b, R, 1, S);
  // Overhead tray the cables rise into.
  b.box(R, RACK_W + 0.5, 0.03, 0.34, { at: [0, RACK_H + 0.32, RACK_D / 2 - 0.24] });
  for (let i = 0; i < 9; i++) b.line(R, [[-0.5 + i * 0.125, RACK_H + 0.34, RACK_D / 2 - 0.41], [-0.5 + i * 0.125, RACK_H + 0.34, RACK_D / 2 - 0.07]], { w: 0.5 });
  for (const sx of [1, -1]) for (const dz of [0.1, 0.38]) b.cyl(R, 0.008, 0.31, { at: [sx * 0.27, RACK_H + 0.155, RACK_D / 2 - dz], seg: 6 });
  const m = b.build(shared);
  m.animate = (t, p) => {
    const out = smooth((p - 0.3) * 1.8);
    S.position.z = 0.02 + 0.62 * out + 0.01 * sin(t * 0.7);
  };
  return m;
}

/** Two rows of racks facing each other across an aisle, under cable trays. */
export function datahall(shared: Shared): Machine {
  const b = new Builder();
  const n = 7;
  const gap = 1.25;
  for (let row = 0; row < 2; row++) {
    for (let i = 0; i < n; i++) {
      const x = (i - (n - 1) / 2) * (RACK_W + 0.02);
      const R = b.link(b.base, [x, 0, row === 0 ? -gap : gap], [0, row === 0 ? 0 : Math.PI, 0]);
      rackInto(b, R, row * 20 + i, null, i > 1);
    }
  }
  const B = b.base;
  const len = n * (RACK_W + 0.02) + 0.6;
  for (const z of [-gap + 0.2, gap - 0.2]) {
    b.box(B, len, 0.03, 0.36, { at: [0, RACK_H + 0.32, z] });
    b.box(B, len, 0.07, 0.02, { at: [0, RACK_H + 0.36, z + 0.18], w: 0.6 });
    b.box(B, len, 0.07, 0.02, { at: [0, RACK_H + 0.36, z - 0.18], w: 0.6 });
    for (let i = 0; i < 22; i++) b.line(B, [[-len / 2 + (i * len) / 21, RACK_H + 0.34, z - 0.18], [-len / 2 + (i * len) / 21, RACK_H + 0.34, z + 0.18]], { w: 0.45 });
    for (let i = 0; i < 5; i++) b.line(B, [[-len / 2 + (i * len) / 4, RACK_H + 0.4, z], [-len / 2 + (i * len) / 4, RACK_H + 0.75, z]], { w: 0.6 });
  }
  // Chilled-water pipes overhead.
  for (const z of [-0.22, 0.22]) {
    b.cyl(B, 0.05, len, { at: [0, RACK_H + 0.62, z], axis: "x", seg: 12, accent: z > 0 ? TEAL : 0 });
    for (let i = 0; i < 6; i++) b.torus(B, 0.055, 0.008, { at: [-len / 2 + 0.3 + (i * (len - 0.6)) / 5, RACK_H + 0.62, z], axis: "x", seg: 14 });
  }
  // Raised floor tiles.
  for (let i = 0; i <= 8; i++) {
    const x = -len / 2 + (i * len) / 8;
    b.line(B, [[x, 0.002, -gap + RACK_D / 2], [x, 0.002, gap - RACK_D / 2]], { w: 0.5, col: L_FAINT });
  }
  for (let j = 0; j <= 2; j++) {
    const z = -gap + RACK_D / 2 + (j * (2 * gap - RACK_D)) / 2;
    b.line(B, [[-len / 2, 0.002, z], [len / 2, 0.002, z]], { w: 0.5, col: L_FAINT });
  }
  return b.build(shared);
}

// ------------------------------------------------------------------ the tug

export function tug(shared: Shared): Machine {
  const b = new Builder();
  const C = b.link(b.base, [0, 0, 0]);
  b.box(C, 0.96, 0.17, 0.6, { at: [0, 0.165, 0] });
  b.box(C, 0.86, 0.05, 0.54, { at: [0, 0.275, 0] });
  b.box(C, 0.03, 0.09, 0.56, { at: [0.495, 0.13, 0], accent: DARK });
  b.box(C, 0.03, 0.09, 0.56, { at: [-0.495, 0.13, 0], accent: DARK });
  b.box(C, 0.012, 0.022, 0.46, { at: [0.487, 0.215, 0], accent: TEAL, w: 0.5 });
  for (const s of [1, -1]) {
    // Side skirt: service panel, vents, charge contacts.
    b.line(C, [[-0.38, 0.1, s * 0.301], [-0.1, 0.1, s * 0.301], [-0.1, 0.23, s * 0.301], [-0.38, 0.23, s * 0.301]], { closed: true, w: 0.5 });
    for (let i = 0; i < 7; i++) b.line(C, [[0.14 + i * 0.03, 0.12, s * 0.301], [0.17 + i * 0.03, 0.22, s * 0.301]], { w: 0.45, col: L_FAINT });
    b.box(C, 0.07, 0.03, 0.012, { at: [-0.24, 0.16, s * 0.305], accent: TEAL, w: 0.4 });
    b.box(C, 0.014, 0.014, 0.008, { at: [0.42, 0.21, s * 0.302], accent: LIGHT, phase: s > 0 ? 0 : 0.5, edges: false });
    for (const x of [0.38, -0.38]) {
      b.cyl(C, 0.038, 0.035, { at: [x, 0.04, s * 0.2], axis: "z", seg: 12, accent: DARK });
      b.box(C, 0.03, 0.05, 0.05, { at: [x, 0.085, s * 0.2], w: 0.5 });
    }
  }
  // Lidar on a short mast, and the stop button.
  b.cyl(C, 0.06, 0.045, { at: [0.37, 0.325, 0], seg: 20 });
  b.cyl(C, 0.032, 0.04, { at: [-0.4, 0.32, 0.2], seg: 12, accent: TEAL });
  b.cyl(C, 0.045, 0.012, { at: [-0.4, 0.305, 0.2], seg: 12 });
  // Lift deck and its load.
  b.box(C, 0.66, 0.02, 0.46, { at: [-0.06, 0.31, 0] });
  b.box(C, 0.58, 0.34, 0.42, { at: [-0.06, 0.49, 0] });
  for (let i = 0; i < 4; i++) {
    const y = 0.38 + i * 0.075;
    b.line(C, [[-0.35, y, 0.211], [0.23, y, 0.211]], { w: 0.45, col: L_FAINT });
    b.line(C, [[0.231, y, 0.21], [0.231, y, -0.21]], { w: 0.45, col: L_FAINT });
  }
  for (const x of [-0.22, 0.1]) {
    b.line(C, [[x, 0.32, 0.212], [x, 0.662, 0.212], [x, 0.662, -0.212]], { w: 1.2, col: L_TEAL });
    b.line(C, [[x + 0.03, 0.32, 0.212], [x + 0.03, 0.662, 0.212], [x + 0.03, 0.662, -0.212]], { w: 0.5 });
  }
  b.circle(C, 0.07, { at: [-0.06, 0.5, 0.212], axis: "z", scallop: [10, 0.07], w: 0.45, seg: 60 });
  b.circle(C, 0.05, { at: [-0.06, 0.5, 0.212], axis: "z", w: 0.45 });

  const Ld = b.link(C, [0.37, 0.36, 0]);
  b.cyl(Ld, 0.052, 0.04, { seg: 18, accent: DARK });
  b.box(Ld, 0.02, 0.022, 0.05, { at: [0.045, 0, 0], accent: TEAL, w: 0.4 });
  const wheels: Link[] = [];
  for (const s of [1, -1]) {
    const W = b.link(C, [0, 0.1, s * 0.3]);
    b.cyl(W, 0.1, 0.06, { axis: "z", seg: 22, accent: DARK });
    b.cyl(W, 0.045, 0.07, { axis: "z", seg: 12 });
    for (let j = 0; j < 5; j++) {
      const a = (j / 5) * TAU;
      b.line(W, [[cos(a) * 0.045, sin(a) * 0.045, s * 0.032], [cos(a) * 0.09, sin(a) * 0.09, s * 0.032]], { w: 0.6 });
    }
    b.circle(W, 0.09, { at: [0, 0, s * 0.032], axis: "z", w: 0.45 });
    wheels.push(W);
  }
  // Floor marks that slide past: the tug travels without leaving the plate.
  const Fm = b.link(b.base, [0, 0, 0]);
  for (let i = -4; i < 4; i++) {
    b.line(Fm, [[i * 0.5, 0.002, 0.42], [i * 0.5 + 0.28, 0.002, 0.42]], { w: 0.8, col: L_FAINT });
    b.line(Fm, [[i * 0.5, 0.002, -0.42], [i * 0.5 + 0.28, 0.002, -0.42]], { w: 0.8, col: L_FAINT });
  }

  const m = b.build(shared);
  m.animate = (t) => {
    const v = 0.5;
    C.position.y = 0.003 * sin(t * 6);
    C.rotation.z = 0.004 * sin(t * 3.1);
    Ld.rotation.y = t * 5;
    for (const W of wheels) W.rotation.z = (-t * v) / 0.1;
    Fm.position.x = -((t * v) % 0.5);
  };
  return m;
}

// ----------------------------------------------------------------- the cell

export function cell(shared: Shared): Machine {
  const b = new Builder();
  const B = b.base;
  const X = 1.15;
  const Z = 0.75;
  const TOP = 1.7;
  for (const sx of [1, -1]) {
    for (const sz of [1, -1]) {
      b.box(B, 0.08, TOP, 0.08, { at: [sx * X, TOP / 2, sz * Z] });
      b.box(B, 0.2, 0.02, 0.2, { at: [sx * X, 0.01, sz * Z] });
      b.bolts(B, 0.075, 4, 0.01, { at: [sx * X, 0.025, sz * Z] });
      b.line(B, [[sx * X, 0.4, sz * Z + sz * -0.04], [sx * (X - 0.4), TOP - 0.05, sz * Z + sz * -0.04]], { w: 0.8 });
    }
  }
  for (const sz of [1, -1]) {
    b.box(B, 2 * X + 0.16, 0.09, 0.1, { at: [0, TOP, sz * Z] });
    b.line(B, [[-X, TOP + 0.047, sz * Z], [X, TOP + 0.047, sz * Z]], { w: 0.5, col: L_TEAL });
    for (let i = 0; i < 24; i++) b.line(B, [[-X + (i * 2 * X) / 23, TOP - 0.03, sz * (Z + 0.051)], [-X + (i * 2 * X) / 23, TOP + 0.03, sz * (Z + 0.051)]], { w: 0.35, col: L_FAINT });
  }
  for (const sx of [1, -1]) b.box(B, 0.06, 0.06, 2 * Z, { at: [sx * X, TOP - 0.2, 0], w: 0.6 });
  // Safety fence behind: posts and mesh.
  for (let i = 0; i <= 6; i++) b.box(B, 0.03, 1.2, 0.03, { at: [-X + (i * 2 * X) / 6, 0.6, -Z - 0.28], w: 0.6 });
  for (let i = 0; i < 9; i++) b.line(B, [[-X, 0.2 + i * 0.12, -Z - 0.28], [X, 0.2 + i * 0.12, -Z - 0.28]], { w: 0.35, col: L_FAINT });
  for (let i = 0; i < 30; i++) b.line(B, [[-X + (i * 2 * X) / 29, 0.2, -Z - 0.28], [-X + (i * 2 * X) / 29, 1.16, -Z - 0.28]], { w: 0.35, col: L_FAINT });
  // Control cabinet.
  b.box(B, 0.34, 1.0, 0.26, { at: [X + 0.4, 0.5, -Z + 0.1] });
  b.line(B, [[X + 0.27, 0.62, -Z + 0.231], [X + 0.53, 0.62, -Z + 0.231], [X + 0.53, 0.86, -Z + 0.231], [X + 0.27, 0.86, -Z + 0.231]], { closed: true, w: 0.5 });
  for (let i = 0; i < 4; i++) b.box(B, 0.02, 0.02, 0.008, { at: [X + 0.3 + i * 0.045, 0.52, -Z + 0.232], accent: LIGHT, phase: i * 0.27, edges: false });
  b.cyl(B, 0.03, 0.02, { at: [X + 0.48, 0.4, -Z + 0.24], axis: "z", seg: 12, accent: TEAL });
  // Conveyor.
  const CY = 0.62;
  b.box(B, 2.7, 0.07, 0.04, { at: [0, CY, 0.27] });
  b.box(B, 2.7, 0.07, 0.04, { at: [0, CY, -0.27] });
  for (let i = 0; i < 4; i++) {
    const x = -1.2 + i * 0.8;
    for (const sz of [1, -1]) b.box(B, 0.05, CY, 0.05, { at: [x, CY / 2, sz * 0.27], w: 0.6 });
    b.line(B, [[x, 0.2, -0.27], [x, 0.2, 0.27]], { w: 0.6 });
  }
  for (let i = 0; i < 27; i++) b.cyl(B, 0.028, 0.5, { at: [-1.3 + i * 0.1, CY + 0.005, 0], axis: "z", seg: 8, accent: DARK, w: 0.4 });
  b.cyl(B, 0.07, 0.12, { at: [-1.38, CY - 0.1, 0.36], axis: "z", seg: 14 });
  for (let i = 0; i < 4; i++) b.circle(B, 0.073, { at: [-1.38, CY - 0.1, 0.32 + i * 0.027], axis: "z", w: 0.45 });

  // Gantry: bridge on the rails, carriage on the bridge, quill on the carriage.
  const Br = b.link(B, [0, TOP + 0.09, 0]);
  b.box(Br, 0.16, 0.12, 2 * Z + 0.2, {});
  for (const sz of [1, -1]) b.box(Br, 0.3, 0.1, 0.14, { at: [0, -0.02, sz * Z] });
  b.line(Br, [[0.081, 0.03, -Z], [0.081, 0.03, Z]], { w: 0.5, col: L_TEAL });
  for (let i = 0; i < 20; i++) b.line(Br, [[0.081, -0.05, -Z + 0.1 + i * 0.07], [0.081, 0.0, -Z + 0.13 + i * 0.07]], { w: 0.35, col: L_FAINT });
  const Ca = b.link(Br, [0, 0, 0]);
  b.box(Ca, 0.26, 0.22, 0.24, { at: [0.02, -0.02, 0] });
  b.cyl(Ca, 0.05, 0.16, { at: [0.02, 0.17, 0], seg: 14 });
  for (let i = 0; i < 4; i++) b.circle(Ca, 0.053, { at: [0.02, 0.12 + i * 0.03, 0], w: 0.45 });
  b.cyl(Ca, 0.022, 0.03, { at: [0.02, 0.26, 0], seg: 8, accent: TEAL });
  const Qu = b.link(Ca, [0.02, 0, 0]);
  b.box(Qu, 0.07, 0.9, 0.07, { at: [0, -0.2, 0] });
  for (let i = 0; i < 12; i++) b.line(Qu, [[0.036, -0.6 + i * 0.06, -0.035], [0.036, -0.6 + i * 0.06, 0.035]], { w: 0.4, col: L_FAINT });
  b.box(Qu, 0.2, 0.04, 0.2, { at: [0, -0.67, 0] });
  for (const sx of [1, -1]) {
    for (const sz of [1, -1]) {
      b.cyl(Qu, 0.012, 0.07, { at: [sx * 0.07, -0.72, sz * 0.07], seg: 8 });
      b.cyl(Qu, 0.026, 0.02, { at: [sx * 0.07, -0.765, sz * 0.07], seg: 12, accent: TEAL, rTop: 0.014 });
    }
  }
  const parts: Link[] = [];
  for (let i = 0; i < 4; i++) {
    const Pt = b.link(B, [0, CY + 0.11, 0]);
    b.box(Pt, 0.24, 0.15, 0.24, {});
    b.line(Pt, [[-0.08, 0.076, -0.08], [0.08, 0.076, -0.08], [0.08, 0.076, 0.08], [-0.08, 0.076, 0.08]], { closed: true, w: 0.5 });
    b.circle(Pt, 0.05, { at: [0, 0.076, 0], scallop: [8, 0.1], w: 0.45, seg: 48 });
    b.line(Pt, [[-0.121, -0.03, -0.12], [-0.121, -0.03, 0.12]], { w: 0.9, col: L_TEAL });
    b.line(Pt, [[0.121, -0.03, -0.12], [0.121, -0.03, 0.12]], { w: 0.9, col: L_TEAL });
    b.line(Pt, [[-0.12, -0.03, 0.121], [0.12, -0.03, 0.121]], { w: 0.9, col: L_TEAL });
    parts.push(Pt);
  }

  const m = b.build(shared);
  m.animate = (t) => {
    const speed = 0.11;
    const span = 2.6;
    let target = 0;
    let best = 9;
    for (let i = 0; i < parts.length; i++) {
      const u = (t * speed + i / parts.length) % 1;
      const x = -span / 2 + u * span;
      parts[i]!.position.x = x;
      if (Math.abs(x) < best) {
        best = Math.abs(x);
        target = x;
      }
    }
    // The gantry shadows the part nearest the middle and dips to it.
    Br.position.x += (Math.max(-0.8, Math.min(0.8, target)) - Br.position.x) * 0.08;
    Ca.position.z = 0.12 * sin(t * 0.5);
    const near = smooth(1 - best / 0.5);
    Qu.position.y = 0.2 - 0.36 * near + 0.01 * sin(t * 2);
  };
  return m;
}

// ----------------------------------------------------------------- grounds

/** A guilloché rosette cut into the floor under a machine. */
export function rosette(shared: Shared, radius: number, rings = 5): Machine {
  const b = new Builder();
  const B = b.base;
  for (let i = 0; i < rings; i++) {
    const r = radius * (0.62 + (0.38 * i) / Math.max(1, rings - 1));
    const k = 18 + i * 6;
    b.circle(B, r, { at: [0, 0.001, 0], scallop: [k, 0.03], w: 0.5, col: L_FAINT, seg: k * 14 });
    b.circle(B, r, { at: [0, 0.001, 0], scallop: [k, -0.03], w: 0.5, col: L_FAINT, seg: k * 14 });
  }
  b.circle(B, radius * 1.04, { at: [0, 0.001, 0], w: 0.7, col: L_FAINT, seg: 120 });
  b.circle(B, radius * 0.56, { at: [0, 0.001, 0], w: 0.7, col: L_FAINT, seg: 90 });
  for (let i = 0; i < 72; i++) {
    const a = (i / 72) * TAU;
    b.line(B, [[cos(a) * radius * 1.04, 0.001, sin(a) * radius * 1.04], [cos(a) * radius * (i % 6 ? 1.07 : 1.11), 0.001, sin(a) * radius * (i % 6 ? 1.07 : 1.11)]], { w: 0.5, col: L_FAINT });
  }
  return b.build(shared);
}

/** A band of interleaved wave-lines along x: the note's lattice as a road. */
export function track(shared: Shared, length: number, width: number, lines = 9): Machine {
  const b = new Builder();
  const B = b.base;
  const seg = Math.round(length * 14);
  for (let i = 0; i < lines; i++) {
    const z0 = -width / 2 + (i * width) / (lines - 1);
    for (const sgn of [1, -1]) {
      const pts: V3[] = [];
      for (let k = 0; k <= seg; k++) {
        const x = -length / 2 + (k * length) / seg;
        pts.push([x, 0.001, z0 + sgn * 0.06 * sin(x * 4.2 + i * 0.9)]);
      }
      b.line(B, pts, { w: 0.5, col: L_FAINT });
    }
  }
  b.line(B, [[-length / 2, 0.001, -width / 2 - 0.12], [length / 2, 0.001, -width / 2 - 0.12]], { w: 0.7, col: L_FAINT });
  b.line(B, [[-length / 2, 0.001, width / 2 + 0.12], [length / 2, 0.001, width / 2 + 0.12]], { w: 0.7, col: L_FAINT });
  return b.build(shared);
}

export type Rig = (shared: Shared) => Machine;
