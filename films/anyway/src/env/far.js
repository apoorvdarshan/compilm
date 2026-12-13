// Everything far away, painted in anime-background layers (an opt-in module: --with=far).
//  - four inland ridgelines (z ~1300 → ~9000) wrapping round the bay, each paler and hazier with distance; sun-side
//    crest light (alpenglow on the peaks), tiny town lights in the valleys at their feet
//  - two headlands with sea cliffs closing the bay (x ±1000..3300, z +300..-2900), wind-bent black pines on top,
//    sea stacks off the tips
//  - an island at the bay mouth tied to the east headland by a long suspension bridge (deck + cable lights)
//  - three soft island silhouettes on the sea horizon (z -6500..-8400)
//  - wind turbines on the headland ridges, blades turning with t
// Draw calls: 1 merged mesh (terrain + pines + bridge + towers), 1 instanced rotor mesh, 1 point cloud of lights.
// One shared shader: cel-softened sun + sky fill, crest / back rim light, and its own aerial perspective (height-weighted
// haze toward the sky's horizon colour in that direction, matching sky.js and story.light()). No scene fog.
import * as THREE from 'three';

// ---------------------------------------------------------------- deterministic noise (build time only)
const fract = (x) => x - Math.floor(x);
const h2 = (x, y) => fract(Math.sin(x * 127.1 + y * 311.7) * 43758.5453123);
function vn(x, y) {
  const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
  const a = h2(ix, iy), b = h2(ix + 1, iy), c = h2(ix, iy + 1), d = h2(ix + 1, iy + 1);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}
