// s16 (1105-1164): she waves at the moon, small. Her arm slows. Tilt up: her scooter is still tied to it, swinging, headlight on.
import { Euler, Matrix } from 'mathutils';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const rotZ = (v, a) => [v[0] * Math.cos(a) - v[1] * Math.sin(a), v[0] * Math.sin(a) + v[1] * Math.cos(a), v[2]];

// The moon, the rope and the hanging scooter, moved as one piece to wherever the frame needs them. The swing comes from Blood's `rise`,
// the bend of the rope from `rope_rise`; without them a plain pendulum stands in. Also used by s17.
// o: first, last, at (moon centre), size, faceTo, yaw, hang (rope length factor), scooter (extra scale), swing (gain), drift, light, beamYaw
export async function hangingRig(K, o) {
  const S = o.size ?? 1, hang = o.hang ?? 1, first = o.first - 6, last = o.last + 6, yaw = o.yaw ?? 0;
  const rise = K.blood('rise'), ropeD = K.blood('rope_rise');
  const row = (d, f) => { if (!d) return null; const n = Math.floor(d.f32.length / d.stride), i = clamp(Math.floor((f - d.first) / (d.step || 1)), 0, n - 1) * d.stride; return Array.from(d.f32.subarray(i, i + d.stride)); };
  const moon = await K.asset('moon', { bubble: false, ...(o.power ? { power: o.power } : {}) }), scooter = await K.asset('scooter', {});
  const sS = S * (o.scooter ?? 1);
  moon.root.scale = [S, S, S]; scooter.root.scale = [sS, sS, sS];
  K.bpy.context.view_layer.update();
  const local = (root, sock, fall) => { if (!sock) return fall; const m = root.matrix_world.inverted().matmul(sock.matrix_world); return [m[0][3], m[1][3], m[2][3]]; };
  const hitch = local(scooter.root, scooter.sockets?.hitch, [-0.8, 0, 0.6]);
  const world = (loc, e, sc, p) => { const v = Euler(e).to_matrix().matmul(K.Vector(p.map(q => q * sc))); return [loc[0] + v.x, loc[1] + v.y, loc[2] + v.z]; };
  const at0 = o.at, look = K.Vector(o.faceTo.map((v, i) => v - at0[i])).to_track_quat('-Y', 'Z').to_euler(), e0 = [look.x, look.y, look.z];
  const tie = o.tie ?? [0, -0.55, -2.93];
  const ref = row(rise, (o.first + o.last) >> 1), R = { ml: [], mr: [], sl: [], sr: [], rope: [] }, N = 26, at = {};
  let prev = null;
  for (let f = first; f <= last; f++) {
    const t = (f - o.first) / 24, d = row(rise, f);
    let rel = d ? [d[7] - d[0], d[8] - d[1], d[9] - d[2]] : null, rot = d ? [d[10], d[11], d[12]] : null;
    const len = rel ? Math.hypot(...rel) : 0;
    if (!(len > 4 && len < 24)) { const a = 0.32 * Math.sin(t * 2.6); rel = [11 * Math.sin(a), 0.8 * Math.sin(t * 1.7), -11 * Math.cos(a)]; rot = [0.25 * Math.sin(t * 2.1), 1.25 - a, 0.35 * Math.sin(t * 1.3)]; }
    // Blood's file ends at frame 1200: from 1184 the same swing (90 frames a cycle) is carried on by hand
    const w = d ? clamp((f - 1184) / 16, 0, 1) : 0; if (w > 0) { const a = (f - 1190) / 90 * 2 * Math.PI, b = (f - 1183) / 90 * 2 * Math.PI, k = w * w * (3 - 2 * w); rel = lerp(rel, [2.4 * Math.sin(a), 0.3 + 2 * Math.cos(b), -11.5], k); rot = lerp(rot, [-0.08 + 0.4 * Math.cos(a), 1.07 - 0.28 * Math.sin(a), -0.28 + 0.22 * Math.cos(a)], k); }
    // a jolt on the rope (the honk), ringing out
    const j = o.jolt && f > o.jolt ? f - o.jolt : 0, je = j ? Math.exp(-j / 8) : 0;
    if (j) { rel = [rel[0], rel[1], rel[2] + 1.5 * je * Math.sin(j * 0.95)]; rot = [rot[0] + 0.16 * je * Math.sin(j * 1.15), rot[1] - 0.4 * je * Math.sin(j * 0.85), rot[2]]; }
    const g = o.swing ?? 1; rel = rotZ([rel[0] * g, rel[1] * g, rel[2]], yaw);
    const drift = d && ref ? [0, 1, 2].map(i => (d[i] - ref[i]) * (o.drift ?? 0.12)) : [0, 0, 0.25 * t];
    const ml = at0.map((v, i) => v + drift[i] + (i === 2 ? 0.12 * S * Math.sin(t * 2.2) + (o.lift ? o.lift(f) : 0) + 0.25 * S * je * Math.sin(j * 0.7) : 0));
    const mr = [e0[0] + 0.03 * Math.sin(t * 1.9), e0[1] + 0.05 * Math.sin(t * 2.2 + 0.6), e0[2] + 0.03 * Math.sin(t * 1.4)];
    const sl = ml.map((v, i) => v + rel[i] * S * hang);
    // Blood's angles, turned with the rig about Z (then unwrapped so nothing spins between frames)
    let e = Matrix.Rotation(yaw + (o.turn ?? 0), 3, 'Z').matmul(Euler(rot).to_matrix()).to_euler('XYZ'); let sr = [e.x, e.y, e.z];
    if (prev) { const alt = [sr[0] + Math.PI, Math.PI - sr[1], sr[2] + Math.PI]; const fit = c => c.map((v, i) => { while (v - prev[i] > Math.PI) v -= 2 * Math.PI; while (v - prev[i] < -Math.PI) v += 2 * Math.PI; return v; }); const c1 = fit(sr), c2 = fit(alt), D = c => c.reduce((s, v, i) => s + Math.abs(v - prev[i]), 0); sr = D(c1) <= D(c2) ? c1 : c2; }
    prev = sr;
    R.ml.push([f, ml]); R.mr.push([f, mr]); R.sl.push([f, sl]); R.sr.push([f, sr]);
    const A = world(sl, sr, sS, hitch), B = world(ml, mr, S, tie), q = row(ropeD, f), pts = [];
    for (let i = 0; i < N; i++) { const u = i / (N - 1); let off = [0.10 * S * Math.sin(u * Math.PI) * Math.sin(t * 3 + u * 4), 0.05 * S * Math.sin(u * Math.PI) * Math.cos(t * 2.3 + u * 3), 0];
      if (q) { const k = u * 39, a = Math.min(38, Math.floor(k)), w = k - a, P = j => q.slice(j * 3, j * 3 + 3), c = lerp(P(0), P(39), u), p = lerp(P(a), P(a + 1), w), dv = p.map((v, j) => (v - c[j]) * S * hang * (o.bend ?? 1)); if (Math.hypot(...dv) < 3 * S) off = rotZ(dv, yaw); }
      pts.push(lerp(A, B, u).map((v, j) => v + off[j])); }
    R.rope.push([f, pts]); at[f] = { moon: ml, scooter: sl, sr, rope: pts };
  }
  K.key(moon.root, 'location', R.ml, 'LINEAR'); K.key(moon.root, 'rotation_euler', R.mr, 'LINEAR');
  K.key(scooter.root, 'location', R.sl, 'LINEAR'); K.key(scooter.root, 'rotation_euler', R.sr, 'LINEAR');
  const real = scooter.sockets?.hitch && moon.sockets?.tie ? await K.asset('rope', { data: 'rope_rise', from: scooter.sockets.hitch, to: moon.sockets.tie, ...(S === 1 ? { moon: moon.root } : {}), radius: (o.ropeR ?? 0.07) * S, knotRadius: 0.055 }) : null;
  // on a small rig the asset's ink and bend (both in metres) are too big: keep its knots, draw the line here with the bend scaled down
  const mine = !real || real.standin || S < 0.8; if (mine && real?.rope) real.rope.hide_render = true;
  let rope = real; if (mine) { const line = K.tube('hang_rope', R.rope[0][1], 0.09 * S, K.toon(['#FFDFA0', '#E0A06C'], { name: 'hang_rope', rim: 0, at: 0.16, nightTint: 0.15 })); rope = { wiggle: real?.wiggle, data: line.data };
    for (let i = 0; i < N; i++) K.key(rope.data, `splines[0].points[${i}].co`, R.rope.map(([f, p]) => [f, [...p[i], 1]]), 'LINEAR'); }
  // The same warm-white fill as s15 (its place and energy, scaled with the moon), so the skin is the same cream from s15 to the end.
  // It follows the moon and lights only the moon: the scooter, the road and the girl keep their own light.
  const fill = K.lamp('moon_fill', [0, 0, 0], { energy: 2500 * S * S, color: '#FFF4DC', size: 2 * S }); fill.data.use_shadow = false;
  { const c = K.Vector(o.faceTo.map((v, i) => v - at0[i])).normalized(), side = c.cross(K.Vector([0, 0, 1])).normalized(), up = side.cross(c), off = [0, 1, 2].map(i => S * ([c.x, c.y, c.z][i] * 8.5 + [side.x, side.y, side.z][i] * -2.5 + [up.x, up.y, up.z][i] * 2));
    K.key(fill, 'location', R.ml.map(([f, p]) => [f, p.map((v, i) => v + off[i])]), 'LINEAR');
    try { const only = K.D.collections.new('moon_only'), walk = ob => { if (ob.type !== 'EMPTY' && ob.type !== 'LIGHT') only.objects.link(ob); for (const k of ob.children) walk(k); }; walk(moon.root); fill.light_linking.receiver_collection = only; } catch (e) { K.problems.push('moon_fill lights everything: ' + String(e.message || e).slice(0, 120)); } }
  if (o.hill?.moonAt) for (let f = first; f <= last; f += 6) o.hill.moonAt(f, at[f].moon);
  if (scooter.light) { scooter.light(first, o.light ?? 1); scooter.light(last, o.light ?? 1); }
  if (scooter.roll) { scooter.roll(first, 0); scooter.roll(last, 1.4 * (last - first) / 24); }
  return { moon, scooter, rope, at, S, sS, point: (f, p) => world(at[f].scooter, at[f].sr, sS, p) };
}
// World point seen at (sx, sy) of the frame (fractions, y from the top), `depth` metres in front of a camera at loc aimed at target.
export function onScreen(K, loc, target, lens, sx, sy, depth) {
  const f = K.Vector(target.map((v, i) => v - loc[i])).normalized(), r = f.cross(K.Vector([0, 0, 1])).normalized(), u = r.cross(f), h = depth * 36 / lens, w = h * 9 / 16;
  const a = (sx - 0.5) * w, b = (0.5 - sy) * h; return [0, 1, 2].map(i => loc[i] + [f.x, f.y, f.z][i] * depth + [r.x, r.y, r.z][i] * a + [u.x, u.y, u.z][i] * b);
}
// Hide every firefly that passes between the camera and the moon's face in frames f0..f1 (one on a pupil looks like an eye fault);
// the ones around the moon stay. Call it after the camera is keyed. Whole-shot hide, so nothing pops.
export function clearFace(K, flies, rig, f0, f1) {
  const d = K.blood('fireflies'); if (!d || !flies) return; const act = K.D.objects.get('CAM').animation_data.action, bag = act.layers.get(0).strips.get(0).channelbag(act.slots.get(0));
  const loc = Array.from(bag.fcurves).filter(c => c.data_path === 'location').sort((a, b) => a.array_index - b.array_index), st = Math.floor(d.stride / (d.count || 120));
  const eye = []; for (let f = f0; f <= f1; f++) eye.push(loc.map(c => c.evaluate(f)));
  for (const ob of flies) { const i = Number((ob.name.match(/nfx_fly(\d+)/) || [])[1]); if (!(i >= 0)) continue;
    for (let f = f0; f <= f1; f++) { const k = clamp(Math.floor((f - d.first) / (d.step || 1)), 0, d.frames - 1) * d.stride + i * st, c = eye[f - f0], a = [0, 1, 2].map(j => d.f32[k + j] - c[j]), m = rig.at[f].moon.map((v, j) => v - c[j]), la = Math.hypot(...a), lm = Math.hypot(...m);
      if (la > lm + 3 * rig.S) continue; const ang = Math.acos(clamp(a.reduce((q, v, j) => q + v * m[j], 0) / (la * lm), -1, 1)); if (ang < Math.asin(3 * rig.S / lm) * 1.06 + 0.1 / Math.max(la, 0.3)) { ob.hide_render = true; ob.hide_viewport = true; break; } } }
}
// Night dressing shared by both shots.
export async function night(K) {
  K.setGlobals({ dusk: 1, glow: 1 });
  const hill = await K.asset('hill_set', {});
  if (hill.standin) { K.mesh('hill_floor', [[-60, -30, 0], [4, -30, 0], [4, 4, 0], [-60, 4, 0]], [[0, 1, 2, 3]], K.toon('road'), hill.root, false); K.mesh('valley', [[-300, 4, -25], [300, 4, -25], [300, 400, -25], [-300, 400, -25]], [[0, 1, 2, 3]], K.toon('rice'), hill.root, false); K.sun({ energy: 2.5, dir: [0.4, 0.6, -0.7], color: '#BFD0FF' }); }
  return hill;
}

