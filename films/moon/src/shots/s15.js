// s15 (1033-1104): straight up. The moon paddles up through a hole in the clouds, stars pop on around it, fireflies stream past the lens.
import { h, clamp, ease, lerp, range, prop, math, smooth, attr, flat, noShadow, disc, risePath, nightSky, nightGlass } from './s14.js';
const A = 1027, B = 1110;
export async function build(K) {
  K.setGlobals({ dusk: 1, glow: 1 }); const fx = K.empty('s15_fx'), rise = risePath(K), F = range(A, B, 2);
  // camera chases the moon but falls behind: D = distance below it. Image right = +X, image up = -Y.
  const D = f => 10.2 + 7.6 * ease((f - 1030) / 86), X0 = rise(1068).p[0], Y0 = rise(1068).p[1], Z0 = rise(1033).p[2];
  const mz = f => Z0 + 30 * ((f - A) / (B - A)), wig = f => Math.sin((f - 1033) / 24 * Math.PI * 2 * 1.15);
  const P = f => [0.45 * wig(f), 0.3 * Math.sin(f * 0.11), mz(f) + 0.35 * Math.abs(wig(f))];
  prop(K, 'starT', [[A, (A - 1) / 24], [B, (B - 1) / 24]]); prop(K, 'moonZ', F.map(f => [f, P(f)[2]]));
  const sky = await K.asset('sky', { set: 'hill' }); if (sky.standin) nightSky(K, fx);
  const rig = K.empty('s15_rig'); rig.location = [X0, Y0, 0]; K.key(rig, 'rotation_euler', [[A, [0, 0, -0.10]], [B, [0, 0, 0.16]]], 'LINEAR');
  const world = K.empty('s15_world'); world.location = [X0, Y0, 0]; // everything but the camera hangs here, in moon-axis coordinates
  const cam = K.cameraMove(range(A, B, 6).map(f => { const z = mz(f) - D(f); return [f, [0, -0.9, z], [0, 0, z + 10], 26]; }), 'LINEAR'); cam.parent = rig; cam.data.clip_start = 0.05;
  const camZ = f => mz(f) - D(f); nightGlass(K, 26, { r: [0.20, 0.60], inner: '#FFFFFF', tint: '#6C7CE0' });
  // moon: face turned down to us, paddling with effort, delighted when the first star lands next to its nose
  const moon = await K.asset('moon', { bubble: false }); moon.root.parent = world;
  K.key(moon.root, 'location', F.map(f => [f, P(f)])); K.key(moon.root, 'rotation_euler', F.map(f => { const lookR = ease((f - 1046) / 6) - ease((f - 1064) / 9); return [f, [1.42 + 0.05 * Math.sin(f * 0.17), 0.13 * wig(f) + 0.02, 0.30 * lookR]]; }));
  if (moon.squash) for (const f of range(A, B, 3)) moon.squash(f, 1 + 0.055 * Math.cos((f - 1033) / 24 * Math.PI * 4 * 1.15));
  if (moon.face) for (const [f, o] of [[A, { lidL: 0.15, lidR: 0.15, mouth: 0, smile: 0.6, puff: 0.6, brow: 0, blush: 0.8, lookX: 0, lookY: 0 }], [1045, { lidL: 0.1, lidR: 0.1, mouth: 0, smile: 0.5, puff: 0.7, blush: 0.8 }], [1050, { lidL: 0, lidR: 0, mouth: 0.55, smile: 0.2, puff: 0, brow: 1, blush: 0.9, lookX: 0.9, lookY: 0.2 }], [1060, { lidL: 0, lidR: 0, mouth: 0.45, smile: 0.5, puff: 0, brow: 0.8, blush: 1, lookX: 0.8, lookY: 0.3 }], [1068, { lidL: 0.7, lidR: 0.7, mouth: 0.3, smile: 1, puff: 0.2, blush: 1 }], [1074, { lidL: 0, lidR: 0, mouth: 0.35, smile: 1, puff: 0.1, brow: 0.5, blush: 1, lookX: -0.4, lookY: 0.4 }], [B, { lidL: 0.05, lidR: 0.05, mouth: 0.3, smile: 1, puff: 0.1, blush: 1 }]]) moon.face(f, o);
  // warm-white fill from below so its face stays the brightest thing in the frame
  const fill = K.lamp('s15_fill', [0, 0, 0], { energy: 2500, color: '#FFF4DC', size: 2 }, world); fill.data.use_shadow = false; K.key(fill, 'location', F.map(f => { const p = P(f); return [f, [p[0] - 3, p[1] - 4, p[2] - 8.5]]; }));
  // the rope: runs from the moon down past the lens and out of frame, a quiet plant for the next shot
  const rp = [], RN = 60; for (let i = 0; i <= RN; i++) { const u = i / RN, k = ease(u * 5); rp.push([lerp(0.35, 1.25, k) + 0.16 * Math.sin(u * 26) * k, lerp(2.75, 0.95, ease(u * 2.2)) + 0.12 * Math.sin(u * 21 + 1) * k, -0.5 - 24 * u ** 1.15]); }
  const rm = K.toon(['#FFD79A', '#D98F55'], { name: 's15_ropem', nightTint: 0.12, at: 0.0, rim: 0.3, rimColor: '#FFF0C8' }), rope = K.tube('s15_rope', rp, 0.058, rm, world), knot = K.sphere('s15_knot', 0.2, rm, world, 20, 12, [1.2, 1, 0.9]);
  K.key(rope, 'location', F.map(f => { const p = P(f); return [f, [p[0] * 0.8, p[1] * 0.8, p[2]]]; })); K.key(knot, 'location', F.map(f => { const p = P(f); return [f, [p[0] * 0.8 + 0.35, p[1] * 0.8 + 2.75, p[2] - 0.6]]; })); K.key(rope, 'rotation_euler', F.map(f => [f, [0, 0.014 * Math.sin(f * 0.16), 0]]));
  // clouds: a ring of chunky cel puffs lit by the moon as it passes, sliding open and streaming down past us
  const cm = flat(K, 's15_cloud', nt => { const g = nt.nodes.new('ShaderNodeNewGeometry'), cx = nt.nodes.new('ShaderNodeCombineXYZ'); cx.inputs[0].default_value = X0; cx.inputs[1].default_value = Y0; nt.links.new(K.globalNode(nt, 'moonZ'), cx.inputs[2]);
    const v = (op, a, b) => { const n = nt.nodes.new('ShaderNodeVectorMath'); n.operation = op; nt.links.new(a, n.inputs[0]); if (b) nt.links.new(b, n.inputs[1]); return n; }; const to = v('SUBTRACT', cx.outputs[0], g.outputs.get('Position')).outputs.get('Vector'), dist = v('LENGTH', to).outputs.get('Value'), dot = v('DOT_PRODUCT', v('NORMALIZE', to).outputs.get('Vector'), g.outputs.get('Normal')).outputs.get('Value');
    const near = math(nt, 'SUBTRACT', 1, smooth(nt, dist, 7, 24)); let c = K.mixRGB(nt, 'MIX', smooth(nt, dot, -0.32, -0.22), K.hex('#3249B8'), K.hex('#4F6DDC')); c = K.mixRGB(nt, 'MIX', smooth(nt, dot, 0.46, 0.72), c, K.mixRGB(nt, 'MIX', near, K.hex('#6C8CF0'), K.hex('#C3CEFF'))); return [c, 1]; });
  for (let c = 0; c < 12; c++) { const a = c * 2.4 + 0.4 * h(c, 1), big = 1 + 0.8 * h(c, 2), R = 7.2 + 5.5 * h(c, 3), z = Z0 + 0.5 + 1.9 * c, sx = Math.cos(a), sy = Math.sin(a) * 1.55; const vs = [], fs = [];
    const puffs = 7; for (let p = 0; p < puffs; p++) { const t = p / (puffs - 1) - 0.5, r = big * (1.55 - 2.1 * Math.abs(t) + 0.5 * h(c * 9 + p, 4)), o = [t * 6.4 * big * -Math.sin(a), t * 6.4 * big * Math.cos(a), 0.7 * (h(c * 9 + p, 5) - 0.5)], b = vs.length, S = 22, Q = 11;
      for (let i = 0; i <= Q; i++) for (let j = 0; j < S; j++) { const u = Math.PI * i / Q, w = 2 * Math.PI * j / S; vs.push([o[0] + r * Math.sin(u) * Math.cos(w), o[1] + r * Math.sin(u) * Math.sin(w), o[2] + r * 0.72 * Math.cos(u)]); } for (let i = 0; i < Q; i++) for (let j = 0; j < S; j++) fs.push([b + i * S + j, b + (i + 1) * S + j, b + (i + 1) * S + (j + 1) % S, b + i * S + (j + 1) % S]); }
    const o = noShadow(K.mesh('s15_cloud' + c, vs, fs, cm, world)); K.key(o, 'location', [[A, [sx * (R - 1.6), sy * (R - 1.6), z]], [1064, [sx * (R + 0.4), sy * (R + 0.4), z]], [B, [sx * (R + 1.6), sy * (R + 1.6), z]]]); }
  // blue bloom behind the moon keeps the zenith luminous, plus slow rays
  const bloom = disc(K, 's15_bloom', '#4F7CFF', 0.32, world, 1.3); bloom.scale = [40, 40, 1]; K.key(bloom, 'location', F.map(f => { const p = P(f); return [f, [p[0], p[1], p[2] + 9]]; }));
  await K.asset('nightfx', { fx: ['moonbeams'], moon: moon.root, radius: 17, power: 0.45 });
  stars(K, rig, camZ, F); flies(K, world, camZ, P);
}
// Sparkles on a dome that travels with the camera; each vertex knows its star's switch-on time, hue and distance from the star's centre.
function stars(K, parent, camZ, F) { const vs = [], fs = [], on = [], hue = [], rad = [], ph = []; const T0 = 42.95, R = 600;
  const add = (th, a, size, t, hu, pts = 4) => { const d = [Math.sin(th) * Math.cos(a), Math.sin(th) * Math.sin(a), Math.cos(th)], u = [Math.cos(th) * Math.cos(a), Math.cos(th) * Math.sin(a), -Math.sin(th)], w = [-Math.sin(a), Math.cos(a), 0], b = vs.length, rot = 0.25 - a, n = pts * 2; const p0 = d.map(x => x * R); const put = (p, r) => { vs.push(p); on.push(t); hue.push(hu); rad.push(r); ph.push(h(b, 7) * 6.283); }; put(p0, 0);
    for (let k = 0; k < n; k++) { const s = R * size * (k % 2 ? 0.30 : 1), q = rot + Math.PI * k / pts; put(p0.map((x, i) => x + s * (Math.cos(q) * u[i] + Math.sin(q) * w[i])), 1); fs.push([b, b + 1 + k, b + 1 + (k + 1) % n]); } };
  for (let i = 0; i < 900; i++) { const th = 0.10 + 0.72 * Math.sqrt(h(i, 11)), a = 6.283 * h(i, 12), s = 0.0035 + 0.010 * h(i, 13) ** 3; add(th, a, s, T0 + 1.9 * (th / 0.8) ** 0.9 + 0.25 * h(i, 14), h(i, 15)); }
  // hero stars, one after another around the moon (angle in the picture, 0 = right, anticlockwise)
  [[0.335, 0.25, 0.050, 43.2], [0.40, 2.7, 0.040, 43.35], [0.45, 1.25, 0.046, 43.6], [0.37, 3.9, 0.036, 43.85], [0.50, 1.85, 0.052, 44.05], [0.42, 5.3, 0.044, 44.25], [0.29, 2.2, 0.030, 44.4], [0.56, 4.45, 0.052, 44.55], [0.27, 5.75, 0.028, 44.7], [0.30, 0.95, 0.032, 44.85], [0.58, 5.0, 0.040, 45.0]].forEach(([th, a, s, t], i) => add(th, -a, s, t, (i % 3) / 2.2));
  const m = flat(K, 's15_star', nt => { const t = math(nt, 'SUBTRACT', K.globalNode(nt, 'starT'), attr(nt, 'on')), up = smooth(nt, t, 0, 0.10), pop = math(nt, 'SUBTRACT', 1, smooth(nt, t, 0.08, 0.40)); const size = math(nt, 'MULTIPLY', up, math(nt, 'ADD', 0.66, math(nt, 'MULTIPLY', pop, 0.34)));
    const tw = math(nt, 'ADD', 0.88, math(nt, 'MULTIPLY', 0.14, math(nt, 'SINE', math(nt, 'ADD', math(nt, 'MULTIPLY', K.globalNode(nt, 'starT'), 9), attr(nt, 'ph'))))); const k = math(nt, 'SUBTRACT', 1, math(nt, 'DIVIDE', attr(nt, 'rad'), math(nt, 'ADD', size, 0.001)), null, true);
    const c = K.mixRGB(nt, 'MIX', attr(nt, 'hue'), K.hex('#FFF0C2'), K.hex('#CFE4FF')); return [c, math(nt, 'MULTIPLY', math(nt, 'MULTIPLY', math(nt, 'POWER', k, 0.8), 2.6), tw)]; }, { add: true });
  const ob = noShadow(K.mesh('s15_stars', vs, fs, m, parent, false)); for (const [n, v] of [['on', on], ['hue', hue], ['rad', rad], ['ph', ph]]) { const a = ob.data.attributes.new({ name: n, type: 'FLOAT', domain: 'POINT' }); a.data.foreach_set('value', new Float32Array(v)); }
  K.key(ob, 'location', F.map(f => [f, [0, -0.9, camZ(f)]]), 'LINEAR'); }
