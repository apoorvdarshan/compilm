// The star ape, take D: a hand-built parametric sculpt (no SDF).
// Every body part is swept from custom profiles (ellipse-section torso, muscle-profiled arm/leg tubes, a bell-shaped
// cranium), welded, smooth-shaded and skinned to a 21-bone rig with distance-to-bone weights. The heart-shaped face and
// the heart-shaped chest (its lobes read as pecs) are painted in the fur shader from bind-space position, with crisp
// pixel-constant ink lines, so they deform with the skin. Cyan veins crawl from the crystal in the same shader.
// Rigid parts (muzzle, jaw, teeth, tongue, eyes, brows, fists, feet, crystal, tuft, gold spikes) ride on bones.
// Our own mascot design: cute-but-tough, round muscular forms, big shiny eyes. Feet at LAYOUT.ape, faces +z, 60 m.
// Convention (matches LAYOUT.crystal / placeholders): "L" = the -x side.
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { toonMaterial, outline, eyeMaterial, glowMaterial, furShells } from './toon.js';
import { LAYOUT, APE, apeFlight, T, clamp, lerp, hash, easeOutBack } from '../story.js';

// ---------------------------------------------------------------------------------------------------------------
// small math helpers
const sstep = (a, b, x) => { const k = clamp((x - a) / (b - a)); return k * k * (3 - 2 * k); };
const gauss = (x, c, w) => Math.exp(-((x - c) * (x - c)) / (w * w));
// Catmull-Rom profile through [x, y] keys
function prof(K, x) {
  const n = K.length;
  if (x <= K[0][0]) return K[0][1];
  if (x >= K[n - 1][0]) return K[n - 1][1];
  let i = 0; while (x > K[i + 1][0]) i++;
  const k0 = K[Math.max(0, i - 1)], k1 = K[i], k2 = K[i + 1], k3 = K[Math.min(n - 1, i + 2)];
  const h = k2[0] - k1[0], u = (x - k1[0]) / h;
  const m1 = ((k2[1] - k0[1]) / (k2[0] - k0[0])) * h, m2 = ((k3[1] - k1[1]) / (k3[0] - k1[0])) * h;
  const u2 = u * u, u3 = u2 * u;
  return (2 * u3 - 3 * u2 + 1) * k1[1] + (u3 - 2 * u2 + u) * m1 + (-2 * u3 + 3 * u2) * k2[1] + (u3 - u2) * m2;
}
// rounded end caps over a length (metres)
function capM(d, L, a, b) {
  let f = 1;
  if (d < a) { const k = (a - d) / a; f *= Math.sqrt(Math.max(0, 1 - k * k)); }
  if (d > L - b) { const k = (d - (L - b)) / b; f *= Math.sqrt(Math.max(0, 1 - k * k)); }
  return f;
}
// position-only, welded, smooth normals
function clean(g) {
  const ng = new THREE.BufferGeometry();
  ng.setAttribute('position', g.getAttribute('position').clone());
  if (g.index) ng.setIndex(g.index.clone());
  const m = mergeVertices(ng, 1e-4);
  m.computeVertexNormals();
  return m;
}
// a tube swept along a Catmull-Rom curve; rFn(s, dir, centre, dist, L) -> radius in that world direction
function tube(pts, rFn, rings = 64, radial = 40) {
  const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), false, 'centripetal');
  const L = curve.getLength();
  const fr = curve.computeFrenetFrames(rings, false);
  const pos = [], idx = [];
  const c = new THREE.Vector3(), d = new THREE.Vector3();
  for (let i = 0; i <= rings; i++) {
    const s = i / rings; curve.getPointAt(s, c);
    const N = fr.normals[i], B = fr.binormals[i];
    for (let j = 0; j < radial; j++) {
      const a = (j / radial) * Math.PI * 2;
      d.copy(N).multiplyScalar(Math.cos(a)).addScaledVector(B, Math.sin(a));
      const r = Math.max(0, rFn(s, d, c, s * L, L));
      pos.push(c.x + d.x * r, c.y + d.y * r, c.z + d.z * r);
    }
  }
  for (let i = 0; i < rings; i++) for (let j = 0; j < radial; j++) {
    const a = i * radial + j, b = i * radial + ((j + 1) % radial), cc = (i + 1) * radial + ((j + 1) % radial), dd = (i + 1) * radial + j;
    idx.push(a, b, dd, b, cc, dd);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
  return clean(g);
}
// ellipsoid with an optional deform(X, Y, Z, ux, uy, uz) -> [X, Y, Z]
function ellipsoid(c, r, deform = null, w = 48, h = 32) {
  const g = new THREE.SphereGeometry(1, w, h);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    let P = [c[0] + x * r[0], c[1] + y * r[1], c[2] + z * r[2]];
    if (deform) P = deform(P[0], P[1], P[2], x, y, z);
    p.setXYZ(i, P[0], P[1], P[2]);
  }
  return clean(g);
}
function extrudeShape(shape, depth, bevel, bevelSeg = 3, curveSeg = 14) {
  const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel * 0.9, bevelSegments: bevelSeg, curveSegments: curveSeg });
  g.translate(0, 0, -depth / 2);
  return clean(g);
}
const merge = (list) => mergeGeometries(list, false);

// ---------------------------------------------------------------------------------------------------------------
// head geometry constants (root space, bind)
const HC0 = [0, 52.6, 1.0];                        // the face was designed around this centre...
const K = 1.13, HC = [0, 51.7, 1.5], HR = [8.4 * K, 8.0 * K, 7.9 * K];   // ...and is placed on a bigger head
const F = (p) => [HC[0] + (p[0] - HC0[0]) * K, HC[1] + (p[1] - HC0[1]) * K, HC[2] + (p[2] - HC0[2]) * K];
// the rig (bind pose = rest pose, root space, metres). [name, parent, head, tail]
const BONES = [
  ['hips', null, [0, 17.5, 0], [0, 22.5, 0.4]],
  ['spine1', 'hips', [0, 22.5, 0.4], [0, 29, 1.0]],
  ['spine2', 'spine1', [0, 29, 1.0], [0, 35.5, 1.6]],
  ['chest', 'spine2', [0, 35.5, 1.6], [0, 43.6, 0.8]],
  ['neck', 'chest', [0, 43.6, 0.8], [0, 46.2, 0.9]],
  ['head', 'neck', [0, 46.2, 0.9], [0, 58.5, 1.4]],
  ['jaw', 'head', F([0, 49.6, 3.6]), F([0, 46.4, 10.5])],
  ['clavL', 'chest', [-4, 43.2, 0.5], [-14.5, 43.8, 0.5]],
  ['armL', 'clavL', [-14.5, 43.8, 0.5], [-21.5, 31.5, 1.6]],
  ['foreL', 'armL', [-21.5, 31.5, 1.6], [-24.1, 19.6, 3.3]],
  ['handL', 'foreL', [-24.1, 19.6, 3.3], [-24.5, 13.0, 4.6]],
  ['thighL', 'hips', [-7.2, 17, 0.2], [-7.8, 8.8, 1.4]],
  ['shinL', 'thighL', [-7.8, 8.8, 1.4], [-8.0, 3.0, 0.4]],
  ['footL', 'shinL', [-8.0, 3.0, 0.4], [-8.0, 1.2, 7.0]],
];
const LIMB = /clav|arm|fore|hand|thigh|shin|foot/;

// head geometry constants (root space, bind)

const jowl = (yRel) => 1 + 0.13 * sstep(0, -5.5, yRel);
const frontK = 0.93;
function craniumFrontZ(x, y) {
  const uy = (y - HC[1]) / HR[1], ux = (x - HC[0]) / (HR[0] * jowl(y - HC[1]));
  return HC[2] + HR[2] * frontK * Math.sqrt(Math.max(0, 1 - ux * ux - uy * uy));
}
const EYE = { x: 2.75 * K, y: F([0, 53.35, 0])[1], rx: 2.25 * K, ry: 2.75 * K, rz: 1.6 * K };
const CRYSTAL = [-13.2, 47.6, 3.2];
const GOLD = new THREE.Color(0xffc93a);

