// chars/lizard_c.js — the giant lizard, take C: cool and sleek.
// Our own design (not any film monster): a long-necked monitor-dragon standing upright on thick legs, dark indigo-teal
// cel-shaded scales (procedural cells in the toon shader), one row of swept-back thorns from the nape to the tail tip
// that glow ember-orange at magic hour, small swept-back horns, a long flat monitor head with heavy brows and narrow
// half-lidded gold eyes. The deadpan is the joke: he looks powerful and could not care less.
//
// Built once from signed distance fields (src/lib/sdf.js): the body (torso, neck, legs, arms, 78 m tail) is one
// SkinnedMesh on a 41-bone skeleton (16-bone tail chain); head, lower jaw, eyes, 3D eyelids and claws are rigid
// meshes riding their bones; the thorns are a second SkinnedMesh on the same skeleton.
// Animation is closed-form in (t, S): idle breathing, blinks, head tilts, a drifting tail; the glance at the camera
// (S.glance); the tail flick (S.flick) whose tip is solved to pass through the ape's chest at T.hit; "…anyway."
// (S.talking: three jaw flaps, heavier lids, a tiny shrug); then he turns and lumbers off inland (S.turn).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { T, LAYOUT, state as storyState, clamp, inv, smooth, lerp } from '../story.js';
import { ellipsoid, capsule, roundCone, sphere, smin, smax, meshSDF } from '../lib/sdf.js';
import { toonMaterial, outline, eyeMaterial } from './toon.js';

const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const DEG = Math.PI / 180;
const sstep = (a, b, x) => { const k = clamp((x - a) / (b - a)); return k * k * (3 - 2 * k); };

// ---------------------------------------------------------------------------------------------------------------
// proportions (model space: feet at the origin, +z forward, +y up)
const EYE_R = 1.0;
const EYE = [2.92, 60.68, 11.5];                         // +x eye centre
const EYE_AXIS_P = V3(0.56, 0.1, 0.82).normalize();      // the +x eye looks out and forward
const HEAD_P = [0, 58.4, 8.4];
const JAW_P = [0, 58.2, 8.0];
// the tail centre line at rest (root inside the pelvis, tip on the ground 78 m back)
const TAIL_LINE = [[0, 21, -9.5], [0, 18.2, -19], [0, 13.2, -30.5], [0, 7.6, -42.5], [0, 4.2, -55.5], [0, 2.3, -68.5], [0, 1.45, -80], [0, 1.25, -86.5]];
const TAIL_N = 16;
const tailRadius = (s) => 0.42 + 7.7 * Math.pow(Math.max(0, 1 - s), 1.42);

// polyline helpers
function resample(pts, n) {
  const P = pts.map((p) => V3(...p)), L = [0];
  for (let i = 1; i < P.length; i++) L.push(L[i - 1] + P[i].distanceTo(P[i - 1]));
  const out = [];
  for (let k = 0; k < n; k++) {
    const s = (k / (n - 1)) * L[L.length - 1];
    let i = 1; while (i < L.length - 1 && L[i] < s) i++;
    const u = (s - L[i - 1]) / (L[i] - L[i - 1] || 1);
    out.push(P[i - 1].clone().lerp(P[i], u));
  }
  return { pts: out, length: L[L.length - 1] };
}
function catmull(pts, perSeg = 8) {
  const P = pts.map((p) => (p.isVector3 ? p : V3(...p))), out = [];
  for (let i = 0; i < P.length - 1; i++) {
    const p0 = P[Math.max(0, i - 1)], p1 = P[i], p2 = P[i + 1], p3 = P[Math.min(P.length - 1, i + 2)];
    for (let k = 0; k < perSeg; k++) {
      const t = k / perSeg, t2 = t * t, t3 = t2 * t;
      out.push(V3(0, 0, 0).addScaledVector(p0, -0.5 * t3 + t2 - 0.5 * t).addScaledVector(p1, 1.5 * t3 - 2.5 * t2 + 1).addScaledVector(p2, -1.5 * t3 + 2 * t2 + 0.5 * t).addScaledVector(p3, 0.5 * t3 - 0.5 * t2));
    }
  }
  out.push(P[P.length - 1].clone());
  return out;
}
// cubic Hermite through keys [t, value, slope (per second)]
function herm(K, t) {
  if (t <= K[0][0]) return K[0][1];
  for (let i = 0; i < K.length - 1; i++) {
    const [t0, v0, m0 = 0] = K[i], [t1, v1, m1 = 0] = K[i + 1];
    if (t <= t1) {
      const h = t1 - t0, s = (t - t0) / h, s2 = s * s, s3 = s2 * s;
      return (2 * s3 - 3 * s2 + 1) * v0 + (s3 - 2 * s2 + s) * h * m0 + (-2 * s3 + 3 * s2) * v1 + (s3 - s2) * h * m1;
    }
  }
  return K[K.length - 1][1];
}
// a field that only does work inside its padded box (a lower bound outside)
function bounded(f, lo, hi, pad = 4) {
  const x0 = lo[0] - pad, y0 = lo[1] - pad, z0 = lo[2] - pad, x1 = hi[0] + pad, y1 = hi[1] + pad, z1 = hi[2] + pad;
  return (x, y, z) => {
    const dx = Math.max(x0 - x, 0, x - x1), dy = Math.max(y0 - y, 0, y - y1), dz = Math.max(z0 - z, 0, z - z1);
    if (dx > 0 || dy > 0 || dz > 0) return Math.sqrt(dx * dx + dy * dy + dz * dz) + pad;
    return f(x, y, z);
  };
}
function chain(pts, rad, k = 0, sx = 1) {
  const segs = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1], r = Math.max(rad[i], rad[i + 1]) + Math.max(k, 0.5) + 1;
    segs.push({ f: roundCone(a[0], a[1], a[2], b[0], b[1], b[2], rad[i], rad[i + 1]), z0: Math.min(a[2], b[2]) - r, z1: Math.max(a[2], b[2]) + r });
  }
  return (x, y, z) => {
    let d = 1e3;
    for (const s of segs) { if (z < s.z0 || z > s.z1) continue; const v = s.f(x * sx, y, z); d = k > 0 ? smin(d, v, k) : Math.min(d, v); }
    return d;
  };
}