function fbm(x, y, o = 5) { let s = 0, a = 0.5, n = 0; for (let i = 0; i < o; i++) { s += a * vn(x, y); n += a; x = x * 2.03 + 17.3; y = y * 2.03 + 9.1; a *= 0.5; } return s / n; }
function rfbm(x, y, o = 5) {
  let s = 0, a = 0.5, n = 0, w = 1;
  for (let i = 0; i < o; i++) { let v = 1 - Math.abs(vn(x, y) * 2 - 1); v *= v; s += a * v * w; n += a; w = Math.min(1, v * 1.6); x = x * 2.07 + 17.3; y = y * 2.07 + 9.1; a *= 0.5; }
  return s / n;
}
function rng(seed) {
  let s = (seed * 2654435761) >>> 0;
  return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a + (b - a) * t;
const mix3 = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
const mul3 = (a, k) => [a[0] * k, a[1] * k, a[2] * k];

// kinds (aM.y): 0..1 terrain (value = rockiness), 2 = foliage, 3 = painted steel / concrete
const FOLIAGE = 2, BUILT = 3;

// ---------------------------------------------------------------- one merged geometry
class Builder {
  constructor() { this.P = []; this.N = []; this.C = []; this.M = []; this.I = []; this.auto = []; }
  get count() { return this.P.length / 3; }
  vert(x, y, z, n, c, m0, m1) {
    this.P.push(x, y, z);
    if (n) { this.N.push(n[0], n[1], n[2]); this.auto.push(0); } else { this.N.push(0, 0, 0); this.auto.push(1); }
    this.C.push(c[0], c[1], c[2]); this.M.push(m0, m1);
    return this.count - 1;
  }
  // a grid of ns x nu vertices starting at `base`; flips the winding if the surface would face down
  grid(base, ns, nu) {
    const t0 = this.I.length; let up = 0;
    const P = this.P;
    for (let i = 0; i < ns - 1; i++) for (let j = 0; j < nu - 1; j++) {
      const a = base + i * nu + j, b = a + 1, c = a + nu, d = c + 1;
      this.I.push(a, b, c, b, d, c);
      const e1x = P[b * 3] - P[a * 3], e1z = P[b * 3 + 2] - P[a * 3 + 2], e2x = P[c * 3] - P[a * 3], e2z = P[c * 3 + 2] - P[a * 3 + 2];
      up += e1z * e2x - e1x * e2z;
    }
    if (up < 0) for (let k = t0; k < this.I.length; k += 3) { const t = this.I[k + 1]; this.I[k + 1] = this.I[k + 2]; this.I[k + 2] = t; }
  }
  addGeo(geo, m4, c, m0, m1) {
    const pa = geo.attributes.position, na = geo.attributes.normal;
    const nm = new THREE.Matrix3().getNormalMatrix(m4);
    const base = this.count, v = new THREE.Vector3(), n = new THREE.Vector3();
    for (let i = 0; i < pa.count; i++) {
      v.fromBufferAttribute(pa, i).applyMatrix4(m4); n.fromBufferAttribute(na, i).applyMatrix3(nm).normalize();
      this.vert(v.x, v.y, v.z, [n.x, n.y, n.z], typeof c === 'function' ? c(v, n) : c, m0, m1);
    }
    if (geo.index) { const ix = geo.index.array; for (let i = 0; i < ix.length; i++) this.I.push(base + ix[i]); }
    else for (let i = 0; i < pa.count; i++) this.I.push(base + i);
  }
  build() {
    const P = this.P, N = this.N, I = this.I, A = this.auto;
    for (let t = 0; t < I.length; t += 3) {
      const a = I[t], b = I[t + 1], c = I[t + 2];
      if (!A[a] && !A[b] && !A[c]) continue;
      const ax = P[a * 3], ay = P[a * 3 + 1], az = P[a * 3 + 2];
      const e1x = P[b * 3] - ax, e1y = P[b * 3 + 1] - ay, e1z = P[b * 3 + 2] - az;
      const e2x = P[c * 3] - ax, e2y = P[c * 3 + 1] - ay, e2z = P[c * 3 + 2] - az;
      const nx = e1y * e2z - e1z * e2y, ny = e1z * e2x - e1x * e2z, nz = e1x * e2y - e1y * e2x;
      for (const k of [a, b, c]) if (A[k]) { N[k * 3] += nx; N[k * 3 + 1] += ny; N[k * 3 + 2] += nz; }
    }
    for (let k = 0; k < A.length; k++) if (A[k]) {
      const l = Math.hypot(N[k * 3], N[k * 3 + 1], N[k * 3 + 2]) || 1;
      N[k * 3] /= l; N[k * 3 + 1] /= l; N[k * 3 + 2] /= l;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
    g.setAttribute('aCol', new THREE.Float32BufferAttribute(this.C, 3));
    g.setAttribute('aM', new THREE.Float32BufferAttribute(this.M, 2));
    g.setIndex(new THREE.Uint32BufferAttribute(I, 1));
    g.computeBoundingSphere();
    return g;
  }
}

// ---------------------------------------------------------------- layout
// inland ridgelines: crest control points (west → east, passing inland), crest heights, slope widths, base albedo
const RIDGES = [
  { pts: [[-3300, 700], [-2500, 1500], [-1300, 2050], [0, 2200], [1300, 2000], [2500, 1450], [3500, 800]], h: [170, 330], wF: 750, wB: 650, ns: 420, nu: 22, seed: 3, col: [0.04, 0.07, 0.06], sharp: 0.55 },
  { pts: [[-5400, -300], [-4800, 1500], [-3100, 3200], [0, 3750], [3100, 3350], [5000, 1600], [5700, -400]], h: [340, 640], wF: 1150, wB: 1000, ns: 460, nu: 22, seed: 11, col: [0.05, 0.075, 0.07], sharp: 0.8 },
  { pts: [[-8200, -2600], [-7400, 1000], [-5100, 4500], [-1000, 5900], [3000, 5700], [6600, 3900], [8400, 600], [9000, -2600]], h: [620, 1150], wF: 1900, wB: 1700, ns: 520, nu: 20, seed: 23, col: [0.07, 0.08, 0.085], sharp: 1.0 },
  { pts: [[-12500, -4200], [-11300, 1500], [-7600, 7000], [-2000, 9100], [3600, 8900], [9200, 6600], [12300, 1500], [12800, -4200]], h: [1150, 2350], wF: 3200, wB: 2600, ns: 560, nu: 18, seed: 37, col: [0.09, 0.09, 0.10], sharp: 1.2 },
];
// headlands: spine from the landward root to the seaward tip
const HEADLANDS = [
  { name: 'west', pts: [[-3200, 250], [-2600, -650], [-2050, -1550], [-1550, -2300], [-1000, -2880]], w: [820, 270], h: [390, 150], capS: 0.86, seed: 5, ns: 190, K: 18, cliff: 42 },
  { name: 'east', pts: [[3450, 350], [3000, -600], [2450, -1500], [1850, -2280], [1180, -2860]], w: [820, 290], h: [410, 165], capS: 0.86, seed: 9, ns: 190, K: 18, cliff: 46 },
];
// islands: centre, radii, rotation (rad), height, seed, cliffs
const ISLANDS = [
  { c: [-120, -3820], r: [520, 330], rot: 0.5, h: 150, seed: 41, cliff: 0.8 },        // the bay-mouth island (bridge west end)
  { c: [-3700, -7000], r: [1500, 520], rot: -0.25, h: 240, seed: 43, cliff: 0.4 },   // long, low, far west
  { c: [1900, -8400], r: [820, 330], rot: 0.15, h: 150, seed: 47, cliff: 0.5 },       // small, behind the bridge
  { c: [4700, -6500], r: [1700, 640], rot: 0.35, h: 400, seed: 53, cliff: 0.3 },      // big and mountainous, far east
];
const BRIDGE = { a: [270, -3560], b: [1330, -2790], deck: 52, tower: 225, tw: [0.2, 0.8] };

// ---------------------------------------------------------------- terrain pieces
function ridgeBand(B, R, lights) {
  const curve = new THREE.CatmullRomCurve3(R.pts.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'centripetal');
  const L = curve.getLength(), ns = R.ns, nu = R.nu, base = B.count;
  const us = [];
  for (let j = 0; j < nu; j++) { const a = (j / (nu - 1)) * 2 - 1; us.push(Math.sign(a) * Math.pow(Math.abs(a), 1.45)); }
  const crest = [];
  const lightR = rng(R.seed * 7 + 1);
  for (let i = 0; i < ns; i++) {
    const s = i / (ns - 1), sa = s * L;
    const C = curve.getPointAt(s), tg = curve.getTangentAt(s);
    const Fx = tg.z, Fz = -tg.x;                                         // toward the city / bay
    const ends = sstep(0, 0.07, s) * sstep(1, 0.93, s);
    const pk = rfbm(sa / (R.h[1] * 5.5) + R.seed, R.seed * 1.7, 5);
    const big = fbm(sa / (R.h[1] * 14) + R.seed * 3.1, 2.3, 3);
    const H = (R.h[0] + (R.h[1] - R.h[0]) * clamp(pk * 0.75 + big * 0.55 - 0.15)) * (0.35 + 0.65 * ends);
    const wob = (fbm(sa / 2600 + R.seed, 7.7, 3) - 0.5) * 0.5 * R.wF;    // the crest meanders
    for (let j = 0; j < nu; j++) {
      const u = us[j];                                                    // -1 front foot … 0 crest … +1 back foot
      const W = u < 0 ? R.wF : R.wB;
      const off = -u * W + wob * (1 - Math.abs(u));
      const x = C.x + Fx * off, z = C.z + Fz * off;
      const au = Math.abs(u);
      const prof = Math.pow(1 - au, 1 + 0.45 * R.sharp) * (1 - 0.25 * au);
      // spurs and gullies run down the slope: noise stretched across the crest
      const g = fbm(sa / (H * 0.9 + 120) + R.seed * 2.3, u * W / (H * 2.6 + 300) + 3.1, 4);
      const spur = (g - 0.5) * 0.55 * H * Math.pow(1 - au, 0.6) * (au > 0.04 ? 1 : au / 0.04 * 0.6 + 0.4);
      const fine = (rfbm(x / 260, z / 260, 3) - 0.5) * 0.08 * H * (1 - au);
      const y = Math.max(-8, H * prof + spur + fine - 6 * au);
      const steep = sstep(0.25, 0.9, prof) * R.sharp;
      const tint = 0.8 + 0.4 * fbm(x / 900 + 3, z / 900, 3);
      const col = mul3(mix3(R.col, [0.16, 0.13, 0.13], steep * 0.4), tint);
      const cr = clamp(1 - au / 0.18) * (u <= 0 ? 1 : 0.6);
      B.vert(x, y, z, null, col, cr, clamp(steep * 0.6));
      if (lights && u < -0.5 && u > -0.98 && y < 70) {
        const vill = fbm(x / 520 + 9, z / 520 + 4, 3);
        if (vill > 0.56 && lightR() < (vill - 0.56) * 2.2) lights.push({ p: [x + (lightR() - 0.5) * 30, y + 3, z + (lightR() - 0.5) * 30], c: lightR() < 0.8 ? [3.0, 1.55, 0.6] : [2.2, 2.2, 2.0], s: 5, k: 0 });
      }
    }
    crest.push({ x: C.x + Fx * wob, z: C.z + Fz * wob, y: H });
  }
  B.grid(base, ns, nu);
  return { curve, crest };
}

// a headland: plateau on top, cliffs at its coast, a rounded tip; returns a sampler for props
function headland(B, Hd) {
  const curve = new THREE.CatmullRomCurve3(Hd.pts.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'centripetal');
  const L = curve.getLength(), ns = Hd.ns, K = Hd.K, nu = 2 * K + 1, base = B.count;
  const cols = { forest: [0.032, 0.062, 0.05], grass: [0.10, 0.13, 0.07], rock: [0.30, 0.22, 0.19], wet: [0.07, 0.06, 0.065] };
  const frame = (s) => {
    const C = curve.getPointAt(s), tg = curve.getTangentAt(s);
    return { C, Fx: tg.z, Fz: -tg.x };
  };
  const width = (s, side, sa) => {
    const cap = s > Hd.capS ? Math.sqrt(Math.max(0, 1 - ((s - Hd.capS) / (1 - Hd.capS)) ** 2)) : 1;
    const coast = 1 + 0.5 * (fbm(sa / 300 + side * 31.7, side * 5.3 + Hd.seed, 4) - 0.5) + 0.15 * (vn(sa / 90 + side * 7, Hd.seed) - 0.5);
    return mix(Hd.w[0], Hd.w[1], Math.pow(s, 0.85)) * cap * coast;
  };
  const cliffH = (sa, side) => 10 + Hd.cliff * 1.3 * Math.pow(fbm(sa / 260 + side * 5.1, Hd.seed + 7, 3), 1.6);
  const cliffW = (sa, side) => 8 + 0.3 * cliffH(sa, side);
  // the slope above the cliff band: convex, up to a hilly skyline along the spine, canopy bumps on top
  const topAt = (x, z, s, k, sa, side) => {
    const Hs = mix(Hd.h[0], Hd.h[1], Math.pow(s, 0.9)) * (0.62 + 0.75 * rfbm(sa / 1100 + Hd.seed, 1.3, 4));
    const ch = cliffH(sa, side), cw = cliffW(sa, side), W = width(s, side, sa);
    const t = clamp((1 - k) * W - cw, 0, 1e9) / Math.max(W - cw, 1);
    const prof = Math.pow(Math.sin(Math.min(1, t) * Math.PI / 2), 0.85);
    const n = (fbm(x / 380 + Hd.seed, z / 380, 5) - 0.5) * 0.5 * Hs * Math.sqrt(t);
    const canopy = (vn(x / 46, z / 46) * 0.6 + vn(x / 21 + 3, z / 21) * 0.4) * 9 * sstep(0, 0.08, t);
    return ch + Math.max(0, (Hs - ch) * prof + n) + canopy;
  };
  for (let i = 0; i < ns; i++) {
    const s = i / (ns - 1), sa = s * L;
    const { C, Fx, Fz } = frame(s);
    for (let j = 0; j < nu; j++) {
      const side = j < K ? -1 : j > K ? 1 : 0;
      const m = K - Math.abs(j - K);                       // samples from the coast: 0 at the coast … K at the spine
      const W = width(s, side || 1, sa);
      const dc = W * Math.pow(m / K, 2.1);                  // metres inland from the coast
      const off = side * (W - dc);
      const x = C.x + Fx * off, z = C.z + Fz * off;
      const k = 1 - dc / Math.max(W, 1);                    // 0 spine … 1 coast
      const cw = cliffW(sa, side || 1), ch = cliffH(sa, side || 1);
      const top = topAt(x, z, s, k, sa, side || 1);
      let y, rock;
      if (dc < 3) { y = mix(-26, 1.0, dc / 3); rock = 1; }
      else if (dc < cw) {
        const q = (dc - 3) / (cw - 3);
        y = mix(1.0, ch, Math.pow(q, 0.5));
        rock = 1;
      } else { y = top; rock = sstep(cw + 25, cw, dc) * 0.7; }
      const tint = 0.75 + 0.5 * fbm(x / 160 + 5, z / 160, 3);
      const grassy = sstep(0.55, 0.7, fbm(x / 240 + 11, z / 240, 4));
      let col = mul3(mix3(cols.forest, cols.grass, grassy), tint);
      col = mix3(col, mul3(cols.rock, 0.8 + 0.4 * fbm(x / 60, z / 60 + y / 30, 3)), rock);
      if (dc < 3) col = cols.wet;
      const cr = dc >= cw ? clamp(1 - (dc - cw) / 70) * 0.9 + 0.3 * (1 - k) : 0.15;
      B.vert(x, y, z, null, col, clamp(cr), rock);
    }
  }
  B.grid(base, ns, nu);
  // sampler for props: a point at (s, side, dc metres in from the coast) and its ground height
  const at = (s, side, dc) => {
    const sa = s * L; const { C, Fx, Fz } = frame(s);
    const W = width(s, side, sa);
    if (dc > W) dc = W;
    const off = side * (W - dc);
    const x = C.x + Fx * off, z = C.z + Fz * off;
    const k = 1 - dc / Math.max(W, 1);
    const cw = cliffW(sa, side);
    const y = dc < cw ? -999 : topAt(x, z, s, k, sa, side);
    return { x, y, z, W, cw, nx: Fx * side, nz: Fz * side };
  };
  return { at, L };
}

function island(B, Is) {
  const na = 112, nr = 20, base = B.count;
  const ca = Math.cos(Is.rot), sa = Math.sin(Is.rot);
  const cols = { forest: [0.035, 0.06, 0.05], rock: [0.28, 0.21, 0.19] };
  for (let m = 0; m < nr; m++) {
    const rr = Math.pow(m / (nr - 1), 0.55);
    for (let i = 0; i < na; i++) {
      const th = (i / na) * Math.PI * 2;
      const R = 1 + 0.35 * (fbm(Math.cos(th) * 1.6 + Is.seed, Math.sin(th) * 1.6, 4) - 0.5);
      const lx = Math.cos(th) * Is.r[0] * rr * R, lz = Math.sin(th) * Is.r[1] * rr * R;
      const x = Is.c[0] + lx * ca - lz * sa, z = Is.c[1] + lx * sa + lz * ca;
      const pk = 0.55 + 0.9 * rfbm(x / (Is.h * 4) + Is.seed, z / (Is.h * 4), 4);
      let y = Is.h * Math.pow(Math.max(0, 1 - rr * rr), 0.9) * pk;
      const edge = sstep(0.9, 1.0, rr);
      const cliffTop = Is.h * 0.25 * Is.cliff * pk;
      y = Math.max(y, cliffTop * (1 - edge)) * (1 - edge) + mix(cliffTop, -24, edge) * edge;
      if (m === nr - 1) y = -24;
      const rock = sstep(0.82, 0.97, rr) * Is.cliff + 0.2 * sstep(0.6, 0.9, pk - 0.5);
      const tint = 0.8 + 0.4 * fbm(x / 200, z / 200 + 4, 3);
      const col = mix3(mul3(cols.forest, tint), cols.rock, clamp(rock));
      B.vert(x, y, z, null, col, clamp(1.2 - rr) * 0.6, clamp(rock));
    }
  }
  const t0 = B.I.length;
  for (let m = 0; m < nr - 1; m++) for (let i = 0; i < na; i++) {
    const a = base + m * na + i, b = base + m * na + ((i + 1) % na), c = a + na, d = b + na;
    B.I.push(a, c, b, b, c, d);
  }
  const P = B.P; let up = 0;
  for (let k = t0; k < B.I.length; k += 3) {
    const a = B.I[k], b = B.I[k + 1], c = B.I[k + 2];
    const e1x = P[b * 3] - P[a * 3], e1z = P[b * 3 + 2] - P[a * 3 + 2], e2x = P[c * 3] - P[a * 3], e2z = P[c * 3 + 2] - P[a * 3 + 2];
    up += e1z * e2x - e1x * e2z;
  }
  if (up < 0) for (let k = t0; k < B.I.length; k += 3) { const t = B.I[k + 1]; B.I[k + 1] = B.I[k + 2]; B.I[k + 2] = t; }
}

// a sea stack: a noisy tapered rock pillar
function seaStack(B, x, z, r, h, seed) {
  const g = new THREE.CylinderGeometry(r * 0.7, r, h + 26, 9, 6, false);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const vx = p.getX(i), vy = p.getY(i), vz = p.getZ(i);
    const a = Math.atan2(vz, vx), k = 1 + 0.35 * (fbm(Math.cos(a) * 2 + seed, vy / (h * 0.3) + seed, 3) - 0.5);
    p.setXYZ(i, vx * k, vy, vz * k);
  }
  g.computeVertexNormals();
  const m4 = new THREE.Matrix4().makeTranslation(x, (h + 26) / 2 - 26, z);
  B.addGeo(g, m4, (v) => mul3([0.36, 0.30, 0.27], 0.8 + 0.4 * fbm(v.y / 6, seed, 2)), 0.3, 1);
}

// ---------------------------------------------------------------- black pines (kuromatsu): crooked trunk, flat layered pads
const _pad = new THREE.IcosahedronGeometry(1, 0);
function pine(B, x, y, z, h, seed, leanX, leanZ) {
  const R = rng(seed);
  const trunkCol = [0.10, 0.075, 0.06];
  let px = x, py = y - 1, pz = z;
  const segs = 3;
  for (let i = 0; i < segs; i++) {
    const len = (h * 0.62) / segs;
    const bend = (i + 1) / segs;
    const nx = px + (leanX * 0.35 * bend + (R() - 0.5) * 0.25) * len, nz = pz + (leanZ * 0.35 * bend + (R() - 0.5) * 0.25) * len, ny = py + len;
    const dx = nx - px, dy = ny - py, dz = nz - pz, l = Math.hypot(dx, dy, dz);
    const g = new THREE.CylinderGeometry(h * 0.022 * (1 - 0.25 * (i + 1)), h * 0.022 * (1 - 0.25 * i), l, 5, 1, true);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(dx / l, dy / l, dz / l));
    const m4 = new THREE.Matrix4().compose(new THREE.Vector3((px + nx) / 2, (py + ny) / 2, (pz + nz) / 2), q, new THREE.Vector3(1, 1, 1));
    B.addGeo(g, m4, trunkCol, 0, FOLIAGE + 0.5);
    px = nx; py = ny; pz = nz;
  }
  const n = 3 + Math.floor(R() * 3);
  const pa = _pad.attributes.position;
  for (let i = 0; i < n; i++) {
    const k = i / Math.max(1, n - 1);
    const cy = y + h * (0.5 + 0.48 * k) + (R() - 0.5) * h * 0.06;
    const spread = h * (0.32 - 0.14 * k);
    const ang = R() * Math.PI * 2;
    const cx = px + Math.cos(ang) * spread * 0.55 + leanX * h * 0.12 * (1 - k);
    const cz = pz + Math.sin(ang) * spread * 0.55 + leanZ * h * 0.12 * (1 - k);
    const rx = h * (0.30 - 0.12 * k) * (0.8 + 0.4 * R()), ry = h * (0.085 + 0.03 * R()), rz = rx * (0.7 + 0.4 * R());
    const base = B.count;
    const shade = 0.85 + 0.3 * R();
    for (let v = 0; v < pa.count; v++) {
      const ux = pa.getX(v), uy = pa.getY(v), uz = pa.getZ(v);
      const wob = 1 + 0.18 * (h2(ux * 3.1 + seed, uz * 2.7 + i) - 0.5);
      const X = cx + ux * rx * wob, Y = cy + uy * ry * (uy < 0 ? 0.55 : 1), Z = cz + uz * rz * wob;
      const nn = new THREE.Vector3(ux / rx, (uy / ry) * 1.6, uz / rz).normalize();
      B.vert(X, Y, Z, [nn.x, nn.y, nn.z], mul3([0.035, 0.07, 0.05], shade * (0.85 + 0.3 * Math.max(uy, 0))), 0.5 + 0.5 * Math.max(uy, 0), FOLIAGE);
    }
    for (let v = 0; v < pa.count; v++) B.I.push(base + v);
  }
}

