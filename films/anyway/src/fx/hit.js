// fx/hit.js — the tail hit and the flight, in 3D (opt-in module; the screen-space impact frames, focus lines and flash
// belong to fx/anime2d.js, the twinkle and splash to fx/splash.js, any "BAM" text to the hud).
//  1. T.hit, at the contact point on the ape's chest: crisp white shock rings that race outward and break into tapered
//     arcs, a cone of speed streaks shooting out along the launch direction, a brief spiky impact star (a camera-facing
//     polygon in three layers, redrawn every 2 frames like a hand-drawn cel), a vapour cone that rides him off the tail and
//     sonic-boom rings left hanging in the air where he broke through.
//  2. the flight (S.flying): toon speed ribbons trailing his tumbling body and a comedic corkscrew trail around his path.
//  3. dizzy stars: four chubby, outlined yellow stars circling his head while he flies (gone before the twinkle).
// Flight effects keep a minimum on-screen size (sized from the camera distance) so they still read when he is a speck
// in shot E. Deterministic: everything is a closed-form function of t (his path is story.apeFlight); nothing carries over.
import * as THREE from 'three';
import { T, FPS, LAYOUT, apeFlight, clamp, inv, smooth, lerp, hash, state } from '../story.js';

const V3 = THREE.Vector3;
const PIVOT = 32;                                   // the ape tumbles about root + (0, 32, 0) (chars/ape.js, placeholders)
const FLY = T.splash - T.hit;
const uAt = (t) => clamp((t - T.hit) / FLY);
const _pa = new V3(), _pb = new V3();
function pathAt(u, out = new V3()) { const f = apeFlight(clamp(u)); return out.set(f.pos[0], f.pos[1] + PIVOT, f.pos[2]); }
function tangentAt(u, out = new V3()) {
  const e = 0.002; let u0 = Math.max(0, u - e), u1 = u0 + 2 * e;
  if (u1 > 1) { u1 = 1; u0 = 1 - 2 * e; }
  pathAt(u0, _pa); pathAt(u1, _pb); return out.subVectors(_pb, _pa).normalize();
}
const easeOut3 = (x) => 1 - Math.pow(1 - clamp(x), 3);
const backOut = (x, s = 2.2) => { x = clamp(x); return 1 + (s + 1) * Math.pow(x - 1, 3) + s * Math.pow(x - 1, 2); };
// an orthonormal frame around a direction
function frameOf(d, a = new V3(), b = new V3()) {
  const up = Math.abs(d.y) < 0.95 ? new V3(0, 1, 0) : new V3(1, 0, 0);
  a.crossVectors(d, up).normalize(); b.crossVectors(a, d).normalize(); return [a, b];
}

// ---------------------------------------------------------------- shared GLSL
const FOG_VS = /* glsl */`
varying float vFogD;
`;
const FOG_FS = /* glsl */`
uniform vec3 uFogColor;
uniform float uFogDensity;
uniform float uFogAmt;
varying float vFogD;
vec3 fogIt(vec3 c) { float f = 1.0 - exp(-pow(vFogD * uFogDensity, 2.0)); return mix(c, uFogColor, f * uFogAmt); }
`;

// ---- shock ring: a quad with a crisp ring SDF; the band thins and breaks into tapered arcs as it expands
const RING_VS = /* glsl */`
varying vec2 vP;
${FOG_VS}
void main() {
  vP = position.xy;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vFogD = length(mv.xyz);
  gl_Position = projectionMatrix * mv;
}
`;
const RING_FS = /* glsl */`
uniform float uR, uW, uSize, uCut, uSeed, uGhost;
uniform vec3 uCol, uEdge;
varying vec2 vP;
${FOG_FS}
float h1(float n) { return fract(sin(n * 91.345 + uSeed * 17.17) * 43758.5453); }
float arcNoise(float a, float N) {              // smooth periodic value noise around the circle
  float x = a * N, i = floor(x), f = fract(x);
  float u = f * f * (3.0 - 2.0 * f);
  return mix(h1(mod(i, N)), h1(mod(i + 1.0, N)), u);
}
void main() {
  float d = length(vP) * uSize;
  float a = atan(vP.y, vP.x) / 6.2831853 + 0.5;
  float n = 0.62 * arcNoise(a, 9.0) + 0.38 * arcNoise(a, 23.0);
  float wk = clamp((n - uCut) / max(1.0 - uCut, 0.001) * 1.6, 0.0, 1.0);   // arcs taper to nothing where the noise is low
  float w = uW * wk;
  float aa = fwidth(d) * 0.8;
  // main band (offset outward: the leading edge is the thick, bright one)
  float e = abs(d - uR) - w;
  float m = 1.0 - smoothstep(-aa, aa, e);
  // a thin ghost ring trailing inside it
  float rg = uR * 0.8, wg = w * 0.28;
  float eg = abs(d - rg) - wg;
  float mg = (1.0 - smoothstep(-aa, aa, eg)) * uGhost;
  float k = clamp((d - (uR - w)) / max(2.0 * w, 1e-3), 0.0, 1.0);           // 0 inner edge .. 1 outer edge of the band
  vec3 c = mix(uEdge, uCol, smoothstep(0.32, 0.42, k));
  float alpha = max(m, mg);
  if (alpha < 0.01) discard;
  c = mix(c, uEdge, step(m, mg) * 0.4);
  gl_FragColor = vec4(fogIt(c), alpha);
}
`;

