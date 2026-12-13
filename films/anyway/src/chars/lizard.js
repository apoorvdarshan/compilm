// The giant lizard (our own design): a chunky, round, cute-deadpan kaiju, 64 m tall with a 78 m tail.
// Built once from signed distance fields (three meshes: body, head at high resolution, tail), merged into ONE
// SkinnedMesh (vertex colours, toon material + outline). Every pose is a pure function of film time t and S.
// joint(): head, mouth, eyeL, eyeR, chest, back, tailTip, tailMid, tailBase, footL, footR, handL, handR (L = -x side, as in the placeholders).
import * as THREE from 'three';
import { toonMaterial, outline } from './toon.js';
import { ellipsoid, roundCone, sphere, smin, smax } from '../lib/sdf.js';
import { LAYOUT, LIZARD, T, state, clamp, smooth, lerp } from '../story.js';

const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

// Catmull-Rom through [[t, v], ...] (non-uniform times): C1, so the tail keeps its speed through the hit key
function cr(ks, t) {
  const n = ks.length;
  if (t <= ks[0][0]) return ks[0][1];
  if (t >= ks[n - 1][0]) return ks[n - 1][1];
  let i = 0; while (t > ks[i + 1][0]) i++;
  const [t1, p1] = ks[i], [t2, p2] = ks[i + 1];
  const [t0, p0] = i > 0 ? ks[i - 1] : [t1 - (t2 - t1), p1];
  const [t3, p3] = i + 2 < n ? ks[i + 2] : [t2 + (t2 - t1), p2];
  const u = (t - t1) / (t2 - t1), dt = t2 - t1;
  const m1 = ((p2 - p0) / (t2 - t0)) * dt, m2 = ((p3 - p1) / (t3 - t1)) * dt;
  const u2 = u * u, u3 = u2 * u;
  return (2 * u3 - 3 * u2 + 1) * p1 + (u3 - 2 * u2 + u) * m1 + (-2 * u3 + 3 * u2) * p2 + (u3 - u2) * m2;
}
// cheap smooth value noise (deterministic)
function hash3(x, y, z) { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); }
function vnoise(x, y, z) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z), xf = x - xi, yf = y - yi, zf = z - zi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf), w = zf * zf * (3 - 2 * zf);
  const L = (a, b, t) => a + (b - a) * t;
  return L(L(L(hash3(xi, yi, zi), hash3(xi + 1, yi, zi), u), L(hash3(xi, yi + 1, zi), hash3(xi + 1, yi + 1, zi), u), v),
    L(L(hash3(xi, yi, zi + 1), hash3(xi + 1, yi, zi + 1), u), L(hash3(xi, yi + 1, zi + 1), hash3(xi + 1, yi + 1, zi + 1), u), v), w);
}

// ---------- SDF parts with bounding boxes, bucketed so each point only evaluates nearby parts ----------
const TAU = 5;
const boxE = (cx, cy, cz, rx, ry, rz) => [cx - rx, cy - ry, cz - rz, cx + rx, cy + ry, cz + rz];
const boxC = (a, b, r1, r2) => { const r = Math.max(r1, r2); return [Math.min(a[0], b[0]) - r, Math.min(a[1], b[1]) - r, Math.min(a[2], b[2]) - r, Math.max(a[0], b[0]) + r, Math.max(a[1], b[1]) + r, Math.max(a[2], b[2]) + r]; };
function E(c, r, k, tag, bw, extra = {}) { return { f: ellipsoid(c[0], c[1], c[2], r[0], r[1], r[2]), box: boxE(c[0], c[1], c[2], r[0], r[1], r[2]), k, tag, bw, ...extra }; }
function RC(a, b, r1, r2, k, tag, bw, extra = {}) { return { f: roundCone(a[0], a[1], a[2], b[0], b[1], b[2], r1, r2), box: boxC(a, b, r1, r2), k, tag, bw, ...extra }; }
function SP(c, r, k, tag, bw, extra = {}) { return { f: sphere(c[0], c[1], c[2], r), box: boxE(c[0], c[1], c[2], r, r, r), k, tag, bw, ...extra }; }

function makeField(parts, carvers, post, clip) {
  const all = [...parts, ...carvers, ...post];
  const mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
  for (const p of all) for (let a = 0; a < 3; a++) { mn[a] = Math.min(mn[a], p.box[a] - TAU); mx[a] = Math.max(mx[a], p.box[a + 3] + TAU); }
  const BS = 3, nb = [0, 1, 2].map((a) => Math.max(1, Math.ceil((mx[a] - mn[a]) / BS)));
  const buckets = new Array(nb[0] * nb[1] * nb[2]);
  for (let k = 0; k < nb[2]; k++) for (let j = 0; j < nb[1]; j++) for (let i = 0; i < nb[0]; i++) {
    const b0 = [mn[0] + i * BS, mn[1] + j * BS, mn[2] + k * BS];
    const near = (p) => { let d2 = 0; for (let a = 0; a < 3; a++) { const lo = b0[a], hi = b0[a] + BS; const g = Math.max(p.box[a] - hi, lo - p.box[a + 3], 0); d2 += g * g; } return d2 < TAU * TAU; };
    buckets[i + nb[0] * (j + nb[1] * k)] = { p: parts.filter(near), c: carvers.filter(near), q: post.filter(near) };
  }
  const bucket = (x, y, z) => {
    const i = Math.min(nb[0] - 1, Math.max(0, Math.floor((x - mn[0]) / BS))), j = Math.min(nb[1] - 1, Math.max(0, Math.floor((y - mn[1]) / BS))), k = Math.min(nb[2] - 1, Math.max(0, Math.floor((z - mn[2]) / BS)));
    return buckets[i + nb[0] * (j + nb[1] * k)];
  };
  const union = (x, y, z, b) => { let d = 1e9; for (const p of b.p) d = smin(d, p.f(x, y, z), p.k); return d > 1e8 ? TAU : d; };
  const F = (x, y, z) => {
    const b = bucket(x, y, z);
    let d = union(x, y, z, b);
    for (const c of b.c) d = smax(d, -c.f(x, y, z), c.k);
    for (const q of b.q) d = smin(d, q.f(x, y, z), q.k);
    if (clip) d = Math.max(d, clip(x, y, z));
    return d;
  };
  F.bucket = bucket; F.union = union;
  return F;
}

