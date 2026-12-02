/**
 * Monuments and vignettes: the scenes that are not a single robot.
 *
 * The colossus, the city, the halls and conveyor of the works, and the small
 * mechanisms that stand for an idea — the ship on its wave-lines, the dice,
 * the ledger, the exchange of clockwork, the vault, the sentinel, and the
 * rose engine that cuts the brand's own pattern.
 *
 * All original designs in the machine-age manner: stepped, faceted,
 * symmetrical. No likeness of any existing work, product or person.
 * Monuments face +z; things that travel face +x.
 */
import * as THREE from "three";
import { Builder, DARK, L_FAINT, L_INK, L_TEAL, LIGHT, TEAL, type Link, type Machine, type Shared, type V3 } from "./engrave";

const TAU = Math.PI * 2;
const sin = Math.sin;
const cos = Math.cos;
const smooth = (x: number) => {
  const t = Math.max(0, Math.min(1, x));
  return t * t * (3 - 2 * t);
};
const rnd = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

/**
 * One true guilloché ring: scalloped circles of an integer harmonic, the
 * same curve repeated at equal phase steps so the strands braid.
 */
function ring(
  b: Builder,
  l: Link,
  r: number,
  k: number,
  amp: number,
  o: { at?: V3; axis?: "x" | "y" | "z"; w?: number; col?: number; strands?: number } = {},
): void {
  const seg = Math.max(96, k * 12);
  const n = o.strands ?? 2;
  const axis = o.axis ?? "z";
  for (let j = 0; j < n; j++) {
    const d = (j * TAU) / k / n;
    const rot: V3 = axis === "z" ? [0, 0, d] : axis === "x" ? [d, 0, 0] : [0, d, 0];
    b.circle(l, r, { at: o.at, rot, axis, scallop: [k, amp], w: o.w ?? 0.5, col: o.col, seg });
  }
}

// ------------------------------------------------------------- the colossus

/**
 * Head and shoulders of a machine-age colossus: a stepped helm, calm face
 * planes, a collar of rings, pauldrons like setbacks on a tower. Behind it a
 * sunburst of guilloché rings turning against one another.
 */
export function colossus(shared: Shared): Machine {
  const b = new Builder();
  const B = b.base;

  // The sunburst: counter-rotating guilloché rings and a field of rays.
  const HALO: V3 = [0, 2.3, -1.3];
  const rays = b.link(B, HALO);
  for (let i = 0; i < 120; i++) {
    const a = (i / 120) * TAU;
    const r0 = i % 2 ? 1.02 : 0.9;
    const r1 = i % 10 === 0 ? 3.3 : i % 2 ? 2.5 : 2.9;
    b.line(rays, [[cos(a) * r0, sin(a) * r0, 0], [cos(a) * r1, sin(a) * r1, 0]], { w: i % 10 === 0 ? 0.8 : 0.45, col: i % 5 === 0 ? L_INK : L_FAINT });
  }
  b.circle(rays, 0.9, { axis: "z", w: 0.9, seg: 120 });
  b.circle(rays, 0.86, { axis: "z", w: 0.45, seg: 120 });
  const rings: Link[] = [];
  const RINGS: Array<[number, number, number, number, number]> = [
    // radius, harmonic, amplitude, colour, strands
    [1.12, 18, 0.05, L_INK, 3],
    [1.36, 24, 0.045, L_FAINT, 4],
    [1.62, 30, 0.04, L_TEAL, 3],
    [1.9, 36, 0.036, L_FAINT, 4],
    [2.2, 42, 0.032, L_INK, 3],
    [2.52, 48, 0.028, L_FAINT, 4],
  ];
  for (const [r, k, amp, col, strands] of RINGS) {
    const R = b.link(B, HALO);
    ring(b, R, r, k, amp, { col, w: col === L_FAINT ? 0.6 : 0.7, strands });
    b.circle(R, r * (1 + amp) + 0.03, { axis: "z", w: 0.4, col: L_FAINT, seg: 160 });
    rings.push(R);
  }

  // Shoulders: a block stepping in like a tower's setbacks.
  b.taper(B, 2.9, 1.15, 2.3, 0.94, 0.56, { at: [0, 0.2, 0] });
  b.taper(B, 2.3, 0.86, 1.3, 0.66, 0.22, { at: [0, 0.59, 0] });
  for (const s of [1, -1]) {
    b.taper(B, 0.78, 0.96, 0.62, 0.8, 0.16, { at: [s * 1.06, 0.58, 0] });
    b.taper(B, 0.56, 0.74, 0.4, 0.56, 0.14, { at: [s * 1.05, 0.73, 0] });
    b.taper(B, 0.34, 0.5, 0.2, 0.32, 0.11, { at: [s * 1.04, 0.855, 0] });
    b.cyl(B, 0.2, 0.1, { at: [s * 1.43, 0.36, 0.06], axis: "x", seg: 24 });
    b.torus(B, 0.2, 0.014, { at: [s * 1.485, 0.36, 0.06], axis: "x", accent: TEAL, seg: 36 });
    ring(b, B, 0.13, 10, 0.08, { at: [s * 1.485, 0.36, 0.06], axis: "x", w: 0.45 });
    for (let i = 0; i < 5; i++) b.line(B, [[s * (0.72 + i * 0.13), 0.482, 0.52 - 0.02], [s * (0.76 + i * 0.13), 0.02, 0.535]], { w: 0.5, col: L_FAINT });
  }
  // Breastplate: a fan of rays about a medallion.
  const cz = (y: number) => 0.527 - (y / 0.56) * 0.096 + 0.004;
  for (let i = -9; i <= 9; i++) {
    if (i === 0) continue;
    b.line(B, [[i * 0.018, 0.2, cz(0.2)], [i * 0.066, 0.46, cz(0.46)]], { w: 0.5, col: i % 3 === 0 ? L_INK : L_FAINT });
    b.line(B, [[i * 0.018, 0.14, cz(0.14)], [i * 0.05, -0.04, cz(-0.04)]], { w: 0.45, col: L_FAINT });
  }
  b.cyl(B, 0.075, 0.03, { at: [0, 0.17, cz(0.17)], axis: "z", seg: 20, accent: TEAL });
  ring(b, B, 0.115, 12, 0.07, { at: [0, 0.17, cz(0.17) + 0.016], w: 0.5 });
  b.circle(B, 0.15, { at: [0, 0.17, cz(0.17) + 0.016], axis: "z", w: 0.6, seg: 60 });

  // Collar: stepped rings.
  b.cyl(B, 0.58, 0.07, { at: [0, 0.735, 0], seg: 12 });
  b.cyl(B, 0.47, 0.07, { at: [0, 0.805, 0], seg: 12 });
  b.cyl(B, 0.36, 0.06, { at: [0, 0.87, 0], seg: 12 });
  b.torus(B, 0.48, 0.012, { at: [0, 0.842, 0], accent: TEAL, seg: 40 });

  // Neck and head turn together.
  const N = b.link(B, [0, 0.9, 0]);
  // Larger than life and a little elongated: statuesque.
  N.scale.set(1.62, 1.86, 1.62);
  b.cyl(N, 0.215, 0.36, { at: [0, 0.16, -0.02], seg: 14, rTop: 0.19 });
  for (let i = 0; i < 6; i++) b.circle(N, 0.218 - i * 0.004, { at: [0, 0.03 + i * 0.05, -0.02], w: 0.5, seg: 14 });

  const H = b.link(N, [0, 0.3, 0]);
  // The mask: jaw, cheekbones, brow — three calm planes.
  b.taper(H, 0.3, 0.4, 0.5, 0.6, 0.26, { at: [0, 0.13, 0.02] });
  b.taper(H, 0.5, 0.6, 0.53, 0.64, 0.22, { at: [0, 0.37, 0.02] });
  b.taper(H, 0.53, 0.64, 0.44, 0.52, 0.2, { at: [0, 0.58, 0.0] });
  // Helm: stepped tiers and a crest fin front to back.
  b.taper(H, 0.66, 0.74, 0.54, 0.6, 0.12, { at: [0, 0.66, -0.04] });
  b.taper(H, 0.54, 0.6, 0.38, 0.44, 0.1, { at: [0, 0.77, -0.05] });
  b.taper(H, 0.38, 0.44, 0.2, 0.24, 0.085, { at: [0, 0.862, -0.06] });
  b.taper(H, 0.05, 0.78, 0.035, 0.42, 0.22, { at: [0, 0.83, -0.06] });
  for (let i = 0; i < 7; i++) b.line(H, [[0.027, 0.74 + i * 0.027, 0.3 - i * 0.03], [0.027, 0.74 + i * 0.027, -0.42 + i * 0.03]], { w: 0.4, col: L_FAINT });
  // Brow band with its jewel.
  b.box(H, 0.6, 0.075, 0.14, { at: [0, 0.545, 0.29] });
  b.taper(H, 0.09, 0.05, 0.17, 0.05, 0.13, { at: [0, 0.645, 0.345], accent: TEAL });
  for (let i = -6; i <= 6; i++) b.line(H, [[i * 0.042, 0.51, 0.362], [i * 0.042, 0.58, 0.362]], { w: 0.4, col: L_FAINT });
  for (const s of [1, -1]) {
    // Cheek guards and the ear rosettes.
    b.taper(H, 0.07, 0.46, 0.07, 0.62, 0.58, { at: [s * 0.3, 0.36, -0.06], lean: [s * 0.02, 0] });
    b.cyl(H, 0.155, 0.07, { at: [s * 0.355, 0.42, -0.06], axis: "x", seg: 24 });
    b.torus(H, 0.156, 0.011, { at: [s * 0.392, 0.42, -0.06], axis: "x", accent: TEAL, seg: 32 });
    ring(b, H, 0.105, 12, 0.08, { at: [s * 0.393, 0.42, -0.06], axis: "x", w: 0.45 });
    b.circle(H, 0.05, { at: [s * 0.393, 0.42, -0.06], axis: "x", w: 0.5, seg: 30 });
    b.taper(H, 0.03, 0.2, 0.02, 0.07, 0.34, { at: [s * 0.385, 0.7, -0.1], lean: [s * 0.03, -0.03] });
    // Brow plane, the closed lid and the line of the eye beneath it.
    b.taper(H, 0.2, 0.05, 0.23, 0.1, 0.05, { at: [s * 0.14, 0.482, 0.305] });
    b.box(H, 0.15, 0.024, 0.03, { at: [s * 0.14, 0.432, 0.322] });
    const lid: V3[] = [];
    for (let i = 0; i <= 10; i++) {
      const u = i / 10;
      lid.push([s * (0.065 + u * 0.15), 0.408 - 0.018 * sin(u * Math.PI), 0.335]);
    }
    b.line(H, lid, { w: 0.6 });
    // Cheek plane.
    b.taper(H, 0.11, 0.05, 0.16, 0.08, 0.17, { at: [s * 0.175, 0.29, 0.3], lean: [s * 0.01, 0.0] });
  }
  // Nose, mouth, chin.
  b.taper(H, 0.115, 0.13, 0.055, 0.05, 0.26, { at: [0, 0.37, 0.345], lean: [0, -0.035] });
  b.box(H, 0.17, 0.02, 0.03, { at: [0, 0.2, 0.31] });
  b.box(H, 0.12, 0.024, 0.03, { at: [0, 0.172, 0.303] });
  b.taper(H, 0.15, 0.1, 0.22, 0.14, 0.1, { at: [0, 0.085, 0.235] });
  b.line(H, [[-0.11, 0.21, 0.327], [-0.14, 0.2, 0.31]], { w: 0.5 });
  b.line(H, [[0.11, 0.21, 0.327], [0.14, 0.2, 0.31]], { w: 0.5 });

  const m = b.build(shared);
  m.animate = (t) => {
    N.rotation.y = 0.3 * sin(t * 0.16) + 0.05 * sin(t * 0.41);
    H.rotation.x = -0.06 + 0.04 * sin(t * 0.13 + 1);
    H.rotation.z = 0.02 * sin(t * 0.21);
    for (let i = 0; i < rings.length; i++) rings[i]!.rotation.z = (i % 2 ? -1 : 1) * t * (0.05 - i * 0.004) + i;
    rays.rotation.z = -t * 0.008;
  };
  return m;
}

