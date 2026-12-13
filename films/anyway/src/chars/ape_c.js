// ape_c — the star ape, take C: a heroic "Shinkai-real" anime silverback (our own design: charcoal body, a silver
// mantle over the shoulders and back, mauve-grey face, amber eyes, a short dark crest tuft that becomes golden spikes).
// One SkinnedMesh (SDF body meshed with surface nets, 28-bone rig, smooth distance weights + head/jaw regions),
// camera-facing alpha-to-coverage fur cards with a painted strand texture (skinned to the same rig) so every edge
// reads furry, separate eyes / brows / teeth / tongue / crystal / hair, cyan veins that crawl from the crystal.
// Everything is a pure function of (t, S). Root = feet at LAYOUT.ape, facing +z. "L" = -x (screen-left from the city),
// matching LAYOUT.crystal and the stand-in.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { toonMaterial, outline, eyeMaterial, glowMaterial } from './toon.js';
import { meshSDF, roundCone as sRoundCone, union as sUnion } from '../lib/sdf.js';
import { LAYOUT, APE, T, apeFlight, smooth, clamp, lerp, keys, easeOutBack } from '../story.js';

const V3 = THREE.Vector3;
const SQ = Math.sqrt;
const TAU = Math.PI * 2;

function rng(seed) { let s = (seed * 2654435761) >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
function vnoise(x, y, z) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z), xf = x - xi, yf = y - yi, zf = z - zi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf), w = zf * zf * (3 - 2 * zf);
  const h = (a, b, c) => { const s = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453; return s - Math.floor(s); };
  const l = (a, b, k) => a + (b - a) * k;
  return l(l(l(h(xi, yi, zi), h(xi + 1, yi, zi), u), l(h(xi, yi + 1, zi), h(xi + 1, yi + 1, zi), u), v),
    l(l(h(xi, yi, zi + 1), h(xi + 1, yi, zi + 1), u), l(h(xi, yi + 1, zi + 1), h(xi + 1, yi + 1, zi + 1), u), v), w);
}
const sm = (a, b, x) => { const k = clamp((x - a) / (b - a)); return k * k * (3 - 2 * k); };
const jit = (t, f, ph) => Math.sin(t * f + ph) * 0.6 + Math.sin(t * f * 1.73 + ph * 2.1) * 0.4;   // deterministic shake

// ---------------------------------------------------------------------------------------------------------------
// fast SDF primitives with bounding spheres (for culling), m = mirrored in x (built at +x), sub = subtract
function sph(cx, cy, cz, r, k = 0, m = false, sub = false) { return { cx, cy, cz, r, k, m, sub, f: (x, y, z) => { const dx = x - cx, dy = y - cy, dz = z - cz; return SQ(dx * dx + dy * dy + dz * dz) - r; } }; }
function ell(cx, cy, cz, rx, ry, rz, k = 0, m = false, sub = false) {
  return { cx, cy, cz, r: Math.max(rx, ry, rz), k, m, sub, f: (x, y, z) => {
    const px = (x - cx) / rx, py = (y - cy) / ry, pz = (z - cz) / rz; const k0 = SQ(px * px + py * py + pz * pz);
    const qx = px / rx, qy = py / ry, qz = pz / rz; const k1 = SQ(qx * qx + qy * qy + qz * qz);
    return k1 < 1e-9 ? -Math.min(rx, ry, rz) : (k0 * (k0 - 1)) / k1; } };
}
function cone(ax, ay, az, bx, by, bz, r1, r2, k = 0, m = false, sub = false) {
  const bax = bx - ax, bay = by - ay, baz = bz - az, l2 = bax * bax + bay * bay + baz * baz;
  return { cx: (ax + bx) / 2, cy: (ay + by) / 2, cz: (az + bz) / 2, r: SQ(l2) / 2 + Math.max(r1, r2), k, m, sub, f: (x, y, z) => {
    const pax = x - ax, pay = y - ay, paz = z - az; let h = (pax * bax + pay * bay + paz * baz) / l2; h = h < 0 ? 0 : h > 1 ? 1 : h;
    const dx = pax - bax * h, dy = pay - bay * h, dz = paz - baz * h; return SQ(dx * dx + dy * dy + dz * dz) - (r1 + (r2 - r1) * h); } };
}
function makeField(parts) {
  const n = parts.length;
  return (x, y, z) => {
    const ax = x < 0 ? -x : x; let d = 1e9;
    for (let i = 0; i < n; i++) {
      const p = parts[i]; const X = p.m ? ax : x;
      const dx = X - p.cx, dy = y - p.cy, dz = z - p.cz; const lb = SQ(dx * dx + dy * dy + dz * dz) - p.r; const kk = p.k;
      if (p.sub) {
        if (lb >= kk - d) continue;
        const v = -p.f(X, y, z);
        if (kk <= 0) { if (v > d) d = v; } else { const h = Math.max(kk - Math.abs(d - v), 0) / kk; d = Math.max(d, v) + h * h * kk * 0.25; }
      } else {
        if (lb >= d + kk) continue;
        const v = p.f(X, y, z);
        if (kk <= 0) { if (v < d) d = v; } else { const h = Math.max(kk - Math.abs(d - v), 0) / kk; d = Math.min(d, v) - h * h * kk * 0.25; }
      }
    }
    return d;
  };
}
// surface nets with a narrow band: a coarse grid first, exact field values only near the surface
function meshField(f, min, max, h) {
  const [x0, y0, z0] = min;
  const nx = Math.ceil((max[0] - x0) / h) + 1, ny = Math.ceil((max[1] - y0) / h) + 1, nz = Math.ceil((max[2] - z0) / h) + 1;
  const C = 3, H = C * h;
  const cnx = Math.ceil((nx - 1) / C) + 2, cny = Math.ceil((ny - 1) / C) + 2, cnz = Math.ceil((nz - 1) / C) + 2;
  const Vc = new Float32Array(cnx * cny * cnz);
  for (let k = 0; k < cnz; k++) for (let j = 0; j < cny; j++) for (let i = 0; i < cnx; i++) Vc[i + cnx * (j + cny * k)] = f(x0 + i * H, y0 + j * H, z0 + k * H);
  const V = new Float32Array(nx * ny * nz); const band = 2.1 * H, sxy = cnx * cny;
  for (let k = 0; k < nz; k++) {
    const ck = Math.floor(k / C), fk = k / C - ck;
    for (let j = 0; j < ny; j++) {
      const cj = Math.floor(j / C), fj = j / C - cj;
      for (let i = 0; i < nx; i++) {
        const ci = Math.floor(i / C), fi = i / C - ci; const o = ci + cnx * (cj + cny * ck);
        const a0 = Vc[o] + (Vc[o + 1] - Vc[o]) * fi, a1 = Vc[o + cnx] + (Vc[o + cnx + 1] - Vc[o + cnx]) * fi;
        const a2 = Vc[o + sxy] + (Vc[o + sxy + 1] - Vc[o + sxy]) * fi, a3 = Vc[o + sxy + cnx] + (Vc[o + sxy + cnx + 1] - Vc[o + sxy + cnx]) * fi;
        const b0 = a0 + (a1 - a0) * fj, b1 = a2 + (a3 - a2) * fj; const v = b0 + (b1 - b0) * fk;
        V[i + nx * (j + ny * k)] = Math.abs(v) > band ? v : f(x0 + i * h, y0 + j * h, z0 + k * h);
      }
    }
  }
  const at = (i, j, k) => V[i + nx * (j + ny * k)];
  const cx = nx - 1, cy = ny - 1, cz = nz - 1; const cell = new Int32Array(cx * cy * cz).fill(-1); const pos = [];
  const CC = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]];
  const E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]]; const v = new Float32Array(8);
  for (let k = 0; k < cz; k++) for (let j = 0; j < cy; j++) for (let i = 0; i < cx; i++) {
    let mask = 0;
    for (let c = 0; c < 8; c++) { v[c] = at(i + CC[c][0], j + CC[c][1], k + CC[c][2]); if (v[c] < 0) mask |= 1 << c; }
    if (mask === 0 || mask === 255) continue;
    let px = 0, py = 0, pz = 0, n = 0;
    for (const [a, b] of E) { if ((v[a] < 0) === (v[b] < 0)) continue; const t = v[a] / (v[a] - v[b]); px += CC[a][0] + t * (CC[b][0] - CC[a][0]); py += CC[a][1] + t * (CC[b][1] - CC[a][1]); pz += CC[a][2] + t * (CC[b][2] - CC[a][2]); n++; }
    cell[i + cx * (j + cy * k)] = pos.length / 3; pos.push(x0 + (i + px / n) * h, y0 + (j + py / n) * h, z0 + (k + pz / n) * h);
  }
  const idx = []; const ci = (i, j, k) => (i < 0 || j < 0 || k < 0 || i >= cx || j >= cy || k >= cz ? -1 : cell[i + cx * (j + cy * k)]);
  const quad = (a, b, c, d, flip) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; if (flip) idx.push(a, c, b, a, d, c); else idx.push(a, b, c, a, c, d); };
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const s0 = at(i, j, k) < 0;
    if (i + 1 < nx && s0 !== (at(i + 1, j, k) < 0)) quad(ci(i, j - 1, k - 1), ci(i, j, k - 1), ci(i, j, k), ci(i, j - 1, k), s0);
    if (j + 1 < ny && s0 !== (at(i, j + 1, k) < 0)) quad(ci(i - 1, j, k - 1), ci(i - 1, j, k), ci(i, j, k), ci(i, j, k - 1), s0);
    if (k + 1 < nz && s0 !== (at(i, j, k + 1) < 0)) quad(ci(i - 1, j - 1, k), ci(i, j - 1, k), ci(i, j, k), ci(i - 1, j, k), s0);
  }
  const nor = new Float32Array(pos.length), e = h * 0.5;
  for (let p = 0; p < pos.length; p += 3) {
    const x = pos[p], y = pos[p + 1], z = pos[p + 2];
    const gx = f(x + e, y, z) - f(x - e, y, z), gy = f(x, y + e, z) - f(x, y - e, z), gz = f(x, y, z + e) - f(x, y, z - e);
    const l = Math.hypot(gx, gy, gz) || 1; nor[p] = gx / l; nor[p + 1] = gy / l; nor[p + 2] = gz / l;
  }
  for (let t = 0; t < idx.length; t += 3) {
    const a = idx[t] * 3, b = idx[t + 1] * 3, c = idx[t + 2] * 3;
    const ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2], wx = pos[c] - pos[a], wy = pos[c + 1] - pos[a + 1], wz = pos[c + 2] - pos[a + 2];
    const fx = uy * wz - uz * wy, fy = uz * wx - ux * wz, fz = ux * wy - uy * wx;
    if (fx * (nor[a] + nor[b] + nor[c]) + fy * (nor[a + 1] + nor[b + 1] + nor[c + 1]) + fz * (nor[a + 2] + nor[b + 2] + nor[c + 2]) < 0) { const tmp = idx[t + 1]; idx[t + 1] = idx[t + 2]; idx[t + 2] = tmp; }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setIndex(idx); g.computeBoundingSphere();
  return g;
}