// ---------------------------------------------------------------- the suspension bridge
function bridge(B, lights) {
  const A = new THREE.Vector3(BRIDGE.a[0], 0, BRIDGE.a[1]), Bp = new THREE.Vector3(BRIDGE.b[0], 0, BRIDGE.b[1]);
  const dir = Bp.clone().sub(A); const len = dir.length(); dir.normalize();
  const side = new THREE.Vector3(-dir.z, 0, dir.x);
  const yaw = Math.atan2(dir.x, dir.z);
  const P = (s, off, y) => A.clone().addScaledVector(dir, s).addScaledVector(side, off).setY(y);
  const steel = [0.36, 0.38, 0.42], conc = [0.30, 0.29, 0.29], dark = [0.08, 0.08, 0.10];
  const qYaw = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
  const box = (c, sx, sy, sz, col) => B.addGeo(new THREE.BoxGeometry(sx, sy, sz), new THREE.Matrix4().compose(c, qYaw, new THREE.Vector3(1, 1, 1)), col, 0, BUILT);
  const D = BRIDGE.deck, TH = BRIDGE.tower, half = 16;
  const ext = 160;
  box(P(len / 2, 0, D), 34, 9, len + ext * 2, dark);
  box(P(len / 2, 0, D + 5), 36, 1.6, len + ext * 2, steel);
  for (const s of [-ext * 0.5, len + ext * 0.5]) for (const o of [-10, 10]) box(P(s, o, D / 2 - 10), 6, D + 20, 6, conc);
  const towers = BRIDGE.tw.map((f) => f * len);
  for (const s of towers) {
    box(P(s, 0, 2), 70, 18, 46, conc);
    for (const o of [-half, half]) {
      const g = new THREE.BoxGeometry(1, 1, 1);
      const pa = g.attributes.position;
      for (let i = 0; i < pa.count; i++) { const yy = pa.getY(i) + 0.5; const k = mix(1, 0.6, yy); pa.setXYZ(i, pa.getX(i) * 11 * k, yy * TH, pa.getZ(i) * 13 * k); }
      g.computeVertexNormals();
      B.addGeo(g, new THREE.Matrix4().compose(P(s, o, 0), qYaw, new THREE.Vector3(1, 1, 1)), steel, 0, BUILT);
    }
    for (const y of [D - 8, TH * 0.62, TH - 6]) box(P(s, 0, y), half * 2, 8, 7, steel);
    lights.push({ p: P(s, -half, TH + 3).toArray(), c: [9, 0.4, 0.15], s: 7, k: 1 });
    lights.push({ p: P(s, half, TH + 3).toArray(), c: [9, 0.4, 0.15], s: 7, k: 1 });
  }
  const cableY = (s) => {
    const [s1, s2] = towers;
    if (s < s1) { const q = s / s1; return mix(D + 6, TH - 2, q) - 18 * 4 * q * (1 - q); }
    if (s > s2) { const q = (s - s2) / (len - s2); return mix(TH - 2, D + 6, q) - 18 * 4 * q * (1 - q); }
    const q = (s - s1) / (s2 - s1); return TH - 2 - (TH - 2 - (D + 9)) * 4 * q * (1 - q);
  };
  for (const o of [-half, half]) {
    const pts = []; for (let i = 0; i <= 160; i++) { const s = (i / 160) * len; pts.push(P(s, o, cableY(s))); }
    const curve = new THREE.CatmullRomCurve3(pts);
    B.addGeo(new THREE.TubeGeometry(curve, 240, 2.2, 5, false), new THREE.Matrix4(), steel, 0, BUILT);
    for (let s = 12; s < len - 6; s += 22) {
      if (towers.some((t) => Math.abs(t - s) < 10)) continue;
      const top = cableY(s), bot = D + 5;
      if (top - bot < 3) continue;
      box(P(s, o, (top + bot) / 2), 0.9, top - bot, 0.9, steel);
    }
    for (let i = 0; i <= 64; i++) { const s = (i / 64) * len; lights.push({ p: P(s, o, cableY(s) + 2.5).toArray(), c: [2.6, 2.4, 2.1], s: 3.5, k: 0 }); }
  }
  for (let s = -ext; s <= len + ext; s += 36) for (const o of [-17, 17]) lights.push({ p: P(s, o, D + 9).toArray(), c: [3.2, 1.7, 0.7], s: 4, k: 0 });
}

