// The look of the film: the light and colour of each part of the story, the values every material shares, and the
// function that makes a material (with two twins: one that only writes depth for the sun's shadows, one that only says
// which way a surface faces, for the ink lines).
import * as THREE from 'three';
import { col, lerp, inv, smooth } from './util.js';
import { NOISE, SHARED, LIGHT } from './glsl.js';

const v3 = () => ({ value: new THREE.Vector3() });
const f1 = (x = 0) => ({ value: x });
export const uni = {
  uTime: f1(), uYear: f1(-1), uSeason: f1(0.3), uSnow: f1(), uWet: f1(), uGreen: f1(), uGrass: f1(), uDecay: f1(0.2), uCrumble: f1(), uWind: f1(0.05),
  uGiant: f1(1), uFlash: f1(), uJitter: f1(), uYearRate: f1(), uRain: f1(), uShaft: f1(0.2), uShaftMax: f1(300), uCloudSh: f1(), uCloudOff: { value: new THREE.Vector2() },
  uSunDir: { value: new THREE.Vector3(0, 1, 0) }, uSunCol: v3(), uSkyCol: v3(), uGroundCol: v3(), uFogCol: v3(), uFogSun: v3(), uZenith: v3(), uHorizon: v3(), uShadeCol: v3(), uAirShade: v3(),
  uWindDir: { value: new THREE.Vector3(1, 0, 0.3).normalize() }, uFlashDir: { value: new THREE.Vector3(-0.4, 0.8, -0.45).normalize() }, uTreePos: v3(),
  uFogDensity: f1(0.004), uFogFalloff: f1(0.02), uFogSunPow: f1(6),
  uShadowMap: { value: null }, uShadowMatrix: { value: new THREE.Matrix4() }, uShadowTexel: f1(1 / 4096), uShadowBias: f1(0.05), uShadowSoft: f1(1.6), uShadowZ: f1(1e-5),
  uShadowMap2: { value: null }, uShadowMatrix2: { value: new THREE.Matrix4() }, uShadowBias2: f1(0.2), uShadowSoft2: f1(1.6), uShadowZ2: f1(1e-5),
};

/** A material written as two pieces of shader code. In `fs`: discards first, then `#ifdef DEPTH` return, then GB(n, id). */
export function makeMat({ vs, fs, uniforms = {}, side = THREE.FrontSide, transparent = false, depthWrite = true, depthTest = true, blending = THREE.NormalBlending, defines = {}, cast = true, ink = true }) {
  const u = { ...uni, ...uniforms };
  const vsrc = `${SHARED}\n${NOISE}\n${vs}`;
  const fsrc = `${SHARED}\n${NOISE}\n${LIGHT}\n${fs}`;
  const m = new THREE.ShaderMaterial({ uniforms: u, vertexShader: vsrc, fragmentShader: fsrc, side, transparent, depthWrite, depthTest, blending, defines: { ...defines } });
  m.toneMapped = false;
  if (cast) {
    const d = new THREE.ShaderMaterial({ uniforms: u, vertexShader: vsrc, fragmentShader: fsrc, side: THREE.DoubleSide, defines: { ...defines, DEPTH: 1 } });
    d.colorWrite = false;
    m.userData.depth = d;
  }
  if (ink && !transparent) {
    const g = new THREE.ShaderMaterial({ uniforms: u, vertexShader: vsrc, fragmentShader: fsrc, side, defines: { ...defines, GBUF: 1 } });
    g.toneMapped = false;
    m.userData.gbuf = g;
  }
  return m;
}

// ---- the colour script: one look for each part of the story (colours written as sRGB hex, times a strength)
const L = (o) => ({ ...o, sun: col(o.sun[0], o.sun[1]), sky: col(o.sky[0], o.sky[1]), ground: col(o.ground[0], o.ground[1]), zenith: col(o.zenith), horizon: col(o.horizon),
  fogSun: col(o.fogSun[0], o.fogSun[1] ?? 1), cloudLit: col(o.cloudLit), cloudShade: col(o.cloudShade), shade: col(o.shade ?? '#c9d2ff'), tint: col(o.tint ?? '#ffffff'), air: col(o.air ?? '#8f9cd6'), shaft: o.shaft ?? 0.25, cloudsh: o.cloudsh ?? 0 });
