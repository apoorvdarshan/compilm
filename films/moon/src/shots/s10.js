// s10 (673-744): side on. The moon ploughs through a washing line; the line's post whips the cat into the air
// and it lands, unimpressed, on top of the moon. Also exports the tow rig that s11 shares.
export const FIRST = 673, LAST = 744, GRAB = 695, FLING = 703, LAND = 721;
export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const mix = (a, b, t) => a + (b - a) * t;
export const ss = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
export const rnd = i => { const s = Math.sin(i * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
export const span = (a, b, st = 1) => { const r = []; for (let f = a; f <= b; f += st) r.push(f); return r; };

// Tow motion per frame: Blood's data when it exists, else simple maths with the same shape.
export function towMotion(K) {
  const d = K.blood('tow');
  if (d) { const n = Math.floor(d.f32.length / d.stride), st = d.step || 1;
    return f => { const a = d.f32.subarray(clamp(Math.floor((f - d.first) / st), 0, n - 1) * d.stride);
      return { s: [a[0], a[1], a[2]], h: a[3], m: [a[4], a[5], a[6]], r: [a[7], a[8], a[9]], sq: a[10], lean: a[11], v: a[12], hit: a[13], real: true }; }; }
  return f => { const y = 50 - 48 * (f - 577) / 215, w = f / 24 * Math.PI * 2;
    return { s: [0.25 * Math.sin(w * 0.5), y, 0], h: -Math.PI / 2, m: [0.3 * Math.sin(w * 0.4), y + 5.6, 7.2 + 0.35 * Math.sin(w * 0.9)], r: [0.1 * Math.sin(w * 0.6), 0.12 * Math.sin(w * 0.45), 0], sq: 1 - 0.03 * Math.sin(w * 0.9), lean: 0.08 * Math.sin(w * 0.5), v: 5.36, hit: 0 }; };
}
export const kids = o => [o, ...Array.from(o.children).flatMap(kids)];
// Show a whole asset from frame `on` until frame `off` (hide_render does not inherit).
export function showBetween(K, root, on, off = 1e5) { for (const o of kids(root)) { if (o.type === 'EMPTY' && !o.instance_collection) continue;
  const rows = [[on - 400, 1], [on, 0]]; if (off < 1e5) rows.push([off, 1]); for (const p of ['hide_render', 'hide_viewport']) K.key(o, p, rows, 'CONSTANT'); } }

// Scooter + girl + moon + rope, keyed on every frame a..b.  o.turn: extra yaw so the camera sees the face; o.moonOff(f) -> [x,y,z]
export async function towRig(K, a, b, o = {}) {
  const T = towMotion(K), F = span(a, b);
  const sc = await K.asset('scooter'), girl = await K.asset('girl'), moon = await K.asset('moon', { bubble: true });
  girl.root.parent = sc.root; girl.root.location = [0, 0, 0];
  const off = o.moonOff || (() => [0, 0, 0]), mp = f => T(f).m.map((v, i) => v + off(f)[i]);
  const jig = f => 0.018 * Math.sin(f * 2.4) + 0.012 * Math.sin(f * 1.31);
  K.key(sc.root, 'location', F.map(f => { const t = T(f); return [f, [t.s[0], t.s[1], t.s[2] + Math.max(0, jig(f))]]; }), 'LINEAR');
  K.key(sc.root, 'rotation_euler', F.map(f => { const t = T(f); return [f, [t.lean, -0.02 - 0.03 * Math.sin(f * 0.9), t.h]]; }), 'LINEAR');
  let dist = 0, prev = T(a).s;
  for (const f of F) { const s = T(f).s; dist += Math.hypot(s[0] - prev[0], s[1] - prev[1]); prev = s; if (sc.roll && (f - a) % 2 === 0) sc.roll(f, dist); }
  if (sc.light) sc.light(a, 1);
  const turn = o.turn || (() => 0);
  K.key(moon.root, 'location', F.map(f => [f, mp(f)]), 'LINEAR');
  K.key(moon.root, 'rotation_euler', F.map(f => { const r = T(f).r; return [f, [r[0], r[1], r[2] + turn(f)]]; }), 'LINEAR');
  if (moon.squash) for (const f of F) moon.squash(f, T(f).sq * (o.squash ? o.squash(f) : 1));
  // rope: Blood's when the asset is there, else a straight taut line
  const rope = await K.asset('rope', { data: 'rope_tow', from: sc.sockets?.hitch, to: moon.sockets?.tie, first: a, last: b });
  if (rope.standin) { const c = K.cyl('rope_line', 0.045, 0.045, 1, K.toon('rope'), null, 8);
    const rows = F.map(f => { const t = T(f), m = mp(f), h = [t.s[0], t.s[1] + 0.85, 0.75], d = K.Vector([m[0] - h[0], m[1] - 2.6 - h[1], m[2] - 1.4 - h[2]]), e = d.to_track_quat('Z', 'Y').to_euler(); return [f, h, [e.x, e.y, e.z], d.length]; });
    K.key(c, 'location', rows.map(r => [r[0], r[1]]), 'LINEAR'); K.key(c, 'rotation_euler', rows.map(r => [r[0], r[2]]), 'LINEAR'); K.key(c, 'scale', rows.map(r => [r[0], [1, 1, r[3]]]), 'LINEAR'); }
  return { T, F, sc, girl, moon, rope, mp };
}

export async function build(K) {
  K.setGlobals({ dusk: 0.65, glow: 0.42 });
  const A = FIRST - 6, B = LAST + 6;
  await K.asset('lane_set');
  const oof = f => 1 - 0.11 * Math.exp(-Math.max(0, f - LAND) / 5) * (f >= LAND ? Math.cos((f - LAND) * 0.75) : 0);
  const R = await towRig(K, A, B, { turn: () => 0.8, squash: oof });
  const { T, moon, girl, mp } = R;

  // --- washing line, strung across the lane on the moon's path
  const hitY = mp(GRAB)[1] - 2.7, z = clamp(mp(GRAB)[2] + 0.4, 6.4, 8.6);
  const line = await K.asset('laundry', { mode: 'line', length: 7 }, { location: [0, hitY, z] });
  const post = K.empty('s10_post'); post.location = [3.1, hitY - 2.4, 0];
  K.ink(K.cyl('s10_pole', 0.1, 0.07, z + 0.35, K.toon('wood'), post, 14), 0.02);
  const bend = f => f < GRAB ? 0 : f < FLING ? 0.2 * ss(GRAB, FLING, f) : -0.17 * Math.exp(-(f - FLING) / 9) * Math.cos((f - FLING) * 0.7);
  K.key(post, 'rotation_euler', span(A, B).map(f => [f, [bend(f), 0, 0]]), 'LINEAR');
  const drag = await K.asset('laundry', { mode: 'dragged', first: A, last: B, moon: moon.root });
  showBetween(K, line.root, A, GRAB + 2); showBetween(K, drag.root, GRAB + 2);

  // --- pegs, socks: the burst that sells the grab
  for (let i = 0; i < 16; i++) { const sock = i % 4 === 0, col = [['#FF7A6B', '#B8456B'], ['#FFD45A', '#E08A4A'], ['#6FD6E8', '#3B7EC0'], ['#FFFFFF', '#B9B4E6']][i % 4];
    const p = K.box('s10_bit' + i, sock ? 0.2 : 0.06, 0.05, sock ? 0.42 : 0.2, K.toon(col), null, 0.02), t0 = GRAB + Math.floor(rnd(i) * 4);
    const v = [1.2 + 3 * rnd(i + 20), -5 + 6 * rnd(i + 40) - 2, 3.5 + 4.5 * rnd(i + 60)], s = [1.2 + rnd(i + 80), hitY + 1.6 * (rnd(i + 90) - 0.5), z - 0.2];
    const G = span(t0, t0 + 40, 2); K.key(p, 'location', G.map(f => { const t = (f - t0) / 24; return [f, [s[0] + v[0] * t, s[1] + v[1] * t, s[2] + v[2] * t - 4.9 * t * t]]; }), 'LINEAR');
    K.key(p, 'rotation_euler', G.map(f => [f, [(f - t0) * 0.35 * (rnd(i) + 0.4), (f - t0) * 0.22, i]]), 'LINEAR'); showBetween(K, p, t0, t0 + 40); }

  // --- the cat: naps on the post, is flung in a high arc with one flip, lands sitting on the moon
  const cat = await K.asset('cat'), CS = 1.7, perch = f => [3.1, hitY - 2.4 - Math.sin(bend(f)) * (z + 0.35), Math.cos(bend(f)) * (z + 0.35)];
  const crown = f => { const m = mp(f); return [m[0] + 0.55, m[1] - 0.1, m[2] + 2.9 * T(f).sq * oof(f)]; };
  const at = f => { if (f <= FLING) return perch(f); if (f >= LAND) return crown(f); const t = (f - FLING) / (LAND - FLING), p = perch(FLING), q = crown(LAND); return [mix(p[0], q[0], t), mix(p[1], q[1], t), mix(p[2], q[2], t) + 4 * 3.1 * t * (1 - t)]; };
  const CF = span(A, B), face = 0.35; // faces the lens, a little towards travel
  K.key(cat.root, 'location', CF.map(f => [f, at(f)]), 'LINEAR');
  K.key(cat.root, 'rotation_euler', CF.map(f => { const t = clamp((f - FLING) / (LAND - FLING)); return [f, [2 * Math.PI * ss(0, 1, t), 0, Math.PI / 2 - face]]; }), 'LINEAR');
  K.key(cat.root, 'scale', CF.map(f => { const s = f < FLING ? 1 - 0.12 * ss(GRAB, FLING, f) : f < LAND ? 1 + 0.22 * Math.exp(-(f - FLING) / 4) : 1 - 0.3 * Math.exp(-(f - LAND) / 3.5) * Math.cos((f - LAND) * 0.8); return [f, [CS / Math.sqrt(s), CS / Math.sqrt(s), CS * s]]; }), 'LINEAR');
  if (cat.pose) { cat.pose(A, 'sit'); cat.pose(FLING, 'sit'); cat.pose(FLING + 3, 'look_up'); cat.pose(LAND - 3, 'look_up'); cat.pose(LAND, 'ride'); cat.pose(B, 'ride'); }
  if (cat.tail) for (const f of span(A, B, 6)) cat.tail(f, Math.sin(f * 0.45));

  // --- acting
  if (moon.face) { const k = (f, v) => moon.face(f, { lidL: 1, lidR: 1, mouth: 0.12, smile: 0.1, puff: 0, brow: 0, blush: 0.6, ...v });
    k(A, {}); k(684, { mouth: 0.3, puff: 0.5 }); k(GRAB, { mouth: 0.05, puff: 0.1 }); k(GRAB + 5, { mouth: 0.02, smile: 0.9, brow: 0.3, blush: 1 }); k(LAND - 1, { smile: 0.8, mouth: 0.05, blush: 1 });
    k(LAND + 2, { mouth: 0.55, puff: 0.7, brow: -0.7, smile: -0.2 }); k(LAND + 9, { mouth: 0.05, smile: 0.7, blush: 1 }); k(B, { mouth: 0.25, smile: 0.5, puff: 0.4 }); }
  if (girl.pose) { girl.pose(A, 'lean', 0.8); girl.pose(GRAB, 'lean', 0.8); girl.pose(GRAB + 6, 'ride', 1); girl.pose(714, 'ride', 1); girl.pose(722, 'lean', 1); girl.pose(B, 'lean', 1); }
  if (girl.look) { girl.look(A, 0, 0); girl.look(GRAB + 3, 0, 0); girl.look(GRAB + 9, -1.1, 0.35); girl.look(712, -1.1, 0.35); girl.look(718, 0, 0); girl.look(B, 0, -0.05); }

  // --- foreground whips past the lens
  for (let i = 0; i < 9; i++) await K.asset('trees', { kind: ['hydrangea', 'bush', 'reeds'][i % 3], seed: i }, { location: [8.2 + 1.2 * rnd(i), 33 - i * 2.9 + rnd(i + 5), 0], scale: 0.9 + 0.3 * rnd(i + 9) });

  // --- camera: tracks, lags at the snag, tips up with the cat, thumps on landing
  const rows = span(A, B, 3).map(f => { const y = mix(T(f).s[1], mp(f)[1], 0.52), up = 1.1 * ss(FLING, 712, f) * (1 - ss(LAND, LAND + 12, f)), th = f >= LAND ? 0.22 * Math.exp(-(f - LAND) / 4) * Math.cos((f - LAND) * 1.6) : 0;
    const push = ss(LAND - 4, B, f); return [f, [17.5 - 2.2 * push, y - 0.6 + 0.5 * ss(A, B, f), 4.2 + 0.5 * push], [0, y, 4.7 + up + th + 0.9 * push], 31 + 1.5 * push]; });
  K.cameraMove(rows, 'LINEAR');
}
