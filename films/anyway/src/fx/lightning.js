// fx/lightning.js — electric arcs for the ape's power-up and the meteor strike.
//
//  * Power-up (S.power > 0.25 until T.hit): jagged, branching bolts crawl over the ape from part to part (spiralling round
//    his arms and legs, leaping shoulder to head, hand to hand), discharge from his legs and hands into the ground, and big
//    bolts fall from the cloud vortex (~(0,600,30)) onto his head and the plaza. Every strike throws sparks and flashes a
//    light. Cyan-white until the gold transformation, gold-white after (a few cyan strays keep the crystal in the mix);
//    a burst of big bolts lands on him at T.gold.
//  * Meteor hit (2.15–2.5): small arcs crackle round the crystal in his left shoulder, with a burst of sparks.
//
// Deterministic: every bolt belongs to a channel; a channel's timeline is cut into windows and a seeded hash of
// (channel, window) decides whether a bolt fires in it, when, for how many frames and what shape. Time is quantised to
// film frames, so the motion-blur sub-frames of a frame all see the same bolts. The coarse shape of a bolt holds for its
// life, the fine zigzag is re-drawn every frame (the crackle). Nothing carries over between frames.
//
// Drawing: camera-facing ribbons with screen-space miter joins: a "core" ribbon (white-hot centre + hard coloured band)
// along the full jagged path and a wide soft "glow" ribbon along a decimated copy; radial glow sprites with a
// four-point star at strike points; two PointLights (kept in the scene at all times so the light count never changes)
// flash at the strongest strikes. Three draw calls.
import * as THREE from 'three';
import { T, LAYOUT, smooth, inv, clamp, lerp } from '../story.js';

const SPARK_LIFE = 0.8;                         // seconds a spark may outlive its bolt
const VORTEX = [0, 600, 30];
const CYAN = [0.30, 0.80, 1.95];                // the coloured band (linear HDR, before intensity)
const GOLD = [2.05, 1.12, 0.24];
const LCYAN = [0.55, 0.86, 1.0], LGOLD = [1.0, 0.70, 0.36];     // flash-light colours
const ENV = [1.0, 0.68, 0.94, 0.5, 0.8, 0.38, 0.22];            // brightness by frame of a bolt's life (re-strikes)
const groundY = (x, z) => (z >= 0 ? 0 : Math.max(LAYOUT.seaLevel, z * 0.02));
const JN = ['head', 'hairTop', 'chest', 'back', 'shoulderL', 'shoulderR', 'crystal', 'handL', 'handR', 'footL', 'footR'];
const TORSO = 0, HEAD = 1, ARML = 2, ARMR = 3, LEGL = 4, LEGR = 5;
// neighbouring parts an arc can leap between: [capsule a, s range on a, capsule b, s range on b, weight]
const ADJ = [
  [TORSO, 0.8, 1.0, ARML, 0.0, 0.3, 1.0], [TORSO, 0.8, 1.0, ARMR, 0.0, 0.3, 1.0],
  [TORSO, 0.85, 1.0, HEAD, 0.0, 0.5, 0.8],
  [TORSO, 0.0, 0.25, LEGL, 0.0, 0.35, 0.6], [TORSO, 0.0, 0.25, LEGR, 0.0, 0.35, 0.6],
  [HEAD, 0.3, 1.0, ARML, 0.0, 0.25, 0.6], [HEAD, 0.3, 1.0, ARMR, 0.0, 0.25, 0.6],
  [ARML, 0.55, 1.0, ARMR, 0.55, 1.0, 0.35], [LEGL, 0.3, 0.9, LEGR, 0.3, 0.9, 0.45],
  [ARML, 0.75, 1.0, LEGL, 0.2, 0.7, 0.4], [ARMR, 0.75, 1.0, LEGR, 0.2, 0.7, 0.4],
  [TORSO, 0.2, 0.75, ARML, 0.3, 0.85, 0.7], [TORSO, 0.2, 0.75, ARMR, 0.3, 0.85, 0.7],
];
const ADJW = ADJ.map((a) => a[6]);
const CAPW = [0.3, 0.12, 0.17, 0.17, 0.12, 0.12];
// an azimuth offset from the camera's side of a body part: the silhouette band (most readable), the front, or anywhere
function biasOff(r) {
  const u = r(), v = r(), sg = v < 0.5 ? -1 : 1, x = (v < 0.5 ? v : v - 0.5) * 2;
  return u < 0.45 ? sg * lerp(1.1, 1.9, x) : u < 0.8 ? sg * x * 1.1 : sg * x * Math.PI;
}

// ---------------------------------------------------------------- deterministic randomness
function rng(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function seed3(a, b, c = 0) {
  let h = Math.imul(a | 0, 0x27d4eb2d) ^ Math.imul((b | 0) + 0x3c6ef372, 0x165667b1) ^ Math.imul((c | 0) + 0x5be0cd19, 0x9e3779b1);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b); h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35); h ^= h >>> 16;
  return h >>> 0;
}
const hh = (a, b) => rng(seed3(a, b, 99))();
function pick(r, w) { let s = 0; for (const x of w) s += x; let u = r() * s; for (let i = 0; i < w.length; i++) { u -= w[i]; if (u <= 0) return i; } return w.length - 1; }

