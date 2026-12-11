// The cameras: one for each shot. Every position, aim, lens and focus is a function of film time.
import * as THREE from 'three';
import { B, inv, smooth, lerp, easeInOut, fbm1 } from './util.js';
import { TREE as T } from './city.js';
import { KEY1, KEY2, keyPos } from './paths.js';
import { heightAt } from './tree.js';
import { year } from './story.js';

const hand = (t, amp, seed, freq = 0.5) => new THREE.Vector3(fbm1(t * freq, seed) * amp, fbm1(t * freq, seed + 9) * amp * 0.6, -fbm1(t * freq, seed + 5) * amp);
const P = (x, y, z) => B(x, y, z);                       // a place, written in the plan's axes (x east, y north, z up)
const O = (x, y, z) => T.clone().add(B(x, y, z));        // a place measured from the foot of the tree
const mix = (a, b, u) => a.clone().lerp(b, u);

/** What each shot needs: where the camera is, what it looks at, the lens (mm), how far it focuses, the f-stop,
 *  and how wide an area the sun's shadows must cover. */
export const CAMS = {
  S1_street(t) {            // down the east street at eye height, slowly, towards the junction
    const u = smooth(inv(0, 7, t));
    return { pos: mix(P(62, -2.6, 1.55), P(50, -2.9, 1.65), u).add(hand(t, 0.02, 1)), tgt: O(2, 1.5, 6), lens: 32, focus: 40, fstop: 8, shadow: 55, shadowFar: 300 };
  },
  S2_fall(t) {              // with the falling key: from under it, the wing turning against the sky, then up and over as it comes down on the paving
    const p = keyPos(KEY1, t), land = smooth(inv(10.6, 12.2, t));
    const el = (t < 10.8 ? lerp(-62, -30, smooth(inv(7.0, 10.8, t))) : lerp(-30, 24, smooth(inv(10.8, 12.0, t)))) * Math.PI / 180, az = lerp(0.55, -0.3, inv(7, 12.2, t)), dist = lerp(0.5, 0.38, land);
    const pos = p.clone().add(new THREE.Vector3(Math.cos(az) * Math.cos(el), Math.sin(el), Math.sin(az) * Math.cos(el)).multiplyScalar(dist)).add(hand(t, 0.004, 2, 1.0));
    pos.y = Math.max(pos.y, T.y + 0.028);
    return { pos, tgt: p, lens: 85, focus: p.distanceTo(pos), fstop: 14, shadow: 1.6, shadowAt: p, shadowFar: 160, near: 0.002, more: 2, shutter: 0.3 };
  },
  S3_sprout(t) {            // low at the crack, looking down the street into the light: the seed splits and the first leaves open
    const u = smooth(inv(13, 22, t)), v = smooth(inv(15, 22, t));
    const pos = mix(O(-0.5, -0.12, 0.085), O(-0.76, -0.2, 0.135), u), tgt = mix(O(0, 0, 0.045), O(0, 0, 0.1), v);
    return { pos, tgt, lens: 50, focus: tgt.distanceTo(pos), fstop: 11, shadow: 2.6, shadowFar: 150, near: 0.002, more: 1.5 };
  },
  S4_seasons(t) {           // a little back and low, the street running away behind it: the sapling through its years
    const u = smooth(inv(22, 30, t)), h = heightAt(year(t));
    const pos = mix(O(-1.15, -0.45, 0.2), O(-2.9, -1.1, 0.8), u).add(hand(t, 0.01, 4)), tgt = O(0, 0, 0.04 + h * 0.56);
    return { pos, tgt, lens: 35, focus: tgt.distanceTo(pos), fstop: 11, shadow: 9, shadowFar: 180, shutter: 0.2, more: 2, ink: 48 };      // (a short shutter, twice the sub-frames and ink in every one: each autumn's leaves come down fast, and should still be leaves)
  },
  S5_growth(t) {            // from along the sidewalk, the low sun behind us: the decades raise it into a tree, past the lamp post beside it
    const u = smooth(inv(30, 36, t)), h = heightAt(year(t));
    const pos = mix(O(-6, -1.0, 0.9), O(-14.5, -1.45, 1.5), u), tgt = O(0, 0, 0.3 + h * 0.52);
    return { pos, tgt, lens: 24, focus: tgt.distanceTo(pos), fstop: 9, shadow: 32, shadowFar: 240 };
  },
  S6_storm(t) {             // the storm: from the south-east corner, the tree thrashing against the last light
    const u = smooth(inv(36, 42, t));
    return { pos: mix(P(8.5, -13.5, 1.8), P(7.6, -12.6, 1.9), u).add(hand(t, 0.03, 6, 2.0)), tgt: O(-1.5, 1, 6.5), lens: 24, focus: 20, fstop: 8, shadow: 45, shadowFar: 260 };
  },
  S7_tower(t, ctx) {        // further back: the tower beyond the tree gives way
    const u = smooth(inv(42, 48, t));
    return { pos: mix(P(4.5, -30, 2.4), P(4, -28.5, 2.6), u).add(hand(t, 0.04, 7, 2.0)), tgt: mix(O(0, 0, 7), ctx.fallBase.clone().add(new THREE.Vector3(0, 20, 0)), 0.6), lens: 24, focus: 30, fstop: 8, shadow: 75, shadowFar: 320 };
  },
  S8_ages(t) {              // the centuries: rising up and back over the junction
    const u = easeInOut(inv(48, 64, t)), h = 1 - Math.pow(1 - inv(48, 64, t), 2);
    return { pos: P(12 + 50 * u, -1.5 - 1.5 * u, 3 + 63 * h), tgt: mix(O(0, 0, 5), O(-4, 2, 0), u), lens: lerp(26, 22, u), focus: 60, fstop: 11, shadow: 110, shadowFar: 460 };
  },
  S9_forest(t) {            // a thousand years on: down the old street, the giant in the morning sun, the lamp post in its bark
    const u = smooth(inv(64, 76, t));
    const pos = mix(O(3.2, 17, 1.35), O(2.3, 14.3, 1.7), u).add(hand(t, 0.01, 9));
    return { pos, tgt: O(-0.4, 0, 5.8 + 1.3 * u), lens: 21, focus: pos.distanceTo(T), fstop: 9, shadow: 40, shadowAt: T, shadowFar: 240 };
  },
  S10_key(t) {              // in the gold crown: a new key lets go and spins down through the light (seen from under it, the crown behind)
    const p = keyPos(KEY2, t), pos = p.clone().add(new THREE.Vector3(0.42, -0.42, 0.38)).add(hand(t, 0.004, 10, 1.0));
    return { pos, tgt: p, lens: 80, focus: p.distanceTo(pos), fstop: 16, shadow: 1.6, shadowAt: p, shadowFar: 200, near: 0.002, more: 2, shutter: 0.3 };
  },
  S11_title() { return { pos: new THREE.Vector3(0, 1000, 0), tgt: new THREE.Vector3(0, 1000, -10), lens: 50, focus: 10, fstop: 16, shadow: 10 }; },
};