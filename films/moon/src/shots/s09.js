// s09, frames 577-672: down the village lane towards the lens. She tows it, it boings off the roofs, the lane lights up.
// Motion comes from data/tow.bin (Blood). Without it the same beats run on simple parabolas, so the shot always plays.
const SIDE = [-1, 1, -1, 1];
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, t) => a + (b - a) * t;
const ease = (x, a, b) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const rnd = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

export async function build(K) {
  const [F0, F1] = K.story.SHOTS.s09, A = F0 - 6, B = F1 + 6, frames = Array.from({ length: B - A + 1 }, (_, i) => A + i);
  const HITS = K.story.CUES.bounce.map(K.story.fr);
  const since = f => { let k = -1; HITS.forEach((h, i) => { if (f >= h) k = i; }); return k < 0 ? [1e3, 0] : [f - HITS[k], k]; };

  // ---- motion -------------------------------------------------------------------------------------------------------
  const tow = K.blood('tow');
  const fake = f => {
    const sy = 50 - (f - 577) * 0.223, all = [HITS[0] - 21, ...HITS, HITS[3] + 21, HITS[3] + 42], sides = [1, ...SIDE, -1, 1];
    let i = 0; while (i < all.length - 2 && f >= all[i + 1]) i++;
    const u = clamp((f - all[i]) / (all[i + 1] - all[i]), -0.3, 1), n = Math.min(f - all[i], all[i + 1] - f + 40), hop = 4 * u * (1 - u);
    const near = Math.min(Math.abs(f - all[i]), Math.abs(all[i + 1] - f)), x = mix(sides[i], sides[i + 1], u) * 1.7;
    const sq = near < 2.5 ? 0.7 + near * 0.08 : 1 + 0.12 * Math.exp(-(n - 3) / 5) * Math.cos((n - 3) * 0.9);
    return [0.25 * Math.sin(f * 0.13), sy, 0, -Math.PI / 2 + 0.07 * Math.cos(f * 0.13), x, sy + 6.2, 6.3 + 2.4 * hop, -0.12 + 0.25 * hop, x * 0.16, -x * 0.1, sq, 0.1, 5.4, near < 2 ? 1 : 0];
  };
  const rows = tow ? tow.f32.length / tow.stride : 0;
  const at = f => { if (!tow) return fake(f); const i = clamp(Math.floor((f - tow.first) / (tow.step || 1)), 0, rows - 1) * tow.stride, r = Array.from(tow.f32.subarray(i, i + 14));
    if (f < tow.first) { const q = tow.f32, s = tow.stride, d = tow.first - f; for (const c of [0, 1, 2, 4, 5, 6]) r[c] -= (q[s + c] - q[c]) * d; } return r; };
  const T = Object.fromEntries(frames.map(f => [f, at(f)]));

  // ---- cast ---------------------------------------------------------------------------------------------------------
  const rig = K.empty('s09_rig'), yank = K.empty('s09_yank', rig);
  const moon = await K.asset('moon', { bubble: 'manual', breathe: false }), scooter = await K.asset('scooter'), girl = await K.asset('girl');
  scooter.root.parent = yank; girl.root.parent = yank;
  K.key(rig, 'location', frames.map(f => [f, T[f].slice(0, 3)]), 'LINEAR'); K.key(rig, 'rotation_euler', frames.map(f => [f, [0, 0, T[f][3]]]), 'LINEAR');
  K.key(moon.root, 'location', frames.map(f => [f, T[f].slice(4, 7)]), 'LINEAR'); K.key(moon.root, 'rotation_euler', frames.map(f => [f, T[f].slice(7, 10)]), 'LINEAR');
  // every rebound snatches the back wheel off the road; it slaps down again
  const lift = f => { const [n] = since(f - 3); return n < 9 ? Math.sin(Math.PI * n / 9) : n < 14 ? 0.18 * Math.sin(Math.PI * (n - 9) / 5) : 0; };
  K.key(yank, 'location', frames.map(f => [f, [0, 0, 0.3 * lift(f) + 0.015 * Math.sin(f * 2.4)]]), 'LINEAR');
  K.key(yank, 'rotation_euler', frames.map(f => [f, [0.05 * Math.sin(f * 0.45), 0.34 * lift(f), 0]]), 'LINEAR');
  if (moon.standin) K.key(moon.root, 'scale', frames.map(f => [f, [1 / Math.sqrt(T[f][10]), 1 / Math.sqrt(T[f][10]), T[f][10]]]), 'LINEAR');
  else {
    for (const f of frames) moon.squash?.(f, T[f][10], T[f][8]);
    if (moon.bubble) { moon.bubble(A, 0.3); for (const h of HITS) { moon.bubble(h - 1, 1); moon.bubble(h + 1, 0); moon.bubble(h + 5, 0); } moon.bubble(B, 0.8); } // snot bubble pops on every bounce
    const face = (f, o) => moon.face?.(f, { lidL: 1, lidR: 1, mouth: 0.12, smile: 0.1, puff: 0.2, brow: 0, blush: 0.6, ...o }); face(A);
    for (const h of HITS) { face(h - 2); face(h, { puff: 1, mouth: 0, smile: -0.5, brow: -0.7, blush: 1 }); face(h + 4, { puff: 0.1, mouth: 0.75, smile: -0.1, brow: 0.6 }); face(h + 12); }
  }
  scooter.putter?.(A, B, 0.012); if (scooter.steer) for (let f = A; f <= B; f += 3) scooter.steer(f, 0.16 * Math.sin(f * 0.42));
  let run = 0; for (const f of frames) { if (f > A) run += Math.hypot(T[f][0] - T[f - 1][0], T[f][1] - T[f - 1][1]); scooter.roll?.(f, run); }
  scooter.light?.(A, 1); scooter.light?.(B, 1);
  if (girl.pose) { girl.pose(A, 'ride', 1); for (const h of HITS) { girl.pose(h - 1, 'ride', 1); girl.pose(h + 5, 'lean', 1); girl.pose(h + 14, 'ride', 1); } }
  if (girl.look) { girl.look(A, 0, 0); girl.look(HITS[1] + 2, 0, 0); girl.look(HITS[1] + 7, 0.9, 0.35); girl.look(HITS[1] + 13, 0.9, 0.35); girl.look(HITS[2] - 2, 0, -0.05); girl.look(B, 0, -0.05); }

  // ---- rope: measured from the real sockets while the scene is still small ----------------------------------------------
  const world = (r, name, off) => { const o = r.sockets?.[name] || r.root, m = o.matrix_world, p = m.matmul(K.Vector(r.sockets?.[name] ? [0, 0, 0] : off)); return [p.x, p.y, p.z]; };
  const N = 18, pts = Array.from({ length: N }, () => []);
  for (const f of frames) { K.scene().frame_set(f); const a = world(scooter, 'hitch', [-0.85, 0, 0.7]), b = world(moon, 'tie', [0, -1.6, -2.5]), [n] = since(f), slack = n < 12 ? 0.75 * Math.sin(Math.PI * n / 12) : 0;
    for (let i = 0; i < N; i++) { const u = i / (N - 1), s = Math.sin(Math.PI * u); pts[i].push([f, [mix(a[0], b[0], u) + 0.14 * s * slack * Math.sin(u * 9 + f), mix(a[1], b[1], u), mix(a[2], b[2], u) - (0.12 + slack) * s, 1]]); } }
  const rope = K.tube('s09_rope', pts.map(p => p[0][1].slice(0, 3)), 0.055, K.toon('rope'));
  pts.forEach((p, i) => K.key(rope.data, `splines[0].points[${i}].co`, p, 'LINEAR'));

  // ---- the lane -----------------------------------------------------------------------------------------------------
  const lane = await K.asset('lane_set');
  if (lane.standin) blockLane(K);
  if (![...K.D.objects].some(o => /^sky/i.test(o.name))) { const sky = await K.asset('sky', { set: 'village' }); if (sky.standin) K.sun({ energy: 2.6, dir: [0.35, 0.8, -0.5], color: '#C9B8FF' }); }
  if (lane.lampWave) for (let f = A; f <= B; f += 2) lane.lampWave(f, T[f][5] - 3);

  // ---- gags: at each hit tiles jump, dust puffs, and everything loose in the lane hops ------------------------------------
  const puff = K.toon(['#FFF3E2', '#C9A6E6'], { name: 's09_puff', soft: 0.12 }), tile = K.toon('tile');
  HITS.forEach((h, k) => {
    const m = T[h], sx = Math.sign(m[4]) || SIDE[k], cx = m[4] + sx * 1.7, cy = m[5], cz = m[6] - 2.3;
    for (let i = 0; i < 9; i++) { const a = i / 9 * 2 * Math.PI, r0 = 0.32 + 0.3 * rnd(i + k * 20), p = K.sphere(`s09_puff${k}_${i}`, r0, puff, null, 16, 10), d = 1.5 + 0.8 * rnd(i * 3 + k);
      K.key(p, 'location', [[h, [cx, cy, cz]], [h + 5, [cx + Math.cos(a) * d, cy - 0.6 + Math.sin(a) * d * 0.7, cz + 0.5]], [h + 15, [cx + Math.cos(a) * d * 1.4, cy - 0.6 + Math.sin(a) * d, cz + 1.2]]]);
      K.key(p, 'scale', [[h - 1, [0, 0, 0]], [h + 3, [1.2, 1.2, 1.2]], [h + 8, [0.9, 0.9, 0.9]], [h + 15, [0, 0, 0]]]); K.key(p, 'hide_render', [[A - 1, 1], [h - 1, 0], [h + 15, 1]], 'CONSTANT'); }
    for (let i = 0; i < 12; i++) { const q = K.box(`s09_tile${k}_${i}`, 0.34, 0.42, 0.07, tile, null, 0.02), s = i + k * 40, vx = -sx * (0.02 + 0.11 * rnd(s)) , vy = -0.03 - 0.12 * rnd(s + 9), vz = 0.2 + 0.18 * rnd(s + 5), L = [], R = [];
      for (let n = 0; n <= 34; n++) { const z = cz + vz * n - 0.0125 * n * n; L.push([h + n, [cx + (rnd(s + 2) - 0.5) * 1.8 + vx * n, cy + (rnd(s + 3) - 0.5) * 2 + vy * n, Math.max(0.05, z)]]); R.push([h + n, [n * 0.31 * (rnd(s + 6) + 0.4), n * 0.27 * (rnd(s + 7) - 0.3), n * 0.1]]); }
      K.key(q, 'location', L, 'LINEAR'); K.key(q, 'rotation_euler', R, 'LINEAR'); K.key(q, 'hide_render', [[A - 1, 1], [h, 0], [h + 34, 1]], 'CONSTANT'); }
  });
  const hop = (ob, z, amp, lag = 0) => K.key(ob, 'location', frames.map(f => { const [n] = since(f - 1 - lag), y = n < 8 ? Math.sin(Math.PI * n / 8) : 0; return [f, [ob.location.x, ob.location.y, z + amp * y]]; }), 'LINEAR');
  for (const [i, [who, x, y, turn]] of [['granny', -1.95, 31.2, 0.25], ['kid', 1.9, 29.4, -0.3]].entries()) {
    const v = await K.asset('villagers', { who }, { location: [x, y, 0], rotation: [0, 0, turn] }); hop(v.root, 0, 0.22, i);
    if (v.lookUp) { v.lookUp(A, 0.25); v.lookUp(HITS[1], 0.5); v.lookUp(HITS[2], 1); v.lookUp(B, 1); }
  }

  // ---- light: the moon washes the walls; each hit pulses gently -----------------------------------------------------------
  K.setGlobals({ dusk: 0.65 }); const s = K.scene(); s.glow = 0.5;
  K.key(s, '["glow"]', [[A, 0.45], ...HITS.flatMap(h => [[h - 1, 0.45], [h + 2, 0.72], [h + 13, 0.48]]), [B, 0.5]]);

  // ---- camera: hub-cap low, reversing down the lane slower than she rides, jolted by every hit ----------------------------
  K.cameraMove(frames.map(f => { const m = T[f], [n, k] = since(f), j = n < 12 ? Math.exp(-n / 3.2) * Math.cos(n * 1.9) : 0;
    const D = mix(mix(14.5, 9.4, ease(f, A, 625)), 6.2, ease(f, 612, 668)), y = m[1] - D, u = ease(f, A, 660);
    return [f, [mix(-1.1, 0.75, u) + 0.05 * j * SIDE[k], y, mix(1.15, 0.6, u) + 0.09 * j], [mix(0.1, 0.12 * m[4] + 0.1, u), m[1] + 3.2, mix(4.5, 4.1, u) + 0.32 * j], mix(30, 27, u)]; }), 'LINEAR');
}

