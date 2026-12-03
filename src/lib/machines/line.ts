/**
 * The line: the factory twin's example line as a working plate.
 *
 * Ten cells on a serpentine conveyor, each with the robot its cell really
 * has. Unlike the other scenes this one has no life of its own: it is told
 * the state of every cell (working, waiting, faulted) and the line's rate,
 * and shows exactly that. Pieces ride the belt at the line's rate; each
 * robot works the piece in front of it; a fault freezes its robot, and if
 * that robot is alone in its stage the pieces behind it back up while the
 * line ahead runs empty and parks.
 *
 * Layout mirrors the instrument's plan: stages 1–4 run left to right along
 * the far belt, the belt turns, and stages 5–8 come back along the near one.
 */
import { LINE, MODELS, type CellStatus, type RobotType } from "../twin";
import { Builder, DARK, L_ALARM, L_FAINT, L_HAIR, L_TEAL, LIGHT, TEAL, type Drawable, type Link, type Machine, type Shared, type V3 } from "./engrave";

const TAU = Math.PI * 2;
const sin = Math.sin;
const cos = Math.cos;
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const smooth = (x: number) => {
  const t = clamp(x, 0, 1);
  return t * t * (3 - 2 * t);
};
const mix = (a: number, b: number, e: number) => a + (b - a) * e;

// ----------------------------------------------------------------- layout

const COLX = [-4.5, -1.5, 1.5, 4.5];
const ROWZ = [-1.7, 1.7];
/** How far a cell's pad stands from the belt's centre line. */
const SIDE = 1.2;
const XL = 6.2;
const BELT_Y = 0.6;
const PAD = 1.5;
const LEN_A = 2 * XL;
const LEN_B = ROWZ[1]! - ROWZ[0]!;
const TOTAL = LEN_A * 2 + LEN_B;
/** Belt pitch: one piece per pitch at full flow. */
const PITCH = 1.5;
/** Pieces close up to this when they queue. */
const GAP = 0.36;
/** Belt speed at full rate, metres a second. Symbolic: a shift is replayed in under a minute. */
const SPEED = 0.6;

/** A point on the belt's centre line, s metres from its start. */
function onBelt(s: number): { x: number; z: number; dir: V3 } {
  if (s <= LEN_A) return { x: -XL + s, z: ROWZ[0]!, dir: [1, 0, 0] };
  if (s <= LEN_A + LEN_B) return { x: XL, z: ROWZ[0]! + (s - LEN_A), dir: [0, 0, 1] };
  return { x: XL - (s - LEN_A - LEN_B), z: ROWZ[1]!, dir: [-1, 0, 0] };
}

interface Place {
  id: string;
  index: number;
  type: RobotType;
  /** press, dispense: the two kinds of station. */
  model: string;
  stage: number;
  /** 0 or 1 within its stage. */
  slot: number;
  peers: number;
  /** Station position along the belt. */
  s: number;
  /** Pad centre. */
  x: number;
  z: number;
  /** Turn so the rig's +z faces the belt. */
  rotY: number;
  /** +1 if pieces pass left to right in the rig's own frame. */
  flow: number;
}

const PLACES: Place[] = (() => {
  const stages = [...new Set(LINE.map((c) => c.stage))];
  const out: Place[] = [];
  stages.forEach((stage, i) => {
    const far = i < 4;
    const x = far ? COLX[i]! : COLX[7 - i]!;
    const bz = far ? ROWZ[0]! : ROWZ[1]!;
    const s = far ? x + XL : LEN_A + LEN_B + (XL - x);
    const cells = LINE.filter((c) => c.stage === stage);
    cells.forEach((c, slot) => {
      // First cell on the outside of the loop, a second one on the inside.
      const outward = far ? -1 : 1;
      const side = slot === 0 ? outward : -outward;
      const beltAhead = -side; // sign of z from pad to belt
      const rotY = beltAhead > 0 ? 0 : Math.PI;
      out.push({
        id: c.id,
        index: LINE.indexOf(c),
        type: MODELS[c.model].type,
        model: c.model,
        stage,
        slot,
        peers: cells.length,
        s,
        x,
        z: bz + side * SIDE,
        rotY,
        flow: (far ? 1 : -1) * (rotY === 0 ? 1 : -1),
      });
    });
  });
  return out.sort((a, b) => a.index - b.index);
})();

// ------------------------------------------------------------------- rigs

