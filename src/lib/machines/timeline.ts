/**
 * Timeline vignettes: the things people have financed, one per age.
 * Small, calm, same family as the voyage: a locomotive of the 1840s, a house
 * of the 1930s, an airliner of the 1970s. Archetypes, not likenesses.
 * Things that travel face +x.
 */
import * as THREE from "three";
import { Builder, DARK, L_FAINT, L_HAIR, L_INK, L_TEAL, TEAL, type Link, type Machine, type Shared, type V3 } from "./engrave";

const TAU = Math.PI * 2;
const sin = Math.sin;
const cos = Math.cos;

/** A loop of guilloché: smoke, cloud. Radius 1; scale the link to size it. */
function loop(b: Builder, l: Link, k: number, col: number): void {
  for (const d of [0, Math.PI / k]) b.circle(l, 1, { axis: "z", rot: [0, 0, d], scallop: [k, 0.14], w: 0.45, col, seg: k * 14 });
  b.circle(l, 0.62, { axis: "z", scallop: [k, 0.1], w: 0.4, col: L_HAIR, seg: k * 12 });
}

/** A spoked wheel of radius r in the xy plane, on link l. */
function wheel(b: Builder, l: Link, r: number, spokes: number, thick: number): void {
  b.torus(l, r, r * 0.07, { axis: "z", seg: 36 });
  b.cyl(l, r * 0.16, thick, { axis: "z", seg: 12, accent: TEAL });
  for (let i = 0; i < spokes; i++) {
    const a = (i / spokes) * TAU;
    b.line(l, [[cos(a) * r * 0.16, sin(a) * r * 0.16, 0], [cos(a) * r * 0.95, sin(a) * r * 0.95, 0]], { w: 0.6 });
  }
  b.circle(l, r * 0.82, { axis: "z", w: 0.4, col: L_FAINT, seg: 36 });
}

/** Wave-line ground along x that slides past: rails, runway, countryside. */
function ground(b: Builder, l: Link, length: number, zs: number[], k: number, amp: number, col: (i: number) => number): number {
  const wavelength = TAU / k;
  zs.forEach((z, i) => {
    const pts: V3[] = [];
    const n = Math.round(length * 16);
    for (let j = 0; j <= n; j++) {
      const x = -length / 2 + (j * length) / n;
      pts.push([x, amp * sin(k * x + i * 1.3), z]);
    }
    b.line(l, pts, { w: 0.5, col: col(i) });
  });
  return wavelength;
}

// ----------------------------------------------------------- the locomotive