// ---------------------------------------------------------------- path building (flat [x,y,z,...] arrays)
const _p = [0, 0, 0];
function randPerp(dx, dy, dz, r) {
  let x = r() * 2 - 1, y = r() * 2 - 1, z = r() * 2 - 1;
  const k = x * dx + y * dy + z * dz; x -= k * dx; y -= k * dy; z -= k * dz;
  const l = Math.hypot(x, y, z) || 1; _p[0] = x / l; _p[1] = y / l; _p[2] = z / l;
}
// Midpoint displacement: each level splits every segment and kicks the midpoint sideways by `rough` x its length
// (x `decay` per level, so the big kinks dominate and the segments between them stay straight: an angular, drawn look).
// The kick goes mostly across the screen (perpendicular to the segment and the view ray), so the zigzag reads instead of
// hiding in depth; with `alt` the two coarsest levels alternate sides, giving the classic Z-shaped anime bolt.
// The first `keep` levels draw from rc (the bolt's lasting shape), the rest from rf (re-drawn every frame: the crackle).
let VIEW = null;
function jag(base, levels, rough, rc, rf, keep, alt = false, decay = 0.8) {
  let p = base, rg = rough;
  const cam = VIEW;
  for (let L = 0; L < levels; L++) {
    const r = L < keep ? rc : rf;
    const n = p.length / 3, q = new Array((2 * n - 1) * 3);
    for (let i = 0; i < n - 1; i++) {
      const j = i * 3, ax = p[j], ay = p[j + 1], az = p[j + 2], bx = p[j + 3], by = p[j + 4], bz = p[j + 5];
      let dx = bx - ax, dy = by - ay, dz = bz - az; const len = Math.hypot(dx, dy, dz) || 1e-6; dx /= len; dy /= len; dz /= len;
      randPerp(dx, dy, dz, r);
      const flip = r(), amp = len * rg * (0.35 + 0.65 * r());
      let ox = _p[0], oy = _p[1], oz = _p[2];
      if (cam) {
        const vx = (ax + bx) * 0.5 - cam.x, vy = (ay + by) * 0.5 - cam.y, vz = (az + bz) * 0.5 - cam.z;
        let sx = dy * vz - dz * vy, sy = dz * vx - dx * vz, sz = dx * vy - dy * vx;
        const sl = Math.hypot(sx, sy, sz);
        if (sl > 1e-6) {
          const sg = alt && L < 2 ? ((i & 1) ? 1 : -1) * (flip < 0.18 ? -1 : 1) : (flip < 0.5 ? -1 : 1);
          sx = sx / sl * sg; sy = sy / sl * sg; sz = sz / sl * sg;
          ox = sx + 0.4 * ox; oy = sy + 0.4 * oy; oz = sz + 0.4 * oz;
          const ol = Math.hypot(ox, oy, oz) || 1; ox /= ol; oy /= ol; oz /= ol;
        }
      }
      const o = i * 6;
      q[o] = ax; q[o + 1] = ay; q[o + 2] = az;
      q[o + 3] = (ax + bx) * 0.5 + ox * amp; q[o + 4] = (ay + by) * 0.5 + oy * amp; q[o + 5] = (az + bz) * 0.5 + oz * amp;
    }
    const e = (n - 1) * 3, o = (n - 1) * 6; q[o] = p[e]; q[o + 1] = p[e + 1]; q[o + 2] = p[e + 2];
    p = q; rg *= decay;
  }
  return p;
}
function bez(A, C, B, segs) {
  const out = new Array((segs + 1) * 3);
  for (let i = 0; i <= segs; i++) {
    const u = i / segs, a = (1 - u) * (1 - u), b = 2 * u * (1 - u), c = u * u;
    out[i * 3] = a * A.x + b * C.x + c * B.x; out[i * 3 + 1] = a * A.y + b * C.y + c * B.y; out[i * 3 + 2] = a * A.z + b * C.z + c * B.z;
  }
  return out;
}
function pathLen(p) { let s = 0; for (let i = 3; i < p.length; i += 3) s += Math.hypot(p[i] - p[i - 3], p[i + 1] - p[i - 2], p[i + 2] - p[i - 1]); return s; }

// ---------------------------------------------------------------- GPU side
const RIBBON_VS = /* glsl */`
attribute vec3 aPrev;
attribute vec3 aNext;
attribute vec4 aCol;
attribute vec4 aWS;
uniform vec2 uRes;
uniform float uMinPx;
uniform float uPxScale;
uniform float uFogD;
varying vec4 vCol;
varying float vV;
varying float vFog;
vec2 scr(vec4 c) { return c.xy / c.w * uRes * 0.5; }
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vec4 c = projectionMatrix * mv;
  vec4 cp = projectionMatrix * (modelViewMatrix * vec4(aPrev, 1.0));
  vec4 cn = projectionMatrix * (modelViewMatrix * vec4(aNext, 1.0));
  float fd = uFogD * length(mv.xyz);
  vFog = exp(-fd * fd);
  vCol = aCol;
  vV = aWS.x;
  if (c.w < 0.05) { gl_Position = vec4(0.0, 0.0, 2.0, 1.0); vCol = vec4(0.0); return; }
  vec2 s = scr(c);
  vec2 sp = cp.w > 0.05 ? scr(cp) : s;
  vec2 sn = cn.w > 0.05 ? scr(cn) : s;
  vec2 d1 = s - sp;
  vec2 d2 = sn - s;
  float l1 = length(d1);
  float l2 = length(d2);
  vec2 t1 = l1 > 1e-4 ? d1 / l1 : (l2 > 1e-4 ? d2 / l2 : vec2(1.0, 0.0));
  vec2 t2 = l2 > 1e-4 ? d2 / l2 : t1;
  vec2 ts = t1 + t2;
  vec2 dir = length(ts) > 1e-3 ? normalize(ts) : t1;
  vec2 nrm = vec2(-dir.y, dir.x);
  float miter = 1.0 / max(dot(nrm, vec2(-t1.y, t1.x)), 0.5);
  float px = aWS.y * projectionMatrix[1][1] * uRes.y * 0.5 / c.w;
  float lo = max(uMinPx, aWS.w * uPxScale);
  float pxc = clamp(px, lo, max(lo, aWS.z * uPxScale));
  vCol.a *= mix(1.0, min(1.0, px / pxc), 0.5);
  c.xy += nrm * (aWS.x * pxc * miter) / (uRes * 0.5) * c.w;
  gl_Position = c;
}
`;
const CORE_FS = /* glsl */`
uniform float uCoreW;
uniform float uCoreBoost;
uniform float uOpaque;
varying vec4 vCol;
varying float vV;
varying float vFog;
void main() {
  float a = abs(vV);
  float aa = clamp(fwidth(vV) * 1.2, 0.004, 0.7);
  float core = 1.0 - smoothstep(uCoreW - aa, uCoreW + aa, a);
  float band = 1.0 - smoothstep(0.93 - aa, 0.93 + aa, a);
  float mx = max(max(vCol.r, vCol.g), vCol.b) + 1e-4;
  vec3 hot = mix(vec3(1.0), vCol.rgb / mx, 0.14);
  vec3 col = vCol.rgb * band * (1.5 - 0.7 * a) + hot * core * uCoreBoost;
  float k = vCol.a * vFog;
  gl_FragColor = vec4(col * k, band * uOpaque * clamp(k, 0.0, 1.0));
}
`;
const GLOW_FS = /* glsl */`
varying vec4 vCol;
varying float vV;
varying float vFog;
void main() {
  float a = abs(vV);
  float g = exp(-a * a * 3.2) * (1.0 - a * a);
  gl_FragColor = vec4(vCol.rgb * (g * vCol.a * vFog), 1.0);
}
`;
const SPRITE_VS = /* glsl */`
attribute vec3 iPos;
attribute vec4 iCol;
attribute vec2 iSz;
uniform float uFogD;
varying vec2 vUv;
varying vec4 vC;
varying float vFog;
varying float vStar;
void main() {
  vUv = position.xy;
  vC = iCol;
  vStar = iSz.y;
  vec4 mv = viewMatrix * vec4(iPos, 1.0);
  float d = length(mv.xyz);
  float fd = uFogD * d;
  vFog = exp(-fd * fd);
  float k = 1.0 - min(iSz.x * 0.8, d * 0.6) / max(d, 1e-3);
  mv.xyz *= k;
  mv.xy += position.xy * iSz.x * k;
  gl_Position = projectionMatrix * mv;
}
`;
const SPRITE_FS = /* glsl */`
varying vec2 vUv;
varying vec4 vC;
varying float vFog;
varying float vStar;
void main() {
  float d = length(vUv);
  if (d >= 1.0) discard;
  float halo = exp(-d * d * 7.0) * (1.0 - d);
  float hot = exp(-d * d * 90.0);
  float ax = abs(vUv.x);
  float ay = abs(vUv.y);
  float rays = (exp(-ay * 90.0 / (0.25 + 2.0 * (1.0 - ax))) + exp(-ax * 90.0 / (0.25 + 2.0 * (1.0 - ay)))) * (1.0 - d) * (1.0 - d);
  float mx = max(max(vC.r, vC.g), vC.b) + 1e-4;
  vec3 col = vC.rgb * (halo * 0.7 + rays * vStar * 0.8) + mix(vec3(1.0), vC.rgb / mx, 0.15) * hot * 2.2;
  gl_FragColor = vec4(col * (vC.a * vFog), 1.0);
}
`;