// ---------- narrow-band surface nets: only cells near the surface are evaluated finely ----------
function meshNarrow(F, min, max, h) {
  const [x0, y0, z0] = min;
  const nx = Math.ceil((max[0] - x0) / h) + 1, ny = Math.ceil((max[1] - y0) / h) + 1, nz = Math.ceil((max[2] - z0) / h) + 1;
  const C = 4, NX = Math.ceil((nx - 1) / C), NY = Math.ceil((ny - 1) / C), NZ = Math.ceil((nz - 1) / C);
  const cnx = NX + 1, cny = NY + 1, cnz = NZ + 1;
  const ci = (I, n) => Math.min(I * C, n - 1);
  const VC = new Float32Array(cnx * cny * cnz);
  for (let K = 0; K < cnz; K++) for (let J = 0; J < cny; J++) for (let I = 0; I < cnx; I++) VC[I + cnx * (J + cny * K)] = F(x0 + ci(I, nx) * h, y0 + ci(J, ny) * h, z0 + ci(K, nz) * h);
  const thr = 1.2 * C * h;
  const active = new Uint8Array(NX * NY * NZ);
  const N = nx * ny * nz;
  const V = new Float32Array(N), done = new Uint8Array(N);
  const idx = (i, j, k) => i + nx * (j + ny * k);
  const act = [];
  for (let K = 0; K < NZ; K++) for (let J = 0; J < NY; J++) for (let I = 0; I < NX; I++) {
    let pos = false, neg = false, near = false;
    for (let c = 0; c < 8; c++) { const v = VC[(I + (c & 1)) + cnx * ((J + ((c >> 1) & 1)) + cny * (K + ((c >> 2) & 1)))]; if (v < 0) neg = true; else pos = true; if (Math.abs(v) < thr) near = true; }
    if ((pos && neg) || near) { active[I + NX * (J + NY * K)] = 1; act.push(I, J, K); }
  }
  for (let a = 0; a < act.length; a += 3) {
    const I = act[a], J = act[a + 1], K = act[a + 2];
    for (let k = K * C; k <= Math.min((K + 1) * C, nz - 1); k++) for (let j = J * C; j <= Math.min((J + 1) * C, ny - 1); j++) for (let i = I * C; i <= Math.min((I + 1) * C, nx - 1); i++) {
      const id = idx(i, j, k); if (done[id]) continue; done[id] = 1; V[id] = F(x0 + i * h, y0 + j * h, z0 + k * h);
    }
  }
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const id = idx(i, j, k); if (done[id]) continue;
    const v = VC[Math.round(i / C) + cnx * (Math.round(j / C) + cny * Math.round(k / C))];
    V[id] = v < 0 ? -thr * 2 : thr * 2;
  }
  const cx = nx - 1, cy = ny - 1, cz = nz - 1;
  const cell = new Int32Array(cx * cy * cz).fill(-1);
  const pos = [];
  const CO = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]];
  const ED = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  const v = new Float32Array(8);
  for (let a = 0; a < act.length; a += 3) {
    const I = act[a], J = act[a + 1], K = act[a + 2];
    for (let k = K * C; k < Math.min((K + 1) * C, cz); k++) for (let j = J * C; j < Math.min((J + 1) * C, cy); j++) for (let i = I * C; i < Math.min((I + 1) * C, cx); i++) {
      let mask = 0;
      for (let c = 0; c < 8; c++) { v[c] = V[idx(i + CO[c][0], j + CO[c][1], k + CO[c][2])]; if (v[c] < 0) mask |= 1 << c; }
      if (mask === 0 || mask === 255) continue;
      let px = 0, py = 0, pz = 0, n = 0;
      for (const [e0, e1] of ED) {
        if ((v[e0] < 0) === (v[e1] < 0)) continue;
        const t = v[e0] / (v[e0] - v[e1]);
        px += CO[e0][0] + t * (CO[e1][0] - CO[e0][0]); py += CO[e0][1] + t * (CO[e1][1] - CO[e0][1]); pz += CO[e0][2] + t * (CO[e1][2] - CO[e0][2]); n++;
      }
      cell[i + cx * (j + cy * k)] = pos.length / 3;
      pos.push(x0 + (i + px / n) * h, y0 + (j + py / n) * h, z0 + (k + pz / n) * h);
    }
  }
  const tri = [];
  const cc = (i, j, k) => (i < 0 || j < 0 || k < 0 || i >= cx || j >= cy || k >= cz ? -1 : cell[i + cx * (j + cy * k)]);
  const quad = (a, b, c, d, flip) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; if (flip) tri.push(a, c, b, a, d, c); else tri.push(a, b, c, a, c, d); };
  for (let a = 0; a < act.length; a += 3) {
    const I = act[a], J = act[a + 1], K = act[a + 2];
    for (let k = K * C; k < Math.min((K + 1) * C, nz); k++) for (let j = J * C; j < Math.min((J + 1) * C, ny); j++) for (let i = I * C; i < Math.min((I + 1) * C, nx); i++) {
      const s0 = V[idx(i, j, k)] < 0;
      if (i + 1 < nx && s0 !== (V[idx(i + 1, j, k)] < 0)) quad(cc(i, j - 1, k - 1), cc(i, j, k - 1), cc(i, j, k), cc(i, j - 1, k), s0);
      if (j + 1 < ny && s0 !== (V[idx(i, j + 1, k)] < 0)) quad(cc(i - 1, j, k - 1), cc(i - 1, j, k), cc(i, j, k), cc(i, j, k - 1), s0);
      if (k + 1 < nz && s0 !== (V[idx(i, j, k + 1)] < 0)) quad(cc(i - 1, j - 1, k), cc(i, j - 1, k), cc(i, j, k), cc(i - 1, j, k), s0);
    }
  }
  const nor = new Float32Array(pos.length), e = h * 0.5;
  for (let p = 0; p < pos.length; p += 3) {
    const x = pos[p], y = pos[p + 1], z = pos[p + 2];
    const gx = F(x + e, y, z) - F(x - e, y, z), gy = F(x, y + e, z) - F(x, y - e, z), gz = F(x, y, z + e) - F(x, y, z - e);
    const l = Math.hypot(gx, gy, gz) || 1; nor[p] = gx / l; nor[p + 1] = gy / l; nor[p + 2] = gz / l;
  }
  for (let t = 0; t < tri.length; t += 3) {
    const a = tri[t] * 3, b = tri[t + 1] * 3, c = tri[t + 2] * 3;
    const ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2], wx = pos[c] - pos[a], wy = pos[c + 1] - pos[a + 1], wz = pos[c + 2] - pos[a + 2];
    const fx = uy * wz - uz * wy, fy = uz * wx - ux * wz, fz = ux * wy - uy * wx;
    if (fx * (nor[a] + nor[b] + nor[c]) + fy * (nor[a + 1] + nor[b + 1] + nor[c + 1]) + fz * (nor[a + 2] + nor[b + 2] + nor[c + 2]) < 0) { const tmp = tri[t + 1]; tri[t + 1] = tri[t + 2]; tri[t + 2] = tmp; }
  }
  return { pos: new Float32Array(pos), nor, tri };
}

// march from a point inside along a direction to the surface of F
function marchOut(F, p, d, maxDist = 30) {
  let a = 0, b = 0;
  for (let s = 0; s < maxDist; s += 0.1) { if (F(p[0] + d[0] * s, p[1] + d[1] * s, p[2] + d[2] * s) > 0) { b = s; break; } a = s; }
  for (let i = 0; i < 24; i++) { const m = (a + b) / 2; if (F(p[0] + d[0] * m, p[1] + d[1] * m, p[2] + d[2] * m) > 0) b = m; else a = m; }
  const s = (a + b) / 2; return [p[0] + d[0] * s, p[1] + d[1] * s, p[2] + d[2] * s];
}
// ---------- the design: bind pose, root at the feet, facing +z, y up (metres). 'L' = -x side (project convention) ----------
const TAIL_N = 16, TAIL_SEG = LIZARD.tail / TAIL_N, TAIL_Y = 16, TAIL_Z0 = -6;
const R_EYE = 2.25;
// mesh cell sizes (metres): ~250k vertices in all; normals come from the field, so smooth shading doesn't depend on them
const RES = { body: 0.33, head: 0.15, tail: 0.38 }, LID_H = 0.1;
const SUN_EDGE = 0.12, RIM_W = 0.7;
const BONE_DEFS = [
  ['root', null, [0, 0, 0]], ['pelvis', 'root', [0, 21, -1]], ['spine1', 'pelvis', [0, 28, 0]], ['spine2', 'spine1', [0, 34, 1]],
  ['chest', 'spine2', [0, 40.5, 2]], ['neck', 'chest', [0, 47, 3]], ['head', 'neck', [0, 53.5, 4]], ['jaw', 'head', [0, 52.6, 4.6]],
  ['belly', 'spine1', [0, 26, 8]],
];
for (const [s, n] of [[-1, 'L'], [1, 'R']]) {
  BONE_DEFS.push(['clav' + n, 'chest', [s * 5, 42.5, 3]], ['arm' + n, 'clav' + n, [s * 10.2, 41.6, 4.4]], ['fore' + n, 'arm' + n, [s * 12.7, 35.6, 7.4]], ['hand' + n, 'fore' + n, [s * 11.8, 31.9, 11.2]]);
  BONE_DEFS.push(['thigh' + n, 'pelvis', [s * 8.5, 19, -0.5]], ['shin' + n, 'thigh' + n, [s * 9.6, 10, 2.5]], ['foot' + n, 'shin' + n, [s * 9.6, 3.4, 0.6]]);
}
for (let i = 0; i < TAIL_N; i++) BONE_DEFS.push(['tail' + i, i ? 'tail' + (i - 1) : 'pelvis', [0, TAIL_Y, TAIL_Z0 - i * TAIL_SEG]]);
BONE_DEFS.push(['tailEnd', 'tail' + (TAIL_N - 1), [0, TAIL_Y, TAIL_Z0 - LIZARD.tail]]);
const BONE_POS = Object.fromEntries(BONE_DEFS.map((b) => [b[0], b[2]]));

// skin weights
const SPINE_K = [['pelvis', 22], ['spine1', 28], ['spine2', 34], ['chest', 40.5], ['neck', 47.5], ['head', 53.5]];
function spineW(y) {
  if (y <= SPINE_K[0][1]) return [['pelvis', 1]];
  for (let i = 0; i < SPINE_K.length - 1; i++) { const [a, ya] = SPINE_K[i], [b, yb] = SPINE_K[i + 1]; if (y <= yb) { const f = (y - ya) / (yb - ya); return [[a, 1 - f], [b, f]]; } }
  return [['head', 1]];
}
function tailW(z) {
  const s = TAIL_Z0 - z, out = [];
  const c = (i) => TAIL_SEG * (i + 0.5);
  if (s <= c(-1)) return [['pelvis', 1]];
  if (s >= c(TAIL_N - 1)) return [['tail' + (TAIL_N - 1), 1]];
  for (let i = -1; i < TAIL_N; i++) { const w = 1 - Math.abs(s - c(i)) / TAIL_SEG; if (w > 0) out.push([i < 0 ? 'pelvis' : 'tail' + i, w]); }
  return out;
}
const one = (n) => () => [[n, 1]];
const bySpine = (x, y) => spineW(y);
const byTail = (x, y, z) => tailW(z);

