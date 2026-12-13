// ape_b — the star ape, take B: comedic anime proportions. A huge rounded upper body, very long arms that nearly drag
// their fists, short bowed legs, an oversized head with big round eyes and a wide puppet mouth; chunky fur tufts on the
// silhouette (shoulders, elbows, back, cheeks); warm charcoal-brown fur with a light tan face mask and chest.
// Our own design (no Kong). 60 m to the top of the head, feet at LAYOUT.ape, facing +z.
// Body: one SkinnedMesh (SDF surface nets) on a 22-bone rig with smooth weights from the SDF primitives themselves;
// the jaw is a separate shell in the same mesh so the mouth opens on a real dark cavity with teeth and a tongue.
// Joint naming follows the film's layout: the L side is -x (screen-left from the city), where the crystal lands.
// Everything is a pure function of (t, S): no state between frames.
import * as THREE from 'three';
import { meshSDF, sphere, ellipsoid, capsule, roundCone, smin, smax } from '../lib/sdf.js';
import { toonMaterial, outline, eyeMaterial, glowMaterial, furShells, smoothOutlineNormals } from './toon.js';

const V3 = THREE.Vector3;
const CENTER_Y = 32;          // tumble pivot (body space)
const HEAD_S = 1.14;          // comedic oversized head (scale on the head bone)
const BODY_S = 60 / (48.5 + 11.5 * HEAD_S);   // keeps the top of the head at 60 m
const LIP = 45.45;            // lip line (rest, body space)
const FUR = 0x6b4a3d, FUR_DARK = 0x3a2823, TAN = 0xe2b083, MOUTH = 0x3a0d14, TONGUE = 0xd8606a, TEETH = 0xfff6e6, INK = 0x1b0f12;
const GOLD = 0xffcf3a;

// ---- rig (rest positions in body space: origin at the feet, +z forward, L = -x)
const REST = [
  ['base', null, [0, 0, 0]], ['hips', 'base', [0, 16, 0]], ['spine1', 'hips', [0, 22, 0.5]], ['spine2', 'spine1', [0, 29, 1]], ['spine3', 'spine2', [0, 36, 0.5]],
  ['neck', 'spine3', [0, 43.5, 0.5]], ['head', 'neck', [0, 48.5, 2]], ['jaw', 'head', [0, 46.9, 1.6]],
  ['clavL', 'spine3', [-6, 41, -0.5]], ['armL', 'clavL', [-18.5, 41.5, -0.5]], ['foreL', 'armL', [-26, 25, 1.5]], ['handL', 'foreL', [-28.5, 10.5, 4.5]],
  ['clavR', 'spine3', [6, 41, -0.5]], ['armR', 'clavR', [18.5, 41.5, -0.5]], ['foreR', 'armR', [26, 25, 1.5]], ['handR', 'foreR', [28.5, 10.5, 4.5]],
  ['thighL', 'hips', [-7.5, 15, 0]], ['shinL', 'thighL', [-10.8, 8, 2]], ['footL', 'shinL', [-9.8, 2.8, 0.5]],
  ['thighR', 'hips', [7.5, 15, 0]], ['shinR', 'thighR', [10.8, 8, 2]], ['footR', 'shinR', [9.8, 2.8, 0.5]],
];
const BI = Object.fromEntries(REST.map((r, i) => [r[0], i]));
const RP = Object.fromEntries(REST.map((r) => [r[0], new V3(...r[2])]));

// ---- SDF primitives tagged with a bone; bounding sphere for fast evaluation
function prim(f, bone, k, c, r) { return { f, b: BI[bone], k, cx: c[0], cy: c[1], cz: c[2], br: r }; }
const pEll = (c, r, bone, k = 3) => prim(ellipsoid(c[0], c[1], c[2], r[0], r[1], r[2]), bone, k, c, Math.max(...r));
const pSph = (c, r, bone, k = 3) => prim(sphere(c[0], c[1], c[2], r), bone, k, c, r);
const pCap = (a, b, r, bone, k = 3) => prim(capsule(...a, ...b, r), bone, k, a.map((v, i) => (v + b[i]) / 2), Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) / 2 + r);
const pCone = (a, b, r1, r2, bone, k = 3) => prim(roundCone(...a, ...b, r1, r2), bone, k, a.map((v, i) => (v + b[i]) / 2), Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) / 2 + Math.max(r1, r2));
function unionField(P) {
  return (x, y, z) => {
    let d = 1e9;
    for (let i = 0; i < P.length; i++) {
      const p = P[i];
      if (Math.hypot(x - p.cx, y - p.cy, z - p.cz) - p.br > d + p.k) continue;
      const v = p.f(x, y, z);
      d = d === 1e9 ? v : smin(d, v, p.k);
    }
    return d;
  };
}

const EYE_C = [3.95, 52.5, 9.5], EYE_R = 3.25;