export function locomotive(shared: Shared): Machine {
  const b = new Builder();
  const B = b.base;
  const RAIL = 0.0;
  const AX = 0.62; // height of the driving axle
  const L = b.link(B, [0, 0, 0]);

  // Boiler, smokebox, tall chimney, dome and safety valve.
  b.cyl(L, 0.3, 1.5, { at: [0.15, 1.12, 0], axis: "x", seg: 26 });
  for (let i = 0; i < 6; i++) b.circle(L, 0.303, { at: [-0.5 + i * 0.26, 1.12, 0], axis: "x", w: 0.45, seg: 30 });
  b.cyl(L, 0.33, 0.16, { at: [0.96, 1.12, 0], axis: "x", seg: 26 });
  b.circle(L, 0.24, { at: [1.042, 1.12, 0], axis: "x", w: 0.5, seg: 30 });
  for (const d of [0, Math.PI / 10]) b.circle(L, 0.14, { at: [1.043, 1.12, 0], axis: "x", rot: [d, 0, 0], scallop: [10, 0.12], w: 0.4, seg: 120 });
  b.cyl(L, 0.085, 0.62, { at: [0.96, 1.72, 0], seg: 14 });
  b.cyl(L, 0.085, 0.14, { at: [0.96, 2.08, 0], seg: 14, rTop: 0.15 });
  b.torus(L, 0.15, 0.012, { at: [0.96, 2.15, 0], accent: TEAL, seg: 22 });
  b.sph(L, 0.16, { at: [0.2, 1.42, 0], seg: 14 });
  b.cyl(L, 0.04, 0.16, { at: [0.2, 1.62, 0], seg: 8 });
  b.cyl(L, 0.03, 0.2, { at: [-0.3, 1.5, 0], seg: 8, accent: TEAL });
  // Firebox and the open footplate with its rail.
  b.box(L, 0.42, 0.86, 0.66, { at: [-0.8, 1.0, 0] });
  b.box(L, 0.5, 0.05, 0.8, { at: [-1.18, 0.6, 0] });
  for (const sz of [1, -1]) {
    b.line(L, [[-1.4, 0.63, sz * 0.38], [-1.4, 1.2, sz * 0.38], [-1.0, 1.2, sz * 0.38]], { w: 0.7 });
    b.line(L, [[-1.2, 0.63, sz * 0.38], [-1.2, 1.2, sz * 0.38]], { w: 0.5 });
  }
  // Frame, buffer beam, cylinders.
  b.box(L, 2.5, 0.1, 0.56, { at: [-0.05, 0.74, 0] });
  b.box(L, 0.08, 0.2, 0.86, { at: [1.24, 0.72, 0] });
  for (const sz of [1, -1]) {
    b.cyl(L, 0.05, 0.1, { at: [1.32, 0.72, sz * 0.3], axis: "x", seg: 10, accent: DARK });
    b.cyl(L, 0.11, 0.42, { at: [0.86, AX, sz * 0.36], axis: "x", seg: 14 });
    for (let i = 0; i < 3; i++) b.circle(L, 0.112, { at: [0.72 + i * 0.14, AX, sz * 0.36], axis: "x", w: 0.45, seg: 18 });
  }
  // Wheels: one great pair of drivers between two carrying pairs.
  const drivers: Link[] = [];
  const carriers: Link[] = [];
  const rods: Link[] = [];
  for (const sz of [1, -1]) {
    const D = b.link(L, [-0.1, AX, sz * 0.34]);
    wheel(b, D, 0.62, 14, 0.09);
    b.cyl(D, 0.035, 0.07, { at: [0.26, 0, sz * 0.05], axis: "z", seg: 8 });
    drivers.push(D);
    for (const x of [0.62, -0.92]) {
      const C = b.link(L, [x, 0.3, sz * 0.34]);
      wheel(b, C, 0.3, 9, 0.07);
      carriers.push(C);
    }
    const Rd = b.link(L, [0, AX, sz * 0.4]);
    b.box(Rd, 0.78, 0.035, 0.02, { at: [0.39, 0, 0], accent: TEAL });
    b.cyl(Rd, 0.045, 0.03, { axis: "z", seg: 10 });
    rods.push(Rd);
  }
  // Tender.
  const T = b.link(L, [-2.25, 0, 0]);
  b.box(T, 1.15, 0.55, 0.72, { at: [0, 0.95, 0] });
  b.box(T, 1.25, 0.08, 0.6, { at: [0, 0.64, 0] });
  b.line(T, [[-0.5, 0.78, 0.361], [0.5, 0.78, 0.361], [0.5, 1.14, 0.361], [-0.5, 1.14, 0.361]], { closed: true, w: 0.5 });
  for (const d of [0, Math.PI / 8]) b.circle(T, 0.12, { at: [0, 0.96, 0.362], axis: "z", rot: [0, 0, d], scallop: [8, 0.14], w: 0.4, seg: 96 });
  b.line(L, [[-1.62, 0.7, 0], [-1.43, 0.7, 0]], { w: 1.2 });
  const tw: Link[] = [];
  for (const sz of [1, -1]) {
    for (const x of [0.36, -0.36]) {
      const C = b.link(T, [x, 0.3, sz * 0.34]);
      wheel(b, C, 0.3, 9, 0.07);
      tw.push(C);
    }
  }
  // Rails and sleepers that slide past; the engine stays on the plate.
  const G = b.link(B, [0, RAIL, 0]);
  const wl = ground(b, G, 11, [0.34, -0.34], 3.2, 0.012, () => L_INK);
  for (let i = 0; i < 46; i++) b.line(G, [[-5.5 + i * (wl / 2), -0.01, -0.5], [-5.5 + i * (wl / 2), -0.01, 0.5]], { w: 0.5, col: i % 2 ? L_FAINT : L_HAIR });
  const G2 = b.link(B, [0, -0.02, 0]);
  const wl2 = ground(b, G2, 11, [-1.5, -1.1, -0.8, 0.8, 1.1, 1.5], 2.1, 0.03, (i) => (i % 3 ? L_FAINT : L_HAIR));
  // Smoke: loops of guilloché leaving the chimney.
  const smoke: Link[] = [];
  for (let i = 0; i < 5; i++) {
    const S = b.link(B, [0.96, 2.2, 0]);
    loop(b, S, 7 + (i % 3) * 2, i % 2 ? L_FAINT : L_INK);
    smoke.push(S);
  }

  const m = b.build(shared);
  const V = 0.75; // metres a second along the rails
  m.animate = (t) => {
    const a = (-t * V) / 0.62;
    L.position.y = 0.004 * sin(t * 9);
    for (const D of drivers) D.rotation.z = a;
    for (const C of [...carriers, ...tw]) C.rotation.z = (-t * V) / 0.3;
    // Connecting rod: from the crank pin forward to the crosshead.
    const px = -0.1 + 0.26 * cos(a);
    const py = AX + 0.26 * sin(a);
    for (const Rd of rods) {
      Rd.position.x = px;
      Rd.position.y = py;
      Rd.rotation.z = Math.atan2(AX - py, 0.78);
    }
    G.position.x = -((t * V) % (wl * 1)) ;
    G2.position.x = -((t * V * 0.6) % wl2);
    for (let i = 0; i < smoke.length; i++) {
      const u = (t * 0.11 + i / smoke.length) % 1;
      const S = smoke[i]!;
      S.position.set(0.96 - u * 3.4, 2.25 + u * 1.5 + 0.12 * sin(u * 9 + i), 0);
      S.scale.setScalar(0.02 + 0.5 * sin(u * Math.PI) * (0.5 + u));
      S.rotation.z = t * 0.2 * (i % 2 ? 1 : -1) + i;
    }
  };
  return m;
}

