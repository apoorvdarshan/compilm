// Small maths shared by everything: easing, repeatable random numbers, and Blender-style coordinates.
import * as THREE from 'three';

export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const inv = (a, b, x) => (b !== a ? clamp((x - a) / (b - a)) : x >= b ? 1 : 0);
export const smooth = (t) => { t = clamp(t); return t * t * (3 - 2 * t); };
export const smoother = (t) => { t = clamp(t); return t * t * t * (t * (t * 6 - 15) + 10); };
export const easeInOut = (t) => { t = clamp(t); return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
export const easeOut = (t, p = 3) => 1 - Math.pow(1 - clamp(t), p);
export const easeIn = (t, p = 3) => Math.pow(clamp(t), p);
export const ss = (a, b, x) => smooth(inv(a, b, x));          // smoothstep between a and b

/** A repeatable random number generator (mulberry32): the same seed always gives the same film. */
export function rng(seed) {
  let a = seed >>> 0;
  const f = () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  f.range = (lo, hi) => lo + (hi - lo) * f();
  f.int = (lo, hi) => Math.floor(f.range(lo, hi + 1));
  f.pick = (arr) => arr[Math.floor(f() * arr.length)];
  f.sign = () => (f() < 0.5 ? -1 : 1);
  return f;
}

export function hash1(n) {
  n = Math.floor(n) >>> 0;
  n = ((n ^ 61) ^ (n >>> 16)) >>> 0;
  n = (n + (n << 3)) >>> 0;
  n = (n ^ (n >>> 4)) >>> 0;
  n = Math.imul(n, 0x27D4EB2D) >>> 0;
  n = (n ^ (n >>> 15)) >>> 0;
  return n / 4294967296;
}

/** Smooth 1D noise in [-1, 1]. */
export function noise1(x, seed = 0) {
  const i = Math.floor(x), f = x - i;
  const a = hash1(i * 7919 + seed * 104729), b = hash1((i + 1) * 7919 + seed * 104729);
  return (a + (b - a) * f * f * (3 - 2 * f)) * 2 - 1;
}

export function fbm1(x, seed = 0, octaves = 3) {
  let v = 0, amp = 1, freq = 1, tot = 0;
  for (let o = 0; o < octaves; o++) { v += noise1(x * freq, seed + o * 17) * amp; tot += amp; amp *= 0.5; freq *= 2.1; }
  return v / tot;
}

/** The film was first planned in Blender's axes (x east, y north, z up). Three.js has y up and z south. */
export const B = (x, y, z) => new THREE.Vector3(x, z, -y);

/** A colour written as sRGB hex, as the linear RGB vector the shaders work in. */
export function col(hex, k = 1) {
  const c = new THREE.Color(hex);
  return new THREE.Vector3(c.r * k, c.g * k, c.b * k);
}

export const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);