// ---------------------------------------------------------------------------------------------------------------
// the body (bind pose, metres, feet at y = 0, facing +z)
const FINGERS = [[1.15, 0.86], [2.6, 1.0], [4.05, 0.97], [5.4, 0.8]];   // z, length factor (pinky ... index)
function bodyParts() {
  const P = [];
  P.push(ell(0, 19.5, -0.5, 10.5, 6.5, 7.5, 0));
  P.push(ell(0, 26.5, 1.8, 11.2, 8.0, 9.0, 4));
  P.push(ell(0, 35.5, 0.0, 13.5, 10.0, 9.5, 4));
  P.push(ell(0, 38.5, -3.0, 15.0, 9.0, 8.0, 4));
  P.push(ell(5.8, 37.5, 6.0, 6.6, 4.8, 4.0, 2.5, true));                  // pecs
  P.push(cone(2.5, 48.0, -1.2, 11.5, 45.0, -1.0, 4.6, 4.0, 3, true));      // traps
  P.push(sph(14.6, 43.2, -0.3, 6.0, 3, true));                            // deltoid
  P.push(cone(0, 43.5, -0.5, 0, 50.5, 2.0, 6.5, 5.5, 3));                  // neck
  P.push(ell(5, 18, -4.5, 5.5, 5.5, 4.5, 3, true));                        // glutes
  P.push(cone(14.8, 43.5, -0.4, 20.5, 30.0, 0.5, 5.6, 4.4, 2.5, true));
  P.push(ell(17.0, 36.5, 2.6, 3.6, 5.5, 3.2, 2.0, true));                  // biceps
  P.push(ell(18.6, 37.0, -2.6, 3.8, 6.0, 3.3, 2.0, true));                 // triceps
  P.push(sph(20.6, 30.0, 0.0, 4.4, 1.5, true));                           // elbow
  P.push(cone(20.6, 30.0, 0.4, 23.6, 17.8, 2.6, 4.8, 3.0, 2, true));       // forearm
  P.push(ell(21.8, 25.5, 1.8, 3.8, 5.5, 3.6, 2.0, true));
  P.push(ell(24.0, 14.9, 3.2, 2.0, 3.4, 2.9, 1.5, true));                  // palm
  P.push(ell(24.25, 12.9, 3.3, 1.45, 1.2, 3.0, 0.6, true));                // knuckle ridge
  for (const [zf, lf] of FINGERS) {
    const y1 = 12.8 - 2.6 * lf, y2 = y1 - 2.4 * lf;
    P.push(cone(24.3, 12.9, zf, 24.15, y1, zf + 0.05, 0.74, 0.7, 0.25, true));
    P.push(cone(24.15, y1, zf + 0.05, 23.75, y2, zf + 0.1, 0.7, 0.6, 0.25, true));
  }
  P.push(cone(23.3, 15.6, 5.3, 22.85, 12.7, 6.75, 0.86, 0.7, 0.5, true));  // thumb
  P.push(cone(7.0, 18.0, 0.0, 8.0, 9.2, 1.5, 6.4, 4.6, 3, true));
  P.push(sph(8.0, 9.3, 1.8, 4.3, 1.5, true));
  P.push(cone(8.0, 9.2, 1.0, 8.4, 2.6, 0.2, 4.4, 3.0, 2, true));
  P.push(ell(8.2, 6.6, -1.2, 3.3, 3.8, 3.0, 1.5, true));                   // calf
  P.push(ell(8.5, 1.2, 2.8, 3.2, 1.6, 5.2, 1.5, true));                    // foot
  P.push(sph(8.4, 1.6, -0.6, 2.0, 1, true));                              // heel
  P.push(ell(8.7, 0.95, 7.1, 2.7, 1.0, 1.5, 0.6, true));                   // toes
  P.push(ell(6.2, 1.0, 5.5, 1.1, 0.9, 1.6, 0.5, true));                    // big toe
  P.push(ell(0, 54.4, 2.6, 6.8, 5.8, 6.9, 2.5));                           // cranium
  P.push(ell(0, 57.9, 0.0, 2.4, 2.6, 4.6, 2.5));                           // crest
  P.push(cone(-4.8, 57.2, 8.2, 4.8, 57.2, 8.2, 2.0, 2.0, 1.2));           // brow ridge
  P.push(ell(2.8, 57.25, 8.9, 2.8, 1.45, 1.7, 1.0, true));
  P.push(ell(5.2, 55.0, 7.4, 1.6, 1.3, 1.6, 1.2, true));                   // cheekbones
  P.push(sph(4.3, 53.3, 6.6, 3.2, 1.5, true));                            // cheeks
  P.push(ell(0, 54.7, 9.75, 1.7, 2.0, 1.0, 1.0));                          // nose bridge
  P.push(ell(0, 53.05, 10.85, 2.5, 1.3, 1.4, 0.9));                        // nose pad
  P.push(ell(1.75, 52.65, 10.6, 1.25, 1.0, 1.15, 0.6, true));              // nostril flares
  P.push(ell(0, 51.65, 8.95, 4.8, 2.25, 3.2, 1.5));                         // upper muzzle
  P.push(ell(0, 49.15, 7.7, 4.5, 2.05, 3.8, 1.2));                         // lower jaw
  P.push(ell(0, 48.5, 9.7, 2.8, 1.5, 1.5, 0.8));                           // chin
  P.push(cone(4.7, 51.3, 3.8, 3.5, 48.9, 8.0, 1.7, 1.4, 1.2, true));       // jaw line
  P.push(ell(6.95, 54.8, 1.8, 0.9, 1.6, 1.3, 0.6, true));                  // ears
  P.push(sph(2.75, 55.55, 9.45, 1.78, 0.6, true, true));                  // eye sockets
  P.push(ell(1.25, 52.05, 11.3, 0.55, 0.32, 0.55, 0.25, true, true));      // nostrils (underneath)
  P.push(ell(0, 50.47, 9.6, 4.1, 0.28, 3.3, 0.25, false, true));           // lip slit
  P.push(ell(0, 50.6, 6.9, 3.3, 0.95, 3.0, 0.3, false, true));             // mouth cavity
  return P;
}
const mouthF = makeField([ell(0, 50.47, 9.6, 4.1, 0.28, 3.3, 0), ell(0, 50.6, 6.9, 3.3, 0.95, 3.0, 0.3)]);

// ---------------------------------------------------------------------------------------------------------------
// skeleton (bind positions in model space; every bone's bind rotation is identity)
const BIND = { root: [0, 0, 0], hips: [0, 18, 0], spine1: [0, 23, -0.5], spine2: [0, 30, -0.5], chest: [0, 37, -0.5], neck: [0, 45.5, 0.3], head: [0, 50.5, 2.0], jaw: [0, 51.1, 3.2] };
const PARENT = { hips: 'root', spine1: 'hips', spine2: 'spine1', chest: 'spine2', neck: 'chest', head: 'neck', jaw: 'head' };
const SEG = [
  ['hips', [0, 23, -0.5], 6], ['spine1', [0, 30, -0.5], 6.5], ['spine2', [0, 37, -0.5], 7], ['chest', [0, 45.5, 0.3], 7], ['neck', [0, 50.5, 2.0], 4],
];
for (const [S, s] of [['L', -1], ['R', 1]]) {
  Object.assign(BIND, {
    ['clav' + S]: [s * 4.5, 44.5, -0.6], ['arm' + S]: [s * 14.6, 43.6, -0.4], ['fore' + S]: [s * 20.6, 30.0, 0.4], ['hand' + S]: [s * 23.7, 17.6, 2.7],
    ['fingA' + S]: [s * 24.3, 12.8, 3.3], ['fingB' + S]: [s * 24.15, 10.2, 3.4], ['thumb' + S]: [s * 23.3, 15.4, 5.3],
    ['thigh' + S]: [s * 7.0, 18.0, 0.0], ['shin' + S]: [s * 8.0, 9.2, 1.6], ['foot' + S]: [s * 8.4, 2.6, 0.3],
  });
  Object.assign(PARENT, { ['clav' + S]: 'chest', ['arm' + S]: 'clav' + S, ['fore' + S]: 'arm' + S, ['hand' + S]: 'fore' + S, ['fingA' + S]: 'hand' + S, ['fingB' + S]: 'fingA' + S, ['thumb' + S]: 'hand' + S, ['thigh' + S]: 'hips', ['shin' + S]: 'thigh' + S, ['foot' + S]: 'shin' + S });
  SEG.push(['clav' + S, BIND['arm' + S], 3], ['arm' + S, BIND['fore' + S], 3.5], ['fore' + S, BIND['hand' + S], 3], ['hand' + S, BIND['fingA' + S], 1.8],
    ['fingA' + S, BIND['fingB' + S], 0.6], ['fingB' + S, [s * 23.7, 7.8, 3.5], 0.6], ['thumb' + S, [s * 22.85, 12.7, 6.75], 0.6],
    ['thigh' + S, BIND['shin' + S], 4], ['shin' + S, BIND['foot' + S], 3], ['foot' + S, [s * 8.5, 0.9, 6.6], 2]);
}
const BONE_NAMES = Object.keys(BIND);
const BI = Object.fromEntries(BONE_NAMES.map((n, i) => [n, i]));
const SEGS = SEG.map(([b, tip, r]) => { const a = BIND[b]; return { i: BI[b], a, b: tip, r, ba: [tip[0] - a[0], tip[1] - a[1], tip[2] - a[2]] }; });
for (const s of SEGS) s.l2 = s.ba[0] ** 2 + s.ba[1] ** 2 + s.ba[2] ** 2;