// ---------------------------------------------------------------- wind turbines (static towers here; rotors are instanced)
const WIND_YAW = Math.atan2(-0.3, -1);                                  // rotors face the sea breeze (from the north-north-west)
function turbineTower(B, x, y, z, th) {
  const g = new THREE.CylinderGeometry(1.6, 2.6, th, 10, 1, false);
  B.addGeo(g, new THREE.Matrix4().makeTranslation(x, y + th / 2 - 2, z), [0.70, 0.71, 0.72], 0, BUILT);
  const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), WIND_YAW);
  const fw = new THREE.Vector3(Math.sin(WIND_YAW), 0, Math.cos(WIND_YAW));
  const nac = new THREE.Vector3(x, y + th, z).addScaledVector(fw, -1.5);
  B.addGeo(new THREE.BoxGeometry(4.2, 4.4, 13), new THREE.Matrix4().compose(nac, q, new THREE.Vector3(1, 1, 1)), [0.72, 0.73, 0.74], 0, BUILT);
  return new THREE.Vector3(x, y + th, z).addScaledVector(fw, 6.5);
}
function rotorGeometry() {
  const parts = [];
  const blade = new THREE.BoxGeometry(1, 1, 1);
  const pa = blade.attributes.position;
  for (let i = 0; i < pa.count; i++) {
    const yy = pa.getY(i) + 0.5;
    const w = mix(3.6, 0.9, Math.pow(yy, 0.8));
    pa.setXYZ(i, pa.getX(i) * w, 2 + yy * 46, pa.getZ(i) * 0.9);
  }
  blade.computeVertexNormals();
  for (let k = 0; k < 3; k++) { const g = blade.clone(); g.rotateZ((k * Math.PI * 2) / 3); parts.push(g); }
  const hub = new THREE.IcosahedronGeometry(2.4, 1); hub.scale(1, 1, 1.4);
  parts.push(hub);
  const B = new Builder();
  for (const g of parts) B.addGeo(g, new THREE.Matrix4(), [0.74, 0.75, 0.76], 0, BUILT);
  return B.build();
}

