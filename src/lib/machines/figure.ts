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
 *
 * It is also a metamorphosis. At m = 0 the same parts and the same lines are
 * a graphics card seen face-on: the limbs are its heat pipes, the trunk its
 * spreader, the two families of the circle are two of its fans, the square
 * is its board, the scale bar its edge connector, and the construction lines
 * and pose ghosts are its fin stack and shroud. Nothing is cross-faded:
 * every part travels from one drawing to the other.
 */
import * as THREE from "three";
import { Builder, L_ALARM, L_FAINT, L_HAIR, L_INK, L_MINT, L_TEAL, TEAL, type Drawable, type Link, type Shared, type V3 } from "./engrave";
import { flow, morph, trace, type MorphPair } from "./trace";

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


// ------------------------------------------------- ghosts, as plain paths

const xf = (at: P2, rot: number, z: number) => (q: P2): V3 => [at[0] + q[0] * cos(rot) - q[1] * sin(rot), at[1] + q[0] * sin(rot) + q[1] * cos(rot), z];

function contour2(p0: P2, p1: P2, r0: number, r1: number): P2[][] {
  const dx = p1[0] - p0[0];
  const dy = p1[1] - p0[1];
  const len = Math.hypot(dx, dy);
  const nx = -dy / len;
  const ny = dx / len;
  return [1, -1].map((s) => [[p0[0] + s * nx * r0, p0[1] + s * ny * r0], [p1[0] + s * nx * r1, p1[1] + s * ny * r1]] as P2[]);
}

const ring2 = (c: P2, r: number, n: number): P2[] => Array.from({ length: n + 1 }, (_, i) => [c[0] + r * cos((i / n) * TAU), c[1] + r * sin((i / n) * TAU)] as P2);

function armGhost(s: number): P2[][] {
  return [
    ...contour2([0, 0], [s * 0.1, 0], 0.027, 0.032),
    ...contour2([s * 0.1, 0], [s * ARM.elbow, 0], 0.032, 0.022),
    ...contour2([s * ARM.elbow, 0], [s * (ARM.elbow + 0.08), 0], 0.021, 0.026),
    ...contour2([s * (ARM.elbow + 0.08), 0], [s * ARM.wrist, 0], 0.026, 0.015),
    ...contour2([s * (ARM.wrist + 0.012), 0], [s * ARM.tip, 0], 0.018, 0.008),
    ring2([s * ARM.elbow, 0], 0.012, 14),
    ring2([s * ARM.wrist, 0], 0.009, 12),
  ];
}

function legGhost(): P2[][] {
  return [
    ...contour2([0, 0], [0, -0.13], 0.04, 0.05),
    ...contour2([0, -0.13], [0, -LEG.knee], 0.05, 0.03),
    ...contour2([0, -LEG.knee], [0, -LEG.knee - 0.12], 0.029, 0.037),
    ...contour2([0, -LEG.knee - 0.12], [0, -LEG.ankle], 0.037, 0.018),
    ring2([0, -LEG.knee], 0.014, 14),
    ring2([0, -LEG.ankle], 0.01, 12),
    [[-0.031, -LEG.ankle - 0.014], [-0.031, -LEG.sole], [0.031, -LEG.sole], [0.031, -LEG.ankle - 0.014]],
  ];
}

/** Builds a leg on `l` and returns the knee link carrying shin and foot. */
function leg(b: Builder, l: Link): Link {
  member(b, l, [0, 0], [0, -0.13], 0.04, 0.05);
  member(b, l, [0, -0.13], [0, -LEG.knee], 0.05, 0.03);
  const K = b.link(l, [0, -LEG.knee, 0]);
  const shin = LEG.ankle - LEG.knee;
  member(b, K, [0, 0], [0, -0.12], 0.029, 0.037);
  member(b, K, [0, -0.12], [0, -shin], 0.037, 0.018);
  joint(b, K, [0, 0], 0.035);
  joint(b, K, [0, -shin], 0.022);
  b.taper(K, 0.062, 0.2, 0.04, 0.11, 0.044, { at: [0, -(LEG.sole - LEG.knee) + 0.022, 0.05], w: 0.45 });
  return K;
}

/** n phase-stepped copies of one scalloped circle: a braided guilloché ring. */
function braid(b: Builder, l: Link, r: number, k: number, amp: number, strands: number, col: number, w: number): void {
  for (let j = 0; j < strands; j++) b.circle(l, r, { axis: "z", rot: [0, 0, (j * TAU) / k / strands], scallop: [k, amp], w, col, seg: k * 10 });
}