// ---- speed streaks from the contact point (all on the GPU: each streak shoots out and its tail catches up)
const STREAK_VS = /* glsl */`
attribute vec3 aDir;
attribute vec4 aPrm;     // length, width, delay, life
attribute vec2 aSV;      // s along (0 tail .. 1 head), v across (-1..1)
uniform vec3 uC;
uniform float uTau;
varying vec2 vSV;
${FOG_VS}
void main() {
  float x = clamp((uTau - aPrm.z) / aPrm.w, 0.0, 1.0);
  float head = 1.0 - pow(1.0 - x, 3.0);
  float tail = pow(smoothstep(0.1, 1.0, x), 0.8);
  float along = 3.0 + aPrm.x * mix(tail, head, aSV.x);
  vec3 P = uC + aDir * along;
  vec3 V = normalize(cameraPosition - P);
  vec3 side = normalize(cross(aDir, V));
  float sp = pow(aSV.x, 1.4);
  float on = step(0.0001, x) * step(x, 0.9999);
  float w = aPrm.y * 4.0 * sp * (1.0 - sp) * (1.0 - 0.6 * x) * on;
  P += side * aSV.y * w;
  vSV = aSV;
  vec4 mv = viewMatrix * vec4(P, 1.0);
  vFogD = length(mv.xyz);
  gl_Position = projectionMatrix * mv;
}
`;
const STREAK_FS = /* glsl */`
uniform vec3 uCol, uEdge;
varying vec2 vSV;
${FOG_FS}
void main() {
  float e = abs(vSV.y);
  vec3 c = mix(uCol, uEdge, smoothstep(0.55, 0.7, e));
  gl_FragColor = vec4(fogIt(c), 1.0);
}
`;

// ---- trail ribbons (positions written on the CPU each frame from the analytic flight path)
const RIB_VS = /* glsl */`
attribute vec3 aSVK;     // s (0 at him .. 1 tail end), v across, kind (0 speed ribbon, 1 corkscrew)
varying vec3 vSVK;
${FOG_VS}
void main() {
  vSVK = aSVK;
  vec4 mv = viewMatrix * vec4(position, 1.0);
  vFogD = length(mv.xyz);
  gl_Position = projectionMatrix * mv;
}
`;
const RIB_FS = /* glsl */`
uniform vec3 uCol, uEdgeA, uEdgeB;
uniform float uOpacity, uDash;
varying vec3 vSVK;
${FOG_FS}
void main() {
  float s = vSVK.x, e = abs(vSVK.y), kind = vSVK.z;
  // the tail breaks into dashes like a drawn speed line
  float spiral = step(0.5, kind) * step(kind, 1.5);
  float dash = fract(s * mix(8.0, 12.0, spiral) - uDash);
  if (s > 0.5 && dash > 1.35 - s * 0.95) discard;
  vec3 edge = mix(uEdgeA, uEdgeB, spiral);
  vec3 c = mix(uCol, edge, smoothstep(0.5, 0.62, e));
  float a = (1.0 - smoothstep(0.7, 1.0, s)) * uOpacity;
  if (a < 0.01) discard;
  gl_FragColor = vec4(fogIt(c), a);
}
`;

// ---- vapour cone (open bell around him, apex forward): crisp toon rim + striations, dissolves with a rising threshold
const CONE_VS = /* glsl */`
attribute vec2 aXA;      // x along (0 apex .. 1 rim), azimuth (0..1)
varying vec2 vXA;
varying vec3 vNv;
varying vec3 vVv;
${FOG_VS}
void main() {
  vXA = aXA;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vNv = normalize(normalMatrix * normal);
  vVv = normalize(-mv.xyz);
  vFogD = length(mv.xyz);
  gl_Position = projectionMatrix * mv;
}
`;
const CONE_FS = /* glsl */`
uniform float uCut, uSeed, uOpacity;
uniform vec3 uCol, uEdge;
varying vec2 vXA;
varying vec3 vNv;
varying vec3 vVv;
${FOG_FS}
float h1(float n) { return fract(sin(n * 78.233 + uSeed * 11.3) * 43758.5453); }
void main() {
  float fres = 1.0 - abs(dot(normalize(vNv), normalize(vVv)));
  float az = vXA.y * 7.0;
  float i = floor(az), f = fract(az);
  float st = mix(h1(mod(i, 7.0)), h1(mod(i + 1.0, 7.0)), f * f * (3.0 - 2.0 * f));
  float rim = smoothstep(0.9, 0.93, vXA.x);
  float body = pow(fres, 2.2) * (0.7 + 0.45 * st) * smoothstep(0.1, 0.45, vXA.x);
  float v = max(body, rim * (0.75 + 0.35 * st));
  float aa = fwidth(v) * 0.8 + 0.006;
  float m = smoothstep(uCut - aa, uCut + aa, v);
  float veil = smoothstep(0.05, 0.6, vXA.x) * 0.22 * (1.0 - smoothstep(0.4, 0.9, uCut));
  float a = max(m, veil);
  if (a < 0.01) discard;
  vec3 c = mix(uEdge, uCol, m * smoothstep(uCut + 0.05, uCut + 0.09, v));
  gl_FragColor = vec4(fogIt(c), a * uOpacity);
}
`;

