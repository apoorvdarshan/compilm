// s07, frames 409-480: the village has noticed. A row of backs in falling height (tall, shopkeeper, granny, kid, CAT) looks up,
// one after the other, at a sky with no moon in it. The lamp flickers: all turn to it, hopeful. Only a lamp. Back to the sky.
// The kid hops to hold the paper lantern up there instead; the cat gives up and looks at us.
const [F0, F1] = [409, 480], A = F0 - 6, B = F1 + 6, FLICK = 443;
const UP0 = 413, STEP = 4;                 // first head goes up here, then every STEP frames down the row
const HERO = 1, POST = [2.45, 9.3, 0.06], BULB = [1.83, 9.3, 3.0];   // the one lane lamp that is on, moved into frame
// name, x, y, sway
const ROW = [['tall', -1.32, 8.7, 0.7], ['shopkeeper', -0.62, 8.2, -0.5], ['granny', 0.1, 7.9, 0.6], ['kid', 0.72, 7.6, -0.8]];
const CAT = [1.2, 7.15];

export async function build(K) {
  const { key } = K;
  K.setGlobals({ dusk: 0.55, glow: 0.35 });
  const set = await K.asset('lane_set', { shot: 's07' });
  if (!set.sky) await K.asset('sky', { set: 'village' });
  lamps(K, set);

  // Each stands in a holder that carries turn, lean and squash, so the character's own rig only has to act with head and arms.
  const holder = (name, x, y, i, sway) => {
    const h = K.empty('s07_' + name), t = UP0 + i * STEP, kid = name === 'kid', cat = name === 'cat', turn = cat ? 0 : -0.5 + 0.05 * i, d = i;   // d: one frame of ripple per place
    const z = [[A, 0], [t, 0], [t + 4, kid ? 0.08 : 0.03], [t + 9, 0], [FLICK + 1 + d, 0], [FLICK + 4 + d, cat ? 0.13 : 0.08], [FLICK + 8 + d, 0]];
    if (kid) z.push([466, 0], [470, 0.19], [474, 0], [478, 0.17], [482, 0]); z.push([B + 4, 0]);
    key(h, 'location', z.map(([f, v]) => [f, [x, y, v]]));
    const w = v => [1 - v * 0.6, 1 - v * 0.6, 1 + v];
    key(h, 'scale', [[A, 0], [t - 2, -0.05], [t + 4, 0.05], [t + 10, 0], [FLICK + 1 + d, -0.06], [FLICK + 4 + d, 0.07], [FLICK + 8 + d, -0.05], [FLICK + 13 + d, 0],
      ...(kid ? [[466, -0.09], [470, 0.08], [474, -0.09], [478, 0.07], [482, -0.06]] : [[466, 0.03], [476, -0.045]]), [B + 4, 0]].map(([f, v]) => [f, w(v)]));
    const s = sway * 0.03;
    key(h, 'rotation_euler', [[A, [0, s, 0.05 * sway]], [t, [-0.03, -s, 0]], [t + 7, [0.05, 0, 0]], [FLICK + 2 + d, [0.04, s, 0]], [FLICK + 7 + d, [0, -0.03, turn * 1.15]], [FLICK + 11 + d, [0, 0, turn]],
      [461, [0, 0.01, turn * 0.95]], [468, cat ? [0, 0, -0.75] : [0.05, 0.02, 0.03]], [476, cat ? [0, 0, -0.8] : [0.04, 0.09, 0]], [B + 6, cat ? [0, 0, -0.8] : [0.04, 0.1, 0]]]);
    return { h, t, d };
  };
  for (const [i, [who, x, y, sway]] of ROW.entries()) {
    const { h, t, d } = holder(who, x, y, i, sway), v = await K.asset('villagers', { who });
    v.root.parent = h; v.root.rotation_euler = [0, 0, Math.PI / 2];      // they face +X: turn their backs to us
    if (v.lookUp) for (const [f, a] of [[t, 0], [t + 8, 1], [FLICK + 2 + d, 1], [FLICK + 9 + d, 0.3], [461, 0.3], [469, 1]]) v.lookUp(f, a);
    if (v.turn) for (const [f, a] of [[t - 7, 0], [t, 0.22 * Math.sign(sway)], [t + 7, 0], [FLICK + 2 + d, 0], [FLICK + 7 + d, -0.62], [460, -0.58], [467, 0]]) v.turn(f, a);
  }
  const { h, t } = holder('cat', ...CAT, 4, 0.4), c = await K.asset('cat', {});
  c.root.parent = h; c.root.rotation_euler = [0, 0, Math.PI / 2]; c.root.scale = [1.12, 1.12, 1.12];
  if (c.pose) for (const [f, n] of [[A, 'sit'], [t, 'sit'], [t + 6, 'look_up'], [460, 'look_up'], [466, 'sit'], [B, 'sit']]) c.pose(f, n);
  if (c.look) for (const [f, yaw, p] of [[A, 0, 0], [460, 0, 0], [468, -1.7, 0.12], [B, -1.72, 0.14]]) c.look(f, yaw, p);
  if (c.tail) for (let f = A, k = 0; f <= B + 8; f += 9, k++) c.tail(f, k % 2 ? 0.9 : -0.9);
  if (c.blink) c.blink(475, true);

  // Camera: at their backs, then it sinks and looks up with them
  K.cameraMove([
    [A, [0.12, 2.5, 1.35], [0, 8, 1.3], 30],
    [414, [0.12, 2.35, 1.28], [0, 8, 1.34], 30],
    [438, [0.05, 1.7, 0.56], [0, 8, 2.18], 29],
    [B, [0.0, 2.25, 0.5], [0, 8, 2.12], 29],
  ]);
}

