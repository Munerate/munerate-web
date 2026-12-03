/**
 * Lines that are drawn in time.
 *
 * A machine's lines are fixed geometry on rigid links. A narrative needs
 * lines that appear, fill, shorten and flow, so these two drawables do their
 * work in the shader instead:
 *
 *   Trace  polylines revealed through a moving window along their length:
 *          a gauge filling, a bar shortening, a mark being struck
 *   Flow   a bundle of travelling wave-lines whose shape is computed per
 *          vertex: a current through the figure, or capital flowing in
 *
 * Both draw over the solids (no depth test) in the same hairline language
 * and dissolve at the stage's edges like everything else.
 */
import * as THREE from "three";
import { FADE_CHUNK, type Drawable, type Shared, type V3 } from "./engrave";

const QUAD = [-0.5, 0, 0, 0.5, 0, 0, -0.5, 1, 0, 0.5, 1, 0];

/** The shared tail of both vertex shaders: a thick line from a to b. */
const EXPAND = /* glsl */ `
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
    vec4 cp = mix(a, b, position.y);
    vec2 px = nrm * position.x * (w + 1.0) + dir * (position.y - 0.5) * w;
    cp.xy += px / uRes * 2.0 * cp.w;
    gl_Position = cp;
    vSide = position.x * (w + 1.0);
    vHalf = w * 0.5;
    vW = mix(wa.xyz, wb.xyz, position.y);
    vDepth = -mix(va.z, vb.z, position.y);
`;

const COLOUR = /* glsl */ `
  uniform vec3 uInk;
  uniform vec3 uTeal;
  uniform vec3 uMint;
  uniform vec3 uAlarm;
  vec3 slot(float c) {
    return c > 0.5 && c < 1.5 ? uTeal : c > 2.5 && c < 3.5 ? uMint : c > 4.5 ? uAlarm : uInk;
  }
  float strength(float c) {
    return c > 1.5 && c < 2.5 ? 0.4 : c > 3.5 && c < 4.5 ? 0.26 : 1.0;
  }
`;

function fades(shared: Shared) {
  return {
    uRes: shared.uRes,
    uVig: shared.uVig,
    uFadeR: shared.uFadeR,
    uFadeY: shared.uFadeY,
    uFadeD: shared.uFadeD,
    uFadeN: shared.uFadeN,
    uInk: shared.uInk,
    uTeal: shared.uTeal,
    uMint: shared.uMint,
    uAlarm: shared.uAlarm,
    uWidth: shared.uLine,
  };
}

function drawable(mesh: THREE.Mesh, dispose: () => void): Drawable {
  const group = new THREE.Group();
  mesh.frustumCulled = false;
  mesh.renderOrder = 3;
  group.add(mesh);
  return { group, bounds: new THREE.Box3(), offset: 0, measure: () => undefined, update: () => undefined, dispose };
}

// -------------------------------------------------------------------- trace

export interface TracePath {
  pts: V3[];
  col: number;
  /** Line weight (default 0.6). */
  w?: number;
}

export interface Trace extends Drawable {
  /** Visible window along the paths, 0..1. */
  from: { value: number };
  to: { value: number };
  alpha: { value: number };
}

/**
 * Polylines revealed by a window [from, to] along their length. With
 * `sequential` the paths are one continuous run; otherwise each path runs
 * 0..1 on its own and they are revealed together.
 */
