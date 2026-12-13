// The seaside: a sand beach sloping into the sea, a stepped concrete seawall with a railed crest, the promenade
// (granite-banded paving, post-top lanterns, benches, black pines, vending machines), the coastal road with lane
// markings, tetrapod groins, and the fishing harbour to the west (quays, piers, moored boats, gantry cranes,
// container stacks, warehouses, nets, buoys, crates) closed by two breakwaters with lighthouses (red-and-white, white).
//
// Ground surfaces share one patched MeshStandardMaterial ("surface" kinds) that works in world space: Poly Haven CC0
// textures + procedural detail, wet patches and puddles (mirror-smooth, they pick up the sky env map and the sun), the
// lamps' warm light pools and their streaky reflections in the wet (computed analytically from the lamp rows).
// Everything is static except boat bobbing and the lighthouse / crane-light flashes, all pure functions of t.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { scatter } from './foliage.js';
import { makeBoat, makeCar } from '../props/vehicles.js';
import { meshSDF, roundCone, union, sphere } from '../lib/sdf.js';
import { LAYOUT, hash, hash2 } from '../story.js';

const SEA = LAYOUT.seaLevel;                       // -0.6
const BX0 = -200, BX1 = 2600;                      // beach + seawall + promenade (the harbour is west of BX0)
const RX0 = -1600, RX1 = 2600;                     // coastal road
const STEP_FOOT = -5.5, CREST0 = -1.5, CREST1 = 1.0, BENCH_Z = 1.6, CREST = 0.9, BENCH = 0.45;
const PROM1 = 27, ROAD0 = 30, ROAD1 = 39.5;
const PLAZAS = [[0, 30, 70], [62, 70, 45]];
const clearOf = (x, z, pad = 0) => PLAZAS.every(([cx, cz, r]) => Math.hypot(x - cx, z - cz) > r + pad);
// lamp rows (the shader mirrors these to draw light pools and wet reflections)
const LAMP_P = { z: 3.1, h: 4.55, s: 30, o: 15, x0: -185, x1: 2500 };            // promenade post-top lanterns
const LAMP_R = { z: 28.5, zh: 31.0, h: 8.1, s: 40, o: 0, x0: -1500, x1: 2500 };   // road lamps, heads over the road
const lampXs = (L, zHead) => { const xs = []; for (let k = Math.ceil((L.x0 - L.o) / L.s); L.o + k * L.s <= L.x1; k++) { const x = L.o + k * L.s; if (clearOf(x, zHead)) xs.push(x); } return xs; };

// ---------------------------------------------------------------- the surface shader
const GLSL_COMMON = /* glsl */`
uniform sampler2D shDiff;
uniform sampler2D shNor;
uniform sampler2D shRough;
uniform float shScale;
uniform float shWet;
uniform float shPudR;
uniform float shOn;
uniform vec3 shTint;
uniform vec4 shRows[2];
uniform vec2 shRowX[2];
varying vec3 vSW;
varying vec3 vSN;
float shH(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float shN(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(shH(i), shH(i + vec2(1., 0.)), f.x), mix(shH(i + vec2(0., 1.)), shH(i + vec2(1., 1.)), f.x), f.y); }
float shF(vec2 p) { float a = 0., w = .5; for (int i = 0; i < 4; i++) { a += w * shN(p); p = p * 2.03 + 17.1; w *= .5; } return a; }
float shClear(vec2 p) { return step(70., length(p - vec2(0., 30.))) * step(45., length(p - vec2(62., 70.))); }
vec3 shLamps(vec3 P, vec3 alb, float wetK, float damp, float rough) {
  vec3 lc = vec3(1.0, 0.6, 0.3);
  vec3 acc = vec3(0.);
  vec3 I = normalize(P - cameraPosition);
  vec3 R = vec3(I.x, -I.y, I.z);
  float fres = .05 + .95 * pow(1. - abs(I.y), 5.);
  for (int i = 0; i < 2; i++) {
    vec4 row = shRows[i]; vec2 rx = shRowX[i];
    float k = floor((P.x - row.w) / row.z + .5); float lx = row.w + k * row.z;
    float ok = step(rx.x, lx) * step(lx, rx.y) * shClear(vec2(lx, row.x));
    vec2 d = vec2(P.x - lx, (P.z - row.x) * 1.15);
    acc += alb * lc * ok * 2.4 * exp(-dot(d, d) / (row.y * row.y * 1.3));
    float rz = abs(R.z) < 1e-4 ? 1e-4 : R.z;
    float t = (row.x - P.z) / rz;
    if (t > 0.) {
      vec3 Q = P + R * t;
      float k2 = floor((Q.x - row.w) / row.z + .5); float lx2 = row.w + k2 * row.z;
      float ok2 = step(rx.x, lx2) * step(lx2, rx.y) * shClear(vec2(lx2, row.x));
      float dx = Q.x - lx2, dy = Q.y - row.y;
      float sx = .16 + rough * 1.2 + t * .003, sy = .22 + rough * 9. + t * .012;
      acc += lc * ok2 * exp(-dx * dx / (sx * sx) - dy * dy / (sy * sy)) * (wetK * 10. + damp * 1.6) * (.25 + fres);
    }
  }
  return acc;
}
`;

