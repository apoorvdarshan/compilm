// s17 (1165-1200): she trudges home down the silver road; the scooter hangs from the smiling moon, its headlight lights her way. Title.
import { hangingRig, night, onScreen } from './s16.js';

export async function build(K) {
  const [F, L] = K.story.SHOTS.s17, hill = await night(K);
  const road = hill.road || (u => [-40 + 40 * u, -6 + 6 * u, -16 + 16 * u, 0.4]);
  // Down the road towards us: slow heavy steps, one every 9 frames, sinking a little on each.
  const girl = await K.asset('girl', {}), STEP = 9, stride = girl.STRIDE ?? 0.34, U0 = 0.815, rows = [], rot = [], U = {};
  { let u = U0, p = road(u); for (let f = F - 6; f <= L + 6; f++) { U[f] = u; let d = 0; const want = stride / STEP; while (d < want) { u -= 0.0004; const q = road(u); d += Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]); p = q; } } }
  const u = f => U[f];
  for (let f = F - 6; f <= L + 6; f++) { const p = road(u(f)), k = (f - F) / STEP * Math.PI; rows.push([f, [p[0], p[1], p[2] + 0.05]]); rot.push([f, [0.05 * Math.sin(k), 0.13, p[3] + Math.PI + 0.05 * Math.sin(k)]]); }
  K.key(girl.root, 'location', rows, 'LINEAR'); K.key(girl.root, 'rotation_euler', rot, 'LINEAR');
  if (girl.pose) for (let f = F - STEP, i = 0; f <= L + STEP; f += STEP, i++) { girl.pose(f, i % 2 ? 'walkB' : 'walkA', 1); if (girl.face) girl.face(f, { mouth: 'flat', eyes: 'dot', brow: -0.7 }); }
  if (girl.look) { girl.look(F - 6, 0, -0.3); girl.look(L + 6, 0, -0.3); }
  const g = road(u((F + L) >> 1)), lens = 30, c0 = [g[0] - 8.6, g[1] - 7.6, g[2] - 0.6], T = [g[0] + 1.2, g[1] + 1.6, g[2] + 4.6];
  const c1 = [c0[0] - 0.9, c0[1] - 0.8, c0[2] + 0.25];
  K.cameraMove([[F - 6, c0, T, lens], [L + 6, c1, [T[0], T[1], T[2] + 0.1], lens]], 'LINEAR');
  const at = onScreen(K, c0, T, lens, 0.47, 0.435, 11.8), rig = await hangingRig(K, { first: F, last: L, at, size: 0.4, power: 260, hang: 0.5, scooter: 1.6, faceTo: [c0[0], c0[1], c0[2] + 2.5], yaw: Math.atan2(T[1] - c0[1], T[0] - c0[0]) - Math.PI / 2, drift: 0.03, light: 1, hill });
  const m = rig.moon; if (m.face) { m.face(F - 6, { lidL: 0.25, lidR: 0.25, smile: 1, blush: 1, lookY: -0.8 }); m.face(1180, { lidL: 0.25, lidR: 0.25 }); m.face(1183, { lidL: 1, lidR: 1 }); m.face(1186, { lidL: 0.25, lidR: 0.25 }); m.face(L + 6, { lidL: 0.3, lidR: 0.3 }); }
  // the headlight really finds her: a warm pool that swings with the scooter
  const spot = K.lamp('homelight', [g[0], g[1], g[2] + 4], { energy: 420, color: '#FFE0A0', size: 0.4 });
  K.key(spot, 'location', rows.map(([f, p]) => { const s = rig.at[f].scooter, q = rig.at[(F + L) >> 1].scooter; return [f, [p[0] - 0.9 + (s[0] - q[0]) * 0.35, p[1] - 0.8 + (s[1] - q[1]) * 0.35, p[2] + 3]]; }), 'LINEAR');
  await K.asset('nightfx', { fx: ['stars', 'fireflies'], always: true, count: 700, size: 0.6 });
  const title = await K.asset('title', {});
  if (title.attach) title.attach(K.D.objects.get('CAM'), { x: 0.5, y: 0.225, width: 0.5, lens }); if (title.show) title.show(K.story.fr(K.story.CUES.title));
  return { rig, girl, hill, title };
}
