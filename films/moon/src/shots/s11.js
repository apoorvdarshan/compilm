// s11 (745-792): front close, low. The girl grits over the handlebars; the sleeping moon, in stolen laundry, fills the sky.
import { towRig, ss, mix, span, clamp } from './s10.js';
export async function build(K) {
  K.setGlobals({ dusk: 0.65, glow: 0.45 });
  const A = 739, B = 798;
  await K.asset('lane_set');
  // cheat: pull the moon in close and centre it over her
  const R = await towRig(K, A, B, { turn: f => 0.1 * Math.sin((f - A) * 0.13), moonOff: f => [0, -1.2, -0.6] });
  const { T, moon, girl, sc, mp } = R;
  await K.asset('laundry', { mode: 'dragged', first: A, last: B, moon: moon.root });
  const cat = await K.asset('cat'), C = span(A, B);
  K.key(cat.root, 'location', C.map(f => { const m = mp(f); return [f, [m[0] + 0.5, m[1] - 0.7, m[2] + 2.8 * T(f).sq]]; }), 'LINEAR');
  K.key(cat.root, 'rotation_euler', C.map(f => [f, [0, 0.06 * Math.sin(f * 0.26), -Math.PI / 2]]), 'LINEAR'); cat.root.scale = [1.7, 1.7, 1.7];
  if (cat.pose) { cat.pose(A, 'ride'); cat.pose(B, 'ride'); } if (cat.tail) for (const f of span(A, B, 5)) cat.tail(f, Math.sin(f * 0.5));

  if (moon.face) for (const [f, v] of [[A, { mouth: 0.05, puff: 0 }], [752, { mouth: 0.35, puff: 0.7 }], [762, { mouth: 0.08, puff: 0 }], [774, { mouth: 0.4, puff: 0.8, brow: -0.3 }], [786, { mouth: 0.05, puff: 0, smile: 0.8 }], [B, { mouth: 0.2, puff: 0.3, smile: 0.6 }]])
    moon.face(f, { lidL: 1, lidR: 1, smile: 0.4, brow: 0, blush: 0.8, ...v });
  if (girl.pose) for (const [f, a] of [[A, 0.8], [750, 1], [758, 0.75], [768, 1], [778, 0.7], [788, 1], [B, 0.9]]) girl.pose(f, 'lean', a);
  if (girl.look) for (const [f, y, p] of [[A, 0, 0], [756, 0, -0.05], [760, 0.35, 0.3], [767, 0.35, 0.3], [771, 0, 0], [B, 0, 0.05]]) girl.look(f, y, p);

  // camera runs backwards in front of her, low, sinking and closing in
  const rows = span(A, B, 2).map(f => { const s = T(f).s, m = mp(f), t = ss(A, B, f), sh = 0.02 * Math.sin(f * 2.1);
    return [f, [mix(0.75, 0.35, t), s[1] - mix(3.2, 2.6, t), mix(0.8, 0.65, t) + sh], [mix(s[0], m[0], 0.35), s[1] + 1, mix(2.05, 2.25, t) + sh], mix(23, 24.5, t)]; });
  K.cameraMove(rows, 'LINEAR');
}
