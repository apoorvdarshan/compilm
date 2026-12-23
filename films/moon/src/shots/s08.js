// s08 (481-576): knot, throttle, wheelspin, SNAP, plop. Three quick set-ups cut inside the shot:
//   A 481-504 she yanks the knot tight, moon asleep behind   B 505-552 the pull: moon left, ONE fat rope, her on the right; the quilt slides
//   off, the rope sags, snaps dead straight, the moon stretches   C 553-576 plop: it pops out of the mud and sails after her.
const TAU = Math.PI * 2, deg = d => d * Math.PI / 180;
const rnd = i => { const x = Math.sin(i * 91.7 + 47.3) * 43758.5453; return x - Math.floor(x); };
const lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
// monotone cubic through [frame, number | array] rows: smooth, and it never overshoots a hold
function curve(rows) {
  const arr = Array.isArray(rows[0][1]), dim = arr ? rows[0][1].length : 1, at = (i, d) => arr ? rows[i][1][d] : rows[i][1], n = rows.length;
  const one = (f, d) => { if (f <= rows[0][0]) return at(0, d); if (f >= rows[n - 1][0]) return at(n - 1, d); let i = 0; while (rows[i + 1][0] < f) i++;
    const s = k => (at(k + 1, d) - at(k, d)) / (rows[k + 1][0] - rows[k][0]), m = k => { if (k === 0 || k === n - 1) return 0; const a = s(k - 1), b = s(k); return a * b <= 0 ? 0 : 2 * a * b / (a + b); };
    const h = rows[i + 1][0] - rows[i][0], t = (f - rows[i][0]) / h, t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * at(i, d) + (t3 - 2 * t2 + t) * h * m(i) + (3 * t2 - 2 * t3) * at(i + 1, d) + (t3 - t2) * h * m(i + 1); };
  return f => arr ? Array.from({ length: dim }, (_, d) => one(f, d)) : one(f, 0);
}