export function trace(shared: Shared, paths: TracePath[], sequential = false): Trace {
  const starts: number[] = [];
  const ends: number[] = [];
  const us: number[] = [];
  const ws: number[] = [];
  const cols: number[] = [];
  const lengths = paths.map((p) => p.pts.reduce((s, q, i) => (i ? s + Math.hypot(q[0] - p.pts[i - 1]![0], q[1] - p.pts[i - 1]![1], q[2] - p.pts[i - 1]![2]) : 0), 0));
  const total = lengths.reduce((a, b) => a + b, 0) || 1;
  let before = 0;
  paths.forEach((p, k) => {
    let run = 0;
    for (let i = 1; i < p.pts.length; i++) {
      const a = p.pts[i - 1]!;
      const c = p.pts[i]!;
      const d = Math.hypot(c[0] - a[0], c[1] - a[1], c[2] - a[2]);
      const u0 = sequential ? (before + run) / total : run / (lengths[k] || 1);
      const u1 = sequential ? (before + run + d) / total : (run + d) / (lengths[k] || 1);
      starts.push(...a);
      ends.push(...c);
      us.push(u0, u1);
      ws.push(p.w ?? 0.6);
      cols.push(p.col);
      run += d;
    }
    before += lengths[k]!;
  });
  const geo = new THREE.InstancedBufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(QUAD, 3));
  geo.setIndex([0, 1, 2, 2, 1, 3]);
  geo.setAttribute("iStart", new THREE.InstancedBufferAttribute(new Float32Array(starts), 3));
  geo.setAttribute("iEnd", new THREE.InstancedBufferAttribute(new Float32Array(ends), 3));
  geo.setAttribute("iU", new THREE.InstancedBufferAttribute(new Float32Array(us), 2));
  geo.setAttribute("iW", new THREE.InstancedBufferAttribute(new Float32Array(ws), 1));
  geo.setAttribute("iCol", new THREE.InstancedBufferAttribute(new Float32Array(cols), 1));
  geo.instanceCount = ws.length;
  const from = { value: 0 };
  const to = { value: 0 };
  const alpha = { value: 1 };
  const mat = new THREE.ShaderMaterial({
    vertexShader: /* glsl */ `
      attribute vec3 iStart;
      attribute vec3 iEnd;
      attribute vec2 iU;
      attribute float iW;
      attribute float iCol;
      uniform vec2 uRes;
      uniform float uWidth;
      varying float vCol;
      varying float vU;
      varying float vSide;
      varying float vHalf;
      varying vec3 vW;
      varying float vDepth;
      void main() {
        vec4 wa = modelMatrix * vec4(iStart, 1.0);
        vec4 wb = modelMatrix * vec4(iEnd, 1.0);
        float w = uWidth * iW;
        ${EXPAND}
        vCol = iCol;
        vU = mix(iU.x, iU.y, position.y);
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      uniform float uFrom;
      uniform float uTo;
      uniform float uAlpha;
      varying float vCol;
      varying float vU;
      varying float vSide;
      varying float vHalf;
      ${COLOUR}
      ${FADE_CHUNK}
      void main() {
        if (vU < uFrom || vU > uTo) discard;
        float a = 1.0 - smoothstep(vHalf - 0.5, vHalf + 0.5, abs(vSide));
        a *= strength(vCol) * uAlpha * fade();
        if (a < 0.01) discard;
        gl_FragColor = vec4(slot(vCol), a);
      }
    `,
    uniforms: { ...fades(shared), uFrom: from, uTo: to, uAlpha: alpha },
    transparent: true,
    depthWrite: false,
    depthTest: false,
    side: THREE.DoubleSide,
  });
  const d = drawable(new THREE.Mesh(geo, mat), () => {
    geo.dispose();
    mat.dispose();
  });
  return Object.assign(d, { from, to, alpha });
}

// --------------------------------------------------------------------- flow

export interface Flow extends Drawable {
  /** 0 hides the flow, 1 shows it in full. */
  gain: { value: number };
}

export interface FlowSpec {
  /**
   * "through": a band from a to b that enters loose and leaves in step,
   * pinched where it passes `waist` points. "into": a fan from an arc of
   * radius r about `centre` converging on b.
   */
  mode: "through" | "into";
  a: V3;
  b: V3;
  lines: number;
  /** Half-height of the band (through) or half-angle of the fan (into). */
  spread: number;
  /** through: x positions where the band is drawn tight. */
  waist?: number[];
  /** into: the arc's centre, radius and mid-angle. */
  centre?: V3;
  radius?: number;
  angle?: number;
}

