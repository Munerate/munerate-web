/**
 * The world city: one imagined skyline in which every building has its own
 * character — tiered towers with upturned eaves, stepped temple-pyramids,
 * battered pylons and obelisks, domes and slender balconied towers, a
 * colonnade and a spire, curvilinear temple towers, an earthen tower with
 * its beams, glass slabs, a diagrid, a twist — fused by long flowing
 * ribbons cut from the same curve family as the page's band, so the city
 * reads as one grown thing that belongs to the guilloché.
 *
 * Every form is an archetype drawn from a vocabulary, never a likeness of a
 * particular building. Nothing here is named.
 *
 * Two drawables: the static city (everything merged, nearest to farthest)
 * and the swarm — every mover in the sky, on the rails and on the lift
 * guides, posed from one texture. Six draw calls in all.
 */
import * as THREE from "three";
import { Builder, L_FAINT, L_HAIR, L_INK, L_TEAL, LIGHT, TEAL, type Drawable, type Link, type Machine, type Opt, type Raw, type Shared, type V3 } from "./engrave";
import { Swarm, type Mover, type Pose } from "./swarm";

const TAU = Math.PI * 2;
const PI = Math.PI;
const SQ = Math.SQRT2;
const sin = Math.sin;
const cos = Math.cos;
const clamp = (x: number, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const smooth = (x: number) => {
  const t = clamp(x);
  return t * t * (3 - 2 * t);
};
const rnd = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};
/** The field's band: two harmonics a golden ratio apart, stepped in phase. */
const band = (x: number, ph: number) => 0.6 * sin(x + ph) + 0.35 * sin(2.618 * x + 1.7 * ph);

type P2 = [number, number];
/** min x, max x, min z, max z, top. */
type Obstacle = [number, number, number, number, number];

/** Make a closed (or nearly closed) mesh face outward, and give it normals. */
function outward(g: THREE.BufferGeometry): THREE.BufferGeometry {
  const p = g.getAttribute("position") as THREE.BufferAttribute;
  const ix = g.getIndex();
  const n = ix ? ix.count : p.count;
  const at = (i: number) => (ix ? ix.getX(i) : i);
  g.computeBoundingBox();
  const c = g.boundingBox!.getCenter(new THREE.Vector3());
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const d = new THREE.Vector3();
  let vol = 0;
  for (let i = 0; i < n; i += 3) {
    a.fromBufferAttribute(p, at(i)).sub(c);
    b.fromBufferAttribute(p, at(i + 1)).sub(c);
    d.fromBufferAttribute(p, at(i + 2)).sub(c);
    vol += a.dot(b.cross(d));
  }
  if (vol < 0) {
    for (let i = 0; i < n; i += 3) {
      if (ix) {
        const t = ix.getX(i + 1);
        ix.setX(i + 1, ix.getX(i + 2));
        ix.setX(i + 2, t);
      } else {
        a.fromBufferAttribute(p, i + 1);
        b.fromBufferAttribute(p, i + 2);
        p.setXYZ(i + 1, b.x, b.y, b.z);
        p.setXYZ(i + 2, a.x, a.y, a.z);
      }
    }
  }
  g.computeVertexNormals();
  return g;
}

interface LatheOpt extends Opt {
  ry?: number;
  sx?: number;
  sz?: number;
  facet?: boolean;
  /** Shift in x and z per unit of height. */
  lean?: P2;
  edgeAngle?: number;
}

/** One building plot: a local frame with its own scale and pen weight. */
class Lot {
  constructor(
    readonly b: Builder,
    readonly X: number,
    readonly Z: number,
    readonly s: number,
    readonly lw: number,
    private readonly obstacles: Obstacle[],
  ) {}

  get B(): Link {
    return this.b.base;
  }

  p(x: number, y: number, z: number): V3 {
    return [this.X + x * this.s, y * this.s, this.Z + z * this.s];
  }

  /** Record a footprint the traffic must clear. */
  note(x: number, z: number, hw: number, hd: number, top: number): void {
    const s = this.s;
    this.obstacles.push([this.X + (x - hw) * s, this.X + (x + hw) * s, this.Z + (z - hd) * s, this.Z + (z + hd) * s, top * s]);
  }

  private opt(o: Opt & { ry?: number }, at: V3): Opt {
    return { accent: o.accent, phase: o.phase, edges: o.edges, w: (o.w ?? 1) * this.lw, at, rot: [0, o.ry ?? 0, 0] };
  }

  /** A box standing on (x, y, z). */
  box(w: number, h: number, d: number, x = 0, y = 0, z = 0, o: Opt & { ry?: number } = {}): void {
    const s = this.s;
    this.b.box(this.B, w * s, h * s, d * s, this.opt(o, this.p(x, y + h / 2, z)));
    this.note(x, z, w / 2, d / 2, y + h);
  }

  /** A battered block standing on (x, y, z); `lean` shifts its top. */
  taper(xb: number, zb: number, xt: number, zt: number, h: number, x = 0, y = 0, z = 0, o: Opt & { lean?: P2 } = {}): void {
    const s = this.s;
    const lean = o.lean ?? [0, 0];
    this.b.taper(this.B, xb * s, zb * s, xt * s, zt * s, h * s, { ...this.opt(o, this.p(x, y + h / 2, z)), lean: [lean[0] * s, lean[1] * s] });
    this.note(x, z, Math.max(xb, xt) / 2, Math.max(zb, zt) / 2, y + h);
  }

  cyl(r: number, h: number, x = 0, y = 0, z = 0, o: Opt & { seg?: number; rTop?: number; ry?: number } = {}): void {
    const s = this.s;
    this.b.cyl(this.B, r * s, h * s, { ...this.opt(o, this.p(x, y + h / 2, z)), seg: o.seg ?? 12, rTop: o.rTop === undefined ? undefined : o.rTop * s });
    this.note(x, z, r, r, y + h);
  }

  /** A profile [radius, height] turned about the vertical. */
  lathe(prof: P2[], seg: number, x = 0, y = 0, z = 0, o: LatheOpt = {}): void {
    const s = this.s;
    let g: THREE.BufferGeometry = new THREE.LatheGeometry(
      prof.map(([r, yy]) => new THREE.Vector2(Math.max(0.0005, r) * s, yy * s)),
      seg,
    );
    if (o.facet) g = g.toNonIndexed();
    if (o.ry) g.rotateY(o.ry);
    g.scale(o.sx ?? 1, 1, o.sz ?? 1);
    if (o.lean) {
      const p = g.getAttribute("position") as THREE.BufferAttribute;
      for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) + p.getY(i) * o.lean[0], p.getY(i), p.getZ(i) + p.getY(i) * o.lean[1]);
    }
    outward(g);
    this.b.add(this.B, g, this.opt(o, this.p(x, y, z)), "y", o.edgeAngle ?? 26);
    let rm = 0;
    let top = 0;
    for (const [r, yy] of prof) {
      rm = Math.max(rm, r);
      top = Math.max(top, yy);
    }
    this.note(x, z, rm * (o.sx ?? 1), rm * (o.sz ?? 1), y + top);
  }

  /** Any geometry modelled in local units about its own origin. */
  geo(g: THREE.BufferGeometry, x = 0, y = 0, z = 0, o: Opt = {}, edgeAngle = 26): void {
    g.scale(this.s, this.s, this.s);
    this.b.add(this.B, g, this.opt(o, this.p(x, y, z)), "y", edgeAngle);
  }

  line(pts: V3[], w = 0.5, col = L_INK, closed = false): void {
    this.b.line(
      this.B,
      pts.map((q) => this.p(q[0], q[1], q[2])),
      { w: w * this.lw, col, closed },
    );
  }

  /** A ring in the horizontal plane (or facing the viewer with `front`). */
  ring(r: number, x: number, y: number, z: number, o: { w?: number; col?: number; front?: boolean; seg?: number; sz?: number; scallop?: P2; turn?: number } = {}): void {
    const seg = o.seg ?? 28;
    const pts: V3[] = [];
    for (let i = 0; i < seg; i++) {
      const a = (i / seg) * TAU + (o.turn ?? 0);
      const rr = o.scallop ? r * (1 + o.scallop[1] * cos(o.scallop[0] * a)) : r;
      pts.push(o.front ? [x + cos(a) * rr, y + sin(a) * rr, z] : [x + cos(a) * rr, y, z + sin(a) * rr * (o.sz ?? 1)]);
    }
    this.line(pts, o.w ?? 0.5, o.col ?? L_INK, true);
  }

  /** Floor lines on the front and right faces of a block. */
  floors(w: number, h: number, d: number, x: number, y: number, z: number, n: number, col = L_FAINT, wt = 0.4): void {
    for (let i = 1; i < n; i++) {
      const yy = y + (h * i) / n;
      this.line(
        [
          [x - w / 2, yy, z + d / 2],
          [x + w / 2, yy, z + d / 2],
          [x + w / 2, yy, z - d / 2],
        ],
        wt,
        col,
      );
    }
  }

  /** Vertical piers on the front face of a block. */
  piers(w: number, h: number, d: number, x: number, y: number, z: number, n: number, col = L_INK, wt = 0.4): void {
    for (let i = 1; i < n; i++) {
      const xx = x - w / 2 + (w * i) / n;
      this.line(
        [
          [xx, y + 0.02, z + d / 2],
          [xx, y + h - 0.02, z + d / 2],
        ],
        wt,
        i % 2 ? col : L_FAINT,
      );
    }
  }

  /** One arch drawn on a face at depth z: round, or pointed from two arcs. */
  arch(cx: number, y: number, z: number, w: number, h: number, pointed: boolean, wt = 0.5, col = L_INK): void {
    const rise = pointed ? w * 0.866 : w / 2;
    const hs = Math.max(y, y + h - rise);
    const pts: V3[] = [[cx - w / 2, y, z]];
    const n = 8;
    if (pointed) {
      for (let i = 0; i <= n; i++) {
        const a = PI - (i / n) * (PI / 3);
        pts.push([cx + w / 2 + w * cos(a), hs + w * sin(a), z]);
      }
      for (let i = n; i >= 0; i--) {
        const a = (i / n) * (PI / 3);
        pts.push([cx - w / 2 + w * cos(a), hs + w * sin(a), z]);
      }
    } else {
      for (let i = 0; i <= n * 2; i++) {
        const a = PI - (i / (n * 2)) * PI;
        pts.push([cx + (w / 2) * cos(a), hs + (w / 2) * sin(a), z]);
      }
    }
    pts.push([cx + w / 2, y, z]);
    this.line(pts, wt, col);
  }

  /** Strands wound about the vertical: a diagrid, or the weave on a fluid tower. */
  helix(rf: (t: number) => number, h: number, x: number, y: number, z: number, o: { n: number; turns: number; sx?: number; sz?: number; lean?: P2; w?: number; col?: number; seg?: number }): void {
    const seg = o.seg ?? 36;
    const lean = o.lean ?? [0, 0];
    for (let j = 0; j < o.n; j++) {
      const pts: V3[] = [];
      for (let i = 0; i <= seg; i++) {
        const t = i / seg;
        const a = (j / o.n) * TAU + o.turns * TAU * t;
        const r = rf(t);
        pts.push([x + cos(a) * r * (o.sx ?? 1) + lean[0] * t * h, y + t * h, z + sin(a) * r * (o.sz ?? 1) + lean[1] * t * h]);
      }
      this.line(pts, o.w ?? 0.45, o.col ?? L_INK);
    }
  }

  /** A guilloché braid on a face: the screen wall. `upright` runs it vertically. */
  braid(w: number, h: number, x: number, y: number, z: number, o: { n?: number; waves?: number; upright?: boolean; w?: number; side?: boolean } = {}): void {
    const n = o.n ?? 7;
    const waves = o.waves ?? 3;
    const seg = Math.round(waves * 22);
    for (let j = 0; j < n; j++) {
      const ph = (j / n) * TAU;
      const pts: V3[] = [];
      for (let i = 0; i <= seg; i++) {
        const u = i / seg;
        const v = band(u * waves * TAU, ph) / 0.95;
        const along = o.upright ? y + u * h : x - w / 2 + u * w;
        const across = o.upright ? x + (v * w) / 2 * 0.9 : y + h / 2 + (v * h) / 2 * 0.9;
        const q: V3 = o.upright ? [across, along, z] : [along, across, z];
        // On a side face the braid runs in depth instead of across.
        pts.push(o.side ? [x, q[1], z + (q[0] - x)] : q);
      }
      this.line(pts, o.w ?? 0.42, j % 2 ? L_FAINT : L_INK);
    }
  }
}

// ------------------------------------------------------------ the vocabulary

/** A hipped roof with a concave sweep and turned-up corners. */
function eave(L: Lot, hw: number, hd: number, rise: number, x: number, y: number, z: number, top = 0.5): void {
  const prof: P2[] = [
    [1.0, 0.13],
    [0.94, 0.05],
    [0.85, 0.0],
    [0.74, 0.07],
    [0.64, 0.25],
    [0.56, 0.55],
    [top, 1.0],
  ];
  L.lathe(
    prof.map(([r, yy]) => [r * SQ, yy * rise] as P2),
    4,
    x,
    y,
    z,
    { ry: PI / 4, sx: hw, sz: hd, facet: true },
  );
  for (const sx of [-1, 1])
    for (const sz of [-1, 1])
      L.line(
        [
          [x + sx * hw * 0.94, y + rise * 0.06, z + sz * hd * 0.94],
          [x + sx * hw, y + rise * 0.14, z + sz * hd],
          [x + sx * (hw + rise * 0.1), y + rise * 0.32, z + sz * (hd + rise * 0.1)],
        ],
        0.6,
      );
}

