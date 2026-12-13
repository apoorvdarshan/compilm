// Debris: everything that floats around the ape during the power-up and falls back down, plus the glowing gold ground
// cracks that radiate from his feet. Every pose is a closed-form function of film time t (no state between frames):
//   rest (parked cars, lamps, two little houses, vending machines)  ->  tremble with the aura (5.0)
//   -> lift, staggered (5.6+), slow tumble, bob, drift outward, a jolt at the gold flash (8.4)
//   -> drop with film gravity (T.fall), slerp into a resting pose, a small bounce; house #1 lands upside down at LAYOUT.house.
import * as THREE from 'three';
import { mergeGeometries, mergeVertices, toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { makeCar } from '../props/vehicles.js';
import { LAYOUT, T, clamp, smooth, lerp } from '../story.js';

const AX = LAYOUT.ape[0], AZ = LAYOUT.ape[2];
const GRAV = 20;                                                    // film gravity (m/s²) of the float phase and the little house's drop
const GF = 34;                                                      // the debris rain after the hit: heavier, so the sky is clear before the twinkle
const V0MAX = 16;                                                   // fastest a piece is thrown down when the aura lets go (m/s); above that it gets heavier
const VBMAX = 6.5;                                                  // bounce speed cap after a fast landing (m/s)
const SUN_W = new THREE.Vector3(-0.22, 0.035, -1).normalize();      // story.light().sunDir (constant over the film)
// ground height where a piece lands (env/shore.js): promenade y 0, the stepped seawall (crest 0.9 m at z -1.5..1), the beach
// sloping from -0.28 at the wall foot (z -5.5) to the waterline (-0.6 at z -30), and the sea beyond (pieces half sink)
const groundAt = (x, z) => (z >= 1.0 ? 0 : z >= -1.5 ? 0.9 : z >= -5.5 ? lerp(-0.3, 0.9, (z + 5.5) / 4) : z >= -30 ? Math.min(-0.22, -0.6 + ((z + 30) / 24.5) * 0.32) : -1.2);
const DEC = { x0: -105, x1: 105, z0: -5, z1: 125, k: 19.5 };        // crack decal extent (m) and mask pixels per metre

// ---------------------------------------------------------------- deterministic helpers
function mulberry(seed) {
  let a = (seed * 2654435761) >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
function perlin(seed) {
  const r = mulberry(seed), p = new Uint8Array(512), q = [...Array(256).keys()];
  for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [q[i], q[j]] = [q[j], q[i]]; }
  for (let i = 0; i < 512; i++) p[i] = q[i & 255];
  const fade = (t) => t * t * t * (t * (t * 6 - 15) + 10);
  const gr = (h, x, y, z) => { h &= 15; const u = h < 8 ? x : y, v = h < 4 ? y : (h === 12 || h === 14 ? x : z); return ((h & 1) ? -u : u) + ((h & 2) ? -v : v); };
  const L = (a, b, t) => a + (b - a) * t;
  return (x, y, z) => {
    const X = Math.floor(x) & 255, Y = Math.floor(y) & 255, Z = Math.floor(z) & 255;
    x -= Math.floor(x); y -= Math.floor(y); z -= Math.floor(z);
    const u = fade(x), v = fade(y), w = fade(z);
    const A = p[X] + Y, AA = p[A] + Z, AB = p[A + 1] + Z, B = p[X + 1] + Y, BA = p[B] + Z, BB = p[B + 1] + Z;
    return L(L(L(gr(p[AA], x, y, z), gr(p[BA], x - 1, y, z), u), L(gr(p[AB], x, y - 1, z), gr(p[BB], x - 1, y - 1, z), u), v),
      L(L(gr(p[AA + 1], x, y, z - 1), gr(p[BA + 1], x - 1, y, z - 1), u), L(gr(p[AB + 1], x, y - 1, z - 1), gr(p[BB + 1], x - 1, y - 1, z - 1), u), v), w);
  };
}
const NZ = perlin(11);
const fbm = (x, y, z, o = 4) => { let s = 0, a = 0.5, f = 1; for (let i = 0; i < o; i++) { s += a * NZ(x * f, y * f, z * f); f *= 2.03; a *= 0.5; } return s; };
const ramp = (u, tau) => u - tau * (1 - Math.exp(-u / tau));          // ∫(1 - e^(-u/τ)): an angle whose speed eases in
// time to fall h0 metres under gravity g, starting with downward speed v0
const fallTime = (h0, g = GRAV, v0 = 0) => (Math.sqrt(v0 * v0 + 2 * g * h0) - v0) / g;
// height above the landing height after falling from h0 (gravity g, thrown down at v0), with a couple of small bounces
// (restitution e, first bounce speed capped at vb)
function dropY(tau, h0, e, g = GRAV, v0 = 0, vb = Infinity) {
  const ti = fallTime(h0, g, v0);
  if (tau < ti) return h0 - v0 * tau - 0.5 * g * tau * tau;
  let v = Math.min(vb, e * (v0 + g * ti)), t0 = ti;
  for (let k = 0; k < 3; k++) { const d = 2 * v / g; if (tau < t0 + d) { const u = tau - t0; return v * u - 0.5 * g * u * u; } t0 += d; v *= e; }
  return 0;
}
// when the aura lets go: pick the release time tf (not before tMin) and the fall (g, v0) so a piece floating at floatY(t)
// touches down at tLand. Low pieces keep floating a little longer and drop from rest; high ones are released at tMin and
// thrown down (v0 <= V0MAX), or fall heavier still if that is not enough.
function planFall(floatY, yLand, tLand, tMin, g0 = GF) {
  let tf = tLand - 1;
  for (let i = 0; i < 6; i++) { const h = Math.max(0.05, floatY(tf) - yLand); tf = clamp(tLand - Math.sqrt(2 * h / g0), tMin, tLand - 0.25); }
  const h0 = Math.max(0.05, floatY(tf) - yLand), tau = tLand - tf;
  let g = g0, v0 = Math.max(0, (h0 - 0.5 * g * tau * tau) / tau);
  if (v0 > V0MAX) { v0 = V0MAX; g = 2 * (h0 - v0 * tau) / (tau * tau); }
  return { tf, g, v0 };
}

// ---------------------------------------------------------------- the sunlit rim
// Shot E looks into the low sun, so everything in the sky is backlit: without help the falling pieces read as black specks.
// A hard-edged warm rim on the silhouette side that faces the sun (anime style), strongest when the piece sits against the
// sun-side sky. One shared program; uRim fades it up after the hit, uRimK is per material (rough rock 1, painted props less).
const RIM = { uRim: { value: 0.35 }, uSunW: { value: SUN_W }, uRimCol: { value: new THREE.Color(1.0, 0.6, 0.33) } };
const RIM_FS = `{
  vec3 rN = normalize(normal), rV = normalize(vViewPosition), rL = normalize((viewMatrix * vec4(uSunW, 0.0)).xyz);
  float rNV = clamp(dot(rN, rV), 0.0, 1.0);
  float rEdge = smoothstep(0.3, 0.6, 1.0 - rNV);
  float rSide = smoothstep(-0.38, 0.22, dot(rN, rL));
  float rBack = smoothstep(-0.35, 0.8, dot(-rV, rL));
  float rim = rEdge * rSide * (0.3 + 0.7 * rBack) * uRim * uRimK;
  float rSheen = (1.0 - rNV) * smoothstep(-0.1, 0.9, dot(-rV, rL)) * uRim * uRimK;
  outgoingLight += uRimCol * (rim * (0.9 + 1.4 * dot(diffuseColor.rgb, vec3(0.3, 0.5, 0.2))) * 3.4 + rSheen * 0.3 * (0.35 + diffuseColor.rgb));
}
`;
function addRim(mat, k = 1, baseKey = '') {
  const prev = mat.onBeforeCompile;
  mat.onBeforeCompile = (sh, r) => {
    prev?.call(mat, sh, r);
    Object.assign(sh.uniforms, { uRim: RIM.uRim, uSunW: RIM.uSunW, uRimCol: RIM.uRimCol, uRimK: { value: k } });
    sh.fragmentShader = 'uniform float uRim, uRimK;\nuniform vec3 uSunW, uRimCol;\n' + sh.fragmentShader.replace('#include <opaque_fragment>', RIM_FS + '#include <opaque_fragment>');
  };
  mat.customProgramCacheKey = () => baseKey + 'debris-rim-v1';
  return mat;
}
// box-projected UVs for a non-indexed geometry (metres * scale)
function boxUV(g, scale = 1) {
  const p = g.attributes.position, n = p.count, uv = new Float32Array(n * 2);
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), e1 = new THREE.Vector3(), e2 = new THREE.Vector3();
  for (let i = 0; i + 2 < n; i += 3) {
    a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1); c.fromBufferAttribute(p, i + 2);
    e1.subVectors(b, a); e2.subVectors(c, a); e1.cross(e2);
    const ax = Math.abs(e1.x), ay = Math.abs(e1.y), az = Math.abs(e1.z);
    [a, b, c].forEach((v, k) => {
      let u0, v0;
      if (ax >= ay && ax >= az) { u0 = v.z; v0 = v.y; } else if (ay >= az) { u0 = v.x; v0 = v.z; } else { u0 = v.x; v0 = v.y; }
      uv[(i + k) * 2] = u0 * scale; uv[(i + k) * 2 + 1] = v0 * scale;
    });
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return g;
}
const nonIdx = (g) => (g.index ? g.toNonIndexed() : g);
function keepAttrs(g, names) { for (const k of Object.keys(g.attributes)) if (!names.includes(k)) g.deleteAttribute(k); return g; }

// ---------------------------------------------------------------- shapes
// a boulder: noise-displaced icosphere with a few flat fracture planes, crisp creases, AO-ish vertex colour
function rockGeo(seed, size, o = {}) {
  const r = mulberry(seed);
  let g = new THREE.IcosahedronGeometry(1, o.detail ?? 3);
  keepAttrs(g, ['position']); g = mergeVertices(g);
  const p = g.attributes.position, v = new THREE.Vector3();
  const sx = o.sx ?? (0.85 + 0.35 * r()), sy = o.sy ?? (0.6 + 0.3 * r()), sz = o.sz ?? (0.75 + 0.35 * r());
  const cuts = []; const nc = o.cuts ?? (4 + Math.floor(r() * 4));
  for (let i = 0; i < nc; i++) cuts.push([new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5).normalize(), 0.5 + 0.32 * r()]);
  if (o.flatTop) cuts.push([new THREE.Vector3(0, 1, 0), o.flatTop]);
  const off = r() * 50, col = new Float32Array(p.count * 3);
  const base = new THREE.Color().setHSL(0.06 + 0.05 * r(), 0.1 + 0.08 * r(), 0.36 + 0.12 * r());
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const d0 = fbm(v.x * 1.4 + off, v.y * 1.4, v.z * 1.4, 3);
    v.multiplyScalar(1 + 0.3 * d0);
    for (const [n, d] of cuts) { const s = v.dot(n) - d; if (s > 0) v.addScaledVector(n, -s * 0.94); }
    const d1 = fbm(v.x * 4.5 + off, v.y * 4.5, v.z * 4.5, 3);
    v.multiplyScalar(1 + 0.05 * d1);
    v.set(v.x * sx * size, v.y * sy * size, v.z * sz * size);
    p.setXYZ(i, v.x, v.y, v.z);
    const k = clamp(0.8 + d1 * 1.6 + d0 * 0.5 + (v.y > 0 ? 0.1 : -0.08), 0.42, 1.2);
    col[i * 3] = base.r * k; col[i * 3 + 1] = base.g * k; col[i * 3 + 2] = base.b * k;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g = toCreasedNormals(g, 0.75);
  boxUV(g, 1 / 3);
  g.computeBoundingBox(); g.computeBoundingSphere();
  return g;
}

