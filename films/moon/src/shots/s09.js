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
  const rig = K.empty('s09_rig'), pivot = K.empty('s09_pivot', rig), yank = K.empty('s09_yank', pivot); yank.location = [0.57, 0, 0];
  const moon = await K.asset('moon', { bubble: 'manual', breathe: false }), scooter = await K.asset('scooter'), girl = await K.asset('girl');
  scooter.root.parent = yank; girl.root.parent = yank;
  K.key(rig, 'location', frames.map(f => [f, T[f].slice(0, 3)]), 'LINEAR'); K.key(rig, 'rotation_euler', frames.map(f => [f, [0, 0, T[f][3]]]), 'LINEAR');
  K.key(moon.root, 'location', frames.map(f => [f, T[f].slice(4, 7)]), 'LINEAR'); K.key(moon.root, 'rotation_euler', frames.map(f => [f, T[f].slice(7, 10)]), 'LINEAR');
  // the rope snatches her into a wheelie, then she slaps down again and wobbles
  const back = f => { const [n] = since(f - 3); return n < 9 ? 0.4 * Math.sin(Math.PI * n / 9) : 0; }, wheelie = f => tow?.pitch ? tow.pitch[clamp(f - tow.first, 0, tow.pitch.length - 1)] : back(f);
  K.key(pivot, 'location', frames.map(f => [f, [-0.57, 0, 0.012 * Math.sin(f * 2.4)]]), 'LINEAR');
  K.key(pivot, 'rotation_euler', frames.map(f => [f, [tow ? T[f][11] : 0.05 * Math.sin(f * 0.45), -wheelie(f), 0]]), 'LINEAR');
  if (moon.standin) K.key(moon.root, 'scale', frames.map(f => [f, [1 / Math.sqrt(T[f][10]), 1 / Math.sqrt(T[f][10]), T[f][10]]]), 'LINEAR');
  else {
    for (const f of frames) moon.squash?.(f, T[f][10], T[f][8]);
    if (moon.bubble) { moon.bubble(A, 0.3); for (const h of HITS) { moon.bubble(h - 1, 1); moon.bubble(h + 1, 0); moon.bubble(h + 5, 0); } moon.bubble(B, 0.8); } // snot bubble pops on every bounce
    const face = (f, o) => moon.face?.(f, { lidL: 1, lidR: 1, mouth: 0.12, smile: 0.1, puff: 0.2, brow: 0, blush: 0.6, ...o }); face(A);
    for (const h of HITS) { face(h - 2); face(h, { puff: 1, mouth: 0, smile: -0.5, brow: -0.7, blush: 1 }); face(h + 4, { puff: 0.1, mouth: 0.75, smile: -0.1, brow: 0.6 }); face(h + 12); }
  }
  scooter.putter?.(A, B, 0.012); if (scooter.steer) for (let f = A; f <= B; f += 3) scooter.steer(f, 0.16 * Math.sin(f * 0.42));
  let run = 0; for (const f of frames) { if (f > A) run += Math.hypot(T[f][0] - T[f - 1][0], T[f][1] - T[f - 1][1]); scooter.roll?.(f, run); }
  scooter.light?.(A, 0.5); scooter.light?.(B, 0.42); // low enough that her face reads above the lamp
  if (girl.pose) { girl.pose(A, 'ride', 0.2); for (const h of HITS) { girl.pose(h - 1, 'ride', 0.15); girl.pose(h + 5, 'lean', 0.8); girl.pose(h + 14, 'ride', 0.2); } }
  if (girl.look) { girl.look(A, 0, 0); girl.look(HITS[1] + 2, 0, 0); girl.look(HITS[1] + 7, 0.9, 0.35); girl.look(HITS[1] + 13, 0.9, 0.35); girl.look(HITS[2] - 2, 0, -0.05); girl.look(B, 0, -0.05); }
  if (girl.face) { girl.face(A, { mouth: 'flat', eyes: 'dot', brow: -0.6 }); for (const h of HITS) { girl.face(h + 2, { mouth: 'o', eyes: 'dot', brow: 1 }); girl.face(h + 12, { mouth: 'flat', eyes: 'dot', brow: -0.8 }); } }

  // ---- rope ----------------------------------------------------------------------------------------------------------
  const line = scooter.standin || moon.standin ? null : await K.asset('rope', { data: 'rope_tow', from: scooter.sockets.hitch, to: moon.sockets.tie, moon: moon.root });
  if (!line || line.standin) ownRope(K, { frames, scooter, moon, since });

  // ---- the lane -----------------------------------------------------------------------------------------------------
  const lane = await K.asset('lane_set');
  if (lane.standin) blockLane(K);
  // no power lines in this shot: from this low lens they cut across the moon's face or arch over it like a hoop
  for (const o of [...K.D.objects]) if (/^lane_(cross|wires_long)/.test(o.name)) { if (o.animation_data) o.animation_data_clear(); o.hide_render = true; }
  if (![...K.D.objects].some(o => /^sky/i.test(o.name))) { const sky = await K.asset('sky', { set: 'village' }); if (sky.standin) K.sun({ energy: 2.6, dir: [0.35, 0.8, -0.5], color: '#C9B8FF' }); }
  if (!tow && lane.lampWave) for (let f = A; f <= B; f += 2) lane.lampWave(f, T[f][5] - 3); // with tow data the lane lights itself

  // ---- gags: at each hit tiles jump, dust puffs, and everything loose in the lane hops ------------------------------------
  const puff = K.toon(['#FFF6E6', '#F3C9E4'], { name: 's09_puff', soft: 0.12, at: 0.2, nightTint: 0.2 }), tiles = [K.toon('tile'), K.toon('tileRed')]; // tiles hop low, so they rain past the rope and not over the moon's face
  // touchdown is a couple of frames after the cue; the third one lands square across the lane and hits both sides
  HITS.flatMap(h => { const m = T[h + 2], sx = Math.sign(m[4]) || 1; return Math.abs(m[4]) < 0.9 ? [[h + 1, 1], [h + 1, -1]] : [[h + 1, sx]]; }).forEach(([h, sx], k) => {
    const m = T[h + 1], cx = sx * 2.7, cy = m[5] - 2.6, cz = 5.5; // on the lane side of the eave, where the lens sees it
    // puffs squirt outwards along the eaves, never across the moon's face
    for (let i = 0; i < 9; i++) { const u = i / 8 - 0.5, r0 = 0.24 + 0.26 * rnd(i + k * 20), p = K.sphere(`s09_puff${k}_${i}`, r0, puff, null, 20, 12), out = sx * (0.7 * rnd(i * 3 + k) - 0.35), dy = 1.4 + 4.6 * u, up = 0.25 * rnd(i + 7); K.ink(p, 0.018); p.visible_shadow = false;
      K.key(p, 'location', [[h, [cx, cy + 1.4, cz]], [h + 5, [cx + out * 0.7, cy + dy, cz + 0.1 + up]], [h + 14, [cx + out * 1.2, cy + dy * 1.3, cz + 0.5 + up * 2]]]);
      K.key(p, 'scale', [[h - 1, [0, 0, 0]], [h + 3, [1.3, 1.3, 1.1]], [h + 7, [1, 1, 1]], [h + 14, [0, 0, 0]]]); K.key(p, 'hide_render', [[A - 1, 1], [h - 1, 0], [h + 14, 1]], 'CONSTANT'); }
    for (let i = 0; i < 12; i++) { const q = K.box(`s09_tile${k}_${i}`, 0.34, 0.42, 0.07, tiles[i % 3 ? 0 : 1], null, 0.02), s = i + k * 40, vx = -sx * (0.02 + 0.11 * rnd(s)) , vy = -0.03 - 0.12 * rnd(s + 9), vz = 0.06 + 0.12 * rnd(s + 5), L = [], R = [];
      for (let n = 0; n <= 34; n++) { const z = cz + vz * n - 0.0125 * n * n; L.push([h + n, [cx + (rnd(s + 2) - 0.5) * 1.8 + vx * n, cy + (rnd(s + 3) - 0.5) * 2 + vy * n, Math.max(0.05, z)]]); R.push([h + n, [n * 0.31 * (rnd(s + 6) + 0.4), n * 0.27 * (rnd(s + 7) - 0.3), n * 0.1]]); }
      K.key(q, 'location', L, 'LINEAR'); K.key(q, 'rotation_euler', R, 'LINEAR'); K.key(q, 'hide_render', [[A - 1, 1], [h, 0], [h + 34, 1]], 'CONSTANT'); }
  });
  const hop = (ob, z, amp, lag = 0) => K.key(ob, 'location', frames.map(f => { const [n] = since(f - 1 - lag), y = n < 8 ? Math.sin(Math.PI * n / 8) : 0; return [f, [ob.location.x, ob.location.y, z + amp * y]]; }), 'LINEAR');
  for (const [i, [who, x, y, turn]] of [['granny', -1.9, 38.6, Math.PI / 2 - 0.2], ['kid', 1.75, 34.2, Math.PI / 2 + 0.25]].entries()) {
    const v = await K.asset('villagers', { who }, { location: [x, y, 0], rotation: [0, 0, turn] }); hop(v.root, 0, 0.22, i);
    if (v.lookUp) { const t = HITS[1] - 8 + i * 14; v.lookUp(A, 0.1); v.lookUp(t, 0.1); v.lookUp(t + 9, 1); }
  }

  // ---- light: the moon washes the walls; each hit pulses gently -----------------------------------------------------------
  K.setGlobals({ dusk: 0.65 }); const s = K.scene(); s.glow = 0.5;
  K.key(s, '["glow"]', [[A, 0.45], ...HITS.flatMap(h => [[h - 1, 0.45], [h + 2, 0.72], [h + 13, 0.48]]), [B, 0.5]]);

  // ---- camera: hub-cap low, reversing down the lane. It glides on a smoothed path, so when the rope snatches her back she drops
  // away from us. Tilt is solved so her wheels sit near 78 % and the moon's crown stays in the frame; every hit jolts it.
  const smooth = (g, f, w) => { let q = 0; for (let k = -w; k <= w; k++) q += g(clamp(f + k, A, B)); return q / (2 * w + 1); };
  const pos = f => [mix(-0.9, 0.55, ease(f, A, 660)), smooth(g => T[g][1], f, 9) - mix(mix(13, 8.6, ease(f, A, 622)), 5.6, ease(f, 612, 664)), mix(1.0, 0.6, ease(f, A, 660))], lens = f => mix(30, 28.5, ease(f, A, 650));
  const tilt = f => { const [, y, z] = pos(f), m = T[f], th = 18 / lens(f), up = Math.atan2(m[6] - z, m[5] - y) + Math.asin(3 / Math.hypot(m[5] - y, m[6] - z)); return Math.max(Math.atan2(-z, m[1] - y) + Math.atan(0.57 * th), up - Math.atan(0.88 * th)); };
  K.cameraMove(frames.map(f => { const [n, k] = since(f - 1), j = n < 12 ? Math.exp(-n / 3.2) * Math.cos(n * 1.9) : 0, [x, y, z] = pos(f), p = smooth(tilt, f, 7) + 0.022 * j, tx = smooth(g => 0.5 * T[g][0] + 0.22 * T[g][4], f, 6);
    return [f, [x + 0.05 * j * SIDE[k], y, z + 0.07 * j], [tx, y + 10, z + 10 * Math.tan(p)], lens(f)]; }), 'LINEAR');
}

