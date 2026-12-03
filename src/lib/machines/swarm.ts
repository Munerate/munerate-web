/**
 * A swarm: many small movers drawn as one machine.
 *
 * Every mover is a copy of a template (a craft, a pod, a mark) baked into
 * one merged geometry, and each vertex knows which mover it belongs to. The
 * movers' poses live in a small float texture written once a frame, so a
 * hundred and more of them cost three draw calls: outline, relief, lines.
 * Each mover has its own fade, so nothing appears or leaves with a pop.
 */
import * as THREE from "three";
import { HULL_FRAG, LINE_FRAG, SOLID_FRAG, type Drawable, type Raw, type Shared } from "./engrave";

export interface Pose {
  x: number;
  y: number;
  z: number;
  /** Uniform scale. */
  s: number;
  /** Heading about the vertical; a mover's nose is +x. */
  yaw: number;
  pitch: number;
  /** 0 = absent, 1 = fully drawn. */
  fade: number;
  /** Pen weight: distant movers are drawn finer. */
  pen: number;
}

export interface Mover {
  kind: string;
  /** May be dropped on a small plate, to thin the far sky rather than shrink it. */
  thin?: boolean;
  step(t: number, o: Pose): void;
}

const MOVER_CHUNK = /* glsl */ `
  uniform sampler2D uMovers;
  uniform float uMoverN;
  varying float vFade;
  void mover(float i, out vec4 a, out vec4 b) {
    float u = (i + 0.5) / uMoverN;
    a = texture2D(uMovers, vec2(u, 0.25));
    b = texture2D(uMovers, vec2(u, 0.75));
  }
  vec3 turn(vec3 p, vec4 b) {
    float cz = cos(b.y);
    float sz = sin(b.y);
    p = vec3(p.x * cz - p.y * sz, p.x * sz + p.y * cz, p.z);
    float cy = cos(b.x);
    float sy = sin(b.x);
    return vec3(p.x * cy + p.z * sy, p.y, -p.x * sy + p.z * cy);
  }
`;

const SOLID_VERT = /* glsl */ `
  attribute float mv;
  attribute float accent;
  attribute float phase;
  varying vec3 vN;
  varying float vAccent;
  varying float vPhase;
  varying vec3 vW;
  varying float vDepth;
  ${MOVER_CHUNK}
  void main() {
    vec4 a;
    vec4 b;
    mover(mv, a, b);
    vec4 wp = modelMatrix * vec4(turn(position * a.w, b) + a.xyz, 1.0);
    vec4 vp = viewMatrix * wp;
    vN = mat3(viewMatrix) * mat3(modelMatrix) * turn(normal, b);
    vAccent = accent;
    vPhase = phase;
    vW = wp.xyz;
    vDepth = -vp.z;
    vFade = b.z;
    gl_Position = b.z < 0.004 ? vec4(0.0, 0.0, 2.0, 1.0) : projectionMatrix * vp;
  }
`;

const HULL_VERT = /* glsl */ `
  attribute float mv;
  attribute vec3 snormal;
  uniform vec2 uRes;
  uniform float uWidth;
  varying vec3 vW;
  varying float vDepth;
  ${MOVER_CHUNK}
  void main() {
    vec4 a;
    vec4 b;
    mover(mv, a, b);
    vec4 wp = modelMatrix * vec4(turn(position * a.w, b) + a.xyz, 1.0);
    vec4 vp = viewMatrix * wp;
    vec4 cp = projectionMatrix * vp;
    vec3 n = mat3(viewMatrix) * mat3(modelMatrix) * turn(snormal, b);
    vec2 d = n.xy;
    float len = length(d);
    d = len > 1e-5 ? d / len : vec2(0.0);
    cp.xy += d * uWidth * b.w / uRes * 2.0 * cp.w;
    vW = wp.xyz;
    vDepth = -vp.z;
    vFade = b.z;
    gl_Position = b.z < 0.004 ? vec4(0.0, 0.0, 2.0, 1.0) : cp;
  }
`;

