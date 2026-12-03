/**
 * The Vitruvian machine.
 *
 * Leonardo's study of proportion, redrawn for a made body: a slender
 * armature of tapered members and ringed joints standing in a square and a
 * circle. Both of the drawing's poses are always on the sheet as hairline
 * ghosts; the figure itself breathes slowly from one to the other.
 *
 * Proportions follow the drawing: the span equals the height, the groin is
 * the centre of the square, the navel is the centre of the circle. The
 * circle is a guilloché band of two counter-turning families; everything
 * else is construction line. Quiet on purpose: no face, no armour, nothing
 * that could be mistaken for a character.
 */
import * as THREE from "three";
import { Builder, L_FAINT, L_HAIR, L_INK, L_MINT, L_TEAL, TEAL, type Link, type Machine, type Shared, type V3 } from "./engrave";

const TAU = Math.PI * 2;
const sin = Math.sin;
const cos = Math.cos;

/** Height of the figure, and so the side of the square. */
const H = 1.8;
/** The circle: centred on the navel, tangent to the ground. */
const NAVEL = 0.604 * H;
const R = NAVEL;
const SHOULDER: [number, number] = [0.225, 1.476];
const HIP: [number, number] = [0.085, 0.9];
/** How far the arms rise and the legs part in the second pose. */
const ARM_LIFT = 0.5;
const LEG_SPREAD = 0.44;
/** Ghosts sit a little behind the figure, so it hides them where it stands. */
const GZ = -0.07;
/** Construction sits behind the ghosts. */
const CZ = -0.1;

type P2 = [number, number];