// ---- flat-colour shapes (impact star layers)
const FLAT_VS = /* glsl */`
${FOG_VS}
void main() { vec4 mv = modelViewMatrix * vec4(position, 1.0); vFogD = length(mv.xyz); gl_Position = projectionMatrix * mv; }
`;
const FLAT_FS = /* glsl */`
uniform vec3 uCol;
${FOG_FS}
void main() { gl_FragColor = vec4(fogIt(uCol), 1.0); }
`;

// ---- dizzy star: two-tone cel shading from a fixed view-space key light, a hot highlight, inverted-hull outline
const STAR_VS = /* glsl */`
varying vec3 vNv;
${FOG_VS}
void main() { vNv = normalize(normalMatrix * normal); vec4 mv = modelViewMatrix * vec4(position, 1.0); vFogD = length(mv.xyz); gl_Position = projectionMatrix * mv; }
`;
const STAR_FS = /* glsl */`
uniform vec3 uCol, uShade, uHi;
varying vec3 vNv;
${FOG_FS}
void main() {
  vec3 n = normalize(vNv);
  float l = dot(n, normalize(vec3(-0.45, 0.6, 0.66)));
  vec3 c = mix(uShade, uCol, smoothstep(0.28, 0.36, l));
  c = mix(c, uHi, smoothstep(0.93, 0.95, l));
  gl_FragColor = vec4(fogIt(c), 1.0);
}
`;

function starShape(points = 5, rOut = 1, rIn = 0.5, round = 0.24) {
  const P = [];
  for (let i = 0; i < points * 2; i++) {
    const a = Math.PI / 2 + (i * Math.PI) / points, r = i % 2 ? rIn : rOut;
    P.push(new THREE.Vector2(Math.cos(a) * r, Math.sin(a) * r));
  }
  const s = new THREE.Shape();
  const n = P.length;
  for (let i = 0; i < n; i++) {
    const p = P[i], a = P[(i - 1 + n) % n], b = P[(i + 1) % n];
    const k = i % 2 ? round * 0.6 : round;
    const p0 = p.clone().lerp(a, k), p1 = p.clone().lerp(b, k);
    if (i === 0) s.moveTo(p0.x, p0.y); else s.lineTo(p0.x, p0.y);
    s.quadraticCurveTo(p.x, p.y, p1.x, p1.y);
  }
  s.closePath();
  return s;
}

export default class Hit {
  constructor(ctx) {
    this.ctx = ctx;
    this.root = new THREE.Group(); this.root.name = 'hit';
    ctx.scene.add(this.root);
    this.fogU = { uFogColor: { value: new THREE.Color() }, uFogDensity: { value: 0 }, uFogAmt: { value: 0.45 } };
    this.mats = [];
  }

  mat(vs, fs, uniforms, o = {}) {
    const m = new THREE.ShaderMaterial({
      vertexShader: vs, fragmentShader: fs,
      uniforms: { ...uniforms, uFogColor: this.fogU.uFogColor, uFogDensity: this.fogU.uFogDensity, uFogAmt: this.fogU.uFogAmt },
      transparent: o.transparent ?? true, depthWrite: o.depthWrite ?? false, depthTest: o.depthTest ?? true,
      side: o.side ?? THREE.DoubleSide, fog: false, toneMapped: false,
    });
    this.mats.push(m); return m;
  }

  async init() {
    // ---- where the tail lands: the ape's chest just before the hit (pose him there once; the film re-poses every frame)
    this.contact = new V3(LAYOUT.apeChest[0], LAYOUT.apeChest[1] + 2, LAYOUT.apeChest[2] + 12);
    try {
      const ape = this.ctx.get('ape');
      if (ape?.joint) {
        const t = T.hit - 0.002; ape.update?.(t, state(t));
        const c = ape.joint('chest', new V3());
        if (Number.isFinite(c.x) && c.distanceTo(this.contact) < 25) this.contact.copy(c);
      }
    } catch (e) { /* keep the default */ }
    this.contact.add(new V3(1.2, 0, 2.2));             // on the fur, toward the incoming tail (front-right)
    this.launch = tangentAt(0, new V3());              // up and out to sea

    this.buildRings();
    this.buildStreaks();
    this.buildStar();
    this.buildCone();
    this.buildTrail();
    this.buildDizzy();
  }