// ---------------------------------------------------------------- shaders
const VERT = /* glsl */`
attribute vec3 aCol;
attribute vec2 aM;
varying vec3 vW;
varying vec3 vN;
varying vec3 vC;
varying vec2 vM;
void main() {
  vec4 lp = vec4(position, 1.0);
  vec3 n = normal;
#ifdef USE_INSTANCING
  lp = instanceMatrix * lp;
  n = mat3(instanceMatrix) * n;
#endif
  vec4 w = modelMatrix * lp;
  vW = w.xyz;
  vN = normalize(mat3(modelMatrix) * n);
  vC = aCol;
  vM = aM;
  gl_Position = projectionMatrix * viewMatrix * w;
}
`;

// sky.js's horizon gradient + sun glow (kept in step with it) so the haze melts into exactly the sky behind
const SKYFN = /* glsl */`
uniform vec3 uSun;
uniform vec3 uSunCol;
uniform vec3 uSky;
uniform vec3 uGround;
uniform vec3 uFog;
uniform float uHemi;
uniform float uHazeK;
uniform float uHazeH;
uniform float uTime;
uniform float uFlash;
uniform vec3 uFlashCol;
uniform float uGold;
vec3 skyGradF(vec3 rd) {
  float y = rd.y, e = max(y, 0.);
  vec2 hz = normalize(rd.xz + vec2(1e-6, 0.)), hs = normalize(uSun.xz);
  float ca = 0.5 + 0.5 * dot(hz, hs);
  float w0 = pow(ca, 3.5), w1 = pow(ca, 1.8);
  vec3 H  = mix(vec3(0.78, 0.42, 0.42), vec3(2.10, 0.92, 0.28), w0);
  vec3 H2 = mix(vec3(0.62, 0.30, 0.42), vec3(1.25, 0.42, 0.16), w0);
  vec3 M  = mix(vec3(0.34, 0.20, 0.44), vec3(0.85, 0.34, 0.27), w1);
  vec3 c = mix(H, H2, smoothstep(0.0, 0.05, e));
  c = mix(c, M, smoothstep(0.03, 0.22, e));
  return c;
}
vec3 sunGlowF(vec3 rd) {
  float ang = acos(clamp(dot(rd, uSun), -1., 1.));
  float hor = 1. - smoothstep(0.0, 0.5, rd.y);
  return vec3(1.0, 0.40, 0.12) * exp(-ang * 8.) * (0.5 + 0.5 * hor) + vec3(0.28, 0.09, 0.05) * exp(-ang * 2.4) * hor;
}
// haze colour toward rd at distance d: the scene fog colour up close, the sky's own horizon far away
vec3 hazeCol(vec3 rd, float d) {
  vec3 h = normalize(vec3(rd.x, max(rd.y, 0.0) * 0.7 + 0.006, rd.z));
  vec3 sky = skyGradF(h) + sunGlowF(h) * 0.7;
  return mix(uFog * 0.72, sky * 0.92, smoothstep(1500.0, 10000.0, d) * 0.8 + 0.1);
}
// height-weighted optical depth (exponential haze of scale height uHazeH) + a thin uniform floor
float hazeAmt(vec3 P, out float dist) {
  vec3 toP = P - cameraPosition; dist = length(toP);
  float yc = max(cameraPosition.y, 0.0), yp = max(P.y, 0.0), dy = yp - yc;
  float f = abs(dy) < 1.0 ? exp(-yc / uHazeH) : uHazeH * (exp(-yc / uHazeH) - exp(-yp / uHazeH)) / dy;
  // + extra haze beyond ~3 km so each far layer steps paler (anime background layering)
  float tau = uHazeK * dist * (0.7 * f + 0.3) + 0.00012 * max(dist - 3000.0, 0.0) * (0.5 * f + 0.5);
  return 1.0 - exp(-tau);
}
`;