function finial(L: Lot, y: number, h: number, x = 0, z = 0): void {
  L.cyl(0.022, h, x, y, z, { seg: 6, edges: false });
  for (let i = 0; i < 3; i++) L.ring(0.06 - i * 0.014, x, y + h * (0.3 + i * 0.2), z, { w: 0.45, seg: 10 });
  L.line(
    [
      [x, y + h, z],
      [x, y + h * 1.35, z],
    ],
    0.5,
  );
}

/** East Asian: a tiered tower with upturned eaves. Returns its roof height. */
function pagoda(L: Lot, tiers: number, w: number, th: number, y0 = 0): number {
  let y = y0;
  if (!y0) {
    L.box(w * 1.7, 0.1, w * 1.7);
    y = 0.1;
  }
  for (let k = 0; k < tiers; k++) {
    const wk = w * Math.max(0.42, 1 - 0.085 * k);
    const bh = th * 0.6;
    L.box(wk, bh, wk, 0, y, 0);
    L.piers(wk, bh, wk, 0, y, 0, 5);
    y += bh;
    eave(L, wk * 0.84, wk * 0.84, th * 0.5, 0, y, 0, 0.56);
    y += th * 0.5 * 0.8;
  }
  finial(L, y + th * 0.08, th * 0.9);
  return y;
}

/** East Asian: a gate of posts, lintels and three small roofs. */
function gate(L: Lot): void {
  const posts: Array<[number, number]> = [
    [-1.15, 1.0],
    [-0.42, 1.36],
    [0.42, 1.36],
    [1.15, 1.0],
  ];
  for (const [x, h] of posts) {
    L.box(0.1, h, 0.1, x, 0, 0);
    L.box(0.2, 0.1, 0.24, x, 0, 0);
  }
  L.box(2.5, 0.08, 0.08, 0, 0.78, 0);
  L.box(2.5, 0.06, 0.08, 0, 0.92, 0);
  L.box(0.96, 0.08, 0.08, 0, 1.2, 0);
  L.box(0.6, 0.16, 0.03, 0, 0.99, 0, { w: 0.6 });
  eave(L, 0.5, 0.17, 0.16, -0.79, 1.0, 0, 0.3);
  eave(L, 0.5, 0.17, 0.16, 0.79, 1.0, 0, 0.3);
  eave(L, 0.66, 0.2, 0.2, 0, 1.36, 0, 0.3);
}

/** East Asian: a hall with a sweeping double roof on a terrace. */
function hall(L: Lot, w: number): void {
  const d = w * 0.5;
  L.box(w * 1.3, 0.12, d * 1.7);
  L.box(w * 1.15, 0.1, d * 1.45, 0, 0.12, 0);
  for (let i = 0; i < 5; i++) L.line([[-0.16, 0.04 + i * 0.045, d * 0.85 - i * 0.03], [0.16, 0.04 + i * 0.045, d * 0.85 - i * 0.03]], 0.4, L_FAINT);
  const n = 8;
  for (let i = 0; i < n; i++) L.cyl(0.03, 0.46, -w / 2 + (w * i) / (n - 1), 0.22, d / 2, { seg: 6, w: 0.6 });
  L.box(w * 0.9, 0.46, d * 0.7, 0, 0.22, 0);
  L.box(w * 1.04, 0.06, d * 1.1, 0, 0.68, 0);
  eave(L, w * 0.66, d * 0.86, 0.3, 0, 0.74, 0, 0.62);
  L.box(w * 0.72, 0.16, d * 0.66, 0, 0.96, 0);
  eave(L, w * 0.56, d * 0.7, 0.42, 0, 1.12, 0, 0.42);
  L.box(w * 0.5, 0.05, 0.05, 0, 1.53, 0);
  for (const sx of [-1, 1]) L.line([[sx * w * 0.25, 1.58, 0], [sx * w * 0.3, 1.6, 0], [sx * w * 0.33, 1.7, 0]], 0.6);
}

/** Mesoamerican: terraces, a central stair, a temple and its roof comb. */
function stepPyramid(L: Lot, n: number, w: number, h: number, temple = true): number {
  const th = h / n;
  let wk = w;
  for (let k = 0; k < n; k++) {
    const wt = wk - w * 0.05;
    L.taper(wk, wk, wt, wt, th, 0, k * th, 0);
    L.line([[-wk / 2, k * th + th * 0.55, wk / 2 - w * 0.012], [wk / 2, k * th + th * 0.55, wk / 2 - w * 0.012]], 0.35, L_FAINT);
    wk = wt - (w * 0.62) / n;
  }
  const topW = wk + (w * 0.62) / n;
  const run = (w - topW) / 2;
  const sw = w * 0.16;
  L.taper(sw, 0.06, sw, 0.06, h, 0, 0, w / 2 + 0.02, { lean: [0, -run] });
  for (let i = 1; i < n * 3; i++) {
    const t = i / (n * 3);
    L.line([[-sw / 2, t * h, w / 2 + 0.055 - t * run], [sw / 2, t * h, w / 2 + 0.055 - t * run]], 0.3, L_FAINT);
  }
  if (!temple) return h;
  const tw = topW * 0.62;
  L.box(tw, th * 0.9, tw * 0.8, 0, h, 0);
  L.line([[-tw * 0.14, h, tw * 0.4], [-tw * 0.14, h + th * 0.6, tw * 0.4], [tw * 0.14, h + th * 0.6, tw * 0.4], [tw * 0.14, h, tw * 0.4]], 0.5);
  L.box(tw * 1.1, th * 0.14, tw * 0.9, 0, h + th * 0.9, 0);
  L.box(tw * 0.8, th * 0.9, 0.05, 0, h + th * 1.04, 0);
  L.piers(tw * 0.8, th * 0.9, 0.05, 0, h + th * 1.04, 0, 6);
  return h + th * 1.94;
}

/** Mesoamerican: the stepped form stretched into a tower. */
function stepTower(L: Lot, w: number, h: number): void {
  const rises = [0.27, 0.2, 0.15, 0.12, 0.1, 0.08, 0.05];
  let y = 0;
  rises.forEach((r, k) => {
    const wk = w * (1 - 0.115 * k);
    const hh = r * h;
    L.taper(wk, wk * 0.8, wk * 0.95, wk * 0.76, hh, 0, y, 0);
    L.floors(wk * 0.95, hh, wk * 0.76, 0, y, 0, Math.max(2, Math.round(hh / 0.16)));
    // The stair, read as a recessed band up the middle of every tier.
    for (const sx of [-1, 1]) L.line([[sx * w * 0.09, y, wk * 0.4], [sx * w * 0.09, y + hh, wk * 0.38]], 0.5);
    y += hh;
  });
  const wk = w * 0.3;
  L.box(wk, h * 0.03, wk * 0.6, 0, y, 0);
  for (const x of [-1, 0, 1]) L.box(wk * 0.16, h * 0.06, 0.04, x * wk * 0.3, y + h * 0.03, 0, { w: 0.6 });
}

/** Egyptian: two battered towers and the portal between them. */
function pylon(L: Lot, w: number, h: number, z = 0, y = 0): void {
  const d = w * 0.22;
  for (const sx of [-1, 1]) {
    const x = sx * w * 0.28;
    L.taper(w * 0.44, d, w * 0.37, d * 0.66, h, x, y, z);
    L.taper(w * 0.37, d * 0.66, w * 0.42, d * 0.8, h * 0.05, x, y + h, z);
    for (const m of [-0.1, 0.1])
      L.line([[x + m * w, y, z + d / 2 + 0.01], [x + m * w * 0.92, y + h * 1.22, z + d * 0.36]], 0.4);
    for (let i = 1; i < 5; i++) L.line([[x - w * 0.2, y + (h * i) / 5, z + d * (0.5 - 0.034 * i)], [x + w * 0.2, y + (h * i) / 5, z + d * (0.5 - 0.034 * i)]], 0.3, L_FAINT);
  }
  L.box(w * 0.16, h * 0.62, d * 0.6, 0, y, z);
  L.box(w * 0.2, h * 0.04, d * 0.7, 0, y + h * 0.62, z);
  L.line([[-w * 0.045, y, z + d * 0.31], [-w * 0.045, y + h * 0.5, z + d * 0.31], [w * 0.045, y + h * 0.5, z + d * 0.31], [w * 0.045, y, z + d * 0.31]], 0.5);
}

function obelisk(L: Lot, h: number, x = 0, z = 0): void {
  L.box(0.3, 0.08, 0.3, x, 0, z);
  L.taper(0.17, 0.17, 0.1, 0.1, h * 0.9, x, 0.08, z);
  L.cyl(0.05 * SQ, h * 0.1, x, 0.08 + h * 0.9, z, { seg: 4, rTop: 0, ry: PI / 4 });
}

/** Egyptian: a hall of papyrus-headed columns under a flat roof. */
function hypostyle(L: Lot, w: number, h: number): void {
  const d = w * 0.5;
  L.box(w * 1.12, 0.07, d * 1.3);
  const nx = 7;
  for (let i = 0; i < nx; i++)
    for (const [z, tall] of [
      [d / 2, 1],
      [0, 1.24],
    ] as P2[]) {
      const x = -w / 2 + (w * i) / (nx - 1);
      const ch = h * tall;
      L.cyl(0.052, ch * 0.8, x, 0.07, z, { seg: 8, rTop: 0.044, w: 0.6 });
      L.cyl(0.044, ch * 0.2, x, 0.07 + ch * 0.8, z, { seg: 8, rTop: 0.1, w: 0.6 });
    }
  L.box(w * 1.06, 0.08, 0.2, 0, 0.07 + h, d / 2);
  L.box(w * 1.06, 0.08, 0.26, 0, 0.07 + h * 1.24, 0);
  L.taper(w * 1.06, 0.26, w * 1.12, 0.32, 0.05, 0, 0.15 + h * 1.24, 0);
  L.box(w * 1.0, h * 0.94, 0.08, 0, 0.07, -d / 2);
}

/** Egyptian: a clean pyramid with its courses. */
function pyramid(L: Lot, w: number, h: number): void {
  L.cyl((w / 2) * SQ, h, 0, 0, 0, { seg: 4, rTop: 0, ry: PI / 4 });
  const n = Math.round(h / 0.16);
  for (let i = 1; i < n; i++) {
    const t = i / n;
    const e = (w / 2) * (1 - t);
    L.line([[-e, t * h, e], [e, t * h, e], [e, t * h, -e]], 0.3, L_FAINT);
  }
}

/** Egyptian: a pylon-fronted high-rise. */
function pylonTower(L: Lot, w: number, h: number): void {
  const d = w * 0.7;
  L.taper(w, d, w * 0.74, d * 0.74, h, 0, 0, 0);
  L.taper(w * 0.74, d * 0.74, w * 0.9, d * 0.9, h * 0.035, 0, h, 0);
  L.box(w * 0.9, h * 0.012, d * 0.9, 0, h * 1.035, 0);
  const n = Math.round(h / 0.2);
  for (let i = 2; i < n; i++) {
    const t = i / n;
    const e = 1 - 0.26 * t;
    L.line([[(-w / 2) * e, t * h, (d / 2) * e], [(w / 2) * e, t * h, (d / 2) * e], [(w / 2) * e, t * h, (-d / 2) * e]], 0.3, L_FAINT);
  }
  for (const m of [-0.24, -0.08, 0.08, 0.24]) L.line([[m * w, h * 0.3, d / 2 - d * 0.039], [m * w * 0.78, h * 0.96, d * 0.375]], 0.45);
  pylon(L, w * 1.25, h * 0.24, d / 2 + 0.1);
}

function minaret(L: Lot, x: number, z: number, h: number, r: number): void {
  L.cyl(r, h * 0.56, x, 0, z, { seg: 8, rTop: r * 0.86, w: 0.7 });
  L.cyl(r * 1.9, h * 0.025, x, h * 0.56, z, { seg: 10, w: 0.6 });
  L.ring(r * 1.9, x, h * 0.62, z, { w: 0.4, seg: 12 });
  L.cyl(r * 0.74, h * 0.2, x, h * 0.585, z, { seg: 8, w: 0.7 });
  L.cyl(r * 1.5, h * 0.02, x, h * 0.785, z, { seg: 10, w: 0.6 });
  L.cyl(r * 0.56, h * 0.1, x, h * 0.805, z, { seg: 8, w: 0.7 });
  L.cyl(r * 0.7, h * 0.095, x, h * 0.905, z, { seg: 8, rTop: 0 });
  L.line([[x, h, z], [x, h * 1.05, z]], 0.5);
}

const DOME = {
  pointed: (t: number): P2 => [1 - Math.pow(t, 2.2), 1.2 * t],
  onion: (t: number): P2 => [(1 + 0.24 * sin(PI * Math.min(1, t / 0.55))) * Math.pow(1 - smooth((t - 0.28) / 0.72), 1.25), 1.55 * t],
  round: (t: number): P2 => [Math.pow(cos((t * PI) / 2), 0.9), 1.12 * sin((t * PI) / 2)],
  low: (t: number): P2 => [cos((t * PI) / 2), 0.82 * sin((t * PI) / 2)],
};