function bodyPrims() {
  const P = [];
  P.push(pEll([0, 17, -0.5], [11.5, 6.8, 9], 'hips'));
  P.push(pEll([0, 25, 2], [13.5, 10, 11], 'spine1'));
  P.push(pEll([0, 33.5, 1], [16.5, 11, 12], 'spine2'));
  P.push(pEll([0, 39.5, -2], [15.8, 8.8, 10.5], 'spine3'));
  P.push(pEll([0, 44, -3], [11.5, 5.8, 8], 'spine3'));
  P.push(pEll([0, 40.5, -8.5], [11, 7.5, 4.5], 'spine3', 2.5));            // rounded hump of the back
  P.push(pCap([0, 42, 0.5], [0, 48, 2], 7.6, 'neck'));
  P.push(pEll([0, 51.6, 3], [9.7, 8.6, 8.8], 'head'));
  P.push(pEll([0, 52, -1.5], [8.6, 7.6, 6], 'head'));
  P.push(pEll([0, 47.2, 10.1], [7.7, 3.7, 4.9], 'head', 2.5));              // upper muzzle
  for (const s of [-1, 1]) {
    P.push(pEll([s * 7, 37.5, 8.5], [7.5, 5.6, 4.5], 'spine3', 2.5));       // pecs
    P.push(pSph([s * 6.5, 16.5, -6], 6, 'hips', 2.5));                       // seat
    P.push(pEll([s * 6.7, 48.7, 7.1], [4.7, 3.9, 4.2], 'head', 2));          // cheeks
    P.push(pEll([s * 4.3, 55.9, 9.0], [4.1, 1.6, 2.3], 'head', 1.6));        // brow mass
    P.push(pEll([s * 10.1, 51.2, 1.2], [1.5, 3.3, 2.7], 'head', 1.2));       // ears
    P.push(pEll([s * 10.9, 51.2, 1.8], [0.9, 2.2, 1.7], 'head', 0.6));
    const a = s < 0 ? 'L' : 'R';
    P.push(pSph([s * 18, 41.8, -0.6], 7.5, 'arm' + a, 3));                   // deltoid
    P.push(pCone([s * 18.5, 41.5, -0.5], [s * 26, 25, 1.5], 6.2, 4.8, 'arm' + a, 1.2));
    P.push(pEll([s * 22.4, 33.5, 2.6], [4.4, 6.2, 4.4], 'arm' + a, 1.5));    // biceps
    P.push(pSph([s * 26.1, 25.1, 1.2], 4.7, 'fore' + a, 1.5));               // elbow
    P.push(pCone([s * 26, 25, 1.5], [s * 28.5, 11, 4.5], 4.6, 5.5, 'fore' + a, 1.5));
    P.push(pEll([s * 29.2, 6.6, 5.6], [5.0, 4.6, 5.2], 'hand' + a, 1.5));    // fist
    P.push(pCap([s * 26.8, 3.6, 9.2], [s * 31.6, 3.6, 8.7], 2.0, 'hand' + a, 1.0)); // knuckle ridge
    for (let i = 0; i < 4; i++) P.push(pSph([s * (26.4 + i * 1.75), 4.6, 10.0 - Math.abs(i - 1.5) * 0.35], 1.25, 'hand' + a, 0.8));
    P.push(pCap([s * 25.2, 8.2, 8.0], [s * 25.6, 5.4, 10.6], 1.6, 'hand' + a, 0.8)); // thumb
    P.push(pCone([s * 7.5, 15, 0], [s * 10.8, 8, 2], 6.6, 5.3, 'thigh' + a, 2.5));
    P.push(pCone([s * 10.8, 8, 2], [s * 9.8, 2.8, 0.5], 5.1, 4.1, 'shin' + a, 1.5));
    P.push(pEll([s * 10.0, 1.9, 3.4], [4.7, 2.1, 7.0], 'foot' + a, 1.5));
    for (let i = 0; i < 3; i++) P.push(pSph([s * (7.6 + i * 2.3), 1.4, 9.6 - i * 0.5], 1.65, 'foot' + a, 0.7));
    P.push(pSph([s * 6.4, 1.6, 7.6], 1.5, 'foot' + a, 0.7));                  // big toe
    // ---- sculpted fur tufts on the silhouette (pointed round cones that keep their tips)
    const tuft = (b, e, r, bone) => P.push(pCone(b, e, r, 0.12, bone, 1.0));
    tuft([s * 16, 46.5, -1.5], [s * 21.5, 51.5, -3.5], 2.6, 'arm' + a);       // shoulder crest
    tuft([s * 19.5, 46, -1], [s * 25.5, 48.5, -2.5], 2.5, 'arm' + a);
    tuft([s * 22.5, 43, -1], [s * 28, 43.5, -2], 2.2, 'arm' + a);
    tuft([s * 27.5, 26, -0.8], [s * 33, 23, -4.5], 2.3, 'fore' + a);          // elbow
    tuft([s * 27, 23.5, -1.2], [s * 31.2, 19, -4.5], 1.9, 'fore' + a);
    tuft([s * 29.5, 13.5, 2.5], [s * 33.8, 12, 0.5], 1.7, 'fore' + a);        // wrist
    tuft([s * 9.2, 47.6, 4.2], [s * 15.2, 45.0, 2.4], 2.3, 'head');           // cheek fluff
    tuft([s * 9.6, 49.8, 3.4], [s * 15.0, 50.0, 1.2], 2.1, 'head');
    tuft([s * 8.6, 45.6, 4.8], [s * 13.2, 42.4, 3.8], 1.9, 'head');
    tuft([s * 5.5, 57.5, -3.5], [s * 8.5, 60.5, -8.5], 2.2, 'head');          // back of head
    tuft([s * 10, 36, -10], [s * 14, 37, -15.5], 2.4, 'spine2');              // flanks / back
    tuft([s * 13, 26, -7], [s * 17.5, 24.5, -11], 2.2, 'spine1');
    tuft([s * 11.5, 15.5, 3.5], [s * 15.5, 12.5, 5.0], 1.8, 'thigh' + a);     // hip fluff
  }
  // back ridge tufts
  for (let i = 0; i < 4; i++) { const y = 46 - i * 6.5; P.push(pCone([0, y, -9.5 - (i === 0 ? 0 : 1)], [0, y + 3.2, -15.8], 2.6, 0.12, i < 2 ? 'spine3' : 'spine2', 1.0)); }
  return P;
}
// the jaw shell (unclipped) and the mouth cavity carved out of the head
const jawRaw = unionField([pEll([0, 44.2, 8.0], [7.1, 3.3, 6.1], 'jaw', 1.2), pEll([0, 43.5, 11.2], [5.5, 3.0, 3.4], 'jaw', 1.2), pEll([0, 44.4, 3.5], [6.0, 2.8, 4.0], 'jaw', 1.2)]);
const jawField = (x, y, z) => Math.max(jawRaw(x, y, z), y - LIP);
const throat = ellipsoid(0, 45.6, 4.6, 5.6, 3.3, 5.6);
const cavField = (x, y, z) => smin(jawField(x, y, z) - 0.35, Math.max(throat(x, y, z), y - 46.7), 1.0);

function bodyField(P) {
  const U = unionField(P);
  const eL = sphere(-EYE_C[0], EYE_C[1], EYE_C[2], EYE_R + 0.2), eR = sphere(EYE_C[0], EYE_C[1], EYE_C[2], EYE_R + 0.2);
  return (x, y, z) => {
    let d = U(x, y, z);
    d = smax(d, -cavField(x, y, z), 0.35);
    d = smax(d, -Math.min(eL(x, y, z), eR(x, y, z)), 0.7);
    return smax(d, 0.12 - y, 0.4);                                         // flat soles
  };
}

// ---- small helpers
const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _m1 = new THREE.Matrix4(), _m2 = new THREE.Matrix4();
const _a = new V3(), _b = new V3(), _c = new V3(), _d = new V3(), _f = new V3(), _g = new V3();
const _e = new THREE.Color(), _k = new THREE.Color();
function frameQuat(a1, a2, b1, b2, out) {            // rotation taking the frame (a1, a2) to (b1, b2); a2 ⟂ a1, b2 ⟂ b1
  const a3 = _f.crossVectors(a1, a2), b3 = _g.crossVectors(b1, b2);
  _m1.makeBasis(a1, a2, a3).transpose(); _m2.makeBasis(b1, b2, b3).multiply(_m1);
  return out.setFromRotationMatrix(_m2);
}
const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;
function keys(pts, t) {
  if (t <= pts[0][0]) return pts[0][1];
  for (let i = 0; i < pts.length - 1; i++) { const [t0, v0] = pts[i], [t1, v1] = pts[i + 1]; if (t <= t1) { const k = (t - t0) / (t1 - t0); return v0 + (v1 - v0) * k * k * (3 - 2 * k); } }
  return pts[pts.length - 1][1];
}
const backOut = (t, s = 2.2) => (t <= 0 ? 0 : t >= 1 ? 1 : 1 + (s + 1) * Math.pow(t - 1, 3) + s * Math.pow(t - 1, 2));