// ---------------------------------------------------------------------------------------------------------------
// fur shader additions: painted heart face + heart chest with ink lines, crawling cyan veins, gold glow
const FACE = { y0: F([0, 45.9, 0])[1], s: 10.3 * K, z0: F([0, 0, 2.6])[2], ymin: F([0, 44.5, 0])[1] };
const FUR_PARS = /* glsl */`
#define FACE_Y0 ${FACE.y0.toFixed(3)}
#define FACE_S ${FACE.s.toFixed(3)}
#define FACE_Z0 ${FACE.z0.toFixed(3)}
#define FACE_YMIN ${FACE.ymin.toFixed(3)}
uniform float uVeins; uniform vec3 uVeinO; uniform float uVTime; uniform float uVeinGlow; uniform float uGoldGlow;
uniform vec3 uSkinCol; uniform vec3 uChestCol; uniform vec3 uInkCol;
float apeDot2( vec2 v ) { return dot( v, v ); }
float apeHeart( vec2 p ) {
  p.x = abs( p.x );
  if ( p.y + p.x > 1.0 ) return sqrt( apeDot2( p - vec2( 0.25, 0.75 ) ) ) - 0.353553;
  return sqrt( min( apeDot2( p - vec2( 0.0, 1.0 ) ), apeDot2( p - 0.5 * max( p.x + p.y, 0.0 ) ) ) ) * sign( p.x - p.y );
}
float apeHash( vec3 p ) { p = fract( p * 0.3183099 + 0.1 ); p *= 17.0; return fract( p.x * p.y * p.z * ( p.x + p.y + p.z ) ); }
float apeNoise( vec3 x ) {
  vec3 i = floor( x ); vec3 f = fract( x ); f = f * f * ( 3.0 - 2.0 * f );
  return mix( mix( mix( apeHash( i ), apeHash( i + vec3( 1, 0, 0 ) ), f.x ), mix( apeHash( i + vec3( 0, 1, 0 ) ), apeHash( i + vec3( 1, 1, 0 ) ), f.x ), f.y ),
              mix( mix( apeHash( i + vec3( 0, 0, 1 ) ), apeHash( i + vec3( 1, 0, 1 ) ), f.x ), mix( apeHash( i + vec3( 0, 1, 1 ) ), apeHash( i + vec3( 1, 1, 1 ) ), f.x ), f.y ), f.z );
}
// a heart patch: returns inside (x) and ink line (y) masks, anti-aliased, line width in pixels
vec2 apePatch( vec2 q, float y0, float sc, float px ) {
  float d = apeHeart( vec2( q.x, q.y - y0 ) / sc ) * sc;
  float aw = max( fwidth( d ), 1e-4 );
  float lw = aw * px;
  float inside = 1.0 - smoothstep( -aw * 0.7, aw * 0.7, d );
  float line = smoothstep( -lw - aw, -lw + aw * 0.3, d ) * inside;
  return vec2( inside, line );
}
`;
const FUR_COLOR = /* glsl */`
{
  vec3 q = vToonObj;
  // the face: a heart over the front of the head (lobes hold the eyes, the point hides under the chin)
  vec2 fp = apePatch( q.xy, FACE_Y0, FACE_S, 2.4 ) * smoothstep( FACE_Z0, FACE_Z0 + 1.8, q.z ) * step( FACE_YMIN, q.y );
  // the bare chest: two pec plates (rounded, outer ends lifted) with a split down the middle
  float cpm = 0.0; float cpl = 0.0;
  {
    vec2 a = vec2( abs( q.x ) - 5.6, q.y - 38.3 );
    a = mat2( 0.966, -0.259, 0.259, 0.966 ) * a;
    float d = ( length( a / vec2( 6.9, 4.7 ) ) - 1.0 ) * 4.7;
    d = max( d, 0.35 - abs( q.x ) );                       // the split between the pecs
    float aw = max( fwidth( d ), 1e-4 );
    float frontM = smoothstep( 6.0, 9.0, q.z ) * step( q.y, 45.0 );
    cpm = ( 1.0 - smoothstep( -aw * 0.7, aw * 0.7, d ) ) * frontM;
    cpl = smoothstep( -aw * 3.4, -aw * 2.0, d ) * cpm;
  }
  diffuseColor.rgb = mix( diffuseColor.rgb, uSkinCol, fp.x );
  diffuseColor.rgb = mix( diffuseColor.rgb, uChestCol, cpm );
  diffuseColor.rgb = mix( diffuseColor.rgb, uInkCol, max( fp.y, cpl ) );
}
`;
const FUR_EMIT = /* glsl */`
{
  vec3 q = vToonObj;
  float dv = distance( q, uVeinO );
  float front = uVeins * 24.0;
  float faceK = 1.0 - smoothstep( -1.0, 1.0, -apeHeart( vec2( q.x, q.y - FACE_Y0 ) / FACE_S ) * FACE_S ) * smoothstep( FACE_Z0, FACE_Z0 + 1.8, q.z );
  float vm = ( 1.0 - smoothstep( front - 5.0, front, dv ) ) * smoothstep( 33.0, 40.0, q.y ) * step( 0.001, uVeins ) * faceK * step( q.x, 5.0 )
           * ( 1.0 - smoothstep( 49.0, 53.0, q.y ) ) * ( 1.0 - smoothstep( 6.5, 9.5, q.z ) * ( 1.0 - smoothstep( 41.0, 45.0, q.y ) ) );
  if ( vm > 0.001 ) {
    float r1 = 1.0 - abs( 2.0 * apeNoise( q * 0.27 + vec3( 3.1, 0.0, 7.7 ) ) - 1.0 );
    float r2 = 1.0 - abs( 2.0 * apeNoise( q * 0.62 + vec3( 11.0, 5.0, 2.0 ) ) - 1.0 );
    float w1 = mix( 0.06, 0.022, clamp( dv / 22.0, 0.0, 1.0 ) );
    float a1 = fwidth( r1 ) + 1e-4; float a2 = fwidth( r2 ) + 1e-4;
    float v1 = smoothstep( 1.0 - w1 - a1, 1.0 - w1 + a1, r1 );
    float v2 = smoothstep( 1.0 - w1 * 0.7 - a2, 1.0 - w1 * 0.7 + a2, r2 ) * smoothstep( 0.6, 0.85, r1 );
    float vein = max( v1, v2 * 0.85 );
    float pulse = 0.7 + 0.3 * sin( dv * 0.9 - uVTime * 7.0 );
    float core = 1.0 - smoothstep( 0.0, 4.0, dv );
    totalEmissiveRadiance += vec3( 0.32, 0.95, 1.0 ) * uVeinGlow * ( vein * pulse + core * 0.35 ) * vm;
  }
  // gold: a warm inner glow that brightens toward the silhouette
  totalEmissiveRadiance += vec3( 1.0, 0.72, 0.22 ) * uGoldGlow * ( 0.25 + 0.75 * pow( 1.0 - saturate( dot( normalize( vNormal ), normalize( vViewPosition ) ) ), 2.0 ) );
}
`;

// ---------------------------------------------------------------------------------------------------------------
export default class ApeD {
  constructor(ctx) {
    const t0 = performance.now();
    this.ctx = ctx;
    this.root = new THREE.Group(); this.root.name = 'ape_d';
    this.pivot = new THREE.Group(); this.pivot.position.set(0, 30, 0); this.root.add(this.pivot);
    this.body = new THREE.Group(); this.body.position.set(0, -30, 0); this.pivot.add(this.body);
    this._axis = new THREE.Vector3(); this._t = null;
    this.buildMaterials();
    this.buildRig();
    this.buildBody();
    this.buildHead();
    this.buildExtremities();
    this.buildFX();
    this.root.position.set(...LAYOUT.ape);
    ctx.scene.add(this.root);
    this.buildSeconds = (performance.now() - t0) / 1000;
    console.log('[film] ape_d built in ' + this.buildSeconds.toFixed(2) + 's, verts ' + this.furMesh.geometry.attributes.position.count + ' + tufts ' + this.tufts.geometry.attributes.position.count);
  }

