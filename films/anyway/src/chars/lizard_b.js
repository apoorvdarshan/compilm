// lizard_b — the giant lizard, take B: a goofy, slouched theropod. Pastel teal skin, a cream plated belly, coral
// rounded back spikes, a big lantern jaw with two little underbite fangs, a small rounded three-lobed crest, tiny
// arms, short thick legs, a long heavy banded tail. The joke is the face: heavy, flat, half-lowered lids over
// small pupils and a flat mouth line. Our own design (no dorsal plates, no breath weapon, no famous head shape).
//
// Rig: one SkinnedMesh (body + tail; pelvis, spine1-2, chest, neck1-2, head, jaw, 4 eyelids, 2 eyes,
// 3 per arm, 4 per leg, an 18-bone tail chain) plus rigid parts parented to bones (head, jaw, eyes, lids, crest,
// fangs) and skinned spikes/claws. Every pose is a closed-form function of t and S.
// The tail flick is solved once at build time (3 parameters, Newton) so the tip passes through the ape's chest
// at exactly T.hit, wherever the ape's chest really is.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { meshSDF, sphere, ellipsoid, capsule, roundCone, roundBox, smin, smax } from '../lib/sdf.js';
import { toonMaterial, outline, eyeMaterial } from './toon.js';
import { T, LAYOUT, keys, smooth, clamp, lerp, state } from '../story.js';

// ---------------------------------------------------------------------------------------------- palette (sRGB)
const C = {
  skin: 0x80d9b8, dark: 0x45a291, cream: 0xf8e9c9, coral: 0xff7a58, peach: 0xffb08a, ivory: 0xfbf1dd,
  mouth: 0x4a1826, tongue: 0xe0717e, lid: 0x74cdb0, ink: 0x14272c,
  iris: 0xe6b03a, pupil: 0x15111a, sclera: 0xfdf8ec,
};

// ---------------------------------------------------------------------------------------------- body plan (bind = rest)
const EYE_R = 2.05;
const EYE = [3.75, 58.4, 17.6];                  // +x = his left eye
const EYE_YAW = 0.3, EYE_PITCH = -0.05;
const BONES = {
  pelvis: [0, 20.5, -1], spine1: [0, 27.5, 1.5], spine2: [0, 35, 3.5], chest: [0, 41.5, 5.5],
  neck1: [0, 46, 7], neck2: [0, 50.5, 9.5], head: [0, 53.2, 11], jaw: [0, 55.0, 9.0],
  thigh: [8.8, 20, -0.5], shin: [10.2, 10.5, 4.2], foot: [10.5, 3.6, 2.2], toe: [10.8, 1.3, 10.5],
  upperArm: [7.0, 40.5, 10.5], foreArm: [9.2, 35.6, 14.6], hand: [8.4, 32.5, 19.0],
};
const TAIL_BASE = [0, 20.5, -5];
const TAIL_N = 17, TAIL_LEN = 78, TAIL_Q = 0.94;
const TAIL_SEG = [], TAIL_S0 = [];
{ const L0 = TAIL_LEN * (1 - TAIL_Q) / (1 - Math.pow(TAIL_Q, TAIL_N)); let s = 0; for (let i = 0; i < TAIL_N; i++) { TAIL_S0.push(s); TAIL_SEG.push(L0 * Math.pow(TAIL_Q, i)); s += TAIL_SEG[i]; } TAIL_S0.push(s); }
const tailR = (s) => (s <= TAIL_LEN ? 0.7 + 8.1 * Math.pow(Math.max(0, 1 - Math.max(0, s) / TAIL_LEN), 1.25) : 0.7 * Math.sqrt(Math.max(0, 1 - ((s - TAIL_LEN) / 0.7) ** 2)));
// rest droop: absolute pitch of each tail segment (the heavy tail lies along the ground, the tip curls up)
const REST_PITCH = [-0.32, -0.6, -0.64, -0.5, -0.3, -0.15, -0.09, -0.07, -0.06, -0.05, -0.03, 0.0, 0.05, 0.1, 0.17, 0.25, 0.34];
const REST_YAW = (i) => 0.11 * Math.sin(i * 0.33 + 0.5);

const sstep = (a, b, x) => { const k = clamp((x - a) / (b - a)); return k * k * (3 - 2 * k); };
const bump = (t, a, b) => (t <= a || t >= b ? 0 : Math.pow(Math.sin(Math.PI * (t - a) / (b - a)), 1.2));
const segDist = (p, a, b) => {
  const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2];
  const px = p[0] - a[0], py = p[1] - a[1], pz = p[2] - a[2];
  const h = clamp((px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz));
  return Math.hypot(px - bx * h, py - by * h, pz - bz * h);
};
const plin = (pts, x) => { if (x <= pts[0][0]) return pts[0][1]; for (let i = 0; i < pts.length - 1; i++) { const [x0, y0] = pts[i], [x1, y1] = pts[i + 1]; if (x <= x1) return y0 + (y1 - y0) * (x - x0) / (x1 - x0); } return pts[pts.length - 1][1]; };