// kind-specific albedo / roughness / normal (all world space). Sets alb, rt, shWN, shWetK, shDamp.
const KIND_CODE = {
  // 0: beach sand
  0: /* glsl */`
    vec2 suv = vec2(vSW.x, -vSW.z) * shScale;
    vec3 alb = mix(texture(shDiff, suv).rgb, texture(shDiff, suv * .27 + .5).rgb, .45);
    float rt = texture(shRough, suv).g;
    vec3 tn = texture(shNor, suv).xyz * 2. - 1.;
    float big = shF(vSW.xz * .021);
    alb *= shTint * (.82 + .36 * big);
    float rip = sin(vSW.z * 3.6 + shN(vSW.xz * .25) * 7. + vSW.x * .12);
    tn.y += rip * .22 * smoothstep(-8., -20., vSW.z);
    float edge = -26.8 + 2.8 * shF(vec2(vSW.x * .014, 1.7)) + .7 * sin(vSW.x * .043);
    float wetS = 1. - smoothstep(edge - 2.2, edge + .5, vSW.z);
    float under = smoothstep(${(SEA - 0.02).toFixed(3)}, ${(SEA - 0.5).toFixed(3)}, vSW.y);
    alb = mix(alb, alb * vec3(.46, .43, .43), wetS);
    float lastWave = exp(-pow((vSW.z - edge - .35) / .18, 2.)) * smoothstep(.3, .6, shN(vSW.xz * vec2(.2, 1.)));
    alb = mix(alb, vec3(.62, .58, .52), lastWave * .45);
    float wz = -16.5 + 2.2 * shF(vec2(vSW.x * .011, 4.2));
    float wr = exp(-pow((vSW.z - wz) / .8, 2.)) * smoothstep(.42, .72, shN(vSW.xz * vec2(.55, 2.4)));
    alb = mix(alb, vec3(.07, .055, .04), wr * .85);
    float pebble = smoothstep(.78, .86, shN(vSW.xz * 3.1)) * smoothstep(-6., -14., vSW.z);
    alb = mix(alb, alb * .45, pebble * .6);
    alb = mix(alb, alb * vec3(.32, .46, .46), under);
    shWetK = wetS * (1. - under) * (.5 + .5 * smoothstep(.3, .7, shN(vSW.xz * .35)));
    shDamp = wetS;
    shWN = normalize(vec3(tn.x, tn.z, -tn.y));
  `,
  // 1: promenade paving
  1: /* glsl */`
    vec2 suv = vec2(vSW.x, -vSW.z) * shScale;
    vec3 alb = texture(shDiff, suv).rgb;
    float rt = texture(shRough, suv).g;
    vec3 tn = texture(shNor, suv).xyz * 2. - 1.;
    alb *= shTint * (.86 + .28 * shF(vSW.xz * .04));
    alb *= .9 + .2 * shH(floor(suv * 4.));
    float bx = abs(mod(vSW.x + 7.5, 15.) - 7.5);
    float band = (1. - step(.3, bx)) * step(2.5, vSW.z) * step(vSW.z, 25.9);
    float border = step(vSW.z, 2.4) + step(26.1, vSW.z) * step(vSW.z, 26.6);
    vec3 granite = vec3(.2, .18, .17) * (.75 + .5 * shH(floor(vec2(vSW.x * 2., vSW.z * 2.))));
    alb = mix(alb, granite, clamp(band + border, 0., 1.) * .9);
    float tac = 1. - step(.15, abs(vSW.z - 12.6));
    vec2 dots = fract(vSW.xz * 6.67) - .5;
    alb = mix(alb, vec3(.5, .36, .07), tac);
    tn.xy += tac * dots * 2. * (1. - step(.22, length(dots)));
    float grime = smoothstep(.55, .8, shF(vSW.xz * .3 + 9.));
    alb *= 1. - .25 * grime;
    float pn = shF(vSW.xz * .11 + 3.1) + .07 * shN(vSW.xz * 1.1);
    shWetK = smoothstep(.635, .66, pn) * shWet;
    shDamp = smoothstep(.5, .635, pn) * shWet * .8;
    shWN = normalize(vec3(tn.x, tn.z, -tn.y));
  `,
  // 2: road asphalt with markings
  2: /* glsl */`
    vec2 suv = vec2(vSW.x, -vSW.z) * shScale;
    vec3 alb = mix(texture(shDiff, suv).rgb, texture(shDiff, suv * .31 + .2).rgb, .4);
    float rt = texture(shRough, suv).g;
    vec3 tn = texture(shNor, suv).xyz * 2. - 1.;
    alb *= shTint * (.8 + .4 * shF(vSW.xz * .045));
    float lane = (1. - step(.075, abs(vSW.z - 30.6))) + (1. - step(.075, abs(vSW.z - 38.9)));
    float yel = (1. - step(.07, abs(vSW.z - 34.62))) + (1. - step(.07, abs(vSW.z - 34.88)));
    float cw = 0.;
    for (int i = 0; i < 5; i++) {
      float xc = i == 0 ? -150. : i == 1 ? 120. : i == 2 ? 430. : i == 3 ? -760. : 900.;
      cw += (1. - step(2.2, abs(vSW.x - xc))) * step(fract((vSW.z - 31.1) / .9), .5) * step(31.1, vSW.z) * step(vSW.z, 38.4);
    }
    yel *= 1. - step(.01, cw);
    float wear = .55 + .45 * smoothstep(.25, .6, shF(vSW.xz * vec2(.8, 2.5)));
    alb = mix(alb, vec3(.78, .78, .76), clamp(lane + cw, 0., 1.) * wear);
    alb = mix(alb, vec3(.8, .52, .07), clamp(yel, 0., 1.) * wear);
    float paint = clamp(lane + cw + yel, 0., 1.);
    rt = mix(rt, .35, paint * wear);
    float patchK = smoothstep(.62, .66, shF(vSW.xz * .05 + 1.3));
    alb = mix(alb, alb * .7, patchK);
    float gutter = smoothstep(1.3, 0., min(abs(vSW.z - 30.), abs(vSW.z - 39.5)));
    float pn = shF(vSW.xz * .09 + 5.3) + .08 * shN(vSW.xz * 1.3) + .12 * gutter;
    shWetK = smoothstep(.62, .65, pn) * shWet;
    shDamp = max(smoothstep(.45, .62, pn), .25) * shWet;
    shWN = normalize(vec3(tn.x, tn.z, -tn.y));
  `,
  // 3: weathered concrete (triplanar): seawall, quays, piers, breakwaters, tetrapods
  3: /* glsl */`
    vec3 wn = normalize(vSN);
    vec3 bw = pow(abs(wn), vec3(4.)); bw /= (bw.x + bw.y + bw.z);
    vec2 uX = vSW.zy * shScale, uY = vSW.xz * shScale, uZ = vSW.xy * shScale;
    vec3 alb = texture(shDiff, uX).rgb * bw.x + texture(shDiff, uY).rgb * bw.y + texture(shDiff, uZ).rgb * bw.z;
    float rt = texture(shRough, uX).g * bw.x + texture(shRough, uY).g * bw.y + texture(shRough, uZ).g * bw.z;
    vec3 tX = texture(shNor, uX).xyz * 2. - 1., tY = texture(shNor, uY).xyz * 2. - 1., tZ = texture(shNor, uZ).xyz * 2. - 1.;
    tX = vec3(tX.xy + wn.zy, wn.x); tY = vec3(tY.xy + wn.xz, wn.y); tZ = vec3(tZ.xy + wn.xy, wn.z);
    shWN = normalize(tX.zyx * bw.x + tY.xzy * bw.y + tZ.xyz * bw.z);
    float h = vSW.y;
    alb *= shTint * (.78 + .4 * shF(vSW.xz * .045 + h * .2));
    float low = 1. - smoothstep(-.35, .55, h);
    alb = mix(alb, alb * vec3(.36, .37, .33), low * .85);
    float algae = 1. - smoothstep(-1.6, -.45, h);
    alb = mix(alb, vec3(.045, .06, .035), algae * .75);
    float streak = smoothstep(.5, .92, shN(vec2((vSW.x + vSW.z) * 1.9, h * .12))) * (1. - abs(wn.y));
    alb *= 1. - .38 * streak;
    float flatK = smoothstep(.9, .99, wn.y);
    vec2 g6 = abs(fract(vSW.xz / 6. + .5) - .5) * 6.;
    float joint = (1. - smoothstep(.015, .05, min(g6.x, g6.y))) * flatK;
    alb *= 1. - .45 * joint;
    float pn = shF(vSW.xz * .075 + 7.7) + .06 * shN(vSW.xz * 1.2);
    shWetK = smoothstep(.63, .655, pn) * flatK * shWet;
    shDamp = max(smoothstep(.5, .63, pn) * flatK * shWet * .8, low * .85);
  `,
  // 4: corrugated sheet metal (warehouses, sheds) — paint colour from vertex colours, no texture
  4: /* glsl */`
    vec3 wn = normalize(vSN);
    float alongX = abs(wn.z) > abs(wn.x) ? 1. : 0.;
    float u = mix(vSW.z, vSW.x, alongX);
    if (wn.y > .6) u = vSW.x;
    float ph = u * 6.2832 / .25;
    float rib = sin(ph);
    vec3 tang = abs(wn.y) > .6 ? vec3(1., 0., 0.) : mix(vec3(0., 0., 1.), vec3(1., 0., 0.), alongX);
    shWN = normalize(wn + tang * rib * .35);
    vec3 alb = shTint * (.88 + .12 * rib) * (.82 + .3 * shF(vSW.xz * .08 + vSW.y * .3));
    float rust = smoothstep(.6, .85, shN(vec2(u * .7, vSW.y * .25))) * (1. - abs(wn.y));
    alb = mix(alb, alb * vec3(.55, .38, .28), rust * .5);
    float dirt = 1. - smoothstep(0., 2.5, vSW.y);
    alb *= 1. - .35 * dirt;
    float rt = .55 + .3 * shN(vSW.xz * .5);
    shWetK = 0.; shDamp = 0.;
  `,
};

function surfaceMaterial(kind, o = {}) {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: o.roughness ?? 0.9, metalness: o.metalness ?? 0, vertexColors: !!o.vertexColors });
  const U = {
    shDiff: { value: null }, shNor: { value: null }, shRough: { value: null },
    shScale: { value: o.scale ?? 0.25 }, shWet: { value: o.wet ?? 1 }, shPudR: { value: o.pudR ?? 0.04 }, shOn: { value: o.lamps ? 1 : 0 },
    shTint: { value: o.tint?.isColor ? o.tint : new THREE.Color(o.tint ?? 0xffffff) },
    shRows: { value: [new THREE.Vector4(LAMP_P.z, LAMP_P.h, LAMP_P.s, LAMP_P.o), new THREE.Vector4(LAMP_R.zh, LAMP_R.h, LAMP_R.s, LAMP_R.o)] },
    shRowX: { value: [new THREE.Vector2(LAMP_P.x0, LAMP_P.x1), new THREE.Vector2(LAMP_R.x0, LAMP_R.x1)] },
  };
  m.userData.U = U;
  m.defines = { SH_KIND: kind };
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = 'varying vec3 vSW;\nvarying vec3 vSN;\n' + sh.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
      {
        vec4 shw = vec4(transformed, 1.0);
        vec3 shn = objectNormal;
        #ifdef USE_INSTANCING
          shw = instanceMatrix * shw;
          shn = mat3(instanceMatrix) * shn;
        #endif
        shw = modelMatrix * shw;
        vSW = shw.xyz;
        vSN = normalize(mat3(modelMatrix) * shn);
      }
