// src/env/city_b.js — "…anyway" city, take B: a dense, vertical anime metropolis inland of the promenade
// (x -700..700, z 40..1100). Mixed-use towers with vertical signboards and LED screens, apartment slabs with balconies,
// laundry and AC units, waterfront hotels, rooftop tanks / antennas / billboards, a street grid of wet asphalt with
// crosswalks, lamps, signals, utility poles and sagging wires, pedestrian bridges, an elevated highway curving through,
// parks, a shrine with a torii, and hillside houses inland (rising terrain) fading into the haze.
// Everything is generated once from a seed: buildings are merged geometry per 175 m tile (a few dozen draw calls) whose
// facades are drawn by one shader (window grids, lit rooms, curtains, shop fronts with sign bands, sills, rain streaks,
// grime); details are InstancedMeshes. The two plazas get a paved surface with scramble-crossing markings.
// Clearance: no buildings in plazaApe / plazaLizard / the lane strip; camera positions and the sightlines from every
// camera to the monsters are sampled from the camera modules at build time and buildings are lowered / removed so they
// never block the characters. When the street module is hidden (shots B–G) a row of low houses fills the lane strip.
import * as THREE from 'three';
import { LAYOUT, state, shotAt } from '../story.js';
import { scatter } from './foliage.js';

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const PA = LAYOUT.plazaApe, PL = LAYOUT.plazaLizard, LANE = { x0: -25, x1: 5, z0: 135, z1: 315 };
const SW = 3.2;                       // sidewalk width
const TILE = 175;                     // building merge tile (m)

// hills inland: the ground rises from z ~ 660 to ~90 m at the back
export function terrain(x, z) {
  if (z < 650) return 0;
  const k = sstep(650, 1180, z);
  const ridge = 64 + 22 * Math.sin(x * 0.0042 + 1.3) + 12 * Math.sin(x * 0.0105 + 0.4) + 5 * Math.sin(x * 0.031 + z * 0.012);
  return k * k * ridge;
}
const circleRect = (cx, cz, r, x0, z0, x1, z1) => { const dx = Math.max(x0 - cx, 0, cx - x1), dz = Math.max(z0 - cz, 0, cz - z1); return dx * dx + dz * dz < r * r; };
const hitsPlaza = (x0, z0, x1, z1, m = 0) => circleRect(PA.c[0], PA.c[1], PA.r + m, x0, z0, x1, z1) || circleRect(PL.c[0], PL.c[1], PL.r + m, x0, z0, x1, z1);
const hitsLane = (x0, z0, x1, z1, m = 0) => x1 > LANE.x0 - m && x0 < LANE.x1 + m && z1 > LANE.z0 - m && z0 < LANE.z1 + m;
const plazaDist = (x, z) => Math.min(Math.hypot(x - PA.c[0], z - PA.c[1]) - PA.r, Math.hypot(x - PL.c[0], z - PL.c[1]) - PL.r);

// ------------------------------------------------------------------------------------------------ palettes (sRGB hex)
const PAL = {
  apt: ['#e8dcc8', '#f0ebe2', '#d9c3a5', '#c9c4bc', '#e6cfc4', '#b88f72', '#d5d9cf', '#c4ccd6', '#efe2c4', '#a9b3b8', '#d8b8a0', '#9fb7c9', '#c98f6d', '#b9c7b0', '#e3d18e', '#d9a8a0'],
  tower: ['#56646e', '#3f5560', '#6a6e72', '#7c858a', '#4a5866', '#8a8478', '#36444e', '#5d6f74'],
  mixed: ['#d8cfc2', '#bfb6aa', '#e2d7c0', '#a59d93', '#cdb59a', '#d6dde0', '#c7a58a', '#e9e2d6', '#9da7a8', '#e0c9b6', '#8c7a6b', '#6e7f8f', '#7f8f78', '#b5523f', '#3f5f6e', '#d6b25c'],
  hotel: ['#f2eee6', '#e9dfcf', '#d4dbe0', '#e8d6c6'],
  house: ['#efe9df', '#e6dccb', '#d9d2c4', '#cfc6b6', '#e8d9c3', '#b9b2a6', '#d7cbb7', '#c8b9a2'],
  roofTile: ['#3d4652', '#4a4f57', '#5b4a3e', '#7a4a36', '#3e5560', '#2f3a44', '#6b6258', '#4c5a4a'],
  roofFlat: ['#9a978f', '#a7a39a', '#8f9a92', '#b0aa9e', '#8c8a86', '#9fa49c'],
  rail: ['#f2f0ea', '#e0ddd6', '#c8ccd0', '#5a524c', '#8fa3ad', '#efe8dc', '#b8b0a4'],
  laundry: ['#ffffff', '#f4f0e8', '#8fb8e8', '#f0a8b8', '#f2d16b', '#9ad0a8', '#e87a6a', '#5a78b8', '#ffffff', '#d8d8d8'],
};
const col = (hex) => new THREE.Color(hex);
const pick = (arr, r) => arr[Math.floor(r * arr.length) % arr.length];

// ------------------------------------------------------------------------------------------------ shaders
const NOISE = /* glsl */`
float hh21(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float vnz(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(hh21(i), hh21(i + vec2(1., 0.)), f.x), mix(hh21(i + vec2(0., 1.)), hh21(i + vec2(1., 1.)), f.x), f.y); }
float fbz(vec2 p){ return .5 * vnz(p) + .25 * vnz(p * 2.03 + 3.1) + .125 * vnz(p * 4.11 + 7.7) + .0625 * vnz(p * 8.3 + 1.3); }
`;

const FACADE = /* glsl */`
varying vec4 vFace; varying vec4 vWin; varying vec4 vExt; varying vec3 vWPos; varying vec3 vWNor;
uniform vec3 uSkyHor; uniform vec3 uSkyZen;
${NOISE}
vec3 litTone(float r){ return r < .55 ? vec3(1., .64, .34) : (r < .84 ? vec3(1., .80, .54) : vec3(.72, .86, 1.)); }
vec3 signTone(float r){
  return r < .14 ? vec3(.85, .06, .04) : r < .28 ? vec3(1., .66, .04) : r < .42 ? vec3(.04, .28, .85) : r < .56 ? vec3(.92, .92, .86)
       : r < .70 ? vec3(.06, .5, .2) : r < .84 ? vec3(.92, .22, .5) : vec3(1., .38, .04);
}
float boxM(vec2 p, vec2 c, vec2 hs, float aa){ vec2 d = abs(p - c) - hs; return 1. - smoothstep(-aa, aa, max(d.x, d.y)); }

void facade(vec3 base, out vec3 alb, out float rough, out float metal, out vec3 emis, out float gls) {
  float u = vFace.x, v = vFace.y, type = vFace.z, seed = vFace.w;
  float fh = vWin.x, bw = vWin.y, lit = vWin.z, gh = vWin.w;
  float ulen = vExt.x, topV = vExt.y;
  alb = base; rough = .9; metal = 0.; emis = vec3(0.); gls = 0.;
  float aa = max(fwidth(u), fwidth(v)) * .75 + 1e-4;
  float mott = fbz(vec2(u * .19, v * .23) + seed * 91.7);
  float stk = vnz(vec2(u * 1.1 + seed * 13., v * .045 + seed * 7.));
  float weather = mix(.80, 1.1, mott) * mix(1., .78, smoothstep(.62, .95, stk));
  if (type > 3.5 && type < 4.5) {            // flat roof: coated concrete, seams, stains, drains
    vec2 q = vec2(u, v);
    float dx = abs(fract(q.x / 4.2 + .5) - .5) * 4.2, dz = abs(fract(q.y / 4.2 + .5) - .5) * 4.2;
    float seam = (1. - smoothstep(.03, .03 + aa, min(dx, dz))) * (1. - smoothstep(.05, .2, aa));
    float stain = fbz(q * .13 + seed * 31.);
    alb = base * (.70 + .5 * stain) * (1. - .22 * seam) * mix(1., .8, smoothstep(.55, .8, vnz(q * .5 + seed)));
    rough = .86; return;
  }
  if (type > 4.5 && type < 5.5) {            // kawara tile roof: rows along the slope, staggered columns
    float row = fract(v / .3), cl = fract(u / .32 + floor(v / .3) * .5);
    float rid = smoothstep(0., .25, row) * (1. - .45 * smoothstep(.7, 1., row));
    vec3 pat = base * (.62 + .48 * rid) * (.88 + .24 * hh21(vec2(floor(u / .32), floor(v / .3)) + seed));
    pat *= 1. - .14 * (1. - smoothstep(0., .07, abs(cl - .5) - .42));
    alb = mix(pat, base * .86, smoothstep(.04, .12, aa)) * mix(.85, 1.08, mott);
    rough = .5; metal = .05; return;
  }
  alb *= weather;
  alb *= mix(.66, 1., smoothstep(0., 2.6, v));                  // grime at the foot of the wall
  if (v > topV + .02) {                                          // parapet band and its coping
    float cop = smoothstep(topV + .92, topV + 1.0, v);
    alb = mix(alb * 1.06, vec3(.52, .51, .49) * weather, cop); rough = .8; return;
  }
  if (type > 6.5) { rough = .85; alb *= .95; return; }          // plain trim (penthouses, piers)
  // ---- ground floor shop fronts: glazing with warm interiors, pillars, sign bands, the odd shutter
  if (gh > 3.5 && v < gh && type < 2.5) {
    float sbw = 3.4, si = floor(u / sbw), su = u - si * sbw;
    float q1 = hh21(vec2(si, seed * 77.1)), q2 = hh21(vec2(si + 9.1, seed * 33.3));
    float sy0 = gh - 1.15, sy1 = gh - .25;
    alb = base * .5 * weather; rough = .7;
    if (v > sy0 && v < sy1) {
      vec3 sc = signTone(q2);
      float on = step(.3, q1);
      float letters = step(.56, vnz(vec2(su * 2.6, v * 4.) + q2 * 40.)) * step(.35, su) * step(su, sbw - .35) * step(sy0 + .2, v) * step(v, sy1 - .2);
      vec3 lc = (q2 > .42 && q2 < .56) ? vec3(.05) : vec3(1.);
      alb = mix(sc * .8, lc, letters); rough = .4;
      emis = mix(sc, lc, letters) * 1.5 * on;
    } else if (v < sy0) {
      float pil = step(su, .32) + step(sbw - .32, su);
      if (pil > .5) { alb = base * .68 * weather; }
      else if (q1 > .84) { alb = vec3(.42, .43, .45) * (.8 + .2 * step(.5, fract(v * 8.))); rough = .45; metal = .4; }
      else {
        float fr = 1. - smoothstep(.035, .035 + aa, abs(fract(su / 1.4 + .5) - .5) * 1.4);
        float kick = step(v, .4); float fm = max(fr, kick);
        vec3 room = litTone(q2 * .7) * (1.1 + 1.3 * q1);
        room *= .78 + .22 * step(.5, fract(v * 1.7 + q2 * 3.));
        alb = mix(vec3(.02, .022, .028), vec3(.32, .32, .3), fm); rough = mix(.08, .4, fm);
        emis = room * (1. - fm) * smoothstep(.0, .6, v);
        gls = .35 * (1. - fm);
      }
    }
    return;
  }
  bool blank = type > 5.5 || u < 0. || u > ulen;
  float vv = max(v - gh, 0.);
  float fi = floor(vv / fh), fv = vv - fi * fh;
  // floor slab lines (lighter ledge, dark shadow line under it)
  float ledge = 1. - smoothstep(.12, .12 + aa, fv);
  float under = (1. - smoothstep(.0, .05 + aa, abs(fv - fh + .04))) * (1. - smoothstep(.06, .2, aa));
  if (blank) {
    float px = abs(fract(u / 1.8 + .5) - .5) * 1.8, py = abs(fract(v / 1.2 + .5) - .5) * 1.2;
    float seam = (1. - smoothstep(.015, .015 + aa, min(px, py))) * (1. - smoothstep(.04, .12, aa));
    alb *= 1. - .1 * seam;
    alb = mix(alb, alb * 1.08, ledge * .5);
    float cx = floor(u / 2.6), r = hh21(vec2(cx, fi) + seed * 7.3);
    if (type > 5.5 && r > .86 && v > 3.5 && u > 0. && u < ulen) {    // stair / bathroom windows
      float w = boxM(vec2(u - cx * 2.6, fv), vec2(1.3, fh * .55), vec2(.32, .45), aa);
      float on = step(.55, hh21(vec2(r, 3.)));
      alb = mix(alb, vec3(.03), w); emis = litTone(r) * 1.3 * on * w; gls = w * (1. - on);
    }
    return;
  }
  float bi = floor(u / bw), fu = u - bi * bw;
  float r1 = hh21(vec2(bi, fi) + seed * 57.31);
  float r2 = hh21(vec2(bi * 1.73 + 3.1, fi * 2.31 + 1.7) + seed * 13.1);
  float r3 = hh21(vec2(fi * 1.31, seed * 3.3));
  float ww, y0, y1;
  bool curtain = type > .5 && type < 1.5;
  if (type < .5) { ww = bw * .8; y0 = .12; y1 = 2.3; }
  else if (curtain) { ww = bw - .1; y0 = 1.0; y1 = fh - .12; }
  else if (type < 2.5) { ww = bw * .66; y0 = .85; y1 = fh - .62; }
  else { ww = 1.5; y0 = .9; y1 = 2.1; if (r1 > .62) ww = 0.; }
  float isLit = curtain ? step(r3 * .75 + r1 * .25, lit) : step(r1, lit);
  vec2 c = vec2(bw * .5, (y0 + y1) * .5), hs = vec2(ww * .5, (y1 - y0) * .5);
  vec2 d2 = abs(vec2(fu, fv) - c) - hs; float e = max(d2.x, d2.y);
  float inWin = (1. - smoothstep(-aa, aa, e)) * step(.01, ww);
  float inGl = (1. - smoothstep(-aa, aa, e + .075)) * step(.01, ww);
  float mull = (1. - smoothstep(.03, .03 + aa, abs(fu - c.x))) * step(1.3, ww) * (curtain ? 0. : 1.);
  float tr = (1. - smoothstep(.03, .03 + aa, abs(fv - (y1 - .45)))) * step(1.5, type) * step(type, 2.5);   // transom
  // the room behind: warm (or cool office) light, brighter near the ceiling; curtains and blinds
  vec3 room = litTone(r2) * mix(.55, 1.9, hh21(vec2(r1, r2) * 7.));
  float yy = clamp((fv - y0) / max(y1 - y0, .01), 0., 1.);
  room *= mix(.62, 1.18, yy);
  float cw = hs.x * mix(.15, .95, hh21(vec2(r2, 4.1)));
  float cur = step(.5, r2) * (1. - step(cw, abs(fu - c.x - hs.x * (hh21(vec2(r1, 9.)) - .5))));
  vec3 fab = mix(vec3(1., .86, .7), vec3(.9, .6, .5), hh21(vec2(r2, 2.)));
  room = mix(room, room * fab * .55, cur);
  if (curtain) room *= .82 + .18 * step(.5, fract(fv * 5.));
  // the wall around the window: sill, lintel shadow, drips
  vec3 wallA = alb;
  float punched = step(1.5, type);
  float sill = boxM(vec2(fu, fv), vec2(c.x, y0 - .06), vec2(hs.x + .09, .06), aa) * step(.01, ww);
  float lint = boxM(vec2(fu, fv), vec2(c.x, y1 + .12), vec2(hs.x + .02, .12), aa) * step(.01, ww);
  wallA = mix(wallA, wallA * 1.2, sill * punched);
  wallA *= 1. - .25 * lint * punched;
  float below = y0 - fv;
  float drip = step(0., below) * step(abs(fu - c.x), hs.x) * exp(-below * .8) * (.35 + .65 * vnz(vec2(fu * 5., fi + seed * 3.)));
  wallA *= 1. - .25 * drip * punched * step(.01, ww);
  wallA = mix(wallA, wallA * 1.1, ledge * .6);
  wallA *= 1. - .3 * under;
  if (type < .5) {                                               // apartment walls: small mosaic tiles
    float tx = abs(fract(u / .23 + .5) - .5), ty = abs(fract(v / .075 + .5) - .5);
    wallA *= 1. - .05 * (1. - smoothstep(.0, .15, min(tx, ty))) * (1. - smoothstep(.006, .02, aa));
  }
  vec3 frameC = curtain ? base * .55 : vec3(.64, .64, .62);
  vec3 glassA = curtain ? mix(vec3(.03, .06, .085), base * .18, .45) : vec3(.02, .025, .035);
  float g = inGl * (1. - mull) * (1. - tr);
  alb = mix(wallA, frameC, inWin);
  alb = mix(alb, glassA, g);
  rough = mix(rough, .35, inWin); rough = mix(rough, curtain ? .05 : .07, g);
  metal = g * (curtain ? .6 : 0.) + inWin * (1. - g) * .4;
  // dark glass: the sky reflected (brighter toward the top of the pane), drawn curtains showing through
  vec3 Vw = normalize(cameraPosition - vWPos); vec3 Nw = normalize(vWNor); vec3 Rw = reflect(-Vw, Nw);
  float fres = .32 + .68 * pow(1. - clamp(dot(Nw, Vw), 0., 1.), 2.5);
  vec3 skyR = mix(uSkyHor, uSkyZen, smoothstep(-.02, .55, Rw.y));
  skyR = mix(vec3(.06, .055, .07), skyR, smoothstep(-.14, .0, Rw.y));
  float streakR = .8 + .4 * vnz(vec2(u * .35 + v * .2, seed * 9.));
  vec3 refl = skyR * fres * mix(.45, 1.1, yy) * streakR * (curtain ? .9 : .6);
  alb = mix(alb, fab * .3, cur * g * (1. - isLit));
  emis = room * isLit * g + refl * g * (1. - isLit) * (1. - cur * .6);
  gls = 0.;
  // distance: cells smaller than a few pixels become their average (kills moiré, keeps the sparkle of lit rooms)
  float cellPx = min(bw, fh) / (aa / .75);
  float area = clamp(ww * (y1 - y0) / (bw * fh), 0., 1.);
  float lodK = smoothstep(4., 1.6, cellPx);
  vec3 avgA = mix(wallA, glassA, area * .9);
  alb = mix(alb, avgA, lodK); rough = mix(rough, mix(.85, .25, area), lodK);
  emis = mix(emis, litTone(r2) * 1.7 * isLit * area, lodK);
  emis += lodK * skyR * fres * .5 * area * (1. - lit);
  float lod2 = smoothstep(1.2, .5, cellPx);
  emis = mix(emis, litTone(.3) * 1.5 * lit * area, lod2);
}
`;