class Ribbons {
  constructor(maxVerts, material, renderOrder) {
    this.max = maxVerts;
    const g = new THREE.BufferGeometry();
    const mk = (k) => { const a = new THREE.BufferAttribute(new Float32Array(maxVerts * k), k); a.setUsage(THREE.DynamicDrawUsage); return a; };
    this.aPos = mk(3); this.aPrev = mk(3); this.aNext = mk(3); this.aCol = mk(4); this.aWS = mk(4);
    g.setAttribute('position', this.aPos); g.setAttribute('aPrev', this.aPrev); g.setAttribute('aNext', this.aNext);
    g.setAttribute('aCol', this.aCol); g.setAttribute('aWS', this.aWS);
    this.idx = new THREE.BufferAttribute(new Uint32Array(maxVerts * 3), 1); this.idx.setUsage(THREE.DynamicDrawUsage); g.setIndex(this.idx);
    g.setDrawRange(0, 0);
    this.mesh = new THREE.Mesh(g, material); this.mesh.frustumCulled = false; this.mesh.renderOrder = renderOrder; this.mesh.visible = false;
    this.nv = 0; this.ni = 0;
  }
  begin() { this.nv = 0; this.ni = 0; }
  // n points of `path`; per-point half-width W[i] (m) and intensity K[i]; band colour r,g,b
  line(path, n, W, K, r, g, b, mx = 1e4, mn = 0) {
    if (n < 2 || this.nv + 2 * n > this.max) return;
    const P = this.aPos.array, Pp = this.aPrev.array, Pn = this.aNext.array, C = this.aCol.array, WS = this.aWS.array, I = this.idx.array;
    const v0 = this.nv;
    for (let i = 0; i < n; i++) {
      const j = i * 3, x = path[j], y = path[j + 1], z = path[j + 2];
      let px, py, pz, nx, ny, nz;
      if (i > 0) { px = path[j - 3]; py = path[j - 2]; pz = path[j - 1]; } else { px = 2 * x - path[3]; py = 2 * y - path[4]; pz = 2 * z - path[5]; }
      if (i < n - 1) { nx = path[j + 3]; ny = path[j + 4]; nz = path[j + 5]; } else { nx = 2 * x - path[j - 3]; ny = 2 * y - path[j - 2]; nz = 2 * z - path[j - 1]; }
      for (let s = 0; s < 2; s++) {
        const v = v0 + 2 * i + s, v3 = v * 3, v4 = v * 4;
        P[v3] = x; P[v3 + 1] = y; P[v3 + 2] = z;
        Pp[v3] = px; Pp[v3 + 1] = py; Pp[v3 + 2] = pz;
        Pn[v3] = nx; Pn[v3 + 1] = ny; Pn[v3 + 2] = nz;
        C[v4] = r; C[v4 + 1] = g; C[v4 + 2] = b; C[v4 + 3] = K[i];
        WS[v4] = s ? 1 : -1; WS[v4 + 1] = W[i]; WS[v4 + 2] = mx; WS[v4 + 3] = mn;
      }
    }
    for (let i = 0; i < n - 1; i++) {
      const a = v0 + 2 * i;
      I[this.ni++] = a; I[this.ni++] = a + 1; I[this.ni++] = a + 2;
      I[this.ni++] = a + 1; I[this.ni++] = a + 3; I[this.ni++] = a + 2;
    }
    this.nv += 2 * n;
  }
  end() {
    const g = this.mesh.geometry;
    g.setDrawRange(0, this.ni);
    this.mesh.visible = this.ni > 0;
    if (!this.nv) return;
    for (const a of [this.aPos, this.aPrev, this.aNext, this.aCol, this.aWS]) { a.clearUpdateRanges(); a.addUpdateRange(0, this.nv * a.itemSize); a.needsUpdate = true; }
    this.idx.clearUpdateRanges(); this.idx.addUpdateRange(0, this.ni); this.idx.needsUpdate = true;
  }
}

class Sprites {
  constructor(max, material) {
    this.max = max;
    const base = new THREE.PlaneGeometry(2, 2);
    const g = new THREE.InstancedBufferGeometry();
    g.index = base.index; g.setAttribute('position', base.getAttribute('position'));
    const mk = (k) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(max * k), k); a.setUsage(THREE.DynamicDrawUsage); return a; };
    this.iPos = mk(3); this.iCol = mk(4); this.iSz = mk(2);
    g.setAttribute('iPos', this.iPos); g.setAttribute('iCol', this.iCol); g.setAttribute('iSz', this.iSz);
    g.instanceCount = 0;
    this.mesh = new THREE.Mesh(g, material); this.mesh.frustumCulled = false; this.mesh.renderOrder = 22; this.mesh.visible = false;
    this.n = 0;
  }
  begin() { this.n = 0; }
  add(p, size, col, k, star = 0) {
    if (this.n >= this.max || k <= 0.001) return;
    const i = this.n++;
    this.iPos.array.set([p.x, p.y, p.z], i * 3);
    this.iCol.array.set([col[0], col[1], col[2], k], i * 4);
    this.iSz.array[i * 2] = size; this.iSz.array[i * 2 + 1] = star;
  }
  end() {
    this.mesh.geometry.instanceCount = this.n;
    this.mesh.visible = this.n > 0;
    if (!this.n) return;
    for (const a of [this.iPos, this.iCol, this.iSz]) { a.clearUpdateRanges(); a.addUpdateRange(0, this.n * a.itemSize); a.needsUpdate = true; }
  }
}

