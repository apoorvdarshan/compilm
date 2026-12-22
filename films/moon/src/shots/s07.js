// s07, frames 409-480: the village has noticed. A row of backs in falling height (tall, shopkeeper, granny, kid, CAT) looks up,
// one after the other, at a sky with no moon in it. The lamp flickers: all turn to it, hopeful. Only a lamp. Back to the sky.
// The kid hops to hold the paper lantern up there instead; the cat gives up and looks at us.
const [F0, F1] = [409, 480], A = F0 - 6, B = F1 + 6, FLICK = 443;
const UP0 = 413, STEP = 4;                 // first head goes up here, then every STEP frames down the row
const POST = [2.55, 9.3, 0.06];            // the one lamp that is on, and how it stutters
const STUTTER = [[A, 1], [FLICK - 1, 1], [FLICK + 1, 0.1], [FLICK + 7, 0.14], [FLICK + 9, 1.25], [FLICK + 14, 0.95], [FLICK + 16, 0.1], [FLICK + 24, 0.14], [FLICK + 27, 1.3], [FLICK + 33, 1], [B, 1]];
// name, x, y, sway
const ROW = [['tall', -1.32, 8.7, 0.7], ['shopkeeper', -0.62, 8.2, -0.5], ['granny', 0.1, 7.9, 0.6], ['kid', 0.72, 7.6, -0.8]];
const CAT = [1.2, 7.15];

export async function build(K) {
  const { key } = K;
  K.setGlobals({ dusk: 0.48, glow: 0.35 });
  const set = await K.asset('lane_set', { shot: 's07' });
  if (!set.sky) await K.asset('sky', { set: 'village' });
  await lamps(K, set); wind(K); puddle(K); hills(K);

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
  if (p.light) for (const [f, v] of STUTTER) p.light(f, v);
}

