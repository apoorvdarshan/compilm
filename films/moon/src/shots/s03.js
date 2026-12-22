// s03: THE HERO FRAME. Low behind the girl: she stops dead beside her scooter, the giant moon asleep in mirror water, burning sky.
import { stage, smooth, lerp } from './s01.js';
const D2R = Math.PI / 180;
export async function build(K) {
  const [a, b] = K.story.SHOTS.s03;
  K.setGlobals({ dusk: 0.1, glow: 0.4 });
  await stage(K, a, b);
  const sc = await K.asset('scooter', {}, { location: [-1.55, 0.15, 0.5], rotation: [0, 0, 6 * D2R] });
  if (sc.light) for (const f of [a - 6, b + 6]) sc.light(f, 0.5);
  if (sc.tilt) for (const f of [a - 6, b + 6]) sc.tilt(f, 0.08);
  const girl = await K.asset('girl', {}, { location: [-1.05, -0.5, 0.5], rotation: [0, 0, 78 * D2R] });
  if (girl.pose) { girl.pose(a - 6, 'stand', 1); girl.pose(b + 6, 'stand', 1); }
  if (girl.look) { girl.look(a - 6, 0, -0.05); girl.look(a + 6, 0, 0); girl.look(a + 22, -0.1, 0.32); girl.look(b + 6, -0.12, 0.36); }
  const rows = [];
  for (let f = a - 6; f <= b + 6; f += 2) {
    const t = (f - a) / (b - a), e = 1 - (1 - Math.min(1, Math.max(0, t / 0.72))) ** 3, d = t;
    rows.push([f, lerp([-0.9, -6.6, 1.35], [-0.35, -7.0, 2.75], e).map((v, i) => v + [0.12, 0.45, 0][i] * d), lerp([-0.6, 9, 1.9], [-0.1, 9, 1.75], e), 34]);
  }
  K.cameraMove(rows);
}
