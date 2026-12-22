// s12: the climb. Low beside the hill road: a tiny scooter hauls a giant sleeping moon up out of the valley,
// the rope snaps tight, the front wheel comes up, everything stalls for a beat, then she drags it on.
const lerp = (a, b, t) => a + (b - a) * t, cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const ss = (a, b, x) => { const t = cl((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const hash = n => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };
const mix3 = (a, b, t) => a.map((v, i) => lerp(v, b[i], t));

export async function build(K) {
  const [F0, F1] = K.story.SHOTS.s12, A = F0 - 6, B = F1 + 6, TIGHT = K.story.fr(K.story.CUES.rope_tight);
  K.setGlobals({ dusk: 0.7, glow: 0.35 });
  const hill = await K.asset('hill_set', { shot: 's12' });
  const road = hill.road || (u => { const x = lerp(-40, 0, u), y = lerp(-6, 0, u) + 2.2 * Math.sin(u * Math.PI * 1.5), z = -16 + 16 * (0.75 * u + 0.25 * u * u); return [x, y, z, 0.12]; });
  if (hill.standin) await standInHill(K, road);

  // ---- motion: Blood `climb`, or simple maths along the road until it exists
  const D = K.blood('climb'), row = f => { const i = cl(Math.floor((f - D.first) / (D.step || 1)), 0, D.f32.length / D.stride - 1) * D.stride; return D.f32.subarray(i, i + D.stride); };
  const uAt = f => 0.34 + 0.40 * ss(0, 1, (f - A) / 60) * 0.55 + 0.17 * ss(TIGHT + 12, B + 30, f);
  const at = f => {
    if (D) { const r = row(f); return { s: [r[0], r[1], r[2]], h: r[3], m: [r[4], r[5], r[6]], r: [r[7], r[8], r[9]], q: r[10], lean: r[11], v: r[12], c: r[13] }; }
    const u = uAt(f), p = road(u), b = road(Math.max(0, u - 0.17)), bob = Math.abs(Math.sin((f - A) * 0.16));
    return { s: p.slice(0, 3), h: p[3], m: [b[0], b[1], b[2] + 3.1 + 0.9 * bob], r: [0.1 * Math.sin(f * 0.1), 0.5 + 0.1 * Math.sin(f * 0.16), 0.3], q: 1 - 0.1 * (1 - bob), lean: 0, v: (uAt(f + 1) - uAt(f)) * 43 * 24, c: bob < 0.15 ? 1 : 0 };
  };
  // the sim cuts away at 889 and starts at 793: carry the end speeds on for the handles
  const S = [], ext = (f, e, k) => { const p = at(e), q = at(e - k), n = (f - e) / k, go = (x, y) => x.map((v, i) => v + (v - y[i]) * n); return { ...p, s: go(p.s, q.s), m: go(p.m, q.m), r: go(p.r, q.r) }; };
  for (let f = A; f <= B; f++) S.push(!D ? at(f) : f < F0 ? ext(f, F0, -3) : f > F1 ? ext(f, F1, 3) : at(f));
  const g = f => S[cl(Math.round(f), A, B) - A];

  // ---- rig: slope pitch on the outer empty, wheelie about the rear tyre on the inner one
  const rig = K.empty('s12_rig'), wheel = K.empty('s12_wheelie', rig); wheel.location = [-0.57, 0, 0];
  const scooter = await K.asset('scooter', {}), girl = await K.asset('girl', {}), moon = await K.asset('moon', { bubble: true });
  for (const a of [scooter, girl]) { a.root.parent = wheel; a.root.location = [0.57, 0, 0]; }
  const pitch = f => { const a = g(f - 5).s, b = g(f + 5).s; const d = Math.hypot(b[0] - a[0], b[1] - a[1]); return d > 0.05 ? Math.atan2(b[2] - a[2], d) : null; };
  let last = 0.38; const P = []; for (let f = A; f <= B; f++) { const p = pitch(f); if (p !== null && Math.abs(p) < 0.9) last = p; P.push(last); }
  const strain = f => ss(TIGHT - 18, TIGHT, f) * (1 - 0.6 * ss(TIGHT + 26, TIGHT + 40, f));
  const wheelie = f => { const t = f - TIGHT; if (t < 0) return 0.03 * strain(f) * Math.sin(f * 1.6); return 0.62 * Math.sin(Math.PI * cl(t / 17)) * (t < 17 ? 1 : 0) + (t > 17 ? 0.13 * Math.exp(-(t - 17) / 5) * Math.abs(Math.sin((t - 17) * 0.55)) : 0) + 0.03 * strain(f) * Math.sin(f * 1.6); };
  const R = [], T = [], W = [], MR = [], ML = [];
  for (let f = A; f <= B; f++) { const s = g(f);
    T.push([f, [s.s[0], s.s[1], s.s[2] + 0.012 * strain(f) * Math.sin(f * 2.3)]]); R.push([f, [0, -P[f - A], s.h]]); W.push([f, [0.05 * strain(f) * Math.sin(f * 0.9), -wheelie(f), 0]]);
    ML.push([f, s.m]); MR.push([f, s.r]); }
  K.key(rig, 'location', T, 'LINEAR'); K.key(rig, 'rotation_euler', R, 'LINEAR'); K.key(wheel, 'rotation_euler', W, 'LINEAR');
  K.key(moon.root, 'location', ML, 'LINEAR'); K.key(moon.root, 'rotation_euler', MR, 'LINEAR');
  let roll = 0; for (let f = A; f <= B; f++) { const t = f - TIGHT; roll += Math.max(g(f).v || 0, 0) / 24 + (t > 0 && t < 26 ? 0.22 : 0); scooter.roll?.(f, roll); }
  for (let f = A; f <= B; f++) if (moon.squash) moon.squash(f, g(f).q);
  scooter.light?.(A, 1); scooter.putter?.(A, B, 1);
  for (const [f, v] of [[A, 0.7], [TIGHT - 12, 0.95], [TIGHT, 0.8], [TIGHT + 7, 0.15], [TIGHT + 15, 0.9], [TIGHT + 24, 0.55], [TIGHT + 31, 1], [B, 1]]) girl.pose?.(f, 'lean', v);
  for (const [f, y, p] of [[A, 0, 0.1], [TIGHT + 16, 0, 0.1], [TIGHT + 21, -1.25, 0.35], [TIGHT + 28, -1.25, 0.35], [TIGHT + 33, 0, 0], [B, 0, 0]]) girl.look?.(f, y, p);
  if (girl.face) for (const [f, v] of [[A, { mouth: 'flat', brow: -0.6 }], [TIGHT + 1, { mouth: 'o', brow: 1 }], [TIGHT + 17, { mouth: 'flat', brow: -1 }]]) girl.face(f, v);
  if (moon.face) for (let f = A; f <= B + 12; f += 12) { const i = (f - A) / 12, near = Math.abs(f - TIGHT - 4) < 8; moon.face(f, { lidL: 1, lidR: 1, mouth: near ? 0.05 : i % 2 ? 0.35 : 0.08, smile: near ? -0.5 : 0.15, puff: i % 2 ? 0 : 0.8, brow: near ? -0.8 : 0, blush: 0.8 }); }

  const r = await K.asset('rope', { data: 'rope_climb', from: scooter.sockets?.hitch, to: moon.sockets?.tie, moon: moon.root });
  if (r.standin) await rope(K, { rig, wheel, scooter, moon, g, A, B });
  if (r.wiggle) for (let i = 0; i < 6; i++) r.wiggle(TIGHT + i * 4, i ? (i % 2 ? 1 : -1) * 0.8 ** i : 0);
  await hat(K, moon, TIGHT);
  const cat = await K.asset('cat', { pose: 'ride' }), CS = 1.9;
  if (!cat.standin) { cat.root.parent = moon.sockets?.top?.parent || moon.root; cat.root.location = [0.95, -0.55, 2.68]; cat.root.scale = [CS, CS, CS]; cat.root.rotation_euler = [0.12, 0.28, -0.9];
    for (let f = A, i = 0; f <= B + 9; f += 9, i++) cat.tail?.(f, i % 2 ? 0.8 : -0.7); cat.squash?.(TIGHT, 1); cat.squash?.(TIGHT + 3, 0.72); cat.squash?.(TIGHT + 8, 1.12); cat.squash?.(TIGHT + 13, 1); }
  else cat.root.hide_render = true;
  sweat(K, { wheel, TIGHT });
  puffs(K, { g, A, B, P, TIGHT, wheelie, strain });
  cam(K, { g, A, B, TIGHT });
}

// Camera: beside and a little below at first, then it swings ahead of her and lifts, so the whole valley opens up behind them.
function cam(K, { g, A, B, TIGHT }) {
  const sm = (f, k) => { let w = 0, o = [0, 0, 0]; for (let d = -18; d <= 18; d += 3) { const e = Math.exp(-d * d / 130), v = g(f + d)[k]; w += e; o = o.map((x, i) => x + v[i] * e); } return o.map(x => x / w); };
  const rows = []; for (let f = A; f <= B; f += 2) {
    const s = sm(f, 's'), m = sm(f, 'm'), e = ss(0, 1, (f - A) / (B - A)), c = mix3(s, m, 0.5), az = lerp(-100, -48, e) * Math.PI / 180, d = lerp(8.4, 9.6, e);
    const k = f > TIGHT ? 0.11 * Math.exp(-(f - TIGHT) / 5) * Math.sin((f - TIGHT) * 1.3) : 0; // the jerk of the rope
    rows.push([f, [s[0] + d * Math.cos(az), s[1] + d * Math.sin(az), s[2] + lerp(2.4, 4.6, e) + k], [c[0], c[1], c[2] - lerp(0.6, 1.2, e) + k], lerp(24, 26, e)]);
  }
  K.cameraMove(rows, 'BEZIER');
}

// Stand-in rope: a straight line from the real hitch to the real knot.
async function rope(K, { rig, wheel, scooter, moon, g, A, B }) {
  const r = K.cyl('s12_rope', 0.045, 0.045, 1, K.toon('rope'), null, 10), sc = K.scene();
  const h = scooter.sockets?.hitch, k = moon.sockets?.tie, L = [], Q = [], Z = [];
  for (let f = A; f <= B; f++) { sc.frame_set(f); K.bpy.context.view_layer.update();
    const m = K.Vector(g(f).m), a = h ? h.matrix_world.translation : wheel.matrix_world.matmul(K.Vector([-0.2, 0, 0.55]));
    const b = k ? k.matrix_world.translation : m.add(a.sub(m).normalized().mul(2.9)); const d = b.sub(a), e = d.to_track_quat('Z', 'Y').to_euler();
    L.push([f, a.toArray()]); Q.push([f, [e.x, e.y, e.z]]); Z.push([f, [1, 1, d.length]]); }
  K.key(r, 'location', L, 'LINEAR'); K.key(r, 'rotation_euler', Q, 'LINEAR'); K.key(r, 'scale', Z, 'LINEAR');
}

// The nightcap from the washing line: it stays behind when the rope jerks the moon.
async function hat(K, moon, T0) {
  const l = await K.asset('laundry', { mode: 'dragged', data: false, worn: false, moon: moon.root }); if (l.standin || !l.cap) return;
  const off = o => { for (const c of Array.from(o.children)) { c.hide_render = true; c.hide_viewport = true; off(c); } }; if (l.trail) off(l.trail);
  const c0 = [-1.37, 1.34, 2.68], p = K.empty('s12_cap_pivot', l.cap.parent); l.cap.parent = p; l.cap.location = c0.map(v => -v);
  K.key(p, 'location', [[0, 0, 0], [2, 0.1, 0.25], [8, -0.7, 1.7], [16, -2.6, 2.4], [26, -6.2, 1.2], [38, -11, -3.5]].map(([f, x, z], i) => [T0 + f, [c0[0] + x, c0[1] + 0.06 * f, c0[2] + z]]));
  K.key(p, 'rotation_euler', [[0, 0], [8, -0.5], [20, -2.2], [38, -5]].map(([f, r]) => [T0 + f, [0.15 * r, r, 0]]));
}

// Drops of effort off her helmet while the rope is winning.
function sweat(K, { wheel, TIGHT }) {
  const mat = K.toon(['#D6F7FF', '#7CC2F5'], { name: 's12_sweat', glow: 0.15 });
  [-16, -8, 13, 17, 22, 30, 36].forEach((d, n) => { for (let i = 0; i < 3; i++) { const o = K.sphere(`s12_drop_${n}_${i}`, 1, mat, wheel, 12, 8, [0.8, 0.8, 1.35]), a = i * 2.1 + n * 0.7, f = TIGHT + d + i; K.ink(o, 0.16);
    const p = [0.55 + 0.1 * Math.cos(a), 0.12 * Math.sin(a), 1.62], q = [p[0] - 0.35 + 0.42 * Math.cos(a), 0.55 * Math.sin(a), 2.0 + 0.12 * i];
    K.key(o, 'location', [[f, p], [f + 5, q], [f + 11, [q[0] - 0.25, q[1] * 1.2, q[2] - 0.45]]]); K.key(o, 'scale', [[f - 1, 0], [f, 0.02], [f + 3, 0.062], [f + 8, 0.05], [f + 11, 0]].map(([k, z]) => [k, [z, z, z]])); } });
}

// Exhaust puffs: they come faster and fatter while she strains.
function puffs(K, { g, A, B, P, TIGHT, strain }) {
  const mat = K.toon('cloth', { name: 's12_puff', rim: 0.2 }); let f = A - 10, i = 0;
  while (f < B) { const q = g(Math.max(f, A)), st = strain(f), big = 0.16 + 0.2 * st + 0.06 * hash(i), life = 20 + 8 * st;
    const o = K.sphere(`s12_puff_${i}`, 1, mat, null, 16, 10); K.ink(o, 0.05);
    const c = Math.cos(q.h), s = Math.sin(q.h), p = [q.s[0] - 1.0 * c, q.s[1] - 1.0 * s, q.s[2] - 0.05];
    const v = [-(0.9 + hash(i + 7)) * c, -0.4 - 0.5 * hash(i + 3), 0.7 + 0.5 * hash(i + 5)];
    K.key(o, 'location', [[f, p], [f + life * 0.4, p.map((x, j) => x + v[j] * 0.65)], [f + life, p.map((x, j) => x + v[j])]]);
    K.key(o, 'scale', [[f - 1, 0], [f, 0.05], [f + 5, big], [f + life * 0.6, big * 0.8], [f + life, 0]].map(([a, z]) => [a, [z, z, z]]));
    f += Math.round(lerp(8, 3, st)); i++; }
}

// Block-out terrain, only when hill_set is missing.
async function standInHill(K, road) {
  await K.asset('sky', { set: 'hill' }); const v = [], f = [], n = 60;
  for (let i = 0; i <= n; i++) { const p = road(i / n); v.push([p[0], p[1] - 1.7, p[2]], [p[0], p[1] + 1.7, p[2]]); if (i) f.push([2 * i - 2, 2 * i, 2 * i + 1, 2 * i - 1]); }
  K.mesh('s12_road', v, f, K.toon('road'), null, false);
  const gv = v.map((p, i) => i % 2 ? [p[0], p[1] + 14, p[2] - 14] : [p[0], p[1] - 14, p[2] - 5]), w = [], q = [];
  for (let i = 0; i <= n; i++) w.push(gv[2 * i], v[2 * i], v[2 * i + 1], gv[2 * i + 1]);
  for (let i = 1; i <= n; i++) for (const j of [0, 2]) q.push([4 * i - 4 + j, 4 * i + j, 4 * i + 1 + j, 4 * i - 3 + j]);
  K.mesh('s12_bank', w.map(p => [p[0], p[1], p[2] - 0.03]), q, K.toon('grass'), null, false);
  K.mesh('s12_valley', [[-400, 5, -25], [400, 5, -25], [400, 500, -25], [-400, 500, -25]], [[0, 1, 2, 3]], K.toon('rice'), null, false);
  K.sun({ dir: [-0.4, 0.7, -0.6] });
}