// ----------------------------------------------------------------- the city

/** A skyline of stepped towers in three receding rows, with airships. */
export function city(shared: Shared): Machine {
  const b = new Builder();
  const B = b.base;
  const rows: Array<[number, number, number, number]> = [
    // z, towers, height scale, x span
    [-7, 13, 1.5, 22],
    [-3.6, 11, 1.15, 18],
    [0, 9, 0.8, 15],
  ];
  let seed = 3;
  for (const [z, count, hs, span] of rows) {
    for (let i = 0; i < count; i++) {
      seed++;
      const x = -span / 2 + ((i + 0.5 + (rnd(seed) - 0.5) * 0.5) * span) / count;
      const w0 = 0.7 + rnd(seed * 3) * 0.6;
      const h0 = (1.6 + rnd(seed * 5) * 3.2 + (i === Math.floor(count / 2) ? 1.6 : 0)) * hs;
      const tiers = 3 + Math.floor(rnd(seed * 7) * 3);
      let y = 0;
      let w = w0;
      for (let k = 0; k < tiers; k++) {
        const th = (h0 * (k === 0 ? 0.46 : 0.54 / (tiers - 1))) * (1 - k * 0.04);
        const d = w * 0.8;
        b.box(B, w, th, d, { at: [x, y + th / 2, z] });
        // Pilasters: the vertical lines that make it a tower.
        const n = Math.max(2, Math.round(w / 0.11));
        for (let j = 1; j < n; j++) b.line(B, [[x - w / 2 + (j * w) / n, y + 0.04, z + d / 2 + 0.003], [x - w / 2 + (j * w) / n, y + th - 0.03, z + d / 2 + 0.003]], { w: 0.4, col: j % 2 ? L_FAINT : L_INK });
        y += th;
        w *= 0.72;
      }
      // Crown: a finial, sometimes a fan.
      b.taper(B, w * 0.9, w * 0.7, 0.03, 0.03, 0.3 * hs + 0.2, { at: [x, y + (0.3 * hs + 0.2) / 2, z] });
      b.line(B, [[x, y + 0.3 * hs + 0.2, z], [x, y + 0.3 * hs + 0.75, z]], { w: 0.6 });
      if (rnd(seed * 11) > 0.55) b.sph(B, 0.03, { at: [x, y + 0.3 * hs + 0.76, z], seg: 6, accent: LIGHT, phase: rnd(seed * 13), edges: false });
    }
  }
  // Airships drifting between the rows.
  const ships: Link[] = [];
  const berths: Array<[number, number, number]> = [
    [5.4, -5.2, 1.0],
    [7.2, -1.8, 0.7],
  ];
  for (const [y, z, sc] of berths) {
    const A = b.link(B, [0, y, z]);
    const hull = new THREE.SphereGeometry(1, 22, 12);
    hull.scale(1.5 * sc, 0.34 * sc, 0.34 * sc);
    b.add(A, hull, { edges: false }, "y", 60);
    for (let i = -5; i <= 5; i++) {
      const u = i / 6;
      const r = 0.345 * sc * Math.sqrt(1 - u * u);
      b.circle(A, r, { at: [u * 1.5 * sc, 0, 0], axis: "x", w: 0.45, seg: 28 });
    }
    b.box(A, 0.5 * sc, 0.09 * sc, 0.12 * sc, { at: [0.1 * sc, -0.37 * sc, 0] });
    b.box(A, 0.012, 0.012, 0.012, { at: [0.3 * sc, -0.38 * sc, 0.07 * sc], accent: LIGHT, phase: y, edges: false });
    for (const r of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) b.taper(A, 0.36 * sc, 0.02, 0.16 * sc, 0.02, 0.26 * sc, { at: [-1.3 * sc, cos(r) * 0.2 * sc, sin(r) * 0.2 * sc], rot: [r, 0, 0], lean: [-0.1 * sc, 0] });
    b.cyl(A, 0.03 * sc, 0.1 * sc, { at: [1.5 * sc, 0, 0], axis: "x", seg: 8, accent: TEAL });
    ships.push(A);
  }
  const m = b.build(shared);
  m.animate = (t) => {
    ships[0]!.position.x = ((t * 0.16 + 6) % 26) - 13;
    ships[0]!.position.y = 5.4 + 0.08 * sin(t * 0.4);
    ships[1]!.position.x = 11 - ((t * 0.11 + 9) % 22);
    ships[1]!.rotation.y = Math.PI;
    ships[1]!.position.y = 7.2 + 0.06 * sin(t * 0.33 + 2);
  };
  return m;
}