// ---------------------------------------------------------------------------------------------- shapes (SDF)
function bodySDF() {
  const torso = [
    ellipsoid(0, 21, -1.5, 12.5, 9.5, 11),            // pelvis
    ellipsoid(0, 27, 5.5, 13.5, 13, 12.2),            // the belly
    ellipsoid(0, 21.5, 7.8, 11.5, 8, 10),             // lower belly, sagging forward
    ellipsoid(0, 38.5, 6, 11, 9.5, 9.5),              // chest
    ellipsoid(0, 43, 5.5, 8.6, 6.5, 7.6),             // shoulders
    roundCone(0, 43.5, 6.5, 0, 50, 9.5, 7.4, 6.0),    // neck
    roundCone(0, 50, 9.5, 0, 55.2, 11.8, 6.0, 5.2),   // neck into the head
    roundCone(0, 21, -6, 0, 18.4, -12.5, 9.6, 8.0),   // tail root
  ];
  const leg = [
    ellipsoid(9.6, 15.5, 1.5, 6.6, 9.0, 8.0),         // drumstick thigh
    roundCone(8.8, 20, -0.5, 10.2, 10.5, 4.2, 6.8, 5.4),
    roundCone(10.2, 10.5, 4.2, 10.5, 3.6, 2.2, 5.0, 3.9),
    ellipsoid(10.7, 1.7, 5.6, 4.8, 2.2, 7.0),         // foot
    capsule(8.4, 1.4, 9.2, 6.8, 1.15, 13.4, 1.35),     // toes
    capsule(10.8, 1.5, 9.8, 11.0, 1.2, 14.6, 1.45),
    capsule(13.2, 1.4, 9.2, 14.9, 1.15, 13.2, 1.35),
    ellipsoid(10.3, 10.6, 5.6, 4.2, 3.4, 3.4),        // knee
  ];
  const arm = [
    roundCone(7.0, 40.5, 10.5, 9.2, 35.6, 14.6, 2.7, 2.1),
    roundCone(9.2, 35.6, 14.6, 8.4, 32.5, 19.0, 2.0, 1.6),
    ellipsoid(8.25, 31.9, 20.1, 1.65, 1.35, 1.9),
    capsule(7.5, 31.6, 21.0, 7.0, 30.9, 22.5, 0.55),
    capsule(8.3, 31.4, 21.5, 8.2, 30.6, 23.0, 0.55),
    capsule(9.1, 31.6, 21.0, 9.5, 30.9, 22.3, 0.5),
  ];
  return (x, y, z) => {
    let d = torso[0](x, y, z);
    for (let i = 1; i < torso.length; i++) d = smin(d, torso[i](x, y, z), 4.5);
    const ax = Math.abs(x);
    if (y < 32 && ax > 1) {
      let l = smin(leg[0](ax, y, z), leg[1](ax, y, z), 3);
      l = smin(l, leg[7](ax, y, z), 2.0);
      l = smin(l, leg[2](ax, y, z), 2.5);
      l = smin(l, leg[3](ax, y, z), 2.2);
      for (let i = 4; i < 7; i++) l = smin(l, leg[i](ax, y, z), 1.2);
      d = smin(d, l, 2.6);
    }
    if (ax > 3 && y > 28 && y < 45 && z > 6) {
      let a = smin(arm[0](ax, y, z), arm[1](ax, y, z), 1.2);
      a = smin(a, arm[2](ax, y, z), 0.9);
      for (let i = 3; i < 6; i++) a = smin(a, arm[i](ax, y, z), 0.5);
      d = smin(d, a, 1.5);
    }
    return smax(d, -y, 0.5);                                       // flat soles
  };
}
function headSDF() {
  const cran = ellipsoid(0, 57.6, 12.0, 5.9, 4.9, 6.4);
  const brow = ellipsoid(0, 59.0, 15.6, 5.5, 3.3, 4.3);
  const snout = ellipsoid(0, 56.4, 18.6, 4.6, 2.8, 4.8);
  const cheek = ellipsoid(4.4, 56.0, 13.8, 2.3, 2.1, 3.1);
  const browR = capsule(1.7, 60.75, 18.9, 5.9, 60.45, 16.5, 1.0);
  const sock = sphere(EYE[0], EYE[1], EYE[2], EYE_R * 1.1);
  const nos = ellipsoid(1.45, 57.2, 22.9, 0.42, 0.3, 0.55);
  return (x, y, z) => {
    const ax = Math.abs(x);
    let d = smin(cran(x, y, z), brow(x, y, z), 2.5);
    d = smin(d, snout(x, y, z), 2.2);
    d = smin(d, cheek(ax, y, z), 1.6);
    d = smin(d, browR(ax, y, z), 0.9);
    d = smax(d, -sock(ax, y, z), 0.3);
    d = smax(d, -nos(ax, y, z), 0.2);
    return smax(d, 54.55 - y, 0.3);                                // flat mouth plane
  };
}
function jawSDF() {
  const main = roundBox(0, 52.75, 16.6, 6.2, 1.95, 6.9, 1.15);
  const chin = ellipsoid(0, 51.3, 19.9, 4.8, 1.8, 3.6);
  const ramus = roundCone(5.3, 53.0, 11.2, 4.9, 55.4, 8.4, 1.9, 1.4);
  return (x, y, z) => {
    const ax = Math.abs(x);
    let d = smin(main(x, y, z), chin(x, y, z), 1.6);
    d = smin(d, ramus(ax, y, z), 1.5);
    const cut = 54.4 + 2.3 * sstep(12, 9, z);
    return smax(d, y - cut, 0.3);
  };
}
function crestSDF() {
  const a = ellipsoid(0, 63.0, 15.4, 0.85, 1.45, 1.8), b = ellipsoid(0, 63.55, 12.6, 0.95, 1.95, 2.1), c = ellipsoid(0, 62.9, 9.8, 0.85, 1.5, 1.9);
  return (x, y, z) => smin(smin(a(x, y, z), b(x, y, z), 0.6), c(x, y, z), 0.6);
}

// ---------------------------------------------------------------------------------------------- material patch
// skin palette from a per-vertex vec4: x belly field (>0 cream), y scute coordinate, z dark-band field (>0 dark),
// w mouth field (>0 mouth). Fields are signed and roughly linear across a triangle, so the edges stay crisp.
function skinMaterial(opts = {}) {
  const m = toonMaterial({ color: 0xffffff, steps: 3, rimStrength: 1.0, rimWidth: 0.6, term: 0.3, ...opts });
  const U = { lzSkin: { value: new THREE.Color(opts.skin ?? C.skin) }, lzDark: { value: new THREE.Color(C.dark) }, lzCream: { value: new THREE.Color(C.cream) }, lzMouth: { value: new THREE.Color(C.mouth) } };
  Object.assign(m.userData.uniforms, U);
  const prev = m.onBeforeCompile;
  m.onBeforeCompile = (sh, r) => {
    prev(sh, r);
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 aMask;\nvarying vec4 vMask;\n')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvMask = aMask;\n');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec4 vMask;\nuniform vec3 lzSkin; uniform vec3 lzDark; uniform vec3 lzCream; uniform vec3 lzMouth;\n')
      .replace('#include <color_fragment>', `#include <color_fragment>
{
  float aa = fwidth( vMask.x ) * 0.75 + 1e-4;
  float belly = smoothstep( - aa, aa, vMask.x );
  aa = fwidth( vMask.z ) * 0.75 + 1e-4;
  float dk = smoothstep( - aa, aa, vMask.z ) * ( 1.0 - belly );
  aa = fwidth( vMask.w ) * 0.75 + 1e-4;
  float mo = smoothstep( - aa, aa, vMask.w );
  float sc = vMask.y;
  float fw = fwidth( sc ) + 1e-4;
  float dd = abs( fract( sc + 0.5 ) - 0.5 );
  float line = ( 1.0 - smoothstep( 0.03, 0.03 + fw * 1.5, dd ) ) * ( 1.0 - smoothstep( 0.12, 0.3, fw ) );
  vec3 cr = lzCream * ( 1.0 - 0.09 * fract( sc ) );
  cr = mix( cr, lzCream * vec3( 0.74, 0.68, 0.66 ), line );
  vec3 cc = mix( lzSkin, lzDark, dk );
  cc = mix( cc, cr, belly );
  cc = mix( cc, lzMouth, mo );
  diffuseColor.rgb *= cc;
}
`);
  };
  m.customProgramCacheKey = () => 'toonv2-lizb-skin';
  return m;
}

