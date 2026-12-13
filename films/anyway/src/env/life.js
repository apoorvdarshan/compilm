// Small moving life, every bit of it a pure function of film time t:
//   birds   — crows and pigeons burst off the rooftops at the meteor impact (2.15) and again at the roar (4.6),
//             each flock flying away from the ape (far birds take off later: the sound needs time to reach them)
//   gulls   — seagulls gliding and circling over the beach and the bay; they scatter at the impact
//   people  — stylised anime townsfolk strolling on the promenade, the plaza, the beach and the lane; after the impact
//             they flinch and run away from the ape (some with their arms thrown up), instanced, cel-shaded, outlined
//   traffic — instanced cars with glowing head/tail light sprites driving on the promenade road and city streets;
//             each lane brakes to a stop after the impact (brake lights, some hazards blinking)
//   train   — a commuter train on an elevated viaduct inland (crosses the frame in C3; hidden in shot A)
//   boat    — a fishing boat with a foam wake sailing out across the bay
// Instanced meshes + small shaders; ~1.5–3 ms per frame.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { LAYOUT, T, smooth, lerp } from '../story.js';
import { makeBoat } from '../props/vehicles.js';

// ---------------------------------------------------------------- knobs (the lead may tune these)
export const LIFE = {
  // the elevated railway: an east–west viaduct inland. The train passes x = passX at t = passT (C3).
  // The nose is at x = frontX at t = frontT and the train runs west at `speed`. Hidden in A (it would cross the lane)
  // and G (keeps the end card clean); C3's camera hangs over z ~175 looking north, so the deck runs under the frame.
  rail: { z: 132, deck: 10.5, x0: -800, x1: 800, speed: 24, frontX: 46, frontT: 9.4, cars: 6, hideIn: ['A', 'G'] },
  // the fishing boat: at p (x, z) at t = 14.5, heading out to sea (E: centre-left on the water, G: centre)
  boat: { p: [-50, -160], dir: [-0.33, -0.94], speed: 7 },
  coastRoadZ: 34.75,            // the shore module's coastal road (z 30..39.5)
  apeGap: 74,                   // no traffic on the coastal road within |x| < apeGap (the plaza: he stands at its edge)
  resume: [18.5, 19.6],         // "…anyway": the stopped traffic sets off again (lanes staggered over this window)
};
// the shore module's sand height (copied from shore.js beachY so beach-goers stand on the sand)
function beachY(x, z) {
  let y = z >= -30 ? -0.6 + ((z + 30) / 24.5) * 0.32 : -0.6 - (-30 - z) * 0.075;
  y += 0.1 * Math.sin(x * 0.031 + z * 0.05) * Math.sin(x * 0.013 + 1.3) * (z > -30 ? 1 : 0.4);
  return Math.min(y, -0.22);
}

// cars use these unless the city module exposes `roads` = [{ a:[x,z], b:[x,z], width?, lanes? }]
const DEFAULT_ROADS = [
  { a: [-1500, LIFE.coastRoadZ], b: [1500, LIFE.coastRoadZ], width: 9.5, prom: true },
  { a: [-760, 122], b: [760, 122], width: 7 },
  { a: [-760, 332], b: [760, 332], width: 7 },
  { a: [-760, 520], b: [760, 520], width: 8 },
  { a: [-760, 760], b: [760, 760], width: 8 },
  { a: [-170, 122], b: [-170, 1100], width: 8 },
  { a: [170, 122], b: [170, 1100], width: 8 },
  { a: [-350, 122], b: [-350, 1100], width: 7 },
  { a: [350, 122], b: [350, 1100], width: 7 },
  { a: [-560, 122], b: [-560, 1100], width: 7 },
  { a: [560, 122], b: [560, 1100], width: 7 },
];

const TAU = Math.PI * 2;
const APE = LAYOUT.ape;

// seeded build-time randomness (never used at draw time)
function rng(seed) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const pick = (R, arr) => arr[Math.floor(R() * arr.length) % arr.length];
const lerpAngle = (a, b, u) => { const d = ((b - a + Math.PI) % TAU + TAU) % TAU - Math.PI; return a + d * u; };

// ---------------------------------------------------------------- geometry helpers
function prep(g, attrs = {}) {
  g = g.index ? g.toNonIndexed() : g;
  for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
  if (!g.attributes.normal) g.computeVertexNormals();
  const n = g.attributes.position.count;
  for (const [k, v] of Object.entries(attrs)) {
    const size = Array.isArray(v) ? v.length : 1, arr = new Float32Array(n * size);
    for (let i = 0; i < n; i++) for (let j = 0; j < size; j++) arr[i * size + j] = size === 1 ? v : v[j];
    g.setAttribute(k, new THREE.BufferAttribute(arr, size));
  }
  return g;
}
function limb(a, b, r, radial = 7, cap = 2) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), len = d.length();
  const g = new THREE.CapsuleGeometry(r, Math.max(0.001, len), cap, radial);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()));
  g.translate((A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2);
  return g;
}
function ellip(c, s, w = 10, h = 7) { const g = new THREE.SphereGeometry(1, w, h); g.scale(...s); g.translate(...c); return g; }
function box(w, h, d, x, y, z) { const g = new THREE.BoxGeometry(w, h, d); g.translate(x, y, z); return g; }
function rrect(shape, x, y, w, h, r) {
  shape.moveTo(x + r, y); shape.lineTo(x + w - r, y); shape.quadraticCurveTo(x + w, y, x + w, y + r); shape.lineTo(x + w, y + h - r);
  shape.quadraticCurveTo(x + w, y + h, x + w - r, y + h); shape.lineTo(x + r, y + h); shape.quadraticCurveTo(x, y + h, x, y + h - r);
  shape.lineTo(x, y + r); shape.quadraticCurveTo(x, y, x + r, y); return shape;
}
function colored(g, c) { const col = new THREE.Color(c); return prep(g, { color: [col.r, col.g, col.b] }); }

// toon ramp (own copy so this module does not depend on toon.js internals)
let _ramp = null;
function ramp() {
  if (_ramp) return _ramp;
  const v = [0.34, 0.6, 0.86, 1.0], data = new Uint8Array(v.length * 4);
  v.forEach((x, i) => data.set([x * 255, x * 255, x * 255, 255], i * 4));
  _ramp = new THREE.DataTexture(data, v.length, 1, THREE.RGBAFormat); _ramp.minFilter = _ramp.magFilter = THREE.NearestFilter; _ramp.generateMipmaps = false; _ramp.needsUpdate = true;
  return _ramp;
}

const GLSL_ROT = `
vec3 lfRotX(vec3 p, float a){ float c = cos(a), s = sin(a); return vec3(p.x, c * p.y - s * p.z, s * p.y + c * p.z); }
vec3 lfRotZ(vec3 p, float a){ float c = cos(a), s = sin(a); return vec3(c * p.x - s * p.y, s * p.x + c * p.y, p.z); }
`;

// Inject a vertex animation function `vec3 NAME(vec3 p, inout vec3 n)` into any built-in material.
function patch(mat, o) {
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, o.uniforms ?? {});
    sh.vertexShader = GLSL_ROT + o.pars + '\n' + sh.vertexShader;
    sh.vertexShader = sh.vertexShader.replace('#include <beginnormal_vertex>', `vec3 objectNormal = vec3( normal );
      { vec3 _lfp = ${o.fn}( position, objectNormal ); }
      #ifdef USE_TANGENT
        vec3 objectTangent = vec3( tangent.xyz );
      #endif
      `);
    let bv = `vec3 _lfn = vec3( normal ); vec3 transformed = ${o.fn}( position, _lfn );
`;
    if (o.outline) bv += `
      #ifdef USE_INSTANCING
        vec4 _lfmv = modelViewMatrix * instanceMatrix * vec4( transformed, 1.0 );
      #else
        vec4 _lfmv = modelViewMatrix * vec4( transformed, 1.0 );
      #endif
      float _lfd = length( _lfmv.xyz );
      transformed += normalize( _lfn ) * olWidth * _lfd * smoothstep( olFar, olFar * 0.35, _lfd );
`;
    sh.vertexShader = sh.vertexShader.replace('#include <begin_vertex>', bv);
    if (o.frag) sh.fragmentShader = o.frag(sh.fragmentShader);
  };
  mat.customProgramCacheKey = () => o.key;
  return mat;
}

// warm sun rim for the small cel-shaded things (sunView updated every frame)
const RIM_PARS = `uniform vec3 uSunView; uniform vec3 uRimColor;
`;
const RIM_CODE = `
      {
        vec3 _rn = normalize( normal );
        float _ndv = clamp( dot( _rn, normalize( vViewPosition ) ), 0., 1. );
        float _sun = clamp( dot( _rn, uSunView ), 0., 1. );
        outgoingLight += uRimColor * smoothstep( 0.45, 0.95, 1. - _ndv ) * ( 0.25 + 0.75 * _sun ) * ( 0.35 + diffuseColor.rgb );
      }
      #include <opaque_fragment>`;