// ---------------------------------------------------------------- the works

/** Domed halls: the backdrop of the works. */
export function halls(shared: Shared): Machine {
  const b = new Builder();
  const B = b.base;
  const domes: Array<[number, number]> = [
    [-5.6, 1.5],
    [-2.3, 2.1],
    [1.4, 1.7],
    [4.9, 2.3],
    [8.2, 1.4],
  ];
  for (const [x, r] of domes) {
    b.cyl(B, r, r * 0.5, { at: [x, r * 0.25, 0], seg: 28 });
    const cap = new THREE.SphereGeometry(r, 28, 9, 0, TAU, 0, Math.PI / 2);
    b.add(B, cap, { at: [x, r * 0.5, 0], edges: false }, "y", 60);
    b.circle(B, r, { at: [x, r * 0.5, 0], w: 0.7, seg: 56 });
    for (let k = 0; k < 14; k++) {
      const ph = (k / 14) * TAU;
      const pts: V3[] = [];
      for (let i = 0; i <= 10; i++) {
        const th = (i / 10) * (Math.PI / 2) * 0.96;
        pts.push([x + r * 1.002 * cos(th) * cos(ph), r * 0.5 + r * 1.002 * sin(th), r * 1.002 * cos(th) * sin(ph)]);
      }
      b.line(B, pts, { w: 0.45, col: k % 2 ? L_FAINT : L_INK });
    }
    for (let i = 1; i < 4; i++) {
      const th = (i / 4.4) * (Math.PI / 2);
      b.circle(B, r * 1.002 * cos(th), { at: [x, r * 0.5 + r * 1.002 * sin(th), 0], w: 0.4, col: L_FAINT, seg: 48 });
    }
    b.cyl(B, r * 0.1, r * 0.16, { at: [x, r * 1.56, 0], seg: 10 });
    b.line(B, [[x, r * 1.64, 0], [x, r * 1.95, 0]], { w: 0.6 });
    // Arched bays round the drum.
    for (let k = 0; k < 9; k++) {
      const a = -Math.PI * 0.05 + (k / 8) * Math.PI * 1.1;
      const pts: V3[] = [];
      for (let i = 0; i <= 8; i++) {
        const u = i / 8;
        const da = (u - 0.5) * 0.24;
        const y = r * 0.06 + r * 0.3 * (i === 0 || i === 8 ? 0 : 0.55 + 0.45 * sin(u * Math.PI));
        pts.push([x + r * 1.003 * cos(a + da), y, r * 1.003 * sin(a + da)]);
      }
      b.line(B, pts, { w: 0.45 });
    }
  }
  // Chimneys between them.
  for (const [x, h] of [[-4.0, 4.4], [3.2, 5.2], [6.6, 3.6]] as Array<[number, number]>) {
    b.cyl(B, 0.2, h, { at: [x, h / 2, -1.2], seg: 12, rTop: 0.13 });
    for (let i = 1; i < 6; i++) b.circle(B, 0.2 - (0.07 * i) / 6, { at: [x, (h * i) / 6, -1.2], w: 0.45, seg: 14 });
    b.torus(B, 0.14, 0.012, { at: [x, h - 0.05, -1.2], accent: TEAL, seg: 16 });
  }
  return b.build(shared);
}

/** A roller conveyor of the given length along x, carrying parts. */
export function conveyor(shared: Shared, length: number): Machine {
  const b = new Builder();
  const B = b.base;
  const CY = 0.62;
  for (const sz of [1, -1]) {
    b.box(B, length, 0.07, 0.04, { at: [0, CY, sz * 0.27] });
    b.line(B, [[-length / 2, CY + 0.036, sz * 0.27], [length / 2, CY + 0.036, sz * 0.27]], { w: 0.5, col: L_TEAL });
  }
  const legs = Math.round(length / 0.9);
  for (let i = 0; i <= legs; i++) {
    const x = -length / 2 + 0.1 + (i * (length - 0.2)) / legs;
    for (const sz of [1, -1]) b.box(B, 0.05, CY, 0.05, { at: [x, CY / 2, sz * 0.27], w: 0.6 });
    b.line(B, [[x, 0.22, -0.27], [x, 0.22, 0.27]], { w: 0.6 });
  }
  const rollers = Math.round(length / 0.1);
  for (let i = 0; i < rollers; i++) b.cyl(B, 0.028, 0.5, { at: [-length / 2 + 0.05 + i * 0.1, CY + 0.005, 0], axis: "z", seg: 8, accent: DARK, w: 0.4 });
  const count = Math.min(12, Math.max(3, Math.round(length / 1.1)));
  const parts: Link[] = [];
  for (let i = 0; i < count; i++) {
    const P = b.link(B, [0, CY + 0.11, 0]);
    b.box(P, 0.24, 0.15, 0.24, {});
    ring(b, P, 0.06, 8, 0.1, { at: [0, 0.076, 0], axis: "y", w: 0.45 });
    b.line(P, [[-0.121, -0.03, 0.121], [0.121, -0.03, 0.121]], { w: 0.9, col: L_TEAL });
    b.line(P, [[0.121, -0.03, -0.12], [0.121, -0.03, 0.12]], { w: 0.9, col: L_TEAL });
    parts.push(P);
  }
  const m = b.build(shared);
  m.animate = (t) => {
    for (let i = 0; i < parts.length; i++) parts[i]!.position.x = -length / 2 + 0.15 + (((t * 0.1) / (length / 3) + i / parts.length) % 1) * (length - 0.3);
  };
  return m;
}

// --------------------------------------------------------------- the voyage