// ---------------------------------------------------------------- the ape as six capsules (from his joints)
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _m = new THREE.Vector3(), _n = new THREE.Vector3();
const _n2 = new THREE.Vector3(), _t = new THREE.Vector3(), _e = new THREE.Vector3(), _s = new THREE.Vector3(), _h = new THREE.Vector3();
class Body {
  constructor() {
    this.J = Object.fromEntries(JN.map((n) => [n, new THREE.Vector3()]));
    this.caps = Array.from({ length: 6 }, () => ({ a: new THREE.Vector3(), b: new THREE.Vector3(), dir: new THREE.Vector3(), e1: new THREE.Vector3(), e2: new THREE.Vector3(), mid: new THREE.Vector3(), len: 1, r: 1 }));
    this.up = new THREE.Vector3(0, 1, 0); this.fwd = new THREE.Vector3(0, 0, 1); this.side = new THREE.Vector3(1, 0, 0);
    this.foot = new THREE.Vector3(); this.hip = new THREE.Vector3(); this.neck = new THREE.Vector3();
    this.R = 17; this.H = 60;
  }
  read(ape) {
    const J = this.J;
    for (const n of JN) ape.joint(n, J[n]);
    const bd = ape.bounds(); this.R = bd.radius || 17; this.H = bd.height || 60;
    const R = this.R;
    this.foot.copy(J.footL).add(J.footR).multiplyScalar(0.5);
    this.up.copy(J.head).sub(this.foot); const hgt = this.up.length() || 1; this.up.divideScalar(hgt);
    this.side.copy(J.shoulderR).sub(J.shoulderL); this.side.addScaledVector(this.up, -this.side.dot(this.up));
    if (this.side.lengthSq() < 1e-6) this.side.set(1, 0, 0); this.side.normalize();
    this.fwd.crossVectors(this.side, this.up).normalize();
    this.hip.copy(this.foot).addScaledVector(this.up, 0.3 * hgt);
    this.neck.copy(this.foot).addScaledVector(this.up, 0.8 * hgt);
    this.setCap(TORSO, this.hip, this.neck, 0.78 * R);
    _a.copy(J.head).addScaledVector(this.up, -0.12 * R); _b.copy(J.head).addScaledVector(this.up, 0.12 * R); this.setCap(HEAD, _a, _b, 0.45 * R);
    this.setCap(ARML, J.shoulderL, J.handL, 0.27 * R); this.setCap(ARMR, J.shoulderR, J.handR, 0.27 * R);
    _a.copy(this.hip).addScaledVector(this.side, -0.4 * R); _b.copy(J.footL).addScaledVector(this.up, 0.25 * R); this.setCap(LEGL, _a, _b, 0.33 * R);
    _a.copy(this.hip).addScaledVector(this.side, 0.4 * R); _b.copy(J.footR).addScaledVector(this.up, 0.25 * R); this.setCap(LEGR, _a, _b, 0.33 * R);
  }
  setCap(i, a, b, r) {
    const c = this.caps[i];
    c.a.copy(a); c.b.copy(b); c.dir.copy(b).sub(a); c.len = c.dir.length();
    if (c.len < 1e-3) c.dir.copy(this.up); else c.dir.divideScalar(c.len);
    c.e1.copy(this.fwd).addScaledVector(c.dir, -this.fwd.dot(c.dir));
    if (c.e1.lengthSq() < 1e-4) c.e1.copy(this.side).addScaledVector(c.dir, -this.side.dot(c.dir));
    c.e1.normalize(); c.e2.crossVectors(c.dir, c.e1).normalize();
    c.mid.copy(a).add(b).multiplyScalar(0.5); c.r = r;
  }
  surf(i, s, th, f, out) {
    const c = this.caps[i];
    out.copy(c.a).addScaledVector(c.dir, c.len * s);
    return out.addScaledVector(c.e1, Math.cos(th) * c.r * f).addScaledVector(c.e2, Math.sin(th) * c.r * f);
  }
  normal(i, th, out) { const c = this.caps[i]; return out.copy(c.e1).multiplyScalar(Math.cos(th)).addScaledVector(c.e2, Math.sin(th)); }
  camTheta(i, cam) { const c = this.caps[i]; _t.copy(cam).sub(c.mid); return Math.atan2(_t.dot(c.e2), _t.dot(c.e1)); }
  // horizontal direction from the body's axis to p
  outward(p, out) {
    out.copy(p).sub(this.foot); out.addScaledVector(this.up, -out.dot(this.up));
    if (out.lengthSq() < 1e-6) out.copy(this.fwd); return out.normalize();
  }
}

// ---------------------------------------------------------------- the module
export default class Lightning {
  constructor(ctx) {
    this.ctx = ctx;
    this.root = new THREE.Group(); this.root.name = 'lightning';
    ctx.scene.add(this.root);
    this.uni = { uRes: { value: new THREE.Vector2(ctx.W, ctx.H) }, uMinPx: { value: Math.max(0.8, 1.15 * ctx.H / 1920) }, uPxScale: { value: ctx.H / 1920 }, uFogD: { value: 0.00085 } };
    const common = { transparent: true, depthWrite: false, depthTest: true, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false, toneMapped: false };
    this.glowMat = new THREE.ShaderMaterial({ ...common, uniforms: this.uni, vertexShader: RIBBON_VS, fragmentShader: GLOW_FS });
    this.coreMat = new THREE.ShaderMaterial({ ...common, uniforms: { ...this.uni, uCoreW: { value: 0.38 }, uCoreBoost: { value: 5.5 }, uOpaque: { value: 0.85 } }, vertexShader: RIBBON_VS, fragmentShader: CORE_FS,
      blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      blendEquationAlpha: THREE.AddEquation, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor });
    this.spriteMat = new THREE.ShaderMaterial({ ...common, uniforms: this.uni, vertexShader: SPRITE_VS, fragmentShader: SPRITE_FS });
    this.glow = new Ribbons(30000, this.glowMat, 20);
    this.core = new Ribbons(70000, this.coreMat, 21);
    this.sprites = new Sprites(128, this.spriteMat);
    this.root.add(this.glow.mesh, this.core.mesh, this.sprites.mesh);
    // flash lights: added to the scene itself and never hidden, so every material keeps the same light count
    this.lights = [0, 1].map(() => { const l = new THREE.PointLight(0xffffff, 0, 0, 2); l.castShadow = false; ctx.scene.add(l); return l; });
    this.body = new Body();
    this.W = new Float32Array(8192); this.K = new Float32Array(8192); this.W2 = new Float32Array(8192); this.K2 = new Float32Array(8192); this.G = new Array(8192 * 3);
    this.cand = Array.from({ length: 48 }, () => ({ p: new THREE.Vector3(), I: 0, col: LCYAN }));
    this.memo = new Map();
    this.stats = {};
    // channels: each fires at most one bolt per window of `period` frames
    const CH = this.channels = [];
    for (let i = 0; i < 18; i++) CH.push({ kind: 'body', id: 1000 + i, period: 4 + Math.floor(hh(i, 1) * 4), off: Math.floor(hh(i, 2) * 97), lifeMin: 2, lifeMax: 4, need: i < 8 ? 0 : i < 13 ? 0.4 : 0.72 });
    for (let i = 0; i < 6; i++) CH.push({ kind: 'ground', id: 2000 + i, period: 7 + Math.floor(hh(i, 3) * 6), off: Math.floor(hh(i, 4) * 97), lifeMin: 2, lifeMax: 4, need: i < 3 ? 0 : 0.6 });
    for (let i = 0; i < 5; i++) CH.push({ kind: 'vortex', id: 3000 + i, period: 11 + Math.floor(hh(i, 5) * 9), off: Math.floor(hh(i, 6) * 97), lifeMin: 3, lifeMax: 6, need: i < 2 ? 0 : i < 4 ? 0.62 : 0.85 });
    for (const c of CH) c.back = Math.ceil((SPARK_LIFE * 30 + c.lifeMax) / c.period) + 1;
  }

  powerAt(f) {
    let v = this.memo.get(f);
    if (v === undefined) { v = this.ctx.ST.state(Math.max(0, f / 30)).power; this.memo.set(f, v); }
    return v;
  }

  update(t, S) {
    const fi = Math.round(t * 30);
    this.t = t; this.fi = fi; this.nc = 0;
    this.core.begin(); this.glow.begin(); this.sprites.begin();
    for (const l of this.lights) l.intensity = 0;
    this.uni.uFogD.value = this.ctx.scene.fog?.density ?? 0.00085;
    this.stats = { body: 0, ground: 0, vortex: 0, crystal: 0, sparks: 0 };
    this.bodyLight = { w: 0, p: new THREE.Vector3(), col: LCYAN };
    const tq = fi / 30;
    const powerOn = tq < T.hit && tq > T.roar && this.powerAt(fi) > 0.2;
    const crystalOn = tq >= T.impact - 1e-6 && tq < T.impact + SPARK_LIFE;
    if (powerOn || crystalOn) {
      const ape = this.ctx.get('ape');
      if (ape) {
        this.body.read(ape);
        this.cam = this.ctx.camera.position; VIEW = this.cam;
        if (powerOn) this.powerUp(fi);
        if (crystalOn) this.crystal(fi);
      }
    }
    this.core.end(); this.glow.end(); this.sprites.end();
    this.setLights();
    this.stats.verts = this.core.nv + this.glow.nv;
  }

