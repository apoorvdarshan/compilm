// Vehicles for the whole film: Japanese street vehicles and harbour boats at real size, built in code.
// Bodies are signed-distance shapes (a side-profile polygon x a rounded plan, tumblehome, wheel arches) meshed once per variant;
// details are rounded boxes and lathes merged into ONE geometry per variant. One shared shader reads per-vertex material
// channels (paint / roughness / metalness / code) and per-instance paint + lights, and draws windows, black pillars, door
// seams, bumpers, wheel-arch liners and number plates per pixel. A car is one draw call; a fleet is one draw per variant.
//
//   makeCar({ kind, color, color2, lights, brake, hazard, twoTone, seed, variant, blob })  -> THREE.Group
//     kind: 'kei' (tall wagon or low hatch, by seed/variant 0|1) | 'keitruck' | 'sedan' | 'van' (minivan) | 'taxi'
//           | 'truck' (2 t aluminium box truck) | 'bus' (low-floor city bus). Aliases: minivan, kei-truck, delivery, cab, wagon.
//     Origin at the ground centre, facing +z, real size in metres (see SIZES). Japan: the driver sits on the right (-x),
//     the bus doors are on the kerb side (+x).
//     color / color2: any THREE.Color input (default: a palette chosen by seed). color2 = roof (kei two-tone), lower livery
//     band (taxi, bus), box livery band (truck).
//     lights 0..1: head, tail, taxi roof sign, bus destination sign. brake 0..1, hazard 0..1 (amber), twoTone: true/false.
//     blob: true adds a soft contact-shadow quad under the car (use it for cars standing on the ground, not for flying debris).
//     group.userData = { kind, variant, size: [w, h, l], wheelR, mesh, setLights(v), setBrake(v), setColors(c1, c2) }
//   makeBoat({ kind, color, color2, lights, seed, lamps })  -> THREE.Group; y = 0 is the waterline (place it at sea level), bow +z.
//     kind: 'fishing' (10.5 m, wheelhouse, mast; lamps: true = squid-boat bulb lines, default by seed) | 'ferry' (64 m, three
//     decks, windows lit by lights) | 'yacht' (12 m sloop). color = hull, color2 = sheer stripe.
//   makeFleet(list, { blob }) -> { root, count, set(i, x, y, z, rotY, rotX, rotZ, scale), setMatrix(i, m4), setLights(i, v), commit() }
//     list items: { kind, x, y, z, rotY, rotX, rotZ, scale, color, color2, lights, brake, seed, variant } (boat kinds allowed).
//     One InstancedMesh per variant: dozens of cars for a handful of draw calls. After set()/setLights() call commit().
//   SIZES: { kind: [w, h, l] } · CAR_KINDS · BOAT_KINDS · VEHICLE_LIGHTS (shared Vector4: head, tail, sign, window intensity)
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { meshSDF, smax } from '../lib/sdf.js';

const hsh = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453123; return x - Math.floor(x); };
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));

export const CAR_KINDS = ['kei', 'keitruck', 'sedan', 'van', 'taxi', 'truck', 'bus'];
export const BOAT_KINDS = ['fishing', 'ferry', 'yacht'];
const ALIAS = { minivan: 'van', 'kei-truck': 'keitruck', keiTruck: 'keitruck', kei_truck: 'keitruck', delivery: 'truck', cab: 'taxi', wagon: 'kei', car: 'sedan', fish: 'fishing', squid: 'fishing', trawler: 'fishing', sailboat: 'yacht' };
const kindOf = (k) => ALIAS[k] ?? k;
export const SIZES = { kei: [1.475, 1.75, 3.395], keitruck: [1.475, 1.78, 3.395], sedan: [1.8, 1.45, 4.69], van: [1.695, 1.85, 4.695], taxi: [1.695, 1.6, 4.595], truck: [2.03, 3.05, 6.2], bus: [2.49, 3.35, 10.5], fishing: [2.8, 5.2, 10.5], ferry: [13, 20, 64], yacht: [3.9, 17.5, 12] };

// ---------------------------------------------------------------------------------------------------------------------------
// geometry helpers: every part carries color (albedo), vmat = (paint, roughness, metalness, code), vemit (emission / text colour)
// codes: 0 plain · 1 painted body shell (windows etc. per pixel) · 2 headlight · 3 tail/brake · 4 amber · 5 lit sign
//        6 number plate · 7 glass · 8 windows that light up · 9 boat hull bands · 10 lamp bulb · 11 aluminium truck box
const KEEP = ['position', 'normal', 'uv', 'color', 'vmat', 'vemit'];
const _m4 = new THREE.Matrix4(), _q = new THREE.Quaternion(), _eu = new THREE.Euler(), _p = new THREE.Vector3(), _sc = new THREE.Vector3();
function place(g, p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1]) {
  _eu.set(r[0], r[1], r[2]); _q.setFromEuler(_eu);
  g.applyMatrix4(_m4.compose(_p.set(p[0], p[1], p[2]), _q, _sc.set(s[0], s[1], s[2])));
  return g;
}
function tag(g, o = {}) {
  const n = g.attributes.position.count;
  if (!g.index) g.setIndex([...Array(n).keys()]);
  const c = o.col ?? [1, 1, 1], e = o.emit ?? [0, 0, 0], vmv = [o.paint ?? 0, o.rough ?? 0.5, o.metal ?? 0, o.code ?? 0];
  const col = new Float32Array(n * 3), vm = new Float32Array(n * 4), ve = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { col.set(c, i * 3); vm.set(vmv, i * 4); ve.set(e, i * 3); }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setAttribute('vmat', new THREE.BufferAttribute(vm, 4));
  g.setAttribute('vemit', new THREE.BufferAttribute(ve, 3));
  if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
  for (const k of Object.keys(g.attributes)) if (!KEEP.includes(k)) g.deleteAttribute(k);
  g.morphAttributes = {}; g.clearGroups();
  return g;
}
class Parts {
  constructor() { this.list = []; }
  add(g, o, p, r, s) { this.list.push(tag(place(g, p, r, s), o)); return this; }
  // a pair mirrored across x (the part itself must be symmetric): build at +x, the copy at -x with mirrored rotation
  sym(f, o, p, r = [0, 0, 0], s) { this.add(f(), o, p, r, s); this.add(f(), o, [-p[0], p[1], p[2]], [r[0], -r[1], -r[2]], s); return this; }
  raw(g, p, r) { this.list.push(place(g.clone(), p, r)); return this; }
  lamp(w, h, d, p, r = [0, 0, 0]) { this.list.push(place(lampGeo(w, h, d), p, r), place(lampGeo(w, h, d), [-p[0], p[1], p[2]], [r[0], -r[1], -r[2]])); return this; }
  merge() { const g = mergeGeometries(this.list, false); g.computeBoundingBox(); g.computeBoundingSphere(); return g; }
}
const HOUSING = { col: [0.018, 0.02, 0.024], rough: 0.08, metal: 0.7 };
const BULB = { col: [0.8, 0.82, 0.86], rough: 0.1, metal: 1, code: 2, emit: [1.0, 0.92, 0.8] };
const LED = { col: [0.7, 0.72, 0.76], rough: 0.15, metal: 0.4, code: 2, emit: [0.85, 0.92, 1.0] };
// a headlight unit in its own frame (front face at +d/2), symmetric in x
function lampGeo(w, h, d) {
  const L = [tag(new RoundedBoxGeometry(w, h, d, 2, Math.min(h, d) * 0.4), HOUSING)];
  const br = Math.min(h * 0.3, w * 0.16);
  for (const sx of [-1, 1]) L.push(tag(place(new THREE.SphereGeometry(br, 12, 8), [sx * w * 0.22, -h * 0.06, d * 0.5 - br * 0.35], [0, 0, 0], [1, 1, 0.55]), BULB));
  L.push(tag(place(new RoundedBoxGeometry(w * 0.82, Math.max(0.012, h * 0.13), 0.02, 1, 0.005), [0, h * 0.3, d * 0.5 - 0.004]), LED));
  return mergeGeometries(L, false);
}
const rb = (w, h, d, r = 0.02, seg = 1) => new RoundedBoxGeometry(w, h, d, seg, Math.max(0.0015, Math.min(r, w / 2 - 0.001, h / 2 - 0.001, d / 2 - 0.001)));
const cylY = (r0, r1, h, n = 10) => new THREE.CylinderGeometry(r0, r1, h, n);
const plateGeo = () => new THREE.PlaneGeometry(0.33, 0.165);
// a thin rod from a to b
function rod(a, b, r, n = 6) {
  const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), len = d.length();
  const g = cylY(r, r, len, n); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()));
  g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); return g;
}

// materials as vertex tags (linear colours)
const PAINT = { paint: 1, rough: 0.28, metal: 0.12 };
const SHELL = { paint: 1, rough: 0.28, metal: 0.12, code: 1 };
const DARK = { col: [0.028, 0.028, 0.032], rough: 0.55 };
const BLACK = { col: [0.012, 0.012, 0.014], rough: 0.4 };
const CHROME = { col: [0.82, 0.83, 0.86], rough: 0.12, metal: 1 };
const RUBBER = { col: [0.022, 0.022, 0.025], rough: 0.88 };
const LENS = { col: [0.75, 0.78, 0.82], rough: 0.06, metal: 0.3, code: 2, emit: [1.0, 0.9, 0.76] };
const TAIL = { col: [0.32, 0.012, 0.016], rough: 0.12, code: 3, emit: [1.0, 0.035, 0.02] };
const AMBER = { col: [0.6, 0.26, 0.02], rough: 0.15, code: 4, emit: [1.0, 0.42, 0.04] };
const GLASS = { code: 7, rough: 0.05 };
const WHITE = { col: [0.86, 0.87, 0.86], rough: 0.42 };
const PLATES = { private: { col: [0.9, 0.9, 0.86], emit: [0.02, 0.2, 0.08] }, kei: { col: [0.95, 0.72, 0.06], emit: [0.02, 0.02, 0.02] }, commercial: { col: [0.05, 0.26, 0.1], emit: [0.92, 0.92, 0.88] } };
const plate = (k) => ({ ...PLATES[k], code: 6, rough: 0.35 });