  // ---------------------------------------------------------------- shock rings + sonic-boom rings
  buildRings() {
    const L = this.launch, [e1, e2] = frameOf(L);
    const tilt = L.clone().applyAxisAngle(e1, 0.85).normalize();
    const tilt2 = L.clone().applyAxisAngle(e2, -0.7).normalize();
    const C = this.contact;
    // t0, centre, normal (null = faces the camera), Rmax, width, life, seed, ghost
    this.ringDefs = [
      { t0: T.hit, c: C, n: L, R: 25, w: 2.0, life: 0.36, seed: 1, ghost: 1 },
      { t0: T.hit + 0.025, c: C, n: tilt, R: 18, w: 0.8, life: 0.3, seed: 3, ghost: 0 },
      { t0: T.hit, c: C, n: null, R: 12, w: 1.6, life: 0.2, seed: 4, ghost: 0.8 },
    ];
    // sonic-boom rings hang where he broke through, around his path
    for (const [u, R, w, life, seed] of [[0.01, 19, 1.5, 0.3, 5], [0.028, 26, 1.4, 0.34, 6], [0.055, 32, 1.25, 0.36, 8]]) {
      this.ringDefs.push({ t0: T.hit + u * FLY, c: pathAt(u, new V3()), n: tangentAt(u, new V3()), R, w, life, seed, ghost: 0.7, boom: true });
    }
    const geo = new THREE.PlaneGeometry(2, 2);
    this.rings = this.ringDefs.map((d) => {
      const m = new THREE.Mesh(geo, this.mat(RING_VS, RING_FS, {
        uR: { value: 1 }, uW: { value: 1 }, uSize: { value: 1 }, uCut: { value: 0 }, uSeed: { value: d.seed }, uGhost: { value: d.ghost },
        uCol: { value: new THREE.Color(1.75, 1.75, 1.8) }, uEdge: { value: new THREE.Color(0.62, 0.86, 1.3) },
      }));
      m.frustumCulled = false; m.renderOrder = 20; m.visible = false;
      m.position.copy(d.c);
      if (d.n) m.quaternion.setFromUnitVectors(new V3(0, 0, 1), d.n);
      this.root.add(m);
      return m;
    });
  }

  // ---------------------------------------------------------------- the cone of speed streaks
  buildStreaks() {
    const N = 72, SEG = 6, L = this.launch, [e1, e2] = frameOf(L);
    const vPer = (SEG + 1) * 2;
    const pos = new Float32Array(N * vPer * 3), dir = new Float32Array(N * vPer * 3), prm = new Float32Array(N * vPer * 4), sv = new Float32Array(N * vPer * 2);
    const idx = [];
    const d = new V3();
    for (let i = 0; i < N; i++) {
      const h1 = hash(i * 3.17 + 1.1), h2 = hash(i * 7.73 + 2.3), h3 = hash(i * 1.31 + 5.7), h4 = hash(i * 9.13 + 3.9), h5 = hash(i * 5.37 + 0.7), h6 = hash(i * 2.91 + 8.1);
      const cone = i < N * 0.72;
      const ang = cone ? 0.06 + Math.pow(h1, 0.75) * 0.6 : 0.95 + h1 * 0.6;   // radians from the launch direction
      const az = (i / N) * Math.PI * 2 * 7.0 + h2 * 1.4;
      d.copy(L).multiplyScalar(Math.cos(ang)).addScaledVector(e1, Math.sin(ang) * Math.cos(az)).addScaledVector(e2, Math.sin(ang) * Math.sin(az)).normalize();
      const len = cone ? 45 + 90 * h3 : 16 + 26 * h3;
      const wid = cone ? 0.3 + 0.55 * h4 * h4 + (h4 > 0.88 ? 0.5 : 0) : 0.25 + 0.35 * h4;
      const delay = 0.03 * h5 + (cone ? 0 : 0.012);
      const life = (cone ? 0.2 : 0.16) + 0.12 * h6;
      for (let j = 0; j <= SEG; j++) for (let k = 0; k < 2; k++) {
        const v = i * vPer + j * 2 + k;
        dir.set([d.x, d.y, d.z], v * 3); prm.set([len, wid, delay, life], v * 4); sv.set([j / SEG, k ? 1 : -1], v * 2);
        pos.set([this.contact.x, this.contact.y, this.contact.z], v * 3);
      }
      for (let j = 0; j < SEG; j++) { const a = i * vPer + j * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aDir', new THREE.BufferAttribute(dir, 3));
    g.setAttribute('aPrm', new THREE.BufferAttribute(prm, 4));
    g.setAttribute('aSV', new THREE.BufferAttribute(sv, 2));
    g.setIndex(idx);
    this.streakU = { uC: { value: this.contact.clone() }, uTau: { value: -1 }, uCol: { value: new THREE.Color(1.9, 1.9, 1.9) }, uEdge: { value: new THREE.Color(0.75, 0.95, 1.4) } };
    this.streaks = new THREE.Mesh(g, this.mat(STREAK_VS, STREAK_FS, this.streakU, { transparent: false }));
    this.streaks.frustumCulled = false; this.streaks.renderOrder = 21; this.streaks.visible = false;
    this.root.add(this.streaks);
  }

  // ---------------------------------------------------------------- the impact star (three stacked spiky polygons)
  buildStar() {
    this.starN = 15;
    this.starLayers = [
      { k: 1.0, col: new THREE.Color(0.10, 0.012, 0.02) },      // ink
      { k: 0.86, col: new THREE.Color(2.6, 1.0, 0.18) },        // hot orange
      { k: 0.66, col: new THREE.Color(3.0, 2.6, 1.4) },         // yellow-white
      { k: 0.4, col: new THREE.Color(3.4, 3.4, 3.4) },          // white core
    ];
    this.star = new THREE.Group(); this.star.visible = false; this.root.add(this.star);
    const n = this.starN, verts = (n * 2 + 1);
    this.starMeshes = this.starLayers.map((ly, li) => {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(verts * 3), 3));
      const idx = []; for (let i = 0; i < n * 2; i++) idx.push(0, 1 + i, 1 + ((i + 1) % (n * 2)));
      g.setIndex(idx);
      const m = new THREE.Mesh(g, this.mat(FLAT_VS, FLAT_FS, { uCol: { value: ly.col } }, { transparent: false, depthTest: false }));
      m.frustumCulled = false; m.renderOrder = 40 + li; m.position.z = li * 0.05;
      this.star.add(m);
      return m;
    });
  }