interface Rig {
  m: Machine;
  /**
   * phase 0..1 through a cycle (0.5 = on the piece), act 0 = parked,
   * 1 = working, dx = where the piece is along the belt just now.
   */
  pose(phase: number, act: number, dx: number): void;
  sel: Link;
  alarm: Link;
}

/** How far down the tool is in the cycle: 0 away, 1 on the piece. */
const dip = (phase: number) => Math.pow(Math.max(0, sin(Math.PI * clamp(phase, 0, 1))), 2.2);

/** A stroke digit, 0–9, in a box 0.6 wide and 1 tall. */
const SEG: Record<string, Array<[number, number, number, number]>> = {
  a: [[0, 1, 0.6, 1]],
  b: [[0.6, 1, 0.6, 0.5]],
  c: [[0.6, 0.5, 0.6, 0]],
  d: [[0, 0, 0.6, 0]],
  e: [[0, 0.5, 0, 0]],
  f: [[0, 1, 0, 0.5]],
  g: [[0, 0.5, 0.6, 0.5]],
};
const DIGIT = ["abcdef", "bc", "abged", "abgcd", "fgbc", "afgcd", "afgedc", "abc", "abcdefg", "abfgcd"];

function pad(b: Builder, n: number, turned: boolean): { sel: Link; alarm: Link } {
  const B = b.base;
  const h = PAD / 2;
  b.line(B, [[-h, 0.002, -h], [h, 0.002, -h], [h, 0.002, h], [-h, 0.002, h]], { closed: true, w: 0.6, col: L_FAINT });
  b.line(B, [[-h + 0.08, 0.002, -h + 0.08], [h - 0.08, 0.002, -h + 0.08], [h - 0.08, 0.002, h - 0.08], [-h + 0.08, 0.002, h - 0.08]], { closed: true, w: 0.4, col: L_HAIR });
  // The cell number, engraved in the pad's near-left corner so it reads the
  // right way up from the viewer's side whichever way the rig faces.
  const r = turned ? -1 : 1;
  const label = String(n).padStart(2, "0");
  const sc = 0.22;
  [...label].forEach((ch, k) => {
    for (const seg of DIGIT[Number(ch)]!) {
      for (const [x0, y0, x1, y1] of SEG[seg]!) {
        const wx = -h + 0.16 + k * 0.2;
        const wz = h - 0.16;
        b.line(B, [[r * (wx + x0 * sc), 0.003, r * (wz - y0 * sc)], [r * (wx + x1 * sc), 0.003, r * (wz - y1 * sc)]], { w: 0.7 });
      }
    }
  });
  // Selection: four teal corner brackets.
  const sel = b.link(B, [0, 0.004, 0]);
  const k = h + 0.07;
  const t = 0.3;
  for (const sx of [1, -1]) for (const sz of [1, -1]) b.line(sel, [[sx * (k - t), 0, sz * k], [sx * k, 0, sz * k], [sx * k, 0, sz * (k - t)]], { w: 1.5, col: L_TEAL });
  sel.scale.setScalar(0);
  // Fault: a thin alarm outline and a callout tick.
  const alarm = b.link(B, [0, 0.005, 0]);
  const a = h + 0.14;
  b.line(alarm, [[-a, 0, -a], [a, 0, -a], [a, 0, a], [-a, 0, a]], { closed: true, w: 0.9, col: L_ALARM });
  b.line(alarm, [[r * a, 0, r * a], [r * (a + 0.22), 0.5, r * a], [r * (a + 0.5), 0.5, r * a]], { w: 0.7, col: L_ALARM });
  b.circle(alarm, 0.05, { at: [r * (a + 0.56), 0.5, r * a], axis: "z", w: 0.7, col: L_ALARM, seg: 14 });
  alarm.scale.setScalar(0);
  return { sel, alarm };
}