/** A tapered round member from p0 to p1 in the picture plane. */
function member(b: Builder, l: Link, p0: P2, p1: P2, r0: number, r1: number, depth = 1): void {
  const dx = p1[0] - p0[0];
  const dy = p1[1] - p0[1];
  const len = Math.hypot(dx, dy);
  const g = new THREE.CylinderGeometry(r1, r0, len, 18, 1);
  g.scale(1, 1, depth);
  b.add(l, g, { at: [(p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2, 0], rot: [0, 0, Math.atan2(-dx, dy)], edges: false }, "y", 80);
}

/** The same member as two hairline contours. */
function contour(b: Builder, l: Link, p0: P2, p1: P2, r0: number, r1: number, col: number, w: number): void {
  const dx = p1[0] - p0[0];
  const dy = p1[1] - p0[1];
  const len = Math.hypot(dx, dy);
  const nx = -dy / len;
  const ny = dx / len;
  for (const s of [1, -1]) b.line(l, [[p0[0] + s * nx * r0, p0[1] + s * ny * r0, 0], [p1[0] + s * nx * r1, p1[1] + s * ny * r1, 0]], { w, col });
}

/** A joint: a small ball in a fine teal ring. */
function joint(b: Builder, l: Link, p: P2, r: number, pin = true): void {
  b.sph(l, r * 0.82, { at: [p[0], p[1], 0], seg: 12, edges: false });
  b.torus(l, r, r * 0.13, { at: [p[0], p[1], 0], axis: "z", accent: TEAL, seg: 28 });
  if (pin) b.circle(l, r * 0.42, { at: [p[0], p[1], r * 0.84], axis: "z", w: 0.4, seg: 16 });
}

// Limb measures, along the limb from its joint.
const ARM = { elbow: 0.29, wrist: 0.545, tip: 0.675 };
const LEG = { knee: 0.44, ankle: 0.84, sole: 0.9 };

function arm(b: Builder, l: Link, s: number): void {
  // Each member swells a little below its joint and tapers away: an arm,
  // not a pipe.
  member(b, l, [0, 0], [s * 0.1, 0], 0.027, 0.032);
  member(b, l, [s * 0.1, 0], [s * ARM.elbow, 0], 0.032, 0.022);
  member(b, l, [s * ARM.elbow, 0], [s * (ARM.elbow + 0.08), 0], 0.021, 0.026);
  member(b, l, [s * (ARM.elbow + 0.08), 0], [s * ARM.wrist, 0], 0.026, 0.015);
  joint(b, l, [s * ARM.elbow, 0], 0.026);
  joint(b, l, [s * ARM.wrist, 0], 0.018);
  // The hand: one flat tapering plate, fingers only as three hairlines.
  b.taper(l, 0.036, 0.012, 0.016, 0.007, ARM.tip - ARM.wrist - 0.012, { at: [(s * (ARM.wrist + ARM.tip + 0.012)) / 2, 0, 0], rot: [0, 0, (-s * Math.PI) / 2], w: 0.45 });
  for (const k of [-1, 0, 1]) b.line(l, [[s * (ARM.wrist + 0.07), k * 0.008, 0.007], [s * (ARM.tip - 0.006), k * 0.005, 0.005]], { w: 0.32, col: L_FAINT });
}

function armGhost(b: Builder, l: Link, s: number, col: number): void {
  contour(b, l, [0, 0], [s * 0.1, 0], 0.027, 0.032, col, 0.42);
  contour(b, l, [s * 0.1, 0], [s * ARM.elbow, 0], 0.032, 0.022, col, 0.42);
  contour(b, l, [s * ARM.elbow, 0], [s * (ARM.elbow + 0.08), 0], 0.021, 0.026, col, 0.42);
  contour(b, l, [s * (ARM.elbow + 0.08), 0], [s * ARM.wrist, 0], 0.026, 0.015, col, 0.42);
  contour(b, l, [s * (ARM.wrist + 0.012), 0], [s * ARM.tip, 0], 0.018, 0.008, col, 0.42);
  b.circle(l, 0.012, { at: [s * ARM.elbow, 0, 0], axis: "z", w: 0.42, col, seg: 14 });
  b.circle(l, 0.009, { at: [s * ARM.wrist, 0, 0], axis: "z", w: 0.42, col, seg: 12 });
}

function leg(b: Builder, l: Link): void {
  member(b, l, [0, 0], [0, -0.13], 0.04, 0.05);
  member(b, l, [0, -0.13], [0, -LEG.knee], 0.05, 0.03);
  member(b, l, [0, -LEG.knee], [0, -LEG.knee - 0.12], 0.029, 0.037);
  member(b, l, [0, -LEG.knee - 0.12], [0, -LEG.ankle], 0.037, 0.018);
  joint(b, l, [0, -LEG.knee], 0.035);
  joint(b, l, [0, -LEG.ankle], 0.022);
  b.taper(l, 0.062, 0.2, 0.04, 0.11, 0.044, { at: [0, -LEG.sole + 0.022, 0.05], w: 0.45 });
}

function legGhost(b: Builder, l: Link, col: number): void {
  contour(b, l, [0, 0], [0, -0.13], 0.04, 0.05, col, 0.42);
  contour(b, l, [0, -0.13], [0, -LEG.knee], 0.05, 0.03, col, 0.42);
  contour(b, l, [0, -LEG.knee], [0, -LEG.knee - 0.12], 0.029, 0.037, col, 0.42);
  contour(b, l, [0, -LEG.knee - 0.12], [0, -LEG.ankle], 0.037, 0.018, col, 0.42);
  b.circle(l, 0.014, { at: [0, -LEG.knee, 0], axis: "z", w: 0.42, col, seg: 14 });
  b.circle(l, 0.01, { at: [0, -LEG.ankle, 0], axis: "z", w: 0.42, col, seg: 12 });
  b.line(l, [[-0.031, -LEG.ankle - 0.014, 0], [-0.031, -LEG.sole, 0], [0.031, -LEG.sole, 0], [0.031, -LEG.ankle - 0.014, 0]], { w: 0.42, col });
}

/** n phase-stepped copies of one scalloped circle: a braided guilloché ring. */
function braid(b: Builder, l: Link, r: number, k: number, amp: number, strands: number, col: number, w: number): void {
  for (let j = 0; j < strands; j++) b.circle(l, r, { axis: "z", rot: [0, 0, (j * TAU) / k / strands], scallop: [k, amp], w, col, seg: k * 10 });
}

export function vitruvian(shared: Shared): Machine {
  const b = new Builder();
  const B = b.base;

  // ---------------------------------------------------------- construction

  // The square: a double rule, divided in eighths (heads) on every side.
  const h2 = H / 2;
  b.line(B, [[-h2, 0, CZ], [h2, 0, CZ], [h2, H, CZ], [-h2, H, CZ]], { closed: true, w: 0.7 });
  const o = 0.016;
  b.line(B, [[-h2 - o, -o, CZ], [h2 + o, -o, CZ], [h2 + o, H + o, CZ], [-h2 - o, H + o, CZ]], { closed: true, w: 0.4, col: L_FAINT });
  for (let i = 0; i <= 8; i++) {
    const t = (i * H) / 8;
    const len = i % 4 === 0 ? 0.06 : i % 2 === 0 ? 0.045 : 0.028;
    for (const s of [1, -1]) {
      b.line(B, [[s * h2, t, CZ], [s * (h2 - len), t, CZ]], { w: 0.45 });
      b.line(B, [[-h2 + t, s > 0 ? H : 0, CZ], [-h2 + t, s > 0 ? H - len : len, CZ]], { w: 0.45 });
    }
  }
  // Axes and the levels Leonardo marked: knee, groin, breast, chin.
  b.line(B, [[0, -0.3, CZ], [0, NAVEL + R + 0.14, CZ]], { w: 0.4, col: L_HAIR });
  b.line(B, [[-h2 - 0.1, h2, CZ], [h2 + 0.1, h2, CZ]], { w: 0.4, col: L_HAIR });
  b.line(B, [[-R - 0.14, NAVEL, CZ], [R + 0.14, NAVEL, CZ]], { w: 0.4, col: L_HAIR });
  for (const [y, half] of [[H / 4, 0.3], [(3 * H) / 4, 0.36], [(7 * H) / 8, 0.2]] as P2[]) {
    b.line(B, [[-half, y, CZ], [half, y, CZ]], { w: 0.4, col: L_HAIR });
    for (const s of [1, -1]) b.line(B, [[s * half, y - 0.014, CZ], [s * half, y + 0.014, CZ]], { w: 0.4, col: L_FAINT });
  }
  // The circle's bounds, and radii to where hands and feet meet it.
  b.circle(B, R + 0.044, { at: [0, NAVEL, CZ], axis: "z", w: 0.45, col: L_FAINT, seg: 200 });
  b.circle(B, R - 0.044, { at: [0, NAVEL, CZ], axis: "z", w: 0.45, col: L_FAINT, seg: 200 });
  for (const s of [1, -1]) {
    const hx = s * (SHOULDER[0] + ARM.tip * cos(ARM_LIFT));
    const hy = SHOULDER[1] + ARM.tip * sin(ARM_LIFT);
    const fx = s * (HIP[0] + LEG.sole * sin(LEG_SPREAD));
    const fy = HIP[1] - LEG.sole * cos(LEG_SPREAD);
    b.line(B, [[0, NAVEL, CZ], [hx, hy, CZ]], { w: 0.35, col: L_HAIR });
    b.line(B, [[0, NAVEL, CZ], [fx, fy, CZ]], { w: 0.35, col: L_HAIR });
    // Proportion arcs: the sweep of each limb between the two poses.
    const sh: V3 = [s * SHOULDER[0], SHOULDER[1], CZ];
    b.circle(B, 0.3, { at: sh, axis: "z", arc: s > 0 ? [0, ARM_LIFT] : [Math.PI - ARM_LIFT, Math.PI], w: 0.4, col: L_FAINT, seg: 16 });
    b.circle(B, 0.56, { at: sh, axis: "z", arc: s > 0 ? [0, ARM_LIFT] : [Math.PI - ARM_LIFT, Math.PI], w: 0.35, col: L_HAIR, seg: 20 });
    const hp: V3 = [s * HIP[0], HIP[1], CZ];
    const a0 = -Math.PI / 2;
    b.circle(B, 0.34, { at: hp, axis: "z", arc: s > 0 ? [a0, a0 + LEG_SPREAD] : [a0 - LEG_SPREAD, a0], w: 0.4, col: L_FAINT, seg: 16 });
    b.circle(B, 0.66, { at: hp, axis: "z", arc: s > 0 ? [a0, a0 + LEG_SPREAD] : [a0 - LEG_SPREAD, a0], w: 0.35, col: L_HAIR, seg: 20 });
  }
  // Groin mark (centre of the square) and navel mark (centre of the circle).
  b.line(B, [[-0.03, h2, 0.076], [0.03, h2, 0.076]], { w: 0.5 });
  b.line(B, [[0, h2 - 0.03, 0.076], [0, h2 + 0.03, 0.076]], { w: 0.5 });
  b.circle(B, 0.014, { at: [0, NAVEL, 0.062], axis: "z", w: 0.9, col: L_TEAL, seg: 16 });
  b.circle(B, 0.036, { at: [0, NAVEL, 0.062], axis: "z", w: 0.4, col: L_FAINT, seg: 24 });
  for (const a of [0, 1, 2, 3]) {
    const q = (a * Math.PI) / 2;
    b.line(B, [[cos(q) * 0.022, NAVEL + sin(q) * 0.022, 0.062], [cos(q) * 0.05, NAVEL + sin(q) * 0.05, 0.062]], { w: 0.6, col: L_TEAL });
  }
  // The scale beneath: the height in eight heads, one head in four palms.
  const sy = -0.17;
  b.line(B, [[-h2, sy, CZ], [h2, sy, CZ]], { w: 0.6 });
  b.line(B, [[-h2, sy - 0.022, CZ], [h2, sy - 0.022, CZ]], { w: 0.4, col: L_FAINT });
  for (let i = 0; i <= 8; i++) {
    const x = -h2 + (i * H) / 8;
    b.line(B, [[x, sy - 0.022, CZ], [x, sy + (i % 4 === 0 ? 0.05 : 0.032), CZ]], { w: 0.5 });
    if (i < 8 && i % 2 === 0) for (let k = 1; k < 8; k++) b.line(B, [[x + (k * H) / 64, sy - 0.022, CZ], [x + (k * H) / 64, sy, CZ]], { w: 0.35, col: L_FAINT });
  }
  for (let k = 1; k < 4; k++) b.line(B, [[-h2 + (k * H) / 32, sy, CZ], [-h2 + (k * H) / 32, sy + 0.02, CZ]], { w: 0.4 });

  // The circle: two families of braided guilloché, turning against each other.
  const C1 = b.link(B, [0, NAVEL, CZ]);
  const C2 = b.link(B, [0, NAVEL, CZ]);
  braid(b, C1, R, 60, 0.016, 3, L_INK, 0.5);
  braid(b, C2, R, 48, 0.024, 3, L_FAINT, 0.5);
  braid(b, C2, R + 0.085, 96, 0.006, 2, L_HAIR, 0.4);

  // -------------------------------------------------------------- ghosts

  const ghost = (at: P2, rotZ: number): Link => b.link(B, [at[0], at[1], GZ], [0, 0, rotZ]);
  for (const s of [1, -1]) {
    armGhost(b, ghost([s * SHOULDER[0], SHOULDER[1]], 0), s, L_FAINT);
    armGhost(b, ghost([s * SHOULDER[0], SHOULDER[1]], s * ARM_LIFT), s, L_MINT);
    legGhost(b, ghost([s * HIP[0], HIP[1]], 0), L_FAINT);
    legGhost(b, ghost([s * HIP[0], HIP[1]], s * LEG_SPREAD), L_MINT);
  }

  // -------------------------------------------------------------- the body

  const egg = (l: Link, at: V3, rx: number, ry: number, rz: number) => {
    const g = new THREE.SphereGeometry(1, 26, 18);
    g.scale(rx, ry, rz);
    b.add(l, g, { at, edges: false }, "y", 80);
  };
  // Trunk: one continuous classical profile from pelvis to collar, turned
  // from stacked elliptical sections, then marked as an armature.
  const PROFILE: Array<[number, number]> = [
    [0.86, 0.098],
    [0.9, 0.122],
    [0.95, 0.126],
    [1.0, 0.112],
    [1.06, 0.094],
    [1.12, 0.088],
    [1.18, 0.094],
    [1.25, 0.112],
    [1.32, 0.132],
    [1.39, 0.146],
    [1.44, 0.142],
    [1.475, 0.1],
  ];
  const DEPTH = 0.56;
  for (let i = 0; i < PROFILE.length - 1; i++) member(b, B, [0, PROFILE[i]![0]], [0, PROFILE[i + 1]![0]], PROFILE[i]![1], PROFILE[i + 1]![1], DEPTH);
  /** Half-width of the trunk at height y. */
  const width = (y: number): number => {
    for (let i = 0; i < PROFILE.length - 1; i++) {
      const [y0, w0] = PROFILE[i]!;
      const [y1, w1] = PROFILE[i + 1]!;
      if (y >= y0 && y <= y1) return w0 + ((w1 - w0) * (y - y0)) / (y1 - y0);
    }
    return 0.1;
  };
  const front = (y: number) => width(y) * DEPTH + 0.003;
  /** A hairline round the front of the trunk at height y, dipping at the middle like a rib. */
  const girdle = (y: number, dip: number, col = L_INK, wt = 0.36) => {
    const pts: V3[] = [];
    for (let i = 0; i <= 22; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 22;
      const yy = y + dip * (1 - cos(a));
      const w = width(yy);
      pts.push([w * sin(a), yy, w * DEPTH * cos(a) + 0.003]);
    }
    b.line(B, pts, { w: wt, col });
  };
  // Two seams only: where the chest meets the waist, and the waist the hips.
  girdle(1.2, 0, L_INK, 0.4);
  girdle(1.0, 0, L_INK, 0.4);
  // Round off beneath the pelvis.
  egg(B, [0, 0.872, 0], 0.099, 0.04, 0.099 * DEPTH);
  // Breastbone and its small rosette.
  const sternum: V3[] = [];
  for (let i = 0; i <= 12; i++) {
    const y = 1.2 + (i * 0.25) / 12;
    sternum.push([0, y, front(y)]);
  }
  b.line(B, sternum, { w: 0.36 });
  for (const d of [0, Math.PI / 8]) b.circle(B, 0.02, { at: [0, 1.385, front(1.385)], axis: "z", rot: [0, 0, d], scallop: [8, 0.16], w: 0.36, seg: 96 });
  // Collar bones, shoulder and hip joints, a long neck.
  for (const s of [1, -1]) {
    member(b, B, [s * 0.012, 1.462], [s * SHOULDER[0], SHOULDER[1]], 0.013, 0.016);
    b.line(B, [[s * 0.022, 1.575, 0.01], [s * 0.19, SHOULDER[1] + 0.016, 0.01]], { w: 0.36, col: L_FAINT });
    joint(b, B, [s * SHOULDER[0], SHOULDER[1]], 0.034);
    joint(b, B, [s * HIP[0], HIP[1]], 0.04, false);
  }
  member(b, B, [0, 1.46], [0, 1.6], 0.024, 0.019);
  for (let i = 0; i < 3; i++) b.circle(B, 0.0225 - i * 0.001, { at: [0, 1.5 + i * 0.03, 0], w: 0.36, seg: 16 });
  // Head: an egg, with a meridian and one level line. No features.
  const Hd = b.link(B, [0, 1.6, 0]);
  const HEAD: [number, number, number] = [0.076, 0.108, 0.088];
  egg(Hd, [0, HEAD[1], 0], HEAD[0], HEAD[1], HEAD[2]);
  const mer: V3[] = [];
  const lev: V3[] = [];
  for (let i = 0; i <= 24; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 24;
    mer.push([0, HEAD[1] + HEAD[1] * sin(a), HEAD[2] * cos(a) + 0.002]);
    lev.push([HEAD[0] * 0.99 * sin(a), HEAD[1] + 0.012, HEAD[2] * 0.99 * cos(a) + 0.002]);
  }
  b.line(Hd, mer, { w: 0.34, col: L_FAINT });
  b.line(Hd, lev, { w: 0.38 });

  // Limbs.
  const arms: Link[] = [];
  const legs: Link[] = [];
  for (const s of [1, -1]) {
    const A = b.link(B, [s * SHOULDER[0], SHOULDER[1], 0]);
    arm(b, A, s);
    arms.push(A);
    const Lg = b.link(B, [s * HIP[0], HIP[1], 0]);
    leg(b, Lg);
    legs.push(Lg);
  }

  const m = b.build(shared);
  m.animate = (t) => {
    // One slow breath from the first pose to the second and back, resting
    // a while at each end.
    const c = 0.5 - 0.5 * cos(t * 0.33);
    const p = c * c * (3 - 2 * c);
    for (let i = 0; i < 2; i++) {
      const s = i === 0 ? 1 : -1;
      arms[i]!.rotation.z = s * ARM_LIFT * p;
      legs[i]!.rotation.z = s * LEG_SPREAD * p;
    }
    C1.rotation.z = t * 0.012;
    C2.rotation.z = -t * 0.009;
    Hd.rotation.z = 0.012 * sin(t * 0.33);
  };
  return m;
}