// ---------------------------------------------------------------------------------------------------------------------------
// the shared shader
export const VEHICLE_LIGHTS = new THREE.Vector4(16, 5, 4, 3.5);
const uEm = { value: VEHICLE_LIGHTS };
const VS_HEAD = /* glsl */`
attribute vec4 vmat;
attribute vec3 vemit;
attribute vec3 iPaint2;
attribute vec4 iParam;
varying vec4 vhMat;
varying vec3 vhEmit;
varying vec3 vhP;
varying vec3 vhN;
varying vec3 vhPaint;
varying vec3 vhPaint2;
varying vec4 vhParam;
varying vec2 vhUv;
`;
const VS_MAIN = /* glsl */`
vColor = vec4(color, 1.0);
vhMat = vmat; vhEmit = vemit; vhP = position; vhN = normal; vhPaint2 = iPaint2; vhParam = iParam; vhUv = uv;
#ifdef USE_INSTANCING_COLOR
vhPaint = instanceColor;
#else
vhPaint = vec3(1.0);
#endif
`;
const FS_HEAD = /* glsl */`
varying vec4 vhMat;
varying vec3 vhEmit;
varying vec3 vhP;
varying vec3 vhN;
varying vec3 vhPaint;
varying vec3 vhPaint2;
varying vec4 vhParam;
varying vec2 vhUv;
uniform vec4 uG0; uniform vec4 uG1; uniform vec4 uG2; uniform vec4 uG3; uniform vec4 uG4;
uniform vec4 uG5; uniform vec4 uG6; uniform vec4 uG7; uniform vec4 uG8; uniform vec4 uG9; uniform vec4 uEm;
float vhIn(float d) { float w = max(fwidth(d), 1e-5) * 0.75; return 1.0 - smoothstep(-w, w, d); }
float vhRR(vec2 q, float r) { q += r; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }
float vhHash(float n) { return fract(sin(n * 91.7 + 13.3) * 43758.5453); }
`;
const FS_MAIN = /* glsl */`
float vhCode = floor(vhMat.w + 0.5);
float vhRough = vhMat.y;
float vhMetal = vhMat.z;
vec3 vhEm = vec3(0.0);
vec3 vhPP = vhP;
vec3 vhNN = normalize(vhN);
float vhL = vhParam.x;
vec3 vhPaintC = vhPaint;
float vhCoat = vhMat.x;
if (vhCode == 1.0) {
  if (vhParam.w > 0.0) vhPaintC = mix(vhPaintC, vhPaint2, vhIn(vhParam.w - vhPP.y));
  if (uG6.z > uG6.y) vhPaintC = mix(vhPaintC, vhPaint2, vhIn(uG6.y - vhPP.y) * vhIn(vhPP.y - uG6.z));
}
diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vhPaintC, vhMat.x);
if (vhCode == 1.0) {
  float ax = abs(vhNN.x);
  float side = smoothstep(0.35, 0.6, ax);
  float hh = max(vhPP.y - uG0.x, 0.0);
  float zf = uG0.z - uG1.x * hh;
  float zr = uG0.w + uG1.y * hh;
  float dOut = vhRR(vec2(max(vhPP.z - zf, zr - vhPP.z), max(vhPP.y - uG0.y, uG0.x - vhPP.y)), uG1.z);
  float dW = dOut;
  if (uG2.x > -50.0) dW = max(dW, uG2.z - abs(vhPP.z - uG2.x));
  if (uG2.y > -50.0) dW = max(dW, uG2.z - abs(vhPP.z - uG2.y));
  if (uG2.w > 0.0) { float zz = mod(vhPP.z - uG2.x + 0.5 * uG2.w, uG2.w) - 0.5 * uG2.w; dW = max(dW, uG2.z - abs(zz)); }
  int fl = int(uG6.w + 0.5);
  float gS = vhIn(dW) * side;
  float frS = ((fl & 1) != 0 ? vhIn(dOut - uG1.w) : vhIn(dW - uG1.w)) * side;
  float notSide = 1.0 - smoothstep(0.5, 0.72, ax);
  float fr = smoothstep(0.2, 0.36, vhNN.z) * notSide * step(uG8.x, vhPP.z);
  float re = smoothstep(0.2, 0.36, -vhNN.z) * notSide * step(vhPP.z, uG8.x);
  float dF = max(max(uG3.x - vhPP.y, vhPP.y - uG3.w), abs(vhPP.x) - uG3.z);
  float dR = max(max(uG3.y - vhPP.y, vhPP.y - uG3.w), abs(vhPP.x) - uG3.z);
  float gF = vhIn(dF + 0.035) * fr;
  float gR = vhIn(dR + 0.035) * re;
  float glass = max(gS, max(gF, gR));
  float frame = clamp(max(frS, max(vhIn(dF) * fr, vhIn(dR) * re)) - glass, 0.0, 1.0);
  float trim = 0.0;
  if ((fl & 4) != 0) trim = vhIn(vhPP.y - uG5.x);
  if ((fl & 2) != 0) trim = max(trim, vhIn(vhPP.y - uG5.w) * max(vhIn(uG5.y - vhPP.z), vhIn(vhPP.z - uG5.z)));
  float under = smoothstep(-0.45, -0.75, vhNN.y);
  float arch = max(vhIn(length(vec2(vhPP.z - uG7.x, vhPP.y - uG7.z)) - uG7.w - 0.012), vhIn(length(vec2(vhPP.z - uG7.y, vhPP.y - uG7.z)) - uG7.w - 0.012));
  float band = side * vhIn(vhPP.y - uG0.x + 0.015) * vhIn(uG5.x + 0.02 - vhPP.y);
  float sd = min(min(abs(vhPP.z - uG4.x), abs(vhPP.z - uG4.y)), min(abs(vhPP.z - uG4.z), abs(vhPP.z - uG4.w)));
  float seam = vhIn(sd - 0.005) * band * clamp(0.015 / (fwidth(vhPP.z) + 1e-4), 0.0, 1.0);
  float lineFade = clamp(0.012 / (fwidth(vhPP.y) + fwidth(vhPP.z) + 1e-4), 0.0, 1.0);
  float dBf = max(vhPP.y - uG5.w, uG5.y - vhPP.z);
  float dBr = max(vhPP.y - uG5.w, vhPP.z - uG5.z);
  float sB = max(vhIn(abs(dBf) - 0.004), vhIn(abs(dBr) - 0.004)) * step(uG5.x + 0.02, vhPP.y) * (1.0 - under);
  float sN = vhIn(abs(vhPP.y - uG9.x) - 0.004) * smoothstep(0.3, 0.5, vhNN.z) + vhIn(abs(vhPP.y - uG9.y) - 0.004) * smoothstep(0.3, 0.5, -vhNN.z);
  seam = max(seam, max(sB, sN) * lineFade * (1.0 - glass));
  vec3 c = diffuseColor.rgb;
  c = mix(c, vec3(0.03, 0.031, 0.034), trim); vhRough = mix(vhRough, 0.62, trim); vhMetal = mix(vhMetal, 0.0, trim);
  float dk = max(under, arch);
  c = mix(c, vec3(0.008), dk); vhRough = mix(vhRough, 0.9, dk);
  c = mix(c, c * 0.25, seam);
  float outer = clamp(frame + glass, 0.0, 1.0);
  c = mix(c, vec3(0.01, 0.01, 0.012), outer); vhRough = mix(vhRough, 0.38, outer); vhMetal = mix(vhMetal, 0.0, outer);
  float sk = fract((vhPP.y * 1.25 + (vhPP.z + vhPP.x) * 0.5) * 0.8);
  float streak = (vhIn(abs(sk - 0.3) - 0.03) + 0.6 * vhIn(abs(sk - 0.37) - 0.01)) * glass * (1.0 - smoothstep(0.6, 0.9, vhNN.y));
  vhEm += streak * 0.07 * vec3(1.0, 0.9, 0.86);
  c = mix(c, vec3(0.016, 0.022, 0.03), glass); vhRough = mix(vhRough, 0.04, glass); vhMetal = mix(vhMetal, 0.0, glass);
  vhCoat = max(vhCoat * (1.0 - trim) * (1.0 - dk) * (1.0 - outer), glass);
  diffuseColor.rgb = c;
} else if (vhCode == 2.0) {
  vhEm = vhEmit * uEm.x * vhL;
} else if (vhCode == 3.0) {
  vhEm = vhEmit * uEm.y * (0.04 + 0.96 * vhL + 1.6 * vhParam.y);
} else if (vhCode == 4.0) {
  vhEm = vhEmit * uEm.y * vhParam.z;
} else if (vhCode == 5.0) {
  vhEm = vhEmit * uEm.z * (0.3 + 0.7 * vhL);
} else if (vhCode == 6.0) {
  vec2 u = vhUv;
  float dg = min(min(vhRR(abs(u - vec2(0.22, 0.36)) - vec2(0.05, 0.16), 0.04), vhRR(abs(u - vec2(0.39, 0.36)) - vec2(0.05, 0.16), 0.04)),
                 min(vhRR(abs(u - vec2(0.62, 0.36)) - vec2(0.05, 0.16), 0.04), vhRR(abs(u - vec2(0.79, 0.36)) - vec2(0.05, 0.16), 0.04)));
  float txt = max(vhIn(abs(dg) - 0.022), vhIn(vhRR(abs(u - vec2(0.5, 0.78)) - vec2(0.2, 0.055), 0.02)));
  float rim = 1.0 - vhIn(-min(min(u.x, 1.0 - u.x) * 2.0, min(u.y, 1.0 - u.y)) + 0.035);
  diffuseColor.rgb = mix(diffuseColor.rgb, vhEmit, max(txt, rim * 0.6));
} else if (vhCode == 7.0) {
  diffuseColor.rgb = vec3(0.016, 0.022, 0.03); vhRough = 0.04; vhMetal = 0.0; vhCoat = 1.0;
} else if (vhCode == 8.0) {
  float cw = 1.7;
  float ci = floor(vhUv.x / cw);
  float fx = fract(vhUv.x / cw);
  float win = vhIn(abs(fx - 0.5) - 0.38) * vhIn(abs(vhUv.y - 0.5) - 0.3);
  float lit = step(0.3, vhHash(ci + floor(vhPP.y * 0.5) * 17.0 + sign(vhPP.x) * 7.0));
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.016, 0.022, 0.03), win); vhRough = mix(vhRough, 0.05, win);
  vhEm = vhEmit * uEm.w * vhL * lit * win;
} else if (vhCode == 9.0) {
  vec3 c = diffuseColor.rgb;
  c = mix(c, vhPaint2, vhIn(vhUv.y - uG6.y) * vhIn(uG6.x - vhUv.y));
  c = mix(c, vec3(0.022, 0.022, 0.026), vhIn(vhPP.y - uG6.z));
  c = mix(c, vec3(0.28, 0.04, 0.03), vhIn(vhPP.y - 0.02));
  diffuseColor.rgb = c;
} else if (vhCode == 10.0) {
  vhEm = vhEmit * uEm.x * 0.5 * vhL;
} else if (vhCode == 11.0) {
  float sideK = smoothstep(0.5, 0.7, abs(vhNN.x));
  float rib = vhIn(abs(fract(vhPP.z * 1.6) - 0.5) - 0.44) * sideK;
  vec3 c = diffuseColor.rgb * (1.0 - 0.28 * rib);
  c = mix(c, vhPaint2, vhIn(uG6.y - vhPP.y) * vhIn(vhPP.y - uG6.z) * sideK);
  float door = vhIn(abs(vhPP.x) - 0.006) * step(0.9, -vhNN.z);
  c = mix(c, c * 0.3, door);
  diffuseColor.rgb = c;
}
`;
const matCache = new Map();
function vehicleMaterial(G = {}, key = 'default') {
  if (matCache.has(key)) return matCache.get(key);
  const m = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.5, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.06, envMapIntensity: 1.15 });
  const D = { G0: [99, 99, -99, -99], G1: [0, 0, 0.05, 0.02], G2: [-99, -99, 0.05, 0], G3: [99, 99, 0, 0], G4: [-99, -99, -99, -99], G5: [0, 99, -99, 0], G6: [0, 0, 0, 0], G7: [-99, -99, 0, 0], G8: [0, 0, 0, 0], G9: [-99, -99, 0, 0] };
  const u = { uEm };
  for (const k of Object.keys(D)) u['u' + k] = { value: new THREE.Vector4(...(G[k] ?? D[k])) };
  m.userData.uniforms = u;
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + VS_HEAD).replace('#include <color_vertex>', VS_MAIN);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + FS_HEAD)
      .replace('#include <color_fragment>', '#include <color_fragment>\n' + FS_MAIN)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vhRough;\n')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vhMetal;\n')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance = vhEm;\n')
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n#ifdef USE_CLEARCOAT\nmaterial.clearcoat *= vhCoat;\n#endif\n');
  };
  m.customProgramCacheKey = () => 'vehicle-v2';
  matCache.set(key, m);
  return m;
}