/** A two-link arm on a turret, solved for a hand position: the six-axis arm and the cobot. */
function armRig(shared: Shared, n: number, turned: boolean, slim: boolean): Rig {
  const b = new Builder();
  const B = b.base;
  const marks = pad(b, n, turned);
  const L1 = slim ? 0.56 : 0.62;
  const L2 = slim ? 0.54 : 0.58;
  const SH = slim ? 0.5 : 0.46;
  const r = slim ? 0.05 : 0.07;
  b.cyl(B, slim ? 0.16 : 0.24, 0.05, { at: [0, 0.025, 0], seg: 22 });
  b.bolts(B, slim ? 0.12 : 0.19, 6, 0.012, { at: [0, 0.055, 0] });
  b.cyl(B, slim ? 0.09 : 0.15, SH - 0.1, { at: [0, (SH - 0.1) / 2 + 0.05, 0], seg: 18, rTop: slim ? 0.085 : 0.12 });
  const J1 = b.link(B, [0, SH, 0]);
  b.cyl(J1, slim ? 0.085 : 0.12, 0.26, { axis: "x", seg: 16 });
  for (const s of [1, -1]) b.torus(J1, slim ? 0.086 : 0.122, 0.009, { at: [s * 0.125, 0, 0], axis: "x", accent: TEAL, seg: 20 });
  const J2 = b.link(J1, [0, 0, 0]);
  if (slim) b.cyl(J2, r, L1, { at: [0, 0, L1 / 2], axis: "z", seg: 12 });
  else for (const s of [1, -1]) b.box(J2, 0.03, 0.12, L1, { at: [s * 0.1, 0, L1 / 2] });
  if (!slim) b.cyl(J2, 0.04, L1 - 0.2, { at: [0, 0, L1 / 2], axis: "z", seg: 10 });
  const J3 = b.link(J2, [0, 0, L1]);
  b.cyl(J3, slim ? 0.075 : 0.085, slim ? 0.2 : 0.26, { axis: "x", seg: 16 });
  for (const s of [1, -1]) b.torus(J3, slim ? 0.076 : 0.087, 0.008, { at: [s * (slim ? 0.095 : 0.125), 0, 0], axis: "x", accent: TEAL, seg: 18 });
  b.cyl(J3, slim ? 0.045 : 0.055, L2, { at: [0, 0, L2 / 2], axis: "z", seg: 12, rTop: slim ? 0.04 : 0.045 });
  for (let i = 1; i < 4; i++) b.circle(J3, (slim ? 0.046 : 0.057) - i * 0.002, { at: [0, 0, (L2 * i) / 4], axis: "z", w: 0.45, seg: 14 });
  const J4 = b.link(J3, [0, 0, L2]);
  b.cyl(J4, slim ? 0.05 : 0.045, slim ? 0.14 : 0.1, { axis: "x", seg: 12, accent: TEAL });
  b.cyl(J4, 0.035, 0.1, { at: [0, 0, 0.06], axis: "z", seg: 10 });
  if (slim) {
    // A driver or a camera: one slender tool.
    b.cyl(J4, 0.018, 0.16, { at: [0, 0, 0.18], axis: "z", seg: 8 });
    b.cyl(J4, 0.03, 0.03, { at: [0, 0, 0.115], axis: "z", seg: 10, accent: DARK });
  } else {
    b.box(J4, 0.16, 0.04, 0.04, { at: [0, 0, 0.12] });
    for (const s of [1, -1]) b.box(J4, 0.016, 0.03, 0.12, { at: [s * 0.06, 0, 0.19] });
  }
  // Something to put things on.
  b.box(B, 0.42, 0.04, 0.34, { at: [-0.45, 0.3, 0.25] });
  for (const sx of [1, -1]) b.line(B, [[-0.45 + sx * 0.18, 0, 0.25], [-0.45 + sx * 0.18, 0.28, 0.25]], { w: 0.7 });
  const m = b.build(shared);
  const TOOL = slim ? 0.26 : 0.25;
  const pose = (phase: number, act: number, dx: number) => {
    const d = dip(phase);
    // Away from the piece the hand is over its tray; at the piece it is down on it.
    const side = smooth(1 - d * 1.6);
    const wx = mix(dx * 0.7, -0.45, side);
    const wz = mix(SIDE, 0.3, side);
    const wy = mix(BELT_Y + 0.2, 0.36, side) + TOOL + 0.3 * sin(Math.PI * clamp(Math.abs(d - 0.5) * 2, 0, 1)) * (1 - side) + 0.24 * sin(Math.PI * side);
    const hx = mix(0, wx, act);
    const hy = mix(1.05, wy, act);
    const hz = mix(0.42, wz, act);
    const yaw = Math.atan2(hx, hz);
    const rr = Math.hypot(hx, hz);
    const yy = hy - SH;
    const D = clamp(Math.hypot(rr, yy), Math.abs(L1 - L2) + 0.05, L1 + L2 - 0.02);
    const elev = Math.atan2(yy, rr) + Math.acos(clamp((L1 * L1 + D * D - L2 * L2) / (2 * L1 * D), -1, 1));
    const E = Math.acos(clamp((L1 * L1 + L2 * L2 - D * D) / (2 * L1 * L2), -1, 1));
    J1.rotation.y = yaw;
    J2.rotation.x = -elev;
    J3.rotation.x = Math.PI - E;
    // Keep the tool pointing straight down whatever the arm is doing.
    J4.rotation.x = Math.PI / 2 - (-elev + Math.PI - E);
  };
  return { m, pose, ...marks };
}

