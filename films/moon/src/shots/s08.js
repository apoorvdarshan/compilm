// s08 (481-576): knot, throttle, wheelspin, SNAP, plop. Three quick set-ups cut inside the shot:
//   A 481-504 she yanks the knot tight, moon asleep behind   B 505-531 low on the scooter: wheels spin, spray, lunge
//   C 532-576 wide: rope snaps straight, moon stretches like dough, pops out of the mud and sails after her.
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
  const CB = 505, CC = 532; // first frames of set-ups B and C
  const frames = Array.from({ length: F1 - F0 + 1 }, (_, i) => F0 + i), bake = fn => frames.map(f => [f, fn(f)]);
  K.key(K.scene(), '["dusk"]', [[F0, 0.48], [F1, 0.52]], 'LINEAR');
  K.key(K.scene(), '["glow"]', [[F0, 0.35], [PLOP, 0.38], [PLOP + 8, 0.55], [F1, 0.5]]);

  // ---------------------------------------------------------------- scooter + girl on one carrier, pivoting on the rear wheel
  const PIV = 0.6, X0 = 4.3, car = K.empty('s08_car');
  const sx = curve([[F0, X0], [THR - 1, X0], [THR + 2, X0 - 0.1], [THR + 11, X0 - 0.06], [THR + 14, X0 + 0.35], [THR + 18, X0 + 1.2], [SNAP - 1, 6.75], [SNAP, 7.0], [SNAP + 2, 6.86], [SNAP + 4, 6.66], [SNAP + 7, 6.74], [SNAP + 12, 6.86], [PLOP - 1, 7.0], [PLOP + 1, 7.7], [PLOP + 4, 9.6], [PLOP + 8, 12.4], [PLOP + 14, 14.4], [F1, 15.6]]);
  const spin = f => clamp((f - THR) / 3) * (1 - clamp((f - PLOP) / 3)), shake = (f, a) => a * (f % 2 ? 1 : -1);
  const wheelie = curve([[F0, 0], [THR, 0], [THR + 3, 0.06], [THR + 11, 0.03], [THR + 14, 0.2], [THR + 19, 0.05], [SNAP - 1, 0.02], [SNAP + 2, 0.62], [SNAP + 6, 0.34], [SNAP + 10, 0.42], [SNAP + 15, 0.3], [PLOP - 1, 0.36], [PLOP + 2, 0.5], [PLOP + 7, 0.06], [F1, 0]]);
  const yaw = f => spin(f) * (f < THR + 12 ? 0.11 * Math.sin((f - THR) * 1.05) : f > SNAP ? 0.05 * Math.sin((f - SNAP) * 1.3) : 0);
  const idle = f => f < CB ? 0 : f < THR ? 0.006 : f < THR + 12 ? 0.014 : f > SNAP + 2 && f < PLOP ? 0.012 : 0.004;
  K.key(car, 'location', bake(f => [sx(f) - PIV, 0.03 * spin(f) * Math.sin(f * 0.9), 0.5 + shake(f, idle(f))]), 'LINEAR');
  K.key(car, 'rotation_euler', bake(f => [0.05 * yaw(f), -wheelie(f) + shake(f, idle(f) * 0.6), yaw(f)]), 'LINEAR');
  const sc = await K.asset('scooter', {}); sc.root.parent = car; sc.root.location = [PIV, 0, 0];
  if (sc.roll) for (const [f, v] of [[F0, 0], [THR - 1, 0], [THR + 3, 1.6], [THR + 12, 9], [SNAP, 14], [PLOP, 25], [PLOP + 8, 31], [F1, 34]]) sc.roll(f, v);
  if (sc.light) for (const [f, v] of [[F0, 0], [THR - 5, 0], [THR - 3, 1], [F1, 1]]) sc.light(f, v);

  const girl = await K.asset('girl', {}), g = girl.root; g.parent = car;
  if (girl.pose) for (const [f, n, a] of [[F0, 'tie', 0.85], [KNOT - 6, 'tie', 0.6], [KNOT - 2, 'tie', 1], [KNOT + 1, 'tie', 0.7], [CB - 5, 'tie', 0.75], [CB - 1, 'tie', 0.8], [CB, 'ride', 1], [THR - 1, 'ride', 1], [THR + 3, 'lean', 0.8], [SNAP - 1, 'lean', 1], [SNAP + 2, 'ride', 1], [SNAP + 6, 'lean', 0.7], [PLOP - 1, 'lean', 1], [PLOP + 2, 'ride', 1], [F1, 'ride', 1]]) girl.pose(f, n, a);
  if (girl.look) for (const [f, y, p] of [[F0, 0, 0.3], [KNOT + 2, 0, 0.25], [KNOT + 6, 0.9, -0.15], [CB - 1, 0.9, -0.15], [CB, 0.6, 0], [THR - 1, 0.6, 0], [THR + 2, 0, 0.05], [SNAP - 1, 0, 0.05], [SNAP + 2, 0, -0.5], [SNAP + 6, 0, 0.12], [PLOP - 1, 0, 0.18], [PLOP + 2, 0, -0.55], [F1, 0, -0.2]]) girl.look(f, y, p);

  // ---------------------------------------------------------------- moon: outer empty stretches along `dir`, inner one undoes the rotation
  const outer = K.empty('s08_stretch'), inner = K.empty('s08_unstretch', outer);
  const mpos = curve([[F0, [0, 9, 1.7]], [SNAP, [0, 9, 1.7]], [SNAP + 2, [0.4, 8.6, 1.9]], [SNAP + 5, [0.12, 8.88, 1.76]], [SNAP + 11, [0.4, 8.6, 2.0]], [PLOP - 1, [0.85, 8.15, 2.35]], [PLOP + 1, [1.05, 7.95, 4.0]], [PLOP + 4, [1.3, 7.7, 6.4]], [PLOP + 9, [1.7, 7.3, 7.6]], [PLOP + 15, [2.4, 6.7, 7.1]], [PLOP + 23, [3.6, 5.8, 6.3]], [F1, [4.6, 5.2, 6.1]]]);
  const breath = f => Math.sin((f - F0) / 40 * TAU) * (1 - clamp((f - SNAP) / 2));
  const mrot = curve([[F0, [-25, 3, 18]], [SNAP, [-25, 3, 18]], [SNAP + 2, [-19, 9, 22]], [SNAP + 6, [-24, 4, 20]], [PLOP - 1, [-14, 14, 25]], [PLOP + 5, [-26, -6, 28]], [PLOP + 12, [-10, 13, 30]], [PLOP + 20, [-16, -3, 32]], [F1, [-14, 2, 32]]]);
  const mst = curve([[F0, 1], [SNAP, 1], [SNAP + 2, 1.2], [SNAP + 5, 0.98], [SNAP + 11, 1.12], [PLOP - 1, 1.32], [PLOP + 1, 1.36], [PLOP + 5, 0.8], [PLOP + 9, 1.14], [PLOP + 13, 0.93], [PLOP + 17, 1.04], [F1, 1]]);
  const up = curve([[F0, 0], [PLOP - 1, 0], [PLOP + 2, 1], [F1, 1]]); // pull direction swings from along the rope to straight up
  K.key(outer, 'location', bake(f => { const p = mpos(f); return [p[0], p[1], p[2] + 0.05 * breath(f)]; }), 'LINEAR');
  const RO = [], RI = [], RS = []; outer.rotation_mode = 'QUATERNION'; inner.rotation_mode = 'QUATERNION';
  for (const f of frames) { const p = mpos(f), h = [sx(f) - 0.9, 0, 1.3], u = up(f), d = Vector([(h[0] - p[0]) * (1 - u), (h[1] - p[1]) * (1 - u), lerp(h[2] - p[2] + 2.2, 10, u)]);
    const q = d.to_track_quat('X', 'Z'), s = f < SNAP ? 1 + 0.012 * breath(f) : mst(f) + (f > SNAP + 5 && f < PLOP ? shake(f, 0.008) : 0), qi = q.conjugated();
    const sg = RO.length && RO[RO.length - 1][1].reduce((a, v, i) => a + v * [q.w, q.x, q.y, q.z][i], 0) < 0 ? -1 : 1;
    RO.push([f, [q.w * sg, q.x * sg, q.y * sg, q.z * sg]]); RI.push([f, [qi.w * sg, qi.x * sg, qi.y * sg, qi.z * sg]]); RS.push([f, [s, 1 / Math.sqrt(s), 1 / Math.sqrt(s)]]); }
  K.key(outer, 'rotation_quaternion', RO, 'LINEAR'); K.key(outer, 'scale', RS, 'LINEAR'); K.key(inner, 'rotation_quaternion', RI, 'LINEAR');
  const moon = await K.asset('moon', { bubble: false }); moon.root.parent = inner; moon.root.rotation_mode = 'XYZ';
  K.key(moon.root, 'rotation_euler', bake(f => { const r = mrot(f); return [deg(r[0] + 1.2 * breath(f)), deg(r[1]), deg(r[2])]; }), 'LINEAR');
  const face = (f, v) => moon.face && moon.face(f, { lidL: 1, lidR: 1, mouth: 0.08, smile: 0.7, puff: 0.2, brow: 0.2, blush: 0.9, ...v });
  face(F0, { mouth: 0.2 }); face(KNOT, { puff: 0.6, mouth: 0.04 }); face(CB, { mouth: 0.24 }); face(THR + 8, { puff: 0.7, mouth: 0.03 }); face(SNAP - 1, { mouth: 0.18 });
  face(SNAP + 2, { mouth: 0.3, smile: -0.6, brow: 0.9, puff: 0 }); face(SNAP + 6, { mouth: 0, smile: -0.8, brow: -0.8, puff: 0.7 }); face(SNAP + 12, { mouth: 0, smile: -0.9, brow: -1, puff: 0.9 }); face(PLOP - 1, { mouth: 0, smile: -1, brow: -1, puff: 1, blush: 1 });
  face(PLOP + 1, { mouth: 0.75, smile: 0, brow: 1, puff: 0 }); face(PLOP + 7, { mouth: 0.5, smile: 0.2, brow: 0.9, puff: 0 }); face(PLOP + 13, { mouth: 0.05, smile: 1, brow: 0.3, puff: 0.5, blush: 1 }); face(F1, { mouth: 0.15, smile: 1, brow: 0.2, puff: 0.2, blush: 1 });

  // ---------------------------------------------------------------- sample hitch, tie point and hands, then draw the rope
  const vl = K.bpy.context.view_layer, W = o => { const t = o.matrix_world.translation; return [t.x, t.y, t.z]; };
  const hitch = sc.sockets && sc.sockets.hitch, tie = moon.sockets && moon.sockets.tie;
  const hitchL = (() => { K.scene().frame_set(F0); vl.update(); if (!hitch) return [PIV - 0.85, 0, 0.55]; const w = W(hitch), c = W(car); return [w[0] - c[0], w[1] - c[1], w[2] - c[2]]; })();
  // girl: put her hands on the knot in A, on the saddle from B on (constant keys: the change sits on the cut)
  { let off = [hitchL[0] - 0.42, -0.16, 0], yawA = 0.2; const hs = girl.sockets; g.rotation_euler = [0, 0, yawA]; g.location = off;
    if (hs && hs.handR && hs.handL) { K.scene().frame_set(KNOT - 2); vl.update(); const a = W(hs.handR), b = W(hs.handL), c = W(car), w = [c[0] + hitchL[0], c[1] + hitchL[1]]; const dx = w[0] - (a[0] + b[0]) / 2, dy = w[1] - (a[1] + b[1]) / 2; if (Math.hypot(dx, dy) < 1.5) off = [off[0] + dx - 0.04, off[1] + dy, 0]; }
    const tug = f => f === KNOT + 1 || f === KNOT + 2 ? -0.07 : f === KNOT ? -0.04 : f > KNOT + 2 && f < CB ? -0.03 : 0;
    K.key(g, 'location', bake(f => f < CB ? [off[0] + tug(f), off[1], off[2]] : [PIV, 0, 0]), 'CONSTANT'); K.key(g, 'rotation_euler', bake(f => f < CB ? [0, 0, yawA] : [0, 0, 0]), 'CONSTANT'); }
  const N = 40, sim = K.blood('rope_s08'), rows = Array.from({ length: N }, () => []);
  const ground = (x, y) => y < 1.6 ? 0.53 : y < 2.6 ? lerp(0.53, 0.05, (y - 1.6)) : 0.05;
  const slack = curve([[F0, 1.55], [KNOT, 1.5], [CB, 1.45], [THR + 12, 1.4], [THR + 18, 1.0], [SNAP - 1, 0.35], [SNAP, 0], [PLOP, 0], [PLOP + 3, 0.5], [PLOP + 9, 0.25], [PLOP + 15, 0.02], [F1, 0]]);
  for (const f of frames) { K.scene().frame_set(f); vl.update(); const c = W(car), a = hitch ? W(hitch) : [c[0] + hitchL[0], hitchL[1], c[2] + hitchL[2]], m = mpos(f), dd = [a[0] - m[0], a[1] - m[1], Math.min(a[2] - m[2], 0.4)], L = Math.hypot(...dd);
    const b = tie ? W(tie) : [m[0] + dd[0] / L * 2.95 * mst(f), m[1] + dd[1] / L * 2.95 * mst(f), Math.max(0.4, m[2] + dd[2] / L * 2.95)];
    const k = slack(f), tw = f >= SNAP && f < PLOP ? 0.3 * Math.exp(-(f - SNAP) / 5) * Math.cos((f - SNAP) * Math.PI / 2 + 0.6) + shake(f, 0.012) : 0;
    for (let i = 0; i < N; i++) { const t = i / (N - 1); let p = [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
      const para = 4 * t * (1 - t); p[2] -= k * para * 1.25; p[0] += k * 0.55 * Math.sin(t * TAU * 1.5 + 0.4) * para; p[2] += tw * Math.sin(Math.PI * t) + tw * 0.4 * Math.sin(3 * Math.PI * t);
      if (f < PLOP) p[2] = Math.max(p[2], ground(p[0], p[1])); rows[i].push([f, [...p, 1]]); } }
  const rope = K.tube('s08_rope', rows.map(r => r[0][1].slice(0, 3)), 0.045, K.toon('rope', { rim: 0.2 })); rows.forEach((r, i) => K.key(rope.data, `splines[0].points[${i}].co`, r, 'LINEAR'));

  // the knot: a fat bow that cinches on the cue and stays on the hitch
  const bow = K.empty('s08_bow', car); bow.location = hitchL; bow.rotation_euler = [0, 0, deg(-20)]; const ropeM = K.toon('rope', { rim: 0.2 });
  for (const s of [-1, 1]) { const pts = []; for (let i = 0; i < 20; i++) { const a = i / 20 * TAU, r = 0.24 * (1 - Math.cos(a)) / 2; pts.push([s * (r * 1.15), -0.02 * s, 0.16 * Math.sin(a) * (1 - Math.cos(a)) / 2 + r * 0.55]); } K.tube('s08_loop' + s, pts, 0.032, ropeM, bow, true);
    K.tube('s08_tail' + s, [0, 1, 2, 3, 4].map(i => [s * (0.04 + 0.045 * i), -0.04, -0.03 - 0.055 * i + 0.006 * i * i]), 0.03, ropeM, bow); }
  K.ink(K.sphere('s08_knot', 0.07, ropeM, bow, 20, 12), 0.008);
  K.key(bow, 'scale', [[F0, [1.7, 1.7, 1.9]], [KNOT - 6, [1.9, 1.7, 1.6]], [KNOT - 3, [2.1, 1.7, 1.7]], [KNOT, [0.8, 0.8, 0.8]], [KNOT + 2, [1.35, 1.2, 1.3]], [KNOT + 5, [1.05, 1.05, 1.05]], [KNOT + 8, [1.15, 1.15, 1.15]], [F1, [1.15, 1.15, 1.15]]]);

  // ---------------------------------------------------------------- the location (loaded last so the sampling above stays quick)
  await K.asset('paddy_set', {});
  const bl = await K.asset('blanket', {}, { location: [0, 9, 0] });
  if (bl.pull) for (const [f, v] of [[F0, 1], [SNAP, 1], [SNAP + 2, 0.85], [SNAP + 6, 0.92], [PLOP - 1, 0.55], [PLOP + 2, 0], [F1, 0]]) bl.pull(f, v);

  // ---------------------------------------------------------------- effects, all drawn shapes
  const hideOutside = (ob, a, b) => K.key(ob, 'hide_render', [[F0 - 2, 1], [a, 0], [b, 1]], 'CONSTANT');
  const drop = K.toon(['#FFFFFF', '#9CC6F7'], { name: 's08_drop', rim: 0.5, rimColor: '#FFD3E0', nightTint: 0.15 }), dust = K.toon(['#FFF0E2', '#E7A9CB'], { name: 's08_dust', rim: 0.2, nightTint: 0.2, soft: 0.1 });
  const proto = K.sphere('s08_dropmesh', 1, drop, null, 12, 8); proto.hide_render = true; const protoP = K.sphere('s08_puffmesh', 1, dust, null, 20, 12); protoP.hide_render = true;
  const inst = (n, src) => K.link(K.D.objects.new(n, src.data));
  // ballistic blob, stretched along its flight
  const fling = (n, f0, p, v, r, floor = 0, G = 13) => { const ob = inst(n, proto), end = Math.ceil((v[2] + Math.sqrt(Math.max(0, v[2] * v[2] + 2 * G * (p[2] - floor)))) / G * 24), L = [], S = [], R = []; ob.rotation_mode = 'QUATERNION'; let pq = null;
    for (let i = 0; i <= end; i++) { const t = i / 24, w = Vector([v[0], v[1], v[2] - G * t]), st = 1 + Math.min(1.1, w.length * 0.09); let q = w.to_track_quat('Z', 'Y'); q = [q.w, q.x, q.y, q.z]; if (pq && q.reduce((a, x, k) => a + x * pq[k], 0) < 0) q = q.map(x => -x); pq = q;
      const k = r * clamp(0.4 + i / 3) * clamp((end - i + 1) / 4, 0.35, 1); L.push([f0 + i, [p[0] + v[0] * t, p[1] + v[1] * t, p[2] + v[2] * t - G / 2 * t * t]]); R.push([f0 + i, q]); S.push([f0 + i, [k / Math.sqrt(st), k / Math.sqrt(st), k * st]]); }
    K.key(ob, 'location', L, 'LINEAR'); K.key(ob, 'rotation_quaternion', R, 'LINEAR'); K.key(ob, 'scale', S, 'LINEAR'); hideOutside(ob, f0, f0 + end + 1); };
  const puff = (n, f0, p, v, r, life) => { const ob = inst(n, protoP), at = u => [p[0] + v[0] * (1 - (1 - u) ** 2), p[1] + v[1] * (1 - (1 - u) ** 2), p[2] + v[2] * u]; K.key(ob, 'location', [0, 0.3, 0.65, 1].map(u => [f0 + life * u, at(u)]), 'LINEAR');
    K.key(ob, 'scale', [[f0, [0.02, 0.02, 0.02]], [f0 + life * 0.3, [r, r, r * 0.9]], [f0 + life * 0.6, [r * 0.95, r * 0.95, r * 0.85]], [f0 + life, [0.01, 0.01, 0.01]]]); hideOutside(ob, f0, f0 + life); };
  // rear wheel: spray and dust, first while it spins on the spot, then while it strains on the taut rope
  const wheel = f => [sx(f) - 0.72, 0, 0.56]; let id = 0;
  for (let f = THR; f < PLOP; f++) { const strain = f >= SNAP + 2, live = f < THR + 13 || strain; if (!live) continue;
    for (let j = 0; j < 3; j++) { const i = id++, w = wheel(f); fling('s08_sp' + i, f, [w[0], (rnd(i) - 0.5) * 0.12, w[2]], [-(3.2 + 4.5 * rnd(i + 300)), 2.2 * (rnd(i + 600) - 0.4), 2.2 + 3.4 * rnd(i + 900)], 0.03 + 0.05 * rnd(i + 1200) ** 2, 0.5); }
    if (f % 2 === 0) { const i = id++, w = wheel(f); puff('s08_pf' + i, f, [w[0] - 0.1, 0.1 * (rnd(i) - 0.5), 0.62], [-(0.7 + 1.1 * rnd(i + 50)), 0.7 * (rnd(i + 70) - 0.4), 0.25 + 0.45 * rnd(i + 90)], 0.16 + 0.16 * rnd(i + 110), 13); } }
  // SNAP: water shaken off the rope along its whole length
  { const idx = SNAP - F0; for (let i = 0; i < 26; i++) { const k = 3 + Math.floor(i * 34 / 26), p = rows[k][idx][1]; fling('s08_tw' + i, SNAP + (i % 2), p.slice(0, 3), [1.6 * (rnd(i + 40) - 0.5), 1.6 * (rnd(i + 41) - 0.5), 1 + 2.6 * rnd(i + 42)], 0.045 + 0.05 * rnd(i + 43), 0.02); } }
  // the mud will not let go: a skirt of pond clings to the moon, stretches, then tears into a crown
  const water = K.toon(['#FFE3E6', '#93A8F2'], { name: 's08_water', rim: 0.5, rimColor: '#FFFFFF', nightTint: 0.15, soft: 0.08 });
  const lathe = (n, seg, ringsN, fn, mat) => { const v = [], q = []; for (let r = 0; r <= ringsN; r++) for (let j = 0; j < seg; j++) v.push(fn(r / ringsN, TAU * j / seg)); for (let r = 0; r < ringsN; r++) for (let j = 0; j < seg; j++) { const b = (j + 1) % seg; q.push([r * seg + j, r * seg + b, (r + 1) * seg + b, (r + 1) * seg + j]); } return K.mesh(n, v, q, mat); };
  const skirt = lathe('s08_skirt', 72, 8, (t, a) => { const r = 2.35 + 1.5 * (1 - t) ** 2.4 + 0.05 * Math.sin(a * 9) * t; return [Math.cos(a) * r, Math.sin(a) * r, t * (1 + 0.12 * Math.sin(a * 7 + 1))]; }, water);
  K.key(skirt, 'location', bake(f => { const p = mpos(Math.min(f, PLOP - 1)); return [p[0] * 0.8, 9 + (p[1] - 9) * 0.8, 0.02]; }), 'LINEAR'); K.key(skirt, 'scale', [[SNAP, [0.98, 0.98, 0.01]], [SNAP + 2, [1, 1, 0.45]], [SNAP + 5, [1, 1, 0.15]], [SNAP + 11, [1.01, 1.01, 0.6]], [PLOP - 1, [0.98, 0.98, 1.25]], [PLOP + 1, [0.8, 0.8, 1.9]]]); hideOutside(skirt, SNAP, PLOP + 1);
  const C = [0.6, 8.4, 0.02];
  const crown = (n, tong, f0, r0, r1, h, life, seed) => { const ob = K.ink(lathe(n, tong * 10, 7, (t, a) => { const w = 0.5 + 0.5 * Math.cos(tong * a), big = 0.6 + 0.6 * rnd(Math.round(a / TAU * tong) % tong + seed), z = t * (0.32 + 0.68 * w ** 1.6 * big), r = 1 + 0.42 * z ** 1.7; return [Math.cos(a) * r, Math.sin(a) * r, z]; }, water), 0.02); ob.location = C;
    K.key(ob, 'scale', [[f0, [r0, r0, 0.2]], [f0 + 2, [lerp(r0, r1, 0.35), lerp(r0, r1, 0.35), h * 0.8]], [f0 + 5, [lerp(r0, r1, 0.62), lerp(r0, r1, 0.62), h]], [f0 + life * 0.7, [lerp(r0, r1, 0.88), lerp(r0, r1, 0.88), h * 0.5]], [f0 + life, [r1, r1, 0.02]]]); hideOutside(ob, f0, f0 + life); };
  crown('s08_crown1', 15, PLOP, 2.0, 4.4, 3.0, 16, 11); crown('s08_crown2', 11, PLOP + 2, 1.0, 2.9, 3.6, 15, 37);
  for (let i = 0; i < 64; i++) { const a = TAU * (i + rnd(i + 5)) / 64, h = 1.5 + 4 * rnd(i + 80), r = 1.4 + 0.9 * rnd(i + 120); fling('s08_pl' + i, PLOP + (i % 3), [C[0] + Math.cos(a) * r, C[1] + Math.sin(a) * r, 0.3], [Math.cos(a) * h, Math.sin(a) * h, 6 + 6.5 * rnd(i + 160)], 0.07 + 0.17 * rnd(i + 200) ** 2, 0.02); }
  for (let i = 0; i < 30; i++) { const f = PLOP + 3 + Math.floor(i * 0.9), p = mpos(f), a = TAU * rnd(i + 400), r = 1.7 * rnd(i + 420); fling('s08_dr' + i, f, [p[0] + Math.cos(a) * r, p[1] + Math.sin(a) * r, p[2] - 2.6], [0, 0, -0.5], 0.06 + 0.07 * rnd(i + 440), 0.02); } // dripping off its bottom
  const foam = K.glowMat('#FFF3F6', 1, 's08_foam');
  const ring = (i, f0, r0, r1, life, w) => { const v = [], q = [], n = 96; for (let j = 0; j < n; j++) { const a = TAU * j / n, k = 1 + 0.015 * Math.sin(a * 5 + i * 2), th = w * (0.65 + 0.35 * Math.sin(a * 3 + i)); v.push([Math.cos(a) * k, Math.sin(a) * k, 0], [Math.cos(a) * (k - th), Math.sin(a) * (k - th), 0]); } for (let j = 0; j < n; j++) { const b = (j + 1) % n; q.push([2 * j, 2 * b, 2 * b + 1, 2 * j + 1]); }
    const ob = K.mesh('s08_ring' + i, v, q, foam); ob.location = [C[0], C[1], 0.03 + 0.004 * i]; K.key(ob, 'scale', [0, 0.25, 0.5, 0.75, 1].map(u => { const r = lerp(r0, r1, 1 - (1 - u) ** 1.7); return [f0 + life * u, [r, r, 1]]; }), 'LINEAR'); hideOutside(ob, f0, f0 + life); };
  ring(0, SNAP, 2.6, 4.2, 14, 0.03); ring(1, SNAP + 8, 2.7, 4.6, 16, 0.025); ring(2, PLOP, 2.2, 7.5, 24, 0.05); ring(3, PLOP + 5, 1.6, 6.4, 24, 0.045); ring(4, PLOP + 11, 1.2, 5.2, 22, 0.04);

  // ---------------------------------------------------------------- camera: linear bake so the two inner cuts stay hard and the hits can jolt
  const camA = curve([[F0, [3.45, -3.3, 1.2, 2.95, 2, 1.62, 33]], [KNOT - 1, [3.42, -3.15, 1.2, 2.95, 2, 1.6, 34]], [KNOT + 2, [3.4, -2.95, 1.2, 2.95, 2, 1.58, 35]], [CB, [3.36, -2.85, 1.2, 2.9, 2, 1.62, 35]]]);
  const camB = curve([[CB, [6.5, -3.0, 0.82, 3.55, 1.2, 1.5, 32]], [THR, [6.45, -2.9, 0.8, 3.6, 1.2, 1.5, 32]], [THR + 11, [6.4, -2.7, 0.78, 3.62, 1.2, 1.48, 33]], [THR + 16, [6.5, -2.8, 0.78, 4.0, 1.1, 1.46, 32]], [CC, [6.75, -3.0, 0.8, 5.2, 0.8, 1.4, 30]]]);
  const camC = curve([[CC, [11.2, -9.2, 2.0, 3.55, 5, 3.0, 40]], [PLOP - 1, [11.0, -8.7, 1.9, 3.5, 5, 3.1, 42]], [PLOP + 2, [11.0, -8.8, 1.9, 3.3, 5, 3.8, 40]], [PLOP + 8, [11.1, -9.2, 1.8, 3.1, 5, 4.9, 36]], [F1, [11.2, -9.5, 1.7, 3.3, 5, 4.9, 35]]]);
  const jolt = f => [[KNOT, 0.012], [SNAP, 0.16], [PLOP, 0.26]].reduce((a, [h, s]) => f >= h && f < h + 9 ? a + s * Math.exp(-(f - h) / 2.6) * (Math.floor((f - h) / 2) % 2 ? -1 : 1) : a, 0);
  K.cameraMove(frames.map(f => { const c = f < CB ? camA(f) : f < CC ? camB(f) : camC(f), j = jolt(f), r = f >= THR && f < CC ? shake(f, 0.006) : 0; return [f, [c[0], c[1], c[2] + j * 0.25 + r], [c[3], c[4], c[5] + j + r], c[6]]; }), 'LINEAR');
}