/** A ship under sail on wave-lines: the sea is guilloché. */
export function voyage(shared: Shared): Machine {
  const b = new Builder();
  const B = b.base;
  // The sea: two families of wave-lines sliding against each other.
  const W1 = b.link(B, [0, 0, 0]);
  const W2 = b.link(B, [0, 0, 0]);
  const L1 = TAU / 2.4;
  const L2 = TAU / 2.9;
  for (let i = 0; i < 15; i++) {
    const z = -2.6 + i * 0.37;
    for (const [W, kx, amp, ph] of [[W1, 2.4, 0.07, i * 0.7], [W2, 2.9, 0.06, i * 0.5 + 1]] as Array<[Link, number, number, number]>) {
      const pts: V3[] = [];
      for (let k = 0; k <= 150; k++) {
        const x = -5.5 + (k * 11) / 150;
        pts.push([x, amp * sin(kx * x + ph), z + 0.05 * sin(1.2 * x + i)]);
      }
      b.line(W, pts, { w: 0.5, col: W === W1 ? (i % 4 === 0 ? L_TEAL : L_INK) : L_FAINT });
    }
  }

  const S = b.link(B, [0, 0.02, 0]);
  // Hull: a tapered body, a raked bow and a stern castle.
  b.taper(S, 1.5, 0.2, 2.0, 0.52, 0.34, { at: [0, 0.2, 0] });
  b.taper(S, 0.28, 0.12, 0.46, 0.34, 0.34, { at: [1.02, 0.2, 0], lean: [0.2, 0] });
  b.taper(S, 0.5, 0.5, 0.56, 0.54, 0.2, { at: [-0.74, 0.47, 0] });
  b.taper(S, 0.3, 0.44, 0.34, 0.46, 0.13, { at: [-0.84, 0.635, 0] });
  b.box(S, 0.3, 0.12, 0.4, { at: [0.72, 0.43, 0] });
  for (let i = 0; i < 4; i++) {
    for (const s of [1, -1]) b.line(S, [[-0.98, 0.1 + i * 0.07, s * (0.115 + i * 0.045)], [0.98, 0.1 + i * 0.07, s * (0.115 + i * 0.045)]], { w: 0.4, col: L_FAINT });
  }
  for (const s of [1, -1]) {
    b.line(S, [[-1.0, 0.39, s * 0.262], [1.0, 0.39, s * 0.262]], { w: 0.7 });
    for (let i = 0; i < 5; i++) b.circle(S, 0.025, { at: [-0.3 + i * 0.22, 0.27, s * 0.225], axis: "z", w: 0.45, seg: 10 });
  }
  b.line(S, [[1.26, 0.38, 0], [1.72, 0.56, 0]], { w: 1 });
  b.box(S, 0.012, 0.012, 0.012, { at: [-1.02, 0.72, 0], accent: LIGHT, phase: 0.3, edges: false });
  // Masts, yards and sails.
  const masts: Array<[number, number, number[]]> = [
    [0.62, 1.55, [0.62, 1.12]],
    [0.02, 1.95, [0.66, 1.2, 1.64]],
    [-0.62, 1.3, [0.86]],
  ];
  for (const [mx, mh, yards] of masts) {
    b.cyl(S, 0.022, mh, { at: [mx, 0.36 + mh / 2, 0], seg: 8, rTop: 0.012 });
    yards.forEach((yy, k) => {
      const wid = (k === 0 ? 1.0 : k === 1 ? 0.8 : 0.56) * (mh / 1.95) + 0.1;
      const y = 0.36 + yy;
      b.cyl(S, 0.012, wid, { at: [mx, y, 0], axis: "z", seg: 6 });
      // A sail: an arc of a wide cylinder, bellied toward the bow.
      const sh = (k === yards.length - 1 ? 0.32 : 0.46) * (mh / 1.95) + 0.06;
      const R = wid * 0.8;
      const th = 2 * Math.asin(Math.min(0.98, wid / 2 / R));
      const g = new THREE.CylinderGeometry(R, R, sh, 12, 1, true, Math.PI / 2 - th / 2, th);
      b.add(S, g, { at: [mx + 0.03 - R * cos(th / 2), y - sh / 2 - 0.02, 0], edges: true, w: 0.6 }, "y", 80);
    });
    b.line(S, [[mx, 0.36 + mh, 0], [1.7, 0.55, 0]], { w: 0.45, col: L_FAINT });
    b.line(S, [[mx, 0.36 + mh, 0], [-1.02, 0.6, 0]], { w: 0.45, col: L_FAINT });
    for (const s of [1, -1]) b.line(S, [[mx, 0.36 + mh * 0.9, 0], [mx - 0.12, 0.39, s * 0.25]], { w: 0.4, col: L_FAINT });
  }
  // Pennant.
  const pen: V3[] = [];
  for (let i = 0; i <= 12; i++) pen.push([0.02 - i * 0.03, 2.33 + 0.02 * sin(i * 0.9), 0.02 * sin(i * 0.7)]);
  b.line(S, pen, { w: 1.4, col: L_TEAL });
  b.cyl(S, 0.05, 0.06, { at: [0.02, 1.86, 0], seg: 10 });

  const m = b.build(shared);
  m.animate = (t) => {
    W1.position.x = -((t * 0.22) % L1);
    W2.position.x = ((t * 0.16) % L2) - L2;
    S.position.y = 0.03 + 0.035 * sin(t * 0.9);
    S.rotation.z = 0.045 * sin(t * 0.9 + 1.2);
    S.rotation.x = 0.05 * sin(t * 0.6);
  };
  return m;
}

// ------------------------------------------------------------------ the dice

const PIPS: Record<number, Array<[number, number]>> = {
  1: [[0, 0]],
  2: [[-1, -1], [1, 1]],
  3: [[-1, -1], [0, 0], [1, 1]],
  4: [[-1, -1], [1, -1], [-1, 1], [1, 1]],
  5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]],
  6: [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]],
};

/** Two dice thrown, tumbling, settling — and thrown again. */
export function dice(shared: Shared): Machine {
  const b = new Builder();
  const S = 0.36;
  const h = S / 2;
  const faces: Array<[number, "x" | "y" | "z", number]> = [
    [1, "y", 1],
    [6, "y", -1],
    [2, "z", 1],
    [5, "z", -1],
    [3, "x", 1],
    [4, "x", -1],
  ];
  const ds: Link[] = [];
  for (let d = 0; d < 2; d++) {
    const D = b.link(b.base, [0, h, 0]);
    b.box(D, S, S, S, {});
    for (const [n, axis, sgn] of faces) {
      for (const [u, v] of PIPS[n]!) {
        const a = u * S * 0.27;
        const c = v * S * 0.27;
        const at: V3 = axis === "y" ? [a, sgn * h, c] : axis === "z" ? [a, c, sgn * h] : [sgn * h, a, c];
        b.cyl(D, S * 0.075, 0.006, { at, axis, seg: 12, accent: n === 1 ? TEAL : DARK, w: 0.5 });
      }
      const e = h * 0.86;
      const q = sgn * (h + 0.002);
      const sq: V3[] = axis === "y" ? [[-e, q, -e], [e, q, -e], [e, q, e], [-e, q, e]] : axis === "z" ? [[-e, -e, q], [e, -e, q], [e, e, q], [-e, e, q]] : [[q, -e, -e], [q, e, -e], [q, e, e], [q, -e, e]];
      b.line(D, sq, { closed: true, w: 0.4, col: L_FAINT });
    }
    ds.push(D);
  }
  const m = b.build(shared);
  const T = 7.5;
  m.animate = (t) => {
    const u = (((t + 2.9) % T) + T) % T / T;
    for (let d = 0; d < 2; d++) {
      const D = ds[d]!;
      const s = d === 0 ? 1 : -1;
      // The throw takes the first 55% of the cycle; then the dice lie still.
      const p = Math.min(1, u / 0.55);
      const e = smooth(p);
      const bounce = Math.abs(sin(p * Math.PI * (3 + d))) * Math.pow(1 - p, 1.6);
      D.position.set(s * (0.34 + 0.75 * (1 - e)) - 0.1 * (1 - e), h + 0.95 * bounce, (d === 0 ? 0.12 : -0.16) + s * 0.3 * (1 - e));
      // Whole turns only, so each die comes to rest square on the table.
      D.rotation.set(TAU * (2 + d) * (1 - e) * s, 0.35 * s + TAU * (1 - e), TAU * (1 + d) * (1 - e));
    }
  };
  return m;
}

// ---------------------------------------------------------------- the ledger

