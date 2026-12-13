// The ape: the film's star. A giant cartoon ape of our own design (60 m tall), built entirely in code.
// Body and head are signed-distance shapes meshed with surface nets (the head separately, at a finer grid, for the
// close-ups), skinned to one bone rig and posed in closed form from film time t and the story state S.
// Parts on bones: shader eyes, lids, brows, teeth, tongue, gold hair spikes, the crystal. An additive skinned overlay
// draws the cyan veins (S.veins) and the gold rim (S.gold). Joint names follow CONTRACT.md: "L" is the -x side.
import * as THREE from 'three';
import { toonMaterial, outline, glowMaterial, furShells } from './toon.js';
import { LAYOUT, APE, T, apeFlight, clamp, lerp, hash, keys } from '../story.js';

const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
const smax = (a, b, k) => -smin(-a, -b, k);
const pulse = (x, w = 0.12) => (x < 0 ? 0 : Math.exp(-x / w) * (1 - Math.exp(-x * 60)));
const jit = (t, f, ph) => Math.sin(t * f + ph) * 0.6 + Math.sin(t * f * 1.73 + ph * 2.1) * 0.4;

// ---------------------------------------------------------------- SDF primitives (fast, sqrt only)
function rotM(rot) { return rot ? new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rot[0], rot[1], rot[2])).invert().elements : null; }
function ellF(cx, cy, cz, rx, ry, rz, rot) {
  const m = rotM(rot), a = 1 / (rx * rx), b = 1 / (ry * ry), c = 1 / (rz * rz), mn = Math.min(rx, ry, rz);
  return (x, y, z) => {
    let px = x - cx, py = y - cy, pz = z - cz;
    if (m) { const lx = m[0] * px + m[4] * py + m[8] * pz, ly = m[1] * px + m[5] * py + m[9] * pz, lz = m[2] * px + m[6] * py + m[10] * pz; px = lx; py = ly; pz = lz; }
    const k0 = Math.sqrt(px * px * a + py * py * b + pz * pz * c), k1 = Math.sqrt(px * px * a * a + py * py * b * b + pz * pz * c * c);
    return k1 < 1e-9 ? -mn : (k0 * (k0 - 1)) / k1;
  };
}
function coneF(ax, ay, az, bx, by, bz, r1, r2) {
  const ux = bx - ax, uy = by - ay, uz = bz - az, il = 1 / (ux * ux + uy * uy + uz * uz);
  return (x, y, z) => {
    const px = x - ax, py = y - ay, pz = z - az; let h = (px * ux + py * uy + pz * uz) * il; h = h < 0 ? 0 : h > 1 ? 1 : h;
    const dx = px - ux * h, dy = py - uy * h, dz = pz - uz * h; return Math.sqrt(dx * dx + dy * dy + dz * dz) - r1 - (r2 - r1) * h;
  };
}
const sphF = (cx, cy, cz, r) => (x, y, z) => { const dx = x - cx, dy = y - cy, dz = z - cz; return Math.sqrt(dx * dx + dy * dy + dz * dz) - r; };
function boxF(cx, cy, cz, hx, hy, hz, r, rot) {
  const m = rotM(rot);
  return (x, y, z) => {
    let px = x - cx, py = y - cy, pz = z - cz;
    if (m) { const lx = m[0] * px + m[4] * py + m[8] * pz, ly = m[1] * px + m[5] * py + m[9] * pz, lz = m[2] * px + m[6] * py + m[10] * pz; px = lx; py = ly; pz = lz; }
    const qx = Math.abs(px) - hx + r, qy = Math.abs(py) - hy + r, qz = Math.abs(pz) - hz + r;
    const ox = Math.max(qx, 0), oy = Math.max(qy, 0), oz = Math.max(qz, 0);
    return Math.sqrt(ox * ox + oy * oy + oz * oz) + Math.min(Math.max(qx, qy, qz), 0) - r;
  };
}

// A shape: smooth-union of tagged primitives, then smooth cuts, then fur tufts. Bounding spheres make evaluation cheap
// (a primitive further than k from the running distance cannot change a smooth union).
class Shape {
  constructor() { this.adds = []; this.subs = []; this.tufts = []; this.floorY = null; }
  _p(list, f, c, br, k, tag) { list.push({ f, x: c[0], y: c[1], z: c[2], br, k, tag }); }
  ell(c, r, k, tag, rot) { this._p(this.adds, ellF(c[0], c[1], c[2], r[0], r[1], r[2], rot), c, Math.max(r[0], r[1], r[2]), k, tag); }
  cone(a, b, r1, r2, k, tag, list = this.adds) { const c = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2]; const l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]); this._p(list, coneF(a[0], a[1], a[2], b[0], b[1], b[2], r1, r2), c, l / 2 + Math.max(r1, r2), k, tag); }
  sph(c, r, k, tag) { this._p(this.adds, sphF(c[0], c[1], c[2], r), c, r, k, tag); }
  box(c, hh, r, k, tag, rot) { this._p(this.adds, boxF(c[0], c[1], c[2], hh[0], hh[1], hh[2], r, rot), c, Math.hypot(hh[0], hh[1], hh[2]), k, tag); }
  cutSph(c, r, k) { this._p(this.subs, sphF(c[0], c[1], c[2], r), c, r, k, null); }
  cutEll(c, r, k, rot) { this._p(this.subs, ellF(c[0], c[1], c[2], r[0], r[1], r[2], rot), c, Math.max(r[0], r[1], r[2]), k, null); }
  base(x, y, z) {
    let d = 1e9;
    for (const p of this.adds) { const dx = x - p.x, dy = y - p.y, dz = z - p.z; if (Math.sqrt(dx * dx + dy * dy + dz * dz) - p.br > d + p.k) continue; d = smin(d, p.f(x, y, z), p.k); }
    for (const p of this.subs) { const dx = x - p.x, dy = y - p.y, dz = z - p.z; if (Math.sqrt(dx * dx + dy * dy + dz * dz) - p.br > p.k - d) continue; d = smax(d, -p.f(x, y, z), p.k); }
    return d;
  }
  eval(x, y, z) {
    let d = this.base(x, y, z);
    for (const p of this.tufts) { const dx = x - p.x, dy = y - p.y, dz = z - p.z; if (Math.sqrt(dx * dx + dy * dy + dz * dz) - p.br > d + p.k) continue; d = smin(d, p.f(x, y, z), p.k); }
    if (this.floorY !== null) d = smax(d, this.floorY - y, 0.35);
    return d;
  }
}
const both = (fn) => { fn(1, 'R'); fn(-1, 'L'); };

function gradient(f, x, y, z, e) {
  const gx = f(x + e, y, z) - f(x - e, y, z), gy = f(x, y + e, z) - f(x, y - e, z), gz = f(x, y, z + e) - f(x, y, z - e);
  const l = Math.sqrt(gx * gx + gy * gy + gz * gz) || 1; return [gx / l, gy / l, gz / l, l / (2 * e)];
}

// fur tufts: sample points near c, project them onto the base surface, grow a tapered spike along normal + flow
function tufts(S, o) {
  const fb = (x, y, z) => S.base(x, y, z);
  let placed = 0;
  for (let i = 0; i < o.n * 5 && placed < o.n; i++) {
    const sd = o.seed * 31.7 + i * 7.13;
    let p = [o.c[0] + (hash(sd) - 0.5) * 2 * o.r[0], o.c[1] + (hash(sd + 1.3) - 0.5) * 2 * o.r[1], o.c[2] + (hash(sd + 2.9) - 0.5) * 2 * o.r[2]];
    let g = null;
    for (let it = 0; it < 6; it++) { const d = fb(p[0], p[1], p[2]); g = gradient(fb, p[0], p[1], p[2], 0.05); p = [p[0] - g[0] * d, p[1] - g[1] * d, p[2] - g[2] * d]; }
    g = gradient(fb, p[0], p[1], p[2], 0.05);
    if (g[0] * o.face[0] + g[1] * o.face[1] + g[2] * o.face[2] < 0.25) continue;
    if (Math.abs(fb(p[0], p[1], p[2])) > 0.2) continue;
    const L = lerp(o.len[0], o.len[1], hash(sd + 4.4)), R1 = lerp(o.rad[0], o.rad[1], hash(sd + 5.5));
    const fl = o.flow, fll = Math.hypot(fl[0], fl[1], fl[2]);
    let dx = g[0] * 0.5 + (fl[0] / fll) * 0.95 + (hash(sd + 6.1) - 0.5) * 0.35, dy = g[1] * 0.5 + (fl[1] / fll) * 0.95 + (hash(sd + 6.7) - 0.5) * 0.35, dz = g[2] * 0.5 + (fl[2] / fll) * 0.95 + (hash(sd + 7.3) - 0.5) * 0.35;
    const dl = Math.hypot(dx, dy, dz); dx /= dl; dy /= dl; dz /= dl;
    const b = [p[0] - g[0] * R1 * 0.6, p[1] - g[1] * R1 * 0.6, p[2] - g[2] * R1 * 0.6];
    const tip = [p[0] + dx * L, p[1] + dy * L, p[2] + dz * L];
    S.cone(b, tip, R1, o.tip ?? 0.16, o.k ?? 0.55, o.tag, S.tufts);
    placed++;
  }
}