// ================================================================= PEOPLE
// bones: 0 body, 1/2 upper arm L/R, 3/4 forearm L/R, 5/6 thigh L/R, 7/8 shin L/R.  parts: 0 skin 1 hair 2 top 3 bottom 4 shoes
function personGeometry() {
  const P = [], add = (g, part, bone) => P.push(prep(g, { part, bone }));
  for (const sd of [1, -1]) {
    const L = sd > 0;
    add(limb([sd * 0.085, 0.88, 0], [sd * 0.088, 0.47, 0.006], 0.071), 3, L ? 5 : 6);
    add(limb([sd * 0.088, 0.47, 0.006], [sd * 0.088, 0.1, -0.012], 0.053), 3, L ? 7 : 8);
    add(ellip([sd * 0.088, 0.052, 0.042], [0.052, 0.05, 0.118], 8, 6), 4, L ? 7 : 8);
    add(limb([sd * 0.198, 1.37, 0], [sd * 0.222, 1.1, -0.006], 0.048), 2, L ? 1 : 2);
    add(limb([sd * 0.222, 1.1, -0.006], [sd * 0.232, 0.875, 0.02], 0.038), 0, L ? 3 : 4);
    add(ellip([sd * 0.234, 0.835, 0.026], [0.04, 0.05, 0.042], 6, 5), 0, L ? 3 : 4);
  }
  add(ellip([0, 0.93, 0], [0.155, 0.12, 0.105], 10, 6), 3, 0);
  const torso = new THREE.CapsuleGeometry(0.13, 0.3, 3, 10); torso.scale(1.22, 1, 0.78); torso.translate(0, 1.16, 0); add(torso, 2, 0);
  add(limb([0, 1.4, 0], [0, 1.5, 0.006], 0.045, 6, 1), 0, 0);
  add(ellip([0, 1.57, 0.008], [0.105, 0.118, 0.11], 11, 8), 0, 0);
  add(ellip([0, 1.6, -0.018], [0.114, 0.112, 0.116], 11, 8), 1, 0);
  return mergeGeometries(P);
}
const PEOPLE_PARS = `
attribute float bone; attribute float part;
attribute vec4 aAnim;   // x cycle phase, y run 0..1, z arms-up panic 0..1, w gait amplitude
attribute vec3 aTop; attribute vec3 aBottom; attribute vec4 aHair;   // hair rgb, skin tone in w
varying vec3 vLifeCol;
vec3 lfPerson(vec3 p, inout vec3 n) {
  int b = int(bone + 0.5);
  float ph = aAnim.x, run = aAnim.y, up = aAnim.z, amp = aAnim.w;
  float side = (b == 1 || b == 3 || b == 5 || b == 7) ? 1.0 : -1.0;
  float legPh = side > 0. ? ph : ph + 3.14159265;
  if (b >= 5) {
    float hipA = sin(legPh) * mix(0.4, 0.95, run) * amp;
    float kneeA = mix(0.05 + 0.6 * pow(0.5 + 0.5 * sin(legPh + 1.9), 2.0), 0.3 + 1.5 * pow(0.5 + 0.5 * sin(legPh + 1.55), 2.0), run) * amp;
    vec3 hip = vec3(side * 0.086, 0.88, 0.0), knee = vec3(side * 0.088, 0.47, 0.006);
    if (b >= 7) { p = lfRotX(p - knee, kneeA) + knee; n = lfRotX(n, kneeA); }
    p = lfRotX(p - hip, -hipA) + hip; n = lfRotX(n, -hipA);
  } else if (b >= 1) {
    float armPh = legPh + 3.14159265;
    float sw = sin(armPh) * mix(0.32, 0.95, run) * amp;
    float elb = mix(0.22, 1.45, run * amp);
    float wave = sin(ph * 1.5 + side * 1.3) * 0.38;
    float upA = mix(sw, 2.6 + wave, up);
    float abd = side * mix(0.07, 0.42 + 0.22 * sin(ph * 1.5 + side * 2.0), up);
    elb = mix(elb, 0.45 + 0.25 * sin(ph * 1.5), up);
    vec3 sh = vec3(side * 0.198, 1.37, 0.0), el = vec3(side * 0.222, 1.10, -0.006);
    if (b >= 3) { p = lfRotX(p - el, -elb) + el; n = lfRotX(n, -elb); }
    p = lfRotZ(p - sh, abd) + sh; n = lfRotZ(n, abd);
    p = lfRotX(p - sh, -upA) + sh; n = lfRotX(n, -upA);
  }
  float bob = mix(0.022, 0.075, run) * abs(cos(ph)) * amp;
  float lean = mix(0.03, 0.3, run) * (1.0 - 0.55 * up) * amp;
  p = lfRotX(p, lean); n = lfRotX(n, lean);
  p.y += bob;
  vec3 skin = mix(vec3(0.95, 0.70, 0.55), vec3(0.62, 0.40, 0.27), aHair.w);
  vLifeCol = part < 0.5 ? skin : part < 1.5 ? aHair.rgb : part < 2.5 ? aTop : part < 3.5 ? aBottom : vec3(0.06, 0.055, 0.06);
  return p;
}
`;