/** An open ledger: ruled pages, columns of entries, a leaf turning. */
export function ledger(shared: Shared): Machine {
  const b = new Builder();
  const B = b.base;
  const W = 0.78;
  const D = 1.04;
  b.box(B, W * 2 + 0.12, 0.035, D + 0.08, { at: [0, 0.018, 0] });
  b.cyl(B, 0.045, D + 0.06, { at: [0, 0.07, 0], axis: "z", seg: 10 });
  const ruled = (l: Link, y: number, sgn: number, seed: number) => {
    // sgn: +1 for a page lying to the right of the spine, -1 to the left.
    const x0 = sgn * 0.07;
    const x1 = sgn * (W - 0.06);
    for (let r = 0; r < 17; r++) {
      const z = -D / 2 + 0.12 + r * 0.05;
      b.line(l, [[x0, y, z], [x1, y, z]], { w: 0.35, col: L_FAINT });
      // Entries: a description, then figures in two columns.
      if (r > 0 && rnd(seed + r) > 0.15) {
        const len = 0.14 + rnd(seed + r * 3) * 0.22;
        b.line(l, [[x0 + sgn * 0.03, y, z - 0.014], [x0 + sgn * (0.03 + len), y, z - 0.014]], { w: 0.8 });
        for (const c of [0.5, 0.63]) {
          const fl = 0.04 + rnd(seed + r * 7 + c * 10) * 0.05;
          b.line(l, [[sgn * (c + 0.095), y, z - 0.014], [sgn * (c + 0.095 - fl), y, z - 0.014]], { w: 0.8, col: c > 0.6 && rnd(seed + r) > 0.8 ? L_TEAL : L_INK });
        }
      }
    }
    for (const c of [0.47, 0.6, 0.73]) b.line(l, [[sgn * c, y, -D / 2 + 0.08], [sgn * c, y, D / 2 - 0.07]], { w: 0.5, col: L_TEAL });
    b.line(l, [[x0, y, -D / 2 + 0.08], [x1, y, -D / 2 + 0.08]], { w: 0.7 });
  };
  for (const sgn of [1, -1]) {
    const P = b.link(B, [0, 0.04, 0], [0, 0, sgn * 0.06]);
    b.taper(P, W, D, W, D, 0.085, { at: [sgn * (W / 2 + 0.03), 0.045, 0] });
    for (let i = 0; i < 6; i++) b.line(P, [[sgn * (W + 0.031), 0.012 + i * 0.013, -D / 2], [sgn * (W + 0.031), 0.012 + i * 0.013, D / 2]], { w: 0.35, col: L_FAINT });
    ruled(P, 0.0895, sgn, sgn > 0 ? 11 : 47);
  }
  // The turning leaf, ruled on both sides.
  const Lf = b.link(B, [0, 0.135, 0]);
  b.box(Lf, W, 0.004, D, { at: [W / 2 + 0.03, 0, 0], w: 0.6 });
  ruled(Lf, 0.0035, 1, 83);
  ruled(Lf, -0.0035, 1, 131);
  // Ribbon and inkwell.
  b.line(B, [[0.02, 0.14, -D / 2], [0.03, 0.1, -D / 2 - 0.08], [0.06, 0.02, -D / 2 - 0.2]], { w: 1.6, col: L_TEAL });
  b.cyl(B, 0.09, 0.1, { at: [W + 0.36, 0.05, -0.3], seg: 8 });
  b.cyl(B, 0.05, 0.03, { at: [W + 0.36, 0.115, -0.3], seg: 8, accent: DARK });
  // A quill standing in the well.
  const quill: V3[] = [];
  for (let i = 0; i <= 10; i++) {
    const u = i / 10;
    quill.push([W + 0.36 + u * 0.3, 0.12 + u * 0.7, -0.3 - u * 0.24 + 0.05 * sin(u * 3)]);
  }
  b.line(B, quill, { w: 1.1 });
  for (let i = 4; i <= 10; i++) {
    const q = quill[i]!;
    const l = 0.02 + 0.07 * sin(((i - 4) / 6) * Math.PI);
    b.line(B, [[q[0] - l, q[1] + l * 0.4, q[2]], q, [q[0] + l * 0.5, q[1] - l * 0.8, q[2]]], { w: 0.45, col: i % 2 ? L_TEAL : L_INK });
  }

  const m = b.build(shared);
  const T = 6.5;
  m.animate = (t) => {
    const u = ((t + 1.3) % T) / T;
    // Lies on the right, lifts, falls to the left, and is the next leaf.
    const a = smooth((u - 0.18) / 0.55);
    Lf.rotation.z = 0.07 + a * (Math.PI - 0.14);
  };
  return m;
}

// -------------------------------------------------------------- the exchange

function gear(b: Builder, l: Link, r: number, teeth: number, thick: number, accentHub = true): void {
  b.cyl(l, r * 0.88, thick, { axis: "z", seg: Math.max(16, teeth) });
  for (let i = 0; i < teeth; i++) {
    const a = (i / teeth) * TAU;
    b.box(l, r * 0.2, (r * TAU * 0.46) / teeth, thick, { at: [cos(a) * r * 0.95, sin(a) * r * 0.95, 0], rot: [0, 0, a], w: 0.6 });
  }
  const z = thick / 2 + 0.003;
  b.circle(l, r * 0.7, { at: [0, 0, z], axis: "z", w: 0.5, seg: 40 });
  b.circle(l, r * 0.28, { at: [0, 0, z], axis: "z", w: 0.5, seg: 24 });
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU;
    b.line(l, [[cos(a) * r * 0.28, sin(a) * r * 0.28, z], [cos(a + 0.25) * r * 0.7, sin(a + 0.25) * r * 0.7, z]], { w: 0.6 });
    b.line(l, [[cos(a) * r * 0.28, sin(a) * r * 0.28, z], [cos(a - 0.25) * r * 0.7, sin(a - 0.25) * r * 0.7, z]], { w: 0.6 });
  }
  b.cyl(l, r * 0.14, thick + 0.03, { axis: "z", seg: 10, accent: accentHub ? TEAL : 0 });
}