// ---------------------------------------------------------------- surface nets with a narrow band
function meshNarrow(f, min, max, res) {
  const x0 = min[0], y0 = min[1], z0 = min[2];
  const h = Math.max(max[0] - x0, max[1] - y0, max[2] - z0) / res;
  const nx = Math.ceil((max[0] - x0) / h) + 1, ny = Math.ceil((max[1] - y0) / h) + 1, nz = Math.ceil((max[2] - z0) / h) + 1;
  const V = new Float32Array(nx * ny * nz), done = new Uint8Array(nx * ny * nz);
  const B = 4, thr = B * h * Math.sqrt(3) * 1.35;
  const bx = Math.ceil((nx - 1) / B), by = Math.ceil((ny - 1) / B), bz = Math.ceil((nz - 1) / B), cnx = bx + 1, cny = by + 1, cnz = bz + 1;
  const Cg = new Float32Array(cnx * cny * cnz);
  for (let k = 0; k < cnz; k++) for (let j = 0; j < cny; j++) for (let i = 0; i < cnx; i++) Cg[i + cnx * (j + cny * k)] = f(x0 + i * B * h, y0 + j * B * h, z0 + k * B * h);
  for (let K = 0; K < bz; K++) for (let J = 0; J < by; J++) for (let I = 0; I < bx; I++) {
    let mAbs = 0, mVal = 0;
    for (let c = 0; c < 8; c++) { const v = Cg[I + (c & 1) + cnx * (J + ((c >> 1) & 1) + cny * (K + ((c >> 2) & 1)))]; if (Math.abs(v) > mAbs) { mAbs = Math.abs(v); mVal = v; } }
    const i0 = I * B, j0 = J * B, k0 = K * B, i1 = Math.min(i0 + B, nx - 1), j1 = Math.min(j0 + B, ny - 1), k1 = Math.min(k0 + B, nz - 1);
    if (mAbs > thr) { for (let k = k0; k <= k1; k++) for (let j = j0; j <= j1; j++) { const o = nx * (j + ny * k); for (let i = i0; i <= i1; i++) if (!done[o + i]) { V[o + i] = mVal; done[o + i] = 1; } } }
    else { for (let k = k0; k <= k1; k++) for (let j = j0; j <= j1; j++) { const o = nx * (j + ny * k); for (let i = i0; i <= i1; i++) if (done[o + i] !== 2) { V[o + i] = f(x0 + i * h, y0 + j * h, z0 + k * h); done[o + i] = 2; } } }
  }
  const at = (i, j, k) => V[i + nx * (j + ny * k)];
  const cx = nx - 1, cy = ny - 1, cz = nz - 1;
  const cell = new Int32Array(cx * cy * cz).fill(-1);
  const pos = [];
  const C = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]];
  const E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  const v = new Float32Array(8);
  for (let k = 0; k < cz; k++) for (let j = 0; j < cy; j++) for (let i = 0; i < cx; i++) {
    let mask = 0;
    for (let c = 0; c < 8; c++) { v[c] = at(i + C[c][0], j + C[c][1], k + C[c][2]); if (v[c] < 0) mask |= 1 << c; }
    if (mask === 0 || mask === 255) continue;
    let px = 0, py = 0, pz = 0, n = 0;
    for (const [a, b] of E) {
      if ((v[a] < 0) === (v[b] < 0)) continue;
      const t = v[a] / (v[a] - v[b]);
      px += C[a][0] + t * (C[b][0] - C[a][0]); py += C[a][1] + t * (C[b][1] - C[a][1]); pz += C[a][2] + t * (C[b][2] - C[a][2]); n++;
    }
    cell[i + cx * (j + cy * k)] = pos.length / 3;
    pos.push(x0 + (i + px / n) * h, y0 + (j + py / n) * h, z0 + (k + pz / n) * h);
  }
  const idx = [];
  const ci = (i, j, k) => (i < 0 || j < 0 || k < 0 || i >= cx || j >= cy || k >= cz ? -1 : cell[i + cx * (j + cy * k)]);
  const quad = (a, b, c, d, flip) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; if (flip) idx.push(a, c, b, a, d, c); else idx.push(a, b, c, a, c, d); };
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const s0 = at(i, j, k) < 0;
    if (i + 1 < nx && s0 !== (at(i + 1, j, k) < 0)) quad(ci(i, j - 1, k - 1), ci(i, j, k - 1), ci(i, j, k), ci(i, j - 1, k), s0);
    if (j + 1 < ny && s0 !== (at(i, j + 1, k) < 0)) quad(ci(i - 1, j, k - 1), ci(i - 1, j, k), ci(i, j, k), ci(i, j, k - 1), s0);
    if (k + 1 < nz && s0 !== (at(i, j, k + 1) < 0)) quad(ci(i - 1, j - 1, k), ci(i, j - 1, k), ci(i, j, k), ci(i - 1, j, k), s0);
  }
  // project every vertex onto the surface (sharper features) and take the normal from the field
  const P = new Float32Array(pos), N = new Float32Array(pos.length), e = h * 0.5;
  for (let p = 0; p < P.length; p += 3) {
    const x = P[p], y = P[p + 1], z = P[p + 2];
    const gx = f(x + e, y, z) - f(x - e, y, z), gy = f(x, y + e, z) - f(x, y - e, z), gz = f(x, y, z + e) - f(x, y, z - e);
    const l = Math.sqrt(gx * gx + gy * gy + gz * gz) || 1, nxv = gx / l, nyv = gy / l, nzv = gz / l;
    const d = f(x, y, z), gl = l / (2 * e);
    if (Math.abs(d) < h && gl > 0.3) { const s = d / gl; P[p] = x - nxv * s; P[p + 1] = y - nyv * s; P[p + 2] = z - nzv * s; }
    N[p] = nxv; N[p + 1] = nyv; N[p + 2] = nzv;
  }
  for (let t = 0; t < idx.length; t += 3) {
    const a = idx[t] * 3, b = idx[t + 1] * 3, c = idx[t + 2] * 3;
    const ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], wx = P[c] - P[a], wy = P[c + 1] - P[a + 1], wz = P[c + 2] - P[a + 2];
    const fx = uy * wz - uz * wy, fy = uz * wx - ux * wz, fz = ux * wy - uy * wx;
    if (fx * (N[a] + N[b] + N[c]) + fy * (N[a + 1] + N[b + 1] + N[c + 1]) + fz * (N[a + 2] + N[b + 2] + N[c + 2]) < 0) { const tmp = idx[t + 1]; idx[t + 1] = idx[t + 2]; idx[t + 2] = tmp; }
  }
  return { P, N, idx, h };
}

// ---------------------------------------------------------------- the rig (rest joints, body-local metres; the ape faces +z)
const BONES = [
  ['hips', null, [0, 17, 0]], ['spine1', 'hips', [0, 23, 0.5]], ['spine2', 'spine1', [0, 30, 1]], ['spine3', 'spine2', [0, 37, 1]],
  ['neck', 'spine3', [0, 46, 1.2]], ['head', 'neck', [0, 50, 2.2]], ['jaw', 'head', [0, 49.7, 2.4]],
  ['clavL', 'spine3', [-4, 44.5, 0]], ['upperArmL', 'clavL', [-16, 44.5, 0]], ['foreArmL', 'upperArmL', [-23, 30.5, 1.5]], ['handL', 'foreArmL', [-26.5, 17, 4]],
  ['clavR', 'spine3', [4, 44.5, 0]], ['upperArmR', 'clavR', [16, 44.5, 0]], ['foreArmR', 'upperArmR', [23, 30.5, 1.5]], ['handR', 'foreArmR', [26.5, 17, 4]],
  ['thighL', 'hips', [-7.5, 16.5, 0]], ['shinL', 'thighL', [-8.5, 8.5, 2]], ['footL', 'shinL', [-9, 2.2, 1]],
  ['thighR', 'hips', [7.5, 16.5, 0]], ['shinR', 'thighR', [8.5, 8.5, 2]], ['footR', 'shinR', [9, 2.2, 1]],
];
const HC = [0, 47.6, 2.0], HS = 1.12;                       // the head is designed at 1.0 and built 12% bigger (more expressive)
const hp = (p) => [HC[0] + (p[0] - HC[0]) * HS, HC[1] + (p[1] - HC[1]) * HS, HC[2] + (p[2] - HC[2]) * HS];
BONES.find((b) => b[0] === 'jaw')[2] = hp([0, 49.7, 2.4]);
const REST = Object.fromEntries(BONES.map((b) => [b[0], b[2]]));

function bodyShape() {
  const S = new Shape();
  S.ell([0, 18, -0.5], [10.5, 6.5, 8], 4, 'hips');
  S.ell([0, 25, 2.2], [11, 8, 9], 4, 'spine1');
  S.ell([0, 33.5, 1.5], [14, 11, 10.5], 5, 'spine2');
  S.ell([0, 41, 0], [15.5, 7, 9], 5, 'spine3');
  S.ell([0, 41.5, -3.8], [13, 9, 7], 5, 'spine3');
  S.cone([0, 42, -0.5], [0, 49.5, 1.5], 6.6, 4.6, 3, (x, y) => { const s = sstep(47, 51, y); return { neck: 1 - s, head: s }; });
  both((s, side) => {
    S.ell([s * 6.3, 38.6, 7.4], [7, 5, 3.6], 2.5, 'spine3', [0.25, 0, -s * 0.2]);
    S.cone([s * 2.5, 48.3, -1.5], [s * 12.5, 45.5, -0.5], 4.6, 5.6, 4, 'clav' + side);
    S.ell([s * 11, 34, -3.5], [4, 9.5, 6], 3, 'spine2', [0, 0, s * 0.25]);
    S.ell([s * 17, 44.6, 0], [6.6, 6.2, 6.4], 3, 'upperArm' + side);
    S.cone([s * 16.5, 44, 0], [s * 23, 30.5, 1.5], 5.4, 4.3, 2, 'upperArm' + side);
    S.ell([s * 19.6, 37.5, 2.6], [3.6, 5.6, 3.5], 2, 'upperArm' + side, [0, 0, s * 0.46]);
    S.ell([s * 20.6, 38, -2], [3.4, 5.8, 3.2], 2, 'upperArm' + side, [0, 0, s * 0.46]);
    S.cone([s * 23, 30.5, 1.5], [s * 26.5, 17, 4], 4.6, 3.3, 2, 'foreArm' + side);
    S.ell([s * 24.2, 26.5, 2.6], [4.4, 5.8, 4.0], 2, 'foreArm' + side, [0, 0, s * 0.25]);
    S.box([s * 27.0, 14.4, 4.8], [2.2, 3.0, 3.1], 1.4, 1.3, 'hand' + side);
    for (let i = 0; i < 4; i++) { const z = 7.3 - i * 1.68, r = i === 3 ? 0.95 : 1.12; S.cone([s * 28.6, 11.0, z], [s * 25.6, 10.5, z], r, r * 0.95, 0.22, 'hand' + side); S.sph([s * 28.4, 11.6, z], r * 1.08, 0.3, 'hand' + side); }
    S.cone([s * 25.6, 14.6, 7.3], [s * 25.0, 11.6, 8.1], 1.08, 0.98, 0.5, 'hand' + side);
    S.cone([s * 7.5, 16.5, 0], [s * 8.5, 8.5, 2], 6.2, 4.6, 3, 'thigh' + side);
    S.ell([s * 8.4, 13, 0.4], [5.6, 5.4, 5.6], 3, 'thigh' + side);
    S.cone([s * 8.5, 8.5, 2], [s * 9, 2.4, 1], 4.4, 3.1, 2, 'shin' + side);
    S.ell([s * 8.9, 6, -0.3], [3.4, 3.4, 3.2], 1.5, 'shin' + side);
    S.ell([s * 9.3, 1.3, 3.6], [3.6, 1.6, 5.8], 1.5, 'foot' + side);
    S.ell([s * 9.0, 1.5, -0.8], [2.6, 1.6, 2.2], 1.2, 'foot' + side);
    for (let i = 0; i < 4; i++) S.sph([s * (10.8 - i * 1.25), 0.95, 8.7 - Math.abs(i - 1.5) * 0.35], 0.95, 0.6, 'foot' + side);
    S.sph([s * 7.1, 1.1, 7.0], 1.2, 0.6, 'foot' + side);
  });
  S.floorY = 0;
  // fur: jagged tufts on shoulders, back, arms, flanks and legs (each side seeded differently)
  const R = [
    { c: [18, 49, -1], r: [5, 3, 5], flow: [0.45, -0.6, -0.65], face: [0.3, 1, -0.2], n: 10, len: [2.8, 4.4], rad: [1.2, 1.8], tag: 'upperArm' },
    { c: [21.5, 39, -3.5], r: [3, 6, 2.5], flow: [0.4, -1, -0.5], face: [0.6, 0, -0.8], n: 8, len: [2.4, 3.8], rad: [1.0, 1.5], tag: 'upperArm' },
    { c: [22, 40, 1], r: [3, 5, 2], flow: [0.6, -1, 0], face: [1, 0, 0], n: 5, len: [2.0, 3.2], rad: [0.9, 1.3], tag: 'upperArm' },
    { c: [23.6, 30.5, -2.5], r: [2.5, 2.5, 2.5], flow: [0.3, -0.7, -1], face: [0.4, -0.2, -1], n: 6, len: [3.0, 4.6], rad: [1.1, 1.5], tag: 'foreArm' },
    { c: [25.5, 23.5, -0.8], r: [2.5, 5, 2], flow: [0.35, 0.4, -1], face: [0.5, 0, -1], n: 6, len: [2.0, 3.2], rad: [0.9, 1.3], tag: 'foreArm' },
    { c: [26.8, 18.8, 3], r: [2.8, 1.4, 3], flow: [0.25, -1, 0.1], face: [1, 0.2, 0], n: 6, len: [1.5, 2.3], rad: [0.8, 1.1], tag: 'foreArm' },
    { c: [13, 28, -3], r: [2.5, 6, 4], flow: [0.3, -1, -0.3], face: [1, 0, -0.3], n: 7, len: [2.4, 3.6], rad: [1.1, 1.6], tag: 'spine2' },
    { c: [6, 45.5, -8], r: [6, 4, 3], flow: [0.2, -0.8, -0.6], face: [0, 0.4, -1], n: 9, len: [2.8, 4.2], rad: [1.3, 1.9], tag: 'spine3' },
    { c: [6, 35, -9.5], r: [6, 6, 3], flow: [0.1, -1, -0.4], face: [0, 0, -1], n: 8, len: [2.4, 3.6], rad: [1.2, 1.7], tag: 'spine2' },
    { c: [5, 22, -7.5], r: [5, 4, 3], flow: [0.1, -1, -0.4], face: [0, 0, -1], n: 5, len: [2.2, 3.2], rad: [1.1, 1.5], tag: 'hips' },
    { c: [13, 13, -0.5], r: [2.5, 4, 4], flow: [0.3, -1, -0.4], face: [1, 0, -0.2], n: 6, len: [2.4, 3.6], rad: [1.1, 1.5], tag: 'thigh' },
    { c: [10, 6, -2.5], r: [2, 2.5, 1.5], flow: [0.2, -1, -0.5], face: [0.3, 0, -1], n: 4, len: [1.8, 2.6], rad: [0.9, 1.2], tag: 'shin' },
    { c: [10.5, 3.6, 1], r: [2.5, 1, 3], flow: [0.3, -1, 0.2], face: [1, 0.3, 0.2], n: 5, len: [1.3, 2.0], rad: [0.7, 1.0], tag: 'shin' },
  ];
  R.forEach((o, i) => both((s, side) => tufts(S, { ...o, c: [s * o.c[0], o.c[1], o.c[2]], flow: [s * o.flow[0], o.flow[1], o.flow[2]], face: [s * o.face[0], o.face[1], o.face[2]], tag: o.tag + (['spine2', 'spine3', 'hips'].includes(o.tag) ? '' : side), seed: i * 13 + (s > 0 ? 1 : 7) })));
  return S;
}