export const LOOKS = {
  // before sunrise: blue-violet streets full of mist, and the first orange light only on the tops of the towers
  dawn_cold: L({ el: 4.5, az: 72, sun: ['#ff9d5c', 3.4], sky: ['#6f86d8', 0.46], ground: ['#7a6aa8', 0.26], zenith: '#2c4592', horizon: '#c8a0c4', fogSun: ['#e8b4c0', 1.0], fog: 0.011, fall: 0.055, sunPow: 3,
    cloudLit: '#ff9f8c', cloudShade: '#56639c', shade: '#aab4ff', exposure: 1.5, sat: 1.08, bloom: 0.7, ink: 0.9, contrast: 0.3 }),
  // the cloud tears and a shaft of low sun comes down between the towers
  sunbreak: L({ el: 15, az: 84, sun: ['#ffc27a', 3.0], sky: ['#8aa2e2', 0.5], ground: ['#c8a890', 0.5], zenith: '#3f66b8', horizon: '#f3c9a6', fogSun: ['#ffdca6', 1.7], fog: 0.0075, fall: 0.04, sunPow: 5,
    cloudLit: '#ffe6c4', cloudShade: '#6c78ac', shade: '#b4bcff', exposure: 1.0, sat: 1.12, bloom: 0.95, ink: 0.9, contrast: 0.3 }),
  rain: L({ el: 21, az: 84, sun: ['#dfeaf6', 0.9], sky: ['#a6bfd2', 0.95], ground: ['#6f7f8a', 0.4], zenith: '#587a90', horizon: '#aec4c8', fogSun: ['#cfdcd8', 1], fog: 0.012, fall: 0.03, sunPow: 4,
    cloudLit: '#b9cace', cloudShade: '#6c808e', shade: '#bcd2f0', exposure: 1.08, sat: 1.0, bloom: 0.5, ink: 0.9, contrast: 0.25 }),
  // after the rain: a low morning sun behind the sprout, everything wet and bright
  fresh: L({ cloudsh: 0.22, el: 21, az: 84, sun: ['#ffd08c', 2.7], sky: ['#9cc4f4', 0.66], ground: ['#d8b890', 0.7], zenith: '#3888e2', horizon: '#fbe0b0', fogSun: ['#ffe6b0', 1.5], fog: 0.0046, fall: 0.03, sunPow: 5,
    cloudLit: '#fff5df', cloudShade: '#d4a8b4', shade: '#b4c2ff', exposure: 0.84, sat: 1.18, bloom: 0.9, ink: 0.9, contrast: 0.28 }),
  // a warm afternoon: the look of the years when it is a young tree
  golden: L({ cloudsh: 0.3, el: 19, az: 272, sun: ['#ffc070', 3.5], sky: ['#9dc3f2', 0.5], ground: ['#d0a878', 0.5], zenith: '#3482e0', horizon: '#fbd8a2', fogSun: ['#ffdfa0', 1.5], fog: 0.0036, fall: 0.022, sunPow: 6,
    cloudLit: '#fff3da', cloudShade: '#dca0a8', shade: '#b0bcff', exposure: 0.9, sat: 1.2, bloom: 0.85, ink: 0.9, contrast: 0.28 }),
  // the storm at dusk: a last tear of orange under a black sky
  storm: L({ el: 5, az: 262, sun: ['#ff8440', 1.7], sky: ['#7088cc', 0.95], ground: ['#3a3e58', 0.42], zenith: '#10172c', horizon: '#3a4466', fogSun: ['#ff8a3c', 1.25], fog: 0.006, fall: 0.012, sunPow: 26,
    cloudLit: '#56608a', cloudShade: '#161c2e', shade: '#b4c0ff', air: '#8892c8', shaft: 0.15, exposure: 1.5, sat: 1.1, bloom: 1.0, ink: 0.9, contrast: 0.32 }),
  day: L({ cloudsh: 0.4, el: 38, az: 215, sun: ['#fff0c8', 2.4], sky: ['#a8ccf8', 1.1], ground: ['#a0b086', 0.75], zenith: '#2a78e0', horizon: '#cce6f7', fogSun: ['#f6f0da', 1.1], fog: 0.0024, fall: 0.014, sunPow: 6,
    cloudLit: '#ffffff', cloudShade: '#bac8e6', shade: '#d2daff', exposure: 1.1, sat: 1.16, bloom: 0.6, ink: 0.85, contrast: 0.24 }),
  // from above, the centuries: clear, with blue distance
  aerial: L({ cloudsh: 0.42, el: 41, az: 232, sun: ['#ffe6b4', 2.3], sky: ['#a6cbf7', 1.25], ground: ['#a5ba8a', 0.85], zenith: '#2a76d8', horizon: '#cae5f2', fogSun: ['#f8eed2', 1.1], fog: 0.0017, fall: 0.006, sunPow: 6,
    cloudLit: '#ffffff', cloudShade: '#c0cee8', shade: '#d6deff', exposure: 1.12, sat: 1.16, bloom: 0.6, ink: 0.8, contrast: 0.24 }),
  // a thousand years on: low sun through mist in the forest
  morning: L({ el: 17, az: 84, sun: ['#ffd08a', 3.4], sky: ['#b0d6c6', 0.6], ground: ['#8cae5c', 0.55], zenith: '#4f9be6', horizon: '#f2deb0', fogSun: ['#ffe6a8', 1.15], fog: 0.0085, fall: 0.03, sunPow: 9,
    cloudLit: '#fff6e2', cloudShade: '#e8c2aa', shade: '#b2cee6', air: '#7f9c8c', shaft: 0.5, exposure: 0.82, sat: 1.22, bloom: 1.0, ink: 0.85, contrast: 0.3 }),
  // the last shot in the tree: looking up through its gold crown at the low sun
  gold: L({ el: 23, az: 258, sun: ['#ffc46a', 3.6], sky: ['#9dc3f2', 0.5], ground: ['#b99a5c', 0.5], zenith: '#2a74dc', horizon: '#f5c98c', fogSun: ['#ffd890', 1.15], fog: 0.0042, fall: 0.012, sunPow: 9,
    cloudLit: '#fff3da', cloudShade: '#dca0a8', shade: '#c0b0e0', air: '#a89a78', shaft: 0.45, exposure: 0.8, sat: 1.22, bloom: 1.1, ink: 0.85, contrast: 0.28 }),
};
LOOKS.sunbreak2 = { ...LOOKS.sunbreak, el: 21 };          // the same light from the cut to the sprout on, with the sun where it stays for that whole shot (a moving sun sweeps shadows over the seed)
const PLAN = [[0, 'dawn_cold'], [8.4, 'dawn_cold'], [10.0, 'sunbreak'], [12.999, 'sunbreak'], [13.0, 'sunbreak2'], [13.6, 'rain'], [15.8, 'rain'], [17.3, 'fresh'], [29.999, 'fresh'], [30.0, 'golden'], [35.999, 'golden'], [36.0, 'storm'], [48.0, 'storm'],
  [49.5, 'day'], [54.0, 'aerial'], [63.999, 'aerial'], [64.0, 'morning'], [75.999, 'morning'], [76.0, 'gold'], [90.0, 'gold']];