// ---------------------------------------------------------------- the house

export function house(shared: Shared): Machine {
  const b = new Builder();
  const B = b.base;
  const W = 2.0;
  const D = 1.3;
  const Hh = 1.25;
  // Walls, hipped roof, eaves.
  b.box(B, W, Hh, D, { at: [0, Hh / 2, 0] });
  b.box(B, W + 0.22, 0.05, D + 0.22, { at: [0, Hh + 0.025, 0] });
  b.taper(B, W + 0.2, D + 0.2, 0.8, 0.04, 0.66, { at: [0, Hh + 0.38, 0] });
  // Tile courses on the front slope.
  for (let i = 1; i < 7; i++) {
    const u = i / 7;
    const hw = (W + 0.2) / 2 - u * ((W + 0.2) / 2 - 0.4);
    const z = (D + 0.2) / 2 - u * ((D + 0.2) / 2 - 0.02) + 0.004;
    b.line(B, [[-hw, Hh + 0.05 + u * 0.66, z], [hw, Hh + 0.05 + u * 0.66, z]], { w: 0.4, col: L_FAINT });
  }
  // Chimney with its pot.
  b.box(B, 0.24, 0.9, 0.24, { at: [0.55, Hh + 0.5, -0.2] });
  b.box(B, 0.3, 0.05, 0.3, { at: [0.55, Hh + 0.96, -0.2] });
  b.cyl(B, 0.05, 0.14, { at: [0.55, Hh + 1.05, -0.2], seg: 8, accent: TEAL });
  // The bay: a half-hexagon with its own little roof.
  const fz = D / 2;
  b.cyl(B, 0.36, 0.92, { at: [-0.5, 0.56, fz], seg: 6, rot: [0, Math.PI / 6, 0] });
  b.cyl(B, 0.4, 0.16, { at: [-0.5, 1.1, fz], seg: 6, rTop: 0.1, rot: [0, Math.PI / 6, 0] });
  for (const dx of [-0.26, 0, 0.26]) {
    const z = fz + (dx === 0 ? 0.315 : 0.2);
    const rot: V3 = [0, dx === 0 ? 0 : dx > 0 ? Math.PI / 3 : -Math.PI / 3, 0];
    b.line(B, [[-0.12, 0.34, 0], [0.12, 0.34, 0], [0.12, 0.9, 0], [-0.12, 0.9, 0]], { closed: true, w: 0.5, at: [-0.5 + dx, 0, z], rot });
    b.line(B, [[0, 0.34, 0], [0, 0.9, 0]], { w: 0.4, col: L_FAINT, at: [-0.5 + dx, 0, z], rot });
    b.line(B, [[-0.12, 0.7, 0], [0.12, 0.7, 0]], { w: 0.4, col: L_FAINT, at: [-0.5 + dx, 0, z], rot });
  }
  // Front door under a round arch, with a step.
  const dz = fz + 0.004;
  const door: V3[] = [[0.3, 0.02, dz], [0.3, 0.74, dz]];
  for (let i = 0; i <= 12; i++) {
    const a = Math.PI - (i * Math.PI) / 12;
    door.push([0.5 + 0.2 * cos(a), 0.74 + 0.2 * sin(a), dz]);
  }
  door.push([0.7, 0.02, dz]);
  b.line(B, door, { w: 0.6 });
  b.line(B, [[0.5, 0.02, dz], [0.5, 0.74, dz]], { w: 0.4, col: L_FAINT });
  for (const d of [0, Math.PI / 6]) b.circle(B, 0.11, { at: [0.5, 0.78, dz], axis: "z", rot: [0, 0, d], scallop: [6, 0.2], w: 0.4, seg: 72, arc: undefined });
  b.cyl(B, 0.016, 0.02, { at: [0.64, 0.42, dz + 0.008], axis: "z", seg: 8, accent: TEAL });
  b.box(B, 0.6, 0.05, 0.22, { at: [0.5, 0.025, fz + 0.11] });
  // An upstairs light, and windows down the side.
  b.line(B, [[0.82, 0.5, dz], [0.96, 0.5, dz], [0.96, 0.86, dz], [0.82, 0.86, dz]], { closed: true, w: 0.5 });
  b.box(B, 0.11, 0.3, 0.006, { at: [0.89, 0.68, dz], accent: TEAL, edges: false });
  for (const z of [-0.28, 0.28]) {
    const x = W / 2 + 0.004;
    b.line(B, [[x, 0.42, z - 0.17], [x, 0.42, z + 0.17], [x, 0.94, z + 0.17], [x, 0.94, z - 0.17]], { closed: true, w: 0.5 });
    b.line(B, [[x, 0.42, z], [x, 0.94, z]], { w: 0.4, col: L_FAINT });
    b.line(B, [[x, 0.72, z - 0.17], [x, 0.72, z + 0.17]], { w: 0.4, col: L_FAINT });
  }
  // Brick courses, lightly.
  for (let i = 1; i < 9; i++) b.line(B, [[-W / 2, i * 0.135, dz], [-0.9, i * 0.135, dz]], { w: 0.35, col: L_HAIR });
  // Path of wave-lines from the door to the gate.
  for (let i = 0; i < 5; i++) {
    const pts: V3[] = [];
    for (let j = 0; j <= 40; j++) {
      const u = j / 40;
      pts.push([0.3 + i * 0.1 + 0.55 * sin(u * 2.2) + 0.02 * sin(u * 30 + i), 0.002, fz + 0.24 + u * 2.3]);
    }
    b.line(B, pts, { w: 0.5, col: i === 2 ? L_TEAL : L_FAINT });
  }
  // Low hedge and gate posts.
  for (const sx of [1, -1]) {
    b.box(B, 1.1, 0.22, 0.16, { at: [0.95 + sx * 0.95 - 0.02, 0.11, fz + 2.55] });
    b.box(B, 0.1, 0.4, 0.1, { at: [0.95 + sx * 0.38, 0.2, fz + 2.55] });
    b.sph(B, 0.06, { at: [0.95 + sx * 0.38, 0.45, fz + 2.55], seg: 8 });
  }
  // A tree: trunk and a crown of guilloché loops that sways.
  b.cyl(B, 0.07, 0.9, { at: [-1.55, 0.45, 1.4], seg: 8, rTop: 0.045 });
  const Cr = b.link(B, [-1.55, 0.9, 1.4]);
  for (const [x, y, z, r] of [[0, 0.5, 0, 0.5], [-0.3, 0.3, 0.1, 0.36], [0.32, 0.34, -0.1, 0.38], [0.05, 0.85, 0.05, 0.34]] as Array<[number, number, number, number]>) {
    b.sph(Cr, r, { at: [x, y, z], seg: 12, edges: false });
    for (const d of [0, Math.PI / 9]) b.circle(Cr, r * 1.02, { at: [x, y, z + 0.001], axis: "z", rot: [0, 0, d], scallop: [9, 0.07], w: 0.4, seg: 108 });
  }
  // Lawn: a rosette of wave-lines.
  for (let i = 0; i < 5; i++) for (const sgn of [1, -1]) b.circle(B, 1.6 + i * 0.5, { at: [0, 0.001, 0.8], scallop: [20 + i * 6, sgn * 0.02], w: 0.45, col: L_HAIR, seg: 300 });
  const smoke: Link[] = [];
  for (let i = 0; i < 4; i++) {
    const S = b.link(B, [0.55, Hh + 1.15, -0.2]);
    loop(b, S, 6 + (i % 2) * 3, i % 2 ? L_FAINT : L_INK);
    smoke.push(S);
  }
  const m = b.build(shared);
  m.animate = (t) => {
    Cr.rotation.z = 0.025 * sin(t * 0.7);
    Cr.rotation.x = 0.02 * sin(t * 0.5 + 1);
    for (let i = 0; i < smoke.length; i++) {
      const u = (t * 0.06 + i / smoke.length) % 1;
      const S = smoke[i]!;
      S.position.set(0.55 + u * 0.9 + 0.1 * sin(u * 7 + i), Hh + 1.15 + u * 1.5, -0.2);
      S.scale.setScalar(0.02 + 0.3 * sin(u * Math.PI) * (0.5 + u));
      S.rotation.z = t * 0.12 * (i % 2 ? 1 : -1) + i;
    }
  };
  return m;
}