function headShape() {
  const S = new Shape();
  S.ell([0, 53.4, 1.6], [6.3, 6.0, 6.2], 2, 'head');
  S.ell([0, 56.3, 0.4], [4.9, 3.6, 5.1], 2.5, 'head');
  S.ell([0, 53, -2.6], [5.2, 4.6, 3.6], 2.5, 'head');
  S.ell([0, 47.8, 0], [5.0, 3.6, 4.6], 2.5, 'head');
  S.ell([0, 53.5, 7.0], [6.0, 1.5, 2.2], 1.4, 'head');
  both((s) => {
    S.ell([s * 2.9, 53.55, 7.35], [2.7, 1.35, 1.9], 1.2, 'head', [0, 0, -s * 0.12]);
    S.ell([s * 4.3, 50.6, 5.8], [2.4, 2.1, 2.5], 1.5, 'head');
    S.ell([s * 1.45, 50.3, 9.7], [1.0, 0.95, 1.0], 0.6, 'head');
    S.ell([s * 4.4, 48.2, 3.6], [2.1, 3.0, 2.9], 1.8, 'head');
    S.ell([s * 6.35, 52.3, 0.6], [0.85, 1.7, 1.4], 0.7, 'head', [0, s * 0.3, 0]);
  });
  S.cone([0, 52.6, 8.0], [0, 51.2, 9.5], 1.0, 1.15, 1.0, 'head');
  S.ell([0, 50.6, 10.0], [2.25, 1.25, 1.45], 0.9, 'head');
  S.ell([0, 49.6, 7.7], [4.7, 2.3, 3.7], 1.6, 'head');
  S.ell([0, 48.95, 10.55], [4.1, 0.75, 0.95], 0.7, 'head');
  S.ell([0, 47.4, 7.2], [4.5, 2.1, 3.7], 1.4, 'jaw');
  S.ell([0, 48.05, 10.25], [3.8, 0.72, 0.9], 0.7, 'jaw');
  S.ell([0, 46.2, 8.6], [2.6, 1.3, 1.6], 1.2, 'jaw');
  both((s) => { S.cutSph([s * 2.65, 51.75, 8.3], 1.6, 0.7); S.cutEll([s * 0.95, 50.0, 10.9], [0.55, 0.38, 0.6], 0.25); S.cutSph([s * 6.95, 52.3, 0.9], 0.55, 0.3); });
  S.cutEll([0, 48.5, 7.4], [4.35, 0.28, 4.4], 0.25);
  const R = [
    { c: [6.0, 49.5, 3.0], r: [1.0, 2.5, 2.0], flow: [1, -0.5, -0.4], face: [1, 0, 0.1], n: 7, len: [1.6, 2.6], rad: [0.7, 1.1] },
    { c: [5.4, 46.8, 3.4], r: [1.4, 1.2, 1.8], flow: [0.6, -1, 0], face: [0.6, -0.6, 0.2], n: 4, len: [1.3, 2.0], rad: [0.6, 0.9] },
    { c: [2.5, 50.5, -4.5], r: [3, 2.5, 1.5], flow: [0.2, -0.8, -0.7], face: [0, -0.1, -1], n: 6, len: [1.8, 3.0], rad: [0.9, 1.3] },
    { c: [5.6, 55.5, 0.5], r: [1.0, 1.5, 2.5], flow: [0.8, -0.2, -0.6], face: [1, 0.3, 0], n: 5, len: [1.4, 2.2], rad: [0.7, 1.0] },
    { c: [2.5, 56, -3.5], r: [2.5, 1.5, 1.5], flow: [0.2, 0.2, -1], face: [0, 0.3, -1], n: 4, len: [1.5, 2.4], rad: [0.8, 1.1] },
  ];
  R.forEach((o, i) => both((s) => tufts(S, { ...o, c: [s * o.c[0], o.c[1], o.c[2]], flow: [s * o.flow[0], o.flow[1], o.flow[2]], face: [s * o.face[0], o.face[1], o.face[2]], tag: 'head', seed: 100 + i * 13 + (s > 0 ? 1 : 7), k: 0.45, tip: 0.1 })));
  return S;
}

// head vs jaw: hard split at the mouth slit, soft over the cheeks behind the corners
function jawWeight(x, y, z) {
  const ax = Math.abs(x);
  let below = sstep(0.22, -0.22, y - 48.5);
  const corner = sstep(2.6, 5.6, ax);
  below = lerp(below, sstep(50.6, 46.0, y) * (1 - 0.5 * sstep(4.2, 6.2, ax)), corner);
  return clamp(below * sstep(1.0, 4.2, z) * sstep(43.8, 46.2, y) * (1 - sstep(6.2, 7.6, ax)));
}

// ---------------------------------------------------------------- colours (linear)
const COL = {
  fur: [0.07, 0.05, 0.042], fur2: [0.105, 0.072, 0.055], skin: [0.44, 0.34, 0.215], skinDark: [0.17, 0.12, 0.10],
  mouth: [0.11, 0.018, 0.022], nostril: [0.025, 0.018, 0.016], lip: [0.13, 0.085, 0.075],
};
const vnoise = (x, y, z) => {
  const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z), fx = x - ix, fy = y - iy, fz = z - iz;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy), w = fz * fz * (3 - 2 * fz);
  const hh = (a, b, c) => hash(a * 157.31 + b * 113.97 + c * 271.13);
  const l = (a, b, t) => a + (b - a) * t;
  return l(l(l(hh(ix, iy, iz), hh(ix + 1, iy, iz), u), l(hh(ix, iy + 1, iz), hh(ix + 1, iy + 1, iz), u), v), l(l(hh(ix, iy, iz + 1), hh(ix + 1, iy, iz + 1), u), l(hh(ix, iy + 1, iz + 1), hh(ix + 1, iy + 1, iz + 1), u), v), w);
};
const mix3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
function furCol(x, y, z) { const n = vnoise(x * 0.18, y * 0.18, z * 0.18) * 0.7 + vnoise(x * 0.5, y * 0.5, z * 0.5) * 0.3; return mix3(COL.fur, COL.fur2, sstep(0.35, 0.75, n)); }

// ---------------------------------------------------------------- skinning weights
function adjacency(nv, idx) {
  const deg = new Uint32Array(nv + 1);
  for (let t = 0; t < idx.length; t += 3) for (let e = 0; e < 3; e++) { deg[idx[t + e]] += 2; }
  const off = new Uint32Array(nv + 1); for (let i = 0; i < nv; i++) off[i + 1] = off[i] + deg[i];
  const nb = new Uint32Array(off[nv]), fill = off.slice(0, nv);
  for (let t = 0; t < idx.length; t += 3) for (let e = 0; e < 3; e++) { const a = idx[t + e], b = idx[t + (e + 1) % 3], c = idx[t + (e + 2) % 3]; nb[fill[a]++] = b; nb[fill[a]++] = c; }
  return { off, nb };
}
function finishWeights(W, nv, nbn, adj, iters) {
  let A = W, Bf = new Float32Array(W.length);
  for (let it = 0; it < iters; it++) {
    for (let v = 0; v < nv; v++) {
      const o0 = adj.off[v], o1 = adj.off[v + 1], n = o1 - o0;
      for (let b = 0; b < nbn; b++) { let s = 0; for (let o = o0; o < o1; o++) s += A[adj.nb[o] * nbn + b]; Bf[v * nbn + b] = n ? 0.5 * A[v * nbn + b] + (0.5 * s) / n : A[v * nbn + b]; }
    }
    const tmp = A; A = Bf; Bf = tmp;
  }
  const si = new Uint16Array(nv * 4), sw = new Float32Array(nv * 4);
  for (let v = 0; v < nv; v++) {
    const top = [];
    for (let b = 0; b < nbn; b++) { const w = A[v * nbn + b]; if (w > 1e-4) top.push([w, b]); }
    top.sort((p, q) => q[0] - p[0]);
    let sum = 0; for (let k = 0; k < Math.min(4, top.length); k++) sum += top[k][0];
    for (let k = 0; k < 4; k++) { if (k < top.length && sum > 0) { si[v * 4 + k] = top[k][1]; sw[v * 4 + k] = top[k][0] / sum; } }
    if (!top.length) { si[v * 4] = 0; sw[v * 4] = 1; }
  }
  return { si, sw };
}