// Fireflies overtake the lens from the frame edges and shrink towards the moon.
function flies(K, parent, camZ, P) { const core = K.glowMat('#FFF9B0', 1.3, 's15_fly'); const N = 44; for (let i = 0; i < N; i++) { const a = 6.283 * h(i, 21), r = 0.55 + 2.7 * h(i, 22), t0 = A - 40 + 118 * (i + h(i, 23)) / N, v = 0.11 + 0.10 * h(i, 24), s = (0.028 + 0.026 * h(i, 25)) * (i % 6 ? 1 : 1.7); const g = K.empty('s15_fly' + i, parent);
    const c = noShadow(K.sphere('s15_flyc' + i, s, core, g, 12, 8)), d = disc(K, 's15_flyd' + i, '#D9FF3D', 0.95, g, 1.9, null, 'mix'); d.scale = [s * 7, s * 7, 1]; d.location = [0, 0, -s]; const at = f => { const u = f - t0; return [r * Math.cos(a) + 0.16 * Math.sin(u * 0.13 + i), -0.9 + 1.5 * r * Math.sin(a) + 0.16 * Math.sin(u * 0.17 + i * 2), camZ(f) + v * u]; };
    // breathe, and go out before drifting across the moon's face
    const vis = f => { const q = at(f), p = P(f), dz = q[2] - camZ(f), dm = p[2] - camZ(f); if (dz < 0.2) return 1; const X = q[0] / dz - p[0] / dm, Y = (q[1] + 0.9) / dz - (p[1] + 0.9) / dm; return Math.max(0.001, ease((Math.hypot(X, Y) - 3.3 / dm) / 0.05)); };
    K.key(g, 'location', range(A, B, 4).map(f => [f, at(f)])); K.key(g, 'scale', range(A, B, 3).map(f => { const k = (0.75 + 0.35 * Math.sin(f * 0.21 + i * 1.7)) * vis(f); return [f, [k, k, k]]; })); } }