// ---------------------------------------------------------------------------------------------------------------------------
// SDF body: side profile polygon (z, y) x plan (half width with tumblehome above the belt and rounded plan corners) - arches
function sdPoly(P) {
  const n = P.length;
  return (px, py) => {
    let d = (px - P[0][0]) ** 2 + (py - P[0][1]) ** 2, s = 1;
    for (let i = 0, j = n - 1; i < n; j = i++) {
      const ex = P[j][0] - P[i][0], ey = P[j][1] - P[i][1], wx = px - P[i][0], wy = py - P[i][1];
      const h = clamp((wx * ex + wy * ey) / (ex * ex + ey * ey), 0, 1);
      const bx = wx - ex * h, by = wy - ey * h;
      d = Math.min(d, bx * bx + by * by);
      const c1 = py >= P[i][1], c2 = py < P[j][1], c3 = ex * wy > ey * wx;
      if ((c1 && c2 && c3) || (!c1 && !c2 && !c3)) s = -s;
    }
    return s * Math.sqrt(d);
  };
}
function bodyGeo(S) {
  const prof = sdPoly(S.profile);
  let z0 = 1e9, z1 = -1e9, y0 = 1e9, y1 = -1e9;
  for (const [z, y] of S.profile) { z0 = Math.min(z0, z); z1 = Math.max(z1, z); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const hw0 = S.W / 2, zc = (z0 + z1) / 2, hl = (z1 - z0) / 2, pr = S.planR;
  const f = (x, y, z) => {
    const ax = Math.abs(x);
    let hw = hw0 - S.tumble * Math.max(0, y - S.belt);
    const ez = Math.abs(z - zc) - (hl - pr);
    if (ez > 0) hw -= pr - Math.sqrt(Math.max(0, pr * pr - ez * ez));
    let d = smax(prof(z, y), ax - hw, S.kEdge);
    for (const zw of S.archZ) d = smax(d, -Math.max(Math.hypot(z - zw, y - S.wr) - S.archR, hw0 - S.archDepth - ax), 0.03);
    return d;
  };
  const e = 0.1, cell = S.cell ?? 0.042;
  const min = [-hw0 - e, y0 - e, z0 - e], max = [hw0 + e, y1 + e, z1 + e];
  const res = Math.ceil(Math.max(max[0] - min[0], max[1] - min[1], max[2] - min[2]) / cell);
  return meshSDF(f, { min, max, res });
}

// wheels: tyre lathe + rim (barrel, dark dish, spokes or steel dish + hub cap); axis x, outer face +x
const wheelCache = new Map();
function wheelGeo(r, w, style) {
  const key = `${r}|${w}|${style}`;
  if (wheelCache.has(key)) return wheelCache.get(key);
  const hw = w / 2, ri = r * (style === 'truck' ? 0.6 : 0.66), V2 = (a, b) => new THREE.Vector2(a, b);
  const P = new Parts();
  const tyre = new THREE.LatheGeometry([V2(ri * 0.97, -hw * 0.8), V2(r - 0.045, -hw), V2(r - 0.012, -hw * 0.8), V2(r, -hw * 0.4), V2(r, hw * 0.4), V2(r - 0.012, hw * 0.8), V2(r - 0.045, hw), V2(ri * 0.97, hw * 0.8)], 26);
  P.add(tyre, RUBBER, [0, 0, 0], [0, 0, -Math.PI / 2]);
  const silver = style === 'alloy' ? { col: [0.6, 0.61, 0.64], rough: 0.28, metal: 0.9 } : style === 'steel' ? { col: [0.5, 0.51, 0.52], rough: 0.4, metal: 0.6 } : { col: [0.72, 0.72, 0.7], rough: 0.45, metal: 0.3 };
  P.add(new THREE.LatheGeometry([V2(ri, -hw * 0.6), V2(ri, hw * 0.74), V2(ri * 0.93, hw * 0.66)], 26), silver, [0, 0, 0], [0, 0, -Math.PI / 2]);
  if (style === 'alloy') {
    P.add(new THREE.LatheGeometry([V2(ri * 0.93, hw * 0.66), V2(ri * 0.85, hw * 0.3), V2(0.001, hw * 0.3)], 26), { col: [0.05, 0.05, 0.055], rough: 0.5, metal: 0.4 }, [0, 0, 0], [0, 0, -Math.PI / 2]);
    for (let k = 0; k < 5; k++) { const sp = new THREE.BoxGeometry(0.035, ri * 0.72, ri * 0.2); sp.translate(hw * 0.5, ri * 0.5, 0); sp.rotateX(k * Math.PI * 2 / 5); P.list.push(tag(sp, silver)); }
    P.add(cylY(ri * 0.2, ri * 0.24, 0.05, 12), silver, [hw * 0.55, 0, 0], [0, 0, Math.PI / 2]);
  } else {
    P.add(new THREE.LatheGeometry([V2(ri * 0.93, hw * 0.66), V2(ri * 0.7, hw * 0.42), V2(ri * 0.42, hw * 0.46), V2(0.001, hw * 0.46)], 26), silver, [0, 0, 0], [0, 0, -Math.PI / 2]);
    P.add(cylY(ri * 0.36, ri * 0.4, 0.05, 14), style === 'truck' ? DARK : CHROME, [hw * 0.5, 0, 0], [0, 0, Math.PI / 2]);
  }
  const g = P.merge();
  wheelCache.set(key, g);
  return g;
}
function addWheels(P, S) {
  const w = wheelGeo(S.wr, S.ww, S.rim);
  for (const s of [1, -1]) {
    const ry = s > 0 ? 0 : Math.PI;
    P.raw(w, [s * S.track, S.wr, S.zf], [0, ry, 0]);
    if (S.dual) for (const o of [-0.53, 0.53]) P.raw(w, [s * (S.trackR + o * S.ww), S.wr, S.zr], [0, ry, 0]);
    else P.raw(w, [s * (S.trackR ?? S.track), S.wr, S.zr], [0, ry, 0]);
  }
}

// ---------------------------------------------------------------------------------------------------------------------------
// car specs. Glasshouse uniforms (all object space, metres):
//  G0 (belt y, side-window top y, window front z at belt, window rear z at belt)  G1 (front edge rake dz/dy, rear edge rake, corner r, frame w)
//  G2 (B pillar z | periodic phase, C pillar z, pillar half width, pillar period)  G3 (windshield bottom y, rear glass bottom y, glass half width, glass top y)
//  G4 door seam z x4 (-99 = none)  G5 (sill y, front bumper z, rear bumper z, bumper top y)  G6 (-, livery y0, livery y1, flags 1 black pillars 2 black bumpers 4 black sill)
//  G7 (front axle z, rear axle z, wheel y, arch radius) for the arch liners  G8 (front/rear split z)
const SPEC = {
  kei: [
    () => ({ name: 'kei-tall', W: 1.475, H: 1.75, L: 3.395, belt: 1.03, tumble: 0.1, kEdge: 0.16, planR: 0.3, wr: 0.28, ww: 0.155, track: 0.615, zf: 1.18, zr: -1.33, rim: 'alloy', archR: 0.335, archDepth: 0.3,
      profile: [[-1.66, 0.2], [-1.7, 0.3], [-1.7, 1.05], [-1.685, 1.62], [-1.62, 1.735], [-1.45, 1.75], [0.72, 1.75], [0.9, 1.71], [1.36, 1.03], [1.6, 0.92], [1.68, 0.84], [1.7, 0.7], [1.7, 0.32], [1.66, 0.2]],
      G: { G0: [1.06, 1.62, 1.25, -1.58], G1: [0.68, 0.06, 0.05, 0.022], G2: [0.2, -1.12, 0.055, 0], G3: [1.06, 1.06, 0.6, 1.665], G4: [1.25, 0.2, -1.02, -99], G5: [0.3, 1.52, -1.56, 0.62], G6: [0, 0, 0, 5], G7: [1.18, -1.33, 0.28, 0.335], G8: [0, 0, 0, 0], G9: [0.955, -99, 0, 0] },
      roofY: 1.685, plate: 'kei',
      parts(P) {
        P.lamp(0.3, 0.15, 0.1, [0.5, 0.86, 1.645], [-0.3, 0.3, 0]);
        P.sym(() => rb(0.07, 0.035, 0.02, 0.01), { ...LENS, code: 2 }, [0.4, 0.83, 1.705]);
        P.add(rb(0.6, 0.1, 0.06, 0.025), DARK, [0, 0.72, 1.69]);
        P.add(rb(0.64, 0.022, 0.04, 0.01), CHROME, [0, 0.785, 1.695]);
        P.add(rb(0.8, 0.07, 0.05, 0.025), DARK, [0, 0.37, 1.685]);
        P.add(plateGeo(), plate('kei'), [0, 0.54, 1.708]);
        P.add(plateGeo(), plate('kei'), [0, 0.7, -1.708], [0, Math.PI, 0]);
        P.sym(() => rb(0.1, 0.44, 0.1, 0.04, 2), TAIL, [0.655, 1.14, -1.665], [0, -0.35, 0]);
        P.sym(() => rb(0.1, 0.03, 0.03, 0.01), TAIL, [0.56, 0.46, -1.705]);
        P.sym(() => rb(0.07, 0.035, 0.06, 0.012), DARK, [0.77, 1.09, 1.18]);
        P.sym(() => rb(0.1, 0.11, 0.17, 0.045, 2), PAINT, [0.84, 1.13, 1.17], [0, 0.15, 0]);
        P.sym(() => rb(0.03, 0.03, 0.13, 0.012), PAINT, [0.735, 0.98, 0.78]);
        P.sym(() => rb(0.03, 0.03, 0.13, 0.012), PAINT, [0.735, 0.98, 0.08]);
        P.sym(() => rb(0.02, 0.025, 0.06, 0.01), AMBER, [0.737, 0.8, 1.45]);
        P.add(rb(0.95, 0.018, 0.03, 0.008), BLACK, [0, 1.06, 1.36], [0.9, 0, 0]);
      } }),
    () => ({ name: 'kei-hatch', W: 1.475, H: 1.5, L: 3.395, belt: 0.99, tumble: 0.18, kEdge: 0.18, planR: 0.32, wr: 0.275, ww: 0.155, track: 0.615, zf: 1.2, zr: -1.26, rim: 'steel', archR: 0.33, archDepth: 0.3,
      profile: [[-1.66, 0.21], [-1.7, 0.32], [-1.69, 0.92], [-1.62, 1.2], [-1.42, 1.46], [-1.25, 1.5], [0.4, 1.5], [0.62, 1.45], [1.22, 0.98], [1.58, 0.85], [1.68, 0.76], [1.7, 0.6], [1.7, 0.32], [1.66, 0.21]],
      G: { G0: [0.99, 1.41, 1.12, -1.42], G1: [1.28, 0.88, 0.05, 0.022], G2: [0.02, -99, 0.05, 0], G3: [0.99, 1.12, 0.58, 1.43], G4: [1.12, 0.02, -1.0, -99], G5: [0.3, 1.52, -1.55, 0.6], G6: [0, 0, 0, 1], G7: [1.2, -1.26, 0.275, 0.33], G8: [0, 0, 0, 0], G9: [0.9, 0.8, 0, 0] },
      roofY: 1.44, plate: 'kei',
      parts(P) {
        P.lamp(0.34, 0.12, 0.16, [0.5, 0.83, 1.6], [-0.35, 0.35, 0]);
        P.add(rb(0.55, 0.09, 0.05, 0.025), DARK, [0, 0.68, 1.69]);
        P.add(rb(0.85, 0.07, 0.05, 0.025), DARK, [0, 0.38, 1.685]);
        P.add(plateGeo(), plate('kei'), [0, 0.52, 1.708]);
        P.add(plateGeo(), plate('kei'), [0, 0.62, -1.703], [0, Math.PI, 0]);
        P.sym(() => rb(0.12, 0.26, 0.1, 0.04, 2), TAIL, [0.62, 0.95, -1.62], [0, -0.4, 0]);
        P.sym(() => rb(0.07, 0.035, 0.06, 0.012), DARK, [0.74, 1.04, 1.1]);
        P.sym(() => rb(0.1, 0.1, 0.16, 0.04, 2), PAINT, [0.81, 1.08, 1.09], [0, 0.15, 0]);
        P.sym(() => rb(0.03, 0.028, 0.12, 0.012), PAINT, [0.735, 0.93, 0.62]);
        P.sym(() => rb(0.03, 0.028, 0.12, 0.012), PAINT, [0.735, 0.93, -0.3]);
        P.sym(() => rb(0.02, 0.025, 0.06, 0.01), AMBER, [0.737, 0.78, 1.45]);
      } }),
  ],
  keitruck: [
    () => ({ name: 'keitruck', W: 1.475, H: 1.78, L: 3.395, belt: 1.05, tumble: 0.06, kEdge: 0.12, planR: 0.18, wr: 0.268, ww: 0.145, track: 0.62, zf: 0.92, zr: -0.98, rim: 'steel', archR: 0.32, archDepth: 0.26,
      profile: [[0.3, 0.4], [0.3, 1.7], [0.38, 1.78], [1.4, 1.78], [1.55, 1.72], [1.655, 1.12], [1.695, 0.96], [1.7, 0.82], [1.7, 0.42], [1.66, 0.36], [0.34, 0.36]],
      G: { G0: [1.06, 1.64, 1.5, 0.44], G1: [0.17, 0.0, 0.05, 0.02], G2: [-99, -99, 0.05, 0], G3: [1.1, 1.18, 0.6, 1.68], G4: [1.56, 0.4, -99, -99], G5: [0.4, 1.6, -99, 0.55], G6: [0, 0, 0, 2], G7: [0.92, -0.98, 0.268, 0.32], G8: [1.0, 0, 0, 0], G9: [1.0, -99, 0, 0] },
      plate: 'kei',
      parts(P, seed) {
        P.add(rb(1.42, 0.07, 1.98, 0.02), PAINT, [0, 0.685, -0.69]);
        P.sym(() => rb(0.035, 0.3, 1.98, 0.012), PAINT, [0.72, 0.87, -0.69]);
        P.add(rb(1.475, 0.3, 0.035, 0.012), PAINT, [0, 0.87, -1.68]);
        P.sym(() => rb(0.04, 0.012, 1.9, 0.004), DARK, [0.738, 0.86, -0.69]);
        P.add(rb(1.4, 0.012, 0.04, 0.004), DARK, [0, 0.86, -1.698]);
        P.sym(() => rb(0.05, 0.78, 0.05, 0.015), PAINT, [0.68, 1.12, 0.26]);
        P.add(rb(1.42, 0.05, 0.05, 0.015), PAINT, [0, 1.5, 0.26]);
        P.add(rb(1.3, 0.42, 0.015, 0.005), { col: [0.08, 0.08, 0.085], rough: 0.5, metal: 0.5 }, [0, 1.2, 0.27]);
        P.add(rb(0.7, 0.14, 2.9, 0.02), DARK, [0, 0.45, -0.35]);
        P.sym(() => rb(0.22, 0.14, 0.66, 0.05), DARK, [0.62, 0.6, -0.98]);
        P.add(rb(1.36, 0.08, 0.07, 0.02), DARK, [0, 0.44, -1.7]);
        P.sym(() => rb(0.16, 0.09, 0.06, 0.02), TAIL, [0.58, 0.55, -1.7]);
        P.lamp(0.22, 0.15, 0.07, [0.5, 0.66, 1.69]);
        P.add(rb(0.62, 0.05, 0.04, 0.015), DARK, [0, 0.86, 1.7]);
        P.sym(() => rb(0.05, 0.05, 0.05, 0.015), AMBER, [0.69, 0.66, 1.68]);
        P.sym(() => rb(0.1, 0.03, 0.03, 0.01), DARK, [0.78, 1.2, 1.45]);
        P.sym(() => rb(0.05, 0.17, 0.12, 0.02), DARK, [0.84, 1.22, 1.45]);
        P.sym(() => rb(0.03, 0.028, 0.12, 0.012), DARK, [0.738, 1.0, 0.62]);
        P.add(plateGeo(), plate('kei'), [0, 0.47, 1.716]);
        P.add(plateGeo(), plate('kei'), [0, 0.87, -1.7], [0, Math.PI, 0]);
        // cargo by seed: fish crates, a tarp, or nothing
        const k = hsh(seed * 3.1 + 0.7);
        if (k < 0.45) {
          const cols = [[0.04, 0.16, 0.5], [0.7, 0.25, 0.04], [0.06, 0.3, 0.45]];
          const c = cols[Math.floor(hsh(seed + 4.2) * 3)];
          const n = 2 + Math.floor(hsh(seed + 1.3) * 5);
          for (let i = 0; i < n; i++) { const col = i % 2, row = Math.floor(i / 2) % 3, lay = Math.floor(i / 6); P.add(rb(0.62, 0.26, 0.42, 0.03), { col: c, rough: 0.5 }, [col ? 0.33 : -0.33, 0.85 + lay * 0.27, -0.05 - row * 0.5], [0, (hsh(i + seed) - 0.5) * 0.12, 0]); }
        } else if (k < 0.75) {
          P.add(rb(1.32, 0.42, 1.7, 0.18, 2), { col: hsh(seed + 9) < 0.5 ? [0.04, 0.18, 0.45] : [0.2, 0.32, 0.16], rough: 0.7 }, [0, 0.9, -0.75], [0, 0, 0], [1, 1, 1]);
        }
      } }),
  ],
  sedan: [
    () => ({ name: 'sedan', W: 1.8, H: 1.45, L: 4.69, belt: 1.0, tumble: 0.25, kEdge: 0.2, planR: 0.45, wr: 0.316, ww: 0.205, track: 0.77, zf: 1.45, zr: -1.3, rim: 'alloy', archR: 0.37, archDepth: 0.32,
      profile: [[-2.29, 0.3], [-2.345, 0.44], [-2.335, 0.86], [-2.25, 0.99], [-1.72, 1.04], [-1.48, 1.07], [-0.58, 1.42], [0.38, 1.45], [0.62, 1.4], [1.45, 0.99], [2.18, 0.82], [2.3, 0.74], [2.345, 0.58], [2.34, 0.4], [2.28, 0.3]],
      G: { G0: [1.0, 1.37, 1.3, -1.4], G1: [1.98, 2.5, 0.06, 0.02], G2: [-0.02, -99, 0.05, 0], G3: [1.0, 1.08, 0.7, 1.4], G4: [1.38, -0.02, -1.25, -99], G5: [0.34, 2.05, -2.05, 0.62], G6: [0, 0, 0, 1], G7: [1.45, -1.3, 0.316, 0.37], G8: [0, 0, 0, 0], G9: [0.76, 0.86, 0, 0] },
      plate: 'private',
      parts(P) {
        P.lamp(0.44, 0.1, 0.22, [0.6, 0.8, 2.15], [-0.18, 0.4, 0]);
        P.add(rb(0.7, 0.14, 0.06, 0.03), DARK, [0, 0.64, 2.315]);
        P.add(rb(0.72, 0.02, 0.03, 0.01), CHROME, [0, 0.72, 2.322]);
        P.add(rb(1.1, 0.08, 0.05, 0.025), DARK, [0, 0.4, 2.31]);
        P.sym(() => rb(0.44, 0.1, 0.12, 0.04, 2), TAIL, [0.6, 0.9, -2.29], [0, -0.35, 0]);
        P.add(plateGeo(), plate('private'), [0, 0.5, 2.353]);
        P.add(plateGeo(), plate('private'), [0, 0.68, -2.343], [0, Math.PI, 0]);
        P.sym(() => rb(0.07, 0.035, 0.06, 0.012), DARK, [0.88, 1.05, 1.24]);
        P.sym(() => rb(0.1, 0.1, 0.18, 0.04, 2), PAINT, [0.96, 1.09, 1.22], [0, 0.15, 0]);
        P.sym(() => rb(0.025, 0.028, 0.13, 0.01), CHROME, [0.895, 0.93, 0.6]);
        P.sym(() => rb(0.025, 0.028, 0.13, 0.01), CHROME, [0.895, 0.93, -0.62]);
        P.add(rb(0.07, 0.06, 0.2, 0.03, 2), DARK, [0, 1.47, -0.42]);
        P.sym(() => rb(0.02, 0.025, 0.06, 0.01), AMBER, [0.885, 0.78, 1.95]);
      } }),
  ],
  taxi: [
    () => ({ name: 'taxi', W: 1.695, H: 1.6, L: 4.595, belt: 1.02, tumble: 0.15, kEdge: 0.14, planR: 0.25, wr: 0.3, ww: 0.185, track: 0.7, zf: 1.45, zr: -1.25, rim: 'steel', archR: 0.355, archDepth: 0.3,
      profile: [[-2.25, 0.3], [-2.3, 0.4], [-2.29, 0.96], [-2.2, 1.03], [-1.55, 1.05], [-1.32, 1.08], [-0.78, 1.47], [0.52, 1.49], [0.78, 1.44], [1.38, 1.01], [2.18, 0.92], [2.27, 0.86], [2.3, 0.74], [2.3, 0.4], [2.25, 0.3]],
      G: { G0: [1.02, 1.42, 1.24, -1.2], G1: [1.36, 1.375, 0.04, 0.02], G2: [0.02, -99, 0.05, 0], G3: [1.02, 1.09, 0.66, 1.44], G4: [1.35, 0.02, -1.15, -99], G5: [0.33, 2.02, -2.02, 0.56], G6: [0, 0.3, 0.74, 2], G7: [1.45, -1.25, 0.3, 0.355], G8: [0, 0, 0, 0], G9: [0.885, 0.95, 0, 0] },
      plate: 'commercial',
      parts(P) {
        P.add(rb(0.44, 0.16, 0.17, 0.06, 2), { col: [0.92, 0.82, 0.55], rough: 0.3, code: 5, emit: [1.0, 0.74, 0.32] }, [0, 1.565, 0.05]);
        P.add(rb(0.32, 0.03, 0.12, 0.01), DARK, [0, 1.495, 0.05]);
        P.sym(() => rb(0.015, 0.11, 0.015, 0.005), DARK, [0.62, 0.98, 1.9]);
        P.sym(() => rb(0.07, 0.07, 0.1, 0.025, 2), DARK, [0.645, 1.05, 1.9], [0, 0.2, 0]);
        P.lamp(0.36, 0.13, 0.06, [0.56, 0.8, 2.285]);
        P.add(rb(0.64, 0.16, 0.05, 0.02), CHROME, [0, 0.79, 2.284]);
        P.add(rb(0.58, 0.11, 0.05, 0.02), DARK, [0, 0.79, 2.29]);
        P.sym(() => rb(0.42, 0.14, 0.08, 0.03, 2), TAIL, [0.58, 0.86, -2.285]);
        P.add(plateGeo(), plate('commercial'), [0, 0.52, 2.307]);
        P.add(plateGeo(), plate('commercial'), [0, 0.72, -2.297], [0, Math.PI, 0]);
        P.sym(() => rb(0.025, 0.028, 0.12, 0.01), CHROME, [0.85, 0.93, 0.62]);
        P.sym(() => rb(0.025, 0.028, 0.12, 0.01), CHROME, [0.85, 0.93, -0.55]);
        P.sym(() => rb(0.02, 0.025, 0.06, 0.01), AMBER, [0.848, 0.8, 1.98]);
      } }),
  ],
  van: [
    () => ({ name: 'van', W: 1.695, H: 1.85, L: 4.695, belt: 1.05, tumble: 0.1, kEdge: 0.18, planR: 0.35, wr: 0.326, ww: 0.205, track: 0.71, zf: 1.48, zr: -1.37, rim: 'alloy', archR: 0.38, archDepth: 0.32,
      profile: [[-2.29, 0.3], [-2.345, 0.42], [-2.345, 1.15], [-2.32, 1.74], [-2.22, 1.84], [0.92, 1.85], [1.12, 1.8], [1.8, 1.06], [2.18, 0.93], [2.3, 0.84], [2.345, 0.7], [2.345, 0.42], [2.28, 0.3]],
      G: { G0: [1.06, 1.72, 1.66, -2.2], G1: [0.907, 0.05, 0.05, 0.022], G2: [0.62, -1.3, 0.06, 0], G3: [1.06, 1.08, 0.66, 1.76], G4: [1.62, 0.62, -1.25, -99], G5: [0.32, 1.95, -2.05, 0.62], G6: [0, 0, 0, 5], G7: [1.48, -1.37, 0.326, 0.38], G8: [0, 0, 0, 0], G9: [0.93, 0.7, 0, 0] },
      plate: 'private',
      parts(P) {
        P.lamp(0.42, 0.11, 0.16, [0.56, 0.96, 2.22], [-0.3, 0.35, 0]);
        P.add(rb(0.95, 0.3, 0.06, 0.04), DARK, [0, 0.7, 2.335]);
        for (let i = 0; i < 3; i++) P.add(rb(0.92, 0.018, 0.03, 0.008), CHROME, [0, 0.62 + i * 0.08, 2.348]);
        P.sym(() => rb(0.1, 0.6, 0.1, 0.04, 2), TAIL, [0.75, 1.2, -2.32], [0, -0.3, 0]);
        P.add(rb(1.0, 0.05, 0.03, 0.01), CHROME, [0, 1.02, -2.356]);
        P.add(plateGeo(), plate('private'), [0, 0.5, 2.352]);
        P.add(plateGeo(), plate('private'), [0, 0.8, -2.352], [0, Math.PI, 0]);
        P.sym(() => rb(0.07, 0.035, 0.06, 0.012), DARK, [0.86, 1.12, 1.62]);
        P.sym(() => rb(0.1, 0.11, 0.18, 0.045, 2), PAINT, [0.93, 1.16, 1.6], [0, 0.15, 0]);
        P.sym(() => rb(0.025, 0.028, 0.13, 0.01), CHROME, [0.848, 0.98, 1.05]);
        P.sym(() => rb(0.025, 0.028, 0.13, 0.01), CHROME, [0.848, 0.98, 0.45]);
        P.sym(() => rb(0.04, 0.04, 2.6, 0.015), DARK, [0.6, 1.875, -0.6]);
      } }),
  ],
  truck: [
    () => ({ name: 'truck', W: 1.72, H: 3.05, L: 6.2, belt: 1.42, tumble: 0.06, kEdge: 0.14, planR: 0.25, wr: 0.37, ww: 0.205, track: 0.72, trackR: 0.74, dual: true, zf: 2.25, zr: -0.9, rim: 'truck', archR: 0.44, archDepth: 0.35, cell: 0.05,
      profile: [[1.85, 0.62], [1.85, 2.22], [1.93, 2.32], [2.8, 2.33], [2.96, 2.24], [3.07, 1.3], [3.1, 1.12], [3.1, 0.55], [3.04, 0.46], [1.9, 0.46]],
      G: { G0: [1.42, 2.16, 2.88, 2.02], G1: [0.12, 0.0, 0.05, 0.025], G2: [-99, -99, 0.05, 0], G3: [1.36, 9, 0.74, 2.18], G4: [2.96, 1.98, -99, -99], G5: [0.62, 2.98, -99, 0.7], G6: [0, 1.2, 1.55, 2], G7: [2.25, -0.9, 0.37, 0.44], G8: [2.4, 0, 0, 0] },
      plate: 'commercial',
      parts(P) {
        P.add(rb(2.03, 2.05, 4.9, 0.05, 2), { col: [0.8, 0.81, 0.82], rough: 0.35, metal: 0.55, code: 11 }, [0, 2.005, -0.65]);
        P.add(rb(2.05, 0.1, 4.92, 0.02), DARK, [0, 0.95, -0.65]);
        P.add(rb(0.9, 0.22, 5.9, 0.03), DARK, [0, 0.72, -0.15]);
        P.add(rb(0.45, 0.4, 0.8, 0.1, 2), { col: [0.25, 0.26, 0.27], rough: 0.4, metal: 0.6 }, [0.66, 0.7, 0.75]);
        P.sym(() => rb(0.6, 0.06, 1.05, 0.02), DARK, [0.74, 0.93, -0.9]);
        P.add(rb(1.9, 0.1, 0.08, 0.02), DARK, [0, 0.62, -3.06]);
        P.sym(() => rb(0.26, 0.11, 0.06, 0.02), TAIL, [0.8, 0.74, -3.08]);
        P.lamp(0.3, 0.17, 0.08, [0.58, 0.8, 3.08]);
        P.add(rb(1.25, 0.2, 0.05, 0.03), DARK, [0, 1.06, 3.09]);
        P.add(rb(1.74, 0.22, 0.12, 0.05), { col: [0.5, 0.51, 0.53], rough: 0.45, metal: 0.5 }, [0, 0.55, 3.07]);
        P.sym(() => rb(0.07, 0.07, 0.07, 0.02), AMBER, [0.8, 0.8, 3.08]);
        P.sym(() => rb(0.24, 0.03, 0.03, 0.01), DARK, [0.97, 1.95, 2.92]);
        P.sym(() => rb(0.06, 0.34, 0.16, 0.025), DARK, [1.08, 1.9, 2.92]);
        P.sym(() => rb(0.1, 0.04, 0.45, 0.01), DARK, [0.82, 0.42, 2.45]);
        P.add(plateGeo(), plate('commercial'), [0, 0.52, 3.135]);
        P.add(plateGeo(), plate('commercial'), [0, 0.76, -3.105], [0, Math.PI, 0]);
      } }),
  ],
  bus: [
    () => ({ name: 'bus', W: 2.49, H: 3.12, L: 10.5, belt: 1.12, tumble: 0.03, kEdge: 0.3, planR: 0.4, wr: 0.48, ww: 0.275, track: 0.98, trackR: 0.9, dual: true, zf: 2.95, zr: -2.45, rim: 'truck', archR: 0.56, archDepth: 0.45, cell: 0.07,
      profile: [[-5.2, 0.32], [-5.25, 0.42], [-5.25, 2.88], [-5.14, 3.08], [-4.9, 3.12], [4.92, 3.12], [5.16, 3.02], [5.22, 2.82], [5.25, 0.45], [5.2, 0.32]],
      G: { G0: [1.18, 2.58, 3.8, -4.85], G1: [0, 0, 0.08, 0.05], G2: [-4.0, -99, 0.075, 1.3], G3: [1.02, 1.55, 1.12, 2.72], G4: [-99, -99, -99, -99], G5: [0.3, 5.08, -5.08, 0.72], G6: [0, 0.42, 1.0, 3], G7: [2.95, -2.45, 0.48, 0.56], G8: [0, 0, 0, 0] },
      plate: 'private',
      parts(P) {
        P.add(rb(1.9, 0.24, 3.4, 0.09, 2), { col: [0.8, 0.8, 0.78], rough: 0.5 }, [0, 3.22, 0.3]);
        P.add(rb(2.1, 0.3, 0.05, 0.03), DARK, [0, 2.9, 5.235]);
        const SIGN = { col: [0.05, 0.03, 0.01], code: 5, emit: [1.0, 0.45, 0.08], rough: 0.3 };
        P.add(rb(1.8, 0.19, 0.02, 0.008), SIGN, [0, 2.9, 5.262]);
        P.add(rb(0.02, 0.17, 1.1, 0.008), SIGN, [1.25, 2.55, 3.0]);
        P.add(rb(1.1, 0.17, 0.02, 0.008), SIGN, [0, 2.85, -5.262]);
        P.lamp(0.32, 0.15, 0.06, [0.92, 0.72, 5.24]);
        P.sym(() => rb(0.08, 0.08, 0.05, 0.02), AMBER, [1.12, 0.72, 5.24]);
        P.sym(() => rb(0.14, 0.5, 0.06, 0.03, 2), TAIL, [1.08, 1.05, -5.25]);
        P.add(rb(1.5, 0.45, 0.04, 0.02), DARK, [0, 0.95, -5.255]);
        P.sym(() => rod([1.12, 2.82, 5.05], [1.36, 2.42, 5.5], 0.025), DARK, [0, 0, 0]);
        P.sym(() => rb(0.1, 0.38, 0.15, 0.04, 2), DARK, [1.38, 2.25, 5.52]);
        P.add(rb(0.035, 2.15, 0.95, 0.02), GLASS, [1.243, 1.48, 4.45]);
        P.add(rb(0.035, 2.15, 1.05, 0.02), GLASS, [1.243, 1.48, -0.75]);
        P.add(rb(0.02, 2.0, 0.02, 0.005), BLACK, [1.262, 1.48, 4.45]);
        P.add(rb(0.02, 2.0, 0.02, 0.005), BLACK, [1.262, 1.48, -0.75]);
        P.add(plateGeo(), plate('private'), [0, 0.5, 5.27]);
        P.add(plateGeo(), plate('private'), [0, 0.75, -5.27], [0, Math.PI, 0]);
      } }),
  ],
};

// ---------------------------------------------------------------------------------------------------------------------------
// boats: a lofted hull (u = 0 stern .. 1 bow, sections from keel to sheer), deck, bulwarks; y = 0 is the waterline
function hullGeo(H) {
  const { L, B, fbS, fbB, draft, transom = 0.75, bulwark = 0.4, t = 0.07 } = H;
  const NU = 34, NV = 12;
  const halfB = (u) => (u < 0.55 ? B / 2 * (transom + (1 - transom) * Math.sin(Math.min(1, u / 0.55) * Math.PI / 2)) : B / 2 * Math.sqrt(Math.max(0, 1 - Math.pow((u - 0.55) / 0.45, 2.2))));
  const sheer = (u) => fbS + (fbB - fbS) * Math.pow(u, 2);
  const keel = (u) => -draft * (u < 0.62 ? 1 : 1 - 0.92 * Math.pow((u - 0.62) / 0.38, 1.5)) * (u < 0.06 ? 0.8 + 3.3 * u : 1);
  const z = (u) => -L / 2 + u * L;
  const pos = [], uv = [], idx = [];
  const W = 2 * NV + 1;
  for (let i = 0; i <= NU; i++) {
    const u = i / NU, b = halfB(u), k = keel(u), s = sheer(u), p = 1.15 + 1.4 * Math.pow(u, 3);
    for (let j = 0; j < W; j++) {
      const v = Math.abs(j - NV) / NV, a = v * Math.PI / 2, sx = j < NV ? -1 : 1;
      const x = sx * b * Math.pow(Math.sin(a), p), y = k + (s - k) * (1 - Math.cos(a));
      pos.push(x, y, z(u)); uv.push(u * L, s - y);
    }
  }
  for (let i = 0; i < NU; i++) for (let j = 0; j < W - 1; j++) { const a = i * W + j, b = a + 1, c = a + W, d = c + 1; idx.push(a, c, b, b, c, d); }
  let g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  // make the hull face outward: a vertex on the +x side at mid length must have a +x normal
  const probe = (Math.round(NU / 2) * W + NV + Math.round(NV / 2));
  if (g.attributes.normal.getX(probe) < 0) { for (let q = 0; q < idx.length; q += 3) { const tmp = idx[q + 1]; idx[q + 1] = idx[q + 2]; idx[q + 2] = tmp; } g.setIndex(idx); g.computeVertexNormals(); }
  const out = [tag(g, { paint: 1, rough: 0.32, metal: 0.05, code: 9 })];
  // transom (flat stern face)
  { const sp = [], su = []; const s0 = sheer(0), k0 = keel(0); sp.push(0, (s0 + k0) / 2, -L / 2); su.push(0, s0 - (s0 + k0) / 2);
    for (let j = 0; j < W; j++) { sp.push(pos[j * 3], pos[j * 3 + 1], pos[j * 3 + 2]); su.push(0, s0 - pos[j * 3 + 1]); }
    const ti = []; for (let j = 1; j < W; j++) ti.push(0, j, j + 1);
    const tg = new THREE.BufferGeometry(); tg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3)); tg.setAttribute('uv', new THREE.Float32BufferAttribute(su, 2)); tg.setIndex(ti); tg.computeVertexNormals();
    if (tg.attributes.normal.getZ(0) > 0) { for (let q = 0; q < ti.length; q += 3) { const tmp = ti[q + 1]; ti[q + 1] = ti[q + 2]; ti[q + 2] = tmp; } tg.setIndex(ti); tg.computeVertexNormals(); }
    out.push(tag(tg, { paint: 1, rough: 0.32, metal: 0.05, code: 9 })); }
  // deck, bulwark inner faces and gunwale caps as strips along the length
  const strip = (fa, fb, o, up) => {
    const sp = [], si = [];
    for (let i = 0; i <= NU; i++) { const u = Math.min(i / NU, 0.985); sp.push(...fa(u), ...fb(u)); }
    for (let i = 0; i < NU; i++) { const a = 2 * i; si.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3)); sg.setIndex(si); sg.computeVertexNormals();
    const n = sg.attributes.normal; const mid = 2 * Math.round(NU / 2);
    const dot = n.getX(mid) * up[0] + n.getY(mid) * up[1] + n.getZ(mid) * up[2];
    if (dot < 0) { for (let q = 0; q < si.length; q += 3) { const tmp = si[q + 1]; si[q + 1] = si[q + 2]; si[q + 2] = tmp; } sg.setIndex(si); sg.computeVertexNormals(); }
    out.push(tag(sg, o));
  };
  const inner = (u) => Math.max(0, halfB(u) - t);
  const deckY = (u) => sheer(u) - bulwark;
  strip((u) => [-inner(u), deckY(u), z(u)], (u) => [inner(u), deckY(u), z(u)], H.deck ?? { col: [0.3, 0.38, 0.34], rough: 0.8 }, [0, 1, 0]);
  for (const s of [-1, 1]) {
    strip((u) => [s * inner(u), sheer(u), z(u)], (u) => [s * inner(u), deckY(u), z(u)], H.wall ?? WHITE, [-s, 0, 0]);
    strip((u) => [s * halfB(u), sheer(u), z(u)], (u) => [s * inner(u), sheer(u), z(u)], H.cap ?? WHITE, [0, 1, 0]);
  }
  return { parts: out, halfB, sheer, deckY, z };
}