// ---------------------------------------------------------------- shaders
const SNOISE = `
vec3 m289v3(vec3 x){ return x - floor(x * (1. / 289.)) * 289.; }
vec4 m289v4(vec4 x){ return x - floor(x * (1. / 289.)) * 289.; }
vec4 permt(vec4 x){ return m289v4(((x * 34.) + 1.) * x); }
vec4 tInvSqrt(vec4 r){ return 1.79284291400159 - 0.85373472095314 * r; }
float snoise(vec3 v){
  const vec2 C = vec2(1. / 6., 1. / 3.); const vec4 D = vec4(0., .5, 1., 2.);
  vec3 i = floor(v + dot(v, C.yyy)); vec3 x0 = v - i + dot(i, C.xxx);
  vec3 g = step(x0.yzx, x0.xyz); vec3 l = 1. - g; vec3 i1 = min(g.xyz, l.zxy); vec3 i2 = max(g.xyz, l.zxy);
  vec3 x1 = x0 - i1 + C.xxx; vec3 x2 = x0 - i2 + C.yyy; vec3 x3 = x0 - D.yyy;
  i = m289v3(i);
  vec4 p = permt(permt(permt(i.z + vec4(0., i1.z, i2.z, 1.)) + i.y + vec4(0., i1.y, i2.y, 1.)) + i.x + vec4(0., i1.x, i2.x, 1.));
  float n_ = .142857142857; vec3 ns = n_ * D.wyz - D.xzx;
  vec4 j = p - 49. * floor(p * ns.z * ns.z);
  vec4 x_ = floor(j * ns.z); vec4 y_ = floor(j - 7. * x_);
  vec4 x = x_ * ns.x + ns.yyyy; vec4 y = y_ * ns.x + ns.yyyy; vec4 h = 1. - abs(x) - abs(y);
  vec4 b0 = vec4(x.xy, y.xy); vec4 b1 = vec4(x.zw, y.zw);
  vec4 s0 = floor(b0) * 2. + 1.; vec4 s1 = floor(b1) * 2. + 1.; vec4 sh = -step(h, vec4(0.));
  vec4 a0 = b0.xzyw + s0.xzyw * sh.xxyy; vec4 a1 = b1.xzyw + s1.xzyw * sh.zzww;
  vec3 p0 = vec3(a0.xy, h.x); vec3 p1 = vec3(a0.zw, h.y); vec3 p2 = vec3(a1.xy, h.z); vec3 p3 = vec3(a1.zw, h.w);
  vec4 nrm = tInvSqrt(vec4(dot(p0, p0), dot(p1, p1), dot(p2, p2), dot(p3, p3)));
  p0 *= nrm.x; p1 *= nrm.y; p2 *= nrm.z; p3 *= nrm.w;
  vec4 m = max(.6 - vec4(dot(x0, x0), dot(x1, x1), dot(x2, x2), dot(x3, x3)), 0.); m = m * m;
  return 42. * dot(m * m, vec4(dot(p0, x0), dot(p1, x1), dot(p2, x2), dot(p3, x3)));
}
`;
const OVERLAY_VS = `
#include <common>
#include <skinning_pars_vertex>
varying vec3 vRest; varying vec3 vN; varying vec3 vV;
void main() {
  vRest = position;
  #include <beginnormal_vertex>
  #include <skinbase_vertex>
  #include <skinnormal_vertex>
  #include <defaultnormal_vertex>
  #include <begin_vertex>
  #include <skinning_vertex>
  transformed += normalize(objectNormal) * 0.06;
  vec4 mv = modelViewMatrix * vec4(transformed, 1.0);
  vV = -mv.xyz; vN = normalize(transformedNormal);
  gl_Position = projectionMatrix * mv;
}
`;
const OVERLAY_FS = `
uniform float uTime; uniform float uFront; uniform float uVein; uniform float uGold;
uniform vec3 uCrystal; uniform vec3 uVeinCol; uniform vec3 uGoldCol;
varying vec3 vRest; varying vec3 vN; varying vec3 vV;
${SNOISE}
void main() {
  vec3 col = vec3(0.);
  if (uVein > 0.001) {
    vec3 q = vRest - uCrystal;
    float d = length(q * vec3(1., 0.7, 1.));
    if (d < uFront + 6.) {
      vec3 p = vRest * 0.5;
      vec3 w = vec3(snoise(p * 0.4 + 1.7), snoise(p * 0.4 + 9.2), snoise(p * 0.4 + 4.1));
      float n1 = snoise(p + w * 1.2);
      float n2 = snoise(p * 1.9 + w * 1.5 + 5.);
      float tt = clamp(1. - d / max(uFront, 1.), 0., 1.);
      float region = smoothstep(-4.5, 0.5, q.x) * (1. - smoothstep(6.5, 10.5, q.x)) * smoothstep(-8., -2.5, q.y) * (1. - smoothstep(7., 12., q.y));
      float w1 = 0.012 + 0.035 * tt * tt;
      float v1 = 1. - smoothstep(w1, w1 + fwidth(n1) * 1.2 + 0.006, abs(n1));
      float v2 = (1. - smoothstep(0.01, 0.016 + fwidth(n2) * 1.2, abs(n2))) * smoothstep(0.35, 0.8, tt) * 0.6;
      float grow = smoothstep(uFront + 0.5, uFront - 2.5, d + n2 * 1.2);
      float pls = 0.55 + 0.45 * sin(d * 0.9 - uTime * 7.);
      float core = smoothstep(4.0, 0., d) * 0.8;
      col += uVeinCol * (max(v1, v2) * pls * (0.35 + 1.2 * tt) * region + core * 0.45) * grow * uVein;
    }
  }
  if (uGold > 0.001) {
    float ndv = clamp(dot(normalize(vN), normalize(vV)), 0., 1.);
    col += uGoldCol * pow(1. - ndv, 4.0) * uGold;
  }
  gl_FragColor = vec4(col, 1.);
}
`;
const EYE_VS = `
varying vec3 vP;
void main() { vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
`;
const EYE_FS = `
uniform vec3 uGaze; uniform float uIris; uniform float uPupil; uniform float uWhite; uniform vec3 uGlow; uniform vec3 uIrisCol; uniform vec3 uSclera; uniform float uSide;
varying vec3 vP;
float capMask(vec3 d, vec3 c, float ang) { float a = acos(clamp(dot(d, c), -1., 1.)); float aa = fwidth(a) * 1.2 + 1e-4; return 1. - smoothstep(ang - aa, ang + aa, a); }
void main() {
  vec3 d = normalize(vP);
  vec3 gz = normalize(uGaze);
  float a = acos(clamp(dot(d, gz), -1., 1.));
  float aa = fwidth(a) * 1.2 + 1e-4;
  vec3 col = uSclera * mix(1.0, 0.42, smoothstep(0.05, 0.8, d.y));
  col *= mix(1.0, 0.8, smoothstep(0.2, 0.9, abs(d.x)));
  float iris = (1. - smoothstep(uIris - aa, uIris + aa, a)) * step(0.004, uIris);
  vec3 upv = normalize(vec3(0., 1., 0.) - gz * gz.y);
  float vy = dot(d - gz * dot(d, gz), upv) / max(sin(uIris), 1e-3);
  vec3 ic = uIrisCol * mix(2.2, 0.35, smoothstep(-0.9, 0.75, vy));
  ic = mix(ic, uIrisCol * 0.18, smoothstep(uIris * 0.72, uIris, a));
  col = mix(col, ic, iris);
  float pup = (1. - smoothstep(uPupil - aa, uPupil + aa, a)) * step(0.004, uPupil);
  col = mix(col, vec3(0.008, 0.006, 0.006), pup);
  vec3 h1 = normalize(gz + vec3(-0.24 * uSide - 0.08, 0.3, 0.));
  vec3 h2 = normalize(gz + vec3(0.16 * uSide + 0.06, -0.2, 0.));
  float hl = max(capMask(d, h1, 0.11 * clamp(uIris / 0.55, 0.5, 1.3)), capMask(d, h2, 0.05 * clamp(uIris / 0.55, 0.5, 1.3)) * 0.85);
  col = mix(col, vec3(1.7), hl * step(0.004, uIris));
  col = mix(col, uGlow * mix(1.0, 0.75, smoothstep(0.3, 0.9, d.y)), uWhite);
  gl_FragColor = vec4(col, 1.);
}
`;