export async function build(K) {
  const { fr, CUES } = K.story, { Vector } = K;
  const F0 = 475, F1 = 582, KNOT = fr(CUES.knot), THR = fr(CUES.throttle), SNAP = fr(CUES.rope_snap), PLOP = fr(CUES.plop); // 491 510 534 553
  const CB = 505, CC = PLOP, inB = f => f >= CB && f < CC; // first frames of set-ups B and C
  const frames = Array.from({ length: F1 - F0 + 1 }, (_, i) => F0 + i), bake = fn => frames.map(f => [f, fn(f)]);
  // time only moves forward: s07 0.48, s08 0.48 -> 0.54, s09 0.65
  K.key(K.scene(), '["dusk"]', [[481, 0.48], [576, 0.54]], 'LINEAR'); K.key(K.scene(), '["glow"]', [[481, 0.17], [PLOP, 0.2], [PLOP + 10, 0.27], [576, 0.27]], 'LINEAR');

  // ---------------------------------------------------------------- scooter + girl on one carrier, pivoting on the rear wheel. Starts where s05 left it
  const PIV = 0.57, X0 = 0.2, Y0 = 0.3, XS = 4.9, car = K.empty('s08_car');
  const BX = 6.4, BY = -0.92; // where she strains in B: nearer and to the right, clear of moon and rope
  const bo = curve([[CB, -0.75], [THR - 1, -0.75], [THR + 2, -0.82], [THR + 10, -0.76], [THR + 14, -0.72], [THR + 20, -0.4], [SNAP - 1, -0.02], [SNAP, 0.06], [SNAP + 2, -0.04], [SNAP + 4, -0.2], [SNAP + 7, -0.13], [SNAP + 12, -0.05], [PLOP - 1, 0.06]]), yS = f => inB(f) ? BY : Y0;
  const sxA = curve([[F0, X0], [THR - 1, X0], [THR + 2, X0 - 0.1], [THR + 10, X0 - 0.06], [THR + 13, X0 + 0.35], [THR + 16, X0 + 1.2], [THR + 20, X0 + 2.8], [SNAP - 1, XS - 0.25], [SNAP, XS], [SNAP + 2, XS - 0.12], [SNAP + 4, XS - 0.34], [SNAP + 7, XS - 0.26], [SNAP + 12, XS - 0.12], [PLOP - 1, XS + 0.05], [PLOP + 1, XS + 0.7], [PLOP + 4, XS + 2.5], [PLOP + 8, XS + 5], [PLOP + 14, XS + 7], [F1, XS + 8.4]]), sx = f => inB(f) ? BX + bo(f) : sxA(f);
  const spin = f => clamp((f - THR) / 3) * (1 - clamp((f - PLOP) / 3)), shake = (f, a) => a * (f % 2 ? 1 : -1);
  const wheelie = curve([[F0, 0], [THR, 0], [THR + 3, 0.05], [THR + 10, 0.03], [THR + 13, 0.3], [THR + 18, 0.08], [SNAP - 1, 0.02], [SNAP + 2, 0.6], [SNAP + 6, 0.38], [SNAP + 10, 0.48], [SNAP + 15, 0.36], [PLOP - 1, 0.38], [PLOP + 2, 0.5], [PLOP + 7, 0.06], [F1, 0]]);
  const yaw = f => spin(f) * (f < THR + 12 ? 0.12 * Math.sin((f - THR) * 1.05) : f > SNAP ? 0.05 * Math.sin((f - SNAP) * 1.3) : 0);
  const idle = f => f < CB ? 0 : f < THR ? 0.004 : f < THR + 12 ? 0.012 : f > SNAP + 2 && f < PLOP ? 0.012 : 0.004;
  K.key(car, 'location', bake(f => [sx(f) - PIV, yS(f) + 0.03 * spin(f) * Math.sin(f * 0.9), 0.5 + shake(f, idle(f))]), 'LINEAR');
  K.key(car, 'rotation_euler', bake(f => [0.05 * yaw(f), -wheelie(f) + shake(f, idle(f) * 0.6), yaw(f)]), 'LINEAR');
  const sc = await K.asset('scooter', {}); sc.root.parent = car; sc.root.location = [PIV, 0, 0];
  if (sc.roll) for (const [f, v] of [[F0, 0], [THR - 1, 0], [THR + 3, 1.6], [THR + 12, 9], [SNAP, 15], [PLOP, 26], [PLOP + 8, 32], [F1, 35]]) sc.roll(f, v);
  if (sc.light) for (const [f, v] of [[F0, 0.4], [THR - 4, 0.4], [THR - 2, 0.3], [F1, 0.3]]) sc.light(f, v);
  if (sc.putter) sc.putter(THR - 5, PLOP, 0.006);
  for (const o of Array.from(K.D.objects)) if (/^sc_(crate|coil|strap)/.test(o.name)) K.key(o, 'hide_render', [[F0 - 2, 0], [CB, 1]], 'CONSTANT'); // the crate has given its rope: off for the pull, a clean silhouette
  if (sc.steer) for (const [f, v] of [[F0, 0.35], [CB - 1, 0.35], [THR - 1, 0], [THR + 4, -0.16], [THR + 8, 0.16], [THR + 12, 0], [F1, 0]]) sc.steer(f, v);

  const girl = await K.asset('girl', {}), g = girl.root; g.parent = car;
  if (girl.pose) for (const [f, n, a] of [[F0, 'tie', 0.05], [KNOT - 12, 'tie', 0.35], [KNOT - 8, 'tie', 0], [KNOT - 5, 'tie', 0.35], [KNOT - 2, 'tie', 0], [KNOT + 1, 'tie', 1], [KNOT + 5, 'tie', 0.8], [CB - 1, 'tie', 0.9], [CB, 'ride', 0.2], [THR - 2, 'ride', 0.1], [THR + 2, 'lean', 0.7], [THR + 10, 'lean', 1], [SNAP - 1, 'lean', 1], [SNAP + 1, 'ride', 0.6], [SNAP + 4, 'lean', 1], [SNAP + 9, 'lean', 0.75], [SNAP + 13, 'lean', 1], [PLOP - 1, 'lean', 1], [PLOP + 2, 'ride', 0], [F1, 'ride', 0.3]]) girl.pose(f, n, a);
  if (girl.look) for (const [f, y, p] of [[F0, 0, 0.05], [KNOT + 1, -0.1, 0.1], [KNOT + 6, 0.95, 0.35], [CB - 1, 0.95, 0.35], [CB, -0.35, 0.05], [THR - 1, -0.35, 0.05], [THR + 2, -0.1, 0.1], [SNAP - 1, -0.3, 0.05], [SNAP + 1, -0.3, 0.3], [SNAP + 5, -0.45, 0], [PLOP - 1, -0.45, 0.05], [PLOP + 2, -0.2, 0.5], [F1, 0, 0.2]]) girl.look(f, y, p);
  if (girl.face) for (const [f, v] of [[F0, { mouth: 'flat', eyes: 'dot', brow: -0.4 }], [KNOT, { mouth: 'flat', eyes: 'shut', brow: -1 }], [KNOT + 6, { mouth: 'smile', eyes: 'dot', brow: 0.4 }], [CB, { mouth: 'flat', eyes: 'dot', brow: -1 }], [SNAP, { mouth: 'open', eyes: 'dot', brow: 1 }], [SNAP + 5, { mouth: 'flat', eyes: 'shut', brow: -1 }], [PLOP, { mouth: 'open', eyes: 'dot', brow: 1 }]]) girl.face(f, v);

  // ---------------------------------------------------------------- moon: outer empty stretches along `dir`, inner one undoes the rotation
  const outer = K.empty('s08_stretch'), inner = K.empty('s08_unstretch', outer);
  const mposB = curve([[F0, [0, 9, 1.71]], [SNAP, [0, 9, 1.71]], [SNAP + 2, [0.26, 8.78, 1.85]], [SNAP + 5, [0.08, 8.93, 1.74]], [SNAP + 11, [0.24, 8.8, 1.95]], [PLOP - 1, [0.45, 8.6, 2.25]]]), mstB = curve([[F0, 1], [SNAP, 1], [SNAP + 2, 1.14], [SNAP + 5, 0.98], [SNAP + 11, 1.09], [PLOP - 1, 1.2]]);
  const mposC = curve([[F0, [0, 9, 1.71]], [SNAP, [0, 9, 1.71]], [SNAP + 2, [0.4, 8.6, 1.9]], [SNAP + 5, [0.12, 8.88, 1.76]], [SNAP + 11, [0.4, 8.6, 2.0]], [PLOP - 1, [0.85, 8.15, 2.35]], [PLOP + 1, [1.05, 7.95, 4.0]], [PLOP + 4, [1.3, 7.7, 6.4]], [PLOP + 9, [1.7, 7.3, 7.6]], [PLOP + 15, [2.4, 6.7, 7.1]], [PLOP + 23, [3.6, 5.8, 6.3]], [F1, [4.6, 5.2, 6.1]]]), mpos = f => f < CC ? mposB(f) : mposC(f);
  const breath = f => Math.sin((f - F0) / 40 * TAU) * (1 - clamp((f - SNAP) / 2));
  const mrot = curve([[F0, [-42, 1, 0]], [CB - 1, [-42, 1, 0]], [CB, [-42, 1, 9]], [SNAP, [-42, 1, 9]], [SNAP + 2, [-34, 8, 15]], [SNAP + 6, [-42, 3, 12]], [PLOP - 1, [-36, 13, 22]], [PLOP + 5, [-18, -9, 28]], [PLOP + 12, [-7, 15, 30]], [PLOP + 20, [-16, -4, 32]], [F1, [-14, 2, 32]]]); // starts tucked in, as s06 leaves it
  const mstC = curve([[F0, 1], [SNAP, 1], [SNAP + 2, 1.2], [SNAP + 5, 0.98], [SNAP + 11, 1.12], [PLOP - 1, 1.32], [PLOP + 1, 1.36], [PLOP + 5, 0.8], [PLOP + 9, 1.14], [PLOP + 13, 0.93], [PLOP + 17, 1.04], [F1, 1]]), mst = f => f < CC ? mstB(f) : mstC(f);
  const up = curve([[F0, 0], [PLOP - 1, 0], [PLOP + 2, 1], [F1, 1]]); // pull direction swings from along the rope to straight up
  K.key(outer, 'location', bake(f => { const p = mpos(f); return [p[0], p[1], p[2] + 0.05 * breath(f)]; }), 'LINEAR');
  const RO = [], RI = [], RS = []; outer.rotation_mode = 'QUATERNION'; inner.rotation_mode = 'QUATERNION';
  for (const f of frames) { const p = mpos(f), h = [sx(f) - 0.9, yS(f), 0.83], u = up(f), d = Vector([(h[0] - p[0]) * (1 - u), (h[1] - p[1]) * (1 - u), lerp(h[2] - p[2] + 2.2, 10, u)]);
    const q = d.to_track_quat('X', 'Z'), s = f < SNAP ? 1 + 0.012 * breath(f) : mst(f) + (f > SNAP + 5 && f < PLOP ? shake(f, 0.008) : 0), qi = q.conjugated();
    const sg = RO.length && RO[RO.length - 1][1].reduce((a, v, i) => a + v * [q.w, q.x, q.y, q.z][i], 0) < 0 ? -1 : 1;
    RO.push([f, [q.w * sg, q.x * sg, q.y * sg, q.z * sg]]); RI.push([f, [qi.w * sg, qi.x * sg, qi.y * sg, qi.z * sg]]); RS.push([f, [s, 1 / Math.sqrt(s), 1 / Math.sqrt(s)]]); }
  K.key(outer, 'rotation_quaternion', RO, 'LINEAR'); K.key(outer, 'scale', RS, 'LINEAR'); K.key(inner, 'rotation_quaternion', RI, 'LINEAR');
  const moon = await K.asset('moon', { bubble: 'manual', breathe: false }); moon.root.parent = inner; moon.root.rotation_mode = 'XYZ';
  K.key(moon.root, 'rotation_euler', bake(f => { const r = mrot(f); return [deg(r[0] + 1.2 * breath(f)), deg(r[1]), deg(r[2])]; }), 'LINEAR');
  const face = (f, v) => moon.face && moon.face(f, { lidL: 1, lidR: 1, mouth: 0.08, smile: 0.7, puff: 0.2, brow: 0.2, blush: 0.9, ...v });
  face(F0, { mouth: 0.2 }); face(KNOT, { puff: 0.6, mouth: 0.04 }); face(CB, { mouth: 0.24 }); face(THR + 8, { puff: 0.7, mouth: 0.03 }); face(SNAP - 1, { mouth: 0.18 });
  face(SNAP + 2, { mouth: 0.3, smile: -0.6, brow: 0.9, puff: 0 }); face(SNAP + 6, { mouth: 0, smile: -0.8, brow: -0.8, puff: 0.7 }); face(SNAP + 12, { mouth: 0, smile: -0.9, brow: -1, puff: 0.9 }); face(PLOP - 1, { mouth: 0, smile: -1, brow: -1, puff: 1, blush: 1 });
  face(PLOP + 1, { mouth: 0.75, smile: 0, brow: 1, puff: 0 }); face(PLOP + 7, { mouth: 0.5, smile: 0.2, brow: 0.9, puff: 0 }); face(PLOP + 13, { mouth: 0.05, smile: 1, brow: 0.3, puff: 0.5, blush: 1 }); face(F1, { mouth: 0.15, smile: 1, brow: 0.2, puff: 0.2, blush: 1 });

  if (moon.bubble) for (const [f, v] of [[F0, 0.001], [KNOT, 0.001], [CB, 0.5], [THR + 4, 0.35], [THR + 16, 0.9], [SNAP - 1, 0.7], [SNAP + 1, 0.001], [PLOP + 12, 0.001], [PLOP + 20, 0.7], [F1, 0.8]]) moon.bubble(f, v); // the snore bubble pops on the snap
  if (moon.breathe) for (const [f, v] of [[F0, 0], [KNOT + 6, 1], [CB + 4, 0], [THR + 14, 1], [SNAP + 4, 0], [F1, 0.4]]) moon.breathe(f, v);

  // ---------------------------------------------------------------- girl: hands on the knot in A, on the saddle from B on (constant keys: the change sits on the cut)
  const vl = K.bpy.context.view_layer, W = o => { const t = o.matrix_world.translation; return [t.x, t.y, t.z]; }, hs = girl.sockets && girl.sockets.handR && girl.sockets.handL ? girl.sockets : null;
  const hitchL = [PIV - 0.87, 0, 0.33], hitchW = [X0 - 0.87, Y0, 0.83]; const yawA = -0.12, off = [hitchL[0] - 0.36, -0.03, 0];
  const tug = f => f >= KNOT - 1 && f < CB ? [-0.03, -0.09, -0.075, -0.06][Math.min(3, f - KNOT + 1)] : 0;
  K.key(g, 'location', bake(f => f < CB ? [off[0] + tug(f), off[1], off[2]] : [PIV, 0, 0]), 'CONSTANT'); K.key(g, 'rotation_euler', bake(f => f < CB ? [0, 0, yawA] : [0, 0, 0]), 'CONSTANT');
  // the two rope ends she is pulling, from the knot through her fists
  if (hs) { const R = [[], []]; const LET = KNOT + 7; for (let f = F0; f <= LET; f++) { K.scene().frame_set(f); vl.update(); [hs.handR, hs.handL].forEach((h, k) => { const p = W(h), d = [p[0] - hitchW[0], p[1] - hitchW[1], p[2] - hitchW[2]], sag = 0.05 * (1 - clamp((f - KNOT + 3) / 3)); // slack until the yank
      R[k].push([f, [0, 0.35, 0.7, 1, 1, 1, 1].map((t, i) => { const h = Math.max(0, i - 3); return [hitchW[0] - 0.04 + d[0] * t - [0, 0.05, 0.07, 0.06][h], hitchW[1] + d[1] * t + 0.01 * h, hitchW[2] + d[2] * t - (i === 1 || i === 2 ? sag : 0) - [0, 0.03, 0.12, 0.24][h]]; })]); }); }
    R.forEach((r, k) => { const t = K.tube('s08_end' + k, r[0][1], 0.03, K.toon('rope', { rim: 0.2 })); r[0][1].forEach((_, i) => K.key(t.data, `splines[0].points[${i}].co`, r.map(([f, q]) => [f, [...q[i], 1]]), 'LINEAR')); K.key(t, 'hide_render', [[F0 - 2, 0], [LET, 1]], 'CONSTANT'); }); }
  // Blood's rope, glued to hitch and moon. The knot starts fat and loose, cinches on the cue
  // (seen in A; its bow returns with the plop, on the fat rope below)
  const rope = await K.asset('rope', { data: 'rope_s08', from: sc.sockets?.hitch, to: moon.sockets?.tie, moon: moon.root });
  if (rope.hitch) K.key(rope.hitch.root, 'scale', [[F0, 1.15], [KNOT - 6, 1.3], [KNOT - 3, 1.1], [KNOT - 1, 1.25], [KNOT + 1, 0.48], [KNOT + 3, 0.85], [KNOT + 6, 0.62], [KNOT + 8, 0.68], [F1, 0.68]].map(([f, v]) => [f, [v, v, v]]));
  const tree = roots => { const out = [], walk = o => { if (!out.includes(o)) { out.push(o); for (const k of o.children) walk(k); } }; roots.filter(Boolean).forEach(walk); return out; };
  const showOnly = (roots, rows) => { for (const o of tree(roots)) if (!o.hide_render) K.key(o, 'hide_render', rows, 'CONSTANT'); };
  showOnly([rope.root, rope.hitch?.root], [[F0 - 2, 0], [CB, 1]]); showOnly([rope.bow?.root], [[F0 - 2, 0], [CB, 1], [CC, 0]]);
  // set-ups B and C: camera x y z, target x y z, lens
  const camB = curve([[CB, [5.3, -6.35, 4.75, 4.0, 3.98, 1.86, 24]], [THR + 14, [5.45, -6.1, 4.7, 4.2, 3.98, 1.83, 24]], [SNAP, [5.56, -6.0, 4.66, 4.42, 3.98, 1.72, 24]], [CC - 1, [5.6, -5.9, 4.6, 4.52, 3.98, 1.7, 24.2]]]);
  const camC = curve([[532, [3.95, -8.7, 3.1, 2.75, 5, 2.75, 30]], [PLOP - 1, [3.9, -8.2, 3.0, 2.75, 5, 2.85, 31.5]], [PLOP + 2, [3.95, -8.2, 2.9, 2.3, 5, 3.7, 33]], [PLOP + 8, [4.1, -8.5, 2.6, 2.2, 5, 5.0, 34]], [F1, [4.3, -8.9, 2.5, 2.9, 5, 5.0, 33]]]);
  // the pull: one fat rope from where it leaves the water, on the moon's right side, through empty air to the hitch.
  // Same three-strand rope asset, fed with our own forty points: a lazy sag until the snap, then a ruler with a twang. Its last two points dive under
  // the surface. After the cut it is the same rope with Blood's bend, and its end sits on the real tie point: the bow is out of the water by then.
  const entry = K.empty('s08_entry'), entryAt = f => { const m = mposB(Math.min(f, CC - 1)), u = clamp((f - SNAP) / (CC - SNAP)); return [m[0] + 2.45 - 0.25 * u, m[1] - 1.3 + 0.1 * u, 0.04]; };
  const tieAt = {}; for (let f = CC; f <= F1; f++) { K.scene().frame_set(f); vl.update(); tieAt[f] = W(moon.sockets.tie); }
  const endAt = f => { if (f < CC) { const e = entryAt(f); return [e[0] - 0.05, e[1] + 0.14, -0.4]; } return tieAt[f]; };
  K.key(entry, 'location', bake(endAt), 'LINEAR');
  // Every frame is ONE smooth curve as the camera sees it: the chord, plus a lazy belly (slack) or a sideways twang (taut), or Blood's bend after the cut.
  // Where that would dip into road or bank, the point slides towards the lens along its own view ray: clear of the ground, unmoved in the picture.
  const N = 40, pts = new Float32Array(frames.length * N * 3), slack = curve([[F0, 1.3], [CB, 1.15], [THR, 1.05], [THR + 12, 0.95], [THR + 18, 0.75], [SNAP - 2, 0.4], [SNAP, 0], [F1, 0]]);
  const BL = rope.data, blood = (f, i) => { const k = clamp(Math.round((f - BL.first) / (BL.step || 1)), 0, Math.floor(BL.f32.length / 120) - 1) * 120 + i * 3; return [BL.f32[k], BL.f32[k + 1], BL.f32[k + 2]]; };
  const hitchAt = f => { const w = wheelie(f); return [sx(f) - PIV - 0.3 * Math.cos(w) - 0.33 * Math.sin(w), yS(f), 0.5 - 0.3 * Math.sin(w) + 0.33 * Math.cos(w)]; };
  const floor = y => y < 1.85 ? 0.69 : lerp(0.69, 0.05, clamp((y - 1.85) / 5)); // rope centre never lower: road 0.5, crest of the bank 0.54, then a straight ramp to the water
  const slide = (q, cam) => { if (q[2] > 1.4) return -1; let lo = -1, hi = 0.8; for (let i = 0; i < 26; i++) { const k = (lo + hi) / 2; if (q[2] + (cam[2] - q[2]) * k < floor(q[1] + (cam[1] - q[1]) * k)) lo = k; else hi = k; } return hi; }; // how far along its ray a point just clears the floor
  const ropeAt = f => { const a = hitchAt(f), b = f < CC ? entryAt(f) : endAt(f), cam = f < CC ? camB(f) : camC(f), sg = f < CC ? slack(f) : 0, tw = f >= SNAP && f < CC ? 0.2 * Math.exp(-(f - SNAP) / 4.5) * Math.cos((f - SNAP) * Math.PI / 2 + 0.4) : 0, p0 = blood(f, 0), p1 = blood(f, N - 1), u = clamp((f - CC + 1) / 4), out = []; let B = Array.from({ length: N }, (_, i) => blood(f, i));
    if (f >= CC) for (let r = 0; r < 12; r++) B = B.map((x, i) => i && i < N - 1 ? x.map((v, k) => (B[i - 1][k] + 2 * v + B[i + 1][k]) / 4) : x); // irons out the little hook at the bow
    for (let i = 0; i < N; i++) { const t = i / (N - 1), bow = 4 * t * (1 - t), e = f < CC ? [-0.5 * sg * bow + tw * Math.sin(Math.PI * t) + 0.4 * tw * Math.sin(3 * Math.PI * t), 0, -0.62 * sg * bow * (1 + 0.04 * Math.sin(f * 0.8 - t * 6))] : B[i].map((x, k) => (x - lerp(p0[k], p1[k], t)) * u), q = a.map((x, k) => lerp(x, b[k], t) + e[k]);
      const n = slide(q, cam), k = 0.5 * (n + Math.sqrt(n * n + 2e-4)) * clamp(t / 0.12) * clamp((1 - t) / 0.12); out.push(q.map((x, j) => x + (cam[j] - x) * k)); }
    if (f < CC) { out[N - 2] = [b[0] - 0.03, b[1] + 0.1, -0.12]; out[N - 1] = endAt(f); } return out; };
  frames.forEach((f, k) => ropeAt(f).forEach((q, i) => pts.set(q, (k * N + i) * 3)));
  let pull = null; try { const m = await import('../assets/rope.js'); pull = await m.build({ ...K, blood: () => ({ first: F0, frames: frames.length, stride: 120, step: 1, length: 8, tension: [0], f32: pts }) }, { from: sc.sockets.hitch, to: entry, moon: moon.root, radius: 0.09, ink: 0.022, bow: false, knotRadius: 0.05, twist: 0.8 }); } catch (e) { K.problems.push('s08 rope: ' + String(e.message || e).slice(0, 200)); }
  if (pull) showOnly([pull.root, pull.hitch?.root], [[F0 - 2, 1], [CB, 0]]);

  // the frog, still on top since s04: rides the pop, runs out of moon, drops back into the pond without comment
  const pullDir = f => { const p = mpos(f), u = up(f), d = [(sx(f) - 0.9 - p[0]) * (1 - u), (yS(f) - p[1]) * (1 - u), lerp(0.83 - p[2] + 2.2, 10, u)], l = Math.hypot(...d); return d.map(x => x / l); };
  const frog = await K.asset('frog', {}), OFF = PLOP + 8, FS = 1.5, seat = f => { const p = mpos(f), d = pullDir(f), st = f < SNAP ? 1 : mst(f), k1 = st / 8.41, m = 1 / (8.41 * st * st) - k1, oy = -0.38, od = oy * d[1], A = k1 + m * d[2] * d[2], B = m * od * d[2]; return [p[0], p[1] + oy, p[2] - 0.03 + (-B + Math.sqrt(B * B - A * (k1 * oy * oy + m * od * od - 1))) / A]; }, o0 = seat(OFF);
  const frogAt = f => { if (f <= OFF) return seat(f); const t = (f - OFF) / 24; return [o0[0] - 4 * t, o0[1] - 2.5 * t, o0[2] + 6.8 * t - 13 * t * t]; }; // the squashed moon springs back and throws it
  frog.root.scale = [FS, FS, FS]; K.key(frog.root, 'location', bake(frogAt), 'LINEAR'); K.key(frog.root, 'rotation_euler', bake(f => [0.1, f <= OFF ? 0 : -0.09 * (f - OFF), 0.1]), 'LINEAR');
  if (frog.squash) for (const [f, v] of [[F0, 1], [SNAP, 1], [SNAP + 3, 0.8], [SNAP + 7, 1.08], [SNAP + 11, 1], [PLOP, 1], [PLOP + 2, 0.6], [PLOP + 5, 0.95], [OFF, 0.65], [OFF + 3, 1.35], [F1, 1.1]]) frog.squash(f, v);
  if (frog.blink) frog.blink(KNOT + 8);

  // ---------------------------------------------------------------- the location
  const set = await K.asset('paddy_set', { shot: 's08' });
  if (set.water && set.water.contact) for (const [f, a] of [[F0, 1], [PLOP, 1], [F1, 1]]) set.water.contact(f, 0, 9, 2.47, a);
  for (const o of Array.from(K.D.objects)) if (/^pd_fly4/.test(o.name) && !o.hide_render) K.key(o, 'hide_render', [[F0 - 2, 0], [CB, 1], [CC, 0]], 'CONSTANT'); // this dragonfly hovers right on the rope in B
  // quilt: its own beat. A small slip, a wait, then the whole thing slides down off the moon into the pond, still a quilt, gone by 525
  const bl = await K.asset('blanket', { moon: [0, 9, 1.7], elev: 42, frames: [F0, F1] }); if (bl.pull) for (const f of [F0, F1]) bl.pull(f, 1);
  K.key(bl.root, 'location', [[F0, [0, 0, 0]], [CB + 1, [0, 0, 0]], [CB + 4, [0, -0.12, -0.38]], [CB + 6, [0, -0.1, -0.3]], [CB + 9, [0, -0.12, -0.36]], [CB + 14, [0, -0.35, -1.7]], [CB + 19, [0, -0.6, -3.5]], [F1, [0, -0.6, -3.5]]]);
  for (const o of tree([bl.root])) if (!o.hide_render) K.key(o, 'hide_render', [[F0 - 2, 0], [CB + 20, 1]], 'CONSTANT');

  // ---------------------------------------------------------------- light: the rig of s03 with its gold cooled to rose for this later dusk, scaled to a moon of radius 3 and turned with each set-up's camera
  const { D } = K, sky = set.sky; if (sky && sky.front) { try { sky.front.data.driver_remove('energy'); } catch (e) { /* no driver */ } sky.front.data.energy = 0.14; }
  const world = K.scene().world, amb = world && world.node_tree && Array.from(world.node_tree.nodes).find(n => n.bl_idname === 'ShaderNodeBackground'); if (amb) amb.inputs.get('Strength').default_value = 0.55;
  const rig = (name, at, turn) => { const e = K.empty(name); K.key(e, 'location', bake(at), 'LINEAR'); K.key(e, 'rotation_euler', [[F0, turn[0]], [CB, turn[1]], [CC, turn[2]]].map(([f, d]) => [f, [0, 0, deg(d)]]), 'CONSTANT'); return e; };
  const cool = (l, a, b) => K.key(l.data, 'color', [[481, K.hex(a).slice(0, 3)], [576, K.hex(b).slice(0, 3)]], 'LINEAR');
  const lampOn = (name, loc, energy, [color, late], roots, parent) => { const l = K.lamp(name, loc, { energy, color, size: 1 }, parent); if (late) cool(l, color, late); l.data.use_shadow = false; l.data.specular_factor = 0; const c = D.collections.new(name + '_on'), walk = o => { c.objects.link(o); for (const k of o.children) walk(k); }; roots.forEach(walk); l.light_linking.receiver_collection = c; return l; };
  const mRig = rig('s08_rigM', f => mpos(f), [-2, 18, 12]), hRig = rig('s08_rigH', f => [sx(f), yS(f), 0.5], [0, -10, 0]), M = [moon.root], her = [g, sc.root];
  lampOn('s08_form', [5.8, 5.9, 5.1], 6600, ['#FFBE7A', '#FFAEA6'], M, mRig); lampOn('s08_gold', [-1, 8.1, 4.8], 35700, ['#FF9C4E', '#FF8AA6'], M, mRig); lampOn('s08_lilac', [-6.4, -7.1, -5.8], 6400, ['#2A00FF'], M, mRig);
  lampOn('s08_kick', [3.2, -4.4, 2.55], 340, ['#FFD0B8', '#FFC6CE'], her, hRig); lampOn('s08_edgeS', [0.5, 2.55, 2.25], 1500, ['#FFA25E', '#FF92B0'], [sc.root], hRig);
  if (!frog.standin) { const fRig = K.empty('s08_rigF'); K.key(fRig, 'location', bake(frogAt), 'LINEAR'); const q = v => v.map(x => x * FS); // lamps grow with the frog: distance x 1.5, watts x 1.5 squared
    lampOn('s08_frog', q([2.5, -2.6, 1.5]), 555 * FS * FS, ['#FFE0B4', '#FFD2D2'], [frog.root], fRig); lampOn('s08_frogEdge', q([1.2, 1.7, 1.3]), 1600 * FS * FS, ['#FFA25E', '#FF92B0'], [frog.root], fRig); }
  const eg = lampOn('s08_edge', [0.6, 2.2, 2.45], 3200, ['#FFA25E', '#FF92B0'], [g], hRig); K.key(eg, 'location', [[F0, [-0.35, 2.2, 2.45]], [CB, [0.6, 2.2, 2.45]]], 'CONSTANT');

  lampOn('s08_quilt', [-5, -3, 8], 1050, ['#FFE3D0', '#FFD9DC'], [bl.root], null); // as in s06: the quilt stays glossy with the front key down
  if (pull) lampOn('s08_ropeKey', [3.6, -3.4, 7.5], 1500, ['#FFEBD2', '#FFE2D2'], [pull.root, pull.hitch && pull.hitch.root, rope.bow && rope.bow.root].filter(Boolean), null);

  // ---------------------------------------------------------------- effects, all drawn shapes
  const hideOutside = (ob, a, b) => K.key(ob, 'hide_render', [[F0 - 2, 1], [a, 0], [b, 1]], 'CONSTANT');
  const drop = K.toon(['#FFFFFF', '#9CC6F7'], { name: 's08_drop', at: 0.12, rim: 0.5, rimColor: '#FFD3E0', nightTint: 0.15 }), dust = K.toon(['#FFF0E2', '#E7A9CB'], { name: 's08_dust', at: 0.12, rim: 0.2, nightTint: 0.2, soft: 0.1 });
  const proto = K.sphere('s08_dropmesh', 1, drop, null, 12, 8); proto.hide_render = true; const protoP = (() => { const v = [], q = [], S = 16, T = 10; for (const [cx, cy, cz, r] of [[-0.62, 0, -0.1, 0.62], [0.12, 0.05, 0.22, 0.8], [0.8, -0.05, -0.16, 0.52]]) { const o = v.length; for (let i = 0; i <= T; i++) for (let j = 0; j < S; j++) { const a = Math.PI * (0.02 + 0.96 * i / T), b = TAU * j / S; v.push([cx + r * Math.sin(a) * Math.cos(b), cy + r * 0.8 * Math.sin(a) * Math.sin(b), cz + r * Math.cos(a)]); }
    for (let i = 0; i < T; i++) for (let j = 0; j < S; j++) { const k = (j + 1) % S; q.push([o + i * S + j, o + (i + 1) * S + j, o + (i + 1) * S + k, o + i * S + k]); } } const ob = K.mesh('s08_puffmesh', v, q, dust); ob.hide_render = true; K.ink(ob, 0.05, '#A06AA8'); return ob; })();
  const inst = (n, src) => { const ob = K.link(K.D.objects.new(n, src.data)); if (src === protoP) { const m = ob.modifiers.new('ink', 'SOLIDIFY'); m.thickness = -0.05; m.offset = -1; m.use_flip_normals = true; m.use_rim = false; m.material_offset = 1; } return ob; };
  // ballistic blob, stretched along its flight
  const fling = (n, f0, p, v, r, floor = 0, G = 13) => { const ob = inst(n, proto), end = Math.ceil((v[2] + Math.sqrt(Math.max(0, v[2] * v[2] + 2 * G * (p[2] - floor)))) / G * 24), L = [], S = [], R = []; ob.rotation_mode = 'QUATERNION'; let pq = null;
    for (let i = 0; i <= end; i++) { const t = i / 24, w = Vector([v[0], v[1], v[2] - G * t]), st = 1 + Math.min(1.1, w.length * 0.09); let q = w.to_track_quat('Z', 'Y'); q = [q.w, q.x, q.y, q.z]; if (pq && q.reduce((a, x, k) => a + x * pq[k], 0) < 0) q = q.map(x => -x); pq = q;
      const k = r * clamp(0.4 + i / 3) * clamp((end - i + 1) / 4, 0.35, 1); L.push([f0 + i, [p[0] + v[0] * t, p[1] + v[1] * t, p[2] + v[2] * t - G / 2 * t * t]]); R.push([f0 + i, q]); S.push([f0 + i, [k / Math.sqrt(st), k / Math.sqrt(st), k * st]]); }
    K.key(ob, 'location', L, 'LINEAR'); K.key(ob, 'rotation_quaternion', R, 'LINEAR'); K.key(ob, 'scale', S, 'LINEAR'); hideOutside(ob, f0, f0 + end + 1); };
  const puff = (n, f0, p, v, r, life) => { const ob = inst(n, protoP), at = u => [p[0] + v[0] * (1 - (1 - u) ** 2), p[1] + v[1] * (1 - (1 - u) ** 2), p[2] + v[2] * u]; K.key(ob, 'location', [0, 0.3, 0.65, 1].map(u => [f0 + life * u, at(u)]), 'LINEAR');
    K.key(ob, 'scale', [[f0, [0.02, 0.02, 0.02]], [f0 + life * 0.3, [r, r, r * 0.9]], [f0 + life * 0.6, [r * 0.95, r * 0.95, r * 0.85]], [f0 + life, [0.01, 0.01, 0.01]]]); hideOutside(ob, f0, f0 + life); };
  // rear wheel: spray and dust, first while it spins on the spot, then while it strains on the taut rope
  const wheel = f => [sx(f) - 0.66, yS(f), 0.55]; let id = 0;
  for (let f = THR; f < PLOP - 3; f++) { const w = wheel(f);
    for (let j = 0; j < 3; j++) { const i = id++; fling('s08_sp' + i, f, [w[0], w[1] + (rnd(i) - 0.5) * 0.12, w[2]], [-(1.0 + 2.0 * rnd(i + 300)), -0.9 * rnd(i + 600), 0.9 + 1.5 * rnd(i + 900)], 0.025 + 0.045 * rnd(i + 1200) ** 1.6, 0.5); }
    if (f % 2 === 0) { const i = id++; puff('s08_pf' + i, f, [w[0] - 0.05, w[1] + 0.1 * (rnd(i) - 0.5), 0.58], [-(0.5 + 0.6 * rnd(i + 50)), -0.35 * rnd(i + 70), 0.06 + 0.14 * rnd(i + 90)], 0.09 + 0.08 * rnd(i + 110), 10); } }
  // SNAP: a few drops shaken off the far half of the rope
  for (let i = 0; i < 9; i++) { const q = ropeAt(SNAP)[13 + Math.round(i * 2.4)], d = i % 2 ? 1 : -1; fling('s08_tw' + i, SNAP + (i % 2), [q[0] + 0.12 * d, q[1], q[2] + 0.05], [d * (1.5 + 0.9 * rnd(i + 40)), 0.4 * (rnd(i + 41) - 0.5), 0.8 + 0.9 * rnd(i + 42)], 0.032 + 0.028 * rnd(i + 43), 0.02); } // to both sides, off the rope at once
  // the mud will not let go: a skirt of pond clings to the moon, stretches, then tears into a crown
  const water = K.toon(['#FFF6FA', '#AFCBFA'], { name: 's08_water', at: 0.12, rim: 0.35, rimColor: '#FFE3F0', nightTint: 0.12, soft: 0.1 });
  const lathe = (n, seg, ringsN, fn, mat) => { const v = [], q = []; for (let r = 0; r <= ringsN; r++) for (let j = 0; j < seg; j++) v.push(fn(r / ringsN, TAU * j / seg)); for (let r = 0; r < ringsN; r++) for (let j = 0; j < seg; j++) { const b = (j + 1) % seg; q.push([r * seg + j, r * seg + b, (r + 1) * seg + b, (r + 1) * seg + j]); } return K.mesh(n, v, q, mat); };
  // one drawing per frame, fitted to the stretched moon's real outline: thick tongues climb its skin and sag back into the pond, in the pond's own violets
  const drag = K.toon(['#CDBDF6', '#A58BE2'], { name: 's08_drag', at: 0.2, rim: 0, nightTint: 0.12, soft: 0.1, color: nt => { const at = nt.nodes.new('ShaderNodeAttribute'); at.attribute_type = 'GEOMETRY'; at.attribute_name = 'tone'; const v = at.outputs.get('Fac');
    const gt = x => { const n = nt.nodes.new('ShaderNodeMath'); n.operation = 'GREATER_THAN'; nt.links.new(v, n.inputs[0]); n.inputs[1].default_value = x; return n.outputs.get('Value'); }, a = gt(0.22), b = gt(0.56), c = gt(0.82);
    const tones = q => { let o = K.mixRGB(nt, 'MIX', a, K.hex(q[0]), K.hex(q[1])); o = K.mixRGB(nt, 'MIX', b, o, K.hex(q[2])); return K.mixRGB(nt, 'MIX', c, o, K.hex(q[3])); }; return [tones(['#DDB6DC', '#D3A9E4', '#F3D3EE', '#FFF6FA']), tones(['#C6B2DC', '#AE96E4', '#D5C7F9', '#FFF4F8'])]; } });
  const skin = f => { const p = mpos(f), d = pullDir(f), s = mst(f), k1 = s / 9, m = 1 / (9 * s * s) - k1; return (a, z) => { const cd = Math.cos(a) * d[0] + Math.sin(a) * d[1], w = z - p[2], wd = w * d[2], A = k1 + m * cd * cd, B = m * cd * wd, q = B * B - A * (k1 * w * w + m * wd * wd - 1); return q > 0 ? (-B + Math.sqrt(q)) / A : 0.4; }; }; // distance from the axis to the moon's skin at angle a, height z
  const lift = curve([[SNAP, 0.05], [SNAP + 2, 0.62], [SNAP + 5, 0.3], [SNAP + 11, 0.72], [PLOP - 1, 1.3], [PLOP, 0.6]]), TG = 17, NA = 272, NQ = 16;
  const tongue = a => { const u = (a + 0.16 * Math.sin(3 * a + 2) + 0.07 * Math.sin(5 * a)) / TAU * TG, k = ((Math.round(u) % TG) + TG) % TG; return [0.5 + 0.5 * Math.cos(TAU * u), rnd(k + 71), u]; };
  for (let f = SNAP; f <= PLOP; f++) { const p = mpos(f), R = skin(f), v = [], q = [], tone = [];
    for (let i = 0; i <= NQ; i++) for (let j = 0; j < NA; j++) { const t = i / NQ, a = TAU * j / NA, [cr, big, u] = tongue(a), H = lift(f) * (0.34 + (0.28 + 0.5 * big) * cr ** 1.2 + 0.03 * Math.sin(f * 1.3 + u * 2)), rl = R(a, H) - 0.05, rb = R(a, 0) + (0.34 + 0.3 * lift(f)) * (0.62 + 0.38 * cr) + 0.04 * Math.sin(a * 7 + f * 0.5), r = lerp(Math.max(rb, rl + 0.06), rl, t ** 0.8);
      v.push([p[0] + Math.cos(a) * r, p[1] + Math.sin(a) * r, 0.02 + H * t ** 1.5]);
      const st = Math.max(0, Math.cos(TAU * (u * 1 + 0.13))) ** 5 + 0.7 * Math.max(0, Math.cos(TAU * (u * 2 + 0.37))) ** 9; tone.push(0.45 * clamp((t + 0.1 * cr - 0.04) / 0.5) + 0.3 * Math.min(1, st) * (1 - (2 * t - 1) ** 2) + 0.5 * clamp((t - 0.72) / 0.14)); }
    for (let i = 0; i < NQ; i++) for (let j = 0; j < NA; j++) { const b = (j + 1) % NA; q.push([i * NA + j, i * NA + b, (i + 1) * NA + b, (i + 1) * NA + j]); }
    const ob = K.mesh('s08_drag' + f, v, q, drag); ob.data.attributes.new({ name: 'tone', type: 'FLOAT', domain: 'POINT' }).data.foreach_set('value', tone); hideOutside(ob, f, f + 1); }
  for (let i = 0; i < 16; i++) { const f = SNAP + 5 + Math.floor(i * 0.85), a = -TAU * (0.04 + 0.42 * rnd(i + 500)), z = 0.55 + 0.75 * rnd(i + 520) * (i / 16 + 0.3), r = skin(f)(a, z) + 0.05, p = mpos(f); fling('s08_run' + i, f, [p[0] + Math.cos(a) * r, p[1] + Math.sin(a) * r, z], [0.25 * Math.cos(a), 0.25 * Math.sin(a), 0.1], 0.05 + 0.05 * rnd(i + 540), 0.05); } // drops running off its skin
  const C = [0.6, 8.4, 0.02];
  // crown: round fat tongues, each with a bead riding on its tip
  const crown = (n, tong, f0, r0, r1, h, life, seed) => { const big = k => 0.5 + 0.7 * rnd(k % tong + seed), warp = a => a + 0.13 * Math.sin(3 * a + seed), hi = a => { const u = warp(a) / TAU * tong, w = 0.5 + 0.5 * Math.cos(TAU * u), k = ((Math.round(u) % tong) + tong) % tong; return 0.26 + 0.6 * big(k) * w ** 1.25; }, rad = z => 1 + 0.5 * z ** 1.8;
    const ob = K.ink(lathe(n, tong * 22, 8, (t, a) => { const z = t * hi(a), r = rad(z); return [Math.cos(a) * r, Math.sin(a) * r, z]; }, water), 0.014, '#7E86DC'); ob.location = C;
    const S = curve([[f0, [r0, 0.2]], [f0 + 2, [lerp(r0, r1, 0.35), h * 0.8]], [f0 + 5, [lerp(r0, r1, 0.62), h]], [f0 + life * 0.7, [lerp(r0, r1, 0.88), h * 0.5]], [f0 + life, [r1, 0.02]]]), fs_ = Array.from({ length: life + 1 }, (_, i) => f0 + i);
    K.key(ob, 'scale', fs_.map(f => { const [r, z] = S(f); return [f, [r, r, z]]; }), 'LINEAR'); hideOutside(ob, f0, f0 + life);
    for (let k = 0; k < tong; k++) { let a = TAU * k / tong; for (let i = 0; i < 8; i++) a = TAU * k / tong - 0.13 * Math.sin(3 * a + seed); const z = 0.26 + 0.6 * big(k), r = rad(z), b = inst(`${n}_b${k}`, proto), q = 0.09 + 0.09 * rnd(k + seed * 3);
      K.key(b, 'location', fs_.map(f => { const [x, y] = S(f), up = 1 + 0.22 * clamp((f - f0 - 4) / 6); return [f, [C[0] + Math.cos(a) * r * x, C[1] + Math.sin(a) * r * x, C[2] + z * y * up]]; }), 'LINEAR'); K.key(b, 'scale', [[f0, 0.02], [f0 + 3, q], [f0 + life - 4, q], [f0 + life, 0.02]].map(([f, x]) => [f, [x, x, x * 1.15]]), 'LINEAR'); hideOutside(b, f0, f0 + life); } };
  crown('s08_crown1', 13, PLOP, 1.9, 3.9, 2.7, 16, 11); crown('s08_crown2', 9, PLOP + 2, 0.9, 2.5, 3.3, 15, 37);
  // and the little jet that says "plop"
  { const jet = K.ink(lathe('s08_jet', 36, 14, (t, a) => { const r = 0.62 * (1 - t) ** 2.6 + 0.12 + 0.13 * Math.exp(-(((t - 0.93) / 0.07) ** 2)) - 0.12 * clamp((t - 0.96) / 0.04); return [Math.cos(a) * r, Math.sin(a) * r, t]; }, water), 0.014, '#7E86DC'); jet.location = C; K.key(jet, 'scale', [[PLOP + 6, [1.3, 1.3, 0.1]], [PLOP + 10, [1, 1, 2.0]], [PLOP + 13, [0.85, 0.85, 2.5]], [PLOP + 18, [1, 1, 1.3]], [PLOP + 22, [1.6, 1.6, 0.05]]]); hideOutside(jet, PLOP + 6, PLOP + 22); }
  for (let i = 0; i < 64; i++) { const a = TAU * (i + rnd(i + 5)) / 64, h = 1.5 + 4 * rnd(i + 80), r = 1.4 + 0.9 * rnd(i + 120); fling('s08_pl' + i, PLOP + (i % 3), [C[0] + Math.cos(a) * r, C[1] + Math.sin(a) * r, 0.3], [Math.cos(a) * h, Math.sin(a) * h, 6 + 6.5 * rnd(i + 160)], 0.07 + 0.17 * rnd(i + 200) ** 2, 0.02); }
  for (let i = 0; i < 30; i++) { const f = PLOP + 3 + Math.floor(i * 0.9), p = mpos(f), a = TAU * rnd(i + 400), r = 1.7 * rnd(i + 420); fling('s08_dr' + i, f, [p[0] + Math.cos(a) * r, p[1] + Math.sin(a) * r, p[2] - 2.6], [0, 0, -0.5], 0.06 + 0.07 * rnd(i + 440), 0.02); } // dripping off its bottom
  const foam = K.glowMat('#FFF3F6', 1, 's08_foam');
  const ring = (i, f0, r0, r1, life, w, c = C) => { const v = [], q = [], n = 96; for (let j = 0; j < n; j++) { const a = TAU * j / n, k = 1 + 0.015 * Math.sin(a * 5 + i * 2), th = w * (0.65 + 0.35 * Math.sin(a * 3 + i)); v.push([Math.cos(a) * k, Math.sin(a) * k, 0], [Math.cos(a) * (k - th), Math.sin(a) * (k - th), 0]); } for (let j = 0; j < n; j++) { const b = (j + 1) % n; q.push([2 * j, 2 * b, 2 * b + 1, 2 * j + 1]); }
    const ob = K.mesh('s08_ring' + i, v, q, foam); ob.location = [c[0], c[1], 0.03 + 0.004 * i]; K.key(ob, 'scale', [0, 0.25, 0.5, 0.75, 1].map(u => { const r = lerp(r0, r1, 1 - (1 - u) ** 1.7); return [f0 + life * u, [r, r, 1]]; }), 'LINEAR'); hideOutside(ob, f0, f0 + life); };
  { const e = entryAt(SNAP); ring(5, SNAP, 0.12, 0.95, 13, 0.1, e); ring(6, SNAP + 6, 0.12, 0.8, 13, 0.09, e); ring(7, CB + 13, 3.0, 4.6, 16, 0.03, [0, 8.2]); } // where the rope leaves the water; where the quilt went under
  ring(0, SNAP, 2.6, 4.2, 14, 0.03); ring(1, SNAP + 8, 2.7, 4.6, 16, 0.025); ring(2, PLOP, 2.2, 7.5, 24, 0.05); ring(3, PLOP + 5, 1.6, 6.4, 24, 0.045); ring(4, PLOP + 11, 1.2, 5.2, 22, 0.04);

  // ---------------------------------------------------------------- camera: linear bake so the two inner cuts stay hard and the hits can jolt
  const camA = curve([[F0, [-0.42, -2.8, 1.14, -0.6, 0.3, 1.28, 32.4]], [KNOT - 1, [-0.46, -2.78, 1.12, -0.62, 0.3, 1.26, 33]], [KNOT + 2, [-0.48, -2.77, 1.12, -0.63, 0.3, 1.24, 33.8]], [CB, [-0.52, -2.75, 1.12, -0.62, 0.3, 1.3, 34]]]); // stays in front of the lily bed
  const jolt = f => [[KNOT, 0.012], [SNAP, 0.16], [PLOP, 0.26]].reduce((a, [h, s]) => f >= h && f < h + 9 ? a + s * Math.exp(-(f - h) / 2.6) * (Math.floor((f - h) / 2) % 2 ? -1 : 1) : a, 0);
  const cam = K.cameraMove(frames.map(f => { const c = f < CB ? camA(f) : f < CC ? camB(f) : camC(f), j = jolt(f), r = f >= THR && f < THR + 12 ? shake(f, 0.005) : 0; return [f, [c[0], c[1], c[2] + j * 0.25 + r], [c[3], c[4], c[5] + j + r], c[6]]; }), 'LINEAR');
  // ---------------------------------------------------------------- foreground of the pull only: a soft dark frame of grass, spider lilies and small white
  // flowers on the empty near bank, after s01. It hangs on the camera, tall in the corners, low in the middle, and never reaches the road (`ceil`).
  { const H = (i, j = 0) => { const v = Math.sin(i * 127.1 + j * 311.7 + 4.1) * 43758.5453; return v - Math.floor(v); }, T = 18 / 24, P = { v: [], f: [], m: [], w: [] };
    const ceil = u => 0.129 - 0.025 * u; // u -1..1 across the picture, result = share of its height; the road's near edge is 0.143 - 0.0255 u at its lowest (the jolt at 534)
    const add = (v, f, m, w) => { const o = P.v.length; v.forEach((p, i) => { P.v.push(p); P.w.push(typeof w === 'function' ? w(i) : w); }); f.forEach(q => { P.f.push(q.map(i => i + o)); P.m.push(m); }); };
    const ribbon = (pts, wd, m, w) => { const v = [], f = []; pts.forEach((p, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l * wd(i / (pts.length - 1)), ny = (b[0] - a[0]) / l * wd(i / (pts.length - 1)); v.push([p[0] - nx, p[1] - ny, p[2]], [p[0] + nx, p[1] + ny, p[2]]); if (i) f.push([2 * i - 2, 2 * i - 1, 2 * i + 1, 2 * i]); }); add(v, f, m, w); };
    const line = (n, fn) => Array.from({ length: n + 1 }, (_, i) => fn(i / n));
    const LILY = [[-0.84, 0.98, 1, 0, 0], [-0.55, 1.1, 0.8, 1, 0.014], [-1.0, 1.12, 0.7, 1, 0.05], [0.84, 1.0, 0.95, 0, 0], [0.58, 1.08, 0.74, 1, 0.014], [1.0, 1.12, 0.62, 1, 0.042]]; // across, distance, size, shade, how far below `ceil`
    for (let i = 0; i < 250; i++) { const s = H(i, 1) * 2 - 1, u = Math.sign(s) * Math.abs(s) ** 0.72 * 1.12, d = 0.42 + 0.26 * H(i, 2), hh = T * d, e = clamp((Math.abs(u) - 0.22) / 0.72), dip = 1 - 0.3 * LILY.reduce((m, l) => Math.max(m, Math.exp(-(((u - l[0]) / 0.13) ** 2)) * l[2]), 0), top = lerp(0.05, ceil(u) - 0.006, e ** 1.25) * (0.6 + 0.4 * H(i, 3)) * dip, x = u * hh * 0.5625, h = hh * (0.16 + 2 * top), y0 = -1.16 * hh, lean = hh * ((H(i, 5) - 0.5) * 0.2 - u * 0.03), wd = hh * (0.0075 + 0.0085 * H(i, 4));
      ribbon(line(7, t => [x + lean * t * t, y0 + h * t, -d]), t => wd * (1 - t ** 2.2) + 0.0003, i % 3, k => hh * ((k >> 1) / 7) ** 2); }
    // lilies: the flower of s01, smaller: petal ribbons curling back, fine stamens, tipped towards the lens. The highest point of each sits just under `ceil`
    const cr = (Q, n) => line(n, r => { const t = r * (Q.length - 1), k = Math.min(Q.length - 2, Math.floor(t)), x = t - k, g = m => Q[Math.max(0, Math.min(Q.length - 1, m))]; return [0, 1].map(c => { const [a, b, q, z] = [k - 1, k, k + 1, k + 2].map(m => g(m)[c]); return 0.5 * (2 * b + (q - a) * x + (2 * a - 5 * b + 4 * q - z) * x * x + (3 * b - a - 3 * q + z) * x * x * x); }); });
    const PETAL = cr([[0.03, 0], [0.3, 0.3], [0.65, 0.46], [0.95, 0.38], [1.12, 0.15], [1.08, -0.1], [0.93, -0.18]], 14), STAMEN = cr([[0.03, 0.02], [0.45, 0.2], [0.95, 0.42], [1.3, 0.7], [1.4, 1.0]], 10);
    LILY.forEach(([u, d, size, m, low], i) => { const hh = T * d, r = hh * 0.076 * size, tip = 0.62 + 0.25 * H(i, 10), roll = -u * 0.16 + 0.24 * (H(i, 11) - 0.5), parts = [];
      const at = (x, y, z) => { const a = z * Math.cos(tip) + y * Math.sin(tip), b = z * Math.sin(tip) - y * Math.cos(tip); return [r * (x * Math.cos(roll) + a * Math.sin(roll)), r * (a * Math.cos(roll) - x * Math.sin(roll)), r * b]; };
      for (let k = 0; k < 9; k++) { const q = TAU * (k + 0.35 * (H(i * 20 + k, 12) - 0.5)) / 9 + i, L = 0.86 + 0.24 * H(i * 20 + k, 13), lift = 0.85 + 0.35 * H(i * 20 + k, 14), ca = Math.cos(q), sa = Math.sin(q), v = [], f = []; PETAL.forEach(([a, z], n) => { const t = n / 14, w = 0.016 + 0.1 * Math.sin(Math.PI * t ** 0.85) ** 0.9 * (1 - 0.35 * t); v.push(at(ca * a * L - sa * w, sa * a * L + ca * w, z * lift), at(ca * a * L + sa * w, sa * a * L - ca * w, z * lift)); if (n) f.push([2 * n - 2, 2 * n - 1, 2 * n + 1, 2 * n]); }); parts.push([v, f, 4 + 2 * m + k % 2]); }
      const fine = []; for (let k = 0; k < 6; k++) { const q = TAU * (k + 0.5 * H(i * 20 + k, 15)) / 6 + i + 0.4, L = 0.85 + 0.25 * H(i * 20 + k, 16); fine.push(STAMEN.map(([a, z]) => at(Math.cos(q) * a * L, Math.sin(q) * a * L, z * L))); }
      const high = Math.max(...parts.flatMap(p => p[0].map(q => q[1])), ...fine.flat().map(q => q[1])), c = [u * hh * 0.5625, (2 * (ceil(u) - low) - 1) * hh - high, -d], put = p => [p[0] + c[0], p[1] + c[1], p[2] + c[2]];
      ribbon(line(8, t => [c[0] - u * 0.05 * hh * (1 - t) ** 2, lerp(-1.16 * hh, c[1], t), -d - 0.004]), () => 0.006 * hh, 3, k => hh * ((k >> 1) / 8) ** 2); parts.forEach(([v, f, q]) => add(v.map(put), f, q, hh)); fine.forEach(l => ribbon(l.map(put), t => r * (0.024 - 0.01 * t), 8 + m, hh)); });
    // small white flowers of the field set: eight petals and a yellow eye, dimmed for the shade
    [[-0.69, 0.05], [-0.37, 0.078], [-0.43, 0.05], [-0.17, 0.045], [0.08, 0.05], [0.27, 0.056], [0.4, 0.076], [0.71, 0.052], [-0.26, 0.068], [0.45, 0.046]].forEach(([u, y, ], i) => { const d = 0.9 + 0.16 * H(i, 31), hh = T * d, r = hh * (0.021 + 0.008 * H(i, 32)), c = [u * hh * 0.5625, (2 * y - 1) * hh, -d], sq = 0.62 + 0.25 * H(i, 33), ro = H(i, 34) * 6; const disc = (n, R, z) => Array.from({ length: n }, (_, k) => { const a = TAU * k / n + ro; return [c[0] + R(k) * Math.cos(a), c[1] + R(k) * Math.sin(a) * sq, c[2] + z]; });
      ribbon(line(6, t => [c[0] + 0.03 * hh * (H(i, 35) - 0.5) * (1 - t), lerp(-1.16 * hh, c[1], t), -d - 0.003]), () => 0.0035 * hh, 3, k => hh * ((k >> 1) / 6) ** 2);
      const p = disc(32, k => r * (0.52 + 0.48 * Math.abs(Math.cos(k * Math.PI / 4)) ** 0.6), 0); add([c, ...p], p.map((_, k) => [0, k + 1, (k + 1) % 32 + 1]), 10, hh); add(disc(12, () => r * 0.3, 0.003), [Array.from({ length: 12 }, (_, k) => k)], 11, hh); });
    const mats = ['#2A2560', '#3B2F7C', '#1D4468', '#27406B', '#C22A48', '#8F1B44', '#99204A', '#6E1A4A', '#D9506A', '#B03A62', '#CFC4EC', '#D29A45'].map((c, i) => K.glowMat(c, 1, 's08_fg' + i));
    const fg = K.mesh('s08_foreground', P.v, P.f, null, cam, false); mats.forEach(m => fg.data.materials.append(m)); fg.data.polygons.foreach_set('material_index', Int32Array.from(P.m)); fg.data.update(); fg.visible_shadow = false; K.key(fg, 'hide_render', [[F0 - 2, 1], [CB, 0], [CC, 1]], 'CONSTANT');
    // the field's own wind (period 46, same gusts) as a wave across the picture, and one hard lean when the rope snaps
    fg.shape_key_add({ name: 'Basis' }); const wave = (name, fn) => { const k = fg.shape_key_add({ name }), co = Float32Array.from(P.v.flat()); P.v.forEach((p, i) => { const [x, y] = fn(p[0] / (-p[2] * T * 0.5625) * 1.5 - p[2] * 2.5); co[i * 3] += P.w[i] * x; co[i * 3 + 1] += P.w[i] * y; }); k.data.foreach_set('co', co); k.slider_min = -1; k.slider_max = 1; };
    wave('wind0', a => [0.024 * Math.cos(a), 0]); wave('wind1', a => [0.024 * Math.sin(a), 0]); wave('snap', () => [0.085, -0.014]);
    const sk = fg.data.shape_keys, B = []; for (let f = CB - 1; f <= CC; f++) B.push(f); const gust = f => 0.68 + 0.32 * Math.sin(f * 0.047);
    K.key(sk, 'key_blocks["wind0"].value', B.map(f => [f, gust(f) * Math.cos(f * TAU / 46)]), 'LINEAR'); K.key(sk, 'key_blocks["wind1"].value', B.map(f => [f, gust(f) * Math.sin(f * TAU / 46)]), 'LINEAR');
    K.key(sk, 'key_blocks["snap"].value', [[CB - 1, 0], [SNAP - 1, 0], [SNAP, 0.7], [SNAP + 2, 1], [SNAP + 4, 0.7], [SNAP + 7, -0.24], [SNAP + 11, 0.1], [SNAP + 15, 0], [CC, 0]]);
    // soft like s01: a small aperture that blurs only what is this close, open in the pull and nowhere else
    const dof = cam.data.dof; dof.use_dof = false; dof.focus_distance = 8.5; dof.aperture_fstop = 4; K.key(cam.data, 'dof.use_dof', [[F0 - 2, 0], [CB, 1], [CC, 0]], 'CONSTANT'); }
  if (set.water && set.water.mirror) { try { set.water.mirror([moon]); } catch (err) { K.problems.push('s08 mirror: ' + String(err.message || err).slice(0, 200)); } } // last: the reflected moon follows the real one
}
