/**
 * The engraving renderer: how a solid machine becomes an inked plate.
 *
 * Three passes per machine, all opaque ink on the page ground (no glow, no
 * bloom, no additive blending):
 *
 *   hull    back faces pushed out along smoothed normals, in ink — the heavy
 *           silhouette line an engraver cuts first
 *   solid   front faces in ground colour (this is the hidden-line removal),
 *           shaded with screen-space parallel hatching: line weight follows
 *           how far a face turns from the light, cross-hatched in deep shade
 *   lines   crease edges and drawn detail (seams, vents, cable runs, rosette
 *           rings) as real quads with their own weights
 *
 * A machine is ONE merged geometry. Every vertex carries the index of the
 * link (rigid part) it belongs to and the vertex shader moves it by that
 * link's matrix, so an articulated robot costs three draw calls.
 */
import * as THREE from "three";

export type V3 = [number, number, number];
export type RGB = [number, number, number];

export interface Palette {
  ink: RGB;
  ground: RGB;
  teal: RGB;
  mint: RGB;
}

/** Accent slots on solids. */
export const INK = 0;
export const TEAL = 1;
/** A status light: mint, blinking on its own phase. */
export const LIGHT = 2;
/** A dark part: ground mixed toward ink, still hatched (tyres, belts, glass). */
export const DARK = 3;

/** Line colour slots. */
export const L_INK = 0;
export const L_TEAL = 1;
export const L_FAINT = 2;

export const MAX_LINKS = 28;

// ------------------------------------------------------------------ shaders

const LINK_CHUNK = /* glsl */ `
  attribute float link;
  uniform mat4 uLinks[${MAX_LINKS}];
`;

const SOLID_VERT = /* glsl */ `
  ${LINK_CHUNK}
  attribute float accent;
  attribute float phase;
  varying vec3 vN;
  varying float vAccent;
  varying float vPhase;
  void main() {
    mat4 L = uLinks[int(link + 0.5)];
    vec4 wp = modelMatrix * L * vec4(position, 1.0);
    vN = mat3(viewMatrix) * mat3(modelMatrix) * mat3(L) * normal;
    vAccent = accent;
    vPhase = phase;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const SOLID_FRAG = /* glsl */ `
  precision highp float;
  uniform vec3 uInk;
  uniform vec3 uGround;
  uniform vec3 uTeal;
  uniform vec3 uMint;
  uniform vec3 uLight;
  uniform float uDpr;
  uniform float uTime;
  uniform float uAlpha;
  varying vec3 vN;
  varying float vAccent;
  varying float vPhase;

  // Ink coverage of one family of parallel lines. 'dark' is the fraction of
  // each period that is ink, so the line swells as the face turns away.
  float hatch(vec2 p, float ang, float spacing, float dark) {
    float c = dot(p, vec2(cos(ang), sin(ang))) / spacing;
    float f = abs(fract(c) - 0.5) * 2.0;
    float aa = 1.4 / spacing;
    return 1.0 - smoothstep(dark - aa, dark + aa, f);
  }

  void main() {
    vec3 n = normalize(vN);
    if (!gl_FrontFacing) n = -n;
    float lit = dot(n, normalize(uLight));
    float shade = clamp(0.5 - 0.5 * lit, 0.0, 1.0);
    bool dark = vAccent > 2.5;
    if (dark) shade = min(1.0, shade + 0.42);

    vec2 p = gl_FragCoord.xy / uDpr;
    // Three weights of shade, as an engraver lays them: a fine first course
    // on anything turned from the light, a heavier course over it, then a
    // cross course in the deepest shade.
    float tone = smoothstep(0.2, 0.9, shade);
    float ink = tone > 0.02 ? hatch(p, 0.62, 3.2, 0.1 + tone * 0.5) * smoothstep(0.02, 0.12, tone) : 0.0;
    float deep = smoothstep(0.62, 1.0, shade);
    if (deep > 0.02) ink = max(ink, hatch(p, -0.95, 3.2, deep * 0.52));

    vec3 base = uGround;
    float inkStrength = 0.88;
    if (vAccent > 0.5 && vAccent < 1.5) {
      base = mix(uGround, uTeal, 0.9);
      inkStrength = 0.6;
    } else if (vAccent > 1.5 && vAccent < 2.5) {
      float on = step(0.0, sin(uTime * 1.7 + vPhase * 6.2831));
      base = mix(mix(uGround, uInk, 0.25), uMint, 0.35 + 0.65 * on);
      ink = 0.0;
    } else if (dark) {
      base = mix(uGround, uInk, 0.2);
    }
    vec3 col = mix(base, uInk, ink * inkStrength);
    gl_FragColor = vec4(col * uAlpha, uAlpha);
  }