// tail radius along its length s (0 = root at z = -6)
const TR = [[-8, 10.4], [0, 9.6], [12, 8.1], [24, 6.6], [36, 5.2], [48, 3.9], [60, 2.8], [70, 1.9], [78, 1.05]];
function tailR(s) {
  if (s <= TR[0][0]) return TR[0][1];
  for (let i = 0; i < TR.length - 1; i++) if (s <= TR[i + 1][0]) { const f = (s - TR[i][0]) / (TR[i + 1][0] - TR[i][0]); return TR[i][1] + (TR[i + 1][1] - TR[i][1]) * f; }
  return TR[TR.length - 1][1];
}
// a soft rounded scute (flattened sideways), base buried along -n, tip along +n
function scute(base, n, hgt, r, k, bw, extra = {}) {
  const a = [base[0] - n[0] * 1.2, base[1] - n[1] * 1.2, base[2] - n[2] * 1.2], b = [base[0] + n[0] * hgt, base[1] + n[1] * hgt, base[2] + n[2] * hgt];
  const rc = roundCone(a[0], a[1], a[2], b[0], b[1], b[2], r, Math.max(0.35, r * 0.3)), sq = 1.45;
  return { f: (x, y, z) => rc(x * sq, y, z) / sq, box: boxC(a, b, r, r), k, tag: 'scute', bw, sc: { a: base, n, hgt }, ...extra };
}

function bodyParts() {
  const P = [];
  // torso: a chunky pear
  P.push(E([0, 20.5, -2], [14.8, 10.5, 13.2], 6, 'skin', bySpine, { region: 'body' }));
  P.push(E([0, 27.5, 2.6], [13.8, 12.8, 13.4], 6, 'skin', (x, y, z) => { const wb = sstep(4, 10, z) * sstep(16, 22, y) * (1 - sstep(32, 38, y)) * 0.7; return [...spineW(y).map(([b, w]) => [b, w * (1 - wb)]), ['belly', wb]]; }, { region: 'body' }));
  P.push(RC([0, 31, 0], [0, 41.5, 2.4], 12.4, 9.4, 6, 'skin', bySpine, { region: 'body' }));
  P.push(E([0, 41.8, 2.2], [10.8, 4.4, 8.2], 5, 'skin', (x, y) => { const wc = sstep(4, 10, Math.abs(x)) * 0.6; return [...spineW(y).map(([b, w]) => [b, w * (1 - wc)]), [x < 0 ? 'clavL' : 'clavR', wc]]; }, { region: 'body' }));
  // neck (shrinks inside the head mesh above y = 49)
  const nk = roundCone(0, 42.5, 2.6, 0, 51.5, 4.2, 8.7, 6.7);
  P.push({ f: (x, y, z) => nk(x, y, z) + 0.55 * sstep(47.5, 50, y), box: boxC([0, 42.5, 2.6], [0, 51.5, 4.2], 8.7, 8.7), k: 4, tag: 'skin', bw: bySpine, region: 'body' });
  // tail stub (the tail mesh covers it from z = -9 back)
  const st = roundCone(0, TAIL_Y, -2, 0, TAIL_Y, -16, 9.9, 8.0);
  P.push({ f: (x, y, z) => st(x, y, z) + 0.55 * sstep(-9, -12.5, z), box: boxC([0, TAIL_Y, -2], [0, TAIL_Y, -16], 9.9, 9.9), k: 4, tag: 'skin', bw: byTail, region: 'tail' });
  for (const [s, n] of [[-1, 'L'], [1, 'R']]) {
    // legs: big thighs, short shins, round feet with three toes and pale claws
    P.push(E([s * 9.2, 16.5, 0.2], [7.9, 8.8, 8.6], 4, 'skin', one('thigh' + n), { region: 'leg' }));
    P.push(RC([s * 8.5, 19, -0.5], [s * 9.6, 10, 2.5], 7.4, 5.8, 3, 'skin', one('thigh' + n), { region: 'leg' }));
    P.push(RC([s * 9.6, 10, 2.5], [s * 9.6, 3.4, 0.6], 5.8, 4.5, 2.5, 'skin', one('shin' + n), { region: 'leg' }));
    P.push(E([s * 9.8, 2.4, 3.2], [5.1, 2.5, 6.6], 2.2, 'skin', one('foot' + n), { region: 'foot' }));
    P.push(E([s * 9.6, 2.3, -2.2], [4.2, 2.3, 3.6], 1.8, 'skin', one('foot' + n), { region: 'foot' }));
    for (const o of [-1, 0, 1]) {
      const ang = o * 0.32 + s * 0.12, dx = Math.sin(ang), dz = Math.cos(ang);
      const a = [s * 9.8 + o * 2.4, 2.0, 6.0], b = [a[0] + dx * 4.6, 1.45, a[2] + dz * 4.6];
      P.push(RC(a, b, 1.95, 1.6, 0.9, 'skin', one('foot' + n), { region: 'foot' }));
      const c0 = [b[0] + dx * 0.9, 1.25, b[2] + dz * 0.9], c1 = [b[0] + dx * 2.2, 0.55, b[2] + dz * 2.2];
      P.push(RC(c0, c1, 1.05, 0.38, 0.3, 'claw', one('foot' + n), { region: 'foot' }));
    }
    // small arms
    P.push(RC([s * 9.6, 42, 4.2], [s * 12.7, 35.6, 7.4], 3.5, 2.7, 2.2, 'skin', one('arm' + n), { region: 'arm' }));
    P.push(RC([s * 12.7, 35.6, 7.4], [s * 11.8, 31.9, 11.2], 2.7, 2.25, 1.2, 'skin', one('fore' + n), { region: 'arm' }));
    P.push(E([s * 11.6, 31.0, 12.3], [1.95, 1.65, 2.05], 1.0, 'skin', one('hand' + n), { region: 'arm' }));
    for (const o of [-1, 0, 1]) {
      const a = [s * 11.6 + o * 1.0, 30.6, 13.2], b = [s * 11.6 + o * 1.35, 29.4, 14.6];
      P.push(RC(a, b, 0.75, 0.6, 0.4, 'skin', one('hand' + n), { region: 'arm' }));
      P.push(RC([b[0], 29.2, 14.9], [b[0] + o * 0.15, 28.5, 15.5], 0.5, 0.18, 0.15, 'claw', one('hand' + n), { region: 'arm' }));
    }
  }
  return P;
}
// back scutes (body mesh): positions found on the surface by marching outward
function bodyScutes(F) {
  const list = [[50.2, 0.55, 2.3, 1.55], [46.6, 0.42, 3.0, 2.0], [43.0, 0.34, 3.7, 2.4], [39.2, 0.3, 4.4, 2.75], [35.2, 0.28, 5.0, 3.0], [31.2, 0.3, 5.2, 3.1], [27.2, 0.36, 5.0, 3.0], [23.4, 0.5, 4.6, 2.85], [20.0, 0.75, 4.2, 2.7]];
  return list.map(([y, up, hgt, r]) => {
    const d = new THREE.Vector3(0, up, -1).normalize(), n = new THREE.Vector3(0, up + 0.35, -1).normalize();
    const base = marchOut(F, [0, y, 2], [d.x, d.y, d.z]);
    return scute(base, [n.x, n.y, n.z], hgt, r, 1.1, bySpine, { region: 'body' });
  });
}