// The clouds part exactly where everyone is looking, and there is nothing behind them. Only the painted sky turns, not its lights.
function wind(K) {
  const tc = Array.from(K.D.materials.get('sky_dome')?.node_tree.nodes || []).find(n => n.bl_idname === 'ShaderNodeTexCoord'); if (!tc) return;
  const w = K.empty('s07_wind'); tc.object = w; K.key(w, 'rotation_euler', [[A, [0, 0, 0]], [415, [0, 0, 0.01]], [472, [0, 0, 0.155]], [B + 6, [0, 0, 0.16]]]);
}
// The big puddle in front of the lens is a painted mirror. Every point follows its real reflected ray: up into the sky bands, or into
// the right-hand house fronts (roof line and lit windows, drawn low so the sky keeps half the water), plus a streak from the lamp that
// stutters with it. Two slow waves wobble all of it. The lane's heavy rim becomes a thin line.
function puddle(K) {
  const { D } = K, m = D.materials.get('lane_puddle'); if (!m) return;
  const S = K.scene(), nt = m.node_tree; nt.nodes.clear(); const n = t => nt.nodes.new(t), L = (a, b) => nt.links.new(a, b), mix = (f, a, b) => K.mixRGB(nt, 'MIX', f, a, b), C = K.hex;
  S['s07_t'] = 0.5; K.key(S, '["s07_t"]', [[A, 0], [B, 9]], 'LINEAR'); S['s07_lamp'] = 0.5; K.key(S, '["s07_lamp"]', STUTTER, 'LINEAR');
  const math = (op, a, b) => { const x = n('ShaderNodeMath'); x.operation = op; [a, b].forEach((v, i) => { if (v?.node) L(v, x.inputs[i]); else x.inputs[i].default_value = v ?? 0; }); return x.outputs.get('Value'); };
  const add = (a, b) => math('ADD', a, b), sub = (a, b) => math('SUBTRACT', a, b), mul = (a, b) => math('MULTIPLY', a, b), div = (a, b) => math('DIVIDE', a, b);
  const step = (v, a, b) => { const r = n('ShaderNodeMapRange'); r.interpolation_type = 'SMOOTHSTEP'; L(v, r.inputs.get('Value')); r.inputs.get('From Min').default_value = a; r.inputs.get('From Max').default_value = b; return r.outputs.get('Result'); };
  const band = (v, a, b, e) => mul(step(v, a - e, a + e), sub(1, step(v, b - e, b + e))), fade = (v, a, b) => sub(1, step(math('ABSOLUTE', v), a, b));
  const xyz = o => { const x = n('ShaderNodeSeparateXYZ'); L(o, x.inputs[0]); return ['X', 'Y', 'Z'].map(k => x.outputs.get(k)); };
  const tc = n('ShaderNodeTexCoord'), [px, py] = xyz(tc.outputs.get('Object')), t = K.globalNode(nt, 's07_t'), wob = (p, k, v, a) => mul(math('SINE', add(mul(p, k), mul(t, v))), a);
  let [rx, ry, rz] = xyz(tc.outputs.get('Reflection')); rz = add(rz, add(wob(py, 15, 1, 0.012), wob(px, 8, -1.4, 0.01))); rx = math('MAXIMUM', add(rx, wob(py, 19, 1.3, 0.012)), 0.002); ry = math('MAXIMUM', ry, 0.05);
  const r = n('ShaderNodeValToRGB'), e = r.color_ramp.elements;
  [[0.06, '#FF9A9C'], [0.17, '#EE7FB2'], [0.178, '#FFC3A8'], [0.225, '#FF9FAE'], [0.233, '#C871CB'], [0.36, '#A664D2'], [0.366, '#FFA9BC'], [0.4, '#F58FC2'], [0.408, '#8A60D6'], [0.7, '#5A58CE']].forEach(([q, c], i) => { const s = i < 2 ? e[i] : e.new(q); s.position = q; s.color = C(c); });
  L(rz, r.inputs.get('Fac'));
  const reach = div(sub(3, px), rx), high = div(mul(rz, reach), 1.7), along = add(py, mul(ry, reach));                 // where the ray meets the house fronts; high 1 = ridge
  const pane = mul(band(high, 0.3, 0.68, 0.03), band(math('FRACT', div(along, 1.6)), 0.22, 0.86, 0.03));
  const front = mix(pane, mix(step(high, 0.8, 0.83), C('#A8568C'), C('#4B62B4')), C('#FFD07A'));
  let c = mix(sub(1, step(high, 0.98, 1.02)), r.outputs.get('Color'), front);
  const dy = sub(POST[1], py), streak = mul(fade(sub(div(rx, ry), div(sub(POST[0] - 0.76, px), dy)), 0.012, 0.05), fade(sub(div(rz, ry), div(1.3, dy)), 0.05, 0.24));
  c = mix(mul(streak, math('MINIMUM', K.globalNode(nt, 's07_lamp'), 1)), c, C('#FFF0B4'));
  const em = n('ShaderNodeEmission'); L(c, em.inputs.get('Color')); L(em.outputs.get('Emission'), n('ShaderNodeOutputMaterial').inputs.get('Surface'));
  const rim = D.objects.get('lane_puddle_rims'), water = D.objects.get('lane_puddles'); if (!rim || !water) return; rim.hide_render = true;
  const vs = Array.from(water.data.vertices, v => v.co.toArray()); Array.from(water.data.polygons).slice(0, 4).forEach((f, i) => K.tube('s07_rim' + i, Array.from(f.vertices, k => vs[k]), 0.011, K.toon(['#A884C8', '#7A5FB0'], { rim: 0 }), null, true));
}
// distance.js pushes saturation hardest at dusk 0.5, right where this shot sits, and one hill turned into a dark violet blob behind granny.
function hills(K) {
  for (const m of Array.from(K.D.materials)) if (m.name.startsWith('dist_ridge')) for (const n of Array.from(m.node_tree.nodes)) if (n.bl_idname === 'ShaderNodeHueSaturation') {
    const q = n.inputs.get('Saturation'); for (const l of Array.from(q.links)) m.node_tree.links.remove(l); q.default_value = 1.1; }
}