// The village without its moon: every lamp dim but one, and that one stutters (two dips, under 3 Hz). Moths do not care.
function lamps(K, set) {
  const { key } = K, on = [[A, 1], [FLICK - 1, 1], [FLICK, 0.1], [FLICK + 7, 0.14], [FLICK + 9, 1.25], [FLICK + 14, 0.95], [FLICK + 16, 0.1], [FLICK + 24, 0.14], [FLICK + 27, 1.3], [FLICK + 33, 1], [B, 1]];
  for (const [i, l] of (set.lamps || []).entries()) {
    const rows = i === HERO ? on : [[A, l.lantern ? 0.5 : 0.14]];
    for (const o of l.obs) key(o, '["on"]', rows, 'LINEAR');
    if (l.light) key(l.light, 'energy', rows.map(([f, v]) => [f, v * l.watts]), 'LINEAR');
  }
  const post = set.lamps?.[HERO]?.obs?.[0]?.parent; if (post) post.location = POST;
  const root = K.empty('s07_moths'), wing = K.glowMat('#FFF6DC', 1, 's07_moth'), F = []; root.location = BULB; for (let f = A; f <= B; f += 2) F.push(f);
  for (let m = 0; m < 4; m++) {
    const mo = K.empty('s07_moth' + m, root), at = f => { const a = f * (0.2 + m * 0.045) + m * 2.1, r = 0.46 + 0.1 * Math.sin(f * 0.13 + m); return [r * Math.cos(a), -0.25 + 0.2 * Math.sin(a), 0.05 + 0.24 * Math.sin(a * 1.7 + m)]; };
    key(mo, 'location', F.map(f => [f, at(f)]));
    for (const s of [-1, 1]) key(K.mesh(`s07_wing${m}${s}`, [[0, 0, 0], [s * 0.07, 0, 0.05], [s * 0.078, 0, -0.012], [s * 0.028, 0, -0.05]], [[0, 1, 2, 3]], wing, mo, false), 'rotation_euler', F.map((f, k) => [f, [0, s * (k % 2 ? -0.9 : 0.2), 0]]), 'LINEAR');
  }
}