export async function build(K) {
  const [F, L] = K.story.SHOTS.s16, hill = await night(K);
  const cam = [0.9, -5.4, 0.55];
  // the moon hangs high over the valley, well above the first framing, so the scooter only enters with the tilt
  const rig = await hangingRig(K, { first: F, last: L, at: [3, 11.5, 24.2], size: 1, hang: 0.8, scooter: 1.6, lift: f => { const q = clamp((1142 - f) / 16, 0, 1); return 11 * q * q; }, faceTo: [cam[0], cam[1] - 1, cam[2] + 3], yaw: 0, light: 1, hill });
  const fx = await K.asset('nightfx', { fx: ['stars', 'fireflies'], always: true, count: 700, size: 0.5 });
  await K.asset('nightfx', { fx: ['moonbeams'], moon: rig.moon.root, radius: 17, power: 0.45 }); // same rays as s15
  K.bpy.context.view_layer.update(); const hit = K.scene().ray_cast(K.bpy.context.evaluated_depsgraph_get(), K.Vector([0.1, 1.5, 0.8]), K.Vector([0, 0, -1])), z0 = hit[0] ? hit[1].z : 0;
  const shade = K.sphere('s16_shadow', 1, K.glowMat('#6F7FD0', 1, 's16_shadow'), null, 40, 8); shade.scale = [0.33, 0.26, 0.004]; shade.location = [0.12, 1.5, z0 + 0.012];
  const girl = await K.asset('girl', {}, { location: [0.1, 1.5, z0], rotation: [0, 0, 1.2] });
  // the cat hopped off the moon on the hill and sits beside her, looking up too (placed by the rule in notes/cat_hill.md)
  { const h = 1.2, x = 0.1 + 0.85 * Math.sin(h) + 0.2 * Math.cos(h), y = 1.5 - 0.85 * Math.cos(h) + 0.2 * Math.sin(h), cat = await K.asset('cat', { pose: 'look_up' }, { location: [x, y, z0], rotation: [0, 0, h] });
    const cs = K.sphere('s16_shadow_cat', 1, K.glowMat('#6F7FD0', 1, 's16_shadow'), null, 32, 8); cs.scale = [0.25, 0.22, 0.004]; cs.location = [x, y, z0 + 0.012];
    if (cat.tail) for (const [f, v] of [[F - 6, -0.6], [1114, 0.7], [1130, -0.6], [1146, 0.6], [L + 6, -0.6]]) cat.tail(f, v); }
  if (girl.pose) {
    // a small happy wave that runs out of happiness: the arm slows, stops, drops
    for (let f = F - 6, i = 0; f <= 1121; f += 5, i++) girl.pose(f, 'wave', i % 2);
    girl.pose(1129, 'wave', 0.6); girl.pose(1137, 'stand', 0.3); girl.pose(L + 6, 'stand', 0.2);
    girl.look(F - 6, 0, 0.55); girl.look(1121, 0, 0.6); girl.look(1127, 0.2, 0.8); girl.look(L + 6, 0.1, 0.9);
    if (girl.face) { girl.face(1124, { mouth: 'o', eyes: 'dot', brow: 1 }); girl.face(1138, { mouth: 'flat', eyes: 'dot', brow: -0.6 }); }
  }
  // beaming, then it follows our look down to the scooter, and then it finds something very interesting to look at over there
  const m = rig.moon; if (m.face) for (const [f, o] of [[F - 6, { lidL: 0.08, lidR: 0.08, mouth: 0.25, smile: 1, blush: 1, lookX: 0, lookY: -0.2, brow: 0.3, puff: 0 }], [1143, {}], [1147, { lookY: -1, mouth: 0.12, smile: 0.4, brow: 0.8 }], [1151, {}], [1155, { lookX: 0.95, lookY: 0.35, mouth: 0.05, smile: -0.1, puff: 0.9, brow: 1 }], [L + 6, {}]]) m.face(f, o);
  const end = rig.at[1150], mid = lerp(end.scooter, end.moon, 0.46);
  const g0 = [0.35, 1.5, 2.1];
  K.cameraMove([[F - 6, cam, g0, 36], [1127, [cam[0], cam[1] + 0.25, cam[2]], [g0[0], g0[1], g0[2] + 0.05], 36], [1143, [cam[0], cam[1] + 0.4, cam[2] + 0.1], mid, 51], [L + 6, [cam[0], cam[1] + 0.5, cam[2] + 0.1], mid, 55]]);
  clearFace(K, fx.flies, rig, 1128, L + 6);
  return { rig, girl, hill };
}
