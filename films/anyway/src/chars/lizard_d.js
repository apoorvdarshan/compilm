// The lizard, take D: a hand-built parametric sculpt. Every body part is a loft (rings of superellipse
// cross-sections swept along a Catmull-Rom spine, with rounded caps): torso, head, jaw, brows, legs, feet, toes,
// arms, mitts, a 78 m tail and a ridge of soft rounded spines. All parts are merged into ONE SkinnedMesh
// (weights blended along each part's own spine) with cel shading and an inverted-hull outline.
// Design: an original, friendly costumed monster — upright, chunky legs, pear-shaped body, big round head with a
// short muzzle, round heavy-lidded eyes, two little under-bite fangs, a cream banded belly, sea-green skin with
// darker saddle marks and apricot gumdrop spines. Totally unbothered.
// Animation is closed-form in (t, S): idle + bored, glance at the lens, the tail flick (follow-the-leader whip whose
// aim is solved once at build time so the TIP passes exactly through LAYOUT.apeChest at T.hit), "…anyway."
// (3 jaw flaps, lids down, a tiny shrug), then a turn and a slow lumbering walk inland.
import * as THREE from 'three';
import { T, LAYOUT, LIZARD, clamp, inv, smooth, lerp, state } from '../story.js';
import { toonMaterial, outline, eyeMaterial } from './toon.js';

const DEG = Math.PI / 180;
const NT = 16;                                   // tail bones carrying geometry (tail0..tail15), tail16 = the tip
const SEG = LIZARD.tail / NT;                    // 4.875 m
const TAIL0 = [0, 19.5, -6];
// the head is sculpted at unit scale, then enlarged a little and set lower on the neck (costume proportions)
const HK = 1.1, H = (x, y, z) => [x * HK, 53.5 + (y - 53.5) * HK - 1.6, 6 + (z - 6) * HK];
const EYE = (() => { const p = H(3.45, 59.55, 13.1); return { r: 2.2 * HK, x: p[0], y: p[1], z: p[2] }; })();
const EYE_DIR = new THREE.Vector3(0.3, 0.05, 0.95).normalize();   // the left eye's forward axis (x mirrored for the right)

// ------------------------------------------------------------------------------------------------ small helpers
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const col = (hex) => new THREE.Color(hex);
const ss = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
// C1 Catmull-Rom through [t, v] keys (non-uniform), flat outside
function spline(K, t) {
  const n = K.length;
  if (t <= K[0][0]) return K[0][1];
  if (t >= K[n - 1][0]) return K[n - 1][1];
  let i = 0; while (t > K[i + 1][0]) i++;
  const m = (k) => (k <= 0 || k >= n - 1 ? 0 : (K[k + 1][1] - K[k - 1][1]) / (K[k + 1][0] - K[k - 1][0]));
  const t0 = K[i][0], t1 = K[i + 1][0], h = t1 - t0, u = (t - t0) / h, u2 = u * u, u3 = u2 * u;
  return (2 * u3 - 3 * u2 + 1) * K[i][1] + (u3 - 2 * u2 + u) * h * m(i) + (-2 * u3 + 3 * u2) * K[i + 1][1] + (u3 - u2) * h * m(i + 1);
}
const wrapA = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const pulse = (x) => (x <= 0 || x >= 1 ? 0 : x < 0.3 ? ss(0, 0.3, x) : 1 - ss(0.3, 1, x));

// ------------------------------------------------------------------------------------------------ palette (sRGB)
const C = {
  skin: col(0x6aa275), skinDark: col(0x467565), saddle: col(0x355d52), belly: col(0xf6dca2), bellyLine: col(0xcfa56c),
  spine: col(0xf29a58), spineTip: col(0xffdcaa), claw: col(0xf5ebd2), mouth: col(0x43141f), tongue: col(0xc4566a),
  lid: col(0x62986d),
};

// ------------------------------------------------------------------------------------------------ the skeleton
function boneDefs() {
  const d = [
    ['hips', null, [0, 22, -1]],
    ['spine1', 'hips', [0, 30, 0.4]],
    ['spine2', 'spine1', [0, 37.5, 2.0]],
    ['chest', 'spine2', [0, 44.5, 3.6]],
    ['neck', 'chest', [0, 50, 5.0]],
    ['head', 'neck', H(0, 55.5, 6.5)],
    ['jaw', 'head', H(0, 54.0, 4.4)],
  ];
  for (const [S, s] of [['L', 1], ['R', -1]]) {
    d.push(['clav' + S, 'chest', [3.5 * s, 44, 3.8]], ['arm' + S, 'clav' + S, [10.8 * s, 42.4, 4.6]],
      ['fore' + S, 'arm' + S, [14.0 * s, 33.8, 6.6]], ['hand' + S, 'fore' + S, [15.0 * s, 27.2, 10.0]],
      ['thigh' + S, 'hips', [8.6 * s, 20.5, -1]], ['shin' + S, 'thigh' + S, [10 * s, 11.5, 2.8]], ['foot' + S, 'shin' + S, [10 * s, 4.4, -0.6]]);
  }
  for (let i = 0; i <= NT; i++) d.push(['tail' + i, i ? 'tail' + (i - 1) : 'hips', [TAIL0[0], TAIL0[1], TAIL0[2] - i * SEG]]);
  return d;
}

// ------------------------------------------------------------------------------------------------ the sculpting kit
// A loft: control points [x,y,z], radii per point [rx, ryUp, ryDown(, exponent)], bones per point (or skin(p) fn).
// The cross-section's X axis follows `side` (projected), its Y axis points toward `front`.
class Sculpt {
  constructor(boneIndex) { this.bi = boneIndex; this.P = []; this.N = []; this.Cc = []; this.SI = []; this.SW = []; this.I = [[], [], [], [], []]; }