/** A bundle of travelling wave-lines, shaped in the vertex shader. */
export function flow(shared: Shared, spec: FlowSpec, segments = 110): Flow {
  const n = spec.lines * segments;
  const iLine = new Float32Array(n);
  const iU = new Float32Array(n * 2);
  const iCol = new Float32Array(n);
  for (let i = 0; i < spec.lines; i++) {
    for (let s = 0; s < segments; s++) {
      const k = i * segments + s;
      iLine[k] = i;
      iU[k * 2] = s / segments;
      iU[k * 2 + 1] = (s + 1) / segments;
      iCol[k] = i % 3 === 1 ? 1 : i % 7 === 3 ? 3 : 0;
    }
  }
  const geo = new THREE.InstancedBufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(QUAD, 3));
  geo.setIndex([0, 1, 2, 2, 1, 3]);
  geo.setAttribute("iLine", new THREE.InstancedBufferAttribute(iLine, 1));
  geo.setAttribute("iU", new THREE.InstancedBufferAttribute(iU, 2));
  geo.setAttribute("iCol", new THREE.InstancedBufferAttribute(iCol, 1));
  geo.instanceCount = n;
  const gain = { value: 0 };
  const waist = [...(spec.waist ?? []), 99, 99, 99].slice(0, 3);
  const mat = new THREE.ShaderMaterial({
    vertexShader: /* glsl */ `
      attribute float iLine;
      attribute vec2 iU;
      attribute float iCol;
      uniform vec2 uRes;
      uniform float uWidth;
      uniform float uTime;
      uniform float uLines;
      uniform float uMode;
      uniform vec3 uA;
      uniform vec3 uB;
      uniform float uSpread;
      uniform vec3 uWaist;
      uniform vec3 uCentre;
      uniform float uRadius;
      uniform float uAngle;
      varying float vCol;
      varying float vU;
      varying float vSide;
      varying float vHalf;
      varying vec3 vW;
      varying float vDepth;
      float hash(float n) { return fract(sin(n * 127.1 + 311.7) * 43758.5453); }
      vec3 at(float i, float u) {
        float t = uTime;
        float rank = (i + 0.5) / uLines - 0.5;
        float h1 = hash(i * 3.1), h2 = hash(i * 5.7 + 1.0), h3 = hash(i * 9.3 + 2.0);
        if (uMode < 0.5) {
          // Through: loose on the way in, in step on the way out, and drawn
          // tight wherever it passes through the figure.
          vec3 p = mix(uA, uB, u);
          float o = smoothstep(0.3, 0.72, u);
          float chaos = 0.9 * (h1 - 0.5) + 0.55 * sin(p.x * (2.0 + 3.0 * h2) - t * (0.9 + h3) + 6.283 * h1) + 0.3 * sin(p.x * (6.0 + 5.0 * h3) - t * (1.5 + h2) + 6.283 * h2);
          float fam = mod(i, 2.0) < 0.5 ? 0.0 : 3.14159265;
          float order = rank * 1.1 + 0.42 * sin(p.x * 11.0 - t * 2.4 + fam);
          float pinch = 1.0;
          for (int k = 0; k < 3; k++) pinch = min(pinch, smoothstep(0.0, 0.3, abs(p.x - uWaist[k])));
          p.y += mix(chaos, order, o) * uSpread * (0.22 + 0.78 * pinch);
          return p;
        }
        // Into: each line leaves its own point on the arc and all of them
        // converge, in step, on the one place.
        float ang = uAngle + rank * 2.0 * uSpread;
        vec3 src = uCentre + vec3(cos(ang), sin(ang), 0.0) * uRadius;
        vec3 p = mix(src, uB, u);
        vec2 d = normalize(uB.xy - src.xy);
        float fam = mod(i, 2.0) < 0.5 ? 0.0 : 3.14159265;
        float wob = 0.035 * sin(u * 26.0 + t * 2.6 + fam) * (1.0 - u) * (0.3 + 0.7 * smoothstep(0.0, 0.12, u));
        p.xy += vec2(-d.y, d.x) * wob;
        return p;
      }
      void main() {
        vec4 wa = modelMatrix * vec4(at(iLine, iU.x), 1.0);
        vec4 wb = modelMatrix * vec4(at(iLine, iU.y), 1.0);
        float w = uWidth * 0.7;
        ${EXPAND}
        vCol = iCol;
        vU = mix(iU.x, iU.y, position.y);
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      uniform float uGain;
      uniform float uMode;
      uniform float uTime;
      varying float vCol;
      varying float vU;
      varying float vSide;
      varying float vHalf;
      ${COLOUR}
      ${FADE_CHUNK}
      void main() {
        float a = 1.0 - smoothstep(vHalf - 0.5, vHalf + 0.5, abs(vSide));
        // Soft at both ends, so the bundle has no cut edge.
        a *= smoothstep(0.0, 0.1, vU) * (1.0 - smoothstep(0.9, 1.0, vU));
        vec3 col = slot(vCol);
        if (uMode < 0.5) {
          // Colour declares itself only once the band is in step.
          col = mix(uInk, col, smoothstep(0.35, 0.8, vU));
          a *= mix(0.5, 0.95, smoothstep(0.3, 0.75, vU));
        } else {
          // A slow pulse runs inward along the lines.
          a *= 0.55 + 0.45 * sin(vU * 14.0 - uTime * 3.2);
        }
        a *= uGain * fade();
        if (a < 0.01) discard;
        gl_FragColor = vec4(col, a);
      }
    `,
    uniforms: {
      ...fades(shared),
      uTime: shared.uTime,
      uLines: { value: spec.lines },
      uMode: { value: spec.mode === "through" ? 0 : 1 },
      uA: { value: new THREE.Vector3(...spec.a) },
      uB: { value: new THREE.Vector3(...spec.b) },
      uSpread: { value: spec.spread },
      uWaist: { value: new THREE.Vector3(waist[0], waist[1], waist[2]) },
      uCentre: { value: new THREE.Vector3(...(spec.centre ?? [0, 0, 0])) },
      uRadius: { value: spec.radius ?? 1 },
      uAngle: { value: spec.angle ?? 0 },
      uGain: gain,
    },
    transparent: true,
    depthWrite: false,
    depthTest: false,
    side: THREE.DoubleSide,
  });
  const d = drawable(new THREE.Mesh(geo, mat), () => {
    geo.dispose();
    mat.dispose();
  });
  return Object.assign(d, { gain });
}