`;

const HULL_VERT = /* glsl */ `
  ${LINK_CHUNK}
  attribute vec3 snormal;
  uniform vec2 uRes;
  uniform float uWidth;
  void main() {
    mat4 L = uLinks[int(link + 0.5)];
    vec4 cp = projectionMatrix * viewMatrix * modelMatrix * L * vec4(position, 1.0);
    vec3 n = mat3(viewMatrix) * mat3(modelMatrix) * mat3(L) * snormal;
    vec2 d = n.xy;
    float len = length(d);
    d = len > 1e-5 ? d / len : vec2(0.0);
    cp.xy += d * uWidth / uRes * 2.0 * cp.w;
    gl_Position = cp;
  }
`;

const HULL_FRAG = /* glsl */ `
  precision highp float;
  uniform vec3 uInk;
  void main() { gl_FragColor = vec4(uInk, 1.0); }
`;

const LINE_VERT = /* glsl */ `
  attribute vec3 iStart;
  attribute vec3 iEnd;
  attribute float iLink;
  attribute float iW;
  attribute float iCol;
  uniform mat4 uLinks[${MAX_LINKS}];
  uniform vec2 uRes;
  uniform float uWidth;
  varying float vCol;
  varying float vSide;
  varying float vHalf;
  void main() {
    mat4 M = projectionMatrix * viewMatrix * modelMatrix * uLinks[int(iLink + 0.5)];
    vec4 a = M * vec4(iStart, 1.0);
    vec4 b = M * vec4(iEnd, 1.0);
    vec2 sa = a.xy / max(a.w, 1e-4) * uRes * 0.5;
    vec2 sb = b.xy / max(b.w, 1e-4) * uRes * 0.5;
    vec2 dir = sb - sa;
    float len = length(dir);
    dir = len > 1e-4 ? dir / len : vec2(1.0, 0.0);
    vec2 nrm = vec2(-dir.y, dir.x);
    float w = uWidth * iW;
    vec4 cp = mix(a, b, position.y);
    // Half a width past each end, so consecutive segments join without gaps.
    vec2 px = nrm * position.x * (w + 1.0) + dir * (position.y - 0.5) * w;
    cp.xy += px / uRes * 2.0 * cp.w;
    // Lift the line toward the eye along its own view ray by a sliver of its
    // distance, so it sits proud of the face it is drawn on at any depth
    // without moving on screen.
    float k = 1.0 - 0.0045;
    float pz = projectionMatrix[3][2];
    cp.xy *= k;
    cp.z = (cp.z - pz) * k + pz;
    cp.w *= k;
    gl_Position = cp;
    vCol = iCol;
    vSide = position.x * (w + 1.0);
    vHalf = w * 0.5;
  }
`;

const LINE_FRAG = /* glsl */ `
  precision highp float;
  uniform vec3 uInk;
  uniform vec3 uTeal;
  varying float vCol;
  varying float vSide;
  varying float vHalf;
  void main() {
    float a = 1.0 - smoothstep(vHalf - 0.5, vHalf + 0.5, abs(vSide));
    vec3 col = vCol > 0.5 && vCol < 1.5 ? uTeal : uInk;
    if (vCol > 1.5) a *= 0.34;
    if (a < 0.01) discard;
    gl_FragColor = vec4(col, a);
  }