  // ------------------------------------------------------------ power-up
  powerUp(fi) {
    for (const ch of this.channels) {
      const x = fi + ch.off, w0 = Math.floor(x / ch.period);
      for (let k = 0; k <= ch.back; k++) {
        const w = w0 - k;
        const r = rng(seed3(ch.id, w, 17));
        const life = ch.lifeMin + Math.floor(r() * (ch.lifeMax - ch.lifeMin + 1));
        const delay = Math.floor(r() * Math.max(1, ch.period - life + 1));
        const fb = w * ch.period - ch.off + delay, age = fi - fb;
        const roll = r();
        if (age < 0 || age > SPARK_LIFE * 30 + life) continue;
        const pw = this.powerAt(fb);
        if (fb / 30 >= T.hit || pw <= 0.25) continue;
        const lvl = inv(0.25, 1.0, pw);
        if (lvl < ch.need) continue;
        const p = ch.kind === 'body' ? 0.9 * smooth(0.25, 0.62, pw) : ch.kind === 'ground' ? 0.75 * smooth(0.3, 0.75, pw) : 0.88 * smooth(0.38, 0.8, pw);
        if (roll >= p) continue;
        this.bolt(ch.kind, ch.id, w, fb, age, life, pw);
      }
    }
    // the transformation: a burst of big bolts onto him and around him
    const fG = Math.round(T.gold * 30);
    for (let j = 0; j < 3; j++) {
      const fb = fG + j, age = fi - fb;
      if (age < 0 || age > SPARK_LIFE * 30 + 6 || fb / 30 >= T.hit) continue;
      this.bolt(j === 1 ? 'vortexGround' : 'vortexApe', 4000 + j, 0, fb, age, 5 - j, 0.85);
    }
  }

  // one bolt event of a channel window: decides colour and envelope, then draws the kind
  bolt(kind, id, w, fb, age, life, pw) {
    const rc = rng(seed3(id, w, 1));                // lasting shape
    const rf = rng(seed3(id, w, 1000 + this.fi));   // this frame's crackle
    const rs = rng(seed3(id, w, 7));                // sparks
    const alive = age < life;
    let env = alive ? ENV[Math.min(age, ENV.length - 1)] * (0.8 + 0.4 * rf()) : 0;
    if (alive && age === life - 1) env *= 0.6;
    const gold = smooth(T.gold - 0.1, T.gold + 0.15, fb / 30);
    const stray = rc() < 0.25;
    const g = stray ? 0 : gold;
    const col = [lerp(CYAN[0], GOLD[0], g), lerp(CYAN[1], GOLD[1], g), lerp(CYAN[2], GOLD[2], g)];
    const lcol = g > 0.5 ? LGOLD : LCYAN;
    const k = (0.75 + 0.55 * pw) * env;
    const ev = { rc, rf, rs, alive, env, k, col, lcol, age, life, tb: fb / 30, pw, id, w };
    if (kind === 'body') this.bodyArc(ev);
    else if (kind === 'ground') this.groundArc(ev);
    else if (kind === 'vortex') this.vortex(ev, rc() < 0.4);
    else if (kind === 'vortexApe') this.vortex(ev, true);
    else if (kind === 'vortexGround') this.vortex(ev, false);
  }

  biasTheta(ci, r) { return this.body.camTheta(ci, this.cam) + biasOff(r); }

  // an arc crawling over the body: along one part (spiralling), leaping between two parts, or a quick hoop
  bodyArc(ev) {
    const { rc, rf, alive, age } = ev, B = this.body, sR = B.R / 17;
    const type = rc();
    let path, basePath;
    const dirS = rc() < 0.5 ? 1 : -1;
    if (ev.pw < 0.8 && type < 0.14) {
      // from the crystal (the source of it all) to somewhere close
      const ci = [HEAD, ARML, TORSO][Math.floor(rc() * 3)];
      const s = ci === ARML ? lerp(0.1, 0.5, rc()) : ci === TORSO ? lerp(0.6, 0.95, rc()) : lerp(0, 1, rc());
      const th = this.biasTheta(ci, rc) + age * 0.1 * dirS;
      _a.copy(B.J.crystal); B.outward(_a, _n); _a.addScaledVector(_n, 1.5 * sR);
      B.surf(ci, s, th, 1.04, _b);
      B.normal(ci, th, _n2); _n.add(_n2).normalize();
      const d = _a.distanceTo(_b);
      _c.copy(_a).add(_b).multiplyScalar(0.5).addScaledVector(_n, d * 0.4 + 2 * sR);
      if (!alive) return;
      basePath = bez(_a, _c, _b, 6);
    } else if (type < 0.52) {
      const ci = pick(rc, CAPW);
      const span = lerp(0.3, 0.8, rc()), s0 = rc() * (1 - span);
      const th0 = this.biasTheta(ci, rc), dth = (rc() - 0.5) * 2.8, bulge = lerp(0.5, 1.6, rc());
      const crawl = age * 0.07 * dirS;
      if (!alive) return;
      const base = new Array(21);
      for (let i = 0; i < 7; i++) {
        const u = i / 6, s = clamp(s0 + span * u + crawl, -0.05, 1.05), th = th0 + dth * u + age * 0.12 * dirS;
        B.surf(ci, s, th, 1.04 + bulge * Math.sin(Math.PI * u), _a);
        base[i * 3] = _a.x; base[i * 3 + 1] = _a.y; base[i * 3 + 2] = _a.z;
      }
      basePath = base;
    } else if (type < 0.88) {
      const A = ADJ[pick(rc, ADJW)];
      const off = biasOff(rc);
      const thA = B.camTheta(A[0], this.cam) + off + (rc() - 0.5) * 0.6, thB = B.camTheta(A[3], this.cam) + off + (rc() - 0.5) * 0.6;
      const sA = lerp(A[1], A[2], rc()) + age * 0.04 * dirS, sB = lerp(A[4], A[5], rc()) - age * 0.04 * dirS;
      const bul = lerp(0.8, 1.5, rc());
      if (!alive) return;
      B.surf(A[0], sA, thA, 1.04, _a); B.surf(A[3], sB, thB, 1.04, _b);
      B.normal(A[0], thA, _n); B.normal(A[3], thB, _n2); _n.add(_n2);
      if (_n.lengthSq() < 0.05) B.outward(_m.copy(_a).add(_b).multiplyScalar(0.5), _n); _n.normalize();
      const d = _a.distanceTo(_b);
      _c.copy(_a).add(_b).multiplyScalar(0.5).addScaledVector(_n, (0.35 * d + 2.0 * sR) * bul);
      basePath = bez(_a, _c, _b, 6);
    } else {
      const ci = pick(rc, CAPW), s = lerp(0.1, 0.9, rc()), th = this.biasTheta(ci, rc), hop = lerp(1.8, 3.0, rc());
      if (!alive) return;
      B.surf(ci, s - 0.07, th - 0.15, 1.02, _a); B.surf(ci, s + 0.07, th + 0.25, 1.02, _b); B.surf(ci, s, th + 0.05, hop, _c);
      basePath = bez(_a, _c, _b, 6);
    }
    const near = this.cam.distanceTo(B.caps[TORSO].mid) < 110 ? 1 : 0;
    path = jag(basePath, 3 + near, 0.42, rc, rf, 2, true, 0.62);
    const n = path.length / 3, wd = 0.15 * sR * lerp(0.8, 1.3, rc());
    this.emit(path, wd, ev.k, ev.col, { glowMul: 6.5, glowK: 0.5, ends: true, mx: 11 });
    if (rc() < 0.45) {   // a thinner twin strand braided round the same course
      const sd = seed3(ev.id, ev.w, 55);
      const tw = jag(basePath, 3 + near, 0.45, rng(sd), rng(sd + 1 + this.fi * 7919), 1, true, 0.65);
      this.emit(tw, wd * 0.5, ev.k * 0.7, ev.col, { glowMul: 4, glowK: 0.25, ends: true, mx: 5.5 });
    }
    if (rc() < 0.7) this.branches(path, 1 + Math.floor(rc() * 2.4), rc, rf, 2, 0.32, wd * 0.6, ev.k * 0.75, ev.col, 0, 0);
    const mid = Math.floor(n * lerp(0.3, 0.7, rc()));
    _m.set(path[mid * 3], path[mid * 3 + 1], path[mid * 3 + 2]);
    this.stats.body++;
    const lb = this.bodyLight; lb.p.addScaledVector(_m, ev.env); lb.w += ev.env; lb.col = ev.lcol;
  }