export type VitruvianAct = "rest" | "uses" | "breaks" | "borrows" | "pays";

/** The narrative, in seconds from the start of the loop. */
export const VITRUVIAN_LOOP_S = 40;
export const VITRUVIAN_ACTS: ReadonlyArray<{ act: VitruvianAct; start: number; end: number }> = [
  { act: "rest", start: 0, end: 1.5 },
  { act: "uses", start: 1.5, end: 9.5 },
  { act: "pays", start: 9.5, end: 12 },
  { act: "breaks", start: 12, end: 20 },
  { act: "pays", start: 20, end: 22.5 },
  { act: "borrows", start: 22.5, end: 30.5 },
  { act: "pays", start: 30.5, end: 38.5 },
  { act: "rest", start: 38.5, end: 40 },
];

const seg = (t: number, a: number, b: number) => Math.max(0, Math.min(1, (t - a) / (b - a)));
const ease = (x: number) => x * x * (3 - 2 * x);
/** 0 outside [a, b], rising over `inS` after a and falling over `outS` before b. */
const env = (t: number, a: number, b: number, inS = 0.9, outS = 0.9) => ease(seg(t, a, a + inS)) * (1 - ease(seg(t, b - outS, b)));

/** Where settlements go: from the chest to a tally on the square's edge. */
const CHEST: V3 = [0, 1.385, 0.09];
const TALLY: V3 = [H / 2, 1.125, 0.02];


// --------------------------------------------------------- the card (m = 0)

/** Centre and size of the board the figure folds down into. */
const PCY = 1.0;
const PW = 2.3;
const PH = 0.9;
/** Fan centres along the card. */
const FANS = [-0.74, 0, 0.74];
const FAN_SCALE = 0.3;
/** Height of the trunk's pivot. */
const TRY = 1.17;

type Kind = "square" | "scale" | "ring" | "frame" | "ghost";
interface Pen {
  kind: Kind;
  pts: V3[];
  col: number;
  w: number;
}

const along = (a: V3, c: V3, n: number): V3[] => Array.from({ length: n }, (_, i) => [a[0] + ((c[0] - a[0]) * i) / (n - 1), a[1] + ((c[1] - a[1]) * i) / (n - 1), a[2] + ((c[2] - a[2]) * i) / (n - 1)] as V3);
const mix = (a: number, c: number, e: number) => a + (c - a) * e;