function spikeGeometry() {
  const seg = 7, rings = 9, pos = [], idx = [];
  for (let j = 0; j <= rings; j++) {
    const v = j / rings, r = Math.pow(1 - v, 0.8), bend = 0.22 * v * v;
    for (let i = 0; i < seg; i++) { const a = (i / seg) * Math.PI * 2; pos.push(Math.cos(a) * r * 0.5, v, Math.sin(a) * r * 0.3 + bend); }
  }
  for (let j = 0; j < rings; j++) for (let i = 0; i < seg; i++) { const a = j * seg + i, b = j * seg + ((i + 1) % seg), c = (j + 1) * seg + i, d = (j + 1) * seg + ((i + 1) % seg); idx.push(a, c, b, b, c, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
function crystalGeometry(r, h, tip) {
  const pts = [new THREE.Vector2(0, -1.5), new THREE.Vector2(r * 0.85, -1.5), new THREE.Vector2(r, 0), new THREE.Vector2(r * 0.96, h), new THREE.Vector2(0, h + tip)];
  const g = new THREE.LatheGeometry(pts, 6); return g.toNonIndexed();
}
function radialTexture() {
  const n = 64, d = new Uint8Array(n * n * 4);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x = (i + 0.5) / n * 2 - 1, y = (j + 0.5) / n * 2 - 1, r = Math.sqrt(x * x + y * y); const v = Math.max(0, 1 - r); const a = Math.pow(v, 2.2); d.set([255, 255, 255, Math.round(255 * a)], (j * n + i) * 4); }
  const t = new THREE.DataTexture(d, n, n, THREE.RGBAFormat); t.needsUpdate = true; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearFilter; return t;
}

// ---------------------------------------------------------------- poses
const P0 = {
  hip: [0, 0, 0], hips: [0, 0, 0], spine1: [0, 0, 0], spine2: [0, 0, 0], spine3: [0, 0, 0], neck: [0, 0, 0], head: [0, 0, 0],
  clavL: [0, 0, 0], clavR: [0, 0, 0], handL: [-25, 17.5, 5.5], handR: [25, 17.5, 5.5], poleL: [-1, 0, -0.6], poleR: [1, 0, -0.6],
  wristL: [0, 0, 0], wristR: [0, 0, 0], footL: [-9, 2.2, 1], footR: [9, 2.2, 1], kneeL: [-0.25, 0, 1], kneeR: [0.25, 0, 1],
  jaw: 0, brow: 0, browUp: 0, lid: 0.22, white: 0, pop: 1, iris: 0.6, pupil: 0.3, gaze: [0, 0], clutch: 0,
};
function blend(a, b, w) {
  if (w <= 0) return a; if (w >= 1) return b;
  const o = {};
  for (const k in a) { const va = a[k], vb = b[k]; o[k] = Array.isArray(va) ? va.map((v, i) => v + (vb[i] - v) * w) : va + (vb - va) * w; }
  return o;
}
const cp = (p) => { const o = {}; for (const k in p) o[k] = Array.isArray(p[k]) ? p[k].slice() : p[k]; return o; };
const addv = (a, b, s = 1) => { a[0] += b[0] * s; a[1] += b[1] * s; a[2] += b[2] * s; };
const yawKeys = [[0, 0.1], [0.35, 0.42], [1.0, 0.38], [1.3, -0.28], [1.9, -0.34], [2.15, -0.15]];

function poseIdle(t) {
  const p = cp(P0), b = Math.sin((t * Math.PI * 2) / 3.4);
  p.spine2[0] = 0.02 * b; p.spine3[0] = -0.025 * b; p.clavL[2] = -0.02 * b; p.clavR[2] = 0.02 * b;
  const yaw = keys(yawKeys, t), lead = keys(yawKeys, t + 0.2);
  p.head = [0.12, yaw * 0.7, 0.02 * Math.sin(t * 0.9)]; p.neck = [0.05, yaw * 0.3, 0];
  p.gaze = [clamp((lead - yaw) * 2.2 + yaw * 0.25, -0.45, 0.45), -0.12];
  p.hips[2] = 0.015 * Math.sin(t * 1.3); p.hip[0] = 0.25 * Math.sin(t * 1.3);
  p.handL[1] += 0.3 * b; p.handR[1] += 0.3 * b;
  p.lid = 0.24 + 0.76 * Math.max(0, 1 - Math.abs(t - 1.62) / 0.07);
  return p;
}
function poseFlinch(t) {
  const u = t - T.impact, p = cp(P0);
  const kick = Math.exp(-Math.max(0, u) * 7) * sstep(0, 0.04, u);
  p.spine2 = [0.06, -0.12, 0.06]; p.spine3 = [0.12, -0.25 - 0.18 * kick, 0.14 + 0.1 * kick]; p.neck = [0.12, -0.25, 0.05]; p.head = [0.28, -0.45, 0.12];
  p.clavL = [0, 0, -0.18 - 0.1 * kick];
  p.clutch = 1; p.poleR = [0.3, -1, 0.8];
  p.handL = [-27.5, 23, 1.5]; p.poleL = [-1, 0.1, -0.5];
  p.hip = [0, -0.8, 0];
  p.jaw = 0.24; p.brow = -0.8; p.browUp = 0.25; p.lid = 0.72; p.gaze = [-0.3, -0.3]; p.iris = 0.55; p.pupil = 0.22;
  const sh = 0.012; addv(p.spine3, [jit(t, 41, 0) * sh, jit(t, 37, 1) * sh, 0]); addv(p.head, [jit(t, 47, 3) * sh, jit(t, 43, 2) * sh, 0]);
  return p;
}
function poseInfected(t, S) {
  const p = cp(P0);
  const turn = 1 - sstep(2.95, 3.35, t);
  p.spine2 = [0.06, -0.04, 0.03]; p.spine3 = [0.08, -0.06, 0.05]; p.neck = [0.06, -0.12 * turn, 0.02]; p.head = [0.06, -0.3 * turn, 0.04 * turn];
  p.clavL = [0, 0, -0.12]; p.clavR = [0, 0, -0.04];
  p.handR = [10, 28, 15]; p.poleR = [1, -0.7, 0.1]; p.handL = [-26, 20, 7]; p.poleL = [-1, 0, -0.4];
  p.wristR = [-0.4, 0, 0.2];
  p.hip = [0, -1.2, 0];
  const sh = 0.01 + 0.022 * sstep(2.6, 4.3, t);
  addv(p.spine3, [jit(t, 41, 0) * sh, jit(t, 37, 1) * sh, jit(t, 29, 2) * sh * 0.6]); addv(p.head, [jit(t, 47, 3) * sh * 1.2, jit(t, 43, 0.5) * sh, 0]);
  addv(p.handR, [jit(t, 39, 1) * 0.5, jit(t, 33, 2) * 0.5, 0]);
  const zp = pulse(t - T.zoom1, 0.1) + pulse(t - T.zoom2, 0.1); p.head[0] -= 0.1 * zp; p.spine3[0] -= 0.04 * zp;
  const ang = sstep(3.1, 3.4, t);
  p.white = S.eyes; p.iris = lerp(0.5, 0.0, sstep(3.15, 3.32, t)); p.pupil = lerp(0.14, 0.0, sstep(3.12, 3.28, t));
  p.brow = lerp(-0.7, 1.0, ang); p.browUp = lerp(0.45, -0.25, ang); p.lid = lerp(0.04, 0.3, ang);
  p.jaw = lerp(0.14, 0.2, ang) + 0.03 * jit(t, 31, 0.3); p.gaze = [lerp(-0.4, 0, sstep(2.9, 3.2, t)), lerp(-0.2, 0, sstep(2.9, 3.2, t))];
  return p;
}
function poseWindup(t) {
  const p = cp(P0);
  p.spine2 = [0.16, 0, 0]; p.spine3 = [0.2, 0, 0]; p.neck = [0.2, 0, 0]; p.head = [0.22, 0, 0];
  p.clavL = [0, 0, -0.2]; p.clavR = [0, 0, 0.2];
  p.handL = [-22, 25, 9]; p.handR = [22, 25, 9]; p.poleL = [-1, 0.1, -0.4]; p.poleR = [1, 0.1, -0.4];
  p.hip = [0, -1.8, 0]; p.kneeL = [-0.6, 0, 1]; p.kneeR = [0.6, 0, 1];
  p.white = 1; p.iris = 0; p.pupil = 0; p.brow = 1; p.browUp = -0.3; p.lid = 0.34; p.jaw = 0.12;
  return p;
}
function poseRoar(t, S) {
  const p = cp(P0), pw = S.power, gb = S.goldFlash;
  p.hip = [0, -2.3, -0.4];
  p.spine1 = [-0.04, 0, 0]; p.spine2 = [-0.08, 0, 0]; p.spine3 = [-0.12 - 0.04 * gb, 0, 0]; p.neck = [0.0, 0, 0]; p.head = [-0.02 - 0.06 * gb, 0, 0];
  p.clavL = [0, 0.1, 0.07]; p.clavR = [0, -0.1, -0.07];
  p.handL = [-23.5 - 1.5 * gb, 21.5 - 1.5 * gb, 7.5]; p.handR = [23.5 + 1.5 * gb, 21.5 - 1.5 * gb, 7.5];
  p.poleL = [-1, 0.25, -0.55]; p.poleR = [1, 0.25, -0.55];
  p.wristL = [-0.35, 0, -0.25]; p.wristR = [-0.35, 0, 0.25];
  p.kneeL = [-0.7, 0, 1]; p.kneeR = [0.7, 0, 1];
  const v = 0.006 + 0.028 * pw;
  addv(p.spine2, [jit(t, 53, 0) * v, jit(t, 47, 1) * v, jit(t, 59, 2) * v]); addv(p.spine3, [jit(t, 61, 3) * v, jit(t, 43, 4) * v, jit(t, 67, 5) * v]);
  addv(p.head, [jit(t, 71, 6) * v * 1.4, jit(t, 57, 7) * v, jit(t, 49, 8) * v]); addv(p.neck, [jit(t, 63, 9) * v, 0, 0]);
  const hv = 0.2 + 0.6 * pw;
  addv(p.handL, [jit(t, 51, 1) * hv, jit(t, 45, 2) * hv, jit(t, 39, 3) * hv]); addv(p.handR, [jit(t, 55, 4) * hv, jit(t, 41, 5) * hv, jit(t, 37, 6) * hv]);
  p.hip[1] += jit(t, 33, 1) * 0.15 * pw;
  p.white = 1; p.iris = 0; p.pupil = 0; p.brow = 1; p.browUp = -0.35; p.lid = 0.3;
  p.jaw = sstep(4.5, 4.85, t) * (0.96 + 0.04 * jit(t, 37, 2));
  return p;
}
function poseFlail(t, S) {
  const p = cp(P0), w = 13, u = Math.max(0, t - T.hit);
  p.handL = [-21 + 5 * Math.sin(w * t), 50 + 7 * Math.sin(w * t * 1.1 + 1), 6 + 6 * Math.cos(w * t)];
  p.handR = [21 + 5 * Math.sin(w * t + 2), 49 + 7 * Math.sin(w * t * 0.9 + 3), 6 + 6 * Math.cos(w * t + 1.5)];
  p.poleL = [-1, -0.3, -0.3]; p.poleR = [1, -0.3, -0.3];
  p.footL = [-10 + 2 * Math.sin(w * t), 6 + 4 * Math.sin(w * t + 0.5), 4 + 4 * Math.cos(w * t)];
  p.footR = [10 + 2 * Math.sin(w * t + 2.2), 6 + 4 * Math.sin(w * t + 2.7), 4 + 4 * Math.cos(w * t + 2.2)];
  p.kneeL = [-0.3, 0, 1]; p.kneeR = [0.3, 0, 1];
  p.spine2 = [-0.15, 0.08 * Math.sin(t * 9), 0]; p.spine3 = [-0.12, 0.1 * Math.sin(t * 9 + 1), 0]; p.head = [-0.15 + 0.1 * Math.sin(t * 11), 0.2 * Math.sin(t * 7), 0.1 * Math.sin(t * 8)];
  p.white = 0; p.iris = 0.34; p.pupil = 0.1; p.pop = 1.32 + 0.06 * Math.sin(t * 20); p.lid = 0; p.brow = -1; p.browUp = 0.85;
  p.jaw = 0.62 + 0.08 * Math.sin(t * 15); p.gaze = [0.05 * Math.sin(t * 13), 0.05];
  if (u < 0.12) { p.pop = 1.15 + 1.6 * u; p.jaw = 0.4 + 2 * u; }
  return p;
}

// ---------------------------------------------------------------- the module
export default class Ape {
  constructor(ctx) {
    const t0 = performance.now();
    this.ctx = ctx;
    this.root = new THREE.Group(); this.root.name = 'ape';
    this.pivot = new THREE.Group(); this.pivot.position.set(0, 32, 0); this.root.add(this.pivot);
    this.body = new THREE.Group(); this.body.position.set(0, -32, 0); this.pivot.add(this.body);
    this.gold = 0;
    this._buildRig();
    this._buildMeshes();
    this._buildParts();
    this.root.position.set(...LAYOUT.ape);
    ctx.scene.add(this.root);
    this.buildSeconds = (performance.now() - t0) / 1000;
    console.log(`[ape] built in ${this.buildSeconds.toFixed(1)}s: body ${this.stats.body} tris, head ${this.stats.head} tris`);
  }

  _buildRig() {
    this.bones = {}; this.rest = {};
    for (const [name, , pos] of BONES) { const b = new THREE.Bone(); b.name = name; this.bones[name] = b; this.rest[name] = new THREE.Vector3(...pos); }
    for (const [name, parent] of BONES) { const b = this.bones[name]; if (parent) { this.bones[parent].add(b); b.position.copy(this.rest[name]).sub(this.rest[parent]); } else b.position.copy(this.rest[name]); }
    this.boneList = BONES.map((b) => this.bones[b[0]]);
    this.boneIndex = Object.fromEntries(BONES.map((b, i) => [b[0], i]));
    this.skeleton = new THREE.Skeleton(this.boneList);
  }

  _geometry(mesh, colorFn, weightFn) {
    const { P, N, idx } = mesh, nv = P.length / 3, nb = BONES.length;
    const W = new Float32Array(nv * nb), col = new Float32Array(nv * 3);
    for (let v = 0; v < nv; v++) {
      const x = P[v * 3], y = P[v * 3 + 1], z = P[v * 3 + 2];
      weightFn(x, y, z, W, v * nb);
      const c = colorFn(x, y, z, N[v * 3], N[v * 3 + 1], N[v * 3 + 2], W, v * nb);
      col[v * 3] = c[0]; col[v * 3 + 1] = c[1]; col[v * 3 + 2] = c[2];
    }
    const adj = adjacency(nv, idx);
    const { si, sw } = finishWeights(W, nv, nb, adj, 2);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(P, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(N, 3));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4));
    g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
    g.setIndex(idx.length > 65535 * 3 ? new THREE.Uint32BufferAttribute(idx, 1) : new THREE.Uint32BufferAttribute(idx, 1));
    g.computeBoundingSphere();
    return g;
  }

  _buildMeshes() {
    const BI = this.boneIndex, sigma = 1.25;
    // ---- body
    const bs = bodyShape(); this.bodyShape = bs;
    const bm = meshNarrow((x, y, z) => bs.eval(x, y, z), [-37, -0.6, -15], [37, 53, 16], 236);
    const prims = [...bs.adds, ...bs.tufts];
    const handI = [BI.handL, BI.handR], footI = [BI.footL, BI.footR];
    const bodyW = (x, y, z, W, o) => {
      let fmin = 1e9; const cand = [];
      for (const p of prims) { const dx = x - p.x, dy = y - p.y, dz = z - p.z; if (Math.sqrt(dx * dx + dy * dy + dz * dz) - p.br > fmin + 4 * sigma) continue; const f = p.f(x, y, z); if (f < fmin) fmin = f; cand.push(f, p); }
      for (let i = 0; i < cand.length; i += 2) {
        const f = cand[i]; if (f > fmin + 4 * sigma) continue;
        const w = Math.exp(-(f - fmin) / sigma), tag = cand[i + 1].tag;
        if (typeof tag === 'function') { const tw = tag(x, y, z); for (const k in tw) W[o + BI[k]] += w * tw[k]; } else W[o + BI[tag]] += w;
      }
    };
    const bodyC = (x, y, z, nx, ny, nz, W, o) => {
      let sum = 0; for (let b = 0; b < BONES.length; b++) sum += W[o + b];
      const hw = (W[o + handI[0]] + W[o + handI[1]]) / (sum || 1), fw = (W[o + footI[0]] + W[o + footI[1]]) / (sum || 1);
      // chest: two pec lobes over a tapering shield, a clean anime shape (not a disc)
      const ax = Math.abs(x), chestM = Math.hypot((ax - 4.2) / 8.4, (y - 38.6) / (y > 38.6 ? 3.4 : 4.4 + 0.25 * ax));
      let skin = nz > 0.05 ? sstep(1.0, 0.9, chestM) * sstep(0.15, 0.45, nz) * 0.6 : 0;
      if (hw > 0.4) { const inward = -Math.sign(x) * nx; skin = Math.max(skin, sstep(0.0, 0.45, Math.max(inward, -ny * 0.9, nz * 0.6)) * sstep(0.4, 0.8, hw)); }
      if (fw > 0.4) skin = Math.max(skin, sstep(-0.3, -0.7, ny) * sstep(0.4, 0.8, fw));
      const fur = furCol(x, y, z);
      return mix3(fur, mix3(COL.skin, COL.skinDark, 0.55), skin);
    };
    this.bodyGeo = this._geometry(bm, bodyC, bodyW);
    // ---- head (finer grid)
    const hs = headShape(); this.headShape = hs;
    const hd = (x, y, z) => [HC[0] + (x - HC[0]) / HS, HC[1] + (y - HC[1]) / HS, HC[2] + (z - HC[2]) / HS];
    const hm = meshNarrow((x, y, z) => { const q = hd(x, y, z); return hs.eval(q[0], q[1], q[2]) * HS; }, [-11.5, 42.5, -9.5], [11.5, 63, 15], 176);
    const headW = (x0, y0, z0, W, o) => { const [x, y, z] = hd(x0, y0, z0); const j = jawWeight(x, y, z); W[o + BI.head] = 1 - j; W[o + BI.jaw] = j; };
    const headC = (x0, y0, z0, nx, ny, nz) => {
      const [x, y, z] = hd(x0, y0, z0);
      const ax = Math.abs(x);
      // face mask: a heart around the eyes and the muzzle, fur above the brow and on the sides
      const ex = ax / 5.7, ey = (y - 50.3) / 4.5;
      let face = sstep(1.0, 0.9, Math.sqrt(ex * ex + ey * ey)) * sstep(2.6, 4.6, z);
      const browTop = 54.75 - 0.5 * sstep(0, 1.6, ax) + 0.25 * sstep(1.6, 4.5, ax);
      face *= sstep(browTop + 0.15, browTop - 0.15, y);
      const ear = sstep(5.9, 6.4, ax) * sstep(1.5, 0.6, Math.abs(y - 52.3)) * sstep(-1.2, 0.5, z) * sstep(0.1, 0.5, ax > 0 ? Math.sign(x) * nx : 0);
      face = Math.max(face, ear * 0.85);
      let c = mix3(furCol(x, y, z), COL.skin, face);
      // eye sockets: a darker ring for depth
      const sx = ax - 2.65, sy = y - 51.75, sz = z - 8.3, sd = Math.sqrt(sx * sx + sy * sy + sz * sz);
      c = mix3(c, COL.skinDark, sstep(2.3, 1.55, sd) * 0.85);
      // lips and the mouth interior (inside the slit)
      const lipZone = sstep(1.6, 0.6, Math.abs(y - 48.5)) * sstep(9.6, 10.4, z) * sstep(4.6, 3.6, ax);
      c = mix3(c, COL.lip, lipZone * 0.9);
      const slit = (x / 4.6) ** 2 + ((z - 7.4) / 4.6) ** 2;
      const inner = sstep(1.15, 0.9, slit) * sstep(0.9, 0.45, Math.abs(y - 48.5)) * sstep(10.45, 9.9, z);
      c = mix3(c, COL.mouth, inner);
      // nostrils
      const nsx = ax - 0.95, nsy = y - 50.0, nsz = z - 10.9;
      c = mix3(c, COL.nostril, sstep(0.75, 0.45, Math.sqrt(nsx * nsx + nsy * nsy * 1.6 + nsz * nsz)));
      return c;
    };
    this.headGeo = this._geometry(hm, headC, headW);
    this.stats = { body: this.bodyGeo.index.count / 3, head: this.headGeo.index.count / 3 };

    // ---- materials and meshes
    this.mat = toonMaterial({ color: 0xffffff, rim: 0xffb07a, rimStrength: 0.9, steps: 3, vertexColors: true, shade: 0x9070c0, shadeSat: 0.3, ambient: 2.6, term: 0.3 });
    this.bodyMesh = new THREE.SkinnedMesh(this.bodyGeo, this.mat);
    this.headMesh = new THREE.SkinnedMesh(this.headGeo, this.mat);
    this.bodyMesh.add(this.bones.hips);
    this.body.add(this.bodyMesh, this.headMesh);
    this.root.updateMatrixWorld(true);
    this.bodyMesh.bind(this.skeleton);
    this.headMesh.bind(this.skeleton, this.bodyMesh.bindMatrix);
    for (const m of [this.bodyMesh, this.headMesh]) { m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; }
    this.outlines = [outline(this.bodyMesh, { color: 0x1d120e }), outline(this.headMesh, { color: 0x1d120e })];
    // interior fur clumps (the silhouette tufts are in the SDF): back, shoulders, arms, flanks, thighs — not chest/hands/feet
    this.furMat = toonMaterial({ color: new THREE.Color(...mix3(COL.fur, COL.fur2, 0.35)), rim: 0xffb07a, rimStrength: 0.9, steps: 3, shade: 0x9070c0, shadeSat: 0.3, ambient: 2.6, term: 0.3 });
    const furMask = (x, y, z, nx, ny, nz) => {
      const ax = Math.abs(x);
      if (y < 3.5 || (ax > 22.5 && y < 19.5)) return 0;
      const chest = ax < 12 && y > 26 && y < 44 && nz > 0.05 ? 1 : 0;
      if (chest) return 0;
      const back = sstep(0.1, -0.5, nz), arm = sstep(15, 19, ax), top = sstep(40, 46, y);
      return clamp(0.35 + 0.65 * Math.max(back, arm, top)) * (ny < -0.6 ? 0.3 : 1);
    };
    const furFlow = (x, y, z, nx, ny, nz) => { const ax = Math.abs(x), sx = Math.sign(x); return ax > 21 && y < 31 && y > 18 ? [sx * 0.3, 0.45, -1] : [sx * 0.3, -1, -0.35]; };
    this.fur = furShells(this.bodyMesh, { spacing: 1.3, length: 2.3, width: 1.25, lift: 0.14, curl: 0.25, mask: furMask, flow: furFlow, material: this.furMat, seed: 7, outline: { color: 0x1d120e, px: 2.0 } });

    // ---- overlay: cyan veins + gold rim (additive, skinned, pushed out a hair)
    this.ovU = {
      uTime: { value: 0 }, uFront: { value: 0 }, uVein: { value: 0 }, uGold: { value: 0 },
      uCrystal: { value: new THREE.Vector3(-11.5, 48, 2.5) }, uVeinCol: { value: new THREE.Color(0.18, 1.25, 1.9) }, uGoldCol: { value: new THREE.Color(1.6, 0.9, 0.18) },
    };
    this.ovMat = new THREE.ShaderMaterial({ uniforms: this.ovU, vertexShader: OVERLAY_VS, fragmentShader: OVERLAY_FS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
    this.overlays = [this.bodyGeo, this.headGeo].map((g) => { const m = new THREE.SkinnedMesh(g, this.ovMat); this.body.add(m); m.bind(this.skeleton, this.bodyMesh.bindMatrix); m.frustumCulled = false; m.renderOrder = 2; return m; });
  }

  _attach(boneName, obj, restPos) { const b = this.bones[boneName]; b.add(obj); obj.position.copy(restPos).sub(this.rest[boneName]); return obj; }
  _head(obj, p) { this.headRig.add(obj); obj.position.set(p.x - HC[0], p.y - HC[1], p.z - HC[2]); return obj; }

  _buildParts() {
    const V = (x, y, z) => new THREE.Vector3(x, y, z);
    const vHC = V(...HC);
    this.headRig = new THREE.Group(); this.bones.head.add(this.headRig); this.headRig.position.copy(vHC).sub(this.rest.head); this.headRig.scale.setScalar(HS);
    this.jawRig = new THREE.Group(); this.bones.jaw.add(this.jawRig); this.jawRig.position.copy(vHC).sub(this.rest.jaw); this.jawRig.scale.setScalar(HS);
    // ---- eyes
    this.eyes = [];
    const er = 1.38;
    for (const s of [-1, 1]) {
      const g = new THREE.Group();
      this._head(g, V(s * 2.65, 51.7, 7.55));
      const u = { uGaze: { value: new THREE.Vector3(0, 0, 1) }, uIris: { value: 0.6 }, uPupil: { value: 0.3 }, uWhite: { value: 0 }, uGlow: { value: new THREE.Color(2.4, 2.5, 2.6) }, uIrisCol: { value: new THREE.Color(0.30, 0.10, 0.02) }, uSclera: { value: new THREE.Color(0.62, 0.58, 0.54) }, uSide: { value: s } };
      const ball = new THREE.Mesh(new THREE.SphereGeometry(er, 48, 32), new THREE.ShaderMaterial({ uniforms: u, vertexShader: EYE_VS, fragmentShader: EYE_FS }));
      g.add(ball);
      // upper lid: a skin cap with a dark lash line along its edge, rotating over the ball
      const lid = new THREE.Group(); g.add(lid);
      const rl = er * 1.06, th = 1.3;
      const cap = new THREE.Mesh(new THREE.SphereGeometry(rl, 32, 10, 0, Math.PI * 2, 0, th), toonMaterial({ color: new THREE.Color(...COL.skinDark), rim: 0xffb07a, rimStrength: 0.3 }));
      lid.add(cap);
      const lashG = new THREE.TorusGeometry(rl * Math.sin(th), 0.17, 6, 40, Math.PI * 1.2); lashG.rotateZ(-Math.PI * 0.1); lashG.rotateX(Math.PI / 2); lashG.translate(0, rl * Math.cos(th), 0);
      const lash = new THREE.Mesh(lashG, new THREE.MeshBasicMaterial({ color: 0x0a0605 }));
      lid.add(lash);
      // brow tuft (dark fur), angled with the brow ridge
      const brow = new THREE.Group(); this._head(brow, V(s * 2.95, 54.25, 9.15));
      const bg = new THREE.CapsuleGeometry(0.62, 3.3, 4, 12); bg.rotateZ(Math.PI / 2);
      const bp = bg.attributes.position;
      for (let i = 0; i < bp.count; i++) { const x = bp.getX(i), tt = clamp((x * s + 2.3) / 4.6); const k = lerp(1.3, 0.55, tt); bp.setY(i, bp.getY(i) * k * 0.95 + 0.28 * (1 - (2 * tt - 1) ** 2)); bp.setZ(i, bp.getZ(i) * k * 0.85); }
      bg.computeVertexNormals();
      const bmesh = new THREE.Mesh(bg, toonMaterial({ color: new THREE.Color(0.045, 0.032, 0.028), rim: 0xffb07a, rimStrength: 0.35 }));
      bmesh.rotation.set(-0.18, s * -0.28, 0);
      brow.add(bmesh); outline(bmesh, { color: 0x120a08 });
      this.eyes.push({ s, g, u, lid, brow, bmesh, browRest: brow.position.clone() });
    }
    // ---- teeth, tongue, throat
    const toothMat = toonMaterial({ color: new THREE.Color(0.78, 0.72, 0.6), rim: 0xffd0a0, rimStrength: 0.3 });
    const upper = new THREE.Group(), lower = new THREE.Group();
    this.headRig.add(upper); this.jawRig.add(lower);
    const arch = (x) => 10.05 - 0.115 * x * x;
    const tooth = (grp, x, y0, len, w, down, canine) => {
      const geo = canine ? new THREE.ConeGeometry(w * 0.5, len, 8) : new THREE.BoxGeometry(w * 0.92, len, w * 0.62);
      if (canine && !down) geo.rotateX(Math.PI);
      const m = new THREE.Mesh(geo, toothMat); m.scale.set(1, 1, canine ? 0.75 : 1); outline(m, { color: 0x2a1a14, px: 1.6 });
      m.position.set(x, y0 + (down ? -len / 2 : len / 2), arch(x) - 0.25); m.rotation.y = -x * 0.12;
      if (canine) m.rotation.x = Math.PI;
      grp.add(m); return m;
    };
    // upper row (head), lower row (jaw); positions are body-local rest (the groups sit at the origin)
    upper.position.sub(new THREE.Vector3()); lower.position.sub(new THREE.Vector3());
    for (const s of [-1, 1]) {
      tooth(upper, s * 0.5, 48.95, 1.05, 1.0, true, false); tooth(upper, s * 1.5, 48.95, 1.0, 0.98, true, false);
      const cu = tooth(upper, s * 2.6, 49.0, 2.3, 1.25, true, true); cu.rotation.x = Math.PI; cu.position.y = 49.0 - 1.1;
      tooth(upper, s * 3.6, 48.9, 0.75, 0.9, true, false);
      tooth(lower, s * 0.55, 48.1, 0.8, 0.85, false, false); tooth(lower, s * 1.5, 48.1, 0.8, 0.85, false, false);
      const cl = tooth(lower, s * 2.3, 48.0, 1.9, 1.1, false, true); cl.rotation.x = 0; cl.position.y = 48.0 + 0.9;
      tooth(lower, s * 3.35, 48.1, 0.65, 0.85, false, false);
    }
    // the groups were attached with offsets from the bones: put rest-space teeth back into bone space
    upper.position.copy(vHC).negate(); lower.position.copy(vHC).negate();
    const tongue = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 12), toonMaterial({ color: new THREE.Color(0.42, 0.07, 0.08), rim: 0xff9080, rimStrength: 0.3 }));
    tongue.scale.set(2.5, 0.62, 3.0); tongue.position.set(0, 47.95, 7.3); lower.add(tongue);
    const throat = new THREE.Mesh(new THREE.SphereGeometry(2.3, 20, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.03, 0.004, 0.006) }));
    throat.position.set(0, 48.5, 4.2); upper.add(throat);
    this.teeth = { upper, lower };

    // ---- hair: a short dark tuft that becomes tall gold super-spikes
    const sg = spikeGeometry();
    this.hairMat = toonMaterial({ color: new THREE.Color(...COL.fur), rim: 0xffb07a, rimStrength: 0.5, emissive: 0x000000 });
    this.spikes = [];
    const SP = [
      [[0, 0.1, 0.8], [0, 1, -0.22], [0, 0.5, -0.85], 11, 2.6, 2.1],
      [[1.7, -0.2, 1.4], [0.38, 1, 0.08], [0.25, 0.55, -0.6], 8.6, 2.1, 1.75], [[-1.7, -0.2, 1.4], [-0.38, 1, 0.08], [-0.25, 0.55, -0.6], 8.6, 2.1, 1.75],
      [[2.7, -0.7, -0.4], [0.72, 0.85, -0.3], [0.45, 0.45, -0.7], 9.2, 2.3, 1.85], [[-2.7, -0.7, -0.4], [-0.72, 0.85, -0.3], [-0.45, 0.45, -0.7], 9.2, 2.3, 1.85],
      [[0, -0.9, -2.2], [0, 0.78, -0.72], [0, 0.3, -0.95], 9.6, 2.3, 1.95],
      [[2.0, -1.5, -2.6], [0.55, 0.6, -0.8], [0.35, 0.25, -0.9], 8.0, 2.0, 1.6], [[-2.0, -1.5, -2.6], [-0.55, 0.6, -0.8], [-0.35, 0.25, -0.9], 8.0, 2.0, 1.6],
      [[3.7, -1.9, -1.2], [1, 0.45, -0.35], [0.7, 0.1, -0.7], 6.6, 1.6, 1.4], [[-3.7, -1.9, -1.2], [-1, 0.45, -0.35], [-0.7, 0.1, -0.7], 6.6, 1.6, 1.4],
    ];
    const crown = V(0, 58.7, 0.6);
    for (const [b, gd, td, L, sh, w] of SP) {
      const g = new THREE.Group(); this._head(g, crown.clone().add(V(...b)));
      const m = new THREE.Mesh(sg, this.hairMat); g.add(m); m.castShadow = true;
      const ol = outline(m, { color: 0x1d120e });
      this.spikes.push({ g, m, ol, gd: V(...gd).normalize(), td: V(...td).normalize(), L, sh, w });
    }
    // ---- the crystal cluster (left shoulder = -x), on the clavicle so it follows the shrug
    const fb = (x, y, z) => this.bodyShape.base(x, y, z);
    let p = [-11.5, 49, 2.8];
    for (let it = 0; it < 8; it++) { const d = fb(...p); const gr = gradient(fb, ...p, 0.05); p = [p[0] - gr[0] * d, p[1] - gr[1] * d, p[2] - gr[2] * d]; }
    const nrm = gradient(fb, ...p, 0.05);
    this.crystalRest = V(...p);
    this.ovU.uCrystal.value.copy(this.crystalRest);
    const cg = new THREE.Group(); this._attach('clavL', cg, this.crystalRest);
    cg.quaternion.setFromUnitVectors(V(0, 1, 0), V(nrm[0] - 0.15, nrm[1] + 0.35, nrm[2] + 0.25).normalize());
    this.crystalMat = glowMaterial(0x4fe6ff, 1.8, { facets: 1.0, core: 0.55 });
    const CR = [[1.9, 8.2, 2.6, 0, 0, 0], [1.25, 5.0, 1.8, 0.55, 0, 0.45], [1.1, 4.2, 1.5, -0.6, 0.6, -0.15], [1.3, 5.8, 1.9, 0.15, 2.2, 0.62], [0.95, 3.3, 1.3, -0.35, -2.4, 0.8], [1.0, 3.8, 1.4, 0.8, 1.3, -0.5], [0.75, 2.5, 1.0, -0.9, -1.0, 0.95], [0.6, 2.0, 0.8, 0.3, 3.0, 1.1]];
    this.crystals = new THREE.Group(); cg.add(this.crystals);
    for (const [r, h, tip, ax, ay, az] of CR) {
      const m = new THREE.Mesh(crystalGeometry(r, h, tip), this.crystalMat); m.rotation.set(ax, ay, az);
      m.position.set(Math.sin(ay) * Math.abs(az) * 1.1, 0, Math.cos(ay) * Math.abs(az) * 1.1);
      this.crystals.add(m); outline(m, { color: 0x05303c, px: 2.2 });
    }
    this.halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: radialTexture(), color: new THREE.Color(0.12, 0.55, 0.85), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
    this.halo.scale.set(16, 16, 1); this.halo.position.set(0, 4, 0); cg.add(this.halo);
    this.crystalGroup = cg;
    this.crystalLight = new THREE.PointLight(0x40e8ff, 0, 70, 1.6); this.crystalLight.position.set(0, 4, 2); cg.add(this.crystalLight);
    // joint offsets (bone-local)
    const off = (bone, x, y, z) => ({ obj: this.bones[bone], o: V(x, y, z).sub(this.rest[bone]) });
    const hoff = (rig, x, y, z) => ({ obj: rig, o: V(x - HC[0], y - HC[1], z - HC[2]) });
    this.J = {
      head: hoff(this.headRig, 0, 53.0, 2.6), mouth: null, chest: off('spine3', 0, 36.5, 12.2), back: off('spine3', 0, 40, -10.5),
      shoulderL: off('upperArmL', -17.5, 50.5, 0), shoulderR: off('upperArmR', 17.5, 50.5, 0),
      handL: off('handL', -27.1, 12.5, 5.2), handR: off('handR', 27.1, 12.5, 5.2), footL: off('footL', -9.3, 0.3, 3.5), footR: off('footR', 9.3, 0.3, 3.5),
    };
    this.upperLip = hoff(this.headRig, 0, 48.85, 10.9); this.lowerLip = hoff(this.jawRig, 0, 48.15, 10.6);
  }

  // ---------------------------------------------------------------- interface
  joint(name, target = new THREE.Vector3()) {
    this.root.updateMatrixWorld(true);
    if (name === 'eyeL' || name === 'eyeR') { const e = this.eyes[name === 'eyeL' ? 0 : 1]; return e.g.getWorldPosition(target); }
    if (name === 'crystal') return target.set(0, 2.6, 0).applyMatrix4(this.crystalGroup.matrixWorld);
    if (name === 'hairTop') { const s = this.spikes[0]; return target.set(0, 1, 0.22).applyMatrix4(s.m.matrixWorld); }
    if (name === 'mouth') {
      const a = this.upperLip.o.clone().applyMatrix4(this.upperLip.obj.matrixWorld), b = this.lowerLip.o.clone().applyMatrix4(this.lowerLip.obj.matrixWorld);
      return target.copy(a).add(b).multiplyScalar(0.5);
    }
    const j = this.J[name] ?? this.J.chest;
    return target.copy(j.o).applyMatrix4(j.obj.matrixWorld);
  }
  bounds() {
    this.root.updateMatrixWorld(true);
    const c = new THREE.Vector3(0, 34, 0).applyMatrix4(this.body.matrixWorld);
    return { center: c, radius: 34 + 4 * this.gold, height: APE.height + APE.hairGold * this.gold };
  }

  // ---------------------------------------------------------------- animation
  _pose(t, S) {
    let p = poseIdle(Math.min(t, T.impact + 0.3));
    if (t >= T.impact) p = blend(p, poseFlinch(t), sstep(T.impact, T.impact + 0.13, t));
    if (t >= 2.55) p = blend(p, poseInfected(t, S), sstep(2.55, 2.95, t));
    if (t >= 4.25) p = blend(p, poseWindup(t), sstep(4.25, 4.5, t));
    if (t >= 4.5) p = blend(p, poseRoar(t, S), sstep(4.5, 4.8, t));
    if (t >= T.hit) p = blend(p, poseFlail(t, S), sstep(T.hit, T.hit + 0.06, t));
    return p;
  }

  _ik(upper, lower, end, target, pole) {
    const A = upper.getWorldPosition(this._A ??= new THREE.Vector3());
    const la = lower.position.length(), lb = end.position.length();
    const D = (this._D ??= new THREE.Vector3()).subVectors(target, A);
    let d = D.length(); D.divideScalar(d || 1);
    d = clamp(d, Math.abs(la - lb) + 0.05, la + lb - 0.05);
    const x = (la * la - lb * lb + d * d) / (2 * d), h = Math.sqrt(Math.max(0, la * la - x * x));
    const Pp = (this._Pp ??= new THREE.Vector3()).copy(pole).addScaledVector(D, -pole.dot(D)).normalize();
    const E = (this._E ??= new THREE.Vector3()).copy(A).addScaledVector(D, x).addScaledVector(Pp, h);
    const Tt = (this._Tt ??= new THREE.Vector3()).copy(A).addScaledVector(D, d);
    const q = (this._q ??= new THREE.Quaternion()), v = (this._v ??= new THREE.Vector3()), r = (this._r ??= new THREE.Vector3());
    upper.parent.getWorldQuaternion(q);
    v.subVectors(E, A).normalize().applyQuaternion(q.invert());
    upper.quaternion.setFromUnitVectors(r.copy(lower.position).normalize(), v);
    upper.updateMatrixWorld(true);
    upper.getWorldQuaternion(q);
    v.subVectors(Tt, E).normalize().applyQuaternion(q.invert());
    lower.quaternion.setFromUnitVectors(r.copy(end.position).normalize(), v);
    lower.updateMatrixWorld(true);
  }

  update(t, S) {
    const B = this.bones;
    this.gold = S.gold;
    if (S.splash > 0.2) this.root.visible = false;
    // ---- root: standing, or flying out to sea tumbling
    if (t >= T.hit) {
      const f = apeFlight(Math.min(1, S.fly));
      this.root.position.set(...f.pos);
      const ax = new THREE.Vector3(...f.axis).normalize();
      this.pivot.quaternion.setFromAxisAngle(ax, -f.spin);
      const e = Math.exp(-(t - T.hit) * 10);
      this.pivot.scale.set(1 + 0.16 * e, 1 - 0.2 * e, 1 + 0.16 * e);
    } else {
      this.root.position.set(...LAYOUT.ape);
      this.pivot.quaternion.identity(); this.pivot.scale.set(1, 1, 1);
    }
    // ---- body pose
    const p = this._pose(t, S);
    for (const n of ['hips', 'spine1', 'spine2', 'spine3', 'neck', 'head', 'clavL', 'clavR']) B[n].rotation.set(p[n][0], p[n][1], p[n][2]);
    B.hips.position.copy(this.rest.hips).add(new THREE.Vector3(...p.hip));
    B.jaw.rotation.set(-0.02 + p.jaw * 0.44, 0, 0);
    for (const n of ['upperArmL', 'foreArmL', 'handL', 'upperArmR', 'foreArmR', 'handR', 'thighL', 'shinL', 'footL', 'thighR', 'shinR', 'footR']) B[n].quaternion.identity();
    this.root.updateMatrixWorld(true);
    const bw = this.body.matrixWorld, bq = this.body.getWorldQuaternion(new THREE.Quaternion());
    const W = (a) => new THREE.Vector3(...a).applyMatrix4(bw), Dn = (a) => new THREE.Vector3(...a).normalize().applyQuaternion(bq);
    // the right hand clutches the crystal shoulder during the flinch
    let hR = W(p.handR);
    if (p.clutch > 0.001) { const c = this.crystalGroup.localToWorld(new THREE.Vector3(1.5, -2.5, 4.5)); hR.lerp(c, p.clutch); }
    this._ik(B.upperArmL, B.foreArmL, B.handL, W(p.handL), Dn(p.poleL));
    this._ik(B.upperArmR, B.foreArmR, B.handR, hR, Dn(p.poleR));
    B.handL.rotation.set(p.wristL[0], p.wristL[1], p.wristL[2]); B.handR.rotation.set(p.wristR[0], p.wristR[1], p.wristR[2]);
    this._ik(B.thighL, B.shinL, B.footL, W(p.footL), Dn(p.kneeL));
    this._ik(B.thighR, B.shinR, B.footR, W(p.footR), Dn(p.kneeR));
    for (const n of ['footL', 'footR']) { const q = B[n].parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(bq); B[n].quaternion.copy(q); }
    this.root.updateMatrixWorld(true);

    // ---- face
    const gold = S.gold, gf = S.goldFlash;
    const glow = new THREE.Color(2.3, 2.45, 2.6).lerp(new THREE.Color(3.0, 2.3, 0.9), gold).multiplyScalar(1 + 1.2 * gf);
    for (const e of this.eyes) {
      const yaw = p.gaze[0], pitch = p.gaze[1];
      e.u.uGaze.value.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
      e.u.uIris.value = p.iris; e.u.uPupil.value = Math.min(p.pupil, p.iris * 0.8); e.u.uWhite.value = p.white; e.u.uGlow.value.copy(glow);
      e.g.scale.setScalar(p.pop);
      e.lid.rotation.x = lerp(-0.43, 1.14, clamp(p.lid));
      const a = p.brow * 0.36;
      e.brow.rotation.set(0, 0, e.s < 0 ? -a : a);
      e.brow.position.copy(e.browRest); e.brow.position.y += p.browUp * 0.7 - Math.max(0, p.brow) * 0.3; e.brow.position.z += Math.max(0, p.brow) * 0.15;
    }
    // ---- hair spikes
    const gg = clamp(gold), ge = gg <= 0 ? 0 : gg >= 1 ? 1 : 1 + 2.2 * Math.pow(gg - 1, 3) + 1.2 * Math.pow(gg - 1, 2);
    this.spikes.forEach((s, i) => {
      const dir = s.td.clone().lerp(s.gd, gg).normalize();
      const wob = 0.05 * gg * Math.sin(t * 13 + i * 1.7);
      dir.x += wob; dir.z += wob * 0.6; dir.normalize();
      s.g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
      const len = lerp(s.sh * 0.8, s.L, ge), w = s.w * lerp(1.0, 1.9, gg);
      s.m.scale.set(w, len, w);
    });
    const goldC = new THREE.Color(1.0, 0.52, 0.06);
    this.hairMat.color.setRGB(...COL.fur).lerp(goldC, gg);
    this.hairMat.emissive.setRGB(1.0, 0.5, 0.06).multiplyScalar(gg * (0.35 + 2.0 * gf + 0.1 * Math.sin(t * 17)));
    if (this.hairMat.userData.uniforms?.rimColor) this.hairMat.userData.uniforms.rimColor.value.set(0xffb07a).lerp(new THREE.Color(1.0, 0.95, 0.6), gg);
    for (const s of this.spikes) { const oc = s.ol.material.uniforms?.olColor?.value ?? s.ol.material.color; oc?.setRGB(0.114, 0.07, 0.055).lerp(new THREE.Color(0.32, 0.1, 0.01), gg); }
    if (this.mat.userData.uniforms?.rimColor) {
      this.mat.userData.uniforms.rimColor.value.set(0xffb07a).lerp(new THREE.Color(1.0, 0.72, 0.22), gg);
      this.mat.userData.uniforms.rimStrength.value = 0.9 + 0.35 * gg;
    }
    // ---- crystal, veins, gold rim
    const cr = S.crystal;
    this.crystalGroup.visible = cr > 0.001;
    const grow = cr <= 0 ? 0 : 1 + 2.4 * Math.pow(cr - 1, 3) + 1.4 * Math.pow(cr - 1, 2);
    this.crystals.scale.setScalar(Math.max(0.001, grow));
    const flick = 0.75 + 0.25 * Math.sin(t * 9.0) * Math.sin(t * 5.3 + 1);
    this.crystalMat.uniforms.intensity.value = 1.5 + 0.6 * flick + 5 * pulse(S.impact, 0.2);
    this.halo.material.opacity = cr * (0.3 + 0.15 * flick);
    this.halo.scale.setScalar(13 + 8 * pulse(S.impact, 0.25));
    this.crystalLight.intensity = cr * (38 + 22 * flick) + 700 * pulse(S.impact, 0.15);
    this.ovU.uTime.value = t;
    this.ovU.uFront.value = Math.max(4.5 * cr, S.veins * 17);
    this.ovU.uVein.value = cr * (0.75 + 0.25 * flick);
    this.ovU.uGold.value = gold * (0.55 + 1.4 * gf);
    for (const m of this.overlays) m.visible = cr > 0.001 || gold > 0.001;
  }
}