// -------------------------------------------------------------------- morph

export interface MorphPair {
  /** The line at m = 0 and at m = 1: the same number of points in each. */
  src: V3[];
  dst: V3[];
  col: number;
  w: number;
  /** 0 moves first, 1 last. */
  delay: number;
  /** How strongly the line shows at m = 0 (default 0.5). */
  srcStrength?: number;
  /** How far it swings aside on the way, as a fraction of its travel (default 0.16; 0 = straight). */
  swing?: number;
}

export interface Morph extends Drawable {
  /** 0 = every line at its source, 1 = every line at its destination. */
  m: { value: number };
}

/**
 * Lines that travel from one drawing to another. Each keeps its identity:
 * a fin becomes a contour, a rectangle becomes a square, a straight rail
 * bends into a ring. They leave in order of `delay` and swing out along a
 * shallow arc on the way, so every moment between is an exploded drawing.
 * Depth-tested, so at m = 1 they sit behind the solids like drawn lines.
 */
export function morph(shared: Shared, pairs: MorphPair[]): Morph {
  const s0: number[] = [];
  const s1: number[] = [];
  const t0: number[] = [];
  const t1: number[] = [];
  const misc: number[] = []; // w, col, delay, srcStrength
  const swing: number[] = [];
  for (const p of pairs) {
    const n = Math.min(p.src.length, p.dst.length);
    for (let i = 1; i < n; i++) {
      s0.push(...p.src[i - 1]!);
      s1.push(...p.src[i]!);
      t0.push(...p.dst[i - 1]!);
      t1.push(...p.dst[i]!);
      misc.push(p.w, p.col, p.delay, p.srcStrength ?? 0.5);
      swing.push(p.swing ?? 0.16);
    }
  }
  const geo = new THREE.InstancedBufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(QUAD, 3));
  geo.setIndex([0, 1, 2, 2, 1, 3]);
  geo.setAttribute("iS0", new THREE.InstancedBufferAttribute(new Float32Array(s0), 3));
  geo.setAttribute("iS1", new THREE.InstancedBufferAttribute(new Float32Array(s1), 3));
  geo.setAttribute("iT0", new THREE.InstancedBufferAttribute(new Float32Array(t0), 3));
  geo.setAttribute("iT1", new THREE.InstancedBufferAttribute(new Float32Array(t1), 3));
  geo.setAttribute("iMisc", new THREE.InstancedBufferAttribute(new Float32Array(misc), 4));
  geo.setAttribute("iSwing", new THREE.InstancedBufferAttribute(new Float32Array(swing), 1));
  geo.instanceCount = misc.length / 4;
  const m = { value: 1 };
  const mat = new THREE.ShaderMaterial({
    vertexShader: /* glsl */ `
      attribute vec3 iS0;
      attribute vec3 iS1;
      attribute vec3 iT0;
      attribute vec3 iT1;
      attribute vec4 iMisc;
      attribute float iSwing;
      uniform vec2 uRes;
      uniform float uWidth;
      uniform float uM;
      varying float vCol;
      varying float vE;
      varying float vSrc;
      varying float vSide;
      varying float vHalf;
      varying vec3 vW;
      varying float vDepth;
      vec3 place(vec3 s, vec3 t, float e) {
        vec3 d = t - s;
        // Swing out to the side on the way: a shallow arc, not a straight slide.
        vec3 side = vec3(-d.y, d.x, 0.0);
        return mix(s, t, e) + side * iSwing * sin(e * 3.14159265);
      }
      void main() {
        float span = 0.42;
        float e = clamp((uM - iMisc.z * span) / (1.0 - span), 0.0, 1.0);
        e = e * e * (3.0 - 2.0 * e);
        vec4 wa = modelMatrix * vec4(place(iS0, iT0, e), 1.0);
        vec4 wb = modelMatrix * vec4(place(iS1, iT1, e), 1.0);
        float w = uWidth * mix(0.5, iMisc.x, e);
        ${EXPAND}
        vCol = iMisc.y;
        vE = e;
        vSrc = iMisc.w;
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      varying float vCol;
      varying float vE;
      varying float vSrc;
      varying float vSide;
      varying float vHalf;
      ${COLOUR}
      ${FADE_CHUNK}
      void main() {
        float a = 1.0 - smoothstep(vHalf - 0.5, vHalf + 0.5, abs(vSide));
        // Plain ink at the source; the line takes its own colour as it lands.
        vec3 col = mix(uInk, slot(vCol), smoothstep(0.6, 1.0, vE));
        a *= mix(vSrc, strength(vCol), vE) * fade();
        if (a < 0.01) discard;
        gl_FragColor = vec4(col, a);
      }
    `,
    uniforms: { ...fades(shared), uM: m },
    transparent: true,
    depthWrite: false,
    depthTest: true,
    side: THREE.DoubleSide,
  });
  const mesh = new THREE.Mesh(geo, mat);
  const d = drawable(mesh, () => {
    geo.dispose();
    mat.dispose();
  });
  // Drawn with the machine's own lines, not over the top of everything.
  mesh.renderOrder = 2;
  return Object.assign(d, { m });
}