// -------------------------------------------------------------- the aircraft

export function aircraft(shared: Shared): Machine {
  const b = new Builder();
  const B = b.base;
  const P = b.link(B, [0, 2.2, 0]);
  const R = 0.2;
  // Fuselage: a tube with a rounded nose and a tapering tail.
  b.cyl(P, R, 2.6, { at: [0, 0, 0], axis: "x", seg: 22 });
  const nose = new THREE.SphereGeometry(1, 20, 12);
  nose.scale(0.5, R, R);
  b.add(P, nose, { at: [1.3, 0, 0], edges: false }, "y", 80);
  b.cyl(P, R, 0.9, { at: [-1.75, 0.03, 0], axis: "x", seg: 22, rTop: 0.05, rot: [0, 0, Math.PI] });
  // Window line and cheat line.
  for (const sz of [1, -1]) {
    const pts: V3[] = [];
    for (let i = 0; i < 34; i++) pts.push([1.1 - i * 0.07, 0.05, sz * (R * 0.97)]);
    for (let i = 0; i < 33; i++) b.line(P, [[pts[i]![0], 0.05, pts[i]![2] + sz * 0.004], [pts[i]![0] - 0.035, 0.05, pts[i]![2] + sz * 0.004]], { w: 1.1 });
    b.line(P, [[1.4, -0.03, sz * (R * 0.99)], [-1.5, -0.03, sz * (R * 0.99)]], { w: 0.6, col: L_TEAL });
    b.line(P, [[1.45, 0.07, sz * 0.14], [1.56, 0.03, sz * 0.09], [1.6, 0.0, 0]], { w: 0.6 });
  }
  for (let i = 0; i < 9; i++) b.circle(P, R * 1.004, { at: [1.0 - i * 0.3, 0, 0], axis: "x", w: 0.35, col: L_HAIR, seg: 26 });
  // Swept wings, engines on pylons beneath.
  for (const s of [1, -1]) {
    b.taper(P, 0.8, 0.07, 0.26, 0.025, 1.7, { at: [-0.25, -0.08, s * (R + 0.8)], rot: [s * Math.PI / 2, 0, 0], lean: [-0.75, s * 0.12] });
    for (const d of [0.55, 1.1]) {
      const x = 0.05 - d * 0.44;
      const z = s * (R + d);
      b.cyl(P, 0.085, 0.42, { at: [x + 0.2, -0.22 + d * 0.06, z], axis: "x", seg: 14 });
      b.torus(P, 0.086, 0.01, { at: [x + 0.41, -0.22 + d * 0.06, z], axis: "x", accent: TEAL, seg: 20 });
      b.circle(P, 0.05, { at: [x + 0.412, -0.22 + d * 0.06, z], axis: "x", w: 0.4, seg: 14 });
      b.box(P, 0.26, 0.1, 0.02, { at: [x + 0.12, -0.13 + d * 0.06, z], w: 0.5 });
    }
    // Tailplane.
    b.taper(P, 0.36, 0.035, 0.14, 0.015, 0.66, { at: [-1.95, 0.08, s * 0.36], rot: [s * Math.PI / 2, 0, 0], lean: [-0.3, s * 0.05] });
  }
  // Fin.
  b.taper(P, 0.6, 0.04, 0.24, 0.02, 0.7, { at: [-1.85, 0.42, 0], lean: [-0.42, 0] });
  for (const d of [0, Math.PI / 8]) b.circle(P, 0.11, { at: [-2.0, 0.5, 0.022], axis: "z", rot: [0, 0, d], scallop: [8, 0.14], w: 0.4, seg: 96 });

  // The land below: wave-lines sliding away, and clouds of guilloché.
  const G1 = b.link(B, [0, 0, 0]);
  const G2 = b.link(B, [0, 0, 0]);
  const zs = Array.from({ length: 13 }, (_, i) => -3 + i * 0.5);
  const w1 = ground(b, G1, 14, zs, 1.6, 0.08, (i) => (i % 4 === 0 ? L_TEAL : L_INK));
  const w2 = ground(b, G2, 14, zs.map((z) => z + 0.22), 2.05, 0.06, () => L_FAINT);
  const clouds: Link[] = [];
  for (let i = 0; i < 4; i++) {
    const C = b.link(B, [0, 0, 0]);
    loop(b, C, 9 + i * 2, i % 2 ? L_FAINT : L_HAIR);
    b.circle(C, 1.4, { axis: "z", at: [0.9, -0.2, 0], scallop: [7, 0.12], w: 0.4, col: L_HAIR, seg: 98 });
    clouds.push(C);
  }
  const m = b.build(shared);
  m.animate = (t) => {
    P.position.y = 2.2 + 0.05 * sin(t * 0.5);
    P.rotation.x = 0.06 * sin(t * 0.31);
    P.rotation.z = 0.035 + 0.015 * sin(t * 0.4 + 1);
    G1.position.x = -((t * 0.9) % w1);
    G2.position.x = -((t * 0.62) % w2);
    for (let i = 0; i < clouds.length; i++) {
      const u = (t * 0.035 + i / clouds.length) % 1;
      const C = clouds[i]!;
      C.position.set(6 - u * 12, 1.1 + (i % 3) * 0.75, -2.2 - (i % 2) * 1.4);
      C.scale.setScalar((0.3 + (i % 3) * 0.12) * sin(u * Math.PI));
    }
  };
  return m;
}
