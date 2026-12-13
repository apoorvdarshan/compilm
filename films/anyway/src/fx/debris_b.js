// fx/debris_b.js — "…anyway", debris take B: comedic set dressing that floats during the power-up and drops back.
//
// Every pose is a pure function of film time t (closed-form lift / bob / spin / drop / bounce, seeded hashes only).
//  • gold fissures: one decal over the plaza. The crack network (branching walks from the ape's feet + ring arcs) is
//    rasterised once into a texture: distance to the nearest crack, path length from the feet, crack width. The shader
//    opens the cracks outward with the power (a hot white-gold core, dark walls, chipped rims, scorch, light spill),
//    and wisps of smoke rise from them (instanced billboards). The pit the little house was torn out of shows too.
//  • set pieces: rest -> rattle -> lift (staggered) -> slow spin + bob -> drop with a small bounce:
//      a kei car whose alarm went off at the meteor impact and never stops (hazards + headlights) — lands on its roof
//      stopped cars on the coastal road (taxi, sedan, van, kei truck) · a vending machine spilling cans in zero-g
//      a phone booth whose handset floats on its coiled cord · a delivery scooter: the box pops open, sushi orbits it
//      a koi pond: the water lifts as a wobbling blob with the koi still swimming inside, drops back with a splash
//        (one koi lands on the pavement and flops) · a bench with a pigeon that never gets up
//      the little house with its garden plot (soil, roots, pine, laundry, lantern) floats, flips and lands UPSIDE DOWN
//      at LAYOUT.house at T.landed, rocking on its ridge
//  • broken paving slabs and rocks: pushed out of the cracks as they open, lifted, dropped.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { makeCar } from '../props/vehicles.js';
import { makeTree, makeBush } from '../env/foliage.js';
import { toonMaterial, outline } from '../chars/toon.js';
import { meshSDF, ellipsoid, sphere, roundCone, roundBox, union, smin } from '../lib/sdf.js';
import { T, LAYOUT, clamp, smooth, lerp, keys } from '../story.js';

const TAU = Math.PI * 2;
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const gY = (x, z) => (z > 40 ? 0.035 : z > 30 ? 0.005 : 0.0);
const sm01 = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
function mulberry(a) { return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const h3 = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };
function vn3(x, y, z) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  let u = x - xi, v = y - yi, w = z - zi; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); w = w * w * (3 - 2 * w);
  const L = (a, b, k) => a + (b - a) * k;
  return L(L(L(h3(xi, yi, zi), h3(xi + 1, yi, zi), u), L(h3(xi, yi + 1, zi), h3(xi + 1, yi + 1, zi), u), v),
    L(L(h3(xi, yi, zi + 1), h3(xi + 1, yi, zi + 1), u), L(h3(xi, yi + 1, zi + 1), h3(xi + 1, yi + 1, zi + 1), u), v), w);
}