// a torn slab of road: jagged outline in plan, bevelled asphalt top (group 0), layered sides (1), rough underside (2)
function slabGeo(seed, R0, th, o = {}) {
  const r = mulberry(seed);
  const n = o.n ?? 26;
  let pts = [];
  const ph = r() * 10;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + (r() - 0.5) * (Math.PI / n);
    const rad = R0 * (0.84 + 0.1 * Math.sin(a * 3 + ph) + 0.1 * (r() - 0.5));
    pts.push([Math.cos(a) * rad, Math.sin(a) * rad]);
  }
  const nc = o.cuts ?? (2 + Math.floor(r() * 3));
  for (let c = 0; c < nc; c++) {
    const a = r() * Math.PI * 2, d = R0 * (0.48 + 0.3 * r()), nx = Math.cos(a), ny = Math.sin(a);
    for (const q of pts) { const s = q[0] * nx + q[1] * ny - d; if (s > 0) { q[0] -= nx * s; q[1] -= ny * s; } }
  }
  for (const q of pts) { q[0] += (r() - 0.5) * R0 * 0.07; q[1] += (r() - 0.5) * R0 * 0.07; }
  pts = pts.filter((q, i) => { const w = pts[(i + 1) % pts.length]; return Math.hypot(q[0] - w[0], q[1] - w[1]) > R0 * 0.03; });
  let area = 0; for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; area += a[0] * b[1] - b[0] * a[1]; }
  if (area < 0) pts.reverse();
  const N = pts.length, bev = Math.min(0.07, th * 0.15), asph = Math.min(0.13, th * 0.35), deep = o.deep ?? th * 0.5;
  const uvTop = o.uvTop ?? ((x, z) => [x / 3, z / 3]);
  const ring = (f, y, jit) => pts.map((q) => { const l = Math.hypot(q[0], q[1]) || 1; return [q[0] * f(l) / l + (jit ? (r() - 0.5) * jit : 0), y + (jit ? (r() - 0.5) * jit * 0.6 : 0), q[1] * f(l) / l + (jit ? (r() - 0.5) * jit : 0)]; });
  const T0 = ring((l) => l - bev, 0, 0), O1 = ring((l) => l, -bev, 0), O2 = ring((l) => l, -asph, 0.04), O3 = ring((l) => l * (0.97 + 0.03 * r()), -th, th * 0.25);
  const K = deep > th * 1.2 ? 3 : 1;      // rings under the slab: one for thin slabs, three for deep clods
  const RINGS = [];
  for (let k = 1; k <= K; k++) { const f = k / (K + 1); RINGS.push(pts.map((q) => { const s2 = (1 - f * 0.92) * (0.82 + 0.3 * r()); return [q[0] * s2 + (r() - 0.5) * R0 * 0.08, -th - deep * Math.pow(f, 0.85) * (0.8 + 0.4 * r()), q[1] * s2 + (r() - 0.5) * R0 * 0.08]; })); }
  const C = [(r() - 0.5) * R0 * 0.35, -th - deep * (0.9 + 0.2 * r()), (r() - 0.5) * R0 * 0.35];
  const P = [[], [], []], U = [[], [], []];
  const tri = (gi, A, B, Cc, ua, ub, uc, ex, ey, ez) => {
    const ux = B[0] - A[0], uy = B[1] - A[1], uz = B[2] - A[2], vx = Cc[0] - A[0], vy = Cc[1] - A[1], vz = Cc[2] - A[2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    if (nx * ex + ny * ey + nz * ez < 0) { [B, Cc] = [Cc, B]; [ub, uc] = [uc, ub]; }
    if (gi === 2) { const ax = Math.abs(nx), ay = Math.abs(ny), az = Math.abs(nz); const pj = (q) => (ax >= ay && ax >= az ? [q[2] / 3, q[1] / 3] : ay >= az ? [q[0] / 3, q[2] / 3] : [q[0] / 3, q[1] / 3]); ua = pj(A); ub = pj(B); uc = pj(Cc); }
    P[gi].push(...A, ...B, ...Cc); U[gi].push(...ua, ...ub, ...uc);
  };
  const tris = THREE.ShapeUtils.triangulateShape(T0.map((q) => new THREE.Vector2(q[0], q[2])), []);
  for (const [a, b, c] of tris) tri(0, T0[a], T0[b], T0[c], uvTop(T0[a][0], T0[a][2]), uvTop(T0[b][0], T0[b][2]), uvTop(T0[c][0], T0[c][2]), 0, 1, 0);
  let per = 0;
  for (let i = 0; i < N; i++) {
    const j = (i + 1) % N, mx = (pts[i][0] + pts[j][0]) / 2, mz = (pts[i][1] + pts[j][1]) / 2, ml = Math.hypot(mx, mz) || 1;
    const ex = mx / ml, ez = mz / ml, seg = Math.hypot(pts[j][0] - pts[i][0], pts[j][1] - pts[i][1]);
    const u0 = per / 2.5, u1 = (per + seg) / 2.5; per += seg;
    const tA = uvTop(T0[i][0], T0[i][2]), tB = uvTop(T0[j][0], T0[j][2]), oA = uvTop(O1[i][0], O1[i][2]), oB = uvTop(O1[j][0], O1[j][2]);
    tri(0, T0[i], O1[i], O1[j], tA, oA, oB, ex, 0.7, ez); tri(0, T0[i], O1[j], T0[j], tA, oB, tB, ex, 0.7, ez);
    const sv = (q) => 1 + q[1];
    tri(1, O1[i], O2[i], O2[j], [u0, sv(O1[i])], [u0, sv(O2[i])], [u1, sv(O2[j])], ex, 0, ez); tri(1, O1[i], O2[j], O1[j], [u0, sv(O1[i])], [u1, sv(O2[j])], [u1, sv(O1[j])], ex, 0, ez);
    tri(1, O2[i], O3[i], O3[j], [u0, sv(O2[i])], [u0, sv(O3[i])], [u1, sv(O3[j])], ex, 0, ez); tri(1, O2[i], O3[j], O2[j], [u0, sv(O2[i])], [u1, sv(O3[j])], [u1, sv(O2[j])], ex, 0, ez);
    const bu = (q) => [q[0] / 3, q[2] / 3];
    let A = O3;
    for (const B of RINGS) { tri(2, A[i], B[i], B[j], bu(A[i]), bu(B[i]), bu(B[j]), ex * 0.6, -1, ez * 0.6); tri(2, A[i], B[j], A[j], bu(A[i]), bu(B[j]), bu(A[j]), ex * 0.6, -1, ez * 0.6); A = B; }
    tri(2, A[i], C, A[j], bu(A[i]), bu(C), bu(A[j]), ex * 0.3, -1, ez * 0.3);
  }
  const pos = [...P[0], ...P[1], ...P[2]], uv = [...U[0], ...U[1], ...U[2]];
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  const nv = pos.length / 3, col = new Float32Array(nv * 3).fill(1), off = r() * 40;
  for (let i = (P[0].length + P[1].length) / 3; i < nv; i++) { const k = clamp(0.78 + 1.3 * fbm(pos[i * 3] * 0.9 + off, pos[i * 3 + 1] * 0.9, pos[i * 3 + 2] * 0.9, 3), 0.5, 1.15); col[i * 3] = k; col[i * 3 + 1] = k * 0.96; col[i * 3 + 2] = k * 0.92; }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.addGroup(0, P[0].length / 3, 0); g.addGroup(P[0].length / 3, P[1].length / 3, 1); g.addGroup((P[0].length + P[1].length) / 3, P[2].length / 3, 2);
  g.computeVertexNormals(); g.computeBoundingBox(); g.computeBoundingSphere();
  g.userData.outline = pts;
  return g;
}

// merge a built object's meshes into one mesh per material (fewer draw calls); falls back to the original on any mismatch
function flatten(root) {
  root.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const buckets = new Map(), keep = [];
  root.traverse((o) => {
    if (!o.isMesh) return;
    if (o.isInstancedMesh || o.isSkinnedMesh || Array.isArray(o.material) || o.morphTargetInfluences) { keep.push(o); return; }
    const m = new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld);
    let g = nonIdx(o.geometry.clone()); g.applyMatrix4(m); g.morphAttributes = {}; g.clearGroups();
    if (m.determinant() < 0) { const a = g.attributes; for (const k in a) { const at = a[k], s = at.itemSize; for (let i = 0; i + 2 < at.count; i += 3) for (let c = 0; c < s; c++) { const x = at.array[(i + 1) * s + c]; at.array[(i + 1) * s + c] = at.array[(i + 2) * s + c]; at.array[(i + 2) * s + c] = x; } } }
    const key = o.material.uuid + (o.castShadow ? 's' : '') + (o.userData.isOutline ? 'o' : '');
    if (!buckets.has(key)) buckets.set(key, { mat: o.material, geos: [], src: [], cast: o.castShadow, ol: o.userData.isOutline, fc: o.frustumCulled });
    const b = buckets.get(key); b.geos.push(g); b.src.push(o);
  });
  const out = new THREE.Group();
  for (const b of buckets.values()) {
    let merged = null;
    try { merged = b.geos.length === 1 ? b.geos[0] : mergeGeometries(b.geos, false); } catch { merged = null; }
    if (merged) { const mesh = new THREE.Mesh(merged, b.mat); mesh.castShadow = b.cast && !b.ol; mesh.receiveShadow = !b.ol; mesh.frustumCulled = b.fc; if (b.ol) mesh.userData.isOutline = true; out.add(mesh); }
    else for (const o of b.src) { const c = o.clone(); c.matrix.multiplyMatrices(inv, o.matrixWorld); c.matrix.decompose(c.position, c.quaternion, c.scale); out.add(c); }
  }
  for (const o of keep) { const c = o.clone(); c.matrix.multiplyMatrices(inv, o.matrixWorld); c.matrix.decompose(c.position, c.quaternion, c.scale); out.add(c); }
  return out;
}

function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
function canvasTex(c, srgb = true) { const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; }
function speckle(g, w, h, n, r, cols, size = [1, 3]) { for (let i = 0; i < n; i++) { g.fillStyle = cols[Math.floor(r() * cols.length)]; const s = size[0] + r() * (size[1] - size[0]); g.fillRect(r() * w, r() * h, s, s); } }