function headParts() {
  const H = [], hb = one('head'), jb = one('jaw');
  H.push(E([0, 57.5, 4.2], [7.5, 6.5, 7.7], 3, 'skin', hb, { region: 'head', grp: 'head' }));
  H.push(E([0, 55.3, 10.9], [5.7, 4.25, 6.1], 3, 'skin', hb, { region: 'head', grp: 'head' }));
  H.push(RC([0, 58.4, 6], [0, 56.7, 13.2], 4.7, 3.5, 2.5, 'skin', hb, { region: 'head', grp: 'head' }));
  for (const s of [-1, 1]) {
    H.push(E([s * 5.0, 53.9, 6.2], [3.3, 3.4, 4.0], 2.5, 'skin', hb, { region: 'head', grp: 'head' }));
    H.push(E([s * 4.5, 59.35, 9.7], [3.0, 1.4, 2.6], 1.2, 'skin', hb, { region: 'head', grp: 'head' }));
  }
  // big chin / lower jaw
  H.push(E([0, 51.2, 8.2], [6.6, 3.0, 7.7], 2.5, 'skin', jb, { region: 'head', grp: 'head' }));
  H.push(E([0, 50.1, 12.1], [5.1, 2.9, 4.2], 2.0, 'skin', jb, { region: 'head', grp: 'head' }));
  H.push(RC([0, 49.4, 3.6], [0, 50.4, 9.0], 5.2, 4.1, 3.0, 'skin', jb, { region: 'head', grp: 'head' }));
  // neck stub inside the body's neck below y = 48
  const nk = roundCone(0, 42.5, 2.6, 0, 51.5, 4.2, 8.7, 6.7);
  H.push({ f: (x, y, z) => nk(x, y, z) + 0.55 * sstep(49, 46.5, y), box: boxC([0, 42.5, 2.6], [0, 51.5, 4.2], 8.7, 8.7), k: 4, tag: 'skin', bw: bySpine, region: 'neck', grp: 'neck' });
  return H;
}
function headCarvers(eyes, nostrils) {
  const C = [];
  C.push({ ...E([0, 52.55, 11.3], [5.7, 0.27, 6.1], 0.22, 'mouth', null), cut: 'mouth' });
  C.push({ ...E([0, 52.5, 9.3], [4.2, 1.2, 4.7], 0.4, 'mouth', null), cut: 'mouth' });
  for (const e of eyes) C.push({ ...SP(e, R_EYE + 0.16, 0.35, 'socket', null), cut: 'socket' });
  for (const n of nostrils) C.push({ ...SP(n, 0.5, 0.25, 'nostril', null), cut: 'nostril' });
  return C;
}
function headPost() {
  return [E([0, 51.75, 9.4], [3.1, 0.75, 3.9], 0.3, 'tongue', one('jaw'), { region: 'head', grp: 'head' })];
}
function headScutes(F) {
  return [[61.8, 0.95, 1.5, 1.05], [58.6, 0.5, 1.9, 1.35], [54.4, 0.35, 2.1, 1.45]].map(([y, up, hgt, r]) => {
    const d = new THREE.Vector3(0, up, -1).normalize(), n = new THREE.Vector3(0, up + 0.3, -1).normalize();
    const base = marchOut(F, [0, y, 4], [d.x, d.y, d.z]);
    return scute(base, [n.x, n.y, n.z], hgt, r, 0.8, y > 55 ? one('head') : bySpine, { region: 'head', grp: y > 55 ? 'head' : 'neck' });
  });
}
// the tail: a tapered, slightly flattened tube along -z, with soft scutes along the top
function tailParts() {
  const tube = (x, y, z) => {
    const s = TAIL_Z0 - z;
    if (s > LIZARD.tail) return Math.hypot(x, y - TAIL_Y, s - LIZARD.tail) - tailR(LIZARD.tail);
    const r = tailR(s);
    return Math.hypot(x / 1.06, (y - TAIL_Y) / 0.94) - r;
  };
  const P = [{ f: tube, box: [-11.5, TAIL_Y - 11, TAIL_Z0 - LIZARD.tail - 1.5, 11.5, TAIL_Y + 11, -2], k: 1, tag: 'skin', bw: byTail, region: 'tail' }];
  const S = [3, 8.5, 14, 19.5, 25, 30.5, 36, 41.5, 47, 52.5, 58, 63, 67.5, 71.5, 75];
  S.forEach((s, i) => {
    const r = tailR(s), u = i / (S.length - 1);
    const base = [0, TAIL_Y + r * 0.94, TAIL_Z0 - s];
    const n = new THREE.Vector3(0, 1, -0.3).normalize();
    P.push(scute(base, [n.x, n.y, n.z], lerp(4.1, 0.85, Math.pow(u, 0.85)), lerp(2.6, 0.6, Math.pow(u, 0.9)), 0.9, byTail, { region: 'tail' }));
  });
  return P;
}
// ---------- colours (sRGB hex -> linear via THREE.Color) ----------
const COL = {
  side: new THREE.Color(0x2f7d63), dorsal: new THREE.Color(0x1d5249), spot: new THREE.Color(0x174539),
  belly: new THREE.Color(0xaee0be), groove: new THREE.Color(0x7fb79c), tip: new THREE.Color(0xf4bb7e),
  claw: new THREE.Color(0xeee4c8), mouth: new THREE.Color(0x2a0b15), tongue: new THREE.Color(0x9c3a4e),
  socket: new THREE.Color(0x183a3a), nostril: new THREE.Color(0x12302f), sole: new THREE.Color(0x24585a),
};
const DORSAL = { body: V3(0, 0.25, -1).normalize(), neck: V3(0, 0.35, -1).normalize(), head: V3(0, 1, -0.35).normalize(), tail: V3(0, 1, 0), leg: V3(0, 0.2, -1).normalize(), foot: V3(0, 1, -0.2).normalize(), arm: V3(0, 0.6, -1).normalize() };

function skinAndColor(geo, F, parts, carvers, boneIndex, opts = {}) {
  const { pos, nor } = geo, nv = pos.length / 3;
  const si = new Uint16Array(nv * 4), sw = new Float32Array(nv * 4), col = new Float32Array(nv * 3);
  const c = new THREE.Color(), tmp = new THREE.Color();
  const sigma = 0.7;
  for (let v = 0; v < nv; v++) {
    const x = pos[v * 3], y = pos[v * 3 + 1], z = pos[v * 3 + 2], nx = nor[v * 3], ny = nor[v * 3 + 1], nz = nor[v * 3 + 2];
    const b = F.bucket(x, y, z);
    let dmin = 1e9, best = null;
    const plist = b.q.length ? [...b.p, ...b.q] : b.p;
    const ds = plist.map((p) => { const d = p.f(x, y, z); if (d < dmin) { dmin = d; best = p; } return d; });
    // bone weights: soft blend of the nearby parts' own weights
    const acc = new Map();
    plist.forEach((p, i) => {
      const g = ds[i] - dmin; if (g > 4 * sigma || !p.bw) return;
      const pw = Math.exp(-g / sigma);
      for (const [bn, w] of p.bw(x, y, z)) acc.set(bn, (acc.get(bn) ?? 0) + pw * w);
    });
    if (opts.mouth) { // split the head between skull and jaw along the mouth line
      const wh = (acc.get('head') ?? 0) + (acc.get('jaw') ?? 0);
      if (wh > 0) {
        const yb = z > 5.5 ? 52.55 : 52.55 - 0.55 * (5.5 - z), wd = (z > 5.5 ? 0.2 : 0.2 + 0.35 * (5.5 - z)) + 1.3 * sstep(5.1, 6.9, Math.abs(x));
        const jf = sstep(yb + wd, yb - wd, y);
        acc.set('head', wh * (1 - jf)); acc.set('jaw', wh * jf);
      }
    }
    const arr = [...acc.entries()].filter((e) => e[1] > 1e-4).sort((a, b2) => b2[1] - a[1]).slice(0, 4);
    const tot = arr.reduce((s, e) => s + e[1], 0) || 1;
    for (let k = 0; k < 4; k++) { si[v * 4 + k] = arr[k] ? boneIndex[arr[k][0]] : 0; sw[v * 4 + k] = arr[k] ? arr[k][1] / tot : 0; }
    // colour
    const region = best?.region ?? 'body';
    let tag = best?.tag ?? 'skin';
    if (carvers.length && tag !== 'tongue' && F.union(x, y, z, b) < -0.07) { // on a carved surface: which carver?
      let cm = 1e9, ct = 'mouth'; for (const cv of b.c) { const d = Math.abs(cv.f(x, y, z)); if (d < cm) { cm = d; ct = cv.cut; } } tag = ct;
    }
    const D = DORSAL[region] ?? DORSAL.body;
    const dors = sstep(-0.15, 0.85, nx * D.x + ny * D.y + nz * D.z) * (region === 'head' ? 0.45 : 1);
    c.copy(COL.side).lerp(COL.dorsal, dors);
    const spot = region === 'head' ? 0 : sstep(0.6, 0.7, vnoise(x * 0.3 + 11, y * 0.3, z * 0.3)) * sstep(0.25, 0.7, dors);
    c.lerp(COL.spot, spot * 0.75);
    if (region === 'body' || region === 'neck') {
      const W = y < 36 ? 9.6 : y < 46 ? lerp(9.6, 6.2, (y - 36) / 10) : lerp(6.2, 4.6, clamp((y - 46) / 5));
      const m = sstep(0.12, 0.5, nz) * (1 - sstep(W * 0.78, W, Math.abs(x))) * sstep(9, 12, y) * (1 - sstep(50, 52, y));
      if (m > 0) { const g = sstep(0.9, 0.985, Math.abs(Math.cos((Math.PI * (y - 9.4)) / 3.5))); tmp.copy(COL.belly).lerp(COL.groove, g * 0.65); c.lerp(tmp, m); }
    } else if (region === 'head') {
      const m = sstep(-0.2, -0.55, ny) * sstep(0, 3, z) * (1 - sstep(51.2, 51.9, y));
      if (m > 0) c.lerp(COL.belly, m * 0.95);
    } else if (region === 'tail') {
      const m = sstep(-0.25, -0.6, ny);
      if (m > 0) { const g = sstep(0.9, 0.985, Math.abs(Math.cos((Math.PI * (z + 4)) / 3.6))); tmp.copy(COL.belly).lerp(COL.groove, g * 0.6); c.lerp(tmp, m); }
    } else if (region === 'foot') {
      c.lerp(COL.sole, sstep(-0.3, -0.8, ny));
    }
    if (tag === 'scute' && best?.sc) {
      const { a, n, hgt } = best.sc; const u = ((x - a[0]) * n[0] + (y - a[1]) * n[1] + (z - a[2]) * n[2]) / hgt;
      c.copy(COL.dorsal).lerp(COL.tip, sstep(0.15, 1.0, u));
    } else if (tag === 'claw') c.copy(COL.claw).lerp(COL.dorsal, 0.25 * sstep(0.2, -0.6, ny));
    else if (tag === 'mouth') c.copy(COL.mouth);
    else if (tag === 'tongue') c.copy(COL.tongue);
    else if (tag === 'socket') c.copy(COL.socket);
    else if (tag === 'nostril') c.copy(COL.nostril);
    const grain = 0.94 + 0.12 * vnoise(x * 1.1, y * 1.1 + 5, z * 1.1);
    col[v * 3] = c.r * grain; col[v * 3 + 1] = c.g * grain; col[v * 3 + 2] = c.b * grain;
  }
  return { si, sw, col };
}