const LINE_VERT = /* glsl */ `
  attribute vec3 iStart;
  attribute vec3 iEnd;
  attribute float iMv;
  attribute float iW;
  attribute float iCol;
  uniform vec2 uRes;
  uniform float uWidth;
  varying float vCol;
  varying float vSide;
  varying float vHalf;
  varying vec3 vW;
  varying float vDepth;
  ${MOVER_CHUNK}
  void main() {
    vec4 ma;
    vec4 mb;
    mover(iMv, ma, mb);
    vec4 wa = modelMatrix * vec4(turn(iStart * ma.w, mb) + ma.xyz, 1.0);
    vec4 wb = modelMatrix * vec4(turn(iEnd * ma.w, mb) + ma.xyz, 1.0);
    vec4 va = viewMatrix * wa;
    vec4 vb = viewMatrix * wb;
    vec4 a = projectionMatrix * va;
    vec4 b = projectionMatrix * vb;
    vec2 sa = a.xy / max(a.w, 1e-4) * uRes * 0.5;
    vec2 sb = b.xy / max(b.w, 1e-4) * uRes * 0.5;
    vec2 dir = sb - sa;
    float len = length(dir);
    dir = len > 1e-4 ? dir / len : vec2(1.0, 0.0);
    vec2 nrm = vec2(-dir.y, dir.x);
    float w = uWidth * iW * mb.w;
    vec4 cp = mix(a, b, position.y);
    vec2 px = nrm * position.x * (w + 1.0) + dir * (position.y - 0.5) * w;
    cp.xy += px / uRes * 2.0 * cp.w;
    float k = 1.0 - 0.0045;
    float pz = projectionMatrix[3][2];
    cp.xy *= k;
    cp.z = (cp.z - pz) * k + pz;
    cp.w *= k;
    vCol = iCol;
    vSide = position.x * (w + 1.0);
    vHalf = w * 0.5;
    vW = mix(wa.xyz, wb.xyz, position.y);
    vDepth = -mix(va.z, vb.z, position.y);
    vFade = mb.z;
    gl_Position = mb.z < 0.004 ? vec4(0.0, 0.0, 2.0, 1.0) : cp;
  }
`;