// Blockout only, used while lane_set is missing.
function blockLane(K) {
  K.mesh('bl_road', [[-2.6, -20, 0], [2.6, -20, 0], [2.6, 90, 0], [-2.6, 90, 0]], [[0, 1, 2, 3]], K.toon('road'));
  K.mesh('bl_ground', [[-80, -20, -0.02], [80, -20, -0.02], [80, 90, -0.02], [-80, 90, -0.02]], [[0, 1, 2, 3]], K.toon('grass'));
  const win = K.glowMat('#FFC56B', 1.4);
  for (let i = 0; i < 11; i++) for (const sd of [-1, 1]) { const y = 3 + i * 5.6; if (sd > 0 && y > 17 && y < 30) continue; const h = 5 + rnd(i * 2 + sd) * 0.8;
    const b = K.box(`bl_h${i}_${sd}`, 5, 5, h, K.toon('plaster'), null, 0.05); b.location = [sd * 5.6, y, h / 2];
    const r = K.mesh(`bl_r${i}_${sd}`, [[-3, -2.8, 0], [3, -2.8, 0], [3, 2.8, 0], [-3, 2.8, 0], [0, -2.8, 1.5], [0, 2.8, 1.5]], [[0, 1, 4], [1, 2, 5, 4], [2, 3, 5], [3, 0, 4, 5]], K.toon(i % 2 ? 'tile' : 'tileRed'), null, false); r.location = [sd * 5.6, y, h];
    for (const [dy, z] of [[-1.2, 1.6], [1.2, 1.6], [-1.2, 3.9], [1.2, 3.9]]) { const w = K.box(`bl_w${i}_${sd}_${dy}_${z}`, 0.1, 1.1, 1, win, null, 0); w.location = [sd * 3.08, y + dy, z]; } }
}