// Plain sagging rope between the sockets, used while the rope asset is missing.
function ownRope(K, { frames, scooter, moon, since }) {
  const world = (r, name, off) => { const o = r.sockets?.[name] || r.root, m = o.matrix_world, p = m.matmul(K.Vector(r.sockets?.[name] ? [0, 0, 0] : off)); return [p.x, p.y, p.z]; };
  const N = 18, pts = Array.from({ length: N }, () => []);
  for (const f of frames) { K.scene().frame_set(f); const a = world(scooter, 'hitch', [-0.85, 0, 0.7]), b = world(moon, 'tie', [0, -1.6, -2.5]), [n] = since(f), slack = n < 12 ? 0.75 * Math.sin(Math.PI * n / 12) : 0;
    for (let i = 0; i < N; i++) { const u = i / (N - 1), s = Math.sin(Math.PI * u); pts[i].push([f, [mix(a[0], b[0], u) + 0.14 * s * slack * Math.sin(u * 9 + f), mix(a[1], b[1], u), mix(a[2], b[2], u) - (0.12 + slack) * s, 1]]); } }
  const rope = K.tube('s09_rope', pts.map(p => p[0][1].slice(0, 3)), 0.055, K.toon('rope'));
  pts.forEach((p, i) => K.key(rope.data, `splines[0].points[${i}].co`, p, 'LINEAR'));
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