// ---------------------------------------------------------------- textures painted in code
// the road atlas: 24 m x 24 m in four 12 m quadrants: dashed centre line | zebra crossing / yellow centre line | arrows
function paintRoad(c, asphaltImg, seed = 5) {
  const S = c.width, g = c.getContext('2d'), r = mulberry(seed), k = S / 24;
  if (asphaltImg) { const n = 8, tile = S / n; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) g.drawImage(asphaltImg, x * tile, y * tile, tile + 1, tile + 1); }
  else { g.fillStyle = '#3c3b3d'; g.fillRect(0, 0, S, S); speckle(g, S, S, 90000, r, ['#2a292b', '#555457', '#6b6a6d', '#323133'], [1, 3]); }
  g.fillStyle = 'rgba(40,36,40,0.28)'; g.fillRect(0, 0, S, S);
  for (let i = 0; i < 9; i++) { g.fillStyle = `rgba(${20 + r() * 20},${20 + r() * 18},${24 + r() * 18},${0.25 + r() * 0.3})`; g.fillRect(r() * S, r() * S, (1 + r() * 3) * k, (0.8 + r() * 2) * k); }
  const paint = (col, a = 0.93) => { g.fillStyle = col; g.globalAlpha = a; };
  const W = '#eeeee6', Y = '#e8ae2c';
  paint(W); for (let y = -2; y < 12; y += 10) g.fillRect(6 * k - 0.075 * k, y * k, 0.15 * k, 5 * k);
  g.fillRect(2.6 * k, 0, 0.15 * k, 12 * k); g.fillRect(9.3 * k, 0, 0.15 * k, 12 * k);
  for (let x = 12.6; x < 23.5; x += 0.9) g.fillRect(x * k, 3 * k, 0.45 * k, 4 * k);
  g.fillRect(12 * k, 8.6 * k, 12 * k, 0.45 * k);
  paint(Y); g.fillRect(5.85 * k, 12 * k, 0.15 * k, 12 * k); g.fillRect(6.15 * k, 12 * k, 0.15 * k, 12 * k);
  paint(W); g.fillRect(1.8 * k, 12 * k, 0.15 * k, 12 * k); g.fillRect(10.1 * k, 12 * k, 0.15 * k, 12 * k);
  g.fillRect(18 * k - 0.075 * k, 12 * k, 0.15 * k, 12 * k);
  const arrow = (cx, cy, turn) => {
    g.beginPath(); const s = k;
    g.moveTo(cx - 0.15 * s, cy + 2.6 * s); g.lineTo(cx + 0.15 * s, cy + 2.6 * s); g.lineTo(cx + 0.15 * s, cy - 1.2 * s); g.lineTo(cx + 0.55 * s, cy - 1.2 * s);
    g.lineTo(cx, cy - 2.6 * s); g.lineTo(cx - 0.55 * s, cy - 1.2 * s); g.lineTo(cx - 0.15 * s, cy - 1.2 * s); g.closePath(); g.fill();
    if (turn) { g.beginPath(); g.moveTo(cx + 0.15 * s, cy + 0.4 * s); g.lineTo(cx + 1.4 * s, cy - 0.4 * s); g.lineTo(cx + 1.3 * s, cy - 0.9 * s); g.lineTo(cx + 2.2 * s, cy - 0.35 * s); g.lineTo(cx + 1.6 * s, cy + 0.45 * s); g.lineTo(cx + 1.55 * s, cy - 0.05 * s); g.lineTo(cx + 0.15 * s, cy + 0.9 * s); g.closePath(); g.fill(); }
  };
  arrow(15 * k, 18 * k, false); arrow(21 * k, 18.5 * k, true);
  g.globalAlpha = 1;
  speckle(g, S, S, 26000, r, ['rgba(40,38,40,0.55)', 'rgba(70,68,70,0.35)', 'rgba(20,20,22,0.5)'], [1, 4]);
  g.lineCap = 'round';
  for (let i = 0; i < 26; i++) {
    let x = r() * S, y = r() * S, h = r() * 6.28; g.strokeStyle = `rgba(14,13,15,${0.45 + r() * 0.4})`; g.lineWidth = 1 + r() * 2.5; g.beginPath(); g.moveTo(x, y);
    for (let s = 0; s < 30; s++) { h += (r() - 0.5) * 0.9; x += Math.cos(h) * 9; y += Math.sin(h) * 9; g.lineTo(x, y); } g.stroke();
  }
  for (let i = 0; i < 6; i++) { const x = r() * S, y = r() * S, rr = (0.3 + r() * 0.8) * k; const gr = g.createRadialGradient(x, y, 0, x, y, rr); gr.addColorStop(0, 'rgba(10,10,12,0.4)'); gr.addColorStop(1, 'rgba(10,10,12,0)'); g.fillStyle = gr; g.fillRect(x - rr, y - rr, rr * 2, rr * 2); }
}
function paintStrata(seed = 9) {
  const c = canvas(256, 512), g = c.getContext('2d'), r = mulberry(seed), H = 512;
  const band = (y0, y1, col, specks) => { g.fillStyle = col; g.fillRect(0, y0 * H, 256, (y1 - y0) * H); for (let i = 0; i < specks[0]; i++) { g.fillStyle = specks[1][Math.floor(r() * specks[1].length)]; const s = 1 + r() * specks[2]; g.fillRect(r() * 256, y0 * H + r() * (y1 - y0) * H, s, s * (0.6 + r() * 0.6)); } };
  band(0, 0.13, '#2e2d30', [2500, ['#1d1c1f', '#4a494c', '#5d5b5e'], 3]);
  band(0.13, 0.42, '#77726b', [5000, ['#5a554f', '#9a948b', '#b3ada3', '#4a4642', '#86807a'], 7]);
  band(0.42, 1.0, '#6b5340', [5000, ['#5a4433', '#7d6450', '#8a7a6a', '#4b3a2c', '#9c8f80'], 6]);
  const gr = g.createLinearGradient(0, 0.12 * H, 0, 0.16 * H); gr.addColorStop(0, 'rgba(30,29,32,0.9)'); gr.addColorStop(1, 'rgba(30,29,32,0)'); g.fillStyle = gr; g.fillRect(0, 0.12 * H, 256, 0.04 * H);
  return c;
}
function paintWindow(seed, lit) {
  const c = canvas(128, 128), g = c.getContext('2d'), r = mulberry(seed);
  if (lit) {
    const gr = g.createLinearGradient(0, 0, 0, 128); gr.addColorStop(0, '#ffd9a0'); gr.addColorStop(1, '#f2a35a'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    g.fillStyle = `rgba(${150 + r() * 60},${90 + r() * 40},${60 + r() * 30},0.85)`; g.fillRect(0, 0, 22 + r() * 18, 128); g.fillRect(128 - 20 - r() * 18, 0, 40, 128);
    g.fillStyle = 'rgba(90,50,30,0.35)'; g.fillRect(40 + r() * 30, 70, 30, 58);
  } else {
    const gr = g.createLinearGradient(0, 0, 0, 128); gr.addColorStop(0, '#5f6f8c'); gr.addColorStop(1, '#232a3a'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    g.fillStyle = 'rgba(255,220,200,0.18)'; g.beginPath(); g.moveTo(10, 0); g.lineTo(50, 0); g.lineTo(20, 128); g.lineTo(-20, 128); g.fill();
  }
  g.fillStyle = '#b9bcbf'; g.fillRect(61, 0, 6, 128); g.fillRect(0, 0, 128, 4); g.fillRect(0, 124, 128, 4); g.fillRect(0, 0, 4, 128); g.fillRect(124, 0, 4, 128);
  return c;
}
function paintVending(color, seed) {
  const r = mulberry(seed), W = 512, H = 1024;
  const c = canvas(W, H), g = c.getContext('2d'), e = canvas(W, H), ge = e.getContext('2d');
  ge.fillStyle = '#000'; ge.fillRect(0, 0, W, H);
  g.fillStyle = '#f0efea'; g.fillRect(0, 0, W, H);
  g.fillStyle = color; g.fillRect(0, 0, W, 74);
  g.fillStyle = '#ffffff'; g.font = '700 38px "JetBrains Mono", monospace'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('DRINK', W / 2, 38);
  ge.fillStyle = '#5a5a5a'; ge.fillRect(0, 0, W, 74);
  const wx = 24, wy = 94, ww = W - 48, wh = 480;
  const bg = g.createLinearGradient(0, wy, 0, wy + wh); bg.addColorStop(0, '#fffef6'); bg.addColorStop(1, '#dde6ef'); g.fillStyle = bg; g.fillRect(wx, wy, ww, wh);
  ge.fillStyle = '#d8d6cc'; ge.fillRect(wx, wy, ww, wh);
  const pal = ['#d62b2b', '#1e64c8', '#f2b705', '#2e9e4f', '#f07d1a', '#7b3fa0', '#eaeaea', '#18a3b8', '#c4a35a', '#2a2a2a', '#e85d9c', '#8fc93a'];
  const rows = 3, cols = 7, cw = ww / cols, rh = wh / rows;
  for (let rr = 0; rr < rows; rr++) {
    g.fillStyle = '#c9ccd0'; g.fillRect(wx, wy + rr * rh + rh - 36, ww, 36);
    for (let cc = 0; cc < cols; cc++) {
      const cx = wx + cc * cw + cw / 2, by = wy + rr * rh + rh - 38, col = pal[Math.floor(r() * pal.length)];
      const bottle = r() < 0.45, dh = bottle ? 112 : 88, dw = bottle ? 38 : 44;
      const sh = g.createLinearGradient(cx - dw / 2, 0, cx + dw / 2, 0);
      sh.addColorStop(0, 'rgba(0,0,0,0.55)'); sh.addColorStop(0.3, 'rgba(255,255,255,0)'); sh.addColorStop(0.42, 'rgba(255,255,255,0.55)'); sh.addColorStop(0.55, 'rgba(255,255,255,0)'); sh.addColorStop(1, 'rgba(0,0,0,0.5)');
      g.fillStyle = col;
      if (bottle) { g.beginPath(); g.moveTo(cx - dw / 2, by); g.lineTo(cx - dw / 2, by - dh * 0.62); g.quadraticCurveTo(cx - dw / 2, by - dh * 0.8, cx - 9, by - dh * 0.86); g.lineTo(cx - 9, by - dh); g.lineTo(cx + 9, by - dh); g.lineTo(cx + 9, by - dh * 0.86); g.quadraticCurveTo(cx + dw / 2, by - dh * 0.8, cx + dw / 2, by - dh * 0.62); g.lineTo(cx + dw / 2, by); g.closePath(); g.fill(); g.fillStyle = '#f4f4f4'; g.fillRect(cx - dw / 2, by - dh * 0.55, dw, dh * 0.28); g.fillStyle = col; g.fillRect(cx - 9, by - dh - 2, 18, 12); }
      else { g.fillRect(cx - dw / 2, by - dh, dw, dh); g.fillStyle = '#ffffff'; g.globalAlpha = 0.85; g.beginPath(); g.arc(cx, by - dh * 0.55, dw * 0.28, 0, 6.283); g.fill(); g.globalAlpha = 1; g.fillStyle = '#c8c8c8'; g.fillRect(cx - dw / 2 + 2, by - dh - 4, dw - 4, 6); }
      g.fillStyle = sh; g.fillRect(cx - dw / 2, by - dh, dw, dh);
      g.fillStyle = '#26282c'; g.fillRect(cx - 26, by + 6, 52, 20); g.fillStyle = '#ffd34a'; g.font = '700 15px "JetBrains Mono", monospace'; g.fillText(r() < 0.5 ? '130' : '160', cx, by + 17);
      ge.fillStyle = '#ffc840'; ge.fillRect(cx - 26, by + 6, 52, 20);
      const lamp = r() < 0.5 ? '#36c8ff' : '#ff4a34'; g.fillStyle = lamp; ge.fillStyle = lamp; g.beginPath(); g.arc(cx, by + 31, 3.5, 0, 6.283); g.fill(); ge.beginPath(); ge.arc(cx, by + 31, 4, 0, 6.283); ge.fill();
    }
  }
  g.strokeStyle = '#9aa0a6'; g.lineWidth = 8; g.strokeRect(wx, wy, ww, wh);
  g.fillStyle = color; g.fillRect(24, 600, 304, 230);
  g.fillStyle = 'rgba(255,255,255,0.9)'; g.beginPath(); g.arc(120, 700, 62, 0, 6.283); g.fill(); g.fillStyle = color; g.beginPath(); g.arc(120, 700, 44, 0, 6.283); g.fill();
  g.fillStyle = '#ffffff'; for (let i = 0; i < 4; i++) g.fillRect(205, 650 + i * 30, 100 - i * 14, 12);
  ge.fillStyle = '#3a3a3a'; ge.fillRect(24, 600, 304, 230);
  g.fillStyle = '#3b3e44'; g.fillRect(344, 600, 144, 230);
  g.fillStyle = '#100404'; g.fillRect(356, 614, 120, 36); g.fillStyle = '#ff3b2f'; g.font = '700 28px "JetBrains Mono", monospace'; g.fillText('000', 416, 633); ge.fillStyle = '#ff3b2f'; ge.font = g.font; ge.textAlign = 'center'; ge.textBaseline = 'middle'; ge.fillText('000', 416, 633);
  g.fillStyle = '#111'; g.fillRect(400, 672, 8, 34); g.fillRect(366, 724, 100, 12); g.fillStyle = '#c9c9c9'; g.beginPath(); g.arc(452, 790, 15, 0, 6.283); g.fill();
  g.fillStyle = '#17181b'; g.fillRect(40, 868, 432, 112); g.fillStyle = '#2d3036'; g.fillRect(52, 880, 408, 74); g.fillStyle = 'rgba(255,255,255,0.12)'; g.fillRect(52, 880, 408, 6);
  const dirt = g.createLinearGradient(0, H * 0.82, 0, H); dirt.addColorStop(0, 'rgba(60,50,40,0)'); dirt.addColorStop(1, 'rgba(60,50,40,0.35)'); g.fillStyle = dirt; g.fillRect(0, H * 0.82, W, H * 0.18);
  return [c, e];
}

// ---------------------------------------------------------------- props built here
function lampGeo() {
  const parts = [];
  const pole = new THREE.CylinderGeometry(0.075, 0.105, 7.4, 14, 1); pole.translate(0, 3.7, 0); parts.push(pole);
  const base = new THREE.CylinderGeometry(0.17, 0.19, 0.45, 14); base.translate(0, 0.22, 0); parts.push(base);
  const arm = new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(new THREE.Vector3(0, 7.2, 0), new THREE.Vector3(0, 8.05, 0), new THREE.Vector3(1.45, 8.0, 0)), 16, 0.045, 8); parts.push(arm);
  const head = new RoundedBoxGeometry(0.74, 0.15, 0.34, 2, 0.05); head.translate(1.75, 7.98, 0); parts.push(head);
  const g = mergeGeometries(parts.map((p) => keepAttrs(nonIdx(p), ['position', 'normal', 'uv'])));
  const lens = new THREE.PlaneGeometry(0.6, 0.24); lens.rotateX(Math.PI / 2); lens.translate(1.77, 7.9, 0);
  return [g, lens];
}

function buildHouse(M, o) {
  const r = mulberry(o.seed);
  const parts = {};
  const add = (k, geo, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => {
    let g = keepAttrs(nonIdx(geo), ['position', 'normal', 'uv']);
    const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(1, 1, 1));
    g.applyMatrix4(m); (parts[k] ??= []).push(g);
  };
  const W = o.W, D = o.D, fh = o.floorH, nf = o.floors, base = 0.45, wallTop = base + fh * nf;
  add('concrete', new THREE.BoxGeometry(W + 0.12, base, D + 0.12), 0, base / 2, 0);
  for (let f = 0; f < nf; f++) add(f === 0 && o.lowerWood ? 'wood' : o.plaster, new THREE.BoxGeometry(W, fh, D), 0, base + fh * f + fh / 2, 0);
  if (nf > 1) add('trim', new THREE.BoxGeometry(W + 0.06, 0.14, D + 0.06), 0, base + fh, 0);
  const face = (f, u, y, w, h, kind) => {
    const n = { front: [0, 0, 1], back: [0, 0, -1], left: [-1, 0, 0], right: [1, 0, 0] }[f];
    const half = f === 'front' || f === 'back' ? D / 2 : W / 2;
    const ry = { front: 0, back: Math.PI, left: -Math.PI / 2, right: Math.PI / 2 }[f];
    const px = (f === 'front' || f === 'back' ? (f === 'front' ? u : -u) : 0) + n[0] * (half + 0.02);
    const pz = (f === 'left' || f === 'right' ? (f === 'right' ? -u : u) : 0) + n[2] * (half + 0.02);
    add(kind, new THREE.PlaneGeometry(w, h), px, y, pz, 0, ry, 0);
    const fr = 0.06, fx = px + n[0] * 0.03, fz = pz + n[2] * 0.03;
    const along = (d) => [Math.cos(ry) * d, -Math.sin(ry) * d];
    for (const s of [-1, 1]) { const [ax, az] = along(s * (w / 2 + fr / 2)); add('frame', new THREE.BoxGeometry(fr, h + fr * 2, 0.08), fx + ax, y, fz + az, 0, ry, 0); }
    add('frame', new THREE.BoxGeometry(w + fr * 2, fr, 0.08), fx, y + h / 2 + fr / 2, fz, 0, ry, 0);
    add('frame', new THREE.BoxGeometry(w + fr * 4, 0.05, 0.18), fx + n[0] * 0.05, y - h / 2 - 0.03, fz + n[2] * 0.05, 0, ry, 0);
  };
  for (const w of o.windows) face(w[0], w[1], base + fh * w[2] + (w[6] ?? 1.45), w[3], w[4], w[5] ? (r() < 0.75 ? 'glassLit' : 'glassDark') : 'glassDark');
  add('door', new THREE.BoxGeometry(0.95, 2.05, 0.06), o.door, base + 1.03, D / 2 + 0.03);
  add('trim', new THREE.BoxGeometry(1.5, 0.08, 0.85), o.door, base + 2.35, D / 2 + 0.42);
  if (nf > 1 && o.balcony) {
    const bw = o.balcony, by = base + fh, bz = D / 2 + 0.45, bx = o.balconyX ?? 0;
    add('trim', new THREE.BoxGeometry(bw, 0.12, 0.9), bx, by, bz);
    add('frame', new THREE.BoxGeometry(bw, 0.05, 0.05), bx, by + 1.0, bz + 0.43);
    for (let x = -bw / 2 + 0.06; x < bw / 2; x += 0.12) add('frame', new THREE.BoxGeometry(0.025, 0.95, 0.025), bx + x, by + 0.52, bz + 0.43);
    for (const s of [-1, 1]) for (let z = -0.35; z < 0.45; z += 0.12) add('frame', new THREE.BoxGeometry(0.025, 0.95, 0.025), bx + s * (bw / 2 - 0.02), by + 0.52, bz + z);
  }
  const pitch = o.pitch ?? 0.45, ov = 0.55, half = D / 2 + ov, slope = half / Math.cos(pitch), yE = wallTop - ov * Math.tan(pitch) + 0.05, ridge = yE + half * Math.tan(pitch);
  const len = W + ov * 2;
  const roofSide = (sign) => {
    const g = new THREE.PlaneGeometry(len, slope, Math.ceil(len / 0.075), Math.ceil(slope / 0.075));
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const u = p.getX(i), s = p.getY(i) + slope / 2;
      p.setZ(i, 0.06 * Math.pow(Math.abs(Math.sin(Math.PI * (u + 0.15) / 0.3)), 0.55) + 0.04 * ((s / 0.3) % 1) + 0.02);
    }
    g.computeVertexNormals();
    g.rotateX(pitch - Math.PI / 2); g.translate(0, yE + (slope / 2) * Math.sin(pitch), half - (slope / 2) * Math.cos(pitch));
    if (sign < 0) g.rotateY(Math.PI);
    return g;
  };
  add('roof', roofSide(1)); add('roof', roofSide(-1));
  for (const s of [1, -1]) {
    const sof = new THREE.PlaneGeometry(len, slope); sof.rotateX(pitch + Math.PI / 2); sof.translate(0, yE - 0.05 + (slope / 2) * Math.sin(pitch), half - (slope / 2) * Math.cos(pitch)); if (s < 0) sof.rotateY(Math.PI); add('soffit', sof);
    add('trim', new THREE.BoxGeometry(len, 0.2, 0.06), 0, yE - 0.02, s * half);
    add('frame', new THREE.CylinderGeometry(0.06, 0.06, len, 8), 0, yE - 0.12, s * (half + 0.05), 0, 0, Math.PI / 2);
  }
  add('roof', new THREE.CylinderGeometry(0.17, 0.17, len + 0.1, 12), 0, ridge + 0.1, 0, 0, 0, Math.PI / 2);
  for (const s of [-1, 1]) add('roof', new THREE.BoxGeometry(0.22, 0.42, 0.34), s * (len / 2 + 0.05), ridge + 0.15, 0);
  for (const s of [-1, 1]) {
    const tri = new THREE.BufferGeometry();
    const x = s * (W / 2 + 0.01), hgt = ridge - wallTop - 0.05;
    const pts = s > 0 ? [x, wallTop, -D / 2, x, wallTop, D / 2, x, wallTop + hgt, 0] : [x, wallTop, D / 2, x, wallTop, -D / 2, x, wallTop + hgt, 0];
    tri.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    tri.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0.5, 1], 2));
    tri.computeVertexNormals(); add(o.plaster, tri);
  }
  if (o.antenna) {
    const ax = W * 0.25, ay = ridge + 0.1;
    add('steel', new THREE.CylinderGeometry(0.025, 0.03, 2.4, 6), ax, ay + 1.2, 0);
    for (let i = 0; i < 3; i++) { add('steel', new THREE.CylinderGeometry(0.012, 0.012, 1.5 - i * 0.3, 4), ax, ay + 1.5 + i * 0.32, 0, Math.PI / 2, 0, 0); for (let j = -2; j <= 2; j++) add('steel', new THREE.CylinderGeometry(0.008, 0.008, 0.5, 4), ax, ay + 1.5 + i * 0.32, j * 0.25, 0, 0, Math.PI / 2); }
  }
  add('trim', new THREE.BoxGeometry(0.8, 0.6, 0.3), W / 2 + 0.17, base + 0.32, -D * 0.2, 0, Math.PI / 2, 0);
  add('dark', new THREE.CircleGeometry(0.22, 20), W / 2 + 0.33, base + 0.33, -D * 0.2 - 0.1, 0, Math.PI / 2, 0);
  add('frame', new THREE.BoxGeometry(0.35, 0.45, 0.2), -W / 2 - 0.1, base + 1.2, D * 0.15, 0, Math.PI / 2, 0);
  const clod = rockGeo(o.seed + 50, 1, { sx: W * 0.5, sy: 0.95, sz: D * 0.5, flatTop: 0.3, detail: 3 });
  clod.translate(0, -0.2, 0);
  const grp = new THREE.Group();
  for (const [k, list] of Object.entries(parts)) {
    const g = mergeGeometries(list, false);
    if (['plaster', 'plasterB', 'wood', 'concrete', 'soffit'].includes(k)) boxUV(g, 1 / 2.5);
    const mesh = new THREE.Mesh(g, M[k] ?? M.trim); mesh.castShadow = true; mesh.receiveShadow = true; grp.add(mesh);
  }
  const cm = new THREE.Mesh(clod, M.soilRock); cm.castShadow = true; cm.receiveShadow = true; grp.add(cm);
  grp.userData.ridge = ridge + 0.27;
  // key points of the body (no antenna / clod) to find how it rests in any orientation
  grp.userData.keys = [];
  for (const sx of [-1, 1]) { grp.userData.keys.push([sx * (len / 2 + 0.1), ridge + 0.27, 0]); for (const sz of [-1, 1]) { grp.userData.keys.push([sx * len / 2, yE - 0.1, sz * (half + 0.05)], [sx * (W / 2 + 0.06), 0, sz * (D / 2 + 0.06)]); } }
  return grp;
}