// ---------------------------------------------------------------------------------------------------------------
// the shapes
function makeBodyField(tailPts) {
  const pelvis = ellipsoid(0, 21.6, -4.6, 8.3, 7.6, 9.0);
  const waist = ellipsoid(0, 28.3, -1.0, 6.6, 6.4, 6.9);
  const ribs = ellipsoid(0, 34.4, 2.3, 8.3, 8.0, 8.9);
  const upper = ellipsoid(0, 39.8, 3.0, 7.5, 5.0, 6.3);
  const keel = ellipsoid(0, 33.0, 7.2, 4.8, 7.6, 4.9);
  const torso = bounded((x, y, z) => {
    let d = smin(pelvis(x, y, z), waist(x, y, z), 4.5);
    d = smin(d, ribs(x, y, z), 4.5); d = smin(d, keel(x, y, z), 3); return smin(d, upper(x, y, z), 3.5);
  }, [-11, 12, -15.5], [11, 46, 13]);
  const neck = bounded(chain([[0, 40.3, 2.4], [0, 46.6, 5.3], [0, 51.6, 7.0], [0, 55.4, 7.8], [0, 58.6, 8.4]], [5.7, 4.25, 3.6, 3.25, 2.9], 1.6), [-7, 33, -5], [7, 62, 12.5]);
  // +x leg
  const thigh = roundCone(7.6, 22, -3.5, 9.8, 12, 3.4, 5.8, 3.8);
  const thighM = ellipsoid(8.4, 18.9, -1.4, 4.8, 6.9, 5.8);
  const calf = ellipsoid(9.7, 9.0, -0.9, 3.4, 4.6, 3.6);
  const shin = roundCone(9.8, 12, 3.4, 9.4, 3.4, -0.6, 3.9, 2.55);
  const foot = ellipsoid(9.5, 1.95, 3.9, 3.6, 1.95, 6.0);
  const heel = ellipsoid(9.4, 2.4, -1.4, 2.6, 2.4, 2.7);
  const toes = [roundCone(8.0, 1.7, 6.6, 6.6, 1.1, 11.0, 1.25, 0.8), roundCone(9.6, 1.7, 7.0, 9.7, 1.1, 12.2, 1.3, 0.82), roundCone(11.1, 1.7, 6.6, 12.5, 1.1, 10.9, 1.2, 0.78)];
  const legP = bounded((x, y, z) => {
    let d = smin(thigh(x, y, z), thighM(x, y, z), 2.5); d = smin(d, calf(x, y, z), 1.8); d = smin(d, shin(x, y, z), 2.0); d = smin(d, foot(x, y, z), 2.0); d = smin(d, heel(x, y, z), 1.5);
    for (const f of toes) d = smin(d, f(x, y, z), 0.8);
    return smax(d, -y + 0.02, 0.3);
  }, [1, 0, -11], [16, 30, 13]);
  // +x arm
  const up = roundCone(8.8, 39.6, 5.0, 12.9, 31.2, 9.6, 3.1, 2.15);
  const bi = ellipsoid(11.0, 35.8, 7.6, 2.4, 4.1, 2.6);
  const fore = roundCone(12.9, 31.2, 9.6, 11.3, 24.9, 14.9, 2.05, 1.45);
  const palm = ellipsoid(11.1, 23.7, 15.9, 1.6, 1.3, 1.9);
  const fingers = [-1.0, -0.33, 0.33, 1.0].map((dx) => roundCone(11.1 + dx * 0.85, 23.3, 16.6, 11.1 + dx * 1.1, 21.2, 18.0 - Math.abs(dx) * 0.35, 0.52, 0.34));
  const armP = bounded((x, y, z) => {
    let d = smin(up(x, y, z), bi(x, y, z), 1.5); d = smin(d, fore(x, y, z), 1.4); d = smin(d, palm(x, y, z), 1.0);
    for (const f of fingers) d = smin(d, f(x, y, z), 0.5);
    return d;
  }, [6, 19, 0], [18, 44, 18]);
  // tail: laterally compressed (monitor tails are taller than wide)
  const tp = tailPts.map((p) => [p.x, p.y, p.z]), tr = tailPts.map((p, i) => tailRadius(i / (tailPts.length - 1)));
  const tail = bounded(chain(tp, tr, 0, 1.16), [-9, -1, -90], [9, 30, -1]);
  const G = { torso, neck, legP, legN: (x, y, z) => legP(-x, y, z), armP, armN: (x, y, z) => armP(-x, y, z), tail };
  const f = (x, y, z) => {
    let d = torso(x, y, z);
    d = smin(d, neck(x, y, z), 3);
    d = smin(d, legP(x, y, z), 3.5); d = smin(d, legP(-x, y, z), 3.5);
    d = smin(d, armP(x, y, z), 1.6); d = smin(d, armP(-x, y, z), 1.6);
    return smin(d, tail(x, y, z), 4);
  };
  return { f, G };
}

function makeHeadField() {
  const cran = ellipsoid(0, 60.1, 9.3, 3.95, 3.05, 4.5);
  const snout = ellipsoid(0, 59.35, 14.6, 2.4, 1.78, 5.6);
  const tip = ellipsoid(0, 59.1, 19.15, 1.45, 1.32, 1.6);
  const ridge = capsule(2.45, 59.45, 10.6, 1.75, 59.25, 16.6, 0.42);
  const nasal = capsule(1.15, 61.15, 12.4, 0.72, 60.35, 18.4, 0.34);
  const cheek = ellipsoid(3.0, 59.1, 8.6, 1.35, 1.85, 2.8);
  const brow = capsule(2.15, 61.95, 9.5, 3.3, 61.62, 12.9, 0.78);
  const hornA = roundCone(2.15, 62.0, 6.9, 3.25, 63.15, 1.2, 0.72, 0.1);
  const hornB = roundCone(3.45, 60.5, 6.2, 4.55, 60.9, 2.4, 0.46, 0.08);
  const stub = roundCone(0, 59.3, 8.4, 0, 57.1, 7.2, 3.0, 3.35);
  const sock = sphere(EYE[0], EYE[1], EYE[2], EYE_R + 0.1);
  const nos = sphere(0.9, 59.95, 19.4, 0.28);
  const f = (x, y, z) => {
    const ax = Math.abs(x);
    let d = smin(cran(x, y, z), snout(x, y, z), 2.2);
    d = smin(d, tip(x, y, z), 1.4);
    d = smin(d, stub(x, y, z), 1.6);
    d = smin(d, cheek(ax, y, z), 1.4);
    d = smin(d, brow(ax, y, z), 0.9);
    d = smin(d, ridge(ax, y, z), 0.7);
    d = smin(d, nasal(ax, y, z), 0.6);
    d = smax(d, y - (62.6 - 0.17 * (z - 8)), 1.0);        // flat skull top sloping down to the snout
    d = smin(d, hornA(ax, y, z), 0.6);
    d = smin(d, hornB(ax, y, z), 0.5);
    d = smax(d, -sock(ax, y, z), 0.22);
    d = smax(d, -nos(ax, y, z), 0.15);
    return d;
  };
  const horn = (x, y, z) => Math.min(hornA(Math.abs(x), y, z), hornB(Math.abs(x), y, z));
  return { f, horn };
}

function makeJawField() {
  const main = roundCone(0, 57.2, 8.8, 0, 57.5, 18.9, 2.3, 1.0);
  const side = capsule(2.2, 57.62, 8.2, 1.18, 57.58, 17.6, 0.78);
  const throat = ellipsoid(0, 56.3, 9.4, 2.3, 1.7, 4.0);
  const chin = ellipsoid(0, 57.55, 19.0, 1.22, 0.8, 1.35);
  return (x, y, z) => {
    const ax = Math.abs(x);
    let d = smin(main(x, y, z), side(ax, y, z), 1.2);
    d = smin(d, throat(x, y, z), 1.6);
    d = smin(d, chin(x, y, z), 0.8);
    return smax(d, y - 58.2, 0.3);
  };
}