function dome(L: Lot, kind: keyof typeof DOME, r: number, x: number, y: number, z: number, o: { seg?: number; ribs?: number } = {}): number {
  const n = 12;
  const prof: P2[] = [];
  for (let i = 0; i <= n; i++) {
    const [rr, yy] = DOME[kind](i / n);
    prof.push([rr * r, yy * r]);
  }
  L.lathe(prof, o.seg ?? 16, x, y, z, { edgeAngle: 50 });
  const ribs = o.ribs ?? 8;
  for (let j = 0; j < ribs; j++) {
    const a = (j / ribs) * TAU + 0.2;
    L.line(prof.map(([rr, yy]) => [x + cos(a) * rr, y + yy, z + sin(a) * rr] as V3), 0.4, j % 2 ? L_FAINT : L_INK);
  }
  return y + prof[n]![1];
}

/** Islamic: a domed hall behind a pointed arcade, with slender towers. */
function domeHall(L: Lot, w: number, h: number, kind: "pointed" | "onion", towers: boolean): void {
  const bh = h * 0.36;
  L.box(w, bh, w * 0.9);
  const n = 6;
  for (let i = 0; i < n; i++) {
    if (i === 2 || i === 3) continue;
    L.arch(-w / 2 + (w * (i + 0.5)) / n, 0.02, w * 0.45, (w / n) * 0.7, bh * 0.72, true, 0.5);
  }
  L.box(w * 0.34, bh * 1.22, 0.07, 0, 0, w * 0.46);
  L.arch(0, 0.02, w * 0.5, w * 0.22, bh * 1.02, true, 0.6);
  L.line([[-w / 2, bh * 0.86, w * 0.45], [w / 2, bh * 0.86, w * 0.45], [w / 2, bh * 0.86, -w * 0.45]], 0.35, L_FAINT);
  L.cyl(w * 0.34, h * 0.09, 0, bh, 0, { seg: 8 });
  L.cyl(w * 0.3, h * 0.08, 0, bh + h * 0.09, 0, { seg: 16, w: 0.6 });
  const top = dome(L, kind, w * (kind === "onion" ? 0.27 : 0.3), 0, bh + h * 0.17, 0);
  L.line([[0, top, 0], [0, top + h * 0.1, 0]], 0.55);
  L.ring(0.03, 0, top + h * 0.07, 0, { front: true, seg: 8, w: 0.45 });
  if (towers) for (const sx of [-1, 1]) minaret(L, sx * w * 0.58, w * 0.4, h * 1.08, w * 0.045);
}

/** Islamic: a lattice screen wall. The lattice is guilloché. */
function screenWall(L: Lot, w: number, h: number): void {
  L.box(w, h, 0.12);
  L.box(w * 1.03, 0.08, 0.18);
  L.braid(w * 0.42, h * 0.74, -w * 0.27, h * 0.14, 0.06, { n: 8, waves: 2.5 });
  L.braid(w * 0.42, h * 0.74, w * 0.27, h * 0.14, 0.06, { n: 8, waves: 2.5 });
  for (const x of [-w * 0.27, w * 0.27]) L.line([[x - w * 0.21, h * 0.14, 0.06], [x - w * 0.21, h * 0.88, 0.06], [x + w * 0.21, h * 0.88, 0.06], [x + w * 0.21, h * 0.14, 0.06]], 0.5, L_INK, true);
  L.arch(0, 0.08, 0.06, w * 0.07, h * 0.7, true, 0.6);
  const m = Math.round(w / 0.16);
  for (let i = 0; i < m; i++) if (i % 2 === 0) L.box((w / m) * 0.9, 0.07, 0.12, -w / 2 + (w * (i + 0.5)) / m, h, 0, { w: 0.5 });
}

/** Islamic: a tower wrapped in an upright guilloché screen. */
function screenTower(L: Lot, w: number, h: number): void {
  const d = w * 0.8;
  L.box(w * 1.15, h * 0.05, d * 1.15);
  L.box(w, h * 0.86, d, 0, h * 0.05, 0);
  L.braid(w * 0.9, h * 0.82, 0, h * 0.07, d / 2, { n: 6, waves: 5, upright: true });
  L.braid(d * 0.9, h * 0.82, w / 2, h * 0.07, 0, { n: 5, waves: 5, upright: true, side: true });
  L.cyl(w * 0.4, h * 0.03, 0, h * 0.91, 0, { seg: 8 });
  const top = dome(L, "pointed", w * 0.34, 0, h * 0.94, 0, { seg: 12, ribs: 6 });
  L.line([[0, top, 0], [0, top + h * 0.04, 0]], 0.5);
}

/** Western: a colonnade under a pediment. */
function temple(L: Lot, w: number): void {
  const d = w * 0.55;
  for (let i = 0; i < 3; i++) L.box(w * (1.16 - i * 0.05), 0.05, d * (1.3 - i * 0.08), 0, i * 0.05, 0, { w: 0.7 });
  const n = 8;
  for (let i = 0; i < n; i++)
    for (const z of [d / 2, -d / 2]) {
      const x = -w / 2 + 0.04 + ((w - 0.08) * i) / (n - 1);
      L.cyl(0.042, 0.62, x, 0.15, z, { seg: 8, rTop: 0.035, w: 0.6 });
      L.box(0.1, 0.025, 0.1, x, 0.77, z, { edges: false });
    }
  L.box(w * 0.8, 0.6, d * 0.66, 0, 0.15, 0);
  L.box(w * 1.02, 0.1, d * 1.1, 0, 0.795, 0);
  L.line([[-w * 0.51, 0.845, d * 0.55], [w * 0.51, 0.845, d * 0.55]], 0.35, L_FAINT);
  L.taper(w * 1.06, d * 1.14, 0.01, d * 1.14, 0.26, 0, 0.895, 0);
  L.ring(0.06, 0, 0.98, d * 0.57, { front: true, seg: 12, w: 0.45 });
}

/**
 * Western, organic modernist: a cathedral grown rather than built — a
 * swelling body with parabolic portals and branching columns inside them,
 * and an uneven cluster of slender parabolic towers, pierced up their
 * length and ending in bulbs. An original composition in that manner.
 */
function cathedral(L: Lot): void {
  // The body: a ruled mound, wider than it is deep.
  const W = 1.25;
  const H = 1.25;
  const SZ = 0.5;
  const body: P2[] = [
    [1.0, 0],
    [0.99, 0.28],
    [0.93, 0.55],
    [0.8, 0.78],
    [0.56, 0.94],
    [0.28, 1.0],
    [0, 1.02],
  ];
  L.lathe(
    body.map(([r, y]) => [r * W, y * H] as P2),
    24,
    0,
    0,
    0,
    { sz: SZ, edgeAngle: 70, edges: false },
  );
  const bodyR = (y: number) => {
    const t = clamp(y / H, 0, 1.02);
    for (let i = 1; i < body.length; i++) if (t <= body[i]![1]) return W * (body[i - 1]![0] + ((body[i]![0] - body[i - 1]![0]) * (t - body[i - 1]![1])) / (body[i]![1] - body[i - 1]![1]));
    return 0;
  };
  /** A point on the body's front, at x and height y. */
  const on = (x: number, y: number): V3 => {
    const r = bodyR(y);
    return [x, y, SZ * Math.sqrt(Math.max(0, r * r - x * x)) + 0.012];
  };
  for (let j = 0; j < 14; j++) {
    const a = (j / 13) * PI;
    L.line(body.map(([r, y]) => [cos(a) * r * W, y * H, sin(a) * r * W * SZ] as V3), 0.35, L_FAINT);
  }
  // Portals: parabolic arches, each with a column that branches like a tree.
  const portals: Array<[number, number, number]> = [
    [-0.68, 0.34, 0.7],
    [-0.08, 0.5, 1.0],
    [0.56, 0.38, 0.8],
  ];
  for (const [cx, w, h] of portals) {
    for (const k of [1, 0.72]) {
      const pts: V3[] = [];
      for (let i = 0; i <= 16; i++) {
        const u = -1 + i / 8;
        pts.push(on(cx + (u * w * k) / 2, h * k * (1 - u * u)));
      }
      L.line(pts, k === 1 ? 0.9 : 0.5, L_INK);
    }
    L.line([on(cx, 0), on(cx, h * 0.34)], 0.5);
    for (const u of [-0.6, -0.25, 0.25, 0.6]) L.line([on(cx, h * 0.34), on(cx + u * w * 0.2, h * 0.5), on(cx + (u * w * 0.72) / 2, h * 0.72 * (1 - u * u))], 0.4);
  }
  // The towers: an uneven cluster, one larger than the rest.
  const towers: Array<[number, number, number, number]> = [
    // x, z, foot radius, height
    [0.12, -0.08, 0.36, 4.3],
    [-0.7, -0.02, 0.2, 3.0],
    [-0.36, 0.2, 0.15, 2.15],
    [0.7, 0.04, 0.22, 3.45],
    [1.02, -0.12, 0.16, 2.5],
    [0.42, 0.24, 0.13, 1.8],
  ];
  towers.forEach(([x, z, r0, h], ti) => {
    // A parabolic taper with a spread foot: slender, never straight-sided.
    const rf = (t: number) => r0 * (Math.pow(1 - t * 0.97, 0.42) + 0.22 * Math.pow(1 - t, 8));
    const n = 18;
    const prof: P2[] = [];
    for (let i = 0; i <= n; i++) prof.push([rf(i / n), (i / n) * h]);
    L.lathe(prof, 12, x, 0, z, { edgeAngle: 70, edges: false });
    L.helix(rf, h, x, 0, z, { n: 6, turns: 0.35 * (ti % 2 ? -1 : 1), w: 0.4 });
    L.helix(rf, h, x, 0, z, { n: 6, turns: -0.2 * (ti % 2 ? -1 : 1), w: 0.3, col: L_FAINT });
    // The openings: short slots stepping up the tower, turning as they climb.
    const rows = Math.round((h * 0.62) / 0.11);
    for (let i = 0; i < rows; i++) {
      const t = 0.3 + (0.62 * i) / rows;
      for (let k = 0; k < 3; k++) {
        const a = 0.5 + k * 1.05 + (i % 2) * 0.5;
        const r = rf(t) + 0.004;
        L.line([[x + cos(a) * r, t * h, z + sin(a) * r], [x + cos(a) * rf(t + 0.03), (t + 0.03) * h, z + sin(a) * rf(t + 0.03)]], 1.1);
      }
    }
    // The finial: a bulb on a neck, and a point.
    const b0 = r0 * 0.42;
    const bulb: P2[] = [];
    for (let i = 0; i <= 8; i++) {
      const t = i / 8;
      bulb.push([b0 * (0.3 + 0.7 * sin(PI * Math.pow(t, 0.8))) * (1 - 0.5 * t), h - 0.02 + t * b0 * 3.2]);
    }
    L.lathe(bulb, 10, x, 0, z, { edgeAngle: 70, edges: false });
    L.ring(b0 * 0.92, x, h - 0.02 + b0 * 1.3, z, { w: 0.45, seg: 12 });
    L.line([[x, h + b0 * 3.1, z], [x, h + b0 * 4.6, z]], 0.5);
  });
}

/** Western: a ribbed dome with a lantern, on a drum, over a porticoed block. */
function lanternDome(L: Lot, w: number, h: number): void {
  const bh = h * 0.3;
  L.box(w, bh, w * 0.84);
  L.piers(w, bh, w * 0.84, 0, 0, 0, 9);
  L.box(w * 1.04, h * 0.02, w * 0.88, 0, bh, 0);
  L.box(w * 0.4, bh * 0.94, 0.1, 0, 0, w * 0.44);
  L.taper(w * 0.44, 0.14, 0.01, 0.14, bh * 0.3, 0, bh * 0.94, w * 0.44);
  const r = w * 0.34;
  L.cyl(r, h * 0.16, 0, bh + h * 0.02, 0, { seg: 16, w: 0.5 });
  for (let j = 0; j < 16; j++) {
    const a = (j / 16) * TAU;
    L.arch(cos(a) * r * 1.0, bh + h * 0.05, sin(a) * r * 1.0, 0.0001, h * 0.1, false, 0.4, L_FAINT);
  }
  L.cyl(r * 1.06, h * 0.015, 0, bh + h * 0.18, 0, { seg: 16, w: 0.5 });
  const top = dome(L, "round", r * 0.96, 0, bh + h * 0.195, 0, { ribs: 12 });
  L.cyl(r * 0.16, h * 0.08, 0, top - h * 0.01, 0, { seg: 8, w: 0.6 });
  L.cyl(r * 0.2, h * 0.05, 0, top + h * 0.07, 0, { seg: 8, rTop: 0 });
  L.line([[0, top + h * 0.12, 0], [0, top + h * 0.17, 0]], 0.5);
}

/** Western: a setback tower with a mast. */
function deco(L: Lot, w: number, h: number): void {
  const ws = [1, 0.8, 0.62, 0.44, 0.28];
  const hs = [0.42, 0.2, 0.15, 0.1, 0.06];
  let y = 0;
  ws.forEach((k, i) => {
    const wk = w * k;
    const hh = h * hs[i]!;
    L.box(wk, hh, wk * 0.86, 0, y, 0);
    L.piers(wk, hh, wk * 0.86, 0, y, 0, Math.max(3, Math.round(wk / 0.1)));
    if (i < 3) for (const sx of [-1, 1]) L.box(wk * 0.1, hh * 0.12, wk * 0.5, sx * wk * 0.45, y + hh, 0, { edges: false });
    y += hh;
  });
  L.cyl(w * 0.05, h * 0.03, 0, y, 0, { seg: 8 });
  L.line([[0, y, 0], [0, y + h * 0.1, 0]], 0.6);
}