function weightsAt(x, y, z) {
  const ax = Math.abs(x);
  const yb = 49.6 - 0.22 * z;
  const headK = sm(yb - 1.2, yb + 1.2, y) * (1 - sm(7.6, 9.6, ax)) * sm(43.5, 45.5, y);
  const yLine = 51.1 - (z - 3.2) * 0.0722;
  const jawK = sm(-0.22, 0.22, yLine - y) * sm(2.0, 4.6, z) * (1 - sm(4.9, 6.3, ax));
  const W = new Float64Array(BONE_NAMES.length);
  W[BI.head] = headK * (1 - jawK); W[BI.jaw] = headK * jawK;
  const rest = 1 - headK;
  if (rest > 1e-4) {
    let tot = 0; const tmp = [];
    for (const s of SEGS) {
      const pax = x - s.a[0], pay = y - s.a[1], paz = z - s.a[2];
      let h = (pax * s.ba[0] + pay * s.ba[1] + paz * s.ba[2]) / s.l2; h = h < 0 ? 0 : h > 1 ? 1 : h;
      const dx = pax - s.ba[0] * h, dy = pay - s.ba[1] * h, dz = paz - s.ba[2] * h;
      const d = Math.max(SQ(dx * dx + dy * dy + dz * dz) - s.r, 0) + 0.3;
      const w = 1 / (d * d * d * d * d * d); tmp.push([s.i, w]); tot += w;
    }
    for (const [i, w] of tmp) W[i] += (rest * w) / tot;
  }
  const idx = [0, 0, 0, 0], wt = [0, 0, 0, 0];
  for (let i = 0; i < W.length; i++) {
    const w = W[i]; if (w <= wt[3]) continue;
    let k = 3; while (k > 0 && wt[k - 1] < w) { wt[k] = wt[k - 1]; idx[k] = idx[k - 1]; k--; }
    wt[k] = w; idx[k] = i;
  }
  const s = wt[0] + wt[1] + wt[2] + wt[3] || 1;
  return [idx, wt.map((w) => w / s)];
}

// ---------------------------------------------------------------------------------------------------------------
// colours (sRGB hex -> linear) and fur layout by region
const COL = {
  fur: new THREE.Color(0x4b3d3f), mantle: new THREE.Color(0xa29da6), skin: new THREE.Color(0x7d6466),
  muzzle: new THREE.Color(0x957b78), skinDark: new THREE.Color(0x3d3641), lip: new THREE.Color(0x3a2a31), mouth: new THREE.Color(0x2a0b12),
};
function mantleAt(x, y, z) {
  const ax = Math.abs(x);
  let m = Math.max(
    sm(-1, -5, z) * sm(27, 37, y) * (1 - sm(46, 50, y)),
    sm(41.5, 46, y) * sm(6, 9, ax) * (1 - sm(17, 21, ax)) * (1 - sm(50, 52.5, y)) * sm(4.5, 0.5, z) * 0.85,
    sm(1.5, -2.5, z) * sm(46, 50, y) * (1 - sm(56.5, 60, y)),
    sm(17.5, 20.5, ax) * sm(31, 43, y) * sm(1.0, -2.0, z) * 0.75,
  );
  m = sm(0.25, 0.75, m + (vnoise(x * 0.45, y * 0.3, z * 0.45) - 0.5) * 0.6);
  return m;
}
function skinAt(x, y, z, nz) {
  const ax = Math.abs(x);
  const fx = x / 6.1, fy = (y - 53.4) / 5.4; const r2 = fx * fx + fy * fy;
  const face = sm(1.0, 0.8, r2) * sm(3.6, 6.2, z) * sm(-0.2, 0.15, nz);
  const ear = ax > 6.0 && Math.abs(y - 54.8) < 1.9 && Math.abs(z - 1.8) < 1.7 ? 1 : 0;
  const hand = sm(18.5, 20.5, ax) * (1 - sm(15.6, 16.6, y)) * sm(4, 6, y);
  const foot = (1 - sm(2.6, 3.4, y)) * sm(3, 4.5, ax);
  const chest = sm(5.0, 7.5, z) * sm(32, 34.5, y) * (1 - sm(40.5, 42.5, y)) * (1 - sm(9.0, 11.5, ax)) * sm(0.2, 0.5, nz);
  return { face: Math.max(face, ear), dark: Math.max(hand, foot, chest * 0.42) };
}
function colorAt(x, y, z, nx, ny, nz, out = new THREE.Color()) {
  const n = 0.86 + 0.28 * vnoise(x * 0.33 + 7, y * 0.33, z * 0.33);
  const m = mantleAt(x, y, z);
  out.copy(COL.fur).lerp(COL.mantle, m).multiplyScalar(n * (m > 0.5 ? 1 : 0.96 + 0.08 * vnoise(x * 1.3, y * 1.3, z * 1.3)));
  const sk = skinAt(x, y, z, nz);
  if (sk.dark > 0) out.lerp(COL.skinDark, sk.dark);
  if (sk.face > 0) {
    const mz = sm(52.8, 51.6, y) * sm(7.5, 9.5, z);
    const c = COL.skin.clone().lerp(COL.muzzle, clamp(mz)).multiplyScalar(0.94 + 0.12 * vnoise(x * 0.9, y * 0.9, z * 0.9));
    const eyeDark = sm(2.6, 1.6, Math.hypot(Math.abs(x) - 2.7, y - 55.4)) * 0.25;
    c.multiplyScalar(1 - eyeDark);
    out.lerp(c, sk.face);
  }
  const md = mouthF(x, y, z);
  if (md < 0.3 && Math.abs(x) < 4.6 && z > 3) out.lerp(md < 0.1 ? COL.mouth : COL.lip, md < 0.1 ? 1 : 0.7);
  return out;
}
function furAt(x, y, z, nx, ny, nz) {
  const ax = Math.abs(x), s = x < 0 ? -1 : 1;
  const sk = skinAt(x, y, z, nz);
  if (sk.face > 0.25 || sk.dark > 0.3) return null;
  if (mouthF(x, y, z) < 0.8) return null;
  const m = mantleAt(x, y, z);
  let L = 2.4, W = 1.7, lift = 0.28, f = [s * 0.12, -1, 0];
  if (y > 47 && ax < 8) {
    L = 1.7; W = 1.35; lift = 0.3; f = [s * 0.25, -0.35, -1];
    if (y > 57.5) { f = [s * 0.2, 0.5, -1]; lift = 0.4; L = 2.0; }
  } else if (ax > 16 && y < 44 && y > 15) {
    L = y < 30 ? 3.1 : 2.6; W = 1.9; lift = 0.3; f = [s * 0.32, -1, 0.15];
  } else if (y < 18) {
    L = 2.1; W = 1.6; lift = 0.25; f = [s * 0.1, -1, 0.05];
  }
  if (m > 0.3) { L *= 1.0 + 0.45 * m; W *= 1.1; f = [f[0] + s * 0.35, f[1], f[2] - 0.35]; }
  if (z > 4 && y > 20 && y < 33 && ax < 9) { L *= 0.75; }
  return { L, W, lift, f };
}