// ---------------------------------------------------------------------------------------------------------------
// materials
const C = (hex) => new THREE.Color(hex);
const PAL = {
  dorsal: C(0x1c2452), flank: C(0x175a60), belly: C(0x6a9690), limbIn: C(0x2c6468), band: C(0x10163a),
  mouth: C(0x5a1a2c), lip: C(0x141532), brow: C(0x1b1f4c), horn: C(0x17152a), spikeBase: C(0x1a1834), spikeTip: C(0xff7a2a),
};
function emberize(m, U, key) {
  const prev = m.onBeforeCompile;
  m.onBeforeCompile = (sh, r) => {
    prev(sh, r);
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec2 ember;\nvarying vec2 vEmber;\n')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvEmber = ember;\n');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vEmber;\nuniform vec3 emberColor; uniform float emberI; uniform float emberT; uniform float emberFlare; uniform float emberPos;\n')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
{
  float eg = vEmber.x;
  float wave = 0.78 + 0.22 * sin( vEmber.y * 46.0 - emberT * 2.6 );
  float fl = emberFlare * exp( - pow( ( vEmber.y - emberPos ) * 6.0, 2.0 ) );
  totalEmissiveRadiance += emberColor * eg * ( emberI * wave + fl );
}
`);
  };
  m.customProgramCacheKey = () => 'toonv2-ember-' + key;
}

// ---------------------------------------------------------------------------------------------------------------
export default class LizardC {
  constructor(ctx) {
    this.ctx = ctx;
    const t0 = performance.now();
    this.root = new THREE.Group(); this.root.name = 'lizard_c';
    this.root.position.set(...LAYOUT.lizard);
    ctx.scene.add(this.root);
    this.ember = { emberColor: { value: new THREE.Color(1.0, 0.36, 0.09) }, emberI: { value: 2.4 }, emberT: { value: 0 }, emberFlare: { value: 0 }, emberPos: { value: 0 } };
    const base = { color: 0xffffff, vertexColors: true, steps: 3, scaleDepth: 0.55, scaleLine: 0.45, scaleTint: 0.14, shade: 0x3d5ea8, shadeSat: 0.42,
      ambient: 1.6, fill: 0.3, rim: 0xffb27a, rimStrength: 1.5, rimWidth: 0.68, fillRim: 0x72dcff, fillRimStrength: 0.3, term: 0.5, termColor: 0xff5a2a,
      spec: 0.12, specSize: 0.045, specColor: 0xffe2c4 };
    this.skinMat = toonMaterial({ ...base, scales: 0.48 }); emberize(this.skinMat, this.ember, 'body');
    this.headMat = toonMaterial({ ...base, scales: 0.26, scaleDepth: 0.45, spec: 0.08 }); emberize(this.headMat, this.ember, 'head');
    this.spikeMat = toonMaterial({ ...base, spec: 0.7, specSize: 0.14, term: 0.3, rimStrength: 1.6 }); emberize(this.spikeMat, this.ember, 'spike');
    this.clawMat = toonMaterial({ color: 0x1d1a2a, steps: 3, spec: 0.6, specSize: 0.12, rim: 0xffb27a, rimStrength: 1.0 });
    this.olColor = 0x0a0a1a;
    this.buildSkeleton();
    this.buildBody();
    this.buildHead();
    this.buildSpikes();
    this.buildClaws();
    this.root.traverse((o) => { if (o.isMesh && !o.userData.isOutline) { o.castShadow = !o.userData.noShadow; o.receiveShadow = true; } });
    this.dpsi = 0; this.dphi = 0; this.solved = false; this.target = V3(...LAYOUT.apeChest);
    this.tmp = { v: V3(0, 0, 0), w: V3(0, 0, 0), q: new THREE.Quaternion(), e: new THREE.Euler() };
    this.buildMs = performance.now() - t0;
    console.log(`[lizard_c] built in ${(this.buildMs / 1000).toFixed(1)} s, body ${this.body.geometry.attributes.position.count} verts, thorns ${this.spikeCount}`);
  }

  async init() { this.solve(); }

  // ------------------------------------------------------------------ skeleton
  buildSkeleton() {
    const tail = resample(TAIL_LINE, TAIL_N + 1);
    this.tailPts = tail.pts; this.tailLength = tail.length;
    const defs = [
      ['hips', null, [0, 22, -4]], ['spine', 'hips', [0, 29.5, -1]], ['chest', 'spine', [0, 36.5, 1.5]],
      ['neck0', 'chest', [0, 41.2, 2.6]], ['neck1', 'neck0', [0, 46.6, 5.2]], ['neck2', 'neck1', [0, 51.6, 6.9]], ['neck3', 'neck2', [0, 55.4, 7.7]],
      ['head', 'neck3', HEAD_P], ['jaw', 'head', JAW_P],
      ['lidUP', 'head', EYE], ['lidLP', 'head', EYE], ['lidUN', 'head', [-EYE[0], EYE[1], EYE[2]]], ['lidLN', 'head', [-EYE[0], EYE[1], EYE[2]]],
    ];
    for (const [s, sx] of [['P', 1], ['N', -1]]) {
      defs.push([`shoulder${s}`, 'chest', [8.8 * sx, 39.6, 5.0]], [`elbow${s}`, `shoulder${s}`, [12.9 * sx, 31.2, 9.6]], [`hand${s}`, `elbow${s}`, [11.3 * sx, 24.9, 14.9]]);
      defs.push([`thigh${s}`, 'hips', [7.8 * sx, 22, -3.5]], [`shin${s}`, `thigh${s}`, [9.8 * sx, 12, 3.4]], [`foot${s}`, `shin${s}`, [9.4 * sx, 3.4, -0.6]]);
    }
    for (let i = 0; i < TAIL_N; i++) { const p = this.tailPts[i]; defs.push([`tail${i}`, i === 0 ? 'hips' : `tail${i - 1}`, [p.x, p.y, p.z]]); }
    this.b = {}; this.bones = []; this.restModel = {};
    for (const [name, parent, p] of defs) {
      const bone = new THREE.Bone(); bone.name = name; bone.rotation.order = 'YXZ';
      const pm = V3(...p); this.restModel[name] = pm;
      if (parent) { bone.position.copy(pm).sub(this.restModel[parent]); this.b[parent].add(bone); } else { bone.position.copy(pm); this.root.add(bone); }
      bone.userData.rest = bone.position.clone();
      this.b[name] = bone; this.bones.push(bone);
    }
    this.tipLocal = this.tailPts[TAIL_N].clone().sub(this.tailPts[TAIL_N - 1]);
    // bind pitch of each tail segment (used to straighten the tail for the whip)
    this.tailPitch = [];
    for (let i = 0; i < TAIL_N; i++) { const a = this.tailPts[i], c = this.tailPts[i + 1]; this.tailPitch.push(Math.atan2(c.y - a.y, -(c.z - a.z))); }
    // bone segments + thickness for skin weights
    const seg = (n, to, r) => ({ n, i: this.bones.indexOf(this.b[n]), a: this.restModel[n], c: to.isVector3 ? to : this.restModel[to], r });
    const R = this.restModel;
    this.seg = {
      hips: seg('hips', 'spine', 8.6), spine: seg('spine', 'chest', 7.6), chest: seg('chest', 'neck0', 8.0),
      neck0: seg('neck0', 'neck1', 5.2), neck1: seg('neck1', 'neck2', 4.1), neck2: seg('neck2', 'neck3', 3.5), neck3: seg('neck3', 'head', 3.2),
      head: seg('head', R.head.clone().add(V3(0, 1, 6)), 3.1),
    };
    for (const s of ['P', 'N']) {
      const sx = s === 'P' ? 1 : -1;
      Object.assign(this.seg, {
        [`shoulder${s}`]: seg(`shoulder${s}`, `elbow${s}`, 2.8), [`elbow${s}`]: seg(`elbow${s}`, `hand${s}`, 1.9), [`hand${s}`]: seg(`hand${s}`, V3(11.1 * sx, 21.3, 17.8), 1.4),
        [`thigh${s}`]: seg(`thigh${s}`, `shin${s}`, 5.8), [`shin${s}`]: seg(`shin${s}`, `foot${s}`, 3.4), [`foot${s}`]: seg(`foot${s}`, V3(9.6 * sx, 1.2, 10), 2.6),
      });
    }
    for (let i = 0; i < TAIL_N; i++) this.seg[`tail${i}`] = seg(`tail${i}`, i < TAIL_N - 1 ? `tail${i + 1}` : this.tailPts[TAIL_N], Math.max(0.6, tailRadius(i / TAIL_N) * 0.95));
    const tailNames = Array.from({ length: TAIL_N }, (_, i) => `tail${i}`);
    this.allowed = {
      torso: ['hips', 'spine', 'chest', 'neck0', 'thighP', 'thighN', 'tail0', 'shoulderP', 'shoulderN'],
      neck: ['chest', 'neck0', 'neck1', 'neck2', 'neck3', 'head'],
      legP: ['hips', 'thighP', 'shinP', 'footP'], legN: ['hips', 'thighN', 'shinN', 'footN'],
      armP: ['chest', 'shoulderP', 'elbowP', 'handP'], armN: ['chest', 'shoulderN', 'elbowN', 'handN'],
      tail: ['hips', ...tailNames],
    };
    this.skeleton = new THREE.Skeleton(this.bones);
    this.root.updateMatrixWorld(true);
  }

  weightsAt(x, y, z, group) {
    const list = this.allowed[group];
    const best = [];
    for (const n of list) {
      const s = this.seg[n];
      const ax = s.a.x, ay = s.a.y, az = s.a.z, bx = s.c.x - ax, by = s.c.y - ay, bz = s.c.z - az;
      const h = clamp(((x - ax) * bx + (y - ay) * by + (z - az) * bz) / (bx * bx + by * by + bz * bz));
      const dx = x - ax - bx * h, dy = y - ay - by * h, dz = z - az - bz * h;
      const d = Math.sqrt(dx * dx + dy * dy + dz * dz) / s.r;
      best.push([s.i, 1 / Math.pow(Math.max(d, 0.08), 6)]);
    }
    best.sort((a, b) => b[1] - a[1]);
    const top = best.slice(0, 4); while (top.length < 4) top.push([0, 0]);
    const sum = top.reduce((a, b) => a + b[1], 0) || 1;
    return { idx: top.map((b) => b[0]), w: top.map((b) => b[1] / sum) };
  }

  // ------------------------------------------------------------------ body
  buildBody() {
    const dense = resample(this.tailPts.map((p) => [p.x, p.y, p.z]), 34).pts;
    const { f, G } = makeBodyField(dense);
    this.bodyField = f; this.groups = G;
    const geo = meshSDF(f, { min: [-19, -0.6, -89], max: [19, 62, 19], res: 236 });
    // the dorsal line (nape -> tail tip) with its outward 'back' direction, for colours and thorns
    const dl = catmull([[0, 59.6, 7.2], [0, 56.0, 6.7], [0, 51.6, 5.9], [0, 46.6, 4.0], [0, 41.2, 1.2], [0, 35.5, -1.2], [0, 29.5, -2.8], [0, 24.5, -5.6], ...this.tailPts.slice(1).map((p) => [p.x, p.y, p.z])], 10);
    let acc = 0; this.dorsal = dl.map((p, i) => { if (i > 0) acc += p.distanceTo(dl[i - 1]); const a = dl[Math.max(0, i - 1)], c = dl[Math.min(dl.length - 1, i + 1)]; const Tn = c.clone().sub(a).normalize(); return { p, T: Tn, D: V3(0, -Tn.z, Tn.y).normalize(), s: acc }; });
    this.dorsalLength = acc;
    const P = geo.attributes.position, N = geo.attributes.normal, n = P.count;
    const col = new Float32Array(n * 3), emb = new Float32Array(n * 2), si = new Uint16Array(n * 4), sw = new Float32Array(n * 4);
    const c = new THREE.Color();
    const tailZ0 = this.tailPts[0].z;
    for (let i = 0; i < n; i++) {
      const x = P.getX(i), y = P.getY(i), z = P.getZ(i), nx = N.getX(i), ny = N.getY(i), nz = N.getZ(i);
      // which part
      let g = 'torso', gd = Infinity;
      for (const k in G) { const d = G[k](x, y, z); if (d < gd) { gd = d; g = k; } }
      const w = this.weightsAt(x, y, z, g);
      si.set(w.idx, i * 4); sw.set(w.w, i * 4);
      // colour: dorsal indigo, teal flanks, pale belly; limbs teal with a lighter inner side
      if (g === 'torso' || g === 'neck' || g === 'tail') {
        let bi = 0, bd = Infinity;
        for (let k = 0; k < this.dorsal.length; k += 2) { const q = this.dorsal[k].p; const d = (q.x - x) ** 2 + (q.y - y) ** 2 + (q.z - z) ** 2; if (d < bd) { bd = d; bi = k; } }
        const D = this.dorsal[bi].D, dd = nx * D.x + ny * D.y + nz * D.z;
        c.copy(PAL.flank).lerp(PAL.dorsal, sstep(0.05, 0.75, dd)).lerp(PAL.belly, sstep(-0.25, -0.75, dd));
        if (g === 'tail' || z < tailZ0) {
          const s = clamp((tailZ0 - z) / 76), fr = (s * 9.0 + 0.35) % 1;
          const band = sstep(0.5, 0.58, fr) * (1 - sstep(0.82, 0.9, fr)) * sstep(-0.2, 0.3, dd) * sstep(0.04, 0.12, s);
          c.lerp(PAL.band, band * 0.75);
        }
      } else {
        const sx = g.endsWith('P') ? 1 : -1, outw = nx * sx;
        c.copy(PAL.limbIn).lerp(PAL.flank, sstep(-0.3, 0.3, outw)).lerp(PAL.dorsal, sstep(0.35, 0.9, outw) * 0.7 + sstep(0.5, 0.9, -nz) * 0.3);
        if (ny < -0.5 && y < 3) c.lerp(PAL.belly, 0.5);
      }
      // cheap occlusion from the field
      const occ = clamp(f(x + nx * 2.4, y + ny * 2.4, z + nz * 2.4) / 2.4);
      c.multiplyScalar(0.55 + 0.45 * occ);
      col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    geo.setAttribute('ember', new THREE.BufferAttribute(emb, 2));
    geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4));
    geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4));
    const mesh = new THREE.SkinnedMesh(geo, this.skinMat);
    mesh.frustumCulled = false; mesh.name = 'lizard_c.body';
    this.root.add(mesh);
    this.root.updateMatrixWorld(true);
    mesh.bind(this.skeleton);
    outline(mesh, { px: 2.5, color: this.olColor });
    this.body = mesh;
  }

  // ------------------------------------------------------------------ head, jaw, eyes, lids
  buildHead() {
    const H = makeHeadField();
    this.headField = H.f;
    const hp = V3(...HEAD_P), jp = V3(...JAW_P);
    const geo = meshSDF(H.f, { min: [-5.6, 54.6, 0.4], max: [5.6, 64.4, 21.2], res: 220 });
    const P = geo.attributes.position, N = geo.attributes.normal, n = P.count;
    const col = new Float32Array(n * 3), emb = new Float32Array(n * 2), c = new THREE.Color();
    for (let i = 0; i < n; i++) {
      const x = P.getX(i), y = P.getY(i), z = P.getZ(i), nx = N.getX(i), ny = N.getY(i), nz = N.getZ(i), ax = Math.abs(x);
      const top = ny * 0.85 - nz * 0.25;
      c.copy(PAL.flank).lerp(PAL.dorsal, sstep(0.0, 0.7, top)).lerp(PAL.belly, sstep(-0.35, -0.8, ny) * 0.8);
      // brows darker, a dark lip line, the mouth inside
      const browD = Math.hypot(ax - 2.8, y - 61.8, (z - 11.2) * 0.5);
      c.lerp(PAL.brow, sstep(1.4, 0.6, browD) * 0.6);
      { const my = 58.12 - 0.22 * sstep(11.2, 9.4, z); if (z > 9.0 && ny > -0.5) c.lerp(PAL.lip, sstep(my + 0.3, my + 0.08, y) * 0.9); }
      if (ny < -0.35 && y < 58.35 && z > 9.2 && ax < 2.6) c.copy(PAL.mouth);
      // nostrils
      const nd = Math.hypot(ax - 0.9, y - 59.95, z - 19.4);
      c.lerp(PAL.lip, sstep(0.75, 0.35, nd));
      // horns: dark with ember tips
      const hd = H.horn(x, y, z);
      if (hd < 0.25 && z < 7.2) { const k = sstep(6.6, 1.6, z); c.copy(PAL.horn).lerp(PAL.spikeTip, sstep(0.45, 1.0, k) * 0.9); emb[i * 2] = sstep(0.55, 1.0, k) * 0.9; emb[i * 2 + 1] = 0.0; }
      const occ = clamp(H.f(x + nx * 0.9, y + ny * 0.9, z + nz * 0.9) / 0.9);
      c.multiplyScalar(0.6 + 0.4 * occ);
      col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    geo.setAttribute('ember', new THREE.BufferAttribute(emb, 2));
    geo.translate(-hp.x, -hp.y, -hp.z);
    const head = new THREE.Mesh(geo, this.headMat); head.name = 'lizard_c.head';
    this.b.head.add(head); outline(head, { px: 2.3, color: this.olColor });
    // lower jaw
    const J = makeJawField();
    const jg = meshSDF(J, { min: [-4.2, 53.2, 4.6], max: [4.2, 58.8, 20.8], res: 170 });
    {
      const P2 = jg.attributes.position, N2 = jg.attributes.normal, m = P2.count;
      const col2 = new Float32Array(m * 3);
      for (let i = 0; i < m; i++) {
        const y = P2.getY(i), z = P2.getZ(i), nx = N2.getX(i), ny = N2.getY(i), x = P2.getX(i);
        c.copy(PAL.flank).lerp(PAL.belly, sstep(0.1, -0.7, ny));
        if (y > 57.75 && ny > -0.2) c.lerp(PAL.lip, sstep(57.75, 58.05, y) * 0.8);
        if (ny > 0.55 && y > 57.95) c.copy(PAL.mouth);
        const occ = clamp(J(x + nx * 0.8, y + ny * 0.8, z + N2.getZ(i) * 0.8) / 0.8);
        c.multiplyScalar(0.62 + 0.38 * occ);
        col2[i * 3] = c.r; col2[i * 3 + 1] = c.g; col2[i * 3 + 2] = c.b;
      }
      jg.setAttribute('color', new THREE.BufferAttribute(col2, 3));
      jg.setAttribute('ember', new THREE.BufferAttribute(new Float32Array(m * 2), 2));
    }
    jg.translate(-jp.x, -jp.y, -jp.z);
    const jaw = new THREE.Mesh(jg, this.headMat); jaw.name = 'lizard_c.jaw';
    this.b.jaw.add(jaw); outline(jaw, { px: 2.3, color: this.olColor });
    // teeth: a few small fangs along the upper lip that show over the lower jaw
    const tg = [];
    for (const sx of [1, -1]) for (const [z, h] of [[16.6, 0.55], [14.2, 0.45], [12.0, 0.38]]) {
      const g = new THREE.ConeGeometry(0.17, h, 6); g.rotateX(Math.PI); g.translate(sx * (z > 15 ? 1.3 : z > 13 ? 1.58 : 1.9), 57.92 - h * 0.35, z); tg.push(g);
    }
    const teeth = new THREE.Mesh(mergeGeometries(tg).translate(-hp.x, -hp.y, -hp.z), toonMaterial({ color: 0xf3ead8, steps: 2, rimStrength: 0.4 }));
    teeth.userData.noShadow = true; this.b.head.add(teeth);
    // eyes + 3D lids (eyelid bones rotate about the eye's own sideways axis)
    this.eyes = []; this.lidQ = {};
    const lidGeo = (upper) => {
      const g = meshSDF((x, y, z) => { const r = Math.sqrt(x * x + y * y + z * z); return smax(Math.max(r - (EYE_R + 0.22), EYE_R + 0.035 - r), upper ? -y : y, 0.1); },
        { min: [-1.5, upper ? -0.35 : -1.5, -1.5], max: [1.5, upper ? 1.5 : 0.35, 1.5], res: 70 });
      const Pp = g.attributes.position, Nn = g.attributes.normal, k = Pp.count, cc = new Float32Array(k * 3);
      for (let i = 0; i < k; i++) {
        const ay = Math.abs(Pp.getY(i)), lash = sstep(0.18, 0.04, ay) * (Math.abs(Nn.getY(i)) > 0.5 ? 1 : 0.6);
        c.copy(PAL.flank).lerp(PAL.dorsal, upper ? 0.45 : 0.1).lerp(PAL.lip, lash);
        cc[i * 3] = c.r; cc[i * 3 + 1] = c.g; cc[i * 3 + 2] = c.b;
      }
      g.setAttribute('color', new THREE.BufferAttribute(cc, 3));
      g.setAttribute('ember', new THREE.BufferAttribute(new Float32Array(k * 2), 2));
      return g;
    };
    const gU = lidGeo(true), gL = lidGeo(false);
    for (const [s, sx] of [['P', 1], ['N', -1]]) {
      const ax = V3(EYE_AXIS_P.x * sx, EYE_AXIS_P.y, EYE_AXIS_P.z).normalize();
      const r = V3(0, 1, 0).cross(ax).normalize(), u = ax.clone().cross(r).normalize();
      const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(r, u, ax));
      this.lidQ[s] = q;
      const mat = eyeMaterial({ iris: 0xf2a72e, pupil: 0x16080c, sclera: 0xf6dc8c, irisSize: 0.7, pupilSize: 0.26, slit: 0.55, ring: 0.55, catchlight: 0.9,
        axis: [ax.x, ax.y, ax.z], lidColor: 0x1f5b70, rimStrength: 0.35 });
      const eye = new THREE.Mesh(new THREE.SphereGeometry(EYE_R, 40, 28), mat); eye.name = `lizard_c.eye${s}`;
      eye.position.set(EYE[0] * sx, EYE[1], EYE[2]).sub(hp);
      eye.userData.noShadow = true;
      this.b.head.add(eye);
      this.eyes.push({ s, mesh: eye, mat, axis: ax, r, u });
      for (const [kind, g] of [['U', gU], ['L', gL]]) {
        const lid = new THREE.Mesh(g, this.headMat); lid.name = `lizard_c.lid${kind}${s}`;
        this.b[`lid${kind}${s}`].add(lid); outline(lid, { px: 1.7, color: this.olColor });
      }
    }
  }

  // ------------------------------------------------------------------ the ember thorns
  buildSpikes() {
    const prof = [[0, 1.1], [0.05, 2.0], [0.11, 3.4], [0.17, 4.7], [0.25, 5.5], [0.33, 5.0], [0.4, 4.5], [0.55, 3.1], [0.75, 1.7], [0.9, 0.95], [1, 0.45]];
    const hAt = (u) => { for (let i = 0; i < prof.length - 1; i++) if (u <= prof[i + 1][0]) return lerp(prof[i][1], prof[i + 1][1], (u - prof[i][0]) / (prof[i + 1][0] - prof[i][0])); return 0.45; };
    const L = this.dorsalLength, f = (x, y, z) => Math.min(this.bodyField(x, y, z), this.headField(x, y, z));
    const at = (s) => { let i = 1; while (i < this.dorsal.length - 1 && this.dorsal[i].s < s) i++; const a = this.dorsal[i - 1], b = this.dorsal[i]; const k = (s - a.s) / (b.s - a.s || 1); return { p: a.p.clone().lerp(b.p, k), T: a.T.clone().lerp(b.T, k).normalize(), D: a.D.clone().lerp(b.D, k).normalize() }; };
    const pos = [], col = [], emb = [], idx = [], si = [], sw = [];
    const RING = 10, K = 9, c = new THREE.Color();
    let s = 1.2, n = 0;
    while (s < L - 1.2) {
      const u = s / L, h = hAt(u) * (1 + 0.07 * Math.sin(n * 2.3));
      const { p, T: Tn, D } = at(s);
      // march out from the centre line to the skin
      const q = p.clone(); for (let k = 0; k < 160 && f(q.x, q.y, q.z) < 0; k++) q.addScaledVector(D, 0.1);
      const X = V3(1, 0, 0);
      const bl = 0.62 * h + 0.5, bw = 0.2 * bl;
      const grp = u < 0.04 ? 'neck' : (this.groups.neck(q.x, q.y, q.z) < this.groups.torso(q.x, q.y, q.z) && u < 0.2) ? 'neck' : (q.z < this.tailPts[0].z ? 'tail' : 'torso');
      const w = this.weightsAt(q.x, q.y, q.z, grp);
      const start = pos.length / 3;
      for (let k = 0; k < K; k++) {
        const v = k / (K - 1);
        const cen = q.clone().addScaledVector(D, -0.7 + (h + 0.7) * v).addScaledVector(Tn, h * 0.55 * Math.pow(v, 1.6));
        const taper = Math.pow(1 - v, 0.95);
        for (let j = 0; j < RING; j++) {
          const a = (j / RING) * Math.PI * 2;
          const ca = Math.cos(a), sa = Math.sin(a);
          // a blade: long along the line, thin sideways, the leading edge sharper than the trailing one
          const along = ca * bl * 0.5 * taper * (ca < 0 ? 0.85 : 1.0), side = sa * bw * taper * (0.75 + 0.25 * ca);
          const P0 = cen.clone().addScaledVector(Tn, along).addScaledVector(X, side);
          pos.push(P0.x, P0.y, P0.z);
          c.copy(PAL.spikeBase).lerp(PAL.spikeTip, sstep(0.3, 0.95, v));
          col.push(c.r, c.g, c.b); emb.push(sstep(0.4, 1.0, v) * (0.75 + 0.25 * v), u);
          si.push(...w.idx); sw.push(...w.w);
        }
      }
      const tip = q.clone().addScaledVector(D, h).addScaledVector(Tn, h * 0.55);
      pos.push(tip.x, tip.y, tip.z); c.copy(PAL.spikeTip); col.push(c.r, c.g, c.b); emb.push(1, u); si.push(...w.idx); sw.push(...w.w);
      for (let k = 0; k < K - 1; k++) for (let j = 0; j < RING; j++) {
        const a0 = start + k * RING + j, a1 = start + k * RING + ((j + 1) % RING), b0 = a0 + RING, b1 = a1 + RING;
        idx.push(a0, b0, a1, a1, b0, b1);
      }
      const tipI = start + K * RING, last = start + (K - 1) * RING;
      for (let j = 0; j < RING; j++) idx.push(last + j, tipI, last + ((j + 1) % RING));
      s += Math.max(1.0, 0.95 * bl);
      n++;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setAttribute('ember', new THREE.Float32BufferAttribute(emb, 2));
    g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4));
    g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4));
    g.setIndex(idx);
    g.computeVertexNormals();
    // make the triangles face outward (rings were wound either way depending on the frame)
    {
      const pp = g.attributes.position.array, ix = g.index.array;
      let flip = 0, tot = 0;
      for (let t = 0; t < ix.length; t += 3) {
        const A = ix[t] * 3, B = ix[t + 1] * 3, Cc = ix[t + 2] * 3;
        const ux = pp[B] - pp[A], uy = pp[B + 1] - pp[A + 1], uz = pp[B + 2] - pp[A + 2], wx = pp[Cc] - pp[A], wy = pp[Cc + 1] - pp[A + 1], wz = pp[Cc + 2] - pp[A + 2];
        const fx = uy * wz - uz * wy, fy = uz * wx - ux * wz, fz = ux * wy - uy * wx;
        // centroid-out test: the face normal should point away from the ring centre axis
        const cx = (pp[A] + pp[B] + pp[Cc]) / 3, cy = (pp[A + 1] + pp[B + 1] + pp[Cc + 1]) / 3, cz = (pp[A + 2] + pp[B + 2] + pp[Cc + 2]) / 3;
        const si0 = Math.floor(ix[t] / (K * RING + 1)) * (K * RING + 1), tipP = (si0 + K * RING) * 3;
        const ox = cx - pp[si0 * 3] * 0 - (pp[tipP] + pp[si0 * 3]) / 2, oy = cy - (pp[tipP + 1] + pp[si0 * 3 + 1]) / 2, oz = cz - (pp[tipP + 2] + pp[si0 * 3 + 2]) / 2;
        if (fx * ox + fy * oy + fz * oz < 0) flip++; tot++;
      }
      if (flip > tot / 2) { for (let t = 0; t < ix.length; t += 3) { const tt = ix[t + 1]; ix[t + 1] = ix[t + 2]; ix[t + 2] = tt; } g.computeVertexNormals(); }
    }
    const mesh = new THREE.SkinnedMesh(g, this.spikeMat); mesh.name = 'lizard_c.thorns'; mesh.frustumCulled = false;
    this.root.add(mesh); this.root.updateMatrixWorld(true); mesh.bind(this.skeleton, this.body.bindMatrix);
    outline(mesh, { px: 1.9, color: this.olColor });
    this.spikes = mesh; this.spikeCount = n;
  }

  // ------------------------------------------------------------------ claws
  buildClaws() {
    const cone = (base, dir, len, r) => {
      const g = new THREE.ConeGeometry(r, len, 8, 3);
      const P = g.attributes.position;
      for (let i = 0; i < P.count; i++) { const y = P.getY(i), k = (y / len + 0.5); P.setZ(i, P.getZ(i) - 0.28 * len * k * k); }   // curl down
      g.computeVertexNormals();
      g.translate(0, len / 2, 0);
      g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V3(0, 1, 0), dir.clone().normalize()));
      g.translate(base.x, base.y, base.z);
      return g;
    };
    for (const [s, sx] of [['P', 1], ['N', -1]]) {
      const foot = [], hand = [];
      for (const [bx, bz, tx] of [[6.6, 11.0, -0.25], [9.7, 12.2, 0.0], [12.5, 10.9, 0.3]]) foot.push(cone(V3(bx * sx, 1.1, bz - 0.4), V3(tx * sx, -0.35, 1), 2.2, 0.6));
      for (const dx of [-1.0, -0.33, 0.33, 1.0]) hand.push(cone(V3((11.1 + dx * 1.1) * sx, 21.2, 17.9 - Math.abs(dx) * 0.35), V3(0.05 * sx, -1, 0.55), 0.95, 0.3));
      const fp = this.restModel[`foot${s}`], hp = this.restModel[`hand${s}`];
      const fm = new THREE.Mesh(mergeGeometries(foot).translate(-fp.x, -fp.y, -fp.z), this.clawMat);
      const hm = new THREE.Mesh(mergeGeometries(hand).translate(-hp.x, -hp.y, -hp.z), this.clawMat);
      this.b[`foot${s}`].add(fm); this.b[`hand${s}`].add(hm);
      outline(fm, { px: 1.6, color: this.olColor }); outline(hm, { px: 1.6, color: this.olColor });
    }
  }

  // ------------------------------------------------------------------ the flick: solve the tail so its tip goes through the ape
  solve() {
    if (this.solved) return;
    this.solved = true;
    let target = V3(...LAYOUT.apeChest);
    try {
      const ape = this.ctx.film?.mods?.ape;
      if (ape?.joint) {
        const S = storyState(T.hit - 0.01); ape.update?.(T.hit - 0.01, S);
        const c = ape.joint('chest', V3(0, 0, 0));
        if (Number.isFinite(c.x) && c.distanceTo(target) < 14) target = c.clone().lerp(target, 0.35);
      }
    } catch (e) { /* keep the layout point */ }
    this.target = target;
    const tc = T.hit, Sc = storyState(tc);
    const apeAxis = [V3(target.x, 8, target.z), V3(target.x, 56, target.z)];
    const base = V3(0, 0, 0), tip = V3(0, 0, 0);
    let dpsi = 0, dphi = 0;
    for (let it = 0; it < 8; it++) {
      this.applyPose(tc, Sc, dpsi, dphi);
      this.root.updateMatrixWorld(true);
      this.b.tail0.getWorldPosition(base); this.tailTip(tip);
      const a = tip.clone().sub(base), b = target.clone().sub(base);
      const ya = Math.atan2(-a.x, -a.z), yb = Math.atan2(-b.x, -b.z);
      const pa = Math.atan2(a.y, Math.hypot(a.x, a.z)), pb = Math.atan2(b.y, Math.hypot(b.x, b.z));
      let dy = yb - ya; while (dy > Math.PI) dy -= 2 * Math.PI; while (dy < -Math.PI) dy += 2 * Math.PI;
      dpsi += dy; dphi += pb - pa;
    }
    this.dpsi = dpsi; this.dphi = dphi;
    this.applyPose(tc, Sc, dpsi, dphi); this.root.updateMatrixWorld(true); this.tailTip(tip);
    this.b.tail0.getWorldPosition(base);
    this.contactMiss = tip.distanceTo(target);
    // how close the tip comes to the ape's body (a 13 m capsule) before the hit: must stay clear
    let clear = Infinity;
    const seg = new THREE.Line3(apeAxis[0], apeAxis[1]), cp = V3(0, 0, 0);
    for (let tt = 12.2; tt < tc - 0.035; tt += 0.005) {
      this.applyPose(tt, storyState(tt), dpsi, dphi); this.root.updateMatrixWorld(true); this.tailTip(tip);
      seg.closestPointToPoint(tip, true, cp); clear = Math.min(clear, tip.distanceTo(cp) - 13);
    }
    this.preHitClear = clear;
    this.applyPose(tc, Sc, dpsi, dphi); this.root.updateMatrixWorld(true); this.tailTip(tip);
    this.contactReach = tip.distanceTo(base) - target.distanceTo(base);
    console.log(`[lizard_c] flick solved: dpsi ${(dpsi / DEG).toFixed(1)}° dphi ${(dphi / DEG).toFixed(1)}°, tip ${tip.toArray().map((v) => v.toFixed(1))}, target ${target.toArray().map((v) => v.toFixed(1))}, reach past target ${this.contactReach.toFixed(1)} m`);
  }

  tailTip(target = V3(0, 0, 0)) { return target.copy(this.tipLocal).applyMatrix4(this.b[`tail${TAIL_N - 1}`].matrixWorld); }

  // ------------------------------------------------------------------ the pose: a pure function of t (and S)
  applyPose(t, S, dpsi = this.dpsi, dphi = this.dphi) {
    const b = this.b;
    for (const bone of this.bones) { bone.position.copy(bone.userData.rest); bone.rotation.set(0, 0, 0, 'YXZ'); }
    // ---- root: the turn and the walk inland
    const heading = 1.3 * smooth(18.4, 19.35, t);
    const wx = Math.max(0, t - 18.8), tau = 0.9, vel = 6.2;
    const dist = wx > 0 ? vel * (wx - tau * (1 - Math.exp(-wx / tau))) : 0;
    this.root.position.set(LAYOUT.lizard[0] + Math.sin(1.3) * dist, 0, LAYOUT.lizard[2] + Math.cos(1.3) * dist);
    this.root.rotation.set(0, heading, 0);
    const walk = smooth(18.75, 19.5, t), ph = (dist / 15.5) * Math.PI * 2;
    // ---- breathing and the bored idle
    const br = Math.sin((t * 2 * Math.PI) / 4.4 + 0.6);
    b.hips.position.y += 0.16 * br - walk * 0.75 * (0.5 - 0.5 * Math.cos(2 * ph));
    b.spine.rotation.x = 0.012 * br + 0.02;
    b.chest.rotation.x = -0.02 * br;
    b.neck0.rotation.x = 0.012 * br;
    // ---- the flick: hips twist, tail whips (see solve())
    const hipYaw = herm([[12.24, 0, 0], [12.46, 0.24, 0], [12.62, -0.1, -2.4], [12.84, -0.17, 0], [13.6, 0, 0]], t);
    b.hips.rotation.y = hipYaw;
    b.hips.rotation.z = 0.05 * Math.sin(ph) * walk + 0.03 * herm([[12.3, 0, 0], [12.5, 1, 0], [12.7, -1, 0], [13.2, 0, 0]], t);
    b.chest.rotation.y = -0.65 * hipYaw;
    b.neck0.rotation.y = -0.22 * hipYaw;
    b.chest.rotation.z = -0.035 * Math.sin(ph) * walk;
    for (const s of ['P', 'N']) b[`thigh${s}`].rotation.y = -hipYaw;
    // ---- tail
    const tauB = 0.0065;
    const Psi = (u) => herm([[12.3, 0, 0], [12.47, 1.92, 0], [12.6, 1.1, -10.5], [12.76, -0.45, 0], [13.15, 0.1, 0], [13.6, 0, 0]], u);
    const Phi = (u) => herm([[12.2, 0, 0], [12.36, 0.95, 2.2], [12.47, 1.02, 0], [12.6, 0.42, -5.0], [12.86, 0.22, -0.7], [13.25, 0, 0], [13.42, 0.035, 0], [13.6, 0, 0]], u);
    const wSolve = smooth(12.3, 12.52, t) * (1 - smooth(12.7, 12.98, t));
    const straight = smooth(12.2, 12.4, t) * (1 - smooth(12.78, 13.2, t));
    const tapT = inv(9.4, 12.0, t);
    let prevYaw = hipYaw;
    for (let i = 0; i < TAIL_N; i++) {
      const k = i / (TAIL_N - 1);
      const g = 0.42 + 0.58 * sstep(0, 0.4, k);
      let yaw = Psi(t - tauB * i) * g;
      yaw += (0.03 + 0.06 * k) * Math.sin(0.55 * t - 0.5 * i) + 0.25 * sstep(0.35, 1, k) * (1 - straight);
      yaw += 0.09 * walk * Math.sin(ph + Math.PI - 0.45 * i);
      let pitch = Phi(t - tauB * i) * (i === 0 ? 1 : 0.25 * (1 - k));
      // bored tip tapping during the power-up
      if (tapT > 0 && tapT < 1) pitch += 0.09 * sstep(0.7, 1, k) * Math.pow(Math.max(0, Math.sin(t * 2 * Math.PI / 1.3)), 6) * (1 - straight);
      const bone = b[`tail${i}`];
      bone.rotation.y = yaw - (i === 0 ? hipYaw : prevYaw);
      bone.rotation.x = pitch + (i > 0 ? straight * (this.tailPitch[i - 1] - this.tailPitch[i]) : 0);
      if (i === 0) { bone.rotation.y += dpsi * wSolve; bone.rotation.x += dphi * wSolve; }
      prevYaw = yaw;
    }
    // ---- legs: planted, a weight shift on the flick, the walk later
    const crouch = 0.04 * herm([[12.3, 0, 0], [12.5, 1, 0], [12.9, 0, 0]], t);
    for (const [s, sg] of [['P', 1], ['N', -1]]) {
      const sw = Math.sin(ph) * sg, cw = Math.cos(ph) * sg;
      b[`thigh${s}`].rotation.x = -0.3 * sw * walk - crouch;
      b[`shin${s}`].rotation.x = (0.55 * Math.max(0, cw)) * walk + crouch * 1.6;
      b[`foot${s}`].rotation.x = -(b[`thigh${s}`].rotation.x + b[`shin${s}`].rotation.x) * 0.8;
    }
    // ---- arms: hanging, bored; a tiny shrug on "…anyway."
    const shrug = Math.sin(Math.PI * clamp(inv(17.3, 17.95, t))) * (t > 17.3 && t < 17.95 ? 1 : 0);
    for (const [s, sg] of [['P', 1], ['N', -1]]) {
      b[`shoulder${s}`].position.y += 0.9 * shrug;
      b[`shoulder${s}`].rotation.x = 0.03 * Math.sin(0.4 * t + sg) + 0.12 * Math.sin(ph) * sg * walk;
      b[`shoulder${s}`].rotation.z = -0.04 * shrug * sg;
      b[`elbow${s}`].rotation.x = -0.12 - 0.32 * shrug;
      b[`elbow${s}`].rotation.z = 0.28 * shrug * sg;
      b[`hand${s}`].rotation.x = -0.1 - 0.2 * shrug;
    }
    b.chest.position.y += 0.35 * shrug;
    // ---- neck & head: bored idle tilts; looks follow later (glance)
    b.neck2.rotation.x = 0.02 * Math.sin(0.4 * t);
    b.head.rotation.x = 0.07 + 0.015 * Math.sin(0.5 * t + 1);
    b.head.rotation.z = 0.045 * Math.sin(0.31 * t + 1.0) + 0.025 * Math.sin(0.83 * t) + 0.05 * shrug;
    b.head.rotation.y = 0.035 * Math.sin(0.23 * t);
    // "…anyway.": the head sits three-quarters away, a side-eye at the lens (set before shot F so its framing sees it)
    const side = smooth(15.9, 16.3, t) * (1 - smooth(18.3, 18.75, t));
    b.neck2.rotation.y -= 0.12 * side; b.neck3.rotation.y -= 0.1 * side; b.head.rotation.y -= 0.24 * side;
    b.head.rotation.z += 0.06 * side; b.head.rotation.x += 0.04 * side;
    const lead = smooth(18.3, 18.8, t) * (1 - smooth(19.6, 20.4, t));
    b.neck1.rotation.y += 0.15 * lead; b.neck2.rotation.y += 0.2 * lead; b.head.rotation.y += 0.25 * lead;
    // ---- jaw: three small flaps for "…anyway."
    let jaw = 0;
    if (S.talking) { const u = S.anyway, fl = Math.min(2, Math.floor(u * 3)); jaw = [0.07, 0.095, 0.06][fl] * Math.pow(Math.sin(Math.PI * 3 * u), 2); }
    b.jaw.rotation.x = jaw;
  }

  // glance / look at the camera: neck + head turn part way, the eyes do the rest
  look(t, S) {
    const b = this.b, cam = this.ctx.camera;
    const wGlance = S.glance ?? 0;
    const wF = smooth(16.45, 16.85, t) * (1 - smooth(18.25, 18.6, t));
    const wHead = wGlance * 0.4, wPitch = Math.max(wGlance * 0.8, wF * 0.25);
    this.root.updateMatrixWorld(true);
    const camLocal = this.root.worldToLocal(cam.position.clone());
    const d = camLocal.sub(V3(0, 59.8, 12.5));
    const yaw = clamp(Math.atan2(d.x, d.z), -1.1, 1.1), pit = clamp(-Math.atan2(d.y, Math.hypot(d.x, d.z)), -0.5, 0.9);
    if (wHead > 0 || wPitch > 0) {
      b.neck1.rotation.y += 0.18 * yaw * wHead; b.neck2.rotation.y += 0.27 * yaw * wHead; b.neck3.rotation.y += 0.25 * yaw * wHead; b.head.rotation.y += 0.3 * yaw * wHead;
      b.neck2.rotation.x += 0.2 * pit * wPitch; b.neck3.rotation.x += 0.35 * pit * wPitch; b.head.rotation.x += 0.45 * pit * wPitch;
    }
    this.root.updateMatrixWorld(true);
    // eyes: a bored stare ahead and down; the camera when glancing or delivering the line
    const wEye = Math.max(wGlance, wF) * (1 - smooth(18.3, 18.6, t));
    const idle = this.root.localToWorld(V3(6 * Math.sin(0.17 * t), 44, 95));
    const camW = cam.position;
    const blinkT = [0.7, 3.9, 7.6, 10.25, 11.55, 14.3, 16.25, 18.0, 20.0];
    let blink = 0; for (const bt of blinkT) { const x = (t - bt) / 0.2; if (x > 0 && x < 1) blink = Math.max(blink, Math.sin(Math.PI * x)); }
    // a quick double-take blink as the head lands on the lens
    { const x = (t - 12.16) / 0.14; if (x > 0 && x < 1) blink = Math.max(blink, 0.85 * Math.sin(Math.PI * x)); }
    const lid = clamp(0.54 - 0.05 * wGlance + 0.1 * (S.talking ? 1 : 0) * Math.sin(Math.PI * S.anyway) + 0.06 * wF, 0, 1);
    const L = Math.max(lid, blink);
    const epsU = lerp(52, -44, L) * DEG, epsB = lerp(-56, -12, 0.58 + 0.25 * blink) * DEG;
    const qx = new THREE.Quaternion(), X = V3(1, 0, 0);
    for (const e of this.eyes) {
      const tgt = idle.clone().lerp(camW, wEye);
      const dl = e.mesh.worldToLocal(tgt.clone()).normalize();
      const lon = clamp(Math.atan2(dl.dot(e.r), dl.dot(e.axis)), -0.75, 0.75), lat = clamp(Math.asin(clamp(dl.dot(e.u), -1, 1)), -0.45, 0.4);
      e.mat.userData.uniforms.look.value.set(lon, lat);
      for (const [kind, eps] of [['U', epsU], ['L', epsB]]) {
        const bone = this.b[`lid${kind}${e.s}`];
        qx.setFromAxisAngle(X, -eps);
        bone.quaternion.copy(this.lidQ[e.s]).multiply(qx);
      }
    }
  }

  update(t, S) {
    if (!this.solved) this.solve();
    this.applyPose(t, S);
    this.look(t, S);
    // the thorns: a slow ember shimmer, a pulse that runs down the spine into the tail right before the hit
    const U = this.ember;
    U.emberT.value = t;
    U.emberI.value = 2.3 + 0.3 * Math.sin(t * 0.9) - 0.6 * (S.talking ? 1 : 0);
    const pu = inv(12.2, 12.62, t);
    U.emberPos.value = 0.05 + 1.05 * pu * pu;
    U.emberFlare.value = 9 * Math.sin(Math.PI * clamp(inv(12.18, 12.72, t)));
    this.root.updateMatrixWorld(true);
  }

  joint(name, target = V3(0, 0, 0)) {
    this.root.updateMatrixWorld(true);
    const b = this.b, at = (bone, p) => target.set(p[0], p[1], p[2]).sub(this.restModel[bone]).applyMatrix4(b[bone].matrixWorld);
    switch (name) {
      case 'head': return at('head', [0, 60.2, 11.5]);
      case 'mouth': return at('head', [0, 58.0, 16.0]);
      case 'eyeL': return at('head', [-EYE[0], EYE[1], EYE[2]]);
      case 'eyeR': return at('head', [EYE[0], EYE[1], EYE[2]]);
      case 'chest': return at('chest', [0, 36.5, 9.5]);
      case 'back': return at('chest', [0, 36, -8]);
      case 'tailTip': return this.tailTip(target);
      case 'tailMid': return target.setFromMatrixPosition(b[`tail${TAIL_N / 2}`].matrixWorld);
      case 'footL': return at('footN', [-9.7, 1.0, 3]);
      case 'footR': return at('footP', [9.7, 1.0, 3]);
      case 'handL': return at('handN', [-12.6, 22, 15]);
      case 'handR': return at('handP', [12.6, 22, 15]);
      case 'shoulderL': return at('shoulderN', [-9.8, 39.5, 4.5]);
      case 'shoulderR': return at('shoulderP', [9.8, 39.5, 4.5]);
      default: return at('chest', [0, 36.5, 9.5]);
    }
  }

  bounds() {
    this.root.updateMatrixWorld(true);
    const c = V3(0, 34, 0).sub(this.restModel.spine).applyMatrix4(this.b.spine.matrixWorld);
    return { center: c, radius: 36, height: 64 };
  }
}