/** Western: a glass-and-steel slab. */
function slab(L: Lot, w: number, h: number, d: number): void {
  L.box(w * 1.2, 0.14, d * 1.3);
  L.box(w, h, d, 0, 0.14, 0);
  L.floors(w, h, d, 0, 0.14, 0, Math.round(h / 0.09), L_FAINT, 0.3);
  L.piers(w, h, d, 0, 0.14, 0, Math.round(w / 0.12), L_INK, 0.35);
  L.box(w * 0.4, 0.12, d * 0.5, w * 0.12, 0.14 + h, 0, { w: 0.6 });
}

/** Western: a diagrid tower. */
function diagrid(L: Lot, r: number, h: number): void {
  L.cyl(r, h, 0, 0, 0, { seg: 20, rTop: r * 0.74, edges: false });
  const rf = (t: number) => r * (1 - 0.26 * t);
  L.helix(rf, h, 0, 0, 0, { n: 9, turns: 0.8, w: 0.45 });
  L.helix(rf, h, 0, 0, 0, { n: 9, turns: -0.8, w: 0.45 });
  for (let i = 0; i <= 5; i++) L.ring(rf(i / 5), 0, (h * i) / 5, 0, { w: 0.5, seg: 24 });
  L.cyl(r * 0.5, h * 0.025, 0, h, 0, { seg: 12, w: 0.6 });
}

/** South Asian: a curvilinear temple tower over a low porch. */
function shikhara(L: Lot, w: number, h: number): void {
  L.box(w * 1.5, h * 0.05, w * 2.3, 0, 0, w * 0.4);
  L.box(w * 0.8, h * 0.16, w * 0.8, 0, h * 0.05, w * 0.95);
  for (let i = 0; i < 4; i++) L.box(w * (0.86 - i * 0.2), h * 0.035, w * (0.86 - i * 0.2), 0, h * (0.21 + i * 0.035), w * 0.95, { w: 0.6 });
  L.box(w, h * 0.2, w, 0, h * 0.05, 0);
  L.piers(w, h * 0.2, w, 0, h * 0.05, 0, 7);
  const n = 12;
  const prof: P2[] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    prof.push([(w / 2) * (Math.pow(1 - Math.pow(t, 2.1), 0.9) * 0.86 + 0.14), t * h * 0.62]);
  }
  L.lathe(prof, 12, 0, h * 0.25, 0, { edgeAngle: 50 });
  for (let j = 0; j < 12; j++) {
    const a = (j / 12) * TAU + 0.13;
    L.line(prof.map(([r, yy]) => [cos(a) * r, h * 0.25 + yy, sin(a) * r] as V3), 0.4, j % 3 ? L_FAINT : L_INK);
  }
  for (let i = 2; i < n; i += 2) L.ring(prof[i]![0], 0, h * 0.25 + prof[i]![1], 0, { w: 0.35, col: L_FAINT, seg: 20 });
  const g = new THREE.SphereGeometry(w * 0.13, 12, 8);
  g.scale(1, 0.42, 1);
  L.geo(g, 0, h * 0.895, 0, { edges: false }, 60);
  L.ring(w * 0.13, 0, h * 0.895, 0, { scallop: [12, 0.08], seg: 48, w: 0.45 });
  L.cyl(w * 0.04, h * 0.05, 0, h * 0.92, 0, { seg: 6, rTop: 0.004 });
  L.line([[0, h * 0.97, 0], [0, h * 1.03, 0]], 0.5);
}

/** South-East Asian: a stupa. */
function stupa(L: Lot, w: number, h: number): void {
  L.box(w * 1.3, h * 0.06, w * 1.3);
  L.box(w * 1.08, h * 0.06, w * 1.08, 0, h * 0.06, 0);
  L.cyl(w * 0.47, h * 0.08, 0, h * 0.12, 0, { seg: 20, w: 0.5 });
  const top = dome(L, "low", w * 0.44, 0, h * 0.2, 0, { ribs: 0, seg: 20 });
  for (const k of [0.5, 0.8]) L.ring(w * 0.44 * cos((k * PI) / 2) , 0, h * 0.2 + w * 0.44 * 0.82 * sin((k * PI) / 2), 0, { w: 0.35, col: L_FAINT });
  L.box(w * 0.16, h * 0.06, w * 0.16, 0, top - 0.01, 0);
  const sh = h - (top + h * 0.05);
  L.cyl(w * 0.07, sh, 0, top + h * 0.05, 0, { seg: 10, rTop: 0.004, edges: false });
  for (let i = 0; i < 8; i++) L.ring(w * 0.075 * (1 - i / 9), 0, top + h * 0.05 + (sh * i) / 9, 0, { w: 0.45, seg: 12 });
}

/** West African: a tapering earthen tower with projecting beams. */
function earthen(L: Lot, w: number, h: number): void {
  const d = w * 0.8;
  L.box(w * 2.3, h * 0.3, d * 0.6, w * 0.5, 0, 0);
  for (let i = 0; i < 6; i++) {
    const x = -w * 0.5 + i * w * 0.42;
    L.taper(w * 0.16, d * 0.2, w * 0.07, d * 0.1, h * 0.42, x, 0, d * 0.34, { w: 0.6 });
    if (i > 1) for (let k = 0; k < 2; k++) L.line([[x + w * 0.2, h * (0.14 + k * 0.1), d * 0.3], [x + w * 0.2, h * (0.14 + k * 0.1), d * 0.42]], 0.5);
  }
  L.taper(w, d, w * 0.46, d * 0.46, h * 0.86, 0, 0, 0);
  L.cyl(w * 0.1, h * 0.16, 0, h * 0.86, 0, { seg: 6, rTop: 0.004 });
  for (const sx of [-1, 1]) L.cyl(w * 0.07, h * 0.1, sx * w * 0.16, h * 0.86, 0, { seg: 6, rTop: 0.004, w: 0.6 });
  // The beams: rows of short timbers standing out of the wall.
  const rows = Math.round((h * 0.7) / 0.2);
  for (let r = 1; r <= rows; r++) {
    const t = r / (rows + 1);
    const e = 1 - 0.54 * t;
    const y = t * h * 0.86;
    const n = Math.max(2, Math.round(5 * e));
    for (let i = 0; i < n; i++) {
      const u = (i + 0.5) / n - 0.5;
      L.line([[u * w * e, y, (d / 2) * e], [u * w * e, y, (d / 2) * e + 0.15]], 0.75);
      if (i < n - 1) L.line([[(w / 2) * e, y, u * d * e], [(w / 2) * e + 0.15, y, u * d * e]], 0.75);
    }
  }
}

/** Contemporary: a thin supertall. */
function supertall(L: Lot, w: number, h: number): void {
  L.box(w * 1.6, h * 0.03, w * 1.6);
  const ws = [1, 0.8, 0.58, 0.36];
  const hs = [0.36, 0.26, 0.2, 0.12];
  let y = h * 0.03;
  ws.forEach((k, i) => {
    const wk = w * k;
    const nk = w * (ws[i + 1] ?? 0.14);
    const hh = h * hs[i]!;
    L.taper(wk, wk, (wk + nk) / 2 + 0.01, (wk + nk) / 2 + 0.01, hh, 0, y, 0);
    L.line([[0, y, wk / 2], [0, y + hh, (wk + nk) / 4]], 0.4);
    L.floors((wk + nk) / 2, hh, (wk + nk) / 2, 0, y, 0, Math.max(2, Math.round(hh / 0.3)), L_FAINT, 0.3);
    y += hh;
  });
  L.line([[0, y, 0], [0, y + h * 0.1, 0]], 0.6);
}

/** Contemporary: a twisting tower. */
function twist(L: Lot, w: number, h: number, turn: number): void {
  const n = 28;
  const pos: number[] = [];
  const corner = (i: number, k: number): V3 => {
    const t = i / n;
    const a = turn * t + (k * PI) / 2 + PI / 4;
    const r = (w / 2) * SQ * (1 - 0.22 * t);
    return [cos(a) * r, t * h, sin(a) * r];
  };
  for (let i = 0; i < n; i++)
    for (let k = 0; k < 4; k++) {
      const a = corner(i, k);
      const b = corner(i, k + 1);
      const c = corner(i + 1, k + 1);
      const d = corner(i + 1, k);
      pos.push(...a, ...b, ...c, ...a, ...c, ...d);
    }
  pos.push(...corner(n, 0), ...corner(n, 1), ...corner(n, 2), ...corner(n, 0), ...corner(n, 2), ...corner(n, 3));
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  L.geo(outward(g), 0, 0, 0, {}, 40);
  for (let i = 2; i < n; i += 2) L.line([0, 1, 2, 3].map((k) => corner(i, k)), 0.3, L_FAINT, true);
  L.box(w * 0.3, h * 0.02, w * 0.3, 0, h, 0, { w: 0.6 });
}

/** Contemporary: a core with cantilevered blocks. */
function cantilever(L: Lot, w: number, h: number): void {
  L.box(w * 0.5, h, w * 0.5);
  L.floors(w * 0.5, h, w * 0.5, 0, 0, 0, Math.round(h / 0.14), L_FAINT, 0.3);
  const blocks: Array<[number, number, number, number]> = [
    [w * 0.42, h * 0.56, w * 1.3, h * 0.2],
    [-w * 0.38, h * 0.24, w * 1.05, h * 0.15],
    [-w * 0.2, h * 0.86, w * 0.9, h * 0.1],
  ];
  for (const [x, y, bw, bh] of blocks) {
    L.box(bw, bh, w * 0.62, x, y, 0.02);
    L.piers(bw, bh, w * 0.62, x, y, 0.02, Math.round(bw / 0.1), L_INK, 0.35);
    const far = x + (Math.sign(x) * bw) / 2;
    L.line([[far, y, w * 0.33], [(Math.sign(x) * w) / 4, y - bh * 1.2, w * 0.26]], 0.5);
  }
}

/** Contemporary: a stadium bowl. */
function stadium(L: Lot, w: number, h: number): void {
  const prof: P2[] = [
    [0.76, 0],
    [0.9, 0.5],
    [1.0, 1],
    [0.86, 1.04],
    [0.7, 0.62],
    [0.5, 0.3],
  ];
  const sz = 0.66;
  L.lathe(
    prof.map(([r, y]) => [(r * w) / 2, y * h] as P2),
    32,
    0,
    0,
    0,
    { sz, edgeAngle: 60 },
  );
  for (let j = 0; j < 32; j++) {
    const a = (j / 32) * TAU;
    L.line(
      prof.slice(0, 4).map(([r, y]) => [(cos(a) * r * w) / 2, y * h, (sin(a) * r * w * sz) / 2] as V3),
      0.4,
      j % 2 ? L_FAINT : L_INK,
    );
  }
  L.ring(w / 2, 0, h, 0, { sz, w: 0.55, seg: 48 });
  L.ring(w * 0.43, 0, h * 1.04, 0, { sz, w: 0.5, seg: 48 });
  L.ring(w * 0.25, 0, h * 0.3, 0, { sz, w: 0.35, col: L_FAINT, seg: 40 });
}

/** The fusion: a fluid tower, waisted and leaning, wound with strands. */
function fluid(L: Lot, r: number, h: number, y0 = 0, o: { lean?: P2; sx?: number; sz?: number; ph?: number } = {}): void {
  const ph = o.ph ?? 0;
  // Wide at the foot, drawn in at the waist, opening again before it closes.
  const f = (t: number) => r * (0.56 + 0.44 * Math.pow(Math.abs(cos(PI * (0.9 * t + 0.03 + 0.03 * sin(ph)))), 1.4)) * Math.pow(1 - Math.pow(t, 9), 0.5);
  const n = 26;
  const prof: P2[] = [];
  for (let i = 0; i <= n; i++) prof.push([f(i / n), (i / n) * h]);
  const lean = o.lean ?? [0.05, 0];
  L.lathe(prof, 22, 0, y0, 0, { sx: o.sx ?? 1, sz: o.sz ?? 0.8, lean, edgeAngle: 70, edges: false });
  const common = { sx: o.sx ?? 1, sz: o.sz ?? 0.8, lean };
  L.helix(f, h, 0, y0, 0, { ...common, n: 9, turns: 0.42, w: 0.5 });
  L.helix(f, h, 0, y0, 0, { ...common, n: 9, turns: -0.3, w: 0.4, col: L_FAINT });
}

/** A surface lofted through rings: `ring(a, t)` is the plan at angle a and height fraction t. */
function loft(ring: (a: number, t: number) => P2, h: number, levels: number, segs: number): THREE.BufferGeometry {
  const at = (i: number, k: number): V3 => {
    const [x, z] = ring((k / segs) * TAU, i / levels);
    return [x, (i / levels) * h, z];
  };
  const pos: number[] = [];
  for (let i = 0; i < levels; i++)
    for (let k = 0; k < segs; k++) {
      const a = at(i, k);
      const b = at(i, k + 1);
      const c = at(i + 1, k + 1);
      const d = at(i + 1, k);
      pos.push(...a, ...b, ...c, ...a, ...c, ...d);
    }
  for (let k = 0; k < segs; k++) pos.push(0, h, 0, ...at(levels, k), ...at(levels, k + 1), 0, 0, 0, ...at(0, k + 1), ...at(0, k));
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  return outward(g);
}

