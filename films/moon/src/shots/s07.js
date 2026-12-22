// s07, frames 409-480: the village has noticed. A row of backs in falling height (tall, shopkeeper, granny, kid, CAT) looks up,
// one after the other, at a sky with no moon in it. The lamp flickers: all turn to it, hopeful. Only a lamp. Back to the sky.
// The kid hops to hold the paper lantern up there instead; the cat gives up and looks at us.
const [F0, F1] = [409, 480], A = F0 - 6, B = F1 + 6, FLICK = 443;
const UP0 = 413, STEP = 4;                 // first head goes up here, then every STEP frames down the row
const POST = [2.55, 9.3, 0.06];            // the one lamp that is on
// name, x, y, sway
const ROW = [['tall', -1.32, 8.7, 0.7], ['shopkeeper', -0.62, 8.2, -0.5], ['granny', 0.1, 7.9, 0.6], ['kid', 0.72, 7.6, -0.8]];
const CAT = [1.2, 7.15];

export async function build(K) {
  const { key } = K;
  K.setGlobals({ dusk: 0.55, glow: 0.35 });
  const set = await K.asset('lane_set', { shot: 's07' });
  if (!set.sky) await K.asset('sky', { set: 'village' });
  await lamps(K, set); wind(K); puddle(K);

  // Each stands in a holder that carries turn, lean and squash, so the character's own rig only has to act with head and arms.
  const holder = (name, x, y, i, sway) => {
    const h = K.empty('s07_' + name), t = UP0 + i * STEP, kid = name === 'kid', cat = name === 'cat', turn = -0.5 + 0.05 * i, d = i;   // d: one frame of ripple per place
    const z = [[A, 0], [t, 0], [t + 4, kid ? 0.08 : 0.03], [t + 9, 0], [FLICK + 1 + d, 0], [FLICK + 4 + d, cat ? 0.13 : 0.08], [FLICK + 8 + d, 0]];
    if (kid) z.push([466, 0], [470, 0.19], [474, 0], [478, 0.17], [482, 0]); z.push([B + 4, 0]);
    key(h, 'location', z.map(([f, v]) => [f, [x, y, v]]));
    const w = v => [1 - v * 0.6, 1 - v * 0.6, 1 + v];
    key(h, 'scale', [[A, 0], [t - 2, -0.05], [t + 4, 0.05], [t + 10, 0], [FLICK + 1 + d, -0.06], [FLICK + 4 + d, 0.07], [FLICK + 8 + d, -0.05], [FLICK + 13 + d, 0],
      ...(kid ? [[466, -0.09], [470, 0.08], [474, -0.09], [478, 0.07], [482, -0.06]] : [[466, 0.03], [476, -0.045]]), [B + 4, 0]].map(([f, v]) => [f, w(v)]));
    const s = sway * 0.03;
    if (cat) key(h, 'rotation_euler', [[A, [0, s, 0.1]], [t, [0, -s, 0]], [t + 7, [0.05, 0, 0]], [451, [0, 0, 0.06]], [460, [0, 0, -1.52]], [464, [0, 0, -1.4]], [B + 6, [0, 0.02, -1.42]]]);
    else key(h, 'rotation_euler', [[A, [0, s, 0.05 * sway]], [t, [-0.03, -s, 0]], [t + 7, [0.05, 0, 0]], [FLICK + 2 + d, [0.04, s, 0]], [FLICK + 7 + d, [0, -0.03, turn * 1.15]], [FLICK + 11 + d, [0, 0, turn]],
      [461, [0, 0.01, turn * 0.95]], [468, [0.05, 0.02, 0.03]], [476, [0.04, 0.09, 0]], [B + 6, [0.04, 0.1, 0]]]);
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
  if (c.pose) for (const [f, n] of [[A, 'sit'], [t, 'sit'], [t + 6, 'look_up'], [450, 'look_up'], [458, 'sit'], [B, 'sit']]) c.pose(f, n);
  if (c.look) for (const [f, yaw, p] of [[A, 0, 0], [450, 0, 0], [460, -1.85, 0.04], [464, -1.7, 0.08], [B, -1.72, 0.1]]) c.look(f, yaw, p);
  if (c.tail) for (let f = A, k = 0; f <= B + 8; f += 9, k++) c.tail(f, k % 2 ? 0.9 : -0.9);
  if (c.blink) c.blink(473);

  // Camera: at their backs, then it sinks and looks up with them
  K.cameraMove([
    [A, [0.12, 2.5, 1.35], [0, 8, 1.3], 30],
    [414, [0.12, 2.35, 1.28], [0, 8, 1.34], 30],
    [438, [0.05, 1.7, 0.56], [0, 8, 2.18], 29],
    [B, [0.0, 2.25, 0.5], [0, 8, 2.12], 29],
  ]);
}

// The village without its moon: every lamp dim but one, and that one stutters (two dips, under 3 Hz).
async function lamps(K, set) {
  if (set.lampSet) set.lampSet(A, 0.16);
  const p = await K.asset('props', { kind: 'lamp_post', variant: 0 }, { location: POST, rotation: [0, 0, -Math.PI / 2] });
  if (p.light) for (const [f, v] of [[A, 1], [FLICK - 1, 1], [FLICK + 1, 0.1], [FLICK + 7, 0.14], [FLICK + 9, 1.25], [FLICK + 14, 0.95], [FLICK + 16, 0.1], [FLICK + 24, 0.14], [FLICK + 27, 1.3], [FLICK + 33, 1], [B, 1]]) p.light(f, v);
}

// The clouds part exactly where everyone is looking, and there is nothing behind them. Only the painted sky turns, not its lights.
function wind(K) {
  const tc = Array.from(K.D.materials.get('sky_dome')?.node_tree.nodes || []).find(n => n.bl_idname === 'ShaderNodeTexCoord'); if (!tc) return;
  const w = K.empty('s07_wind'); tc.object = w; K.key(w, 'rotation_euler', [[A, [0, 0, 0]], [415, [0, 0, 0.01]], [472, [0, 0, 0.155]], [B + 6, [0, 0, 0.16]]]);
}
// The big puddle in front of the lens mirrors the sky they look at: bands by the height of the reflected ray, slowly wobbling.
function puddle(K) {
  const m = K.D.materials.get('lane_puddle'); if (!m) return;
  const S = K.scene(), nt = m.node_tree; nt.nodes.clear(); const n = t => nt.nodes.new(t), L = (a, b) => nt.links.new(a, b);
  S['s07_t'] = 0.5; K.key(S, '["s07_t"]', [[A, 0], [B, 9]], 'LINEAR');
  const math = (op, a, b) => { const x = n('ShaderNodeMath'); x.operation = op; [a, b].forEach((v, i) => { if (v?.node) L(v, x.inputs[i]); else x.inputs[i].default_value = v ?? 0; }); return x.outputs.get('Value'); };
  const xyz = o => { const x = n('ShaderNodeSeparateXYZ'); L(o, x.inputs[0]); return x.outputs; }, tc = n('ShaderNodeTexCoord'), p = xyz(tc.outputs.get('Object')), t = K.globalNode(nt, 's07_t');
  const wob = (k, ax, v, a) => math('MULTIPLY', math('SINE', math('ADD', math('MULTIPLY', p.get(ax), k), math('MULTIPLY', t, v))), a);
  const h = math('ADD', xyz(tc.outputs.get('Reflection')).get('Z'), math('ADD', wob(15, 'Y', 1, 0.012), wob(8, 'X', -1.4, 0.01)));
  const r = n('ShaderNodeValToRGB'), e = r.color_ramp.elements; [[0.06, '#FF9A9C'], [0.17, '#EE7FB2'], [0.178, '#FFC3A8'], [0.225, '#FF9FAE'], [0.233, '#BE6CCB'], [0.4, '#7A5BD0'], [0.7, '#4F54C6']].forEach(([q, c], i) => { const s = i < 2 ? e[i] : e.new(q); s.position = q; s.color = K.hex(c); });
  L(h, r.inputs.get('Fac')); const em = n('ShaderNodeEmission'); L(r.outputs.get('Color'), em.inputs.get('Color')); L(em.outputs.get('Emission'), n('ShaderNodeOutputMaterial').inputs.get('Surface'));
}