// heavy lids, in the eye's own frame (centre at the origin, looking along +z; the upper lid's margin sits on y = 0 before the
// blink rotation). Upper: a thick shell with a rolled, overhanging margin, a crease groove LID_CREASE above it and a fold that
// hangs over the crease. Lower: a thinner shell with a rounded rim.
const LID_IN = R_EYE + 0.03, LID_OUT = R_EYE + 0.34, LID_FOLD = 0.16, LID_CREASE = 0.72, LID_LIP = [R_EYE + 0.19, 0.23];
const LO_Y = -R_EYE * 0.72, LO_OUT = R_EYE + 0.24;
function lidField(upper) {
  if (upper) {
    const rg = Math.sqrt(LID_OUT * LID_OUT - LID_CREASE * LID_CREASE);
    return (x, y, z) => {
      const r = Math.hypot(x, y, z), rxz = Math.hypot(x, z);
      const Ro = LID_OUT + LID_FOLD * sstep(LID_CREASE - 0.05, LID_CREASE + 0.4, y);
      let d = Math.max(LID_IN - r, r - Ro);
      d = smax(d, -y, 0.1);
      d = smin(d, Math.hypot(rxz - LID_LIP[0], (y - 0.05) / 0.82) * 0.82 - LID_LIP[1], 0.1);
      d = smax(d, -(Math.hypot(rxz - rg, y - LID_CREASE) - 0.075), 0.05);
      return smax(d, -(z + R_EYE * 0.3), 0.25);
    };
  }
  const rr = Math.sqrt((R_EYE + 0.14) ** 2 - LO_Y * LO_Y);
  return (x, y, z) => {
    const r = Math.hypot(x, y, z);
    let d = Math.max(LID_IN - r, r - LO_OUT);
    d = smax(d, y - LO_Y, 0.1);
    d = smin(d, Math.hypot(Math.hypot(x, z) - rr, (y - LO_Y) / 0.88) * 0.88 - 0.16, 0.08);
    return smax(d, -(z + R_EYE * 0.3), 0.25);
  };
}
// lid colours: skin like the head around the eyes, a darker crown, an ink crease line and a dark lash line under the margin
function lidColors(m, upper) {
  const { pos } = m, n = pos.length / 3, col = new Float32Array(n * 3), c = new THREE.Color(), ink = new THREE.Color(0x0f2a2a);
  const rg = Math.sqrt(LID_OUT * LID_OUT - LID_CREASE * LID_CREASE);
  for (let v = 0; v < n; v++) {
    const x = pos[v * 3], y = pos[v * 3 + 1], z = pos[v * 3 + 2], rxz = Math.hypot(x, z), r = Math.hypot(x, y, z);
    c.copy(COL.side).lerp(COL.dorsal, upper ? 0.5 * sstep(0.6, 2.6, y) : 0.1);
    if (upper) {
      const dc = Math.hypot(rxz - rg, y - LID_CREASE);
      c.lerp(ink, 0.9 * (1 - sstep(0.1, 0.17, dc)));                                  // the crease line
      c.lerp(ink, 0.85 * (1 - sstep(-0.02, 0.06, y)) * (1 - sstep(LID_LIP[0] + 0.05, LID_LIP[0] + 0.2, rxz)));  // lash line under the lip
    } else {
      c.lerp(ink, 0.6 * sstep(LO_Y - 0.02, LO_Y + 0.1, y) * (1 - sstep(R_EYE + 0.1, R_EYE + 0.25, r)));
    }
    const grain = 0.95 + 0.1 * vnoise(x * 2.1, y * 2.1 + 3, z * 2.1);
    col[v * 3] = c.r * grain; col[v * 3 + 1] = c.g * grain; col[v * 3 + 2] = c.b * grain;
  }
  return col;
}
// the lizard's cel shading: a sun 2 degrees above the sea grazes every upward-facing surface, so the terminator sits a little
// higher (no lit/unlit speckle on the crown), the warm rim is a thin silhouette line, and the shadow map stops cutting the rim
// where the light only grazes (its depth is unreliable there: that made the pale patch with dark islands on top of the head)
function lizardShade(mat) {
  const prev = mat.onBeforeCompile, key = mat.customProgramCacheKey();
  mat.onBeforeCompile = (sh, r) => {
    prev(sh, r);
    sh.fragmentShader = sh.fragmentShader.replace('rimE * side * mix( 1.0, shH, 0.9 );', 'rimE * side * mix( 1.0, shH, 0.9 * smoothstep( 0.15, 0.4, ndl ) );');
  };
  mat.customProgramCacheKey = () => key + '-lizard';
  return mat;
}
function toGeometry(m, col) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(m.pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(m.nor, 3));
  if (col) g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setIndex(m.tri); g.computeBoundingSphere(); return g;
}
// ---------- motion constants ----------
const YAW_END = 1.0, VMAX = 5.5, STEP = 8.5, SWING = 0.42, PATH_END = 22.5;
const PELVIS_KEYS = [[-0.3, 0], [0.0, 0.06], [0.12, 0.26], [0.3, -0.12], [0.42, -0.2], [0.62, 0.05], [0.95, -0.02], [1.4, 0]];
const LIFT_KEYS = [[-0.3, 0], [-0.1, 0.12], [0.0, 0.35], [0.12, 0.62], [0.3, 1.0], [0.42, 0.78], [0.62, 0.35], [1.0, 0.06], [1.4, 0]];
const BLINKS = [2.2, 5.6, 8.9, 10.85, 14.25, 16.35, 18.2, 20.1];
const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _v = new THREE.Vector3(), _v2 = new THREE.Vector3(), _m0 = new THREE.Matrix4(), _m1 = new THREE.Matrix4();
function basisRot(d0, p0, d1, p1, out) {
  const a0 = d0.clone().normalize(), b0 = p0.clone().addScaledVector(a0, -p0.dot(a0)).normalize(), c0 = V3().crossVectors(a0, b0);
  const a1 = d1.clone().normalize(), b1 = p1.clone().addScaledVector(a1, -p1.dot(a1)).normalize(), c1 = V3().crossVectors(a1, b1);
  _m0.makeBasis(a0, b0, c0); _m1.makeBasis(a1, b1, c1); _m1.multiply(_m0.transpose());
  return out.setFromRotationMatrix(_m1);
}
function blinkAt(t) {
  let b = 0;
  for (const tb of BLINKS) { const u = t - tb; if (u < 0 || u > 0.3) continue; b = Math.max(b, u < 0.07 ? sstep(0, 0.07, u) : u < 0.12 ? 1 : 1 - sstep(0.12, 0.27, u)); }
  b = Math.max(b, sstep(T.swing - 0.03, T.swing + 0.06, t) * (1 - sstep(T.hit + 0.1, T.hit + 0.26, t)));   // a slow deadpan blink through the flick
  return b;
}
function jawAt(t) {
  let o = 0;
  // "a-ny-way": three syllables between 16.93 and 17.56 (the spoken word ends at 17.56), shut from then on
  for (const [tc, a, d] of [[T.anyway + 0.03, 1, 0.21], [T.anyway + 0.25, 0.75, 0.2], [T.anyway + 0.45, 1.1, 0.21]]) { const u = (t - tc) / d; if (u > 0 && u < 1) o = Math.max(o, a * Math.pow(Math.sin(Math.PI * u), 2)); }
  return 0.15 * o;
}
const JOINTS = {
  head: ['head', 0, 3.5, 2], mouth: ['head', 0, -1.0, 11.6], chest: ['chest', 0, -2.5, 9.6], back: ['chest', 0, -2, -10.5],
  tailTip: ['tailEnd', 0, 0, 0], tailMid: ['tail8', 0, 0, 0], tailBase: ['tail0', 0, 0, 0], neck: ['neck', 0, 0, 0], jaw: ['jaw', 0, -1.5, 7],
  footL: ['footL', 0, -3.4, 1.8], footR: ['footR', 0, -3.4, 1.8], handL: ['handL', 0, -0.9, 1.2], handR: ['handR', 0, -0.9, 1.2],
};