/**
 * Contemporary: a fluted glass tower — a soft-cornered plan, a façade of
 * tall convex pleats, a gentle swell, lifted on sculpted legs, and a
 * rounded glazed crown like a bud. Stands on whatever is at height y0.
 */
function fluted(L: Lot, y0: number): void {
  const WX = 0.52;
  const WZ = 0.42;
  const H = 4.5;
  const FLUTES = 18;
  const LEG = 0.5;
  const BODY = 0.86;
  const scale = (t: number) => {
    if (t <= BODY) return 0.9 + 0.13 * sin(PI * Math.pow(t / BODY, 0.8)) + 0.1 * (t / BODY);
    const u = (t - BODY) / (1 - BODY);
    return 0.95 * Math.pow(Math.max(0, 1 - Math.pow(u, 2.4)), 0.42) + 0.02;
  };
  const plan = (a: number, t: number, flute = true): P2 => {
    const c = cos(a);
    const sn = sin(a);
    const rho = 1 / Math.pow(Math.pow(Math.abs(c) / WX, 3.2) + Math.pow(Math.abs(sn) / WZ, 3.2), 1 / 3.2);
    const pleat = flute ? 1 + 0.07 * (Math.abs(sin((FLUTES * a) / 2)) - 0.6) * (1 - smooth((t - BODY + 0.04) / 0.08)) : 1;
    const k = rho * scale(t) * pleat;
    return [c * k, sn * k];
  };
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) {
      L.cyl(0.05, LEG * 0.55, sx * 0.3, y0, sz * 0.24, { seg: 8, rTop: 0.07, w: 0.6 });
      L.cyl(0.07, LEG * 0.45, sx * 0.3, y0 + LEG * 0.55, sz * 0.24, { seg: 8, rTop: 0.17, w: 0.6 });
    }
  const y = y0 + LEG;
  L.geo(loft(plan, H, 30, FLUTES * 4), 0, y, 0, { edges: false }, 80);
  L.note(0, 0, WX * 1.1, WZ * 1.1, y + H);
  // The creases between pleats, running the height of the glass.
  for (let j = 0; j < FLUTES; j++) {
    const a = (j / FLUTES) * TAU;
    const pts: V3[] = [];
    for (let i = 0; i <= 24; i++) {
      const t = (i / 24) * BODY;
      const [x, z] = plan(a, t);
      pts.push([x, y + t * H, z]);
    }
    L.line(pts, 0.5);
  }
  const loop = (t: number, w: number, col: number) => {
    const pts: V3[] = [];
    for (let k = 0; k < 72; k++) {
      const [x, z] = plan((k / 72) * TAU, t);
      pts.push([x, y + t * H, z]);
    }
    L.line(pts, w, col, true);
  };
  loop(0, 0.6, L_INK);
  for (let i = 1; i < 8; i++) loop((i / 8) * BODY, 0.3, L_FAINT);
  // The crown: a recessed band, then the bud.
  loop(BODY - 0.012, 0.6, L_INK);
  loop(BODY + 0.012, 0.5, L_INK);
  loop(BODY + 0.07, 0.35, L_FAINT);
  for (let j = 0; j < 10; j++) {
    const a = ((j + 0.5) / 10) * TAU;
    const pts: V3[] = [];
    for (let i = 0; i <= 10; i++) {
      const t = BODY + 0.012 + (i / 10) * (1 - BODY - 0.012);
      const [x, z] = plan(a, t, false);
      pts.push([x, y + t * H, z]);
    }
    L.line(pts, 0.35, j % 2 ? L_FAINT : L_INK);
  }
}

/**
 * Contemporary: the way the tallest towers resolve — a central shaft
 * buttressed by three wings, each stepping back at its own heights so the
 * setbacks rise in a spiral, the whole tapering to a needle.
 */
function spire(L: Lot, H: number): void {
  const body = H * 0.74;
  const N = 18;
  const dh = body / N;
  const LEN = 1.0;
  const WID = 0.44;
  for (let j = 0; j < 3; j++) {
    const th = -PI / 2 + 0.35 + (j * TAU) / 3;
    const c = cos(th);
    const sn = sin(th);
    for (let r = 0; r < 7; r++) {
      const i0 = Math.max(0, 3 * r - j);
      const i1 = Math.min(N, 3 * r + 3 - j);
      const len = LEN * (1 - r / 6.4);
      if (i0 >= i1 || len < 0.1) continue;
      const w = WID * (1 - r * 0.075);
      const y = i0 * dh;
      const hh = (i1 - i0) * dh;
      L.box(len, hh, w, (c * len) / 2, y, (-sn * len) / 2, { ry: th });
      L.cyl(w / 2, hh, c * len, y, -sn * len, { seg: 10, edges: false });
      L.ring(w / 2, c * len, y + hh, -sn * len, { w: 0.45, seg: 12 });
      // Fins: fine verticals along both flanks and round the nose.
      for (const side of [-1, 1])
        for (let k = 1; k <= 4; k++) {
          const u = (k / 4) * len;
          const x = u * c + side * (w / 2) * sn;
          const z = -u * sn + side * (w / 2) * c;
          L.line([[x, y, z], [x, y + hh, z]], 0.35, k % 2 ? L_FAINT : L_INK);
        }
      const nx = c * (len + w / 2);
      const nz = -sn * (len + w / 2);
      L.line([[nx, y, nz], [nx, y + hh, nz]], 0.4);
    }
  }
  L.cyl(0.36, body, 0, 0, 0, { seg: 12, rTop: 0.12, edges: false });
  for (let i = 1; i < 12; i++) L.ring(0.36 - (0.24 * i) / 12, 0, (body * i) / 12, 0, { w: 0.3, col: L_FAINT, seg: 14 });
  L.cyl(0.12, H * 0.1, 0, body, 0, { seg: 10, rTop: 0.06, w: 0.6 });
  L.cyl(0.06, H * 0.12, 0, body + H * 0.1, 0, { seg: 8, rTop: 0.012, edges: false });
  L.line([[0, body + H * 0.22, 0], [0, H, 0]], 0.5);
}

/** The fusion: a swooping shell. */
function shell(L: Lot, w: number, h: number): void {
  const g = new THREE.SphereGeometry(1, 28, 10, 0, TAU, 0, PI / 2);
  g.scale(w / 2, h, w * 0.3);
  const p = g.getAttribute("position") as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) + p.getY(i) * 0.7 + 0.12 * w * sin((p.getZ(i) / (w * 0.3)) * 2.2));
  L.geo(outward(g), 0, 0, 0, { edges: false }, 70);
  for (let j = 0; j < 13; j++) {
    const a = (j / 12) * PI;
    const pts: V3[] = [];
    for (let i = 0; i <= 14; i++) {
      const e = ((i / 14) * PI) / 2;
      const y = cos(e) * h;
      const z = sin(a) * sin(e) * w * 0.3;
      pts.push([cos(a) * sin(e) * (w / 2) + y * 0.7 + 0.12 * w * sin((z / (w * 0.3)) * 2.2), y, z]);
    }
    L.line(pts, 0.4, j % 2 ? L_FAINT : L_INK);
  }
}

// --------------------------------------------------------------- the ribbons

interface RibbonOpt {
  seg: number;
  width: (u: number) => number;
  /** Which way the ribbon's face looks (default up). */
  normal?: (u: number) => V3;
  /** Crown of the cross-section, as a fraction of the half-width. */
  arch?: number;
  thick?: number;
  strands?: number;
  waves?: number;
  lw: number;
}

const _t = new THREE.Vector3();
const _n = new THREE.Vector3();
const _s = new THREE.Vector3();
const _u = new THREE.Vector3();

/**
 * A ribbon swept along a path: a thin closed shell with two rails, and
 * between them strands that braid as the band does on the page.
 */