const BOAT = {
  fishing: (seed, o) => {
    const P = new Parts();
    const h = hullGeo({ L: 10.5, B: 2.8, fbS: 1.0, fbB: 1.85, draft: 0.75, transom: 0.72, bulwark: 0.42, deck: { col: [0.24, 0.34, 0.3], rough: 0.85 } });
    P.list.push(...h.parts);
    const zc = -0.9, dy = h.deckY(0.41);
    P.add(rb(1.75, 1.7, 2.0, 0.1, 2), WHITE, [0, dy + 0.85, zc]);
    P.add(rb(1.95, 0.09, 2.3, 0.04), WHITE, [0, dy + 1.74, zc]);
    P.add(rb(1.5, 0.48, 0.03, 0.02), GLASS, [0, dy + 1.25, zc + 1.005]);
    P.sym(() => rb(0.03, 0.46, 0.62, 0.02), GLASS, [0.882, dy + 1.25, zc + 0.42]);
    P.sym(() => rb(0.03, 0.46, 0.62, 0.02), GLASS, [0.882, dy + 1.25, zc - 0.4]);
    P.add(rb(0.62, 1.3, 0.03, 0.02), { col: [0.1, 0.16, 0.22], rough: 0.5 }, [0, dy + 0.7, zc - 1.005]);
    P.add(new THREE.TorusGeometry(0.26, 0.055, 6, 16), { col: [0.9, 0.3, 0.06], rough: 0.6 }, [0.9, dy + 0.9, zc - 0.2], [0, Math.PI / 2, 0]);
    P.add(cylY(0.05, 0.06, 3.4, 8), WHITE, [0, dy + 1.8 + 1.7, zc - 0.6]);
    P.add(rb(1.5, 0.05, 0.05, 0.015), WHITE, [0, dy + 4.2, zc - 0.6]);
    P.add(rb(0.9, 0.07, 0.14, 0.03), { col: [0.85, 0.85, 0.85], rough: 0.4 }, [0, dy + 2.05, zc + 0.3]);
    P.add(cylY(0.03, 0.03, 0.25, 6), DARK, [0, dy + 1.9, zc + 0.3]);
    P.add(cylY(0.12, 0.12, 0.2, 10), WHITE, [0.5, dy + 1.9, zc - 0.2]);
    // stern gear: net heap, buoys, a flag
    P.add(new THREE.SphereGeometry(0.7, 12, 8), { col: [0.12, 0.3, 0.2], rough: 0.95 }, [0.2, h.deckY(0.12) + 0.12, -3.6], [0, 0.4, 0], [1.1, 0.32, 1.4]);
    for (let i = 0; i < 3; i++) P.add(new THREE.SphereGeometry(0.17, 10, 8), { col: [0.95, 0.38, 0.05], rough: 0.5 }, [-0.7 + i * 0.25, h.deckY(0.2) + 0.17, -2.6 + hsh(seed + i) * 0.4]);
    P.add(cylY(0.025, 0.025, 2.2, 6), WHITE, [0.9, h.sheer(0.02) + 1.1, -5.0]);
    P.add(new THREE.PlaneGeometry(0.55, 0.36), { col: [0.85, 0.1, 0.08], rough: 0.8 }, [0.9, h.sheer(0.02) + 1.95, -5.29], [0, Math.PI / 2, 0]);
    // tyre fenders hung on both sides
    for (const s of [-1, 1]) for (const u of [0.25, 0.45, 0.65]) {
      const x = s * (h.halfB(u) + 0.06);
      P.add(new THREE.TorusGeometry(0.22, 0.08, 6, 14), RUBBER, [x, h.sheer(u) - 0.55, h.z(u)], [0, Math.PI / 2, 0]);
      P.add(cylY(0.008, 0.008, 0.36, 4), DARK, [x, h.sheer(u) - 0.18, h.z(u)]);
    }
    // squid-fishing lamp lines
    const lamps = o.lamps ?? hsh(seed * 7.7 + 1.1) < 0.5;
    if (lamps) {
      for (const s of [-0.32, 0.32]) {
        P.add(cylY(0.012, 0.012, 9.2, 4), DARK, [s, 3.05, -0.4], [Math.PI / 2, 0, 0]);
        for (let i = 0; i < 12; i++) P.add(new THREE.SphereGeometry(0.11, 8, 6), { col: [0.92, 0.92, 0.86], rough: 0.2, code: 10, emit: [1.0, 0.95, 0.85] }, [s, 2.86, -4.6 + i * 0.76]);
      }
      P.add(cylY(0.04, 0.04, 3.1 - h.deckY(0.95), 6), WHITE, [0, (3.1 + h.deckY(0.93)) / 2, 4.2]);
      P.add(cylY(0.04, 0.04, 3.1 - h.deckY(0.06), 6), WHITE, [0, (3.1 + h.deckY(0.06)) / 2, -4.6]);
    }
    return { geo: P.merge(), G: { G6: [0.1, 0.3, 0.13, 0] }, size: SIZES.fishing };
  },
  ferry: (seed) => {
    const P = new Parts();
    const h = hullGeo({ L: 64, B: 13, fbS: 4.2, fbB: 6.2, draft: 2.6, transom: 0.86, bulwark: 1.1, t: 0.25, deck: { col: [0.36, 0.38, 0.4], rough: 0.8 } });
    P.list.push(...h.parts);
    const y0 = 4.5;
    const deck = (w, hh, l, y, z) => { P.add(rb(w, hh, l, 0.35, 2), WHITE, [0, y + hh / 2, z]); return y + hh; };
    const win = (len, hh, x, y, z) => { const g = new THREE.PlaneGeometry(len, hh); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * len, uv.getY(i)); P.add(g, { col: [0.86, 0.87, 0.86], rough: 0.4, code: 8, emit: [1.0, 0.78, 0.45] }, [x, y, z], [0, x > 0 ? Math.PI / 2 : -Math.PI / 2, 0]); };
    let y = deck(12.2, 2.8, 42, y0, -6);
    win(40, 1.2, 6.11, y0 + 1.5, -6); win(40, 1.2, -6.11, y0 + 1.5, -6);
    const y1 = y; y = deck(11.4, 2.6, 30, y1, -8);
    win(28, 1.1, 5.71, y1 + 1.4, -8); win(28, 1.1, -5.71, y1 + 1.4, -8);
    const y2 = y; deck(13.0, 2.4, 6, y2, 4);
    P.add(rb(12.4, 0.9, 0.05, 0.02), GLASS, [0, y2 + 1.4, 7.02]);
    P.sym(() => rb(0.05, 0.9, 4.4, 0.02), GLASS, [6.51, y2 + 1.4, 4]);
    P.add(rb(2.8, 5.4, 4.4, 0.7, 2), WHITE, [0, y2 + 2.5, -16], [-0.1, 0, 0]);
    P.add(rb(2.9, 1.1, 4.5, 0.5, 2), { col: [0.03, 0.08, 0.3], rough: 0.4 }, [0, y2 + 4.1, -16.4], [-0.1, 0, 0]);
    P.add(rb(2.95, 0.6, 4.55, 0.25, 1), BLACK, [0, y2 + 5.0, -16.5], [-0.1, 0, 0]);
    P.add(cylY(0.18, 0.22, 6.5, 8), WHITE, [0, y2 + 2.4 + 3.2, 3.2]);
    P.add(rb(3.0, 0.12, 0.3, 0.05), WHITE, [0, y2 + 2.4 + 4.6, 3.2]);
    P.add(rb(2.0, 0.08, 0.3, 0.03), DARK, [0, y2 + 2.4 + 5.6, 3.2]);
    for (const s of [-1, 1]) for (const zz of [-18, -2]) P.add(new THREE.CapsuleGeometry(0.9, 4.2, 4, 10), { col: [0.95, 0.42, 0.06], rough: 0.5 }, [s * 6.2, y1 + 0.9, zz], [Math.PI / 2, 0, 0]);
    for (const [w, l, yy, zz] of [[12.2, 42, y1, -6], [11.4, 30, y2, -8]]) for (const s of [-1, 1]) P.add(rb(0.06, 0.06, l, 0.02), WHITE, [s * (w / 2 - 0.05), yy + 1.0, zz]);
    P.add(rb(10, 0.06, 0.06, 0.02), WHITE, [0, y1 + 1.0, 15]);
    return { geo: P.merge(), G: { G6: [0.6, 1.8, 0.9, 0] }, size: SIZES.ferry };
  },
  yacht: (seed) => {
    const P = new Parts();
    const h = hullGeo({ L: 12, B: 3.9, fbS: 1.05, fbB: 1.4, draft: 0.55, transom: 0.84, bulwark: 0.06, t: 0.04, deck: { col: [0.82, 0.82, 0.78], rough: 0.6 } });
    P.list.push(...h.parts);
    const dy = h.deckY(0.55);
    P.add(rb(2.3, 0.5, 4.6, 0.2, 2), WHITE, [0, dy + 0.2, 0.7]);
    P.sym(() => rb(0.03, 0.13, 2.4, 0.03), GLASS, [1.14, dy + 0.3, 0.6]);
    P.add(rb(1.4, 0.12, 0.03, 0.03), GLASS, [0, dy + 0.3, 3.0]);
    P.add(rb(2.2, 0.1, 2.4, 0.05), { col: [0.4, 0.26, 0.14], rough: 0.7 }, [0, h.deckY(0.2) - 0.02, -3.2]);
    P.add(cylY(0.024, 0.02, 0.9, 6), CHROME, [0, h.deckY(0.12) + 0.45, -4.2]);
    P.add(new THREE.TorusGeometry(0.32, 0.02, 4, 18), CHROME, [0, h.deckY(0.12) + 0.9, -4.2], [Math.PI / 2, 0, 0]);
    const mz = 1.6, top = dy + 16;
    P.add(cylY(0.07, 0.09, 16, 10), { col: [0.85, 0.86, 0.88], rough: 0.3, metal: 0.6 }, [0, dy + 8, mz]);
    P.add(rb(2.4, 0.04, 0.07, 0.02), { col: [0.85, 0.86, 0.88], rough: 0.3, metal: 0.6 }, [0, dy + 10.5, mz]);
    P.add(cylY(0.06, 0.06, 4.6, 8), { col: [0.85, 0.86, 0.88], rough: 0.3, metal: 0.6 }, [0, dy + 1.9, mz - 2.3], [Math.PI / 2, 0, 0]);
    P.add(new THREE.CapsuleGeometry(0.17, 4.1, 4, 10), { col: [0.03, 0.06, 0.18], rough: 0.7 }, [0, dy + 2.08, mz - 2.3], [Math.PI / 2, 0, 0]);
    P.add(rod([0, top, mz], [0, h.sheer(0.99) + 0.05, 5.85], 0.015, 4), DARK, [0, 0, 0]);
    P.add(rod([0, top, mz], [0, h.sheer(0.01) + 0.05, -5.9], 0.015, 4), DARK, [0, 0, 0]);
    P.add(rod([0, dy + 10.5, mz], [1.6, h.sheer(0.55), 0.6], 0.01, 4), DARK, [0, 0, 0]);
    P.add(rod([0, dy + 10.5, mz], [-1.6, h.sheer(0.55), 0.6], 0.01, 4), DARK, [0, 0, 0]);
    return { geo: P.merge(), G: { G6: [0.08, 0.2, 0.1, 0] }, size: SIZES.yacht };
  },
};