const FRAG = /* glsl */`
${SKYFN}
varying vec3 vW;
varying vec3 vN;
varying vec3 vC;
varying vec2 vM;
float hh(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float vnz(vec2 p) { vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3. - 2. * f);
  return mix(mix(hh(i), hh(i + vec2(1., 0.)), u.x), mix(hh(i + vec2(0., 1.)), hh(i + vec2(1., 1.)), u.x), u.y); }
float fbz(vec2 p) { float s = 0., a = .5; for (int i = 0; i < 4; i++) { s += a * vnz(p); p = p * 2.03 + 7.1; a *= .5; } return s / .9375; }
void main() {
  vec3 N = normalize(vN);
  float dist;
  float haze = hazeAmt(vW, dist);
  vec3 V = (cameraPosition - vW) / dist, rd = -V;
  if (dot(N, V) < -0.2 && vM.y > 1.5) N = -N;
  float kind = vM.y, crest = vM.x;
  vec3 alb = vC;
  float fp = dist * 0.0012;
  if (kind <= 1.01) {
    float n1 = fbz(vW.xz / 140.0), n2 = fbz(vW.xz / 37.0 + 3.0);
    alb *= 0.78 + 0.44 * mix(n1, n2, 0.4 * (1.0 - smoothstep(10.0, 40.0, fp)));
    float steep = smoothstep(0.42, 0.78, 1.0 - N.y);
    float rk = max(kind, steep * 0.85);
    float strata = fbz(vec2(vW.y * 0.22 + fbz(vW.xz / 90.0) * 2.0, (vW.x + vW.z) * 0.01));
    vec3 rock = vec3(0.30, 0.21, 0.18) * (0.62 + 0.7 * mix(0.5, strata, 1.0 - smoothstep(4.0, 16.0, fp)));
    rock = mix(rock, vec3(0.13, 0.11, 0.11), smoothstep(6.0, 0.0, vW.y) * 0.8);
    alb = mix(alb, rock, rk);
    // tree crowns: dabs of light and dark at ~15 m, fading out once they're smaller than a few pixels
    float crowns = fbz(vW.xz / 15.0 + vec2(vW.y * 0.04, 0.0));
    float cm = (1.0 - rk) * (1.0 - smoothstep(5.0, 18.0, fp));
    alb *= mix(1.0, 0.5 + 1.0 * crowns, cm);
  }
  float ndl = dot(N, uSun);
  float sunK = mix(clamp((ndl + 0.22) / 1.22, 0., 1.), smoothstep(-0.02, 0.22, ndl), 0.55);
  if (kind > 1.5 && kind < 2.9) sunK = max(sunK, 0.25 * smoothstep(-0.6, 0.2, ndl));
  vec3 amb = mix(uGround, uSky, 0.5 + 0.5 * N.y) * uHemi;
  // the low sun's hue dominates what it touches (desaturate the albedo under it), the sky fill keeps the cool shadows
  vec3 albS = mix(alb, vec3(dot(alb, vec3(0.3, 0.5, 0.2))), 0.55);
  vec3 col = albS * uSunCol * sunK + alb * amb;
  vec2 sh = normalize(uSun.xz);
  float faceSun = smoothstep(-0.3, 0.6, dot(normalize(N.xz + vec2(1e-5)), sh)) * (0.5 + 0.5 * N.y);
  col += alb * uSunCol * crest * faceSun * 0.9;
  // rim: only on skyline crests and foliage edges, strongest when looking into the sun (light through the trees)
  float fres = pow(1.0 - clamp(dot(N, V), 0.0, 1.0), 3.0);
  float back = pow(max(dot(rd, uSun), 0.0), 14.0);
  float rimMask = kind > 1.5 && kind < 2.9 ? 0.6 + 0.4 * crest : crest * crest;
  col += uSunCol * fres * rimMask * (0.06 * max(ndl + 0.2, 0.0) + 0.75 * back) * (kind > 2.9 ? 0.4 : 1.0);
  col += alb * vec3(1.0, 0.62, 0.22) * uGold * 0.35 * smoothstep(-0.2, 0.6, dot(N, normalize(vec3(0.0, 300.0, 30.0) - vW)));
  col += alb * uFlashCol * uFlash * 0.5;
  col = mix(col, hazeCol(rd, dist), haze);
  gl_FragColor = vec4(max(col, 0.0), 1.0);
}
`;

