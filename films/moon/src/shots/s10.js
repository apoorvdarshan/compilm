// s10 (673-744): side on. The moon ploughs through a washing line; the line's pole whips the cat into the air
// and it lands, unimpressed, on top of the moon. Also exports the tow rig that s11 shares.
export const FIRST = 673, LAST = 744, GRAB = 695, FLING = 699, LAND = 721;
export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const mix = (a, b, t) => a + (b - a) * t;
export const ss = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
export const rnd = i => { const s = Math.sin(i * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
export const span = (a, b, st = 1) => { const r = []; for (let f = a; f <= b; f += st) r.push(f); return r; };
// smooth curve through [frame, value] rows
export const curve = rows => f => { if (f <= rows[0][0]) return rows[0][1]; for (let i = 1; i < rows.length; i++) if (f <= rows[i][0]) { const [a, p] = rows[i - 1], [b, q] = rows[i], g = j => { const l = rows[Math.max(0, j - 1)], r = rows[Math.min(rows.length - 1, j + 1)]; return (r[1] - l[1]) / (r[0] - l[0] || 1); }, h = b - a, t = (f - a) / h, t2 = t * t, t3 = t2 * t;
  return (2 * t3 - 3 * t2 + 1) * p + (t3 - 2 * t2 + t) * h * g(i - 1) + (3 * t2 - 2 * t3) * q + (t3 - t2) * h * g(i); } return rows[rows.length - 1][1]; };

// Tow motion per frame: Blood's data when it exists, else simple maths with the same shape.
export function towMotion(K) {
  const d = K.blood('tow');
  if (d) { const n = Math.floor(d.f32.length / d.stride), st = d.step || 1;
    return f => { const i = clamp(Math.floor((f - d.first) / st), 0, n - 1), o = i * d.stride, a = d.f32, over = f - (d.first + (n - 1) * st), v = [0, 0, 0, 0, 0, 0, 0];
      if (over > 0) for (const c of [0, 1, 4, 5]) v[c] = (a[o + c] - a[o - d.stride + c]) * over; // roll on past the end
      return { s: [a[o] + v[0], a[o + 1] + v[1], a[o + 2]], h: a[o + 3], m: [a[o + 4] + v[4], a[o + 5] + v[5], a[o + 6]], r: [a[o + 7], a[o + 8], a[o + 9]], sq: a[o + 10], lean: a[o + 11], pitch: d.pitch?.[i] ?? 0 }; }; }
  return f => { const y = 50 - 48 * (f - 577) / 215, w = f / 24 * Math.PI * 2;
    return { s: [0.25 * Math.sin(w * 0.5), y, 0], h: -Math.PI / 2, m: [0.3 * Math.sin(w * 0.4), y + 6.4, 7.2 + 0.35 * Math.sin(w * 0.9)], r: [0.1 * Math.sin(w * 0.6), 0.12 * Math.sin(w * 0.45), 0], sq: 1 - 0.03 * Math.sin(w * 0.9), lean: 0.08 * Math.sin(w * 0.5), pitch: 0 }; };
}
export const kids = o => [o, ...Array.from(o.children).flatMap(kids)];
export function showBetween(K, root, on, off) { for (const o of kids(root)) if (o.type !== 'EMPTY') for (const p of ['hide_render', 'hide_viewport']) K.key(o, p, [[on - 400, 1], [on, 0], [off, 1]], 'CONSTANT'); }
// A point fixed to the moon's crown, turned by its nod and roll but not by its yaw (same rule as the laundry's nightcap).
export const onMoon = (m, r, [x, y, z]) => { const [a, b] = r, y1 = y * Math.cos(a) - z * Math.sin(a), z1 = y * Math.sin(a) + z * Math.cos(a); return [m[0] + x * Math.cos(b) + z1 * Math.sin(b), m[1] + y1, m[2] - x * Math.sin(b) + z1 * Math.cos(b)]; };

// Scooter + girl + moon + rope, keyed on every frame a..b. o: turn(f) yaw and nod(f) tilt added to the moon, moonOff(f), squash(f), wheelie scale
export async function towRig(K, a, b, o = {}) {
  const T = towMotion(K), F = span(a, b), turn = o.turn || (() => 0), nod = o.nod || (() => 0), off = o.moonOff || (() => [0, 0, 0]);
  const sc = await K.asset('scooter'), girl = await K.asset('girl'), moon = await K.asset('moon', { bubble: 'manual', breathe: false });
  girl.root.parent = sc.root; girl.root.location = [0, 0, 0];
  const mp = f => T(f).m.map((v, i) => v + off(f)[i]), mr = f => { const r = T(f).r; return [r[0] + nod(f), r[1], r[2] + turn(f)]; };
  // wheelie turns the whole rig about the rear wheel (0.57 m behind the origin)
  const rows = F.map(f => { const t = T(f), p = t.pitch * (o.wheelie ?? 1), bx = -0.57 * (1 - Math.cos(p)), j = 0.014 * Math.sin(f * 2.4) + 0.01 * Math.sin(f * 1.31);
    return [f, [t.s[0] + bx * Math.cos(t.h), t.s[1] + bx * Math.sin(t.h), t.s[2] + 0.57 * Math.sin(p) + Math.max(0, j)], [t.lean, -p - 0.012 * Math.sin(f * 1.9), t.h]]; });
  K.key(sc.root, 'location', rows.map(r => [r[0], r[1]]), 'LINEAR'); K.key(sc.root, 'rotation_euler', rows.map(r => [r[0], r[2]]), 'LINEAR');
  let dist = 0, prev = T(a).s; for (const f of F) { const s = T(f).s; dist += Math.hypot(s[0] - prev[0], s[1] - prev[1]); prev = s; if (sc.roll && (f - a) % 2 === 0) sc.roll(f, dist); }
  if (sc.light) sc.light(a, 1); if (sc.steer) for (const f of span(a, b, 3)) sc.steer(f, 0.14 * Math.sin(f * 0.42));
  K.key(moon.root, 'location', F.map(f => [f, mp(f)]), 'LINEAR'); K.key(moon.root, 'rotation_euler', F.map(f => [f, mr(f)]), 'LINEAR');
  if (moon.squash) for (const f of F) moon.squash(f, T(f).sq * (o.squash ? o.squash(f) : 1), T(f).r[1]);
  const rope = await K.asset('rope', { data: 'rope_tow', from: sc.sockets?.hitch, to: moon.sockets?.tie, moon: moon.root });
  if (rope.standin) { const c = K.cyl('rope_line', 0.05, 0.05, 1, K.toon('rope'), null, 8);
    const R = F.map(f => { const t = T(f), m = mp(f), h = [t.s[0], t.s[1] + 0.87, 0.4], d = K.Vector([m[0] - h[0], m[1] - 0.7 - h[1], m[2] - 2.9 - h[2]]), e = d.to_track_quat('Z', 'Y').to_euler(); return [f, h, [e.x, e.y, e.z], d.length]; });
    K.key(c, 'location', R.map(r => [r[0], r[1]]), 'LINEAR'); K.key(c, 'rotation_euler', R.map(r => [r[0], r[2]]), 'LINEAR'); K.key(c, 'scale', R.map(r => [r[0], [1, 1, r[3]]]), 'LINEAR'); }
  return { T, F, sc, girl, moon, rope, mp, mr };
}

// The near row of street poles and wires would cross the moon's face from the lot: sink it (this shot only).
function clearView(K) { for (const n of ['lane_poles', 'lane_wires_long']) { const o = K.D.objects.get(n); if (!o) continue; const v = o.data.vertices, co = new Float32Array(v.length * 3); v.foreach_get('co', co);
  for (let i = 0; i < co.length; i += 3) if (co[i] > 1) co[i + 2] = -30; v.foreach_set('co', co); o.data.update(); }
  // and the two hedge pieces at the lot's edge that would hide the scooter on the first frames
  for (const o of Array.from(K.D.objects)) if (/^tree_bush/.test(o.name) && [5.2, 8].some(x => Math.abs(o.location.x - x) < 0.05) && Math.abs(o.location.y - 30.15) < 0.2) for (const k of kids(o)) { k.hide_render = true; k.hide_viewport = true; } }
// Socks, shorts and nightcap turn with the moon's face when a shot yaws it.
export const wearIt = l => { if (l.head) for (const c of Array.from(l.head.constraints)) if (c.type === 'COPY_ROTATION') c.use_z = true; return l; };

export async function build(K) {
  const A = FIRST - 6, B = LAST + 6; K.setGlobals({ dusk: 0.65, glow: 0.5 });
  K.key(K.scene(), '["glow"]', [[A, 0.48], [GRAB, 0.48], [GRAB + 6, 0.62], [LAND, 0.42], [LAND + 4, 0.55], [LAND + 14, 0.4], [B, 0.4]]);
  const oof = f => f < LAND ? 1 : 1 - 0.13 * Math.exp(-(f - LAND) / 5) * Math.cos((f - LAND) * 0.7);
  const { T, moon, girl, mp, mr } = await towRig(K, A, B, { turn: f => 0.92 + 0.1 * Math.sin((f - A) * 0.09) + 0.3 * ss(726, 742, f), squash: oof });
  await K.asset('lane_set'); clearView(K);
  wearIt(await K.asset('laundry', { mode: 'dragged', first: FIRST, last: B, moon: moon.root })); // hangs until 695, then trails
  // the worn heart shorts wait until the loose washing has slid off the back, then the cat's landing slaps them on
  const shorts = K.D.objects.get('laundry_dragged_earC'); if (shorts) { for (const q of ['hide_render', 'hide_viewport']) K.key(shorts, q, [[A - 1, 1], [LAND, 0]], 'CONSTANT');
    K.key(shorts, 'scale', [[LAND, [1.22, 1.22, 1.22]], [LAND + 4, [0.99, 0.99, 0.99]], [LAND + 7, [1.05, 1.05, 1.05]], [LAND + 11, [1, 1, 1]]]); }

  // --- the two poles of the line. The near one is a bamboo with the cat dozing on its cap; it bends, then whips
  const cl = K.blood('cloth'), [far, near] = cl?.poles || [[-3.6, 22.45, 9.4], [4.92, 30.11, 8.9]], H = near[2] + 0.12;
  const bend = f => f < GRAB - 2 ? 0 : f < FLING ? ss(GRAB - 2, FLING, f) : Math.exp(-(f - FLING) / 7) * Math.cos((f - FLING) * 0.8);
  const bamboo = (name, x, y, z0, h, r) => { const n = 12, m = 28, v = [], f = []; for (let i = 0; i <= m; i++) { const s = i / m, w = mix(r, r * 0.7, s) * (i % 5 === 0 ? 1.16 : 1); for (let j = 0; j < n; j++) v.push([w * Math.cos(j / n * 2 * Math.PI), w * Math.sin(j / n * 2 * Math.PI), h * s]); }
    for (let i = 0; i < m; i++) for (let j = 0; j < n; j++) f.push([i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j]); f.push(Array.from({ length: n }, (_, j) => m * n + j));
    const ob = K.mesh(name, v, f, K.toon(['#C9D96A', '#4E9A72'], { name: 's10_bamboo' })); ob.location = [x, y, z0]; return ob; };
  const pole = bamboo('s10_pole', near[0], near[1], 0, H, 0.12); bamboo('s10_pole_far', far[0], far[1], 4.6, far[2] - 4.5, 0.09);
  pole.shape_key_add({ name: 'Basis' }); const kb = pole.shape_key_add({ name: 'bend' }), co = new Float32Array(pole.data.vertices.length * 3); pole.data.vertices.foreach_get('co', co);
  for (let i = 0; i < co.length; i += 3) { const s = co[i + 2] / H; co[i + 1] -= 2.1 * s * s; co[i + 2] -= 0.42 * s ** 3; } kb.data.foreach_set('co', co); kb.slider_min = -2; kb.slider_max = 2;
  K.key(pole.data.shape_keys, 'key_blocks["bend"].value', span(A, B).map(f => [f, bend(f)]), 'LINEAR'); K.ink(pole, 0.022);
  const tip = f => [near[0], near[1] - 2.1 * bend(f), H - 0.42 * bend(f)];
  const cap = K.cyl('s10_perch', 0.34, 0.4, 0.13, K.toon('tileRed'), null, 20); K.ink(cap, 0.022); K.key(cap, 'location', span(A, B).map(f => [f, tip(f)]), 'LINEAR'); K.key(cap, 'rotation_euler', span(A, B).map(f => [f, [0.42 * bend(f), 0, 0]]), 'LINEAR');

  // --- pegs and a stray sock burst off as it goes
  for (let i = 0; i < 18; i++) { const col = [['#FF7A6B', '#B8456B'], ['#FFD45A', '#E08A4A'], ['#6FD6E8', '#3B7EC0']][i % 3], p = K.box('s10_peg' + i, 0.09, 0.07, 0.3, K.toon(col), null, 0.02); K.ink(p, 0.014);
    const t0 = GRAB + Math.floor(rnd(i) * 4), u = 0.2 + 0.6 * rnd(i + 90), s = [mix(far[0], near[0], u) + 0.6, mix(far[1], near[1], u), 8.4 + rnd(i + 7)], v = [2 + 3 * rnd(i + 20), -9 + 7 * rnd(i + 40), 3 + 5 * rnd(i + 60)], G = span(t0, t0 + 26, 2);
    K.key(p, 'location', G.map(f => { const t = (f - t0) / 24; return [f, [s[0] + v[0] * t, s[1] + v[1] * t, s[2] + v[2] * t - 9 * t * t]]; }), 'LINEAR'); K.key(p, 'rotation_euler', G.map(f => [f, [(f - t0) * (0.25 + 0.3 * rnd(i)), (f - t0) * 0.2, i]]), 'LINEAR'); showBetween(K, p, t0, t0 + 24); }

  // --- the cat: naps on the pole, is flung up in one full cartwheel, lands sitting on the moon, does not care
  const cat = await K.asset('cat', { pose: 'sit' }), S = 2.4, mid = 0.3 * S, seat = f => onMoon(mp(f), T(f).r, [1.5, -0.3, 2.62 * T(f).sq * oof(f)]);
  const air = f => clamp((f - FLING) / (LAND - FLING)), CF = span(A, B);
  const at = f => { const t = air(f); if (t <= 0) return [tip(f)[0], tip(f)[1], tip(f)[2] + 0.12]; if (t >= 1) return seat(f); const p = tip(FLING), q = seat(LAND), e = 1 - (1 - t) ** 1.15; return [mix(p[0], q[0], e), mix(p[1], q[1], e), mix(p[2] + 0.12, q[2], t) + 4 * 2.1 * t * (1 - t)]; };
  K.key(cat.root, 'location', CF.map(f => { const p = at(f), a = 2 * Math.PI * ss(0.05, 0.92, air(f)); return [f, [p[0], p[1] + mid * Math.sin(a), p[2] + mid * (1 - Math.cos(a))]]; }), 'LINEAR');
  K.key(cat.root, 'rotation_euler', CF.map(f => { const t = air(f), r = T(f).r; return [f, [2 * Math.PI * ss(0.05, 0.92, t) + (t <= 0 ? 0.42 * bend(f) : t >= 1 ? 0.6 * r[0] - 2 * Math.PI * 0 : 0), t >= 1 ? 0.6 * r[1] : 0, -0.35]]; }), 'LINEAR');
  cat.root.scale = [S, S, S];
  if (cat.pose) { for (const [f, p] of [[A, 'sit'], [FLING - 1, 'sit'], [FLING + 4, 'leap'], [LAND - 5, 'leap'], [LAND, 'ride'], [LAND + 9, 'ride'], [LAND + 15, 'sit'], [B, 'sit']]) cat.pose(f, p); }
  if (cat.squash) for (const [f, v] of [[A, 1], [GRAB - 2, 1], [FLING - 1, 0.72], [FLING + 2, 1.3], [FLING + 8, 1], [LAND - 2, 1.12], [LAND + 1, 0.68], [LAND + 5, 1.14], [LAND + 9, 0.95], [LAND + 13, 1], [B, 1]]) cat.squash(f, v);
  if (cat.look) for (const [f, y, p] of [[A, 0, 0], [GRAB - 8, 0, 0], [GRAB - 3, 0.7, 0.1], [FLING, 0, 0.2], [LAND + 12, 0, 0], [B, 0, 0]]) cat.look(f, y, p);
  if (cat.tail) for (const f of span(A, B, 6)) cat.tail(f, Math.sin(f * 0.4)); if (cat.blink) cat.blink(LAND + 17, true);

  // --- acting: the moon smiles at its free blanket, then takes a cat on the head
  if (moon.face) for (const [f, v] of [[A, { mouth: 0.15 }], [684, { mouth: 0.4, puff: 0.6 }], [GRAB, { mouth: 0.05 }], [GRAB + 6, { mouth: 0.02, smile: 1, brow: 0.4, blush: 1 }], [LAND - 1, { smile: 0.9, mouth: 0.05, blush: 1 }], [LAND + 2, { mouth: 0.75, puff: 0.7, brow: -0.8, smile: -0.4 }], [LAND + 8, { mouth: 0.1, puff: 0.9, brow: -0.5, smile: -0.3 }], [LAND + 15, { mouth: 0.05, smile: 0.9, blush: 1 }], [B, { mouth: 0.3, smile: 0.6, puff: 0.4 }]])
    moon.face(f, { lidL: 1, lidR: 1, smile: 0.1, puff: 0, brow: 0, blush: 0.7, ...v });
  if (moon.bubble) for (const [f, v] of [[A, 0.4], [686, 0.95], [GRAB, 0.8], [GRAB + 1, 0], [LAND + 10, 0], [B, 0.7]]) moon.bubble(f, v);
  if (girl.pose) for (const [f, p, a] of [[A, 'lean', 0.7], [GRAB, 'lean', 0.9], [705, 'ride', 0], [711, 'ride', 0.2], [718, 'lean', 1], [B, 'lean', 0.9]]) girl.pose(f, p, a);
  if (girl.look) for (const [f, y, p] of [[A, 0, 0], [698, 0, 0], [704, 1.1, 0.35], [712, 1.1, 0.35], [717, 0, 0], [B, 0, -0.05]]) girl.look(f, y, p);

  // --- foreground whips past the lens
  for (let i = 0; i < 7; i++) await K.asset('trees', { kind: 'hydrangea', variant: 1 + i % 2, seed: i % 3 }, { location: [10.2 + 0.7 * rnd(i), 34.6 - i * 2.9 + rnd(i + 5), 0], scale: 0.9 + 0.25 * rnd(i + 9) });

  // --- camera: rides beside them, hangs back for the snag, thumps on the landing, then lets the moon slide by and widens for the whole tail
  const cy = curve([[A, 33.4], [FIRST, 31.9], [GRAB, 27.2], [710, 25.3], [LAND, 24.2], [728, 24.1], [736, 23.6], [LAST, 22.7], [B, 21.7]]), cz = curve([[A, 5], [GRAB, 5.1], [703, 6.1], [709, 7.1], [LAND, 7.5], [728, 7.1], [LAST, 6.3], [B, 6.2]]);
  const cx = curve([[A, 17.8], [705, 17.8], [LAND, 16.2], [728, 16.6], [736, 17.4], [LAST, 17.8], [B, 17.9]]), lens = curve([[A, 30.5], [705, 30.5], [LAND, 33], [728, 32.2], [736, 30.4], [LAST, 28.6], [B, 28.2]]), h = curve([[A, 3.6], [705, 3.9], [LAND, 5.8], [B, 6.4]]);
  K.cameraMove(span(A, B).map(f => { const th = f >= LAND ? 0.2 * Math.exp(-(f - LAND) / 4) * Math.cos((f - LAND) * 1.6) : f >= GRAB && f < 712 ? 0.1 * Math.exp(-(f - GRAB) / 4) * Math.cos((f - GRAB) * 1.7) : 0, y = cy(f);
    return [f, [cx(f), y - 0.4 + 0.5 * ss(705, B, f), h(f)], [0, y, cz(f) + th], lens(f)]; }), 'LINEAR');
}