// ---------------------------------------------------------------------------------------------------------------
// painted fur strands for the cards: 4 variants side by side, white-ish strands with inked edges, root darker
function furTexture() {
  const Wd = 512, Ht = 256; const cv = document.createElement('canvas'); cv.width = Wd; cv.height = Ht;
  const g = cv.getContext('2d'); g.clearRect(0, 0, Wd, Ht);
  const R = rng(17);
  for (let vv = 0; vv < 4; vv++) {
    const x0 = vv * 128;
    g.save(); g.beginPath(); g.rect(x0 + 3, 0, 122, Ht); g.clip();
    const n = 6 + (vv % 2) * 2;
    for (let i = 0; i < n; i++) {
      const rootX = x0 + 64 + (i - (n - 1) / 2) * (104 / n) + (R() - 0.5) * 6;
      const wR = 22 + R() * 14;
      const tipX = clamp(rootX + (R() - 0.5) * 34 + (i - (n - 1) / 2) * 6, x0 + 10, x0 + 118);
      const tipY = 4 + R() * 70 + (Math.abs(i - (n - 1) / 2) > 1 ? 30 : 0);
      const bend = (R() - 0.5) * 26;
      const gr = g.createLinearGradient(0, Ht, 0, tipY);
      gr.addColorStop(0, '#8c8c8c'); gr.addColorStop(0.5, '#cfcfcf'); gr.addColorStop(0.9, '#f4f4f4'); gr.addColorStop(1, '#ffffff');
      g.beginPath();
      g.moveTo(rootX - wR / 2, Ht + 2);
      g.bezierCurveTo(rootX - wR * 0.45 + bend * 0.3, Ht * 0.55, tipX - 6 + bend, tipY + 40, tipX, tipY);
      g.bezierCurveTo(tipX + 4 + bend, tipY + 46, rootX + wR * 0.42 + bend * 0.3, Ht * 0.6, rootX + wR / 2, Ht + 2);
      g.closePath(); g.fillStyle = gr; g.fill();
      g.lineWidth = 2.6; g.strokeStyle = 'rgba(48,40,46,0.9)'; g.stroke();
      g.beginPath(); g.moveTo(rootX + (R() - 0.5) * 8, Ht); g.quadraticCurveTo(rootX + bend * 0.5, (Ht + tipY) * 0.5 + 10, tipX + (R() - 0.5) * 6, tipY + 28 + R() * 30);
      g.lineWidth = 1.2; g.strokeStyle = 'rgba(80,70,76,0.35)'; g.stroke();
    }
    g.restore();
  }
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8; tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter; tex.magFilter = THREE.LinearFilter;
  return tex;
}

// ---------------------------------------------------------------------------------------------------------------
export default class ApeC {
  constructor(ctx) {
    this.ctx = ctx;
    const t0 = performance.now();
    this.root = new THREE.Group(); this.root.name = 'ape_c'; this.root.position.set(...LAYOUT.ape); ctx.scene.add(this.root);
    this.tumble = new THREE.Group(); this.tumble.position.set(0, 32, 0); this.root.add(this.tumble);
    this.model = new THREE.Group(); this.model.position.set(0, -32, 0); this.tumble.add(this.model);
    this.goldLin = new THREE.Color(0xffc23a); this.rimWarm = new THREE.Color(0xffb27a); this.fillCool = new THREE.Color(0x9fb6ff);

    const field = this.field = makeField(bodyParts());
    const geo = meshField(field, [-27.5, -0.7, -10.5], [27.5, 61.2, 14.2], 0.32);
    this.meshMs = performance.now() - t0;
    const P = geo.attributes.position.array, N = geo.attributes.normal.array, nv = P.length / 3;
    const colors = new Float32Array(nv * 3), skI = new Uint16Array(nv * 4), skW = new Float32Array(nv * 4); const c = new THREE.Color();
    for (let i = 0; i < nv; i++) {
      const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2];
      colorAt(x, y, z, N[i * 3], N[i * 3 + 1], N[i * 3 + 2], c); colors[i * 3] = c.r; colors[i * 3 + 1] = c.g; colors[i * 3 + 2] = c.b;
      const [ix, w] = weightsAt(x, y, z); skI.set(ix, i * 4); skW.set(w, i * 4);
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.setAttribute('skinIndex', new THREE.BufferAttribute(skI, 4)); geo.setAttribute('skinWeight', new THREE.BufferAttribute(skW, 4));
    this.bodyMat = toonMaterial({ ...this.toonOpts(), rimStrength: 1.45, rimWidth: 0.5, fillRimStrength: 0.45 });
    const body = this.body = new THREE.SkinnedMesh(geo, this.bodyMat); body.castShadow = true; body.receiveShadow = true; body.frustumCulled = false;
    this.model.add(body);
    this.vertCount = nv;

    this.bones = {}; const list = [];
    for (const n of BONE_NAMES) { const b = new THREE.Bone(); b.name = n; this.bones[n] = b; list.push(b); }
    for (const n of BONE_NAMES) {
      const b = this.bones[n], p = PARENT[n];
      const bp = BIND[n], pp = p ? BIND[p] : [0, 0, 0];
      b.position.set(bp[0] - pp[0], bp[1] - pp[1], bp[2] - pp[2]); b.userData.bind = b.position.clone();
      if (p) this.bones[p].add(b); else body.add(b);
    }
    this.boneList = list;
    this.root.updateMatrixWorld(true);
    this.skeleton = new THREE.Skeleton(list);
    body.bind(this.skeleton);
    outline(body, { px: 2.7, color: 0x1a1018, depthBias: 0.25 });

    this.buildVeins();
    this.buildFur(geo);
    this.buildFace();
    this.buildHair();
    this.buildCrystal();
    this.buildMs = performance.now() - t0;
    this.hairGrow = 0;
    console.log(`[ape_c] built in ${(this.buildMs / 1000).toFixed(1)}s (mesh ${(this.meshMs / 1000).toFixed(1)}s), ${nv} verts, ${this.furCount} fur cards`);
    this.update(0, { t: 0, impact: -2, crystal: 0, veins: 0, eyes: 0, roar: 0, power: 0, gold: 0, goldFlash: 0, fly: 0, flying: false, splash: -10, hit: -1 });
  }
  toonOpts() {
    return { vertexColors: true, color: 0xffffff, steps: 3, shade: 0x7466c8, shadeSat: 0.45, ambient: 2.7, fill: 0.32, ambForm: 0.7,
      rim: 0xffb27a, rimStrength: 1.6, rimWidth: 0.42, rimAlbedo: 0.25, fillRim: 0x9fb6ff, fillRimStrength: 0.5, term: 0.45, termColor: 0xff6a44, deep: 0.6, shadowHard: 0.8 };
  }

  // ---------------------------------------------------------------------------------------------------------------
  grad(p, e = 0.12) {
    const f = this.field;
    return new V3(f(p.x + e, p.y, p.z) - f(p.x - e, p.y, p.z), f(p.x, p.y + e, p.z) - f(p.x, p.y - e, p.z), f(p.x, p.y, p.z + e) - f(p.x, p.y, p.z - e)).normalize();
  }
  project(p) { for (let i = 0; i < 3; i++) { const d = this.field(p.x, p.y, p.z); p.addScaledVector(this.grad(p), -d); } return p; }