export default class Lizard {
  constructor(ctx) {
    this.ctx = ctx;
    const t0 = performance.now();
    this.root = new THREE.Group(); this.root.name = 'lizard'; this.root.position.set(...LAYOUT.lizard); ctx.scene.add(this.root);
    this.hitTarget = this._apeChestAtHit(ctx);               // world point the tail tip passes through at T.hit: the ape's chest
    this._skeleton();
    this._mesh();
    this._eyes();
    this._motionSetup();
    this.buildSeconds = (performance.now() - t0) / 1000;
    console.log(`[lizard] built in ${this.buildSeconds.toFixed(1)}s, ${this.vertexCount} skin vertices (body/head/tail ${this.partCounts.join('/')}) + lids ${this.lidVerts} x2, tail tip at the ape's chest ${this.hitTarget.toArray().map((v) => v.toFixed(1)).join(',')} (${this.hitInfo})`);
    this._pose(0, state(0));
  }

  // the real ape's chest at the instant of the hit (its pose at T.hit, squash included); measured fallback without an ape
  _apeChestAtHit(ctx) {
    const def = new THREE.Vector3(0.1, 36.06, 42.19);
    const ape = ctx.film?.mods?.ape;
    if (!ape?.joint) return def;
    try {
      ape.update?.(T.hit, state(T.hit));
      const c = ape.joint('chest', new THREE.Vector3());
      ape.update?.(0, state(0));
      return [c.x, c.y, c.z].every(Number.isFinite) && c.distanceTo(def) < 30 ? c : def;
    } catch (e) { return def; }
  }

  _skeleton() {
    this.bones = {}; this.boneList = [];
    for (const [name, parent, p] of BONE_DEFS) {
      const b = new THREE.Bone(); b.name = name;
      const pp = parent ? BONE_POS[parent] : [0, 0, 0];
      b.position.set(p[0] - pp[0], p[1] - pp[1], p[2] - pp[2]); b.userData.bind = b.position.clone();
      if (parent) this.bones[parent].add(b);
      this.bones[name] = b; this.boneList.push(b);
    }
    this.boneIndex = Object.fromEntries(this.boneList.map((b, i) => [b.name, i]));
    const H0 = V3(...BONE_POS.thighR), K0 = V3(...BONE_POS.shinR), A0 = V3(...BONE_POS.footR);
    this.L1 = K0.distanceTo(H0); this.L2 = A0.distanceTo(K0);
  }