// lights: round points, sized in metres but never below ~1.6 px, dimmed by the haze in front of them
const LVERT = /* glsl */`
${SKYFN}
attribute vec3 aCol;
attribute vec3 aL;
uniform float uViewH;
varying vec3 vC;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vec4 mv = viewMatrix * w;
  float d = max(-mv.z, 1.0);
  float px = aL.x / d * projectionMatrix[1][1] * uViewH * 0.5;
  gl_PointSize = clamp(px, 1.6, 9.0);
  float e = min(1.0, px / 1.6);
  float blink = 1.0;
  if (aL.y > 0.5 && aL.y < 1.5) blink = 0.15 + 0.85 * step(0.5, fract(uTime * 0.75));
  else blink = 0.85 + 0.15 * sin(uTime * (2.0 + aL.z * 3.0) + aL.z * 40.0);
  float dist;
  float hz = hazeAmt(w.xyz, dist);
  vC = aCol * e * blink * (1.0 - hz * 0.85);
  gl_Position = projectionMatrix * mv;
}
`;
const LFRAG = /* glsl */`
varying vec3 vC;
void main() {
  vec2 q = gl_PointCoord * 2.0 - 1.0;
  float r2 = dot(q, q);
  if (r2 > 1.0) discard;
  float a = exp(-r2 * 3.2);
  gl_FragColor = vec4(vC * a, 1.0);
}
`;