/** A ring of clockwork: gears in mesh, dials ticking, escapements beating. */
export function exchange(shared: Shared): Machine {
  const b = new Builder();
  const B = b.base;
  const CY = 1.5;
  // Backplate: a guilloché ring holding it all.
  ring(b, B, 1.66, 36, 0.02, { at: [0, CY, -0.08], w: 0.5, col: L_FAINT });
  ring(b, B, 1.78, 48, 0.016, { at: [0, CY, -0.08], w: 0.5, col: L_FAINT });
  b.circle(B, 1.86, { at: [0, CY, -0.08], axis: "z", w: 0.8, seg: 120 });
  for (let i = 0; i < 60; i++) {
    const a = (i / 60) * TAU;
    b.line(B, [[cos(a) * 1.86, CY + sin(a) * 1.86, -0.08], [cos(a) * (i % 5 ? 1.91 : 1.98), CY + sin(a) * (i % 5 ? 1.91 : 1.98), -0.08]], { w: 0.5 });
  }
  const sun = b.link(B, [0, CY, 0]);
  gear(b, sun, 0.5, 24, 0.07);
  ring(b, sun, 0.2, 10, 0.08, { at: [0, 0, 0.04], w: 0.45 });
  const sats: Link[] = [];
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * TAU + Math.PI / 6;
    const G = b.link(B, [cos(a) * 0.74, CY + sin(a) * 0.74, k % 2 ? 0.02 : -0.02]);
    gear(b, G, 0.25, 12, 0.06, false);
    sats.push(G);
  }
  // Instruments on the outer ring: dials, escapements, balances.
  const hands: Link[] = [];
  const scapes: Array<[Link, Link]> = [];
  const balances: Link[] = [];
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * TAU;
    const c: V3 = [cos(a) * 1.3, CY + sin(a) * 1.3, 0];
    if (k % 3 === 0) {
      b.cyl(B, 0.27, 0.03, { at: c, axis: "z", seg: 32 });
      b.torus(B, 0.27, 0.012, { at: c, axis: "z", seg: 36 });
      for (let i = 0; i < 12; i++) {
        const q = (i / 12) * TAU;
        b.line(B, [[c[0] + cos(q) * 0.2, c[1] + sin(q) * 0.2, 0.018], [c[0] + cos(q) * (i % 3 ? 0.235 : 0.25), c[1] + sin(q) * (i % 3 ? 0.235 : 0.25), 0.018]], { w: i % 3 ? 0.5 : 0.9 });
      }
      const hh = b.link(B, [c[0], c[1], 0.02]);
      b.line(hh, [[0, -0.02, 0], [0, 0.13, 0]], { w: 1.6 });
      const mh = b.link(B, [c[0], c[1], 0.024]);
      b.line(mh, [[0, -0.03, 0], [0, 0.2, 0]], { w: 1.1, col: L_TEAL });
      b.cyl(B, 0.016, 0.02, { at: [c[0], c[1], 0.03], axis: "z", seg: 8, accent: TEAL });
      hands.push(hh, mh);
    } else if (k % 3 === 1) {
      const Wh = b.link(B, c);
      b.cyl(Wh, 0.17, 0.03, { axis: "z", seg: 20 });
      for (let i = 0; i < 15; i++) {
        const q = (i / 15) * TAU;
        b.box(Wh, 0.09, 0.016, 0.03, { at: [cos(q) * 0.2, sin(q) * 0.2, 0], rot: [0, 0, q + 0.55], w: 0.5 });
      }
      b.circle(Wh, 0.1, { at: [0, 0, 0.018], axis: "z", w: 0.5, seg: 24 });
      b.cyl(Wh, 0.03, 0.05, { axis: "z", seg: 8, accent: TEAL });
      const An = b.link(B, [c[0], c[1] + 0.3, 0.02]);
      b.line(An, [[-0.17, -0.1, 0], [0, 0, 0], [0.17, -0.1, 0]], { w: 1.6 });
      b.line(An, [[0, 0, 0], [0, 0.14, 0]], { w: 1 });
      b.cyl(An, 0.02, 0.03, { axis: "z", seg: 8 });
      scapes.push([Wh, An]);
    } else {
      const Ba = b.link(B, c);
      b.torus(Ba, 0.2, 0.014, { axis: "z", seg: 30 });
      b.line(Ba, [[-0.2, 0, 0], [0.2, 0, 0]], { w: 1.1 });
      b.line(Ba, [[0, -0.2, 0], [0, 0.2, 0]], { w: 1.1 });
      const spiral: V3[] = [];
      for (let i = 0; i <= 70; i++) {
        const q = (i / 70) * TAU * 3.5;
        spiral.push([cos(q) * (0.02 + i * 0.0021), sin(q) * (0.02 + i * 0.0021), 0.012]);
      }
      b.line(Ba, spiral, { w: 0.5, col: L_TEAL });
      b.cyl(Ba, 0.022, 0.04, { axis: "z", seg: 8 });
      balances.push(Ba);
    }
  }
  const m = b.build(shared);
  const tick = (t: number, rate: number) => {
    const n = Math.floor(t * rate);
    return n + smooth(Math.min(1, (t * rate - n) * 5));
  };
  m.animate = (t) => {
    const w = t * 0.22;
    sun.rotation.z = w;
    for (let k = 0; k < sats.length; k++) sats[k]!.rotation.z = -w * 2 + (k % 2 ? 0.26 : 0);
    hands[0]!.rotation.z = -t * 0.02;
    hands[1]!.rotation.z = -(tick(t, 1) / 60) * TAU;
    hands[2]!.rotation.z = -t * 0.031 + 2;
    hands[3]!.rotation.z = -(tick(t + 0.5, 1) / 60) * TAU + 1;
    scapes.forEach(([Wh, An], i) => {
      Wh.rotation.z = (-tick(t + i * 0.25, 2) / 30) * TAU;
      An.rotation.z = 0.13 * (Math.floor(t * 2 + i * 0.5) % 2 ? 1 : -1) * smooth(Math.min(1, ((t * 2 + i * 0.5) % 1) * 5) * 1);
    });
    balances.forEach((Ba, i) => {
      Ba.rotation.z = 1.5 * sin(t * 4.2 + i * 1.7);
    });
  };
  return m;
}

// --------------------------------------------------------------- the trustee

/** A vault door: its wheel turns, its bolts draw and throw. */
export function vault(shared: Shared): Machine {
  const b = new Builder();
  const B = b.base;
  const CY = 1.45;
  const R = 1.0;
  // Frame: four members round the opening, riveted.
  for (const s of [1, -1]) {
    b.box(B, 0.34, 2 * R + 0.9, 0.36, { at: [s * (R + 0.28), CY, -0.05] });
    b.box(B, 2 * R + 0.22, 0.34, 0.36, { at: [0, CY + s * (R + 0.28), -0.05] });
    for (let i = 0; i < 9; i++) {
      b.cyl(B, 0.022, 0.02, { at: [s * (R + 0.34), CY - 1.1 + i * 0.275, 0.14], axis: "z", seg: 6, w: 0.5 });
      b.cyl(B, 0.022, 0.02, { at: [-1.0 + i * 0.25, CY + s * (R + 0.34), 0.14], axis: "z", seg: 6, w: 0.5 });
    }
  }
  b.torus(B, R + 0.06, 0.03, { at: [0, CY, 0.12], axis: "z", seg: 60 });
  // The door, engraved like a seal.
  b.cyl(B, R, 0.2, { at: [0, CY, 0.16], axis: "z", seg: 56 });
  b.cyl(B, R * 0.86, 0.06, { at: [0, CY, 0.28], axis: "z", seg: 56 });
  const fz = 0.312;
  ring(b, B, 0.78, 36, 0.022, { at: [0, CY, fz], w: 0.5 });
  ring(b, B, 0.68, 28, 0.03, { at: [0, CY, fz], w: 0.5, col: L_FAINT });
  ring(b, B, 0.57, 20, 0.04, { at: [0, CY, fz], w: 0.5 });
  ring(b, B, 0.47, 16, 0.05, { at: [0, CY, fz], w: 0.5, col: L_TEAL });
  b.circle(B, 0.83, { at: [0, CY, fz], axis: "z", w: 0.7, seg: 90 });
  b.bolts(B, 0.925, 24, 0.02, { at: [0, CY, 0.265], axis: "z" });
  // Hinges.
  for (const dy of [0.5, -0.5]) {
    b.cyl(B, 0.09, 0.34, { at: [-R - 0.14, CY + dy, 0.2], seg: 14 });
    b.box(B, 0.5, 0.14, 0.06, { at: [-R + 0.14, CY + dy, 0.3] });
    b.bolts(B, 0.04, 4, 0.012, { at: [-R + 0.3, CY + dy, 0.335], axis: "z" });
  }
  // Bolts: eight bars that throw into the frame.
  const bars: Link[] = [];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + Math.PI / 8;
    const Br = b.link(B, [0, CY, 0.2], [0, 0, a]);
    b.cyl(Br, 0.045, 0.3, { at: [R - 0.02, 0, 0], axis: "x", seg: 10, accent: TEAL });
    b.box(Br, 0.5, 0.05, 0.03, { at: [0.6, 0, 0.115] });
    bars.push(Br);
  }
  // The wheel.
  const Wh = b.link(B, [0, CY, 0.34]);
  b.torus(Wh, 0.33, 0.026, { axis: "z", seg: 44 });
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU;
    b.cyl(Wh, 0.016, 0.3, { at: [cos(a) * 0.17, sin(a) * 0.17, 0], axis: "x", rot: [0, 0, a], seg: 8 });
    b.sph(Wh, 0.034, { at: [cos(a) * 0.36, sin(a) * 0.36, 0], seg: 8 });
  }
  b.cyl(Wh, 0.08, 0.1, { axis: "z", seg: 14, accent: TEAL });
  ring(b, Wh, 0.05, 8, 0.12, { at: [0, 0, 0.052], w: 0.45 });
  // The dial.
  const Di = b.link(B, [0.52, CY - 0.5, 0.32]);
  b.cyl(Di, 0.1, 0.04, { axis: "z", seg: 24 });
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * TAU;
    b.line(Di, [[cos(a) * 0.075, sin(a) * 0.075, 0.022], [cos(a) * (i % 5 ? 0.09 : 0.098), sin(a) * (i % 5 ? 0.09 : 0.098), 0.022]], { w: 0.5 });
  }
  b.cyl(Di, 0.035, 0.07, { axis: "z", seg: 10 });
  b.line(B, [[0.52, CY - 0.37, 0.345], [0.52, CY - 0.4, 0.345]], { w: 1.4, col: L_TEAL });

  const m = b.build(shared);
  const T = 12;
  m.animate = (t) => {
    const u = ((t + 3.0) % T) / T;
    // Dial works, wheel turns, bolts draw; hold; and back again.
    const open = smooth((u - 0.2) / 0.22) - smooth((u - 0.7) / 0.22);
    Wh.rotation.z = -open * TAU * 0.9;
    for (const Br of bars) {
      const a = Br.rotation.z;
      Br.position.set(-cos(a) * 0.14 * open, CY - sin(a) * 0.14 * open, 0.2);
    }
    const d = Math.min(1, u / 0.18);
    Di.rotation.z = TAU * (0.8 * smooth(d * 3) - 0.5 * smooth(d * 3 - 1) + 0.3 * smooth(d * 3 - 2)) + (u > 0.9 ? smooth((u - 0.9) * 10) * 1.5 : 0);
  };
  return m;
}