const GROUND = /* glsl */`
#define NX 40
#define NZ 32
uniform float uRX[NX]; uniform float uRXW[NX]; uniform float uRZ[NZ]; uniform float uRZW[NZ];
uniform vec4 uPark[24];
varying vec3 vWPos;
${NOISE}
float zebra(float coord, float aa){ float f = abs(fract(coord / .9) - .5); return smoothstep(.25 - aa, .25 + aa, f); }
void groundSurf(out vec3 alb, out float rough, out float gls) {
  vec2 p = vWPos.xz;
  float aa = max(fwidth(p.x), fwidth(p.y)) * .8 + 1e-4;
  float n1 = fbz(p * .31), n2 = fbz(p * .045 + 17.);
  float ex = 1e4, cx = 0., wx = 0.;
  for (int i = 0; i < NX; i++) { float e = abs(p.x - uRX[i]) - uRXW[i]; if (e < ex) { ex = e; cx = uRX[i]; wx = uRXW[i]; } }
  float ez = 1e4, cz = 0., wz = 0.;
  for (int i = 0; i < NZ; i++) { float e = abs(p.y - uRZ[i]) - uRZW[i]; if (e < ez) { ez = e; cz = uRZ[i]; wz = uRZW[i]; } }
  vec3 asph = vec3(.052, .052, .058) * (.78 + .44 * n1) * mix(.9, 1.1, n2);
  float puddle = smoothstep(.57, .68, fbz(p * .065 + 3.)) * (1. - smoothstep(.0, .5, aa));
  vec3 paint = vec3(.66, .66, .63);
  alb = vec3(.23, .22, .21) * (.78 + .44 * n2) * (.9 + .2 * n1); rough = .82; gls = 0.;
  bool inX = ex < 0., inZ = ez < 0.;
  float hill = smoothstep(700., 760., p.y);
  // plazas: scramble crossings on wet asphalt, paver ring at the edge
  float dA = length(p - vec2(PAX, PAZ)), dL = length(p - vec2(PLX, PLZ));
  float inPA = step(dA, PAR), inPL = step(dL, PLR);
  if (inPA + inPL > .5) {
    alb = asph; rough = mix(.42, .05, puddle); alb *= mix(1., .55, puddle); gls = puddle;
    float m = 0.;
    vec2 q = p - vec2(0., 68.);
    float sq = max(abs(q.x), abs(q.y));
    float band = step(abs(sq - 27.), 2.6);
    m += band * (abs(q.x) > abs(q.y) ? zebra(q.y, aa / .9) : zebra(q.x, aa / .9));
    vec2 d1 = vec2(.7071, .7071), d2 = vec2(.7071, -.7071);
    float onD1 = step(abs(dot(q, d2)), 2.6) * step(abs(dot(q, d1)), 34.), onD2 = step(abs(dot(q, d1)), 2.6) * step(abs(dot(q, d2)), 34.);
    m += onD1 * zebra(dot(q, d1), aa / .9) + onD2 * zebra(dot(q, d2), aa / .9);
    vec2 r = p - vec2(66., 82.);
    float sr = max(abs(r.x), abs(r.y));
    m += step(abs(sr - 20.), 2.4) * (abs(r.x) > abs(r.y) ? zebra(r.y, aa / .9) : zebra(r.x, aa / .9)) * inPL;
    m += step(abs(dot(r, d2)), 2.4) * step(abs(dot(r, d1)), 26.) * zebra(dot(r, d1), aa / .9) * inPL;
    m += (1. - smoothstep(.1, .1 + aa, abs(p.y - 47.))) * step(.5, fract(p.x / 7.)) * step(45., abs(p.x - 20.));
    m = clamp(m, 0., 1.) * (.7 + .3 * n1) * (1. - .55 * smoothstep(.55, .85, fbz(p * 1.7)));
    alb = mix(alb, paint, m); rough = mix(rough, .5, m);
    float rim = min(abs(dA - PAR) + 1e3 * (1. - inPA), abs(dL - PLR) + 1e3 * (1. - inPL));
    if (rim < 4.5 && dA > PAR - 4.5 && dL > PLR - 4.5) {
      vec2 t = abs(fract(p / .6) - .5);
      alb = vec3(.38, .36, .34) * (.82 + .3 * hh21(floor(p / .6))) * (1. - .25 * (1. - smoothstep(.0, .06, min(t.x, t.y))));
      rough = .7; gls = 0.;
      if (rim < .25) alb = vec3(.55, .54, .52);
    }
    return;
  }
  if (inX || inZ) {
    alb = asph; rough = mix(.45, .05, puddle); alb *= mix(1., .55, puddle); gls = puddle;
    float m = 0.;
    if (inX && inZ) {
      m = 0.;
    } else if (inX) {
      float a = abs(p.x - cx);
      m += (1. - smoothstep(.07, .07 + aa, a)) * (wx > 5. ? 1. : step(.5, fract(p.y / 8.)));
      m += 1. - smoothstep(.06, .06 + aa, abs(a - (wx - .45)));
      if (wx > 5.) m += (1. - smoothstep(.06, .06 + aa, abs(a - wx * .5))) * step(.55, fract(p.y / 10.));
      if (ez > .8 && ez < 4.6) m = zebra(p.x - cx, aa / .9) * step(a, wx - .4);
      if (ez > 5.1 && ez < 5.5) m = max(m, step(a, wx - .4) * step(0., (p.x - cx) * sign(p.y - cz)));
    } else {
      float a = abs(p.y - cz);
      m += (1. - smoothstep(.07, .07 + aa, a)) * (wz > 5. ? 1. : step(.5, fract(p.x / 8.)));
      m += 1. - smoothstep(.06, .06 + aa, abs(a - (wz - .45)));
      if (wz > 5.) m += (1. - smoothstep(.06, .06 + aa, abs(a - wz * .5))) * step(.55, fract(p.x / 10.));
      if (ex > .8 && ex < 4.6) m = zebra(p.y - cz, aa / .9) * step(a, wz - .4);
      if (ex > 5.1 && ex < 5.5) m = max(m, step(a, wz - .4) * step(0., (cz - p.y) * sign(p.x - cx)));
    }
    m = clamp(m, 0., 1.) * (.68 + .32 * n1) * (1. - .55 * smoothstep(.55, .85, fbz(p * 1.7))) * (1. - smoothstep(.15, .5, aa));
    alb = mix(alb, paint, m); rough = mix(rough, .5, m);
    alb = mix(alb, vec3(.16, .2, .12) * (.7 + .5 * n1), hill * .35);
  } else {
    float e = min(ex, ez);
    if (e < SWW) {
      vec2 t = abs(fract(p / .5) - .5);
      alb = vec3(.36, .345, .33) * (.8 + .32 * hh21(floor(p / .5))) * (.85 + .3 * n1) * (1. - .22 * (1. - smoothstep(.0, .05, min(t.x, t.y))) * (1. - smoothstep(.05, .2, aa)));
      rough = .66;
      if (e < .22) alb = vec3(.5, .49, .47) * (.85 + .2 * n1);
      alb = mix(alb, vec3(.2, .22, .16), hill * .3);
    } else if (hill > 0.) {
      alb = mix(alb, vec3(.07, .11, .045) * (.7 + .6 * n2) * (.8 + .4 * n1), hill); rough = .95;
    }
  }
  for (int i = 0; i < 24; i++) {
    vec4 r = uPark[i];
    if (p.x > r.x && p.x < r.z && p.y > r.y && p.y < r.w) {
      float path = 1. - smoothstep(1.2, 1.6, min(abs(p.x - (r.x + r.z) * .5), abs(p.y - (r.y + r.w) * .5)));
      vec3 grass = vec3(.075, .13, .04) * (.7 + .6 * n1) * (.85 + .3 * n2);
      alb = mix(grass, vec3(.42, .37, .3) * (.85 + .3 * n1), path); rough = .92;
    }
  }
}
`;
const f1 = (x) => x.toFixed(2);
const GROUND_DEFS = `#define PAX ${f1(PA.c[0])}\n#define PAZ ${f1(PA.c[1])}\n#define PAR ${f1(PA.r)}\n#define PLX ${f1(PL.c[0])}\n#define PLZ ${f1(PL.c[1])}\n#define PLR ${f1(PL.r)}\n#define SWW ${f1(SW)}\n`;

function facadeMaterial(U) {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85, metalness: 0, vertexColors: true });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uSkyHor = U.uSkyHor; sh.uniforms.uSkyZen = U.uSkyZen;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 aFace;\nattribute vec4 aWin;\nattribute vec4 aExt;\nvarying vec4 vFace; varying vec4 vWin; varying vec4 vExt; varying vec3 vWPos; varying vec3 vWNor;\n')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvFace = aFace; vWin = aWin; vExt = aExt; vWPos = (modelMatrix * vec4(transformed, 1.)).xyz; vWNor = normalize(mat3(modelMatrix) * objectNormal);\n');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\n' + FACADE + '\n')
      .replace('#include <color_fragment>', '#include <color_fragment>\nvec3 fAlb; float fRough; float fMetal; vec3 fEmis; float fGls;\nfacade(diffuseColor.rgb, fAlb, fRough, fMetal, fEmis, fGls);\ndiffuseColor.rgb = fAlb;\n')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = fRough;\n')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = fMetal;\n')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
{ vec3 Vw = normalize(cameraPosition - vWPos); vec3 Nw = normalize(vWNor); vec3 Rw = reflect(-Vw, Nw);
  float fres = .22 + .78 * pow(1. - clamp(dot(Nw, Vw), 0., 1.), 3.);
  vec3 sky = mix(uSkyHor, uSkyZen, smoothstep(-.02, .55, Rw.y));
  sky = mix(vec3(.07, .06, .08), sky, smoothstep(-.14, .0, Rw.y));
  totalEmissiveRadiance += fGls * sky * fres * .5 + fEmis; }
`);
  };
  m.customProgramCacheKey = () => 'city_b_facade';
  return m;
}

function groundMaterial(U, roads, parks) {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8, metalness: 0 });
  const fill = (arr, n, pad) => { const a = new Float32Array(n).fill(pad); arr.forEach((v, i) => { if (i < n) a[i] = v; }); return a; };
  const X = { uRX: { value: fill(roads.xs.map((r) => r.c), 40, 1e5) }, uRXW: { value: fill(roads.xs.map((r) => r.hw), 40, 0) },
    uRZ: { value: fill(roads.zs.map((r) => r.c), 32, 1e5) }, uRZW: { value: fill(roads.zs.map((r) => r.hw), 32, 0) },
    uPark: { value: Array.from({ length: 24 }, (_, i) => parks[i] ? new THREE.Vector4(parks[i].x0, parks[i].z0, parks[i].x1, parks[i].z1) : new THREE.Vector4(1e5, 1e5, 1e5, 1e5)) } };
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, X);
    sh.uniforms.uSkyHor = U.uSkyHor; sh.uniforms.uSkyZen = U.uSkyZen;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWPos;\n')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWPos = (modelMatrix * vec4(transformed, 1.)).xyz;\n');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 uSkyHor; uniform vec3 uSkyZen;\n' + GROUND_DEFS + GROUND + '\n')
      .replace('#include <color_fragment>', '#include <color_fragment>\nvec3 gAlb; float gRough; float gGls; groundSurf(gAlb, gRough, gGls); diffuseColor.rgb = gAlb;\n')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = gRough;\n')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
{ vec3 Vw = normalize(cameraPosition - vWPos); vec3 Rw = reflect(-Vw, vec3(0., 1., 0.));
  float fres = pow(1. - clamp(Vw.y, 0., 1.), 4.);
  vec3 sky = mix(uSkyHor, uSkyZen, smoothstep(.0, .5, Rw.y));
  totalEmissiveRadiance += gGls * sky * (.05 + .7 * fres) * .7; }
`);
  };
  m.customProgramCacheKey = () => 'city_b_ground';
  return m;
}

