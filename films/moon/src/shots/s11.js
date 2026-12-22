// s11 (745-792): front close, low. The girl grits over the handlebars; the sleeping moon, in stolen laundry, fills the sky.
import { wearIt, towRig, onMoon, curve, ss, mix, span } from './s10.js';
export async function build(K) {
  const A = 739, B = 798; K.setGlobals({ dusk: 0.65, glow: 0.55 });
  K.key(K.scene(), '["glow"]', [[A, 0.34], [757, 0.42], [771, 0.35], [785, 0.42], [B, 0.36]]);
  // cheat: the moon hangs closer, looks down at us, and swings gently
  const { T, moon, girl, mp, mr } = await towRig(K, A, B, { turn: f => 0.1 + 0.1 * Math.sin((f - A) * 0.16), nod: () => 0.34, moonOff: () => [0, -1.9, -0.35] });
  await K.asset('lane_set');
  const wash = wearIt(await K.asset('laundry', { mode: 'dragged', first: A, last: B, moon: moon.root }));
  if (wash.cap) wash.cap.rotation_euler = [0.02, -0.42, 0]; // pull the nightcap down over the brow so the lens sees it
  const cat = await K.asset('cat', { pose: 'ride' }), F = span(A, B), S = 1.9;
  K.key(cat.root, 'location', F.map(f => [f, onMoon(mp(f), mr(f), [1.45, -1.35, 2.2 * T(f).sq])]), 'LINEAR'); cat.root.scale = [S, S, S];
  K.key(cat.root, 'rotation_euler', F.map(f => [f, [0.05 * Math.sin(f * 0.3), 0.12, -Math.PI / 2 + 0.15]]), 'LINEAR');
  if (cat.tail) for (const f of span(A, B, 5)) cat.tail(f, Math.sin(f * 0.5)); if (cat.blink) cat.blink(772, true);
  // one slow snore: cheeks fill, bubble grows, all let go
  if (moon.face) for (const [f, v] of [[A, { mouth: 0.05 }], [750, { mouth: 0.05, puff: 0.2 }], [761, { mouth: 0.02, puff: 1, brow: 0.3 }], [768, { mouth: 0.6, puff: 0 }], [777, { mouth: 0.1, smile: 0.8 }], [789, { mouth: 0.02, puff: 1, brow: 0.3 }], [B, { mouth: 0.5, puff: 0.1 }]])
    moon.face(f, { lidL: 1, lidR: 1, smile: 0.5, puff: 0, brow: 0, blush: 0.9, ...v });
  if (moon.bubble) for (const [f, v] of [[A, 0.3], [761, 1], [769, 0.35], [789, 1], [B, 0.5]]) moon.bubble(f, v);
  if (girl.pose) for (const [f, a] of [[A, 0.85], [750, 1], [757, 0.7], [764, 1], [772, 0.72], [780, 1], [788, 0.75], [B, 1]]) girl.pose(f, 'lean', a);
  if (girl.look) for (const [f, y, p] of [[A, 0, 0.1], [755, 0, 0.1], [759, 0.3, 0.45], [766, 0.3, 0.45], [770, 0, 0.12], [B, 0, 0.12]]) girl.look(f, y, p);
  // hold the stare: her own blink would fall on the first frame of the shot
  for (const n of ['girl_blinkEL', 'girl_blinkER']) { const o = K.D.objects.get(n); if (o) K.key(o, 'scale', [[A, [1, 1, 1]], [774, [1, 1, 1]], [776, [1, 1.15, 0.1]], [777, [1, 1.15, 0.1]], [780, [1, 1, 1]], [B, [1, 1, 1]]]); }
  if (girl.face) { girl.face(A, { mouth: 'flat', brow: -1 }); girl.face(B, { mouth: 'flat', brow: -1 }); }
  // camera runs backwards in front of her, low, sinking and closing in
  const px = curve(span(A, B, 8).map(f => [f, T(f).s[0]]));
  K.cameraMove(F.map(f => { const s = T(f).s, m = mp(f), t = ss(A, B, f), j = 0.016 * Math.sin(f * 2.1) + 0.01 * Math.sin(f * 1.3), y = mix(s[1], m[1] - 5.6, 0.25);
    return [f, [px(f) * 0.6 + mix(0.75, 0.35, t), y - mix(3.45, 3.15, t), mix(0.85, 0.7, t) + j], [mix(px(f), m[0], 0.4), y + 1, mix(2.3, 2.35, t) + j], mix(23.5, 24.5, t)]; }), 'LINEAR');
}
