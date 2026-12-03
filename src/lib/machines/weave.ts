/**
 * The weave: the product in one band of lines.
 *
 * At the left the lines are a loose tangle of unrelated waves — raw
 * telemetry. Crossing four evenly spaced markers they come into step, until
 * at the right they are a tight, regular guilloché braid — an instrument.
 * The waves travel left to right; the order of the band stays where it is.
 *
 * Pure line-work, computed in the vertex shader so the motion is a true
 * travelling wave rather than a sliding picture.
 */
import * as THREE from "three";
import { FADE_CHUNK, type Drawable, type Shared } from "./engrave";

/** Length of the band along x, and its half-height. */
export const WEAVE_LENGTH = 10;
export const WEAVE_HALF = 0.62;

const VERT = /* glsl */ `
  attribute float iLine;
  attribute vec2 iU;
  attribute float iCol;
  uniform vec2 uRes;
  uniform float uWidth;
  uniform float uTime;
  uniform float uLines;
  varying float vCol;
  varying float vSide;
  varying float vHalf;
  varying float vOrder;
  varying vec3 vW;
  varying float vDepth;

  float hash(float n) { return fract(sin(n * 127.1 + 311.7) * 43758.5453); }

  // Where line i is at x (0..1 along the band), in world units.
  vec3 at(float i, float u) {
    float x = (u - 0.5) * ${WEAVE_LENGTH.toFixed(1)};
    // Order rises across the first three quarters and holds for the last.
    float o = smoothstep(0.04, 0.8, u);
    o = o * o * (3.0 - 2.0 * o);
    float t = uTime;
    // Chaos: three unrelated waves per line, each on its own clock.
    float a1 = hash(i * 3.1), a2 = hash(i * 5.7 + 1.0), a3 = hash(i * 9.3 + 2.0);
    float chaos =
      0.34 * (a1 - 0.2) * sin(x * (0.9 + 1.7 * a2) - t * (0.25 + 0.5 * a3) + 6.283 * a1)
      + 0.2 * sin(x * (2.2 + 2.6 * a3) - t * (0.4 + 0.5 * a1) + 6.283 * a2)
      + 0.09 * sin(x * (5.0 + 4.0 * a1) - t * (0.7 + 0.6 * a2) + 6.283 * a3)
      + (a2 - 0.5) * 0.5;
    // Order: evenly ranked strands, two interleaved families in antiphase.
    float rank = (i + 0.5) / uLines - 0.5;
    float fam = mod(i, 2.0) < 0.5 ? 0.0 : 3.14159265;
    float order = rank * 0.5 + 0.13 * sin(x * 7.2 - t * 0.9 + fam + rank * 2.2);
    float y = mix(chaos, order, o);
    return vec3(x, y * ${(WEAVE_HALF / 0.62).toFixed(3)}, 0.0);
  }

  void main() {
    vec3 p0 = at(iLine, iU.x);
    vec3 p1 = at(iLine, iU.y);
    vec4 wa = modelMatrix * vec4(p0, 1.0);
    vec4 wb = modelMatrix * vec4(p1, 1.0);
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
    float o = smoothstep(0.04, 0.8, mix(iU.x, iU.y, position.y));
    // The line firms up as it comes into order.
    float w = uWidth * mix(0.7, 1.0, o);
    vec4 cp = mix(a, b, position.y);
    vec2 px = nrm * position.x * (w + 1.0) + dir * (position.y - 0.5) * w;
    cp.xy += px / uRes * 2.0 * cp.w;
    gl_Position = cp;
    vCol = iCol;
    vSide = position.x * (w + 1.0);
    vHalf = w * 0.5;
    vOrder = o;
    vW = mix(wa.xyz, wb.xyz, position.y);
    vDepth = -mix(va.z, vb.z, position.y);
  }
`;

const FRAG = /* glsl */ `
  precision highp float;
  uniform vec3 uInk;
  uniform vec3 uTeal;
  uniform vec3 uMint;
  varying float vCol;
  varying float vSide;
  varying float vHalf;
  varying float vOrder;
  ${FADE_CHUNK}
  void main() {
    float a = 1.0 - smoothstep(vHalf - 0.5, vHalf + 0.5, abs(vSide));
    // Teal strands only declare themselves once the band is in order.
    vec3 col = vCol > 0.5 ? mix(uInk, vCol > 1.5 ? uMint : uTeal, smoothstep(0.35, 0.9, vOrder)) : uInk;
    a *= mix(0.42, 0.95, vOrder) * fade();
    if (a < 0.01) discard;
    gl_FragColor = vec4(col, a);
  }
`;

export function weave(shared: Shared, lines = 30, segments = 260): Drawable {
  const group = new THREE.Group();
  const quad = new THREE.InstancedBufferGeometry();
  quad.setAttribute("position", new THREE.Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, -0.5, 1, 0, 0.5, 1, 0], 3));
  quad.setIndex([0, 1, 2, 2, 1, 3]);
  const n = lines * segments;
  const iLine = new Float32Array(n);
  const iU = new Float32Array(n * 2);
  const iCol = new Float32Array(n);
  for (let i = 0; i < lines; i++) {
    for (let s = 0; s < segments; s++) {
      const k = i * segments + s;
      iLine[k] = i;
      iU[k * 2] = s / segments;
      iU[k * 2 + 1] = (s + 1) / segments;
      iCol[k] = i % 5 === 2 ? 1 : i % 11 === 6 ? 2 : 0;
    }
  }
  quad.setAttribute("iLine", new THREE.InstancedBufferAttribute(iLine, 1));
  quad.setAttribute("iU", new THREE.InstancedBufferAttribute(iU, 2));
  quad.setAttribute("iCol", new THREE.InstancedBufferAttribute(iCol, 1));
  quad.instanceCount = n;
  const mat = new THREE.ShaderMaterial({
    vertexShader: VERT,
    fragmentShader: FRAG,
    uniforms: {
      uRes: shared.uRes,
      uVig: shared.uVig,
      uFadeR: shared.uFadeR,
      uFadeY: shared.uFadeY,
      uFadeD: shared.uFadeD,
      uFadeN: shared.uFadeN,
      uInk: shared.uInk,
      uTeal: shared.uTeal,
      uMint: shared.uMint,
      uWidth: shared.uLine,
      uTime: shared.uTime,
      uLines: { value: lines },
    },
    transparent: true,
    depthWrite: false,
    depthTest: false,
    side: THREE.DoubleSide,
  });
  const mesh = new THREE.Mesh(quad, mat);
  mesh.frustumCulled = false;
  group.add(mesh);
  const bounds = new THREE.Box3(new THREE.Vector3(-WEAVE_LENGTH / 2, -WEAVE_HALF, 0), new THREE.Vector3(WEAVE_LENGTH / 2, WEAVE_HALF, 0));
  return {
    group,
    bounds,
    offset: 0,
    measure: () => undefined,
    update: () => undefined,
    dispose() {
      quad.dispose();
      mat.dispose();
    },
  };
}
