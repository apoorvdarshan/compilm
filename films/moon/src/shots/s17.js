// s17 (1165-1260): she trudges home down the silver road under the moon and her own scooter. Title. At 50.8 s the scooter honks up there:
// she stops dead, looks up at it, her shoulders drop. The moon has found something very interesting to look at over there.
import { hangingRig, night, onScreen, clearFace } from './s16.js';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export async function build(K) {
  const [F, L] = K.story.SHOTS.s17, A = F - 6, Z = L + 6, MEEP = K.story.fr(K.story.CUES.last_meep ?? 50.8), hill = await night(K);
  const road = hill.road || (u => [-40 + 40 * u, -6 + 6 * u, -16 + 16 * u, 0.4]);
  // metres along the road from u: + is downhill, towards us
  const along = (u, d) => { let p = road(u), left = Math.abs(d); const s = d > 0 ? -0.0004 : 0.0004; while (left > 0) { u += s; const q = road(u); left -= Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]); p = q; } return u; };

  // ---- her: slow heavy steps. A foot lands on 1167, 1176, .. 1212 (the foley steps); then only the back foot drags in beside the planted one,
  // and she is still by 1219, one frame before the honk. Nothing lands after 1212.
  const girl = await K.asset('girl', {}), STEP = 9, STEPS = [1158, 1167, 1176, 1185, 1194, 1203, 1212], LANDED = 1212, STOP = 1219, stride = girl.STRIDE ?? 0.34, left = f => f <= LANDED ? stride * (0.5 + (LANDED - f) / STEP) : stride * 0.5 * Math.max(0, STOP - f) / (STOP - LANDED), U1 = along(0.815, 1.47), rows = [], rot = [];
  for (let f = A; f <= Z; f++) { const p = road(along(U1, -left(f))), k = (f - LANDED) / STEP * Math.PI, sway = clamp((STOP - f) / (STOP - LANDED), 0, 1); rows.push([f, [p[0], p[1], p[2] + 0.05]]); rot.push([f, [0.05 * Math.sin(k) * sway, 0.13 * sway, p[3] + Math.PI + 0.05 * Math.sin(k) * sway]]); }
  K.key(girl.root, 'location', rows, 'LINEAR'); K.key(girl.root, 'rotation_euler', rot, 'LINEAR');

  // ---- camera: the frame the director chose, with a very slow push
  const g = road(along(0.815, 0.87)), lens = 30, c0 = [g[0] - 8.6, g[1] - 7.6, g[2] - 0.6], T = [g[0] + 1.2, g[1] + 1.6, g[2] + 4.6];
  const base = [c0[0] - 0.75, c0[1] - 0.66, c0[2] + 0.21], aim = [T[0], T[1], T[2] + 0.08], dir = aim.map((v, i) => v - base[i]), D = Math.hypot(...dir), dolly = m => [base.map((v, i) => v + dir[i] / D * m), aim.map((v, i) => v + dir[i] / D * m)];
  K.cameraMove([[A, ...dolly(-0.35), lens], [Z, ...dolly(0.5), lens]], 'LINEAR');

  // ---- moon and scooter, close enough that the headlight lands on the road (size goes with depth, so the picture stays the same); just behind her, so the beam never veils her
  const depth = 12.2, rig = await hangingRig(K, { first: F, last: L, at: onScreen(K, c0, T, lens, 0.47, 0.435, depth), size: 0.4 * depth / 11.8, power: 260, hang: 0.5, scooter: 1.6, faceTo: [c0[0], c0[1], c0[2] + 2.5], yaw: Math.atan2(T[1] - c0[1], T[0] - c0[0]) - Math.PI / 2, drift: 0.03, light: 1, hill, jolt: MEEP });
  const { moon, scooter } = rig;
  { const b = K.D.objects.get('sc_beam'); if (b) b.scale = [0.4, 0.75, 0.75]; } // the visible beam fades out above her head, so it never pales her helmet; the pool on the road is the homelight
  if (moon.face) for (const [f, o] of [[A, { lidL: 0.25, lidR: 0.25, mouth: 0.2, smile: 1, blush: 1, lookX: 0, lookY: -0.8, brow: 0.2, puff: 0 }], [1180, {}], [1183, { lidL: 1, lidR: 1 }], [1186, { lidL: 0.25, lidR: 0.25 }], [MEEP, {}],
    [MEEP + 3, { lidL: 0, lidR: 0, lookY: -1, lookX: 0.35, mouth: 0.3, smile: 0, brow: 1 }], [MEEP + 10, {}], [MEEP + 15, { lookX: -0.95, lookY: 0.4, mouth: 0.05, smile: -0.1, puff: 0.9, brow: 0.9 }], [MEEP + 22, { mouth: 0.16 }], [MEEP + 27, { lidL: 0, lidR: 0 }], [MEEP + 29, { lidL: 1, lidR: 1 }], [MEEP + 32, { lidL: 0.05, lidR: 0.05, mouth: 0.05 }], [Z, { mouth: 0.14, puff: 0.75 }]]) moon.face(f, o);
  if (rig.rope?.wiggle) for (const [f, x] of [[A, 0.1], [1190, -0.15], [MEEP, 0.1], [MEEP + 3, 0.9], [MEEP + 7, -0.6], [MEEP + 12, 0.3], [MEEP + 20, -0.15], [Z, 0.1]]) rig.rope.wiggle(f, x);

  // ---- the honk: bulb squeezed, headlight blinks twice (3 Hz), three little marks pop off the horn
  const blink = [[MEEP, 1], [MEEP + 1, 0], [MEEP + 5, 1], [MEEP + 9, 0], [MEEP + 13, 1], [Z, 1]];
  if (scooter.light) for (const [f, v] of blink) scooter.light(f, v, 'CONSTANT'); if (scooter.honk) scooter.honk(MEEP);
  const spot = K.lamp('homelight', [g[0], g[1], g[2] + 4], { energy: 420, color: '#FFE0A0', size: 0.4 }), s0 = rig.at[1198].scooter;
  K.key(spot, 'location', rows.map(([f, p]) => { const s = rig.at[f].scooter; return [f, [p[0] - 0.9 + (s[0] - s0[0]) * 0.5, p[1] - 0.8 + (s[1] - s0[1]) * 0.5, p[2] + 3]]; }), 'LINEAR');
  K.key(spot.data, 'energy', [[A, 420], ...blink.map(([f, v]) => [f, v ? 420 : 40])], 'CONSTANT');
  // it warms her and the ground only: on the moon's chin the blink would flash
  try { const c = K.D.collections.new('home_only'), walk = q => { if (q.type === 'MESH' && !/mount|field|mirror|house/.test(q.name)) c.objects.link(q); for (const k of q.children) walk(k); }; walk(girl.root); walk(hill.root); spot.light_linking.receiver_collection = c; } catch (e) { K.problems.push('homelight lights everything: ' + String(e.message || e).slice(0, 120)); }
  { const o = onScreen(K, base, aim, lens, 0.5, 0.5, 1), unit = (x, y) => { const q = onScreen(K, base, aim, lens, x, y, 1), v = q.map((a, i) => a - o[i]), l = Math.hypot(...v); return v.map(a => a / l); }, R = unit(0.6, 0.5), Up = unit(0.5, 0.4), back = dir.map(v => v / D * 0.03);
    const marks = K.empty('meep'), at = f => rig.point(clamp(f, A, Z), [0.3, 0, 1.05]); K.key(marks, 'location', Array.from({ length: 14 }, (_, i) => [MEEP + i, at(MEEP + i)]), 'LINEAR'); K.key(marks, 'scale', [[MEEP, [0.3, 0.3, 0.3]], [MEEP + 3, [1.15, 1.15, 1.15]], [MEEP + 9, [1.3, 1.3, 1.3]]]);
    for (const deg of [8, 44, 80]) for (const [w, c, off] of [[0.042, '#33205A', 1], [0.022, '#FFE27A', 0]]) { const a = deg * Math.PI / 180, P = q => R.map((v, i) => (v * Math.cos(a) + Up[i] * Math.sin(a)) * q + back[i] * off); const t = K.tube(`meep_${deg}_${off}`, [P(0.2), P(0.31), P(0.42)], w, K.glowMat(c, 1, 'meep' + c), marks); t.visible_shadow = false; K.key(t, 'hide_render', [[A - 400, 1], [MEEP + 1, 0], [MEEP + 10, 1]], 'CONSTANT'); } }

  // ---- her reaction: stops dead, head up to it, a beat, then the shoulders go
  if (girl.pose) {
    const flat = { mouth: 'flat', eyes: 'dot', brow: -0.7 };
    STEPS.forEach((f, i) => girl.pose(f, i % 2 ? 'walkA' : 'walkB', 1));
    // all 'stand' poses share the same feet, so from here on only the body acts; the shoulders drop on the jacket sound, 1237-1242
    for (const [f, a] of [[STOP, 0.25], [MEEP, 0.25], [MEEP + 4, 1], [1236, 1], [1242, 0], [1252, 0.12], [Z, 0]]) girl.pose(f, 'stand', a);
    if (girl.look) { const p = rows[MEEP - A][1], h = rot[MEEP - A][1][2] , s = rig.at[MEEP + 8].scooter; let yaw = Math.atan2(s[1] - p[1], s[0] - p[0]) - h; while (yaw > Math.PI) yaw -= 2 * Math.PI; while (yaw < -Math.PI) yaw += 2 * Math.PI; yaw = clamp(yaw, -0.6, 0.6);
      for (const [f, y, q] of [[A, 0, -0.3], [MEEP, 0, -0.3], [MEEP + 3, 0, -0.1], [MEEP + 9, yaw, 0.52], [1236, yaw, 0.48], [1242, yaw, 0.34], [1252, yaw * 0.9, 0.4], [Z, yaw, 0.36]]) girl.look(f, y, q); }
    if (girl.face) for (const [f, e] of [[A, flat], [MEEP, flat], [MEEP + 3, { mouth: 'o', eyes: 'dot', brow: 1 }], [1236, { mouth: 'o', eyes: 'dot', brow: 1 }], [1241, flat], [1247, flat], [1249, { ...flat, eyes: 'shut' }], [1253, flat], [Z, flat]]) girl.face(f, e);
  }

  // ---- the cat, a small detail: on the fence rail behind her, watching the moon; on the honk its ears and head snap to the scooter
  { const S = 1.4, h = -1.2, cat = await K.asset('cat', { pose: 'look_up' }, { location: [-1.2, 3.88, 0.93], rotation: [0, 0, h], scale: S });
    if (cat.tail) for (const [f, v] of [[A, -0.5], [1176, 0.6], [1193, -0.6], [1210, 0.5], [MEEP + 2, 1], [MEEP + 14, -0.5], [MEEP + 30, 0.6], [Z, -0.4]]) cat.tail(f, v);
    if (cat.look) for (const [f, y, q] of [[A, 0.1, 0.05], [MEEP + 1, 0.1, 0.05], [MEEP + 4, 0.6, -0.2], [MEEP + 22, 0.55, -0.15], [MEEP + 32, 0.2, 0.05], [Z, 0.15, 0.05]]) cat.look(f, y, q);
    if (cat.squash) for (const [f, v] of [[MEEP, 1], [MEEP + 2, 1.08], [MEEP + 5, 0.97], [MEEP + 8, 1]]) cat.squash(f, v);
    for (const g of [1, -1]) { const e = K.D.objects.get('cat_earflick' + g), k = -g, up = (f, w) => [[f, [0, 0, 0]], [f + 2, [k * 0.3 * w, -0.12 * w, -k * 0.35 * w]], [f + 4, [-k * 0.06 * w, 0, 0]], [f + 6, [k * 0.18 * w, 0, -k * 0.2 * w]], [f + 9, [0, 0, 0]]];
      if (e) K.key(e, 'rotation_euler', [...up(1174 + 3 * g, 0.8), ...up(1201 - 4 * g, 0.7), ...up(MEEP + 1, 1.6), ...up(1246 + 3 * g, 0.7)]); } }

  // ---- stars and fireflies: Blood's data runs to the end of the film
  const fx = await K.asset('nightfx', { fx: ['stars', 'fireflies'], always: true, count: 700, size: 1 }); clearFace(K, fx.flies, rig, F, L);

  const title = await K.asset('title', {});
  if (title.attach) title.attach(K.D.objects.get('CAM'), { x: 0.5, y: 0.225, width: 0.5, lens }); if (title.show) title.show(K.story.fr(K.story.CUES.title), { hold: Z - 1172 });
  return { rig, girl, hill, title };
}