// GLSL: colour regions from the rest-pose position (vToonObj), veins from the crystal, mouth interior from aMouth
const APE_PARS = /* glsl */`
uniform vec3 apeFur; uniform vec3 apeFurDark; uniform vec3 apeTan; uniform vec3 apeMouth;
uniform float apeVeins; uniform float apeCrys; uniform vec3 apeCrysPos; uniform float apeTime; uniform float apeGold;
varying float vApeMouth;
float apeSmin( float a, float b, float k ) { float h = max( k - abs( a - b ), 0.0 ) / k; return min( a, b ) - h * h * k * 0.25; }
float apeMask( float d ) { float w = fwidth( d ) * 0.75 + 1e-4; return 1.0 - smoothstep( - w, w, d ); }
`;
const APE_COLOR = /* glsl */`
{
  vec3 p = vToonObj;
  vec3 c = mix( apeFurDark, apeFur, smoothstep( 4.0, 44.0, p.y ) );
  c *= 0.93 + 0.07 * sin( p.x * 0.55 + p.y * 0.35 ) * sin( p.z * 0.7 - p.y * 0.45 );
  vec2 e = vec2( abs( p.x ) - 3.95, p.y - 52.6 );
  float dEye = length( e * vec2( 0.92, 0.86 ) ) - 4.55;
  float dMuz = ( length( ( p.xy - vec2( 0.0, 46.6 ) ) / vec2( 8.6, 5.8 ) ) - 1.0 ) * 5.8;
  float dF = apeSmin( dEye, dMuz, 3.0 );
  dF = max( dF, p.y - ( 54.6 + 1.25 * abs( p.x ) ) );
  dF = max( dF, 5.2 - p.z );
  dF = max( dF, p.y - 59.0 );
  float face = apeMask( dF );
  float dCh = ( length( ( p.xy - vec2( 0.0, 28.0 ) ) / vec2( 8.0, 10.2 ) ) - 1.0 ) * 9.0;
  float dPec = length( vec2( abs( p.x ) - 5.9, p.y - 36.2 ) * vec2( 1.0, 1.2 ) ) - 5.0;
  float dC = apeSmin( dCh, dPec, 3.0 );
  dC += 0.55 * abs( sin( p.x * 1.15 ) ) * smoothstep( 35.0, 42.0, p.y );
  dC = max( dC, 6.5 - p.z );
  float chest = apeMask( dC );
  c = mix( c, apeTan, max( face, chest * 0.94 ) );
  diffuseColor.rgb = mix( c, apeMouth * mix( 0.45, 1.0, smoothstep( 41.0, 46.5, p.y ) ), clamp( vApeMouth - 1.0, 0.0, 1.0 ) );
}
`;
const APE_EMIT = /* glsl */`
{
  vec3 p = vToonObj;
  float dC = length( p - apeCrysPos );
  float reach = apeVeins * 17.0 + apeCrys * 3.5;
  if ( reach > 0.01 ) {
    vec3 cid1; vec3 cid2;
    // stretch the cells along the crawl direction (crystal -> up the neck) so the edges read as long veins
    vec3 q = p - apeCrysPos;
    vec3 ax = normalize( vec3( 0.55, 1.0, 0.25 ) );
    vec3 qs = q - ax * dot( q, ax ) * 0.55;
    vec3 wp = qs + 1.3 * vec3( sin( p.y * 0.27 + p.z * 0.13 ), sin( p.z * 0.23 + p.x * 0.17 ), sin( p.x * 0.29 + p.y * 0.11 ) );
    vec2 c1 = toonCells( wp * 0.26, cid1 );
    vec2 c2 = toonCells( wp * 0.62 + 7.3, cid2 );
    float e1 = c1.y - c1.x, e2 = c2.y - c2.x;
    float taper = 1.0 - smoothstep( 0.0, reach + 0.01, dC );
    float w1 = ( 0.018 + 0.07 * taper * taper ) * step( 0.35, cid1.x + 0.5 * taper );
    float w2 = ( 0.012 + 0.03 * taper ) * step( 0.55, cid2.y );
    float a1 = fwidth( e1 ) * 1.1 + 1e-4, a2 = fwidth( e2 ) * 1.1 + 1e-4;
    float v1 = 1.0 - smoothstep( w1 - a1, w1 + a1, e1 );
    float v2 = ( 1.0 - smoothstep( w2 - a2, w2 + a2, e2 ) ) * ( 1.0 - smoothstep( reach * 0.25, reach * 0.6, dC ) );
    float front = 1.0 - smoothstep( reach - 2.0, reach, dC );
    // the crystal side only: shoulder, neck and cheek; not the arm, not the far side, not the eyes
    float zone = smoothstep( -9.0, -3.0, p.y - apeCrysPos.y ) * ( 1.0 - smoothstep( -4.5, -1.0, p.x ) ) * ( 1.0 - smoothstep( 53.0, 55.5, p.y ) );
    zone *= 1.0 - smoothstep( -21.0, -25.0, p.x ) * 0.0;
    float vein = max( v1, v2 * 0.8 ) * front * zone;
    float pulse = 0.75 + 0.25 * sin( apeTime * 8.0 - dC * 0.7 );
    totalEmissiveRadiance += vec3( 0.32, 0.92, 1.0 ) * vein * 3.2 * pulse;
    totalEmissiveRadiance += vec3( 0.25, 0.85, 1.0 ) * apeCrys * 1.6 * ( 1.0 - smoothstep( 2.0, 5.5, dC ) );
  }
}
`;

export default class ApeB {
  constructor(ctx) {
    this.ctx = ctx;
    this.ST = ctx.ST;
    this.root = new THREE.Group(); this.root.name = 'ape_b';
    this.root.position.set(...ctx.LAYOUT.ape);
    ctx.scene.add(this.root);
    this.pivot = new THREE.Group(); this.pivot.position.set(0, CENTER_Y, 0); this.root.add(this.pivot);
    this.body = new THREE.Group(); this.body.position.set(0, -CENTER_Y, 0); this.body.scale.setScalar(BODY_S); this.pivot.add(this.body);
    const t0 = performance.now();
    this._build();
    this.buildMs = performance.now() - t0;
    this.update(0, ctx.ST.state(0));
  }