  // a discharge from a leg, a low hand or the hips into the ground
  groundArc(ev) {
    const { rc, rf, rs, alive } = ev, B = this.body, sR = B.R / 17;
    const c = rc();
    let ci, s;
    if (c < 0.7) { ci = rc() < 0.5 ? LEGL : LEGR; s = lerp(0.35, 1.0, rc()); }
    else if (c < 0.9) { ci = rc() < 0.5 ? ARML : ARMR; s = lerp(0.7, 1.0, rc()); }
    else { ci = TORSO; s = lerp(0, 0.2, rc()); }
    const th = this.biasTheta(ci, rc);
    B.surf(ci, s, th, 1.05, _a);
    B.normal(ci, th, _n); _h.set(_n.x, 0, _n.z); if (_h.lengthSq() < 1e-4) B.outward(_a, _h); _h.normalize();
    _h.applyAxisAngle(this.body.up, (rc() - 0.5) * 1.4);
    const dist = lerp(8, 40, Math.pow(rc(), 0.8)) * sR;
    _e.set(_a.x + _h.x * dist, 0, _a.z + _h.z * dist); _e.y = groundY(_e.x, _e.z) + 0.15;
    const E = _s.copy(_e);
    this.groundSparks(E, rs, ev, 12, 1.0);
    if (!alive) return;
    _c.copy(_a).add(E).multiplyScalar(0.5).addScaledVector(this.body.up, 0.22 * dist + 0.15 * (_a.y - E.y)).addScaledVector(_h, dist * 0.1);
    const path = jag(bez(_a, _c, E, 6), 4, 0.36, rc, rf, 2, true, 0.6);
    const wd = 0.15 * sR * lerp(0.85, 1.25, rc());
    const Ec = E.clone();
    this.emit(path, wd, ev.k * 1.1, ev.col, { glowMul: 6, glowK: 0.4, mx: 11 });
    this.branches(path, 1 + Math.floor(rc() * 2), rc, rf, 3, 0.3, wd * 0.6, ev.k * 0.75, ev.col, 0, 0.3);
    this.groundHit(Ec, 0.8 * sR, ev);
    this.light(Ec, 0, 8, 0, 130 * ev.env * ev.k, ev.lcol);
    this.stats.ground++;
  }

  // a big bolt from the cloud vortex onto the ape (head, hair, shoulders, a raised hand) or the plaza around him
  vortex(ev, toApe) {
    const { rc, rf, rs, alive } = ev, B = this.body, sR = B.R / 17;
    const S0 = new THREE.Vector3(VORTEX[0] + (rc() - 0.5) * 140, VORTEX[1] + (rc() - 0.5) * 30, VORTEX[2] + (rc() - 0.5) * 140);
    const E = new THREE.Vector3(), hitN = new THREE.Vector3();
    if (toApe) {
      const j = pick(rc, [0.35, 0.25, 0.15, 0.15, 0.05, 0.05]);
      const J = B.J;
      if (j === 0) { E.copy(J.hairTop).addScaledVector(B.up, 0.5 * sR); }
      else if (j === 1) { B.surf(HEAD, 1, this.biasTheta(HEAD, rc), 0.6, E); }
      else if (j === 2 || j === 3) { const ci = j === 2 ? ARML : ARMR; B.surf(ci, 0.05, 0, 0, E).addScaledVector(B.up, B.caps[ci].r * 0.9); }
      else { const ci = j === 4 ? ARML : ARMR; E.copy(B.caps[ci].b); if (E.y < J.shoulderL.y) E.copy(J.hairTop); }
      hitN.copy(B.up);
    } else {
      const a = rc() * Math.PI * 2, d = lerp(28, 170, Math.pow(rc(), 1.2)) * sR;
      E.set(B.foot.x + Math.cos(a) * d, 0, B.foot.z + Math.sin(a) * d);
      if (Math.hypot(E.x - this.cam.x, E.z - this.cam.z) < 90) E.set(2 * B.foot.x - E.x, 0, 2 * B.foot.z - E.z);   // not in the camera's lap
      E.y = groundY(E.x, E.z) + 0.1; hitN.set(0, 1, 0);
    }
    if (toApe) this.sparks(E, hitN, rs, ev, 18, [15, 45], [0.3, 0.7], 0.6, 0.11 * sR);
    else this.groundSparks(E, rs, ev, 26, 1.7);
    if (!alive) return;
    const C = S0.clone().add(E).multiplyScalar(0.5); C.x += (rc() - 0.5) * 160; C.z += (rc() - 0.5) * 160;
    const path = jag(bez(S0, C, E, 4), 6, 0.26, rc, rf, 4, false, 0.82);
    const wd = 0.34 * sR * lerp(0.9, 1.2, rc());
    const k = ev.k * 1.5;
    this.emit(path, wd, k, ev.col, { glowMul: 5.5, glowK: 0.34, mx: 16, mn: 1.9 });
    this.branches(path, 5 + Math.floor(rc() * 5), rc, rf, 4, 0.24, wd * 0.5, k * 0.7, ev.col, 1, 0.45);
    if (toApe) {
      // the hit spreads over him: arcs run down from the strike point
      this.sprites.add(E, 6 * sR, ev.col, k * 0.9, 1);
      const nArc = 3 + Math.floor(rc() * 3);
      for (let i = 0; i < nArc; i++) {
        const ci = pick(rc, [0.3, 0.25, 0.25, 0.25, 0, 0]);
        const sv = ci === TORSO ? lerp(0.45, 1, rc()) : ci === HEAD ? rc() : lerp(0, 0.6, rc());
        B.surf(ci, sv, this.biasTheta(ci, rc), 1.05, _e);
        B.outward(_m.copy(E).add(_e).multiplyScalar(0.5), _n);
        const d = E.distanceTo(_e);
        _m.addScaledVector(_n, 0.25 * d + 1.5 * sR).addScaledVector(B.up, 0.1 * d);
        const p2 = jag(bez(E, _m, _e, 6), 3, 0.4, rc, rf, 2, true, 0.55);
        this.emit(p2, 0.12 * sR, k * 0.7, ev.col, { glowMul: 6, glowK: 0.35, tip: true, mx: 10 });
      }
      _m.copy(E).addScaledVector(B.outward(E, _n), 6 * sR);
      _t.copy(this.cam).sub(_m).normalize();
      this.light(_m, _t.x * 8 * sR, 6 * sR, _t.z * 8 * sR, 1300 * ev.env * ev.pw * sR * sR, ev.lcol);
    } else {
      this.groundHit(E, 1.6 * sR, ev);
      this.light(E, 0, 22, 0, 3200 * ev.env * ev.pw, ev.lcol);
    }
    this.stats.vortex++;
  }