function tetrapodGeo(s) {
  const parts = [];
  const dirs = [[0, 1, 0], [0.9428, -0.3333, 0], [-0.4714, -0.3333, 0.8165], [-0.4714, -0.3333, -0.8165]];
  for (const d of dirs) {
    const c = new THREE.CylinderGeometry(0.36 * s, 0.62 * s, 1.35 * s, 18, 1); c.translate(0, 0.675 * s, 0);
    const cap = new THREE.SphereGeometry(0.36 * s, 18, 8, 0, Math.PI * 2, 0, Math.PI / 2); cap.scale(1, 0.35, 1); cap.translate(0, 1.35 * s, 0);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...d));
    for (const g of [c, cap]) { g.applyQuaternion(q); parts.push(keepAttrs(nonIdx(g), ['position', 'normal', 'uv'])); }
  }
  const core = new THREE.SphereGeometry(0.7 * s, 20, 14); parts.push(keepAttrs(nonIdx(core), ['position', 'normal', 'uv']));
  const g = mergeGeometries(parts); boxUV(g, 1 / 2.5); g.computeBoundingBox();
  return g;
}

// ---------------------------------------------------------------- the module
const _p0 = new THREE.Vector3(), _p1 = new THREE.Vector3(), _q0 = new THREE.Quaternion(), _q1 = new THREE.Quaternion(), _q2 = new THREE.Quaternion();
const _e = new THREE.Euler(), _v = new THREE.Vector3(), _m = new THREE.Matrix4(), _s = new THREE.Vector3();

export default class Debris {
  constructor(ctx) {
    this.ctx = ctx;
    this.root = new THREE.Group(); this.root.name = 'debris';
    ctx.scene.add(this.root);
    this.items = []; this.holes = [];
    const t0 = performance.now();
    this.buildMaterials();
    this.cracks = this.genCracks();
    this.buildItems();
    this.buildSwarm();
    this.buildRim();
    this.buildSmoke();
    this.buildDecal();
    console.log(`[debris] built in ${((performance.now() - t0) / 1000).toFixed(2)}s: ${this.items.length} items, ${this.cracks.length} crack segments`);
  }

  async init() {
    const ld = async (id) => { try { return await this.ctx.tex(id); } catch { return null; } };
    const ids = ['asphalt_02', 'rock_face', 'excavated_soil_wall', 'concrete_wall_004', 'white_plaster_rough_01', 'japanese_cedar_planks'];
    const [asph, rock, soil, conc, plas, cedar] = await Promise.all(ids.map(ld));
    const rep = (t, rx, ry = rx) => { if (!t) return null; const c = t.clone(); c.wrapS = c.wrapT = THREE.RepeatWrapping; c.repeat.set(rx, ry); c.anisotropy = 8; return c; };
    const M = this.mats;
    paintRoad(this.roadCanvas, asph?.diff?.image ?? null); this.roadTex.needsUpdate = true;
    if (asph) { M.asphalt.normalMap = rep(asph.nor, 8); M.asphalt.normalScale.set(0.9, 0.9); M.asphalt.roughnessMap = rep(asph.rough, 8); }
    if (rock) for (const m of [M.rock, M.soilRock, M.clodRock]) { m.map = rep(rock.diff, 1); m.normalMap = rep(rock.nor, 1); m.roughnessMap = rep(rock.rough, 1); }
    if (soil) { M.soil.map = rep(soil.diff, 1); M.soil.normalMap = rep(soil.nor, 1); M.soil.roughnessMap = rep(soil.rough, 1); M.soilRock.map = rep(soil.diff, 1); }
    if (conc) for (const m of [M.concrete, M.tetra]) { m.map = rep(conc.diff, 1); m.normalMap = rep(conc.nor, 1); m.roughnessMap = rep(conc.rough, 1); }
    if (plas) for (const m of [M.plaster, M.plasterB, M.soffit]) { m.map = rep(plas.diff, 1); m.normalMap = rep(plas.nor, 1); m.normalScale.set(0.6, 0.6); }
    if (cedar) { M.wood.map = rep(cedar.diff, 1); M.wood.normalMap = rep(cedar.nor, 1); }
    for (const m of Object.values(M)) m.needsUpdate = true;
  }