// instanced signs / billboards: per-instance atlas rect (aUV), HDR brightness from the instance colour
function atlasMaterial(map) {
  const m = new THREE.MeshBasicMaterial({ map, color: 0xffffff });
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 aUV;\n')
      .replace('#include <uv_vertex>', '#include <uv_vertex>\nvMapUv = vMapUv * aUV.zw + aUV.xy;\n');
  };
  m.customProgramCacheKey = () => 'city_b_atlas';
  return m;
}
// animated LED screens: abstract anime-ad loops, a pure function of film time
function ledMaterial(U) {
  const m = new THREE.MeshBasicMaterial({ color: 0xffffff });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = U.uTime;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aSeed;\nvarying float vSeed; varying vec2 vUvL;\n')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSeed = aSeed; vUvL = uv;\n');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uTime; varying float vSeed; varying vec2 vUvL;\n' + NOISE)
      .replace('#include <map_fragment>', `#include <map_fragment>
{ vec2 q = vUvL; float s = vSeed; float tt = uTime;
  float scene = floor(mod(tt * .45 + s * 7., 3.));
  vec3 c1 = .5 + .5 * cos(6.2831 * (vec3(0., .33, .67) + s * 3.1 + q.x * .35 + tt * .12));
  vec3 c2 = .5 + .5 * cos(6.2831 * (vec3(.1, .4, .7) + s * 5.3 - q.y * .5 - tt * .2));
  vec3 col = mix(c1, c2, step(.5, fract(q.y * 2.5 - tt * .4 + s)));
  if (scene > 1.5) { float r = length((q - vec2(.5 + .25 * sin(tt * 1.3 + s * 9.), .55)) * vec2(1.8, 1.)); col = mix(vec3(1., .3, .5), vec3(1., .9, .4), smoothstep(.45, .1, r)); col = mix(col, vec3(.1, .2, .9), step(.5, fract(r * 6. - tt * 2.)) * .35); }
  else if (scene > .5) { float bar = step(.5, fract(q.x * 6. + tt * .8)); col = mix(vec3(.05, .7, 1.), vec3(1., .2, .6), bar * step(q.y, .5 + .3 * sin(q.x * 9. + tt * 3.))); }
  float txt = step(.62, vnz(vec2(floor(q.x * 22. - tt * 6.), floor(q.y * 5.)) + s * 13.)) * step(.08, q.y) * step(q.y, .22);
  col = mix(col, vec3(1.), txt);
  vec2 px = abs(fract(q * vec2(180., 100.)) - .5); float grid = smoothstep(.5, .35, max(px.x, px.y));
  float aa = max(fwidth(q.x * 180.), fwidth(q.y * 100.));
  col *= mix(.72 + .28 * grid, .86, smoothstep(.3, 1., aa));
  float edge = step(.02, q.x) * step(q.x, .98) * step(.03, q.y) * step(q.y, .97);
  diffuseColor.rgb = mix(vec3(.02), col * 2.4, edge); }
`);
  };
  m.customProgramCacheKey = () => 'city_b_led';
  return m;
}
// ------------------------------------------------------------------------------------------------ geometry builder
class GB {
  constructor() { this.n = 0; this.cap = 0; this.idx = []; this.grow(8192); }
  grow(c) {
    const ext = (a, k) => { const b = new Float32Array(c * k); if (a) b.set(a); return b; };
    this.pos = ext(this.pos, 3); this.nor = ext(this.nor, 3); this.col = ext(this.col, 3); this.fa = ext(this.fa, 4); this.wi = ext(this.wi, 4); this.ex = ext(this.ex, 4); this.cap = c;
  }
  v(x, y, z, nx, ny, nz, c, u, vv, type, P, ulen) {
    if (this.n >= this.cap) this.grow(this.cap * 2);
    const i = this.n++, i3 = i * 3, i4 = i * 4;
    this.pos[i3] = x; this.pos[i3 + 1] = y; this.pos[i3 + 2] = z; this.nor[i3] = nx; this.nor[i3 + 1] = ny; this.nor[i3 + 2] = nz;
    this.col[i3] = c.r; this.col[i3 + 1] = c.g; this.col[i3 + 2] = c.b;
    this.fa[i4] = u; this.fa[i4 + 1] = vv; this.fa[i4 + 2] = type; this.fa[i4 + 3] = P.seed;
    this.wi[i4] = P.fh; this.wi[i4 + 1] = P.bw; this.wi[i4 + 2] = P.lit; this.wi[i4 + 3] = P.gh;
    this.ex[i4] = ulen; this.ex[i4 + 1] = P.topV; this.ex[i4 + 2] = 0; this.ex[i4 + 3] = 0;
    return i;
  }
  // a triangle fan / quad, wound to face n
  face(ids, nx, ny, nz) {
    const p = this.pos, a = ids[0] * 3;
    for (let k = 1; k < ids.length - 1; k++) {
      const b = ids[k] * 3, c = ids[k + 1] * 3;
      const ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2];
      const cx = uy * vz - uz * vy, cy = uz * vx - ux * vz, cz = ux * vy - uy * vx;
      if (cx * nx + cy * ny + cz * nz >= 0) this.idx.push(ids[0], ids[k], ids[k + 1]); else this.idx.push(ids[0], ids[k + 1], ids[k]);
    }
  }
  geometry() {
    const g = new THREE.BufferGeometry(), n = this.n;
    g.setAttribute('position', new THREE.BufferAttribute(this.pos.slice(0, n * 3), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(this.nor.slice(0, n * 3), 3));
    g.setAttribute('color', new THREE.BufferAttribute(this.col.slice(0, n * 3), 3));
    g.setAttribute('aFace', new THREE.BufferAttribute(this.fa.slice(0, n * 4), 4));
    g.setAttribute('aWin', new THREE.BufferAttribute(this.wi.slice(0, n * 4), 4));
    g.setAttribute('aExt', new THREE.BufferAttribute(this.ex.slice(0, n * 4), 4));
    g.setIndex(n > 65535 ? new THREE.Uint32BufferAttribute(this.idx, 1) : new THREE.Uint16BufferAttribute(this.idx, 1));
    g.computeBoundingSphere(); g.computeBoundingBox();
    return g;
  }
}
// rect footprint (optionally chamfered), traversed so the outward normal of edge a->b is (dz, 0, -dx)
function poly(x0, z0, x1, z1, c = 0) {
  if (c <= 0.05) return [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
  return [[x0 + c, z0], [x1 - c, z0], [x1, z0 + c], [x1, z1 - c], [x1 - c, z1], [x0 + c, z1], [x0, z1 - c], [x0, z0 + c]];
}
// side walls of a prism y0..y1; typeFn(nx, nz, len) picks the facade type per face
function walls(gb, pts, y0, y1, P, typeFn, inward = false) {
  const n = pts.length;
  for (let i = 0; i < n; i++) {
    const a = pts[i], b = pts[(i + 1) % n];
    const dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz);
    if (len < 0.01) continue;
    let nx = dz / len, nz = -dx / len; if (inward) { nx = -nx; nz = -nz; }
    const type = typeFn(nx, nz, len);
    const nb = Math.max(0, Math.floor((len - 0.8) / P.bw)), ulen = nb * P.bw, off = (len - ulen) / 2;
    const c = P.col, v0 = y0 - P.baseY, v1 = y1 - P.baseY;
    const i0 = gb.v(a[0], y0, a[1], nx, 0, nz, c, -off, v0, type, P, ulen);
    const i1 = gb.v(b[0], y0, b[1], nx, 0, nz, c, len - off, v0, type, P, ulen);
    const i2 = gb.v(b[0], y1, b[1], nx, 0, nz, c, len - off, v1, type, P, ulen);
    const i3 = gb.v(a[0], y1, a[1], nx, 0, nz, c, -off, v1, type, P, ulen);
    gb.face([i0, i1, i2, i3], nx, 0, nz);
  }
}
function cap(gb, pts, y, P, c, type = 4, down = false) {
  const ny = down ? -1 : 1;
  const ids = pts.map((p) => gb.v(p[0], y, p[1], 0, ny, 0, c, p[0], p[1], type, P, 0));
  gb.face(ids, 0, ny, 0);
}
function ring(gb, outer, inner, y, P, c) {
  for (let i = 0; i < outer.length; i++) {
    const j = (i + 1) % outer.length;
    const ids = [outer[i], outer[j], inner[j], inner[i]].map((p) => gb.v(p[0], y, p[1], 0, 1, 0, c, p[0], p[1], 7, P, 0));
    gb.face(ids, 0, 1, 0);
  }
}
// a flat-roofed volume with a parapet
function volume(gb, x0, z0, x1, z1, yb, ytop, P, typeFn, chamfer = 0, roofCol) {
  const out = poly(x0, z0, x1, z1, chamfer);
  const ins = 0.32, inn = poly(x0 + ins, z0 + ins, x1 - ins, z1 - ins, Math.max(0, chamfer - ins * 0.4));
  walls(gb, out, yb, ytop, P, typeFn);
  const roofY = ytop - 1.05;
  cap(gb, inn, roofY, P, roofCol, 4);
  walls(gb, inn, roofY, ytop, P, () => 7, true);
  ring(gb, out, inn, ytop, P, P.col);
}
// a house: walls to the eaves, gable roof with overhang (ridge along the long side)
function house(gb, x0, z0, x1, z1, yb, ye, P, roofCol) {
  walls(gb, poly(x0, z0, x1, z1), yb, ye, P, () => 3);
  const alongX = (x1 - x0) >= (z1 - z0), o = 0.55, pitch = 0.45, RT = 5;
  if (alongX) {
    const zc = (z0 + z1) / 2, hw = (z1 - z0) / 2 + o, yr = ye + pitch * (hw - o) + 0.1, ya = ye - pitch * o;
    for (const s of [-1, 1]) {
      const ze = zc + s * hw, slope = Math.hypot(hw, yr - ya);
      const nrm = new THREE.Vector3(0, hw, s * (yr - ya)).normalize();
      const ids = [[x0 - o, ya, ze, 0], [x1 + o, ya, ze, 0], [x1 + o, yr, zc, slope], [x0 - o, yr, zc, slope]].map((q) => gb.v(q[0], q[1], q[2], nrm.x, nrm.y, nrm.z, roofCol, q[0] - x0, q[3], RT, P, 0));
      gb.face(ids, nrm.x, nrm.y, nrm.z);
      const lo = [[x0 - o, ya - 0.18, ze], [x1 + o, ya - 0.18, ze], [x1 + o, yr - 0.18, zc], [x0 - o, yr - 0.18, zc]].map((q) => gb.v(q[0], q[1], q[2], 0, -1, 0, P.col, 0, 0, 7, P, 0));
      gb.face(lo, -nrm.x, -nrm.y, -nrm.z);
      const fz = [[x0 - o, ya - 0.18, ze], [x1 + o, ya - 0.18, ze], [x1 + o, ya, ze], [x0 - o, ya, ze]].map((q) => gb.v(q[0], q[1], q[2], 0, 0, s, roofCol, 0, 0, 7, P, 0));
      gb.face(fz, 0, 0, s);
    }
    for (const [x, s] of [[x0, -1], [x1, 1]]) {
      const ids = [[x, ye, z0], [x, ye, z1], [x, yr, zc]].map((q) => gb.v(q[0], q[1], q[2], s, 0, 0, P.col, q[2] - z0, q[1] - P.baseY, 6, P, 0));
      gb.face(ids, s, 0, 0);
    }
  } else {
    const xc = (x0 + x1) / 2, hw = (x1 - x0) / 2 + o, yr = ye + pitch * (hw - o) + 0.1, ya = ye - pitch * o;
    for (const s of [-1, 1]) {
      const xe = xc + s * hw, slope = Math.hypot(hw, yr - ya);
      const nrm = new THREE.Vector3(s * (yr - ya), hw, 0).normalize();
      const ids = [[xe, ya, z0 - o, 0], [xe, ya, z1 + o, 0], [xc, yr, z1 + o, slope], [xc, yr, z0 - o, slope]].map((q) => gb.v(q[0], q[1], q[2], nrm.x, nrm.y, nrm.z, roofCol, q[2] - z0, q[3], RT, P, 0));
      gb.face(ids, nrm.x, nrm.y, nrm.z);
      const lo = [[xe, ya - 0.18, z0 - o], [xe, ya - 0.18, z1 + o], [xc, yr - 0.18, z1 + o], [xc, yr - 0.18, z0 - o]].map((q) => gb.v(q[0], q[1], q[2], 0, -1, 0, P.col, 0, 0, 7, P, 0));
      gb.face(lo, -nrm.x, -nrm.y, -nrm.z);
      const fz = [[xe, ya - 0.18, z0 - o], [xe, ya - 0.18, z1 + o], [xe, ya, z1 + o], [xe, ya, z0 - o]].map((q) => gb.v(q[0], q[1], q[2], s, 0, 0, roofCol, 0, 0, 7, P, 0));
      gb.face(fz, s, 0, 0);
    }
    for (const [z, s] of [[z0, -1], [z1, 1]]) {
      const ids = [[x0, ye, z], [x1, ye, z], [xc, yr, z]].map((q) => gb.v(q[0], q[1], q[2], 0, 0, s, P.col, q[0] - x0, q[1] - P.baseY, 6, P, 0));
      gb.face(ids, 0, 0, s);
    }
  }
}
// generic vertex-coloured geometry (shrine, bridges, highway, poles)
class CG {
  constructor() { this.p = []; this.n = []; this.c = []; }
  tri(a, b, c, col) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    for (const q of [a, b, c]) { this.p.push(q[0], q[1], q[2]); this.n.push(nx, ny, nz); this.c.push(col.r, col.g, col.b); }
  }
  quad(a, b, c, d, col) { this.tri(a, b, c, col); this.tri(a, c, d, col); }
  // oriented box: centre, half sizes, yaw (outward-facing triangles)
  box(cx, cy, cz, hx, hy, hz, col, yaw = 0, colTop) {
    const cs = Math.cos(yaw), sn = Math.sin(yaw);
    const P = (x, y, z) => [cx + x * cs + z * sn, cy + y, cz - x * sn + z * cs];
    const v = [P(-hx, -hy, -hz), P(hx, -hy, -hz), P(hx, hy, -hz), P(-hx, hy, -hz), P(-hx, -hy, hz), P(hx, -hy, hz), P(hx, hy, hz), P(-hx, hy, hz)];
    const ct = colTop ?? col;
    this.quad(v[0], v[3], v[2], v[1], col); this.quad(v[4], v[5], v[6], v[7], col);
    this.quad(v[0], v[4], v[7], v[3], col); this.quad(v[1], v[2], v[6], v[5], col);
    this.quad(v[3], v[7], v[6], v[2], ct); this.quad(v[0], v[1], v[5], v[4], col);
  }
  cyl(x, y0, z, r0, r1, h, col, seg = 10) {
    for (let i = 0; i < seg; i++) {
      const a = (i / seg) * Math.PI * 2, b = ((i + 1) / seg) * Math.PI * 2;
      const p0 = [x + Math.cos(a) * r0, y0, z + Math.sin(a) * r0], p1 = [x + Math.cos(b) * r0, y0, z + Math.sin(b) * r0];
      const p2 = [x + Math.cos(b) * r1, y0 + h, z + Math.sin(b) * r1], p3 = [x + Math.cos(a) * r1, y0 + h, z + Math.sin(a) * r1];
      this.quad(p0, p3, p2, p1, col);
      this.tri([x, y0 + h, z], p2, p3, col);
    }
  }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.computeBoundingSphere();
    return g;
  }
}