/** A SCARA: two horizontal links and a quill. */
function scaraRig(shared: Shared, n: number, turned: boolean): Rig {
  const b = new Builder();
  const B = b.base;
  const marks = pad(b, n, turned);
  const A1 = 0.62;
  const A2 = 0.55;
  const HY = 1.02;
  b.box(B, 0.4, 0.05, 0.4, { at: [0, 0.025, 0] });
  b.bolts(B, 0.22, 4, 0.012, { at: [0, 0.055, 0] });
  b.cyl(B, 0.11, HY - 0.1, { at: [0, (HY - 0.1) / 2 + 0.05, 0], seg: 16 });
  for (let i = 1; i < 4; i++) b.circle(B, 0.112, { at: [0, (HY * i) / 4, 0], w: 0.45, seg: 18 });
  const Q1 = b.link(B, [0, HY, 0]);
  b.cyl(Q1, 0.12, 0.1, { seg: 18 });
  b.torus(Q1, 0.121, 0.009, { at: [0, 0.05, 0], accent: TEAL, seg: 20 });
  b.box(Q1, 0.16, 0.07, A1, { at: [0, 0, A1 / 2] });
  b.line(Q1, [[0, 0.036, 0.1], [0, 0.036, A1 - 0.1]], { w: 0.5, col: L_FAINT });
  const Q2 = b.link(Q1, [0, 0.085, A1]);
  b.cyl(Q2, 0.095, 0.1, { seg: 16 });
  b.torus(Q2, 0.096, 0.008, { at: [0, 0.05, 0], accent: TEAL, seg: 18 });
  b.box(Q2, 0.13, 0.06, A2, { at: [0, 0, A2 / 2] });
  b.cyl(Q2, 0.07, 0.2, { at: [0, 0.1, A2], seg: 14 });
  const Qz = b.link(Q2, [0, 0, A2]);
  b.cyl(Qz, 0.022, 0.5, { at: [0, 0, 0], seg: 8 });
  b.cyl(Qz, 0.045, 0.03, { at: [0, -0.25, 0], seg: 10, accent: TEAL, rTop: 0.03 });
  // Feeder beside it.
  b.box(B, 0.3, 0.5, 0.3, { at: [-0.5, 0.25, 0.45] });
  b.line(B, [[-0.62, 0.502, 0.33], [-0.38, 0.502, 0.33], [-0.38, 0.502, 0.57], [-0.62, 0.502, 0.57]], { closed: true, w: 0.5 });
  const m = b.build(shared);
  const pose = (phase: number, act: number, dx: number) => {
    const d = dip(phase);
    const side = smooth(1 - d * 1.6);
    const tx = mix(0.25, mix(dx * 0.7, -0.5, side), act);
    const tz = mix(0.45, mix(SIDE, 0.45, side), act);
    const D = clamp(Math.hypot(tx, tz), Math.abs(A1 - A2) + 0.05, A1 + A2 - 0.02);
    const E = Math.acos(clamp((A1 * A1 + A2 * A2 - D * D) / (2 * A1 * A2), -1, 1));
    const al = Math.acos(clamp((A1 * A1 + D * D - A2 * A2) / (2 * A1 * D), -1, 1));
    Q1.rotation.y = Math.atan2(tx, tz) - al;
    Q2.rotation.y = Math.PI - E;
    // The quill plunges at the piece and at the feeder.
    const down = Math.max(d, smooth((side - 0.8) * 5) * 0.8) * act;
    Qz.position.y = 0.1 - down * (HY + 0.085 - 0.25 - (BELT_Y + 0.2)) * mix(1, 0.62, side);
  };
  return { m, pose, ...marks };
}