`);
    sh.fragmentShader = GLSL_COMMON + sh.fragmentShader
      .replace('#include <map_fragment>', `
        float shWetK = 0.; float shDamp = 0.; vec3 shWN = vec3(0., 1., 0.);
        ${KIND_CODE[kind]}
        float shRoughT = rt;
        alb *= mix(1., .62, shDamp);
        alb *= mix(1., .3, shWetK);
        diffuseColor.rgb *= alb;
        vec3 shAlbF = diffuseColor.rgb;
`)
      .replace('#include <roughnessmap_fragment>', `
        float roughnessFactor = roughness * mix(.65, 1.2, shRoughT);
        roughnessFactor = mix(roughnessFactor, roughnessFactor * .5, shDamp);
        roughnessFactor = mix(roughnessFactor, shPudR, shWetK);
`)
      .replace('#include <normal_fragment_maps>', `
        {
          vec3 shUp = ${kind === 3 || kind === 4 ? 'normalize(vSN)' : 'vec3(0., 1., 0.)'};
          vec3 shNF = normalize(mix(shWN, shUp, clamp(shWetK * 1.3, 0., 1.)));
          normal = normalize((viewMatrix * vec4(shNF, 0.)).xyz);
        }
`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        if (shOn > .5) totalEmissiveRadiance += shLamps(vSW, shAlbF, shWetK, shDamp, roughnessFactor);
`);
  };
  m.customProgramCacheKey = () => 'shore-surface-' + kind;
  return m;
}

// ---------------------------------------------------------------- geometry helpers
const _q = new THREE.Quaternion(), _e = new THREE.Euler(), _m = new THREE.Matrix4(), _s = new THREE.Vector3(), _p = new THREE.Vector3();
function colorize(g, c) {
  g = g.index ? g.toNonIndexed() : g;
  const col = new THREE.Color(c), n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = col.r; a[i * 3 + 1] = col.g; a[i * 3 + 2] = col.b; }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
  return g;
}
function place(g, x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
  _m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)), _s.set(sx, sy, sz)); g.applyMatrix4(_m); return g;
}
const rbox = (w, h, d, r = 0.06, seg = 2) => new RoundedBoxGeometry(w, h, d, seg, Math.min(r, w / 2.01, h / 2.01, d / 2.01));
function cbox(w, h, d, x, y, z, c, r = 0.05, ry = 0) { return colorize(place(r > 0 ? rbox(w, h, d, r) : new THREE.BoxGeometry(w, h, d), x, y, z, 0, ry, 0), c); }
function beam(a, b, t, c) {        // a square beam between two points
  const d = new THREE.Vector3().subVectors(b, a), L = d.length();
  const g = new THREE.BoxGeometry(t, L, t);
  _q.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  _m.compose(_p.addVectors(a, b).multiplyScalar(0.5), _q, _s.set(1, 1, 1)); g.applyMatrix4(_m);
  return colorize(g, c);
}
function cyl(r0, r1, h, x, y, z, c, seg = 12) { return colorize(place(new THREE.CylinderGeometry(r0, r1, h, seg), x, y + h / 2, z), c); }
const merge = (list) => mergeGeometries(list.map((g) => (g.index ? g.toNonIndexed() : g)), false);
function mesh(g, mat, cast = true, recv = true) { const m = new THREE.Mesh(g, mat); m.castShadow = cast; m.receiveShadow = recv; return m; }
function inst(g, mat, mats, cast = true) {
  const m = new THREE.InstancedMesh(g, mat, Math.max(1, mats.length));
  m.count = mats.length;
  mats.forEach((M, i) => m.setMatrixAt(i, M)); m.instanceMatrix.needsUpdate = true;
  m.castShadow = cast; m.receiveShadow = true; m.computeBoundingSphere(); return m;
}
const M4 = (x, y, z, ry = 0, s = 1, rx = 0, rz = 0) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(s, s, s));

// an extrusion of a (z, y) profile along x, one flat facet per profile edge
function extrudeX(profile, x0, x1) {
  const pos = [], nor = [];
  for (let i = 0; i < profile.length - 1; i++) {
    const [za, ya] = profile[i], [zb, yb] = profile[i + 1];
    const dz = zb - za, dy = yb - ya, l = Math.hypot(dz, dy); if (l < 1e-6) continue;
    const ny = dz / l, nz = -dy / l;
    const A = [x0, ya, za], B = [x1, ya, za], C = [x1, yb, zb], D = [x0, yb, zb];
    for (const v of [A, C, B, A, D, C]) { pos.push(...v); nor.push(0, ny, nz); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2));
  return g;
}
function beachY(x, z) {
  let y = z >= -30 ? SEA + ((z + 30) / (30 + STEP_FOOT)) * 0.32 : SEA - (-30 - z) * 0.075;
  y += 0.1 * Math.sin(x * 0.031 + z * 0.05) * Math.sin(x * 0.013 + 1.3) * (z > -30 ? 1 : 0.4);
  return Math.min(y, -0.22);
}
function canvasTex(w, h, draw, srgb = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}