// ---------------------------------------------------------------------------------------------------------------------------
// variants (built lazily, cached), palettes, instancing
const variants = new Map();
function buildCarVariant(kind, vi, key, partSeed) {
  const S = SPEC[kind][Math.min(vi, SPEC[kind].length - 1)]();
  S.archZ = [S.zf, S.zr];
  const P = new Parts();
  P.add(bodyGeo(S), SHELL);
  addWheels(P, S);
  S.parts(P, partSeed);
  return { key, kind, geo: P.merge(), mat: vehicleMaterial(S.G, kind + ':' + Math.min(vi, SPEC[kind].length - 1)), size: [S.W, S.H, S.L], wr: S.wr, roofY: S.roofY ?? 0, spec: S };
}
// kei-truck cargo variants: 0 crates, 1 tarp, 2 empty bed
const KT_SEEDS = [0, 0, 0];
(function findKeiTruckSeeds() { for (let v = 0; v < 3; v++) for (let sd = 0; sd < 200; sd++) { const k = hsh(sd * 3.1 + 0.7); if ((v === 0 && k < 0.45) || (v === 1 && k >= 0.45 && k < 0.75) || (v === 2 && k >= 0.75)) { KT_SEEDS[v] = sd; break; } } })();
function getVariant(kind, vi) {
  const key = `${kind}:${vi}`;
  if (variants.has(key)) return variants.get(key);
  let V;
  if (BOAT[kind]) {
    const b = BOAT[kind](vi * 13 + 1, { lamps: kind === 'fishing' ? vi === 1 : undefined });
    V = { key, kind, geo: b.geo, mat: vehicleMaterial(b.G, key), size: b.size, wr: 0, boat: true };
  } else if (kind === 'keitruck') V = buildCarVariant(kind, 0, key, KT_SEEDS[vi] ?? 0);
  else V = buildCarVariant(kind, vi, key, vi * 17 + 3);
  variants.set(key, V);
  return V;
}
function variantIndex(kind, o, seed) {
  if (o.variant != null) return o.variant;
  if (kind === 'kei') return hsh(seed * 2.3 + 0.1) < 0.62 ? 0 : 1;
  if (kind === 'keitruck') return Math.floor(hsh(seed * 5.1 + 0.3) * 3);
  if (kind === 'fishing') return o.lamps === true ? 1 : o.lamps === false ? 0 : hsh(seed * 7.7 + 1.1) < 0.5 ? 1 : 0;
  return 0;
}
const PAL = {
  kei: [0xf3f1ec, 0xf3f1ec, 0xc9ccd0, 0xa9d6c6, 0xe9b9bd, 0xf1dfa6, 0x93bde3, 0x2a2a30, 0x7a5a48, 0xb8433f, 0xd9cfbd, 0x9aa88a],
  keitruck: [0xf2f2ee, 0xf2f2ee, 0xf2f2ee, 0xc5c9cc, 0x9cc3d6, 0x6e9a72],
  sedan: [0xf2f2f0, 0xbfc3c8, 0x1c1d22, 0x4a4f57, 0x24345a, 0x6e1f26, 0xe8e6df, 0x8a8f96],
  van: [0xf4f4f1, 0x1b1c20, 0xbfc3c8, 0x2c3a5c, 0x6d7278, 0xe5e2d8],
  truck: [0xf2f2f0, 0x2a5aa8, 0x2f7a4a, 0xf2f2f0, 0xd8d8d4],
  bus: [0xf0ece0, 0xf4f4f2, 0xe8e2cc],
  fishing: [0xf4f4f2, 0xf4f4f2, 0xf4f4f2, 0x2a62b8, 0xd6e4ea],
  ferry: [0xf4f4f2, 0xf4f4f2, 0x1d3a7a],
  yacht: [0xf6f6f4, 0xf6f6f4, 0x1b2a4a],
};
const PAL2 = {
  kei: [0xf3f1ec, 0x2a2a30, 0xf3f1ec, 0x6b4a3a], truck: [0x2a62b8, 0x2f8a4e, 0xe0552a, 0x7a3fa0], bus: [0x2f8a4e, 0x2a62b8, 0xe07a1e, 0xc23a3a],
  fishing: [0x2a62b8, 0xc23a3a, 0x2f8a4e, 0x1b2a4a], ferry: [0x1d3a7a, 0x2a62b8, 0x2f8a4e], yacht: [0x1b2a4a, 0x2a62b8, 0x8a1f2a],
};
const TAXI = [[0x141416, 0x141416], [0xf2c230, 0x2f8a4e], [0xf27a1e, 0xf4f2ec], [0xf4f2ec, 0x2a62b8], [0x1f2a4a, 0x1f2a4a], [0x2f8a4e, 0xf2c230]];
function colours(kind, seed, o) {
  const pick = (a, s) => a[Math.floor(hsh(seed * s + 0.37) * a.length) % a.length];
  let c1, c2;
  if (kind === 'taxi') { const t = pick(TAXI, 3.3); c1 = t[0]; c2 = t[1]; }
  else { c1 = pick(PAL[kind] ?? PAL.sedan, 1.7); c2 = pick(PAL2[kind] ?? [0x202024], 4.9); }
  if (kind === 'kei' && c2 === c1) c2 = 0x2a2a30;
  return [new THREE.Color(o.color ?? c1), new THREE.Color(o.color2 ?? c2)];
}
function resolve(o) {
  const kind = kindOf(o.kind ?? 'sedan');
  if (!SPEC[kind] && !BOAT[kind]) throw new Error(`vehicles: unknown kind ${o.kind}`);
  const seed = o.seed ?? 0;
  const V = getVariant(kind, variantIndex(kind, o, seed));
  const [c1, c2] = colours(kind, seed, o);
  const twoTone = kind === 'kei' && V.roofY ? (o.twoTone ?? hsh(seed * 9.1 + 2.0) < 0.35) : false;
  return { kind, seed, V, c1, c2, lights: o.lights ?? 0, brake: o.brake ?? 0, hazard: o.hazard ?? 0, tt: twoTone ? V.roofY : 0 };
}
function instMesh(V, n) {
  const g = new THREE.BufferGeometry();
  for (const k of Object.keys(V.geo.attributes)) g.setAttribute(k, V.geo.attributes[k]);
  g.setIndex(V.geo.index);
  g.boundingBox = V.geo.boundingBox; g.boundingSphere = V.geo.boundingSphere;
  g.setAttribute('iPaint2', new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3));
  g.setAttribute('iParam', new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4));
  const m = new THREE.InstancedMesh(g, V.mat, n);
  m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3);
  m.castShadow = true; m.receiveShadow = true; m.name = 'vehicle:' + V.key;
  return m;
}
function setInst(m, i, r) {
  m.setColorAt(i, r.c1);
  m.geometry.attributes.iPaint2.setXYZ(i, r.c2.r, r.c2.g, r.c2.b);
  m.geometry.attributes.iParam.setXYZW(i, r.lights, r.brake, r.hazard, r.tt);
  m.instanceColor.needsUpdate = true; m.geometry.attributes.iPaint2.needsUpdate = true; m.geometry.attributes.iParam.needsUpdate = true;
}
// soft contact shadow
let blobMat = null;
function blobMaterial() {
  if (blobMat) return blobMat;
  const N = 64, data = new Uint8Array(N * N * 4);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const x = Math.abs(i + 0.5 - N / 2) / (N / 2), y = Math.abs(j + 0.5 - N / 2) / (N / 2);
    const q = Math.hypot(Math.max(x - 0.55, 0), Math.max(y - 0.7, 0)) / 0.42;
    const a = Math.pow(clamp(1 - q, 0, 1), 1.6);
    data.set([255, Math.round(255 * a), 255, 255], (j * N + i) * 4);
  }
  const t = new THREE.DataTexture(data, N, N, THREE.RGBAFormat); t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearFilter; t.needsUpdate = true;
  blobMat = new THREE.MeshBasicMaterial({ color: 0x000000, alphaMap: t, transparent: true, opacity: 0.62, depthWrite: false, fog: true });
  return blobMat;
}
function blobGeo(V) { const g = new THREE.PlaneGeometry(V.size[0] * 1.3, V.size[2] * 1.12); g.rotateX(-Math.PI / 2); g.translate(0, 0.025, 0); return g; }