  loft(o) {
    const pts = o.pts.map((p) => V(...p));
    const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
    // chord-length parameter of each control point (approximates arc length)
    const sK = [0]; let tot = 0;
    for (let k = 1; k < pts.length; k++) { tot += pts[k].distanceTo(pts[k - 1]); sK.push(tot); }
    for (let k = 0; k < sK.length; k++) sK[k] /= tot;
    const radK = [0, 1, 2, 3, 4].map((c) => o.r.map((r, k) => [sK[k], c >= 3 ? (r[c] ?? r[3] ?? o.e ?? 2) : r[c]]));
    const rad = (s) => radK.map((K) => spline(K, s));
    const side = V(...(o.side ?? [1, 0, 0])), front = V(...(o.front ?? [0, 1, 0]));
    const M = o.segs ?? 40, N = o.rings ?? 40;
    const sp = (x, e) => Math.sign(x) * Math.pow(Math.abs(x), 2 / e);
    let hand = 1;
    const frame = (s) => {
      const c = curve.getPointAt(s), Tn = curve.getTangentAt(s).normalize();
      const X = side.clone().addScaledVector(Tn, -side.dot(Tn)).normalize();
      const Y = new THREE.Vector3().crossVectors(Tn, X).normalize();
      let h = 1; if (Y.dot(front) < 0) { Y.negate(); h = -1; }
      return { c, T: Tn, X, Y, h };
    };
    const ring = (s, scale, shift) => {
      const f = frame(s), r = rad(s), out = [];
      hand = f.h;
      for (let j = 0; j < M; j++) {
        const a = (j / M) * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a);
        const m = (o.mod ? o.mod(s, a, f.c) : 1) * scale;
        const ex = sa >= 0 ? r[3] : r[4];
        const px = r[0] * sp(ca, ex) * m, py = (sa >= 0 ? r[1] : r[2]) * sp(sa, ex) * m;
        out.push(f.c.clone().addScaledVector(f.X, px).addScaledVector(f.Y, py).addScaledVector(f.T, shift));
      }
      return { pts: out, s };
    };
    const rings = [];
    let poleA = null, poleB = null;
    const K = 6;
    if (o.capA) {
      const f = frame(0); poleA = { p: f.c.clone().addScaledVector(f.T, -o.capA), s: 0 };
      for (let k = K - 1; k >= 1; k--) { const th = (k / K) * Math.PI / 2; rings.push(ring(0, Math.cos(th), -o.capA * Math.sin(th))); }
    }
    for (let i = 0; i <= N; i++) rings.push(ring(i / N, 1, 0));
    if (o.capB) {
      const f = frame(1); poleB = { p: f.c.clone().addScaledVector(f.T, o.capB), s: 1 };
      for (let k = 1; k < K; k++) { const th = (k / K) * Math.PI / 2; rings.push(ring(1, Math.cos(th), o.capB * Math.sin(th))); }
    }
    // weights
    const skinAt = o.skin ?? ((p, s) => {
      const B = o.bones;
      if (typeof B === 'string') return [[B, 1]];
      if (s <= sK[0]) return [[B[0], 1]];
      for (let k = 0; k < sK.length - 1; k++) if (s <= sK[k + 1]) { const w = ss(sK[k], sK[k + 1], s); return [[B[k], 1 - w], [B[k + 1], w]]; }
      return [[B[B.length - 1], 1]];
    });
    this.addGrid(rings, M, poleA, poleB, hand, o, skinAt);
    return { curve, frame, rad, sK };
  }

  addGrid(rings, M, poleA, poleB, hand, o, skinAt) {
    const pos = [], sArr = [], tri = [];
    for (const r of rings) for (const p of r.pts) { pos.push(p); sArr.push(r.s); }
    const id = (i, j) => i * M + (j % M);
    const flip = hand < 0;
    const T3 = (a, b, c) => (flip ? tri.push(a, c, b) : tri.push(a, b, c));
    for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < M; j++) {
      const A = id(i, j), B = id(i, j + 1), Cn = id(i + 1, j), D = id(i + 1, j + 1);
      T3(A, B, Cn); T3(B, D, Cn);
    }
    if (poleA) { const pi = pos.length; pos.push(poleA.p); sArr.push(poleA.s); for (let j = 0; j < M; j++) T3(pi, id(0, j + 1), id(0, j)); }
    if (poleB) { const pi = pos.length; pos.push(poleB.p); sArr.push(poleB.s); const L = rings.length - 1; for (let j = 0; j < M; j++) T3(pi, id(L, j), id(L, j + 1)); }
    this.addMesh(pos, tri, sArr, o, skinAt);
  }

  addMesh(pos, tri, sArr, o, skinAt) {
    const n = pos.map(() => V(0, 0, 0)), e1 = V(0, 0, 0), e2 = V(0, 0, 0), fn = V(0, 0, 0);
    for (let k = 0; k < tri.length; k += 3) {
      const a = pos[tri[k]], b = pos[tri[k + 1]], c = pos[tri[k + 2]];
      fn.crossVectors(e1.subVectors(b, a), e2.subVectors(c, a));
      n[tri[k]].add(fn); n[tri[k + 1]].add(fn); n[tri[k + 2]].add(fn);
    }
    const base = this.P.length / 3, vm = [];
    for (let k = 0; k < pos.length; k++) {
      const p = pos[k], nn = n[k].normalize();
      this.P.push(p.x, p.y, p.z); this.N.push(nn.x, nn.y, nn.z);
      let c = o.paint ? o.paint(p, nn, sArr[k]) : o.color ?? C.skin;
      if (Array.isArray(c)) { vm.push(c[1]); c = c[0]; } else vm.push(o.mat ?? 0);
      this.Cc.push(c.r, c.g, c.b);
      const w = skinAt(p, sArr[k]).filter((x) => x[1] > 1e-4).sort((x, y) => y[1] - x[1]).slice(0, 4);
      let sum = 0; for (const x of w) sum += x[1];
      for (let q = 0; q < 4; q++) { this.SI.push(w[q] ? this.bi[w[q][0]] : 0); this.SW.push(w[q] ? w[q][1] / sum : 0); }
    }
    for (let k = 0; k < tri.length; k += 3) {
      const a = vm[tri[k]], b = vm[tri[k + 1]], c = vm[tri[k + 2]];
      const m = a === b || a === c ? a : b === c ? b : a;
      this.I[m].push(base + tri[k], base + tri[k + 1], base + tri[k + 2]);
    }
  }

  // a closed ellipsoid for small parts (lat-long; the duplicated pole vertices only make zero-area triangles)
  blob(c, r, o) {
    const M = o.segs ?? 24, R = o.rows ?? 14, pos = [], tri = [], sArr = [];
    const q = o.q ?? new THREE.Quaternion();
    for (let i = 0; i <= R; i++) { const th = (i / R) * Math.PI; for (let j = 0; j < M; j++) { const ph = (j / M) * Math.PI * 2;
      const v = V(Math.sin(th) * Math.cos(ph) * r[0], Math.cos(th) * r[1], Math.sin(th) * Math.sin(ph) * r[2]).applyQuaternion(q).add(c);
      pos.push(v); sArr.push(i / R); } }
    for (let i = 0; i < R; i++) for (let j = 0; j < M; j++) {
      const A = i * M + j, B = i * M + ((j + 1) % M), Cn = (i + 1) * M + j, D = (i + 1) * M + ((j + 1) % M);
      tri.push(A, Cn, B, B, Cn, D);
    }
    this.addMesh(pos, tri, sArr, o, o.skin ?? (() => [[o.bones, 1]]));
  }

  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.P, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.N, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.Cc, 3));
    g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(this.SI, 4));
    g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(this.SW, 4));
    const all = []; let start = 0;
    this.I.forEach((I, m) => { for (const x of I) all.push(x); g.addGroup(start, I.length, m); start += I.length; });
    g.setIndex(all);
    g.computeBoundingSphere();
    return g;
  }
}