/** A small gantry: a carriage on a beam out over the belt, a quill on the carriage. */
function gantryRig(shared: Shared, n: number, turned: boolean): Rig {
  const b = new Builder();
  const B = b.base;
  const marks = pad(b, n, turned);
  const TOP = 1.5;
  for (const sx of [1, -1]) {
    for (const z of [-0.45, SIDE + 0.42]) {
      b.box(B, 0.07, TOP, 0.07, { at: [sx * 0.55, TOP / 2, z] });
      b.box(B, 0.16, 0.02, 0.16, { at: [sx * 0.55, 0.01, z] });
    }
    b.box(B, 0.08, 0.08, SIDE + 0.95, { at: [sx * 0.55, TOP, (SIDE - 0.03) / 2] });
    b.line(B, [[sx * 0.55, TOP + 0.042, -0.45], [sx * 0.55, TOP + 0.042, SIDE + 0.42]], { w: 0.5, col: L_TEAL });
    b.line(B, [[sx * 0.55, 0.3, -0.45], [sx * 0.55, TOP - 0.1, -0.1]], { w: 0.6 });
  }
  // Tray stack on the pad.
  for (let i = 0; i < 3; i++) b.box(B, 0.5, 0.05, 0.4, { at: [0, 0.3 + i * 0.07, -0.05], w: 0.6 });
  b.box(B, 0.56, 0.26, 0.46, { at: [0, 0.13, -0.05] });
  const Br = b.link(B, [0, TOP + 0.06, 0]);
  b.box(Br, 1.22, 0.09, 0.12, {});
  for (const sx of [1, -1]) b.box(Br, 0.14, 0.1, 0.2, { at: [sx * 0.55, -0.01, 0] });
  const Ca = b.link(Br, [0, 0, 0]);
  b.box(Ca, 0.2, 0.18, 0.2, { at: [0, 0.02, 0] });
  b.cyl(Ca, 0.045, 0.14, { at: [0, 0.17, 0], seg: 10, accent: TEAL });
  const Qu = b.link(Ca, [0, 0, 0]);
  b.box(Qu, 0.05, 0.9, 0.05, { at: [0, -0.3, 0] });
  b.box(Qu, 0.34, 0.03, 0.26, { at: [0, -0.76, 0] });
  for (const sx of [1, -1]) for (const sz of [1, -1]) b.cyl(Qu, 0.02, 0.05, { at: [sx * 0.12, -0.8, sz * 0.09], seg: 8, accent: TEAL });
  const m = b.build(shared);
  const pose = (phase: number, act: number, dx: number) => {
    const d = dip(phase);
    const side = smooth(1 - d * 1.6);
    Br.position.z = mix(0.3, mix(SIDE, -0.05, side), act);
    Ca.position.x = mix(0, mix(clamp(dx * 0.7, -0.4, 0.4), 0, side), act);
    const reach = TOP + 0.06 - 0.82;
    const down = Math.max(d, smooth((side - 0.8) * 5) * 0.75) * act;
    Qu.position.y = 0.1 - down * (reach + 0.1 - mix(BELT_Y + 0.22, 0.56, side));
  };
  return { m, pose, ...marks };
}

/** A process station: a C-frame over the belt. It presses, or it lays a bead. */
function stationRig(shared: Shared, n: number, turned: boolean, press: boolean): Rig {
  const b = new Builder();
  const B = b.base;
  const marks = pad(b, n, turned);
  const HEAD = 1.5;
  b.box(B, 0.6, 0.06, 0.7, { at: [0, 0.03, 0.2] });
  b.taper(B, 0.34, 0.4, 0.26, 0.3, HEAD, { at: [0, HEAD / 2 + 0.06, 0.25] });
  for (let i = 0; i < 5; i++) b.line(B, [[-0.171 + i * 0.006, 0.3 + i * 0.22, 0.46 - i * 0.012], [0.171 - i * 0.006, 0.3 + i * 0.22, 0.46 - i * 0.012]], { w: 0.45, col: L_FAINT });
  b.box(B, 0.3, 0.26, SIDE - 0.1, { at: [0, HEAD, SIDE / 2 + 0.25] });
  b.box(B, press ? 0.3 : 0.24, 0.3, 0.3, { at: [0, HEAD - 0.1, SIDE] });
  for (let i = 0; i < 3; i++) b.box(B, 0.014, 0.014, 0.008, { at: [-0.08 + i * 0.05, HEAD + 0.05, SIDE + 0.152], accent: LIGHT, phase: i * 0.31 + n * 0.1, edges: false });
  if (press) {
    b.cyl(B, 0.1, 0.22, { at: [0, HEAD + 0.24, SIDE], seg: 14 });
    for (let i = 0; i < 4; i++) b.circle(B, 0.102, { at: [0, HEAD + 0.16 + i * 0.05, SIDE], w: 0.45, seg: 16 });
  } else {
    // A reservoir and its line down to the head.
    b.cyl(B, 0.07, 0.3, { at: [0.2, HEAD + 0.28, 0.5], seg: 12 });
    b.line(B, [[0.2, HEAD + 0.13, 0.5], [0.16, HEAD + 0.2, 0.8], [0.05, HEAD + 0.06, SIDE]], { w: 1.1, col: L_TEAL });
  }
  const Ram = b.link(B, [0, HEAD - 0.25, SIDE]);
  if (press) {
    b.cyl(Ram, 0.05, 0.5, { at: [0, 0, 0], seg: 12 });
    b.cyl(Ram, 0.085, 0.05, { at: [0, -0.27, 0], seg: 14, accent: TEAL });
  } else {
    b.box(Ram, 0.1, 0.36, 0.1, { at: [0, 0.05, 0] });
    b.cyl(Ram, 0.03, 0.12, { at: [0, -0.18, 0], seg: 8, rTop: 0.045 });
    b.cyl(Ram, 0.01, 0.07, { at: [0, -0.27, 0], seg: 6, accent: TEAL });
  }
  const m = b.build(shared);
  const pose = (phase: number, act: number, dx: number) => {
    const d = dip(phase);
    const reach = HEAD - 0.25 - 0.3 - (BELT_Y + 0.17);
    if (press) {
      // One firm stroke, held a moment at the bottom.
      Ram.position.y = HEAD - 0.25 - smooth(d * 1.5) * reach * act;
      Ram.position.x = 0;
    } else {
      // Down, then round the piece laying a bead, then up.
      Ram.position.y = HEAD - 0.25 - smooth(d * 2.2) * (reach - 0.04) * act;
      const a = phase * TAU * 2;
      Ram.position.x = (clamp(dx * 0.7, -0.3, 0.3) + 0.07 * cos(a) * d) * act;
      Ram.position.z = SIDE + 0.07 * sin(a) * d * act;
    }
  };
  return { m, pose, ...marks };
}