// ---------------------------------------------------------------------------------------------------------------- materials
const NOISE = /* glsl */`
float dbH(vec3 p) { p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float dbN(vec3 p) { vec3 i = floor(p); vec3 f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(dbH(i), dbH(i + vec3(1.0, 0.0, 0.0)), f.x), mix(dbH(i + vec3(0.0, 1.0, 0.0)), dbH(i + vec3(1.0, 1.0, 0.0)), f.x), f.y),
             mix(mix(dbH(i + vec3(0.0, 0.0, 1.0)), dbH(i + vec3(1.0, 0.0, 1.0)), f.x), mix(dbH(i + vec3(0.0, 1.0, 1.0)), dbH(i + vec3(1.0, 1.0, 1.0)), f.x), f.y), f.z); }
float dbN2(vec2 p) { return dbN(vec3(p, 0.37)); }
`;
// one shared PBR material for every built prop: per-vertex albedo, roughness/metalness and HDR emission, plus grime
function propMaterial() {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0, envMapIntensity: 1.0 });
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec2 vrm;\nattribute vec3 vemis;\nvarying vec2 vRM;\nvarying vec3 vEm;\nvarying vec3 vOP;\n')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvRM = vrm; vEm = vemis; vOP = position;\n');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vRM;\nvarying vec3 vEm;\nvarying vec3 vOP;\n' + NOISE)
      .replace('#include <color_fragment>', '#include <color_fragment>\nfloat dbG = dbN(vOP * 2.7) * 0.55 + dbN(vOP * 11.0) * 0.3 + dbN(vOP * 37.0) * 0.15;\ndiffuseColor.rgb *= 0.86 + 0.26 * dbG;\n')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(vRM.x + (dbG - 0.5) * 0.2, 0.04, 1.0);\n')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vRM.y;\n')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance = vEm;\n');
  };
  m.customProgramCacheKey = () => 'debris_b_prop_v1';
  return m;
}
// water: dark tinted body, full-strength sky reflection + sun glint, fresnel opacity (premultiplied, no transmission pass)
function waterMaterial(o = {}) {
  const m = new THREE.MeshStandardMaterial({ color: o.color ?? 0x0b2a2c, roughness: o.rough ?? 0.05, metalness: 0, transparent: true, premultipliedAlpha: true, depthWrite: false, envMapIntensity: o.env ?? 1.6, side: o.side ?? THREE.FrontSide });
  const U = { uT: { value: 0 }, uWob: { value: o.wob ?? 0 }, uA: { value: o.alpha ?? 0.4 } };
  m.userData.U = U;
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uT;\nuniform float uWob;\n')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        float wb = sin(position.x * 2.3 + uT * 3.1) * sin(position.y * 2.9 + uT * 2.3) + 0.6 * sin(position.z * 3.7 - uT * 4.1 + position.x * 1.3) + 0.35 * sin((position.x + position.y) * 6.0 + uT * 6.5);
        transformed += normal * wb * uWob;\n`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uA;\nuniform float uT;\n')
      .replace('#include <premultiplied_alpha_fragment>', `
        { vec3 vd = normalize(vViewPosition); float fr = pow(1.0 - clamp(abs(dot(normal, vd)), 0.0, 1.0), 2.5);
          gl_FragColor.a = mix(uA, 0.94, fr); gl_FragColor.rgb += vec3(0.05, 0.12, 0.12) * fr; }\n`);
  };
  m.customProgramCacheKey = () => 'debris_b_water_v1';
  return m;
}

// ---------------------------------------------------------------------------------------------------------------- geometry kit
const _M = new THREE.Matrix4(), _Q = new THREE.Quaternion(), _E = new THREE.Euler(), _V = new THREE.Vector3(), _S = new THREE.Vector3(), _C = new THREE.Color();
/** a part: geometry -> non-indexed, transformed, tagged with albedo / roughness / metalness / emission (cf(x,y,z,nx,ny,nz) per vertex) */
function P(geo, col, o = {}) {
  let g = geo.index ? geo.toNonIndexed() : geo.clone();
  for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
  if (!g.attributes.normal) g.computeVertexNormals();
  if (o.pre) g.applyMatrix4(o.pre);
  _E.set(o.rx ?? 0, o.ry ?? 0, o.rz ?? 0, o.ord ?? 'XYZ'); _Q.setFromEuler(_E);
  _M.compose(_V.set(o.x ?? 0, o.y ?? 0, o.z ?? 0), _Q, _S.set(o.sx ?? 1, o.sy ?? 1, o.sz ?? 1));
  g.applyMatrix4(_M);
  if (o.post) g.applyMatrix4(o.post);
  const n = g.attributes.position.count, pos = g.attributes.position, nor = g.attributes.normal;
  const C = new Float32Array(n * 3), R = new Float32Array(n * 2), E = new Float32Array(n * 3);
  const base = new THREE.Color(col);
  const em = o.e != null ? new THREE.Color(o.e).multiplyScalar(o.ei ?? 1) : null;
  for (let i = 0; i < n; i++) {
    let c = base;
    if (o.cf) c = _C.set(o.cf(pos.getX(i), pos.getY(i), pos.getZ(i), nor.getX(i), nor.getY(i), nor.getZ(i)));
    C[i * 3] = c.r; C[i * 3 + 1] = c.g; C[i * 3 + 2] = c.b;
    R[i * 2] = o.r ?? 0.6; R[i * 2 + 1] = o.m ?? 0;
    if (em) { E[i * 3] = em.r; E[i * 3 + 1] = em.g; E[i * 3 + 2] = em.b; }
  }
  g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.setAttribute('vrm', new THREE.BufferAttribute(R, 2)); g.setAttribute('vemis', new THREE.BufferAttribute(E, 3));
  return g;
}
function flipG(g) {   // reverse winding + normals (inner walls)
  const a = g.attributes;
  for (const k of Object.keys(a)) { const at = a[k], s = at.itemSize; for (let i = 0; i < at.count; i += 3) for (let c = 0; c < s; c++) { const x = at.array[(i + 1) * s + c]; at.array[(i + 1) * s + c] = at.array[(i + 2) * s + c]; at.array[(i + 2) * s + c] = x; } }
  const nn = a.normal.array; for (let i = 0; i < nn.length; i++) nn[i] = -nn[i];
  return g;
}
const rb = (w, h, d, r = 0.03, s = 1) => new RoundedBoxGeometry(w, h, d, s, Math.min(r, Math.min(w, h, d) * 0.45));
const bx = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const cyl = (rt, rbt, h, s = 16, open = false) => new THREE.CylinderGeometry(rt, rbt, h, s, 1, open);
const sph = (r, ws = 16, hs = 12) => new THREE.SphereGeometry(r, ws, hs);
const merge = (list) => { const g = mergeGeometries(list, false); g.computeBoundingBox(); g.computeBoundingSphere(); return g; };
const ROTZ90 = new THREE.Matrix4().makeRotationZ(Math.PI / 2), ROTX90 = new THREE.Matrix4().makeRotationX(Math.PI / 2);
function rock(r, seed, rough = 0.28, det = 2) {     // a lumpy stone (icosahedron + value noise)
  let g = new THREE.IcosahedronGeometry(r, det); g.deleteAttribute('normal'); g.deleteAttribute('uv'); g = mergeVertices(g); const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { _V.fromBufferAttribute(p, i); const n = vn3(_V.x * 2.2 / r + seed, _V.y * 2.2 / r, _V.z * 2.2 / r) * 0.7 + vn3(_V.x * 5 / r, _V.y * 5 / r + seed, _V.z * 5 / r) * 0.3; _V.multiplyScalar(1 + (n - 0.5) * rough * 2); p.setXYZ(i, _V.x, _V.y, _V.z); }
  g.computeVertexNormals(); return g;
}
const PAL_CAN = [0xe0383a, 0x2a74d0, 0xf0c02e, 0x34a058, 0xf2f2ee, 0x8f55cf, 0xee7426, 0x1d2c66, 0xbfe3ef, 0xd94f8a];

// ---------------------------------------------------------------------------------------------------------------- crack field
const CR = { x0: -95, x1: 95, z0: 0, z1: 135, nx: 2048, nz: 1456, R: 3.0, S: 120 };
const HOUSE0 = { x: -57, z: 63, yaw: 0.22 };               // where the little house stood before it was torn out
const REACH = [[T.roar, 0], [5.0, 9], [5.6, 20], [7.2, 44], [8.4, 64], [9.6, 84], [11.2, 120]];

export default class DebrisB {
  constructor(ctx) {
    this.ctx = ctx;
    this.root = new THREE.Group(); this.root.name = 'debris_b';
    ctx.scene.add(this.root);
    this.mat = propMaterial();
    this.F = [];
    this.tmp = { P: V3(), Q: new THREE.Quaternion(), P0: V3(), Q0: new THREE.Quaternion(), qA: new THREE.Quaternion(), qB: new THREE.Quaternion(), e: new THREE.Euler(), m: new THREE.Matrix4(), s: V3(1, 1, 1), v: V3(), w: V3() };
    const rng = mulberry(20261213);
    this.buildCracks(rng);
    this.buildCars();
    this.buildVending(rng);
    this.buildBooth();
    this.buildScooter(rng);
    this.buildPond(rng);
    this.buildBench();
    this.buildHouse(rng);
    this.buildRocks(rng);
    this.buildSmoke(rng);
  }

  mesh(geo, mat = this.mat, cast = true) { const m = new THREE.Mesh(geo, mat); m.castShadow = cast; m.receiveShadow = true; return m; }

  // ---------------------------------------------------------------------------------------------------------- floaters
  addF(body, o) {
    const pivot = new THREE.Group(); pivot.add(body); this.root.add(pivot);
    const pv = V3(...(o.pv ?? [0, 0, 0]));
    body.position.sub(pv);
    const q0 = new THREE.Quaternion().setFromEuler(new THREE.Euler(o.rx ?? 0, o.yaw ?? 0, o.rz ?? 0, 'YXZ'));
    const c0 = V3(o.pos[0], gY(o.pos[0], o.pos[2]) + (o.y0 ?? 0), o.pos[2]).add(pv.clone().applyQuaternion(q0));
    const L = o.land;
    const lq = new THREE.Quaternion().setFromEuler(new THREE.Euler(L.rx ?? 0, L.yaw ?? 0, L.rz ?? 0, 'YXZ'));
    let minY = Infinity;
    for (const cp of o.cps) { const v = cp.clone().sub(pv).applyQuaternion(lq); minY = Math.min(minY, v.y); }
    const lc = V3(L.x, gY(L.x, L.z) - minY + (L.dy ?? 0), L.z);
    const F = {
      pivot, body, pv, c0, q0, lq, lc, lt: o.lt, ld: o.ld ?? 3.5, rt: o.rt ?? o.lt - 0.9, hop: o.hop ?? 0.04, H: o.H, dx: o.drift?.[0] ?? 0, dz: o.drift?.[1] ?? 0,
      bobA: o.bobA ?? 0.5, bobW: o.bobW ?? 1.1, ph: o.ph ?? 0, spin: o.spin ?? 0.3, spinFn: o.spinFn ?? null, axis: V3(...(o.axis ?? [0.3, 1, 0.2])).normalize(), wob: o.wob ?? 0.08,
      ft: o.ft, fd: o.fd ?? 0.9, e: o.e ?? 0.22, bmax: o.bmax ?? 0.5, lw: o.lw ?? 0.05, wax: V3(...(o.wax ?? [1, 0, 0.3])).normalize(),
    };
    this.F.push(F);
    return F;
  }
  boxCps(x0, y0, z0, x1, y1, z1) { const c = []; for (const x of [x0, x1]) for (const y of [y0, y1]) for (const z of [z0, z1]) c.push(V3(x, y, z)); return c; }
  floatPose(F, t, P, Q) {
    const { qA, qB, e } = this.tmp;
    const l = sm01((t - F.lt) / F.ld), l2 = sm01((t - F.lt) / (F.ld * 2.4));
    const rk = smooth(F.rt, F.lt, t) * (1 - smooth(F.lt, F.lt + 0.45, t));
    const hop = rk * F.hop * Math.abs(Math.sin(t * 29 + F.ph * 7));
    const bob = l * F.bobA * Math.sin(F.bobW * t + F.ph);
    P.set(F.c0.x + F.dx * l2, F.c0.y + F.H * l + bob + hop, F.c0.z + F.dz * l2);
    const ang = F.spinFn ? F.spinFn(t) : F.spin * Math.max(0, t - F.lt) * l;
    qA.setFromAxisAngle(F.axis, ang);
    e.set(rk * 0.045 * Math.sin(t * 41 + F.ph) + l * F.wob * Math.sin(t * 0.83 + F.ph), 0, rk * 0.045 * Math.sin(t * 37 + F.ph * 3) + l * F.wob * Math.sin(t * 0.61 + F.ph * 2));
    qB.setFromEuler(e);
    Q.copy(qA).multiply(qB).multiply(F.q0);
  }
  /** pose of a floater at t; returns -1 floating, 0 falling, else seconds since it landed */
  pose(F, t, P, Q) {
    const { P0, Q0, qA } = this.tmp;
    const fp = F.fpos ?? ((a, b, c, d) => this.floatPose(a, b, c, d));
    if (t < F.ft) { fp(F, t, P, Q); return -1; }
    fp(F, F.ft, P0, Q0);
    const lc = F.lcFn ? F.lcFn(P0) : F.lc;
    const dy = Math.max(0, P0.y - lc.y);
    const g = Math.max(22, 2 * dy / (F.fd * F.fd));
    const th = Math.sqrt(2 * dy / g), tau = t - F.ft;
    if (tau < th) {
      const k = tau / Math.max(th, 1e-4);
      P.set(lerp(P0.x, lc.x, k), P0.y - 0.5 * g * tau * tau, lerp(P0.z, lc.z, k));
      Q.copy(Q0).slerp(F.lq, sm01(k * 1.08));
      return 0;
    }
    let tb = tau - th, y = lc.y, hb = Math.min(F.bmax, F.e * F.e * dy);
    for (let b = 0; b < 3 && hb > 0.002; b++) { const v = Math.sqrt(2 * g * hb), Tb = 2 * v / g; if (tb < Tb) { y = lc.y + v * tb - 0.5 * g * tb * tb; break; } tb -= Tb; hb *= 0.2; }
    P.set(lc.x, y, lc.z);
    const ts = tau - th;
    qA.setFromAxisAngle(F.wax, F.lw * Math.exp(-ts * 4.5) * Math.sin(ts * 19));
    Q.copy(qA).multiply(F.lq);
    return Math.max(ts, 1e-4);
  }
  place(F, t) { const { P, Q } = this.tmp; const r = this.pose(F, t, P, Q); F.pivot.position.copy(P); F.pivot.quaternion.copy(Q); return r; }

  // ---------------------------------------------------------------------------------------------------------- cracks
  buildCracks(rng) {
    const segs = [];
    const walk = (x, z, a, len, w0, w1, s0, depth) => {
      const step = 1.25, n = Math.max(2, Math.ceil(len / step));
      let px = x, pz = z, s = s0, ang = a;
      for (let i = 0; i < n; i++) {
        ang += (rng() - 0.5) * 0.55;
        const rad = Math.atan2(px, pz - 31);                      // keep heading roughly away from the ape
        let dA = rad - ang; dA = Math.atan2(Math.sin(dA), Math.cos(dA)); ang += dA * 0.08;
        const nx = px + Math.sin(ang) * step, nz = pz + Math.cos(ang) * step;
        if (nz < 3 || nz > CR.z1 - 2 || Math.abs(nx) > CR.x1 - 2) break;
        if (Math.hypot(nx - 62, nz - 70) < 9) break;               // don't run under the lizard's feet
        const k0 = i / n, k1 = (i + 1) / n;
        segs.push({ ax: px, az: pz, bx: nx, bz: nz, sa: s, sb: s + step, wa: lerp(w0, w1, k0), wb: lerp(w0, w1, k1), d: depth });
        if (depth < 2 && i > 1 && rng() < (depth ? 0.07 : 0.12)) {
          const sd = rng() < 0.5 ? -1 : 1;
          walk(nx, nz, ang + sd * (0.45 + rng() * 0.7), len * (0.22 + rng() * 0.3) * (1 - k1 * 0.6), lerp(w0, w1, k1) * 0.62, 0.04, s + step, depth + 1);
        }
        px = nx; pz = nz; s += step;
      }
    };
    const feet = [[-7, 32], [7, 32], [0, 31]];
    const nMain = 13;
    for (let i = 0; i < nMain; i++) {
      const a = (i / nMain) * TAU + (rng() - 0.5) * 0.35;
      const o = feet[i % 3];
      walk(o[0] + Math.sin(a) * 2.5, o[1] + Math.cos(a) * 2.5, a, 34 + rng() * 48, 1.0, 0.1, 0, 0);
    }
    for (let k = 0; k < 2; k++) {                                   // crater ring arcs round the feet
      const r0 = 9.5 + k * 6.5 + rng() * 1.5;
      for (let j = 0; j < 3; j++) {
        const a0 = rng() * TAU, span = 0.8 + rng() * 0.9, m = 14;
        let px = null, pz = null;
        for (let q = 0; q <= m; q++) {
          const aa = a0 + span * q / m, rr = r0 + (rng() - 0.5) * 0.9;
          const x = Math.sin(aa) * rr, z = 31 + Math.cos(aa) * rr;
          if (px !== null && pz > 3 && z > 3) segs.push({ ax: px, az: pz, bx: x, bz: z, sa: r0 * 0.8 + q * 0.4, sb: r0 * 0.8 + (q + 1) * 0.4, wa: 0.4 - 0.3 * Math.abs(q / m - 0.5), wb: 0.4 - 0.3 * Math.abs((q + 1) / m - 0.5), d: 1 });
          px = x; pz = z;
        }
      }
    }
    this.segs = segs;
    // rasterise: nearest crack distance / path length / width (only texels near each segment)
    const { nx, nz, R } = CR, sx = (CR.x1 - CR.x0) / nx, sz = (CR.z1 - CR.z0) / nz;
    const D = new Float32Array(nx * nz).fill(R), Sd = new Float32Array(nx * nz), Wd = new Float32Array(nx * nz);
    for (const g of segs) {
      const i0 = Math.max(0, Math.floor((Math.min(g.ax, g.bx) - R - CR.x0) / sx)), i1 = Math.min(nx - 1, Math.ceil((Math.max(g.ax, g.bx) + R - CR.x0) / sx));
      const j0 = Math.max(0, Math.floor((Math.min(g.az, g.bz) - R - CR.z0) / sz)), j1 = Math.min(nz - 1, Math.ceil((Math.max(g.az, g.bz) + R - CR.z0) / sz));
      const dx = g.bx - g.ax, dz = g.bz - g.az, l2 = dx * dx + dz * dz || 1e-6;
      for (let j = j0; j <= j1; j++) {
        const pz = CR.z0 + (j + 0.5) * sz;
        for (let i = i0; i <= i1; i++) {
          const px = CR.x0 + (i + 0.5) * sx;
          let h = ((px - g.ax) * dx + (pz - g.az) * dz) / l2; h = h < 0 ? 0 : h > 1 ? 1 : h;
          const ex = px - g.ax - dx * h, ez = pz - g.az - dz * h, d = Math.sqrt(ex * ex + ez * ez);
          const k = j * nx + i;
          if (d < D[k]) { D[k] = d; Sd[k] = g.sa + (g.sb - g.sa) * h; Wd[k] = g.wa + (g.wb - g.wa) * h; }
        }
      }
    }
    const data = new Uint8Array(nx * nz * 4);
    for (let k = 0; k < nx * nz; k++) { data[k * 4] = Math.round((D[k] / R) * 255); data[k * 4 + 1] = Math.round(clamp(Sd[k] / CR.S) * 255); data[k * 4 + 2] = Math.round(clamp(Wd[k]) * 255); }
    // the house plot's pit (alpha): a rotated rounded rectangle with a ragged edge
    const c = Math.cos(HOUSE0.yaw), s = Math.sin(HOUSE0.yaw);
    for (let j = Math.floor((HOUSE0.z - 10 - CR.z0) / sz); j <= Math.ceil((HOUSE0.z + 10 - CR.z0) / sz); j++) for (let i = Math.floor((HOUSE0.x - 10 - CR.x0) / sx); i <= Math.ceil((HOUSE0.x + 10 - CR.x0) / sx); i++) {
      if (i < 0 || j < 0 || i >= nx || j >= nz) continue;
      const px = CR.x0 + (i + 0.5) * sx - HOUSE0.x, pz = CR.z0 + (j + 0.5) * sz - HOUSE0.z;
      const lx = c * px - s * pz, lz = s * px + c * pz;
      const qx = Math.abs(lx) - 6.3 + 1, qz = Math.abs(lz) - 5.0 + 1;
      const d = Math.hypot(Math.max(qx, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qz), 0) - 1 + (vn3(px * 0.9, 0, pz * 0.9) - 0.5) * 1.2;
      data[(j * nx + i) * 4 + 3] = Math.round(clamp(0.5 - d * 0.5) * 255);
    }
    const tex = new THREE.DataTexture(data, nx, nz, THREE.RGBAFormat);
    tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.generateMipmaps = true; tex.anisotropy = 8; tex.needsUpdate = true;
    const U = this.crackU = {
      uTex: { value: tex }, uRect: { value: new THREE.Vector4(CR.x0, CR.z0, 1 / (CR.x1 - CR.x0), 1 / (CR.z1 - CR.z0)) }, uR: { value: R }, uS: { value: CR.S },
      uReach: { value: 0 }, uOpen: { value: 0 }, uGlow: { value: 0 }, uEmber: { value: 0 }, uTime: { value: 0 }, uHole: { value: 0 },
    };
    const mat = new THREE.ShaderMaterial({
      uniforms: U, transparent: true, depthWrite: false, premultipliedAlpha: true,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
      vertexShader: /* glsl */`varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: /* glsl */`
        uniform sampler2D uTex; uniform vec4 uRect; uniform float uR; uniform float uS; uniform float uReach; uniform float uOpen; uniform float uGlow; uniform float uEmber; uniform float uTime; uniform float uHole;
        varying vec3 vW;
        ${NOISE}
        void main(){
          vec2 uv = vec2((vW.x - uRect.x) * uRect.z, (vW.z - uRect.y) * uRect.w);
          vec4 tx = texture2D(uTex, uv);
          float d = tx.r * uR, s = tx.g * uS, w = tx.b;
          float n1 = dbN2(vW.xz * 1.7), n2 = dbN2(vW.xz * 7.3), n3 = dbN2(vW.xz * 23.0);
          float op = clamp((uReach - s) / 7.0, 0.0, 1.0);
          float hw = (0.035 + 0.95 * pow(w, 1.2)) * op * uOpen;
          float dd = d + (n1 - 0.5) * 0.34 * (0.25 + w) + (n2 - 0.5) * 0.1 + (n3 - 0.5) * 0.035;
          float aa = fwidth(dd) * 0.9 + 0.004;
          float inside = (1.0 - smoothstep(hw - aa, hw + aa, dd)) * step(0.001, op);
          float core = exp(-pow(max(dd, 0.0) / (hw * 0.5 + 0.006), 2.0)) * inside;
          float rimW = 0.05 + 0.18 * w;
          float rim = (1.0 - smoothstep(hw, hw + rimW + aa, dd)) * (1.0 - inside) * op;
          float scorch = exp(-max(dd - hw, 0.0) / (0.45 + 1.9 * w)) * op;
          float halo = exp(-max(dd - hw, 0.0) / (0.3 + 1.4 * w)) * op;
          float fl = 0.82 + 0.18 * sin(uTime * 11.0 + s * 0.9 + n1 * 6.0);
          vec3 gold = vec3(1.0, 0.55, 0.15), hot = vec3(1.0, 0.86, 0.55);
          vec3 em = (mix(gold * 0.55, hot, core * core) * (0.5 + core * 5.0) * inside + gold * halo * (0.22 + 0.35 * w)) * uGlow * fl;
          em += gold * (core * 1.6 + inside * 0.3) * uEmber;
          float edge = smoothstep(2.5, 5.5, vW.z) * smoothstep(0.0, 0.03, uv.x) * smoothstep(0.0, 0.03, 1.0 - uv.x) * smoothstep(0.0, 0.03, 1.0 - uv.y);
          float a = max(inside, max(rim * (0.55 + 0.3 * n3), scorch * 0.42 * (0.3 + 0.7 * uOpen)));
          vec3 base = mix(vec3(0.035, 0.026, 0.02) * (0.7 + 0.6 * n3), vec3(0.006, 0.004, 0.003), inside);
          float hp = smoothstep(0.42, 0.6, tx.a + (n2 - 0.5) * 0.2) * uHole;
          float hr = smoothstep(0.2, 0.42, tx.a + (n2 - 0.5) * 0.2) * (1.0 - hp) * uHole;
          base = mix(base, vec3(0.05, 0.034, 0.022) * (0.6 + 0.7 * n2) * (0.75 + 0.5 * n1), hp);
          a = max(a, max(hp, hr * 0.5));
          vec3 col = (em + base * a) * edge;
          gl_FragColor = vec4(col, a * edge);
        }`,
    });
    const g = new THREE.PlaneGeometry(CR.x1 - CR.x0, CR.z1 - CR.z0, 1, 1); g.rotateX(-Math.PI / 2); g.translate((CR.x0 + CR.x1) / 2, 0.075, (CR.z0 + CR.z1) / 2);
    const decal = new THREE.Mesh(g, mat); decal.renderOrder = 2; decal.name = 'debris_b:cracks'; decal.frustumCulled = false;
    this.root.add(decal);
    // reach(t) inverse: when does the crack front pass path length s?
    this.tReach = (s) => { for (let t = T.roar; t < 12; t += 0.02) if (keys(REACH, t) >= s) return t; return 12; };
  }

  // ---------------------------------------------------------------------------------------------------------- smoke
  buildSmoke(rng) {
    const N = 84, base = new Float32Array(N * 4), prm = new Float32Array(N * 4);
    const pool = this.segs.filter((g) => g.wa > 0.22 && g.sa < 70);
    for (let i = 0; i < N; i++) {
      const g = pool[Math.floor(rng() * pool.length)], h = rng();
      base.set([lerp(g.ax, g.bx, h), 0.1, lerp(g.az, g.bz, h), lerp(g.sa, g.sb, h)], i * 4);
      prm.set([rng(), 2.6 + rng() * 2.4, 4 + rng() * 9 * (0.4 + g.wa), 0.9 + rng() * 1.6 * (0.5 + g.wa)], i * 4);
    }
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    g.setAttribute('aBase', new THREE.InstancedBufferAttribute(base, 4));
    g.setAttribute('aPrm', new THREE.InstancedBufferAttribute(prm, 4));
    g.instanceCount = N;
    const U = this.smokeU = { uTime: { value: 0 }, uReach: { value: 0 }, uGlow: { value: 0 }, uDens: { value: 0 } };
    const m = new THREE.ShaderMaterial({
      uniforms: U, transparent: true, depthWrite: false, premultipliedAlpha: true,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
      vertexShader: /* glsl */`
        attribute vec4 aBase; attribute vec4 aPrm;
        uniform float uTime; uniform float uReach;
        varying vec2 vUv; varying float vAge; varying float vAct; varying float vSeed;
        void main(){
          float age = fract(uTime / aPrm.y + aPrm.x);
          float act = clamp((uReach - aBase.w) / 6.0, 0.0, 1.0);
          vec3 c = aBase.xyz + vec3(sin(aPrm.x * 40.0 + age * 2.0) * 0.9 * age, age * aPrm.z, cos(aPrm.x * 23.0 + age) * 0.9 * age);
          float size = aPrm.w * (0.4 + 1.6 * age) * step(0.001, act);
          vec4 mv = modelViewMatrix * vec4(c, 1.0);
          mv.xy += position.xy * size;
          gl_Position = projectionMatrix * mv;
          vUv = position.xy; vAge = age; vAct = act; vSeed = aPrm.x;
        }`,
      fragmentShader: /* glsl */`
        uniform float uGlow; uniform float uDens; uniform float uTime;
        varying vec2 vUv; varying float vAge; varying float vAct; varying float vSeed;
        ${NOISE}
        void main(){
          float r = length(vUv);
          if (r > 1.0) discard;
          float n = dbN2(vUv * 2.1 + vec2(vSeed * 17.0, uTime * 0.3 + vSeed * 9.0)) * 0.6 + dbN2(vUv * 5.2 + vec2(vSeed * 5.0, uTime * 0.7)) * 0.4;
          float dens = smoothstep(1.0, 0.15, r + (n - 0.5) * 0.8);
          float life = smoothstep(0.0, 0.14, vAge) * (1.0 - smoothstep(0.5, 1.0, vAge));
          float a = dens * life * vAct * uDens * 0.36;
          vec3 smoke = mix(vec3(0.16, 0.12, 0.115), vec3(0.34, 0.27, 0.25), n);
          vec3 glow = vec3(1.0, 0.52, 0.14) * uGlow * 2.4 * (1.0 - smoothstep(0.0, 0.45, vAge)) * (0.6 + 0.4 * n);
          gl_FragColor = vec4((smoke + glow) * a, a);
        }`,
    });
    const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 3; mesh.name = 'debris_b:smoke';
    this.root.add(mesh);
  }

  // ---------------------------------------------------------------------------------------------------------- cars
  buildCars() {
    const mk = (o, rest, f) => {
      const car = makeCar({ ...o, blob: false });
      const [w, h, l] = car.userData.size;
      const F = this.addF(car, { pv: [0, h * 0.45, 0], pos: rest.pos, yaw: rest.yaw, cps: this.boxCps(-w / 2, 0, -l / 2, w / 2, h, l / 2), ...f });
      F.car = car;
      return F;
    };
    this.alarm = mk({ kind: 'kei', color: 0xf4f2ec, color2: 0x2a2a30, seed: 4, variant: 0, twoTone: true },
      { pos: [11, 0, 63], yaw: -2.25 },
      { lt: 6.25, ld: 3.6, H: 27, drift: [2, 5], spin: 0.32, axis: [0.8, 0.3, 0.5], wob: 0.1, ph: 1.3, ft: 13.24, fd: 0.85, e: 0.3, bmax: 0.7, land: { x: 9, z: 70, yaw: -1.85, rz: Math.PI }, lw: 0.07 });
    this.cars = [this.alarm,
      mk({ kind: 'taxi', seed: 2 }, { pos: [27, 0, 36.6], yaw: -Math.PI / 2 }, { lt: 6.95, ld: 3.8, H: 46, drift: [7, 12], spin: 0.4, axis: [0.3, 0.6, 1], ph: 2.1, ft: 13.3, fd: 1.0, land: { x: 31, z: 50, yaw: -1.1 }, e: 0.25 }),
      mk({ kind: 'sedan', seed: 5, color: 0x24345a }, { pos: [-29, 0, 33.4], yaw: Math.PI / 2 }, { lt: 7.15, ld: 3.9, H: 38, drift: [-6, 15], spin: 0.3, axis: [1, 0.4, 0.2], ph: 0.4, ft: 13.21, fd: 1.0, land: { x: -33, z: 55, yaw: 0.6, rz: Math.PI / 2 }, e: 0.2 }),
      mk({ kind: 'van', seed: 1 }, { pos: [-49, 0, 36.6], yaw: -Math.PI / 2 }, { lt: 7.6, ld: 4.1, H: 55, drift: [-4, 17], spin: 0.24, axis: [0.2, 1, 0.6], ph: 3.3, ft: 13.36, fd: 1.05, land: { x: -52, z: 58, yaw: -2.2 }, e: 0.18 }),
      mk({ kind: 'keitruck', seed: 3, variant: 0 }, { pos: [45, 0, 33.6], yaw: Math.PI / 2 }, { lt: 7.35, ld: 3.7, H: 40, drift: [4, 3], spin: 0.33, axis: [0.6, 0.5, 1], ph: 4.1, ft: 13.28, fd: 1.0, land: { x: 44, z: 40, yaw: 2.4 }, e: 0.22 }),
    ];
  }

  // ---------------------------------------------------------------------------------------------------------- vending machine + cans
  buildVending(rng) {
    const W = 1.0, H = 1.83, D = 0.72, fz = D / 2;
    const L = [], red = 0xc8262c;
    L.push(P(rb(W, H - 0.06, D, 0.03), red, { y: 0.06 + (H - 0.06) / 2, r: 0.3 }));
    L.push(P(rb(W - 0.04, 0.07, D - 0.04, 0.01), 0x1d1d20, { y: 0.035, r: 0.7 }));
    L.push(P(bx(0.86, 0.95, 0.012), 0xffffff, { y: 1.27, z: fz + 0.006, e: 0xfff4e4, ei: 1.35, r: 0.4 }));
    for (const [y, h] of [[1.765, 0.04], [0.775, 0.04]]) L.push(P(rb(0.94, h, 0.13, 0.012), 0xd8dadc, { y, z: fz + 0.06, r: 0.3, m: 0.7 }));
    for (const x of [-0.45, 0.45]) L.push(P(rb(0.04, 1.03, 0.13, 0.012), 0xd8dadc, { x, y: 1.27, z: fz + 0.06, r: 0.3, m: 0.7 }));
    let ci = 0;
    for (const sy of [0.86, 1.15, 1.44]) {
      L.push(P(bx(0.86, 0.012, 0.1), 0xf2f2f2, { y: sy, z: fz + 0.06, r: 0.4 }));
      for (let k = 0; k < 8; k++) {
        const col = PAL_CAN[(ci++ * 7 + 3) % PAL_CAN.length], x = -0.36 + k * 0.103;
        L.push(P(cyl(0.033, 0.033, 0.122, 12), col, { x, y: sy + 0.068, z: fz + 0.055, r: 0.3, m: 0.4, e: col, ei: 0.45 }));
        L.push(P(cyl(0.028, 0.033, 0.012, 12), 0xd0d4d8, { x, y: sy + 0.135, z: fz + 0.055, r: 0.3, m: 0.8, e: 0x9098a0, ei: 0.3 }));
        L.push(P(bx(0.05, 0.016, 0.012), 0x0a0a0a, { x, y: sy - 0.03, z: fz + 0.115, e: k % 5 === 3 ? 0xff3020 : 0x40b8ff, ei: 2.6 }));
      }
    }
    L.push(P(rb(0.2, 0.36, 0.035, 0.01), 0x2e3238, { x: 0.36, y: 0.58, z: fz + 0.01, r: 0.45, m: 0.3 }));
    L.push(P(bx(0.11, 0.035, 0.01), 0x000000, { x: 0.36, y: 0.7, z: fz + 0.03, e: 0xff2a10, ei: 2.2 }));
    L.push(P(bx(0.03, 0.06, 0.01), 0x050505, { x: 0.39, y: 0.62, z: fz + 0.03 }));
    L.push(P(bx(0.66, 0.22, 0.04), 0x070708, { x: -0.1, y: 0.23, z: fz + 0.002, r: 0.8 }));
    L.push(P(rb(0.62, 0.17, 0.02, 0.006), 0x22262c, { x: -0.1, y: 0.23, z: fz + 0.028, rx: -0.12, r: 0.12 }));
    L.push(P(rb(W + 0.02, 0.12, D + 0.02, 0.02), 0xf4f2ee, { y: H - 0.06, e: 0xeaf2ff, ei: 0.9, r: 0.3 }));
    L.push(P(bx(0.92, 0.05, 0.006), 0xf6f6f2, { y: 0.44, z: fz + 0.003, rz: 0.1, r: 0.3 }));
    for (const s of [-1, 1]) {
      L.push(P(bx(0.006, 0.08, D * 0.86), 0xf6f6f2, { x: s * (W / 2 + 0.002), y: 0.5, rx: 0.15, r: 0.3 }));
      for (let k = 0; k < 4; k++) L.push(P(bx(0.006, 0.016, 0.34), 0x1a1a1a, { x: s * (W / 2 + 0.003), y: 0.14 + k * 0.04, z: -0.12 }));
    }
    // a can-recycling bin beside it
    L.push(P(rb(0.38, 0.72, 0.36, 0.04), 0x3f7fb8, { x: 0.76, y: 0.36, r: 0.45 }));
    L.push(P(cyl(0.08, 0.08, 0.02, 14), 0x080808, { x: 0.76, y: 0.62, z: 0.175, rx: Math.PI / 2 }));
    const body = new THREE.Group(); body.add(this.mesh(merge(L)));
    this.vend = this.addF(body, { pv: [0.1, 0.92, 0], pos: [-15, 0, 47], yaw: 0.45, cps: this.boxCps(-0.5, 0, -0.36, 0.95, 1.83, 0.36),
      lt: 6.5, ld: 3.6, H: 21, drift: [3, 3], spin: 0.28, axis: [1, 0.3, 0.6], ph: 2.7, wob: 0.12, ft: 13.26, fd: 0.8, e: 0.25, bmax: 0.5,
      land: { x: -12, z: 52, yaw: 0.9, rx: -Math.PI / 2 }, lw: 0.05 });
    this.vend.disp = V3(-0.1, 0.25, fz + 0.06);
    // the cans
    const can = merge([P(cyl(0.033, 0.033, 0.104, 12), 0xffffff, { r: 0.28, m: 0.45 }), P(cyl(0.029, 0.033, 0.009, 12), 0xd0d4d8, { y: 0.056, r: 0.25, m: 0.9 }), P(cyl(0.033, 0.029, 0.009, 12), 0xd0d4d8, { y: -0.056, r: 0.25, m: 0.9 }),
      P(cyl(0.0335, 0.0335, 0.03, 12), 0xf6f6f6, { y: 0.012, r: 0.3 })]);
    const N = 56;
    const im = new THREE.InstancedMesh(can, this.mat, N); im.castShadow = true; im.receiveShadow = true; im.frustumCulled = false;
    this.cans = { im, list: [] };
    for (let i = 0; i < N; i++) {
      im.setColorAt(i, new THREE.Color(PAL_CAN[i % PAL_CAN.length]));
      const te = 7.0 + i * 0.082 + rng() * 0.05;
      const dir = V3((rng() - 0.5) * 1.3, 0.25 + rng() * 0.6, 1).normalize().multiplyScalar(0.6 + rng() * 1.1);
      const F = { te, dir, axis: V3(rng() - 0.5, rng() - 0.5, rng() - 0.5).normalize(), spin: 1.5 + rng() * 4, ph: rng() * 10, swirl: 0.3 + rng() * 0.5,
        ft: 13.2 + rng() * 0.3, fd: 0.55 + rng() * 0.25, e: 0.35, bmax: 0.35, lw: 0.0, wax: V3(1, 0, 0),
        lq: new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2, rng() * TAU, 0, 'YXZ')) };
      F.fpos = (Fc, t, Pp, Qq) => this.canFloat(Fc, t, Pp, Qq);
      F.lcFn = (P0) => F._lc.set(P0.x, gY(P0.x, P0.z) + 0.033, P0.z);
      F._lc = V3();
      this.cans.list.push(F);
    }
    this.root.add(im);
  }
  canFloat(F, t, P, Q) {
    const { v, w, qA } = this.tmp;
    const te = F.te;
    if (t < te) { P.set(0, -50, 0); Q.identity(); return; }
    // where the dispenser was when this can popped out, then drift away from it
    const { P: P1, Q: Q1 } = this.tmpVend ?? (this.tmpVend = { P: V3(), Q: new THREE.Quaternion() });
    this.floatPose(this.vend, te, P1, Q1);
    v.copy(this.vend.disp).sub(this.vend.pv).applyQuaternion(Q1).add(P1);
    w.copy(F.dir).applyQuaternion(Q1);
    const a = t - te;
    const k = Math.min(a, 4.0) + Math.max(0, a - 4.0) * 0.35;           // slows as it drifts out
    P.copy(v).addScaledVector(w, k);
    P.x += Math.sin(a * 0.9 + F.ph) * F.swirl * Math.min(1, a); P.y += a * 0.25 + Math.sin(a * 1.3 + F.ph) * 0.2 * Math.min(1, a); P.z += Math.cos(a * 0.7 + F.ph) * F.swirl * Math.min(1, a);
    qA.setFromAxisAngle(F.axis, a * F.spin + F.ph); Q.copy(qA);
  }

  // ---------------------------------------------------------------------------------------------------------- phone booth
  buildBooth() {
    const L = [], metal = 0xc9ced3, Wb = 0.96, Hb = 2.28;
    L.push(P(rb(1.08, 0.08, 1.08, 0.02), 0x9b9a95, { y: 0.04, r: 0.85 }));
    for (const x of [-0.45, 0.45]) for (const z of [-0.45, 0.45]) L.push(P(rb(0.06, 2.06, 0.06, 0.012), metal, { x, y: 1.11, z, r: 0.3, m: 0.65 }));
    for (const y of [0.12, 0.92, 1.55]) for (const [x, z, w, d] of [[0, -0.45, 0.86, 0.04], [-0.45, 0, 0.04, 0.86], [0.45, 0, 0.04, 0.86], [0, 0.45, 0.86, 0.04]]) L.push(P(bx(w, 0.035, d), metal, { x, y, z, r: 0.3, m: 0.65 }));
    L.push(P(rb(1.06, 0.16, 1.06, 0.03), 0xe4e6e8, { y: Hb - 0.08, r: 0.35 }));
    L.push(P(rb(1.0, 0.15, 1.0, 0.01), 0xffffff, { y: Hb - 0.235, e: 0xfffcf2, ei: 1.7, r: 0.3 }));
    L.push(P(rb(1.01, 0.035, 1.01, 0.008), 0x2e9a4e, { y: Hb - 0.33, e: 0x2e9a4e, ei: 0.6, r: 0.3 }));
    // phone, shelf
    L.push(P(rb(0.25, 0.34, 0.17, 0.03), 0x3a9a52, { y: 1.3, z: -0.36, r: 0.35 }));
    L.push(P(bx(0.12, 0.05, 0.01), 0x101410, { y: 1.4, z: -0.27, e: 0x9cff9c, ei: 0.9 }));
    L.push(P(bx(0.11, 0.12, 0.01), 0xd8dccf, { y: 1.24, z: -0.27, r: 0.4 }));
    L.push(P(bx(0.5, 0.03, 0.3), 0xd0d2d4, { y: 0.98, z: -0.3, r: 0.4, m: 0.3 }));
    L.push(P(rb(0.2, 0.05, 0.27, 0.01), 0xf1eee4, { x: 0.05, y: 1.015, z: -0.3, ry: 0.15, r: 0.8 }));
    const body = new THREE.Group(); body.add(this.mesh(merge(L)));
    // glass
    const gm = new THREE.MeshStandardMaterial({ color: 0xbfe6ea, roughness: 0.05, metalness: 0, transparent: true, opacity: 0.2, envMapIntensity: 1.6, depthWrite: false });
    const gl = merge([[0, -0.44, 0.84, 0.01], [-0.44, 0, 0.01, 0.84], [0.44, 0, 0.01, 0.84], [0, 0.44, 0.84, 0.01]].map(([x, z, w, d]) => new THREE.BoxGeometry(w, 1.9, d).translate(x, 1.1, z).toNonIndexed()));
    const glass = new THREE.Mesh(gl, gm); glass.renderOrder = 1; body.add(glass);
    // handset + cord
    const hs = merge([P(rb(0.06, 0.05, 0.2, 0.02), 0x3a9a52, { r: 0.35 }), P(rb(0.07, 0.06, 0.06, 0.02), 0x3a9a52, { y: -0.02, z: 0.085, r: 0.35 }), P(rb(0.07, 0.06, 0.06, 0.02), 0x3a9a52, { y: -0.02, z: -0.085, r: 0.35 })]);
    this.handset = this.mesh(hs); body.add(this.handset);
    const cg = new THREE.CylinderGeometry(0.012, 0.012, 1, 6, 24, true).translate(0, 0.5, 0);
    const cc = P(cg, 0x2c7a40, { r: 0.4, cf: (x, y) => (Math.floor(y * 36) % 2 ? 0x2c7a40 : 0x1a4a28) });
    this.cord = this.mesh(cc, this.mat, false); body.add(this.cord);
    this.booth = this.addF(body, { pv: [0, 1.1, 0], pos: [21, 0, 49], yaw: -0.5, cps: this.boxCps(-0.54, 0, -0.54, 0.54, Hb, 0.54),
      lt: 6.9, ld: 3.9, H: 33, drift: [3, 5], spin: 0.2, axis: [0.4, 1, 0.3], ph: 0.9, wob: 0.16, ft: 13.3, fd: 0.9, e: 0.2, bmax: 0.45,
      land: { x: 24, z: 55, yaw: -0.2, rx: 0.05 }, lw: 0.08 });
  }

  // ---------------------------------------------------------------------------------------------------------- scooter + sushi
  buildScooter(rng) {
    const tilt = (cx, cy, cz, hx, hy, hz, r, a) => { const f = roundBox(0, 0, 0, hx, hy, hz, r), c = Math.cos(a), s = Math.sin(a); return (x, y, z) => { const dy = y - cy, dz = z - cz; return f(x - cx, c * dy - s * dz, s * dy + c * dz); }; };
    const shell = union(0.07,
      roundBox(0, 0.3, 0.03, 0.17, 0.045, 0.34, 0.03),
      roundBox(0, 0.53, -0.43, 0.19, 0.17, 0.33, 0.13),
      tilt(0, 0.66, 0.41, 0.24, 0.34, 0.05, 0.05, -0.32),
      ellipsoid(0, 0.47, 0.6, 0.1, 0.07, 0.21),
      ellipsoid(0, 1.0, 0.35, 0.19, 0.08, 0.12));
    const seat = roundBox(0, 0.735, -0.37, 0.14, 0.05, 0.27, 0.05);
    const f = (x, y, z) => smin(shell(x, y, z), seat(x, y, z), 0.02);
    const red = 0xc8302a;
    const bodyG = meshSDF(f, { min: [-0.32, 0.15, -0.86], max: [0.32, 1.16, 0.86], res: 60 });
    const L = [P(bodyG, red, { r: 0.28, cf: (x, y, z, nx, ny) => (seat(x, y, z) < 0.012 ? 0x1b1b1d : (y < 0.36 && ny > 0.7 && z > -0.2 ? 0x2a2a2c : red)) })];
    for (const z of [0.62, -0.58]) {
      L.push(P(new THREE.TorusGeometry(0.17, 0.056, 8, 22), 0x18181a, { x: 0, y: 0.226, z, ry: Math.PI / 2, r: 0.85 }));
      L.push(P(cyl(0.12, 0.12, 0.075, 16), 0xb9bdc2, { y: 0.226, z, rz: Math.PI / 2, r: 0.35, m: 0.75 }));
    }
    L.push(P(cyl(0.024, 0.024, 0.76, 8), 0x2a2a2c, { y: 0.6, z: 0.5, rx: -0.33, r: 0.4, m: 0.6 }));
    L.push(P(cyl(0.014, 0.014, 0.66, 8), 0x161616, { y: 1.06, z: 0.33, rz: Math.PI / 2 }));
    for (const s of [-1, 1]) {
      L.push(P(cyl(0.021, 0.021, 0.11, 8), 0x101010, { x: s * 0.3, y: 1.06, z: 0.33, rz: Math.PI / 2, r: 0.9 }));
      L.push(P(cyl(0.007, 0.007, 0.28, 6), 0x202020, { x: s * 0.23, y: 1.2, z: 0.32, rz: -s * 0.3, m: 0.6 }));
      L.push(P(sph(0.045, 10, 8), 0x141414, { x: s * 0.27, y: 1.33, z: 0.32, sy: 0.75, sz: 0.35, r: 0.2 }));
    }
    L.push(P(cyl(0.06, 0.06, 0.03, 16), 0xe8e6e0, { y: 1.0, z: 0.47, rx: Math.PI / 2, r: 0.1, e: 0xfff2dd, ei: 0.4 }));
    L.push(P(rb(0.13, 0.05, 0.04, 0.01), 0x8a1010, { y: 0.63, z: -0.77, e: 0xff2010, ei: 0.4, r: 0.2 }));
    L.push(P(rb(0.42, 0.03, 0.48, 0.008), 0x2a2c30, { y: 0.8, z: -0.52, r: 0.4, m: 0.6 }));
    // delivery box (walls) + band
    const bz = -0.52, by = 0.83, white = 0xf3f1ec;
    L.push(P(rb(0.52, 0.025, 0.52, 0.006), white, { y: by, z: bz, r: 0.35 }));
    for (const [x, z, w, d] of [[0, 0.2475, 0.52, 0.025], [0, -0.2475, 0.52, 0.025], [0.2475, 0, 0.025, 0.52], [-0.2475, 0, 0.025, 0.52]]) {
      L.push(P(rb(w, 0.44, d, 0.008), white, { x, y: by + 0.22, z: bz + z, r: 0.35 }));
      L.push(P(bx(w + 0.008, 0.09, d + 0.008), 0xc8302a, { x, y: by + 0.25, z: bz + z, r: 0.35 }));
    }
    L.push(P(bx(0.47, 0.01, 0.47), 0x18110c, { y: by + 0.015, z: bz, r: 0.9 }));
    const body = new THREE.Group(); body.add(this.mesh(merge(L)));
    const lid = new THREE.Group(); lid.position.set(0, by + 0.44, bz - 0.26); body.add(lid);
    const lm = this.mesh(merge([P(rb(0.53, 0.04, 0.53, 0.012), white, { y: 0.02, z: 0.265, r: 0.35 }), P(bx(0.18, 0.02, 0.06), 0x9a9a9a, { y: -0.005, z: 0.53, m: 0.7, r: 0.3 })]));
    lid.add(lm); this.lid = lid;
    this.scoot = this.addF(body, { pv: [0, 0.55, -0.1], pos: [4, 0, 75], yaw: 1.2, cps: this.boxCps(-0.33, 0, -0.85, 0.33, 1.3, 0.85),
      lt: 5.95, ld: 3.1, H: 13, drift: [-1, 4], spin: 0.22, axis: [0.2, 1, 0.4], ph: 5.1, wob: 0.18, ft: 13.25, fd: 0.7, e: 0.3, bmax: 0.4,
      land: { x: 2, z: 81, yaw: 1.5, rz: 1.32 }, lw: 0.05 });
    this.scoot.box = V3(0, by + 0.2, bz);
    // sushi: tubs (oke) with nigiri + loose nigiri
    const nig = (col, x, y, z, ry = 0) => [P(rb(0.062, 0.026, 0.032, 0.01), 0xf4f1e8, { x, y: y + 0.013, z, ry, r: 0.9 }), P(rb(0.07, 0.009, 0.036, 0.004), col, { x, y: y + 0.03, z, ry, r: 0.3 })];
    const TOP = [0xf08a5a, 0xc8303a, 0xf2c84a, 0xf3a07a, 0xf4f1ea, 0x5a2e1c];
    const okeG = (R) => {
      const pts = [new THREE.Vector2(0, 0), new THREE.Vector2(R * 0.96, 0), new THREE.Vector2(R, 0.012), new THREE.Vector2(R * 1.02, 0.07), new THREE.Vector2(R * 0.95, 0.072), new THREE.Vector2(R * 0.94, 0.016), new THREE.Vector2(0, 0.016)];
      const parts = [P(new THREE.LatheGeometry(pts, 28), 0xa8161a, { r: 0.22 }), P(cyl(R * 0.95, R * 0.95, 0.004, 28), 0x0c0c0c, { y: 0.074, r: 0.25 })];
      parts.push(P(bx(R * 1.2, 0.002, R * 0.4), 0x3c8a3a, { y: 0.018, rz: 0, ry: 0.5, r: 0.5 }));
      const n = Math.round(R * 34);
      for (let i = 0; i < n; i++) { const a = (i / n) * TAU, rr = R * 0.62; parts.push(...nig(TOP[i % TOP.length], Math.cos(a) * rr, 0.016, Math.sin(a) * rr, -a)); }
      for (let i = 0; i < 3; i++) { const a = (i / 3) * TAU + 0.4; parts.push(P(cyl(0.02, 0.02, 0.032, 10), 0x1c2a1c, { x: Math.cos(a) * R * 0.22, y: 0.032, z: Math.sin(a) * R * 0.22 }), P(cyl(0.016, 0.016, 0.034, 10), 0xf4f1e8, { x: Math.cos(a) * R * 0.22, y: 0.032, z: Math.sin(a) * R * 0.22 })); }
      return merge(parts);
    };
    this.sushi = [];
    const okeA = okeG(0.21), okeB = okeG(0.15);
    const addS = (geo, n, cols) => {
      const im = new THREE.InstancedMesh(geo, this.mat, n); im.castShadow = true; im.receiveShadow = true; im.frustumCulled = false; this.root.add(im);
      for (let i = 0; i < n; i++) {
        if (cols) im.setColorAt(i, new THREE.Color(cols[i % cols.length]));
        const k = this.sushi.length;
        const F = { im, i, te: this.scoot.lt + 0.75 + k * 0.06 + rng() * 0.05, r: 0.9 + rng() * 1.5, w: 0.7 + rng() * 0.6, ph: rng() * TAU, inc: (rng() - 0.5) * 0.7, yo: (rng() - 0.5) * 0.9, spin: (rng() - 0.5) * 2.5, axis: V3(rng() - 0.5, 1, rng() - 0.5).normalize(),
          stack: k < 5 ? k : -1, ft: 13.22 + rng() * 0.25, fd: 0.6, e: 0.3, bmax: 0.25, lw: 0, wax: V3(1, 0, 0), lq: new THREE.Quaternion().setFromEuler(new THREE.Euler(0, rng() * TAU, 0)), _lc: V3() };
        F.fpos = (Fc, t, Pp, Qq) => this.sushiFloat(Fc, t, Pp, Qq);
        F.lcFn = (P0) => F._lc.set(P0.x, gY(P0.x, P0.z) + 0.002, P0.z);
        this.sushi.push(F);
      }
    };
    addS(okeA, 3); addS(okeB, 3);
    for (const c of [0xf08a5a, 0xc8303a, 0xf2c84a]) addS(merge(nig(c, 0, -0.02, 0)), 10);
  }
  sushiFloat(F, t, P, Q) {
    const { P: P1, Q: Q1 } = this.tmpS ?? (this.tmpS = { P: V3(), Q: new THREE.Quaternion() });
    const { v, qA } = this.tmp;
    this.floatPose(this.scoot, t, P1, Q1);
    v.copy(this.scoot.box).sub(this.scoot.pv).applyQuaternion(Q1).add(P1);          // box centre in the world
    const a = t - F.te;
    if (a <= 0) {                                                                      // still in the box (stacked tubs) or hidden
      if (F.stack >= 0 && F.stack < 3) { P.copy(v); P.y += -0.17 + F.stack * 0.08; Q.copy(Q1); }
      else P.set(0, -50, 0);
      return;
    }
    const out = sm01(a / 1.4);
    const ang = F.ph + a * F.w;
    const r = F.r * out;
    P.set(v.x + Math.cos(ang) * r, v.y + 0.15 + (F.yo + Math.sin(ang) * F.inc) * out + 0.4 * out, v.z + Math.sin(ang) * r);
    qA.setFromAxisAngle(F.axis, a * F.spin); Q.copy(qA);
  }

  // ---------------------------------------------------------------------------------------------------------- koi pond
  buildPond(rng) {
    const C = this.pondC = V3(-22, 0.035, 58), Rp = 4.0;
    const L = [];
    L.push(flipG(P(cyl(Rp, Rp, 0.52, 56, true), 0x3e3f3a, { y: 0.26, r: 0.9 })));
    L.push(P(new THREE.CircleGeometry(Rp, 56), 0x2f3329, { rx: -Math.PI / 2, y: 0.06, r: 0.5, cf: (x, y, z) => { const n = vn3(x * 2.1, 0, z * 2.1) * 0.7 + vn3(x * 7, 1, z * 7) * 0.3; return n > 0.62 ? 0x4b5a34 : n > 0.4 ? 0x34382c : 0x26282a; } }));
    const STONE = [0x8b857a, 0x7a746c, 0x9a9184, 0x6e6a62, 0xa39a8a, 0x837b70];
    const n = 24;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + (rng() - 0.5) * 0.1, s = 0.55 + rng() * 0.4;
      const sc = STONE[i % STONE.length];
      L.push(P(rock(1, i * 3.1 + 0.7, 0.42, 3), sc, { x: Math.cos(a) * (Rp + 0.35), y: 0.12, z: Math.sin(a) * (Rp + 0.35), sx: s * (1.0 + rng() * 0.5), sy: s * (0.45 + rng() * 0.25), sz: s * (0.8 + rng() * 0.3), rx: (rng() - 0.5) * 0.4, ry: -a + rng(), r: 0.88,
        cf: (x, y, z, nx, ny) => { const n = vn3(x * 3.7 + i, y * 3.7, z * 3.7); return n < 0.3 ? 0x4a4640 : ny > 0.75 && n > 0.62 ? 0x6f7a52 : sc; } }));
    }
    for (let i = 0; i < 9; i++) { const a = rng() * TAU, rr = Rp + 1.1 + rng() * 0.6, s = 0.2 + rng() * 0.25; L.push(P(rock(1, i * 7.7 + 2, 0.25), STONE[(i + 2) % STONE.length], { x: Math.cos(a) * rr, y: 0.05, z: Math.sin(a) * rr, sx: s * 1.3, sy: s * 0.5, sz: s, r: 0.9 })); }
    const pond = this.mesh(merge(L)); pond.position.copy(C); this.root.add(pond);
    // water surface + lily pads
    this.water = new THREE.Mesh(new THREE.CircleGeometry(Rp + 0.02, 64).rotateX(-Math.PI / 2), waterMaterial({ alpha: 0.42 }));
    this.water.renderOrder = 1; this.root.add(this.water);
    const pads = [];
    for (let i = 0; i < 7; i++) { const a = rng() * TAU, rr = 1.2 + rng() * 2.4, s = 0.22 + rng() * 0.18; pads.push(P(new THREE.CircleGeometry(s, 18, 0.3, TAU - 0.5), 0x4f7a32, { rx: -Math.PI / 2, ry: 0, x: Math.cos(a) * rr, z: Math.sin(a) * rr, r: 0.4, post: new THREE.Matrix4().makeRotationY(rng() * TAU) })); }
    pads.push(P(new THREE.ConeGeometry(0.09, 0.12, 8), 0xf2a6c8, { x: 1.7, y: 0.06, z: -1.1, r: 0.6, e: 0xf2a6c8, ei: 0.15 }));
    this.pads = this.mesh(merge(pads), this.mat, false); this.root.add(this.pads);
    // koi
    const koiF = (x, y, z) => smin(smin(union(0.05, ellipsoid(0, 0, 0.02, 0.085, 0.075, 0.26), ellipsoid(0, 0.012, 0.17, 0.068, 0.06, 0.1), roundCone(0, 0, -0.2, 0, 0, -0.31, 0.034, 0.014))(x, y, z),
      ellipsoid(0, 0, -0.37, 0.016, 0.085, 0.075)(x, y, z), 0.03), ellipsoid(0.085, -0.045, 0.08, 0.06, 0.016, 0.045)(Math.abs(x), y, z), 0.02);
    const koiGeo = meshSDF(koiF, { min: [-0.16, -0.11, -0.47], max: [0.16, 0.11, 0.3], res: 44 });
    const KOI = [
      (x, y, z) => (vn3(x * 9 + 1, y * 9, z * 9) > 0.52 ? 0xe2401c : 0xf6f2ea),
      (x, y, z) => (vn3(x * 8 + 5, y * 8, z * 8) > 0.6 ? 0xe24a1c : vn3(x * 7, y * 7 + 3, z * 7) > 0.45 ? 0x16161a : 0xf4f0e6),
      () => 0xe8b04a,
      (x, y, z) => (Math.hypot(x, y - 0.06, z - 0.17) < 0.05 ? 0xe2301c : 0xf6f4ee),
      () => 0xf07a2a,
    ];
    this.koi = KOI.map((cf, i) => {
      const m = this.mesh(merge([P(koiGeo, 0xffffff, { r: i === 2 ? 0.25 : 0.35, m: i === 2 ? 0.55 : 0, cf: (x, y, z) => (z > 0.21 && Math.abs(x) > 0.045 && y > 0.0 && y < 0.04 ? 0x0a0a0a : cf(x, y, z)) })]), this.mat, false);
      m.scale.setScalar(1.15 + 0.12 * (i % 3)); this.root.add(m);
      return { m, r: 1.1 + i * 0.5, w: (i % 2 ? 1 : -1) * (0.45 + 0.08 * i), ph: i * 1.7, br: 0.55 + 0.17 * i, bw: 1.1 + 0.2 * i, by: (i - 2) * 0.28 };
    });
    // the blob
    this.blobMat = waterMaterial({ alpha: 0.24, wob: 0.06, env: 2.0, color: 0x0e3a3c });
    this.blob = new THREE.Mesh(new THREE.SphereGeometry(1, 56, 36), this.blobMat); this.blob.renderOrder = 1;
    const bp = new THREE.Group(); bp.add(this.blob);
    const bpads = this.mesh(merge([0.7, 2.6, 4.4].map((a, i) => P(new THREE.CircleGeometry(0.3, 18, 0.3, TAU - 0.5), 0x4f7a32, { pre: new THREE.Matrix4().makeRotationX(-Math.PI / 2).setPosition(0, 1.0, 0), rx: 0.7 + i * 0.2, ry: a, r: 0.4 }))), this.mat, false);
    this.blob.add(bpads);
    this.blobF = this.addF(bp, { pos: [C.x, 0, C.z], y0: 0.42, cps: [V3(0, 0, 0)], lt: 6.4, ld: 3.6, H: 17, drift: [1, -2], spin: 0.0, wob: 0.0, bobA: 0.7, ph: 0.5, hop: 0.0, ft: 13.3, fd: 0.78, e: 0, bmax: 0, land: { x: C.x, z: C.z, dy: 0.39 }, lw: 0 });
    // splash droplets
    const N = 90, dg = new THREE.SphereGeometry(1, 8, 6);
    this.drops = new THREE.InstancedMesh(dg, waterMaterial({ alpha: 0.55, env: 1.8, color: 0x2a6a6a }), N); this.drops.frustumCulled = false; this.drops.renderOrder = 1; this.root.add(this.drops);
    this.dropD = [];
    for (let i = 0; i < N; i++) { const a = rng() * TAU, r0 = 1.5 + rng() * 2.5; this.dropD.push({ a, r0, vr: 1.5 + rng() * 3.5, vy: 3 + rng() * 6.5, s: 0.05 + rng() * 0.11, d: rng() * 0.08 }); }
    this.crown = new THREE.Mesh(new THREE.CylinderGeometry(1, 0.8, 1, 48, 1, true).translate(0, 0.5, 0), waterMaterial({ alpha: 0.5, env: 1.6, color: 0x3a7a7a, side: THREE.DoubleSide }));
    this.crown.renderOrder = 1; this.root.add(this.crown);
  }

  // ---------------------------------------------------------------------------------------------------------- bench + pigeon
  buildBench() {
    const L = [], iron = 0x1e2824;
    for (const s of [-1, 1]) {
      const x = s * 0.8;
      L.push(P(rb(0.06, 0.45, 0.06, 0.015), iron, { x, y: 0.225, z: 0.2, r: 0.5, m: 0.5 }));
      L.push(P(rb(0.06, 0.92, 0.06, 0.015), iron, { x, y: 0.46, z: -0.17, rx: -0.17, r: 0.5, m: 0.5 }));
      L.push(P(rb(0.05, 0.05, 0.5, 0.012), iron, { x, y: 0.425, z: 0.02, r: 0.5, m: 0.5 }));
      L.push(P(rb(0.065, 0.05, 0.52, 0.015), iron, { x: s * 0.84, y: 0.66, z: 0.03, r: 0.5, m: 0.5 }));
      L.push(P(rb(0.05, 0.22, 0.05, 0.012), iron, { x: s * 0.84, y: 0.55, z: 0.25, r: 0.5, m: 0.5 }));
      L.push(P(new THREE.TorusGeometry(0.09, 0.012, 6, 16, Math.PI), iron, { x, y: 0.3, z: 0.02, ry: Math.PI / 2, r: 0.5, m: 0.5 }));
    }
    const WOOD = [0x9a6438, 0xa86e3e, 0x8c5a32, 0x9e6a3c, 0xa0683a];
    for (let k = 0; k < 5; k++) L.push(P(rb(1.72, 0.036, 0.085, 0.012), WOOD[k], { y: 0.46, z: -0.17 + k * 0.095, r: 0.7 }));
    for (let k = 0; k < 3; k++) { const y = 0.6 + k * 0.12; L.push(P(rb(1.72, 0.085, 0.03, 0.012), WOOD[(k + 2) % 5], { y, z: -0.2 - (y - 0.5) * 0.17, rx: -0.17, r: 0.7 })); }
    const body = new THREE.Group(); body.add(this.mesh(merge(L)));
    // the pigeon: cel-shaded like the characters (it is one)
    const pg = new THREE.Group(); pg.position.set(0.48, 0.478, 0.02); pg.rotation.y = Math.PI / 2 - 0.25; pg.scale.setScalar(1.3); body.add(pg);
    const bodyF = union(0.03, ellipsoid(0, 0.13, -0.01, 0.075, 0.078, 0.13), ellipsoid(0, 0.15, 0.06, 0.068, 0.075, 0.08), roundCone(0, 0.17, 0.07, 0, 0.235, 0.1, 0.045, 0.034),
      ellipsoid(0, 0.125, -0.16, 0.042, 0.016, 0.075), ellipsoid(0.066, 0.14, -0.03, 0.022, 0.058, 0.12), ellipsoid(-0.066, 0.14, -0.03, 0.022, 0.058, 0.12));
    const pgeo = meshSDF(bodyF, { min: [-0.12, 0.03, -0.26], max: [0.12, 0.28, 0.17], res: 48 });
    const tm = toonMaterial({ color: 0xffffff, vertexColors: true, steps: 3, rimStrength: 0.8 });
    const pcol = (x, y, z) => {
      if (y > 0.16 && z > 0.03) return y > 0.2 ? (x > 0 ? 0x6f9a7c : 0x6c8c7a) : 0x8a6a9a;          // iridescent neck
      if (z < -0.12 && y < 0.15) return z < -0.2 ? 0x3a3e48 : 0x6e7484;                           // tail
      if (Math.abs(x) > 0.05 && y > 0.1) { const b = Math.abs(z + 0.02); return b > 0.035 && b < 0.055 || b > 0.085 && b < 0.105 ? 0x3c404a : 0xa9b0bf; }   // wing bars
      return y < 0.11 ? 0x9a90a0 : 0x8c94a8;
    };
    const pBody = new THREE.Mesh(P(pgeo, 0xffffff, { cf: pcol }), tm); pBody.castShadow = true; pg.add(pBody);
    const headF = union(0.01, sphere(0, 0, 0, 0.036), roundCone(0, -0.006, 0.026, 0, -0.012, 0.058, 0.009, 0.004));
    const hgeo = meshSDF(headF, { min: [-0.05, -0.05, -0.05], max: [0.05, 0.05, 0.075], res: 30 });
    const hcol = (x, y, z) => (z > 0.034 ? (z > 0.05 ? 0x3a3236 : 0xe9e4e0) : (Math.abs(x) > 0.024 && y > 0.002 && y < 0.016 && z > 0.008 && z < 0.024 ? 0xe2721e : 0x7c8296));
    this.pHead = new THREE.Mesh(P(hgeo, 0xffffff, { cf: hcol }), tm); this.pHead.position.set(0, 0.255, 0.105); pg.add(this.pHead);
    for (const s of [-1, 1]) { const ft = new THREE.Mesh(P(roundBoxGeo(), 0xd06a6a, {}), tm); ft.position.set(s * 0.03, 0.01, 0.02); pg.add(ft); }
    outline(pBody, { px: 1.4 }); outline(this.pHead, { px: 1.4 });
    this.bench = this.addF(body, { pv: [0, 0.45, 0], pos: [-9, 0, 70], yaw: 0.18, cps: this.boxCps(-0.9, 0, -0.32, 0.9, 0.95, 0.32),
      lt: 6.0, ld: 3.4, H: 25, drift: [-13, 10], spin: 0.11, axis: [0.05, 1, 0.1], wob: 0.14, ph: 2.2, bobA: 0.6, ft: 13.32, fd: 0.75, e: 0.25, bmax: 0.35,
      land: { x: -29, z: 87, yaw: 0.3 }, lw: 0.04 });
  }

  // ---------------------------------------------------------------------------------------------------------- the little house
  buildHouse(rng) {
    const L = [], plaster = 0xeee6d6, wood = 0x4b3324, woodL = 0x80583a, tile = 0x3b4150, tileD = 0x2e333e;
    const HX = 7.4, HZ = 6.4, ox = -1.3, oz = -0.9, wallTop = 0.45 + 2.7, gableH = 2.1, ridge = wallTop + gableH;
    const PX = 13, PZ = 10.5;
    // plot: lawn + gravel + slab + soil chunk with roots
    const lawn = (x, z) => { const n = vn3(x * 0.9, 0, z * 0.9) * 0.6 + vn3(x * 3.3, 2, z * 3.3) * 0.4; if (z > oz + HZ / 2 && Math.abs(x - 1.2) < 1.2 + (z - 2.3) * 0.25) return n > 0.5 ? 0xb3ab9c : 0x9c9586; return n > 0.62 ? 0x7a9446 : n > 0.4 ? 0x5f7c3a : 0x4d6a32; };
    L.push(P(new THREE.PlaneGeometry(PX - 0.1, PZ - 0.1, 26, 21), 0x5d7b3c, { rx: -Math.PI / 2, y: 0.005, r: 0.95, cf: (x, y, z) => lawn(x, z) }));
    L.push(P(rb(PX, 0.4, PZ, 0.1), 0x5a4030, { y: -0.2, r: 0.95, cf: (x, y, z, nx, ny) => (ny > 0.6 ? 0x5d7b3c : y > -0.08 ? 0x4e6a34 : 0x5a4030) }));
    const chunk = (x, y, z) => {
      const k = clamp(1 + y / 4.3), s = Math.pow(k, 0.55);
      const hx = 6.3 * s + 0.15, hz = 5.0 * s + 0.15, rr = Math.min(1.2, hx * 0.5, hz * 0.5);
      const qx = Math.abs(x) - hx + rr, qz = Math.abs(z) - hz + rr;
      const d2 = Math.hypot(Math.max(qx, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qz), 0) - rr;
      let d = Math.max(d2 * 0.85, -y - 4.3, y + 0.25);
      d += (vn3(x * 0.55, y * 0.55, z * 0.55) - 0.5) * 1.3 + (vn3(x * 1.6 + 3, y * 1.6, z * 1.6) - 0.5) * 0.45;
      return d;
    };
    const cg = meshSDF(chunk, { min: [-7.4, -5.2, -6.2], max: [7.4, 0.0, 6.2], res: 56 });
    L.push(P(cg, 0x5a4030, { r: 0.95, cf: (x, y, z) => { const n = vn3(x * 1.3, y * 1.3, z * 1.3); if (n > 0.66) return 0x7d776c; const k = clamp(-y / 4); return k < 0.15 ? 0x6b4c34 : k < 0.5 ? 0x553a28 : 0x3f2c20; } }));
    for (let i = 0; i < 16; i++) {
      const a = rng() * TAU, rr = 1.5 + rng() * 3.5, x0 = Math.cos(a) * rr, z0 = Math.sin(a) * rr * 0.8, y0 = -1 - rng() * 2.4;
      const pts = [V3(x0, y0, z0), V3(x0 + (rng() - 0.5) * 0.8, y0 - 0.6 - rng() * 0.6, z0 + (rng() - 0.5) * 0.8), V3(x0 + (rng() - 0.5) * 1.4, y0 - 1.3 - rng(), z0 + (rng() - 0.5) * 1.4)];
      L.push(P(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 8, 0.03 + rng() * 0.04, 5), 0x8a6a48, { r: 0.9 }));
    }
    L.push(P(cyl(0.06, 0.06, 1.4, 10, true), 0x9aa0a6, { x: 1.2, y: -2.2, z: 0.6, rx: 0.4, r: 0.4 }));
    L.push(P(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V3(-2, -1.5, 1), V3(-2.3, -2.8, 1.3), V3(-1.8, -3.9, 0.9)]), 10, 0.025, 5), 0x111111, { r: 0.5 }));
    // house body
    L.push(P(rb(HX + 0.25, 0.45, HZ + 0.25, 0.03), 0xb7b1a6, { x: ox, y: 0.225, z: oz, r: 0.9 }));
    L.push(P(rb(HX, 2.7, HZ, 0.04), plaster, { x: ox, y: 0.45 + 1.35, z: oz, r: 0.9 }));
    const tri = new THREE.Shape(); tri.moveTo(-HX / 2, 0); tri.lineTo(HX / 2, 0); tri.lineTo(0, gableH); tri.closePath();
    L.push(P(new THREE.ExtrudeGeometry(tri, { depth: HZ, bevelEnabled: false }).translate(0, 0, -HZ / 2), plaster, { x: ox, y: wallTop, z: oz, r: 0.9 }));
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) L.push(P(rb(0.16, 2.7, 0.16, 0.02), wood, { x: ox + sx * HX / 2, y: 1.8, z: oz + sz * HZ / 2, r: 0.7 }));
    for (const sz of [-1, 1]) L.push(P(rb(HX + 0.1, 0.16, 0.12, 0.02), wood, { x: ox, y: wallTop - 0.05, z: oz + sz * (HZ / 2 + 0.01), r: 0.7 }));
    for (const sx of [-1, 1]) L.push(P(rb(0.12, 0.16, HZ + 0.1, 0.02), wood, { x: ox + sx * (HX / 2 + 0.01), y: wallTop - 0.05, z: oz, r: 0.7 }));
    // roof: two slabs, tile rows, ridge, barge boards
    const th = Math.atan2(gableH, HX / 2), over = 0.65, half = HX / 2 + over, slope = half / Math.cos(th);
    for (const s of [-1, 1]) {
      const cx = ox + s * half / 2, cy0 = ridge - (half / 2) * Math.tan(th) + 0.12;
      const nx = s * Math.sin(th), ny = Math.cos(th);
      L.push(P(rb(slope + 0.05, 0.16, HZ + 1.3, 0.03), tile, { x: cx, y: cy0, z: oz, rz: -s * th, r: 0.45, m: 0.1 }));
      for (let k = 0; k < 24; k++) { const zz = -HZ / 2 - 0.6 + 0.2 + k * 0.32; if (zz > HZ / 2 + 0.6) break; L.push(P(cyl(0.075, 0.075, slope, 6), k % 2 ? tile : 0x353b48, { pre: ROTZ90, x: cx + nx * 0.09, y: cy0 + ny * 0.09, z: oz + zz, rz: -s * th, r: 0.4, m: 0.12 })); }
      for (const sz of [-1, 1]) L.push(P(rb(slope + 0.1, 0.28, 0.08, 0.02), wood, { x: cx - nx * 0.06, y: cy0 - ny * 0.06, z: oz + sz * (HZ / 2 + 0.68), rz: -s * th, r: 0.7 }));
      L.push(P(cyl(0.05, 0.05, HZ + 1.4, 8), 0x8c9096, { rx: Math.PI / 2, x: ox + s * (half + 0.03), y: wallTop - 0.08 - (over) * Math.tan(th) + 0.05, z: oz, r: 0.4, m: 0.6 }));
    }
    L.push(P(cyl(0.2, 0.2, HZ + 1.45, 10), tileD, { rx: Math.PI / 2, x: ox, y: ridge + 0.16, z: oz, r: 0.4 }));
    for (const sz of [-1, 1]) L.push(P(rb(0.5, 0.5, 0.28, 0.06), tileD, { x: ox, y: ridge + 0.22, z: oz + sz * (HZ / 2 + 0.72), r: 0.4 }));
    L.push(P(cyl(0.025, 0.025, 1.7, 6), 0x9a9ea4, { x: ox, y: ridge + 1.0, z: oz - 2.0, m: 0.7, r: 0.4 }));
    for (let k = 0; k < 3; k++) L.push(P(cyl(0.012, 0.012, 1.0 - k * 0.2, 5), 0x9a9ea4, { x: ox, y: ridge + 1.3 + k * 0.22, z: oz - 2.0, rx: Math.PI / 2, m: 0.7 }));
    // front (+z): sliding door, window, canopy, vent, flower box
    const fz = oz + HZ / 2;
    const dx = ox + 1.75;
    L.push(P(rb(1.8, 2.2, 0.14, 0.02), wood, { x: dx, y: 0.45 + 1.1, z: fz + 0.03, r: 0.7 }));
    for (const s of [-1, 1]) {
      L.push(P(bx(0.76, 1.98, 0.06), 0xf2e6cc, { x: dx + s * 0.4, y: 0.45 + 1.08, z: fz + 0.09, e: 0xffc68a, ei: 1.5, r: 0.5 }));
      for (let k = 0; k < 5; k++) L.push(P(bx(0.76, 0.035, 0.03), wood, { x: dx + s * 0.4, y: 0.62 + k * 0.4, z: fz + 0.13 }));
      L.push(P(bx(0.035, 1.98, 0.03), wood, { x: dx + s * 0.4, y: 0.45 + 1.08, z: fz + 0.13 }));
    }
    L.push(P(rb(2.3, 0.08, 0.95, 0.02), tile, { x: dx, y: 2.85, z: fz + 0.45, rx: 0.14, r: 0.45 }));
    for (const s of [-1, 1]) L.push(P(bx(0.05, 0.05, 0.9), wood, { x: dx + s * 1.0, y: 2.7, z: fz + 0.42, rx: -0.5 }));
    const wx = ox - 1.75;
    L.push(P(rb(1.7, 1.25, 0.12, 0.02), wood, { x: wx, y: 1.95, z: fz + 0.03, r: 0.7 }));
    L.push(P(bx(1.52, 1.08, 0.04), 0xf4ecd8, { x: wx, y: 1.95, z: fz + 0.08, e: 0xffd9a0, ei: 1.15, r: 0.5 }));
    for (let k = 1; k < 4; k++) L.push(P(bx(0.025, 1.08, 0.02), wood, { x: wx - 0.76 + k * 0.38, y: 1.95, z: fz + 0.11 }));
    for (let k = 1; k < 4; k++) L.push(P(bx(1.52, 0.025, 0.02), wood, { x: wx, y: 1.41 + k * 0.27, z: fz + 0.11 }));
    L.push(P(rb(1.5, 0.22, 0.28, 0.02), woodL, { x: wx, y: 1.2, z: fz + 0.2, r: 0.7 }));
    for (let k = 0; k < 9; k++) L.push(P(sph(0.07, 8, 6), [0xe8506a, 0xf2a0c0, 0xf4f0ea, 0xe86a3a][k % 4], { x: wx - 0.65 + k * 0.16, y: 1.36, z: fz + 0.2 + (k % 2) * 0.06, r: 0.6, e: 0x000000 }));
    L.push(P(bx(0.7, 0.4, 0.06), 0x2a2a2c, { x: ox, y: wallTop + 0.8, z: fz + 0.02 }));
    for (let k = 0; k < 4; k++) L.push(P(bx(0.66, 0.03, 0.05), 0x8a8a86, { x: ox, y: wallTop + 0.66 + k * 0.09, z: fz + 0.06, rx: 0.5 }));
    // sides + back
    for (const s of [-1, 1]) {
      const sxp = ox + s * (HX / 2 + 0.02);
      for (const zz of [-1.4, 1.5]) {
        L.push(P(rb(0.12, 1.15, 1.4, 0.02), wood, { x: sxp, y: 1.9, z: oz + zz, r: 0.7 }));
        const lit = (s > 0) !== (zz > 0);
        L.push(P(bx(0.04, 0.98, 1.24), lit ? 0xf4ecd8 : 0x1a2028, { x: sxp + s * 0.04, y: 1.9, z: oz + zz, e: lit ? 0xffd090 : null, ei: 1.0, r: lit ? 0.5 : 0.08 }));
        L.push(P(bx(0.03, 0.98, 0.025), wood, { x: sxp + s * 0.07, y: 1.9, z: oz + zz }));
      }
    }
    L.push(P(rb(0.3, 0.55, 0.8, 0.03), 0xdcdedb, { x: ox + HX / 2 + 0.2, y: 0.75, z: oz + 0.0, r: 0.5 }));
    L.push(P(cyl(0.2, 0.2, 0.02, 18), 0x2a2c2e, { x: ox + HX / 2 + 0.36, y: 0.75, z: oz + 0.05, rz: Math.PI / 2, r: 0.6 }));
    L.push(P(bx(0.7, 0.5, 0.05), 0xdfe6e8, { x: ox + 1.6, y: 2.2, z: oz - HZ / 2 - 0.02, r: 0.3 }));
    // garden: stepping stones, fence, laundry pole, lantern, mailbox
    for (const [x, z] of [[2.6, 4.6], [2.1, 3.9], [1.3, 3.3], [0.6, 2.75]]) L.push(P(cyl(0.3, 0.32, 0.07, 14), 0x9c978d, { x, y: 0.03, z, sx: 1.15, r: 0.85 }));
    const fenceRun = (x0, z0, x1, z1, gap) => {
      const len = Math.hypot(x1 - x0, z1 - z0), ang = Math.atan2(x1 - x0, z1 - z0), n = Math.floor(len / 0.24);
      for (let i = 0; i <= n; i++) {
        const k = i / n, x = lerp(x0, x1, k), z = lerp(z0, z1, k);
        if (gap && x > gap[0] && x < gap[1]) continue;
        L.push(P(bx(0.11, 1.0 + 0.04 * Math.sin(i * 2.7), 0.022), [0x8a603e, 0x7c5636, 0x946a44][i % 3], { x, y: 0.5, z, ry: ang + Math.PI / 2, r: 0.8 }));
        if (i % 6 === 0) L.push(P(bx(0.08, 1.12, 0.08), wood, { x, y: 0.56, z, ry: ang, r: 0.8 }));
      }
      for (const y of [0.28, 0.78]) L.push(P(bx(0.04, 0.05, len), woodL, { x: (x0 + x1) / 2, y, z: (z0 + z1) / 2, ry: ang, r: 0.8 }));
    };
    fenceRun(-6.35, 5.1, 6.35, 5.1, [1.8, 3.3]); fenceRun(-6.35, -5.1, -6.35, 5.1); fenceRun(6.35, -5.1, 6.35, 5.1); fenceRun(-6.35, -5.1, 6.35, -5.1);
    for (const z of [-1.0, 1.7]) { L.push(P(cyl(0.03, 0.03, 1.95, 8), 0xb8bcc0, { x: 4.4, y: 0.975, z, m: 0.6, r: 0.4 })); L.push(P(cyl(0.02, 0.02, 0.7, 6), 0xb8bcc0, { x: 4.4, y: 1.9, z, rz: Math.PI / 2, m: 0.6 })); }
    for (const x of [4.1, 4.7]) L.push(P(cyl(0.016, 0.016, 2.8, 6), 0xd6d8da, { x, y: 1.9, z: 0.35, rx: Math.PI / 2, m: 0.5, r: 0.35 }));
    const LAUND = [[0x6aa8e8, 0.55, 0.7, -0.55], [0xf4f1ea, 0.5, 0.9, 0.1], [0xf2c94c, 0.42, 0.6, 0.65], [0xe86a6a, 0.3, 0.4, 1.15], [0x5a8a5a, 0.55, 0.65, -0.05]];
    LAUND.forEach(([col, w, h, z], i) => L.push(P(rb(0.02, h, w, 0.008), col, { x: i < 4 ? 4.1 : 4.7, y: 1.9 - h / 2, z, r: 0.85 })));
    L.push(P(rb(0.42, 0.18, 0.42, 0.02), 0x8e8a82, { x: -2.2, y: 0.09, z: 4.0, r: 0.9 }));
    L.push(P(cyl(0.09, 0.11, 0.5, 8), 0x8e8a82, { x: -2.2, y: 0.43, z: 4.0, r: 0.9 }));
    L.push(P(rb(0.36, 0.3, 0.36, 0.02), 0x9a958c, { x: -2.2, y: 0.83, z: 4.0, r: 0.9 }));
    L.push(P(bx(0.18, 0.16, 0.37), 0xffd28a, { x: -2.2, y: 0.83, z: 4.0, e: 0xffb860, ei: 1.2 }));
    L.push(P(new THREE.ConeGeometry(0.36, 0.26, 4), 0x8a857c, { x: -2.2, y: 1.11, z: 4.0, ry: Math.PI / 4, r: 0.9 }));
    L.push(P(cyl(0.035, 0.035, 1.1, 6), 0x4a4a4a, { x: 3.6, y: 0.55, z: 5.0 }));
    L.push(P(rb(0.3, 0.36, 0.22, 0.03), 0xc8262c, { x: 3.6, y: 1.25, z: 5.0, r: 0.35 }));
    const body = new THREE.Group(); body.add(this.mesh(merge(L)));
    const fol = [];
    try {
      fol.push([makeTree({ kind: 'pine', height: 3.4, seed: 7 }), 4.9, -3.1, 0]);
      fol.push([makeTree({ kind: 'broadleaf', height: 3.3, seed: 12 }), 5.2, 3.7, 1]);
      fol.push([makeBush({ kind: 'hydrangea', size: 0.95, seed: 3, color: 'blue' }), -3.4, 4.25, 0]);
      fol.push([makeBush({ kind: 'hydrangea', size: 0.9, seed: 5, color: 'purple' }), -4.9, 4.2, 0]);
      fol.push([makeBush({ kind: 'potted', size: 0.7, seed: 2 }), -0.5, 2.75, 0]);
      fol.push([makeBush({ kind: 'potted', size: 0.65, seed: 9, plant: 'flowers' }), 1.25, 2.85, 0]);
      fol.push([makeBush({ kind: 'bush', size: 1.0, seed: 4 }), -5.6, -4.3, 0]);
    } catch (e) { console.log('[debris_b] foliage failed: ' + e.message); }
    for (const [g, x, z] of fol) { g.position.set(x, 0, z); g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }); body.add(g); }
    // contact points (house frame): the ridge ends and the eave corners
    const cps = [V3(ox, ridge + 0.36, oz - HZ / 2 - 0.85), V3(ox, ridge + 0.36, oz + HZ / 2 + 0.85)];
    for (const s of [-1, 1]) for (const sz of [-1, 1]) cps.push(V3(ox + s * (half + 0.1), wallTop - 0.1, oz + sz * (HZ / 2 + 0.75)));
    const H = LAYOUT.house;
    this.house = this.addF(body, { pv: [ox, 0.8, oz], pos: [HOUSE0.x, 0, HOUSE0.z], y0: 0.3, yaw: HOUSE0.yaw, cps,
      lt: 7.5, ld: 4.6, H: 30, drift: [H[0] - HOUSE0.x + 1.5, H[2] - HOUSE0.z + 2], ph: 1.1, bobA: 0.8, wob: 0.05, hop: 0.06, axis: [0.25, 0.15, 1],
      spinFn: (t) => Math.PI * 0.86 * sm01((t - 8.4) / 4.6),
      ft: T.landed - 0.95, fd: 0.95, e: 0.08, bmax: 0.35, land: { x: H[0], z: H[2], yaw: 0.05, rz: Math.PI - 0.11 }, lw: 0.1, wax: [0, 0, 1] });
    // landing dust (sprites reusing the smoke look)
    const N = 22, base = new Float32Array(N * 4);
    for (let i = 0; i < N; i++) { const a = (i / N) * TAU + rng() * 0.3; base.set([Math.cos(a), Math.sin(a), 0.6 + rng() * 0.8, rng()], i * 4); }
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    g.setAttribute('aD', new THREE.InstancedBufferAttribute(base, 4)); g.instanceCount = N;
    this.dustU = { uC: { value: V3(H[0], 0, H[2]) }, uAge: { value: -1 }, uTime: { value: 0 } };
    const dm = new THREE.ShaderMaterial({ uniforms: this.dustU, transparent: true, depthWrite: false, premultipliedAlpha: true,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
      vertexShader: /* glsl */`attribute vec4 aD; uniform vec3 uC; uniform float uAge; varying vec2 vUv; varying float vK; varying float vS;
        void main(){ float a = max(uAge, 0.0); float k = 1.0 - exp(-a * 2.8);
          vec3 c = uC + vec3(aD.x * (5.0 + 4.5 * k * aD.z), 0.5 + 1.4 * k * aD.z, aD.y * (4.2 + 3.8 * k * aD.z));
          float size = (0.9 + 2.0 * k) * aD.z * step(0.0, uAge);
          vec4 mv = modelViewMatrix * vec4(c, 1.0); mv.xy += position.xy * size; gl_Position = projectionMatrix * mv;
          vUv = position.xy; vK = a; vS = aD.w; }`,
      fragmentShader: /* glsl */`uniform float uTime; varying vec2 vUv; varying float vK; varying float vS; ${NOISE}
        void main(){ float r = length(vUv); if (r > 1.0) discard; float n = dbN2(vUv * 2.4 + vS * 13.0 + vK * 0.6);
          float a = smoothstep(1.0, 0.2, r + (n - 0.5) * 0.7) * (1.0 - smoothstep(0.1, 1.3, vK)) * 0.42;
          gl_FragColor = vec4(mix(vec3(0.5, 0.42, 0.36), vec3(0.78, 0.66, 0.56), n) * a, a); }` });
    const dust = new THREE.Mesh(g, dm); dust.frustumCulled = false; dust.renderOrder = 3; this.root.add(dust);
  }

  // ---------------------------------------------------------------------------------------------------------- slabs + rocks
  buildRocks(rng) {
    const slab = (k) => {
      const ax = 0.5 + 0.25 * h3(k, 1, 2), az = 0.42 + 0.2 * h3(k, 3, 4), ay = 0.17 + 0.08 * h3(k, 5, 6);
      const f = (x, y, z) => Math.max(roundBox(0, 0, 0, ax, ay, az, 0.04)(x, y, z) + (vn3(x * 3.1 + k * 7, y * 3.1, z * 3.1) - 0.5) * 0.24 + (vn3(x * 7 + k, y * 7, z * 7) - 0.5) * 0.08, y - ay);
      const g = meshSDF(f, { min: [-ax - 0.3, -ay - 0.3, -az - 0.3], max: [ax + 0.3, ay + 0.04, az + 0.3], res: 26 });
      return P(g, 0x8c867c, { r: 0.9, cf: (x, y, z, nx, ny) => { if (y > ay - 0.035 && ny > 0.6) { const jx = Math.abs(((x + 5) * 2.2) % 1 - 0.5), jz = Math.abs(((z + 5) * 2.2) % 1 - 0.5); return jx > 0.46 || jz > 0.46 ? 0x55514b : (h3(Math.floor(x * 2.2), k, Math.floor(z * 2.2)) > 0.5 ? 0x8f887d : 0x837c72); } return y < -ay * 0.2 ? 0x5b4636 : 0x8a847a; } });
    };
    const boulder = (k) => P(rock(0.5, k * 5.3, 0.32, 3), 0x7c766c, { r: 0.85, cf: (x, y, z) => (vn3(x * 3 + k, y * 3, z * 3) > 0.55 ? 0x8e887d : 0x6c665e) });
    const geos = [slab(1), slab(2), slab(3), boulder(4), boulder(5)];
    const per = [20, 20, 18, 10, 10];
    this.rocks = [];
    const pool = this.segs.filter((g) => g.sa > 4 && g.sa < 75);
    geos.forEach((geo, vi) => {
      const im = new THREE.InstancedMesh(geo, this.mat, per[vi]); im.castShadow = true; im.receiveShadow = true; im.frustumCulled = false; this.root.add(im);
      for (let i = 0; i < per[vi]; i++) {
        let x = 0, z = 0, s = 0, tries = 0;
        do { const g = pool[Math.floor(rng() * pool.length)], h = rng(), off = (rng() - 0.5) * 3; const dx = g.bz - g.az, dz = -(g.bx - g.ax), l = Math.hypot(dx, dz) || 1; x = lerp(g.ax, g.bx, h) + dx / l * off; z = lerp(g.az, g.bz, h) + dz / l * off; s = lerp(g.sa, g.sb, h); tries++; }
        while (tries < 30 && (Math.hypot(x, z - 31) < 13 || Math.hypot(x - 62, z - 70) < 22 || z < 4 || Math.hypot(x - this.pondC.x, z - this.pondC.z) < 6 || Math.hypot(x - HOUSE0.x, z - HOUSE0.z) < 9));
        const sc = vi >= 3 ? 0.7 + rng() * 2.2 : 0.8 + Math.pow(rng(), 1.6) * 3.4;
        const tE = this.tReach(s);
        const H = 3 + Math.pow(rng(), 1.4) * 62;
        const out = V3(x, 0, z - 31).normalize();
        const drift = 2 + rng() * 7;
        const yaw = rng() * TAU;
        const F = { im, i, sc, tE, c0: V3(x, gY(x, z) + 0.12 * sc, z), q0: new THREE.Quaternion().setFromEuler(new THREE.Euler((rng() - 0.5) * 0.7, yaw, (rng() - 0.5) * 0.7)),
          lt: Math.max(5.65, tE + 0.35) + rng() * 1.1, ld: 1.8 + rng() * 1.8, rt: tE, hop: 0.05 * sc, H, dx: out.x * drift, dz: out.z * drift, bobA: 0.3 + rng() * 0.6, bobW: 0.8 + rng() * 0.9, ph: rng() * TAU,
          spin: 0.25 + rng() * 1.1, spinFn: null, axis: V3(rng() - 0.5, rng() - 0.5, rng() - 0.5).normalize(), wob: 0.0,
          ft: 13.2 + rng() * 0.32, fd: 0.5 + H / 140, e: 0.3, bmax: 0.5, lw: 0.04, wax: V3(1, 0, 0).applyAxisAngle(V3(0, 1, 0), rng() * TAU),
          lq: new THREE.Quaternion().setFromEuler(new THREE.Euler(rng() < 0.3 ? Math.PI : 0, rng() * TAU, 0)) };
        F.lc = V3(x + out.x * drift * 0.95 + (rng() - 0.5) * 2, gY(x, z) + 0.2 * sc, z + out.z * drift * 0.95 + (rng() - 0.5) * 2);
        if (vi >= 3) F.lc.y = gY(x, z) + 0.36 * sc;
        this.rocks.push(F);
      }
    });
  }

  // ---------------------------------------------------------------------------------------------------------- per frame
  update(t, S) {
    const { P, Q, m, s, v, w, qA } = this.tmp;
    // cracks + smoke
    const reach = t < T.roar ? 0 : keys(REACH, t);
    const U = this.crackU;
    U.uReach.value = reach; U.uTime.value = t;
    U.uOpen.value = t < T.roar ? 0 : 0.35 + 0.65 * smooth(4.8, 11.5, t);
    U.uGlow.value = Math.pow(S.power, 0.7) * (1 + 0.8 * S.goldFlash);
    U.uEmber.value = smooth(T.hit, T.hit + 0.8, t) * (0.25 + 0.75 * Math.exp(-Math.max(0, t - 13.6) * 0.35));
    U.uHole.value = smooth(this.house.lt + 0.2, this.house.lt + 1.2, t);
    const SU = this.smokeU; SU.uTime.value = t; SU.uReach.value = reach; SU.uGlow.value = S.power; SU.uDens.value = t < T.roar ? 0 : (0.35 + 0.65 * smooth(5, 8, t)) * (1 - 0.7 * smooth(12.8, 14.5, t));
    // props
    for (const F of this.F) this.place(F, t);
    // the car alarm: set off by the meteor impact, never stops
    const al = this.alarm.car.userData;
    const on = t > T.impact + 0.12 ? ((t * 1.9) % 1 < 0.5 ? 1 : 0.04) : 0;
    al.setHazard(on); al.setLights(on * 0.9);
    for (const F of this.cars) if (F !== this.alarm) { F.car.userData.setLights(t > T.impact ? 0.0 : 0.0); F.car.userData.setBrake(t > T.impact && t < F.lt ? 1 : 0); }
    // pigeon: looks around, unbothered
    const hy = Math.sin(t * 1.7 + 0.4), hk = Math.sign(hy) * Math.pow(Math.abs(hy), 0.25);
    this.pHead.rotation.set(0.15 * Math.sin(t * 3.1) * smooth(5.8, 6.4, t), 0.55 * hk, 0);
    // booth handset floats on its cord
    {
      const f = smooth(this.booth.lt + 0.5, this.booth.lt + 2.0, t) * (1 - smooth(this.booth.ft, this.booth.ft + 0.3, t));
      const hx = 0.12 + 0.18 * Math.sin(t * 1.1) * f, hy2 = 1.3 + 0.35 * f + 0.12 * Math.sin(t * 0.8 + 1) * f, hz = -0.27 + 0.32 * f + 0.06 * Math.sin(t * 1.4) * f;
      this.handset.position.set(f > 0.001 ? hx : 0.0, f > 0.001 ? hy2 : 1.52, f > 0.001 ? hz : -0.3);
      this.handset.rotation.set(f * (0.6 + t * 0.7), f * Math.sin(t * 0.9) * 1.2, f * 0.4 * Math.sin(t * 1.3));
      if (f <= 0.001) this.handset.rotation.set(0, 0, 0);
      const a0 = v.set(-0.11, 1.22, -0.27), b0 = w.copy(this.handset.position).add(V3(0, -0.02, 0).applyEuler(this.handset.rotation));
      const d = b0.clone().sub(a0), len = Math.max(0.02, d.length());
      this.cord.position.copy(a0); this.cord.quaternion.setFromUnitVectors(V3(0, 1, 0), d.normalize()); this.cord.scale.set(1, len, 1);
    }
    // scooter box lid pops open
    const lo = this.scoot.lt + 0.35;
    const lk = t < lo ? 0 : 1 - Math.exp(-(t - lo) * 7) * Math.cos((t - lo) * 16);
    this.lid.rotation.x = -1.95 * clamp(lk, 0, 1.15) * (1 - smooth(this.scoot.ft + 0.3, this.scoot.ft + 0.7, t) * 0.0);
    // cans + sushi (instanced mini-floaters)
    for (let i = 0; i < this.cans.list.length; i++) { const F = this.cans.list[i]; this.pose(F, t, P, Q); s.setScalar(t < F.te ? 0 : 1); m.compose(P, Q, s); this.cans.im.setMatrixAt(i, m); }
    this.cans.im.instanceMatrix.needsUpdate = true;
    for (const F of this.sushi) { this.pose(F, t, P, Q); s.setScalar(P.y < -10 ? 0 : 1); m.compose(P, Q, s); F.im.setMatrixAt(F.i, m); F.im.instanceMatrix.needsUpdate = true; }
    // slabs + rocks: pushed out of the opening cracks, lifted, dropped
    for (const F of this.rocks) {
      this.pose(F, t, P, Q);
      const em = smooth(F.tE, F.tE + 0.5, t);
      if (t < F.lt + 0.5) P.y -= (1 - em) * F.sc * 0.55;
      s.setScalar(t < F.tE - 0.05 ? 0 : F.sc); m.compose(P, Q, s); F.im.setMatrixAt(F.i, m); F.im.instanceMatrix.needsUpdate = true;
    }
    // koi pond: water level, the blob, koi, splash
    this.updatePond(t, S);
    // house landing dust
    const hl = t - T.landed;
    this.dustU.uAge.value = hl > 0 && hl < 2.2 ? hl : -1;
    this.dustU.uC.value.copy(this.house.lc).setY(0);
  }

  updatePond(t, S) {
    const F = this.blobF, C = this.pondC, { P, Q, m, s, qA, v } = this.tmp;
    const ts = this.pose(F, t, P, Q);
    const form = smooth(F.lt - 0.15, F.lt + 0.9, t);
    const landed = ts > 0;
    const lvl0 = 0.42;
    const level = landed ? lvl0 : lerp(lvl0, 0.075, form);
    this.water.position.set(C.x, C.y + level, C.z); this.pads.position.set(C.x, C.y + level + 0.003, C.z);
    this.blobMat.userData.U.uT.value = t;
    const Rb = 2.25;
    this.blob.visible = form > 0.001 && !(landed && ts > 0.22);
    if (this.blob.visible) {
      const up = clamp((t - F.lt) / F.ld);
      const stretch = 1 + 0.4 * Math.sin(Math.PI * clamp(up * 1.3)) * (1 - (landed ? 1 : 0));
      let sx = lerp(4.0, Rb, form), sy = lerp(0.1, Rb, form) * stretch, sz = sx;
      if (ts < 0 && t > F.ft) { const k = clamp((t - F.ft) / 0.5); sy *= 1 + 0.35 * k; sx *= 1 - 0.12 * k; sz = sx; }
      if (landed) { const k = clamp(ts / 0.22); sy = lerp(Rb * 0.7, 0.05, k); sx = sz = lerp(Rb * 1.3, 4.1, k); }
      this.blob.scale.set(sx / Rb * Rb, sy, sz);
      this.blob.parent.position.y += form < 1 ? (1 - form) * -0.3 : 0;
      this.blobMat.userData.U.uWob.value = 0.05 + 0.05 * (1 - form);
    }
    // koi: circling in the pond, or inside the blob
    const inBlob = form * (landed ? 0 : 1);
    const bc = F.pivot.position;
    this.koi.forEach((K, i) => {
      const flop = i === 3 && landed;
      const ap = K.ph + t * K.w, ab = K.ph * 2 + t * K.bw * Math.sign(K.w);
      const px = C.x + Math.cos(ap) * K.r, pz = C.z + Math.sin(ap) * K.r, py = C.y + level - 0.2;
      const bx2 = bc.x + Math.cos(ab) * K.br, bz2 = bc.z + Math.sin(ab) * K.br, by2 = bc.y + K.by + 0.25 * Math.sin(t * 1.3 + i);
      const k = sm01(clamp((inBlob - i * 0.08) / 0.6));
      let x = lerp(px, bx2, k), y = lerp(py, by2, k), z = lerp(pz, bz2, k);
      let yaw = -(lerp(ap, ab, k)) + (K.w > 0 ? 0 : Math.PI) + 0.25 * Math.sin(t * 9 + i);
      let roll = 0, pitch = 0;
      if (flop) {           // thrown out by the splash: lands on the paving and flops
        const a = ts, T1 = 0.55;
        const sx2 = C.x + 5.4, sz2 = C.z + 2.2;
        if (a < T1) { const q = a / T1; x = lerp(C.x + 1.2, sx2, q); z = lerp(C.z, sz2, q); y = C.y + 0.4 + 5.5 * q * (1 - q) * 2; roll = q * 7; }
        else { const b = a - T1; x = sx2; z = sz2; y = C.y + 0.08 + Math.abs(Math.sin(b * 8.5)) * 0.32 * Math.exp(-b * 0.25); roll = Math.PI / 2 + 0.6 * Math.sin(b * 8.5); yaw = 0.8; pitch = 0.3 * Math.sin(b * 17); }
      }
      K.m.position.set(x, y, z); K.m.rotation.set(pitch, yaw, roll, 'YXZ');
      K.m.visible = !(form > 0.98 && !landed && k < 0.02);
    });
    // splash: crown + droplets right after the blob lands back
    const sa = landed ? ts : -1;
    const ck = sa >= 0 && sa < 0.9;
    this.crown.visible = ck;
    if (ck) { const k = sa / 0.9; this.crown.position.set(C.x, C.y + 0.3, C.z); this.crown.scale.set(3.6 + 2.2 * k, 2.4 * Math.sin(Math.PI * Math.min(1, k * 1.2)) + 0.01, 3.6 + 2.2 * k); }
    for (let i = 0; i < this.dropD.length; i++) {
      const d = this.dropD[i], a = sa - d.d;
      let sc = 0;
      if (a > 0) {
        const y = 0.4 + d.vy * a - 4.9 * a * a;
        if (y > 0.05) { const r = d.r0 + d.vr * a; P.set(C.x + Math.cos(d.a) * r, C.y + y, C.z + Math.sin(d.a) * r); sc = d.s * (1 - 0.3 * a); }
      }
      s.setScalar(Math.max(0, sc)); m.compose(P, Q.identity(), s); this.drops.setMatrixAt(i, m);
    }
    this.drops.instanceMatrix.needsUpdate = true;
  }
}

function roundBoxGeo() { return new RoundedBoxGeometry(0.018, 0.02, 0.045, 1, 0.006); }