/** The engraving's own fragment shaders, with the mover's fade folded in. */
const faded = (src: string) => src.replace("precision highp float;", "precision highp float;\n  varying float vFade;").replace(/fade\(\)(?!\s*\{)/g, "(fade() * vFade)");

/** Plates narrower than this (CSS px) drop the movers marked `thin`. */
const SMALL_PLATE = 640;

export class Swarm implements Drawable {
  readonly group = new THREE.Group();
  readonly bounds = new THREE.Box3();
  offset = 0;
  readonly count: number;
  private readonly data: Float32Array;
  private readonly tex: THREE.DataTexture;
  private readonly pose: Pose = { x: 0, y: 0, z: 0, s: 1, yaw: 0, pitch: 0, fade: 1, pen: 1 };
  private readonly disposables: Array<{ dispose(): void }> = [];

  constructor(
    private readonly shared: Shared,
    templates: Record<string, Raw>,
    private readonly movers: Mover[],
  ) {
    const n = (this.count = movers.length);
    this.data = new Float32Array(n * 2 * 4);
    this.tex = new THREE.DataTexture(this.data, n, 2, THREE.RGBAFormat, THREE.FloatType);
    this.tex.minFilter = this.tex.magFilter = THREE.NearestFilter;
    this.tex.generateMipmaps = false;

    const pos: number[] = [];
    const nor: number[] = [];
    const sno: number[] = [];
    const acc: number[] = [];
    const ph: number[] = [];
    const mv: number[] = [];
    const idx: number[] = [];
    const ls: number[] = [];
    const le: number[] = [];
    const lw: number[] = [];
    const lc: number[] = [];
    const lm: number[] = [];
    movers.forEach((m, i) => {
      const t = templates[m.kind];
      if (!t) throw new Error(`no template for ${m.kind}`);
      const base = pos.length / 3;
      for (const v of t.pos) pos.push(v);
      for (const v of t.nor) nor.push(v);
      for (const v of t.sno) sno.push(v);
      for (const v of t.acc) acc.push(v);
      // Lights on different movers do not blink together.
      for (const v of t.ph) ph.push(v + i * 0.37);
      for (let k = 0; k < t.acc.length; k++) mv.push(i);
      for (const v of t.idx) idx.push(base + v);
      for (const v of t.ls) ls.push(v);
      for (const v of t.le) le.push(v);
      for (const v of t.lw) lw.push(v);
      for (const v of t.lc) lc.push(v);
      for (let k = 0; k < t.lw.length; k++) lm.push(i);
    });

    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
    geo.setAttribute("snormal", new THREE.Float32BufferAttribute(sno, 3));
    geo.setAttribute("accent", new THREE.Float32BufferAttribute(acc, 1));
    geo.setAttribute("phase", new THREE.Float32BufferAttribute(ph, 1));
    geo.setAttribute("mv", new THREE.Float32BufferAttribute(mv, 1));
    geo.setIndex(idx);

    const s = shared;
    const own = { uMovers: { value: this.tex }, uMoverN: { value: n } };
    const fades = { uRes: s.uRes, uVig: s.uVig, uFadeR: s.uFadeR, uFadeY: s.uFadeY, uFadeD: s.uFadeD, uFadeN: s.uFadeN };
    const solid = new THREE.ShaderMaterial({
      vertexShader: SOLID_VERT,
      fragmentShader: faded(SOLID_FRAG),
      uniforms: { ...own, ...fades, uInk: s.uInk, uGround: s.uGround, uTeal: s.uTeal, uMint: s.uMint, uLight: s.uLight, uDpr: s.uDpr, uTime: s.uTime, uAlpha: s.uAlpha, uInvert: s.uInvert, uPitch: s.uPitch, uRelief: s.uRelief, uBend: s.uBend },
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: 1,
      polygonOffsetUnits: 2,
    });
    const hull = new THREE.ShaderMaterial({
      vertexShader: HULL_VERT,
      fragmentShader: faded(HULL_FRAG),
      uniforms: { ...own, ...fades, uInk: s.uInk, uWidth: s.uHull },
      side: THREE.BackSide,
    });
    const quad = new THREE.InstancedBufferGeometry();
    quad.setAttribute("position", new THREE.Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, -0.5, 1, 0, 0.5, 1, 0], 3));
    quad.setIndex([0, 1, 2, 2, 1, 3]);
    quad.setAttribute("iStart", new THREE.InstancedBufferAttribute(new Float32Array(ls), 3));
    quad.setAttribute("iEnd", new THREE.InstancedBufferAttribute(new Float32Array(le), 3));
    quad.setAttribute("iMv", new THREE.InstancedBufferAttribute(new Float32Array(lm), 1));
    quad.setAttribute("iW", new THREE.InstancedBufferAttribute(new Float32Array(lw), 1));
    quad.setAttribute("iCol", new THREE.InstancedBufferAttribute(new Float32Array(lc), 1));
    quad.instanceCount = lm.length;
    const line = new THREE.ShaderMaterial({
      vertexShader: LINE_VERT,
      fragmentShader: faded(LINE_FRAG),
      uniforms: { ...own, ...fades, uInk: s.uInk, uTeal: s.uTeal, uMint: s.uMint, uAlarm: s.uAlarm, uWidth: s.uLine },
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const meshes = [new THREE.Mesh(geo, hull), new THREE.Mesh(geo, solid), new THREE.Mesh(quad, line)];
    meshes.forEach((m, i) => {
      m.renderOrder = i;
      m.frustumCulled = false;
      this.group.add(m);
    });
    this.disposables.push(geo, quad, solid, hull, line, this.tex);
    this.update(0);
  }

  measure(): void {
    // A swarm is dressing: it never sets the frame.
  }

  update(t: number): void {
    const small = this.shared.uRes.value.x / Math.max(1, this.shared.uDpr.value) < SMALL_PLATE;
    const n = this.count;
    const d = this.data;
    const o = this.pose;
    for (let i = 0; i < n; i++) {
      const m = this.movers[i]!;
      o.s = 1;
      o.yaw = 0;
      o.pitch = 0;
      o.fade = 1;
      o.pen = 1;
      m.step(t + this.offset, o);
      if (small && m.thin) o.fade = 0;
      const a = i * 4;
      const b = (n + i) * 4;
      d[a] = o.x;
      d[a + 1] = o.y;
      d[a + 2] = o.z;
      d[a + 3] = o.s;
      d[b] = o.yaw;
      d[b + 1] = o.pitch;
      d[b + 2] = o.fade;
      d[b + 3] = o.pen;
    }
    this.tex.needsUpdate = true;
  }

  dispose(): void {
    for (const x of this.disposables) x.dispose();
  }
}