// ------------------------------------------------------------- the conveyor

function conveyor(shared: Shared): { m: Machine; second: Link } {
  const b = new Builder();
  const B = b.base;
  const W = 0.5;
  const runs: Array<[V3, V3]> = [
    [[-XL - 0.5, 0, ROWZ[0]!], [XL + W / 2, 0, ROWZ[0]!]],
    [[XL, 0, ROWZ[0]!], [XL, 0, ROWZ[1]!]],
    [[XL + W / 2, 0, ROWZ[1]!], [-XL - 0.5, 0, ROWZ[1]!]],
  ];
  for (const [a, c] of runs) {
    const along = a[2] === c[2];
    const len = Math.hypot(c[0] - a[0], c[2] - a[2]);
    const mx = (a[0] + c[0]) / 2;
    const mz = (a[2] + c[2]) / 2;
    for (const s of [1, -1]) {
      if (along) b.box(B, len, 0.07, 0.04, { at: [mx, BELT_Y - 0.04, mz + (s * W) / 2] });
      else b.box(B, 0.04, 0.07, len - W, { at: [mx + (s * W) / 2, BELT_Y - 0.04, mz] });
    }
    // Rollers, close-set: read as a belt.
    const n = Math.round(len / 0.14);
    for (let i = 0; i < n; i++) {
      const u = (i + 0.5) / n;
      const x = a[0] + (c[0] - a[0]) * u;
      const z = a[2] + (c[2] - a[2]) * u;
      if (!along && (Math.abs(z - ROWZ[0]!) < W / 2 || Math.abs(z - ROWZ[1]!) < W / 2)) continue;
      b.cyl(B, 0.024, W - 0.06, { at: [x, BELT_Y - 0.03, z], axis: along ? "z" : "x", seg: 6, accent: DARK, edges: false });
    }
    // Legs.
    const legs = Math.max(2, Math.round(len / 1.5));
    for (let i = 0; i <= legs; i++) {
      const u = i / legs;
      const x = a[0] + (c[0] - a[0]) * u;
      const z = a[2] + (c[2] - a[2]) * u;
      for (const s of [1, -1]) {
        const p: V3 = along ? [x, 0, z + (s * W) / 2] : [x + (s * W) / 2, 0, z];
        b.line(B, [p, [p[0], BELT_Y - 0.07, p[2]]], { w: 0.7 });
      }
    }
  }
  // Way in and way out, as arrows cut in the floor.
  for (const [z, dirn] of [[ROWZ[0]!, 1], [ROWZ[1]!, -1]] as Array<[number, number]>) {
    const x = -XL - 0.95;
    b.line(B, [[x - 0.3, 0.002, z], [x + 0.3, 0.002, z]], { w: 0.9, col: L_TEAL });
    b.line(B, [[x + dirn * 0.12, 0.002, z - 0.14], [x + dirn * 0.3, 0.002, z], [x + dirn * 0.12, 0.002, z + 0.14]], { w: 0.9, col: L_TEAL });
  }
  // Shift marker at the way in: one bar, and a second for a second shift.
  b.line(B, [[-XL - 0.75, 0.002, ROWZ[0]! - 0.55], [-XL - 0.75, 0.002, ROWZ[0]! - 0.3]], { w: 1.3, col: L_TEAL });
  const second = b.link(B, [-XL - 0.62, 0.002, ROWZ[0]! - 0.425]);
  b.line(second, [[0, 0, -0.125], [0, 0, 0.125]], { w: 1.3, col: L_TEAL });
  // The floor: a hairline boundary and the walkways between rows.
  const fx = XL + 1.6;
  const fz = ROWZ[1]! + SIDE + PAD / 2 + 0.5;
  b.line(B, [[-fx, 0.001, -fz], [fx, 0.001, -fz], [fx, 0.001, fz], [-fx, 0.001, fz]], { closed: true, w: 0.5, col: L_HAIR });
  for (const z of [-0.2, 0.2]) b.line(B, [[-XL, 0.001, z], [XL - 1.4, 0.001, z]], { w: 0.4, col: L_HAIR });
  return { m: b.build(shared), second };
}