  buildMaterials() {
    const S = (o) => new THREE.MeshStandardMaterial(o);
    this.roadCanvas = canvas(2048, 2048); paintRoad(this.roadCanvas, null);
    this.roadTex = canvasTex(this.roadCanvas);
    const strata = canvasTex(paintStrata());
    const winLit = canvasTex(paintWindow(3, true)), winDark = canvasTex(paintWindow(4, false));
    const [vr, vre] = paintVending('#c8242c', 21), [vb, vbe] = paintVending('#1f5fae', 22);
    this.mats = {
      asphalt: S({ map: this.roadTex, roughness: 0.95, metalness: 0 }),
      strata: S({ map: strata, roughness: 0.95 }),
      soil: S({ color: 0xb8a088, roughness: 1 }),
      rock: S({ color: 0xffffff, vertexColors: true, roughness: 0.92 }),
      soilRock: S({ color: 0xb09078, roughness: 1 }),
      clodRock: S({ color: 0x9c8672, vertexColors: true, roughness: 0.95 }),
      concrete: S({ color: 0xd8d2c8, roughness: 0.9 }),
      tetra: S({ color: 0xcfcac0, roughness: 0.92 }),
      plaster: S({ color: 0xf2e6cf, roughness: 0.9 }),
      plasterB: S({ color: 0xd9dfe2, roughness: 0.9 }),
      wood: S({ color: 0x9a7a62, roughness: 0.8 }),
      trim: S({ color: 0xe9e7e2, roughness: 0.6 }),
      soffit: S({ color: 0xd9cdb8, roughness: 0.9 }),
      roof: S({ color: 0x3b4352, roughness: 0.38, metalness: 0.15 }),
      roofB: S({ color: 0x6e4a3c, roughness: 0.45, metalness: 0.1 }),
      glassLit: S({ map: winLit, emissiveMap: winLit, emissive: 0xffffff, emissiveIntensity: 1.4, roughness: 0.15 }),
      glassDark: S({ map: winDark, roughness: 0.08, metalness: 0.2 }),
      frame: S({ color: 0xa9adb2, roughness: 0.4, metalness: 0.6 }),
      door: S({ color: 0x5a4636, roughness: 0.6 }),
      dark: S({ color: 0x1a1b1e, roughness: 0.7 }),
      steel: S({ color: 0xb8bcc0, roughness: 0.38, metalness: 0.75 }),
      lens: S({ color: 0xfff2d8, emissive: 0xffd9a0, emissiveIntensity: 7, roughness: 0.3 }),
      vendBody: S({ color: 0xf2f1ec, roughness: 0.35 }),
      vendRed: S({ color: 0xc8242c, roughness: 0.35 }), vendBlue: S({ color: 0x1f5fae, roughness: 0.35 }),
      vendFrontR: S({ map: canvasTex(vr), emissiveMap: canvasTex(vre), emissive: 0xffffff, emissiveIntensity: 1.8, roughness: 0.25 }),
      vendFrontB: S({ map: canvasTex(vb), emissiveMap: canvasTex(vbe), emissive: 0xffffff, emissiveIntensity: 1.8, roughness: 0.25 }),
    };
    const M = this.mats;
    for (const k of ['rock', 'soilRock', 'clodRock', 'asphalt', 'strata', 'soil', 'concrete', 'tetra']) addRim(M[k], 1);
    for (const k of ['plaster', 'plasterB', 'wood', 'trim', 'soffit', 'roof', 'roofB', 'door', 'frame', 'steel', 'dark', 'vendBody', 'vendRed', 'vendBlue']) addRim(M[k], 0.6);
    this.rimClones = new Map();
  }

  // the cars' materials are shared with the parked cars of other modules: give the flying ones rim-lit clones
  rimCar(root) {
    root.traverse((o) => {
      if (!o.isMesh || o.userData.isOutline || Array.isArray(o.material) || !o.material?.isMeshStandardMaterial) return;
      const src = o.material;
      if (!this.rimClones.has(src.uuid)) {
        const c = src.clone(); c.onBeforeCompile = src.onBeforeCompile;
        const key = typeof src.customProgramCacheKey === 'function' ? String(src.customProgramCacheKey()) : '';
        this.rimClones.set(src.uuid, addRim(c, 0.75, key.length < 64 ? key + '+' : ''));
      }
      o.material = this.rimClones.get(src.uuid);
    });
    return root;
  }

  genCracks() {
    const r = mulberry(4242), segs = [];
    const angDiff = (a, b) => { let d = a - b; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; };
    const walk = (x, z, h, len, w0, t0, speed, depth) => {
      let s = 0, dh = 0; const step = 1.1;
      while (s < len) {
        dh = dh * 0.6 + (r() - 0.5) * 0.6; h += dh * 0.45;
        h += angDiff(Math.atan2(z - AZ, x - AX), h) * 0.06;
        const nx = x + Math.cos(h) * step, nz = z + Math.sin(h) * step, f = s / len;
        const w = Math.max(0.07, w0 * Math.pow(1 - f, 0.75)), t = t0 + s / speed;
        segs.push([x, z, nx, nz, w, t]);
        if (depth < 2 && len - s > 6 && r() < 0.05) walk(nx, nz, h + (r() < 0.5 ? -1 : 1) * (0.45 + 0.55 * r()), (len - s) * (0.25 + 0.4 * r()), w * 0.6, t, speed, depth + 1);
        x = nx; z = nz; s += step;
        if (z < 0.6 || Math.abs(x) > 101 || z > 121) break;
      }
    };
    const N = 17;
    for (let i = 0; i < N; i++) {
      const a = (i / N) * Math.PI * 2 + (r() - 0.5) * 0.3, r0 = 3 + r() * 4;
      walk(AX + Math.cos(a) * r0, AZ + Math.sin(a) * r0, a, 40 + r() * 58, 0.8 + 0.6 * r(), 4.62 + r() * 0.12, 36 + r() * 16, 0);
    }
    for (let i = 0; i < 10; i++) {
      const a = r() * Math.PI * 2, r0 = 12 + r() * 18;
      walk(AX + Math.cos(a) * r0, AZ + Math.sin(a) * r0, a + (r() - 0.5) * 0.6, 30 + r() * 45, 0.55 + 0.35 * r(), T.gold + 0.02 + r() * 0.08, 70, 1);
    }
    for (const [rad, t] of [[6.5, 4.72], [10.5, 4.82], [15, 4.98], [21, 5.2], [28, 5.45]]) {
      let a = r() * Math.PI * 2; const end = a + Math.PI * 2;
      while (a < end) {
        const len = 0.35 + r() * 0.8, gap = 0.15 + r() * 0.55, steps = Math.ceil(len * rad / 1.1);
        let px = AX + Math.cos(a) * rad, pz = AZ + Math.sin(a) * rad;
        for (let k = 1; k <= steps; k++) {
          const aa = a + (len * k) / steps, rr = rad * (1 + (r() - 0.5) * 0.07), nx = AX + Math.cos(aa) * rr, nz = AZ + Math.sin(aa) * rr;
          if (pz > 0.6 && nz > 0.6) segs.push([px, pz, nx, nz, Math.max(0.1, 0.34 + 0.16 * r() - rad * 0.007), t + r() * 0.1]);
          px = nx; pz = nz;
        }
        a += len + gap;
      }
    }
    return segs;
  }

  valid(x, z, rad) {
    if (x > 34 - rad && x < 92 + rad && z > -28 && z < 102 + rad) return false;     // the lizard and its tail
    if (Math.hypot(x - AX, z - AZ) < 17 + rad) return false;                        // the ape
    return true;
  }