// the whip: where the root of the tail points (deg, 0 = straight behind, + = toward his right / the ape), sampled
// later for each segment further down the tail (follow-the-leader), so the tail unrolls like a whip
const FLICK_YAW = [[12.2, -6], [12.3, -12], [12.44, -46], [12.52, 4], [12.58, 50], [12.64, 92], [12.72, 116], [12.85, 124], [13.3, 110], [13.9, 60]];
const FLICK_PITCH = [[12.2, -14], [12.34, -2], [12.46, 8], [12.56, 14], [12.64, 14], [12.76, 8], [12.95, -6], [13.6, -14]];

// ------------------------------------------------------------------------------------------------ the creature
export default class LizardD {
  constructor(ctx) {
    this.ctx = ctx;
    this.root = new THREE.Group(); this.root.name = 'lizard_d';
    this.root.position.set(...LAYOUT.lizard);
    ctx.scene.add(this.root);
    this.mover = new THREE.Group(); this.root.add(this.mover);
    this._t = new THREE.Vector3();
    this.buildSkeleton();
    this.buildBody();
    this.buildFace();
    this.fix = { yaw: 0, pitch: 0, delta: 0.0075 };
    this.solveFlick();
  }

  buildSkeleton() {
    this.defs = boneDefs(); this.B = {}; this.bindP = {};
    const bones = [];
    for (const [name, parent, p] of this.defs) {
      const b = new THREE.Bone(); b.name = name;
      const pp = parent ? this.bindP[parent] : [0, 0, 0];
      b.position.set(p[0] - pp[0], p[1] - pp[1], p[2] - pp[2]);
      (parent ? this.B[parent] : this.mover).add(b);
      this.B[name] = b; this.bindP[name] = p; bones.push(b);
    }
    this.bones = bones;
    this.bi = Object.fromEntries(bones.map((b, i) => [b.name, i]));
    this.skeleton = new THREE.Skeleton(bones);
  }