// ----------------------------------------------------------------- pieces

const MAX_PIECES = 24;

function pieces(shared: Shared): { m: Machine; links: Link[] } {
  const b = new Builder();
  const links: Link[] = [];
  for (let i = 0; i < MAX_PIECES; i++) {
    const P = b.link(b.base, [0, BELT_Y + 0.07, 0]);
    b.box(P, 0.3, 0.13, 0.3, {});
    b.line(P, [[-0.1, 0.066, -0.1], [0.1, 0.066, -0.1], [0.1, 0.066, 0.1], [-0.1, 0.066, 0.1]], { closed: true, w: 0.5 });
    b.line(P, [[-0.151, -0.02, 0.151], [0.151, -0.02, 0.151]], { w: 0.9, col: L_TEAL });
    b.line(P, [[0.151, -0.02, -0.15], [0.151, -0.02, 0.15]], { w: 0.9, col: L_TEAL });
    P.scale.setScalar(0);
    links.push(P);
  }
  return { m: b.build(shared), links };
}

// -------------------------------------------------------------- controller

export interface LineCellInput {
  id: string;
  state: CellStatus;
  selected?: boolean;
}

export interface LineInput {
  /** Whether the replay is running: the line only moves while it is. */
  playing: boolean;
  /** Share of full flow, 0..1, from the twin. */
  rate: number;
  shifts?: 1 | 2;
  cells: LineCellInput[];
}

export interface LineController {
  set(input: LineInput): void;
  /** World points to hang each cell's label on. */
  anchors(): Array<{ id: string; at: V3; pad: V3 }>;
  ids: string[];
}

interface Piece {
  n: number;
  s: number;
}