export function vitruvian(shared: Shared): Drawable[] {
  const b = new Builder();
  const B = b.base;

  // Everything drawn rather than modelled is collected here, then handed to
  // the morph: each line has a place on the card and a place on the sheet.
  const pens: Pen[] = [];
  const pen = (kind: Kind, pts: V3[], col = L_INK, w = 0.7, closed = false) => pens.push({ kind, pts: closed ? [...pts, pts[0]!] : pts, col, w });
  const arc = (c: V3, r: number, a0: number, a1: number, n: number): V3[] => Array.from({ length: n + 1 }, (_, i) => [c[0] + r * cos(a0 + ((a1 - a0) * i) / n), c[1] + r * sin(a0 + ((a1 - a0) * i) / n), c[2]] as V3);

  // ---------------------------------------------------------- construction

  // The square: a double rule, divided in eighths (heads) on every side.
  const h2 = H / 2;
  pen("square", [[-h2, 0, CZ], [h2, 0, CZ], [h2, H, CZ], [-h2, H, CZ]], L_INK, 0.7, true);
  const o = 0.016;
  pen("square", [[-h2 - o, -o, CZ], [h2 + o, -o, CZ], [h2 + o, H + o, CZ], [-h2 - o, H + o, CZ]], L_FAINT, 0.4, true);
  for (let i = 0; i <= 8; i++) {
    const t = (i * H) / 8;
    const len = i % 4 === 0 ? 0.06 : i % 2 === 0 ? 0.045 : 0.028;
    for (const s of [1, -1]) {
      pen("square", [[s * h2, t, CZ], [s * (h2 - len), t, CZ]], L_INK, 0.45);
      pen("square", [[-h2 + t, s > 0 ? H : 0, CZ], [-h2 + t, s > 0 ? H - len : len, CZ]], L_INK, 0.45);
    }
  }
  // Axes and the levels Leonardo marked: knee, groin, breast, chin.
  pen("frame", [[0, -0.3, CZ], [0, NAVEL + R + 0.14, CZ]], L_HAIR, 0.4);
  pen("frame", [[-h2 - 0.1, h2, CZ], [h2 + 0.1, h2, CZ]], L_HAIR, 0.4);
  pen("frame", [[-R - 0.14, NAVEL, CZ], [R + 0.14, NAVEL, CZ]], L_HAIR, 0.4);
  for (const [y, half] of [[H / 4, 0.3], [(3 * H) / 4, 0.36], [(7 * H) / 8, 0.2]] as P2[]) {
    pen("frame", [[-half, y, CZ], [half, y, CZ]], L_HAIR, 0.4);
    for (const s of [1, -1]) pen("frame", [[s * half, y - 0.014, CZ], [s * half, y + 0.014, CZ]], L_FAINT, 0.4);
  }
  // The circle's bounds, and radii to where hands and feet meet it.
  const GR = R + 0.135;
  const centre: V3 = [0, NAVEL, CZ];
  pen("ring", arc(centre, R + 0.044, 0, TAU, 200), L_FAINT, 0.45);
  pen("ring", arc(centre, R - 0.044, 0, TAU, 200), L_FAINT, 0.45);
  // Gauge track: a hair ring outside the circle, zero at the top.
  pen("ring", arc(centre, GR, 0, TAU, 220), L_HAIR, 0.35);
  pen("frame", [[0, NAVEL + GR - 0.03, CZ], [0, NAVEL + GR + 0.03, CZ]], L_FAINT, 0.5);
  for (const s of [1, -1]) {
    const hx = s * (SHOULDER[0] + ARM.tip * cos(ARM_LIFT));
    const hy = SHOULDER[1] + ARM.tip * sin(ARM_LIFT);
    const fx = s * (HIP[0] + LEG.sole * sin(LEG_SPREAD));
    const fy = HIP[1] - LEG.sole * cos(LEG_SPREAD);
    pen("frame", [[0, NAVEL, CZ], [hx, hy, CZ]], L_HAIR, 0.35);
    pen("frame", [[0, NAVEL, CZ], [fx, fy, CZ]], L_HAIR, 0.35);
    // Proportion arcs: the sweep of each limb between the two poses.
    const sh: V3 = [s * SHOULDER[0], SHOULDER[1], CZ];
    const [a0, a1] = s > 0 ? [0, ARM_LIFT] : [Math.PI - ARM_LIFT, Math.PI];
    pen("frame", arc(sh, 0.3, a0, a1, 16), L_FAINT, 0.4);
    pen("frame", arc(sh, 0.56, a0, a1, 20), L_HAIR, 0.35);
    const hp: V3 = [s * HIP[0], HIP[1], CZ];
    const d0 = -Math.PI / 2;
    const [l0, l1] = s > 0 ? [d0, d0 + LEG_SPREAD] : [d0 - LEG_SPREAD, d0];
    pen("frame", arc(hp, 0.34, l0, l1, 16), L_FAINT, 0.4);
    pen("frame", arc(hp, 0.66, l0, l1, 20), L_HAIR, 0.35);
  }
  // The tally on the square's edge: five places, struck one by one.
  for (let i = 0; i < 5; i++) pen("frame", [[TALLY[0] + 0.035 + i * 0.022, TALLY[1] - 0.03, CZ], [TALLY[0] + 0.035 + i * 0.022, TALLY[1] + 0.03, CZ]], L_HAIR, 0.4);
  // The scale beneath: the height in eight heads, one head in four palms.
  const sy = -0.17;
  pen("scale", [[-h2, sy, CZ], [h2, sy, CZ]], L_INK, 0.6);
  pen("scale", [[-h2, sy - 0.022, CZ], [h2, sy - 0.022, CZ]], L_FAINT, 0.4);
  for (let i = 0; i <= 8; i++) {
    const x = -h2 + (i * H) / 8;
    pen("scale", [[x, sy - 0.022, CZ], [x, sy + (i % 4 === 0 ? 0.05 : 0.032), CZ]], L_INK, 0.5);
    if (i < 8 && i % 2 === 0) for (let k = 1; k < 8; k++) pen("scale", [[x + (k * H) / 64, sy - 0.022, CZ], [x + (k * H) / 64, sy, CZ]], L_FAINT, 0.35);
  }
  for (let k = 1; k < 4; k++) pen("scale", [[-h2 + (k * H) / 32, sy, CZ], [-h2 + (k * H) / 32, sy + 0.02, CZ]], L_INK, 0.4);
  // The two poses, as hairline ghosts a little behind the figure.
  for (const s of [1, -1]) {
    const sh: P2 = [s * SHOULDER[0], SHOULDER[1]];
    const hp: P2 = [s * HIP[0], HIP[1]];
    for (const q of armGhost(s)) pen("ghost", q.map(xf(sh, 0, GZ)), L_FAINT, 0.42);
    for (const q of armGhost(s)) pen("ghost", q.map(xf(sh, s * ARM_LIFT, GZ)), L_MINT, 0.42);
    for (const q of legGhost()) pen("ghost", q.map(xf(hp, 0, GZ)), L_FAINT, 0.42);
    for (const q of legGhost()) pen("ghost", q.map(xf(hp, s * LEG_SPREAD, GZ)), L_MINT, 0.42);
  }

  // The circle: two families of braided guilloché, turning against each
  // other. On the card each family is a fan.
  const C1 = b.link(B, [0, NAVEL, CZ]);
  const C2 = b.link(B, [0, NAVEL, CZ]);
  braid(b, C1, R, 60, 0.016, 3, L_INK, 0.5);
  braid(b, C2, R, 48, 0.024, 3, L_FAINT, 0.5);
  braid(b, C2, R + 0.085, 96, 0.006, 2, L_HAIR, 0.4);

  // -------------------------------------------------------------- the body

  // The trunk turns about its middle, so it hangs from a pivot.
  const Pv = b.link(B, [0, TRY, 0]);
  const T = b.link(Pv, [0, -TRY, 0]);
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
  for (let i = 0; i < PROFILE.length - 1; i++) member(b, T, [0, PROFILE[i]![0]], [0, PROFILE[i + 1]![0]], PROFILE[i]![1], PROFILE[i + 1]![1], DEPTH);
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
  /** A hairline round the front of the trunk at height y. */
  const girdle = (y: number) => {
    const pts: V3[] = [];
    const w = width(y);
    for (let i = 0; i <= 22; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 22;
      pts.push([w * sin(a), y, w * DEPTH * cos(a) + 0.003]);
    }
    b.line(T, pts, { w: 0.4 });
  };
  // Two seams only: where the chest meets the waist, and the waist the hips.
  girdle(1.2);
  girdle(1.0);
  // Round off beneath the pelvis.
  egg(T, [0, 0.872, 0], 0.099, 0.04, 0.099 * DEPTH);
  // Breastbone and its small rosette.
  const sternum: V3[] = [];
  for (let i = 0; i <= 12; i++) {
    const y = 1.2 + (i * 0.25) / 12;
    sternum.push([0, y, front(y)]);
  }
  b.line(T, sternum, { w: 0.36 });
  for (const d of [0, Math.PI / 8]) b.circle(T, 0.02, { at: [0, 1.385, front(1.385)], axis: "z", rot: [0, 0, d], scallop: [8, 0.16], w: 0.36, seg: 96 });
  // Groin mark (centre of the square) and navel mark (centre of the circle).
  b.line(T, [[-0.03, h2, 0.076], [0.03, h2, 0.076]], { w: 0.5 });
  b.line(T, [[0, h2 - 0.03, 0.076], [0, h2 + 0.03, 0.076]], { w: 0.5 });
  b.circle(T, 0.014, { at: [0, NAVEL, 0.062], axis: "z", w: 0.9, col: L_TEAL, seg: 16 });
  b.circle(T, 0.036, { at: [0, NAVEL, 0.062], axis: "z", w: 0.4, col: L_FAINT, seg: 24 });
  for (const a of [0, 1, 2, 3]) {
    const q = (a * Math.PI) / 2;
    b.line(T, [[cos(q) * 0.022, NAVEL + sin(q) * 0.022, 0.062], [cos(q) * 0.05, NAVEL + sin(q) * 0.05, 0.062]], { w: 0.6, col: L_TEAL });
  }
  // Collar bones, shoulder and hip joints, a long neck.
  for (const s of [1, -1]) {
    member(b, T, [s * 0.012, 1.462], [s * SHOULDER[0], SHOULDER[1]], 0.013, 0.016);
    b.line(T, [[s * 0.022, 1.575, 0.01], [s * 0.19, SHOULDER[1] + 0.016, 0.01]], { w: 0.36, col: L_FAINT });
    joint(b, T, [s * SHOULDER[0], SHOULDER[1]], 0.034);
    joint(b, T, [s * HIP[0], HIP[1]], 0.04, false);
  }
  member(b, T, [0, 1.46], [0, 1.6], 0.024, 0.019);
  for (let i = 0; i < 3; i++) b.circle(T, 0.0225 - i * 0.001, { at: [0, 1.5 + i * 0.03, 0], w: 0.36, seg: 16 });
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
  const knees: Link[] = [];
  for (const s of [1, -1]) {
    const A = b.link(B, [s * SHOULDER[0], SHOULDER[1], 0]);
    arm(b, A, s);
    arms.push(A);
    const Lg = b.link(B, [s * HIP[0], HIP[1], 0]);
    knees.push(leg(b, Lg));
    legs.push(Lg);
  }

  // ------------------------------------------------- the narrative's props

  // Seals: coin-sized rosettes that carry a payment.
  const seals: Link[] = [];
  for (let i = 0; i < 3; i++) {
    const S = b.link(B, CHEST);
    for (const d of [0, Math.PI / 6]) b.circle(S, 0.028, { axis: "z", rot: [0, 0, d], scallop: [6, 0.2], w: 0.7, col: L_TEAL, seg: 72 });
    b.circle(S, 0.011, { axis: "z", w: 0.7, col: L_TEAL, seg: 14 });
    S.scale.setScalar(0);
    seals.push(S);
  }
  // The fault ring: an outline in the alarm tone round one knee.
  const Fault = b.link(knees[0]!, [0, 0, 0.002]);
  b.circle(Fault, 0.052, { axis: "z", w: 1.0, col: L_ALARM, seg: 30 });
  b.circle(Fault, 0.066, { axis: "z", w: 0.4, col: L_ALARM, seg: 34, arc: [0.4, 2.2] });
  Fault.scale.setScalar(0);

  // ------------------------------------------- parts only the card carries

  // Fan blades and hubs: they fold into the hub as the card opens up.
  const blades: Link[] = [];
  for (const x of FANS) {
    const F = b.link(B, [x, PCY, 0.13]);
    for (let j = 0; j < 9; j++) {
      const a = (j / 9) * TAU;
      const pts: V3[] = [];
      for (let i = 0; i <= 8; i++) {
        const u = i / 8;
        const r = 0.07 + u * 0.21;
        pts.push([r * cos(a + u * 0.9), r * sin(a + u * 0.9), 0]);
      }
      b.line(F, pts, { w: 0.6 });
      b.line(F, pts.map((q, i) => [q[0] * (1 - 0.1 * (i / 8)), q[1] * (1 - 0.1 * (i / 8)), 0] as V3).map((q) => [q[0] * cos(0.32) - q[1] * sin(0.32), q[0] * sin(0.32) + q[1] * cos(0.32), 0] as V3), { w: 0.4, col: L_FAINT });
    }
    b.circle(F, 0.07, { axis: "z", w: 0.6, seg: 28 });
    b.cyl(F, 0.045, 0.012, { axis: "z", seg: 18, accent: TEAL, edges: false });
    for (const d of [0, Math.PI / 9]) b.circle(F, 0.034, { at: [0, 0, 0.008], axis: "z", rot: [0, 0, d], scallop: [9, 0.1], w: 0.4, seg: 108 });
    blades.push(F);
  }

  const m = b.build(shared);

  // ------------------------------------------------- the metamorphosis

  const toBoard = (q: V3): V3 => [(q[0] * PW) / H, PCY + ((q[1] - h2) * PH) / H, 0];
  const toConnector = (q: V3): V3 => [-0.32 + q[0] * 0.56, PCY - PH / 2 - 0.045 + (q[1] - sy) * 1.1, 0];
  const toFan = (q: V3): V3 => [q[0] * FAN_SCALE, PCY + (q[1] - NAVEL) * FAN_SCALE, 0.13];
  // The shroud, bracket and power socket: straight members for the frame
  // lines to come from.
  const top = PCY + PH / 2;
  const bot = PCY - PH / 2;
  const shroud: Array<[V3, V3]> = [];
  for (const y of [top - 0.05, top - 0.085, bot + 0.05, bot + 0.085]) shroud.push([[-PW / 2 + 0.05, y, 0.1], [PW / 2 - 0.05, y, 0.1]]);
  for (const x of [-0.37, 0.37]) for (const dx of [-0.02, 0.02]) shroud.push([[x + dx, bot + 0.085, 0.1], [x + dx, top - 0.085, 0.1]]);
  for (const x of [-0.37, 0.37])
    for (const sx of [1, -1]) for (const sy2 of [1, -1]) shroud.push([[x + sx * 0.02, PCY + sy2 * 0.2, 0.1], [x + sx * 0.14, PCY + sy2 * (PH / 2 - 0.085), 0.1]]);
  // Bracket at the left end, with its ports.
  const bx = -PW / 2 - 0.06;
  shroud.push([[bx, bot - 0.06, 0], [bx, top + 0.06, 0]], [[bx + 0.03, bot - 0.06, 0], [bx + 0.03, top + 0.06, 0]]);
  for (let i = 0; i < 4; i++) {
    const y = bot + 0.1 + i * 0.19;
    shroud.push([[bx - 0.035, y, 0], [bx - 0.035, y + 0.12, 0]], [[bx - 0.035, y + 0.12, 0], [bx, y + 0.12, 0]], [[bx - 0.035, y, 0], [bx, y, 0]]);
  }
  // Power socket on the top edge.
  for (let i = 0; i < 7; i++) shroud.push([[0.62 + i * 0.03, top, 0], [0.62 + i * 0.03, top + 0.05, 0]]);
  shroud.push([[0.6, top + 0.05, 0], [0.82, top + 0.05, 0]]);

  const ghosts = pens.filter((q) => q.kind === "ghost");
  const centroidX = (q: Pen) => q.pts.reduce((a, c) => a + c[0], 0) / q.pts.length;
  const fins = [...ghosts].sort((a, c) => centroidX(a) - centroidX(c));
  const finX = new Map<Pen, number>();
  fins.forEach((q, i) => finX.set(q, -PW / 2 + 0.07 + (i * (PW - 0.14)) / (fins.length - 1)));
  let frameIx = 0;
  const pairs: MorphPair[] = pens.map((q) => {
    const n = q.pts.length;
    const cx = centroidX(q);
    const cy = q.pts.reduce((a, c) => a + c[1], 0) / n;
    const delay = Math.min(1, Math.hypot(cx, cy - NAVEL) / 1.25);
    let src: V3[];
    let srcStrength = 0.6;
    if (q.kind === "square") {
      src = q.pts.map(toBoard);
      srcStrength = q.col === L_INK ? 1 : 0.5;
    } else if (q.kind === "scale") {
      src = q.pts.map(toConnector);
      srcStrength = q.col === L_INK ? 0.9 : 0.45;
    } else if (q.kind === "ring") {
      src = q.pts.map(toFan);
      srcStrength = 0.75;
    } else if (q.kind === "ghost") {
      const x = finX.get(q)!;
      src = along([x, bot + 0.1, -0.04], [x, top - 0.1, -0.04], n);
      srcStrength = 0.34;
    } else {
      const [a, c] = shroud[frameIx++ % shroud.length]!;
      src = along(a, c, n);
      srcStrength = 0.7;
    }
    // The board, the connector and the fan rings grow straight into the
    // square, the scale and the circle; fins and shroud members swing across.
    const swing = q.kind === "ghost" ? 0.14 : q.kind === "frame" ? 0.1 : 0;
    return { src, dst: q.pts, col: q.col, w: q.w, delay, srcStrength, swing };
  });
  // Shroud members with no line to become fold away into the navel mark.
  for (let i = frameIx; i < shroud.length; i++) {
    const [a, c] = shroud[i]!;
    pairs.push({ src: [a, c], dst: [[0, NAVEL, CZ], [0, NAVEL, CZ]], col: L_HAIR, w: 0.4, delay: 0.1, srcStrength: 0.7 });
  }
  const lines = morph(shared, pairs);

  // Lines drawn in time.
  const gauge = trace(shared, [
    { pts: Array.from({ length: 181 }, (_, i) => [GR * sin((i / 180) * TAU), NAVEL + GR * cos((i / 180) * TAU), CZ] as V3), col: L_TEAL, w: 1.0 },
  ]);
  const payLine = trace(shared, [{ pts: [CHEST, TALLY], col: L_FAINT, w: 0.5 }]);
  payLine.to.value = 1;
  const tally = trace(
    shared,
    Array.from({ length: 5 }, (_, i) => ({ pts: [[TALLY[0] + 0.035 + i * 0.022, TALLY[1] - 0.03, 0.02], [TALLY[0] + 0.035 + i * 0.022, TALLY[1] + 0.03, 0.02]] as V3[], col: L_TEAL, w: 1.0 })),
    true,
  );
  // The fault: a hairline fracture below the knee and a callout to it.
  const kx = HIP[0];
  const ky = HIP[1] - LEG.knee;
  const fracture = trace(
    shared,
    [
      { pts: [[kx - 0.05, ky - 0.075, 0.06], [kx - 0.02, ky - 0.06, 0.06], [kx - 0.008, ky - 0.085, 0.06], [kx + 0.02, ky - 0.068, 0.06], [kx + 0.05, ky - 0.092, 0.06]], col: L_ALARM, w: 0.8 },
      { pts: [[kx + 0.075, ky - 0.02, 0.06], [kx + 0.3, ky - 0.2, 0.06], [kx + 0.44, ky - 0.2, 0.06]], col: L_ALARM, w: 0.5 },
      { pts: Array.from({ length: 17 }, (_, i) => [kx + 0.465 + 0.025 * cos((i / 16) * TAU + Math.PI), ky - 0.2 + 0.025 * sin((i / 16) * TAU + Math.PI), 0.06] as V3), col: L_ALARM, w: 0.6 },
    ],
    true,
  );
  // The term: a bracket beneath the scale that is drawn, then worked off.
  const ty = sy - 0.1;
  const term = trace(shared, [
    { pts: [[-h2, ty + 0.03, 0.02], [-h2, ty, 0.02], [h2, ty, 0.02], [h2, ty + 0.03, 0.02]], col: L_TEAL, w: 1.0 },
  ]);
  // USES: a current through the hands and chest, loose in, in step out.
  const current = flow(shared, { mode: "through", a: [-R - 0.1, SHOULDER[1], 0.1], b: [R + 0.1, SHOULDER[1], 0.1], lines: 16, spread: 0.11, waist: [-0.86, 0, 0.86] }, 150);
  // BORROWS: capital in from the circle, converging on the chest.
  const capital = flow(shared, { mode: "into", a: [0, 0, 0], b: CHEST, lines: 14, spread: 0.2, centre: [0, NAVEL, 0.1], radius: R - 0.02, angle: 0.98 });

  /** One seal's trip: u 0..1 from the chest to the tally. */
  const send = (S: Link, u: number, show: number) => {
    if (u <= 0 || u >= 1 || show < 0.02) {
      S.scale.setScalar(0);
      return;
    }
    const e = ease(u);
    S.position.set(CHEST[0] + (TALLY[0] - CHEST[0]) * e, CHEST[1] + (TALLY[1] - CHEST[1]) * e, 0.1);
    S.scale.setScalar((0.4 + 0.9 * sin(u * Math.PI)) * show);
    S.rotation.z = u * 4;
  };

  /** Place a link between its place on the card and its place in the figure. */
  const place = (l: Link, e: number, from: V3, to: V3, rot0: number, scale0: number, bulge = 0.1) => {
    const dx = to[0] - from[0];
    const dy = to[1] - from[1];
    const k = bulge * sin(e * Math.PI);
    l.position.set(mix(from[0], to[0], e) - dy * k, mix(from[1], to[1], e) + dx * k, mix(from[2], to[2], e));
    l.rotation.z = rot0 * (1 - e);
    l.scale.setScalar(mix(scale0, 1, e));
  };
  const part = (mm: number, a: number, c: number) => ease(seg(mm, a, c));

  // The story's own clock. It runs only while the figure is fully formed.
  let clock = 0;
  let last = -1;
  let shown = 0; // how much of the story's marks are showing, 0..1
  let spin = 0;
  let formed = false;

  m.animate = (time, mIn) => {
    const dt = last < 0 ? 0 : Math.max(0, Math.min(0.1, time - last));
    last = time;
    const mm = Math.max(0, Math.min(1, mIn));
    formed = mm >= 0.999;
    shown += ((formed ? 1 : 0) - shown) * Math.min(1, dt * 7);
    if (formed) clock += dt;
    else if (shown < 0.02) clock = 0;
    const t = clock % VITRUVIAN_LOOP_S;

    // ---- the metamorphosis: centre first, extremities last
    lines.m.value = mm;
    const eRing = part(mm, 0.1, 0.95);
    spin += dt * mix(0.9, 0, part(mm, 0, 0.5));
    place(C1, eRing, [FANS[0]!, PCY, 0.13], [0, NAVEL, CZ], 0, FAN_SCALE, 0.16);
    place(C2, eRing, [FANS[2]!, PCY, 0.13], [0, NAVEL, CZ], 0, FAN_SCALE, -0.16);
    C1.rotation.z = time * 0.012 + spin;
    C2.rotation.z = -time * 0.009 - spin;
    const fold = 1 - part(mm, 0, 0.32);
    blades.forEach((F, i) => {
      F.scale.setScalar(fold);
      F.rotation.z = (i % 2 ? -1 : 1) * (time * 0.6 + spin * 1.5);
    });
    place(Pv, part(mm, 0.06, 0.6), [0, PCY, 0], [0, TRY, 0], Math.PI / 2, 0.9, 0);
    place(Hd, part(mm, 0.22, 0.76), [0, PCY - HEAD[1] * 0.5, 0.15], [0, 1.6, 0], 0, 0.5, 0.36);
    const eArm = part(mm, 0.3, 0.9);
    const eLeg = part(mm, 0.38, 0.97);

    // ---- the story (all of it scaled by `shown`, so it leaves cleanly)
    const p = ease(seg(t, 24.5, 29.5)) * (1 - ease(seg(t, 35.8, 38.4))) * shown;
    const work = env(t, 1.5, 9.5) * shown;
    const fault = ease(seg(t, 13, 14.3)) * (1 - ease(seg(t, 17.0, 18.4))) * shown;
    for (let i = 0; i < 2; i++) {
      const s = i === 0 ? 1 : -1;
      place(arms[i]!, eArm, [s * 0.1, PCY + 0.2, 0.02], [s * SHOULDER[0], SHOULDER[1], 0], 0, 1, s * 0.1);
      place(legs[i]!, eLeg, [s * 0.1, PCY - 0.2, 0.02], [s * HIP[0], HIP[1], 0], (s * Math.PI) / 2, 1, -s * 0.1);
      // Working: the arms draw the current through, a slow pull and return.
      arms[i]!.rotation.z += s * (ARM_LIFT * p + work * 0.06 * sin(t * 1.5 + i * Math.PI));
      legs[i]!.rotation.z += s * LEG_SPREAD * p;
    }
    // Breaks: one knee lets go. The shin drops out of true and hangs there.
    legs[0]!.rotation.z += 0.045 * fault;
    knees[0]!.rotation.z = -0.27 * fault + 0.008 * fault * sin(t * 9);
    Fault.scale.setScalar(Math.min(1, fault * 3) * (1 + 0.08 * sin(t * 6)));
    fracture.to.value = seg(t, 13.6, 15.0);
    fracture.alpha.value = (1 - ease(seg(t, 17.2, 18.4))) * shown;
    Hd.rotation.z = (0.012 * sin(t * 0.33) - 0.05 * fault + 0.03 * work * sin(t * 0.75)) * shown;

    // Flows.
    current.gain.value = work;
    capital.gain.value = env(t, 22.8, 30.6, 1.2, 1.0) * shown;

    // Gauge: fills as something is consumed, empties as it is paid for.
    const repay = seg(t, 30.8, 37.4);
    gauge.to.value =
      t < 9.5
        ? seg(t, 2.2, 9.3)
        : t < 12
          ? 1 - ease(seg(t, 9.6, 11.8))
          : t < 20
            ? 0.5 * ease(seg(t, 13.2, 17.4))
            : t < 22.5
              ? 0.5 * (1 - ease(seg(t, 20.1, 22.3)))
              : t < 30.5
                ? ease(seg(t, 23.2, 29.6))
                : 1 - (Math.floor(repay * 6) + ease(seg((repay * 6) % 1, 0.55, 1))) / 6;
    gauge.alpha.value = shown;

    // Pays: seals travel from the chest to the tally.
    const paying = Math.max(env(t, 9.5, 12, 0.3, 0.4), env(t, 20, 22.5, 0.3, 0.4), env(t, 30.5, 38.5, 0.4, 0.8));
    payLine.alpha.value = paying * shown;
    for (let k = 0; k < seals.length; k++) {
      let u = 0;
      for (const start of [9.6 + k * 0.5, 20.1 + k * 0.5, 30.9 + k * 1.1, 30.9 + (k + 3) * 1.1]) {
        const v = seg(t, start, start + 1.35);
        if (v > 0 && v < 1) u = v;
      }
      send(seals[k]!, u, shown);
    }
    const struck = (t >= 11.2 ? 1 : 0) + (t >= 21.7 ? 1 : 0) + 3 * ease(seg(t, 32, 37.6));
    tally.to.value = struck / 5;
    tally.alpha.value = (1 - ease(seg(t, 38.6, 39.7))) * shown;

    // The term bar: drawn when capital arrives, worked off as it is repaid.
    term.to.value = t < 30.8 ? ease(seg(t, 25, 28.2)) : 1 - repay;
    term.alpha.value = shown;
  };

  // What the stage needs to know: which act, and a way to set the clock.
  const main = m as Drawable;
  main.act = () => {
    if (!formed) return { act: "rest", progress: 0 };
    const t = clock % VITRUVIAN_LOOP_S;
    const a = VITRUVIAN_ACTS.find((x) => t >= x.start && t < x.end) ?? VITRUVIAN_ACTS[0]!;
    return { act: a.act, progress: t / VITRUVIAN_LOOP_S };
  };
  main.seek = (seconds: number) => {
    clock = seconds;
    shown = 1;
  };
  return [m, lines, gauge, payLine, tally, fracture, term, current, capital];
}