// ================================================================= BIRDS
// wing attribute: 0 body, ±1 inner wing, ±2 outer wing (sign = side).  uPiv = (shoulder x, elbow x)
function birdGeometry(kind) {
  const gull = kind === 'gull';
  const S = gull ? 0.7 : 0.46;                 // half span
  const P = [];
  const white = 0.92, body = gull ? [0.95, 0.95, 0.95] : [white, white, white];
  const addC = (g, col, wing) => P.push(prep(g, { color: col, wing }));
  addC(ellip([0, 0, 0], gull ? [0.075, 0.07, 0.21] : [0.07, 0.066, 0.17], 10, 7), body, 0);
  addC(ellip([0, 0.035, gull ? 0.2 : 0.165], [0.052, 0.05, 0.06], 8, 6), body, 0);
  const beak = new THREE.ConeGeometry(gull ? 0.016 : 0.014, gull ? 0.07 : 0.05, 5); beak.rotateX(Math.PI / 2); beak.translate(0, 0.03, gull ? 0.28 : 0.235);
  addC(beak, gull ? [1.0, 0.72, 0.15] : [0.25, 0.22, 0.2], 0);
  const ts = new THREE.Shape(); ts.moveTo(-0.025, 0); ts.lineTo(0.025, 0); ts.lineTo(gull ? 0.07 : 0.08, -0.17); ts.lineTo(gull ? -0.07 : -0.08, -0.17); ts.lineTo(-0.025, 0);
  const tg = new THREE.ExtrudeGeometry(ts, { depth: 0.012, bevelEnabled: false }); tg.rotateX(Math.PI / 2); tg.translate(0, 0.012, -0.13);
  addC(tg, gull ? [0.95, 0.95, 0.95] : [0.8, 0.8, 0.8], 0);
  for (const sd of [1, -1]) {
    const sh = new THREE.Shape(), q = (x, z) => [sd * x, z];
    const pts = gull
      ? [q(0.03, 0.07), q(0.25, 0.085), q(0.45, 0.06), q(0.62, 0.0), q(S, -0.06), q(0.6, -0.07), q(0.42, -0.06), q(0.2, -0.09), q(0.03, -0.1)]
      : [q(0.03, 0.075), q(0.2, 0.085), q(0.33, 0.06), q(S, -0.01), q(0.43, -0.05), q(0.44, -0.075), q(0.39, -0.075), q(0.39, -0.1), q(0.33, -0.095), q(0.31, -0.115), q(0.24, -0.105), q(0.12, -0.115), q(0.03, -0.1)];
    sh.moveTo(...pts[0]); for (let i = 1; i < pts.length; i++) sh.lineTo(...pts[i]); sh.lineTo(...pts[0]);
    let g = new THREE.ExtrudeGeometry(sh, { depth: 0.014, bevelEnabled: false });
    g.rotateX(Math.PI / 2); g.translate(0, 0.02, 0);
    g = prep(g);
    const pos = g.attributes.position, nor = g.attributes.normal, n = pos.count;
    const col = new Float32Array(n * 3), wing = new Float32Array(n), elbow = gull ? 0.33 : 0.22;
    for (let i = 0; i < n; i++) {
      const ax = Math.abs(pos.getX(i)), top = nor.getY(i) > 0.5;
      wing[i] = sd * (ax > elbow ? 2 : 1);
      let c;
      if (gull) c = ax > 0.56 ? [0.05, 0.05, 0.06] : top ? [0.6, 0.63, 0.68] : [0.93, 0.93, 0.93];
      else c = ax > 0.36 ? [0.55, 0.55, 0.57] : [white, white, white];
      col.set(c, i * 3);
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('wing', new THREE.BufferAttribute(wing, 1));
    P.push(g);
  }
  return mergeGeometries(P);
}
const BIRD_PARS = `
attribute float wing; attribute vec2 aFlap; uniform vec2 uPiv;
vec3 lfBird(vec3 p, inout vec3 n) {
  if (abs(wing) > 0.5) {
    float sd = sign(wing);
    float a1 = sd * aFlap.x, a2 = sd * aFlap.y;
    if (abs(wing) > 1.5) { vec3 e = vec3(sd * uPiv.y, 0.02, 0.0); p = lfRotZ(p - e, a2) + e; n = lfRotZ(n, a2); }
    vec3 s = vec3(sd * uPiv.x, 0.02, 0.0); p = lfRotZ(p - s, a1) + s; n = lfRotZ(n, a1);
  }
  return p;
}
`;

// ================================================================= CARS
function carGeometries(kind) {
  const kei = kind === 'kei';
  const L = kei ? 3.4 : 4.6, W = kei ? 1.48 : 1.74, hl = L / 2;
  const prof = kei
    ? [[-hl, 0.28], [hl, 0.28], [hl + 0.02, 0.62], [hl - 0.12, 0.86], [hl - 0.55, 0.98], [hl - 0.95, 1.66], [-hl + 0.12, 1.68], [-hl, 1.5], [-hl - 0.01, 0.6]]
    : [[-hl, 0.3], [hl, 0.3], [hl + 0.03, 0.62], [hl - 0.15, 0.78], [hl - 1.1, 0.88], [hl - 1.75, 1.38], [-hl + 1.45, 1.4], [-hl + 0.6, 0.98], [-hl + 0.02, 0.92], [-hl - 0.02, 0.58]];
  const shp = new THREE.Shape(); shp.moveTo(...prof[0]); for (let i = 1; i < prof.length; i++) shp.lineTo(...prof[i]); shp.lineTo(...prof[0]);
  const bevel = 0.07;
  let body = new THREE.ExtrudeGeometry(shp, { depth: W - 2 * bevel, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2, curveSegments: 2 });
  body.translate(0, 0, -(W - 2 * bevel) / 2); body.rotateY(-Math.PI / 2);
  body = prep(body);
  const gh = kei
    ? [[hl - 0.6, 1.01], [hl - 0.97, 1.6], [-hl + 0.16, 1.62], [-hl + 0.06, 1.05]]
    : [[hl - 1.14, 0.92], [hl - 1.73, 1.33], [-hl + 1.47, 1.35], [-hl + 0.66, 0.97]];
  const gs = new THREE.Shape(); gs.moveTo(...gh[0]); for (let i = 1; i < gh.length; i++) gs.lineTo(...gh[i]); gs.lineTo(...gh[0]);
  let glass = new THREE.ExtrudeGeometry(gs, { depth: W + 0.012, bevelEnabled: false }); glass.translate(0, 0, -(W + 0.012) / 2); glass.rotateY(-Math.PI / 2);
  glass = colored(glass, 0x1b2430);
  const parts = [glass];
  for (const [x, z] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
    const wr = kei ? 0.27 : 0.31;
    const w = new THREE.CylinderGeometry(wr, wr, 0.2, 12); w.rotateZ(Math.PI / 2); w.translate(x * (W / 2 - 0.1), wr, z * (hl - (kei ? 0.5 : 0.78)));
    parts.push(colored(w, 0x111214));
    const hub = new THREE.CylinderGeometry(wr * 0.55, wr * 0.55, 0.205, 8); hub.rotateZ(Math.PI / 2); hub.translate(x * (W / 2 - 0.1), wr, z * (hl - (kei ? 0.5 : 0.78)));
    parts.push(colored(hub, 0x8a8e94));
  }
  parts.push(colored(box(W - 0.1, 0.16, 0.08, 0, 0.36, hl + 0.01), 0x2a2b2e), colored(box(W - 0.1, 0.16, 0.08, 0, 0.38, -hl - 0.01), 0x2a2b2e));
  parts.push(colored(box(0.34, 0.11, 0.02, 0, 0.5, hl + 0.035), 0xe8e4d0), colored(box(0.34, 0.11, 0.02, 0, 0.52, -hl - 0.035), 0xe8e4d0));
  for (const x of [1, -1]) {
    parts.push(colored(box(0.3, 0.12, 0.04, x * (W / 2 - 0.24), kei ? 0.78 : 0.68, hl + 0.02), 0xfff2d8));
    parts.push(colored(box(0.26, 0.14, 0.04, x * (W / 2 - 0.2), kei ? 0.95 : 0.85, -hl - 0.02), 0x8a1010));
  }
  const trim = mergeGeometries(parts);
  return { body, trim, L, W, head: [W / 2 - 0.24, kei ? 0.78 : 0.68, hl + 0.06], tail: [W / 2 - 0.2, kei ? 0.95 : 0.85, -hl - 0.06] };
}
const CAR_COLORS = [
  [0xf2f1ec, 30], [0xc9ccd0, 16], [0x16171a, 11], [0x6c7076, 8], [0x1d2b4a, 6], [0x7a1b1e, 5], [0x9fc3d6, 4], [0xd8c9a6, 4],
  [0xe8c53a, 3], [0xa8d8c0, 3], [0xc8432a, 3], [0x2f5a3c, 2],
];
function carColor(R) { const tot = CAR_COLORS.reduce((a, c) => a + c[1], 0); let r = R() * tot; for (const [c, w] of CAR_COLORS) { if ((r -= w) < 0) return c; } return CAR_COLORS[0][0]; }

const SPRITE_VS = `
uniform float uFogDensity; uniform float uPx;
attribute vec3 iPos; attribute vec3 iDir; attribute vec4 iCol;
varying vec2 vUv; varying vec3 vC;
void main() {
  vec4 mv = viewMatrix * vec4(iPos, 1.0);
  float d = max(-mv.z, 0.1);
  vec3 toCam = normalize(cameraPosition - iPos);
  float k = dot(iDir, iDir) > 0.5 ? (0.1 + 0.9 * smoothstep(-0.15, 0.85, dot(iDir, toCam))) : 1.0;
  float sz = iCol.w, s2 = max(sz, d * uPx * 2.6);
  float energy = (sz * sz) / (s2 * s2);
  mv.xy += position.xy * s2;
  gl_Position = projectionMatrix * mv;
  float fog = exp(-uFogDensity * uFogDensity * d * d);
  vC = iCol.rgb * k * fog * mix(1.0, energy, 0.8);
  vUv = position.xy * 2.0;
}
`;
const SPRITE_FS = `
varying vec2 vUv; varying vec3 vC;
void main() {
  float r2 = dot(vUv, vUv);
  if (r2 > 1.0) discard;
  float a = exp(-r2 * 4.5) * 0.45 + exp(-r2 * 30.0) * 1.8;
  gl_FragColor = vec4(vC * a, 1.0);
}
`;

// ================================================================= TRAIN + VIADUCT
function viaductGeometry(len, x0) {
  const R = LIFE.rail;
  const prof = [[-3.0, -2.3], [3.0, -2.3], [4.55, -0.62], [5.0, -0.5], [5.0, 1.12], [4.72, 1.2], [4.72, 0.18], [-4.72, 0.18], [-4.72, 1.2], [-5.0, 1.12], [-5.0, -0.5], [-4.55, -0.62]];
  const s = new THREE.Shape(); s.moveTo(...prof[0]); for (let i = 1; i < prof.length; i++) s.lineTo(...prof[i]); s.lineTo(...prof[0]);
  const deck = new THREE.ExtrudeGeometry(s, { depth: len, bevelEnabled: false }); deck.rotateY(Math.PI / 2); deck.translate(x0, R.deck - 0.18, R.z);
  const parts = [colored(deck, 0xb9b2a8)];
  parts.push(colored(box(len, 0.35, 10.06, x0 + len / 2, R.deck - 0.62, R.z), 0x8d877f));
  for (let x = x0 + 16; x < x0 + len; x += 32) {
    const cs = rrect(new THREE.Shape(), -0.85, -1.6, 1.7, 3.2, 0.5);
    const col = new THREE.ExtrudeGeometry(cs, { depth: R.deck - 2.5, bevelEnabled: false, curveSegments: 3 }); col.rotateX(-Math.PI / 2); col.translate(x, 0, R.z);
    parts.push(colored(col, 0xa9a39a));
    const hs = new THREE.Shape(); hs.moveTo(-4.4, 0); hs.lineTo(4.4, 0); hs.lineTo(4.4, 0.7); hs.lineTo(1.6, 1.5); hs.lineTo(-1.6, 1.5); hs.lineTo(-4.4, 0.7); hs.lineTo(-4.4, 0);
    const head = new THREE.ExtrudeGeometry(hs, { depth: 2.4, bevelEnabled: false }); head.rotateX(Math.PI); head.rotateY(Math.PI / 2); head.translate(x - 1.2, R.deck - 2.3, R.z);
    parts.push(colored(head, 0xaea79e));
    parts.push(colored(box(1.9, 0.4, 3.4, x, 0.2, R.z), 0x8e8880));
  }
  for (let x = x0 + 8; x < x0 + len; x += 48) {
    parts.push(colored(box(0.28, 6.4, 0.28, x, R.deck + 3.2, R.z - 4.86), 0x6c6f72));
    parts.push(colored(box(0.16, 0.16, 8.4, x, R.deck + 6.0, R.z - 0.7), 0x6c6f72));
    parts.push(colored(box(0.1, 0.9, 0.1, x, R.deck + 5.55, R.z - 2.1), 0x6c6f72), colored(box(0.1, 0.9, 0.1, x, R.deck + 5.55, R.z + 2.1), 0x6c6f72));
  }
  for (const zz of [-2.1, 2.1]) {
    parts.push(colored(box(len, 0.05, 0.05, x0 + len / 2, R.deck + 5.1, R.z + zz), 0x2a2b2d));
    parts.push(colored(box(len, 0.035, 0.035, x0 + len / 2, R.deck + 5.75, R.z + zz), 0x2a2b2d));
    for (const r of [-0.72, 0.72]) parts.push(colored(box(len, 0.16, 0.1, x0 + len / 2, R.deck + 0.27, R.z + zz + r), 0x4a4440));
  }
  return mergeGeometries(parts);
}
function trainGeometries(nCars) {
  // built facing -x (westbound); x = 0 is the front of the first car; y = 0 is the top of the rail
  const carLen = 19.5, gap = 0.6, len = nCars * (carLen + gap);
  const body = [], dark = [], glass = [], lamps = [];
  const prof = [[-1.46, 0.95], [1.46, 0.95], [1.49, 1.25], [1.47, 3.2], [1.3, 3.72], [0.9, 3.9], [-0.9, 3.9], [-1.3, 3.72], [-1.47, 3.2], [-1.49, 1.25]];
  const ps = new THREE.Shape(); ps.moveTo(...prof[0]); for (let i = 1; i < prof.length; i++) ps.lineTo(...prof[i]); ps.lineTo(...prof[0]);
  for (let c = 0; c < nCars; c++) {
    const xa = c * (carLen + gap), front = c === 0, rear = c === nCars - 1;
    const g = new THREE.ExtrudeGeometry(ps, { depth: carLen, bevelEnabled: false }); g.rotateY(Math.PI / 2); g.translate(xa, 0, 0);
    body.push(colored(g, 0xd5d9de));
    for (const sz of [1, -1]) {
      body.push(colored(box(carLen - 0.1, 0.3, 0.03, xa + carLen / 2, 1.42, sz * 1.485), 0x0f8f86));
      body.push(colored(box(carLen - 0.1, 0.09, 0.03, xa + carLen / 2, 3.08, sz * 1.475), 0xf07a24));
      const doors = [2.4, 7.0, 12.5, 17.1];
      for (const dx of doors) {
        dark.push(colored(box(1.3, 2.0, 0.035, xa + dx, 2.0, sz * 1.485), 0x9aa0a8));
        glass.push(prep(box(0.42, 0.95, 0.04, xa + dx - 0.32, 2.36, sz * 1.49)), prep(box(0.42, 0.95, 0.04, xa + dx + 0.32, 2.36, sz * 1.49)));
      }
      for (const wx of [4.7, 9.75, 14.8]) for (const o of [-1, 1]) glass.push(prep(box(1.45, 0.95, 0.04, xa + wx + o * 0.8, 2.36, sz * 1.49)));
      if (front || rear) glass.push(prep(box(0.9, 0.95, 0.04, xa + (front ? 0.8 : carLen - 0.8), 2.36, sz * 1.49)));
    }
    body.push(colored(box(3.2, 0.32, 1.7, xa + carLen * 0.3, 4.02, 0), 0xb7bcc2), colored(box(3.2, 0.32, 1.7, xa + carLen * 0.7, 4.02, 0), 0xb7bcc2));
    for (const bx of [2.6, carLen - 2.6]) dark.push(colored(box(3.0, 0.75, 2.2, xa + bx, 0.55, 0), 0x2b2c2f));
    dark.push(colored(box(carLen - 7, 0.5, 2.4, xa + carLen / 2, 0.75, 0), 0x3a3b3f));
    if (!rear) dark.push(colored(box(gap + 0.2, 2.6, 2.2, xa + carLen + gap / 2, 2.3, 0), 0x1d1e21));
    if (c === 1 || c === nCars - 2) {
      dark.push(colored(box(1.6, 0.18, 1.6, xa + carLen / 2, 4.1, 0), 0x3a3b3f));
      for (const s of [-1, 1]) { const a = box(0.06, 1.4, 0.06, 0, 0, 0); a.rotateZ(s * 0.55); a.translate(xa + carLen / 2 + s * 0.35, 4.75, 0); dark.push(colored(a, 0x222326)); }
      dark.push(colored(box(0.12, 0.06, 1.9, xa + carLen / 2, 5.38, 0), 0x222326));
    }
    for (const end of [front ? 'f' : null, rear ? 'r' : null].filter(Boolean)) {
      const ex = end === 'f' ? xa - 0.02 : xa + carLen + 0.02;
      dark.push(colored(box(0.06, 1.25, 2.5, ex, 2.6, 0), 0x0e1117));
      lamps.push({ x: ex, y: 1.55, z: 1.0, head: end === 'f' }, { x: ex, y: 1.55, z: -1.0, head: end === 'f' });
      body.push(colored(box(0.08, 0.32, 1.4, ex, 3.48, 0), 0x1a1a1a));
    }
  }
  const destBoard = prep(box(0.1, 0.24, 1.2, -0.04, 3.48, 0));
  return { body: mergeGeometries(body), dark: mergeGeometries(dark), glass: mergeGeometries(glass), board: destBoard, lamps, len };
}

const WAKE_VS = `
varying vec2 vLocal; varying vec3 vWorld; varying float vFogDepth;
void main() {
  vLocal = position.xz;
  vec4 w = modelMatrix * vec4(position, 1.0); vWorld = w.xyz;
  vec4 mv = viewMatrix * w; vFogDepth = -mv.z;
  gl_Position = projectionMatrix * mv;
}
`;
const WAKE_FS = `
uniform float uTime; uniform vec3 uFoam; uniform float uFogDensity; uniform vec3 uFogColor; uniform float uStern; uniform float uBeam;
varying vec2 vLocal; varying vec3 vWorld; varying float vFogDepth;
float h21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vnoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p) { float a = 0.5, s = 0.; for (int i = 0; i < 4; i++) { s += a * vnoise(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 7.1; a *= 0.5; } return s; }
void main() {
  float d = uStern - vLocal.y;                      // metres behind the stern (negative alongside the hull)
  float x = abs(vLocal.x);
  vec2 wp = vWorld.xz;
  float n = fbm(wp * 0.35 + vec2(uTime * 0.07, -uTime * 0.05));
  float n2 = fbm(wp * 1.3 + vec2(-uTime * 0.21, uTime * 0.13));
  float db = max(d, 0.0);
  // churned propeller wash: bright right behind the stern, spreading and breaking up
  float washW = uBeam * 0.42 + db * 0.06;
  float wash = smoothstep(washW, washW * 0.15, x) * exp(-db / 26.0) * step(-0.5, d);
  wash *= smoothstep(0.25, 0.75, n * 0.9 + 0.35 * exp(-db / 6.0) + 0.2);
  // the two Kelvin arms (about 19.5 deg), thin lines of broken foam fading with distance
  float armX = uBeam * 0.48 + db * 0.354;
  float aw = 0.45 + db * 0.035;
  float arm = exp(-pow((x - armX) / aw, 2.0)) * exp(-db / 45.0) * step(0.0, d);
  arm *= smoothstep(0.35, 0.7, n2 + 0.25 * n);
  // faint transverse ripple foam between the arms
  float mid = smoothstep(armX, armX * 0.6, x) * exp(-db / 30.0) * 0.25 * smoothstep(0.55, 0.8, n2);
  // bow wave hugging the hull sides
  float hull = smoothstep(uBeam * 0.85, uBeam * 0.5, x) * smoothstep(uBeam * 0.35, uBeam * 0.5, x) * step(d, 0.5) * smoothstep(0.3, 0.6, n2) * 0.9;
  float foam = clamp(wash + arm + mid + hull, 0.0, 1.0);
  float fog = 1.0 - exp(-uFogDensity * uFogDensity * vFogDepth * vFogDepth);
  vec3 c = mix(uFoam * (0.85 + 0.25 * n2), uFogColor, fog);
  gl_FragColor = vec4(c, foam * 0.9 * (1.0 - fog * 0.5));
}
`;

// ================================================================= the module
export default class Life {
  constructor(ctx) {
    this.ctx = ctx;
    this.root = new THREE.Group(); this.root.name = 'life';
    ctx.scene.add(this.root);
    this._m = new THREE.Matrix4(); this._q = new THREE.Quaternion(); this._v = new THREE.Vector3(); this._s = new THREE.Vector3();
    this.sunView = new THREE.Vector3(0, 0, -1);
    this.rimUniforms = { uSunView: { value: this.sunView }, uRimColor: { value: new THREE.Color(1.0, 0.62, 0.38).multiplyScalar(0.9) } };
    const city = ctx.get?.('city');
    this.roads = Array.isArray(city?.roads) && city.roads.length ? city.roads : DEFAULT_ROADS;
    this.buildPeople();
    this.buildBirds();
    this.buildGulls();
    this.buildTrain();
    this.buildBoat();
    this.buildTraffic();
  }

  // ---------------------------------------------------------------- people
  buildPeople() {
    const R = rng(1701), list = [];
    const TOPS = [0xf4f2ee, 0xf4f2ee, 0x26324f, 0x1f2a44, 0xc8d6e6, 0xd94f45, 0xf0c84a, 0x4f7f62, 0xe7a7b3, 0x8a6a9a, 0x3c3c40, 0xe9e0cf, 0x5c86b8, 0xf08a3c];
    const BOTS = [0x24262c, 0x2c3448, 0x3a3f4a, 0x1d2233, 0x6b5a46, 0xcdbf9f, 0x445a7a, 0x222024, 0x7b2f3a];
    const HAIR = [0x141113, 0x141113, 0x1e1714, 0x2e1f17, 0x47301f, 0x5a3a24, 0x8a6236, 0x9b9590];
    const mk = (x, z, zone, late = false) => {
      const walk = R() < (late ? 0.25 : 0.72), wh = zone === 'plaza' || zone === 'liz' ? R() * TAU : (R() < 0.5 ? Math.PI / 2 : -Math.PI / 2) + (R() - 0.5) * 0.3;
      const ws = walk ? 1.1 + R() * 0.55 : 0;
      let rdx, rdz;
      if (zone === 'prom' || zone === 'beach') { rdx = Math.sign(x - APE[0]) || 1; rdz = (R() - 0.5) * 0.25; }
      else if (zone === 'lane') { rdx = (R() - 0.5) * 0.1; rdz = 1; }
      else { const a = Math.atan2(x - APE[0], z - APE[2]) + (R() - 0.5) * 0.7; rdx = Math.sin(a); rdz = Math.cos(a); if (z + rdz * 40 < -24) rdz = Math.abs(rdz) * 0.3; }
      const rl = Math.hypot(rdx, rdz); rdx /= rl; rdz /= rl;
      const dist = Math.hypot(x - APE[0], z - APE[2]);
      const kid = R() < 0.08;
      list.push({
        x, z, zone, wh, ws, wdx: Math.sin(wh), wdz: Math.cos(wh), rdx, rdz, rh: Math.atan2(rdx, rdz),
        tr: late ? T.roar + 0.12 + R() * 0.45 : T.impact + 0.12 + R() * 0.5 + dist * 0.0012, vr: (kid ? 4.4 : 5.2) + R() * 2.6,
        fw: walk ? 0.9 + R() * 0.15 : 0, fr: 1.45 + R() * 0.3, ph0: R() * TAU, up: R() < 0.33 ? 0.85 + R() * 0.15 : 0,
        scale: kid ? 0.68 + R() * 0.1 : 0.93 + R() * 0.14, sx: 0.95 + R() * 0.12,
        top: new THREE.Color(pick(R, TOPS)), bottom: new THREE.Color(pick(R, BOTS)), hair: new THREE.Color(pick(R, HAIR)), skin: R() * 0.55,
      });
    };
    // promenade paving runs z 1.6..27 (to the road in the plaza gap |x| < 72); the beach is sand below the seawall
    for (let i = 0; i < 150; i++) { let x = -150 + R() * 650; if (Math.abs(x - APE[0]) < 20) x += x < APE[0] ? -20 : 20; mk(x, 3 + R() * 23, 'prom'); }
    for (let i = 0; i < 90; i++) { const a = R() * TAU, r = 21 + Math.sqrt(R()) * 50; const x = APE[0] + Math.sin(a) * r, z = APE[2] + Math.cos(a) * r; if (z < 3) continue; mk(x, z, z < 30 ? 'prom' : 'plaza'); }
    for (let i = 0; i < 34; i++) mk(-30 + R() * 56, 40 + R() * 30, 'plaza', true);      // in front of the C1 lens, between it and the ape
    for (let i = 0; i < 22; i++) { const a = R() * TAU, r = 12 + Math.sqrt(R()) * 30, c = LAYOUT.plazaLizard.c; mk(c[0] + Math.sin(a) * r, c[1] + Math.cos(a) * r, 'liz'); }
    for (let i = 0; i < 9; i++) mk(LAYOUT.street.x + (R() - 0.5) * 3.0, 160 + R() * 95, 'lane');
    for (let i = 0; i < 34; i++) { let x = -150 + R() * 600; if (Math.abs(x) < 25) x += x < 0 ? -25 : 25; mk(x, -27 + R() * 20, 'beach'); }
    // nobody runs through the C1 lens (camera ~(-4.5, 4.6, 93) in the plaza): turn such paths aside
    for (const p of list) {
      for (let k = 0; k < 6; k++) {
        let hit = false;
        for (let t = 4.3; t <= 7.3 && !hit; t += 0.1) { const st = this.personAt(p, t); hit = Math.hypot(st.x + 4.5, st.z - 93) < 7; }
        if (!hit) break;
        const a = p.rh + (k % 2 ? 1 : -1) * 0.5 * (1 + (k >> 1)); p.rdx = Math.sin(a); p.rdz = Math.cos(a); p.rh = a;
      }
      p.y0 = p.zone === 'beach' ? beachY(p.x, p.z) : 0;
    }
    this.people = list;
    const N = list.length, geo = personGeometry();
    const aAnim = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4).setUsage(THREE.DynamicDrawUsage);
    const aTop = new THREE.InstancedBufferAttribute(new Float32Array(N * 3), 3), aBottom = new THREE.InstancedBufferAttribute(new Float32Array(N * 3), 3), aHair = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4);
    list.forEach((p, i) => { aTop.setXYZ(i, p.top.r, p.top.g, p.top.b); aBottom.setXYZ(i, p.bottom.r, p.bottom.g, p.bottom.b); aHair.setXYZW(i, p.hair.r, p.hair.g, p.hair.b, p.skin); });
    geo.setAttribute('aAnim', aAnim); geo.setAttribute('aTop', aTop); geo.setAttribute('aBottom', aBottom); geo.setAttribute('aHair', aHair);
    const mat = patch(new THREE.MeshToonMaterial({ color: 0xffffff, gradientMap: ramp() }), {
      pars: PEOPLE_PARS, fn: 'lfPerson', uniforms: this.rimUniforms, key: 'life-person',
      frag: (fs) => 'varying vec3 vLifeCol;\n' + RIM_PARS + fs.replace('vec4 diffuseColor = vec4( diffuse, opacity );', 'vec4 diffuseColor = vec4( diffuse * vLifeCol, opacity );').replace('#include <opaque_fragment>', RIM_CODE),
    });
    const olU = { olWidth: { value: 0.0011 }, olFar: { value: 140 } };
    const olMat = patch(new THREE.MeshBasicMaterial({ color: 0x2a1c24, side: THREE.BackSide }), {
      pars: PEOPLE_PARS + 'uniform float olWidth; uniform float olFar;\n', fn: 'lfPerson', uniforms: olU, outline: true, key: 'life-person-ol',
    });
    const depthMat = patch(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }), { pars: PEOPLE_PARS, fn: 'lfPerson', key: 'life-person-depth' });
    this.peopleMesh = new THREE.InstancedMesh(geo, mat, N);
    this.peopleMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.peopleMesh.castShadow = true; this.peopleMesh.receiveShadow = true; this.peopleMesh.customDepthMaterial = depthMat; this.peopleMesh.frustumCulled = false;
    this.peopleOutline = new THREE.InstancedMesh(geo, olMat, N); this.peopleOutline.instanceMatrix = this.peopleMesh.instanceMatrix; this.peopleOutline.frustumCulled = false;
    this.root.add(this.peopleMesh, this.peopleOutline);
    this.aAnim = aAnim;
  }
  personAt(p, t) {
    let heading, run, phase, amp;
    const tw = Math.min(t, p.tr);
    let x = p.x + p.wdx * p.ws * tw, z = p.z + p.wdz * p.ws * tw;
    const walkPh = TAU * p.fw * tw + p.ph0;
    if (t < p.tr) { heading = p.wh; run = 0; phase = walkPh; amp = p.ws > 0 ? 1 : 0; }
    else {
      const tau = t - p.tr, k = 0.42, ek = 1 - Math.exp(-tau / k);
      const d = p.vr * (tau - k * ek);
      x += p.rdx * d; z += p.rdz * d;
      heading = lerpAngle(p.wh, p.rh, smooth(0, 0.32, tau)); run = smooth(0.02, 0.4, tau); amp = Math.max(p.ws > 0 ? 1 : 0, smooth(0, 0.25, tau));
      phase = walkPh + TAU * (p.fr * tau - (p.fr - p.fw) * k * ek);
    }
    return { x, z, heading, run, phase, amp };
  }
  updatePeople(t) {
    const m = this._m, q = this._q, s = this._s, v = this._v, A = this.aAnim.array, up = new THREE.Vector3(0, 1, 0);
    this.people.forEach((p, i) => {
      const st = this.personAt(p, t);
      const fl = t > T.impact && t < p.tr + 0.3 ? Math.exp(-(t - T.impact) * 6) : 0;   // a little duck at the impact
      q.setFromAxisAngle(up, st.heading);
      v.set(st.x, p.zone === 'beach' ? beachY(st.x, st.z) : 0, st.z); s.set(p.scale * p.sx, p.scale * (1 - 0.06 * fl), p.scale);
      m.compose(v, q, s); this.peopleMesh.setMatrixAt(i, m);
      A[i * 4] = st.phase; A[i * 4 + 1] = st.run; A[i * 4 + 2] = p.up * st.run; A[i * 4 + 3] = st.amp;
    });
    this.peopleMesh.instanceMatrix.needsUpdate = true; this.aAnim.needsUpdate = true;
  }

  // ---------------------------------------------------------------- birds (crows + pigeons)
  buildBirds() {
    const R = rng(4242), flocks = [], birds = [];
    const addFlock = (t0, c, n, opts = {}) => {
      const away = Math.atan2(c[0] - APE[0], c[2] - APE[2]);
      const pigeon = opts.pigeon ?? R() < 0.45;
      const dist = Math.hypot(c[0] - APE[0], c[2] - APE[2]);
      const F = {
        t0: t0 + (opts.instant ? 0.03 + R() * 0.12 : dist / 340 + R() * 0.12), c, psi0: away + (R() - 0.5) * (opts.spread ?? 1.0), kap: (R() - 0.5) * 0.028, v: (pigeon ? 11 : 9.5) + R() * 3.5,
        H: (opts.H ?? 12) + R() * (opts.Hr ?? 22), ph: R() * TAU, pigeon, burst: opts.instant ? 1.9 : 1,
      };
      flocks.push(F);
      for (let i = 0; i < n; i++) {
        const rr = opts.r ?? 6;
        birds.push({
          F, p: [c[0] + (R() - 0.5) * 2 * rr, c[1] + (R() - 0.5) * 1.5, c[2] + (R() - 0.5) * 2 * rr], delay: R() * 0.32,
          o: [(R() - 0.5) * 9, (R() - 0.5) * 4, (R() - 0.5) * 9], wob: R() * TAU, ph: R() * TAU, scale: (pigeon ? 0.74 : 1.0) * (0.9 + R() * 0.2),
        });
      }
    };
    const lx = LAYOUT.street.x;
    for (const [z, sd] of [[158, -1], [176, 1], [196, -1], [214, 1], [233, -1], [252, 1], [268, -1]]) addFlock(T.impact, [lx + sd * (7 + R() * 4), 7.6 + R() * 1.2, z], 7 + Math.floor(R() * 4), { spread: 1.3, H: 6, Hr: 14, r: 7, instant: true });
    for (const [z, sd] of [[188, 1], [212, -1], [238, 1], [262, -1]]) addFlock(T.impact, [lx + sd * 2.7, 7.0 + R() * 1.2, z], 6 + Math.floor(R() * 4), { spread: 1.1, H: 7, Hr: 12, r: 3, instant: true });
    for (const [x, z] of [[-34, 128], [14, 132], [-60, 118], [40, 124], [-8, 112]]) addFlock(T.impact, [x, 9 + R() * 5, z], 10 + Math.floor(R() * 6), { spread: 0.9, H: 10, Hr: 16, r: 9, instant: true });
    for (let i = 0; i < 12; i++) {
      const a = (R() - 0.5) * 2.6, r = 95 + R() * 170;
      addFlock(T.impact, [APE[0] + Math.sin(a) * r, 10 + R() * 12, APE[2] + 40 + Math.cos(a) * r * 0.9], 9 + Math.floor(R() * 7));
    }
    for (let i = 0; i < 16; i++) {
      const a = (R() - 0.5) * 3.0, r = 85 + R() * 260;
      addFlock(T.roar, [APE[0] + Math.sin(a) * r * 1.2, 10 + R() * 14, APE[2] + 30 + Math.cos(a) * r * 0.85], 9 + Math.floor(R() * 8), { H: 14, Hr: 30 });
    }
    this.flocks = flocks; this.birds = birds;
    const N = birds.length, geo = birdGeometry('crow');
    const aFlap = new THREE.InstancedBufferAttribute(new Float32Array(N * 2), 2).setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('aFlap', aFlap);
    const mat = patch(new THREE.MeshToonMaterial({ color: 0xffffff, vertexColors: true, gradientMap: ramp() }), {
      pars: BIRD_PARS, fn: 'lfBird', uniforms: { uPiv: { value: new THREE.Vector2(0.03, 0.22) }, ...this.rimUniforms }, key: 'life-bird',
      frag: (fs) => RIM_PARS + fs.replace('#include <opaque_fragment>', RIM_CODE),
    });
    this.birdMesh = new THREE.InstancedMesh(geo, mat, N);
    this.birdMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.birdMesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(N * 3), 3);
    this.birdMesh.frustumCulled = false; this.birdMesh.count = 0;
    this.root.add(this.birdMesh);
    this.aFlap = aFlap;
    this.birdCols = birds.map((b, i) => (b.F.pigeon ? new THREE.Color(0x7c818c).multiplyScalar(0.85 + 0.3 * ((i * 0.618) % 1)) : new THREE.Color(0x101116)));
  }
  flockAt(F, tau) {
    const k = 0.55, s = F.v * Math.max(0, tau - k * (1 - Math.exp(-tau / k)));
    const psi = F.psi0 + F.kap * s;
    let dx, dz;
    if (Math.abs(F.kap) < 1e-5) { dx = Math.sin(F.psi0) * s; dz = Math.cos(F.psi0) * s; }
    else { dx = (Math.cos(F.psi0) - Math.cos(psi)) / F.kap; dz = (Math.sin(psi) - Math.sin(F.psi0)) / F.kap; }
    const y = F.c[1] + F.H * (1 - Math.exp(-tau / 1.7)) + 1.4 * Math.sin(0.8 * tau + F.ph);
    return [F.c[0] + dx, y, F.c[2] + dz, psi];
  }
  birdAt(b, t, out) {
    const F = b.F, tau = t - F.t0 - b.delay;
    if (tau < 0) return false;
    const [cx, cy, cz, psi] = this.flockAt(F, tau + b.delay * 0.5);
    const fx = Math.sin(psi), fz = Math.cos(psi), w = smooth(0, 1.6, tau);
    const wob = Math.sin(1.3 * tau + b.wob), wob2 = Math.cos(1.1 * tau + b.wob * 1.7);
    const ox = fz * (b.o[0] + wob) + fx * (b.o[2] + wob2), oz = -fx * (b.o[0] + wob) + fz * (b.o[2] + wob2), oy = b.o[1] + 0.6 * wob2;
    const lift = (3.2 * tau + 1.2 * tau * tau) * F.burst, outw = (1.2 * tau + 2.5 * tau * tau) * F.burst;
    const px = b.p[0] + Math.sin(F.psi0) * outw, py = b.p[1] + lift, pz = b.p[2] + Math.cos(F.psi0) * outw;
    out.set(lerp(px, cx + ox, w), lerp(py, cy + oy, w), lerp(pz, cz + oz, w));
    return true;
  }
  orientInstance(mesh, i, p, vel, bank, scale) {
    const f = vel.lengthSq() > 1e-8 ? vel.clone().normalize() : new THREE.Vector3(0, 0, 1);
    const hl = Math.hypot(f.x, f.z), maxP = 0.9;
    if (hl > 1e-4 && Math.atan2(Math.abs(f.y), hl) > maxP) { const sy = Math.sign(f.y); f.set(f.x / hl * Math.cos(maxP), sy * Math.sin(maxP), f.z / hl * Math.cos(maxP)); }
    const x = new THREE.Vector3(0, 1, 0).cross(f); if (x.lengthSq() < 1e-6) x.set(1, 0, 0); x.normalize();
    const y = new THREE.Vector3().crossVectors(f, x);
    const c = Math.cos(bank), s = Math.sin(bank);
    const xr = x.clone().multiplyScalar(c).addScaledVector(y, s), yr = y.clone().multiplyScalar(c).addScaledVector(x, -s);
    this._m.makeBasis(xr.multiplyScalar(scale), yr.multiplyScalar(scale), f.multiplyScalar(scale)).setPosition(p);
    mesh.setMatrixAt(i, this._m);
  }
  updateBirds(t) {
    const p = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), vel = new THREE.Vector3(), F = this.aFlap.array;
    let n = 0;
    this.birds.forEach((bd, bi) => {
      if (!this.birdAt(bd, t, p)) return;
      if (!this.birdAt(bd, t - 0.04, a)) a.copy(p);
      this.birdAt(bd, t + 0.04, b);
      vel.subVectors(b, a);
      const tau = t - bd.F.t0 - bd.delay, pig = bd.F.pigeon;
      const bank = THREE.MathUtils.clamp(-bd.F.kap * bd.F.v * bd.F.v / 9.8, -0.6, 0.6) * smooth(0.5, 2, tau);
      this.orientInstance(this.birdMesh, n, p, vel, bank, bd.scale);
      this.birdMesh.setColorAt(n, this.birdCols[bi]);
      const f1 = pig ? 8.5 : 6.2, f2 = pig ? 6.5 : 4.4, tk = 1.6;
      const ph = TAU * (f1 * Math.min(tau, tk) + f2 * Math.max(0, tau - tk)) + bd.ph;
      const env = tau < tk ? 1 : 0.25 + 0.75 * smooth(-0.35, 0.35, Math.sin(0.85 * tau + bd.ph));
      const amp = 0.95 * env;
      F[n * 2] = 0.12 + amp * Math.sin(ph); F[n * 2 + 1] = amp * 0.6 * Math.sin(ph - 0.9) - 0.05 * (1 - env);
      n++;
    });
    this.birdMesh.count = n;
    this.birdMesh.instanceMatrix.needsUpdate = true; this.aFlap.needsUpdate = true; this.birdMesh.instanceColor.needsUpdate = true;
  }

  // ---------------------------------------------------------------- seagulls
  buildGulls() {
    const R = rng(909), gulls = [];
    for (let i = 0; i < 6; i++) gulls.push({ c: [25 + R() * 50, -70 - R() * 80], r: 10 + R() * 16, y: 72 + R() * 30, w: (R() < 0.5 ? -1 : 1) * (0.2 + R() * 0.15), ph: R() * TAU, bob: R() * TAU, drift: [0, 0], scale: 1.05, delay: 0.3 + R() * 0.4, flapPh: R() * TAU });
    for (let i = 0; i < 40; i++) {
      const near = i < 14;
      const cx = near ? -70 + R() * 170 : -420 + R() * 900, cz = near ? -40 - R() * 110 : -20 - R() * 330;
      gulls.push({
        c: [cx, cz], r: 12 + R() * 45, y: near ? 44 + R() * 34 : 10 + R() * 55, w: (R() < 0.5 ? -1 : 1) * (0.12 + R() * 0.16), ph: R() * TAU, bob: R() * TAU,
        drift: [(R() - 0.5) * 1.6, (R() - 0.5) * 0.8], scale: 0.95 + R() * 0.2, delay: 0.15 + R() * 0.5, flapPh: R() * TAU,
      });
    }
    this.gulls = gulls;
    const N = gulls.length, geo = birdGeometry('gull');
    const aFlap = new THREE.InstancedBufferAttribute(new Float32Array(N * 2), 2).setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('aFlap', aFlap);
    const mat = patch(new THREE.MeshToonMaterial({ color: 0xffffff, vertexColors: true, gradientMap: ramp() }), {
      pars: BIRD_PARS, fn: 'lfBird', uniforms: { uPiv: { value: new THREE.Vector2(0.03, 0.33) }, ...this.rimUniforms }, key: 'life-gull',
      frag: (fs) => RIM_PARS + fs.replace('#include <opaque_fragment>', RIM_CODE),
    });
    this.gullMesh = new THREE.InstancedMesh(geo, mat, N);
    this.gullMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.gullMesh.frustumCulled = false;
    this.root.add(this.gullMesh);
    this.aFlapG = aFlap;
  }
  gullAt(g, t, out) {
    const a = g.ph + g.w * t;
    let x = g.c[0] + Math.cos(a) * g.r + g.drift[0] * t, z = g.c[1] + Math.sin(a) * g.r + g.drift[1] * t;
    let y = g.y + 2.5 * Math.sin(0.35 * t + g.bob);
    const ts = t - T.impact - g.delay;
    if (ts > 0) {
      const k = 1 - Math.exp(-ts / 1.8), dx = x - APE[0], dz = z - APE[2], l = Math.hypot(dx, dz) || 1;
      x += dx / l * 38 * k; z += dz / l * 38 * k; y += 14 * k;
    }
    out.set(x, Math.max(y, 6), z);
  }
  updateGulls(t) {
    const p = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), vel = new THREE.Vector3(), F = this.aFlapG.array;
    this.gulls.forEach((g, i) => {
      this.gullAt(g, t, p); this.gullAt(g, t - 0.05, a); this.gullAt(g, t + 0.05, b); vel.subVectors(b, a);
      const bank = THREE.MathUtils.clamp(g.w * 2.2, -0.5, 0.5);
      this.orientInstance(this.gullMesh, i, p, vel, bank, g.scale);
      const ts = t - T.impact - g.delay, scare = ts > 0 ? Math.exp(-ts / 2.2) : 0;
      const env = Math.max(smooth(0.55, 0.95, Math.sin(0.33 * t + g.flapPh)), scare);
      const ph = TAU * 2.6 * t + g.flapPh;
      F[i * 2] = 0.16 + 0.65 * env * Math.sin(ph); F[i * 2 + 1] = -0.28 * (1 - env) + 0.45 * env * Math.sin(ph - 0.8);
    });
    this.gullMesh.instanceMatrix.needsUpdate = true; this.aFlapG.needsUpdate = true;
  }

  // ---------------------------------------------------------------- traffic
  buildTraffic() {
    const R = rng(5150), cars = [];
    const kinds = { kei: carGeometries('kei'), sedan: carGeometries('sedan') };
    for (const road of this.roads) {
      const ax = road.a[0], az = road.a[1], bx = road.b[0], bz = road.b[1], L = Math.hypot(bx - ax, bz - az);
      const ux = (bx - ax) / L, uz = (bz - az) / L, nx = -uz, nz = ux;
      const half = (road.width ?? 7) / 4;
      for (const dir of [1, -1]) {
        const off = -dir * half;      // keep left (Japan)
        const v = (road.prom ? 10.5 : 8.5) + R() * 3.5, tb = T.impact + 0.35 + R() * 0.75, bd = 1.0 + R() * 0.9;
        const tg = LIFE.resume[0] + R() * (LIFE.resume[1] - LIFE.resume[0]);
        const D = v * (tb + bd / 2) + v * Math.max(0, 21.2 - tg) + 7;
        let s = R() * 25;
        while (s < L - D - 6) {
          const sw0 = s, sw1 = s + D + 5;
          let ok = true;
          if (road.prom) {
            const xa = dir > 0 ? ax + ux * sw0 : bx - ux * sw0, xb = dir > 0 ? ax + ux * sw1 : bx - ux * sw1;
            if (Math.max(xa, xb) > -LIFE.apeGap && Math.min(xa, xb) < LIFE.apeGap) ok = false;
          }
          const kind = R() < 0.42 ? 'kei' : 'sedan';
          if (ok) cars.push({ ax, az, bx, bz, L, ux, uz, nx, nz, dir, off, s0: s, v, tb, bd, tg, kind, color: carColor(R), van: kind === 'kei' && R() < 0.3, hazard: R() < 0.4, hzPh: R() });
          s += (road.prom ? 9 : 16) + kinds[kind].L + R() * R() * (road.prom ? 70 : 110);   // denser on the coast road the cameras see
        }
      }
    }
    this.cars = cars;
    this.carKinds = {};
    for (const [k, G] of Object.entries(kinds)) {
      const list = cars.filter((c) => c.kind === k), N = Math.max(1, list.length);
      const paint = new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 0.35, roughness: 0.32 });
      const trimM = new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, metalness: 0.2, roughness: 0.25 });
      const body = new THREE.InstancedMesh(G.body, paint, N), trim = new THREE.InstancedMesh(G.trim, trimM, N);
      body.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(N * 3), 3);
      list.forEach((c, i) => body.setColorAt(i, new THREE.Color(c.color)));
      body.instanceMatrix.setUsage(THREE.DynamicDrawUsage); trim.instanceMatrix = body.instanceMatrix;
      for (const m of [body, trim]) { m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; m.count = list.length; }
      this.root.add(body, trim);
      this.carKinds[k] = { list, body, G };
    }
    const NS = cars.length * 4 + 16;
    const sg = new THREE.InstancedBufferGeometry();
    sg.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0], 3));
    sg.setIndex([0, 1, 2, 0, 2, 3]);
    this.sPos = new THREE.InstancedBufferAttribute(new Float32Array(NS * 3), 3).setUsage(THREE.DynamicDrawUsage);
    this.sDir = new THREE.InstancedBufferAttribute(new Float32Array(NS * 3), 3).setUsage(THREE.DynamicDrawUsage);
    this.sCol = new THREE.InstancedBufferAttribute(new Float32Array(NS * 4), 4).setUsage(THREE.DynamicDrawUsage);
    sg.setAttribute('iPos', this.sPos); sg.setAttribute('iDir', this.sDir); sg.setAttribute('iCol', this.sCol);
    sg.instanceCount = 0;
    this.spriteU = { uFogDensity: { value: 0.00085 }, uPx: { value: 0.001 } };
    const sm = new THREE.ShaderMaterial({ uniforms: this.spriteU, vertexShader: SPRITE_VS, fragmentShader: SPRITE_FS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
    this.sprites = new THREE.Mesh(sg, sm); this.sprites.frustumCulled = false; this.sprites.renderOrder = 5;
    this.root.add(this.sprites);
    this.spriteGeo = sg;
  }
  carTravel(c, t) {
    if (t < c.tb) return c.v * t;
    const u = Math.min(t - c.tb, c.bd);
    let d = c.v * c.tb + c.v * u - c.v / (2 * c.bd) * u * u;
    if (t > c.tg) { const w = t - c.tg, k = 1.6; d += c.v * (w - k * (1 - Math.exp(-w / k))); }   // pulls away again
    return d;
  }
  updateTraffic(t) {
    const m = this._m, q = this._q, v = this._v, s = this._s, up = new THREE.Vector3(0, 1, 0);
    const P = this.sPos.array, D = this.sDir.array, C = this.sCol.array;
    let ns = 0;
    const sprite = (x, y, z, dx, dy, dz, r, g, b, size) => { const i3 = ns * 3, i4 = ns * 4; P[i3] = x; P[i3 + 1] = y; P[i3 + 2] = z; D[i3] = dx; D[i3 + 1] = dy; D[i3 + 2] = dz; C[i4] = r; C[i4 + 1] = g; C[i4 + 2] = b; C[i4 + 3] = size; ns++; };
    for (const { list, body, G } of Object.values(this.carKinds)) {
      list.forEach((c, i) => {
        const tr = this.carTravel(c, t), sAlong = c.dir > 0 ? tr + c.s0 : c.L - (tr + c.s0);
        const x = c.ax + c.ux * sAlong + c.nx * c.off, z = c.az + c.uz * sAlong + c.nz * c.off;
        const fx = c.ux * c.dir, fz = c.uz * c.dir, yaw = Math.atan2(fx, fz);
        q.setFromAxisAngle(up, yaw); v.set(x, 0, z);
        const ls = c.van ? 1.3 : 1, hs = c.van ? 1.12 : 1;
        s.set(1, hs, ls); m.compose(v, q, s); body.setMatrixAt(i, m);
        const braking = t > c.tb && t < c.tg + 0.4 ? 1 : 0, stopped = t > c.tb + c.bd && t < c.tg;
        const blink = c.hazard && stopped && ((t * 1.4 + c.hzPh) % 1) < 0.5 ? 1 : 0;
        const rx = fz, rz = -fx;
        for (const sd of [1, -1]) {
          const hx = G.head[0] * sd, hz = G.head[2] * ls, tx = G.tail[0] * sd, tz = G.tail[2] * ls;
          sprite(x + rx * hx + fx * hz, G.head[1] * hs, z + rz * hx + fz * hz, fx, 0, fz, 9.0, 7.6, 5.6, 0.55);
          const red = 1.4 + 3.2 * braking;
          sprite(x + rx * tx + fx * tz, G.tail[1] * hs, z + rz * tx + fz * tz, -fx, 0, -fz, red + 4.5 * blink, 0.12 + 1.9 * blink, 0.06, 0.48 + 0.12 * blink);
        }
      });
      body.instanceMatrix.needsUpdate = true;
    }
    if (this.rail.visible && this.train.visible) {
      const tp = this.train.position;
      for (const l of this.trainLamps) {
        if (l.head) sprite(tp.x + l.x - 0.15, tp.y + l.y, tp.z + l.z, -1, 0, 0, 10, 9, 7.5, 0.7);
        else sprite(tp.x + l.x + 0.15, tp.y + l.y, tp.z + l.z, 1, 0, 0, 4, 0.2, 0.1, 0.5);
      }
    }
    if (this.boatTop) {
      const b = this.boatTop.getWorldPosition(new THREE.Vector3());
      sprite(b.x, b.y, b.z, 0, 0, 0, 5, 4.2, 3.0, 0.45);
    }
    this.spriteGeo.instanceCount = ns;
    this.sPos.needsUpdate = true; this.sDir.needsUpdate = true; this.sCol.needsUpdate = true;
  }

  // ---------------------------------------------------------------- train
  buildTrain() {
    const Rl = LIFE.rail, len = Rl.x1 - Rl.x0;
    this.rail = new THREE.Group(); this.rail.name = 'rail'; this.root.add(this.rail);
    const via = new THREE.Mesh(viaductGeometry(len, Rl.x0), new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.88, metalness: 0 }));
    via.castShadow = true; via.receiveShadow = true; this.rail.add(via);
    const G = trainGeometries(Rl.cars);
    this.train = new THREE.Group(); this.rail.add(this.train);
    const metal = new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, metalness: 0.55, roughness: 0.3 });
    const dark = new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, metalness: 0.3, roughness: 0.55 });
    const glass = new THREE.MeshStandardMaterial({ color: 0x24303a, roughness: 0.12, metalness: 0.1, emissive: new THREE.Color(1.0, 0.86, 0.62), emissiveIntensity: 1.25 });
    const board = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.0, 0.55, 0.12).multiplyScalar(3.0) });
    for (const [g, mt] of [[G.body, metal], [G.dark, dark], [G.glass, glass], [G.board, board]]) { const me = new THREE.Mesh(g, mt); me.castShadow = mt !== board; me.receiveShadow = true; this.train.add(me); }
    this.trainLamps = G.lamps; this.trainLen = G.len;
    this.train.position.set(0, Rl.deck + 0.32, Rl.z + 2.1);
  }
  updateTrain(t, S) {
    const Rl = LIFE.rail;
    this.rail.visible = !Rl.hideIn.includes(S.shot);
    const head = Rl.frontX - Rl.speed * (t - Rl.frontT);
    this.train.position.x = head;
    this.train.visible = head > Rl.x0 + 5 && head + this.trainLen < Rl.x1 - 5;
  }

  // ---------------------------------------------------------------- boat + wake
  buildBoat() {
    this.boat = new THREE.Group(); this.boat.name = 'boat'; this.root.add(this.boat);
    let hull;
    try { hull = makeBoat({ kind: 'fishing', seed: 3 }); } catch (e) { hull = new THREE.Group(); }
    this.boat.add(hull);
    const bb = new THREE.Box3().setFromObject(hull);
    if (bb.isEmpty()) bb.set(new THREE.Vector3(-2, 0, -6), new THREE.Vector3(2, 3, 6));
    const size = bb.getSize(new THREE.Vector3());
    const len = Math.max(size.z, 6), beam = Math.max(Math.min(size.x, len * 0.5), 2.2);
    this.boatTop = new THREE.Object3D(); this.boatTop.position.set(0, Math.max(bb.max.y, 3) + 0.3, (bb.max.z + bb.min.z) / 2); this.boat.add(this.boatTop);
    const stern = bb.min.z, wl = 120, geo = new THREE.BufferGeometry(), pos = [], idx = [], segs = 48;
    for (let i = 0; i <= segs; i++) {
      const u = i / segs, zz = bb.max.z + 2 - u * (wl + (bb.max.z - stern) + 2), d = Math.max(stern - zz, 0), w = beam * 0.9 + d * 0.42 + 2;
      pos.push(-w, 0, zz, w, 0, zz);
      if (i < segs) { const k = i * 2; idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); }
    }
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx);
    this.wakeU = { uTime: { value: 0 }, uFoam: { value: new THREE.Color(1.0, 0.9, 0.84).multiplyScalar(1.15) }, uFogDensity: { value: 0.00085 }, uFogColor: { value: new THREE.Color(0.88, 0.58, 0.55) }, uStern: { value: stern }, uBeam: { value: beam } };
    const wm = new THREE.ShaderMaterial({ uniforms: this.wakeU, vertexShader: WAKE_VS, fragmentShader: WAKE_FS, transparent: true, depthWrite: false, side: THREE.DoubleSide });
    this.wake = new THREE.Mesh(geo, wm); this.wake.renderOrder = 2; this.wake.frustumCulled = false;
    this.boat.add(this.wake);
  }
  updateBoat(t) {
    const B = LIFE.boat, d = B.speed * (t - 14.5);
    const x = B.p[0] + B.dir[0] * d, z = B.p[1] + B.dir[1] * d;
    this.boat.position.set(x, LAYOUT.seaLevel + 0.08 * Math.sin(1.25 * t) + 0.05 * Math.sin(2.1 * t + 1), z);
    this.boat.rotation.set(0.018 * Math.sin(1.05 * t + 0.4), Math.atan2(B.dir[0], B.dir[1]), 0.035 * Math.sin(0.8 * t + 1.2), 'YXZ');
    this.wake.rotation.set(-this.boat.rotation.x, 0, -this.boat.rotation.z);
    this.wake.position.y = -(this.boat.position.y - LAYOUT.seaLevel) + 0.14;
    this.wakeU.uTime.value = t;
  }

  update(t, S) {
    const cam = this.ctx.camera, L = S.light;
    this.sunView.copy(L.sunDir).transformDirection(cam.matrixWorldInverse);
    const fog = this.ctx.scene.fog;
    if (fog) { this.spriteU.uFogDensity.value = fog.density ?? 0; this.wakeU.uFogDensity.value = fog.density ?? 0; this.wakeU.uFogColor.value.copy(fog.color); }
    this.spriteU.uPx.value = 2 * Math.tan(THREE.MathUtils.degToRad(cam.fov) / 2) / this.ctx.H;
    this.updatePeople(t);
    this.updateBirds(t);
    this.updateGulls(t);
    this.updateTrain(t, S);
    this.updateBoat(t);
    this.root.updateMatrixWorld();
    this.updateTraffic(t);
  }
}