  addItem(content, s) {
    const pivot = new THREE.Group();
    content.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(content, true);
    const c = box.getCenter(new THREE.Vector3()), half = box.getSize(new THREE.Vector3()).multiplyScalar(0.5);
    content.position.sub(c); pivot.add(content);
    this.root.add(pivot);
    const r = mulberry(s.seed ?? (this.items.length * 31 + 7));
    const qRest = new THREE.Quaternion().setFromEuler(new THREE.Euler(s.tilt?.[0] ?? 0, s.yaw ?? 0, s.tilt?.[1] ?? 0, 'YXZ'));
    const pRest = new THREE.Vector3(s.rest[0], s.rest[1] ?? 0, s.rest[2]).add(c.clone().applyQuaternion(qRest));
    const dx = pRest.x - AX, dz = pRest.z - AZ;
    const it = {
      pivot, half, pRest, qRest, kind: s.kind,
      hidden: s.hidden ?? 0, tremble: s.tremble ?? 1,
      tl: s.tl, D: s.D ?? (2.6 + 1.4 * r()), H: s.H, vUp: s.vUp ?? (0.15 + 0.35 * r()),
      r0: Math.hypot(dx, dz), a0: Math.atan2(dz, dx), drift: s.drift ?? (3 + 7 * r()), swirl: s.swirl ?? (r() - 0.5) * 0.05,
      bobA: s.bobA ?? (0.5 + 1.2 * r()), bobW: 0.5 + 0.6 * r(), ph: r() * 6.283,
      axis: new THREE.Vector3(r() - 0.5, (r() - 0.5) * 0.6, r() - 0.5).normalize(), spinW: s.spinW ?? (0.06 + 0.2 * r()),
      kick: s.kick ?? (3 + 5 * r()), kickRot: (r() - 0.5) * 0.6,
      tf: s.tf ?? (T.fall - 0.35 + 0.8 * r()), e: s.e ?? 0.18, land: s.land ?? null,
    };
    let qL;
    if (s.landQ) qL = s.landQ;
    else {
      const yaw = r() * 6.283, mode = s.landMode ?? 'any';
      _e.set(0, yaw, 0, 'YXZ'); qL = new THREE.Quaternion().setFromEuler(_e);
      const tilt = new THREE.Quaternion().setFromEuler(new THREE.Euler((r() - 0.5) * 0.08, 0, (r() - 0.5) * 0.08));
      const flip = new THREE.Quaternion();
      if (mode === 'roof') flip.setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.PI);
      else if (mode === 'side') flip.setFromAxisAngle(new THREE.Vector3(0, 0, 1), (r() < 0.5 ? -1 : 1) * Math.PI / 2);
      else if (mode === 'front') flip.setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2);
      else if (mode === 'any') flip.setFromEuler(new THREE.Euler(r() * 6.28, r() * 6.28, r() * 6.28));
      else if (mode === 'flip') flip.setFromAxisAngle(new THREE.Vector3(1, 0, 0), r() < 0.5 ? Math.PI : 0);
      qL.multiply(tilt).multiply(flip);
    }
    it.qLand = qL;
    if (s.yLand !== undefined) it.yLand = s.yLand;
    else {
      let minY = Infinity;
      for (let i = 0; i < 8; i++) { _v.set(i & 1 ? half.x : -half.x, i & 2 ? half.y : -half.y, i & 4 ? half.z : -half.z).applyQuaternion(qL); minY = Math.min(minY, _v.y); }
      it.yLand = -minY * (s.landSink ?? 1);
    }
    pivot.traverse((o) => { if (o.isMesh && !o.userData.isOutline) { o.castShadow = true; o.receiveShadow = true; } });
    this.items.push(it);
    return it;
  }

  buildItems() {
    const M = this.mats, r = mulberry(777);
    // keep big pieces below his chest when they are on the camera side of him (the face must stay clear in C1/C2)
    const capFront = (x, z, H) => (z > 25 && Math.abs(x) < 45 ? Math.min(H, 22) : H);
    const cars = [
      ['sedan', 0xf2f2ee, -34, 19.5, Math.PI / 2], ['kei', 0x9cc8dc, -47, 22, -Math.PI / 2], ['van', 0xe8e8e4, -61, 18.5, Math.PI / 2],
      ['taxi', 0xf0c419, -79, 21.5, -Math.PI / 2], ['sedan', 0x1d1f24, -96, 18.5, Math.PI / 2], ['kei', 0xd8d04a, -113, 22, -Math.PI / 2],
      ['truck', 0xf4f4f4, 27, 19, Math.PI / 2], ['sedan', 0xb8bcc4, 100, 20, -Math.PI / 2], ['kei', 0xf5f3ee, 118, 17.5, Math.PI / 2],
      ['sedan', 0xa8222a, -27, 58, 0.35], ['van', 0x2c3e62, -44, 65, 0.1], ['kei', 0xe7b3b8, -13, 73, -0.25], ['sedan', 0xe9e6dc, 9, 81, 0.15],
    ];
    const modes = ['side', 'roof', 'upright', 'roof', 'side', 'upright', 'roof'];
    cars.forEach(([kind, color, x, z, yaw], i) => {
      let car; try { car = this.rimCar(flatten(makeCar({ kind, color, lights: 0, seed: 100 + i }))); } catch (e) { console.log('[debris] makeCar failed: ' + e.message); return; }
      this.addItem(car, { kind: 'car', rest: [x, 0, z], yaw, tl: 5.65 + 1.9 * r(), H: capFront(x, z, 10 + 30 * r()), landMode: modes[i % modes.length], e: 0.16, seed: 900 + i, spinW: 0.08 + 0.22 * r(), drift: Math.abs(x) > 80 ? 2 : 4 + 6 * r() });
    });
    try { const bus = this.rimCar(flatten(makeCar({ kind: 'bus', color: 0xe9e3d2, lights: 0, seed: 77 }))); this.addItem(bus, { kind: 'bus', rest: [14, 0, 66], yaw: 0.55, tl: 7.1, H: 17, landMode: 'side', e: 0.1, spinW: 0.07, drift: 3, kick: 4 }); } catch (e) { console.log('[debris] bus failed: ' + e.message); }
    const h1 = buildHouse(M, { seed: 5, W: 6.4, D: 5.2, floorH: 2.75, floors: 2, plaster: 'plaster', door: -1.6, balcony: 3.2, balconyX: 1.2, antenna: true,
      windows: [['front', 1.2, 0, 2.4, 1.9, true, 1.15], ['front', 1.2, 1, 1.5, 1.1, true], ['front', -1.6, 1, 0.9, 1.0, true], ['left', 0.8, 0, 1.2, 1.0, true], ['left', -1.0, 1, 1.2, 1.0, true], ['right', 0.4, 1, 1.5, 1.0, true], ['back', 0.8, 0, 1.6, 1.0, false], ['back', -1.5, 1, 1.2, 1.0, true]] });
    const hx = LAYOUT.house[0], hz = LAYOUT.house[2];
    const qUp = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, -2.1, 0, 'YXZ')).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), 0.13)).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.PI + 0.05));
    this.house = this.addItem(h1, { kind: 'house', rest: [-30, 0, 88], yaw: 0.15, tl: 7.5, D: 3.4, H: 19, drift: 2, swirl: 0.0, spinW: 0.09, kick: 3, landQ: qUp, land: [hx, hz], e: 0.08, seed: 4040, tremble: 0.6 });
    const hh = this.house;
    hh.tf = T.landed - 1.45;
    // the pivot sits at the bounding-box centre; upside down, the ridge (top of the box) touches first and digs in ~0.9 m
    { let mn = Infinity; for (const k of h1.userData.keys) { _v.set(k[0], k[1] - hh.pRest.y, k[2]).applyQuaternion(qUp); mn = Math.min(mn, _v.y); } hh.yLand = -mn - 0.35; }
    const h2 = buildHouse({ ...M, roof: M.roofB }, { seed: 9, W: 4.4, D: 3.8, floorH: 2.6, floors: 1, plaster: 'plasterB', door: 0.9, antenna: false,
      windows: [['front', -0.9, 0, 1.4, 1.0, true], ['left', 0, 0, 1.0, 0.9, true], ['right', 0.3, 0, 1.2, 0.9, false], ['back', 0, 0, 1.2, 0.9, true]] });
    this.addItem(h2, { kind: 'house', rest: [-54, 0, 72], yaw: 0.6, tl: 8.1, H: 15, drift: 4, spinW: 0.12, landMode: 'side', e: 0.08, tremble: 0.6 });
    [['vendFrontR', 'vendRed', -60.5, 49.8], ['vendFrontB', 'vendBlue', -60.5, 50.95]].forEach(([front, band, x, z], i) => {
      const g = new THREE.Group();
      const body = new THREE.Mesh(new RoundedBoxGeometry(1.06, 1.84, 0.76, 3, 0.035), M.vendBody); body.position.y = 0.92; g.add(body);
      const top = new THREE.Mesh(new RoundedBoxGeometry(1.08, 0.16, 0.78, 2, 0.03), M[band]); top.position.y = 1.9; g.add(top);
      const fr = new THREE.Mesh(new THREE.PlaneGeometry(0.96, 1.78), M[front]); fr.position.set(0, 0.95, 0.382); g.add(fr);
      const plinth = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.08, 0.7), M.dark); plinth.position.y = 0.04; g.add(plinth);
      this.addItem(g, { kind: 'vending', rest: [x, 0, z], yaw: Math.PI / 2, tl: 6.2 + 0.25 * i, H: 18 + 7 * i, landMode: 'front', e: 0.2, spinW: 0.3 + 0.1 * i, drift: 5 });
    });
    const [lg, lens] = lampGeo();
    [[-22, 41], [22, 41.5], [-72, 41]].forEach(([x, z], i) => {
      const g = new THREE.Group(); g.add(new THREE.Mesh(lg, M.steel)); g.add(new THREE.Mesh(lens, M.lens));
      this.addItem(g, { kind: 'lamp', rest: [x, 0, z], yaw: Math.PI / 2, tl: 6.0 + 0.4 * i, H: capFront(x, z, 16 + 14 * r()), landMode: 'side', e: 0.15, spinW: 0.25 + 0.2 * r() });
    });
    const slabMats = [M.asphalt, M.strata, M.soil];
    const place = (rmin, rmax, a0, a1, rad, tries = 40) => { for (let k = 0; k < tries; k++) { const a = a0 + (a1 - a0) * r(), rr = rmin + (rmax - rmin) * r(); const x = AX + Math.cos(a) * rr, z = AZ + Math.sin(a) * rr; if (z > 4 + rad * 0.5 && this.valid(x, z, rad) && !this.items.some((it) => it.hidden && Math.hypot(it.pRest.x - x, it.pRest.z - z) < rad + it.half.x + 1)) return [x, z]; } return null; };
    for (let i = 0; i < 13; i++) {
      const R0 = 2.4 + 3.2 * r(), th = 0.45 + 0.3 * r();
      const q = i % 4, rot = r() * 6.283, cs = Math.cos(rot), sn = Math.sin(rot);
      const uvTop = (x, z) => { const u = x * cs - z * sn, v = x * sn + z * cs; return [((q & 1) * 12 + 6 + u) / 24, (1 - ((q >> 1) * 12 + 6 + v) / 24)]; };
      const geo = slabGeo(300 + i, R0, th, { uvTop, deep: 0.3 + 0.5 * r() });
      const pos = place(16, 52, -0.35, Math.PI + 0.35, R0); if (!pos) continue;
      const yaw = r() * 6.283;
      const tl = clamp(this.crackTimeAt(pos[0], pos[1]) + 0.4 + 2.2 * r(), 5.5, 9.0);
      const it = this.addItem(new THREE.Mesh(geo, slabMats), { kind: 'slab', rest: [pos[0], 0, pos[1]], yaw, hidden: th + 1.0, tl, H: capFront(pos[0], pos[1], 6 + 40 * r()), landMode: 'flip', e: 0.22, spinW: 0.1 + 0.25 * r() });
      this.addHole(geo.userData.outline, pos, yaw, tl);
      it.D = 2.2 + 1.2 * r();
    }
    for (let i = 0; i < 6; i++) {
      const R0 = 3 + 2.6 * r(), th = 0.5;
      const q = (i + 1) % 4, rot = r() * 6.283, cs = Math.cos(rot), sn = Math.sin(rot);
      const uvTop = (x, z) => { const u = x * cs - z * sn, v = x * sn + z * cs; return [((q & 1) * 12 + 6 + u) / 24, (1 - ((q >> 1) * 12 + 6 + v) / 24)]; };
      const geo = slabGeo(500 + i, R0, th, { uvTop, deep: R0 * (0.9 + 0.6 * r()), n: 30 });
      const pos = place(26, 66, -0.4, Math.PI + 0.4, R0); if (!pos) continue;
      const yaw = r() * 6.283, tl = clamp(this.crackTimeAt(pos[0], pos[1]) + 1.0 + 2.5 * r(), 6.0, 9.2);
      this.addItem(new THREE.Mesh(geo, [M.asphalt, M.strata, M.clodRock]), { kind: 'clod', rest: [pos[0], 0, pos[1]], yaw, hidden: th + R0 * 1.6 + 0.5, tl, H: capFront(pos[0], pos[1], 14 + 36 * r()), landMode: 'flip', e: 0.15, spinW: 0.06 + 0.15 * r() });
      this.addHole(geo.userData.outline, pos, yaw, tl);
    }
    for (let i = 0; i < 9; i++) {
      const size = 1.4 + 2.6 * r(), behind = i < 6;
      const x = behind ? -70 + 100 * r() : (r() < 0.5 ? -1 : 1) * (30 + 35 * r()), z = behind ? -4 - 18 * r() : 50 + 30 * r();
      if (!this.valid(x, z, size)) continue;
      this.addItem(new THREE.Mesh(rockGeo(700 + i, size), M.rock), { kind: 'rock', rest: [x, 0, z], hidden: size * 2 + 2, tl: 6.0 + 2.8 * r(), H: behind ? 26 + 44 * r() : capFront(x, z, 12 + 30 * r()), landMode: 'any', landSink: 0.8, e: 0.28, spinW: 0.08 + 0.3 * r(), drift: 2 + 5 * r() });
    }
    const tg = tetrapodGeo(1.25);
    for (let i = 0; i < 6; i++) {
      const x = i < 3 ? -118 + 70 * r() : 98 + 40 * r(), z = -3 - 6 * r();
      this.addItem(new THREE.Mesh(tg, M.tetra), { kind: 'tetrapod', rest: [x, 0, z], hidden: 6, tl: 6.3 + 2.2 * r(), H: 14 + 30 * r(), landMode: 'any', landSink: 0.75, e: 0.25, spinW: 0.15 + 0.3 * r(), drift: 2 + 3 * r() });
    }
    // big pieces on the camera side of him stay low (frontal cameras look up past them at his chest and face)
    for (const it of this.items) {
      if (it === this.house || !(it.pRest.z > 25 && Math.abs(it.pRest.x) < 45)) continue;
      const big = Math.max(it.half.x, it.half.z) > 2.6 || it.kind === 'clod' || it.kind === 'bus';
      it.H = Math.min(it.H, big ? 11 : 17); it.kick = Math.min(it.kick, 1.5); it.vUp = Math.min(it.vUp, 0.12); it.bobA = Math.min(it.bobA, 0.7);
    }
    this.planItemFalls();
  }

  // The fall. The hit cuts the aura: a release wave runs out from him (T.hit + r/260 m/s) and everything is down by ~14.25,
  // so the sky is clear for the twinkle (14.6). The little house drops from rest under GRAV and touches down at T.landed.
  planItemFalls() {
    const fy = (it) => (tt) => { this.floatPose(it, tt, _p1, _q1); return _p1.y; };
    this.items.forEach((it, i) => {
      if (it === this.house) {
        let tf = T.landed - 1.45;
        for (let k = 0; k < 10; k++) tf = T.landed - fallTime(Math.max(0.05, fy(it)(tf) - it.yLand));
        it.tf = tf; it.g = GRAV; it.v0 = 0;
        return;
      }
      const r = mulberry(5150 + i * 37);
      const tMin = T.hit + 0.05 + it.r0 / 260 + 0.12 * r();
      const tLand = 13.48 + 0.74 * Math.pow(r(), 0.85);
      let plan = planFall(fy(it), it.yLand, tLand, tMin);
      this.floatPose(it, plan.tf, _p1, _q1);
      const gy = groundAt(_p1.x, _p1.z);                    // beach / seawall pieces: land on the real ground
      if (Math.abs(gy) > 0.01) { it.yLand += gy; plan = planFall(fy(it), it.yLand, tLand, tMin); }
      Object.assign(it, plan, { vb: VBMAX });
    });
  }

  crackTimeAt(x, z) {
    let best = 99, bd = 1e9;
    for (const s of this.cracks) { const d = (s[0] - x) ** 2 + (s[1] - z) ** 2; if (d < bd) { bd = d; best = s[5]; } }
    return Math.min(best, 6.5);
  }
  addHole(outline, pos, yaw, t) {
    const c = Math.cos(yaw), s = Math.sin(yaw);
    this.holes.push({ pts: outline.map(([x, z]) => [pos[0] + x * c + z * s, pos[1] - x * s + z * c]), t });
  }

  buildSwarm() {
    const r = mulberry(2024), M = this.mats;
    const pick = () => { for (let k = 0; k < 50; k++) { const s = this.cracks[Math.floor(r() * this.cracks.length)]; const x = s[0] + (r() - 0.5) * 2.5, z = s[1] + (r() - 0.5) * 2.5; if (z > 1.5 && this.valid(x, z, 0.5) && Math.hypot(x - AX, z - AZ) < 80) return [x, z, s[5]]; } return [AX - 30, AZ + 30, 5.5]; };
    const mk = (geos, mats, count, sz, Hs, mid) => {
      const meshes = geos.map((g) => { const m = new THREE.InstancedMesh(g, mats, count); m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; this.root.add(m); return m; });
      const P = [];
      for (let gi = 0; gi < geos.length; gi++) for (let i = 0; i < count; i++) {
        const [x, z, ct] = pick(), sc0 = sz[0] + (sz[1] - sz[0]) * Math.pow(r(), 1.8), sc = sc0 * (1 + mid[0] * smooth(mid[1], mid[2], sc0));   // mid pieces a little bigger so they read
        const H = Hs[0] + (Hs[1] - Hs[0]) * Math.pow(r(), 1.6);
        P.push({ mesh: meshes[gi], i, x, z, sc, H, tl: Math.max(5.15, ct + 0.15 + 2.6 * r()), D: 1.6 + 1.6 * r(), ph: r() * 6.28, bobA: 0.3 + 0.9 * r(), bobW: 0.6 + r(),
          ax: new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5).normalize(), w: 0.4 + 2.0 * r(), drift: 2 + 8 * r(), tf: T.fall - 0.45 + 0.7 * r(), hidden: 0.8 + sc, e: 0.3, q0: new THREE.Quaternion().setFromEuler(new THREE.Euler(r() * 6, r() * 6, r() * 6)) });
      }
      return P;
    };
    const pg = [0, 1, 2].map((i) => rockGeo(1500 + i, 1, { detail: 1 }));
    const cg = [0, 1, 2, 3].map((i) => { const q = i % 4; const uvTop = (x, z) => [((q & 1) * 12 + 6 + x * 3) / 24, 1 - ((q >> 1) * 12 + 6 + z * 3) / 24]; return slabGeo(1600 + i, 1, 0.38, { uvTop, n: 12, deep: 0.25 }); });
    this.swarm = [...mk(pg, M.rock, 180, [0.14, 0.85], [1.5, 55], [0.32, 0.2, 0.5]), ...mk(cg, [M.asphalt, M.strata, M.soil], 46, [0.5, 1.9], [3, 55], [0.2, 0.6, 1.2])];
    // the fall (see planItemFalls): crumbs come down first, the rest by ~14.2
    const rf = mulberry(2025);
    for (const p of this.swarm) {
      const tMin = T.hit + 0.04 + Math.hypot(p.x - AX, p.z - AZ) / 260 + 0.1 * rf();
      const tLand = p.sc < 0.3 ? 13.22 + 0.55 * rf() : 13.4 + 0.8 * Math.pow(rf(), 0.9);
      const fy = (tt) => this.swarmFloat(p, tt)[1];
      let plan = planFall(fy, p.sc * 0.45, tLand, tMin);
      const f = this.swarmFloat(p, plan.tf), gy = groundAt(f[0], f[2]);
      if (Math.abs(gy) > 0.01) { p.gy = gy; plan = planFall(fy, p.sc * 0.45 + gy, tLand, tMin); }
      Object.assign(p, plan);
    }
  }

  swarmFloat(p, tt) {
    const u = Math.max(0, tt - p.tl), L = smooth(0, p.D, u), dx = p.x - AX, dz = p.z - AZ, rl = Math.hypot(dx, dz) || 1, rr = p.drift * L;
    const kick = tt > T.gold ? 4 * (1 - Math.exp(-(tt - T.gold) * 2.5)) : 0;
    return [p.x + dx / rl * rr, -p.hidden + (p.H + p.hidden) * L + (p.bobA * Math.sin(p.bobW * tt + p.ph) + kick) * L, p.z + dz / rl * rr];
  }
  // where a swarm piece is at t: { x, y, z, qt (time its tumble is frozen at), yl (its landing height) }
  swarmPose(p, t) {
    const yl = p.sc * 0.45 + (p.gy ?? 0);
    if (t < p.tl) return { x: p.x, y: -p.hidden, z: p.z, qt: p.tl, yl };
    if (t < p.tf) { const f = this.swarmFloat(p, t); return { x: f[0], y: f[1], z: f[2], qt: t, yl }; }
    const f0 = this.swarmFloat(p, p.tf), g = p.g ?? GRAV, v0 = p.v0 ?? 0, h0 = Math.max(0.05, f0[1] - yl);
    return { x: f0[0], y: yl + dropY(t - p.tf, h0, p.e, g, v0, VBMAX), z: f0[2], qt: Math.min(t, p.tf + fallTime(h0, g, v0)), yl };
  }

  buildRim() {
    const r = mulberry(55), M = this.mats, n = 26;
    const geos = [0, 1, 2, 3].map((i) => { const q = (i + 2) % 4; const uvTop = (x, z) => [((q & 1) * 12 + 6 + x) / 24, 1 - ((q >> 1) * 12 + 6 + z) / 24]; return slabGeo(1700 + i, 1, 0.5, { uvTop, deep: 0.35 }); });
    this.rim = geos.map((g) => { const m = new THREE.InstancedMesh(g, [M.asphalt, M.strata, M.soil], Math.ceil(n / 4)); m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; m.count = 0; this.root.add(m); return m; });
    this.rimP = [];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + (r() - 0.5) * 0.18, rad = 15.5 + 4 * r();
      const x = AX + Math.cos(a) * rad, z = AZ + Math.sin(a) * rad;
      if (z < 2.5) continue;
      const m = this.rim[i % 4];
      this.rimP.push({ mesh: m, i: m.count++, x, z, a, sc: 1.8 + 1.3 * r(), tilt: 0.25 + 0.45 * r(), yaw: r() * 6.28, t0: 4.75 + 0.5 * r() + rad * 0.01, sink: 0.15 + 0.25 * r() });
    }
  }

  buildSmoke() {
    const r = mulberry(31337), N = 44;
    const base = new THREE.PlaneGeometry(1, 1, 1, 8); base.translate(0, 0.5, 0);
    const g = new THREE.InstancedBufferGeometry(); g.index = base.index; g.setAttribute('position', base.attributes.position); g.setAttribute('uv', base.attributes.uv);
    const anchor = new Float32Array(N * 3), prm = new Float32Array(N * 4);
    for (let i = 0; i < N; i++) {
      let s; for (let k = 0; k < 30; k++) { s = this.cracks[Math.floor(r() * this.cracks.length)]; if (s[4] > 0.25 && s[1] > 2 && Math.hypot(s[0] - AX, s[1] - AZ) < 70) break; }
      anchor.set([s[0], 0.1, s[1]], i * 3); prm.set([2.5 + 3.5 * r(), 10 + 18 * r(), r(), s[5] + 0.2 + 0.6 * r()], i * 4);
    }
    g.setAttribute('aAnchor', new THREE.InstancedBufferAttribute(anchor, 3)); g.setAttribute('aPrm', new THREE.InstancedBufferAttribute(prm, 4));
    g.instanceCount = N;
    const mat = new THREE.ShaderMaterial({
      uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uTime: { value: 0 }, uHeat: { value: 0 }, uSmoke: { value: 0 }, uGold: { value: new THREE.Color(1.0, 0.6, 0.22) }, uTint: { value: new THREE.Color(0.17, 0.13, 0.13) } }]),
      vertexShader: `attribute vec3 aAnchor; attribute vec4 aPrm; uniform float uTime; varying vec2 vUv; varying float vSeed; varying float vAge;
        #include <fog_pars_vertex>
        void main(){ vUv = uv; vSeed = aPrm.z; vAge = uTime - aPrm.w;
          vec3 toCam = cameraPosition - aAnchor; toCam.y = 0.; vec3 right = normalize(vec3(toCam.z, 0., -toCam.x) + vec3(1e-4, 0., 0.));
          float w = aPrm.x * (0.55 + 0.9 * uv.y);
          float sway = sin(uTime * 0.6 + aPrm.z * 6.28 + uv.y * 2.2) * uv.y * aPrm.x * 0.4;
          vec3 wp = aAnchor + right * (position.x * w + sway) + vec3(0., position.y * aPrm.y * (0.7 + 0.3 * clamp(vAge * 0.5, 0., 1.)), 0.);
          vec4 mvPosition = viewMatrix * vec4(wp, 1.); gl_Position = projectionMatrix * mvPosition;
          #include <fog_vertex>
        }
`,
      fragmentShader: `uniform float uTime, uHeat, uSmoke; uniform vec3 uGold, uTint; varying vec2 vUv; varying float vSeed; varying float vAge;
        #include <fog_pars_fragment>
        float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
        float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h21(i), h21(i + vec2(1., 0.)), f.x), mix(h21(i + vec2(0., 1.)), h21(i + vec2(1., 1.)), f.x), f.y); }
        float fb(vec2 p){ float s = 0., a = .5; for (int i = 0; i < 4; i++){ s += a * vn(p); p *= 2.03; a *= .5; } return s; }
        void main(){
          float y = vUv.y, x = vUv.x - .5;
          vec2 q = vec2(x * 2.4 + vSeed * 13., y * 3.0 - uTime * 0.5 + vSeed * 7.);
          float n = fb(q * 1.5 + vec2(fb(q * 0.7 + 3.1) * 1.3, 0.));
          float col = exp(-x * x * 9.);
          float a = smoothstep(0.42, 0.8, n * (0.6 + 0.6 * col)) * col;
          a *= smoothstep(0., 0.1, y) * (1. - smoothstep(0.45, 1., y));
          a *= smoothstep(0., 0.8, vAge) * uSmoke;
          a = clamp(a * 0.26, 0., 1.);
          vec3 glow = uGold * uHeat * 0.9 * pow(1. - y, 5.) * a;
          gl_FragColor = vec4(uTint * a + glow, a);
          #ifdef USE_FOG
            float fogF = 1.0 - exp(-fogDensity * fogDensity * vFogDepth * vFogDepth);
            gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor * a, fogF);
          #endif
        }
`,
      transparent: true, depthWrite: false, premultipliedAlpha: true, fog: true, side: THREE.DoubleSide,
    });
    this.smoke = new THREE.Mesh(g, mat); this.smoke.frustumCulled = false; this.smoke.renderOrder = 3; this.root.add(this.smoke);
  }

  buildDecal() {
    const W = Math.round((DEC.x1 - DEC.x0) * DEC.k), H = Math.round((DEC.z1 - DEC.z0) * DEC.k);
    const cv = canvas(W, H), g = cv.getContext('2d', { willReadFrequently: true });
    const cv2 = canvas(W, H), g2 = cv2.getContext('2d', { willReadFrequently: true });
    const px = (x) => (x - DEC.x0) * DEC.k, py = (z) => (DEC.z1 - z) * DEC.k;
    const out = new Uint8Array(W * H * 4);
    const clear = (c) => { c.filter = 'none'; c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1; c.fillStyle = '#000'; c.fillRect(0, 0, W, H); };
    const take = (ch, blur) => {
      let d;
      if (blur > 0) { clear(g2); g2.filter = `blur(${blur}px)`; g2.drawImage(cv, 0, 0); g2.filter = 'none'; d = g2.getImageData(0, 0, W, H).data; }
      else d = g.getImageData(0, 0, W, H).data;
      for (let i = 0, n = W * H; i < n; i++) out[i * 4 + ch] = d[i * 4];
    };
    const poly = (pts) => { g.beginPath(); pts.forEach(([x, z], i) => (i ? g.lineTo(px(x), py(z)) : g.moveTo(px(x), py(z)))); g.closePath(); };
    const line = (s, w) => { g.lineWidth = w; g.beginPath(); g.moveTo(px(s[0]), py(s[1])); g.lineTo(px(s[2]), py(s[3])); g.stroke(); };
    g.lineCap = 'round'; g.lineJoin = 'round';
    clear(g); g.strokeStyle = '#fff';
    for (const s of this.cracks) line(s, Math.max(1.5, s[4] * DEC.k));
    g.fillStyle = 'rgb(150,150,150)'; for (const h of this.holes) { poly(h.pts); g.fill(); }
    take(0, 1.4);
    clear(g); g.strokeStyle = 'rgb(200,200,200)';
    for (const s of this.cracks) line(s, (s[4] * 3 + 1.6) * DEC.k);
    for (const h of this.holes) { g.fillStyle = '#fff'; poly(h.pts); g.fill(); g.lineWidth = 2.2 * DEC.k; g.strokeStyle = '#fff'; g.stroke(); }
    const cr = g.createRadialGradient(px(AX), py(AZ), 0, px(AX), py(AZ), 24 * DEC.k); cr.addColorStop(0, '#fff'); cr.addColorStop(0.55, 'rgb(230,230,230)'); cr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = cr; g.fillRect(px(AX - 25), py(AZ + 25), 50 * DEC.k, 50 * DEC.k);
    take(1, 9);
    clear(g);
    const enc = (t) => { const v = Math.round(clamp((t - 4) / 10) * 255); return `rgb(${v},${v},${v})`; };
    const all = [...this.cracks.map((s) => ({ s, t: s[5] })), ...this.holes.map((h) => ({ h, t: h.t }))].sort((a, b) => b.t - a.t);
    for (const e of all) {
      if (e.s) { g.strokeStyle = enc(e.t); line(e.s, (e.s[4] * 3 + 3.2) * DEC.k); }
      else { g.fillStyle = enc(e.t); g.strokeStyle = enc(e.t); poly(e.h.pts); g.fill(); g.lineWidth = 3 * DEC.k; g.stroke(); }
    }
    g.fillStyle = enc(4.62); g.beginPath(); g.arc(px(AX), py(AZ), 9 * DEC.k, 0, 6.283); g.fill();
    take(2, 0);
    for (let i = 0, n = W * H; i < n; i++) out[i * 4 + 3] = 255;
    const tex = new THREE.DataTexture(out, W, H, THREE.RGBAFormat, THREE.UnsignedByteType);
    tex.minFilter = THREE.LinearMipmapLinearFilter; tex.magFilter = THREE.LinearFilter; tex.generateMipmaps = true; tex.anisotropy = 8; tex.needsUpdate = true;
    this.maskTex = tex;
    const geo = new THREE.PlaneGeometry(DEC.x1 - DEC.x0, DEC.z1 - DEC.z0, 1, 1); geo.rotateX(-Math.PI / 2); geo.translate((DEC.x0 + DEC.x1) / 2, 0, (DEC.z0 + DEC.z1) / 2);
    const mat = new THREE.MeshStandardMaterial({ color: 0x0c0908, roughness: 0.95, transparent: true, premultipliedAlpha: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
    const U = this.decalU = { uMask: { value: tex }, uTime: { value: 0 }, uHeat: { value: 0 }, uSpread: { value: 0 }, uHot: { value: new THREE.Color(1.0, 0.8, 0.38) }, uMid: { value: new THREE.Color(1.0, 0.48, 0.08) }, uCool: { value: new THREE.Color(0.8, 0.13, 0.02) }, uDec: { value: new THREE.Vector4(DEC.x0, DEC.x1, DEC.z0, DEC.z1) } };
    mat.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, U);
      sh.vertexShader = 'varying vec3 vWp;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vWp = (modelMatrix * vec4(transformed, 1.0)).xyz;\n');
      sh.fragmentShader = `uniform sampler2D uMask; uniform float uTime, uHeat, uSpread; uniform vec3 uHot, uMid, uCool; uniform vec4 uDec; varying vec3 vWp;
        float dh21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
        float dvn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(dh21(i), dh21(i + vec2(1., 0.)), f.x), mix(dh21(i + vec2(0., 1.)), dh21(i + vec2(1., 1.)), f.x), f.y); }
        float dvor(vec2 p){ vec2 i = floor(p), f = fract(p); float d1 = 8., d2 = 8.;
          for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++){ vec2 gg = vec2(float(x), float(y)); vec2 o = vec2(dh21(i + gg), dh21(i + gg + 17.31)); vec2 rr = gg + o - f; float d = dot(rr, rr); if (d < d1){ d2 = d1; d1 = d; } else if (d < d2) d2 = d; }
          return sqrt(d2) - sqrt(d1); }
` + sh.fragmentShader
        .replace('#include <color_fragment>', `#include <color_fragment>
          vec2 wxz = vWp.xz;
          vec2 jit = (vec2(dvn(wxz * 2.3), dvn(wxz * 2.3 + 7.7)) - .5) * 0.22;
          vec2 muv = vec2((wxz.x + jit.x - uDec.x) / (uDec.y - uDec.x), (uDec.w - wxz.y - jit.y) / (uDec.w - uDec.z));
          vec4 mk = texture2D(uMask, muv);
          float tA = 4.0 + mk.b * 10.0;
          float open = smoothstep(tA, tA + 0.3, uTime) * step(0.004, mk.b + mk.g);
          float nj = (dvn(wxz * 1.7) - .5) * 0.22;
          float thr = 1. - open * (0.3 + 0.55 * uSpread) + nj;
          float crack = smoothstep(thr, thr + 0.1, mk.r) * open;
          float thrG = 1. - open * (0.12 + 0.75 * clamp(uHeat, 0., 1.) * uSpread) + nj;
          float glowL = smoothstep(thrG, thrG + 0.12, mk.r) * open;
          float hot = smoothstep(thrG + 0.2, thrG + 0.5, mk.r) * open;
          float halo = mk.g * open;
          float micro = (1. - smoothstep(0.015, 0.05, dvor(wxz * 1.25))) * smoothstep(0.2, 0.7, halo);
          float micro2 = (1. - smoothstep(0.02, 0.06, dvor(wxz * 3.1 + 4.0))) * smoothstep(0.45, 0.9, halo);
          float clipF = smoothstep(0.4, 1.6, wxz.y) * (1. - smoothstep(uDec.y - 9., uDec.y - 1., abs(wxz.x))) * (1. - smoothstep(uDec.w - 7., uDec.w - 1., wxz.y));
          crack *= clipF; glowL *= clipF; hot *= clipF; halo *= clipF; micro *= clipF; micro2 *= clipF;
          float dark = clamp(max(max(crack, halo * 0.32), max(micro * 0.6, micro2 * 0.45)), 0., 1.);
          diffuseColor.rgb = mix(vec3(0.06, 0.05, 0.045), vec3(0.015, 0.012, 0.01), crack);
          diffuseColor.a = dark;
          float flow = 0.72 + 0.28 * sin(mk.b * 70. - uTime * 9. + dvn(wxz * 0.3) * 6.);
          vec3 heatCol = mix(uCool, mix(uMid, uHot, smoothstep(0.55, 1.0, uHeat)), smoothstep(0.04, 0.45, uHeat));
          vec3 crackAdd = heatCol * (glowL * 0.35 + hot * 0.8) * uHeat * 2.4 * flow + uHot * hot * hot * uHeat * uHeat * 1.6 * flow
                        + mix(uMid, uCool, 0.35) * (halo * halo * 0.07 + (micro + micro2 * 0.6) * halo * 0.16) * uHeat * flow;
`)
        .replace('#include <dithering_fragment>', 'gl_FragColor.rgb += crackAdd;\n#include <dithering_fragment>');
    };
    mat.customProgramCacheKey = () => 'debris-cracks-v1';
    this.decal = new THREE.Mesh(geo, mat); this.decal.position.y = 0.07; this.decal.receiveShadow = true; this.decal.renderOrder = 1;
    this.root.add(this.decal);
  }

  heat(t, S) {
    if (t < T.hit) return smooth(T.roar, T.roar + 0.55, t) * (0.45 + 0.55 * (S.power ?? 0)) + 0.5 * (S.goldFlash ?? 0);
    return Math.exp(-(t - T.hit) * 0.85);
  }

  floatPose(it, t, P, Q) {
    const u = Math.max(0, t - it.tl), L = smooth(0, it.D, u);
    const ang = it.a0 + it.swirl * ramp(u, 2.0), rr = it.r0 + it.drift * L;
    P.set(AX + Math.cos(ang) * rr, 0, AZ + Math.sin(ang) * rr);
    const kick = t > T.gold ? it.kick * (1 - Math.exp(-(t - T.gold) * 2.2)) : 0;
    P.y = it.pRest.y - it.hidden + (it.H + it.hidden) * L + (it.vUp * u + it.bobA * Math.sin(it.bobW * t + it.ph) + kick) * L;
    const th = it.spinW * ramp(u, 1.6) + (t > T.gold ? it.kickRot * (1 - Math.exp(-(t - T.gold) * 2.5)) : 0);
    Q.setFromAxisAngle(it.axis, th).multiply(it.qRest);
  }

  pose(it, t, P, Q) {
    if (t < it.tl) {
      P.copy(it.pRest); Q.copy(it.qRest);
      if (it.hidden > 0) { P.y -= it.hidden; return; }
      const tr = smooth(T.auraIgnite - 0.1, T.auraIgnite + 0.4, t) * it.tremble;
      if (tr > 0) { P.y += tr * 0.05 * Math.abs(Math.sin(t * 41 + it.ph)); _e.set(tr * 0.014 * Math.sin(t * 37 + it.ph), 0, tr * 0.014 * Math.sin(t * 29 + it.ph * 2)); Q.multiply(_q2.setFromEuler(_e)); }
      return;
    }
    if (t < it.tf) { this.floatPose(it, t, P, Q); return; }
    this.floatPose(it, it.tf, _p0, _q0);
    const g = it.g ?? GRAV, v0 = it.v0 ?? 0;
    const tau = t - it.tf, h0 = Math.max(0.05, _p0.y - it.yLand), ti = fallTime(h0, g, v0), k = smooth(0, 1, Math.min(1, tau / ti));
    P.x = lerp(_p0.x, it.land ? it.land[0] : _p0.x, k); P.z = lerp(_p0.z, it.land ? it.land[1] : _p0.z, k);
    P.y = it.yLand + dropY(tau, h0, it.e, g, v0, it.vb ?? Infinity);
    this.floatPose(it, Math.min(t, it.tf + ti), _p1, _q1);
    Q.copy(_q1).slerp(it.qLand, k);
    if (tau > ti) {
      const u = tau - ti, w = 0.09 * Math.exp(-u * 3.5) * Math.sin(u * 11);
      Q.premultiply(_q2.setFromAxisAngle(_v.set(Math.cos(it.ph), 0, Math.sin(it.ph)), w));
    }
  }

  update(t, S) {
    const heat = this.heat(t, S);
    RIM.uRim.value = 0.35 + 0.65 * smooth(T.hit, T.hit + 0.35, t);
    const U = this.decalU; U.uTime.value = t; U.uHeat.value = heat; U.uSpread.value = t > T.hit ? 1 : clamp((S.power ?? 0) * 1.25 + 0.15);
    const sm = this.smoke.material.uniforms; sm.uTime.value = t; sm.uHeat.value = heat; sm.uSmoke.value = smooth(4.7, 5.6, t) * (0.55 + 0.45 * Math.min(1, heat + 0.3));
    for (const it of this.items) this.pose(it, t, it.pivot.position, it.pivot.quaternion);
    const up = new Set();
    for (const p of this.swarm) {
      const o = this.swarmPose(p, t), u = Math.max(0, o.qt - p.tl);
      _q1.setFromAxisAngle(p.ax, p.w * ramp(u, 0.8)).multiply(p.q0);
      _m.compose(_v.set(o.x, o.y, o.z), _q1, _s.setScalar(p.sc));
      p.mesh.setMatrixAt(p.i, _m); up.add(p.mesh);
    }
    for (const m of up) m.instanceMatrix.needsUpdate = true;
    for (const p of this.rimP) {
      const k = smooth(p.t0, p.t0 + 0.35, t), jolt = t > T.gold ? 0.06 * Math.exp(-(t - T.gold) * 3) * Math.sin((t - T.gold) * 30) : 0;
      const tilt = p.tilt * k + jolt;
      _q1.setFromAxisAngle(_v.set(-Math.sin(p.a), 0, Math.cos(p.a)), -tilt);
      _q2.setFromEuler(_e.set(0, p.yaw, 0)); _q1.multiply(_q2);
      _m.compose(_p0.set(p.x, -p.sink - 0.4 * (1 - k) + 0.2 * k, p.z), _q1, _s.set(p.sc, 1, p.sc));
      p.mesh.setMatrixAt(p.i, _m);
    }
    for (const m of this.rim) m.instanceMatrix.needsUpdate = true;
  }
}