  _mesh() {
    const bp0 = bodyParts();
    const bodyP = [...bp0, ...bodyScutes(makeField(bp0, [], []))];
    const Fb = makeField(bodyP, [], []);
    const mb = meshNarrow(Fb, [-17.5, -0.7, -19.5], [17.5, 56, 17.6], RES.body);
    let hp = headParts();
    const Fh0 = makeField(hp, [], []);
    this._eyeDefs = [-1, 1].map((s) => { const d = V3(s * 0.42, 0.06, 0.9).normalize(); const ps = marchOut(Fh0, [s * 1.4, 57.4, 7], [d.x, d.y, d.z]); return { s, c: [ps[0] - d.x * 1.3, ps[1] - d.y * 1.3, ps[2] - d.z * 1.3], d }; });
    const nost = [-1, 1].map((s) => { const d = V3(s * 0.12, 0.4, 0.91).normalize(); const ps = marchOut(Fh0, [s * 1.4, 56.6, 10], [d.x, d.y, d.z]); return [ps[0] - d.x * 0.15, ps[1] - d.y * 0.15, ps[2] - d.z * 0.15]; });
    hp = [...hp, ...headScutes(Fh0)];
    const hc = headCarvers(this._eyeDefs.map((e) => e.c), nost), hpost = headPost();
    const Fh = makeField(hp, hc, hpost, (x, y) => 46 - y);
    const mh = meshNarrow(Fh, [-9.6, 45.6, -6.2], [9.6, 65.6, 17.6], RES.head);
    const tp = tailParts();
    const Ft = makeField(tp, [], [], (x, y, z) => z + 8.5);
    const mt = meshNarrow(Ft, [-12, TAIL_Y - 11.5, TAIL_Z0 - LIZARD.tail - 2], [12, TAIL_Y + 15, -8.2], RES.tail);
    const parts = [[mb, skinAndColor(mb, Fb, bodyP, [], this.boneIndex)], [mh, skinAndColor(mh, Fh, hp, hc, this.boneIndex, { mouth: true })], [mt, skinAndColor(mt, Ft, tp, [], this.boneIndex)]];
    let nv = 0, ni = 0; for (const [m] of parts) { nv += m.pos.length / 3; ni += m.tri.length; }
    const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), col = new Float32Array(nv * 3), si = new Uint16Array(nv * 4), sw = new Float32Array(nv * 4), idx = new Uint32Array(ni);
    let ov = 0, oi = 0;
    for (const [m, w] of parts) {
      pos.set(m.pos, ov * 3); nor.set(m.nor, ov * 3); col.set(w.col, ov * 3); si.set(w.si, ov * 4); sw.set(w.sw, ov * 4);
      for (let i = 0; i < m.tri.length; i++) idx[oi + i] = m.tri[i] + ov;
      ov += m.pos.length / 3; oi += m.tri.length;
    }
    this.vertexCount = nv; this.partCounts = parts.map(([m]) => m.pos.length / 3);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
    g.setIndex(new THREE.BufferAttribute(idx, 1)); g.computeBoundingSphere();
    const mat = lizardShade(toonMaterial({ color: 0xffffff, rim: 0xffc48a, rimStrength: 0.32, rimPower: 5, steps: 3, edge: SUN_EDGE, rimWidth: RIM_W })); mat.vertexColors = true;
    const mesh = new THREE.SkinnedMesh(g, mat); mesh.name = 'lizardSkin';
    mesh.add(this.bones.root); this.root.add(mesh);
    this.root.updateMatrixWorld(true);
    mesh.bind(new THREE.Skeleton(this.boneList));
    mesh.castShadow = true; mesh.receiveShadow = true; mesh.frustumCulled = false;
    this.outline = outline(mesh, { width: 0.0011, color: 0x10222a });
    this.mesh = mesh; this.material = mat;
  }

  _eyes() {
    const head = this.bones.head, hp = BONE_POS.head;
    const eyeMat = toonMaterial({ color: 0xf3eac6, emissive: 0x2e2a1c, rimStrength: 0.12 });
    const pupilMat = new THREE.MeshBasicMaterial({ color: 0x0c0a0f });
    const lidMat = lizardShade(toonMaterial({ color: 0xffffff, rim: 0xffc48a, rimStrength: 0.3, rimPower: 5, edge: SUN_EDGE, rimWidth: RIM_W })); lidMat.vertexColors = true;
    const ball = new THREE.SphereGeometry(R_EYE, 48, 32), pupil = new THREE.CircleGeometry(0.47, 32);
    const mu = meshNarrow(lidField(true), [-3.2, -0.6, -1.3], [3.2, 3.2, 3.2], LID_H), ml = meshNarrow(lidField(false), [-3.2, -3.2, -1.3], [3.2, -0.9, 3.2], LID_H);
    const upG = toGeometry(mu, lidColors(mu, true)), loG = toGeometry(ml, lidColors(ml, false));
    this.lidVerts = mu.pos.length / 3 + ml.pos.length / 3;
    this.eyes = this._eyeDefs.map(({ s, c, d }) => {
      const restYaw = Math.atan2(d.x, d.z);
      const g = new THREE.Group(); g.position.set(c[0] - hp[0], c[1] - hp[1], c[2] - hp[2]); head.add(g);
      const look = new THREE.Group(); look.rotation.order = 'YXZ'; g.add(look);
      look.add(new THREE.Mesh(ball, eyeMat));
      const pu = new THREE.Mesh(pupil, pupilMat); pu.position.z = R_EYE + 0.006; look.add(pu);
      const lidYaw = new THREE.Group(); lidYaw.rotation.y = restYaw * 0.8; g.add(lidYaw);
      const up = new THREE.Group(); lidYaw.add(up);
      const ul = new THREE.Mesh(upG, lidMat), ll = new THREE.Mesh(loG, lidMat); up.add(ul); lidYaw.add(ll);
      for (const m of [ul, ll]) outline(m, { width: 0.0011, color: 0x10222a });
      return { s, g, look, up, ll, restYaw, c };
    });
    this.matEye = eyeMat; this.matLid = lidMat;
  }
  _motionSetup() {
    const dt = 1 / 120, t0 = T.turn, n = Math.ceil((PATH_END - t0) / dt) + 1;
    const P = this.path = { t0, dt, n, x: new Float32Array(n), z: new Float32Array(n), yaw: new Float32Array(n), v: new Float32Array(n), p: new Float32Array(n) };
    let x = 0, z = 0, d = 0;
    for (let i = 0; i < n; i++) {
      const t = t0 + i * dt, yaw = YAW_END * smooth(T.turn, T.turn + 1.4, t), v = VMAX * smooth(T.turn + 0.25, T.turn + 1.2, t);
      if (i > 0) { x += v * Math.sin(yaw) * dt; z += v * Math.cos(yaw) * dt; d += v * dt; }
      P.x[i] = x; P.z[i] = z; P.yaw[i] = yaw; P.v[i] = v; P.p[i] = (d + 8 * yaw) / STEP;
    }
    // solve the tail at T.hit so its tip passes exactly through hitTarget
    this._solving = true; this._pose(T.hit, state(T.hit)); this._solving = false;
    const P0 = this._P0.clone(), tg = this.hitTarget;
    this.hitY = tg.y;
    let th = Math.atan2(tg.x - P0.x, tg.z - P0.z); if (th < 0) th += 2 * Math.PI;
    const D = Math.hypot(tg.x - P0.x, tg.z - P0.z);
    const chord = (phi) => { const pts = this._tailShape(T.hit, P0, 0, phi, 1, 1); const e = pts[TAIL_N]; return [e.x - P0.x, e.z - P0.z]; };
    let lo = 0, hi = 3, c0 = chord(0), phi = 0;
    if (Math.hypot(c0[0], c0[1]) > D) { for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; const c = chord(m); if (Math.hypot(c[0], c[1]) > D) lo = m; else hi = m; } phi = (lo + hi) / 2; }
    const c = chord(phi), Hs = th - Math.atan2(c[0], c[1]);
    this.hitInfo = `phi=${phi.toFixed(2)} reach0=${Math.hypot(c0[0], c0[1]).toFixed(1)} need=${D.toFixed(1)}`;
    const PI = Math.PI;
    this.HS_KEYS = [[-0.3, PI + 0.12], [-0.12, PI + 0.25], [0.0, th + 0.05], [0.12, th + 0.32], [0.3, Hs], [0.42, PI - 0.25], [0.62, PI + 0.3], [0.9, PI + 0.05], [1.4, PI + 0.1]];
    this.PHI_KEYS = [[-0.3, -0.42], [-0.12, 0.3], [0.0, 1.1], [0.12, 2.3], [0.3, phi], [0.42, -0.7], [0.62, 0.4], [0.9, -0.25], [1.4, -0.42]];
  }

  _pathAt(t) {
    const P = this.path;
    if (t <= P.t0) return { x: 0, z: 0, yaw: 0, v: 0, p: 0 };
    const f = Math.min(P.n - 1.001, (t - P.t0) / P.dt), i = Math.floor(f), u = f - i;
    const L = (a) => a[i] + (a[i + 1] - a[i]) * u;
    return { x: L(P.x), z: L(P.z), yaw: L(P.yaw), v: L(P.v), p: L(P.p) };
  }
  _pathAtPhase(p) {
    const P = this.path; if (p <= 0) return 0;
    let lo = 0, hi = P.n - 1; if (P.p[hi] <= p) return hi;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (P.p[m] < p) lo = m; else hi = m; }
    return hi;
  }
  // where the ankle of foot n goes (world), its yaw and pitch: planted, or swinging between plants (closed form)
  _foot(n, s, t, pa) {
    const P = this.path, g = this.root.position, o = s > 0 ? 0 : 0.5, A0 = BONE_POS['foot' + n];
    const plant = (k) => {
      if (k < 0) return { x: g.x + A0[0], z: g.z + A0[2], yaw: 0 };
      const i = this._pathAtPhase(2 * (k + SWING + o)), yaw = P.yaw[i], lead = 0.4 * STEP * (P.v[i] / VMAX);
      const lx = A0[0], lz = A0[2] + lead;
      return { x: g.x + P.x[i] + lx * Math.cos(yaw) + lz * Math.sin(yaw), z: g.z + P.z[i] - lx * Math.sin(yaw) + lz * Math.cos(yaw), yaw };
    };
    const q = pa.p / 2 - o;
    if (q < 0) { const a = plant(-1); return { pos: V3(a.x, A0[1], a.z), yaw: a.yaw, pitch: 0 }; }
    const k = Math.floor(q), f = q - k;
    if (f >= SWING) { const a = plant(k); return { pos: V3(a.x, A0[1], a.z), yaw: a.yaw, pitch: 0 }; }
    const u = f / SWING, e = u * u * (3 - 2 * u), a = plant(k - 1), b = plant(k);
    return { pos: V3(lerp(a.x, b.x, e), A0[1] + 3.4 * Math.sin(Math.PI * u), lerp(a.z, b.z, e)), yaw: lerp(a.yaw, b.yaw, e), pitch: -0.3 * Math.sin(Math.PI * u) + 0.12 * Math.sin(2 * Math.PI * u) };
  }
  _legIK(n, s, A, yaw, pitch) {
    const B = this.bones, th = B['thigh' + n], sh = B['shin' + n], ft = B['foot' + n];
    const H = th.getWorldPosition(V3());
    const u = A.clone().sub(H); let dl = u.length(); u.normalize();
    dl = clamp(dl, Math.abs(this.L1 - this.L2) + 0.05, this.L1 + this.L2 - 0.05);
    const a = (this.L1 * this.L1 - this.L2 * this.L2 + dl * dl) / (2 * dl), hk = Math.sqrt(Math.max(0, this.L1 * this.L1 - a * a));
    const pole = V3(Math.sin(yaw) + s * 0.12 * Math.cos(yaw), 0, Math.cos(yaw) - s * 0.12 * Math.sin(yaw));
    const v = pole.clone().addScaledVector(u, -pole.dot(u)).normalize();
    const K = H.clone().addScaledVector(u, a).addScaledVector(v, hk), A2 = H.clone().addScaledVector(u, dl);
    const H0 = V3(...BONE_POS['thigh' + n]), K0 = V3(...BONE_POS['shin' + n]), A0 = V3(...BONE_POS['foot' + n]), fwd = V3(0, 0, 1);
    const qT = basisRot(K0.clone().sub(H0), fwd, K.clone().sub(H), v, new THREE.Quaternion());
    const qS = basisRot(A0.clone().sub(K0), fwd, A2.clone().sub(K), v, new THREE.Quaternion());
    const qF = new THREE.Quaternion().setFromEuler(new THREE.Euler(pitch, yaw, 0, 'YXZ'));
    B.pelvis.getWorldQuaternion(_q);
    th.quaternion.copy(_q.invert().multiply(qT));
    sh.quaternion.copy(qT.clone().invert().multiply(qS));
    ft.quaternion.copy(qS.clone().invert().multiply(qF));
  }

  // the tail as 17 world points: headings per segment (swing design / idle drift / walk lag) and target heights (ground contact, lift)
  _tailShape(t, P0, Hs, Ph, wS, wL, hRoot = Math.PI, pa = null) {
    const L = LIZARD.tail, seg = TAIL_SEG, sw = t - T.swing;
    const Hrest = hRoot + 0.1 + 0.05 * Math.sin(0.37 * t), Prest = -0.42 + 0.12 * Math.sin(0.45 * t + 1);
    const walkW = pa ? smooth(T.turn, T.turn + 0.6, t) : 0;
    const wind = sstep(-0.15, 0.05, sw) * (1 - sstep(0.12, 0.27, sw));
    const pts = [P0.clone()]; let x = P0.x, y = P0.y, z = P0.z;
    for (let i = 0; i < TAIL_N; i++) {
      const sm = (i + 0.5) * seg, u = sm / L, G = Math.pow(u, 1.5);
      const hr = Hrest + Prest * G + 0.055 * Math.sin(2 * Math.PI * 1.1 * u - 1.1 * t) * u;
      let h = lerp(hr, Hs + Ph * G, wS);
      if (pa && walkW > 0) h += (this._pathAt(t - 0.011 * sm).yaw - pa.yaw) + walkW * 0.09 * Math.sin(Math.PI * pa.p - 2.4 * u) * u;
      const s1 = (i + 1) * seg, u1 = s1 / L, r1 = tailR(s1) * 0.94, ex = Math.exp(-s1 / 12);
      const yRest = Math.max(r1 + 0.05, P0.y * ex + r1 * (1 - ex)) + (2.4 + 1.4 * Math.sin(0.8 * t + 0.5)) * sstep(56, 78, s1);
      const ySw = P0.y + (this.hitY - P0.y) * Math.pow(u1, 1.1) + 9 * wind * u1 * u1;
      const yt = Math.max(r1 + 0.05, lerp(yRest, ySw, wL));
      const dy = clamp(yt - y, -seg * 0.9, seg * 0.9), hz = Math.sqrt(seg * seg - dy * dy);
      x += hz * Math.sin(h); z += hz * Math.cos(h); y += dy;
      pts.push(V3(x, y, z));
    }
    return pts;
  }

  _pose(t, S) {
    this._poseT = t;
    const B = this.bones;
    for (const b of this.boneList) { b.position.copy(b.userData.bind); b.quaternion.identity(); b.scale.set(1, 1, 1); }
    const sw = t - T.swing, pa = this._pathAt(t), walkW = smooth(T.turn, T.turn + 0.5, t), ph = pa.p;
    B.root.position.set(pa.x, 0, pa.z); B.root.rotation.set(0, pa.yaw, 0);
    const fy = cr(PELVIS_KEYS, sw), br = Math.sin((2 * Math.PI * t) / 4.6);
    const stepBob = Math.pow(Math.abs(Math.sin(Math.PI * ph)), 1.5);
    B.pelvis.position.y += -0.2 + 0.1 * br - walkW * 0.9 * stepBob;
    B.pelvis.position.x += walkW * 1.1 * Math.sin(Math.PI * ph);
    const pyaw = fy + 0.015 * Math.sin(0.27 * t);
    B.pelvis.rotation.set(0.02 * Math.sin(0.4 * t) + walkW * 0.05, pyaw, 0.012 * Math.sin(0.7 * t) + walkW * 0.04 * Math.sin(Math.PI * ph));
    B.spine1.rotation.set(0.02, -0.3 * fy, -0.008 * Math.sin(0.7 * t));
    B.spine2.rotation.set(0.03 - 0.012 * br, -0.3 * fy, -walkW * 0.02 * Math.sin(Math.PI * ph));
    B.chest.rotation.set(0.02 - 0.012 * br, -0.25 * fy, -walkW * 0.025 * Math.sin(Math.PI * ph));
    B.belly.scale.setScalar(1 + 0.02 * br);
    // shoulders, arms: idle hang, inertia in the flick, the tiny shrug on "...anyway."
    const shrug = sstep(T.anyway + 0.45, T.anyway + 0.8, t) * (1 - sstep(T.anywayEnd + 0.05, T.anywayEnd + 0.55, t));
    for (const [s, n] of [[-1, 'L'], [1, 'R']]) {
      B['clav' + n].rotation.set(0, 0, s * (0.12 * shrug + 0.012 * br));
      B['arm' + n].rotation.set(0.05 * Math.sin(0.9 * t + s) - 0.25 * fy * s - walkW * 0.12 * Math.sin(Math.PI * ph) * s, 0, s * (0.04 + 0.1 * shrug));
      B['fore' + n].rotation.set(-0.06 + 0.04 * Math.sin(0.9 * t + 1 + s) - 0.3 * shrug, 0, 0);
      B['hand' + n].rotation.set(0.05 * Math.sin(1.1 * t + s), 0, -s * 0.5 * shrug);
    }
    // neck and head: bored droop, tiny tilts, glance at the camera
    B.neck.rotation.order = 'YXZ'; B.head.rotation.order = 'YXZ';
    let nY = 0.05 * Math.sin(0.23 * t + 1) - 0.15 * fy, nX = 0.08 + 0.01 * br, hY = 0.04 * Math.sin(0.19 * t), hX = -0.03 + 0.012 * br, hZ = 0.045 * Math.sin(0.31 * t + 0.5) + 0.07 * shrug;
    hX += -0.05 * shrug;
    this.root.updateMatrixWorld(true);
    const cam = this.ctx.camera.position;
    const wF = smooth(T.anyway - 0.75, T.anyway - 0.35, t) * (1 - smooth(T.turn - 0.1, T.turn + 0.3, t));
    const wHead = Math.max(S.glance * 0.85, wF * 0.4);
    if (wHead > 1e-3) {
      const hc = V3(0, 3.5, 2).applyMatrix4(B.head.matrixWorld);
      const d = cam.clone().sub(hc).applyQuaternion(B.chest.getWorldQuaternion(_q).invert());
      const yw = clamp(Math.atan2(d.x, d.z), -1.0, 1.0), pt = clamp(Math.atan2(d.y, Math.hypot(d.x, d.z)), -0.5, 0.45);
      nY += 0.4 * yw * wHead; nX -= 0.4 * pt * wHead; hY += 0.6 * yw * wHead; hX -= 0.6 * pt * wHead;
    }
    B.neck.rotation.set(nX, nY, 0); B.head.rotation.set(hX, hY, hZ);
    B.jaw.rotation.x = jawAt(t);
    // legs: feet planted (or stepping during the walk-off), two-bone IK
    this.root.updateMatrixWorld(true);
    for (const [s, n] of [[-1, 'L'], [1, 'R']]) { const f = this._foot(n, s, t, pa); this._legIK(n, s, f.pos, f.yaw, f.pitch); }
    // tail
    this._P0 = B.tail0.getWorldPosition(V3());
    if (!this._solving) {
      const wS = sstep(-0.3, -0.08, sw) * (1 - sstep(0.95, 1.4, sw)), wL = clamp(cr(LIFT_KEYS, sw), 0, 1);
      const pts = this._tailShape(t, this._P0, cr(this.HS_KEYS, sw), cr(this.PHI_KEYS, sw), wS, wL, pa.yaw + pyaw + Math.PI, pa);
      let pq = B.pelvis.getWorldQuaternion(new THREE.Quaternion());
      for (let i = 0; i < TAIL_N; i++) {
        const d = pts[i + 1].clone().sub(pts[i]).normalize(), bd = V3(0, 0, -1).applyQuaternion(pq);
        const qW = new THREE.Quaternion().setFromUnitVectors(bd, d).multiply(pq);
        B['tail' + i].quaternion.copy(pq.clone().invert().multiply(qW)); pq = qW;
      }
      this._tailPts = pts;
    }
    this.root.updateMatrixWorld(true);
    // eyes: bored forward gaze, a side-eye at the ape's show, the glance, the deadpan stare in F
    const apeHead = V3(0, 55, 30), blink = blinkAt(t), talkLid = S.talking ? 1 : sstep(T.anywayEnd, T.anywayEnd + 0.3, t) * (1 - sstep(T.turn, T.turn + 0.4, t));
    const wA = smooth(10.0, 10.7, t) * (1 - smooth(11.6, 11.95, t)), wC = Math.max(S.glance, wF);
    for (const e of this.eyes) {
      let yaw = e.restYaw * 0.3 + 0.05 * Math.sin(0.5 * t + e.s), pitch = -0.1;
      for (const [tgt, w] of [[apeHead, wA], [cam, wC]]) {
        if (w < 1e-3) continue;
        const l = e.g.worldToLocal(tgt.clone());
        const ty = clamp(Math.atan2(l.x, l.z), e.restYaw - 0.75, e.restYaw + 0.75), tp = clamp(Math.atan2(l.y, Math.hypot(l.x, l.z)), -0.45, 0.4);
        yaw = lerp(yaw, ty, w); pitch = lerp(pitch, tp, w);
      }
      e.look.rotation.set(-pitch, yaw, 0);
      const base = lerp(lerp(-0.02, -0.16, S.glance), 0.14, talkLid);
      e.up.rotation.x = lerp(base - 0.45 * pitch, 1.22, blink);
      e.ll.rotation.x = -0.18 * blink;
    }
  }

  update(t, S) { this._pose(t, S); }

  joint(name, target = new THREE.Vector3()) {
    const fs = this.ctx.film?.S;
    if (fs && fs.t !== this._poseT) this._pose(fs.t, fs);
    if (name === 'eyeL' || name === 'eyeR') { const e = this.eyes[name === 'eyeL' ? 0 : 1]; e.g.updateWorldMatrix(true, false); return target.setFromMatrixPosition(e.g.matrixWorld); }
    const J = JOINTS[name] ?? JOINTS.chest, b = this.bones[J[0]];
    b.updateWorldMatrix(true, false);
    return target.set(J[1], J[2], J[3]).applyMatrix4(b.matrixWorld);
  }
  bounds() {
    const c = this.joint('chest'), b = this.bones.spine1; b.updateWorldMatrix(true, false);
    const center = V3(0, 4, 0).applyMatrix4(b.matrixWorld), top = this.joint('head').y + 7;
    return { center, radius: 34, height: top };
  }
}