  buildVeins() {
    const R = rng(23); const paths = [];
    const start = this.project(new V3(-11.6, 46.4, 2.6));
    this.crystalBase = start.clone(); this.crystalNormal = this.grad(start);
    const targets = [[-3.4, 49.0, 9.6], [-5.8, 53.8, 7.0], [-1.6, 46.4, 8.0], [-8.0, 49.5, -2.0], [-4.8, 57.2, 6.6]];
    const walk = (p0, dir0, target, steps, a0, w0, depth) => {
      const pts = []; const p = p0.clone(); const dir = dir0.clone(); let a = a0;
      pts.push({ p: p.clone(), n: this.grad(p), a, w: w0 });
      for (let i = 0; i < steps; i++) {
        const n = this.grad(p);
        const want = target ? new V3().subVectors(target, p).normalize() : dir.clone();
        dir.lerp(want, target ? 0.32 : 0.05).add(new V3(R() - 0.5, R() - 0.5, R() - 0.5).multiplyScalar(0.85)).projectOnPlane(n).normalize();
        p.addScaledVector(dir, 0.42); this.project(p); a += 0.42;
        const w = Math.max(0.1, w0 * (1 - i / (steps + 4)));
        pts.push({ p: p.clone(), n: this.grad(p), a, w });
        if (depth < 1 && i > 3 && R() < 0.06) paths.push(walk(p, dir.clone().applyAxisAngle(n, (R() < 0.5 ? -1 : 1) * (0.6 + R() * 0.6)), null, 6 + Math.floor(R() * 10), a, w * 0.7, depth + 1));
        if (target && p.distanceTo(target) < 0.9) break;
      }
      return pts;
    };
    for (const tg of targets) { const T3 = new V3(...tg); paths.push(walk(start, new V3().subVectors(T3, start).normalize(), T3, 60, 0, 0.55, 0)); }
    let maxA = 0; for (const pth of paths) for (const q of pth) maxA = Math.max(maxA, q.a);
    const pos = [], nor = [], al = [], skI = [], skW = [], idx = [];
    this.veinPts = [];
    for (const pth of paths) {
      if (pth.length < 2) continue;
      const base = pos.length / 3;
      for (let i = 0; i < pth.length; i++) {
        const q = pth[i]; const pa = pth[Math.max(0, i - 1)].p, pb = pth[Math.min(pth.length - 1, i + 1)].p;
        const tg = new V3().subVectors(pb, pa).normalize(); const sd = new V3().crossVectors(tg, q.n).normalize().multiplyScalar(q.w * 0.5);
        const c0 = q.p.clone().addScaledVector(q.n, 0.1);
        const [ix, w] = weightsAt(q.p.x, q.p.y, q.p.z);
        for (const sgn of [-1, 1]) {
          const v = c0.clone().addScaledVector(sd, sgn); pos.push(v.x, v.y, v.z); nor.push(q.n.x, q.n.y, q.n.z); al.push(q.a / maxA);
          skI.push(...ix); skW.push(...w);
        }
        this.veinPts.push([q.p.x, q.p.y, q.p.z, q.a / maxA]);
        if (i > 0) { const a = base + (i - 1) * 2; idx.push(a, a + 1, a + 3, a, a + 3, a + 2); }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute('along', new THREE.Float32BufferAttribute(al, 1));
    g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skI, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(skW, 4));
    g.setIndex(idx);
    const mat = new THREE.ShaderMaterial({
      uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { color: { value: new THREE.Color(0x6ff4ff) }, intensity: { value: 5 }, reveal: { value: 0 }, time: { value: 0 } }]),
      vertexShader: /* glsl */`
        #include <common>
        #include <skinning_pars_vertex>
        #include <fog_pars_vertex>
        attribute float along;
        varying float vAlong;
        void main() {
          #include <beginnormal_vertex>
          #include <skinbase_vertex>
          #include <skinnormal_vertex>
          #include <begin_vertex>
          #include <skinning_vertex>
          #include <project_vertex>
          vAlong = along;
          #include <fog_vertex>
        }`,
      fragmentShader: /* glsl */`
        #include <common>
        #include <fog_pars_fragment>
        uniform vec3 color; uniform float intensity; uniform float reveal; uniform float time;
        varying float vAlong;
        void main() {
          float lead = reveal * 1.06;
          if ( vAlong > lead || reveal <= 0.0 ) discard;
          float front = smoothstep( lead - 0.12, lead, vAlong );
          float pulse = 0.65 + 0.35 * sin( vAlong * 52.0 - time * 10.0 );
          gl_FragColor = vec4( color * intensity * ( pulse + front * 2.2 ), 1.0 );
          #include <colorspace_fragment>
          #include <fog_fragment>
        }`,
      fog: true, side: THREE.DoubleSide, toneMapped: false,
    });
    mat.userData.isGlow = true;
    this.veinMat = mat;
    const vm = this.veins = new THREE.SkinnedMesh(g, mat); vm.bind(this.skeleton, this.body.bindMatrix); vm.frustumCulled = false; vm.castShadow = false;
    this.model.add(vm);
  }

  buildFur(geo) {
    const P = geo.attributes.position.array, N = geo.attributes.normal.array, I = geo.index.array;
    const tri = I.length / 3; const cdf = new Float64Array(tri); let total = 0;
    const a = new V3(), b = new V3(), cc = new V3(), u1 = new V3(), u2 = new V3();
    for (let t = 0; t < tri; t++) { a.fromArray(P, I[t * 3] * 3); b.fromArray(P, I[t * 3 + 1] * 3); cc.fromArray(P, I[t * 3 + 2] * 3); total += u1.subVectors(b, a).cross(u2.subVectors(cc, a)).length() * 0.5; cdf[t] = total; }
    const vg = new Map(), key = (x, y, z) => `${Math.floor(x / 1.5)},${Math.floor(y / 1.5)},${Math.floor(z / 1.5)}`;
    for (const v of this.veinPts) { const k = key(v[0], v[1], v[2]); if (!vg.has(k)) vg.set(k, []); vg.get(k).push(v); }
    const veinNear = (x, y, z) => {
      let best = 9, along = 9;
      for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (let k = -1; k <= 1; k++) {
        const l = vg.get(`${Math.floor(x / 1.5) + i},${Math.floor(y / 1.5) + j},${Math.floor(z / 1.5) + k}`); if (!l) continue;
        for (const v of l) { const d = Math.hypot(v[0] - x, v[1] - y, v[2] - z); if (d < best) { best = d; along = v[3]; } }
      }
      return [best, along];
    };
    const R = rng(5);
    const count = Math.round(total / (0.7 * 0.7));
    const pos = [], nor = [], uv = [], col = [], dir = [], side = [], vein = [], skI = [], skW = [], idx = [];
    const p = new V3(), n = new V3(), tg = new V3(), d = new V3(), fl = new V3(), c = new THREE.Color();
    for (let k = 0; k < count; k++) {
      const r = R() * total; let lo = 0, hi = tri - 1; while (lo < hi) { const mid = (lo + hi) >> 1; if (cdf[mid] < r) lo = mid + 1; else hi = mid; }
      let w1 = R(), w2 = R(); if (w1 + w2 > 1) { w1 = 1 - w1; w2 = 1 - w2; } const w0 = 1 - w1 - w2;
      const i0 = I[lo * 3], i1 = I[lo * 3 + 1], i2 = I[lo * 3 + 2];
      p.set(0, 0, 0).addScaledVector(a.fromArray(P, i0 * 3), w0).addScaledVector(b.fromArray(P, i1 * 3), w1).addScaledVector(cc.fromArray(P, i2 * 3), w2);
      n.set(0, 0, 0).addScaledVector(a.fromArray(N, i0 * 3), w0).addScaledVector(b.fromArray(N, i1 * 3), w1).addScaledVector(cc.fromArray(N, i2 * 3), w2).normalize();
      const F = furAt(p.x, p.y, p.z, n.x, n.y, n.z); if (!F) continue;
      const [vd, va] = veinNear(p.x, p.y, p.z);
      let L = F.L * (0.75 + 0.5 * R()); const W = F.W * (0.72 + 0.32 * R());
      if (vd < 1.3) { if (R() < 0.55) continue; L *= 0.6; }
      fl.set(...F.f).normalize(); tg.copy(fl).addScaledVector(n, -fl.dot(n)); if (tg.lengthSq() < 1e-6) tg.set(1, 0, 0).addScaledVector(n, -n.x); tg.normalize();
      tg.applyAxisAngle(n, (R() * 2 - 1) * 0.35);
      d.copy(n).multiplyScalar(F.lift).addScaledVector(tg, 1 - F.lift).normalize();
      const base = p.clone().addScaledVector(n, -0.22 * W);
      const mid = p.clone().addScaledVector(d, 0.5 * L).addScaledVector(n, 0.07 * L);
      const tip = p.clone().addScaledVector(d, L).addScaledVector(tg, 0.12 * L).addScaledVector(n, -0.06 * L);
      const rows = [[base, new V3().subVectors(mid, base).normalize(), W * 0.5, 0], [mid, new V3().subVectors(tip, base).normalize(), W * 0.47, 0.5], [tip, new V3().subVectors(tip, mid).normalize(), W * 0.42, 1]];
      colorAt(p.x, p.y, p.z, n.x, n.y, n.z, c); const tint = 0.84 + 0.3 * R();
      const variant = Math.floor(R() * 4); const uA = variant / 4 + 0.006, uB = (variant + 1) / 4 - 0.006;
      const [ix, wts] = weightsAt(p.x, p.y, p.z);
      const start = pos.length / 3;
      for (const [q, dq, hw, vv] of rows) {
        for (const sgn of [-1, 1]) {
          pos.push(q.x, q.y, q.z); nor.push(n.x, n.y, n.z); dir.push(dq.x, dq.y, dq.z); side.push(sgn * hw);
          uv.push(sgn < 0 ? uA : uB, vv); const lt = tint * (1 + 0.1 * vv); col.push(c.r * lt, c.g * lt, c.b * lt);
          vein.push(vd < 1.1 ? va : 9, clamp(1 - vd / 1.1)); skI.push(ix[0], ix[1], ix[2], ix[3]); skW.push(wts[0], wts[1], wts[2], wts[3]);
        }
      }
      for (let rr = 0; rr < 2; rr++) { const A = start + rr * 2; idx.push(A, A + 1, A + 3, A, A + 3, A + 2); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setAttribute('furDir', new THREE.Float32BufferAttribute(dir, 3)); g.setAttribute('furSide', new THREE.Float32BufferAttribute(side, 1));
    g.setAttribute('furVein', new THREE.Float32BufferAttribute(vein, 2));
    g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skI, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(skW, 4));
    g.setIndex(idx);
    this.furCount = pos.length / 18;
    const m = toonMaterial({ ...this.toonOpts(), map: furTexture(), alphaTest: 0.5 });
    m.alphaToCoverage = true;
    const U = m.userData.uniforms; U.veinReveal = { value: 0 }; U.veinColor = { value: new THREE.Color(0x6ff4ff) }; U.veinI = { value: 3.5 };
    const baseCompile = m.onBeforeCompile;
    m.onBeforeCompile = (sh, r) => {
      baseCompile(sh, r);
      Object.assign(sh.uniforms, { veinReveal: U.veinReveal, veinColor: U.veinColor, veinI: U.veinI });
      sh.vertexShader = 'attribute vec3 furDir;\nattribute float furSide;\nattribute vec2 furVein;\nvarying vec2 vFurVein;\n' + sh.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
        {
          vec3 fd = furDir;
          #ifdef USE_SKINNING
            fd = ( skinMatrix * vec4( fd, 0.0 ) ).xyz;
          #endif
          vec3 dv = normalize( ( modelViewMatrix * vec4( fd, 0.0 ) ).xyz );
          vec3 toCam = normalize( - mvPosition.xyz );
          vec3 sv = cross( dv, toCam );
          float sl = length( sv );
          sv = sl > 1e-4 ? sv / sl : vec3( 1.0, 0.0, 0.0 );
          mvPosition.xyz += sv * furSide * mix( 1.0, 1.6, 1.0 - sl );
          gl_Position = projectionMatrix * mvPosition;
          vFurVein = furVein;
        }
`);
      sh.fragmentShader = 'uniform float veinReveal;\nuniform vec3 veinColor;\nuniform float veinI;\nvarying vec2 vFurVein;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        totalEmissiveRadiance += veinColor * veinI * vFurVein.y * step( vFurVein.x, veinReveal * 1.06 ) * step( 0.001, veinReveal );
`);
    };
    m.customProgramCacheKey = () => 'toonv2-apec-fur';
    this.furMat = m;
    const fm = this.fur = new THREE.SkinnedMesh(g, m); fm.bind(this.skeleton, this.body.bindMatrix); fm.frustumCulled = false; fm.castShadow = false; fm.receiveShadow = true;
    this.model.add(fm);
  }

  buildFace() {
    const head = this.bones.head, jaw = this.bones.jaw, HB = BIND.head, JB = BIND.jaw;
    const toLocal = (b, p) => new V3(p[0] - b[0], p[1] - b[1], p[2] - b[2]);
    const eyeGeo = new THREE.SphereGeometry(1.45, 40, 28);
    this.eyeMats = []; this.eyes = []; this.eyePivots = [];
    for (const s of [-1, 1]) {
      const em = eyeMaterial({ iris: 0xb8701c, pupil: 0x150b08, sclera: 0xfff4e4, lidColor: 0x5e4a4e, glow: 0xc8fbff, irisSize: 0.68, pupilSize: 0.44, ring: 0.55, lid: 0.22, lidLine: 0.1, catchlight: 1.0 });
      const piv = new THREE.Group(); piv.position.copy(toLocal(HB, [s * 2.75, 55.5, 8.85])); head.add(piv);
      const e = new THREE.Mesh(eyeGeo, em); e.rotation.y = s * 0.14; piv.add(e);
      outline(e, { px: 2.0, color: 0x1a0c10 });
      this.eyeMats.push(em); this.eyes.push(e); this.eyePivots.push(piv);
    }
    const browF = sUnion(0.45, sRoundCone(-1.9, -0.1, 0.25, 1.9, 0.35, -0.55, 0.66, 0.42), sRoundCone(-0.6, 0.2, 0.1, 0.4, 1.05, -0.2, 0.38, 0.12),
      sRoundCone(0.6, 0.3, -0.1, 1.9, 1.1, -0.6, 0.32, 0.1), sRoundCone(-1.6, 0.1, 0.2, -1.2, 0.95, 0.0, 0.34, 0.1));
    const browGeo = meshSDF(browF, { min: [-3, -1.2, -1.6], max: [3, 2, 1.4], res: 48 });
    const browMat = toonMaterial({ color: 0x2d2427, steps: 3, rim: 0xffb27a, rimStrength: 1.2, ambient: 2.6, shade: 0x7466c8 });
    this.brows = [];
    for (const s of [-1, 1]) {
      const piv = new THREE.Group(); piv.position.copy(toLocal(HB, [s * 2.85, 57.85, 10.0])); head.add(piv);
      const m = new THREE.Mesh(browGeo, browMat); m.scale.x = s; m.castShadow = true; piv.add(m);
      outline(m, { px: 2.2, color: 0x150c10 });
      this.brows.push(piv);
    }
    const toothMat = toonMaterial({ color: 0xf2e9d6, steps: 3, spec: 0.6, specSize: 0.12, rimStrength: 0.4, ambient: 3.0, term: 0.1 });
    const upper = [], lower = [];
    const arc = (phi, rz, rx, zc) => [rx * Math.sin(phi), zc + rz * Math.cos(phi)];
    const tooth = (w, h, d, x, y, z, ry, down) => { const g = new THREE.SphereGeometry(0.5, 12, 10); g.translate(0, down ? -0.5 : 0.5, 0); g.scale(w, h, d); g.rotateY(ry); g.translate(x, y, z); return g; };
    const fang = (r, h, x, y, z, down) => { const g = new THREE.ConeGeometry(r, h, 12, 4); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const k = (p.getY(i) + h / 2) / h; p.setZ(i, p.getZ(i) - 0.25 * k * k * r); } g.computeVertexNormals(); if (down) g.rotateX(Math.PI); g.translate(x, y + (down ? -h / 2 : h / 2), z); return g; };
    for (let i = 0; i < 6; i++) {
      const phi = (i - 2.5) * 0.19; const [x, z] = arc(phi, 3.7, 3.1, 7.5);
      upper.push(tooth(0.56, 1.0, 0.4, x, 0, z - 7.4, phi, true));
      lower.push(tooth(0.48, 0.82, 0.36, x * 0.92, 0, z - 7.75, phi, false));
    }
    for (const s of [-1, 1]) {
      const [x, z] = arc(s * 0.8, 3.7, 3.1, 7.5);
      upper.push(fang(0.5, 2.4, x, 0.1, z - 7.5, true));
      const [xl, zl] = arc(s * 0.93, 3.4, 2.9, 7.3);
      lower.push(fang(0.44, 1.9, xl, -0.1, zl - 7.6, false));
      for (let k = 0; k < 3; k++) {
        const [xm, zm] = arc(s * (1.12 + k * 0.2), 3.7, 3.05, 7.4);
        upper.push(tooth(0.8, 0.7, 0.85, xm, 0, zm - 7.4, 0, true));
        lower.push(tooth(0.75, 0.62, 0.8, xm * 0.95, 0, zm - 7.5, 0, false));
      }
    }
    const clean = (arr) => arr.map((g) => { const n = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(n.attributes)) if (k !== 'position' && k !== 'normal') n.deleteAttribute(k); return n; });
    const ug = mergeGeometries(clean(upper)), lg = mergeGeometries(clean(lower));
    const ut = new THREE.Mesh(ug, toothMat), lt = new THREE.Mesh(lg, toothMat);
    ut.position.copy(toLocal(HB, [0, 50.95, 7.4])); lt.position.copy(toLocal(JB, [0, 50.0, 7.4])); head.add(ut); jaw.add(lt);
    outline(ut, { px: 1.6, color: 0x2a1418 }); outline(lt, { px: 1.6, color: 0x2a1418 });
    const tongue = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 16), toonMaterial({ color: 0xa8424f, steps: 3, spec: 0.35, specSize: 0.1, rimStrength: 0.3, ambient: 2.4 }));
    tongue.scale.set(2.3, 0.62, 2.7); tongue.position.copy(toLocal(JB, [0, 49.95, 7.3])); jaw.add(tongue);
    const throat = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color(0x1c060b), side: THREE.BackSide }));
    throat.scale.set(3.0, 1.6, 2.6); throat.position.copy(toLocal(HB, [0, 50.4, 5.6])); head.add(throat);
    this.mouthParts = { ut, lt, tongue };
  }

  buildHair() {
    const head = this.bones.head; const R = rng(41);
    this.hair = new THREE.Group(); this.hair.position.set(0, 59.2 - BIND.head[1], 0.4 - BIND.head[2]); head.add(this.hair);
    this.hairMat = toonMaterial({ color: 0x2b2326, steps: 4, hi: 0.25, rim: 0xffd27a, rimStrength: 1.5, rimWidth: 0.45, spec: 0.8, specType: 'band', specSize: 0.14, ambient: 2.6, emissive: 0xffb020, emissiveIntensity: 0 });
    this.spikes = [];
    const SP = [[0, 0.2, 13.5, 2.0, 0, -0.22], [-1.5, 0.6, 11.0, 1.6, 0.36, -0.3], [1.5, 0.6, 11.0, 1.6, -0.36, -0.3], [-0.9, -1.6, 11.5, 1.6, 0.18, -0.7],
      [0.9, -1.6, 11.5, 1.6, -0.18, -0.7], [-2.4, -0.9, 9.0, 1.4, 0.7, -0.5], [2.4, -0.9, 9.0, 1.4, -0.7, -0.5], [0, -3.0, 10.0, 1.6, 0, -1.05],
      [-1.8, 1.9, 7.6, 1.2, 0.32, 0.0], [1.8, 1.9, 7.6, 1.2, -0.32, 0.0], [0, 1.7, 9.0, 1.45, 0, 0.05]];
    for (const [x, z, len, r, rz, rx] of SP) {
      const g = new THREE.ConeGeometry(r, len, 5, 8); g.translate(0, len / 2, 0);
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) { const hh = p.getY(i) / len; p.setZ(i, p.getZ(i) - 0.22 * len * hh * hh); p.setX(i, p.getX(i) * (1 - 0.15 * hh)); }
      g.computeVertexNormals();
      const m = new THREE.Mesh(g, this.hairMat); m.position.set(x, 0, z); m.rotation.set(rx * 0.85 + (R() - 0.5) * 0.1, (R() - 0.5) * 0.4, rz * 0.9); m.castShadow = true;
      this.hair.add(m); outline(m, { px: 2.2, color: 0x1a1008 }); this.spikes.push(m);
    }
  }

  buildCrystal() {
    const R = rng(9); const parts = [];
    for (let i = 0; i < 11; i++) {
      const main = i === 0; const len = main ? 9.5 : 3.0 + R() * 5.0, r = main ? 1.35 : 0.5 + R() * 0.65;
      const prism = new THREE.CylinderGeometry(r, r * 1.08, len * 0.76, 6, 1); prism.translate(0, len * 0.38, 0);
      const tip = new THREE.ConeGeometry(r, len * 0.24, 6, 1); tip.translate(0, len * 0.76 + len * 0.12, 0);
      const g = mergeGeometries([prism.toNonIndexed(), tip.toNonIndexed()]);
      if (!main) { g.applyQuaternion(new THREE.Quaternion().setFromEuler(new THREE.Euler((R() - 0.5) * 1.5, R() * TAU, (R() - 0.5) * 1.5))); g.translate((R() - 0.5) * 3.0, -0.2, (R() - 0.5) * 3.0); }
      parts.push(g);
    }
    const geo = mergeGeometries(parts); geo.translate(0, -0.9, 0);
    this.crystalMat = glowMaterial(0x5feeff, 2.0, { facets: 1, core: 0.55 });
    this.crystal = new THREE.Group();
    const clav = this.bones.clavL, CB = BIND.clavL;
    this.crystal.position.set(this.crystalBase.x - CB[0], this.crystalBase.y - CB[1], this.crystalBase.z - CB[2]);
    this.crystal.quaternion.setFromUnitVectors(new V3(0, 1, 0), this.crystalNormal.clone().add(new V3(0, 0.6, 0.25)).normalize());
    clav.add(this.crystal);
    const cm = new THREE.Mesh(geo, this.crystalMat); this.crystal.add(cm);
    outline(cm, { px: 1.8, color: 0x0b3a48 });
    this.haloMat = glowMaterial(0x58e8ff, 0.7, { mode: 'halo', power: 2.6, opacity: 0.6 });
    this.halo = new THREE.Mesh(new THREE.SphereGeometry(7.5, 32, 16), this.haloMat); this.halo.position.y = 2.5; this.crystal.add(this.halo);
  }

  // ---------------------------------------------------------------------------------------------------------------
  pose(t, S) {
    const B = this.bones;
    for (const b of this.boneList) { b.quaternion.identity(); b.position.copy(b.userData.bind); }
    const R = (n, x, y, z) => B[n].rotation.set(x, y, z);
    const hit = smooth(12.6, 12.66, t);
    const preHit = 1 - hit;
    const flyK = smooth(12.7, 13.0, t);
    const idleW = 1 - smooth(2.15, 2.3, t);
    const jolt = smooth(2.15, 2.21, t) * (1 - 0.4 * smooth(2.26, 2.6, t));
    const flinchW = smooth(2.15, 2.2, t) * (1 - smooth(2.7, 3.4, t));
    const infW = smooth(2.5, 3.1, t) * (1 - smooth(4.35, 4.75, t));
    const roarW = smooth(4.45, 4.9, t) * preHit;
    const shud = (0.02 * smooth(2.6, 3.1, t) + 0.035 * smooth(3.25, 4.2, t)) * (1 - smooth(4.4, 4.7, t));
    const pw = S.power ?? 0;
    const vib = (0.006 + 0.022 * pw) * roarW + shud;
    const gk = (S.goldFlash ?? 0) * roarW;
    const breath = Math.sin(t * TAU / 3.4);
    const J = (f, ph) => jit(t, f, ph) * vib;
    const glanceY = keys([[0, -0.08], [0.3, -0.08], [0.6, 0.4], [1.05, 0.4], [1.35, -0.3], [1.85, -0.3], [2.15, -0.12]], t) * idleW;
    let sx = 0.03 + 0.012 * breath * idleW + 0.17 * jolt + 0.22 * infW - (0.2 + 0.07 * pw + 0.08 * gk) * roarW;
    let sy = -0.3 * jolt * flinchW - 0.08 * infW + glanceY * 0.25;
    let sz = 0.12 * jolt * flinchW + 0.04 * infW;
    sx += J(97, 0.3); sy += J(83, 1.7) * 0.7; sz += J(71, 2.9) * 0.8;
    sx = lerp(sx, 0.5 - 0.25 * flyK + 0.25 * Math.sin(t * 9.0) * flyK, hit); sy = lerp(sy, 0.25 * Math.sin(t * 7.3) * flyK, hit); sz = lerp(sz, -0.15 + 0.2 * Math.sin(t * 6.1) * flyK, hit);
    R('spine1', sx * 0.3, sy * 0.3, sz * 0.3); R('spine2', sx * 0.35, sy * 0.35, sz * 0.35); R('chest', sx * 0.35, sy * 0.35, sz * 0.35);
    const hipDrop = 0.6 * roarW + 0.5 * infW;
    B.hips.position.y = B.hips.userData.bind.y - hipDrop * preHit;
    let hx = 0.14 * idleW - 0.012 * breath * idleW + 0.28 * jolt * flinchW + 0.3 * infW - (0.36 + 0.05 * pw + 0.12 * gk) * roarW;
    let hy = glanceY * 0.75 - 0.55 * jolt * flinchW - 0.2 * infW * (1 - smooth(3.4, 4.3, t));
    let hz = -0.16 * jolt * flinchW;
    hx += J(113, 0.9) * 1.3; hy += J(89, 2.2); hz += J(101, 4.1);
    const nx = 0.2 * hx, ny = 0.3 * hy;
    hx = lerp(hx, -0.35 + 0.4 * Math.sin(t * 11) * flyK, hit); hy = lerp(hy, 0.3 * Math.sin(t * 8.3) * flyK, hit); hz = lerp(hz, 0.2 * Math.sin(t * 7.1) * flyK, hit);
    R('neck', nx * preHit, ny * preHit, 0); R('head', hx - nx * preHit, hy - ny * preHit, hz);
    let jw = 0.02 + 0.22 * jolt * flinchW + 0.04 * infW + 0.1 * smooth(4.2, 4.55, t) * (1 - roarW);
    jw += (0.62 + 0.08 * pw + 0.06 * gk + Math.abs(J(37, 0.4)) * 2.5) * roarW;
    jw = lerp(jw, 0.5 + 0.12 * Math.sin(t * 19) * flyK, hit);
    R('jaw', jw, 0, 0);
    for (const [Sd, s] of [['L', -1], ['R', 1]]) {
      const ph = s > 0 ? 0 : 1.9;
      let shrug = 0.02 * breath * idleW + (s < 0 ? 0.22 * jolt * flinchW : 0.05 * jolt) + 0.06 * infW + (0.14 + 0.05 * pw) * roarW;
      let ab = 0.04 + (s < 0 ? 0.3 * jolt * flinchW : 0) + 0.12 * infW + (0.36 + 0.06 * pw + 0.08 * gk) * roarW;
      let fx = -0.05 + 0.02 * breath * idleW + (s < 0 ? 0.35 * jolt * flinchW : 0) - 0.1 * infW + (0.14 + 0.04 * pw) * roarW;
      let tw = -0.25 * roarW * s;
      let fb = -0.18 - (s < 0 ? 0.55 * jolt * flinchW : 0) - 0.35 * infW - (0.5 + 0.06 * pw) * roarW;
      let fin = (0.55 + 0.05 * pw) * roarW;
      let curl = 0.32 + 0.5 * smooth(2.8, 4.0, t) + 0.6 * roarW;
      shrug += J(77, ph) * 0.6; ab += J(91, ph + 1) * 0.8; fb += J(67, ph + 2) * 0.8;
      const wm = Math.sin(t * 13 + ph * 1.7), wm2 = Math.cos(t * 10.5 + ph);
      ab = lerp(ab, 1.35 + 0.55 * wm2 * flyK, hit); fx = lerp(fx, -1.1 + 1.25 * wm * flyK, hit); fb = lerp(fb, -0.35 - 0.35 * wm2 * flyK, hit);
      fin = lerp(fin, 0, hit); curl = lerp(curl, 0.05 + 0.25 * flyK * (0.5 + 0.5 * wm), hit); shrug = lerp(shrug, 0.25, hit); tw = lerp(tw, 0, hit);
      R('clav' + Sd, 0, 0, s * shrug);
      R('arm' + Sd, fx, tw, s * ab);
      R('fore' + Sd, fb, 0, -s * fin);
      R('hand' + Sd, -0.1 * roarW, 0, -s * 0.15 * roarW);
      R('fingA' + Sd, 0, 0, -s * curl * 0.9);
      R('fingB' + Sd, 0, 0, -s * curl * 0.8);
      R('thumb' + Sd, 0, 0, -s * curl * 0.35);
      let th = -0.06 - 0.22 * roarW - 0.12 * infW, kn = 0.14 + 0.42 * roarW + 0.24 * infW, tab = 0.03 + 0.06 * roarW;
      const kick = Math.sin(t * 11.5 + ph * 1.3);
      th = lerp(th, -0.85 + 0.65 * kick * flyK, hit); kn = lerp(kn, 0.95 - 0.55 * kick * flyK, hit); tab = lerp(tab, 0.25, hit);
      R('thigh' + Sd, th, 0, s * tab);
      R('shin' + Sd, kn, 0, 0);
      R('foot' + Sd, -(th + kn) * preHit + 0.4 * hit, 0, -s * tab * 0.8 * preHit);
    }
    this.root.updateMatrixWorld(true);
    const clutch = smooth(2.2, 2.42, t) * (1 - smooth(3.85, 4.45, t));
    if (clutch > 0.001) {
      const tgt = new V3(-7.6, 46.2, 7.4).applyMatrix4(this.model.matrixWorld);
      tgt.add(new V3(jit(t, 61, 0.2), jit(t, 53, 1.1), 0).multiplyScalar(shud * 4));
      const pole = new V3(16, 28, 16).applyMatrix4(this.model.matrixWorld);
      this.ik(B.armR, B.foreR, B.handR, tgt, pole, clutch);
      B.handR.rotation.set(-0.5 * clutch, 0, -0.6 * clutch); B.fingAR.rotation.set(0, 0, -0.75); B.fingBR.rotation.set(0, 0, -0.6);
      this.root.updateMatrixWorld(true);
    }
  }
  ik(upper, lower, end, target, pole, w) {
    const qU0 = upper.quaternion.clone(), qL0 = lower.quaternion.clone();
    const Sw = upper.getWorldPosition(new V3());
    const a = lower.position.length(), b = end.position.length();
    const dv = new V3().subVectors(target, Sw); const d = clamp(dv.length(), Math.abs(a - b) + 0.01, a + b - 0.01); dv.normalize();
    const pv = new V3().subVectors(pole, Sw); pv.addScaledVector(dv, -pv.dot(dv)).normalize();
    const x = (a * a - b * b + d * d) / (2 * d), h = SQ(Math.max(0, a * a - x * x));
    const E = Sw.clone().addScaledVector(dv, x).addScaledVector(pv, h);
    const aim = (bone, childLocal, from, to) => {
      const pq = bone.parent.getWorldQuaternion(new THREE.Quaternion());
      const want = new V3().subVectors(to, from).normalize().applyQuaternion(pq.invert());
      bone.quaternion.setFromUnitVectors(childLocal.clone().normalize(), want);
      bone.updateMatrixWorld(true);
    };
    aim(upper, lower.position, Sw, E);
    const Ew = lower.getWorldPosition(new V3());
    aim(lower, end.position, Ew, Sw.clone().addScaledVector(dv, d));
    const qU = upper.quaternion.clone(), qL = lower.quaternion.clone();
    upper.quaternion.copy(qU0).slerp(qU, w); lower.quaternion.copy(qL0).slerp(qL, w);
  }

  face(t, S) {
    const hit = smooth(12.6, 12.65, t), pre = 1 - hit;
    const jolt = smooth(2.15, 2.2, t) * (1 - smooth(2.6, 3.0, t));
    const infW = smooth(2.6, 3.1, t) * (1 - smooth(4.4, 4.7, t));
    const roarW = smooth(4.45, 4.9, t) * pre;
    const eyes = S.eyes ?? 0, gold = S.gold ?? 0;
    const gx = keys([[0, -0.05], [0.2, -0.05], [0.42, 0.45], [1.0, 0.4], [1.22, -0.42], [1.8, -0.36], [2.15, -0.2], [2.2, -0.5], [2.6, -0.45], [3.0, -0.1]], t) * (1 - roarW);
    const gy = (keys([[0, -0.12], [2.15, -0.12], [2.2, -0.05], [2.8, -0.3], [4.0, -0.25]], t)) * (1 - roarW) + 0.06 * roarW;
    let lid = 0.26 - 0.26 * jolt + 0.06 * infW - 0.1 * roarW, lidB = 0.12 * infW + 0.1 * roarW, tilt = 0.16 + 0.22 * infW * smooth(3.1, 3.5, t) + 0.36 * roarW;
    const blink = Math.max(0, 1 - Math.abs(t - 1.28) / 0.07) * (t < 2 ? 1 : 0);
    lid = Math.max(lid, blink);
    let blank = eyes, glow = eyes * 0.55 + gold * 0.9 + (S.goldFlash ?? 0) * 1.5;
    let irisS = 0.68, pupilS = 0.44 - 0.12 * jolt;
    const pop = easeOutBack(smooth(12.6, 12.7, t)) * (1 - 0.35 * smooth(13.4, 14.6, t));
    lid = lerp(lid, 0, hit); lidB = lerp(lidB, 0, hit); tilt = lerp(tilt, -0.1, hit); blank = lerp(blank, 0, hit); glow = lerp(glow, 0, hit);
    irisS = lerp(irisS, 0.24, hit); pupilS = lerp(pupilS, 0.72, hit);
    const glowCol = new THREE.Color(0xc8fbff).lerp(new THREE.Color(0xffd36a), gold);
    for (let i = 0; i < 2; i++) {
      const U = this.eyeMats[i].userData.uniforms, s = i === 0 ? -1 : 1;
      U.eyeLid.value = clamp(lid); U.eyeLidBottom.value = clamp(lidB); U.eyeLidTilt.value = tilt * -s * 0.9;
      U.eyeLook.value.set(gx + (hit > 0 ? 0.04 * Math.sin(t * 40) : 0), gy); U.eyeBlank.value = clamp(blank); U.eyeGlowAmt.value = glow;
      U.eyeIrisSize.value = irisS; U.eyePupilSize.value = pupilS; U.eyeGlow.value.copy(glowCol); U.eyeCatch.value = 1 - 0.8 * clamp(blank);
      const e = this.eyes[i]; const sc = 1 + 0.78 * pop; e.scale.setScalar(sc); e.position.set(0, 0.15 * pop, 1.05 * pop);
    }
    const angry = 0.12 + 0.3 * infW * smooth(3.0, 3.5, t) + 0.5 * roarW - 0.45 * jolt;
    for (let i = 0; i < 2; i++) {
      const s = i === 0 ? -1 : 1, b = this.brows[i];
      const up = 0.35 * jolt - 0.28 * roarW - 0.12 * infW + 0.06 * Math.sin(t * 61) * (S.power ?? 0) * roarW;
      b.rotation.set(-0.15 * roarW, 0, lerp(s * angry, -s * 0.38, hit));
      b.position.set(s * 2.85 - BIND.head[0] - s * 0.25 * roarW, 57.85 - BIND.head[1] + lerp(up, 1.35 * pop, hit), 10.0 - BIND.head[2] + 0.25 * roarW + 0.4 * pop * hit);
    }
    const open = clamp(this.bones.jaw.rotation.x / 0.45);
    this.mouthParts.ut.scale.set(1, lerp(0.12, 1, open), 1); this.mouthParts.lt.scale.set(1, lerp(0.12, 1, open), 1);
  }

  update(t, S) {
    if ((S.splash ?? -10) > 0.2) { this.root.visible = false; return; }
    if (t >= T.hit) {
      const f = apeFlight(clamp(S.fly ?? 0)); this.root.position.set(...f.pos);
      this.tumble.quaternion.setFromAxisAngle(new V3(...f.axis).normalize(), f.spin);
    } else { this.root.position.set(...LAYOUT.ape); this.tumble.quaternion.identity(); }
    this.pose(t, S);
    this.face(t, S);
    const gold = S.gold ?? 0, gf = S.goldFlash ?? 0;
    const grow = gold > 0 ? clamp(easeOutBack(clamp(gold), 2.2), 0, 1.25) : 0; this.hairGrow = grow;
    for (let i = 0; i < this.spikes.length; i++) {
      const sp = this.spikes[i]; const wob = 1 + 0.03 * Math.sin(t * 23 + i * 1.7) * gold;
      sp.scale.set(lerp(0.55, 1, clamp(grow)) * wob, lerp(0.12 + 0.025 * (i % 3), 1, grow) * wob, lerp(0.55, 1, clamp(grow)) * wob);
    }
    this.hairMat.color.setHex(0x2b2326).lerp(new THREE.Color(0xffbf1a), gold);
    this.hairMat.emissive.setHex(0xff9a10); this.hairMat.emissiveIntensity = gold * 0.45 + gf * 2.5;
    for (const m of [this.bodyMat, this.furMat]) {
      const U = m.userData.uniforms;
      U.rimColor.value.copy(this.rimWarm).lerp(this.goldLin, gold); U.rimStrength.value = (m === this.furMat ? 1.6 : 1.45) + 1.4 * gold + 2.0 * gf;
      U.fillRimColor.value.copy(this.fillCool).lerp(this.goldLin, gold * 0.85); U.fillRimStrength.value = (m === this.furMat ? 0.5 : 0.45) + 0.9 * gold;
      m.emissive.setHex(0xffb030); m.emissiveIntensity = 0.035 * gold + 0.18 * gf;
    }
    const cOn = (S.impact ?? -1) >= 0 && (S.crystal ?? 0) > 0.001;
    this.crystal.visible = cOn;
    if (cOn) {
      const k = S.crystal, pop = easeOutBack(clamp(S.impact / 0.25), 2.5);
      this.crystal.scale.setScalar(Math.max(0.01, pop * k * (1 + 0.04 * Math.sin(t * 9))));
      this.crystalMat.uniforms.pulse.value = 1 + 0.2 * Math.sin(t * 7.5) + 2.0 * Math.exp(-Math.max(0, S.impact) * 6);
      this.haloMat.uniforms.pulse.value = 0.7 + 0.3 * Math.sin(t * 7.5) + 2.0 * Math.exp(-Math.max(0, S.impact) * 5);
    }
    const vr = (S.veins ?? 0) * (1 - smooth(15.0, 15.3, t));
    this.veinMat.uniforms.reveal.value = vr; this.veinMat.uniforms.time.value = t; this.veins.visible = vr > 0.001;
    this.furMat.userData.uniforms.veinReveal.value = vr; this.furMat.userData.uniforms.veinI.value = 0.0;
    this.root.updateMatrixWorld(true);
  }

  // ---------------------------------------------------------------------------------------------------------------
  joint(name, target = new V3()) {
    this.root.updateMatrixWorld(true);
    const B = this.bones, at = (bone, p) => target.set(p[0] - BIND[bone][0], p[1] - BIND[bone][1], p[2] - BIND[bone][2]).applyMatrix4(B[bone].matrixWorld);
    switch (name) {
      case 'head': return at('head', [0, 54.4, 3.5]);
      case 'eyeL': return this.eyes[0].getWorldPosition(target);
      case 'eyeR': return this.eyes[1].getWorldPosition(target);
      case 'mouth': { const u = at('head', [0, 50.7, 11.6]).clone(); at('jaw', [0, 50.2, 11.2]); return target.add(u).multiplyScalar(0.5); }
      case 'chest': return at('chest', [0, 36.0, 9.6]);
      case 'back': return at('chest', [0, 38.5, -10.5]);
      case 'shoulderL': return at('armL', [-15.2, 46.5, -0.4]);
      case 'shoulderR': return at('armR', [15.2, 46.5, -0.4]);
      case 'crystal': return this.crystal.localToWorld(target.set(0, 1.2, 0));
      case 'handL': return at('handL', [-24.0, 13.6, 3.3]);
      case 'handR': return at('handR', [24.0, 13.6, 3.3]);
      case 'footL': return at('footL', [-8.5, 0.6, 2.8]);
      case 'footR': return at('footR', [8.5, 0.6, 2.8]);
      case 'hairTop': return at('head', [0, 60.6 + 10.5 * clamp(this.hairGrow, 0, 1.1), -1.5 * this.hairGrow]);
      default: return at('chest', [0, 36.0, 9.6]);
    }
  }
  bounds() {
    this.root.updateMatrixWorld(true);
    const c = new V3(0, 32, 0).applyMatrix4(this.model.matrixWorld);
    return { center: c, radius: 36, height: APE.height + APE.hairGold * clamp(this.hairGrow, 0, 1) };
  }
}