export default class Far {
  constructor(ctx) {
    this.ctx = ctx;
    const t0 = performance.now();
    const L0 = ctx.ST.light(0);
    this.uniforms = {
      uSun: { value: L0.sunDir.clone().normalize() }, uSunCol: { value: L0.sunColor.clone().multiplyScalar(L0.sunIntensity) },
      uSky: { value: L0.skyColor.clone() }, uGround: { value: L0.groundColor.clone() }, uFog: { value: L0.fogColor.clone() },
      uHemi: { value: L0.hemiIntensity }, uHazeK: { value: 0.00016 }, uHazeH: { value: 520 },
      uTime: { value: 0 }, uFlash: { value: 0 }, uFlashCol: { value: new THREE.Color(1, 1, 1) }, uGold: { value: 0 },
      uViewH: { value: ctx.H },
    };
    this.material = new THREE.ShaderMaterial({ name: 'far.land', uniforms: this.uniforms, vertexShader: VERT, fragmentShader: FRAG, fog: false, toneMapped: false });

    const B = new Builder();
    const lights = [];
    this.root = new THREE.Group(); this.root.name = 'far';

    const ridges = RIDGES.map((R, i) => ridgeBand(B, R, i < 2 ? lights : null));
    const hls = HEADLANDS.map((Hd) => headland(B, Hd));
    const R = rng(77);
    let pines = 0;
    hls.forEach((hl, hi) => {
      const clusters = 150;
      for (let c = 0; c < clusters; c++) {
        const s0 = 0.22 + 0.78 * Math.pow(R(), 0.75);
        const side = R() < 0.5 ? -1 : 1;
        const edge = R() < 0.35;
        const p0 = hl.at(s0, side, 0);
        const dc0 = edge ? p0.cw + 3 + R() * 18 : p0.W * (0.6 + 0.4 * Math.pow(R(), 0.6));
        const n = 3 + Math.floor(R() * 5);
        for (let i = 0; i < n; i++) {
          const p = hl.at(clamp(s0 + (R() - 0.5) * 0.012), side, Math.max(p0.cw + 2, dc0 + (R() - 0.5) * 40));
          if (p.y < 0) continue;
          const h = 15 + R() * 13;
          pine(B, p.x, p.y - 3, p.z, h, 1000 + hi * 1000 + c * 10 + i, -p.nx * 0.8 + (R() - 0.5) * 0.4, -p.nz * 0.8 + (R() - 0.5) * 0.4);
          pines++;
        }
      }
      const tip = hl.at(0.995, 1, 0);
      for (let k = 0; k < 5; k++) {
        const a = R() * Math.PI * 2, d = 60 + R() * 160;
        const sx = tip.x + Math.cos(a) * d, sz = tip.z + Math.sin(a) * d;
        const hh = 12 + R() * (k < 2 ? 50 : 18);
        seaStack(B, sx, sz, 8 + R() * 14, hh, 300 + hi * 10 + k);
        if (hh > 35) pine(B, sx, hh - 2, sz, 11 + R() * 5, 500 + hi * 10 + k, 0.4, 0.6);
      }
    });
    ISLANDS.forEach((Is) => island(B, Is));
    bridge(B, lights);

    const hubs = [];
    const placeHL = (hi, list) => { for (const s of list) { const p = hls[hi].at(s, 1, 99999); if (p.y > 0) hubs.push(turbineTower(B, p.x, p.y - 3, p.z, 78)); } };
    placeHL(0, [0.34, 0.41, 0.48, 0.55, 0.62]);
    placeHL(1, [0.30, 0.37, 0.44, 0.51]);
    const crest1 = ridges[0].crest;
    for (const f of [0.18, 0.23, 0.28, 0.72, 0.77, 0.82]) { const c = crest1[Math.round(f * (crest1.length - 1))]; hubs.push(turbineTower(B, c.x, c.y - 4, c.z, 80)); }
    for (const h of hubs) lights.push({ p: [h.x, h.y + 3.5, h.z], c: [7, 0.35, 0.12], s: 5, k: 1 });

    const geo = B.build();
    this.land = new THREE.Mesh(geo, this.material);
    this.land.frustumCulled = false;
    this.land.name = 'far.land';
    this.root.add(this.land);

    this.hubs = hubs;
    this.rotors = new THREE.InstancedMesh(rotorGeometry(), this.material, hubs.length);
    this.rotors.frustumCulled = false;
    this.rotors.name = 'far.rotors';
    this.root.add(this.rotors);
    this._m = new THREE.Matrix4(); this._q = new THREE.Quaternion(); this._qy = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), WIND_YAW);
    this._qz = new THREE.Quaternion(); this._s = new THREE.Vector3(1, 1, 1); this._z = new THREE.Vector3(0, 0, 1);

    const lp = [], lc = [], ll = [];
    lights.forEach((l, i) => { lp.push(...l.p); lc.push(...l.c); ll.push(l.s, l.k, h2(i, 3.7)); });
    const lg = new THREE.BufferGeometry();
    lg.setAttribute('position', new THREE.Float32BufferAttribute(lp, 3));
    lg.setAttribute('aCol', new THREE.Float32BufferAttribute(lc, 3));
    lg.setAttribute('aL', new THREE.Float32BufferAttribute(ll, 3));
    this.lightMat = new THREE.ShaderMaterial({ name: 'far.lights', uniforms: this.uniforms, vertexShader: LVERT, fragmentShader: LFRAG, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, toneMapped: false });
    this.lights = new THREE.Points(lg, this.lightMat);
    this.lights.frustumCulled = false;
    this.lights.renderOrder = 5;
    this.root.add(this.lights);

    ctx.scene.add(this.root);
    this.stats = { verts: geo.attributes.position.count, tris: geo.index.count / 3, pines, lights: lights.length, turbines: hubs.length, buildMs: Math.round(performance.now() - t0) };
    console.log(`[film] far ${JSON.stringify(this.stats)}`);
  }

  update(t, S) {
    const u = this.uniforms, L = S.light;
    u.uSun.value.copy(L.sunDir).normalize();
    u.uSunCol.value.copy(L.sunColor).multiplyScalar(L.sunIntensity);
    u.uSky.value.copy(L.skyColor); u.uGround.value.copy(L.groundColor); u.uFog.value.copy(L.fogColor);
    u.uHemi.value = L.hemiIntensity;
    u.uTime.value = t;
    u.uGold.value = (S.gold ?? 0) * 0.6 + (S.power ?? 0) * 0.25;
    u.uFlash.value = (S.flash ?? 0) * 0.6;
    const fc = S.flashColor ?? [1, 1, 1]; u.uFlashCol.value.setRGB(fc[0], fc[1], fc[2]);
    for (let i = 0; i < this.hubs.length; i++) {
      const ang = t * (1.35 + 0.18 * h2(i, 1.3)) + h2(i, 9.1) * 6.283;
      this._qz.setFromAxisAngle(this._z, ang);
      this._q.copy(this._qy).multiply(this._qz);
      this._m.compose(this.hubs[i], this._q, this._s);
      this.rotors.setMatrixAt(i, this._m);
    }
    this.rotors.instanceMatrix.needsUpdate = true;
  }
}