  // ------------------------------------------------------------ meteor hit: arcs round the crystal (2.15–2.5)
  crystal(fi) {
    const B = this.body, sR = B.R / 17, C = new THREE.Vector3().copy(B.J.crystal);
    const nrm = B.outward(C, new THREE.Vector3()).multiplyScalar(0.8).addScaledVector(B.up, 0.6).normalize();
    const fI = Math.round(T.impact * 30);
    const tq = fi / 30;
    // the burst of sparks at the strike
    const ev0 = { rs: rng(seed3(5000, 0, 7)), tb: fI / 30, col: CYAN, k: 1, env: 1, alive: true };
    this.sparks(C, nrm, ev0.rs, ev0, 44, [14, 50], [0.3, 0.75], 0.4, 0.1 * sR);
    if (tq > T.impact + 0.37) return;
    const decay = 1 - inv(T.impact, T.impact + 0.37, tq);
    this.sprites.add(C, 7 * sR, CYAN, 2.4 * Math.pow(decay, 1.5), 1);
    this.light(C, nrm.x * 7 * sR, nrm.y * 7 * sR, nrm.z * 7 * sR, 320 * Math.pow(decay, 1.3) * sR * sR, LCYAN);
    for (let ch = 0; ch < 7; ch++) {
      const period = 2 + (ch % 2), w = Math.floor((fi + ch) / period), fb = w * period - ch, age = fi - fb;
      if (fb < fI || age > 1) continue;
      const rc = rng(seed3(5100 + ch, w, 1)), rf = rng(seed3(5100 + ch, w, 1000 + fi));
      const p = 0.95 * Math.pow(1 - inv(T.impact, T.impact + 0.36, fb / 30), 0.7);
      if (rc() > p) continue;
      const env = (age === 0 ? 1 : 0.6) * (0.8 + 0.4 * rf());
      const len = lerp(5, 16, rc()) * sR;
      if (rc() < 0.55) {
        // an open discharge into the air
        _t.set(rc() * 2 - 1, rc() * 2 - 1, rc() * 2 - 1).normalize();
        _e.copy(nrm).multiplyScalar(0.9).add(_t).normalize();
        _b.copy(C).addScaledVector(_e, len);
        _c.copy(C).add(_b).multiplyScalar(0.5).addScaledVector(_t, len * 0.2);
        const path = jag(bez(C, _c, _b, 4), 4, 0.42, rc, rf, 2, true, 0.6);
        this.emit(path, 0.1 * sR, 2.3 * env * decay, CYAN, { glowMul: 6, glowK: 0.5, tip: true, mx: 7, mn: 1.3 });
        if (rc() < 0.5) this.branches(path, 1, rc, rf, 2, 0.3, 0.05 * sR, 1.4 * env * decay, CYAN, 0, 0);
      } else {
        // an arc that loops back onto the shoulder, neck or arm
        const ci = [ARML, TORSO, HEAD][Math.floor(rc() * 3)];
        const sv = ci === ARML ? lerp(0.05, 0.45, rc()) : ci === TORSO ? lerp(0.7, 1, rc()) : lerp(0, 0.6, rc());
        B.surf(ci, sv, this.biasTheta(ci, rc), 1.04, _b);
        const d = C.distanceTo(_b);
        _c.copy(C).add(_b).multiplyScalar(0.5).addScaledVector(nrm, 0.45 * d + 2 * sR);
        const path = jag(bez(C, _c, _b, 4), 4, 0.4, rc, rf, 2, true, 0.6);
        this.emit(path, 0.1 * sR, 2.1 * env * decay, CYAN, { glowMul: 6, glowK: 0.5, ends: true, mx: 7, mn: 1.3 });
      }
      this.stats.crystal++;
    }
  }

  // ------------------------------------------------------------ pieces
  // where a bolt hits the ground: a star of glow, little arcs skittering along the pavement
  groundHit(E, sc, ev) {
    const { rc, rf } = ev;
    this.sprites.add(new THREE.Vector3(E.x, E.y + 0.8 * sc, E.z), 5.5 * sc, ev.col, ev.k * 1.3, 1);
    const n = 3 + Math.floor(rc() * 3);
    const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3();
    for (let i = 0; i < n; i++) {
      const a = rc() * Math.PI * 2, len = lerp(3, 12, rc()) * sc;
      A.copy(E);
      B.set(E.x + Math.cos(a) * len, 0, E.z + Math.sin(a) * len); B.y = groundY(B.x, B.z) + 0.25;
      C.copy(A).add(B).multiplyScalar(0.5); C.y += len * 0.12 + 0.3;
      const p = jag(bez(A, C, B, 3), 3, 0.42, rc, rf, 1, true, 0.6);
      this.emit(p, 0.07 * sc, ev.k * 0.85, ev.col, { glowMul: 6, glowK: 0.4, tip: true, mx: 5 });
    }
  }

  groundSparks(E, rs, ev, count, sc) {
    this.sparks(E, new THREE.Vector3(0, 1, 0), rs, ev, count, [12 * sc, 38 * sc], [0.3, 0.75], 0.9, 0.1 * sc);
  }