// -------------------------------------------------------------- the sentinel

/** A watch-head on a mast: the dish sweeps, the floor keeps the range. */
export function sentinel(shared: Shared): Machine {
  const b = new Builder();
  const B = b.base;
  // Range rings and bearings cut in the floor.
  for (let i = 0; i < 4; i++) ring(b, B, 0.9 + i * 0.62, 24 + i * 8, 0.02, { axis: "y", at: [0, 0.001, 0], w: 0.5, col: L_FAINT });
  for (let i = 0; i < 36; i++) {
    const a = (i / 36) * TAU;
    b.line(B, [[cos(a) * 0.5, 0.001, sin(a) * 0.5], [cos(a) * (i % 3 ? 0.6 : 2.9), 0.001, sin(a) * (i % 3 ? 0.6 : 2.9)]], { w: 0.45, col: L_FAINT });
  }
  for (const [x, z, ph] of [[1.5, 0.7, 0.1], [-1.1, 1.6, 0.5], [0.6, -2.0, 0.8], [-2.1, -0.6, 0.3]] as Array<[number, number, number]>) {
    b.sph(B, 0.035, { at: [x, 0.03, z], seg: 8, accent: LIGHT, phase: ph, edges: false });
    b.circle(B, 0.09, { at: [x, 0.002, z], w: 0.5, col: L_TEAL, seg: 20 });
  }
  // Mast.
  b.cyl(B, 0.38, 0.06, { at: [0, 0.03, 0], seg: 28 });
  b.bolts(B, 0.32, 10, 0.016, { at: [0, 0.065, 0] });
  b.taper(B, 0.3, 0.3, 0.16, 0.16, 1.2, { at: [0, 0.66, 0] });
  for (let i = 0; i < 5; i++) {
    const y = 0.14 + i * 0.22;
    const hw = 0.15 - i * 0.014 + 0.003;
    b.line(B, [[-hw, y, hw], [hw, y + 0.22, hw]], { w: 0.5 });
    b.line(B, [[hw, y, hw], [-hw, y + 0.22, hw]], { w: 0.5 });
  }
  b.cyl(B, 0.14, 0.1, { at: [0, 1.31, 0], seg: 18 });
  b.torus(B, 0.142, 0.012, { at: [0, 1.36, 0], accent: TEAL, seg: 24 });
  // The sweep on the floor follows the head.
  const Sw = b.link(B, [0, 0.003, 0]);
  for (let i = -8; i <= 0; i++) {
    const a = i * 0.045;
    b.line(Sw, [[sin(a) * 0.45, 0, cos(a) * 0.45], [sin(a) * 2.95, 0, cos(a) * 2.95]], { w: i === 0 ? 1.3 : 0.5, col: i === 0 ? L_TEAL : L_FAINT });
  }
  // Head: yoke, dish, eye.
  const Pn = b.link(B, [0, 1.38, 0]);
  b.box(Pn, 0.42, 0.14, 0.22, { at: [0, 0.07, 0] });
  for (const s of [1, -1]) b.box(Pn, 0.05, 0.4, 0.14, { at: [s * 0.24, 0.3, 0] });
  const Tl = b.link(Pn, [0, 0.42, 0]);
  b.cyl(Tl, 0.05, 0.56, { axis: "x", seg: 12 });
  const dish = new THREE.SphereGeometry(0.62, 26, 7, 0, TAU, 0, 0.8);
  dish.rotateX(-Math.PI / 2);
  b.add(Tl, dish, { at: [0, 0.12, 0.6], edges: false }, "y", 60);
  for (let i = 1; i <= 4; i++) {
    const th = (i / 4) * 0.8;
    b.circle(Tl, 0.62 * sin(th), { at: [0, 0.12, 0.6 - 0.62 * cos(th)], axis: "z", w: i === 4 ? 0.9 : 0.45, seg: 44 });
  }
  for (let k = 0; k < 12; k++) {
    const ph = (k / 12) * TAU;
    const pts: V3[] = [];
    for (let i = 0; i <= 6; i++) {
      const th = (i / 6) * 0.8;
      pts.push([0.62 * sin(th) * cos(ph), 0.12 + 0.62 * sin(th) * sin(ph), 0.6 - 0.62 * cos(th)]);
    }
    b.line(Tl, pts, { w: 0.4, col: L_FAINT });
  }
  for (let k = 0; k < 3; k++) {
    const ph = (k / 3) * TAU + 0.5;
    b.line(Tl, [[0.44 * cos(ph), 0.12 + 0.44 * sin(ph), 0.17], [0, 0.12, 0.52]], { w: 0.8 });
  }
  b.cyl(Tl, 0.04, 0.09, { at: [0, 0.12, 0.54], axis: "z", seg: 10, accent: TEAL });
  b.box(Tl, 0.16, 0.12, 0.2, { at: [0, -0.16, 0.06] });
  b.cyl(Tl, 0.045, 0.05, { at: [0, -0.16, 0.18], axis: "z", seg: 14, accent: TEAL });
  b.circle(Tl, 0.028, { at: [0, -0.16, 0.207], axis: "z", w: 0.5, seg: 16 });
  b.line(Tl, [[0.1, 0.0, -0.05], [0.14, 0.42, -0.12]], { w: 0.7 });
  b.sph(Tl, 0.012, { at: [0.14, 0.43, -0.12], seg: 6, accent: LIGHT, phase: 0.6, edges: false });

  const m = b.build(shared);
  m.animate = (t) => {
    const a = 1.25 * sin(t * 0.28);
    Pn.rotation.y = a;
    Sw.rotation.y = a;
    Tl.rotation.x = -0.14 + 0.08 * sin(t * 0.5);
  };
  return m;
}

// ----------------------------------------------------------------- the press

/**
 * A rose engine: the ornamental lathe that cuts guilloché. The work turns
 * and rocks against its rosette cams while the cutter creeps outward, so the
 * machine is drawing the brand's own pattern as you watch.
 */