  buildBody() {
    const S = new Sculpt(this.bi);
    const lerpC = (a, b, k) => a.clone().lerp(b, clamp(k));
    // ---------------- torso + neck: a pear, belly forward, leaning a touch forward at the top
    const torsoBones = (p) => {
      const K = [[15, 'hips'], [25, 'spine1'], [33.5, 'spine2'], [41.5, 'chest'], [48, 'neck'], [53, 'head']];
      if (p.y <= K[0][0]) return [['hips', 1]];
      for (let k = 0; k < K.length - 1; k++) if (p.y <= K[k + 1][0]) { const w = ss(K[k][0], K[k + 1][0], p.y); return [[K[k][1], 1 - w], [K[k + 1][1], w]]; }
      return [['head', 1]];
    };
    const bellyPaint = (p, n) => {
      // countershading: cream belly plate with scute bands (smooth material), darker back with saddle marks
      const front = ss(0.2, 0.5, n.z) * ss(12, 16.5, p.y) * (1 - ss(51.5, 54, p.y));
      const band = Math.pow(Math.abs(Math.sin(((p.y - 13.3) / 3.0) * Math.PI)), 12);
      let c = lerpC(C.skin, C.skinDark, ss(0.0, 0.8, -n.z) * 0.8 + ss(0.4, 1, n.y) * 0.2);
      const saddle = ss(0.2, 0.7, -n.z) * ss(0.45, 0.8, Math.sin(p.y * 0.42 + 1.3 + 0.35 * Math.sin(p.x * 0.5)));
      c = lerpC(c, C.saddle, saddle * 0.75);
      c = lerpC(c, lerpC(C.belly, C.bellyLine, band * 0.9), ss(0.25, 0.75, front));
      return [c, front > 0.5 ? 4 : 0];
    };
    this.torso = S.loft({
      pts: [[0, 12.5, -1.6], [0, 16, -1.4], [0, 21, -1.1], [0, 26, -0.4], [0, 31, 0.5], [0, 36.5, 1.8], [0, 41.5, 3.2], [0, 45.5, 4.3], [0, 49, 5.2], [0, 52.5, 6.0], [0, 55.5, 6.6]],
      r: [[7.6, 6.8, 6.8], [10.9, 9.8, 9.2], [12.8, 11.7, 10.4], [13.1, 12.0, 10.6], [12.6, 11.4, 10.2], [11.9, 10.3, 9.5], [11.1, 9.1, 8.8], [9.9, 8.0, 8.0], [8.6, 7.4, 7.6], [7.7, 6.8, 7.2], [6.8, 6.0, 6.6]],
      side: [1, 0, 0], front: [0, 0, 1], rings: 150, segs: 76, capA: 6.5, capB: 3.5, skin: torsoBones, paint: bellyPaint,
    });
    // ---------------- head: a round cranium, the eyes on the front corners, a short tapering snout (upper jaw only)
    const hP = (pts) => pts.map((p) => H(...p));
    const hR = (rs) => rs.map((r) => [r[0] * HK, r[1] * HK, r[2] * HK, r[3], r[4]]);
    const headPaint = (p, n) => {
      let c = lerpC(C.skin, C.skinDark, ss(0.3, 1.0, n.y) * 0.65);
      const under = ss(-0.2, -0.65, n.y) * ss(9, 13, p.z);
      c = lerpC(c, C.belly, under * 0.85);
      c = lerpC(c, lerpC(C.skin, C.belly, 0.35), ss(15.5, 19, p.z) * ss(0.2, 0.7, n.z) * 0.8);
      const saddle = ss(0.55, 0.9, n.y) * ss(0.5, 0.85, Math.sin(p.z * 0.6 + 0.8)) * (1 - ss(9, 12, p.z));
      return [lerpC(c, C.saddle, saddle * 0.6), under > 0.5 ? 4 : 0];
    };
    this.head = S.loft({
      pts: hP([[0, 57.4, 1.2], [0, 57.8, 3.6], [0, 57.7, 6.8], [0, 57.0, 9.6], [0, 56.0, 12.3], [0, 55.3, 14.7], [0, 55.0, 16.9]]),
      r: hR([[5.6, 5.4, 4.8, 2.1, 2.6], [7.0, 6.5, 5.4, 2.1, 2.7], [7.3, 6.5, 4.6, 2.2, 2.9], [6.6, 5.7, 3.7, 2.2, 3.1], [5.2, 4.5, 2.7, 2.25, 3.2], [4.2, 3.3, 2.05, 2.3, 3.2], [3.5, 2.6, 1.75, 2.3, 3.0]]),
      side: [1, 0, 0], front: [0, 1, 0], rings: 84, segs: 80, capA: 3.4, capB: 2.0 * HK, bones: 'head', paint: headPaint,
      mod: (s, a) => {
        // soft cheeks low on the sides behind the mouth corners
        const sa = Math.sin(a), ca = Math.cos(a);
        return 1 + 0.07 * Math.exp(-Math.pow((sa + 0.3) / 0.33, 2)) * ss(0.15, 0.4, s) * (1 - ss(0.5, 0.75, s)) * Math.abs(ca);
      },
    });
    // ---------------- lower jaw: narrower than the snout, tucked under the upper lip; cream chin and throat
    const jawPaint = (p, n) => { const k = ss(0.0, -0.5, n.y); return [lerpC(C.skin, C.belly, k * 0.95), k > 0.5 ? 4 : 0]; };
    this.jaw = S.loft({
      pts: hP([[0, 53.5, 2.6], [0, 53.35, 6.0], [0, 53.25, 9.6], [0, 53.3, 12.8], [0, 53.4, 15.6]]),
      r: hR([[5.2, 1.1, 4.3], [5.6, 0.95, 3.6], [4.9, 0.8, 2.6], [3.7, 0.7, 1.85], [2.6, 0.6, 1.3]]),
      side: [1, 0, 0], front: [0, 1, 0], rings: 50, segs: 60, capA: 2.0, capB: 1.2, bones: 'jaw', paint: jawPaint,
    });
    S.blob(V(...H(0, 53.75, 10.3)), [4.0 * HK, 1.0 * HK, 4.6 * HK], { bones: 'head', mat: 3, color: C.mouth });
    S.blob(V(...H(0, 53.75, 10.8)), [3.0 * HK, 0.5 * HK, 3.7 * HK], { bones: 'jaw', mat: 3, color: C.tongue });
    // ---------------- brows: one heavy, flat ridge over each eye (a gap between them), droopy at the outer end
    for (const s of [1, -1]) {
      S.loft({ pts: hP([[1.6 * s, 61.8, 14.35], [3.0 * s, 62.2, 14.25], [4.6 * s, 61.9, 13.4], [5.9 * s, 60.9, 11.8], [6.5 * s, 59.75, 10.5]]),
        r: [[0.62, 0.62, 0.62], [0.95, 0.85, 0.85], [1.0, 0.85, 0.85], [0.85, 0.75, 0.75], [0.5, 0.5, 0.5]].map((r) => r.map((x) => x * HK)),
        side: [0, 1, 0], front: [0, 0.4, 1], rings: 22, segs: 20, capA: 0.6, capB: 0.5, bones: 'head',
        paint: (p, n) => lerpC(C.skin, C.skinDark, ss(0.3, 1, n.y) * 0.55) });
    }
    // nostrils: two little dark ovals on the snout tip
    for (const s of [1, -1]) S.blob(V(...H(1.15 * s, 56.35, 18.55)), [0.62, 0.36, 0.4], { bones: 'head', mat: 3, color: col(0x1d1216), q: new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.35, 0.28 * s, -0.25 * s)) });
    // teeth: two small blunt fangs up from the lower jaw (an under-bite), a row of nubs hidden inside
    for (const s of [1, -1]) {
      S.loft({ pts: hP([[1.95 * s, 53.7, 15.35], [2.02 * s, 54.55, 15.6], [2.05 * s, 55.1, 15.65]]), r: [[0.5, 0.5, 0.5], [0.38, 0.38, 0.38], [0.18, 0.18, 0.18]],
        side: [1, 0, 0], front: [0, 0, 1], rings: 6, segs: 14, capB: 0.2, bones: 'jaw', mat: 2, color: C.claw });
      for (let k = 0; k < 4; k++) { const z = 13.6 - k * 1.5, x = (3.7 + k * 0.35) * s;
        S.loft({ pts: hP([[x, 53.65, z], [x, 53.1, z]]), r: [[0.3, 0.3, 0.3], [0.16, 0.16, 0.16]], side: [1, 0, 0], front: [0, 0, 1], rings: 3, segs: 10, capB: 0.16, bones: 'head', mat: 2, color: C.claw }); }
    }    // ---------------- legs: big drumstick thighs, thick shins
    for (const s of [1, -1]) {
      const L = s > 0 ? 'L' : 'R';
      S.loft({
        pts: [[5.2 * s, 27.5, -2.0], [8.6 * s, 20.5, -1.0], [9.8 * s, 15.5, 1.4], [10.1 * s, 11.5, 2.8], [10.1 * s, 7.8, 1.3], [10.0 * s, 4.6, -0.3]],
        r: [[7.2, 7.6, 7.6], [7.6, 8.1, 7.9], [6.3, 6.6, 6.5], [5.1, 5.4, 5.4], [4.5, 4.7, 4.7], [4.1, 4.2, 4.3]],
        side: [1, 0, 0], front: [0, 0, 1], rings: 64, segs: 52, capB: 2.5, bones: ['hips', 'thigh' + L, 'thigh' + L, 'shin' + L, 'shin' + L, 'foot' + L],
        paint: (p, n) => lerpC(lerpC(C.skin, C.skinDark, ss(0, 0.9, -n.z) * 0.5), C.belly, ss(0.3, 0.8, -n.x * s) * ss(14, 22, p.y) * 0.35),
      });
      S.loft({
        pts: [[10 * s, 3.0, -4.6], [10 * s, 2.9, -2.0], [10.2 * s, 2.5, 1.8], [10.4 * s, 2.1, 5.0]],
        r: [[3.8, 2.8, 2.9], [4.6, 3.1, 2.85], [5.1, 2.6, 2.45], [5.0, 2.0, 2.05]],
        side: [1, 0, 0], front: [0, 1, 0], rings: 30, segs: 44, capA: 2.2, capB: 1.6, bones: 'foot' + L,
        paint: (p, n) => lerpC(C.skin, C.skinDark, ss(-0.2, -0.8, n.y) * 0.6),
      });
      for (const k of [-1, 0, 1]) {
        const ang = k * 0.36 * s + 0.06 * s, dx = Math.sin(ang), dz = Math.cos(ang);
        const x0 = 10.3 * s + k * 2.6 * s, z0 = 5.0;
        const len = k === 0 ? 4.6 : 3.8, r0 = k === 0 ? 1.85 : 1.6;
        S.loft({ pts: [[x0, 1.9, z0 - 1], [x0 + dx * len * 0.5, 1.7, z0 + dz * len * 0.5], [x0 + dx * len, 1.45, z0 + dz * len]],
          r: [[r0, r0 * 0.95, r0 * 0.95], [r0 * 0.92, r0 * 0.85, r0 * 0.85], [r0 * 0.8, r0 * 0.72, r0 * 0.72]],
          side: [1, 0, 0], front: [0, 1, 0], rings: 12, segs: 26, capB: r0 * 0.7, bones: 'foot' + L, paint: () => lerpC(C.skin, C.skinDark, 0.25) });
        const tx = x0 + dx * (len + r0 * 0.4), tz = z0 + dz * (len + r0 * 0.4);
        S.loft({ pts: [[tx - dx * 0.9, 1.5, tz - dz * 0.9], [tx + dx * 0.4, 1.15, tz + dz * 0.4], [tx + dx * 1.3, 0.55, tz + dz * 1.3]],
          r: [[r0 * 0.62, r0 * 0.5, r0 * 0.5], [r0 * 0.5, r0 * 0.42, r0 * 0.42], [r0 * 0.22, r0 * 0.2, r0 * 0.2]],
          side: [1, 0, 0], front: [0, 1, 0], rings: 8, segs: 18, capB: r0 * 0.2, bones: 'foot' + L, mat: 2, color: C.claw });
      }
    }
    // ---------------- arms: short and chunky, hanging relaxed, mitt hands with four claws
    for (const s of [1, -1]) {
      const L = s > 0 ? 'L' : 'R';
      S.loft({
        pts: [[6.0 * s, 44.4, 3.9], [10.8 * s, 42.4, 4.6], [12.9 * s, 38.2, 5.6], [14.0 * s, 33.8, 6.8], [14.7 * s, 30.4, 8.5], [15.0 * s, 27.4, 10.0]],
        r: [[5.6, 5.8, 5.8], [5.7, 5.9, 5.9], [5.0, 5.1, 5.1], [4.2, 4.3, 4.3], [3.9, 4.0, 4.0], [3.4, 3.4, 3.4]],
        side: [1, 0, 0], front: [0, 0, 1], rings: 50, segs: 44, bones: ['chest', 'arm' + L, 'arm' + L, 'fore' + L, 'fore' + L, 'hand' + L],
        paint: (p, n) => lerpC(C.skin, C.skinDark, ss(0, 0.9, -n.z) * 0.45),
      });
      S.loft({
        pts: [[15.0 * s, 28.4, 9.4], [15.25 * s, 25.6, 11.0], [15.35 * s, 23.4, 12.3]],
        r: [[3.4, 2.9, 2.9], [3.8, 2.7, 2.8], [3.3, 2.3, 2.4]],
        side: [1, 0, 0], front: [0, 0.6, 0.8], rings: 18, segs: 36, capB: 2.0, bones: 'hand' + L,
        paint: () => lerpC(C.skin, C.skinDark, 0.2),
      });
      for (let k = 0; k < 4; k++) {
        const fx = 15.35 * s + (k - 1.5) * 1.55 * s * (k === 0 ? 1.15 : 1), fz = 13.6 - Math.abs(k - 1.5) * 0.5 - (k === 0 ? 1.0 : 0);
        S.loft({ pts: [[fx, 21.9, fz - 0.6], [fx + 0.05 * s, 20.7, fz + 0.1], [fx + 0.1 * s, 19.8, fz + 0.15]],
          r: [[0.62, 0.62, 0.62], [0.48, 0.48, 0.48], [0.2, 0.2, 0.2]], side: [1, 0, 0], front: [0, 0, 1], rings: 6, segs: 14, capB: 0.22, bones: 'hand' + L, mat: 2, color: C.claw });
      }
    }
    // ---------------- the tail: 78 m, heavy at the root, tapering to a soft point
    const tailSkin = (p) => {
      const u = TAIL0[2] - p.z;
      if (u <= -3) return [['hips', 1]];
      if (u <= SEG * 0.5) { const w = ss(-3, SEG * 0.5, u); return [['hips', 1 - w], ['tail0', w]]; }
      const f = u / SEG - 0.5, i = Math.min(NT - 1, Math.floor(f)), w = ss(0, 1, f - i);
      if (i >= NT - 1) return [['tail' + (NT - 1), 1]];
      return [['tail' + i, 1 - w], ['tail' + (i + 1), w]];
    };
    const tailPaint = (p, n) => {
      const u = clamp((TAIL0[2] - p.z) / LIZARD.tail);
      let c = lerpC(C.skin, C.skinDark, ss(0.0, 0.9, n.y) * 0.8);
      const saddle = ss(0.15, 0.7, n.y) * ss(0.35, 0.75, Math.sin(p.z * 0.33 + 0.4 + 0.4 * Math.sin(p.x * 0.6))) * (1 - ss(0.86, 0.98, u));
      c = lerpC(c, C.saddle, saddle * 0.85);
      const k = ss(-0.25, -0.75, n.y) * (1 - ss(0.7, 0.95, u));
      return [lerpC(c, C.belly, k * 0.9), k > 0.5 ? 4 : 0];
    };
    const tz = (u) => TAIL0[2] - u;
    this.tail = S.loft({
      pts: [[0, 20.5, 1], [0, 19.8, tz(4)], [0, 19.5, tz(14)], [0, 19.5, tz(28)], [0, 19.5, tz(42)], [0, 19.5, tz(56)], [0, 19.5, tz(68)], [0, 19.5, tz(76.5)]],
      r: [[9.6, 8.8, 9.2], [9.3, 8.6, 8.8], [8.0, 7.4, 7.4], [6.1, 5.6, 5.4], [4.4, 4.0, 3.9], [2.9, 2.6, 2.5], [1.75, 1.55, 1.5], [0.95, 0.85, 0.85]],
      side: [1, 0, 0], front: [0, 1, 0], rings: 190, segs: 52, capB: 1.4, skin: tailSkin, paint: tailPaint,
    });
    // ---------------- soft rounded spines down the back, the neck, the head and the tail
    const spinePaint = (p, n, s) => lerpC(C.spine, C.spineTip, ss(0.15, 1, s) * 0.9);
    const spine = (base, dir, back, h, r0, skin, flat = 0.62) => {
      const d = dir.clone().normalize(), b = back.clone().normalize();
      const p0 = base.clone().addScaledVector(d, -r0 * 0.9);
      const p1 = base.clone().addScaledVector(d, h * 0.45).addScaledVector(b, h * 0.06);
      const p2 = base.clone().addScaledVector(d, h * 0.85).addScaledVector(b, h * 0.22);
      const sideV = new THREE.Vector3().crossVectors(d, b).normalize();
      S.loft({ pts: [p0.toArray(), base.toArray(), p1.toArray(), p2.toArray()],
        r: [[r0 * flat, r0, r0], [r0 * flat, r0, r0], [r0 * 0.72 * flat, r0 * 0.72, r0 * 0.7], [r0 * 0.36 * flat, r0 * 0.36, r0 * 0.34]],
        side: sideV.toArray(), front: b.toArray(), rings: 12, segs: 22, capB: r0 * 0.36, mat: 1, paint: spinePaint, skin });
    };
    const backAt = (y) => {
      let best = null;
      for (let i = 0; i <= 200; i++) { const s = i / 200; const f = this.torso.frame(s); if (!best || Math.abs(f.c.y - y) < Math.abs(best.f.c.y - y)) best = { s, f }; }
      const r = this.torso.rad(best.s);
      return { p: best.f.c.clone().addScaledVector(best.f.Y, -r[2] * 0.97), n: best.f.Y.clone().negate(), s: best.s };
    };
    const rigid = (name) => () => [[name, 1]];
    const headSp = [[3.6, 63.6, 1.3, 1.0], [1.1, 62.5, 1.45, 1.05], [-1.3, 60.6, 1.7, 1.15]];
    for (const [z, y, h, r] of headSp) spine(V(...H(0, y, z)), V(0, 1, -0.15 + (3.6 - z) * 0.12), V(0, -0.2, -1), h * 1.6, r, rigid('head'));
    const ridge = [[53, 2.6, 1.5, 'neck'], [50, 3.4, 1.9, 'neck'], [46.6, 4.4, 2.4, 'chest'], [42.8, 5.4, 2.9, 'chest'], [38.6, 6.0, 3.2, 'spine2'], [34.2, 6.2, 3.3, 'spine2'], [29.8, 5.9, 3.2, 'spine1'], [25.6, 5.4, 3.0, 'spine1'], [21.6, 4.8, 2.8, 'hips']];
    for (const [y, h, r, bn] of ridge) { const b = backAt(y); spine(b.p, b.n.clone().add(V(0, 0.55, 0)), V(0, -1, -0.15), h, r, rigid(bn)); }
    for (const [y, h, r, bn] of [[44, 2.2, 1.3, 'chest'], [39.5, 2.6, 1.5, 'spine2'], [35, 2.6, 1.5, 'spine2'], [30.5, 2.3, 1.35, 'spine1']]) {
      const b = backAt(y);
      for (const s of [1, -1]) {
        const ang = 0.42 * s;
        const n = b.n.clone().applyAxisAngle(V(0, 1, 0), ang);
        const r2 = this.torso.rad(b.s);
        const p = b.p.clone().addScaledVector(V(1, 0, 0), s * r2[0] * Math.sin(ang) * 0.9).addScaledVector(b.n, -r2[2] * (1 - Math.cos(ang)) * 0.95);
        spine(p, n.add(V(0, 0.5, 0)), V(0, -1, -0.1), h, r, rigid(bn));
      }
    }
    for (let k = 0; k < 15; k++) {
      const u = 3 + k * 4.75;
      const s = clamp((u + 7) / 83.5);
      const r = this.tail.rad(s);
      const z = tz(u), y = 19.5 + r[1] * 0.96;
      const sz = 1 - u / 86;
      const i = clamp(Math.floor(u / SEG - 0.5), 0, NT - 1);
      const w = ss(0, 1, u / SEG - 0.5 - i), i2 = Math.min(NT - 1, i + 1);
      spine(V(0, y, z), V(0, 1, -0.35), V(0, -0.25, -1), 4.8 * sz + 0.6, 2.6 * sz + 0.35, () => [['tail' + i, 1 - w], ['tail' + i2, w]]);
    }
    this.geo = S.geometry();
    this.vertexCount = this.geo.attributes.position.count;
    // ---------------- materials
    const shared = { shade: 0x6d5fc4, shadeSat: 0.34, rim: 0xffc890, rimStrength: 1.0, term: 0.32, termColor: 0xff6a44, fillRimStrength: 0.4 };
    this.mats = [
      toonMaterial({ ...shared, vertexColors: true, steps: 3, scales: 0.5, scaleDepth: 0.35, scaleLine: 0.28, scaleTint: 0.05 }),
      toonMaterial({ ...shared, vertexColors: true, steps: 4, hi: 0.16, spec: 0.35, specSize: 0.12 }),
      toonMaterial({ ...shared, vertexColors: true, steps: 3, spec: 0.6, specSize: 0.1 }),
      toonMaterial({ ...shared, vertexColors: true, steps: 2, rimStrength: 0.2, term: 0, spec: 0.3, specSize: 0.06 }),
      toonMaterial({ ...shared, vertexColors: true, steps: 3, shadeSat: 0.28 }),
    ];
    const mesh = this.mesh = new THREE.SkinnedMesh(this.geo, this.mats);
    mesh.castShadow = true; mesh.receiveShadow = true; mesh.frustumCulled = false;
    this.mover.add(mesh);
    this.root.updateMatrixWorld(true);
    mesh.bind(this.skeleton);
    outline(mesh, { px: 2.5, color: 0x1a1220 });
  }

  buildFace() {
    const hb = this.bindP.head;
    this.eyes = [];
    const lidGeo = (upper) => {
      const r = EYE.r, rho = 0.27, Ro = r + 2 * rho, Rm = r + rho;
      const sph = new THREE.SphereGeometry(Ro, 40, 16, 0, Math.PI * 2, upper ? 0 : Math.PI / 2 - 0.06, Math.PI / 2 + 0.06);
      const tor = new THREE.TorusGeometry(Rm, rho, 12, 48); tor.rotateX(Math.PI / 2);
      return mergeGeos([sph, tor]);
    };
    const lidMat = toonMaterial({ color: C.lid, steps: 3, shade: 0x6d5fc4, shadeSat: 0.34, rimStrength: 0.9, term: 0.3, scales: 0.5, scaleDepth: 0.25, scaleLine: 0.25 });
    for (const s of [1, -1]) {
      const piv = new THREE.Group();
      piv.position.set(EYE.x * s - hb[0], EYE.y - hb[1], EYE.z - hb[2]);
      const dir = EYE_DIR.clone(); dir.x *= s;
      piv.quaternion.setFromUnitVectors(V(0, 0, 1), dir);
      this.B.head.add(piv);
      const em = eyeMaterial({ iris: 0xd9a01e, pupil: 0x150c08, sclera: 0xfff7e6, irisSize: 0.52, pupilSize: 0.44, ring: 0.5, catchlight: 0.9, lid: 0, lidColor: C.lid });
      const eye = new THREE.Mesh(new THREE.SphereGeometry(EYE.r, 48, 32), em);
      eye.castShadow = false; eye.receiveShadow = true;
      piv.add(eye);
      outline(eye, { px: 2.0, color: 0x1a1220 });
      const up = new THREE.Group(), lo = new THREE.Group();
      const tiltU = new THREE.Group(), tiltL = new THREE.Group();
      tiltU.rotation.z = -0.13 * s; tiltL.rotation.z = 0.06 * s;
      piv.add(tiltU, tiltL); tiltU.add(up); tiltL.add(lo);
      const lu = new THREE.Mesh(lidGeo(true), lidMat), ll = new THREE.Mesh(lidGeo(false), lidMat);
      for (const m of [lu, ll]) { m.castShadow = false; m.receiveShadow = true; outline(m, { px: 2.3, color: 0x1a1220 }); }
      up.add(lu); lo.add(ll);
      this.eyes.push({ s, piv, eye, mat: em, up, lo });
    }
  }

  // ------------------------------------------------------------------------------------------------ animation
  tailRest(t, S, i, walk, ph) {
    const RY = [0, -2, -5, -9, -13, -16, -18, -18, -16, -12, -6, 1, 8, 15, 22, 28];
    const RP = [-14, -24, -30, -31, -27, -19, -10, -5, -5, -5, -5, -4, -3, -1, 5, 13];
    const k = i / (NT - 1);
    const amp = (3 + 9 * ss(0.4, 1, k)) * (1 + 0.6 * smooth(9.4, 11.5, t));
    let yaw = RY[i] + amp * Math.sin(t * 1.25 - i * 0.42) * ss(0.15, 0.6, k);
    let pitch = RP[i] + 1.2 * Math.sin(t * 0.9 - i * 0.3) * k + 4 * ss(0.8, 1, k) * Math.sin(t * 1.7 - i * 0.6);
    if (walk > 0) { yaw += walk * 7 * Math.sin(ph - i * 0.32); pitch += walk * 2 * Math.cos(2 * ph - i * 0.3); }
    return [yaw * DEG, pitch * DEG];
  }

  tailFlick(t, i) {
    const tau = t - i * this.fix.delta;
    const yaw = spline(FLICK_YAW, tau) * DEG + this.fix.yaw;
    const pitch = spline(FLICK_PITCH, tau) * DEG + this.fix.pitch - 6 * DEG * Math.pow(i / (NT - 1), 2) * (1 - smooth(12.4, 12.6, tau));
    return [yaw, pitch];
  }

  pose(t, S) {
    const B = this.B, e = new THREE.Euler();
    for (const [name, parent, p] of this.defs) { const pp = parent ? this.bindP[parent] : [0, 0, 0]; B[name].position.set(p[0] - pp[0], p[1] - pp[1], p[2] - pp[2]); B[name].quaternion.identity(); }
    const setR = (name, x, y, z) => B[name].quaternion.setFromEuler(e.set(x * DEG, y * DEG, z * DEG, 'YXZ'));
    // ---- the walk-off: turn to the east-inland, then a slow lumbering walk
    const turn = S.turn ?? 0;
    const heading = 1.25 * turn;
    const walk = smooth(18.6, 19.3, t);
    const ph = 2 * Math.PI * (t - 18.6) / 1.75;
    const tau = t - 18.8, vW = 8.5, rW = 0.9;
    const d = tau <= 0 ? 0 : tau < rW ? (vW * tau * tau) / (2 * rW) : vW * (tau - rW / 2);
    this.mover.rotation.set(0, heading, 0);
    this.mover.position.set(Math.sin(1.25) * d, 0, Math.cos(1.25) * d);
    // ---- idle
    const br = Math.sin((t * 2 * Math.PI) / 4.4);
    const sway = Math.sin((t * 2 * Math.PI) / 7.3 + 0.6);
    const fl = (x) => spline([[12.25, 0], [12.32, -2], [12.45, -9], [12.6, 16], [12.72, 19], [12.9, 12], [13.6, 0]], x);
    const hipYaw = fl(t) + 3 * walk * Math.sin(ph);
    const hipRoll = 0.7 * sway + 2.4 * walk * Math.sin(ph);
    const hipPitch = 1.0 + 1.5 * walk;
    setR('hips', hipPitch, hipYaw, hipRoll);
    B.hips.position.y += -0.35 * walk * (1 - Math.cos(2 * ph)) * 0.5 + 0.12 * br;
    for (const [L, sg] of [['L', 1], ['R', -1]]) {
      const f = Math.sin(ph + (sg < 0 ? Math.PI : 0)), sw = Math.cos(ph + (sg < 0 ? Math.PI : 0));
      const swing = -15 * walk * f;
      const knee = 26 * walk * Math.pow(Math.max(0, sw), 1.4) + 2 + 0.6 * br;
      setR('thigh' + L, swing - hipPitch - knee * 0.35, -hipYaw * 0.9, -hipRoll);
      setR('shin' + L, knee, 0, 0);
      setR('foot' + L, -knee * 0.62 - swing * 0.5 + hipPitch * 0.3, 0, 0);
    }
    setR('spine1', -0.4 - 0.3 * br, -hipYaw * 0.45, -hipRoll * 0.5);
    setR('spine2', -0.4 - 0.4 * br, -hipYaw * 0.35, -hipRoll * 0.3);
    setR('chest', 0.5 + 0.6 * br, -hipYaw * 0.1, -0.3 * sway);
    const talkU = S.anyway ?? 0;
    const shrug = Math.pow(Math.sin(Math.PI * inv(17.15, 18.25, t)), 2);
    const cam = this.ctx.camera.position;
    this.mover.updateMatrixWorld(true);
    const lc = this.mover.worldToLocal(this._t.copy(cam));
    const hp = this.bindP.head;
    const dx = lc.x - hp[0], dy = lc.y - (hp[1] + 3), dz = lc.z - hp[2];
    const yawC = Math.atan2(dx, dz) / DEG, pitC = Math.atan2(-dy, Math.hypot(dx, dz)) / DEG;
    const inF = S.shot === 'F' ? 1 - smooth(18.3, 18.8, t) : 0;
    const gl = S.glance ?? 0;
    const hw = 0.38 * gl + 0.12 * inF;
    const headYaw = 1.8 * Math.sin(t * 0.37 + 1.1) + clamp(yawC, -50, 50) * hw;
    const headPitch = -3 + 1.2 * Math.sin(t * 0.29) + clamp(pitC, -30, 30) * hw - 1.2 * br;
    const headRoll = 4.5 + 1.0 * Math.sin(t * 0.23 + 0.4) + 3 * shrug - 2 * gl;
    setR('neck', headPitch * 0.35, headYaw * 0.4, headRoll * 0.3);
    setR('head', headPitch * 0.65 + 0.5 * walk * Math.cos(2 * ph), headYaw * 0.6, headRoll * 0.7);
    let jaw = 0;
    if (S.talking) { const f = talkU * 3, k = Math.min(2, Math.floor(f)), v = f - k; jaw = [0.8, 1.0, 0.65][k] * Math.pow(Math.sin(Math.PI * v), 1.3); }
    setR('jaw', 13 * jaw, 0, 0);
    for (const [L, sg] of [['L', 1], ['R', -1]]) {
      const f = Math.sin(ph + (sg < 0 ? Math.PI : 0));
      setR('clav' + L, 0, 0, sg * (3.5 * shrug + 0.4 * br));
      setR('arm' + L, 2 + 1.2 * Math.sin(t * 0.8 + sg) + 7 * walk * f, 0, sg * (2.5 * shrug));
      setR('fore' + L, -4 - 10 * shrug - 3 * walk * Math.max(0, -f), sg * 8 * shrug, 0);
      setR('hand' + L, -6 * shrug, 0, sg * 6 * shrug);
    }
    // ---- the tail: absolute (body-frame) yaw/pitch per segment -> local rotations
    const env = smooth(12.26, 12.4, t) * (1 - smooth(12.8, 13.8, t));
    const qa = new THREE.Quaternion(), qPrev = B.hips.quaternion.clone(), qInv = new THREE.Quaternion();
    for (let i = 0; i < NT; i++) {
      let [y, p] = this.tailRest(t, S, i, walk, ph);
      if (env > 0) { const [fy, fp] = this.tailFlick(t, i); y = lerp(y, fy, env); p = lerp(p, fp, env); }
      qa.setFromEuler(e.set(p, y, 0, 'YXZ'));
      qInv.copy(qPrev).invert();
      B['tail' + i].quaternion.copy(qInv.multiply(qa));
      qPrev.copy(qa);
    }
    this.lids(t, S, talkU, gl, inF);
  }

  lids(t, S, talkU, gl, inF) {
    const blinkT = [2.7, 6.9, 10.75, 14.2, 16.35, 18.2];
    let bl = 0; for (const b of blinkT) bl = Math.max(bl, pulse((t - b) / 0.42));
    let up = 0.13 + 0.07 * gl - 0.1 * (S.talking ? Math.sin(Math.PI * talkU) : 0) - 0.04 * inF;
    let lo = 0.66 - 0.08 * gl;
    up = lerp(up, -0.82, bl); lo = lerp(lo, 0.5, bl * 0.6);
    for (const E of this.eyes) { E.up.rotation.x = -up; E.lo.rotation.x = lo; }
  }

  look(t, S) {
    const inF = S.shot === 'F' ? 1 - smooth(18.35, 18.75, t) : 0;
    const w = Math.max(S.glance ?? 0, inF);
    const cam = this.ctx.camera.position;
    for (const E of this.eyes) {
      const idle = new THREE.Vector2(-0.05 * E.s + 0.04 * Math.sin(t * 0.31), -0.12 + 0.02 * Math.sin(t * 0.5));
      let lk = idle;
      if (w > 0) {
        const p = E.piv.worldToLocal(this._t.copy(cam)).normalize();
        const lon = clamp(Math.atan2(p.x, p.z), -0.55, 0.55), lat = clamp(Math.asin(clamp(p.y, -1, 1)), -0.45, 0.4);
        lk = idle.clone().lerp(new THREE.Vector2(lon, lat), w);
      }
      E.mat.userData.uniforms.look.value.copy(lk);
    }
  }

  // solve the flick once: offsets + spread so the TIP sits exactly on the ape's chest at T.hit
  solveFlick() {
    const S = state(T.hit);
    const G = V(...LAYOUT.apeChest), tip = V(0, 0, 0), base = V(0, 0, 0);
    const yp = (v) => [Math.atan2(-v.x, -v.z), Math.atan2(v.y, Math.hypot(v.x, v.z))];
    let dPrev = null, ePrev = null, err = 0;
    for (let it = 0; it < 60; it++) {
      this.pose(T.hit, S); this.root.updateMatrixWorld(true);
      this.B['tail' + NT].getWorldPosition(tip); this.B.tail0.getWorldPosition(base);
      const Cv = tip.clone().sub(base), Dv = G.clone().sub(base);
      const [cy, cp] = yp(Cv), [dy, dp] = yp(Dv);
      this.fix.yaw += wrapA(dy - cy); this.fix.pitch += dp - cp;
      const e = Cv.length() - Dv.length();
      const d0 = this.fix.delta;
      if (ePrev === null || Math.abs(d0 - dPrev) < 1e-7) this.fix.delta = d0 * (e > 0 ? 1.1 : 0.9);
      else { const slope = (e - ePrev) / (d0 - dPrev); this.fix.delta = clamp(slope < 0 ? d0 - e / slope : d0 * (e > 0 ? 1.1 : 0.9), 0.0015, 0.03); }
      dPrev = d0; ePrev = e;
      err = tip.distanceTo(G);
      if (err < 0.02) break;
    }
    this.pose(T.hit, S); this.root.updateMatrixWorld(true);
    this.B['tail' + NT].getWorldPosition(tip);
    this.hitError = tip.distanceTo(G);
    console.log(`[film] lizard_d: ${this.vertexCount} verts; flick solved, tip error ${this.hitError.toFixed(3)} m, yaw ${(this.fix.yaw / DEG).toFixed(1)}°, pitch ${(this.fix.pitch / DEG).toFixed(1)}°, delta ${this.fix.delta.toFixed(4)} s`);
  }

  update(t, S) {
    this.pose(t, S);
    this.root.updateMatrixWorld(true);
    this.look(t, S);
  }

  // ------------------------------------------------------------------------------------------------ interface
  joint(name, target = new THREE.Vector3()) {
    this.root.updateMatrixWorld(true);
    const at = (bone, p) => { const b = this.bindP[bone]; return target.set(p[0] - b[0], p[1] - b[1], p[2] - b[2]).applyMatrix4(this.B[bone].matrixWorld); };
    switch (name) {
      case 'head': return at('head', H(0, 58, 8.5));
      case 'mouth': return at('head', H(0, 53.5, 17.2));
      case 'eyeL': return this.eyes[0].piv.getWorldPosition(target);
      case 'eyeR': return this.eyes[1].piv.getWorldPosition(target);
      case 'chest': return at('chest', [0, 41, 12.5]);
      case 'back': return at('chest', [0, 41, -6]);
      case 'tailTip': return this.B['tail' + NT].getWorldPosition(target);
      case 'tailMid': return this.B['tail' + NT / 2].getWorldPosition(target);
      case 'footL': return at('footL', [10, 0, 1]);
      case 'footR': return at('footR', [-10, 0, 1]);
      case 'handL': return at('handL', [15.3, 21, 12.5]);
      case 'handR': return at('handR', [-15.3, 21, 12.5]);
      default: return at('chest', [0, 41, 12.5]);
    }
  }

  bounds() {
    this.root.updateMatrixWorld(true);
    return { center: this.mover.localToWorld(new THREE.Vector3(0, 32, -6)), radius: 44, height: LIZARD.height };
  }
}

function mergeGeos(list) {
  const P = [], N = [], I = []; let base = 0;
  for (const g of list) {
    const p = g.attributes.position, n = g.attributes.normal;
    for (let k = 0; k < p.count; k++) { P.push(p.getX(k), p.getY(k), p.getZ(k)); N.push(n.getX(k), n.getY(k), n.getZ(k)); }
    if (g.index) for (let k = 0; k < g.index.count; k++) I.push(base + g.index.getX(k)); else for (let k = 0; k < p.count; k++) I.push(base + k);
    base += p.count;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  g.setIndex(I);
  return g;
}