// ------------------------------------------------------------------------------------------------ sign atlases (canvas)
const NAMES_V = ['LUMO', 'KAITO', 'NOVA', 'SORAMI', 'VELO', 'MIRAI', 'OTTO', 'PIKO', 'TAMA', 'YUME', 'HOSHI', 'KIRA', 'MOCHI', 'AOI', 'KOBO', 'SUMI',
  'NEKO', 'TOKI', 'SAKU', 'UMI', 'RIKU', 'HANA', 'MAMO', 'IROHA', 'KUMO', 'BEPPO', 'TETSU', 'ZUKI', 'NAMI', 'KOTO', 'MEGU', 'POCO'];
const NAMES_H = ['CAFE ROKU', 'RAMEN SAI', 'KARAOKE NAMI', 'SUSHI KAI', 'BAR KOTO', 'DELI MIRA', 'HOTEL AOMARE', 'GAME ZONE', 'IZAKAYA TORA', 'PHOTO KIRA',
  'BOOKS SORA', 'DRUG HANA', 'BENTO 24', 'PACHI-PACHI', 'CURRY OTO', 'NAILS LUNA', 'GYOZA KEN', 'DENTAL AOI', 'TAKO TAKO', 'ARCADE ZEN', 'KISSA MORI',
  'UDON TAKI', 'LIVE HOUSE', 'MANGA KISSA', 'YAKITORI GEN', 'OPTIC NOVA', 'CLINIC SAKU', 'BAKERY POM', 'TEA KOMA', 'BIKE RIKU', 'HAIR MIU', 'MART MINI'];
const SIGN_BG = ['#d81e1e', '#ffd21a', '#ffffff', '#1b4fd8', '#13873f', '#f05a9a', '#ff7a12', '#16161a', '#7a2fd0', '#18b6c8'];
const SIGN_FG = { '#d81e1e': '#ffffff', '#ffd21a': '#c81414', '#ffffff': '#d81e1e', '#1b4fd8': '#ffffff', '#13873f': '#ffffff', '#f05a9a': '#ffffff', '#ff7a12': '#ffffff', '#16161a': '#ffd21a', '#7a2fd0': '#fff4a8', '#18b6c8': '#ffffff' };
function signAtlas() {
  // top half: 32 vertical signs (128x512), bottom half: 32 horizontal (512x128)
  const S = 2048, cv = document.createElement('canvas'); cv.width = cv.height = S;
  const g = cv.getContext('2d'), R = rng(77);
  g.fillStyle = '#000'; g.fillRect(0, 0, S, S);
  for (let i = 0; i < 32; i++) {
    const x = (i % 16) * 128, y = Math.floor(i / 16) * 512, bg = pick(SIGN_BG, R()), fg = SIGN_FG[bg];
    g.fillStyle = bg; g.fillRect(x + 4, y + 4, 120, 504);
    g.strokeStyle = fg; g.lineWidth = 5; g.strokeRect(x + 12, y + 12, 104, 488);
    const w = NAMES_V[i]; g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
    const fs = Math.min(86, 460 / w.length); g.font = `900 ${fs}px "Helvetica Neue", Arial, sans-serif`;
    for (let k = 0; k < w.length; k++) g.fillText(w[k], x + 64, y + 256 + (k - (w.length - 1) / 2) * fs * 1.02);
  }
  for (let i = 0; i < 32; i++) {
    const x = (i % 4) * 512, y = 1024 + Math.floor(i / 4) * 128, bg = pick(SIGN_BG, R()), fg = SIGN_FG[bg];
    g.fillStyle = bg; g.fillRect(x + 4, y + 4, 504, 120);
    g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
    const w = NAMES_H[i]; const fs = Math.min(84, 900 / w.length); g.font = `900 ${fs}px "Helvetica Neue", Arial, sans-serif`;
    g.fillText(w, x + 256, y + 66);
    g.fillRect(x + 30, y + 108, 452, 4);
  }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}