export function line(shared: Shared): { drawables: Array<{ m: Drawable; at?: V3; rotY?: number; dressing?: boolean }>; control: LineController } {
  const belt = conveyor(shared);
  const stock = pieces(shared);
  const rigs: Rig[] = PLACES.map((p) => {
    const n = p.index + 1;
    const turned = p.rotY !== 0;
    if (p.type === "sixaxis") return armRig(shared, n, turned, false);
    if (p.type === "cobot") return armRig(shared, n, turned, true);
    if (p.type === "scara") return scaraRig(shared, n, turned);
    if (p.type === "gantry") return gantryRig(shared, n, turned);
    return stationRig(shared, n, turned, p.model === "press");
  });

  let input: LineInput = { playing: false, rate: 0, shifts: 1, cells: PLACES.map((p) => ({ id: p.id, state: "idle" })) };
  const stateOf = (id: string): CellStatus => input.cells.find((c) => c.id === id)?.state ?? "idle";

  // Pieces: start with the belt loaded, one per pitch.
  let serial = 0;
  let list: Piece[] = [];
  for (let s = TOTAL - PITCH / 2; s > 0; s -= PITCH) list.push({ n: serial++, s });
  const act = PLACES.map(() => 0);
  const phase = PLACES.map(() => 0);
  const dxs = PLACES.map(() => 0);
  let last = -1;

  const step = (dt: number) => {
    // A fault on a robot alone in its stage blocks the belt at that station.
    const blocks = PLACES.filter((p) => p.peers === 1 && stateOf(p.id) === "fault").map((p) => p.s);
    const block = blocks.length ? Math.min(...blocks) : -1;
    const pace = SPEED * (input.shifts === 2 ? 1.15 : 1);
    if (input.playing) {
      const v = pace * clamp(input.rate, 0, 1);
      list.sort((a, c) => c.s - a.s);
      let ahead = Infinity;
      for (const p of list) {
        if (block >= 0) {
          if (p.s > block + 0.02) p.s += pace * dt; // the line ahead of the fault runs itself empty
          else {
            // Behind it, pieces close up against the stopped one in front.
            const limit = Math.min(block, ahead - GAP);
            p.s = Math.min(p.s + pace * 0.8 * dt, Math.max(p.s, limit));
            ahead = p.s;
          }
        } else p.s += v * dt;
      }
      list = list.filter((p) => p.s < TOTAL + 0.3);
      const tail = list.length ? Math.min(...list.map((p) => p.s)) : Infinity;
      if ((v > 0 || block >= 0) && tail > PITCH && list.length < MAX_PIECES) list.push({ n: serial++, s: tail === Infinity ? 0 : tail - PITCH });
    }

    // Each robot works the piece in front of it.
    PLACES.forEach((pl, i) => {
      const st = stateOf(pl.id);
      if (st === "fault") return; // frozen exactly where it stopped
      const peerDown = pl.peers > 1 && PLACES.some((q) => q.stage === pl.stage && q.id !== pl.id && stateOf(q.id) === "fault");
      let best: Piece | null = null;
      for (const p of list) {
        if (Math.abs(p.s - pl.s) > PITCH / 2) continue;
        if (pl.peers > 1 && !peerDown && p.n % 2 !== pl.slot) continue;
        if (!best || Math.abs(p.s - pl.s) < Math.abs(best.s - pl.s)) best = p;
      }
      const want = st === "working" && best ? 1 : 0;
      act[i] = act[i]! + (want - act[i]!) * Math.min(1, dt * 3.5);
      if (best) {
        phase[i] = (best.s - pl.s) / PITCH + 0.5;
        dxs[i] = (best.s - pl.s) * pl.flow;
      }
    });
  };

  const apply = () => {
    stock.links.forEach((L, i) => {
      const p = list[i];
      if (!p || p.s < 0) {
        L.scale.setScalar(0);
        return;
      }
      const at = onBelt(clamp(p.s, 0, TOTAL));
      L.position.set(at.x, BELT_Y + 0.07, at.z);
      L.rotation.y = at.dir[2] ? Math.PI / 2 : 0;
      // Fade in at the way in and out at the way out.
      L.scale.setScalar(smooth(p.s / 0.4) * smooth((TOTAL + 0.3 - p.s) / 0.4));
    });
    PLACES.forEach((pl, i) => {
      const rig = rigs[i]!;
      const cell = input.cells.find((c) => c.id === pl.id);
      rig.pose(phase[i]!, act[i]!, dxs[i]!);
      rig.sel.scale.setScalar(cell?.selected ? 1 : 0);
      rig.alarm.scale.setScalar(cell?.state === "fault" ? 1 : 0);
    });
    belt.second.scale.setScalar(input.shifts === 2 ? 1 : 0);
  };

  // One of the machines carries the clock for all of them.
  belt.m.animate = (time) => {
    const dt = last < 0 ? 0 : clamp(time - last, 0, 0.1);
    last = time;
    step(dt);
    apply();
  };
  apply();

  const drawables: Array<{ m: Drawable; at?: V3; rotY?: number; dressing?: boolean }> = [{ m: belt.m, dressing: true }, { m: stock.m, dressing: true }];
  PLACES.forEach((pl, i) => drawables.push({ m: rigs[i]!.m, at: [pl.x, 0, pl.z], rotY: pl.rotY, dressing: true }));

  return {
    drawables,
    control: {
      set(next) {
        input = next;
        apply();
      },
      anchors: () => PLACES.map((pl) => ({ id: pl.id, at: [pl.x, pl.type === "gantry" || pl.type === "station" ? 2.05 : 1.75, pl.z] as V3, pad: [pl.x, 0.4, pl.z] as V3 })),
      ids: PLACES.map((p) => p.id),
    },
  };
}

/** The floor the line stands on, for framing: [min, max]. */
export const LINE_FIT: [V3, V3] = [
  [-XL - 1.3, 0, ROWZ[0]! - SIDE - PAD / 2],
  [XL + 0.9, 2.1, ROWZ[1]! + SIDE + PAD / 2],
];