export default class Shore {
  constructor(ctx) {
    this.ctx = ctx; this._vehicles = { makeCar };
    this.root = new THREE.Group(); this.root.name = 'shore';
    ctx.scene.add(this.root);
    const R = this.root;
    // materials
    this.mSand = surfaceMaterial(0, { scale: 0.22, tint: new THREE.Color(1.55, 1.3, 1.02), roughness: 1.0, pudR: 0.1 });
    this.mPave = surfaceMaterial(1, { scale: 0.32, tint: new THREE.Color(1.35, 1.25, 1.15), roughness: 0.95, lamps: true });
    this.mRoad = surfaceMaterial(2, { scale: 0.12, tint: 0x9a9898, roughness: 0.95, lamps: true });
    this.mConc = surfaceMaterial(3, { scale: 0.22, tint: new THREE.Color(1.25, 1.2, 1.12), roughness: 0.95 });
    this.mApron = surfaceMaterial(3, { scale: 0.16, tint: new THREE.Color(1.05, 1.0, 0.95), roughness: 0.95 });
    this.mShed = surfaceMaterial(4, { vertexColors: true, roughness: 0.6, metalness: 0.25 });
    this.mPaint = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.15 });
    this.mMetal = new THREE.MeshStandardMaterial({ color: 0x3c4744, roughness: 0.45, metalness: 0.6 });
    this.mRail = new THREE.MeshStandardMaterial({ color: 0xe9ecea, roughness: 0.35, metalness: 0.3 });
    this.mWood = new THREE.MeshStandardMaterial({ color: 0x8a5a36, roughness: 0.7 });
    this.mGrass = new THREE.MeshStandardMaterial({ color: 0x4a5a2e, roughness: 1.0 });
    this.mHedge = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 });
    this.mLampGlass = new THREE.MeshStandardMaterial({ color: 0x000000, emissive: new THREE.Color(1.0, 0.66, 0.36), emissiveIntensity: 14, roughness: 0.3 });
    this.mSodium = new THREE.MeshStandardMaterial({ color: 0x000000, emissive: new THREE.Color(1.0, 0.6, 0.28), emissiveIntensity: 16, roughness: 0.3 });
    this.mWindow = new THREE.MeshStandardMaterial({ color: 0x000000, emissive: new THREE.Color(1.0, 0.72, 0.42), emissiveIntensity: 3.5, roughness: 0.5 });
    this.mRed = new THREE.MeshStandardMaterial({ color: 0x220000, emissive: new THREE.Color(1, 0.08, 0.04), emissiveIntensity: 0, roughness: 0.4 });
    this.mBeacon = new THREE.MeshStandardMaterial({ color: 0x111111, emissive: new THREE.Color(1.0, 0.85, 0.6), emissiveIntensity: 6, roughness: 0.2 });
    this.mContainer = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6, metalness: 0.2 });
    this.mVend = new THREE.MeshStandardMaterial({ color: 0x000000, emissiveIntensity: 2.2, roughness: 0.3 });
    this.mGlow = new THREE.PointsMaterial({ size: 3.2, sizeAttenuation: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: new THREE.Color(1.0, 0.62, 0.32), opacity: 0.55, fog: true });

    this.buildGround(R);
    this.buildSeawall(R);
    this.buildPromenade(R);
    this.buildTetrapods(R);
    this.buildHarbour(R);
    this.buildLighthouses(R);
  }

  async init() {
    const ids = { mSand: 'coast_sand_01', mPave: 'square_concrete_pavers', mRoad: 'asphalt_02', mConc: 'rough_concrete', mApron: 'rough_concrete' };
    await Promise.all(Object.entries(ids).map(async ([k, id]) => {
      try {
        const t = await this.ctx.tex(id);
        const U = this[k].userData.U; U.shDiff.value = t.diff; U.shNor.value = t.nor; U.shRough.value = t.rough;
      } catch (e) { console.log(`[shore] texture ${id} failed: ${e?.message ?? e}`); }
    }));
    // a neutral fallback so the shader never samples a null texture
    const white = new THREE.DataTexture(new Uint8Array([200, 200, 200, 255]), 1, 1); white.needsUpdate = true;
    const flatN = new THREE.DataTexture(new Uint8Array([128, 128, 255, 255]), 1, 1); flatN.needsUpdate = true;
    for (const k of ['mSand', 'mPave', 'mRoad', 'mConc', 'mApron', 'mShed']) {
      const U = this[k].userData.U; U.shDiff.value ??= white; U.shNor.value ??= flatN; U.shRough.value ??= white;
    }
  }

  // ------------------------------------------------------------ beach, promenade paving, road, aprons
  buildGround(R) {
    const bw = BX1 - BX0 + 10, bz0 = -110, bz1 = STEP_FOOT + 0.4;
    const bg = new THREE.PlaneGeometry(bw, bz1 - bz0, Math.round(bw / 8), 44);
    bg.rotateX(-Math.PI / 2);
    const p = bg.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i) + (BX0 - 5 + bw / 2), z = p.getZ(i) + (bz0 + bz1) / 2;
      p.setXYZ(i, x, beachY(x, z), z);
    }
    bg.computeVertexNormals();
    R.add(mesh(bg, this.mSand, false, true));
    // promenade paving (y = 0) from the seawall's bench step to the green strip
    const pg = new THREE.PlaneGeometry(BX1 - BX0, ROAD0 - BENCH_Z, 1, 1); pg.rotateX(-Math.PI / 2);
    pg.translate((BX0 + BX1) / 2, 0, (BENCH_Z + ROAD0) / 2);
    R.add(mesh(pg, this.mPave, false, true));
    // the coastal road
    const rg = new THREE.PlaneGeometry(RX1 - RX0, ROAD1 - ROAD0, 1, 1); rg.rotateX(-Math.PI / 2);
    rg.translate((RX0 + RX1) / 2, 0.005, (ROAD0 + ROAD1) / 2);
    R.add(mesh(rg, this.mRoad, false, true));
    // green strip between promenade and road (raised planter with granite curbs)
    const curbs = [], grass = [];
    const GAP = [-72, 72];                       // the plaza: paving runs straight from the seawall to the road
    for (const [x0, x1] of [[BX0, GAP[0]], [GAP[1], BX1]]) {
      curbs.push(cbox(x1 - x0, 0.22, 0.3, (x0 + x1) / 2, 0.11, PROM1 + 0.15, 0x9b968f, 0.04));
      curbs.push(cbox(x1 - x0, 0.22, 0.3, (x0 + x1) / 2, 0.11, ROAD0 - 0.15, 0x9b968f, 0.04));
      const gs = new THREE.PlaneGeometry(x1 - x0, ROAD0 - PROM1 - 0.6, 1, 1); gs.rotateX(-Math.PI / 2); gs.translate((x0 + x1) / 2, 0.16, (PROM1 + ROAD0) / 2); grass.push(gs);
      for (const zc of [PROM1 + 0.15, ROAD0 - 0.15]) for (const x of [x0, x1]) if (x > BX0 && x < BX1) curbs.push(cbox(0.3, 0.22, ROAD0 - PROM1, x, 0.11, (PROM1 + ROAD0) / 2, 0x9b968f, 0.04));
    }
    curbs.push(cbox(RX1 - RX0, 0.15, 0.3, (RX0 + RX1) / 2, 0.075, ROAD1 + 0.15, 0x9b968f, 0.04));
    curbs.push(cbox(BX0 - RX0, 0.15, 0.3, (RX0 + BX0) / 2, 0.075, ROAD0 - 0.15, 0x9b968f, 0.04));
    R.add(mesh(merge(curbs), this.mPaint, false, true));
    R.add(mesh(merge(grass), this.mGrass, false, true));
    // the harbour apron (west of the beach) and the land beyond both ends of the city
    const ap = rbox(BX0 - RX0 + 2, 5, ROAD0 + 30, 0.25, 2); ap.translate((RX0 + BX0) / 2 + 1, -2.5, (ROAD0 - 30) / 2);
    R.add(mesh(ap, this.mApron, false, true));
    const hl = new THREE.MeshStandardMaterial({ color: 0x4a5040, roughness: 1 });
    for (const [x0, x1] of [[RX0, -700], [700, RX1]]) {
      const g = new THREE.PlaneGeometry(x1 - x0, 1500, 1, 1); g.rotateX(-Math.PI / 2); g.translate((x0 + x1) / 2, -0.06, 40 + 750);
      R.add(mesh(g, hl, false, true));
    }
  }

  // ------------------------------------------------------------ stepped seawall + railing
  buildSeawall(R) {
    const n = 4, rise = (CREST - (-0.3)) / n, tread = (CREST0 - STEP_FOOT) / (n - 1), c = 0.05;
    const prof = [[STEP_FOOT - 0.6, -1.4], [STEP_FOOT, -1.4]];
    let z = STEP_FOOT, y = -0.3;
    for (let i = 0; i < n; i++) {
      prof.push([z, y]); prof.push([z, y + rise - c]); prof.push([z + c, y + rise]);
      y += rise; if (i < n - 1) { z += tread; prof.push([z, y]); }
    }
    prof.push([CREST1 - c, CREST]); prof.push([CREST1, CREST - c]); prof.push([CREST1, BENCH]);
    prof.push([BENCH_Z - c, BENCH]); prof.push([BENCH_Z, BENCH - c]); prof.push([BENCH_Z, -0.05]);
    const g = extrudeX(prof, BX0, BX1);
    R.add(mesh(g, this.mConc, true, true));
    // railing on the crest, with openings every 40 m
    const posts = [], rails = [];
    const rz = CREST0 + 0.3, top = CREST + 1.05;
    for (let x0 = BX0 + 2; x0 < BX1 - 40; x0 += 40) {
      const a = x0 + 2.2, b = x0 + 40 - 2.2;
      for (let x = a; x <= b + 0.01; x += 2.0) posts.push(M4(x, CREST, rz));
      rails.push(colorize(place(new THREE.CylinderGeometry(0.045, 0.045, b - a, 8), (a + b) / 2, top, rz, 0, 0, Math.PI / 2), 0xffffff));
      rails.push(colorize(place(new THREE.CylinderGeometry(0.03, 0.03, b - a, 6), (a + b) / 2, CREST + 0.55, rz, 0, 0, Math.PI / 2), 0xffffff));
      for (const x of [a, b]) rails.push(colorize(place(new THREE.CylinderGeometry(0.07, 0.07, 1.12, 10), x, CREST + 0.56, rz), 0xffffff), colorize(place(new THREE.SphereGeometry(0.085, 10, 6), x, top + 0.08, rz), 0xffffff));
    }
    const pg = colorize(place(new THREE.CylinderGeometry(0.035, 0.035, 1.05, 6), 0, 0.525, 0), 0xffffff);
    R.add(inst(pg, this.mRail, posts, false));
    R.add(mesh(merge(rails), this.mRail, false, false));
  }

  // ------------------------------------------------------------ promenade furniture, lamps, trees
  buildPromenade(R) {
    const lp = lampXs(LAMP_P, LAMP_P.z);
    const poleG = merge([
      cyl(0.2, 0.24, 0.45, 0, 0, 0, 0xffffff, 12), cyl(0.075, 0.095, 3.7, 0, 0.45, 0, 0xffffff, 10),
      cyl(0.12, 0.12, 0.12, 0, 4.1, 0, 0xffffff, 10), cyl(0.02, 0.32, 0.22, 0, 4.85, 0, 0xffffff, 12), cyl(0.05, 0.05, 0.12, 0, 5.07, 0, 0xffffff, 8),
      cyl(0.17, 0.17, 0.05, 0, 4.2, 0, 0xffffff, 12),
    ]);
    const glassG = place(new THREE.CylinderGeometry(0.2, 0.15, 0.62, 12), 0, 4.55, 0);
    R.add(inst(poleG, this.mMetal, lp.map((x) => M4(x, 0, LAMP_P.z))));
    R.add(inst(glassG, this.mLampGlass, lp.map((x) => M4(x, 0, LAMP_P.z)), false));
    const lr = lampXs(LAMP_R, LAMP_R.zh);
    const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 7.0, 0), new THREE.Vector3(0, 7.9, 0.5), new THREE.Vector3(0, 8.25, 1.6), new THREE.Vector3(0, 8.3, 2.6)]);
    const rpole = merge([cyl(0.13, 0.16, 7.0, 0, 0, 0, 0xffffff, 10), colorize(new THREE.TubeGeometry(curve, 12, 0.07, 8), 0xffffff),
      colorize(place(rbox(0.42, 0.16, 0.9, 0.06), 0, 8.28, 2.75), 0xffffff)]);
    const rlens = place(new THREE.BoxGeometry(0.3, 0.04, 0.7), 0, 8.19, 2.78);
    R.add(inst(rpole, this.mMetal, lr.map((x) => M4(x, 0, LAMP_R.z))));
    R.add(inst(rlens, this.mSodium, lr.map((x) => M4(x, 0, LAMP_R.z)), false));
    const gp = [];
    for (const x of lp) gp.push(x, 4.6, LAMP_P.z);
    for (const x of lr) gp.push(x, 8.05, LAMP_R.zh - 0.2);
    const gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.Float32BufferAttribute(gp, 3));
    this.mGlow.map = canvasTex(64, 64, (c, w, h) => { const gr = c.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,255,255,0.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = gr; c.fillRect(0, 0, w, h); });
    const glow = new THREE.Points(gg, this.mGlow); glow.frustumCulled = false; R.add(glow);

    const benchM = [];
    for (let x = LAMP_P.o + LAMP_P.s / 2 - 210; x < 2400; x += LAMP_P.s) {
      if (!clearOf(x, 6, 4) || x < BX0 + 5) continue;
      benchM.push(M4(x, 0, 5.2, Math.PI));
      if (x < 900 && hash(x) > 0.4) benchM.push(M4(x + 3.2, 0, 5.2, Math.PI));
    }
    const legG = merge([cbox(0.12, 0.42, 0.5, -0.8, 0.21, 0, 0xffffff, 0.03), cbox(0.12, 0.42, 0.5, 0.8, 0.21, 0, 0xffffff, 0.03), cbox(0.1, 0.5, 0.06, -0.8, 0.65, 0.24, 0xffffff, 0.02), cbox(0.1, 0.5, 0.06, 0.8, 0.65, 0.24, 0xffffff, 0.02)]);
    const slats = [];
    for (let i = 0; i < 4; i++) slats.push(cbox(1.9, 0.045, 0.1, 0, 0.44, -0.18 + i * 0.12, 0xffffff, 0.015));
    for (let i = 0; i < 3; i++) slats.push(cbox(1.9, 0.09, 0.035, 0, 0.62 + i * 0.13, 0.27, 0xffffff, 0.012));
    R.add(inst(legG, this.mMetal, benchM));
    R.add(inst(merge(slats), this.mWood, benchM));

    const hed = [];
    for (let x = BX0 + 3; x < BX1 - 10; x += 14) {
      if (!clearOf(x + 5, PROM1 + 1.5, -15)) continue;
      const L = 9 + 3 * hash(x * 0.3);
      const g = new RoundedBoxGeometry(L, 0.8, 1.3, 3, 0.35);
      const pa = g.attributes.position;
      for (let i = 0; i < pa.count; i++) { const vx = pa.getX(i), vy = pa.getY(i), vz = pa.getZ(i); const k = 1 + 0.07 * Math.sin(vx * 3.1 + vz * 5.3 + x) * Math.sin(vy * 4 + vx * 1.7); pa.setXYZ(i, vx, vy * k, vz * k); }
      g.computeVertexNormals();
      hed.push(colorize(place(g, x + L / 2, 0.16 + 0.4, PROM1 + 1.5), new THREE.Color().setHSL(0.27 + 0.03 * hash(x), 0.35, 0.17 + 0.04 * hash(x + 1))));
    }
    R.add(mesh(merge(hed), this.mHedge, true, true));

    const pines = [];
    for (let x = BX0 + 10; x < 2300; x += 20) {
      const z = PROM1 + 1.5, xx = x + (hash(x) - 0.5) * 6;
      if (!clearOf(xx, z, 6) || Math.abs(((xx - LAMP_R.o) % LAMP_R.s + LAMP_R.s) % LAMP_R.s - 0) < 4) continue;
      if (x > 900 && hash(x + 5) < 0.4) continue;
      pines.push({ kind: 'pine', x: xx, y: 0.16, z, height: 9 + 6 * hash(x + 0.7), seed: Math.floor(x * 7), rotY: hash(x + 2) * 6.28 });
    }
    for (let i = 0; i < 26; i++) {
      const x = -170 + i * 47 + hash(i * 3.1) * 20, z = 16 + hash(i * 1.7) * 7;
      if (!clearOf(x, z, 8)) continue;
      pines.push({ kind: 'pine', x, y: 0, z, height: 8 + 7 * hash(i + 0.3), seed: 900 + i, rotY: hash(i + 9) * 6.28 });
      if (hash(i * 5.3) > 0.5) pines.push({ kind: 'pine', x: x + 5 + hash(i) * 3, y: 0, z: z + 3 * (hash(i + 4) - 0.5), height: 6 + 5 * hash(i + 0.9), seed: 950 + i, rotY: hash(i + 1) * 6.28 });
    }
    this.pineCount = pines.length;
    try { R.add(scatter(pines)); } catch (e) { console.log('[shore] pines failed: ' + e.message); }
    const pits = pines.filter((p) => p.z < PROM1).map((p) => M4(p.x, 0.012, p.z));
    R.add(inst(colorize(new THREE.BoxGeometry(1.6, 0.02, 1.6), 0x2a2724), this.mMetal, pits, false));

    const vtex = canvasTex(256, 512, (c, w, h) => {
      c.fillStyle = '#f4f6f8'; c.fillRect(0, 0, w, h);
      c.fillStyle = '#d23a2e'; c.fillRect(0, 0, w, 40);
      const cols = ['#e04b3a', '#2f7fd8', '#f2c230', '#3aa35a', '#ffffff', '#8b4a2a', '#e86fa8', '#222'];
      for (let r = 0; r < 4; r++) {
        c.fillStyle = '#c9d6e3'; c.fillRect(10, 60 + r * 62, w - 20, 54);
        for (let k = 0; k < 7; k++) { c.fillStyle = cols[(r * 3 + k * 5) % cols.length]; c.fillRect(18 + k * 33, 66 + r * 62, 22, 40); c.fillStyle = '#ffffff'; c.fillRect(20 + k * 33, 108 + r * 62, 18, 4); }
      }
      c.fillStyle = '#20252b'; c.fillRect(20, 330, w - 40, 60); c.fillStyle = '#111'; c.fillRect(30, 420, w - 60, 60);
    });
    this.mVend.emissiveMap = vtex; this.mVend.emissive = new THREE.Color(1, 1, 1); this.mVend.map = vtex; this.mVend.color.set(0x222222);
    const vend = [], vbody = [];
    for (const x of [-120, 105, 236, 512, 820, 1180]) {
      for (let k = 0; k < 2; k++) {
        const vx = x + k * 1.05, col = k === 0 ? 0xd8dee6 : 0xc8352a;
        vbody.push(cbox(1.0, 1.85, 0.78, vx, 0.925, PROM1 - 0.75, col, 0.05));
        vend.push(M4(vx, 1.0, PROM1 - 0.355));
      }
    }
    R.add(mesh(merge(vbody), this.mPaint));
    R.add(inst(new THREE.PlaneGeometry(0.86, 1.6), this.mVend, vend, false));
  }

  // ------------------------------------------------------------ tetrapods
  buildTetrapods(R) {
    const L = 1.75, dirs = [[1, 1, 1], [1, -1, -1], [-1, 1, -1], [-1, -1, 1]].map((d) => new THREE.Vector3(...d).normalize());
    const f = union(0.35, ...dirs.map((d) => roundCone(0, 0, 0, d.x * L, d.y * L, d.z * L, 0.72, 0.42)));
    const g = meshSDF(f, { min: [-2.3, -2.3, -2.3], max: [2.3, 2.3, 2.3], res: 26 });
    const mats = [];
    let seed = 1;
    const pile = (ax, az, bx, bz, width, layers, baseY) => {
      const len = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / len, uz = (bz - az) / len, nx = -uz, nz = ux;
      for (let l = 0; l < layers; l++) {
        const rows = Math.max(1, Math.round(width / 2.6) - l);
        for (let s = 0; s < len; s += 2.5) {
          for (let r = 0; r < rows; r++) {
            seed++;
            const off = (r - (rows - 1) / 2) * 2.5 + (hash(seed) - 0.5) * 0.9, ss = s + (l % 2) * 1.25 + (hash(seed + 0.5) - 0.5) * 0.8;
            const x = ax + ux * ss + nx * off, z = az + uz * ss + nz * off;
            const yb = typeof baseY === 'function' ? baseY(x, z) : baseY;
            const sc = 0.9 + 0.25 * hash(seed + 0.2);
            mats.push(M4(x, yb + 1.0 + l * 1.55 * sc, z, hash(seed + 1) * 6.28, sc, hash(seed + 2) * 6.28, hash(seed + 3) * 6.28));
          }
        }
      }
    };
    for (const gx of [150, 460, 900, 1450]) pile(gx, STEP_FOOT - 1, gx + 6, -78, 7.5, 3, (x, z) => beachY(x, z) - 0.6);
    pile(1000, STEP_FOOT - 3, 2550, STEP_FOOT - 3, 5, 2, (x, z) => beachY(x, z) - 0.5);
    pile(-187, -40, -161, -226, 9, 3, -1.9);
    pile(-708, -40, -711, -180, 8, 3, -1.9);
    pile(-711, -192, -440, -266, 8, 3, -1.9);
    this.tetraCount = mats.length;
    R.add(inst(g, this.mConc, mats, true));
  }

  // ------------------------------------------------------------ the fishing harbour
  buildHarbour(R) {
    const conc = [], paint = [], shed = [], win = [];
    const PIERS = [[-525, 14, -150], [-420, 14, -125], [-315, 16, -160]];
    for (const [cx, w, zEnd] of PIERS) {
      const g = rbox(w, 5, -30 - zEnd + 1, 0.2, 2); g.translate(cx, -2.5, (zEnd - 30) / 2 - 0.5);
      conc.push(g);
    }
    const bwLine = (ax, az, bx, bz, w, side) => {
      const len = Math.hypot(bx - ax, bz - az), ang = Math.atan2(bx - ax, bz - az);
      const g = rbox(w, 6.5, len, 0.3, 2); place(g, (ax + bx) / 2, -3.2 + 1.3, (az + bz) / 2, 0, ang, 0); conc.push(g);
      const p = rbox(2.2, 2.4, len, 0.2, 2); p.translate(side * (w / 2 - 1.1), 1.3 + 1.2, 0); place(p, (ax + bx) / 2, 0, (az + bz) / 2, 0, ang, 0); conc.push(p);
    };
    bwLine(-198, -28, -172, -232, 10, 1);
    bwLine(-700, -28, -700, -186, 10, -1);
    bwLine(-700, -186, -436, -258, 10, -1);
    R.add(mesh(merge(conc), this.mConc, true, true));

    const bol = [], fen = [];
    for (let x = RX0 + 20; x < BX0 - 6; x += 11) {
      if (PIERS.some(([cx, w]) => Math.abs(x - cx) < w / 2 + 2)) continue;
      bol.push(M4(x, 0, -29.2)); if (x > -1200) fen.push(M4(x + 5, -0.9, -30.25));
    }
    for (const [cx, w, zEnd] of PIERS) for (let z = -36; z > zEnd + 2; z -= 10) for (const s of [-1, 1]) { bol.push(M4(cx + s * (w / 2 - 0.7), 0, z)); fen.push(M4(cx + s * (w / 2 + 0.25), -0.9, z - 5, Math.PI / 2)); }
    const bolG = merge([cyl(0.24, 0.3, 0.55, 0, 0, 0, 0xffffff, 12), colorize(place(new THREE.SphereGeometry(0.32, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), 0, 0.55, 0, 0, 0, 0, 1, 0.5, 1), 0xffffff)]);
    R.add(inst(bolG, new THREE.MeshStandardMaterial({ color: 0x5b5752, roughness: 0.6, metalness: 0.4 }), bol));
    R.add(inst(rbox(1.8, 1.2, 0.5, 0.15), new THREE.MeshStandardMaterial({ color: 0x141414, roughness: 0.85 }), fen));

    const ctex = canvasTex(256, 64, (c, w, h) => {
      for (let x = 0; x < w; x++) { const v = 150 + 70 * Math.sin(x * Math.PI * 2 / 8) ** 2; c.fillStyle = `rgb(${v},${v},${v})`; c.fillRect(x, 0, 1, h); }
      c.fillStyle = 'rgba(60,30,10,0.25)'; for (let i = 0; i < 14; i++) c.fillRect((i * 37) % w, 0, 3, 10 + (i * 13) % 40);
      c.fillStyle = 'rgba(0,0,0,0.35)'; c.fillRect(0, 0, w, 3); c.fillRect(0, h - 3, w, 3);
    });
    this.mContainer.map = ctex;
    const cg = new THREE.BoxGeometry(12.19, 2.59, 2.44);
    const cm = [], cc = [];
    const palette = [0xb5432f, 0x2f5f8f, 0x3d7a5a, 0xc98a2b, 0x8a8f94, 0x7a3a2c, 0x2b4a6e, 0xd6d0c4, 0x5d6b3a, 0x9e2f3a];
    let k = 0;
    for (let bay = 0; bay < 7; bay++) for (let row = 0; row < 9; row++) {
      const x = -1010 + bay * 13.4, z = -18 + row * 2.8 + (row > 4 ? 2.5 : 0);
      const tiers = 1 + Math.floor(hash2(bay, row) * 4);
      for (let t = 0; t < tiers; t++) { k++; cm.push(M4(x, 1.3 + t * 2.62, z)); cc.push(palette[Math.floor(hash(k * 1.37) * palette.length)]); }
    }
    for (let i = 0; i < 18; i++) { k++; cm.push(M4(-905 + (i % 6) * 13.4, 1.3 + Math.floor(i / 6) * 2.62, 30 - 3 - (i % 2) * 2.8)); cc.push(palette[Math.floor(hash(k * 2.1) * palette.length)]); }
    const cim = inst(cg, this.mContainer, cm);
    cc.forEach((c, i) => cim.setColorAt(i, new THREE.Color(c)));
    R.add(cim);
    for (const cx of [-960, -900]) this.buildCrane(R, cx, paint);

    const WH = [[-610, 52, 26, 12, 0x6f8fa1, 0x8a9aa0], [-490, 60, 24, 10, 0xb8b0a0, 0x3f7f86], [-385, 46, 22, 11, 0xa8a49a, 0x9a4a32], [-275, 58, 24, 9, 0x8aa0a6, 0x4e6f8a]];
    for (const [cx, w, d, h, wall, roof] of WH) {
      const cz = 4 + d / 2;
      shed.push(cbox(w, h, d, cx, h / 2, cz, wall, 0));
      const pitch = 0.16, rl = d / 2 / Math.cos(pitch) + 0.8;
      for (const s of [-1, 1]) shed.push(colorize(place(new THREE.BoxGeometry(w + 1.2, 0.25, rl), cx, h + Math.tan(pitch) * d / 4 + 0.1, cz + s * d / 4, s * pitch, 0, 0), roof));
      for (let i = 0; i < Math.floor(w / 13); i++) {
        const dx = cx - w / 2 + 6.5 + i * 13;
        paint.push(cbox(7, 6, 0.2, dx, 3, 4 - 0.05, 0x55595c, 0.03));
        if (hash(cx + i) > 0.55) paint.push(cbox(7, 2.2, 0.22, dx, 1.1, 4 - 0.07, 0x1b1d1f, 0.02));
      }
      for (let i = 0; i < Math.floor(w / 4); i++) if (hash(cx * 0.1 + i) > 0.35) win.push(cbox(2.6, 0.7, 0.1, cx - w / 2 + 2 + i * 4, h - 1.4, 4 - 0.12, 0xffffff, 0));
      paint.push(cbox(w + 0.1, 0.9, d + 0.1, cx, h - 0.5, cz, 0xe8e4dc, 0));
    }
    R.add(mesh(merge(shed), this.mShed));
    R.add(mesh(merge(win), this.mWindow, false, false));

    const netF = union(1.2, sphere(0, 0.4, 0, 1.3), sphere(1.4, 0.3, 0.3, 1.0), sphere(-1.1, 0.25, -0.4, 0.9), sphere(0.3, 0.9, -0.2, 0.9));
    const netG = meshSDF(netF, { min: [-2.4, -1, -1.8], max: [2.8, 2.2, 1.8], res: 30 });
    const pa = netG.attributes.position;
    for (let i = 0; i < pa.count; i++) { const x = pa.getX(i), y = pa.getY(i), z = pa.getZ(i); const k2 = 1 + 0.05 * Math.sin(x * 9 + y * 7) * Math.sin(z * 8 + x * 3); pa.setXYZ(i, x * k2, Math.max(y, 0) * k2, z * k2); }
    netG.computeVertexNormals();
    const nets = [], netC = [], buoys = [], buoyC = [], crates = [], crateC = [];
    let s = 0;
    for (const [cx, w, zEnd] of PIERS) {
      for (let z = -40; z > zEnd + 10; z -= 18) {
        s++;
        const side = hash(s) > 0.5 ? 1 : -1, x = cx + side * (w / 2 - 3.2);
        nets.push(M4(x, 0, z, hash(s + 1) * 6.28, 0.8 + 0.5 * hash(s + 2))); netC.push([0x2f4a3a, 0x284a6a, 0x8a3b2a, 0x3a5a2a][s % 4]);
        for (let b = 0; b < 7; b++) { buoys.push(M4(x + (hash(s * 9 + b) - 0.5) * 3, 0.35, z + 3 + (hash(s * 7 + b) - 0.5) * 3, 0, 0.32 + 0.12 * hash(b + s))); buoyC.push([0xff6a1a, 0xf2f0ea, 0xff4f6a, 0xffd23a][(s + b) % 4]); }
        for (let c = 0; c < 6; c++) { const st = Math.floor(hash(s * 3 + c) * 4); for (let t = 0; t <= st; t++) { crates.push(M4(x - side * 4 + (c % 2) * 0.75, 0.16 + t * 0.32, z - 5 + Math.floor(c / 2) * 0.55)); crateC.push([0x2a6fd0, 0xf2c230, 0xd94a3a, 0x3a9a5a][(s + c) % 4]); } }
      }
    }
    for (let i = 0; i < 12; i++) { const x = -640 + i * 33 + hash(i) * 10, z = -24 + hash(i + 3) * 8; nets.push(M4(x, 0, z, hash(i + 5) * 6.28, 0.9)); netC.push([0x2f4a3a, 0x284a6a, 0x3a3f5a][i % 3]);
      for (let b = 0; b < 5; b++) { buoys.push(M4(x + 2.5 + hash(i * 3 + b) * 2, 0.35, z + (hash(b * 7 + i) - 0.5) * 2, 0, 0.35)); buoyC.push([0xff6a1a, 0xf2f0ea, 0xffd23a][(b + i) % 3]); } }
    const netI = inst(netG, new THREE.MeshStandardMaterial({ roughness: 0.95 }), nets); netC.forEach((c, i) => netI.setColorAt(i, new THREE.Color(c))); R.add(netI);
    const buI = inst(new THREE.SphereGeometry(1, 14, 10), new THREE.MeshStandardMaterial({ roughness: 0.45 }), buoys); buoyC.forEach((c, i) => buI.setColorAt(i, new THREE.Color(c))); R.add(buI);
    const crI = inst(rbox(0.7, 0.3, 0.5, 0.04), new THREE.MeshStandardMaterial({ roughness: 0.6 }), crates); crateC.forEach((c, i) => crI.setColorAt(i, new THREE.Color(c))); R.add(crI);

    const masts = [];
    for (const [x, z] of [[-560, -6], [-365, -6], [-240, 10], [-780, -8]]) {
      paint.push(cyl(0.35, 0.5, 20, x, 0, z, 0x8f9496, 10), cbox(5, 0.3, 0.3, x, 20.1, z, 0x8f9496, 0.05));
      for (let i = 0; i < 4; i++) masts.push(M4(x - 1.8 + i * 1.2, 19.75, z - 0.2));
    }
    R.add(inst(rbox(0.9, 0.5, 0.5, 0.08), this.mSodium, masts, false));
    R.add(mesh(merge(paint), this.mPaint));

    try {
      const { makeCar } = this._vehicles ?? {};
      const spots = [[-585, -14, 0], [-575, -14, 0], [-470, -12, Math.PI / 2], [-352, -16, 0.2], [-262, -10, Math.PI], [-640, 0, Math.PI / 2], [-238, -20, 0.1]];
      spots.forEach(([x, z, ry], i) => { const c = makeCar?.({ kind: ['truck', 'van', 'kei', 'truck', 'van', 'kei', 'truck'][i], color: [0xf2f2ee, 0x9fb7c8, 0xe8e2d0, 0x4a6a8a, 0xffffff, 0xc8c2b0, 0xd04030][i], lights: 0, seed: 40 + i }); if (c) { c.position.set(x, 0, z); c.rotation.y = ry; R.add(c); } });
    } catch (e) { console.log('[shore] harbour vehicles failed: ' + e.message); }
    this.boats = [];
    let bi = 0;
    for (const [cx, w, zEnd] of PIERS) {
      for (let z = -42; z > zEnd + 6; z -= 17) {
        for (const side of [-1, 1]) {
          bi++;
          if (hash(bi * 1.9) < 0.22) continue;
          let b;
          try { b = makeBoat({ kind: hash(bi * 3.3) > 0.12 ? 'fishing' : 'yacht', seed: bi }); } catch (e) { continue; }
          const bx = cx + side * (w / 2 + 3.6);
          b.position.set(bx, SEA, z); b.rotation.y = hash(bi) > 0.5 ? 0 : Math.PI;
          b.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
          R.add(b); this.boats.push({ obj: b, y0: SEA, ry: b.rotation.y, ph: hash(bi * 7.7) * 6.28 });
        }
      }
    }
    for (let i = 0; i < 3; i++) {
      let b; try { b = makeBoat({ kind: 'fishing', seed: 100 + i }); } catch (e) { break; }
      b.position.set(-600 + i * 140, SEA, -195 + hash(i) * 20); b.rotation.y = 0.6 + i * 0.8;
      b.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
      R.add(b); this.boats.push({ obj: b, y0: SEA, ry: b.rotation.y, ph: i * 2.1 });
    }
  }

  buildCrane(R, cx, out) {
    const RED = 0xc8402e, WHT = 0xeeeae2, z0 = -30;
    const V = (x, y, z) => new THREE.Vector3(cx + x, y, z0 + z);
    const g = [];
    for (const lx of [-8, 8]) for (const lz of [4, 20]) { g.push(beam(V(lx, 0, lz), V(lx, 30, lz), 1.3, (lz === 4) ? RED : WHT)); g.push(cbox(2.2, 1.0, 2.2, cx + lx, 0.5, z0 + lz, 0x444444, 0.1)); }
    for (const lz of [4, 20]) { g.push(beam(V(-8, 30, lz), V(8, 30, lz), 1.4, RED)); g.push(beam(V(-8, 12, lz), V(8, 12, lz), 0.9, WHT)); }
    for (const lx of [-8, 8]) { g.push(beam(V(lx, 30, 4), V(lx, 30, 20), 1.2, WHT)); g.push(beam(V(lx, 12, 4), V(lx, 30, 20), 0.6, WHT)); }
    for (const lx of [-3.2, 3.2]) { g.push(beam(V(lx, 33, -48), V(lx, 33, 36), 1.3, RED)); }
    for (let z = -46; z < 36; z += 6) g.push(beam(V(-3.2, 33, z), V(3.2, 33, z), 0.35, WHT));
    for (const lx of [-8, 8]) { g.push(beam(V(lx, 30, 4), V(lx * 0.4, 52, 14), 1.0, WHT)); g.push(beam(V(lx, 30, 20), V(lx * 0.4, 52, 14), 1.0, WHT)); }
    g.push(beam(V(-3.2, 52, 14), V(3.2, 52, 14), 0.9, RED));
    for (const lx of [-3.2, 3.2]) { g.push(beam(V(lx, 52, 14), V(lx, 33.5, -46), 0.22, 0x999999)); g.push(beam(V(lx, 52, 14), V(lx, 33.5, -18), 0.22, 0x999999)); g.push(beam(V(lx, 52, 14), V(lx, 33.5, 35), 0.22, 0x999999)); }
    g.push(cbox(9, 4.2, 10, cx, 36.6, z0 + 28, WHT, 0.2));
    g.push(cbox(7.6, 1.6, 4, cx, 31.6, z0 - 20, 0x555a5e, 0.1));
    g.push(cbox(2.6, 2.4, 2.6, cx + 2.5, 29.4, z0 - 19, 0xdedad0, 0.12));
    for (let i = 0; i < 6; i++) g.push(beam(V(-0.8 + i * 0.32, 31, -20), V(-0.8 + i * 0.32, 16 + 3 * hash(cx + i), -20), 0.06, 0x333333));
    g.push(cbox(4.5, 1.6, 2.6, cx, 16.5, z0 - 20, 0xf0c030, 0.15));
    out.push(...g);
    const lm = [M4(cx - 3.2, 52.8, z0 + 14), M4(cx + 3.2, 52.8, z0 + 14), M4(cx, 34.2, z0 - 48)];
    R.add(inst(new THREE.SphereGeometry(0.45, 10, 8), this.mRed, lm, false));
  }

  // ------------------------------------------------------------ lighthouses on the breakwater tips
  buildLighthouses(R) {
    const make = (x, z, striped, h = 15) => {
      const g = new THREE.Group(); g.position.set(x, 0, z);
      const plat = new THREE.Mesh(new THREE.CylinderGeometry(7.5, 8, 5.5, 32), this.mConc); plat.position.y = -1.6; plat.castShadow = plat.receiveShadow = true; g.add(plat);
      const pts = [];
      const r0 = 2.3, r1 = 1.55;
      pts.push(new THREE.Vector2(0, 0), new THREE.Vector2(r0 + 0.35, 0), new THREE.Vector2(r0 + 0.35, 0.6), new THREE.Vector2(r0, 0.75));
      for (let i = 1; i <= 12; i++) { const k = i / 12; pts.push(new THREE.Vector2(r0 + (r1 - r0) * Math.pow(k, 0.9), 0.75 + k * (h - 0.75))); }
      pts.push(new THREE.Vector2(r1 + 0.9, h + 0.05), new THREE.Vector2(r1 + 0.9, h + 0.35), new THREE.Vector2(0, h + 0.35));
      const lg = new THREE.LatheGeometry(pts, 40);
      const n = lg.attributes.position.count, col = new Float32Array(n * 3);
      const red = new THREE.Color(0xc42a22), wht = new THREE.Color(0xf4f1ea);
      for (let i = 0; i < n; i++) {
        const y = lg.attributes.position.getY(i);
        const band = striped ? Math.floor((y - 0.75) / ((h - 0.75) / 4)) % 2 === 0 : false;
        const c = y < 0.76 || y > h ? wht : band ? red : wht; col.set([c.r, c.g, c.b], i * 3);
      }
      lg.setAttribute('color', new THREE.BufferAttribute(col, 3));
      const tower = new THREE.Mesh(lg, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45 })); tower.position.y = 1.15; tower.castShadow = tower.receiveShadow = true; g.add(tower);
      const top = h + 1.15 + 0.35;
      const rail = new THREE.Mesh(merge([colorize(place(new THREE.TorusGeometry(r1 + 0.85, 0.04, 6, 40), 0, top + 0.95, 0, Math.PI / 2), 0xffffff),
        colorize(place(new THREE.TorusGeometry(r1 + 0.85, 0.03, 6, 40), 0, top + 0.5, 0, Math.PI / 2), 0xffffff),
        ...Array.from({ length: 20 }, (_, i) => colorize(place(new THREE.CylinderGeometry(0.03, 0.03, 0.95, 5), Math.cos(i / 20 * 6.283) * (r1 + 0.85), top + 0.47, Math.sin(i / 20 * 6.283) * (r1 + 0.85)), 0xffffff))]), this.mRail);
      g.add(rail);
      const lantern = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.05, 1.7, 16), this.mBeacon.clone()); lantern.position.y = top + 0.85; g.add(lantern);
      const bars = new THREE.Mesh(merge(Array.from({ length: 8 }, (_, i) => colorize(place(new THREE.BoxGeometry(0.07, 1.7, 0.07), Math.cos(i / 8 * 6.283) * 1.07, top + 0.85, Math.sin(i / 8 * 6.283) * 1.07), 0xffffff))), this.mMetal); g.add(bars);
      const dome = new THREE.Mesh(new THREE.SphereGeometry(1.25, 24, 10, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: striped ? 0xb8241e : 0xe8e4dc, roughness: 0.35, metalness: 0.2 }));
      dome.position.y = top + 1.7; dome.castShadow = true; g.add(dome);
      const fin = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.8, 8), this.mMetal); fin.position.y = top + 3.2; g.add(fin);
      const door = new THREE.Mesh(rbox(1.0, 2.0, 0.3, 0.06), this.mMetal); door.position.set(0, 1.95 + 1.0, r0 - 0.05); g.add(door);
      R.add(g);
      return { g, lantern, top };
    };
    this.lhRed = make(-171, -238, true, 15);
    this.lhWhite = make(-432, -262, false, 12);
    const gm = this.mGlow.clone(); gm.size = 14; gm.color = new THREE.Color(1, 0.86, 0.62); gm.opacity = 0.8;
    const gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.Float32BufferAttribute([-171, this.lhRed.top + 0.85, -238, -432, this.lhWhite.top + 0.85, -262], 3));
    this.lhGlow = new THREE.Points(gg, gm); this.lhGlow.frustumCulled = false; R.add(this.lhGlow);
  }

  update(t, S) {
    for (const b of this.boats) {
      const o = b.obj, ph = b.ph;
      o.position.y = b.y0 + 0.07 * Math.sin(t * 1.15 + ph) + 0.03 * Math.sin(t * 2.3 + ph * 1.7);
      o.rotation.set(0.012 * Math.sin(t * 0.9 + ph * 1.3), b.ry + 0.01 * Math.sin(t * 0.37 + ph), 0.025 * Math.sin(t * 1.05 + ph));
    }
    const fl = (p, per) => { const u = (((t + p) % per) + per) % per / per; return Math.exp(-Math.pow((u - 0.1) / 0.05, 2)); };
    this.lhRed.lantern.material.emissiveIntensity = 3 + 14 * fl(0.3, 4);
    this.lhWhite.lantern.material.emissiveIntensity = 3 + 10 * fl(1.7, 5);
    this.lhGlow.material.opacity = 0.35 + 0.6 * Math.max(fl(0.3, 4), fl(1.7, 5));
    this.mRed.emissiveIntensity = 1.5 + 10 * fl(0.2, 1.5);
  }
}