  // ---------------------------------------------------------------------------------------------------------
  buildMaterials() {
    const fur = this.furMat = toonMaterial({ color: 0x47352f, shade: 0x6050c0, shadeSat: 0.5, rim: 0xffc890, rimStrength: 1.1, rimWidth: 0.55, steps: 3, term: 0.28, fillRimStrength: 0.4 });
    this.FU = { uVeins: { value: 0 }, uVeinO: { value: new THREE.Vector3(...CRYSTAL) }, uVTime: { value: 0 }, uVeinGlow: { value: 5.0 }, uGoldGlow: { value: 0 },
      uSkinCol: { value: new THREE.Color(0xf4bb8c) }, uChestCol: { value: new THREE.Color(0x8e6c66) }, uInkCol: { value: new THREE.Color(0x24141c) } };
    const prev = fur.onBeforeCompile, FU = this.FU;
    fur.onBeforeCompile = (sh, r) => {
      prev(sh, r);
      Object.assign(sh.uniforms, FU);
      sh.fragmentShader = sh.fragmentShader
        .replace('void main() {', FUR_PARS + '\nvoid main() {')
        .replace('#include <color_fragment>', '#include <color_fragment>\n' + FUR_COLOR)
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' + FUR_EMIT);
    };
    fur.customProgramCacheKey = () => 'toonv2-aped-fur';
    this.furBase = { rim: new THREE.Color(0xffc890), fillRim: new THREE.Color(0x9fb6ff) };
    this.skinMat = toonMaterial({ color: 0xf4bb8c, shade: 0x8a5cc0, shadeSat: 0.45, rim: 0xffd2a8, rimStrength: 1.0, steps: 3, term: 0.3 });
    this.darkSkinMat = toonMaterial({ color: 0xb98068, shade: 0x7a50b8, shadeSat: 0.45, rim: 0xffd2a8, rimStrength: 1.0, steps: 3 });
    this.browMat = toonMaterial({ color: 0x2e2220, shade: 0x5848c8, rimStrength: 0.9, steps: 3 });
    this.teethMat = toonMaterial({ color: 0xfff7ec, shade: 0x9aa0e8, shadeSat: 0.3, spec: 0.7, specSize: 0.12, rimStrength: 0.5, ambient: 3.4, term: 0 });
    this.tongueMat = toonMaterial({ color: 0xe25b78, shade: 0x8040a0, spec: 0.6, specSize: 0.1, rimStrength: 0.3 });
    this.mouthMat = toonMaterial({ color: 0x3b0c18, shade: 0x401020, ambient: 1.4, rimStrength: 0.0, fillRimStrength: 0.0, term: 0 });
    this.nostrilMat = new THREE.MeshBasicMaterial({ color: 0x3a1418 });
    this.goldMat = toonMaterial({ color: 0xffd23c, emissive: 0xffa31a, emissiveIntensity: 1.4, rim: 0xfff2c0, rimStrength: 1.8, shade: 0xff7a30, shadeSat: 0.65, steps: 3, spec: 0.8, specType: 'band', specSize: 0.16, specColor: 0xffffe0 });
    this.crystalMat = glowMaterial(0x6ff2ff, 3.4, { facets: 1, core: 0.7 });
    this.haloMat = glowMaterial(0x58e8ff, 1.4, { mode: 'halo', power: 2.2, opacity: 0.8 });
  }

  buildRig() {
    const all = [];
    for (const b of BONES) { all.push(b); if (/L$/.test(b[0])) all.push([b[0].replace(/L$/, 'R'), /L$/.test(b[1]) ? b[1].replace(/L$/, 'R') : b[1], [-b[2][0], b[2][1], b[2][2]], [-b[3][0], b[3][1], b[3][2]]]); }
    this.B = {}; this.BP = {}; this.SEG = {};
    const list = [];
    for (const [name, parent, pos, tail] of all) {
      const bone = new THREE.Bone(); bone.name = name;
      const pp = parent ? this.BP[parent] : [0, 0, 0];
      bone.position.set(pos[0] - pp[0], pos[1] - pp[1], pos[2] - pp[2]);
      bone.rotation.order = LIMB.test(name) ? 'ZXY' : 'YXZ';
      if (parent) this.B[parent].add(bone);
      this.B[name] = bone; this.BP[name] = pos; this.SEG[name] = [pos, tail];
      list.push(bone);
    }
    this.SEG.hips = [[0, 11.0, 0], [0, 22.5, 0.4]];
    this.boneList = list;
    this.boneIndex = Object.fromEntries(list.map((b, i) => [b.name, i]));
    this.skeleton = new THREE.Skeleton(list);
    this.restPos = Object.fromEntries(list.map((b) => [b.name, b.position.clone()]));
  }