// ---------------------------------------------------------------------------------------------------------------------------
export function makeCar(o = {}) {
  const r = resolve(o);
  const mesh = instMesh(r.V, 1);
  setInst(mesh, 0, r);
  const g = new THREE.Group(); g.name = 'car:' + r.kind; g.add(mesh);
  if (o.blob) { const b = new THREE.Mesh(blobGeo(r.V), blobMaterial()); b.renderOrder = 1; b.castShadow = false; b.receiveShadow = false; g.add(b); }
  g.userData = {
    kind: r.kind, variant: r.V.key, size: r.V.size, wheelR: r.V.wr, mesh,
    setLights(v) { r.lights = v; setInst(mesh, 0, r); }, setBrake(v) { r.brake = v; setInst(mesh, 0, r); }, setHazard(v) { r.hazard = v; setInst(mesh, 0, r); },
    setColors(c1, c2) { if (c1 != null) r.c1 = new THREE.Color(c1); if (c2 != null) r.c2 = new THREE.Color(c2); setInst(mesh, 0, r); },
  };
  return g;
}
export function makeBoat(o = {}) {
  const r = resolve({ kind: 'fishing', ...o });
  if (!r.V.boat) throw new Error(`vehicles: ${o.kind} is not a boat`);
  const mesh = instMesh(r.V, 1);
  setInst(mesh, 0, r);
  const g = new THREE.Group(); g.name = 'boat:' + r.kind; g.add(mesh);
  g.userData = { kind: r.kind, variant: r.V.key, size: r.V.size, mesh, setLights(v) { r.lights = v; setInst(mesh, 0, r); }, setColors(c1, c2) { if (c1 != null) r.c1 = new THREE.Color(c1); if (c2 != null) r.c2 = new THREE.Color(c2); setInst(mesh, 0, r); } };
  return g;
}
export function makeFleet(list, opts = {}) {
  const root = new THREE.Group(); root.name = 'fleet';
  const groups = new Map();
  const items = list.map((it, i) => { const r = resolve(it); if (!groups.has(r.V.key)) groups.set(r.V.key, { V: r.V, idx: [] }); const gr = groups.get(r.V.key); r.slot = gr.idx.length; gr.idx.push(i); r.group = gr; return r; });
  const blob = opts.blob ?? true;
  for (const gr of groups.values()) {
    gr.mesh = instMesh(gr.V, gr.idx.length); root.add(gr.mesh);
    if (blob && !gr.V.boat) { gr.blob = new THREE.InstancedMesh(blobGeo(gr.V), blobMaterial(), gr.idx.length); gr.blob.renderOrder = 1; root.add(gr.blob); }
  }
  items.forEach((r) => setInst(r.group.mesh, r.slot, r));
  const M = new THREE.Matrix4(), Mb = new THREE.Matrix4(), e = new THREE.Euler(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3();
  const api = {
    root, items, count: items.length,
    set(i, x, y, z, ry = 0, rx = 0, rz = 0, sc = 1) {
      const r = items[i]; e.set(rx, ry, rz, 'YXZ'); q.setFromEuler(e); M.compose(p.set(x, y, z), q, s.set(sc, sc, sc));
      r.group.mesh.setMatrixAt(r.slot, M);
      if (r.group.blob) { q.setFromAxisAngle(p.set(0, 1, 0), ry); Mb.compose(p.set(x, y, z), q, s.set(sc, sc, sc)); r.group.blob.setMatrixAt(r.slot, Mb); }
    },
    setMatrix(i, m) { const r = items[i]; r.group.mesh.setMatrixAt(r.slot, m); if (r.group.blob) r.group.blob.setMatrixAt(r.slot, m); },
    setLights(i, v, brake) { const r = items[i]; r.lights = v; if (brake != null) r.brake = brake; setInst(r.group.mesh, r.slot, r); },
    commit() { for (const gr of groups.values()) { gr.mesh.instanceMatrix.needsUpdate = true; gr.mesh.boundingSphere = null; gr.mesh.boundingBox = null; if (gr.blob) { gr.blob.instanceMatrix.needsUpdate = true; gr.blob.boundingSphere = null; } } },
  };
  list.forEach((it, i) => api.set(i, it.x ?? 0, it.y ?? 0, it.z ?? 0, it.rotY ?? 0, it.rotX ?? 0, it.rotZ ?? 0, it.scale ?? 1));
  api.commit();
  root.userData.fleet = api;
  return api;
}