function adAtlas() {
  // 8 billboard ads (512x256 cells): gradients, a big shape, an invented word
  const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 1024;
  const g = cv.getContext('2d'), R = rng(91);
  const WORDS = ['SODA POP!', 'NOVA 5G', 'SUMMER FES', 'KIRA KIRA', 'MEGA SALE', 'UMI BEER', 'IDOL LIVE', 'RAMEN!!'];
  const GR = [['#ff5f8f', '#ffd36e'], ['#2fd2ff', '#3a3cff'], ['#ffef5a', '#ff7a1a'], ['#9b5cff', '#ff6ad5'], ['#ff2a2a', '#ffb02a'], ['#28e0a0', '#1060d0'], ['#ff8ad8', '#7a5cff'], ['#ffe08a', '#ff4a4a']];
  for (let i = 0; i < 8; i++) {
    const x = (i % 2) * 512, y = Math.floor(i / 2) * 256;
    const gr = g.createLinearGradient(x, y, x + 512, y + 256); gr.addColorStop(0, GR[i][0]); gr.addColorStop(1, GR[i][1]);
    g.fillStyle = gr; g.fillRect(x, y, 512, 256);
    g.globalAlpha = 0.35; g.fillStyle = '#ffffff';
    for (let k = 0; k < 6; k++) { g.beginPath(); g.arc(x + R() * 512, y + R() * 256, 20 + R() * 70, 0, Math.PI * 2); g.fill(); }
    g.globalAlpha = 1;
    g.fillStyle = 'rgba(255,255,255,0.9)'; g.beginPath(); g.arc(x + 400, y + 128, 80, 0, Math.PI * 2); g.fill();
    g.fillStyle = GR[i][1]; g.beginPath(); g.arc(x + 400, y + 128, 56, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#ffffff'; g.font = '900 64px "Helvetica Neue", Arial, sans-serif'; g.textAlign = 'left'; g.textBaseline = 'middle';
    g.strokeStyle = 'rgba(0,0,0,0.35)'; g.lineWidth = 8; g.strokeText(WORDS[i], x + 26, y + 110); g.fillText(WORDS[i], x + 26, y + 110);
    g.font = '700 28px "Helvetica Neue", Arial, sans-serif'; g.fillText('NOW ON  ·  2026', x + 30, y + 180);
    g.strokeStyle = '#ffffff'; g.lineWidth = 6; g.strokeRect(x + 6, y + 6, 500, 244);
  }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}
function stripeTex() {
  const cv = document.createElement('canvas'); cv.width = 64; cv.height = 256; const g = cv.getContext('2d');
  g.fillStyle = '#f2c40c'; g.fillRect(0, 0, 64, 256); g.fillStyle = '#141414';
  for (let k = -4; k < 12; k++) { g.beginPath(); g.moveTo(0, k * 32); g.lineTo(64, k * 32 - 24); g.lineTo(64, k * 32 - 8); g.lineTo(0, k * 32 + 16); g.fill(); }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
function acTex() {
  const cv = document.createElement('canvas'); cv.width = 128; cv.height = 96; const g = cv.getContext('2d');
  g.fillStyle = '#e9e7e1'; g.fillRect(0, 0, 128, 96); g.fillStyle = '#4b4d52';
  g.beginPath(); g.arc(82, 48, 32, 0, Math.PI * 2); g.fill(); g.strokeStyle = '#d9d7d1'; g.lineWidth = 2;
  for (let r = 8; r < 32; r += 6) { g.beginPath(); g.arc(82, 48, r, 0, Math.PI * 2); g.stroke(); }
  g.fillStyle = '#c9c7c1'; for (let y = 14; y < 84; y += 7) g.fillRect(10, y, 30, 3);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t;
}

// ------------------------------------------------------------------------------------------------ cameras (clearance)
async function sampleCameras(ctx) {
  const shots = [];
  const fake = { ...ctx, get: () => null };
  for (const p of ['../cam/shots.js', '../cam/shots_b.js', '../cam/shots_c.js']) {
    let mod; try { mod = await import(p); } catch (e) { continue; }
    try {
      const cam = new mod.default(fake); cam.measured = true;
      for (let i = 0; i <= 21 * 12; i++) {
        const t = i / 12; let c = null;
        try { c = cam.camera(t, state(t)); } catch (e) { c = null; }
        if (c && c.pos && c.look) shots.push({ p: c.pos, l: c.look, fov: c.fov ?? 50, shot: state(t).shot, src: p });
      }
    } catch (e) { /* unusable camera module */ }
  }
  // the film's fallback framing (used when no camera module loads)
  const FB = { A: [[-10, 1.7, 290], [-2, 30, 30], 62], A2: [[-10, 1.7, 280], [-2, 46, 30], 62], B: [[7, 47, 64], [0, 51, 30], 34], C1: [[-40, 6, 150], [0, 32, 30], 52],
    C2a: [[22, 28, 96], [0, 50, 30], 42], C2b: [[15, 28, 75], [0, 50, 30], 42], C3: [[-150, 24, 330], [35, 38, 30], 52], D: [[96, 30, 145], [62, 44, 70], 40],
    E: [[-60, 14, 70], [120, 90, -380], 52], F: [[78, 54, 112], [62, 57, 70], 30], G: [[-200, 30, 260], [60, 34, -300], 50] };
  for (const [k, v] of Object.entries(FB)) shots.push({ p: v[0], l: v[1], fov: v[2], shot: k.slice(0, 2), src: 'fallback' });
  return shots;
}
// ------------------------------------------------------------------------------------------------ the module
export default class CityB {
  constructor(ctx) {
    this.ctx = ctx;
    this.root = new THREE.Group(); this.root.name = 'city_b';
    ctx.scene.add(this.root);
    this.U = { uTime: { value: 0 }, uSkyHor: { value: new THREE.Color(1.0, 0.52, 0.42) }, uSkyZen: { value: new THREE.Color(0.20, 0.30, 0.70) } };
    this.stats = {};
  }

  async init() {
    const t0 = performance.now();
    this.cams = await sampleCameras(this.ctx);
    this.build();
    this.buildSeconds = (performance.now() - t0) / 1000;
    if (String(this.ctx.film?.opts?.test ?? '').startsWith('city_b')) console.log(`[test] city_b built in ${this.buildSeconds.toFixed(1)}s ${JSON.stringify(this.stats)}`);
  }

  update(t, S) {
    this.U.uTime.value = t;
    if (this.filler) {
      const streetMod = this.ctx.film?.mods?.street;
      this.filler.visible = !streetMod || shotAt(t).hide.includes('street');
    }
  }

  // ---------------------------------------------------------------------------------------------- layout
  build() {
    const R = rng(20261213);
    // ---- road grid. N-S roads (constant x): the lane (x = -10) and its two flanking streets are fixed
    const xs = [{ c: -34, hw: 4.5 }, { c: -10, hw: 2.75 }, { c: 14, hw: 4.5 }];
    let k = 0;
    for (let x = -34 - (58 + R() * 24); x > -700; x -= 56 + R() * 30) xs.unshift({ c: x, hw: (k++ % 3 === 1) ? 8.5 : 4.5 });
    k = 0;
    for (let x = 14 + (58 + R() * 24); x < 700; x += 56 + R() * 30) xs.push({ c: x, hw: (k++ % 3 === 0) ? 8.5 : 4.5 });
    const zs = [{ c: 47, hw: 7 }];
    k = 0;
    for (let z = 47 + 62 + R() * 10; z < 1100; z += 55 + R() * 30) zs.push({ c: z, hw: (k++ % 3 === 2) ? 8 : 4.5 });
    this.roads = { xs, zs };

    // ---- camera clearance data: unique camera positions and sightlines to the monsters
    const SUBJ = [[0, 38, 36], [0, 54, 32], [-11, 46, 30], [0, 22, 34], [0, 6, 40], [-14, 3, 52], [14, 3, 52], [62, 38, 78], [62, 58, 76], [62, 22, 76], [62, 5, 82]];
    const camPts = new Map(), rays = new Map();
    for (const c of this.cams) {
      const P = c.p, L = c.l;
      if (P[1] > 160) continue;
      const kp = P.map((v) => Math.round(v / 2) * 2).join(',');
      camPts.set(kp, P);
      const f = new THREE.Vector3(L[0] - P[0], L[1] - P[1], L[2] - P[2]).normalize();
      const half = ((c.fov ?? 50) * 0.5 + 6) * Math.PI / 180;
      for (const Q of [L, ...SUBJ]) {
        const d = new THREE.Vector3(Q[0] - P[0], Q[1] - P[1], Q[2] - P[2]); const len = d.length();
        if (len < 5 || d.normalize().dot(f) < Math.cos(half)) continue;
        const kr = kp + '|' + Q.map((v) => Math.round(v / 3) * 3).join(',');
        if (!rays.has(kr)) rays.set(kr, { P, Q, len });
      }
    }
    this.camPts = [...camPts.values()]; this.rays = [...rays.values()];
    const rayList = this.rays.map((r) => ({ px: r.P[0], py: r.P[1], pz: r.P[2], dx: r.Q[0] - r.P[0], dy: r.Q[1] - r.P[1], dz: r.Q[2] - r.P[2], len: r.len }));
    this.stats.cams = this.cams.length; this.stats.rays = rayList.length;
    // the highest a box over rect may reach without hiding a monster or swallowing a camera
    const allowed = (x0, z0, x1, z1) => {
      let h = Infinity;
      for (const P of this.camPts) {
        if (P[0] > x0 - 10 && P[0] < x1 + 10 && P[2] > z0 - 10 && P[2] < z1 + 10) h = Math.min(h, P[1] - 7);
      }
      const cxr = (x0 + x1) / 2, czr = (z0 + z1) / 2;
      for (const r of rayList) {
        const dc = Math.hypot(cxr - r.px, czr - r.pz);
        const e = 1.5 + 13 * Math.min(1, dc / r.len);
        const X0 = x0 - e, X1 = x1 + e, Z0 = z0 - e, Z1 = z1 + e;
        let s0 = 0, s1 = 1 - Math.min(0.5, 12 / r.len);
        if (Math.abs(r.dx) < 1e-6) { if (r.px < X0 || r.px > X1) continue; } else { let a = (X0 - r.px) / r.dx, b = (X1 - r.px) / r.dx; if (a > b) { const t = a; a = b; b = t; } s0 = Math.max(s0, a); s1 = Math.min(s1, b); }
        if (Math.abs(r.dz) < 1e-6) { if (r.pz < Z0 || r.pz > Z1) continue; } else { let a = (Z0 - r.pz) / r.dz, b = (Z1 - r.pz) / r.dz; if (a > b) { const t = a; a = b; b = t; } s0 = Math.max(s0, a); s1 = Math.min(s1, b); }
        if (s0 >= s1) continue;
        const y = r.py + r.dy * (r.dy >= 0 ? s0 : s1);
        h = Math.min(h, y - 2);
      }
      return h;
    };
    this.allowed = allowed;

    // ---- elevated highway path (avoids the plazas and the lane strip; crosses the wide shot's foreground)
    const HW = [[-760, 224], [-560, 218], [-380, 232], [-230, 224], [-130, 232], [-78, 262], [-64, 320], [-76, 392], [-44, 448], [40, 468], [170, 476], [310, 466], [460, 482], [610, 468], [760, 478]];
    const curve = new THREE.CatmullRomCurve3(HW.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'centripetal');
    const hwPts = curve.getSpacedPoints(420);
    this.hwPts = hwPts;
    const nearHighway = (x0, z0, x1, z1, m) => {
      for (let i = 0; i < hwPts.length; i += 2) { const p = hwPts[i]; if (p.x > x0 - m && p.x < x1 + m && p.z > z0 - m && p.z < z1 + m) return true; }
      return false;
    };
    this.nearHighway = nearHighway;

    // ---- blocks
    const bx = [{ c: -712, hw: 0 }, ...xs, { c: 712, hw: 0 }], bz = [{ c: 40 - SW, hw: 0 }, ...zs, { c: 1112, hw: 0 }];
    const blocks = [];
    for (let i = 0; i < bx.length - 1; i++) for (let j = 0; j < bz.length - 1; j++) {
      const x0 = bx[i].c + bx[i].hw + SW, x1 = bx[i + 1].c - bx[i + 1].hw - SW, z0 = bz[j].c + bz[j].hw + SW, z1 = bz[j + 1].c - bz[j + 1].hw - SW;
      if (x1 - x0 < 6 || z1 - z0 < 6) continue;
      blocks.push({ x0: Math.max(x0, -700), x1: Math.min(x1, 700), z0, z1 });
    }
    // parks: a few blocks of trees; the shrine block
    const parks = [];
    let shrineBlock = null;
    for (const b of blocks) {
      const cx = (b.x0 + b.x1) / 2, cz = (b.z0 + b.z1) / 2;
      if (!shrineBlock && cx < -60 && cx > -200 && cz > 110 && cz < 215 && !hitsLane(b.x0, b.z0, b.x1, b.z1) && !hitsPlaza(b.x0, b.z0, b.x1, b.z1, 2) && !nearHighway(b.x0, b.z0, b.x1, b.z1, 4)) { shrineBlock = b; b.park = 'shrine'; parks.push(b); continue; }
      if (cz > 700) continue;
      const r = R();
      if (r < 0.07 && Math.abs(cx) > 60 && !hitsLane(b.x0, b.z0, b.x1, b.z1) && parks.length < 22) { b.park = 'park'; parks.push(b); }
    }
    this.parks = parks;

    // ---- lots and buildings
    const lots = [];
    const split = (r, maxW, out, depth = 0) => {
      const w = r.x1 - r.x0, d = r.z1 - r.z0;
      if ((w <= maxW && d <= maxW) || depth > 9) { out.push(r); return; }
      const gap = 0.6 + R() * 1.4;
      if (w >= d) { const s = r.x0 + w * (0.32 + 0.36 * R()); split({ x0: r.x0, z0: r.z0, x1: s - gap / 2, z1: r.z1 }, maxW, out, depth + 1); split({ x0: s + gap / 2, z0: r.z0, x1: r.x1, z1: r.z1 }, maxW, out, depth + 1); }
      else { const s = r.z0 + d * (0.32 + 0.36 * R()); split({ x0: r.x0, z0: r.z0, x1: r.x1, z1: s - gap / 2 }, maxW, out, depth + 1); split({ x0: r.x0, z0: s + gap / 2, x1: r.x1, z1: r.z1 }, maxW, out, depth + 1); }
    };
    const g = (x, z, cx, cz, s) => Math.exp(-((x - cx) ** 2 + (z - cz) ** 2) / (2 * s * s));
    const coreAt = (x, z) => Math.max(g(x, z, 255, 300, 150), 0.95 * g(x, z, -330, 360, 140), 0.8 * g(x, z, 70, 560, 150), 0.75 * g(x, z, 470, 130, 120), 0.7 * g(x, z, -560, 170, 120), 0.6 * g(x, z, -150, 520, 120));
    for (const b of blocks) {
      if (b.park) continue;
      const cx = (b.x0 + b.x1) / 2, cz = (b.z0 + b.z1) / 2;
      const core = coreAt(cx, cz), hill = sstep(690, 760, cz);
      const maxW = hill > 0.5 ? 11.5 : core > 0.55 ? 36 : core > 0.25 ? 26 : 18;
      const out = []; split(b, maxW, out);
      for (const l of out) lots.push(l);
    }
    const buildings = [];
    for (const l of lots) {
      const w = l.x1 - l.x0, d = l.z1 - l.z0;
      if (w < 5 || d < 5) continue;
      if (hitsPlaza(l.x0, l.z0, l.x1, l.z1, 3) || hitsLane(l.x0, l.z0, l.x1, l.z1, 0.5)) continue;
      if (nearHighway(l.x0, l.z0, l.x1, l.z1, 13)) continue;
      const cx = (l.x0 + l.x1) / 2, cz = (l.z0 + l.z1) / 2;
      const r = R(), r2 = R(), r3 = R();
      const core = coreAt(cx, cz), hill = sstep(690, 760, cz);
      if (r3 < 0.035 && hill < 0.5) continue;                       // the odd empty lot / car park
      let kind, floors;
      const pd = plazaDist(cx, cz);
      if (hill > 0.5 || (w < 10.5 && d < 10.5 && core < 0.3 && r < 0.75 && cz > 160)) { kind = 'house'; floors = 2; }
      else {
        floors = 3 + Math.floor(Math.pow(r, 1.6) * 9) + Math.floor(core * (6 + Math.pow(r2, 1.3) * 34));
        if (cz < 210 && Math.abs(cx) > 95 && Math.abs(cx) < 520 && r2 < 0.5) floors += 8 + Math.floor(r * 12);   // waterfront hotels / towers
        if (pd < 30) floors = Math.min(floors, 9 + Math.floor(r2 * 6));
        if (floors >= 16) kind = r2 < 0.7 ? 'tower' : (cz < 230 ? 'hotel' : 'apt');
        else if (floors >= 6) kind = (r3 < 0.5 || core > 0.45) ? 'mixed' : 'apt';
        else kind = (w < 16 || d < 16) && r2 < 0.5 ? 'shop' : 'mixed';
      }
      const set = 0.4 + R() * 1.2;
      buildings.push({ kind, floors, x0: l.x0 + set, z0: l.z0 + set, x1: l.x1 - set, z1: l.z1 - set, seed: R() });
    }
    // lane filler (only shown when the street module is hidden): small houses either side of the lane
    const filler = [];
    for (const side of [[-24.4, -15.6], [-4.4, 4.4]]) {
      let z = LANE.z0 + 1.5;
      while (z < LANE.z1 - 8) {
        const d = 8 + R() * 4;
        const rz = zs.find((q) => z + d > q.c - q.hw - 1 && z < q.c + q.hw + 1);
        if (rz) { z = rz.c + rz.hw + 1.5; continue; }
        filler.push({ kind: 'house', floors: 2, x0: side[0] + R() * 0.8, x1: side[1] - R() * 0.8, z0: z, z1: z + d, seed: R(), filler: true });
        z += d + 0.8 + R() * 1.2;
      }
    }

    // ---- heights + clearance
    const finalB = [];
    for (const b of [...buildings, ...filler]) {
      const yb = Math.min(terrain(b.x0, b.z0), terrain(b.x1, b.z0), terrain(b.x0, b.z1), terrain(b.x1, b.z1)) - (b.z0 > 640 ? 0.4 : 0);
      b.baseY = yb;
      const P = { fh: 3.1, bw: 3.2, gh: 0, lit: 0.42 };
      const r = rng(Math.floor(b.seed * 1e9));
      if (b.kind === 'tower') { P.fh = 3.8; P.bw = 1.5 + r() * 0.4; P.gh = 5.2; P.lit = 0.3 + r() * 0.3; }
      else if (b.kind === 'hotel') { P.fh = 3.15; P.bw = 3.6 + r() * 0.8; P.gh = 5.0; P.lit = 0.45 + r() * 0.2; }
      else if (b.kind === 'apt') { P.fh = 2.95; P.bw = 3.4 + r() * 1.2; P.gh = r() < 0.5 ? 4.2 : 3.2; P.lit = 0.35 + r() * 0.2; }
      else if (b.kind === 'mixed') { P.fh = 3.3; P.bw = 2.4 + r() * 0.9; P.gh = 4.2; P.lit = 0.4 + r() * 0.25; }
      else if (b.kind === 'shop') { P.fh = 3.2; P.bw = 2.8; P.gh = 4.2; P.lit = 0.5; }
      else { P.fh = 2.8; P.bw = 3.0 + r() * 0.6; P.gh = 0; P.lit = 0.45; }
      let H = b.kind === 'house' ? 5.9 + r() * 0.8 : P.gh + (b.floors - (P.gh > 0 ? 1 : 0)) * P.fh + 1.05;
      const lim = b.filler ? Infinity : allowed(b.x0, b.z0, b.x1, b.z1) - yb;
      if (H > lim) {
        if (lim < 5.3) continue;
        if (b.kind === 'house') H = Math.min(H, lim - 2.6);
        else if (lim < P.gh + P.fh + 1.2) { b.kind = 'shop'; P.fh = 3.2; P.bw = 2.8; P.gh = 4.2; H = 5.25; }
        else {
          const fl = Math.max(1, Math.floor((lim - 1.05 - P.gh) / P.fh));
          H = P.gh + fl * P.fh + 1.05; b.floors = fl + (P.gh > 0 ? 1 : 0);
          if (b.kind === 'tower' && b.floors < 12) { b.kind = 'mixed'; P.fh = 3.3; P.bw = 2.6; P.gh = 4.2; H = P.gh + Math.max(1, Math.floor((lim - 5.25) / 3.3)) * 3.3 + 1.05; }
        }
        if (H < 4) continue;
      }
      b.H = H; b.P = P; b.lim = lim;
      finalB.push(b);
    }
    this.buildings = finalB;
    this.stats.buildings = finalB.length;

    this.buildBuildings(finalB);
    this.buildGround(parks);
    this.buildStreets();
    this.buildHighway();
    this.buildBridges();
    this.buildShrine(shrineBlock);
    this.buildTrees(parks, shrineBlock);
  }

  // ---------------------------------------------------------------------------------------------- buildings
  buildBuildings(list) {
    const mat = facadeMaterial(this.U);
    this.facadeMat = mat;
    const tiles = new Map(), fillGB = new GB();
    // instanced detail collectors
    const D = { slab: [], rail: [], ac: [], laundry: [], tank: [], tankLeg: [], antenna: [], sign: [], hsign: [], bill: [], billFrame: [], led: [], wallAc: [], roofBox: [], fence: [] };
    const focus = (x, z) => Math.min(Math.hypot(x + 60, z - 220), Math.hypot(x - 80, z - 140)) < 520;
    for (const b of list) {
      const key = b.filler ? null : `${Math.floor((b.x0 + 700) / TILE)},${Math.floor(b.z0 / TILE)}`;
      let gb = fillGB;
      if (key) { if (!tiles.has(key)) tiles.set(key, new GB()); gb = tiles.get(key); }
      const r = rng(Math.floor(b.seed * 1e9) + 7);
      const P = { ...b.P, seed: b.seed, baseY: b.baseY };
      const yb = b.baseY, H = b.H;
      const near = focus((b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2);
      const w = b.x1 - b.x0, d = b.z1 - b.z0;
      if (b.kind === 'house') {
        P.col = col(pick(PAL.house, r())); P.topV = 99;
        house(gb, b.x0, b.z0, b.x1, b.z1, yb, yb + H, P, col(pick(PAL.roofTile, r())));
        if (near && !b.filler && r() < 0.6) D.wallAc.push({ x: r() < 0.5 ? b.x0 - 0.2 : b.x1 + 0.2, y: yb + 0.35, z: b.z0 + d * (0.2 + 0.6 * r()), yaw: Math.PI / 2 });
        continue;
      }
      const palette = b.kind === 'tower' ? PAL.tower : b.kind === 'hotel' ? PAL.hotel : b.kind === 'apt' ? PAL.apt : PAL.mixed;
      P.col = col(pick(palette, r()));
      const roofCol = col(pick(PAL.roofFlat, r()));
      const top = yb + H;
      if (b.kind === 'tower') {
        // podium of shops, a chamfered tower above, sometimes a narrower crown
        const podH = P.gh + 3.3 * (1 + Math.floor(r() * 3)) + 1.05;
        const PP = { ...P, fh: 3.3, bw: 2.8, col: col(pick(PAL.mixed, r())), topV: podH - 1.05 };
        const inset = Math.min(w, d) * (0.12 + 0.1 * r());
        if (H > podH + 12 && Math.min(w, d) > 18) {
          volume(gb, b.x0, b.z0, b.x1, b.z1, yb, yb + podH, PP, () => 2, 0.6, roofCol);
          const tx0 = b.x0 + inset, tx1 = b.x1 - inset, tz0 = b.z0 + inset, tz1 = b.z1 - inset;
          const crown = r() < 0.5 && H > 50;
          const yC = crown ? top - (6 + r() * 10) : top;
          const PT = { ...P, gh: 0, topV: yC - 1.05 - yb };
          volume(gb, tx0, tz0, tx1, tz1, yb + podH - 1.05, yC, PT, () => 1, 1.6, roofCol);
          if (crown) { const ci = Math.min(tx1 - tx0, tz1 - tz0) * 0.16; volume(gb, tx0 + ci, tz0 + ci, tx1 - ci, tz1 - ci, yC - 1.05, top, { ...PT, topV: top - 1.05 - yb }, () => 1, 1.2, roofCol); b.roof = { x0: tx0 + ci, z0: tz0 + ci, x1: tx1 - ci, z1: tz1 - ci, y: top - 1.05 }; }
          else b.roof = { x0: tx0, z0: tz0, x1: tx1, z1: tz1, y: top - 1.05 };
        } else {
          P.topV = H - 1.05;
          volume(gb, b.x0, b.z0, b.x1, b.z1, yb, top, P, () => 1, 1.4, roofCol);
          b.roof = { x0: b.x0, z0: b.z0, x1: b.x1, z1: b.z1, y: top - 1.05 };
        }
      } else {
        P.topV = H - 1.05;
        const frontZ = b.kind === 'apt' || b.kind === 'hotel';
        const typeFn = frontZ ? (nx, nz, len) => (Math.abs(nz) > 0.7 && len > 5 ? 0 : (len > 9 ? 2 : 6)) : (nx, nz, len) => (len > 3.5 ? 2 : 6);
        const nFl = Math.floor((H - 1.05 - P.gh) / P.fh);
        const step = (b.kind !== 'hotel' && nFl >= 5 && d > 12 && r() < 0.6) ? Math.max(2, nFl - 1 - Math.floor(r() * 3)) : 0;
        const ch = b.kind === 'hotel' ? 1.2 : (r() < 0.3 ? 0.5 : 0);
        b.step = null;
        if (step) {
          // stepped top (road slant-plane setbacks): terraces on one or both street sides
          const yS = yb + P.gh + step * P.fh + 1.05, sN = r() < 0.7 ? 2.4 + r() * 2 : 0, sS = (sN === 0 || r() < 0.4) ? 2.4 + r() * 2 : 0;
          volume(gb, b.x0, b.z0, b.x1, b.z1, yb, yS, { ...P, topV: yS - 1.05 - yb }, typeFn, ch, roofCol);
          volume(gb, b.x0, b.z0 + sN, b.x1, b.z1 - sS, yS - 1.05, top, P, typeFn, 0, roofCol);
          b.roof = { x0: b.x0, z0: b.z0 + sN, x1: b.x1, z1: b.z1 - sS, y: top - 1.05 };
          b.step = { floor: step, sN, sS, y: yS - 1.05 };
          D.fence.push({ x0: b.x0 + 0.3, z0: b.z0 + 0.3, x1: b.x1 - 0.3, z1: b.z0 + sN - 0.3, y: yS }, ...(sS ? [{ x0: b.x0 + 0.3, z0: b.z1 - sS + 0.3, x1: b.x1 - 0.3, z1: b.z1 - 0.3, y: yS }] : []));
        } else {
          volume(gb, b.x0, b.z0, b.x1, b.z1, yb, top, P, typeFn, ch, roofCol);
          b.roof = { x0: b.x0, z0: b.z0, x1: b.x1, z1: b.z1, y: top - 1.05 };
        }
        // balconies on the long faces (both z faces): slab + railing per floor
        if (frontZ && near) {
          const railC = col(pick(PAL.rail, r()));
          const nUp = Math.floor((H - 1.05 - P.gh) / P.fh);
          for (const s of [-1, 1]) {
            if (w < 6) continue;
            for (let f = 0; f < nUp; f++) {
              const y = yb + P.gh + f * P.fh;
              const z = (s < 0 ? b.z0 : b.z1) + (b.step && f >= b.step.floor ? (s < 0 ? b.step.sN : -b.step.sS) : 0);
              D.slab.push({ x: (b.x0 + b.x1) / 2, y, z, yaw: s < 0 ? Math.PI : 0, sx: w - 0.7, c: P.col, bw: P.bw });
              D.rail.push({ x: (b.x0 + b.x1) / 2, y, z, yaw: s < 0 ? Math.PI : 0, sx: w - 0.7, c: railC, bw: P.bw });
              const nb = Math.floor((w - 0.8) / P.bw);
              for (let q = 0; q < nb; q++) {
                const ux = b.x0 + (w - nb * P.bw) / 2 + (q + 0.5) * P.bw;
                if (r() < 0.45) D.ac.push({ x: ux + (r() - 0.5) * P.bw * 0.5, y: y + 0.2, z: z + s * 0.75, yaw: s < 0 ? Math.PI : 0 });
                if (r() < 0.22) for (let m = 0, n = 1 + Math.floor(r() * 3); m < n; m++) D.laundry.push({ x: ux + (m - n / 2) * 0.7 + (r() - 0.5) * 0.3, y: y + 1.12, z: z + s * 1.36, yaw: s < 0 ? Math.PI : 0, c: col(pick(PAL.laundry, r())), sy: 0.6 + r() * 0.5 });
              }
            }
          }
        }
        // vertical signboards on mixed-use buildings, horizontal shop signs, wall AC units
        if ((b.kind === 'mixed' || b.kind === 'shop') && near) {
          const faces = [[b.x0, b.z0, b.x1, b.z0, 0, -1], [b.x1, b.z0, b.x1, b.z1, 1, 0], [b.x1, b.z1, b.x0, b.z1, 0, 1], [b.x0, b.z1, b.x0, b.z0, -1, 0]];
          const nUp = Math.floor((H - 1.05 - P.gh) / P.fh);
          for (const [ax, az, cx, cz, nx, nz] of faces) {
            const len = Math.hypot(cx - ax, cz - az); if (len < 6) continue;
            const tx = (cx - ax) / len, tz = (cz - az) / len, yaw = Math.atan2(nx, nz);
            if (nUp >= 2 && r() < 0.55) {
              const ns = 1 + Math.floor(r() * 2.2);
              for (let q = 0; q < ns; q++) {
                const along = q === 0 ? 0.9 : len - 0.9 - r() * len * 0.3, sh = Math.min(nUp, 2 + Math.floor(r() * 6)) * P.fh * 0.92;
                const y0 = yb + P.gh + 0.6;
                D.sign.push({ x: ax + tx * along + nx * 0.75, y: y0 + sh / 2, z: az + tz * along + nz * 0.75, yaw: yaw + Math.PI / 2, sx: 1.0 + r() * 0.35, sy: sh, cell: Math.floor(r() * 32) });
              }
            }
            if (P.gh > 3.5 && r() < 0.7) {
              const sw = Math.min(len - 1, 3 + r() * 5), at = len * (0.3 + 0.4 * r());
              D.hsign.push({ x: ax + tx * at + nx * 0.2, y: yb + P.gh - 0.7, z: az + tz * at + nz * 0.2, yaw, sx: sw, sy: sw / 4.2, cell: Math.floor(r() * 32) });
            }
            if (r() < 0.5) for (let m = 0; m < 2; m++) { const at = len * (0.15 + 0.7 * r()); D.wallAc.push({ x: ax + tx * at + nx * 0.2, y: yb + P.gh + Math.floor(r() * Math.max(1, nUp)) * P.fh + 0.4, z: az + tz * at + nz * 0.2, yaw }); }
          }
        }
      }
      // ---- roof dressing
      const rf = b.roof;
      if (!rf) continue;
      const rw = rf.x1 - rf.x0, rd = rf.z1 - rf.z0, room = this.allowed(rf.x0, rf.z0, rf.x1, rf.z1) - rf.y;
      if (rw > 8 && rd > 8 && H > 10 && room > 5) {
        // stair / lift house
        const pw = 3 + r() * 3, pd2 = 3 + r() * 2.5, px = rf.x0 + 1 + r() * (rw - pw - 2), pz = rf.z0 + 1 + r() * (rd - pd2 - 2);
        D.roofBox.push({ x: px + pw / 2, y: rf.y, z: pz + pd2 / 2, sx: pw, sy: Math.min(room - 1, 3 + r() * 1.2), sz: pd2, c: P.col });
        if (r() < 0.55) { const tx = rf.x0 + 1.5 + r() * (rw - 3), tz = rf.z0 + 1.5 + r() * (rd - 3); if (Math.abs(tx - px - pw / 2) > pw / 2 + 1.8 || Math.abs(tz - pz - pd2 / 2) > pd2 / 2 + 1.8) { const s = 0.9 + r() * 0.6; D.tank.push({ x: tx, y: rf.y + 1.3, z: tz, s }); D.tankLeg.push({ x: tx, y: rf.y, z: tz, s: s * 0.95 }); } }
        if (r() < 0.45 && room > 9) D.antenna.push({ x: px + r() * pw, y: rf.y + 3.5, z: pz + r() * pd2, h: 3 + r() * 5 });
        for (let m = 0, n = 2 + Math.floor(r() * 7); m < n; m++) D.ac.push({ x: rf.x0 + 1 + r() * (rw - 2), y: rf.y, z: rf.z0 + 1 + r() * (rd - 2), yaw: Math.floor(r() * 4) * Math.PI / 2 });
      }
      if (rw > 5 && rd > 5 && room > 3 && r() < 0.45) D.fence.push({ x0: rf.x0 + 0.1, z0: rf.z0 + 0.1, x1: rf.x1 - 0.1, z1: rf.z1 - 0.1, y: rf.y + 1.05 });
      // rooftop billboards (mostly facing inland, toward the wide shot)
      if (near && H > 12 && H < 70 && rw > 9 && r() < 0.18 && room > 12) {
        const face = r(); const yaw = face < 0.55 ? 0 : face < 0.75 ? Math.PI / 2 : face < 0.95 ? -Math.PI / 2 : Math.PI;
        const bwid = Math.min(Math.max(rw, rd) * 0.8, 8 + r() * 8), bh = bwid / 2;
        D.bill.push({ x: (rf.x0 + rf.x1) / 2, y: rf.y + 2.2 + bh / 2, z: (rf.z0 + rf.z1) / 2, yaw, sx: bwid, sy: bh, cell: Math.floor(r() * 8) });
        D.billFrame.push({ x: (rf.x0 + rf.x1) / 2, y: rf.y, z: (rf.z0 + rf.z1) / 2, yaw, sx: bwid, sy: bh });
      }
      // LED screens on the bigger buildings, facing the plazas or inland
      if (H > 22 && (b.kind === 'tower' || b.kind === 'mixed' || b.kind === 'hotel') && r() < (plazaDist((b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2) < 160 ? 0.4 : 0.08)) {
        const cx = (b.x0 + b.x1) / 2, cz = (b.z0 + b.z1) / 2;
        const toP = [-cx, 60 - cz]; const useZ = Math.abs(toP[1]) > Math.abs(toP[0]) * 0.6;
        const fsx = useZ ? 0 : Math.sign(toP[0]), fsz = useZ ? Math.sign(toP[1]) : 0;
        const face = r() < 0.55 ? { nx: fsx, nz: fsz } : { nx: 0, nz: 1 };
        const len = face.nz !== 0 ? w : d; const lw = Math.min(len * 0.75, 10 + r() * 10), lh = lw * (0.5 + r() * 0.25);
        if (H - P.gh > lh + 6) {
          const y = yb + P.gh + 3 + lh / 2 + r() * Math.max(0, H - lh - P.gh - 8);
          const x = face.nx > 0 ? b.x1 + 0.35 : face.nx < 0 ? b.x0 - 0.35 : cx, z = face.nz > 0 ? b.z1 + 0.35 : face.nz < 0 ? b.z0 - 0.35 : cz;
          D.led.push({ x, y, z, yaw: Math.atan2(face.nx, face.nz), sx: lw, sy: lh, seed: r() });
        }
      }
    }
    // merged facade meshes
    let verts = 0;
    for (const gb of tiles.values()) {
      if (!gb.n) continue;
      const m = new THREE.Mesh(gb.geometry(), mat); m.castShadow = true; m.receiveShadow = true; m.name = 'city_b-tile';
      this.root.add(m); verts += gb.n;
    }
    if (fillGB.n) { this.filler = new THREE.Mesh(fillGB.geometry(), mat); this.filler.castShadow = this.filler.receiveShadow = true; this.filler.name = 'city_b-lane-filler'; this.root.add(this.filler); }
    this.stats.verts = verts; this.stats.tiles = tiles.size;
    this.buildDetails(D);
  }

  buildDetails(D) {
    const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), S = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
    const inst = (geo, mat, list, fn, opts = {}) => {
      if (!list.length) return null;
      const m = new THREE.InstancedMesh(geo, mat, list.length);
      list.forEach((it, i) => { fn(it, i, m); m.setMatrixAt(i, M); });
      m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true;
      m.castShadow = !!opts.cast; m.receiveShadow = opts.receive ?? true; m.computeBoundingSphere(); this.root.add(m); return m;
    };
    const place = (x, y, z, yaw, sx, sy, sz) => { Q.setFromAxisAngle(UP, yaw); M.compose(V.set(x, y, z), Q, S.set(sx, sy, sz)); };
    const std = (o) => new THREE.MeshStandardMaterial({ roughness: 0.75, metalness: 0, ...o });
    // balconies: slab protrudes 1.3 m (+z local = outward), railing panel at its edge with bay dividers
    const slabG = new THREE.BoxGeometry(1, 0.2, 1.3).translate(0, 0.1, 0.65);
    inst(slabG, std({ color: 0xffffff, roughness: 0.85 }), D.slab, (it, i, m) => { place(it.x, it.y, it.z, it.yaw, it.sx, 1, 1); m.setColorAt(i, it.c.clone().multiplyScalar(0.92)); }, { cast: true });
    const railG = new THREE.BoxGeometry(1, 1.05, 0.08).translate(0, 0.72, 1.26);
    railG.setAttribute('aBay', new THREE.InstancedBufferAttribute(new Float32Array(Math.max(1, D.rail.length)).map((_, i) => D.rail[i]?.bw ?? 3), 1));
    const railM = std({ color: 0xffffff, roughness: 0.55 });
    railM.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aBay;\nvarying float vAlong; varying float vBay; varying float vH;\n')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvec4 wpR = modelMatrix * instanceMatrix * vec4(transformed, 1.); vec3 txR = normalize(instanceMatrix[0].xyz); vAlong = dot(wpR.xz, txR.xz); vBay = aBay; vH = transformed.y;\n');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vAlong; varying float vBay; varying float vH;\n')
        .replace('#include <color_fragment>', `#include <color_fragment>
{ float aa = fwidth(vAlong) + 1e-4; float f = abs(fract(vAlong / vBay + .5) - .5) * vBay;
  float div = 1. - smoothstep(.05, .05 + aa, f);
  float top = smoothstep(1.13, 1.17, vH);
  float frost = smoothstep(.3, .34, vH) * (1. - smoothstep(1.08, 1.1, vH));
  diffuseColor.rgb *= mix(1., .82, frost * .5);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.08), div * (1. - smoothstep(.4, 1., aa * 3.)));
  diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 1.15, top); }
`);
    };
    railM.customProgramCacheKey = () => 'city_b_rail';
    inst(railG, railM, D.rail, (it, i, m) => { place(it.x, it.y, it.z, it.yaw, it.sx, 1, 1); m.setColorAt(i, it.c); });
    // AC units (balconies, roofs, walls)
    const acG = new THREE.BoxGeometry(0.82, 0.62, 0.32).translate(0, 0.31, 0);
    inst(acG, std({ map: acTex(), roughness: 0.6 }), [...D.ac, ...D.wallAc], (it) => place(it.x, it.y, it.z, it.yaw, 1, 1, 1));
    // laundry
    const lauG = new THREE.PlaneGeometry(0.55, 0.75).translate(0, -0.375, 0);
    inst(lauG, std({ color: 0xffffff, roughness: 0.9, side: THREE.DoubleSide }), D.laundry, (it, i, m) => { place(it.x, it.y, it.z, it.yaw, 1, it.sy, 1); m.setColorAt(i, it.c); });
    // roof houses
    const rbG = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
    inst(rbG, std({ color: 0xffffff, roughness: 0.9 }), D.roofBox, (it, i, m) => { place(it.x, it.y, it.z, 0, it.sx, it.sy, it.sz); m.setColorAt(i, it.c.clone().multiplyScalar(0.85)); }, { cast: true });
    // water tanks on legs
    const tankG = new THREE.CylinderGeometry(1.15, 1.15, 1.9, 14).translate(0, 0.95, 0);
    inst(tankG, std({ color: 0xffffff, roughness: 0.5 }), D.tank, (it, i, m) => { place(it.x, it.y, it.z, 0, it.s, it.s, it.s); m.setColorAt(i, col(pick(['#6fa2c9', '#e9eef0', '#d8dde0', '#5d8fb8', '#c7cfd3'], Math.abs(it.x * 0.37 + it.z * 0.11) % 1))); }, { cast: true });
    const legG = new THREE.BoxGeometry(2.0, 1.3, 2.0).translate(0, 0.65, 0);
    inst(legG, std({ color: 0x55585c, roughness: 0.7, metalness: 0.3 }), D.tankLeg, (it) => place(it.x, it.y, it.z, 0, it.s, 1, it.s));
    // antennas: mast + cross bar
    const antG = new THREE.CylinderGeometry(0.05, 0.07, 1, 5).translate(0, 0.5, 0);
    const antM = std({ color: 0x2c2d30, roughness: 0.5, metalness: 0.6 });
    inst(antG, antM, D.antenna, (it) => place(it.x, it.y, it.z, 0, 1, it.h, 1));
    inst(new THREE.BoxGeometry(1.8, 0.05, 0.05), antM, D.antenna, (it) => place(it.x, it.y + it.h * 0.85, it.z, it.x, 1, 1, 1));
    // signs (atlas): vertical + horizontal, HDR-bright (lit at dusk)
    this.signTex = signAtlas(); this.adTex = adAtlas();
    const mkAtlas = (list, tex, cellUV, bright) => {
      if (!list.length) return null;
      const geo = new THREE.BoxGeometry(1, 1, 0.22);
      geo.setAttribute('aUV', new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap((it) => cellUV(it.cell))), 4));
      return inst(geo, atlasMaterial(tex), list, (it, i, mm) => { place(it.x, it.y, it.z, it.yaw, it.sx, it.sy, 1); mm.setColorAt(i, new THREE.Color(bright, bright, bright).multiplyScalar(0.8 + 0.4 * ((i * 0.618) % 1))); });
    };
    mkAtlas(D.sign, this.signTex, (c) => [(c % 16) / 16, 1 - (Math.floor(c / 16) + 1) * 0.25, 1 / 16, 0.25], 1.9);
    mkAtlas(D.hsign, this.signTex, (c) => [(c % 4) / 4, 0.5 - (Math.floor(c / 4) + 1) / 16, 0.25, 1 / 16], 1.6);
    mkAtlas(D.bill, this.adTex, (c) => [(c % 2) / 2, 1 - (Math.floor(c / 2) + 1) * 0.25, 0.5, 0.25], 1.5);
    // billboard frames: legs + a catwalk
    const fcg = new CG(), steel = col('#3a3d42');
    for (const x of [-0.42, -0.14, 0.14, 0.42]) fcg.box(x, 1.1, -0.3, 0.025, 1.1, 0.03, steel);
    fcg.box(0, 2.15, 0.25, 0.5, 0.03, 0.2, steel);
    inst(fcg.geometry(), std({ vertexColors: true, roughness: 0.6, metalness: 0.4 }), D.billFrame, (it) => place(it.x, it.y, it.z, it.yaw, it.sx, 1, 1), { cast: true });
    // roof / terrace fences: a bar pattern cut in the shader (alpha test), one panel per edge
    const fen = [];
    for (const f of D.fence) {
      const w = f.x1 - f.x0, d = f.z1 - f.z0; if (w < 1 || d < 1) continue;
      fen.push({ x: (f.x0 + f.x1) / 2, y: f.y, z: f.z0, yaw: 0, sx: w }, { x: (f.x0 + f.x1) / 2, y: f.y, z: f.z1, yaw: 0, sx: w }, { x: f.x0, y: f.y, z: (f.z0 + f.z1) / 2, yaw: Math.PI / 2, sx: d }, { x: f.x1, y: f.y, z: (f.z0 + f.z1) / 2, yaw: Math.PI / 2, sx: d });
    }
    const fenceM = std({ color: 0x5b5e63, roughness: 0.5, metalness: 0.5, side: THREE.DoubleSide });
    fenceM.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vFen;\n')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvFen = vec2((position.x + .5) * length(instanceMatrix[0].xyz), position.y);\n');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vFen;\n')
        .replace('#include <alphatest_fragment>', '{ float aa = fwidth(vFen.x) + 1e-4; float bar = 1. - smoothstep(.025, .025 + aa, abs(fract(vFen.x / .14) - .5) * .14); float rail = step(1.0, vFen.y) + step(vFen.y, .06) + (1. - step(.04, abs(vFen.y - .55))); if (max(bar * (1. - smoothstep(.05, .15, aa)) + smoothstep(.05, .15, aa) * .45, rail) < .4) discard; }\n#include <alphatest_fragment>');
    };
    fenceM.customProgramCacheKey = () => 'city_b_fence';
    inst(new THREE.PlaneGeometry(1, 1.1).translate(0, 0.55, 0), fenceM, fen, (it) => place(it.x, it.y, it.z, it.yaw, it.sx, 1, 1));
    // LED screens
    if (D.led.length) {
      const lg = new THREE.BoxGeometry(1, 1, 0.3);
      lg.setAttribute('aSeed', new THREE.InstancedBufferAttribute(new Float32Array(D.led.map((l) => l.seed)), 1));
      inst(lg, ledMaterial(this.U), D.led, (it) => place(it.x, it.y, it.z, it.yaw, it.sx, it.sy, 1));
    }
    Object.assign(this.stats, { balconies: D.slab.length, ac: D.ac.length + D.wallAc.length, laundry: D.laundry.length, signs: D.sign.length + D.hsign.length, bill: D.bill.length, led: D.led.length, tanks: D.tank.length });
  }

  // ---------------------------------------------------------------------------------------------- ground
  buildGround(parks) {
    const W = 1400, D0 = 40, D1 = 1400, cell = 5;
    const geo = new THREE.PlaneGeometry(W, D1 - D0, W / cell, (D1 - D0) / cell);
    geo.rotateX(-Math.PI / 2); geo.translate(0, 0, (D0 + D1) / 2);
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i);
      let y = terrain(x, z);
      if (x > LANE.x0 + 0.1 && x < LANE.x1 - 0.1 && z > LANE.z0 + 0.1 && z < LANE.z1 - 0.1) y = -0.08;
      p.setY(i, y);
    }
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, groundMaterial(this.U, this.roads, parks));
    m.receiveShadow = true; m.name = 'city_b-ground';
    this.root.add(m);
  }

  // ---------------------------------------------------------------------------------------------- street furniture
  buildStreets() {
    const R = rng(777);
    const { xs, zs } = this.roads;
    const lamps = [], poles = [], wires = [], signals = [], trees = [];
    const blocked = (x, z, m = 0) => hitsPlaza(x - m, z - m, x + m, z + m, 1) || hitsLane(x - m, z - m, x + m, z + m, 0.5) || this.nearHighway(x - 1, z - 1, x + 1, z + 1, 10) || this.camPts.some((P) => Math.hypot(P[0] - x, P[2] - z) < 7 && P[1] < 14);
    const crossAt = (lines, v) => lines.find((q) => Math.abs(v - q.c) < q.hw + 3.5);
    const walk = (line, isX) => {
      const a0 = isX ? 40 : -700, a1 = isX ? 1100 : 700, cross = isX ? zs : xs;
      for (const s of [-1, 1]) {
        let prevPole = null;
        for (let a = a0 + 6; a < a1 - 4; a += 2) {
          if (crossAt(cross, a)) { prevPole = null; continue; }
          const off = line.c + s * (line.hw + 0.6);
          const x = isX ? off : a, z = isX ? a : off;
          const y = terrain(x, z);
          const idx = Math.round((a - a0) / 2);
          if (idx % 14 === (s > 0 ? 0 : 7) && !blocked(x, z)) lamps.push({ x, y, z, yaw: isX ? (s > 0 ? -Math.PI / 2 : Math.PI / 2) : (s > 0 ? Math.PI : 0) });
          if (line.hw < 6 && s > 0 && idx % 16 === 3) {
            if (blocked(x, z)) { prevPole = null; continue; }
            const pole = { x: isX ? off + 0.4 : x, y, z: isX ? z : off + 0.4, yaw: isX ? 0 : Math.PI / 2, tr: R() < 0.3 };
            poles.push(pole);
            if (prevPole) wires.push([prevPole, pole]);
            prevPole = pole;
          }
          if (line.hw > 6 && idx % 6 === 2 && !blocked(x, z, 2) && z < 700) {
            const tx = isX ? line.c + s * (line.hw + 1.7) : x, tz = isX ? z : line.c + s * (line.hw + 1.7);
            const h = 7 + R() * 3;
            if (this.allowed(tx - 2, tz - 2, tx + 2, tz + 2) > h + 1) trees.push({ kind: 'street', x: tx, y, z: tz, height: h, seed: Math.floor(R() * 1000) });
          }
        }
      }
    };
    for (const l of xs) walk(l, true);
    for (const l of zs) walk(l, false);
    // signals at the corners of major crossings
    for (const lx of xs) for (const lz of zs) {
      if (!(lx.hw > 6 || lz.hw > 6) || lz.c > 700) continue;
      for (const [sx, sz] of [[-1, -1], [1, 1]]) {
        const x = lx.c + sx * (lx.hw + 1.2), z = lz.c + sz * (lz.hw + 1.2);
        if (blocked(x, z)) continue;
        signals.push({ x, y: 0, z, yaw: sz < 0 ? Math.PI : 0, g: R() < 0.5 });
        signals.push({ x, y: 0, z, yaw: sx < 0 ? -Math.PI / 2 : Math.PI / 2, g: R() < 0.5 });
      }
    }
    this.streetTrees = trees;
    const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), S = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
    const place = (x, y, z, yaw, s = 1) => { Q.setFromAxisAngle(UP, yaw); M.compose(V.set(x, y, z), Q, S.set(s, s, s)); };
    const inst = (geo, mat, list, fn, cast = false) => {
      if (!list.length) return;
      const m = new THREE.InstancedMesh(geo, mat, list.length);
      list.forEach((it, i) => { fn(it, i, m); m.setMatrixAt(i, M); });
      m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true;
      m.castShadow = cast; m.receiveShadow = true; m.computeBoundingSphere(); this.root.add(m);
    };
    // lamp: tapered pole + arm (vertex coloured), head (unlit HDR); the arm reaches over the road (local +z)
    const lg = new CG(), grey = col('#4a4d52');
    lg.cyl(0, 0, 0, 0.11, 0.07, 7.2, grey, 7); lg.box(0, 7.15, 0.55, 0.05, 0.05, 0.6, grey); lg.box(0, 7.05, 1.1, 0.2, 0.08, 0.32, col('#2a2b2e'));
    inst(lg.geometry(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.5 }), lamps, (it) => place(it.x, it.y, it.z, it.yaw), true);
    const headG = new THREE.BoxGeometry(0.34, 0.06, 0.5).translate(0, 6.98, 1.1);
    inst(headG, new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 2.1, 1.15) }), lamps, (it) => place(it.x, it.y, it.z, it.yaw));
    // utility pole: concrete shaft, cross arms, insulators; transformer cans on some; yellow/black guard at the foot
    const pg = new CG(), conc = col('#8e8a84'), dark = col('#2f3033');
    pg.cyl(0, 0, 0, 0.19, 0.13, 11.5, conc, 8);
    pg.box(0, 10.9, 0, 0.9, 0.06, 0.07, dark); pg.box(0, 10.1, 0, 0.75, 0.06, 0.07, dark); pg.box(0, 8.4, 0, 0.55, 0.05, 0.06, dark);
    for (const x of [-0.8, -0.3, 0.3, 0.8]) pg.cyl(x, 10.96, 0, 0.04, 0.04, 0.16, col('#d8d4cc'), 5);
    inst(pg.geometry(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 }), poles, (it) => place(it.x, it.y, it.z, it.yaw), true);
    const trG = new THREE.CylinderGeometry(0.32, 0.32, 1.0, 10).translate(0.45, 8.9, 0);
    inst(trG, new THREE.MeshStandardMaterial({ color: col('#8f9396'), roughness: 0.5, metalness: 0.3 }), poles.filter((p) => p.tr), (it) => place(it.x, it.y, it.z, it.yaw));
    const guardG = new THREE.CylinderGeometry(0.205, 0.205, 1.9, 10, 1, true).translate(0, 0.95, 0);
    inst(guardG, new THREE.MeshStandardMaterial({ map: stripeTex(), roughness: 0.6 }), poles.filter((p, i) => i % 2 === 0), (it) => place(it.x, it.y, it.z, it.yaw));
    // wires: sagging spans between poles (thin 3-sided tubes)
    const wp = [];
    const tube = (a, b, sag, r) => {
      const N = 10, ringP = [];
      const dx = b[0] - a[0], dz = b[2] - a[2], L = Math.hypot(dx, dz) || 1, sx = -dz / L, sz = dx / L;
      for (let i = 0; i <= N; i++) {
        const t = i / N, x = a[0] + dx * t, z = a[2] + dz * t, y = a[1] + (b[1] - a[1]) * t - 4 * sag * t * (1 - t);
        ringP.push([[x + sx * r, y, z + sz * r], [x, y + r * 1.5, z], [x - sx * r, y, z - sz * r]]);
      }
      for (let i = 0; i < N; i++) for (let k = 0; k < 3; k++) {
        const a0 = ringP[i][k], a1 = ringP[i][(k + 1) % 3], b0 = ringP[i + 1][k], b1 = ringP[i + 1][(k + 1) % 3];
        wp.push(...a0, ...b0, ...b1, ...a0, ...b1, ...a1);
      }
    };
    for (const [p0, p1] of wires) {
      const d = Math.hypot(p1.x - p0.x, p1.z - p0.z); if (d > 40) continue;
      const nrm = p0.yaw === 0 ? [1, 0] : [0, 1];
      for (const [o, h] of [[-0.8, 10.95], [0.3, 10.95], [0.8, 10.95], [-0.6, 10.12], [0.6, 10.12], [0, 8.4]]) {
        const a = [p0.x + nrm[0] * o, p0.y + h, p0.z + nrm[1] * o], b = [p1.x + nrm[0] * o, p1.y + h, p1.z + nrm[1] * o];
        tube(a, b, 0.35 + 0.25 * ((o + h) % 1), h < 9 ? 0.045 : 0.022);
      }
    }
    // service drops from poles across the street
    for (let i = 0; i < poles.length; i += 3) {
      const p = poles[i]; const o = p.yaw === 0 ? [1, 0] : [0, 1];
      const s = (i % 2 ? 1 : -1) * (7 + (i % 5));
      tube([p.x, p.y + 10.1, p.z], [p.x + o[0] * s, p.y + 6.5, p.z + o[1] * s], 0.3, 0.02);
    }
    if (wp.length) {
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(wp, 3)); g.computeVertexNormals(); g.computeBoundingSphere();
      const wm = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: 0x141416, roughness: 0.6 }));
      wm.name = 'city_b-wires'; this.root.add(wm);
    }
    // traffic signals: pole + arm over the road (local -z) + horizontal 3-lamp head facing the traffic (local +x)
    const sg = new CG();
    sg.cyl(0, 0, 0, 0.12, 0.1, 6.2, grey, 7); sg.box(0, 5.9, -2.6, 0.06, 0.06, 2.6, grey);
    sg.box(0, 5.75, -4.9, 0.18, 0.22, 0.65, col('#3c3f44'));
    inst(sg.geometry(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.4 }), signals, (it) => place(it.x, it.y, it.z, it.yaw), true);
    const lampG = new THREE.CylinderGeometry(0.12, 0.12, 0.05, 10).rotateZ(Math.PI / 2).translate(0.2, 5.75, 0);
    inst(lampG.clone().translate(0, 0, -5.3), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.2, 2.6, 1.6) }), signals.filter((s) => s.g), (it) => place(it.x, it.y, it.z, it.yaw));
    inst(lampG.clone().translate(0, 0, -4.5), new THREE.MeshBasicMaterial({ color: new THREE.Color(3.0, 0.25, 0.12) }), signals.filter((s) => !s.g), (it) => place(it.x, it.y, it.z, it.yaw));
    Object.assign(this.stats, { lamps: lamps.length, poles: poles.length, spans: wires.length, signals: signals.length });
  }

  // ---------------------------------------------------------------------------------------------- elevated highway
  buildHighway() {
    const pts = this.hwPts, cg = new CG();
    const concrete = col('#a29d95'), dark = col('#5e5b57'), asph = col('#2b2b2e'), white = col('#d8d8d2'), under = col('#6c6862');
    const deckY = (i) => 13 + 1.5 * Math.sin(i * 0.02);
    const frames = pts.map((p, i) => {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
      const tx = b.x - a.x, tz = b.z - a.z, l = Math.hypot(tx, tz) || 1;
      return { x: p.x, z: p.z, y: deckY(i), nx: tz / l, nz: -tx / l };
    });
    const at = (f, lat, h) => [f.x + f.nx * lat, f.y + h, f.z + f.nz * lat];
    // cross-section strips [lat0, h0, lat1, h1, colour]
    const SEC = [[-9.6, 0, 9.6, 0, asph], [9.6, 0, 9.6, -0.7, concrete], [9.6, -0.7, 6.2, -2.3, under], [6.2, -2.3, -6.2, -2.3, under], [-6.2, -2.3, -9.6, -0.7, under], [-9.6, -0.7, -9.6, 0, concrete],
      [-9.6, 0, -9.6, 1.1, concrete], [-9.6, 1.1, -9.1, 1.1, concrete], [-9.1, 1.1, -9.1, 0, dark], [9.1, 0, 9.1, 1.1, dark], [9.1, 1.1, 9.6, 1.1, concrete], [9.6, 1.1, 9.6, 0, concrete]];
    for (let i = 0; i < frames.length - 1; i++) {
      const f0 = frames[i], f1 = frames[i + 1];
      if (f0.x < -730 || f0.x > 730) continue;
      for (const [l0, h0, l1, h1, c] of SEC) cg.quad(at(f0, l0, h0), at(f1, l0, h0), at(f1, l1, h1), at(f0, l1, h1), c);
      if (i % 4 === 0) for (const lat of [-3.1, 3.1]) cg.quad(at(f0, lat - 0.08, 0.02), at(f1, lat - 0.08, 0.02), at(f1, lat + 0.08, 0.02), at(f0, lat + 0.08, 0.02), white);
      for (const lat of [-8.6, 8.6]) cg.quad(at(f0, lat - 0.07, 0.02), at(f1, lat - 0.07, 0.02), at(f1, lat + 0.07, 0.02), at(f0, lat + 0.07, 0.02), white);
    }
    // piers every ~30 m: column + cap beam
    const lamps = [];
    for (let i = 4; i < frames.length - 2; i += 9) {
      const f = frames[i]; if (Math.abs(f.x) > 700) continue;
      if (hitsLane(f.x - 2, f.z - 2, f.x + 2, f.z + 2) || hitsPlaza(f.x - 2, f.z - 2, f.x + 2, f.z + 2)) continue;
      const yaw = Math.atan2(f.nx, f.nz);
      cg.cyl(f.x, 0, f.z, 1.5, 1.35, f.y - 3.4, concrete, 12);
      cg.box(f.x, f.y - 2.9, f.z, 0.9, 0.65, 7.4, concrete, yaw);
    }
    for (let i = 2; i < frames.length; i += 12) { const f = frames[i]; if (Math.abs(f.x) < 700) lamps.push(f); }
    const m = new THREE.Mesh(cg.geometry(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, side: THREE.DoubleSide }));
    m.castShadow = true; m.receiveShadow = true; m.name = 'city_b-highway'; this.root.add(m);
    // highway lamps on the parapets, arms reaching over the carriageway
    const lg = new CG(), grey = col('#5a5d62');
    lg.cyl(0, 0, 0, 0.09, 0.07, 8, grey, 6); lg.box(0, 7.9, 0.6, 0.05, 0.05, 0.65, grey);
    const n = lamps.length * 2;
    const lampM = new THREE.InstancedMesh(lg.geometry(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.4 }), n);
    const headM = new THREE.InstancedMesh(new THREE.BoxGeometry(0.3, 0.07, 0.6).translate(0, 7.84, 1.2), new THREE.MeshBasicMaterial({ color: new THREE.Color(3.4, 2.3, 1.2) }), n);
    const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), ONE = new THREE.Vector3(1, 1, 1);
    lamps.forEach((f, i) => {
      for (const s of [0, 1]) {
        const lat = s ? 9.35 : -9.35;
        const yaw = Math.atan2(-f.nx * (s ? 1 : -1), -f.nz * (s ? 1 : -1));
        Q.setFromAxisAngle(UP, yaw); M.compose(new THREE.Vector3(f.x + f.nx * lat, f.y + 1.1, f.z + f.nz * lat), Q, ONE);
        lampM.setMatrixAt(i * 2 + s, M); headM.setMatrixAt(i * 2 + s, M);
      }
    });
    lampM.computeBoundingSphere(); headM.computeBoundingSphere(); this.root.add(lampM, headM);
  }

  // ---------------------------------------------------------------------------------------------- pedestrian bridges
  buildBridges() {
    const cg = new CG(), paint = col('#5f9aa0'), deck = col('#8b8a86'), rail = col('#d9e2e2');
    const { xs, zs } = this.roads;
    const spots = [];
    for (const lx of xs) if (lx.hw > 6 && Math.abs(lx.c) < 460) spots.push({ x: lx.c, z: zs[1].c + zs[1].hw + 24, alongX: true, span: lx.hw });
    for (const lz of zs.slice(1, 7)) if (lz.hw > 6) { spots.push({ x: 150, z: lz.c, alongX: false, span: lz.hw }); spots.push({ x: -240, z: lz.c, alongX: false, span: lz.hw }); }
    let n = 0;
    for (const s of spots) {
      const L = s.span + 4.5, y = 5.6;
      const ok = !hitsPlaza(s.x - L, s.z - L, s.x + L, s.z + L, 2) && !hitsLane(s.x - L, s.z - L, s.x + L, s.z + L, 2) && this.allowed(s.x - L, s.z - 3, s.x + L, s.z + 3) > 8 && !this.nearHighway(s.x - L, s.z - 3, s.x + L, s.z + 3, 6);
      if (!ok) continue;
      // deck spans the road; local x across the road
      const yaw = s.alongX ? 0 : Math.PI / 2, cs = Math.cos(yaw), sn = Math.sin(yaw);
      cg.box(s.x, y, s.z, L, 0.25, 1.6, deck, yaw, deck);
      cg.box(s.x, y - 0.45, s.z, L, 0.25, 1.7, paint, yaw);
      for (const side of [-1, 1]) {
        const ox = side * 1.55 * sn, oz = side * 1.55 * cs;
        cg.box(s.x + ox, y + 0.65, s.z + oz, L, 0.55, 0.04, rail, yaw);
        cg.box(s.x + ox, y + 1.22, s.z + oz, L, 0.04, 0.06, paint, yaw);
      }
      // stairs at both ends, running along the sidewalk
      for (const e of [-1, 1]) {
        const ex = s.x + e * (L - 0.9) * cs, ez = s.z - e * (L - 0.9) * sn;
        for (let k = 0; k < 16; k++) {
          const t = k / 16, sy = y * (1 - t) - 0.1, off = 1.9 + t * 9.5;
          cg.box(ex + off * sn, sy, ez + off * cs, 0.85, 0.12, 0.33, deck, yaw);
        }
        cg.box(ex, y / 2, ez, 0.2, y / 2, 0.2, paint, yaw);
      }
      n++;
      if (n >= 7) break;
    }
    this.stats.bridges = n;
    if (!cg.p.length) return;
    const m = new THREE.Mesh(cg.geometry(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7 }));
    m.castShadow = true; m.receiveShadow = true; m.name = 'city_b-bridges'; this.root.add(m);
  }

  // ---------------------------------------------------------------------------------------------- shrine
  buildShrine(b) {
    if (!b) return;
    const cg = new CG(), verm = col('#c8321c'), blk = col('#1c1c1e'), white = col('#efe9dc'), roof = col('#2e3b3f'), stone = col('#8f8a80'), wood = col('#6a4630');
    const cx = (b.x0 + b.x1) / 2;
    const tz = b.z0 + 4;
    const torii = (x, z, s) => {
      for (const sx of [-1, 1]) { cg.cyl(x + sx * 2.4 * s, 0, z, 0.32 * s, 0.27 * s, 6.4 * s, verm, 12); cg.cyl(x + sx * 2.4 * s, 0, z, 0.4 * s, 0.4 * s, 0.5 * s, blk, 12); }
      cg.box(x, 5.2 * s, z, 3.3 * s, 0.22 * s, 0.22 * s, verm);
      cg.box(x, 6.35 * s, z, 3.9 * s, 0.24 * s, 0.34 * s, verm);
      cg.box(x, 6.68 * s, z, 4.3 * s, 0.16 * s, 0.42 * s, blk);
      for (const sx of [-1, 1]) cg.box(x + sx * 4.25 * s, 6.82 * s, z, 0.35 * s, 0.1 * s, 0.42 * s, blk);
      cg.box(x, 5.8 * s, z, 0.25 * s, 0.45 * s, 0.12 * s, verm);
    };
    torii(cx, tz, 1.25);
    torii(cx, tz + 9, 0.9);
    for (const z of [tz + 5, tz + 14, tz + 22]) for (const sx of [-1, 1]) {
      const x = cx + sx * 3.4;
      cg.box(x, 0.3, z, 0.4, 0.3, 0.4, stone); cg.cyl(x, 0.6, z, 0.14, 0.14, 0.9, stone, 6); cg.box(x, 1.75, z, 0.38, 0.28, 0.38, white); cg.box(x, 2.15, z, 0.55, 0.12, 0.55, stone);
    }
    const hz = Math.min(b.z1 - 9, tz + 34), hw = 6, hd = 5;
    cg.box(cx, 0.45, hz, hw + 1, 0.45, hd + 1, stone);
    cg.box(cx, 2.6, hz, hw - 0.3, 1.7, hd - 0.3, white);
    for (const sx of [-1, 0, 1]) for (const sz of [-1, 1]) cg.box(cx + sx * hw * 0.9, 2.6, hz + sz * hd * 0.9, 0.2, 1.75, 0.2, wood);
    const ry = 4.3, ov = 2.2;
    const E = [[cx - hw - ov, ry, hz - hd - ov], [cx + hw + ov, ry, hz - hd - ov], [cx + hw + ov, ry, hz + hd + ov], [cx - hw - ov, ry, hz + hd + ov]];
    const Rr = [[cx - hw * 0.6, ry + 3.6, hz], [cx + hw * 0.6, ry + 3.6, hz]];
    cg.quad(E[0], Rr[0], Rr[1], E[1], roof); cg.quad(E[2], Rr[1], Rr[0], E[3], roof); cg.tri(E[1], Rr[1], E[2], roof); cg.tri(E[3], Rr[0], E[0], roof);
    const Eu = E.map((p) => [p[0], p[1] - 0.25, p[2]]);
    cg.quad(Eu[1], Eu[2], Eu[3], Eu[0], wood);
    cg.box(cx, ry + 3.7, hz, hw * 0.7, 0.18, 0.3, blk);
    cg.box(cx, 0.9 + 0.45, hz - hd - 0.6, 1.2, 0.45, 0.5, wood);
    cg.box(cx, 3.9, hz - hd - 0.25, 2.2, 0.12, 0.12, col('#d6c79a'));
    const m = new THREE.Mesh(cg.geometry(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, side: THREE.DoubleSide }));
    m.castShadow = true; m.receiveShadow = true; m.name = 'city_b-shrine'; this.root.add(m);
    this.shrine = { cx, tz, hz };
  }

  // ---------------------------------------------------------------------------------------------- trees
  buildTrees(parks, shrineBlock) {
    const R = rng(9090), list = [...this.streetTrees];
    const okTree = (x, z, h) => this.allowed(x - 2, z - 2, x + 2, z + 2) - terrain(x, z) > h;
    for (const p of parks) {
      const n = Math.floor((p.x1 - p.x0) * (p.z1 - p.z0) / (p === shrineBlock ? 70 : 110));
      for (let i = 0; i < n; i++) {
        const x = p.x0 + 2 + R() * (p.x1 - p.x0 - 4), z = p.z0 + 2 + R() * (p.z1 - p.z0 - 4);
        if (Math.abs(x - (p.x0 + p.x1) / 2) < 2.2 || Math.abs(z - (p.z0 + p.z1) / 2) < 2.2) continue;
        if (p === shrineBlock && this.shrine && Math.abs(x - this.shrine.cx) < 9 && z < this.shrine.hz + 9) continue;
        const kind = R() < 0.65 ? 'broadleaf' : R() < 0.5 ? 'street' : 'pine';
        const h = kind === 'pine' ? 5 + R() * 4 : (p === shrineBlock ? 13 + R() * 9 : 8 + R() * 6);
        if (!okTree(x, z, h)) continue;
        list.push({ kind, x, y: terrain(x, z), z, height: h, seed: Math.floor(R() * 1000) });
      }
    }
    for (const b of this.buildings) {
      if (b.kind !== 'house' || R() > 0.3 || b.filler) continue;
      const x = b.x1 + 0.8, z = b.z1 + 0.8;
      if (b.z0 > 700) list.push({ kind: 'broadleaf', x, y: terrain(x, z), z, height: 5 + R() * 4, seed: Math.floor(R() * 1000), lod: 1 });
      else if (okTree(x, z, 7)) list.push({ kind: R() < 0.5 ? 'broadleaf' : 'pine', x, y: 0, z, height: 4 + R() * 3, seed: Math.floor(R() * 1000) });
    }
    for (let i = 0; i < 1500; i++) {
      const x = -690 + R() * 1380, z = 720 + R() * 560;
      if (R() > sstep(700, 900, z) * (0.6 + 0.4 * Math.sin(x * 0.01 + z * 0.006))) continue;
      list.push({ kind: 'broadleaf', x, y: terrain(x, z) - 0.3, z, height: 8 + R() * 7, seed: Math.floor(R() * 1000), lod: 1 });
    }
    for (const it of list) if (it.lod === undefined) it.lod = Math.hypot(it.x + 40, it.z - 200) > 420 ? 1 : 0;
    const grp = scatter(list, { variants: 4, castShadow: true, receiveShadow: true });
    grp.name = 'city_b-trees'; this.root.add(grp);
    this.stats.trees = list.length;
  }
}