const NUM = ['el', 'fog', 'fall', 'sunPow', 'exposure', 'sat', 'bloom', 'ink', 'contrast', 'shaft', 'cloudsh'];
const VEC = ['sun', 'sky', 'ground', 'zenith', 'horizon', 'fogSun', 'cloudLit', 'cloudShade', 'shade', 'tint', 'air'];

let forced = null;
/** For testing: light the whole film with one look. */
export function forceLook(name) { forced = LOOKS[name] ? name : null; }

/** The light at film time t, blended between the looks of neighbouring beats. */
export function lookAt(t) {
  if (forced) { const a = LOOKS[forced], o = { az: a.az }; for (const k of NUM) o[k] = a[k]; for (const k of VEC) o[k] = a[k].clone(); return o; }
  let a = LOOKS[PLAN[PLAN.length - 1][1]], b = a, u = 0;
  for (let i = 0; i < PLAN.length - 1; i++) {
    if (t >= PLAN[i][0] && t <= PLAN[i + 1][0]) { a = LOOKS[PLAN[i][1]]; b = LOOKS[PLAN[i + 1][1]]; u = a === b ? 0 : smooth(inv(PLAN[i][0], PLAN[i + 1][0], t)); break; }
  }
  const o = {};
  for (const k of NUM) o[k] = lerp(a[k], b[k], u);
  for (const k of VEC) o[k] = a[k].clone().lerp(b[k], u);
  o.az = a.az + (((b.az - a.az + 540) % 360) - 180) * u;         // the sun swings round the short way
  return o;
}

/** Where the sun is, as a direction (bearing clockwise from north; north is -z, east is +x). */
export function sunDir(el, az) {
  const e = el * Math.PI / 180, a = az * Math.PI / 180;
  return new THREE.Vector3(Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)).normalize();
}