  _build() {
    // ---------------- bones
    this.bones = REST.map(([name]) => { const b = new THREE.Bone(); b.name = name; return b; });
    REST.forEach(([name, parent, p]) => { const b = this.bones[BI[name]]; if (parent) { this.bones[BI[parent]].add(b); b.position.set(...p).sub(RP[parent]); } else b.position.set(...p); });
    this.B = Object.fromEntries(REST.map(([n]) => [n, this.bones[BI[n]]]));

    // ---------------- body + jaw geometry
    const P = bodyPrims();
    const fBody = bodyField(P);
    const gBody = meshSDF(fBody, { min: [-37, -0.5, -18], max: [37, 62, 17.5], res: 200 });
    const gJaw = meshSDF(jawField, { min: [-9, 38.5, -2], max: [9, 47.5, 16], res: 70 });
    const nb = gBody.attributes.position.count, nj = gJaw.attributes.position.count;
    const pos = new Float32Array((nb + nj) * 3), nor = new Float32Array((nb + nj) * 3);
    pos.set(gBody.attributes.position.array, 0); pos.set(gJaw.attributes.position.array, nb * 3);
    nor.set(gBody.attributes.normal.array, 0); nor.set(gJaw.attributes.normal.array, nb * 3);
    const ib = gBody.index.array, ij = gJaw.index.array;
    const idx = new Uint32Array(ib.length + ij.length); idx.set(ib, 0); for (let i = 0; i < ij.length; i++) idx[ib.length + i] = ij[i] + nb;
    const skI = new Uint16Array((nb + nj) * 4), skW = new Float32Array((nb + nj) * 4), mouth = new Float32Array(nb + nj);
    const wb = new Float32Array(REST.length);
    for (let v = 0; v < nb; v++) {
      const x = pos[v * 3], y = pos[v * 3 + 1], z = pos[v * 3 + 2];
      wb.fill(0);
      for (let i = 0; i < P.length; i++) {
        const p = P[i];
        const lb = Math.hypot(x - p.cx, y - p.cy, z - p.cz) - p.br;
        if (lb > 4.5) continue;
        const d = p.f(x, y, z);
        const w = Math.exp(-Math.max(0, d) / 1.1) * (d < 0 ? 1 + Math.min(2, -d * 0.3) : 1);
        wb[p.b] += w * w;
      }
      const top = [0, 0, 0, 0], tw = [0, 0, 0, 0];
      for (let b = 0; b < wb.length; b++) { const w = wb[b]; if (w <= tw[3]) continue; let k = 3; while (k > 0 && w > tw[k - 1]) { tw[k] = tw[k - 1]; top[k] = top[k - 1]; k--; } tw[k] = w; top[k] = b; }
      const s = tw[0] + tw[1] + tw[2] + tw[3];
      if (s <= 0) { skI[v * 4] = BI.spine2; skW[v * 4] = 1; }
      else for (let k = 0; k < 4; k++) { skI[v * 4 + k] = top[k]; skW[v * 4 + k] = tw[k] / s; }
      const cv = cavField(x, y, z);
      if (cv < 0.7) {
        const e = 0.15, gx = cavField(x + e, y, z) - cavField(x - e, y, z), gy = cavField(x, y + e, z) - cavField(x, y - e, z), gz = cavField(x, y, z + e) - cavField(x, y, z - e);
        const gl = Math.hypot(gx, gy, gz) || 1;
        const dn = (gx * nor[v * 3] + gy * nor[v * 3 + 1] + gz * nor[v * 3 + 2]) / gl;
        if (dn < -0.25) mouth[v] = 2;
      }
    }
    for (let v = nb; v < nb + nj; v++) {
      skI[v * 4] = BI.jaw; skW[v * 4] = 1;
      const x = pos[v * 3], y = pos[v * 3 + 1], z = pos[v * 3 + 2];
      mouth[v] = nor[v * 3 + 1] > 0.5 && y > LIP - 0.4 && jawRaw(x, y, z) < -0.75 ? 2 : 0;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array((nb + nj) * 2), 2));
    geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skI, 4));
    geo.setAttribute('skinWeight', new THREE.BufferAttribute(skW, 4));
    geo.setAttribute('aMouth', new THREE.BufferAttribute(mouth, 1));
    geo.setIndex(new THREE.BufferAttribute(idx, 1));
    geo.computeBoundingSphere();
    this.vertexCount = nb + nj;

    // ---------------- crystal site: march out of the body from inside the left shoulder
    const dir = new V3(-0.42, 0.78, 0.46).normalize(), st = new V3(-11.5, 40, 0);
    let tt = 0; while (tt < 20 && fBody(st.x + dir.x * tt, st.y + dir.y * tt, st.z + dir.z * tt) < 0) tt += 0.1;
    this.crysPos = st.clone().addScaledVector(dir, tt);
    { const e = 0.2, f = fBody, p = this.crysPos; this.crysN = new V3(f(p.x + e, p.y, p.z) - f(p.x - e, p.y, p.z), f(p.x, p.y + e, p.z) - f(p.x, p.y - e, p.z), f(p.x, p.y, p.z + e) - f(p.x, p.y, p.z - e)).normalize(); }

    // ---------------- material
    const mat = this.mat = toonMaterial({ color: 0xffffff, steps: 3, ambient: 3.2, fill: 0.34, rim: 0xffc890, rimStrength: 1.15, rimWidth: 0.6, fillRimStrength: 0.45, term: 0.4, shade: 0x8a6ac0, shadeSat: 0.3 });
    const U = mat.userData.uniforms;
    Object.assign(U, {
      apeFur: { value: new THREE.Color(FUR) }, apeFurDark: { value: new THREE.Color(FUR_DARK) }, apeTan: { value: new THREE.Color(TAN) }, apeMouth: { value: new THREE.Color(MOUTH) },
      apeVeins: { value: 0 }, apeCrys: { value: 0 }, apeCrysPos: { value: this.crysPos.clone() }, apeTime: { value: 0 }, apeGold: { value: 0 },
    });
    const prev = mat.onBeforeCompile;
    mat.onBeforeCompile = (sh, r) => {
      prev(sh, r);
      Object.assign(sh.uniforms, U);
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nattribute float aMouth;\nvarying float vApeMouth;\n')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvApeMouth = aMouth;\n');
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <lights_toon_pars_fragment>', '#include <lights_toon_pars_fragment>\n' + APE_PARS)
        .replace('#include <color_fragment>', '#include <color_fragment>\n' + APE_COLOR)
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' + APE_EMIT);
    };
    mat.customProgramCacheKey = () => 'toonv2-ape_b';

    const mesh = this.mesh = new THREE.SkinnedMesh(geo, mat);
    mesh.castShadow = true; mesh.receiveShadow = true; mesh.frustumCulled = false;
    this.body.add(mesh);
    mesh.add(this.bones[0]);
    this.root.updateMatrixWorld(true);
    mesh.bind(new THREE.Skeleton(this.bones));
    this.B.head.scale.setScalar(HEAD_S);
    outline(mesh, { px: 2.9, depthBias: 0.25, color: INK });
    furShells(mesh, {
      spacing: 1.55, length: 3.3, width: 1.9, lift: 0.3, jitter: 0.3, curl: 0.3, seed: 11,
      flow: (x, y, z, nx, ny, nz) => (Math.abs(x) > 8.5 && y > 44 && y < 53 ? [Math.sign(x), -0.35, -0.3] : [0, -1, -0.25]),
      mask: (x, y, z, nx, ny, nz) => {
        if (y < 3 || (Math.abs(x) > 24 && y < 11)) return 0;
        const faceZone = z > 4.5 && y > 41 && y < 59 && Math.abs(x) < 9.5;
        const chestZone = z > 5.5 && y > 17 && y < 43 && Math.abs(x) < 13;
        if (faceZone || chestZone) return 0;
        let m = 0.25;
        if (nz < -0.25) m = 0.85;
        if (y > 38 && Math.abs(x) > 11) m = 1;
        if (Math.abs(x) > 22 && y > 18 && y < 30) m = 1;
        if (Math.abs(x) > 8.5 && y > 44 && y < 53) m = 1;
        if (y > 55) m = 0.9;
        return m;
      },
      outline: { color: INK, px: 2.3 },
    });

    // ---------------- face parts on the head
    const head = this.B.head, jaw = this.B.jaw;
    const toLocal = (bone, p) => new V3(...p).sub(RP[bone]);
    const outl = (m, px = 2.4) => outline(m, { px, color: INK });
    const eyeGeo = new THREE.SphereGeometry(EYE_R, 48, 32);
    this.eyes = [];
    for (const s of [-1, 1]) {
      const em = eyeMaterial({ iris: 0x8a4a1a, pupil: 0x120a0c, lidColor: TAN, irisSize: 0.56, pupilSize: 0.5, ring: 0.45, lid: 0.06, glow: 0xd8ffff, glowIntensity: 5 });
      const e = new THREE.Mesh(eyeGeo, em);
      const rest = toLocal('head', [s * EYE_C[0], EYE_C[1], EYE_C[2]]);
      e.position.copy(rest); e.userData.rest = rest.clone(); e.castShadow = false; e.receiveShadow = true;
      head.add(e); outl(e, 2.2); this.eyes.push(e);
    }
    this.brows = [];
    for (const s of [-1, 1]) {
      const f = (x, y, z) => {
        const X = x * s;
        let d = roundCone(-2.9, -0.35, 0.45, 3.1, 0.55, -1.0, 1.35, 0.72)(X, y, z);
        d = smin(d, roundCone(-0.2, 0.5, 0.1, 1.2, 2.4, -0.4, 0.75, 0.1)(X, y, z), 0.6);
        d = smin(d, roundCone(1.8, 0.7, -0.5, 4.3, 1.9, -1.5, 0.6, 0.1)(X, y, z), 0.5);
        return d;
      };
      const g = meshSDF(f, { min: [-5.5, -2.5, -3.5], max: [5.5, 4.5, 3], res: 64 });
      const b = new THREE.Mesh(g, toonMaterial({ color: 0x2a1c18, rimStrength: 0.9, ambient: 3.0 }));
      const rest = toLocal('head', [s * 4.25, 57.0, 10.6]);
      b.position.copy(rest); b.userData.rest = rest.clone(); b.userData.s = s; b.castShadow = true;
      head.add(b); outl(b, 2.2); this.brows.push(b);
    }
    const toothField = (upper) => {
      const fs = [];
      const N = 8;
      for (let i = 0; i < N; i++) {
        const a = lerp(upper ? -1.08 : -0.98, upper ? 1.08 : 0.98, i / (N - 1));
        const R = upper ? [5.0, 4.75] : [4.45, 4.2];
        const x = R[0] * Math.sin(a), z = 8.2 + R[1] * Math.cos(a);
        const canine = i === 1 || i === N - 2;
        if (upper) fs.push(roundCone(x, 46.4, z, x * 1.01, canine ? 43.7 : 44.75, z + 0.15, canine ? 1.0 : 0.78, canine ? 0.16 : 0.62));
        else fs.push(roundCone(x, 44.5, z, x * 1.01, canine ? 46.75 : 45.95, z + 0.1, canine ? 0.9 : 0.66, canine ? 0.14 : 0.52));
      }
      return (x, y, z) => { let d = 1e9; for (const f of fs) d = Math.min(d, f(x, y, z)); return d; };
    };
    const teethMat = toonMaterial({ color: TEETH, steps: 2, ambient: 2.6, rimStrength: 0.6, term: 0.15, spec: 0.5, specSize: 0.06 });
    const gUp = meshSDF(toothField(true), { min: [-6.5, 43, 6], max: [6.5, 47, 14.5], res: 90 }); gUp.translate(-RP.head.x, -RP.head.y, -RP.head.z);
    const gLo = meshSDF(toothField(false), { min: [-6, 43.5, 6], max: [6, 47.5, 14], res: 90 }); gLo.translate(-RP.jaw.x, -RP.jaw.y, -RP.jaw.z);
    const tUp = new THREE.Mesh(gUp, teethMat), tLo = new THREE.Mesh(gLo, teethMat);
    head.add(tUp); jaw.add(tLo); outl(tUp, 1.8); outl(tLo, 1.8);
    const gTo = meshSDF((x, y, z) => smax(ellipsoid(0, 45.0, 8.2, 3.9, 1.05, 4.1)(x, y, z), -capsule(0, 46.2, 5, 0, 46.2, 11.5, 0.45)(x, y, z), 0.4), { min: [-5, 43, 3], max: [5, 47, 13.5], res: 60 });
    gTo.translate(-RP.jaw.x, -RP.jaw.y, -RP.jaw.z);
    const tongue = new THREE.Mesh(gTo, toonMaterial({ color: TONGUE, steps: 3, ambient: 2.4, rimStrength: 0.5, spec: 0.45, specSize: 0.07 }));
    jaw.add(tongue); outl(tongue, 1.6);
    this.mouthPts = { up: toLocal('head', [0, 45.9, 14.3]), lo: toLocal('jaw', [0, 45.0, 13.6]) };

    // ---------------- hair: a dark tuft that becomes towering golden super-spikes
    {
      const spikes = [
        [[0, 1, 0.02], 23, 4.4, [0, -0.6, 0.4], [0, 0, -0.12]],
        [[-0.36, 1, -0.04], 20, 4.0, [-2.0, -0.9, 0.0], [-0.08, 0, -0.1]],
        [[0.36, 1, -0.04], 20, 4.0, [2.0, -0.9, 0.0], [0.08, 0, -0.1]],
        [[-0.8, 0.85, -0.1], 15.5, 3.4, [-3.8, -1.6, -0.4], [-0.1, 0.12, -0.08]],
        [[0.8, 0.85, -0.1], 15.5, 3.4, [3.8, -1.6, -0.4], [0.1, 0.12, -0.08]],
        [[-0.26, 0.9, -0.5], 18.5, 3.8, [-1.6, -1.2, -2.6], [0, 0.1, -0.15]],
        [[0.26, 0.9, -0.5], 18.5, 3.8, [1.6, -1.2, -2.6], [0, 0.1, -0.15]],
        [[0, 0.7, -0.85], 16, 3.8, [0, -2.0, -3.6], [0, 0.15, -0.12]],
        [[-1, 0.42, -0.35], 11, 2.6, [-4.4, -2.6, -1.2], [-0.1, 0.2, -0.1]],
        [[1, 0.42, -0.35], 11, 2.6, [4.4, -2.6, -1.2], [0.1, 0.2, -0.1]],
        [[-0.35, 0.95, 0.5], 9.5, 2.6, [-1.6, -0.8, 1.8], [0, 0, 0.2]],
        [[0.35, 0.95, 0.5], 9.5, 2.6, [1.6, -0.8, 1.8], [0, 0, 0.2]],
        [[0.05, 0.85, 0.65], 8, 2.4, [0, -0.7, 2.3], [0, 0, 0.25]],
      ];
      const pp = [];
      const tg = new V3(), sd = new V3(), fr = new V3(), up = new V3(0, 0, 1), c = new V3();
      let tip = new V3(0, 23, 0);
      for (const [d0, L0, w0, b0, bend] of spikes) {
        const L = L0 * 1.25;
        const d = new V3(...d0).normalize(), bnd = new V3(...bend), base = new V3(...b0);
        const ring = [];
        const NS = 6;
        for (let i = 0; i <= NS; i++) {
          const s = i / NS;
          c.copy(base).addScaledVector(d, L * s).addScaledVector(bnd, L * s * s);
          tg.copy(d).addScaledVector(bnd, 2 * s).normalize();
          sd.crossVectors(tg, Math.abs(tg.z) > 0.9 ? new V3(1, 0, 0) : up).normalize(); fr.crossVectors(sd, tg).normalize();
          const w = w0 * Math.pow(1 - s, 0.85) * (i === 0 ? 1 : 1 + 0.12 * Math.sin(s * 9));
          if (i === NS) { ring.push([c.clone()]); if (L0 === 23) tip = c.clone(); continue; }
          ring.push([c.clone().addScaledVector(sd, w), c.clone().addScaledVector(fr, w * 0.62), c.clone().addScaledVector(sd, -w), c.clone().addScaledVector(fr, -w * 0.62)]);
        }
        const tri = (a, b, cc) => pp.push(a.x, a.y, a.z, b.x, b.y, b.z, cc.x, cc.y, cc.z);
        for (let i = 0; i < NS; i++) {
          const A = ring[i], Bn = ring[i + 1];
          for (let k = 0; k < 4; k++) {
            const k1 = (k + 1) % 4;
            if (Bn.length === 1) tri(A[k], A[k1], Bn[0]);
            else { tri(A[k], A[k1], Bn[k1]); tri(A[k], Bn[k1], Bn[k]); }
          }
        }
        tri(ring[0][0], ring[0][3], ring[0][2]); tri(ring[0][0], ring[0][2], ring[0][1]);
      }
      const hg = new THREE.BufferGeometry(); hg.setAttribute('position', new THREE.Float32BufferAttribute(pp, 3));
      hg.computeVertexNormals();
      smoothOutlineNormals(hg, 1e-3);
      this.hairMat = toonMaterial({ color: GOLD, steps: 3, ambient: 3.0, rim: 0xfff2b8, rimStrength: 1.5, rimWidth: 0.55, term: 0.5, termColor: 0xff7a1a, shade: 0xd07a40, shadeSat: 0.5,
        emissive: 0xffa820, emissiveIntensity: 0, spec: 0.7, specType: 'band', specSize: 0.12, specColor: 0xfff8d8, side: THREE.DoubleSide });
      const hair = this.hair = new THREE.Mesh(hg, this.hairMat);
      hair.position.copy(toLocal('head', [0, 58.6, 2.4])); hair.castShadow = true;
      head.add(hair);
      this.hairOutline = outline(hair, { px: 2.6, color: 0x3a1c08 });
      this.hairTip = tip;
    }

    // ---------------- crystal cluster (left shoulder, -x), parented to the clavicle
    {
      const g = new THREE.Group();
      g.position.copy(this.crysPos).sub(RP.clavL);
      this.B.clavL.add(g);
      const cm = this.crysMat = glowMaterial(0x6ff2ff, 3.4, { facets: 1, core: 0.75 });
      const n = this.crysN.clone();
      const tA = new V3().crossVectors(n, new V3(0, 0, 1)).normalize(), tB = new V3().crossVectors(n, tA).normalize();
      const shards = [[0, 0, 8.5, 1.5], [0.55, 0.0, 6, 1.1], [0.5, 2.1, 5.5, 1.0], [0.6, 4.2, 6.5, 1.2], [0.75, 1.0, 4, 0.8], [0.8, 3.2, 4.2, 0.8], [0.85, 5.2, 3.6, 0.7], [0.35, 3.6, 7, 1.2]];
      for (const [tilt, az, L, r] of shards) {
        const lg = new THREE.LatheGeometry([new THREE.Vector2(0, -1.2), new THREE.Vector2(r, -0.6), new THREE.Vector2(r * 1.05, L * 0.62), new THREE.Vector2(0, L)], 6);
        const m = new THREE.Mesh(lg, cm);
        const d = n.clone().multiplyScalar(Math.cos(tilt)).addScaledVector(tA, Math.sin(tilt) * Math.cos(az)).addScaledVector(tB, Math.sin(tilt) * Math.sin(az)).normalize();
        m.quaternion.setFromUnitVectors(new V3(0, 1, 0), d);
        m.position.copy(d).multiplyScalar(-0.4);
        g.add(m);
        outline(m, { px: 1.8, color: 0x0a3a4a });
      }
      const halo = new THREE.Mesh(new THREE.SphereGeometry(7, 32, 16), glowMaterial(0x58e8ff, 1.6, { mode: 'halo', power: 2.2, opacity: 0.85 }));
      halo.userData.noOutline = true; halo.renderOrder = 2; g.add(halo);
      this.crystal = g; this.crysHalo = halo;
    }
  }

  // ---------------- two-bone IK: put `end` (wrist / ankle) at the world target, bending toward the world pole direction
  _ik(upper, lower, end, targetW, poleW) {
    const parent = upper.parent;
    parent.updateWorldMatrix(true, false);
    const inv = _m1.copy(parent.matrixWorld).invert();
    const T = _a.copy(targetW).applyMatrix4(inv);
    const pole = _b.copy(poleW).transformDirection(inv);
    const S = upper.position;
    const L1 = lower.position.length(), L2 = end.position.length();
    const D = _c.subVectors(T, S); let dist = D.length(); D.normalize();
    dist = Math.min(Math.max(dist, Math.abs(L1 - L2) + 0.05), (L1 + L2) * 0.999);
    const cosA = (L1 * L1 + dist * dist - L2 * L2) / (2 * L1 * dist), sinA = Math.sqrt(Math.max(0, 1 - cosA * cosA));
    const pp = _d.copy(pole).addScaledVector(D, -pole.dot(D)); if (pp.lengthSq() < 1e-6) pp.set(0, 0, -1); pp.normalize();
    const u1 = new V3().copy(D).multiplyScalar(cosA).addScaledVector(pp, sinA);
    const E = new V3().copy(S).addScaledVector(u1, L1);
    const f1 = new V3().copy(S).addScaledVector(D, dist).sub(E).normalize();
    const n1 = new V3().crossVectors(u1, f1); if (n1.lengthSq() < 1e-8) n1.copy(pp).cross(u1); n1.normalize();
    const u0 = lower.position.clone().normalize(), f0 = end.position.clone().normalize();
    const n0 = new V3().crossVectors(u0, f0); if (n0.lengthSq() < 1e-8) n0.set(1, 0, 0); n0.normalize();
    const qU = frameQuat(u0, n0, u1, n1, new THREE.Quaternion());
    upper.quaternion.copy(qU);
    const f1L = f1.applyQuaternion(_q.copy(qU).invert());
    lower.quaternion.setFromUnitVectors(f0, f1L);
  }

  update(t, S) {
    const B = this.B, ST = this.ST;
    const sw = (a, b) => sm(a, b, t);
    const roarK = sm(4.45, 5.05, t) * (1 - sm(12.58, 12.64, t));
    const flinch = sw(2.15, 2.21) * (1 - sw(2.42, 2.9));
    const clutch = sw(2.17, 2.36) * (1 - sw(2.62, 3.05));
    const infK = sw(2.5, 2.95) * (1 - sw(4.3, 4.75));
    const hitK = t >= 12.6 ? sw(12.6, 12.645) : 0;
    const flyK = t >= 12.6 ? sw(12.62, 12.95) : 0;
    const pw = S.power ?? 0;
    const breath = Math.sin(t * 2.6);
    const gold = S.gold ?? 0, gflash = S.goldFlash ?? 0;

    if (S.flying || S.splash > 0) {
      const f = ST.apeFlight(Math.min(1, S.fly));
      this.root.position.set(...f.pos);
      _a.set(...f.axis).normalize();
      this.pivot.quaternion.setFromAxisAngle(_a, f.spin);
      this.root.scale.setScalar(f.scale ?? 1);
    } else {
      this.root.position.set(...this.ctx.LAYOUT.ape);
      this.pivot.quaternion.identity();
      this.root.scale.setScalar(1);
    }
    this.root.visible = this.root.visible && !(S.splash > 0.2);

    const jit = (f, ph) => Math.sin(t * f + ph) * 0.6 + Math.sin(t * f * 1.73 + ph * 2.1) * 0.4;
    const shud = infK * (0.25 + 0.75 * sw(2.9, 4.2));
    const vib = roarK * (0.15 + 0.85 * pw);
    const shake = shud * 0.9 + vib;

    const yawIdle = keys([[0, 0.0], [0.2, 0.0], [0.42, 0.34], [0.95, 0.34], [1.2, -0.3], [1.85, -0.3], [2.1, 0.0]], t) * (1 - sw(2.1, 2.2));
    const hipsDrop = 1.6 * roarK + 0.6 * infK + 0.5 * flinch;
    B.hips.position.set(RP.hips.x + 0.9 * flinch + 0.25 * shake * jit(71, 0.3), RP.hips.y - hipsDrop + 0.18 * breath * (1 - roarK) + 0.18 * shake * jit(97, 1.7), RP.hips.z + 0.2 * shake * jit(83, 2.9));
    B.hips.rotation.set(0.02 * infK + 0.18 * hitK * (1 - flyK), 0.06 * flinch, 0.02 * shake * jit(61, 0.5));
    B.spine1.rotation.set(0.02 * breath + 0.02 * infK - 0.04 * roarK + 0.1 * hitK, 0.03 * yawIdle, -0.04 * flinch);
    B.spine2.rotation.set(0.025 * breath + 0.03 * infK - 0.1 * roarK + 0.22 * hitK, 0.05 * yawIdle + 0.08 * flinch, -0.1 * flinch + 0.012 * shake * jit(53, 1.1));
    B.spine3.rotation.set(0.02 * breath + 0.06 * infK - 0.15 * roarK - 0.05 * gflash * roarK + 0.15 * hitK, 0.1 * flinch, -0.13 * flinch + 0.015 * shake * jit(67, 2.2));
    const zoomTwitch = (t > 3.3 ? Math.exp(-(t - 3.3) * 14) : 0) + (t > 3.85 ? Math.exp(-(t - 3.85) * 14) : 0);
    B.neck.rotation.set(0.1 * infK - 0.04 * roarK + 0.1 * hitK, 0.35 * yawIdle - 0.22 * flinch, 0.06 * flinch);
    const headBack = roarK * (0.13 + 0.04 * Math.sin(t * 1.9)) + 0.08 * gflash * roarK;
    B.head.rotation.set(0.16 * infK + 0.22 * flinch - headBack - 0.08 * zoomTwitch * infK + 0.04 * shake * jit(89, 0.7) + 0.06 * hitK * (1 - flyK) + 0.2 * flyK * Math.sin(t * 7),
      0.5 * yawIdle - 0.38 * flinch + 0.035 * shake * jit(73, 1.9) + 0.4 * flyK * Math.sin(t * 5.3),
      0.12 * flinch + 0.03 * shake * jit(79, 3.1) - 0.08 * infK);
    const jawOpen = 0.0 + 0.26 * flinch + 0.1 * infK * (1 - sw(4.0, 4.4)) + 0.3 * sw(4.1, 4.6) * (1 - roarK) * (1 - sw(4.9, 5.0))
      + roarK * (0.8 + 0.04 * Math.sin(t * 23) * pw) + hitK * (0.56 + 0.08 * Math.sin(t * 31) * flyK);
    B.jaw.rotation.set(Math.min(0.9, jawOpen), 0, 0);
    const cl = 0.14 * infK + 0.12 * roarK + 0.22 * flinch;
    B.clavL.rotation.set(0, -0.08 * roarK, -cl - 0.12 * flinch + 0.25 * hitK);
    B.clavR.rotation.set(0, 0.08 * roarK, cl + 0.25 * hitK);
    this.root.updateMatrixWorld(true);

    const W = (x, y, z) => this.body.localToWorld(new V3(x, y, z));
    const idleSway = (s) => [s * 28.5 + 0.4 * Math.sin(t * 1.3 + s), 10.5 + 0.35 * breath, 4.5 + 0.6 * Math.sin(t * 1.1 + s * 2)];
    const armTarget = (s) => {
      let p = idleSway(s);
      const mixP = (q, w) => { p = p.map((v, i) => v + (q[i] - v) * w); };
      if (s < 0) mixP([-24.5, 15, 8.5], flinch);
      else mixP([-4.5, 38.5, 15.5], clutch);
      mixP([s * 24.5 + 0.5 * shud * jit(41, s), 14.5 + 0.4 * shud * jit(47, s), 10.5], infK * (s > 0 ? 1 - clutch : 1));
      mixP([s * (31.5 + 1.5 * gflash) + 0.4 * vib * jit(37, s), 19.5 + 0.5 * vib * jit(43, s * 2), 9.5], roarK);
      mixP([s * 27, 52, 8], hitK * (1 - flyK));
      const w = 2 * Math.PI * 2.1, ph = s > 0 ? 0 : 2.2;
      mixP([s * (26 + 5 * Math.sin(w * t + ph)), 38 + 14 * Math.sin(w * t * 1.2 + ph), 5 + 9 * Math.cos(w * t + ph)], flyK);
      return p;
    };
    const origin = this.body.localToWorld(new V3(0, 0, 0));
    for (const s of [-1, 1]) {
      const a = s < 0 ? 'L' : 'R';
      const tp = armTarget(s);
      const poleIdle = [s * 0.9, 0, -0.7], poleRoar = [s * 1, 0.3, -0.55], poleClutch = [0.4, -1, 0.2];
      let pl = poleIdle.map((v, i) => v + (poleRoar[i] - v) * Math.max(roarK, flyK));
      if (s > 0) pl = pl.map((v, i) => v + (poleClutch[i] - v) * clutch);
      const tgt = W(...tp);
      const pole = this.body.localToWorld(new V3(...pl)).sub(origin);
      this._ik(B['arm' + a], B['fore' + a], B['hand' + a], tgt, pole);
      B['hand' + a].rotation.set(-0.25 * roarK + 0.4 * hitK, 0, s * (0.1 + 0.2 * roarK));
    }
    for (const s of [-1, 1]) {
      const a = s < 0 ? 'L' : 'R';
      if (flyK < 1) {
        const plant = W(s * (9.8 + 1.4 * roarK), 2.8, 0.5);
        const pole = this.body.localToWorld(new V3(s * 1.1, 0.1, 0.9)).sub(origin);
        this._ik(B['thigh' + a], B['shin' + a], B['foot' + a], plant, pole);
        B['shin' + a].updateWorldMatrix(true, false);
        B['shin' + a].getWorldQuaternion(_q2);
        this.body.getWorldQuaternion(_q);
        B['foot' + a].quaternion.copy(_q2.invert().multiply(_q));
      }
      if (flyK > 0) {
        const w = 2 * Math.PI * 1.7, ph = s > 0 ? 0 : Math.PI;
        _q.setFromEuler(new THREE.Euler(0.7 * Math.sin(w * t + ph) - 0.3, 0, s * (0.35 + 0.2 * Math.sin(w * t * 0.7))));
        B['thigh' + a].quaternion.slerp(_q, flyK);
        _q.setFromEuler(new THREE.Euler(0.6 + 0.5 * Math.sin(w * t + ph + 1), 0, 0));
        B['shin' + a].quaternion.slerp(_q, flyK);
        B['foot' + a].quaternion.slerp(_q.identity(), flyK);
      }
    }

    const eyesWhite = (S.eyes ?? 0) * (1 - hitK);
    const pop = hitK * (1 + 0.25 * Math.exp(-(t - 12.6) * 9) * Math.sin((t - 12.6) * 45));
    const lookX = keys([[0, 0], [0.12, 0.0], [0.3, 0.42], [0.9, 0.42], [1.05, -0.4], [1.8, -0.4], [2.05, 0]], t) * (1 - sw(2.1, 2.2)) - 0.42 * flinch * (t < 2.9 ? 1 : 0) - 0.05 * infK;
    const lookY = -0.18 * flinch - 0.22 * infK * (1 - eyesWhite) + 0.05 * hitK;
    const blink = t > 1.55 && t < 1.75 ? Math.sin((t - 1.55) / 0.2 * Math.PI) : 0;
    const angry = Math.max(sm(3.2, 3.55, t), roarK) * (1 - hitK);
    const worried = flinch * 0.9 + infK * (1 - sm(3.2, 3.55, t)) * 0.8 + hitK * 0.5;
    const browUp = flinch * 0.8 + hitK * 1.7;
    for (let i = 0; i < 2; i++) {
      const e = this.eyes[i], s = i === 0 ? -1 : 1, U = e.material.userData.uniforms;
      U.blank.value = eyesWhite;
      U.glowAmount.value = Math.min(1, 0.55 * eyesWhite + 0.9 * gold * (1 - hitK));
      U.eyeGlow.value.setRGB(0.85, 1, 1).lerp(_k.setRGB(1.0, 0.82, 0.35), gold);
      U.look.value.set(lookX, lookY);
      U.lid.value = Math.max(blink, 0.06 + 0.22 * angry + 0.12 * infK * (1 - eyesWhite)) * (1 - pop);
      U.lidBottom.value = 0.12 * angry * (1 - pop);
      U.eyeLidTilt.value = s * -0.35 * angry;
      U.irisSize.value = lerp(0.56, 0.2, pop) * (1 - 0.15 * flinch);
      U.pupilSize.value = lerp(0.5, 0.62, pop) - 0.12 * flinch;
      e.scale.setScalar(1 + 0.6 * pop);
      e.position.copy(e.userData.rest).add(_d.set(s * 0.4 * pop, 0.5 * pop, 2.2 * pop));
    }
    for (const b of this.brows) {
      const s = b.userData.s;
      b.rotation.set(0.1 * angry, 0, s * (0.42 * angry - 0.34 * worried));
      b.position.copy(b.userData.rest).add(_d.set(s * (-0.25 * angry + 0.8 * pop), 1.3 * browUp + 2.6 * pop - 0.55 * angry + 0.4 * worried, 0.4 * angry - 0.4 * pop));
    }

    {
      const g = gold;
      const grow = lerp(0.24, 1, backOut(sm(0, 1, g)));
      const wgrow = lerp(0.42, 1, Math.min(1, grow));
      this.hair.scale.set(wgrow, grow, wgrow);
      this.hairMat.color.set(FUR_DARK).lerp(_e.setRGB(1, 0.78, 0.18), g);
      this.hairMat.emissiveIntensity = g * (0.55 + 0.25 * Math.sin(t * 13) * pw + 3.5 * gflash);
      this.hairMat.userData.uniforms.rimStrength.value = 0.9 + 0.9 * g;
      this.hairOutline.material.uniforms.olColor.value.set(INK).lerp(_e.setRGB(0.36, 0.16, 0.03), g);
    }

    const U = this.mat.userData.uniforms;
    const crys = S.impact >= 0 ? S.crystal : 0;
    this.crystal.visible = crys > 0.001;
    const cs = backOut(sm(0, 1, crys), 2.6) * (1 + 0.06 * Math.sin(t * 11));
    this.crystal.scale.setScalar(Math.max(0.001, cs));
    this.crysMat.uniforms.intensity.value = 3.2 + 1.4 * Math.max(0, Math.sin(t * 7.5)) + 4 * (S.impact >= 0 ? Math.exp(-S.impact * 6) : 0);
    this.crysHalo.material.uniforms.opacity.value = 0.55 + 0.25 * Math.sin(t * 7.5) + 0.6 * (S.impact >= 0 ? Math.exp(-S.impact * 5) : 0);
    U.apeVeins.value = (S.veins ?? 0) * (crys > 0 ? 1 : 0);
    U.apeCrys.value = crys;
    U.apeTime.value = t;
    U.apeGold.value = gold;
    U.rimColor.value.setRGB(1.0, 0.784, 0.565).lerp(_e.setRGB(1.0, 0.8, 0.28), gold);
    U.rimStrength.value = 1.15 + 1.1 * gold + 0.4 * pw * roarK;
    U.fillRimColor.value.setRGB(0.62, 0.71, 1.0).lerp(_e.setRGB(1.0, 0.72, 0.25), Math.max(gold, 0.5 * pw * roarK));
    U.fillRimStrength.value = 0.45 + 0.9 * gold + 0.3 * pw * roarK;
    this.root.updateMatrixWorld(true);
  }

  joint(name, target = new V3()) {
    this.root.updateMatrixWorld(true);
    const B = this.B;
    const at = (bone, x, y, z) => target.set(x, y, z).applyMatrix4(B[bone].matrixWorld);
    switch (name) {
      case 'head': return at('head', 0, 3, 1.5);
      case 'eyeL': return this.eyes[0].getWorldPosition(target);
      case 'eyeR': return this.eyes[1].getWorldPosition(target);
      case 'mouth': { const a = _a.copy(this.mouthPts.up).applyMatrix4(B.head.matrixWorld), b = _b.copy(this.mouthPts.lo).applyMatrix4(B.jaw.matrixWorld); return target.copy(a).add(b).multiplyScalar(0.5); }
      case 'chest': return at('spine2', 0, 5, 12.5);
      case 'back': return at('spine3', 0, 4, -12.5);
      case 'shoulderL': return at('armL', -2.5, 3.5, 0);
      case 'shoulderR': return at('armR', 2.5, 3.5, 0);
      case 'crystal': return this.crystal.getWorldPosition(target);
      case 'handL': return at('handL', -0.7, -4, 1.1);
      case 'handR': return at('handR', 0.7, -4, 1.1);
      case 'footL': return at('footL', -0.2, -2.6, 2.6);
      case 'footR': return at('footR', 0.2, -2.6, 2.6);
      case 'hairTop': return target.copy(this.hairTip).applyMatrix4(this.hair.matrixWorld);
      default: return at('spine2', 0, 5, 0);
    }
  }
  bounds() {
    this.root.updateMatrixWorld(true);
    const center = new V3(0, 5, 0).applyMatrix4(this.B.spine2.matrixWorld);
    const top = this.joint('hairTop', new V3());
    const height = Math.max(60, top.y - this.root.position.y);
    return { center, radius: 34, height };
  }
}