// ---------------------------------------------------------------------------------------------- the character
export default class LizardB {
  constructor(ctx) {
    this.ctx = ctx;
    this.root = new THREE.Group(); this.root.name = 'lizard_b';
    this.root.position.set(...LAYOUT.lizard);
    ctx.scene.add(this.root);
    this.corr = { yaw: 0, pitch: 0, bend: 0 };
    this._v = new THREE.Vector3(); this._v2 = new THREE.Vector3(); this._yAxis = new THREE.Vector3(0, 1, 0);
    this.buildSkeleton();
    this.buildMaterials();
    this.buildBody();
    this.buildSpikes();
    this.buildHead();
    this.buildClaws();
    this.root.traverse((o) => { if (o.isMesh && !o.userData.isOutline) { o.castShadow = !o.userData.noShadow; o.receiveShadow = true; o.frustumCulled = false; } });
    this.solveContact();
    this.update(0, state(0));
  }

  // ------------------------------------------------------------------ skeleton
  buildSkeleton() {
    this.bones = []; this.B = {}; this.bindPos = {};
    const add = (name, parent, p) => {
      const b = new THREE.Bone(); b.name = name;
      const pp = parent ? this.bindPos[parent] : [0, 0, 0];
      b.position.set(p[0] - pp[0], p[1] - pp[1], p[2] - pp[2]);
      (parent ? this.B[parent] : this.root).add(b);
      this.bindPos[name] = p; this.B[name] = b; b.userData.index = this.bones.length; this.bones.push(b);
      return b;
    };
    add('pelvis', null, BONES.pelvis);
    add('spine1', 'pelvis', BONES.spine1); add('spine2', 'spine1', BONES.spine2); add('chest', 'spine2', BONES.chest);
    add('neck1', 'chest', BONES.neck1); add('neck2', 'neck1', BONES.neck2); add('head', 'neck2', BONES.head);
    add('jaw', 'head', BONES.jaw);
    for (const [s, k] of [[1, 'L'], [-1, 'R']]) {
      const e = [s * EYE[0], EYE[1], EYE[2]];
      add('eye' + k, 'head', e); add('lidU' + k, 'head', e); add('lidD' + k, 'head', e);
      const m = (p) => [s * p[0], p[1], p[2]];
      add('upperArm' + k, 'chest', m(BONES.upperArm)); add('foreArm' + k, 'upperArm' + k, m(BONES.foreArm)); add('hand' + k, 'foreArm' + k, m(BONES.hand));
      add('thigh' + k, 'pelvis', m(BONES.thigh)); add('shin' + k, 'thigh' + k, m(BONES.shin)); add('foot' + k, 'shin' + k, m(BONES.foot)); add('toe' + k, 'foot' + k, m(BONES.toe));
    }
    this.tail = [];
    let prev = 'pelvis';
    for (let i = 0; i <= TAIL_N; i++) {
      const p = [TAIL_BASE[0], TAIL_BASE[1], TAIL_BASE[2] - TAIL_S0[i]];
      const name = i === TAIL_N ? 'tailEnd' : 'tail' + i;
      this.tail.push(add(name, prev, p)); prev = name;
    }
    this.root.updateMatrixWorld(true);
    this.skeleton = new THREE.Skeleton(this.bones);            // bone inverses from the bind pose (world matrices are current)
  }

  buildMaterials() {
    this.mSkin = skinMaterial({});
    this.mHead = skinMaterial({});
    this.mSpike = toonMaterial({ color: 0xffffff, vertexColors: true, steps: 3, spec: 0.35, specSize: 0.06, rimStrength: 1.15, term: 0.45, termColor: 0xff3a2a });
    this.mIvory = toonMaterial({ color: C.ivory, steps: 3, spec: 0.3, specSize: 0.07 });
    this.mLid = toonMaterial({ color: C.lid, steps: 3, rimStrength: 0.8, term: 0.25 });
    this.mMouth = toonMaterial({ color: C.mouth, steps: 2, rimStrength: 0.0, fillRimStrength: 0, ambient: 1.2 });
    this.mTongue = toonMaterial({ color: C.tongue, steps: 2, spec: 0.4, specSize: 0.06, rimStrength: 0.3 });
    this.eyeMats = [0, 1].map(() => eyeMaterial({ iris: C.iris, pupil: C.pupil, sclera: C.sclera, irisSize: 0.36, pupilSize: 0.36, slit: 0, ring: 0.55, lid: 0, lidColor: C.lid, catchlight: 0.55 }));
  }

  // weights for a body vertex from distances to bone segments
  bodyWeights(p) {
    if (!this._segs) {
      const S = [], b = this.bindPos, I = (n) => this.B[n].userData.index;
      const seg = (n, a, c, k) => S.push([I(n), a, c, k]);
      seg('pelvis', b.pelvis, b.spine1, 1); seg('spine1', b.spine1, b.spine2, 1); seg('spine2', b.spine2, b.chest, 1); seg('chest', b.chest, b.neck1, 1);
      seg('neck1', b.neck1, b.neck2, 1); seg('neck2', b.neck2, b.head, 1); seg('head', b.head, [0, 57, 13], 1);
      seg('tail0', TAIL_BASE, [0, 20.5, -12.2], 1);
      for (const k of ['L', 'R']) {
        seg('thigh' + k, b['thigh' + k], b['shin' + k], 0.55); seg('shin' + k, b['shin' + k], b['foot' + k], 0.5); seg('foot' + k, b['foot' + k], b['toe' + k], 0.5);
        seg('upperArm' + k, b['upperArm' + k], b['foreArm' + k], 0.32); seg('foreArm' + k, b['foreArm' + k], b['hand' + k], 0.32);
        seg('hand' + k, b['hand' + k], [b['hand' + k][0] * 0.97, 31, 22.6], 0.32);
      }
      this._segs = S;
    }
    const w = this._segs.map(([i, a, c, k]) => { const d = segDist(p, a, c) / k; return [i, 1 / (1e-3 + d * d * d * d)]; });
    w.sort((u, v) => v[1] - u[1]);
    const top = w.slice(0, 4), sum = top.reduce((s, x) => s + x[1], 0);
    return top.map(([i, x]) => [i, x / sum]);
  }