export function press(shared: Shared): Machine {
  const b = new Builder();
  const B = b.base;
  // Bed on two cast legs.
  b.box(B, 3.0, 0.14, 0.7, { at: [0, 0.62, 0] });
  b.box(B, 2.8, 0.05, 0.5, { at: [0, 0.715, 0], w: 0.6 });
  for (const s of [1, -1]) {
    b.taper(B, 0.5, 0.74, 0.3, 0.62, 0.56, { at: [s * 1.15, 0.28, 0] });
    b.box(B, 0.62, 0.04, 0.82, { at: [s * 1.15, 0.02, 0] });
    for (let i = 0; i < 4; i++) b.line(B, [[s * 1.15 - 0.2 + i * 0.03, 0.06, 0.375 - i * 0.012], [s * 1.15 - 0.1 + i * 0.03, 0.52, 0.315 + i * 0.0]], { w: 0.45, col: L_FAINT });
    ring(b, B, 0.12, 8, 0.1, { at: [s * 1.15, 0.3, 0.346], w: 0.45 });
  }
  for (let i = 0; i < 28; i++) b.line(B, [[-1.35 + i * 0.1, 0.742, 0.2], [-1.35 + i * 0.1, 0.742, 0.25]], { w: 0.45 });
  b.line(B, [[-1.4, 0.742, 0.2], [1.4, 0.742, 0.2]], { w: 0.6, col: L_TEAL });

  // Headstock: rocks on its pivot, pushed by the cams.
  const Hs = b.link(B, [-0.5, 0.74, -0.05]);
  b.taper(Hs, 0.7, 0.5, 0.46, 0.4, 0.66, { at: [0, 0.33, -0.3] });
  b.cyl(Hs, 0.12, 0.9, { at: [0, 0.72, -0.26], axis: "z", seg: 16 });
  for (let i = 0; i < 4; i++) b.circle(Hs, 0.122, { at: [0, 0.72, -0.6 + i * 0.05], axis: "z", w: 0.45, seg: 20 });
  b.bolts(Hs, 0.26, 4, 0.02, { at: [0, 0.1, -0.048], axis: "z" });
  // Spindle: everything that turns.
  const Sp = b.link(Hs, [0, 0.72, 0]);
  // The rosette barrel: a stack of cams, each a different rose.
  const CAMS: Array<[number, number, number]> = [
    [0.3, 6, 0.07],
    [0.27, 8, 0.06],
    [0.24, 12, 0.05],
    [0.21, 16, 0.045],
    [0.18, 24, 0.04],
  ];
  CAMS.forEach(([r, k, amp], i) => {
    const z = -0.82 - i * 0.075;
    b.cyl(Sp, r * 0.9, 0.05, { at: [0, 0, z], axis: "z", seg: 24 });
    ring(b, Sp, r, k, amp, { at: [0, 0, z + 0.027], w: 0.55, col: i === 2 ? L_TEAL : L_INK });
    b.circle(Sp, r, { at: [0, 0, z - 0.027], axis: "z", scallop: [k, amp], w: 0.5, seg: k * 14 });
  });
  // Faceplate and the work: a disc of guilloché.
  b.cyl(Sp, 0.74, 0.07, { at: [0, 0, 0.16], axis: "z", seg: 60 });
  b.cyl(Sp, 0.66, 0.03, { at: [0, 0, 0.21], axis: "z", seg: 60 });
  b.bolts(Sp, 0.7, 8, 0.018, { at: [0, 0, 0.2], axis: "z" });
  const wz = 0.228;
  const WORK: Array<[number, number, number]> = [
    [0.1, 8, 0.16],
    [0.17, 12, 0.1],
    [0.235, 16, 0.075],
    [0.3, 16, 0.065],
    [0.365, 24, 0.05],
    [0.43, 24, 0.045],
    [0.495, 32, 0.036],
    [0.56, 32, 0.032],
    [0.62, 40, 0.026],
  ];
  for (const [r, k, amp] of WORK) {
    ring(b, Sp, r, k, amp, { at: [0, 0, wz], w: 0.55 });
    b.circle(Sp, r + amp * r * 0.2, { at: [0, 0, wz], axis: "z", scallop: [k, amp * 0.5], w: 0.4, col: L_FAINT, seg: k * 14 });
  }
  b.cyl(Sp, 0.035, 0.05, { at: [0, 0, 0.24], axis: "z", seg: 10, accent: TEAL });
  // The ring being cut, drawn in teal at the cutter's radius.
  const Cut = b.link(Sp, [0, 0, wz + 0.002]);
  ring(b, Cut, 1, 24, 0.045, { w: 1.2, col: L_TEAL });

  // Drive: a flywheel behind, belted to the spindle.
  const Fw = b.link(B, [-1.55, 1.1, -0.6]);
  b.cyl(Fw, 0.46, 0.07, { axis: "z", seg: 36 });
  b.torus(Fw, 0.46, 0.03, { axis: "z", seg: 40 });
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU;
    b.line(Fw, [[cos(a) * 0.08, sin(a) * 0.08, 0.04], [cos(a) * 0.43, sin(a) * 0.43, 0.04]], { w: 1.1 });
  }
  b.cyl(Fw, 0.07, 0.12, { axis: "z", seg: 10, accent: TEAL });
  b.cyl(Fw, 0.02, 0.14, { at: [0.3, 0, 0.1], axis: "z", seg: 8 });
  b.taper(B, 0.3, 0.3, 0.14, 0.2, 1.1, { at: [-1.55, 0.55, -0.72] });
  b.line(B, [[-1.55, 1.56, -0.56], [-0.5, 1.585, -0.56]], { w: 0.9 });
  b.line(B, [[-1.55, 0.64, -0.56], [-0.5, 1.345, -0.56]], { w: 0.9 });

  // Cross-slide and cutter.
  b.box(B, 1.0, 0.1, 0.46, { at: [0.52, 0.79, 0.18] });
  for (let i = 0; i < 18; i++) b.line(B, [[0.08 + i * 0.05, 0.842, 0.36], [0.08 + i * 0.05, 0.842, 0.4]], { w: 0.4 });
  const Sl = b.link(B, [0.7, 0.84, 0.3]);
  b.box(Sl, 0.4, 0.09, 0.32, { at: [0.05, 0.045, 0] });
  b.box(Sl, 0.16, 0.5, 0.16, { at: [0.1, 0.34, 0.02] });
  b.box(Sl, 0.2, 0.14, 0.2, { at: [0.1, 0.62, 0.02] });
  b.cyl(Sl, 0.03, 0.06, { at: [0.1, 0.72, 0.02], seg: 8, accent: TEAL });
  // Tool bar reaching to the face of the work.
  b.box(Sl, 0.52, 0.045, 0.045, { at: [-0.2, 0.62, -0.06] });
  b.taper(Sl, 0.02, 0.04, 0.06, 0.045, 0.1, { at: [-0.5, 0.62, -0.06], rot: [0, 0, Math.PI / 2], accent: TEAL });
  const Hw = b.link(Sl, [0.27, 0.045, 0]);
  b.torus(Hw, 0.1, 0.012, { axis: "x", seg: 24 });
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * TAU;
    b.line(Hw, [[0, 0, 0], [0, cos(a) * 0.1, sin(a) * 0.1]], { w: 0.9 });
  }
  b.cyl(Hw, 0.014, 0.07, { at: [0.04, 0.1, 0], axis: "x", seg: 6 });
  // The rubber: a follower riding the cams.
  b.taper(B, 0.12, 0.12, 0.07, 0.07, 0.72, { at: [-0.06, 1.1, -0.98] });
  b.cyl(B, 0.04, 0.3, { at: [-0.2, 1.46, -0.98], axis: "x", seg: 8, accent: TEAL });

  const m = b.build(shared);
  const T = 26;
  m.animate = (t) => {
    const w = t * 0.35;
    Sp.rotation.z = w;
    Fw.rotation.z = w * 1.6;
    // The rock: the 12-lobe cam sets it, so the head nods twelve times a turn.
    Hs.rotation.z = 0.012 * sin(12 * w);
    const u = (t % T) / T;
    const r = 0.1 + 0.52 * smooth(u * 1.15);
    Cut.scale.setScalar(r);
    // The cutter keeps station at that radius, to the right of the centre.
    Sl.position.x = r + 0.06;
    Hw.rotation.x = -t * 0.9;
  };
  return m;
}