  // ballistic sparks (with drag) thrown from P around normal N; a pure function of the time since the bolt's birth
  sparks(P, N, rs, ev, count, [v0, v1], [l0, l1], focus, w) {
    const px = P.x, py = P.y, pz = P.z, nx = N.x, ny = N.y, nz = N.z;
    const col = ev.col, now = this.t;
    const G = new Array(9), W = new Float32Array(3), K = new Float32Array(3);
    for (let i = 0; i < count; i++) {
      let dx = rs() * 2 - 1, dy = rs() * 2 - 1, dz = rs() * 2 - 1;
      const sp = lerp(v0, v1, Math.pow(rs(), 1.5)), life = lerp(l0, l1, rs()), delay = rs() * 0.05, ww = w * lerp(0.6, 1.3, rs());
      const dl = Math.hypot(dx, dy, dz) || 1; dx /= dl; dy /= dl; dz /= dl;
      if (dx * nx + dy * ny + dz * nz < 0) { dx = -dx; dy = -dy; dz = -dz; }
      dx += nx * focus; dy += ny * focus; dz += nz * focus;
      const dn = Math.hypot(dx, dy, dz) || 1; dx /= dn; dy /= dn; dz /= dn;
      const dt = now - ev.tb - delay;
      if (dt <= 0 || dt >= life) continue;
      const fade = Math.pow(1 - dt / life, 1.4);
      let m = 0;
      for (let s = 0; s < 3; s++) {
        const tt = Math.max(0, dt - [0.05, 0.022, 0][s]);
        const kd = 2.0, g = 26, e = (1 - Math.exp(-kd * tt)) / kd;
        const x = px + dx * sp * e, z = pz + dz * sp * e;
        let y = py + (dy * sp + g / kd) * e - (g / kd) * tt;
        const gy = groundY(x, z) + 0.05; if (y < gy) y = gy + (gy - y) * 0.25;
        G[m++] = x; G[m++] = y; G[m++] = z;
      }
      W[0] = 0; W[1] = ww * 0.6; W[2] = ww;
      const kk = 1.6 * fade;
      K[0] = kk * 0.3; K[1] = kk * 0.8; K[2] = kk;
      this.core.line(G, 3, W, K, col[0] * 1.1, col[1] * 1.0, col[2] * 0.9, 3);
      this.stats.sparks++;
    }
  }

  // forks off a path: a few thinner, tapering bolts that branch at an angle (optionally forking again)
  branches(path, nb, rc, rf, levels, rough, w, k, col, depth, down) {
    const n = path.length / 3;
    if (n < 4) return;
    const total = pathLen(path);
    const S = new THREE.Vector3(), D = new THREE.Vector3(), E = new THREE.Vector3(), C = new THREE.Vector3(), Q = new THREE.Vector3();
    for (let b = 0; b < nb; b++) {
      const i = Math.floor(lerp(0.12, 0.88, rc()) * (n - 2));
      const j = Math.min(n - 1, i + Math.max(1, Math.floor(n / 16)));
      S.set(path[i * 3], path[i * 3 + 1], path[i * 3 + 2]);
      D.set(path[j * 3] - S.x, path[j * 3 + 1] - S.y, path[j * 3 + 2] - S.z).normalize();
      randPerp(D.x, D.y, D.z, rc);
      const ang = lerp(0.35, 0.95, rc());
      Q.set(_p[0], _p[1], _p[2]);
      D.multiplyScalar(Math.cos(ang)).addScaledVector(Q, Math.sin(ang));
      D.y -= down; D.normalize();
      const len = total * (1 - i / (n - 1)) * lerp(0.18, 0.45, rc());
      E.copy(S).addScaledVector(D, len);
      randPerp(D.x, D.y, D.z, rc);
      C.copy(S).add(E).multiplyScalar(0.5).addScaledVector(Q.set(_p[0], _p[1], _p[2]), len * 0.15);
      const bp = jag(bez(S, C, E, 2), levels, rough * 1.25, rc, rf, Math.max(1, levels - 2), true, 0.7);
      if (rf() < 0.88) this.emit(bp, w, k, col, { glowMul: 5, glowK: 0.3, tip: true, mx: w > 0.12 ? 10 : 7, mn: w > 0.12 ? 1.2 : 0 });
      if (depth > 0 && rc() < 0.6) this.branches(bp, 1, rc, rf, Math.max(2, levels - 1), rough, w * 0.65, k * 0.75, col, depth - 1, down);
    }
  }

  // push one bolt into the core and glow ribbons
  emit(path, w, k, col, o = {}) {
    const n = path.length / 3;
    if (n < 2 || k <= 0.002 || n > 4000) return;
    const W = this.W, K = this.K, tip = !!o.tip;
    const jit = rng(seed3(Math.floor(path[0] * 13.1), Math.floor(path[2] * 7.3), this.fi));
    for (let i = 0; i < n; i++) {
      const u = i / (n - 1);
      let tp = Math.min(1, u / 0.04 + 0.35);
      if (tip) tp *= Math.pow(Math.min(1, (1 - u) / 0.45), 0.8);
      if (o.ends) tp = Math.pow(Math.min(1, u / 0.18, (1 - u) / 0.18), 0.6) * 0.8 + 0.2;
      W[i] = w * tp * (0.82 + 0.36 * jit());
      K[i] = k * (tip ? 1 - 0.45 * u : 1);
    }
    const mx = o.mx ?? 8, mn = o.mn ?? 0;
    this.core.line(path, n, W, K, col[0], col[1], col[2], mx, mn);
    // inner glow hugging the zigzag (the stroke's own bloom)
    const W2 = this.W2, K2 = this.K2;
    for (let i = 0; i < n; i++) { W2[i] = W[i] * 2.6; K2[i] = K[i] * 0.55; }
    this.glow.line(path, n, W2, K2, col[0], col[1], col[2], mx * 2.6, mn * 2);
    // glow along a smoothed copy (stays centred on the zigzag, but its ribbon doesn't fold at the kinks)
    const step = n > 120 ? 3 : n > 40 ? 2 : 1, rad = step + 1;
    const G = this.G; let m = 0, c = 0;
    const gm = o.glowMul ?? 6, gk = o.glowK ?? 0.4;
    for (let i = 0; ; i = Math.min(n - 1, i + step)) {
      let sx = 0, sy = 0, sz = 0, sw = 0;
      for (let q = -rad; q <= rad; q++) {
        const j = Math.min(n - 1, Math.max(0, i + q)), wq = rad + 1 - Math.abs(q);
        sx += path[j * 3] * wq; sy += path[j * 3 + 1] * wq; sz += path[j * 3 + 2] * wq; sw += wq;
      }
      G[m++] = sx / sw; G[m++] = sy / sw; G[m++] = sz / sw; W[c] = W[i] * gm; K[c] = K[i] * gk; c++;
      if (i >= n - 1) break;
    }
    this.glow.line(G, c, W, K, col[0], col[1], col[2], mx * gm * 0.8, mn * 2.5);
  }

  // a flash-light candidate at p + (ox, oy, oz)
  light(p, ox, oy, oz, I, col) {
    if (I <= 1 || this.nc >= this.cand.length) return;
    const c = this.cand[this.nc++]; c.p.set(p.x + ox, p.y + oy, p.z + oz); c.I = I; c.col = col;
  }

  setLights() {
    const lb = this.bodyLight;
    if (lb.w > 0.01 && this.cam) {
      lb.p.divideScalar(lb.w);
      _t.copy(this.cam).sub(lb.p).normalize();
      this.light(lb.p, _t.x * this.body.R * 2.2, _t.y * this.body.R * 2.2, _t.z * this.body.R * 2.2, Math.min(950, 200 * lb.w) * (this.body.R / 17) ** 2, lb.col);
    }
    const list = this.cand.slice(0, this.nc).sort((a, b) => b.I - a.I);
    for (let i = 0; i < 2; i++) {
      const L = this.lights[i], c = list[i];
      if (!c) { L.intensity = 0; continue; }
      L.position.copy(c.p); L.color.setRGB(c.col[0], c.col[1], c.col[2]); L.intensity = c.I;
    }
  }
}