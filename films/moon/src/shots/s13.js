// s13, frames 889-960: the waking close-up. Asleep -> one eye -> both -> huge yawn -> sees the sky -> floats.
// All acting is sampled on ones from the pose tables below, so timing lives in one place.
const [A, B] = [889, 960], F0 = A - 6, F1 = B + 6, DEG = Math.PI / 180;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const EASE = {
  io: t => t * t * (3 - 2 * t), in: t => t * t * t, out: t => 1 - (1 - t) ** 3, lin: t => t, hold: t => (t < 1 ? 0 : 1),
  back: t => { const c = 1.9; return 1 + (c + 1) * (t - 1) ** 3 + c * (t - 1) ** 2; },
};
// rows [[frame, value, ease INTO this row]..] -> f => value
const track = rows => f => { if (f <= rows[0][0]) return rows[0][1]; for (let i = 1; i < rows.length; i++) { const [b, vb, e] = rows[i], [a, va] = rows[i - 1]; if (f <= b) return va + (vb - va) * EASE[e || 'io']((f - a) / (b - a)); } return rows[rows.length - 1][1]; };

export async function build(K) {
  const C = t => K.story.fr(t), { eye1, eyes, yawn: [y0, y1], lift } = K.story.CUES;
  const E1 = C(eye1), E2 = C(eyes), Y0 = C(y0), Y1 = C(y1), LF = C(lift); // 899 911 920 944 949
  const s = K.scene();

  // ---- set
  // a softer front key keeps modelling on a face that fills the frame; the lookout tree steps aside, it would cover an eye from here
  const hill = await K.asset('hill_set', { skyOpts: { key: 0.6 } });
  const tree = K.D.objects.get('hill_tree'); if (tree) tree.location.x = Math.max(tree.location.x, 7.7);
  if (hill.standin) { const sky = await K.asset('sky', { set: 'hill', yaw: 0 }); if (sky.standin) K.sun({ energy: 3, dir: [0.4, 0.75, -0.5], color: '#C9D4FF' }); }
  K.key(s, '["dusk"]', [[F0, 0.8], [F1, 0.8]]);
  const glow = track([[F0, 0.35], [E1, 0.35], [E2 + 4, 0.45], [Y0 + 10, 0.4], [Y1 + 2, 0.48], [F1, 0.62]]); // s14 opens near 0.5 and owns the big flare
  K.key(s, '["glow"]', Array.from({ length: F1 - F0 + 1 }, (_, i) => [F0 + i, glow(F0 + i)]));

  // ---- where the moon hangs (Blood `climb`), smoothed for the camera
  const cb = K.blood('climb');
  const raw = f => { if (!cb) return [0, 9, 4.4]; const st = cb.stride || 14, step = cb.step || 1, n = cb.f32.length / st; const i = clamp(Math.floor((Math.max(f, A) - (cb.first ?? 793)) / step), 0, n - 1) * st; /* before A the sim is still on the road */ return [cb.f32[i + 4], cb.f32[i + 5], cb.f32[i + 6]]; };
  const extra = f => (cb ? 0.7 : 1.5) * clamp((f - LF) / (B - LF), 0, 1.6) ** 1.7; // the sim lifts it 0.5 m by the cut: cheat it a little higher so it reads
  const pos = f => { const p = raw(f); return [p[0], p[1], p[2] + extra(f)]; };
  const smooth = f => { let a = [0, 0, 0], w = 0; for (let k = -8; k <= 8; k++) { const g = Math.exp(-k * k / 30), p = raw(clamp(f + k, F0, LF)); w += g; a = a.map((v, i) => v + p[i] * g); } return a.map(v => v / w); };

  // ---- the performance
  const lidA = track([[F0, 1], [E1 - 1, 1], [E1 + 3, 0.42, 'back'], [E1 + 7, 0.52], [E2 - 1, 0.6], [E2 + 2, 0.3, 'out'], [E2 + 4, 0.95, 'in'], [E2 + 7, 0.28, 'out'], [Y0, 0.4], [Y0 + 7, 1, 'io'], [Y1 - 1, 1], [Y1 + 2, 0.5, 'out'], [LF - 1, 0.45], [LF + 2, 0, 'out'], [F1, 0]]);
  const lidB = track([[F0, 1], [E1 + 4, 1], [E1 + 7, 0.93], [E2 - 1, 1], [E2 + 3, 0.22, 'back'], [E2 + 4, 0.3], [E2 + 5, 0.95, 'in'], [E2 + 8, 0.36, 'out'], [Y0, 0.45], [Y0 + 8, 1], [Y1, 1], [Y1 + 3, 0.62, 'out'], [LF - 1, 0.5], [LF + 2, 0, 'out'], [F1, 0]]);
  const mouth = track([[F0, 0.1], [A + 4, 0.2], [E1, 0.06], [E2, 0.1], [Y0 - 4, 0.02], [Y0, 0.0], [Y0 + 5, 0.35, 'in'], [Y0 + 11, 1, 'out'], [Y1 - 7, 0.94], [Y1 - 1, 0.04, 'in'], [Y1 + 1, 0.26, 'out'], [Y1 + 3, 0.02, 'in'], [LF, 0.1], [LF + 4, 0.42, 'back'], [F1, 0.3]]);
  const smile = track([[F0, 0.1], [E1, -0.1], [E1 + 5, -0.45], [E2 + 4, -0.3], [Y0, -0.55], [Y0 + 8, 0], [Y1, 0.1], [LF, 0.15], [LF + 5, 1, 'back'], [F1, 1]]);
  const puff = track([[F0, 0.3], [A + 4, 0.75], [E1, 0.15], [E2, 0.1], [Y0 - 5, 0.1], [Y0, 0.8, 'out'], [Y0 + 7, 0], [Y1 - 1, 0.1], [Y1 + 3, 0.5], [LF, 0.1], [LF + 6, 0.55], [F1, 0.5]]);
  const brow = track([[F0, 0], [E1, 0], [E1 + 4, 0.7, 'back'], [E2, 0.3], [E2 + 4, 0.55], [Y0, -0.5], [Y0 + 11, 1, 'out'], [Y1, 0.2], [LF - 1, 0], [LF + 3, 1, 'back'], [F1, 0.8]]);
  const blush = track([[F0, 0.45], [Y0, 0.45], [Y0 + 11, 0.9], [Y1 + 2, 0.55], [LF + 6, 1], [F1, 1]]);
  // anticipation squash, long yawn stretch with a tremble at the top, slump, then a weightless pop
  const sq0 = track([[F0, 0.97], [A + 4, 1.03], [E1 - 2, 0.98], [E1 + 2, 1.03, 'out'], [E2, 1], [E2 + 3, 1.05, 'out'], [E2 + 6, 0.98], [Y0 - 1, 0.86, 'io'], [Y0 + 11, 1.13, 'io'], [Y1 - 7, 1.12], [Y1, 0.9, 'in'], [Y1 + 3, 1.02], [LF - 1, 0.93], [LF + 4, 1.1, 'out'], [LF + 9, 0.99], [F1, 1.01]]);
  const trem = f => { const t = clamp((f - Y0 - 9) / 3) * clamp((Y1 - 6 - f) / 3); return t * Math.sin(f * 2.1); };
  // head: roll (lolls while asleep), pitch (+ looks up), yaw
  const roll = track([[F0, 17], [A + 4, 14], [E1 - 1, 16], [E1 + 4, 11], [E2, 12], [E2 + 5, 2, 'back'], [Y0, 4], [Y0 + 11, -7], [Y1 - 6, -6], [Y1 + 1, 3], [LF, 0], [F1, -3]]);
  const pitch = track([[F0, -7], [E1, -7], [E1 + 5, -3], [E2, -4], [E2 + 5, 1], [Y0, -9, 'out'], [Y0 + 11, 12], [Y1 - 6, 12], [Y1 + 1, -5, 'in'], [LF - 1, -4], [LF + 6, 9, 'back'], [F1, 6]]);
  const yaw = track([[F0, 5], [E1, 5], [E1 + 7, 1], [E2, 1], [E2 + 6, 5], [Y0, 2], [Y1, 0], [LF, 0], [F1, -4]]);

  // gaze: bleary drift, a slow look left, then down at whoever woke it, then up, and it stays up
  const lookX = track([[F0, 0], [E1 + 3, 0.1], [E1 + 8, -0.75, 'io'], [E2, -0.7], [E2 + 7, 0.1], [Y0, 0], [Y1 + 2, 0.1], [LF - 1, 0.1], [LF + 3, 0.05], [F1, 0.2]]);
  const lookY = track([[F0, 0], [E1 + 3, -0.1], [E2, -0.25], [E2 + 7, -0.55], [Y0, -0.4], [Y1 + 2, -0.45], [LF - 2, -0.35], [LF + 2, 0.7, 'back'], [F1, 0.62]]);
  // the snore bubble swells once more and pops; the pop is what wakes it
  const bub = track([[F0, 0.55], [A + 1, 0.42], [E1 - 2, 1.12, 'io'], [E1 - 1, 1.3], [E1, 0, 'lin'], [F1, 0]]);

  const breath = track([[F0, 0.2], [E1 - 2, 1], [E1 + 4, 0.3], [Y0, 0.1], [Y0 + 11, 1], [Y1, 0], [LF, 0.2], [F1, 0.7]]);

  const moon = await K.asset('moon', { bubble: 'manual', breathe: false });
  const carrier = K.empty('s13_moon'); moon.root.parent = carrier; const loc = [], rot = [];
  for (let f = F0; f <= F1; f++) {
    loc.push([f, pos(f)]); rot.push([f, [-pitch(f) * DEG, (roll(f) + 1.1 * trem(f)) * DEG, yaw(f) * DEG]]);
    if (moon.face) moon.face(f, { lidL: clamp(lidA(f)), lidR: clamp(lidB(f)), mouth: clamp(mouth(f) + 0.04 * trem(f)), smile: smile(f), puff: clamp(puff(f)), brow: brow(f), blush: blush(f), lookX: lookX(f), lookY: lookY(f) });
    if (moon.bubble) moon.bubble(f, bub(f)); if (moon.breathe) moon.breathe(f, breath(f));
    if (moon.squash) moon.squash(f, sq0(f) + 0.012 * trem(f));
  }
  K.key(carrier, 'location', loc); K.key(moon.root, 'rotation_euler', rot);

  if (hill.moonAt) for (let f = F0; f <= F1; f += 6) hill.moonAt(f, pos(f));

  // ---- the girl, back to us at the rail, where s14 finds her: hops back from the yawn, then looks up
  const scooter = await K.asset('scooter', {}, { location: [3, 2, 0], rotation: [0, 0, 0.35] });
  const G = [-0.9, 1.9, 0], girl = await K.asset('girl', {}, { rotation: [0, 0, Math.PI / 2] });
  K.key(girl.root, 'location', [[F0, G], [Y0, G], [Y0 + 5, G], [Y0 + 9, [G[0], G[1] - 0.22, 0.2]], [Y0 + 13, [G[0], G[1] - 0.4, 0]], [Y1 - 5, [G[0], G[1] - 0.4, 0]], [Y1 + 4, [G[0], G[1] - 0.62, 0]], [LF + 6, [G[0], G[1] - 0.2, 0]], [F1, G]]);
  if (girl.pose) for (const f of [F0, F1]) girl.pose(f, 'stand', 1);
  if (girl.look) for (const [f, y, p] of [[F0, 0, 0.35], [E1, 0, 0.35], [Y0, 0.05, 0.3], [Y0 + 10, 0, 0.55], [Y1, 0, 0.2], [LF, 0, 0.35], [F1, 0, 0.65]]) girl.look(f, y, p);
  await K.asset('rope', { data: 'rope_climb', from: scooter.sockets?.hitch, to: moon.sockets?.tie, moon: moon.root });

  // ---- the bubble bursts into droplets
  if (moon.bubble) { const a = roll(E1) * DEG, m = pos(E1), c = [m[0] + 0.88 * Math.cos(a) - 1.08 * Math.sin(a), m[1] - 3.5, m[2] - 0.88 * Math.sin(a) - 1.08 * Math.cos(a)], dm = K.glowMat('#D6F4FF', 1.05, 's13_drop');
    for (let i = 0; i < 9; i++) { const q = 2 * Math.PI * (i + 0.3 * (i % 2)) / 9, o = K.sphere('s13_drop_' + i, 0.04 + 0.022 * (i % 3), dm, null, 14, 9), at = k => [c[0] + Math.cos(q) * k, c[1] - 0.2, c[2] + Math.sin(q) * k];
      const e = at(1.35 + 0.2 * (i % 3)); K.key(o, 'location', [[E1 - 1, at(0.72)], [E1 + 2, at(1.15 + 0.15 * (i % 3))], [E1 + 6, [e[0], e[1], e[2] - 0.35]]]); K.key(o, 'scale', [[E1 - 2, 0], [E1 - 1, 0.6], [E1 + 1, 1.2], [E1 + 6, 0]].map(([f, v]) => [f, [v, v, v]])); } }

  // ---- the yawn's breath: three soft puffs roll out as the mouth closes, drift up and shrink
  const pm = K.toon(['#FFFFFF', '#C9C4F2'], { name: 's13_puff', rim: 0.25, nightTint: 0.15 });
  [[-0.35, 0.95, 0], [0.3, 0.75, 2], [0.02, 0.55, 5]].forEach(([dx, big, d], i) => {
    const o = K.sphere('s13_puff_' + i, 0.42, pm, null, 28, 18); K.ink(o, 0.03, '#7C6BB8'); const f0 = Y1 - 5 + d, m = pos(f0), p = [m[0] - 0.1, m[1] - 3.2, m[2] - 1.15];
    K.key(o, 'location', [[f0, p], [f0 + 6, [p[0] + dx * 2.2, p[1] - 0.8, p[2] - 0.35 + i * 0.12]], [f0 + 17, [p[0] + dx * 4.4, p[1] - 1.0, p[2] + 0.5 + i * 0.3]]]);
    K.key(o, 'scale', [[f0 - 1, 0], [f0, 0.1], [f0 + 5, big], [f0 + 10, big * 0.85], [f0 + 17, 0]].map(([f, v]) => [f, [v * 1.15, v, v * 0.9]]));
  });

  // ---- camera: creeps in on the eye, is pushed back by the yawn, then lets the moon float up out of it
  const dist = track([[F0, 10.4], [E1 - 2, 10.0], [E2, 9.5], [Y0, 9.3], [Y0 + 12, 12.2, 'io'], [Y1 + 2, 11.4], [F1, 12.2]]);
  const up = track([[F0, 0.5], [E2, 0.55], [Y0, 0.5], [Y0 + 12, 0.35], [LF, 0.35], [F1, 0.75]]);   // aim above the centre
  const low = track([[F0, -0.6], [Y0, -0.7], [Y0 + 12, -1.7], [F1, -2.3]]);                           // camera height from the centre
  const side = track([[F0, 1.0], [Y0, 0.6], [F1, -0.4]]);
  const rows = [];
  for (let f = F0; f <= F1; f++) { const c = smooth(f), w = f / 24; rows.push([f, [c[0] + side(f) + 0.04 * Math.sin(w * 2.3), c[1] - dist(f), c[2] + low(f) + 0.03 * Math.sin(w * 3.1)], [c[0], c[1], c[2] + up(f)], 35]); }
  K.cameraMove(rows);
}