  drawStar(seedFrame, R) {
    const n = this.starN;
    this.starMeshes.forEach((m, li) => {
      const ly = this.starLayers[li];
      const p = m.geometry.attributes.position;
      p.setXYZ(0, 0, 0, 0);
      for (let i = 0; i < n * 2; i++) {
        const spike = i % 2 === 0, j = i >> 1;
        const h = hash(seedFrame * 13.7 + j * 3.3), h2 = hash(seedFrame * 7.1 + j * 5.9 + 2.0);
        const a = ((i + (spike ? (h2 - 0.5) * 0.7 : (h - 0.5) * 0.3)) / (n * 2)) * Math.PI * 2 + seedFrame * 0.37;
        let r = spike ? (0.38 + 0.62 * Math.pow(h, 1.4)) * (j % 4 === 0 ? 1.28 : 1) : 0.24 + 0.1 * h2;
        r *= R * ly.k * (spike ? 1 : 1 + (1 - ly.k) * 0.6);
        p.setXYZ(1 + i, Math.cos(a) * r, Math.sin(a) * r, 0);
      }
      p.needsUpdate = true;
    });
  }

  // ---------------------------------------------------------------- the vapour cone that rides him off the tail
  buildCone() {
    const SEG = 48, RINGS = 10;
    const pos = [], nor = [], xa = [], idx = [];
    for (let j = 0; j <= RINGS; j++) {
      const x = j / RINGS;
      const r = Math.pow(x, 0.55), zz = -x;               // apex at z=0, opening toward -z; radius 1 at the rim, length 1
      const dr = 0.55 * Math.pow(Math.max(x, 0.02), -0.45);   // dr/dx
      for (let i = 0; i <= SEG; i++) {
        const a = (i / SEG) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
        pos.push(c * r, s * r, zz);
        const n = new V3(c, s, dr).normalize();
        nor.push(n.x, n.y, n.z);
        xa.push(x, i / SEG);
      }
    }
    for (let j = 0; j < RINGS; j++) for (let i = 0; i < SEG; i++) { const a = j * (SEG + 1) + i, b = a + SEG + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute('aXA', new THREE.Float32BufferAttribute(xa, 2));
    g.setIndex(idx);
    this.coneU = { uCut: { value: 0.3 }, uSeed: { value: 3 }, uOpacity: { value: 1 }, uCol: { value: new THREE.Color(2.2, 2.25, 2.4) }, uEdge: { value: new THREE.Color(0.85, 1.0, 1.45) } };
    this.cone = new THREE.Mesh(g, this.mat(CONE_VS, CONE_FS, this.coneU));
    this.cone.frustumCulled = false; this.cone.renderOrder = 22; this.cone.visible = false;
    this.root.add(this.cone);
  }

  // ---------------------------------------------------------------- trail: speed ribbons + corkscrew
  buildTrail() {
    this.ribSeg = 120;
    this.ribDefs = [];
    this.ribDefs.push({ kind: 0, phi: 0, rad: 0, lag: 0.6, w: 9, lead: 24, main: true });
    for (let i = 0; i < 4; i++) this.ribDefs.push({ kind: 0, phi: (i / 4) * Math.PI * 2 + hash(i + 0.3) * 0.8, rad: 12 + 5 * hash(i * 2.1 + 4), lag: 0.3 + 0.2 * hash(i * 3.7 + 1), w: 1.2 + 0.6 * hash(i * 5.1 + 2), lead: 6 + 10 * hash(i * 1.9) });
    this.ribDefs.push({ kind: 1, phi: 0.0, rad: 8, lag: 0.6, w: 2.6, lead: 0 });
    // tumble trails: points on his hands and feet traced back through the analytic tumble (curly loops)
    for (const [jn, w, lag] of [['handL', 1.5, 0.32], ['handR', 1.5, 0.3], ['footL', 1.8, 0.36], ['footR', 1.8, 0.34]]) this.ribDefs.push({ kind: 2, joint: jn, lag, w, lead: 0 });
    const K = this.ribDefs.length, S = this.ribSeg, vPer = (S + 1) * 2;
    const pos = new Float32Array(K * vPer * 3), svk = new Float32Array(K * vPer * 3), idx = [];
    this.ribDefs.forEach((r, k) => {
      for (let j = 0; j <= S; j++) for (let q = 0; q < 2; q++) svk.set([j / S, q ? 1 : -1, r.kind], (k * vPer + j * 2 + q) * 3);
      for (let j = 0; j < S; j++) { const a = k * vPer + j * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aSVK', new THREE.BufferAttribute(svk, 3));
    g.setIndex(idx);
    this.ribU = { uCol: { value: new THREE.Color(2.3, 2.3, 2.35) }, uEdgeA: { value: new THREE.Color(0.42, 0.66, 1.25) }, uEdgeB: { value: new THREE.Color(2.2, 0.95, 0.22) }, uOpacity: { value: 1 }, uDash: { value: 0 } };
    this.trail = new THREE.Mesh(g, this.mat(RIB_VS, RIB_FS, this.ribU));
    this.trail.frustumCulled = false; this.trail.renderOrder = 19; this.trail.visible = false;
    this.root.add(this.trail);
    this._pts = Array.from({ length: S + 1 }, () => new V3());
    this._wid = new Float32Array(S + 1);
  }

  // ---------------------------------------------------------------- dizzy stars
  buildDizzy() {
    const shape = starShape(5, 1, 0.5, 0.26);
    const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.34, bevelEnabled: true, bevelThickness: 0.14, bevelSize: 0.1, bevelSegments: 3, curveSegments: 5 });
    geo.translate(0, 0, -0.17); geo.computeVertexNormals();
    const starMat = this.mat(STAR_VS, STAR_FS, { uCol: { value: new THREE.Color(1.9, 1.25, 0.08) }, uShade: { value: new THREE.Color(1.15, 0.36, 0.02) }, uHi: { value: new THREE.Color(2.8, 2.6, 1.6) } }, { transparent: false, depthWrite: true, side: THREE.FrontSide });
    starMat.uniforms.uFogAmt = { value: 0.12 };
    const inkMat = this.mat(FLAT_VS, FLAT_FS, { uCol: { value: new THREE.Color(0.07, 0.025, 0.01) } }, { transparent: false, depthWrite: true, side: THREE.BackSide });
    inkMat.uniforms.uFogAmt = { value: 0.12 };
    this.dizzy = [];
    for (let i = 0; i < 4; i++) {
      const g = new THREE.Group();
      const s = new THREE.Mesh(geo, starMat), o = new THREE.Mesh(geo, inkMat);
      o.scale.set(1.2, 1.2, 1.6);
      s.renderOrder = 23; o.renderOrder = 23;
      s.frustumCulled = o.frustumCulled = false;
      g.add(o, s); g.visible = false; this.root.add(g);
      this.dizzy.push({ g, size: [1.0, 0.82, 0.92, 0.74][i], ph: (i / 4) * Math.PI * 2 + [0, 0.25, -0.2, 0.15][i], spin: [1.6, -2.1, 1.9, -1.4][i], wob: hash(i * 4.4 + 1) * 6.28 });
    }
  }

  // world metres per pixel of a 1920-tall frame at point p
  pxW(p) {
    const cam = this.ctx.camera;
    const d = cam.position.distanceTo(p);
    return (2 * d * Math.tan((cam.fov * Math.PI) / 360)) / 1920;
  }

  update(t, S) {
    const scene = this.ctx.scene, cam = this.ctx.camera;
    if (scene.fog) { this.fogU.uFogColor.value.copy(scene.fog.color); this.fogU.uFogDensity.value = scene.fog.density ?? 0; }
    const tau = t - T.hit;
    const active = tau >= 0 && t < T.splash + 0.1;
    for (const m of this.rings) m.visible = false;
    this.streaks.visible = this.star.visible = this.cone.visible = this.trail.visible = false;
    for (const d of this.dizzy) d.g.visible = false;
    if (!active) return;
    cam.updateMatrixWorld();

    // ---- rings
    this.ringDefs.forEach((d, i) => {
      const m = this.rings[i], x = (t - d.t0) / d.life;
      if (x <= 0 || x >= 1) return;
      const R = d.R * (1 - Math.exp(-x * 3.4)) / (1 - Math.exp(-3.4)) + 1.5;
      const w = d.w * Math.pow(1 - x, 1.1) * (0.55 + 0.45 * smooth(0, 0.12, x)) + 0.12;
      const u = m.material.uniforms;
      u.uR.value = R; u.uW.value = w; u.uSize.value = R + w * 2 + 2; u.uCut.value = 0.18 + 0.2 * x + 0.7 * smooth(0.3, 1.0, x);
      m.scale.setScalar(u.uSize.value);
      if (!d.n) m.quaternion.copy(cam.quaternion);
      m.visible = true;
    });

    // ---- streak cone
    if (tau < 0.5) { this.streakU.uTau.value = tau; this.streaks.visible = true; }

    // ---- impact star: brief, redrawn every 2 frames
    if (tau < 0.2) {
      const n = Math.round(t * FPS), seed = Math.floor(n / 2) + 1;
      const grow = easeOut3(tau / 0.05), fall = 1 - smooth(0.12, 0.2, tau);
      const R = 15 * (0.45 + 0.55 * grow) * fall * (1 + 0.15 * (seed % 2));
      if (R > 0.05) {
        this.drawStar(seed, R);
        const toCam = cam.position.clone().sub(this.contact).normalize();
        this.star.position.copy(this.contact).addScaledVector(toCam, 6);
        this.star.quaternion.copy(cam.quaternion);
        this.star.visible = true;
      }
    }

    // ---- where he is now
    const ape = this.ctx.get('ape');
    const u = uAt(t);
    const body = pathAt(u, new V3());
    let actual = null;
    try { actual = ape?.bounds ? ape.bounds().center.clone() : null; } catch (e) { actual = null; }
    if (!actual || !Number.isFinite(actual.x) || actual.distanceTo(body) > 40) actual = body.clone();
    const tan = tangentAt(u, new V3());

    // ---- vapour cone: forms as he breaks through, rides him, dissolves
    const cx = (tau - 0.015) / 0.42;
    if (cx > 0 && cx < 1 && S.flying) {
      const size = lerp(14, 30, easeOut3(cx * 1.4));
      this.cone.position.copy(actual).addScaledVector(tan, 16 + 6 * cx);
      this.cone.quaternion.setFromUnitVectors(new V3(0, 0, -1), tan);
      this.cone.scale.set(size, size, size * 1.05);
      this.coneU.uCut.value = 0.42 + 0.55 * smooth(0.25, 1.0, cx);
      this.coneU.uSeed.value = 3 + Math.floor(t * FPS / 2) * 0.1;
      this.cone.visible = true;
    }

    // ---- trail ribbons + corkscrew
    if (S.flying && tau > 0.01) {
      const fadeEnd = 1 - smooth(14.75, 15.25, t);
      const pxw = this.pxW(actual);
      const wBoost = Math.max(1, (pxw * 10) / 1.6);           // keep a thin ribbon >= ~10 px wide on a 1920-tall frame
      const pos = this.trail.geometry.attributes.position;
      const S_ = this.ribSeg, vPer = (S_ + 1) * 2;
      const corr = actual.clone().sub(body);                    // attach the head of the trail to his real body
      const view = new V3(), side = new V3(), tng = new V3(), nA = new V3(), nB = new V3(), off = new V3(), tt = new V3();
      const f0 = apeFlight(u), axis = new V3(...f0.axis).normalize();
      const qNowInv = new THREE.Quaternion().setFromAxisAngle(axis, -f0.spin).invert(), q = new THREE.Quaternion();
      // his speed (m/s) turns the ribbons' head gaps (metres) into time
      const spd = pathAt(Math.min(1, u + 0.004), new V3()).distanceTo(pathAt(Math.max(0, u - 0.004) , new V3())) / ((Math.min(1, u + 0.004) - Math.max(0, u - 0.004)) * FLY);
      this.ribDefs.forEach((r, k) => {
        let local = null;
        if (r.kind === 2) {
          try { local = ape.joint(r.joint, new V3()).sub(body).applyQuaternion(qNowInv); } catch (e) { local = null; }
          if (!local || !Number.isFinite(local.x) || local.length() > 45) local = new V3(r.joint.endsWith('L') ? -20 : 20, r.joint.startsWith('hand') ? -14 : -30, 3).applyQuaternion(qNowInv);
        }
        const lead = Math.min(r.lead / Math.max(spd, 1), Math.max(0, tau - 0.005));
        const lagT = Math.min(r.lag, Math.max(0.001, tau - lead));
        for (let j = 0; j <= S_; j++) {
          const s = j / S_;
          const tj = t - lead - lagT * s;
          const uj = uAt(Math.max(T.hit, tj));
          const p = pathAt(uj, this._pts[j]);
          tangentAt(uj, tt); frameOf(tt, nA, nB);
          const kj = 1 - Math.pow(1 - uj, 2.2);
          if (r.kind === 2) {
            q.setFromAxisAngle(axis, -apeFlight(uj).spin);
            off.copy(local).applyQuaternion(q);
            this._wid[j] = r.w * wBoost * Math.pow(1 - s, 1.0) * smooth(0, 0.03, s + 0.01);
            p.add(off); this._wid[j] *= fadeEnd;
            continue;
          } else if (r.kind === 0) {
            const ph = r.phi + 0.25 * apeFlight(uj).spin;
            const rad = r.rad * (0.85 + 0.35 * s);
            off.copy(nA).multiplyScalar(Math.cos(ph) * rad).addScaledVector(nB, Math.sin(ph) * rad);
            const head = r.main ? Math.sqrt(smooth(0, 0.06, s)) : smooth(0, 0.04, s + 0.02);
            this._wid[j] = r.w * wBoost * Math.pow(1 - s, r.main ? 1.5 : 1.2) * head;
          } else {
            const ph = r.phi + Math.PI * 2 * 12 * kj;
            const rad = (r.rad + 9 * s) * Math.max(1, Math.sqrt(wBoost));
            off.copy(nA).multiplyScalar(Math.cos(ph) * rad).addScaledVector(nB, Math.sin(ph) * rad);
            this._wid[j] = r.w * wBoost * Math.pow(1 - s, 0.8) * smooth(0, 0.05, s + 0.01);
          }
          p.add(off).addScaledVector(corr, Math.pow(1 - s, 2));
          this._wid[j] *= fadeEnd;
        }
        for (let j = 0; j <= S_; j++) {
          const p = this._pts[j];
          const a = this._pts[Math.max(0, j - 1)], b = this._pts[Math.min(S_, j + 1)];
          tng.subVectors(b, a).normalize();
          view.subVectors(cam.position, p).normalize();
          side.crossVectors(tng, view).normalize();
          const w = this._wid[j] * 0.5, v = k * vPer + j * 2;
          pos.setXYZ(v, p.x - side.x * w, p.y - side.y * w, p.z - side.z * w);
          pos.setXYZ(v + 1, p.x + side.x * w, p.y + side.y * w, p.z + side.z * w);
        }
      });
      pos.needsUpdate = true;
      this.ribU.uOpacity.value = fadeEnd;
      this.ribU.uDash.value = 0;
      this.trail.visible = fadeEnd > 0.01;
    }

    // ---- dizzy stars circling his head
    const dz = smooth(T.hit + 0.16, T.hit + 0.32, t) * (1 - smooth(14.3, 14.52, t));
    if (dz > 0.001 && S.flying) {
      let head = null, chest = null;
      try { head = ape.joint('head', new V3()); chest = ape.joint('chest', new V3()); } catch (e) { head = null; }
      if (!head || !Number.isFinite(head.x)) { head = actual.clone().add(new V3(0, 20, 0)); chest = actual.clone(); }
      const upH = head.clone().sub(chest).normalize();
      const toCam = cam.position.clone().sub(head).normalize();
      const scrUp = upH.clone().addScaledVector(toCam, -upH.dot(toCam));
      if (scrUp.lengthSq() < 1e-4) scrUp.set(0, 1, 0).applyQuaternion(cam.quaternion);
      scrUp.normalize();
      const axis = scrUp.clone().addScaledVector(toCam, 0.5).normalize();
      const [o1, o2] = frameOf(axis);
      const pxw = this.pxW(head);
      const starR = Math.max(3.2, pxw * 28) * backOut(clamp(dz * 1.05), 2.4);
      const orbR = Math.max(12, pxw * 62);
      const centre = head.clone().addScaledVector(scrUp, Math.max(4, orbR * 0.32));
      const om = Math.PI * 2 * 1.5;
      this.dizzy.forEach((d, i) => {
        const a = d.ph + om * (t - T.hit);
        d.g.position.copy(centre).addScaledVector(o1, Math.cos(a) * orbR).addScaledVector(o2, Math.sin(a) * orbR);
        d.g.quaternion.copy(cam.quaternion);
        d.g.rotateZ(d.spin * (t - T.hit) + i);
        d.g.rotateY(0.45 * Math.sin(t * 5.3 + d.wob));
        d.g.rotateX(0.3 * Math.sin(t * 4.1 + d.wob * 1.7));
        d.g.scale.setScalar(starR * d.size);
        d.g.visible = true;
      });
    }
  }
}