  // ------------------------------------------------------------------ body + tail (one SkinnedMesh)
  buildBody() {
    const f = bodySDF();
    const g = meshSDF(f, { min: [-17.5, -0.6, -21], max: [17.5, 57.5, 25.5], res: 200 });
    const P = g.attributes.position, n = P.count;
    const si = new Uint16Array(n * 4), sw = new Float32Array(n * 4), mask = new Float32Array(n * 4);
    const zAxis = (y) => plin([[18, -1], [27.5, 1.5], [35, 3.5], [41.5, 5.5], [46, 7], [50.5, 9.5], [56, 12]], y);
    const armIdx = new Set(['upperArmL', 'foreArmL', 'handL', 'upperArmR', 'foreArmR', 'handR'].map((k) => this.B[k].userData.index));
    const legIdx = new Set(['thighL', 'shinL', 'footL', 'thighR', 'shinR', 'footR'].map((k) => this.B[k].userData.index));
    for (let v = 0; v < n; v++) {
      const p = [P.getX(v), P.getY(v), P.getZ(v)];
      const W = this.bodyWeights(p);
      let armW = 0, legW = 0;
      W.forEach(([i, x], k) => { si[v * 4 + k] = i; sw[v * 4 + k] = x; if (armIdx.has(i)) armW += x; if (legIdx.has(i)) legW += x; });
      const [x, y, z] = p, ax = Math.abs(x);
      const half = plin([[11, 2.5], [15, 6.5], [22, 9.2], [30, 9.4], [38, 7.4], [44, 5.4], [50, 4.4], [57, 4.0]], y);
      const zf = plin([[11, 4], [20, 5.5], [30, 7], [40, 9.5], [46, 11.2], [52, 13.4], [57, 14.5]], y);
      let belly = Math.min(half - ax, z - zf);
      if (armW > 0.35) belly = Math.min(belly, -0.5);
      if (legW > 0.5 && y < 12) belly = Math.min(belly, -0.5);
      const zb = zAxis(y) - 1.5;
      const band = (Math.cos(2 * Math.PI * (y / 5.4 + 0.12 + 0.05 * Math.sin(x * 0.35))) - 0.15) * 1.6;
      let dark = Math.min(band, zb - z, 52 - y);
      if (armW > 0.3 || legW > 0.6) dark = Math.min(dark, -0.5);
      mask[v * 4] = belly; mask[v * 4 + 1] = y / 2.25; mask[v * 4 + 2] = dark; mask[v * 4 + 3] = -1;
    }
    g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4));
    g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4));
    g.setAttribute('aMask', new THREE.Float32BufferAttribute(mask, 4));
    const tg = this.tailGeometry();
    const geo = mergeGeometries([g, tg], false);
    const mesh = new THREE.SkinnedMesh(geo, this.mSkin);
    mesh.name = 'lizard_b.body';
    this.root.add(mesh);
    mesh.bind(this.skeleton);
    this.body = mesh;
    outline(mesh, { px: 2.8, depthBias: 0.45, color: C.ink, maxWorld: 0.4 });
  }

  tailGeometry() {
    const SEG = 56, ds = 0.42, s0 = -4, s1 = TAIL_LEN + 0.7;
    const rings = Math.ceil((s1 - s0) / ds) + 1;
    const pos = [], idx = [], si = [], sw = [], mask = [];
    const tb = (i) => this.tail[Math.min(i, TAIL_N - 1)].userData.index;
    const pel = this.B.pelvis.userData.index;
    const phase = (s) => s / (2.3 + 0.95 * tailR(s));
    for (let r = 0; r < rings; r++) {
      const s = Math.min(s1, s0 + r * ds);
      const R = tailR(s), cy = TAIL_BASE[1], cz = TAIL_BASE[2] - s;
      let wi, ww;
      if (s < 0) { const k = sstep(-4, 0, s) * 0.5; wi = [pel, tb(0)]; ww = [1 - k, k]; }
      else {
        let i = 0; while (i < TAIL_N - 1 && s >= TAIL_S0[i + 1]) i++;
        const fr = clamp((s - TAIL_S0[i]) / TAIL_SEG[i]);
        if (fr < 0.5) { if (i === 0) { wi = [pel, tb(0)]; const k = 0.5 + fr; ww = [1 - k, k]; } else { wi = [tb(i - 1), tb(i)]; const k = 0.5 + fr; ww = [1 - k, k]; } }
        else { wi = [tb(i), tb(Math.min(TAIL_N - 1, i + 1))]; const k = fr - 0.5; ww = [1 - k, k]; }
      }
      for (let j = 0; j < SEG; j++) {
        const a = (j / SEG) * Math.PI * 2;
        const x = Math.cos(a) * R, y = cy + Math.sin(a) * R * 1.08;
        pos.push(x, y, cz);
        si.push(wi[0], wi[1], 0, 0); sw.push(ww[0], ww[1], 0, 0);
        const belly = (cy - 0.5 * 1.08 * R) - y;
        const band = (Math.cos(2 * Math.PI * phase(s)) - 0.1) * Math.max(0.4, R * 0.35);
        const dark = Math.min(band, y - (cy - 0.05 * R), (s - 1.5));
        mask.push(s > -1 ? belly : -1, s / 1.8, dark, -1);
      }
    }
    for (let r = 0; r < rings - 1; r++) for (let j = 0; j < SEG; j++) {
      const a = r * SEG + j, b = r * SEG + ((j + 1) % SEG), c = (r + 1) * SEG + j, d = (r + 1) * SEG + ((j + 1) % SEG);
      idx.push(a, c, b, b, c, d);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    { const p = g.attributes.position, nn = g.attributes.normal, v = 10 * SEG; if (nn.getX(v) * p.getX(v) < 0) { for (let t = 0; t < idx.length; t += 3) { const tmp = idx[t + 1]; idx[t + 1] = idx[t + 2]; idx[t + 2] = tmp; } g.setIndex(idx); g.computeVertexNormals(); } }
    g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((pos.length / 3) * 2), 2));
    g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4));
    g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4));
    g.setAttribute('aMask', new THREE.Float32BufferAttribute(mask, 4));
    return g;
  }

  // ------------------------------------------------------------------ spikes (skinned, coral, rounded)
  buildSpikes() {
    const f = bodySDF();
    const geos = [];
    const coral = new THREE.Color(C.coral), peach = new THREE.Color(C.peach);
    const prof = (b, h) => [[0.001, -0.45 * h], [b * 1.02, -0.45 * h], [b, 0], [b * 0.9, 0.22 * h], [b * 0.74, 0.45 * h], [b * 0.55, 0.65 * h], [b * 0.36, 0.82 * h], [b * 0.17, 0.95 * h], [0.001, h]].map(([x, y]) => new THREE.Vector2(x, y));
    const make = (base, dir, side, h, b, W) => {
      const g = new THREE.LatheGeometry(prof(b, h), 18);
      g.scale(0.6, 1, 1);
      const up = dir.clone().normalize(), rt = side.clone().addScaledVector(up, -side.dot(up)).normalize(), fw = new THREE.Vector3().crossVectors(rt, up);
      g.applyMatrix4(new THREE.Matrix4().makeBasis(rt, up, fw).setPosition(base));
      const n = g.attributes.position.count, col = new Float32Array(n * 3), si = new Uint16Array(n * 4), sw = new Float32Array(n * 4);
      const P0 = g.attributes.position, tmp = new THREE.Vector3();
      for (let v = 0; v < n; v++) {
        const hf = clamp(tmp.set(P0.getX(v), P0.getY(v), P0.getZ(v)).sub(base).dot(up) / h);
        const c = coral.clone().lerp(peach, sstep(0.5, 0.85, hf));
        col.set([c.r, c.g, c.b], v * 3);
        W.forEach(([i, x], k) => { si[v * 4 + k] = i; sw[v * 4 + k] = x; });
      }
      g.setAttribute('color', new THREE.BufferAttribute(col, 3));
      g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4));
      g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(n * 2), 2));
      geos.push(g);
    };
    const axis = [[0, 55.5, 9.5], [0, 50, 8.5], [0, 43.5, 5.5], [0, 37, 3.5], [0, 30, 1.0], [0, 24, -1.5], [0, 21, -6], [0, 19.5, -10]].map((p) => new THREE.Vector3(...p));
    const lens = []; let tot = 0; for (let i = 0; i < axis.length - 1; i++) { const l = axis[i].distanceTo(axis[i + 1]); lens.push(l); tot += l; }
    const at = (u) => { let d = u * tot; for (let i = 0; i < lens.length; i++) { if (d <= lens[i] || i === lens.length - 1) { const k = clamp(d / lens[i]); return { p: axis[i].clone().lerp(axis[i + 1], k), t: axis[i + 1].clone().sub(axis[i]).normalize() }; } d -= lens[i]; } };
    const grad = (p) => { const e = 0.2; return new THREE.Vector3(f(p.x + e, p.y, p.z) - f(p.x - e, p.y, p.z), f(p.x, p.y + e, p.z) - f(p.x, p.y - e, p.z), f(p.x, p.y, p.z + e) - f(p.x, p.y, p.z - e)).normalize(); };
    const NB = 10;
    for (let j = 0; j < NB; j++) {
      const u = 0.04 + (j / (NB - 1)) * 0.86;
      const { p, t } = at(u);
      const back = new THREE.Vector3(0, -t.z, t.y).normalize();
      if (back.z > 0.2) back.negate();
      const q = p.clone();
      for (let k = 0; k < 120 && f(q.x, q.y, q.z) < 0; k++) q.addScaledVector(back, 0.15);
      const nrm = grad(q).lerp(back, 0.35).normalize();
      const dir = nrm.clone().addScaledVector(t, 0.42).normalize();
      const h = plin([[0, 2.8], [0.18, 4.6], [0.45, 6.0], [0.75, 5.2], [1, 4.4]], u) * (j % 2 ? 0.78 : 1);
      make(q.clone().addScaledVector(nrm, -0.1), dir, new THREE.Vector3(1, 0, 0), h, h * 0.55, this.bodyWeights([q.x, q.y, q.z]));
    }
    const tb = (i) => this.tail[Math.min(i, TAIL_N - 1)].userData.index;
    let s = 4, j = 0;
    while (s < 73) {
      const R = tailR(s);
      const h = (0.5 * R + 0.4) * (j % 2 ? 0.78 : 1);
      let i = 0; while (i < TAIL_N - 1 && s >= TAIL_S0[i + 1]) i++;
      const fr = clamp((s - TAIL_S0[i]) / TAIL_SEG[i]);
      const W = fr < 0.5 ? [[i === 0 ? this.B.pelvis.userData.index : tb(i - 1), 0.5 - fr], [tb(i), 0.5 + fr]] : [[tb(i), 1.5 - fr], [tb(i + 1), fr - 0.5]];
      const base = new THREE.Vector3(TAIL_BASE[0], TAIL_BASE[1] + R * 1.08 - 0.12 * h, TAIL_BASE[2] - s);
      make(base, new THREE.Vector3(0, Math.cos(0.5), -Math.sin(0.5)), new THREE.Vector3(1, 0, 0), h, h * 0.58, W);
      s += Math.max(1.0, h * 1.12); j++;
    }
    const geo = mergeGeometries(geos, false);
    geo.computeVertexNormals();
    const mesh = new THREE.SkinnedMesh(geo, this.mSpike);
    mesh.name = 'lizard_b.spikes';
    this.root.add(mesh); mesh.bind(this.skeleton);
    outline(mesh, { px: 2.4, depthBias: 0.2, color: 0x3a1410, maxWorld: 0.3 });
    this.spikes = mesh;
  }

  // ------------------------------------------------------------------ head: skull, jaw, mouth, eyes, lids, crest, fangs
  rigid(geo, mat, boneName, opts = {}) {
    const bp = this.bindPos[boneName];
    geo.translate(-bp[0], -bp[1], -bp[2]);
    const m = new THREE.Mesh(geo, mat);
    this.B[boneName].add(m);
    if (opts.outline !== false) outline(m, { px: 2.6, depthBias: 0.3, color: C.ink, maxWorld: 0.35, ...(opts.outline ?? {}) });
    if (opts.noShadow) m.userData.noShadow = true;
    return m;
  }
  headMask(g, kind) {
    const P = g.attributes.position, N = g.attributes.normal, n = P.count, mask = new Float32Array(n * 4);
    for (let v = 0; v < n; v++) {
      const x = P.getX(v), y = P.getY(v), z = P.getZ(v), ny = N.getY(v);
      let belly = -1, sc = 0, dark = -1, mo = -1;
      if (kind === 'head') {
        mo = Math.min(-ny - 0.88, z - 12.8, 54.75 - y, 20.7 - z);
        const fr = [[2.6, 57.0, 21.7, 0.36], [3.45, 56.6, 20.7, 0.3], [2.2, 56.8, 20.3, 0.26], [3.0, 57.5, 20.0, 0.22]];
        for (const [fx, fy, fz, rr] of fr) dark = Math.max(dark, (rr - Math.hypot(Math.abs(x) - fx, y - fy, z - fz)) * 3);
        const st = Math.min(0.55 - Math.abs(y - 59.3 + 0.18 * (12.5 - z)), 12.6 - z, z - 6.5, Math.abs(x) - 3.2);
        dark = Math.max(dark, st);
      } else if (kind === 'jaw') {
        mo = Math.min(ny - 0.88, z - 12.6, y - 54.2, 21.0 - z);
        belly = 51.75 - y; sc = z / 1.45;
      }
      mask.set([belly, sc, dark, mo], v * 4);
    }
    g.setAttribute('aMask', new THREE.Float32BufferAttribute(mask, 4));
  }
  buildHead() {
    const hg = meshSDF(headSDF(), { min: [-7.6, 54.0, 4.5], max: [7.6, 64.6, 24.6], res: 170 });
    this.headMask(hg, 'head');
    this.headMesh = this.rigid(hg, this.mHead, 'head');
    const jg = meshSDF(jawSDF(), { min: [-8.2, 48.8, 5.5], max: [8.2, 57.4, 25.4], res: 150 });
    this.headMask(jg, 'jaw');
    this.jawMesh = this.rigid(jg, this.mHead, 'jaw');
    const cg = meshSDF(crestSDF(), { min: [-1.6, 60.2, 7.0], max: [1.6, 66.0, 17.8], res: 90 });
    { const n = cg.attributes.position.count, col = new Float32Array(n * 3), co = new THREE.Color(C.coral), pe = new THREE.Color(C.peach);
      for (let v = 0; v < n; v++) { const c = co.clone().lerp(pe, sstep(63.6, 65.0, cg.attributes.position.getY(v))); col.set([c.r, c.g, c.b], v * 3); }
      cg.setAttribute('color', new THREE.BufferAttribute(col, 3)); }
    this.rigid(cg, this.mSpike, 'head', { outline: { color: 0x3a1410, px: 2.4, depthBias: 0.15 } });
    const mg = new THREE.SphereGeometry(1, 40, 20); mg.scale(4.4, 0.62, 5.3); mg.translate(0, 54.45, 17.0);
    this.rigid(mg, this.mMouth, 'head', { outline: false, noShadow: true });
    const tg = new THREE.SphereGeometry(1, 32, 16); tg.scale(3.4, 0.42, 4.4); tg.translate(0, 53.92, 17.6);
    this.rigid(tg, this.mTongue, 'jaw', { outline: false, noShadow: true });
    for (const s of [-1, 1]) {
      const pts = [[0.001, -0.6], [0.62, -0.6], [0.6, 0.1], [0.5, 0.6], [0.32, 1.05], [0.12, 1.32], [0.001, 1.4]].map(([x, y]) => new THREE.Vector2(x, y));
      const fg = new THREE.LatheGeometry(pts, 14); fg.scale(1, 1, 0.8); fg.rotateX(-0.12); fg.translate(s * 2.75, 54.35, 22.75);
      this.rigid(fg, this.mIvory, 'jaw', { outline: { px: 2.0, depthBias: 0.05 } });
    }
    this.eyes = [];
    const eg = new THREE.SphereGeometry(EYE_R, 48, 32);
    const lidProf = (sign) => {
      const Ri = EYE_R * 1.012, Ro = EYE_R * 1.16, pts = [];
      const th1 = Math.PI / 2;
      for (let k = 0; k <= 14; k++) { const th = (k / 14) * th1; pts.push([Ro * Math.sin(th), Ro * Math.cos(th)]); }
      const rr = (Ro - Ri) / 2, rc = (Ro + Ri) / 2;
      for (let k = 1; k < 8; k++) { const a = (k / 8) * Math.PI; pts.push([rc + rr * Math.cos(a), -rr * Math.sin(a) * 0.9]); }
      for (let k = 14; k >= 0; k--) { const th = (k / 14) * th1; pts.push([Ri * Math.sin(th), Ri * Math.cos(th)]); }
      const out = pts.map(([x, y]) => new THREE.Vector2(Math.max(0.001, x), y * sign));
      return sign > 0 ? out.reverse() : out;                         // the lathe faces outward when the outer wall runs upward
    };
    for (const [s, k] of [[1, 'L'], [-1, 'R']]) {
      const mat = this.eyeMats[s > 0 ? 0 : 1];
      const e = new THREE.Mesh(eg, mat); e.name = 'eye' + k;
      this.B['eye' + k].add(e); e.rotation.set(EYE_PITCH, s * EYE_YAW, 0, 'YXZ');
      outline(e, { px: 1.8, color: C.ink, depthBias: 0 });
      e.userData.noShadow = true;
      this.eyes.push(e);
      for (const [part, sign] of [['lidU', 1], ['lidD', -1]]) {
        const lg = new THREE.LatheGeometry(lidProf(sign), 48);
        lg.computeVertexNormals();
        const lm = new THREE.Mesh(lg, this.mLid); lm.name = part + k;
        this.B[part + k].add(lm);
        outline(lm, { px: sign > 0 ? 3.0 : 2.2, color: C.ink, depthBias: 0 });
      }
    }
  }

  buildClaws() {
    const geos = [];
    const claw = (tip, dir, len, rad, boneName) => {
      const pts = [[0.001, -0.3 * len], [rad, -0.3 * len], [rad * 0.95, 0.1 * len], [rad * 0.7, 0.45 * len], [rad * 0.38, 0.78 * len], [rad * 0.12, 0.96 * len], [0.001, len]].map(([x, y]) => new THREE.Vector2(x, y));
      const g = new THREE.LatheGeometry(pts, 12);
      const up = dir.clone().normalize(), rt = new THREE.Vector3(1, 0, 0).addScaledVector(up, -up.x).normalize(), fw = new THREE.Vector3().crossVectors(rt, up);
      g.applyMatrix4(new THREE.Matrix4().makeBasis(rt, up, fw).setPosition(tip));
      const n = g.attributes.position.count, si = new Uint16Array(n * 4), sw = new Float32Array(n * 4);
      for (let v = 0; v < n; v++) { si[v * 4] = this.B[boneName].userData.index; sw[v * 4] = 1; }
      g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
      geos.push(g);
    };
    for (const [s, k] of [[1, 'L'], [-1, 'R']]) {
      claw(new THREE.Vector3(s * 6.75, 1.0, 13.2), new THREE.Vector3(s * -0.25, -0.35, 1), 1.9, 0.95, 'toe' + k);
      claw(new THREE.Vector3(s * 11.0, 1.05, 14.6), new THREE.Vector3(0, -0.35, 1), 2.1, 1.05, 'toe' + k);
      claw(new THREE.Vector3(s * 15.0, 1.0, 13.0), new THREE.Vector3(s * 0.3, -0.35, 1), 1.9, 0.95, 'toe' + k);
      claw(new THREE.Vector3(s * 6.95, 30.85, 22.5), new THREE.Vector3(s * -0.2, -0.6, 1), 0.85, 0.42, 'hand' + k);
      claw(new THREE.Vector3(s * 8.2, 30.55, 23.0), new THREE.Vector3(0, -0.6, 1), 0.9, 0.44, 'hand' + k);
      claw(new THREE.Vector3(s * 9.55, 30.85, 22.25), new THREE.Vector3(s * 0.25, -0.6, 1), 0.85, 0.42, 'hand' + k);
    }
    const geo = mergeGeometries(geos, false);
    const mesh = new THREE.SkinnedMesh(geo, this.mIvory);
    mesh.name = 'lizard_b.claws';
    this.root.add(mesh); mesh.bind(this.skeleton);
    outline(mesh, { px: 2.0, depthBias: 0.1, color: C.ink, maxWorld: 0.25 });
  }

  // ------------------------------------------------------------------ motion
  static theta(t) { return keys([[12.28, 0], [12.40, 1.0], [12.49, 1.85], [12.60, 1.05], [12.69, 0.3], [12.84, -0.22], [13.25, 0.12], [13.9, 0]], t); }
  static phi(t) { return keys([[12.28, 0], [12.40, 0.62], [12.49, 0.7], [12.60, 0.22], [12.70, 0.02], [12.86, -0.05], [13.3, 0]], t); }
  static lift(t) { return smooth(12.26, 12.42, t) * (1 - smooth(12.82, 13.7, t)); }

  path(t) {
    const L = LAYOUT.lizard, yawAt = (tt) => 1.35 * smooth(T.turn, T.turn + 1.4, tt);
    const t0 = T.turn + 0.15;
    if (t <= t0) return { x: L[0], z: L[2], yaw: yawAt(t) };
    const n = Math.max(1, Math.ceil((t - t0) / 0.02)), dt = (t - t0) / n;
    let x = L[0], z = L[2];
    for (let i = 0; i < n; i++) { const tt = t0 + (i + 0.5) * dt; const v = 7.0 * smooth(t0, t0 + 1.2, tt); const yw = yawAt(tt); x += Math.sin(yw) * v * dt; z += Math.cos(yw) * v * dt; }
    return { x, z, yaw: yawAt(t) };
  }

  pose(t, S, corr = this.corr) {
    const B = this.B;
    const P = this.path(t);
    this.root.position.set(P.x, 0, P.z); this.root.rotation.set(0, P.yaw, 0);
    const wa = smooth(T.turn + 0.1, T.turn + 0.8, t);
    const ph = 2 * Math.PI * 0.5 * (t - T.turn - 0.25);
    const sph = Math.sin(ph), cph = Math.cos(ph);
    const br = Math.sin(2 * Math.PI * t / 4.4), br2 = Math.sin(2 * Math.PI * t / 4.4 + 0.6);
    const th = LizardB.theta(t), lf = LizardB.lift(t);
    const W = Math.exp(-(((t - T.hit) / 0.1) ** 2));
    const talk = S.talking ? 1 : 0;
    const sh = smooth(16.95, 17.25, t) * (1 - smooth(17.6, 17.98, t));
    // pelvis
    B.pelvis.position.set(BONES.pelvis[0], BONES.pelvis[1] - wa * 0.7 * (0.5 - 0.5 * Math.cos(2 * ph)) + 0.08 * br, BONES.pelvis[2]);
    B.pelvis.rotation.set(0.012 * br * (1 - wa) + 0.03 * wa, 0.22 * th + wa * 0.05 * sph, wa * 0.06 * sph - 0.05 * Math.sin(Math.PI * clamp((t - 12.3) / 0.45)), 'YXZ');
    // spine: counter the hip twist so the head stays put (he doesn't even look)
    B.spine1.rotation.set(0.012 * br, -0.06 * th, -0.035 * wa * sph, 'YXZ');
    B.spine2.rotation.set(0.01 * br2 - 0.02 * sh, -0.06 * th, -0.02 * wa * sph, 'YXZ');
    B.chest.rotation.set(0.05 - 0.006 * br - 0.035 * sh, -0.05 * th, 0.0, 'YXZ');
    // gaze: a bored stare, the glance at the lens, the lens again for "…anyway.", then ahead
    const cam = this.ctx.camera.position;
    const tgt = new THREE.Vector3(-10 + 6 * Math.sin(t * 0.21), 30 + 3 * Math.sin(t * 0.17 + 1), 130).applyAxisAngle(this._yAxis, P.yaw).add(this.root.position);
    const lookCam = Math.max(S.glance, smooth(16.05, 16.6, t) * (1 - smooth(T.turn - 0.1, T.turn + 0.4, t)));
    if (lookCam > 0 && cam.lengthSq() > 1) tgt.lerp(cam, lookCam);
    const hw = this._v.set(0, 57.5, 13.5).applyAxisAngle(this._yAxis, P.yaw).add(this.root.position);
    const d = tgt.clone().sub(hw).applyAxisAngle(this._yAxis, -P.yaw);
    const yawT = Math.atan2(d.x, d.z), pitT = Math.atan2(d.y, Math.hypot(d.x, d.z));
    const hy = clamp(yawT * 0.45, -0.55, 0.55), hp = -clamp(pitT * (0.45 + 0.4 * S.glance), -0.62, 0.28);   // hp > 0: face down (he dips his head to peer at the lens)
    const idleY = 0.035 * Math.sin(t * 0.23 + 0.4), idleR = 0.03 * Math.sin(t * 0.37 + 1.0) + 0.06 * sh, idleP = 0.02 * Math.sin(t * 0.41);
    B.neck1.rotation.set(0.07 - 0.01 * br + hp * 0.25 - 0.02 * wa * Math.cos(2 * ph), -0.03 * th + hy * 0.2, idleR * 0.3, 'YXZ');
    B.neck2.rotation.set(hp * 0.3, -0.02 * th + hy * 0.3, idleR * 0.3, 'YXZ');
    B.head.rotation.set(-0.12 + hp * 0.45 + idleP + 0.04 * bump(t, 17.42, 17.78), hy * 0.5 + idleY, idleR * 0.6, 'YXZ');
    // jaw: three small flaps for "…a-ny-way."
    const flap = 0.07 * bump(t, 16.92, 17.13) + 0.085 * bump(t, 17.17, 17.38) + 0.11 * bump(t, 17.42, 17.76);
    B.jaw.rotation.set(flap * talk + 0.004 * (1 + br), 0, 0);
    // arms: tiny, limp; flop with the flick, shrug on "…anyway."
    const thLag = LizardB.theta(t - 0.07) - th;
    for (const [s, k] of [[1, 'L'], [-1, 'R']]) {
      B['upperArm' + k].rotation.set(0.04 * br - 0.28 * sh + 0.12 * wa * Math.sin(ph + (s > 0 ? 0 : Math.PI)) + 0.12 * thLag, 0.25 * thLag, s * (0.04 * br2 + 0.32 * sh) + 0.15 * thLag, 'XYZ');
      B['foreArm' + k].rotation.set(-0.05 * br - 0.42 * sh, s * 0.55 * sh, 0, 'XYZ');
      B['hand' + k].rotation.set(-0.3 * sh, s * 0.5 * sh, s * -0.2 * sh, 'XYZ');
    }
    // legs: planted; the walk cycle after the turn
    for (const [s, k] of [[1, 'L'], [-1, 'R']]) {
      const ls = s > 0 ? sph : -sph, lc = s > 0 ? cph : -cph;
      const thigh = -0.4 * ls * wa, knee = 0.55 * Math.max(0, lc) * wa;
      B['thigh' + k].rotation.set(thigh - 0.012 * br * (1 - wa), 0, -s * 0.02 * wa, 'XYZ');
      B['shin' + k].rotation.set(knee, 0, 0);
      B['foot' + k].rotation.set(-(thigh + knee) * 0.85, 0, 0);
      B['toe' + k].rotation.set(0, 0, 0);
    }
    // tail: rest droop + idle drift, the flick wave, the solved contact correction
    let prevY = 0.22 * th + wa * 0.05 * sph, prevP = 0;
    for (let i = 0; i < TAIL_N; i++) {
      const g = Math.min(1, 0.3 + 0.2 * i);
      const ti = t - i * 0.0035;
      const rest = REST_PITCH[i] * (1 - lf) * (1 - 0.3 * wa);
      const idle = REST_YAW(i) * (1 - 0.7 * lf) + 0.055 * Math.sin(0.7 * t - 0.45 * i) + 0.03 * Math.sin(0.31 * t - 0.2 * i + 1.3);
      const walk = -0.13 * wa * Math.sin(ph - i * 0.22);
      const k = i / (TAIL_N - 1);
      const ay = idle + walk + g * LizardB.theta(ti) + W * (corr.yaw + corr.bend * k);
      const ap = rest + g * LizardB.phi(ti) * (0.6 + 0.4 * g) + W * corr.pitch + wa * 0.06;
      this.tail[i].rotation.set(ap - prevP, ay - prevY, 0, 'YXZ');
      prevY = ay; prevP = ap;
    }
    this.tail[TAIL_N].rotation.set(0, 0, 0);
    // eyelids: heavy, flat, half-lowered; blinks; lower for "…anyway."
    let open = 0.46 + 0.07 * S.glance - 0.05 * smooth(16.85, 17.0, t) * (1 - smooth(17.8, 18.1, t)) + 0.03 * wa;
    const blinks = [1.7, 4.9, 8.52, 10.3, 14.2, 16.55, 18.1, 20.2];
    let bl = 0;
    for (const b0 of blinks) { const u = t - b0; if (u > -0.01 && u < 0.3) bl = Math.max(bl, u < 0.07 ? u / 0.07 : u < 0.12 ? 1 : 1 - (u - 0.12) / 0.16); }
    open *= 1 - clamp(bl);
    const eU = lerp(-0.52, 0.78, open);
    const lidU = Math.asin(clamp(-eU, -0.99, 0.99));
    const lidD = Math.asin(clamp(0.6 - 0.5 * clamp(bl), -0.99, 0.99));
    for (const [s, k] of [[1, 'L'], [-1, 'R']]) {
      B['lidU' + k].rotation.set(EYE_PITCH + lidU, s * EYE_YAW, s * -0.07, 'YXZ');
      B['lidD' + k].rotation.set(EYE_PITCH + lidD, s * EYE_YAW, s * 0.05, 'YXZ');
    }
    this.gazeTarget = tgt;
  }

  update(t, S) {
    this.pose(t, S);
    this.root.updateMatrixWorld(true);
    const inv = new THREE.Matrix4();
    this.eyes.forEach((e, i) => {
      inv.copy(e.matrixWorld).invert();
      const v = this.gazeTarget.clone().applyMatrix4(inv);
      const lon = clamp(Math.atan2(v.x, v.z), -0.55, 0.55), lat = clamp(Math.atan2(v.y, Math.hypot(v.x, v.z)), -0.42, 0.3);
      this.eyeMats[i].userData.uniforms.look.value.set(lon, lat - 0.06);
    });
  }

  // ------------------------------------------------------------------ the contact solve
  hitTarget() {
    const fallback = new THREE.Vector3(...LAYOUT.apeChest);
    try {
      const ape = this.ctx.get('ape');
      if (!ape?.joint) return fallback;
      const tt = T.hit - 0.005;
      ape.update?.(tt, state(tt));
      const c = ape.joint('chest', new THREE.Vector3());
      if (!Number.isFinite(c.x) || c.distanceTo(fallback) > 16) return fallback;
      return c.lerp(fallback, 0.5);
    } catch (e) { return fallback; }
  }
  tipAt(t, corr) {
    this.pose(t, state(t), corr);
    this.root.updateMatrixWorld(true);
    return this.tail[TAIL_N].getWorldPosition(new THREE.Vector3());
  }
  solveContact() {
    const target = this.hitTarget();
    this.hitPoint = target.clone();
    let c = { yaw: 0, pitch: 0, bend: 0 };
    const keysC = ['yaw', 'pitch', 'bend'];
    for (let it = 0; it < 14; it++) {
      const p0 = this.tipAt(T.hit, c);
      const err = target.clone().sub(p0);
      if (err.length() < 0.05) break;
      const J = keysC.map((k) => { const c2 = { ...c }; c2[k] += 0.01; return this.tipAt(T.hit, c2).sub(p0).multiplyScalar(100); });
      const M = new THREE.Matrix3().set(J[0].x, J[1].x, J[2].x, J[0].y, J[1].y, J[2].y, J[0].z, J[1].z, J[2].z);
      if (Math.abs(M.determinant()) < 1e-6) break;
      const dx = err.clone().applyMatrix3(M.clone().invert());
      const lim = 0.25;
      c = { yaw: c.yaw + clamp(dx.x, -lim, lim), pitch: c.pitch + clamp(dx.y, -lim, lim), bend: c.bend + clamp(dx.z, -lim, lim) };
    }
    this.corr = c;
    this.contactError = this.tipAt(T.hit, c).distanceTo(target);
  }

  // ------------------------------------------------------------------ interface
  joint(name, target = new THREE.Vector3()) {
    this.root.updateMatrixWorld(true);
    const at = (bone, x, y, z) => target.set(x, y, z).applyMatrix4(this.B[bone].matrixWorld);
    const hb = this.bindPos.head;
    switch (name) {
      case 'head': return at('head', 0, 57.6 - hb[1], 13.5 - hb[2]);
      case 'mouth': return at('head', 0, 54.6 - hb[1], 21.2 - hb[2]);
      case 'eyeL': return this.B.eyeL.getWorldPosition(target);
      case 'eyeR': return this.B.eyeR.getWorldPosition(target);
      case 'chest': return at('chest', 0, -2, 9);
      case 'back': return at('chest', 0, 1, -8);
      case 'tailTip': return this.tail[TAIL_N].getWorldPosition(target);
      case 'tailBase': return this.tail[0].getWorldPosition(target);
      case 'tailMid': {
        const s = TAIL_LEN / 2; let i = 0; while (i < TAIL_N - 1 && s >= TAIL_S0[i + 1]) i++;
        return at('tail' + i, 0, 0, -(s - TAIL_S0[i]));
      }
      case 'footL': return at('footL', 0.2, -2.6, 3.4);
      case 'footR': return at('footR', -0.2, -2.6, 3.4);
      case 'handL': return at('handL', 0, -1, 2);
      case 'handR': return at('handR', 0, -1, 2);
      default: return at('chest', 0, -2, 9);
    }
  }
  bounds() {
    this.root.updateMatrixWorld(true);
    return { center: this.B.spine1.getWorldPosition(new THREE.Vector3()), radius: 46, height: 64 };
  }
}