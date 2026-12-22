// s12: the climb. Low beside the hill road: a tiny scooter hauls a giant sleeping moon up out of the valley,
// the rope snaps tight, the front wheel comes up, everything stalls for a beat, then she drags it on.
const lerp = (a, b, t) => a + (b - a) * t, cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const ss = (a, b, x) => { const t = cl((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const hash = n => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };
const mix3 = (a, b, t) => a.map((v, i) => lerp(v, b[i], t));

export async function build(K) {
  const [F0, F1] = K.story.SHOTS.s12, A = F0 - 6, B = F1 + 6, TIGHT = K.story.fr(K.story.CUES.rope_tight);
  K.setGlobals({ dusk: 0.7, glow: 0.3 }); K.key(K.scene(), '["dusk"]', [[A, 0.72], [B, 0.8]]);
  const hill = await K.asset('hill_set', { skyOpts: { key: 0.82, back: 0.85 } });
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
    ML.push([f, s.m]); MR.push([f, [s.r[0], s.r[1], s.r[2] + 0.42 * ss(A + 20, B, f)]]); } // cheat: the sleeping face keeps turning with the camera
  K.key(rig, 'location', T, 'LINEAR'); K.key(rig, 'rotation_euler', R, 'LINEAR'); K.key(wheel, 'rotation_euler', W, 'LINEAR');
  K.key(moon.root, 'location', ML, 'LINEAR'); K.key(moon.root, 'rotation_euler', MR, 'LINEAR');
  let roll = 0; for (let f = A; f <= B; f++) { const t = f - TIGHT; roll += Math.max(g(f).v || 0, 0) / 24 + (t > 0 && t < 26 ? 0.22 : 0); scooter.roll?.(f, roll); }
  for (let f = A; f <= B; f++) if (moon.squash) { const t = f - TIGHT; moon.squash(f, g(f).q * (0.955 + (t < 0 ? 0 : 0.1 * Math.exp(-t / 7) * Math.cos(t * 0.75))), g(f).r[1]); } // 0.955 undoes the wide lens
  scooter.light?.(A, 1); scooter.putter?.(A, B, 1);
  for (const [f, v] of [[A, 0.7], [TIGHT - 12, 0.95], [TIGHT, 0.8], [TIGHT + 7, 0.15], [TIGHT + 15, 0.9], [TIGHT + 24, 0.55], [TIGHT + 31, 1], [B, 1]]) girl.pose?.(f, 'lean', v);
  for (const [f, y, p] of [[A, 0, 0.1], [TIGHT + 16, 0, 0.1], [TIGHT + 21, -1.25, 0.35], [TIGHT + 28, -1.25, 0.35], [TIGHT + 33, 0, 0], [B, 0, 0]]) girl.look?.(f, y, p);
  if (girl.face) for (const [f, v] of [[A, { mouth: 'flat', brow: -0.6 }], [TIGHT + 1, { mouth: 'o', brow: 1 }], [TIGHT + 17, { mouth: 'flat', brow: -1 }]]) girl.face(f, v);
  if (moon.face) for (let f = A; f <= B + 12; f += 12) { const i = (f - A) / 12, near = Math.abs(f - TIGHT - 4) < 8; moon.face(f, { lidL: 1, lidR: 1, mouth: near ? 0.05 : i % 2 ? 0.35 : 0.08, smile: near ? -0.5 : 0.15, puff: i % 2 ? 0 : 0.8, brow: near ? -0.8 : 0, blush: 0.8 }); }

  const r = await K.asset('rope', { data: 'rope_climb', from: scooter.sockets?.hitch, to: moon.sockets?.tie, moon: moon.root });
  if (r.standin) await rope(K, { rig, wheel, scooter, moon, g, A, B });
  if (r.wiggle) for (let i = 0; i < 6; i++) r.wiggle(TIGHT + i * 4, i ? (i % 2 ? 1 : -1) * 0.8 ** i : 0);
  hat(K, moon, A, B, TIGHT);
  const cat = await K.asset('cat', { pose: 'ride' }), CS = 1.9;
  if (!cat.standin) { cat.root.parent = moon.sockets?.top?.parent || moon.root; cat.root.location = [1.2, -0.5, 2.6]; cat.root.scale = [CS, CS, CS]; cat.root.rotation_euler = [0.1, 0.36, -0.9];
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
    const s = sm(f, 's'), m = sm(f, 'm'), e = ss(0, 1, (f - A) / (B - A)), c = mix3(s, m, 0.53), az = lerp(-100, -48, e) * Math.PI / 180, d = lerp(9.3, 9.9, e);
    const k = f > TIGHT ? 0.11 * Math.exp(-(f - TIGHT) / 5) * Math.sin((f - TIGHT) * 1.3) : 0; // the jerk of the rope
    rows.push([f, [s[0] + d * Math.cos(az), s[1] + d * Math.sin(az), s[2] + lerp(2.7, 4.6, e) + k], [c[0], c[1], c[2] - lerp(0.35, 0.95, e) + k], lerp(24, 25.5, e)]);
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

// The striped nightcap from the washing line (s11): the rope jerks the moon out from under it, and it parachutes away.
function hat(K, moon, A, B, T0) {
  const par = moon.sockets?.top?.parent || moon.root, V3 = v => K.Vector(v), n = V3([-0.36, -0.16, 0.92]).normalized(), c0 = n.mul(2.7).toArray(), p = K.empty('s12_cap', par), NS = 40, NA = 36; p.scale = [0.8, 0.8, 0.8];
  const path = (s, w) => { const u = 1.75 * Math.sin(Math.min(1, s * 1.6) * Math.PI / 2), d = ss(0.3, 1, s); return [n.x * u - 1.75 * d, n.y * u - (0.5 + 0.7 * w) * d, n.z * u - (2.0 - 0.9 * w) * ss(0.45, 1, s)]; };
  const body = w => { const v = []; let X = V3([0, 1, 0]); for (let i = 0; i <= NS; i++) { const s = i / NS, c = path(s, w), t = V3(path(s + 0.01, w)).sub(V3(path(s - 0.01, w))).normalized(); if (!i) t.x = n.x, t.y = n.y, t.z = n.z; X = X.sub(t.mul(X.dot(t))).normalized(); const Y = t.cross(X), r = 1.68 * (1 - s) ** 0.75 + 0.14 + 0.1 * Math.sin(Math.PI * Math.min(1, s * 2));
    for (let j = 0; j < NA; j++) { const a = 2 * Math.PI * j / NA, k = r * (1 + 0.05 * ss(0.05, 0.4, s) * Math.sin(6 * a + 5 * s)); v.push([0, 1, 2].map(e => c[e] + k * (Math.cos(a) * X.toArray()[e] + Math.sin(a) * Y.toArray()[e]))); } } return v; };
  const f = []; for (let i = 0; i < NS; i++) for (let j = 0; j < NA; j++) f.push([i * NA + j, i * NA + (j + 1) % NA, (i + 1) * NA + (j + 1) % NA, (i + 1) * NA + j]);
  const v0 = body(0), v1 = body(1), ob = K.mesh('s12_cap_body', v0, f, K.toon(['#FFFFFF', '#C3BDF0'], { name: 's12_cap_white', nightTint: 0.35 }), p), me = ob.data; me.materials.append(K.toon(['#4FA8F0', '#3F63C8'], { name: 's12_cap_blue', nightTint: 0.35 }));
  me.polygons.foreach_set('material_index', f.map((_, q) => Math.floor(Math.floor(q / NA) / 5) % 2 ? 0 : 1)); me.update(); K.ink(ob, 0.04);
  ob.shape_key_add({ name: 'Basis' }); const kb = ob.shape_key_add({ name: 'sway' }); kb.slider_min = -2; kb.slider_max = 2; kb.data.foreach_set('co', v1.flat());
  const F = []; for (let k = A; k <= B; k += 2) { const t = k - T0; F.push([k, 0.25 + 0.3 * Math.sin(k * 0.33) + (t > 0 ? 1.1 * ss(0, 6, t) : 0)]); } K.key(me.shape_keys, 'key_blocks["sway"].value', F);
  const X = V3([0, 1, 0]).sub(n.mul(n.y)).normalized(), Y = n.cross(X), ring = Array.from({ length: 48 }, (_, i) => { const a = 2 * Math.PI * i / 48, w = 1.72 + 0.04 * Math.sin(5 * a); return X.mul(w * Math.cos(a)).add(Y.mul(w * Math.sin(a))).toArray(); });
  const rim = K.D.materials.get('s12_cap_white'); // brim: a fat roll of beads merged into one lumpy ring
  { const v = [], q = [], m = 12; ring.forEach((c, i) => { const a = 2 * Math.PI * i / 48, o = X.mul(Math.cos(a)).add(Y.mul(Math.sin(a))), r = 0.27 * (1 + 0.12 * Math.sin(9 * a)); for (let j = 0; j < m; j++) { const b = 2 * Math.PI * j / m; v.push(V3(c).add(o.mul(r * Math.cos(b))).add(n.mul(r * Math.sin(b))).toArray()); q.push([i * m + j, ((i + 1) % 48) * m + j, ((i + 1) % 48) * m + (j + 1) % m, i * m + (j + 1) % m]); } }); K.ink(K.mesh('s12_cap_brim', v, q, rim, p), 0.04); }
  const e0 = path(1, 0), e1 = path(1, 1), pom = K.ink(K.sphere('s12_cap_pom', 0.42, K.toon(['#FFD24A', '#F08A4A'], { name: 's12_cap_pom', nightTint: 0.3 }), p, 24, 14), 0.04); K.key(pom, 'location', F.map(([k, w]) => [k, mix3(e0, e1, w)]));
  K.key(p, 'location', [[0, 0, 0], [2, 0.05, 0.12], [8, -0.7, 1.35], [15, -2.1, 1.5], [24, -4.3, 0.1], [40, -9.5, -4]].map(([k, x, z]) => [T0 + k, [c0[0] + x, c0[1] - 0.03 * k, c0[2] + z]]));
  K.key(p, 'rotation_euler', [[0, 0], [8, 0.35], [16, -0.25], [24, 0.3], [32, -0.3], [40, 0.2]].map(([k, r]) => [T0 + k, [0.3 * r, r, 0]]));
}

// Drops of effort off her helmet while the rope is winning.
function sweat(K, { wheel, TIGHT }) {
  const mat = K.toon(['#D6F7FF', '#7CC2F5'], { name: 's12_sweat', glow: 0.15 });
  [-16, -8, 13, 17, 22, 30, 36].forEach((d, n) => { for (let i = 0; i < 3; i++) { const o = K.sphere(`s12_drop_${n}_${i}`, 1, mat, wheel, 12, 8, [0.8, 0.8, 1.35]), a = i * 2.1 + n * 0.7, f = TIGHT + d + i; K.ink(o, 0.16);
    const p = [0.55 + 0.1 * Math.cos(a), 0.12 * Math.sin(a), 1.62], q = [p[0] - 0.35 + 0.42 * Math.cos(a), 0.55 * Math.sin(a), 2.0 + 0.12 * i];
    K.key(o, 'location', [[f, p], [f + 5, q], [f + 11, [q[0] - 0.25, q[1] * 1.2, q[2] - 0.45]]]); K.key(o, 'scale', [[f - 1, 0], [f, 0.02], [f + 3, 0.062], [f + 8, 0.05], [f + 11, 0]].map(([k, z]) => [k, [z, z, z]])); } });
}

// Exhaust: little lumpy clouds, more and fatter while she strains; each pops out, drifts back and shrinks away.
function puffs(K, { g, A, B, TIGHT, strain }) {
  const mat = K.toon(['#FFF6EE', '#D3B4E6'], { name: 's12_puff', soft: 0.16, rim: 0.1, nightTint: 0.35 }); let f = A - 10, i = 0;
  while (f < B) { const q = g(Math.max(f, A)), st = strain(f), big = 0.15 + 0.13 * st + 0.09 * hash(i), life = 17 + 7 * st + 5 * hash(i + 9), o = K.empty(`s12_puff_${i}`);
    for (let k = 0; k < 5; k++) { const a = k * 1.26 + 6 * hash(i), r = k ? 0.5 + 0.22 * hash(i * 5 + k) : 0.8, b = K.sphere(`s12_puff_${i}_${k}`, r, mat, o, 16, 10); if (k) b.location = [0.72 * Math.cos(a), 0.3 * Math.sin(a * 2), 0.62 * Math.sin(a)]; K.ink(b, 0.07, '#7A5AA0'); }
    const c = Math.cos(q.h), s = Math.sin(q.h), p = [q.s[0] - 0.95 * c, q.s[1] - 0.95 * s, q.s[2] + 0.12], w = 0.8 + 1.3 * hash(i + 7), v = [-w * c, -w * s - 0.7 * hash(i + 3), 0.35 + 1.0 * hash(i + 5)];
    K.key(o, 'location', [[f, p], [f + life * 0.35, p.map((x, j) => x + v[j] * 0.7)], [f + life, p.map((x, j) => x + v[j] * (j === 2 ? 1.25 : 1))]]);
    K.key(o, 'rotation_euler', [[f, [0, 0, 0]], [f + life, [0, 1.4 * (hash(i + 2) - 0.5), 0]]]);
    K.key(o, 'scale', [[f - 1, 0], [f, 0.04], [f + 4, big * 1.1], [f + life * 0.55, big * 0.85], [f + life, 0]].map(([a, z]) => [a, [z, z, z]]));
    f += Math.round(lerp(9, 4, st)); i++; }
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
