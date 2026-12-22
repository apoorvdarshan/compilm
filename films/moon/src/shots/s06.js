// s06 (313-408): the moon heaves itself over, flops on its back, grumbles, and tucks itself in with the pond.
// Opens on the end of s05 (notes/s05.md): moon (0, 9, 1.7) on its cheek, girl and scooter on the road below it, frog on top, her pole lying where it fell.
import { evening } from './s01.js';
import { restingPole } from './s05.js';
const TAU = Math.PI * 2, deg = d => d * Math.PI / 180;
const rnd = i => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const ease = t => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
// the film's snore clock, as in s01 and s05: lungs 0..1
const fill = f => { const u = ((((f - 1) / 24 - 0.4) % 2.6) + 2.6) % 2.6; return u < 1.2 ? ease(u / 1.2) : 1 - ease((u - 1.2) / 1.4 * 1.05); };

export async function build(K) {
  const { fr, CUES } = K.story, A = 307, Z = 414, R0 = fr(CUES.roll_start), R1 = fr(CUES.roll_end), B = fr(CUES.blanket); // 318, 356, 371
  const HEAVE = R0 + 8, TOP = R0 + 20, FLOP = R1 - 8;
  const call = (o, fn, ...a) => { if (o && typeof o[fn] === 'function') { try { o[fn](...a); } catch (e) { K.problems.push(`s06 ${fn}: ${String(e.message || e).slice(0, 160)}`); } } };
  const set = await K.asset('paddy_set', { shot: 's06' });

  // ---- moon. rows: frame, x, y, z, tilt back (deg), roll (deg), squash
  const moon = await K.asset('moon', { bubble: 'manual', breathe: true }), m = moon.root, z0 = f => 1.7 + 0.05 * (2.4 * fill(f) - 1.2);
  const M = [[A, 0, 9, z0(A), 0, 75, 1], [313, 0, 9, z0(313), 0, 75, 1], [R0, 0, 9, z0(R0), 0, 75, 1], [HEAVE, 0.42, 9.05, 1.42, 7, 90, 0.85], [TOP, 0.05, 9, 2.5, -8, 36, 1.1], [TOP + 4, -0.05, 8.95, 2.42, -22, 14, 1.07],
    [FLOP, -0.12, 8.9, 1.4, -44, -15, 0.8], [FLOP + 5, 0.08, 9, 1.95, -36, 7, 1.08], [R1 + 3, 0.05, 9, 1.62, -43, -4, 0.96], [R1 + 8, 0, 9, 1.72, -42, 1, 1.01],
    [B - 7, 0, 9, 1.7, -41, 3, 1], [B - 1, 0, 9, 1.74, -39, 0, 1.03], [B + 6, 0, 9, 1.64, -44, -4, 0.95], [B + 12, 0, 9, 1.72, -41, 4, 1.02], [B + 19, 0, 9, 1.67, -42, -4, 0.98], [B + 26, 0, 9, 1.71, -42, 3, 1.01], [B + 34, 0, 9, 1.68, -42, 0, 0.99], [Z, 0, 9, 1.71, -42, 1, 1.01]];
  K.key(m, 'location', M.map(r => [r[0], [r[1], r[2], r[3]]])); K.key(m, 'rotation_euler', M.map(r => [r[0], [deg(r[4]), deg(r[5]), 0]])); for (const r of M) call(moon, 'squash', r[0], r[6], deg(r[5]));
  const F = (f, v) => call(moon, 'face', f, { lidL: 1, lidR: 1, mouth: 0.05, smile: 0, puff: 0.15, brow: 0, blush: 0.8, ...v });
  F(A, { mouth: 0.1 + 0.34 * fill(A), smile: 0.15 }); F(R0, { mouth: 0.11, smile: 0.1 }); F(HEAVE, { mouth: 0, brow: -1, smile: -0.9, puff: 0.9 }); F(TOP, { mouth: 0.3, brow: -0.9, smile: -0.8, puff: 0.5 });
  F(FLOP, { mouth: 0.6, brow: 0.7, smile: -0.2 }); F(FLOP + 5, { mouth: 0, brow: -1, smile: -1, puff: 1 }); F(R1 + 1, { mouth: 0.25, brow: -1, smile: -1, puff: 0.5 }); F(R1 + 4, { mouth: 0, brow: -1, smile: -1, puff: 1 }); // grumble grumble
  F(R1 + 7, { mouth: 0.22, brow: -1, smile: -1, puff: 0.5 }); F(B - 5, { mouth: 0, brow: -1, smile: -1, puff: 0.9 }); F(B, { mouth: 0, brow: -0.8, smile: -0.6, puff: 0.8 });
  F(B + 10, { mouth: 0, brow: 0.3, smile: 0.6, puff: 0.5, blush: 1 }); F(B + 17, { mouth: 0, brow: 0.6, smile: 1, puff: 0.6, blush: 1 }); F(B + 27, { mouth: 0.12, brow: 0.3, smile: 0.9, puff: 0.25, blush: 1 }); F(Z, { mouth: 0.03, brow: 0.3, smile: 1, puff: 0.5, blush: 1 });
  { const g = K.D.objects.get('moon_bubble_grp'); if (g) g.location.x += 0.26; } // size and place as at the end of s05, then it swells and pops
  for (const [f, v] of [[A, 0.3 + 0.24 * (1 - fill(A))], [313, 0.3 + 0.24 * (1 - fill(313))], [R0, 0.56], [HEAVE - 2, 1.05], [HEAVE - 1, 0.001], [Z, 0.001]]) call(moon, 'bubble', f, v);
  if (set.water) for (const [f, x, a] of [[A, 0, 1], [R0, 0, 1], [HEAVE, 0.42, 1], [FLOP, -0.12, 1], [B - 8, 0, 1], [B + 2, 0, 0], [Z, 0, 0]]) call(set.water, 'contact', f, x, 9, 2.47, a);

  // ---- blanket: agent 25's own gag plays on CUES.blanket (failed tug 14.9, yank 15.4, over the mouth 15.8, settles 16.4).
  // Its hem stands proud of the water while it waits, so it stays sunk until the first tug.
  const bl = await K.asset('blanket', { moon: [0, 9, 1.7], elev: 42 }); K.key(bl.root, 'location', [[A, [0, 0, -1]], [B - 15, [0, 0, -1]], [B - 14, [0, 0, -0.5]], [B - 8, [0, 0, 0]], [Z, [0, 0, 0]]], 'LINEAR');
  for (let i = 13; i < 30; i += 2) { const o = K.D.objects.get('blanket_bead' + i); if (o) o.hide_render = true; } // fewer flung drops in front of the face

  // ---- frog: stays on top the whole way, hangs in the air for a beat when the moon drops away, lands without comment
  const frog = await K.asset('frog'), fg = frog.root; fg.scale = [1.5, 1.5, 1.5]; // same size, spot and turn as the end of s05; it swings to the middle while it hangs in the air
  K.key(fg, 'rotation_euler', [[A, [0.08, 0.12, -0.663]], [HEAVE, [0.08, 0.12, -0.663]], [FLOP + 6, [0.1, 0, 0.1]], [Z, [0.1, 0, 0.1]]]);
  K.key(fg, 'location', [[A, [0.78, 8.45, z0(A) + 2.86]], [R0, [0.78, 8.45, z0(R0) + 2.86]], [HEAVE, [0.82, 8.55, 3.97]], [TOP, [0.3, 8.75, 5.72]], [TOP + 5, [0.05, 8.85, 6.25]], [FLOP + 1, [0.05, 8.95, 5.95]], [FLOP + 6, [0.05, 8.9, 5.02]], [R1 + 3, [0, 8.8, 4.4]], [R1 + 8, [0, 8.62, 4.6]], [B - 1, [0, 8.62, 4.68]], [B + 6, [0, 8.62, 4.38]], [B + 12, [0, 8.62, 4.64]], [B + 19, [0, 8.62, 4.48]], [B + 26, [0, 8.62, 4.6]], [Z, [0, 8.62, 4.58]]]);
  for (const [f, s] of [[A, 1], [HEAVE, 0.85], [TOP + 3, 1.2], [FLOP + 5, 1.15], [FLOP + 8, 0.72], [R1 + 5, 1.06], [R1 + 9, 1]]) call(frog, 'squash', f, s);
  call(frog, 'blink', R1 + 12); call(frog, 'blink', B + 24);

  // ---- girl beside her scooter: deadpan to us, whips round, two hops back from the wave, then her shoulders drop
  const sc = await K.asset('scooter', {}, { location: [0.2, 0.3, 0.5] }); call(sc, 'light', A, 0.4); call(sc, 'roll', A, 0); for (const [f, t] of [[A, 0], [FLOP + 1, 0], [FLOP + 4, 0.09], [FLOP + 8, -0.06], [FLOP + 12, 0.03], [FLOP + 16, 0]]) call(sc, 'tilt', f, t);
  const girl = await K.asset('girl'), g = girl.root, G = (x, y, z) => [x, y, 0.5 + z];
  K.key(g, 'location', [[A, G(0.09, -0.15, 0)], [R0 + 5, G(0.09, -0.15, 0)], [R0 + 9, G(0.05, -0.28, 0.2)], [R0 + 13, G(0.02, -0.4, 0)], [FLOP + 2, G(0.02, -0.4, 0)], [FLOP + 6, G(-0.05, -0.6, 0.3)], [FLOP + 11, G(-0.1, -0.78, 0)], [Z, G(-0.1, -0.78, 0)]]);
  K.key(g, 'rotation_euler', [[A, [0, 0, -0.15]], [R0 + 5, [0, 0, -0.15]], [R0 + 12, [0, 0, 1.4]], [Z, [0, 0, 1.5]]]);
  for (const [f, a] of [[A, 0.35], [R0 + 5, 0.35], [R0 + 11, 1], [FLOP + 2, 0.7], [FLOP + 6, 1], [R1 + 10, 0.8], [B + 6, 0.05], [Z, 0]]) call(girl, 'pose', f, 'stand', a);
  for (const [f, y, p] of [[A, -1.3, 0.05], [R0 + 1, -1.3, 0.05], [R0 + 6, 1.1, 0.25], [R0 + 12, 0.15, 0.4], [TOP + 4, 0.1, 0.5], [FLOP + 2, 0.1, 0.2], [B, 0.05, 0.2], [Z, 0.05, 0.1]]) call(girl, 'look', f, y, p);

  // ---- splash: a crown of water that stands up and falls, small fast drops, foam rings where it lands
  const wet = [], drop = K.toon(['#EAFAFF', '#6FB4EA'], { name: 's06_drop', at: 0.26, rim: 0.5, rimColor: '#FFFFFF', nightTint: 0.2 }), foot = K.toon(['#D9F6FA', '#A9D6F5'], { name: 's06_crownfoot', at: 0.26, rim: 0, nightTint: 0.2 }), aqua = K.toon(['#8FDDF2', '#6FB6EE'], { name: 's06_crown', at: 0.26, rim: 0, nightTint: 0.2 }), lip = K.glowMat('#FFF1E6', 1, 's06_lip');
  const burst = (tag, n, f0, c, vh, vz, s0) => { for (let i = 0; i < n; i++) {
    const a = deg(165 + 210 * (i + 0.5) / n + 16 * (rnd(i + n) - 0.5)), h = vh * (0.4 + 1.0 * rnd(i * 3 + n)), v = vz * (0.45 + 0.8 * rnd(i * 5 + 1)), s = s0 * (0.35 + 1.15 * rnd(i * 7 + 2) ** 2.2);
    const ob = K.sphere(`s06_${tag}_${i}`, 1, drop, null, 14, 9), t1 = 2 * v / 9.8 * 24, rows = [], size = [], N = 7; K.ink(ob, 0.07); wet.push(ob);
    for (let k = 0; k <= N; k++) { const u = k / N, t = u * t1 / 24, w = s * Math.sin(Math.PI * Math.min(1, 0.12 + u * 0.86)) ** 0.6, st = 1 + 0.6 * Math.abs(1 - 2 * u);
      rows.push([f0 + u * t1, [c[0] + Math.cos(a) * (3 + h * t), c[1] + Math.sin(a) * (3 + h * t), 0.05 + v * t - 4.9 * t * t]]); size.push([f0 + u * t1, [w / st ** 0.5, w / st ** 0.5, w * st]]); }
    K.key(ob, 'location', rows, 'LINEAR'); K.key(ob, 'scale', [[f0 - 1, [0, 0, 0]], ...size, [f0 + t1 + 1, [0, 0, 0]]], 'LINEAR'); } };
  burst('heave', 12, HEAVE - 2, [0.4, 9, 0], 1.4, 4.4, 0.12); burst('flop', 40, FLOP, [-0.1, 9, 0], 2.6, 8.2, 0.2);
  const crown = (tag, f0, c, H, grow, len, seed) => { const n = 168, lv = 7, v = [], q = [], top = []; for (let j = 0; j < n; j++) { const a = TAU * j / n, t = a + 0.18 * Math.sin(3 * a + seed), s = Math.abs(Math.cos(t * 9.5 + seed)); top.push(0.42 + 0.58 * s ** 0.7 * (0.62 + 0.38 * Math.sin(a * 4 + seed * 2))); }
    for (let k = 0; k <= lv; k++) { const u = k === lv ? 1 : k / lv * 1.0; for (let j = 0; j < n; j++) { const a = TAU * j / n, r = 1 + 0.2 * (u * top[j]) ** 1.6; v.push([Math.cos(a) * r, Math.sin(a) * r, u * top[j]]); } }
    for (let k = 0; k < lv; k++) for (let j = 0; j < n; j++) { const b = (j + 1) % n; q.push([k * n + j, k * n + b, (k + 1) * n + b, (k + 1) * n + j]); }
    const ob = K.mesh(`s06_crown_${tag}`, v, q, aqua); ob.data.materials.append(lip); ob.data.materials.append(foot); wet.push(ob); ob.data.polygons.foreach_set('material_index', q.map((_, i) => i >= n * (lv - 1) ? 1 : i < n * 2 ? 2 : 0)); ob.location = [c[0], c[1], -0.05]; ob.visible_shadow = false;
    const S = u => { const r = 2.72 + grow * u ** 0.7; return [r, r, Math.max(0.001, H * Math.sin(Math.PI * u ** 0.62))]; }, rows = [[f0 - 1, [0, 0, 0]]]; for (let k = 0; k <= 10; k++) rows.push([f0 + len * k / 10, S(k / 10)]); rows.push([f0 + len + 1, [0, 0, 0]]); K.key(ob, 'scale', rows, 'LINEAR'); };
  crown('heave', HEAVE - 4, [0.4, 9], 0.55, 0.7, 13, 1.3); crown('flop', FLOP - 2, [-0.1, 9], 1.9, 1.5, 17, 0.4);
  const foam = K.glowMat('#FFF6F0', 1, 's06_foam');
  const ring = (i, f0, c, r0, r1, len, w) => { const v = [], q = [], n = 96; for (let j = 0; j < n; j++) { const a = TAU * j / n, k = 1 + 0.02 * Math.sin(a * 5 + i * 2), th = w * (0.6 + 0.4 * Math.sin(a * 3 + i)); v.push([Math.cos(a) * k, Math.sin(a) * k, 0], [Math.cos(a) * (k - th), Math.sin(a) * (k - th), 0]); }
    for (let j = 0; j < n; j++) { const b = (j + 1) % n; q.push([2 * j, 2 * b, 2 * b + 1, 2 * j + 1]); } const ob = K.mesh(`s06_ring_${i}`, v, q, foam); ob.location = [c[0], c[1], 0.05 + 0.004 * i]; ob.visible_shadow = false;
    const mid = r0 + (r1 - r0) * 0.7; K.key(ob, 'scale', [[f0 - 1, [0, 0, 0]], [f0, [r0, r0, 1]], [f0 + len * 0.45, [mid, mid, 1]], [f0 + len, [r1, r1, 1]], [f0 + len + 1, [0, 0, 0]]], 'LINEAR'); };
  ring(0, HEAVE, [0.4, 9], 2.6, 4.6, 22, 0.02); ring(1, FLOP, [-0.1, 9], 2.7, 6.2, 22, 0.045); ring(2, FLOP + 6, [-0.1, 9], 2.7, 5.6, 18, 0.028);

  // ---- light: evening() is the hero's (notes/s03.md): moon and frog lamps, front key, ambient, glow. Dusk then climbs towards s07.
  evening(K, { paddy: set, moon, frog }, [0, 9, 1.7], 1); K.key(K.scene(), '["dusk"]', [[313, 0.25], [408, 0.32]], 'LINEAR');
  const lampAt = (name, loc, energy, color, roots) => { const l = K.lamp(name, loc, { energy, color, size: 1 }); l.data.use_shadow = false; l.data.specular_factor = 0;
    const c = K.D.collections.new(name + '_on'), walk = o => { c.objects.link(o); for (const k of o.children) walk(k); }; roots.forEach(walk); l.light_linking.receiver_collection = c; return l; };
  lampAt('s06_kick', [2.1, -5.1, 3.05], 300, '#FFD0B0', [g, sc.root]); lampAt('s06_edge', [0.85, 1.9, 2.95], 6400, '#FFAE3A', [g]); lampAt('s06_edgeS', [0.72, 2.85, 2.75], 1500, '#FFAE3A', [sc.root]);
  lampAt('s06_quilt', [-5, -3, 8], 1050, '#FFE3D0', [bl.root, ...wet]); // only here: keeps the water sheet and the splash glossy once the front key is down

  // ---- the pole from s05, exactly where it came to rest on frame 312 (agent 41); lit by the same lamp as the girl
  { const pole = restingPole(K), on = K.D.collections.get('s06_kick_on'); if (on) on.objects.link(pole); }

  // ---- camera: low over her shoulder while it looms, a jolt on the flop, then a crane up to look down into the bed
  const L = 36;
  K.cameraMove([[A, [1.35, -4.7, 2.95], [0.1, 9, 2.35], L], [TOP, [1.3, -4.5, 3.0], [0.05, 9, 2.45], L], [FLOP, [1.28, -4.45, 3.05], [0, 9, 2.4], L], [FLOP + 2, [1.28, -4.45, 2.9], [0, 9, 2.75], L], [FLOP + 5, [1.25, -4.4, 3.2], [0, 9, 2.15], L], [FLOP + 9, [1.15, -4.4, 3.4], [0, 8.9, 2.35], L],
    [B - 2, [0.7, -3.9, 5.5], [0, 7.9, 2.25], L], [B + 12, [0.45, -3.0, 6.2], [0, 7.7, 2.3], L], [Z, [0.3, -2.35, 6.2], [0, 7.7, 2.35], L]]);
  if (set.water) call(set.water, 'mirror', [moon]);
}