  // distance-to-bone-segment weights (top 4), per part candidate list and per-bone reach scale
  skin(g, cands, scales = {}, fixed = null) {
    const p = g.attributes.position, n = p.count;
    const si = new Uint16Array(n * 4), sw = new Float32Array(n * 4);
    const segs = (cands ?? []).map((b) => [this.boneIndex[b], this.SEG[b][0], this.SEG[b][1], scales[b] ?? 1]);
    const tmp = [];
    for (let i = 0; i < n; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      tmp.length = 0;
      if (fixed) { for (const [b, w] of fixed(x, y, z)) tmp.push([this.boneIndex[b], w]); }
      else for (const [bi, a, b, sc] of segs) {
        const abx = b[0] - a[0], aby = b[1] - a[1], abz = b[2] - a[2];
        const k = clamp(((x - a[0]) * abx + (y - a[1]) * aby + (z - a[2]) * abz) / (abx * abx + aby * aby + abz * abz));
        const dx = x - a[0] - abx * k, dy = y - a[1] - aby * k, dz = z - a[2] - abz * k;
        const d = Math.sqrt(dx * dx + dy * dy + dz * dz) / sc + 0.5;
        tmp.push([bi, 1 / Math.pow(d, 7)]);
      }
      tmp.sort((u, v) => v[1] - u[1]);
      let s = 0; for (let k = 0; k < 4 && k < tmp.length; k++) s += tmp[k][1];
      for (let k = 0; k < 4; k++) { if (k < tmp.length) { si[i * 4 + k] = tmp[k][0]; sw[i * 4 + k] = tmp[k][1] / s; } }
    }
    g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4));
    g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4));
    return g;
  }

  // ---------------------------------------------------------------------------------------------------------
  buildBody() {
    // torso: ellipse sections, chest pushed forward, V-taper, pec / lat / trapezius bulges
    const TA = [[10.6, 0], [11.2, 5.2], [12.4, 8.4], [14.4, 10.4], [17, 11.3], [20, 11.2], [23, 11.6], [26.5, 12.6], [30, 14.2], [34, 15.5], [37.5, 15.8], [40.5, 15.1], [43, 13.3], [45, 10.6], [46.8, 8.2], [48.4, 6.3], [49.5, 0]];
    const TB = [[10.6, 0], [11.2, 3.9], [12.4, 6.4], [14.4, 8.1], [17, 8.9], [20, 9.3], [23, 9.9], [26.5, 10.6], [30, 10.9], [34, 11.3], [37.5, 11.4], [40.5, 10.9], [43, 9.6], [45, 8.3], [46.8, 7.2], [48.4, 5.8], [49.5, 0]];
    const torso = tube([[0, 10.6, 0.2], [0, 16, 0.3], [0, 24, 1.1], [0, 33, 2.3], [0, 41, 1.9], [0, 46, 0.9], [0, 49.5, 0.3]], (s, d, c) => {
      const y = c.y, A = prof(TA, y), Bz = prof(TB, y);
      if (A < 1e-3 || Bz < 1e-3) return 0;
      const h = Math.hypot(d.x, d.z) || 1, dx = d.x / h, dz = d.z / h;
      let r = 1 / Math.sqrt((dx / A) ** 2 + (dz / Bz) ** 2);
      const ax = Math.abs(dx);
      r += 1.5 * gauss(y, 37.5, 4.2) * sstep(0.15, 0.6, dz) * (1 - 0.75 * gauss(ax, 0, 0.13)) * sstep(0.95, 0.6, ax);   // pecs
      r += 1.0 * gauss(y, 31, 4.5) * sstep(0.55, 0.9, ax) * sstep(0.5, -0.2, dz);                                     // lats
      r += 1.3 * gauss(y, 44.5, 2.6) * sstep(0.2, 0.9, ax) * sstep(0.5, -0.4, dz);                                    // trapezius
      r += 0.9 * gauss(y, 36, 7) * sstep(0.0, -0.8, dz) * (1 - 0.6 * gauss(ax, 0, 0.12));                             // back + spine groove
      r -= 0.6 * gauss(y, 24, 3) * sstep(0.3, 0.9, dz);                                                                // waist line under the chest
      return r;
    }, 96, 64);
    this.skin(torso, ['hips', 'spine1', 'spine2', 'chest', 'neck', 'clavL', 'clavR'], { clavL: 0.5, clavR: 0.5, neck: 0.7 });

    // cranium: a bell-shaped head (jowly cheeks, flatter face), the face is painted on it
    const head = ellipsoid(HC, HR, (X, Y, Z, ux, uy, uz) => {
      const yr = Y - HC[1];
      const x = HC[0] + (X - HC[0]) * jowl(yr);
      let z = uz > 0 ? HC[2] + (Z - HC[2]) * frontK : Z;
      z += 0.5 * gauss(uy, 0.42, 0.14) * Math.max(0, uz) * sstep(0.6, 0.2, Math.abs(ux));   // brow shelf
      z -= 0.4 * Math.max(0, -uz) * gauss(uy, -0.6, 0.3);
      return [x, Y, z];
    }, 72, 54);
    this.skin(head, ['neck', 'head'], { neck: 0.4 });

    const parts = [torso, head];
    for (const s of [-1, 1]) {
      const L = s < 0 ? 'L' : 'R';
      // arm: shoulder -> elbow -> wrist, bicep and big forearm profiles
      const AR = [[0, 5.0], [3, 6.2], [6.5, 6.4], [10, 5.6], [14.5, 4.9], [17.2, 5.1], [20.5, 6.5], [23.5, 6.0], [27.5, 4.7], [30, 4.1], [32, 4.0]];
      const arm = tube([[s * 11.8, 45.6, 0.4], [s * 14.5, 43.8, 0.5], [s * 18.2, 37.6, 0.9], [s * 21.5, 31.5, 1.6], [s * 23.2, 25.5, 2.6], [s * 24.1, 19.6, 3.3], [s * 24.3, 17.0, 3.5]], (u, d, c, dist, Len) => {
        let r = prof(AR, dist);
        const fwd = d.z, out = d.x * s;
        r += 0.9 * gauss(dist, 9.5, 3) * sstep(0.0, 0.8, fwd);          // bicep
        r += 0.7 * gauss(dist, 21.5, 3.2) * sstep(-0.3, 0.7, out);      // forearm outer bulge
        return r * capM(dist, Len, 3.6, 2.6);
      }, 84, 44);
      this.skin(arm, ['clav' + L, 'arm' + L, 'fore' + L, 'hand' + L], { ['clav' + L]: 0.6 });
      // deltoid cap: the big round shoulder
      const delt = ellipsoid([s * 15.0, 44.0, 0.7], [6.2, 5.5, 6.1], null, 40, 28);
      this.skin(delt, ['clav' + L, 'arm' + L], { ['clav' + L]: 0.8 });
      // leg: short and thick
      const LR = [[0, 6.6], [4, 7.0], [7.5, 6.1], [10.5, 5.0], [12.6, 5.4], [15.5, 4.7], [18.5, 4.0]];
      const leg = tube([[s * 7.0, 19.8, 0.2], [s * 7.2, 15.5, 0.4], [s * 7.6, 11.5, 1.0], [s * 7.8, 8.8, 1.4], [s * 7.9, 5.8, 1.0], [s * 8.0, 3.2, 0.4], [s * 8.0, 1.6, 0.6]], (u, d, c, dist, Len) => {
        let r = prof(LR, dist);
        r += 0.6 * gauss(dist, 12.5, 2.2) * sstep(0.2, -0.8, d.z);   // calf
        return r * capM(dist, Len, 3.2, 2.2);
      }, 56, 40);
      this.skin(leg, ['hips', 'thigh' + L, 'shin' + L, 'foot' + L], { hips: 0.55 });
      parts.push(arm, delt, leg);
    }
    const furGeo = merge(parts);
    const fur = this.furMesh = new THREE.SkinnedMesh(furGeo, this.furMat);
    fur.add(this.B.hips);
    fur.castShadow = true; fur.receiveShadow = true; fur.frustumCulled = false;
    this.body.add(fur);
    this.body.updateMatrixWorld(true);
    fur.bind(this.skeleton);
    outline(fur, { px: 3.0, color: 0x170d1c });
    // jagged anime fur clumps where a gorilla is shaggy: shoulders, forearms, cheeks, back, thighs
    this.tufts = furShells(fur, {
      spacing: 2.3, length: 4.4, width: 2.4, lift: 0.28, jitter: 0.32, curl: 0.3, seed: 11, sizeJitter: 0.4,
      flow: (x, y, z, nx, ny, nz) => (y > 44 && Math.abs(x) < 9 ? [nx * 0.6, -1, nz * 0.2] : [x * 0.02, -1, 0.05]),
      mask: (x, y, z, nx, ny, nz) => {
        if (y > 43.0 && z > 2.5 && Math.abs(x) < 8.2) return 0;                      // face
        if (z > 5.5 && y > 25 && y < 45 && Math.abs(x) < 10.5) return 0;             // chest heart
        if (y > 57.0) return 0;                                                       // crown (the tuft lives there)
        const shoulder = Math.exp(-(((Math.abs(x) - 15) ** 2) + (y - 46) ** 2) / 50);
        const fore = Math.abs(x) > 19 && y > 18 && y < 30 ? 1 : 0;
        const cheek = y > 44 && y < 54.5 && Math.abs(x) > 7.6 ? 1.2 : 0;
        const back = nz < -0.3 && y > 20 ? 0.8 : 0;
        return clamp(0.32 + shoulder + fore * 0.8 + cheek + back);
      },
      outline: { color: 0x170d1c, px: 2.4 },
    });
    this.tufts.castShadow = false;

    // mouth interior: a dark pocket skinned between head (top) and jaw (bottom) that stretches when he roars
    const mouth = ellipsoid(F([0, 48.1, 8.4]), [2.9 * K, 1.5 * K, 2.4 * K], null, 32, 24);
    const my0 = F([0, 48.5, 0])[1], my1 = F([0, 47.7, 0])[1];
    this.skin(mouth, null, {}, (x, y) => { const w = sstep(my0, my1, y); return [['head', 1 - w], ['jaw', w]]; });
    const mm = this.mouthMesh = new THREE.SkinnedMesh(mouth, this.mouthMat);
    mm.frustumCulled = false; this.body.add(mm); mm.bind(this.skeleton, fur.bindMatrix);
  }

  // rigid part riding on a bone (geometry built in root space)
  attach(boneName, geo, mat, { shadow = true, ol = null } = {}) {
    const m = new THREE.Mesh(geo, mat);
    const bp = this.BP[boneName];
    m.position.set(-bp[0], -bp[1], -bp[2]);
    m.castShadow = shadow; m.receiveShadow = true;
    this.B[boneName].add(m);
    if (ol) outline(m, ol);
    return m;
  }

  buildHead() {
    const INK = 0x1c0f18;
    // muzzle (upper lip + nose) on the head, chin on the jaw
    const muzzle = ellipsoid(F([0, 50.1, 9.2]), [4.9 * K, 2.7 * K, 3.2 * K], (X, Y, Z, ux, uy, uz) => [X, Y + 0.35 * gauss(ux, 0, 0.35) * Math.max(0, -uy), Z - 0.25 * gauss(ux, 0, 0.18) * Math.max(0, -uy)], 48, 32);
    this.attach('head', muzzle, this.skinMat, { ol: { px: 2.6, color: INK } });
    const chin = ellipsoid(F([0, 46.55, 8.45]), [4.45 * K, 2.5 * K, 3.15 * K], null, 44, 30);
    this.attach('jaw', chin, this.skinMat, { ol: { px: 2.6, color: INK } });
    // nostrils
    const nos = [];
    for (const s of [-1, 1]) { const n = new THREE.SphereGeometry(1, 16, 12); n.scale(0.62 * K, 0.34 * K, 0.42 * K); n.rotateX(-0.75); n.rotateZ(s * 0.35); n.translate(...F([s * 1.2, 51.75, 11.55])); nos.push(clean(n)); }
    this.attach('head', merge(nos), this.nostrilMat, { shadow: false });
    // tongue
    const tongue = ellipsoid(F([0, 47.15, 8.6]), [2.6 * K, 0.85 * K, 2.5 * K], (X, Y, Z, ux, uy) => [X, Y - 0.25 * gauss(ux, 0, 0.25) * Math.max(0, uy), Z], 32, 20);
    this.attach('jaw', tongue, this.tongueMat, { shadow: false });
    // teeth: chunky rounded incisors and big fangs, upper row on the head, lower row on the jaw
    const rr = (w, h, r) => { const s = new THREE.Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(w / 2, -h + r); s.quadraticCurveTo(w / 2, -h, w / 2 - r, -h); s.lineTo(-w / 2 + r, -h); s.quadraticCurveTo(-w / 2, -h, -w / 2, -h + r); s.closePath(); return s; };
    const fang = (w, h) => { const s = new THREE.Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.quadraticCurveTo(w * 0.42, -h * 0.55, w * 0.05, -h); s.quadraticCurveTo(-w * 0.45, -h * 0.5, -w / 2, 0); return s; };
    const place = (g, ang, R, cz, y, flip) => { g.scale(K, K, K); if (flip) g.rotateZ(Math.PI); g.rotateY(ang); const c = F([Math.sin(ang) * R, y, cz + Math.cos(ang) * R]); g.translate(...c); return g; };
    const up = [], lo = [];
    for (let i = 0; i < 6; i++) { const a = (i - 2.5) * 0.26; up.push(place(extrudeShape(rr(0.95, 1.35, 0.32), 0.45, 0.14), a, 2.3, 8.15, 48.6, false)); }
    for (const s of [-1, 1]) up.push(place(extrudeShape(fang(1.25, 2.5), 0.55, 0.16), s * 1.0, 2.35, 8.05, 48.65, false));
    for (let i = 0; i < 4; i++) { const a = (i - 1.5) * 0.27; lo.push(place(extrudeShape(rr(0.9, 1.05, 0.3), 0.42, 0.13), a, 2.25, 8.75, 47.75, true)); }
    for (const s of [-1, 1]) lo.push(place(extrudeShape(fang(1.15, 1.9), 0.5, 0.15), s * 0.95, 2.35, 8.65, 47.7, true));
    const holder = (bone, pv, geo) => { const h = new THREE.Group(), bp = this.BP[bone]; h.position.set(pv[0] - bp[0], pv[1] - bp[1], pv[2] - bp[2]); this.B[bone].add(h);
      const m = new THREE.Mesh(geo, this.teethMat); m.position.set(-pv[0], -pv[1], -pv[2]); h.add(m); outline(m, { px: 1.6, color: 0x2a1820 }); return h; };
    this.teethUp = holder('head', F([0, 48.6, 10.4]), merge(up));
    this.teethLo = holder('jaw', F([0, 47.75, 10.9]), merge(lo));

    // eyes: big oval anime eyes set into the heart's lobes
    this.eyes = []; this.eyeMats = [];
    const eg = new THREE.SphereGeometry(1, 48, 32);
    for (const s of [-1, 1]) {
      const em = eyeMaterial({ iris: 0x9a5418, pupil: 0x150a12, sclera: 0xfffaf2, irisSize: 0.6, pupilSize: 0.46, ring: 0.5, lid: 0.04, lidColor: 0xf4bb8c, catchlight: 1.25, glow: 0xc8fbff, glowIntensity: 7, lidLine: 0.08 });
      const e = new THREE.Mesh(eg, em);
      const ex = s * EYE.x, ey = EYE.y, ez = craniumFrontZ(ex, ey) - 0.62;
      const hp = this.BP.head;
      e.position.set(ex - hp[0], ey - hp[1], ez - hp[2]);
      e.rotation.set(-0.06, s * 0.2, 0);
      e.scale.set(EYE.rx, EYE.ry, EYE.rz);
      e.userData.base = e.position.clone(); e.userData.side = s;
      this.B.head.add(e); outline(e, { px: 2.2, color: INK });
      this.eyes.push(e); this.eyeMats.push(em);
    }
    // brows: thick fur crescents (inner end toward the middle)
    this.brows = [];
    for (const s of [-1, 1]) {
      const g = tube([[s * 0.1, -0.05, 0.1], [s * 1.5, 0.42, 0.2], [s * 3.1, 0.5, -0.1], [s * 4.5, 0.0, -0.75]], (u, d, c, dist, Ln) => lerp(1.0, 0.42, u) * (1 - 0.38 * Math.abs(d.z)) * capM(dist, Ln, 0.8, 0.45), 30, 20);
      g.translate(-s * 2.3, -0.25, 0); g.scale(K, K, K);
      const m = new THREE.Mesh(g, this.browMat);
      const [bx, by] = F([s * 2.85, 56.15, 0]); const bz = craniumFrontZ(bx, by) + 0.25;
      const hp = this.BP.head;
      m.position.set(bx - hp[0], by - hp[1], bz - hp[2]);
      m.rotation.set(-0.25, s * 0.38, 0);
      m.userData.base = m.position.clone(); m.userData.rot = m.rotation.clone(); m.userData.side = s;
      m.castShadow = true; this.B.head.add(m); outline(m, { px: 2.2, color: INK });
      this.brows.push(m);
    }
    // the short dark tuft on the crown
    this.tuft = new THREE.Group(); { const tp = F([0, 59.6, 0.9]); this.tuft.position.set(0, tp[1] - this.BP.head[1], tp[2] - this.BP.head[2]); } this.B.head.add(this.tuft);
    const tuftGeos = [];
    const TU = [[0, 0, 0.6, 4.2, 1.25], [-1.3, -0.2, 0.0, 3.2, 1.0], [1.3, -0.2, 0.0, 3.4, 1.0], [-0.6, 0.1, -1.4, 2.6, 0.95], [0.7, 0.0, -1.3, 2.8, 0.95]];
    for (const [x, y, z, len, r0] of TU) {
      const dir = new THREE.Vector3(x * 0.35, 1, 0.55 + z * 0.1).normalize();
      const b = [x, y - 0.8, z], p1 = [b[0] + dir.x * len * 0.4, b[1] + dir.y * len * 0.4, b[2] + dir.z * len * 0.4], p2 = [b[0] + dir.x * len * 0.8, b[1] + dir.y * len * 0.75, b[2] + dir.z * len * 0.9 + 0.6], p3 = [b[0] + dir.x * len, b[1] + dir.y * len * 0.9, b[2] + dir.z * len + 1.4];
      tuftGeos.push(tube([b, p1, p2, p3], (u, d, c, dist, Ln) => r0 * Math.pow(1 - u, 0.9) * capM(dist, Ln, 0.6, 0.01), 20, 14));
    }
    const tm = new THREE.Mesh(merge(tuftGeos), this.browMat); tm.castShadow = true; this.tuft.add(tm); outline(tm, { px: 2.2, color: INK });

    // golden super-spikes (gold mode): tall swept spikes radiating up and back from the crown
    this.spikes = new THREE.Group(); this.spikes.position.copy(this.tuft.position); this.B.head.add(this.spikes);
    this.spikeList = [];
    const N = 13;
    for (let i = 0; i < N; i++) {
      const u = i / (N - 1), phi = lerp(-2.5, 2.5, u);                    // phi 0 = straight back
      const side = Math.sin(phi), backness = Math.cos(phi);
      const front = i === 0 || i === N - 1;
      const len = (front ? 5.5 : 8.5 + 3.2 * Math.cos(phi * 0.6)) * (0.88 + 0.24 * hash(i * 7.1));
      const r0 = front ? 1.4 : 2.0 + 0.5 * hash(i * 3.3);
      const base = [side * 3.8, -1.5 - 0.8 * Math.abs(side), -backness * 3.2 + (front ? 2.0 : 0)];
      const dir = new THREE.Vector3(side * 0.75, 1.25 + 0.35 * backness, -backness * 0.65 + (front ? 0.5 : 0)).normalize();
      const sweep = new THREE.Vector3(side * 0.4, -0.15, -0.9).normalize();
      const pts = [0, 0.35, 0.7, 1].map((k) => [base[0] + dir.x * len * k + sweep.x * len * 0.3 * k * k, base[1] + dir.y * len * k + sweep.y * len * 0.3 * k * k, base[2] + dir.z * len * k + sweep.z * len * 0.3 * k * k]);
      pts[0] = [base[0] - dir.x * 1.8, base[1] - dir.y * 1.8, base[2] - dir.z * 1.8];
      const g = tube(pts, (uu, d, c, dist, Ln) => r0 * Math.pow(Math.max(0, 1 - uu), 1.05) * (1 + 0.25 * gauss(uu, 0.25, 0.15)) * capM(dist, Ln, 0.8, 0.01), 26, 16);
      const m = new THREE.Mesh(g, this.goldMat); m.castShadow = false;
      const holder = new THREE.Group(); holder.add(m); this.spikes.add(holder);
      outline(m, { px: 2.4, color: 0x6a3608 });
      this.spikeList.push({ holder, delay: 0.015 * Math.abs(i - (N - 1) / 2), wob: hash(i * 1.7) * 6.28 });
    }
    this.spikes.visible = false;
  }

  buildExtremities() {
    for (const s of [-1, 1]) {
      const L = s < 0 ? 'L' : 'R';
      // fists: a rounded block with a row of knuckles and a thumb wrapped over the front
      const c = [s * 24.6, 15.6, 4.3];
      const parts = [ellipsoid(c, [4.3, 4.6, 4.4], (X, Y, Z, ux, uy, uz) => [X, Y, Z + 0.4 * Math.max(0, uz) * Math.max(0, -uy)], 36, 26)];
      for (let k = 0; k < 4; k++) parts.push(ellipsoid([c[0] + s * (-1.9 + k * 1.3), c[1] - 2.6, c[2] + 3.3], [0.95, 1.05, 1.0], null, 16, 12));
      parts.push(tube([[c[0] - s * 3.0, c[1] + 0.8, c[2] + 1.0], [c[0] - s * 2.6, c[1] - 0.8, c[2] + 3.2], [c[0] - s * 0.8, c[1] - 1.6, c[2] + 4.2]], (u, d, cc, dist, Ln) => 1.25 * capM(dist, Ln, 1.0, 1.0), 20, 16));
      this.attach('hand' + L, merge(parts), this.darkSkinMat, { ol: { px: 2.6, color: 0x1c0f18 } });
      // feet: a broad padded foot with toes, flat sole
      const fc = [s * 8.0, 1.9, 2.6];
      const fp = [ellipsoid(fc, [4.6, 2.4, 6.2], (X, Y, Z) => [X, Math.max(Y, 0.05), Z], 36, 24)];
      for (let k = 0; k < 4; k++) fp.push(ellipsoid([fc[0] + s * (-2.2 + k * 1.45), 1.15, fc[2] + 5.4 - Math.abs(k - 1.5) * 0.5], [0.95, 1.05, 1.3], (X, Y, Z) => [X, Math.max(Y, 0.05), Z], 16, 12));
      this.attach('foot' + L, merge(fp), this.darkSkinMat, { ol: { px: 2.6, color: 0x1c0f18 } });
    }
  }

  buildFX() {
    // the crystal cluster growing out of the left (-x) shoulder
    this.crystal = new THREE.Group();
    const cp = this.BP.clavL;
    this.crystal.position.set(CRYSTAL[0] - cp[0], CRYSTAL[1] - cp[1], CRYSTAL[2] - cp[2]);
    this.B.clavL.add(this.crystal);
    const out = new THREE.Vector3(-0.55, 0.75, 0.38).normalize();
    this.crystal.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), out);
    const CR = [[0, 0, 0, 6.5, 1.35], [0.35, 0.1, 0.25, 4.6, 1.0], [-0.4, -0.15, 0.45, 4.0, 0.9], [0.5, 0.2, -0.5, 3.4, 0.8], [-0.55, 0.3, -0.3, 3.0, 0.75], [0.15, -0.5, 0.7, 2.4, 0.6], [-0.2, 0.55, 0.65, 2.2, 0.55]];
    const cgs = [];
    for (const [ax, az, tilt, h, r] of CR) {
      const g = new THREE.LatheGeometry([new THREE.Vector2(0, -1.2), new THREE.Vector2(r, -1.0), new THREE.Vector2(r * 1.05, h * 0.68), new THREE.Vector2(0, h)], 6);
      g.rotateY(hash(h * 13) * 1.0);
      g.rotateX(az * 0.9); g.rotateZ(-ax * 0.9);
      g.translate(ax * 1.6, 0, az * 1.6 + tilt * 0.5);
      const n = new THREE.BufferGeometry(); n.setAttribute('position', g.toNonIndexed().getAttribute('position')); n.computeVertexNormals();
      cgs.push(n);
    }
    this.crystalMesh = new THREE.Mesh(merge(cgs), this.crystalMat); this.crystal.add(this.crystalMesh);
    outline(this.crystalMesh, { px: 2.0, color: 0x0a3a50 });
    this.halo = new THREE.Mesh(new THREE.SphereGeometry(5.5, 32, 16), this.haloMat); this.halo.position.y = 2.5; this.crystal.add(this.halo);
    this.cLight = new THREE.PointLight(0x6ff2ff, 0, 70, 2); this.cLight.position.set(0, 3.5, 1.5); this.crystal.add(this.cLight);
    this.crystal.visible = false;
  }

  // ---------------------------------------------------------------------------------------------------------
  // poses: dictionaries bone -> [x, y, z] (radians), blended over time; all closed-form in t and S
  pose(t, S) {
    const P = {};
    const set = (D, n, x, y, z) => { D[n] = [x, y, z]; };
    const blend = (D, w) => { if (w <= 0) return; for (const k in D) { const a = P[k] ?? [0, 0, 0], b = D[k]; P[k] = [a[0] + (b[0] - a[0]) * w, a[1] + (b[1] - a[1]) * w, a[2] + (b[2] - a[2]) * w]; } };
    const F = { jaw: 0.02, lid: 0.04, lidB: 0, look: [0, 0], brow: 0, browUp: 0, pop: 0, iris: 0.6, pupil: 0.46, squint: 0 };
    let hipY = 0;
    const hipZ = 0;

    // idle: breathing, a slow look around the town, loose arms
    const br = Math.sin(t * 1.7), sw = Math.sin(t * 0.55 + 0.4);
    const I = {};
    set(I, 'spine1', 0.02 * br, 0.02 * sw, 0); set(I, 'spine2', 0.0, 0.02 * sw, 0); set(I, 'chest', -0.035 * br, 0.03 * sw, 0);
    set(I, 'neck', 0.04, 0.05 * sw, 0); set(I, 'head', 0.05 + 0.03 * Math.sin(t * 0.9), 0.16 * sw, 0.05 * Math.sin(t * 0.7));
    set(I, 'clavL', 0, 0, 0.025 * br); set(I, 'clavR', 0, 0, -0.025 * br);
    set(I, 'armL', 0.06 + 0.03 * Math.sin(t * 1.1), 0.12, 0.02); set(I, 'armR', 0.06 + 0.03 * Math.sin(t * 1.1 + 1), -0.12, -0.02);
    set(I, 'foreL', -0.38, 0, 0); set(I, 'foreR', -0.38, 0, 0); set(I, 'handL', -0.12, 0, 0); set(I, 'handR', -0.12, 0, 0);
    set(I, 'thighL', -0.04, 0, -0.03); set(I, 'thighR', -0.04, 0, 0.03); set(I, 'shinL', 0.08, 0, 0); set(I, 'shinR', 0.08, 0, 0); set(I, 'footL', -0.04, 0, 0); set(I, 'footR', -0.04, 0, 0);
    blend(I, 1);
    F.look = [0.16 * Math.sin(t * 0.55 + 1.2), 0.04];
    const blink = (c) => Math.max(0, 1 - Math.abs(t - c) / 0.07);
    F.lid = 0.04 + 0.96 * Math.max(blink(0.62), blink(1.55));
    // notices the meteor coming (looks up toward the -x shoulder side)
    const notice = sstep(1.55, 1.9, t) * (1 - sstep(2.15, 2.2, t));
    if (notice > 0) { const N = {}; set(N, 'head', -0.22, -0.32, 0.08); set(N, 'neck', -0.05, -0.1, 0); blend(N, notice); F.look = [lerp(F.look[0], -0.28, notice), lerp(F.look[1], 0.32, notice)]; F.browUp = 0.7 * notice; F.pupil = lerp(F.pupil, 0.32, notice); F.jaw = lerp(F.jaw, 0.12, notice); }

    // flinch at the meteor hit: twist away, shoulder hunched, right hand clutching the left shoulder
    const fl = sstep(T.impact, T.impact + 0.09, t) * (1 - sstep(2.55, 3.1, t));
    const kick = t >= T.impact ? Math.exp(-(t - T.impact) * 9) : 0;
    if (fl > 0) {
      const D = {};
      set(D, 'spine1', 0.06, -0.1, 0.05); set(D, 'spine2', 0.06, -0.12, 0.05); set(D, 'chest', 0.12 + 0.2 * kick, -0.3 - 0.25 * kick, 0.12);
      set(D, 'neck', 0.12, 0.18, 0.06); set(D, 'head', 0.25, 0.4, 0.22);
      set(D, 'clavL', 0, 0.1, -0.32); set(D, 'armL', 0.15, 0.3, 0.18); set(D, 'foreL', -0.7, 0, 0); set(D, 'handL', -0.2, 0, 0);
      set(D, 'clavR', 0, -0.25, 0.1); set(D, 'armR', -1.15, -1.57, 0.12); set(D, 'foreR', -2.05, 0, 0); set(D, 'handR', -0.35, 0, 0.3);
      set(D, 'thighL', -0.15, 0, -0.08); set(D, 'thighR', -0.1, 0, 0.1); set(D, 'shinL', 0.25, 0, 0); set(D, 'shinR', 0.2, 0, 0); set(D, 'footL', -0.1, 0, 0); set(D, 'footR', -0.1, 0, 0);
      blend(D, fl);
      hipY -= 0.8 * fl + 0.8 * kick;
      F.lid = lerp(F.lid, 0.55, fl); F.lidB = 0.35 * fl; F.jaw = lerp(F.jaw, 0.16, fl); F.brow = lerp(F.brow, -0.6, fl); F.browUp = lerp(F.browUp, 0.3, fl); F.squint = fl;
    }
    // infected: head sinks, shoulders tense, a shudder that grows; the hand slips off the shoulder
    const inf = sstep(2.5, 3.0, t) * (1 - sstep(4.3, 4.7, t));
    if (inf > 0) {
      const sh = (0.03 + 0.03 * sstep(3.0, 4.2, t)) * (Math.sin(t * 43) + 0.6 * Math.sin(t * 71 + 1.3));
      const hold = 1 - sstep(3.5, 4.0, t);
      const D = {};
      set(D, 'spine1', 0.1, 0, 0); set(D, 'spine2', 0.12, 0, sh * 0.5); set(D, 'chest', 0.16 + sh, -0.1 * hold, 0.04);
      set(D, 'neck', 0.24, 0.04, sh); set(D, 'head', 0.42 + sh * 1.5, 0.1 + sh, 0.08);
      set(D, 'clavL', 0, 0.12, -0.2 + sh); set(D, 'clavR', 0, -0.1, 0.18 - sh);
      set(D, 'armL', 0.2, 0.35, 0.22); set(D, 'foreL', -0.95 + sh, 0, 0); set(D, 'handL', -0.3, 0, 0);
      set(D, 'armR', lerp(0.2, -1.1, hold), lerp(-0.35, -1.57, hold), lerp(-0.22, 0.12, hold)); set(D, 'foreR', lerp(-0.95, -2.0, hold), 0, 0); set(D, 'handR', -0.3, 0, 0.2 * hold);
      set(D, 'thighL', -0.15, 0, -0.1); set(D, 'thighR', -0.15, 0, 0.1); set(D, 'shinL', 0.28, 0, 0); set(D, 'shinR', 0.28, 0, 0); set(D, 'footL', -0.12, 0, 0); set(D, 'footR', -0.12, 0, 0);
      blend(D, inf);
      hipY -= 1.0 * inf;
      F.lid = lerp(F.lid, 0.2, inf); F.lidB = lerp(F.lidB, 0.1, inf); F.jaw = lerp(F.jaw, 0.1 + Math.abs(sh) * 2, inf); F.brow = lerp(F.brow, 0.5, inf * sstep(3.2, 3.6, t)); F.squint = lerp(F.squint, 0, inf);
      F.look = [lerp(F.look[0], 0, inf), lerp(F.look[1], -0.15, inf)];
    }
    // gathering breath before the scream
    const pre = sstep(4.15, 4.45, t) * (1 - sstep(4.55, 4.85, t));
    if (pre > 0) {
      const D = {};
      set(D, 'spine1', 0.16, 0, 0); set(D, 'spine2', 0.16, 0, 0); set(D, 'chest', 0.2, 0, 0); set(D, 'neck', 0.2, 0, 0); set(D, 'head', 0.35, 0, 0);
      set(D, 'clavL', 0, 0.2, 0.1); set(D, 'clavR', 0, -0.2, -0.1);
      set(D, 'armL', -0.4, 0.7, 0.25); set(D, 'armR', -0.4, -0.7, -0.25); set(D, 'foreL', -1.5, 0, 0); set(D, 'foreR', -1.5, 0, 0);
      set(D, 'thighL', -0.3, 0, -0.15); set(D, 'thighR', -0.3, 0, 0.15); set(D, 'shinL', 0.55, 0, 0); set(D, 'shinR', 0.55, 0, 0); set(D, 'footL', -0.25, 0, 0); set(D, 'footR', -0.25, 0, 0);
      blend(D, pre);
      hipY -= 2.2 * pre;
      F.brow = lerp(F.brow, 0.9, pre); F.jaw = lerp(F.jaw, 0.05, pre);
    }
    // ROAR: chest out, head thrown back, arms flexed out and down with clenched fists, vibrating with power
    const ro = sstep(T.roar - 0.05, T.roar + 0.35, t) * (1 - sstep(T.hit, T.hit + 0.04, t));
    if (ro > 0) {
      const pw = S.power, gf = S.goldFlash;
      const throwK = easeOutBack(clamp((t - T.roar + 0.05) / 0.45), 2.2);
      const vib = (0.006 + 0.022 * pw) * (1 + 1.5 * gf);
      const j = (k, a) => vib * (Math.sin(t * (37 + k * 5.3) + k * 1.7) + 0.7 * Math.sin(t * (61 + k * 3.1) + k)) * a;
      const D = {};
      set(D, 'spine1', -0.06 + j(1, 1), j(2, 0.5), j(3, 0.5)); set(D, 'spine2', -0.1 + j(4, 1), 0, j(5, 0.5)); set(D, 'chest', -0.16 - 0.06 * gf + j(6, 1.2), j(7, 0.6), j(8, 0.8));
      set(D, 'neck', -0.12 * throwK + j(9, 1), 0, j(10, 1)); set(D, 'head', -0.24 * throwK + j(11, 2), j(12, 1.2), j(13, 1.5));
      set(D, 'clavL', 0, -0.05, -0.12 - 0.06 * gf + j(14, 1)); set(D, 'clavR', 0, 0.05, 0.12 + 0.06 * gf + j(15, 1));
      set(D, 'armL', -0.05 + j(16, 1), 1.0, -0.5 - 0.06 * pw - 0.05 * gf + j(17, 1)); set(D, 'armR', -0.05 + j(18, 1), -1.0, 0.5 + 0.06 * pw + 0.05 * gf + j(19, 1));
      set(D, 'foreL', -1.0 + j(20, 1.5), 0, 0); set(D, 'foreR', -1.0 + j(21, 1.5), 0, 0);
      set(D, 'handL', -0.35, 0, 0.3 + j(22, 2)); set(D, 'handR', -0.35, 0, -0.3 + j(23, 2));
      set(D, 'thighL', -0.28, 0.1, -0.2); set(D, 'thighR', -0.28, -0.1, 0.2); set(D, 'shinL', 0.42, 0, 0); set(D, 'shinR', 0.42, 0, 0); set(D, 'footL', -0.14, -0.1, 0.18); set(D, 'footR', -0.14, 0.1, -0.18);
      blend(D, ro);
      hipY -= (1.6 + 0.4 * pw) * ro; hipY += j(24, 25) * ro;
      F.jaw = lerp(F.jaw, (0.62 + 0.22 * pw) * Math.min(1, throwK * 1.1) + j(25, 3), ro);
      F.brow = lerp(F.brow, 1.0, ro); F.browUp = lerp(F.browUp, -0.35, ro); F.lid = lerp(F.lid, 0.16, ro); F.lidB = lerp(F.lidB, 0.08, ro);
    }
    // HIT: the shock — arms fly up, eyes pop, mouth an "O"; then flailing through the flight
    const hit = sstep(T.hit, T.hit + 0.03, t);
    if (hit > 0) {
      const shock = 1 - sstep(12.85, 13.2, t);
      const D = {};
      set(D, 'spine1', 0.15, 0, 0); set(D, 'spine2', 0.12, 0, 0); set(D, 'chest', 0.25, 0, 0); set(D, 'neck', 0.15, 0, 0); set(D, 'head', 0.1, 0, 0.05);
      set(D, 'clavL', 0, 0, -0.3); set(D, 'clavR', 0, 0, 0.3);
      set(D, 'armL', -0.9, 0.2, -1.5); set(D, 'armR', -0.9, -0.2, 1.5); set(D, 'foreL', -0.9, 0, 0); set(D, 'foreR', -0.9, 0, 0);
      set(D, 'thighL', -0.6, 0, -0.25); set(D, 'thighR', -0.5, 0, 0.25); set(D, 'shinL', 0.9, 0, 0); set(D, 'shinR', 0.7, 0, 0);
      blend(D, hit * shock);
      const fly = sstep(12.75, 13.05, t);
      if (fly > 0) {
        const a = t * 11, b = t * 8.3;
        const G = {};
        set(G, 'spine1', 0.1 * Math.sin(b), 0, 0); set(G, 'chest', 0.15 * Math.sin(a * 0.5), 0.2 * Math.sin(b * 0.7), 0); set(G, 'head', 0.3 * Math.sin(a * 0.6 + 1), 0.4 * Math.sin(b * 0.5), 0.2 * Math.sin(a * 0.4));
        set(G, 'armL', -1.0 + 1.1 * Math.sin(a), 0.3, -1.3 + 0.5 * Math.sin(b)); set(G, 'armR', -1.0 + 1.1 * Math.sin(a + 2.4), -0.3, 1.3 - 0.5 * Math.sin(b + 1));
        set(G, 'foreL', -0.6 - 0.6 * Math.sin(a * 1.3), 0, 0); set(G, 'foreR', -0.6 - 0.6 * Math.sin(a * 1.3 + 1), 0, 0);
        set(G, 'thighL', -0.6 + 0.7 * Math.sin(b * 1.2), 0, -0.35); set(G, 'thighR', -0.6 + 0.7 * Math.sin(b * 1.2 + 3), 0, 0.35);
        set(G, 'shinL', 0.8 + 0.5 * Math.sin(b * 1.2 + 1), 0, 0); set(G, 'shinR', 0.8 + 0.5 * Math.sin(b * 1.2 + 4), 0, 0);
        blend(G, fly);
      }
      F.jaw = lerp(F.jaw, 0.5 + 0.12 * Math.sin(t * 9) * sstep(12.8, 13.1, t), hit);
      F.brow = lerp(F.brow, -0.5, hit); F.browUp = lerp(F.browUp, 1.2, hit); F.lid = lerp(F.lid, 0, hit); F.lidB = lerp(F.lidB, 0, hit);
      F.pop = hit * (1 + 0.25 * Math.exp(-(t - T.hit) * 6) * Math.sin((t - T.hit) * 40));
      F.iris = lerp(F.iris, 0.34, hit); F.pupil = lerp(F.pupil, 0.42, hit); F.look = [0, 0];
    }
    return { P, F, hipY, hipZ };
  }

  // ---------------------------------------------------------------------------------------------------------
  update(t, S) {
    this._t = t;
    if (S.splash > 0.2) this.root.visible = false;
    const { P, F, hipY, hipZ } = this.pose(t, S);
    for (const b of this.boneList) {
      const r = P[b.name];
      if (r) b.rotation.set(r[0], r[1], r[2]); else b.rotation.set(0, 0, 0);
      b.position.copy(this.restPos[b.name]);
    }
    this.B.hips.position.y += hipY; this.B.hips.position.z += hipZ;
    this.B.jaw.rotation.set(Math.max(0, F.jaw), 0, 0);
    { const k = 0.12 + 0.88 * sstep(0.03, 0.2, F.jaw); this.teethUp.scale.set(1, k, 1); this.teethLo.scale.set(1, k, 1); }

    // root: standing, or the flight after the tail hit (tumbling about the body centre)
    if ((S.flying || S.splash > 0) && S.fly > 0) {
      const f = apeFlight(Math.min(1, S.fly));
      this.root.position.set(...f.pos);
      this.pivot.quaternion.setFromAxisAngle(this._axis.set(...f.axis).normalize(), f.spin);
      this.root.scale.setScalar(f.scale ?? 1);
    } else {
      this.root.position.set(...LAYOUT.ape); this.pivot.quaternion.identity(); this.root.scale.setScalar(1);
    }

    // face
    const blank = S.eyes * (1 - sstep(T.hit, T.hit + 0.04, t));
    const gold = S.gold;
    for (let i = 0; i < 2; i++) {
      const U = this.eyeMats[i].userData.uniforms, e = this.eyes[i], s = e.userData.side;
      U.blank.value = blank;
      U.glowAmount.value = blank * (0.28 + 0.22 * S.power) + gold * 0.35;
      U.eyeGlow.value.setRGB(lerp(0.78, 1.0, gold), lerp(0.98, 0.9, gold), lerp(1.0, 0.55, gold));
      U.lid.value = clamp(F.lid); U.lidBottom.value = clamp(F.lidB);
      U.eyeLidTilt.value = -s * (0.35 * clamp(F.brow) - 0.2 * clamp(-F.brow));
      U.look.value.set(F.look[0], F.look[1]);
      U.irisSize.value = F.iris; U.pupilSize.value = F.pupil;
      U.catchlight.value = 1.25 * (1 - blank);
      const pop = F.pop;
      e.scale.set(EYE.rx * (1 + 0.32 * pop - 0.08 * F.squint), EYE.ry * (1 + 0.38 * pop - 0.12 * F.squint), EYE.rz * (1 + 0.5 * pop));
      e.position.copy(e.userData.base); e.position.z += 1.1 * pop; e.position.y += 0.25 * pop;
    }
    for (const m of this.brows) {
      const s = m.userData.side, b = m.userData.base, r0 = m.userData.rot;
      m.position.set(b.x - s * 0.25 * clamp(F.brow), b.y - 0.55 * clamp(F.brow) + 0.75 * F.browUp, b.z + 0.15 * clamp(F.brow));
      m.rotation.set(r0.x, r0.y, r0.z - s * 0.42 * F.brow);
    }

    // crystal, veins, gold
    const cOn = S.impact >= 0 && S.crystal > 0.001;
    this.crystal.visible = cOn;
    const pulse = 0.85 + 0.15 * Math.sin(t * 8.0) + 0.1 * Math.sin(t * 23.0);
    if (cOn) {
      const g = 1.55 * easeOutBack(clamp(S.impact / 0.28), 2.0) * (0.85 + 0.15 * S.veins + 0.12 * S.power);
      this.crystal.scale.setScalar(Math.max(0.001, g * S.crystal));
      this.crystalMat.uniforms.intensity.value = (3.2 + 1.6 * S.veins + 2.0 * S.power) * pulse + 8 * Math.exp(-Math.max(0, S.impact) * 8);
      this.haloMat.uniforms.opacity.value = (0.55 + 0.35 * S.veins) * pulse;
      this.cLight.intensity = 320 * S.crystal * pulse * (1 - 0.5 * gold);
    } else this.cLight.intensity = 0;
    this.FU.uVeins.value = S.veins;
    this.FU.uVTime.value = t;
    this.FU.uVeinGlow.value = 4.5 + 2.5 * S.power;
    this.FU.uGoldGlow.value = 0.06 * gold + 0.025 * S.power;
    const FUm = this.furMat.userData.uniforms;
    FUm.rimColor.value.copy(this.furBase.rim).lerp(GOLD, Math.max(gold, 0.45 * S.power));
    FUm.rimStrength.value = 1.1 + 0.9 * gold + 0.35 * S.power;
    FUm.fillRimColor.value.copy(this.furBase.fillRim).lerp(GOLD, gold);
    FUm.fillRimStrength.value = 0.4 + 1.1 * gold;
    // hair: the dark tuft shrinks as the golden spikes shoot up
    this.tuft.scale.setScalar(K * Math.max(0.001, 1 - clamp(gold * 2)));
    this.tuft.visible = gold < 0.5;
    this.spikes.visible = gold > 0.001;
    if (this.spikes.visible) {
      for (const sp of this.spikeList) {
        const k = clamp((t - (T.gold - 0.12) - sp.delay) / 0.32);
        const sc = Math.max(0.001, easeOutBack(k, 2.4) * clamp(gold * 1.6));
        sp.holder.scale.setScalar(sc);
        sp.holder.rotation.set(0.04 * Math.sin(t * 17 + sp.wob) * S.power, 0, 0.04 * Math.sin(t * 13 + sp.wob * 2) * S.power);
      }
      this.goldMat.emissiveIntensity = 1.3 + 0.6 * S.power + 2.5 * S.goldFlash;
    }
  }

  // ---------------------------------------------------------------------------------------------------------
  _sync() {
    const S = this.ctx.film?.S;
    if (S && S.t !== this._t) this.update(S.t, S);
    this.root.updateMatrixWorld(true);
  }
  joint(name, target = new THREE.Vector3()) {
    this._sync();
    const at = (bone, p) => target.set(p[0] - this.BP[bone][0], p[1] - this.BP[bone][1], p[2] - this.BP[bone][2]).applyMatrix4(this.B[bone].matrixWorld);
    switch (name) {
      case 'head': return at('head', HC);
      case 'eyeL': return this.eyes[0].getWorldPosition(target);
      case 'eyeR': return this.eyes[1].getWorldPosition(target);
      case 'mouth': { const a = at('head', F([0, 48.0, 11.2])).clone(); at('jaw', F([0, 47.7, 10.6])); return target.add(a).multiplyScalar(0.5); }
      case 'chest': return at('chest', [0, 37.5, 14.2]);
      case 'back': return at('chest', [0, 37.5, -10.8]);
      case 'shoulderL': return at('clavL', [-15.0, 49.0, 0.7]);
      case 'shoulderR': return at('clavR', [15.0, 49.0, 0.7]);
      case 'crystal': return this.crystal.localToWorld(target.set(0, 2.0, 0));
      case 'handL': return at('handL', [-24.6, 15.4, 4.6]);
      case 'handR': return at('handR', [24.6, 15.4, 4.6]);
      case 'footL': return at('footL', [-8.0, 0.0, 2.6]);
      case 'footR': return at('footR', [8.0, 0.0, 2.6]);
      case 'hairTop': { const g = this.ctx.film?.S?.gold ?? 0; return at('head', [0, lerp(64.0, 71.5, g), lerp(2.0, -3.5, g)]); }
      default: return at('chest', [0, 37.5, 0]);
    }
  }
  bounds() {
    this._sync();
    const g = this.ctx.film?.S?.gold ?? 0;
    const center = new THREE.Vector3(0, 33, 1).applyMatrix4(this.body.matrixWorld);
    return { center, radius: 33 * this.root.scale.x, height: (APE.height + APE.hairGold * g) * this.root.scale.x };
  }
}