`;

// ----------------------------------------------------------- shared uniforms

export interface Shared {
  uInk: { value: THREE.Color };
  uGround: { value: THREE.Color };
  uTeal: { value: THREE.Color };
  uMint: { value: THREE.Color };
  uLight: { value: THREE.Vector3 };
  uDpr: { value: number };
  uTime: { value: number };
  uAlpha: { value: number };
  uRes: { value: THREE.Vector2 };
  uHull: { value: number };
  uLine: { value: number };
}

export function createShared(): Shared {
  return {
    uInk: { value: new THREE.Color(0x0a1b2e) },
    uGround: { value: new THREE.Color(0xf7f3e9) },
    uTeal: { value: new THREE.Color(0x10b39e) },
    uMint: { value: new THREE.Color(0x7ee6d1) },
    // View space: over the viewer's left shoulder, from above.
    uLight: { value: new THREE.Vector3(-0.55, 0.72, 0.62).normalize() },
    uDpr: { value: 1 },
    uTime: { value: 0 },
    uAlpha: { value: 0.93 },
    uRes: { value: new THREE.Vector2(1, 1) },
    uHull: { value: 1.5 },
    uLine: { value: 1 },
  };
}

// ------------------------------------------------------------------ builder

export interface Opt {
  at?: V3;
  rot?: V3;
  accent?: number;
  /** Blink phase 0..1 for LIGHT parts. */
  phase?: number;
  /** Draw crease edges (default true). */
  edges?: boolean;
  /** Weight of this part's crease edges (default 1). */
  w?: number;
}

export type Axis = "x" | "y" | "z";

export interface Link extends THREE.Object3D {
  userData: { i: number };
}

const AXIS_ROT: Record<Axis, THREE.Euler> = {
  y: new THREE.Euler(0, 0, 0),
  x: new THREE.Euler(0, 0, -Math.PI / 2),
  z: new THREE.Euler(Math.PI / 2, 0, 0),
};

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _qa = new THREE.Quaternion();
const _e = new THREE.Euler();
const _v = new THREE.Vector3();
const _n = new THREE.Vector3();
const _one = new THREE.Vector3(1, 1, 1);
const _nm = new THREE.Matrix3();

/** Accumulates one machine: links, solid primitives and drawn lines. */
export class Builder {
  readonly root = new THREE.Object3D();
  readonly links: Link[] = [];
  private pos: number[] = [];
  private nor: number[] = [];
  private sno: number[] = [];
  private lk: number[] = [];
  private acc: number[] = [];
  private ph: number[] = [];
  private idx: number[] = [];
  private ls: number[] = [];
  private le: number[] = [];
  private ll: number[] = [];
  private lw: number[] = [];
  private lc: number[] = [];

  constructor() {
    const base = this.root as unknown as Link;
    base.userData = { i: 0 };
    this.links.push(base);
  }

  /** The machine's fixed frame (link 0). */
  get base(): Link {
    return this.links[0]!;
  }

  link(parent: Link, at: V3 = [0, 0, 0], rot: V3 = [0, 0, 0]): Link {
    if (this.links.length >= MAX_LINKS) throw new Error("machine has too many links");
    const l = new THREE.Object3D() as unknown as Link;
    l.position.set(at[0], at[1], at[2]);
    l.rotation.set(rot[0], rot[1], rot[2]);
    l.userData = { i: this.links.length };
    parent.add(l);
    this.links.push(l);
    return l;
  }

  private matrix(o: Opt, axis: Axis = "y"): THREE.Matrix4 {
    const at = o.at ?? [0, 0, 0];
    const rot = o.rot ?? [0, 0, 0];
    _q.setFromEuler(_e.set(rot[0], rot[1], rot[2]));
    if (axis !== "y") _q.multiply(_qa.setFromEuler(AXIS_ROT[axis]));
    return _m.compose(_v.set(at[0], at[1], at[2]), _q, _one);
  }

  /** Bake a geometry into the machine, in `link`'s local frame. */
  add(link: Link, geo: THREE.BufferGeometry, o: Opt = {}, axis: Axis = "y", edgeAngle = 26): void {
    const m = this.matrix(o, axis).clone();
    _nm.setFromMatrix4(m);
    const p = geo.getAttribute("position");
    const n = geo.getAttribute("normal");
    const base = this.pos.length / 3;
    const li = link.userData.i;

    // Smoothed normals for the hull: average over coincident positions.
    const sums = new Map<string, [number, number, number]>();
    const keys: string[] = [];
    for (let i = 0; i < p.count; i++) {
      const k = `${Math.round(p.getX(i) * 2000)},${Math.round(p.getY(i) * 2000)},${Math.round(p.getZ(i) * 2000)}`;
      keys.push(k);
      const s = sums.get(k) ?? [0, 0, 0];
      s[0] += n.getX(i);
      s[1] += n.getY(i);
      s[2] += n.getZ(i);
      sums.set(k, s);
    }

    for (let i = 0; i < p.count; i++) {
      _v.set(p.getX(i), p.getY(i), p.getZ(i)).applyMatrix4(m);
      this.pos.push(_v.x, _v.y, _v.z);
      _n.set(n.getX(i), n.getY(i), n.getZ(i)).applyMatrix3(_nm).normalize();
      this.nor.push(_n.x, _n.y, _n.z);
      const s = sums.get(keys[i]!)!;
      _n.set(s[0], s[1], s[2]).applyMatrix3(_nm).normalize();
      this.sno.push(_n.x, _n.y, _n.z);
      this.lk.push(li);
      this.acc.push(o.accent ?? INK);
      this.ph.push(o.phase ?? 0);
    }
    const index = geo.getIndex();
    if (index) for (let i = 0; i < index.count; i++) this.idx.push(base + index.getX(i));
    else for (let i = 0; i < p.count; i++) this.idx.push(base + i);

    if (o.edges !== false) {
      const eg = new THREE.EdgesGeometry(geo, edgeAngle);
      const ep = eg.getAttribute("position");
      const col = o.accent === TEAL ? L_TEAL : L_INK;
      for (let i = 0; i < ep.count; i += 2) {
        _v.set(ep.getX(i), ep.getY(i), ep.getZ(i)).applyMatrix4(m);
        this.ls.push(_v.x, _v.y, _v.z);
        _v.set(ep.getX(i + 1), ep.getY(i + 1), ep.getZ(i + 1)).applyMatrix4(m);
        this.le.push(_v.x, _v.y, _v.z);
        this.ll.push(li);
        this.lw.push(o.w ?? 1);
        this.lc.push(col);
      }
      eg.dispose();
    }
    geo.dispose();
  }

  box(link: Link, sx: number, sy: number, sz: number, o: Opt = {}): void {
    this.add(link, new THREE.BoxGeometry(sx, sy, sz), o);
  }

  /**
   * A tapered block: (xb × zb) at the bottom, (xt × zt) at the top, h tall,
   * with the top optionally shifted by `lean` [x, z]. The armour plate.
   */
  taper(link: Link, xb: number, zb: number, xt: number, zt: number, h: number, o: Opt & { lean?: [number, number] } = {}): void {
    const g = new THREE.BoxGeometry(1, h, 1).toNonIndexed();
    const p = g.getAttribute("position");
    const lean = o.lean ?? [0, 0];
    for (let i = 0; i < p.count; i++) {
      const top = p.getY(i) > 0;
      p.setX(i, p.getX(i) * (top ? xt : xb) + (top ? lean[0] : 0));
      p.setZ(i, p.getZ(i) * (top ? zt : zb) + (top ? lean[1] : 0));
    }
    g.computeVertexNormals();
    this.add(link, g, o);
  }

  /** A cylinder (or cone/frustum with `rTop`) of length h along `axis`. */
  cyl(link: Link, r: number, h: number, o: Opt & { axis?: Axis; seg?: number; rTop?: number } = {}): void {
    this.add(link, new THREE.CylinderGeometry(o.rTop ?? r, r, h, o.seg ?? 20), o, o.axis ?? "y");
  }

  sph(link: Link, r: number, o: Opt & { seg?: number } = {}): void {
    this.add(link, new THREE.SphereGeometry(r, o.seg ?? 14, Math.max(8, Math.round((o.seg ?? 14) * 0.7))), o, "y", 60);
  }

  /** A ring of tube radius r around `axis`. */
  torus(link: Link, R: number, r: number, o: Opt & { axis?: Axis; seg?: number } = {}): void {
    const g = new THREE.TorusGeometry(R, r, 6, o.seg ?? 22);
    // TorusGeometry lies in the XY plane (axis z); turn it so 'y' is the default axis like cyl.
    g.rotateX(Math.PI / 2);
    this.add(link, g, { ...o, edges: false }, o.axis ?? "y");
  }

  /** A drawn polyline in the link's frame. */
  line(link: Link, pts: V3[], o: { w?: number; col?: number; closed?: boolean; at?: V3; rot?: V3 } = {}): void {
    const m = this.matrix({ at: o.at, rot: o.rot }).clone();
    const t = pts.map((p) => {
      _v.set(p[0], p[1], p[2]).applyMatrix4(m);
      return [_v.x, _v.y, _v.z] as V3;
    });
    const n = o.closed ? t.length : t.length - 1;
    for (let i = 0; i < n; i++) {
      const a = t[i]!;
      const b = t[(i + 1) % t.length]!;
      this.ls.push(a[0], a[1], a[2]);
      this.le.push(b[0], b[1], b[2]);
      this.ll.push(link.userData.i);
      this.lw.push(o.w ?? 0.7);
      this.lc.push(o.col ?? L_INK);
    }
  }

  /**
   * A drawn circle around `axis`. `scallop: [k, amp]` modulates the radius
   * with an integer harmonic — the guilloché rosette ring.
   */
  circle(
    link: Link,
    r: number,
    o: { at?: V3; rot?: V3; axis?: Axis; seg?: number; w?: number; col?: number; scallop?: [number, number]; arc?: [number, number] } = {},
  ): void {
    const seg = o.seg ?? 40;
    const [a0, a1] = o.arc ?? [0, Math.PI * 2];
    const closed = !o.arc;
    const pts: V3[] = [];
    const n = closed ? seg : seg + 1;
    for (let i = 0; i < n; i++) {
      const a = a0 + ((a1 - a0) * i) / seg;
      const rr = o.scallop ? r * (1 + o.scallop[1] * Math.cos(o.scallop[0] * a)) : r;
      const c = Math.cos(a) * rr;
      const s = Math.sin(a) * rr;
      pts.push(o.axis === "x" ? [0, c, s] : o.axis === "z" ? [c, s, 0] : [c, 0, s]);
    }
    this.line(link, pts, { w: o.w ?? 0.6, col: o.col, closed, at: o.at, rot: o.rot });
  }

  /** n small bolt heads on a circle of radius R around `axis`. */
  bolts(link: Link, R: number, n: number, size: number, o: { at?: V3; axis?: Axis; accent?: number } = {}): void {
    const at = o.at ?? [0, 0, 0];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const c = Math.cos(a) * R;
      const s = Math.sin(a) * R;
      const p: V3 = o.axis === "x" ? [at[0], at[1] + c, at[2] + s] : o.axis === "z" ? [at[0] + c, at[1] + s, at[2]] : [at[0] + c, at[1], at[2] + s];
      this.cyl(link, size, size * 0.9, { at: p, axis: o.axis ?? "y", seg: 6, accent: o.accent, w: 0.5 });
    }
  }

  build(shared: Shared): Machine {
    return new Machine(this, shared, {
      pos: this.pos,
      nor: this.nor,
      sno: this.sno,
      lk: this.lk,
      acc: this.acc,
      ph: this.ph,
      idx: this.idx,
      ls: this.ls,
      le: this.le,
      ll: this.ll,
      lw: this.lw,
      lc: this.lc,
    });
  }
}

interface Raw {
  pos: number[];
  nor: number[];
  sno: number[];
  lk: number[];
  acc: number[];
  ph: number[];
  idx: number[];
  ls: number[];
  le: number[];
  ll: number[];
  lw: number[];
  lc: number[];
}

/** A built machine: three meshes sharing one array of link matrices. */
export class Machine {
  readonly group = new THREE.Group();
  readonly links: Link[];
  readonly bounds = new THREE.Box3();
  /** Per-frame pose update, set by the rig: (time s, progress 0..1). */
  animate: (t: number, p: number) => void = () => undefined;
  /** Time offset so repeated machines do not move in step. */
  offset = 0;
  private readonly skeleton: THREE.Object3D;
  private readonly mats: THREE.Matrix4[] = [];
  private readonly disposables: Array<{ dispose(): void }> = [];
  private readonly local: THREE.Box3[] = [];

  constructor(b: Builder, shared: Shared, raw: Raw) {
    this.links = b.links;
    this.skeleton = b.root;
    for (let i = 0; i < MAX_LINKS; i++) this.mats.push(new THREE.Matrix4());

    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(raw.pos, 3));
    geo.setAttribute("normal", new THREE.Float32BufferAttribute(raw.nor, 3));
    geo.setAttribute("snormal", new THREE.Float32BufferAttribute(raw.sno, 3));
    geo.setAttribute("link", new THREE.Float32BufferAttribute(raw.lk, 1));
    geo.setAttribute("accent", new THREE.Float32BufferAttribute(raw.acc, 1));
    geo.setAttribute("phase", new THREE.Float32BufferAttribute(raw.ph, 1));
    geo.setIndex(raw.idx);

    const uLinks = { value: this.mats };
    const solid = new THREE.ShaderMaterial({
      vertexShader: SOLID_VERT,
      fragmentShader: SOLID_FRAG,
      uniforms: {
        uLinks,
        uInk: shared.uInk,
        uGround: shared.uGround,
        uTeal: shared.uTeal,
        uMint: shared.uMint,
        uLight: shared.uLight,
        uDpr: shared.uDpr,
        uTime: shared.uTime,
        uAlpha: shared.uAlpha,
      },
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: 1,
      polygonOffsetUnits: 2,
    });
    const hull = new THREE.ShaderMaterial({
      vertexShader: HULL_VERT,
      fragmentShader: HULL_FRAG,
      uniforms: { uLinks, uInk: shared.uInk, uRes: shared.uRes, uWidth: shared.uHull },
      side: THREE.BackSide,
    });

    const quad = new THREE.InstancedBufferGeometry();
    quad.setAttribute("position", new THREE.Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, -0.5, 1, 0, 0.5, 1, 0], 3));
    quad.setIndex([0, 1, 2, 2, 1, 3]);
    quad.setAttribute("iStart", new THREE.InstancedBufferAttribute(new Float32Array(raw.ls), 3));
    quad.setAttribute("iEnd", new THREE.InstancedBufferAttribute(new Float32Array(raw.le), 3));
    quad.setAttribute("iLink", new THREE.InstancedBufferAttribute(new Float32Array(raw.ll), 1));
    quad.setAttribute("iW", new THREE.InstancedBufferAttribute(new Float32Array(raw.lw), 1));
    quad.setAttribute("iCol", new THREE.InstancedBufferAttribute(new Float32Array(raw.lc), 1));
    quad.instanceCount = raw.ll.length;
    const line = new THREE.ShaderMaterial({
      vertexShader: LINE_VERT,
      fragmentShader: LINE_FRAG,
      uniforms: { uLinks, uInk: shared.uInk, uTeal: shared.uTeal, uRes: shared.uRes, uWidth: shared.uLine },
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    });

    const mHull = new THREE.Mesh(geo, hull);
    const mSolid = new THREE.Mesh(geo, solid);
    const mLine = new THREE.Mesh(quad, line);
    mHull.renderOrder = 0;
    mSolid.renderOrder = 1;
    mLine.renderOrder = 2;
    for (const m of [mHull, mSolid, mLine]) {
      m.frustumCulled = false;
      m.matrixAutoUpdate = true;
      this.group.add(m);
    }
    this.disposables.push(geo, quad, solid, hull, line);

    // Each link's own box, from its solids. Drawn lines are left out: they
    // sit on the solids or are floor dressing.
    for (let i = 0; i < this.links.length; i++) this.local.push(new THREE.Box3());
    const v = new THREE.Vector3();
    for (let i = 0; i < raw.pos.length; i += 3) this.local[raw.lk[i / 3]!]!.expandByPoint(v.set(raw.pos[i]!, raw.pos[i + 1]!, raw.pos[i + 2]!));
    this.measure([0]);
  }

  /**
   * Bounds of the machine over the given moments of its motion, in its own
   * frame — so a camera fitted to them never crops a reaching arm.
   */
  measure(times: number[]): void {
    this.bounds.makeEmpty();
    const box = new THREE.Box3();
    for (const t of times) {
      this.animate(t + this.offset, 0.5);
      this.pose();
      for (let i = 0; i < this.links.length; i++) {
        if (this.local[i]!.isEmpty()) continue;
        this.bounds.union(box.copy(this.local[i]!).applyMatrix4(this.mats[i]!));
      }
    }
  }

  /** Copy the links' current transforms into the shader's matrix array. */
  pose(): void {
    this.skeleton.updateMatrixWorld(true);
    for (let i = 0; i < this.links.length; i++) this.mats[i]!.copy(this.links[i]!.matrixWorld);
  }

  update(t: number, progress: number): void {
    this.animate(t + this.offset, progress);
    this.pose();
  }

  dispose(): void {
    for (const d of this.disposables) d.dispose();
  }
}