function ribbon(b: Builder, path: (u: number) => V3, o: RibbonOpt): void {
  const B = b.base;
  const n = o.seg;
  const arch = o.arch ?? 0;
  const cross: P2[] = [];
  for (let i = 0; i <= 4; i++) cross.push([-1 + i / 2, 1]);
  cross.push([1, 0], [-1, 0]);
  const m = cross.length;
  const frames: Array<{ p: V3; s: V3; u: V3; w: number }> = [];
  for (let i = 0; i <= n; i++) {
    const u = i / n;
    const p = path(u);
    const a = path(Math.max(0, u - 0.002));
    const c = path(Math.min(1, u + 0.002));
    _t.set(c[0] - a[0], c[1] - a[1], c[2] - a[2]).normalize();
    const nn = o.normal ? o.normal(u) : ([0, 1, 0] as V3);
    _n.set(nn[0], nn[1], nn[2]);
    _s.crossVectors(_t, _n).normalize();
    _u.crossVectors(_s, _t).normalize();
    frames.push({ p, s: [_s.x, _s.y, _s.z], u: [_u.x, _u.y, _u.z], w: o.width(u) });
  }
  const thick = o.thick ?? 0.03;
  const at = (i: number, v: number, top: number, lift = 0): V3 => {
    const f = frames[i]!;
    const up = top * (thick + arch * f.w * (1 - v * v)) + lift;
    return [f.p[0] + f.s[0] * v * f.w + f.u[0] * up, f.p[1] + f.s[1] * v * f.w + f.u[1] * up, f.p[2] + f.s[2] * v * f.w + f.u[2] * up];
  };
  const pos: number[] = [];
  for (let i = 0; i < n; i++)
    for (let j = 0; j < m; j++) {
      const [v0, t0] = cross[j]!;
      const [v1, t1] = cross[(j + 1) % m]!;
      const a = at(i, v0, t0);
      const c = at(i, v1, t1);
      const d = at(i + 1, v1, t1);
      const e = at(i + 1, v0, t0);
      pos.push(...a, ...c, ...d, ...a, ...d, ...e);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  b.add(B, outward(g), { edges: false });
  for (const v of [-1, 1]) b.line(B, frames.map((_, i) => at(i, v, 1)), { w: 0.7 * o.lw });
  const strands = o.strands ?? 5;
  const waves = o.waves ?? 6;
  for (let j = 0; j < strands; j++) {
    const ph = (j / strands) * TAU;
    b.line(
      B,
      frames.map((_, i) => at(i, clamp(band((i / n) * waves * TAU, ph) / 0.95, -1, 1) * 0.92, 1, 0.004)),
      { w: 0.42 * o.lw, col: j % 2 ? L_FAINT : L_INK },
    );
  }
}

// ----------------------------------------------------------------- the city

/** Depth layers, nearest last: z, pen weight. */
const LAYERS = [
  { z: -12, lw: 0.5 },
  { z: -7.6, lw: 0.64 },
  { z: -3.6, lw: 0.8 },
  { z: 0.5, lw: 1 },
] as const;
/** The streets between the layers, where the ribbons and the traffic run. */
const STREETS = [-9.8, -5.6, -1.55, 2.2] as const;

/** The frame the camera is fitted to: the middle of the city. */
export const CITY_FIT: [V3, V3] = [
  [-7.4, 0, -8],
  [7.4, 9.5, 2],
];

interface Lift {
  x: number;
  z: number;
  /** Which side the building is on: the dwell mark reaches toward it. */
  side: number;
  y0: number;
  y1: number;
  /** Runs the full height without stopping. */
  express: boolean;
}

/** A landing pad: where it is, and which way its dwell mark is drawn. */
type Pad = V3;

interface City {
  m: Machine;
  traffic: Lane[];
  lifts: Lift[];
  pads: Pad[];
  rails: Array<(u: number) => V3>;
}

function buildStatic(shared: Shared): City {
  const b = new Builder();
  const B = b.base;
  const obstacles: Obstacle[] = [];
  const lifts: Lift[] = [];
  const lot = (layer: number, x: number, s: number, dz = 0) => new Lot(b, x, LAYERS[layer]!.z + dz, s, LAYERS[layer]!.lw, obstacles);
  /** A lift beside a building: local x of the guide, and its travel in local heights. */
  const lift = (L: Lot, x: number, z: number, y0: number, y1: number, express = false) => lifts.push({ x: L.X + x * L.s, z: L.Z + z * L.s, side: -Math.sign(x), y0: y0 * L.s, y1: y1 * L.s, express });
  let L: Lot;

  // ---- the far layer: tall, plain, fine.
  slab((L = lot(0, -14.6, 1.5)), 1.1, 3.6, 0.7);
  lift(L, 0.75, 0.3, 0.3, 3.4);
  supertall((L = lot(0, -11.6, 1.5)), 0.8, 6.2);
  lift(L, -0.62, 0.3, 0.3, 4.0);
  stepTower((L = lot(0, -8.6, 1.5)), 1.5, 4.6);
  lift(L, -0.95, 0.3, 0.3, 2.9);
  pyramid(lot(0, -4.6, 1.5, -1.6), 3.6, 2.5);
  twist((L = lot(0, -0.9, 1.5)), 0.95, 5.6, 1.5);
  lift(L, 0.75, 0.3, 0.3, 5.0);
  domeHall(lot(0, 2.4, 1.5), 1.8, 3.2, "onion", false);
  spire((L = lot(0, 5.6, 1.5)), 8.3);
  lift(L, 1.25, 0.4, 0.3, 5.9, true);
  diagrid(lot(0, 8.9, 1.5), 0.6, 4.8);
  deco((L = lot(0, 11.7, 1.5)), 1.2, 5.6);
  lift(L, 0.78, 0.3, 0.3, 4.3);
  pagoda(lot(0, 14.6, 1.5), 7, 1.0, 0.5);

  // ---- the third layer: the high towers.
  minaret(lot(1, -13.2, 1.2), 0, 0, 4.2, 0.13);
  diagrid((L = lot(1, -7.9, 1.2)), 0.56, 4.9);
  lift(L, -0.74, 0.3, 0.3, 4.4);
  // A stepped pyramid is the podium of a fluted glass tower.
  L = lot(1, -10.7, 1.2);
  stepPyramid(L, 3, 2.3, 0.9, false);
  fluted(L, 0.9);
  lift(L, 0.72, 0.2, 1.5, 4.7);
  lift(L, -0.72, 0.2, 1.7, 5.0);
  twist((L = lot(1, -5.3, 1.2)), 0.8, 5.4, -1.3);
  lift(L, 0.66, 0.3, 0.3, 4.8);
  // A dome nested in a diagrid.
  L = lot(1, -2.7, 1.2);
  L.cyl(0.95, 0.14, 0, 0, 0, { seg: 24, w: 0.6 });
  L.cyl(0.5, 0.5, 0, 0.14, 0, { seg: 8 });
  dome(L, "pointed", 0.48, 0, 0.64, 0, { ribs: 8 });
  {
    // A waisted cage, open at the top.
    const rf = (t: number) => 0.86 * Math.sqrt(0.36 + 2.5 * (t - 0.56) * (t - 0.56));
    L.helix(rf, 3.3, 0, 0.14, 0, { n: 10, turns: 0.5, w: 0.5 });
    L.helix(rf, 3.3, 0, 0.14, 0, { n: 10, turns: -0.5, w: 0.5 });
    for (let i = 1; i <= 4; i++) L.ring(rf(i / 4), 0, 0.14 + (3.3 * i) / 4, 0, { w: 0.5, seg: 28 });
      }
  fluid((L = lot(1, 0.2, 1.2)), 0.62, 7.4, 0, { lean: [0.045, 0], ph: 2.1 });
  lift(L, -0.82, 0.3, 0.3, 5.6);
  lift(L, 0.86, 0.3, 0.3, 6.6, true);
  deco((L = lot(1, 2.9, 1.2)), 1.05, 5.2);
  lift(L, 0.68, 0.3, 0.3, 3.6);
  screenTower((L = lot(1, 5.4, 1.2)), 0.95, 5.6);
  lift(L, 0.68, 0.3, 0.3, 4.6);
  pagoda(lot(1, 7.9, 1.2), 9, 0.95, 0.5);
  supertall((L = lot(1, 10.3, 1.2)), 0.7, 6.9);
  lift(L, -0.6, 0.3, 0.3, 4.0);
  lift(L, 0.62, 0.3, 0.3, 5.9, true);
  shikhara(lot(1, 12.8, 1.2), 1.1, 4.0);

  // ---- the second layer.
  slab((L = lot(2, -12.4, 1)), 0.9, 2.6, 0.6);
  lift(L, 0.6, 0.3, 0.3, 2.5);
  shikhara(lot(2, -10.3, 1), 1.0, 3.9);
  pylonTower((L = lot(2, -7.7, 1)), 1.2, 4.6);
  lift(L, 0.82, 0.35, 1.3, 4.4);
  // A pagoda that becomes a glass tower halfway up.
  L = lot(2, -5.1, 1);
  {
    const y = pagoda(L, 3, 1.15, 0.56, 0);
    L.box(0.62, 2.7, 0.62, 0, y - 0.1, 0);
    L.floors(0.62, 2.7, 0.62, 0, y - 0.1, 0, 26, L_FAINT, 0.3);
    L.piers(0.62, 2.7, 0.62, 0, y - 0.1, 0, 5, L_INK, 0.35);
    eave(L, 0.5, 0.5, 0.22, 0, y + 2.6, 0, 0.3);
    lift(L, 0.56, 0.3, y + 0.1, y + 2.5);
  }
  stadium(lot(2, -2.3, 1), 2.5, 0.8);
  lanternDome(lot(2, 0.5, 1), 1.7, 3.5);
  stepTower((L = lot(2, 3.1, 1)), 1.35, 5.2);
  lift(L, -0.84, 0.3, 0.3, 3.2);
  domeHall(lot(2, 5.6, 1), 1.35, 3.4, "onion", false);
  cantilever(lot(2, 8.0, 1), 1.1, 4.4);
  deco((L = lot(2, 10.3, 1)), 0.95, 4.9);
  lift(L, 0.62, 0.3, 0.3, 3.4);
  hall(lot(2, 12.8, 1.1), 1.7);

  // ---- the near layer: low, so the city stands behind it.
  obelisk(lot(3, -13.0, 1), 1.9);
  earthen(lot(3, -11.1, 1), 0.95, 2.3);
  gate(lot(3, -8.5, 0.92));
  stepPyramid(lot(3, -6.0, 1), 5, 2.5, 1.5);
  temple(lot(3, -3.5, 1), 2.1);
  // The second obelisk stands in a small plaza between the colonnade and the domed hall.
  L = lot(3, -2.0, 1, 0.62);
  obelisk(L, 1.6);
  L.ring(0.34, 0, 0.004, 0, { scallop: [12, 0.06], seg: 72, w: 0.45 });
  L.ring(0.26, 0, 0.004, 0, { w: 0.35, col: L_FAINT });
  domeHall(lot(3, -0.6, 1), 1.5, 2.6, "pointed", true);
  pagoda(lot(3, 2.0, 1), 5, 0.95, 0.66);
  hypostyle(lot(3, 4.5, 1), 2.0, 0.78);
  cathedral(lot(3, 6.95, 1));
  stupa(lot(3, 9.45, 1), 1.3, 2.3);
  screenWall(lot(3, 11.6, 1), 1.9, 1.05);
  shell(lot(3, 13.6, 1), 1.9, 0.9);

  // ---- marker lights stepping up three towers.
  const marks: Array<[number, number, number, number]> = [
    [0.2 + 0.4, LAYERS[1]!.z, 8.9, 0],
    [-11.6, LAYERS[0]!.z, 9.5, 0.3],
    [3.1, LAYERS[2]!.z, 5.2, 0.6],
  ];
  for (const [x, z, top, ph] of marks)
    for (let i = 0; i < 6; i++) b.box(B, 0.03, 0.03, 0.03, { at: [x, top + 0.08 + i * 0.1, z], accent: LIGHT, phase: ph - i / 6, edges: false });

  // ---- the ribbons: the band of the page, built.
  const K = 0.46;
  const along = (x0: number, x1: number, z: number, yb: number, ya: number, ph: number, za = 0.25) => (u: number): V3 => {
    const x = x0 + (x1 - x0) * u;
    return [x, Math.max(0.2, yb + ya * band(K * x, ph)), z + za * sin(0.5 * x + ph)];
  };
  const bell = (w: number, p = 0.5) => (u: number) => w * Math.pow(Math.max(0, sin(PI * u)), p) + 0.002;
  const rail = along(-13.5, 13.5, STREETS[2], 1.25, 0.75, 0.6, 0.2);
  ribbon(b, rail, { seg: 220, width: bell(0.26, 0.4), arch: 0.2, strands: 4, waves: 14, lw: 0.9 });
  const rail2 = along(-14, 14, STREETS[1], 2.9, 1.5, 2.3);
  ribbon(b, rail2, { seg: 200, width: bell(0.5), arch: 0.35, strands: 5, waves: 10, lw: 0.75 });
  ribbon(b, along(-15, 15, STREETS[0], 4.6, 1.9, 4.1, 0.3), { seg: 180, width: bell(0.7), arch: 0.4, strands: 5, waves: 8, lw: 0.55 });
  // A canopy flowing along the feet of the near layer.
  ribbon(b, along(-9.5, 9.5, 1.75, 0.16, 0.1, 1.4, 0.1), { seg: 160, width: bell(0.2, 0.6), arch: 0.5, strands: 3, waves: 12, lw: 0.9 });
  // Piers under the rail, so it stands.
  for (let i = 1; i < 18; i++) {
    const p = rail(i / 18);
    b.line(B, [[p[0], 0, p[2]], [p[0], p[1], p[2]]], { w: 0.4, col: L_FAINT });
  }
  // Ribbons that sweep in along the ground and climb the tallest towers.
  const waisted = (u: number) => 0.62 + 0.42 * Math.pow(Math.abs(cos(PI * 0.9 * u)), 1.4);
  const climb = (x: number, z: number, r: number, y0: number, y1: number, a0: number, turn: number, flare: number, w: number, lw: number, shape: (u: number) => number = waisted, lean = 0.05) => {
    const rr = (u: number) => r * shape(u) + flare * Math.pow(1 - u, 2.4);
    ribbon(
      b,
      (u) => {
        const a = a0 + turn * u;
        return [x + cos(a) * rr(u) + lean * (y0 + (y1 - y0) * u), y0 + (y1 - y0) * smooth(u * 0.9 + 0.05), z + sin(a) * rr(u) * 0.8];
      },
      { seg: 110, width: bell(w, 0.7), normal: (u) => [cos(a0 + turn * u), 0.35 * (1 - u), sin(a0 + turn * u)], arch: 0.3, strands: 3, waves: 5, lw },
    );
  };
  climb(0.2, LAYERS[1]!.z, 0.8, 0.5, 7.6, 2.6, -5.2, 3.4, 0.2, 0.7);
  climb(0.2, LAYERS[1]!.z, 0.8, 0.4, 6.2, 0.2, 4.6, 2.8, 0.16, 0.7);
  // Round the feet of the two other tall towers the ribbons only gather into a podium.
  climb(5.6, LAYERS[0]!.z, 1.95, 0.5, 2.3, 0.4, 5.0, 4.2, 0.28, 0.5, () => 1, 0);
  climb(-10.7, LAYERS[1]!.z, 0.92, 0.5, 1.75, 3.0, -4.0, 2.4, 0.15, 0.7, () => 1, 0);
  // Skybridges: short arcs from one tower into the next.
  const bridge = (a: V3, c: V3, rise: number, w: number, lw: number) =>
    ribbon(b, (u) => [a[0] + (c[0] - a[0]) * u, a[1] + (c[1] - a[1]) * u + rise * sin(PI * u), a[2] + (c[2] - a[2]) * u], { seg: 40, width: () => w, arch: 0.5, strands: 2, waves: 2, lw });
  bridge([-5.1, 2.6, LAYERS[2]!.z], [-7.4, 3.3, LAYERS[2]!.z], 0.34, 0.07, 0.8);
  bridge([3.1, 3.0, LAYERS[2]!.z], [5.6, 2.3, LAYERS[2]!.z], 0.3, 0.07, 0.8);
  bridge([2.9, 4.2, LAYERS[1]!.z], [0.6, 4.9, LAYERS[1]!.z], 0.4, 0.08, 0.64);
  bridge([-5.3, 4.4, LAYERS[1]!.z], [-7.4, 4.0, LAYERS[1]!.z], 0.4, 0.08, 0.64);
  bridge([8.0, 3.2, LAYERS[2]!.z], [10.3, 3.0, LAYERS[2]!.z], 0.3, 0.07, 0.8);

  // ---- landing pads on a handful of roofs and on two skybridges.
  const pads: Pad[] = [
    [-7.7, 4.83, LAYERS[2]!.z],
    [-12.68, 2.76, LAYERS[2]!.z],
    [8.0, 4.42, LAYERS[2]!.z],
    [4.35, 3.04, LAYERS[2]!.z],
    [4.5, 1.19, LAYERS[3]!.z],
    [1.75, 5.04, LAYERS[1]!.z],
  ];
  for (const [x, y, z] of pads) {
    b.cyl(B, 0.2, 0.02, { at: [x, y, z], seg: 14, edges: false });
    b.circle(B, 0.2, { at: [x, y + 0.012, z], w: 0.6, seg: 18 });
    b.circle(B, 0.12, { at: [x, y + 0.012, z], w: 0.4, col: L_FAINT, seg: 14 });
    b.line(B, [[x - 0.07, y + 0.012, z], [x + 0.07, y + 0.012, z]], { w: 0.4 });
    b.line(B, [[x, y + 0.012, z - 0.07], [x, y + 0.012, z + 0.07]], { w: 0.4 });
  }

  // ---- the water: wave-lines, widening toward the viewer.
  for (let i = 0; i < 15; i++) {
    const z = 2.0 + i * 0.26 * (1 + i * 0.07);
    const pts: V3[] = [];
    for (let x = -17; x <= 17; x += 0.2) pts.push([x, 0, z + 0.06 * (1 + i * 0.1) * band(1.25 * x + i * 0.8, i * 0.7)]);
    b.line(B, pts, { w: 0.5, col: i % 2 === 0 ? L_INK : L_FAINT });
  }
  for (const z of [STREETS[0], STREETS[1], STREETS[2]]) {
    const pts: V3[] = [];
    for (let x = -16; x <= 16; x += 0.25) pts.push([x, 0, z + 0.2 * band(0.8 * x, z)]);
    b.line(B, pts, { w: 0.4, col: L_HAIR });
  }

  // ---- lift guides: a hairline and its floors.
  for (const f of lifts) {
    b.line(B, [[f.x, f.y0 - 0.15, f.z], [f.x, f.y1 + 0.25, f.z]], { w: 0.4, col: L_FAINT });
    for (let y = f.y0; y <= f.y1 + 0.01; y += (f.y1 - f.y0) / 6) b.line(B, [[f.x - 0.04, y, f.z], [f.x + 0.04, y, f.z]], { w: 0.4, col: L_FAINT });
  }

  // ---- the lanes: hairlines the traffic follows, lifted clear of the roofs.
  const traffic = lanes();
  const p: V3 = [0, 0, 0];
  for (const ln of traffic) {
    clear(ln, obstacles);
    const pts: V3[] = [];
    for (let i = 0; i < 200; i++) pts.push([...lanePoint(ln, (i / 200) * TAU, p)] as V3);
    b.line(B, pts, { w: 0.4, col: L_HAIR, closed: true });
  }

  return { m: b.build(shared), traffic, lifts, pads, rails: [rail, rail2] };
}

// --------------------------------------------------------------- the traffic

interface Lane {
  cx: number;
  cz: number;
  ax: number;
  az: number;
  y: number;
  /** How much higher the far side of the loop runs than the near side. */
  dy: number;
  ay: number;
  ky: number;
  ph: number;
  /** Laps a second; the sign is the direction. */
  speed: number;
  cars: number;
  lift: Float32Array;
}

const LANE_N = 256;

function lanePoint(l: Lane, th: number, out: V3): V3 {
  const f = ((((th / TAU) % 1) + 1) % 1) * LANE_N;
  const i = Math.floor(f);
  const lift = l.lift[i % LANE_N]! + (l.lift[(i + 1) % LANE_N]! - l.lift[i % LANE_N]!) * (f - i);
  out[0] = l.cx + l.ax * cos(th);
  out[1] = l.y - l.dy * sin(th) + l.ay * sin(l.ky * th + l.ph) + lift;
  out[2] = l.cz + l.az * sin(th) + 0.22 * sin(3 * th + l.ph);
  return out;
}

/** Raise a lane smoothly wherever it would pass through a building. */
function clear(l: Lane, obstacles: Obstacle[]): void {
  const need = new Float32Array(LANE_N);
  const p: V3 = [0, 0, 0];
  const pad = 0.3;
  for (let i = 0; i < LANE_N; i++) {
    lanePoint(l, (i / LANE_N) * TAU, p);
    let top = -1;
    for (const o of obstacles) if (p[0] > o[0] - pad && p[0] < o[1] + pad && p[2] > o[2] - pad && p[2] < o[3] + pad) top = Math.max(top, o[4]);
    need[i] = Math.max(0, top + 0.3 - p[1]);
  }
  // Widen each rise, then smooth it, so a craft climbs early and gently.
  let cur = need;
  for (let pass = 0; pass < 9; pass++) {
    const nx = new Float32Array(LANE_N);
    for (let i = 0; i < LANE_N; i++) nx[i] = Math.max(cur[(i + LANE_N - 1) % LANE_N]!, cur[i]!, cur[(i + 1) % LANE_N]!);
    cur = nx;
  }
  for (let pass = 0; pass < 40; pass++) {
    const nx = new Float32Array(LANE_N);
    for (let i = 0; i < LANE_N; i++) nx[i] = Math.max(need[i]!, (cur[(i + LANE_N - 1) % LANE_N]! + cur[i]! * 2 + cur[(i + 1) % LANE_N]!) / 4);
    cur = nx;
  }
  l.lift = cur;
}

const lane = (a: number, b: number, y: number, dy: number, ay: number, ky: number, ph: number, speed: number, cars: number, cx = 0): Lane => ({
  cx,
  cz: (a + b) / 2,
  // Wider than the city, so a loop turns beyond the last building of a row.
  ax: 17,
  az: Math.abs(a - b) / 2,
  y,
  dy,
  ay,
  ky,
  ph,
  speed,
  cars,
  lift: new Float32Array(LANE_N),
});

/** Behind the farthest layer. */
const BACK = -14.6;

/**
 * The lanes: long loops that run down one street and back along another,
 * turning beyond the ends of the rows, so the traffic goes round the
 * buildings. Each runs above the ribbon of its street.
 */
function lanes(): Lane[] {
  const S = STREETS;
  return [
    lane(S[2], S[3], 2.3, 0.5, 0.22, 3, 0.4, 0.0085, 5),
    lane(S[1], S[2], 4.2, 0.9, 0.3, 2, 1.9, -0.0075, 4, -0.5),
    lane(S[0], S[1], 6.3, 0.7, 0.3, 3, 3.1, 0.0065, 4, 0.5),
    lane(BACK, S[0], 7.5, 0.4, 0.3, 2, 4.4, -0.0055, 4),
    lane(S[1], S[3], 3.5, 1.5, 0.25, 2, 0.9, -0.007, 4, 1),
    lane(S[0], S[2], 5.1, 2.0, 0.3, 2, 2.6, 0.006, 4, -1),
  ];
}

function car(b: Builder, l: Link, s: number): void {
  const g = new THREE.SphereGeometry(1, 12, 8);
  g.scale(0.17 * s, 0.045 * s, 0.075 * s);
  b.add(l, g, { edges: false }, "y", 60);
  b.line(l, [[-0.06 * s, 0.04 * s, 0], [0.02 * s, 0.075 * s, 0], [0.1 * s, 0.035 * s, 0]], { w: 0.5 });
  for (const x of [-0.11, 0.11])
    for (const z of [-0.105, 0.105]) {
      b.line(l, [[x * s * 0.6, 0, 0], [x * s, 0.012 * s, z * s]], { w: 0.4 });
      b.circle(l, 0.05 * s, { at: [x * s, 0.016 * s, z * s], w: 0.45, seg: 10 });
    }
  b.box(l, 0.03 * s, 0.022 * s, 0.07 * s, { at: [-0.165 * s, 0, 0], accent: TEAL, edges: false });
}

function airship(b: Builder, l: Link, sc: number): void {
  const hull = new THREE.SphereGeometry(1, 20, 10);
  hull.scale(1.5 * sc, 0.34 * sc, 0.34 * sc);
  b.add(l, hull, { edges: false }, "y", 60);
  for (let i = -4; i <= 4; i++) {
    const u = i / 5;
    b.circle(l, 0.345 * sc * Math.sqrt(1 - u * u), { at: [u * 1.5 * sc, 0, 0], axis: "x", w: 0.45, seg: 22 });
  }
  b.box(l, 0.5 * sc, 0.09 * sc, 0.12 * sc, { at: [0.1 * sc, -0.37 * sc, 0] });
  for (const r of [0, PI / 2, PI, -PI / 2]) b.taper(l, 0.36 * sc, 0.02, 0.16 * sc, 0.02, 0.26 * sc, { at: [-1.3 * sc, cos(r) * 0.2 * sc, sin(r) * 0.2 * sc], rot: [r, 0, 0], lean: [-0.1 * sc, 0] });
  b.cyl(l, 0.03 * sc, 0.1 * sc, { at: [1.5 * sc, 0, 0], axis: "x", seg: 8, accent: TEAL });
}

function drone(b: Builder, l: Link, cargo: boolean): void {
  b.box(l, 0.09, 0.035, 0.09);
  for (const x of [-1, 1])
    for (const z of [-1, 1]) {
      b.line(l, [[0, 0.01, 0], [x * 0.12, 0.02, z * 0.12]], { w: 0.45 });
      b.circle(l, 0.06, { at: [x * 0.12, 0.03, z * 0.12], w: 0.45, seg: 10 });
    }
  b.box(l, 0.025, 0.02, 0.025, { at: [0, -0.028, 0], accent: TEAL, edges: false });
  if (!cargo) return;
  // A slung box on two lines.
  for (const x of [-0.04, 0.04]) b.line(l, [[x, -0.02, 0], [x * 0.6, -0.2, 0]], { w: 0.4 });
  b.box(l, 0.11, 0.09, 0.09, { at: [0, -0.245, 0], w: 0.7 });
}

/** The models every mover is a copy of, each about its own origin, nose to +x. */
function templates(): Record<string, Raw> {
  const make = (f: (b: Builder, l: Link) => void): Raw => {
    const b = new Builder();
    f(b, b.base);
    return b.raw();
  };
  return {
    car: make((b, l) => car(b, l, 1)),
    airship: make((b, l) => airship(b, l, 1)),
    drone: make((b, l) => drone(b, l, false)),
    cargo: make((b, l) => drone(b, l, true)),
    // A high, fast craft: a slim body and a swept wing.
    dart: make((b, l) => {
      b.taper(l, 0.34, 0.05, 0.02, 0.01, 0.03, { at: [0, 0, 0], rot: [0, 0, -PI / 2] });
      b.line(l, [[0.1, 0, 0], [-0.14, 0, 0.17], [-0.1, 0, 0], [-0.14, 0, -0.17], [0.1, 0, 0]], { w: 0.5 });
      b.box(l, 0.02, 0.016, 0.03, { at: [-0.17, 0, 0], accent: TEAL, edges: false });
    }),
    // A length of contrail, one unit long, behind the origin.
    trail: make((b, l) => b.line(l, [[0, 0, 0], [-1, 0, 0]], { w: 0.7, col: L_INK })),
    pod: make((b, l) => {
      b.box(l, 0.15, 0.2, 0.15, { at: [0, 0.1, 0], w: 0.8 });
      b.box(l, 0.155, 0.03, 0.155, { at: [0, 0.1, 0], accent: TEAL, edges: false });
      for (const y of [-0.03, 0.235]) {
        b.line(l, [[-0.13, y, 0], [0.13, y, 0]], { w: 0.45 });
        for (const x of [-0.13, 0.13]) b.circle(l, 0.065, { at: [x, y, 0], w: 0.45, seg: 10 });
      }
    }),
    // The dwell mark of a lift: a short teal stroke from the pod to its floor.
    mark: make((b, l) => {
      b.line(l, [[0.1, 0.1, 0], [0.42, 0.1, 0]], { w: 0.9, col: L_TEAL });
      b.line(l, [[0.42, 0.04, 0], [0.42, 0.16, 0]], { w: 0.9, col: L_TEAL });
    }),
    // The dwell mark of a landing pad: a teal ring.
    ring: make((b, l) => b.circle(l, 0.27, { at: [0, 0.014, 0], w: 0.9, col: L_TEAL, seg: 20 })),
    wagon: make((b, l) => {
      b.box(l, 0.44, 0.1, 0.13, { at: [0, 0.1, 0], w: 0.7 });
      for (const z of [-0.066, 0.066]) b.line(l, [[-0.19, 0.12, z], [0.19, 0.12, z]], { w: 0.5, col: L_TEAL });
    }),
  };
}

const wrap = (x: number, span: number) => ((x % span) + span) % span;

function head(o: Pose, dx: number, dy: number, dz: number): void {
  o.yaw = Math.atan2(-dz, dx);
  o.pitch = Math.atan2(dy, Math.hypot(dx, dz)) * 0.8;
}

/** A craft crossing the whole width on a curve, fading in and out at the ends. */
function crossing(o: Pose, at: number, dir: number, half: number, yf: (x: number) => number, zf: (x: number) => number): void {
  const x = dir * (wrap(at, 2 * half) - half);
  const x2 = x + dir * 0.12;
  o.x = x;
  o.y = yf(x);
  o.z = zf(x);
  head(o, x2 - x, yf(x2) - o.y, zf(x2) - o.z);
  o.fade = smooth((half - Math.abs(x)) / 3.5);
}

const DWELL = 2.2;

/** Every mover in the city. */
function buildSwarm(shared: Shared, c: City): { swarm: Swarm; counts: Record<string, number> } {
  const movers: Mover[] = [];
  const counts: Record<string, number> = {};
  const add = (what: string, m: Mover) => {
    counts[what] = (counts[what] ?? 0) + 1;
    movers.push(m);
  };
  let seed = 1;
  const r = () => rnd(seed++);

  // ---- the high sky: streams of craft in loose convoys, both ways.
  // z, height, wave, direction, speed, convoys, craft in each, size, pen, thinned on a phone.
  const streams: Array<[number, number, number, number, number, number, number, number, number, boolean]> = [
    [-16.8, 10.5, 0.35, -1, 0.24, 3, 2, 0.95, 0.5, true],
    [-15.4, 9.9, 0.4, 1, 0.3, 2, 4, 0.95, 0.55, true],
    [-13.8, 9.2, 0.5, -1, 0.36, 3, 2, 1.0, 0.6, true],
    [STREETS[0], 8.5, 0.45, 1, 0.46, 2, 3, 1.1, 0.7, false],
    [STREETS[1], 8.0, 0.4, -1, 0.56, 2, 3, 1.25, 0.85, false],
    [STREETS[2], 7.4, 0.35, 1, 0.66, 2, 3, 1.4, 1, false],
  ];
  streams.forEach(([z, y0, amp, dir, speed, convoys, each, s, pen, far], si) => {
    const half = 19;
    const ph = si * 1.7 + 0.5;
    const yf = (x: number) => y0 + amp * band(0.3 * x, ph);
    const zf = (x: number) => z + 0.35 * sin(0.21 * x + ph);
    const start = r() * 2 * half;
    for (let g = 0; g < convoys; g++)
      for (let k = 0; k < each; k++) {
        const off = start + (g * 2 * half) / convoys + (r() - 0.5) * 3 - k * (0.95 + r() * 0.25) * s;
        add("stream craft", {
          kind: "car",
          thin: far && (g + k) % 2 === 1,
          step: (t, o) => {
            crossing(o, speed * t + off, dir, half, yf, zf);
            o.s = s;
            o.pen = pen;
          },
        });
      }
  });

  // ---- high craft that leave a contrail.
  const TRAIL = 7;
  [
    [-18.5, 10.8, 1, 0.95, 0.02],
    [-17.5, 10.2, -1, 0.8, -0.015],
    [-19, 11.0, -1, 1.05, 0.01],
    [-16.5, 9.7, 1, 0.7, 0.012],
  ].forEach(([z, y0, dir, speed, slope], i) => {
    const half = 23;
    const off = r() * 2 * half;
    const yf = (x: number) => y0! + slope! * x * dir!;
    const zf = () => z!;
    add("contrail craft", {
      kind: "dart",
      thin: i % 2 === 1,
      step: (t, o) => {
        crossing(o, speed! * t + off, dir!, half, yf, zf);
        o.pen = 0.5;
      },
    });
    for (let k = 0; k < TRAIL; k++)
      movers.push({
        kind: "trail",
        thin: i % 2 === 1,
        step: (t, o) => {
          crossing(o, speed! * t + off - 0.14 - k * 0.8, dir!, half, yf, zf);
          o.s = 0.8;
          o.pen = 0.6;
          o.fade *= 0.7 * (1 - k / TRAIL);
        },
      });
  });

  // ---- airships: the two that were here, and three more of other sizes.
  [
    [STREETS[1], 7.1, 0.9, 0.14, 1, 0.9],
    [STREETS[0], 8.9, 0.62, 0.1, -1, 0.7],
    [-19, 9.9, 1.7, 0.05, 1, 0.5],
    [-16, 9.6, 0.8, 0.08, -1, 0.55],
    [STREETS[3], 5.9, 0.4, 0.12, -1, 1],
  ].forEach(([z, y, s, speed, dir, pen], i) => {
    const half = 20 + s! * 1.6;
    const off = r() * 2 * half;
    add("airships", {
      kind: "airship",
      step: (t, o) => {
        crossing(o, speed! * t + off, dir!, half, (x) => y! + 0.08 * sin(0.3 * x + i), () => z!);
        o.pitch = 0;
        o.s = s!;
        o.pen = pen!;
      },
    });
  });

  // ---- a ring of craft holding round the tallest tower.
  for (let k = 0; k < 8; k++)
    add("holding ring", {
      kind: "car",
      thin: k % 2 === 1,
      step: (t, o) => {
        const a = (k / 8) * TAU + t * 0.06;
        o.x = 5.6 + 2.1 * cos(a);
        o.y = 9.9 + 0.3 * sin(a + 0.6);
        o.z = LAYERS[0].z + 1.7 * sin(a);
        head(o, -2.1 * sin(a), 0.3 * cos(a + 0.6), 1.7 * cos(a));
        o.s = 0.95;
        o.pen = 0.55;
      },
    });

  // ---- the mid sky: cars on the street loops.
  const p: V3 = [0, 0, 0];
  const q: V3 = [0, 0, 0];
  for (const ln of c.traffic)
    for (let k = 0; k < ln.cars; k++) {
      const at = (k + 0.5 * r()) / ln.cars;
      const pen = clamp(1 + (ln.cz + 1) * 0.04, 0.55, 1);
      add("flying cars", {
        kind: "car",
        step: (t, o) => {
          const th = (at + t * ln.speed) * TAU;
          lanePoint(ln, th, p);
          lanePoint(ln, th + Math.sign(ln.speed) * 0.012, q);
          o.x = p[0];
          o.y = p[1];
          o.z = p[2];
          head(o, q[0] - p[0], q[1] - p[1], q[2] - p[2]);
          o.s = 1.4;
          o.pen = pen;
        },
      });
    }

  // ---- craft spiralling up and down the fluid tower, along its strands.
  // x, z, foot radius, height, base, lean, craft.
  [
    [0.2, LAYERS[1].z, 0.75, 8.9, 0, 0.045, 5],
  ].forEach(([x, z, rad, h, y0, lean, n], ti) => {
    for (let k = 0; k < n!; k++) {
      const up = (k + ti) % 2 === 0;
      const period = 70 + 18 * r();
      const off = r();
      const turns = 2.2;
      const at = (u: number, out: V3) => {
        const a = (k / n!) * TAU + turns * TAU * u * (ti % 2 ? -1 : 1);
        const rr = rad! * (0.56 + 0.44 * Math.pow(Math.abs(cos(PI * (0.9 * u + 0.03))), 1.4)) + 0.32;
        out[0] = x! + cos(a) * rr + lean! * u * h!;
        out[1] = y0! + 0.3 + u * h! * 0.9;
        out[2] = z! + sin(a) * rr * 0.8;
      };
      add("spiral craft", {
        kind: "car",
        step: (t, o) => {
          const f = wrap(t / period + off, 1);
          const u = up ? f : 1 - f;
          at(u, p);
          at(u + (up ? 0.004 : -0.004), q);
          o.x = p[0];
          o.y = p[1];
          o.z = p[2];
          head(o, q[0] - p[0], q[1] - p[1], q[2] - p[2]);
          o.fade = smooth(f / 0.07) * smooth((1 - f) / 0.07);
          o.s = 1.1;
          o.pen = z! < -10 ? 0.6 : 0.75;
        },
      });
    }
  });

  // ---- shuttles between the landing pads, and the pads' dwell marks.
  const CYCLE = 48;
  const SIT = 4.5;
  const RISE = 3.5;
  const pairs: Array<[number, number, number]> = [
    [0, 1, 6.0],
    [2, 3, 6.2],
    [4, 5, 6.6],
  ];
  /** Where a shuttle is in its round: at which end, how far risen, how far across. */
  const round = (t: number) => {
    const u = wrap(t, CYCLE);
    const halfC = CYCLE / 2;
    const back = u >= halfC;
    const v = back ? u - halfC : u;
    const fly = halfC - SIT - 2 * RISE;
    const rise = smooth((v - SIT) / RISE) * smooth((halfC - v) / RISE);
    const across = smooth((v - SIT - RISE) / fly);
    return { back, rise, c: back ? 1 - across : across, sitting: v < SIT ? (back ? 1 : 0) : -1, dwell: smooth(v / 0.5) * smooth((SIT - v) / 0.5) };
  };
  pairs.forEach(([ia, ib, cruise], pi) => {
    const A = c.pads[ia]!;
    const Bp = c.pads[ib]!;
    for (let k = 0; k < 2; k++) {
      const off = pi * 9.7 + (k * CYCLE) / 2;
      add("pad shuttles", {
        kind: "car",
        step: (t, o) => {
          const w = round(t + off);
          const arc = sin(PI * w.c);
          o.x = A[0] + (Bp[0] - A[0]) * w.c;
          o.z = A[2] + (Bp[2] - A[2]) * w.c;
          o.y = A[1] + (Bp[1] - A[1]) * w.c + 0.05 + 1.1 * w.rise + (cruise - 1.1 - Math.max(A[1], Bp[1])) * arc;
          const d = w.back ? -1 : 1;
          o.yaw = Math.atan2(-(Bp[2] - A[2]) * d, (Bp[0] - A[0]) * d);
          o.s = 1.2;
          o.pen = 0.85;
        },
      });
    }
    [ia, ib].forEach((pad, end) => {
      const P = c.pads[pad]!;
      movers.push({
        kind: "ring",
        step: (t, o) => {
          let d = 0;
          for (let k = 0; k < 2; k++) {
            const w = round(t + pi * 9.7 + (k * CYCLE) / 2);
            if (w.sitting === end) d = Math.max(d, w.dwell);
          }
          o.x = P[0];
          o.y = P[1];
          o.z = P[2];
          o.fade = d;
        },
      });
    });
  });

  // ---- cargo drones carrying slung boxes from one building to another.
  // from x, y → to x, y, street, seconds.
  [
    [-9.5, 3.0, -3.5, 2.5, STREETS[2], 64],
    [6.5, 2.7, 11.5, 3.4, STREETS[2], 56],
    [-11, 5.4, -4.5, 4.9, STREETS[1], 72],
    [2, 5.6, 9, 4.9, STREETS[1], 68],
    [-4, 1.6, 3, 2.2, STREETS[3], 60],
    [-3, 7.2, 4, 6.9, STREETS[0], 78],
  ].forEach(([x0, y0, x1, y1, z, period], i) => {
    const off = r() * period!;
    add("cargo drones", {
      kind: "cargo",
      step: (t, o) => {
        const u = 0.5 - 0.5 * cos(((t + off) / period!) * TAU);
        o.x = x0! + (x1! - x0!) * u;
        o.y = y0! + (y1! - y0!) * u + 0.35 * sin(PI * u) + 0.04 * sin(t * 0.6 + i);
        o.z = z! + 0.3 * sin(u * PI * 2 + i);
        o.pen = clamp(1 + (z! + 1) * 0.04, 0.6, 1);
      },
    });
  });
  [
    [-6.6, 3.2, 1.4],
    [3.4, 4.3, -1.6],
    [8.6, 5.4, -5.6],
    [-3.0, 6.2, -5.4],
  ].forEach(([x, y, z], i) =>
    add("hovering drones", {
      kind: "drone",
      step: (t, o) => {
        o.x = x! + 0.5 * sin(t * 0.21 + i * 2.1);
        o.y = y! + 0.12 * sin(t * 0.5 + i);
        o.z = z! + 0.3 * sin(t * 0.17 + i * 1.3);
        o.yaw = 0.4 * sin(t * 0.13 + i);
      },
    }),
  );

  // ---- the low sky: craft skimming the water.
  [
    [2.9, 1, 0.62],
    [3.5, -1, 0.5],
    [4.2, 1, 0.74],
    [5.0, -1, 0.58],
    [3.1, -1, 0.8],
  ].forEach(([z, dir, speed], i) => {
    const off = r() * 38;
    add("water skimmers", {
      kind: "car",
      step: (t, o) => {
        crossing(o, speed! * t + off, dir!, 19, (x) => 0.2 + 0.05 * sin(1.1 * x + i), (x) => z! + 0.25 * sin(0.4 * x + i * 2));
        o.s = 1.25;
      },
    });
  });

  // ---- two trains, each on its own ribbon.
  c.rails.forEach((rail, ri) => {
    const up = ri ? 0.2 : 0.07;
    for (let k = 0; k < 3; k++)
      add("train cars", {
        kind: "wagon",
        step: (t, o) => {
          const f = wrap(t * (ri ? -0.011 : 0.016) + ri * 0.4 - k * (ri ? -0.0185 : 0.0185), 1);
          const u = 0.05 + 0.9 * f;
          const a = rail(u);
          const d = rail(u + (ri ? -0.004 : 0.004));
          o.x = a[0];
          o.y = a[1] + up;
          o.z = a[2];
          head(o, d[0] - a[0], d[1] - a[1], d[2] - a[2]);
          o.pitch /= 0.8;
          o.fade = smooth(f / 0.05) * smooth((1 - f) / 0.05);
          o.pen = ri ? 0.8 : 1;
        },
      });
  });

  // ---- the lifts: pods that stop at floors, and expresses that do not.
  c.lifts.forEach((f, i) => {
    const pen = clamp(1 + (f.z + 1) * 0.04, 0.55, 1);
    if (f.express) {
      const period = 30 + 10 * r();
      const off = r() * period;
      add("express lifts", {
        kind: "pod",
        step: (t, o) => {
          // Up the whole height, a breath at the top, and down again.
          const u = wrap((t + off) / period, 1);
          const k = u < 0.5 ? smooth(u / 0.42) : 1 - smooth((u - 0.5) / 0.42);
          o.x = f.x;
          o.y = f.y0 + (f.y1 - f.y0) * k;
          o.z = f.z;
          o.pen = pen;
        },
      });
      return;
    }
    const order = [0, 6, 2, 5, 1, 4, 3];
    const stops = order.map((_, j) => f.y0 + ((f.y1 - f.y0) * order[(j + i * 2) % 7]!) / 6);
    const speed = 0.3 + 0.32 * r();
    const legs = stops.map((y, j) => 1.6 + Math.abs(stops[(j + 1) % stops.length]! - y) / speed);
    const total = legs.reduce((a, l) => a + l + DWELL, 0);
    const off = r() * total;
    const where = (t: number): [number, number] => {
      let u = (t + off) % total;
      for (let j = 0; j < stops.length; j++) {
        const from = stops[j]!;
        if (u < DWELL) return [from, smooth(u / 0.4) * smooth((DWELL - u) / 0.4)];
        u -= DWELL;
        if (u < legs[j]!) return [from + (stops[(j + 1) % stops.length]! - from) * smooth(u / legs[j]!), 0];
        u -= legs[j]!;
      }
      return [stops[0]!, 0];
    };
    add("lift pods", {
      kind: "pod",
      step: (t, o) => {
        o.x = f.x;
        o.y = where(t)[0];
        o.z = f.z;
        o.pen = pen;
      },
    });
    movers.push({
      kind: "mark",
      step: (t, o) => {
        const [y, dwell] = where(t);
        o.x = f.x;
        o.y = y;
        o.z = f.z;
        o.yaw = f.side > 0 ? 0 : PI;
        o.fade = dwell;
        o.pen = pen;
      },
    });
  });

  return { swarm: new Swarm(shared, templates(), movers), counts };
}

/** The whole city: [the static skyline, the swarm of everything that moves]. */
export function city(shared: Shared): Drawable[] {
  const built = buildStatic(shared);
  return [built.m, buildSwarm(shared, built).swarm];
}

/** How many movers of each kind there are (for reports and tests). */
export function cityCensus(shared: Shared): Record<string, number> {
  const built = buildStatic(shared);
  const { swarm, counts } = buildSwarm(shared, built);
  built.m.dispose();
  swarm.dispose();
  return counts;
}
