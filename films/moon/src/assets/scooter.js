// Scooter: small, round, teal and cream, with one sleepy round headlight for an eye. Faces +X, origin on the ground mid-wheelbase.
// Fit numbers (metres, scooter space): seat top (-0.26, 0, 0.65), grips (0.17, +-0.26, 0.91), feet on the floor (0.07, +-0.10, 0.25),
// hitch ring (-0.87, 0, 0.33), headlight (0.47, 0, 0.90), crate on the rack x -0.85..-0.53, top z 0.86. Wheels r 0.225 at x +-0.57.
// build(K, {beam: 4.5 (length, m), crate: true, coil: true}) returns
//   root, sockets {hitch, seat, grips, gripL, gripR, feet, lamp}
//   roll(frame, metres)   wheel spin           tilt(frame, rad)   lean sideways, + leans to its right (-Y side)
//   light(frame, 0..1)    lamp, beam and halo  pitch(frame, rad)  + is a wheelie, pivots on the rear wheel
//   steer(frame, rad)     + turns left         bob(frame, m)      body on its springs (wheels stay put)
//   honk(frame)           squeezes the bulb horn for 6 frames     putter(f0, f1, amp) engine shiver, keyed every frame (amp in metres, or 1 = strong)
const PI = Math.PI, WR = 0.225, WX = 0.57, RAKE = 0.42;

export async function build(K, opts = {}) {
  const { D, hex } = K;
  const root = K.empty('scooter');
  const node = (name, parent, loc = [0, 0, 0], rot = [0, 0, 0]) => { const e = K.empty(name, parent); e.location = loc; e.rotation_euler = rot; e.empty_display_size = 0.05; return e; };
  const lean = node('sc_lean', root), pitchN = node('sc_pitch', lean, [-WX, 0, 0]), frame = node('sc_frame', pitchN, [WX, 0, 0]);
  const body = node('sc_body', frame);
  // steering axis: tilted base, keyed twist, then back to scooter coordinates
  const HX = 0.33, HZ = 0.86;
  const sBase = node('sc_steer_base', body, [HX, 0, HZ], [0, -RAKE, 0]), sTurn = node('sc_steer', sBase), sBack = node('sc_steer_back', sTurn, [0, 0, 0], [0, RAKE, 0]), front = node('sc_front', sBack, [-HX, 0, -HZ]);

  // ---- materials
  const teal = K.toon('scooter', { name: 'sc_teal', soft: 0.03, nightTint: 0.24, rim: 0.25, rimColor: '#FFD0A0' }), cream = K.toon('cream', { name: 'sc_cream', soft: 0.03, nightTint: 0.24, rim: 0.2 });
  const rubber = K.toon('rubber', { name: 'sc_rubber', soft: 0.04, rim: 0.12, rimColor: '#C77BD0' }), metal = K.toon('metal', { name: 'sc_metal', soft: 0.02, nightTint: 0.24, rim: 0.3 });
  const seatM = K.toon(['#E8804C', '#9E3F5C'], { name: 'sc_seat', soft: 0.04, nightTint: 0.24, rim: 0.2 }), wood = K.toon(['#F0B06A', '#A8605C'], { name: 'sc_wood', soft: 0.03, nightTint: 0.24, rim: 0.1 });
  const coral = K.toon('helmet', { name: 'sc_coral', soft: 0.03, nightTint: 0.24, rim: 0.25, glow: 0.05 }), brass = K.toon(['#FFD45A', '#D9793F'], { name: 'sc_brass', soft: 0.03, nightTint: 0.24, rim: 0.3 });
  const ropeM = K.toon('rope', { name: 'sc_rope', soft: 0.03, rim: 0.1 }), deep = K.toon(['#2F8FA6', '#235A86'], { name: 'sc_deep', soft: 0.03, rim: 0.1 });
  const amber = K.glowMat('#FFA63C', 1, 'sc_amber'), red = K.glowMat('#FF4A4A', 1.05, 'sc_red'), white = K.glowMat('#FFFFFF', 1, 'sc_white');
  const INK = 0.0095;
  const I = (ob, w = INK) => K.ink(ob, w);

  // ---- shape builders (all wind outwards so the ink shell works)
  const cr = (a, b, c, d, t) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
  const smooth = (P, n) => { if (n < 2) return P; const o = []; for (let i = 0; i < P.length - 1; i++) for (let k = 0; k < n; k++) o.push(P[i].map((_, q) => cr((P[i - 1] || P[i])[q], P[i][q], P[i + 1][q], (P[i + 2] || P[i + 1])[q], k / n))); o.push(P[P.length - 1]); return o; };
  const skin = (rings, p0, p1) => { const v = [], f = [], S = rings[0].length; for (const r of rings) v.push(...r); const id = (i, j) => i * S + (j % S);
    for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < S; j++) f.push([id(i, j), id(i, j + 1), id(i + 1, j + 1), id(i + 1, j)]);
    if (p0) { const a = v.push(p0) - 1; for (let j = 0; j < S; j++) f.push([a, id(0, j + 1), id(0, j)]); }
    if (p1) { const a = v.push(p1) - 1, l = rings.length - 1; for (let j = 0; j < S; j++) f.push([a, id(l, j), id(l, j + 1)]); } return [v, f]; };
  // keys [x, z, halfWidth, up, down, squareness] along a path in the XZ plane, domed ends
  const loft = (name, keys, mat, parent, { cap = 0.03, seg = 32, sub = 5 } = {}) => {
    const P = smooth(keys, sub), ring = (x, z, a, w, u, d, n) => Array.from({ length: seg }, (_, j) => { const t = 2 * PI * j / seg, c = Math.cos(t), s = Math.sin(t), e = 2 / n, h = (s > 0 ? u : d) * Math.sign(s) * Math.abs(s) ** e; return [x - Math.sin(a) * h, w * Math.sign(c) * Math.abs(c) ** e, z + Math.cos(a) * h]; });
    const ang = i => { const A = P[Math.max(0, i - 1)], B = P[Math.min(P.length - 1, i + 1)]; return Math.atan2(B[1] - A[1], B[0] - A[0]); };
    const R = P.map(([x, z, w, u, d, n], i) => ring(x, z, ang(i), w, u, d, n));
    const dome = (i, dir) => { const [x, z, w, u, d, n] = P[i], a = ang(i), out = []; for (const t of [0.35, 0.65, 0.88]) { const c = Math.cos(t * PI / 2), s = Math.sin(t * PI / 2) * cap * dir; out.push(ring(x + Math.cos(a) * s, z + Math.sin(a) * s, a, w * c, u * c, d * c, n)); } return [out, [x + Math.cos(a) * cap * dir, 0, z + Math.sin(a) * cap * dir]]; };
    const [h, hp] = dome(0, -1), [t, tp] = dome(P.length - 1, 1); const [v, f] = skin([...h.reverse(), ...R, ...t], hp, tp); return K.mesh(name, v, f, mat, parent); };
  // round pipe through 3D points
  const pipe = (name, pts, r, mat, parent, { sub = 4, seg = 12, cyclic = false } = {}) => {
    const P = (cyclic ? pts : smooth(pts, sub)).map(p => K.Vector(p)), n = P.length; let U = null; const rings = [];
    for (let i = 0; i < n; i++) { const T = P[cyclic ? (i + 1) % n : Math.min(n - 1, i + 1)].sub(P[cyclic ? (i + n - 1) % n : Math.max(0, i - 1)]).normalized();
      let u = U || K.Vector(Math.abs(T.z) > 0.9 ? [1, 0, 0] : [0, 0, 1]); u = u.sub(T.mul(u.dot(T))).normalized(); U = u; const V = T.cross(u), rr = typeof r === 'function' ? r(i / (n - 1)) : r, c = P[i];
      rings.push(Array.from({ length: seg }, (_, j) => { const t = 2 * PI * j / seg, a = Math.cos(t) * rr, b = Math.sin(t) * rr; return [c.x + u.x * a + V.x * b, c.y + u.y * a + V.y * b, c.z + u.z * a + V.z * b]; })); }
    if (cyclic) { rings.push(rings[0]); const [v, f] = skin(rings); return K.mesh(name, v, f, mat, parent); }
    const [v, f] = skin(rings, P[0].toArray(), P[n - 1].toArray()); return K.mesh(name, v, f, mat, parent); };
  // spin a profile [[radius, y]..] about the Y axis: start on the +y side, go out, across, and back in
  const lathe = (name, prof, mat, parent, { seg = 40, closed = false } = {}) => { const S = seg, v = [], f = [], n = prof.length; for (const [r, y] of prof) for (let j = 0; j < S; j++) { const a = 2 * PI * j / S; v.push([r * Math.cos(a), y, r * Math.sin(a)]); }
    const id = (i, j) => (i % n) * S + (j % S); for (let i = 0; i < (closed ? n : n - 1); i++) for (let j = 0; j < S; j++) f.push([id(i, j), id(i, j + 1), id(i + 1, j + 1), id(i + 1, j)]); return K.mesh(name, v, f, mat, parent); };
  // many boxes [cx,cy,cz,sx,sy,sz] in one mesh
  const boxes = (name, list, mat, parent, bevel = 0.006) => { const v = [], f = []; for (const [cx, cy, cz, sx, sy, sz] of list) { const o = v.length; for (const z of [-1, 1]) for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) v.push([cx + x * sx / 2, cy + y * sy / 2, cz + z * sz / 2]);
      for (const q of [[3, 2, 1, 0], [4, 5, 6, 7], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]]) f.push(q.map(i => i + o)); }
    const ob = K.mesh(name, v, f, mat, parent, false); if (bevel) { const b = ob.modifiers.new('bevel', 'BEVEL'); b.width = bevel; b.segments = 2; } return ob; };
  // flat badge: outline in (a, b), thickness t, faces its local +Y
  const badge = (name, pts, t, mat, parent) => { const n = pts.length, v = [...pts.map(([a, b]) => [a, t, b]), ...pts.map(([a, b]) => [a, 0, b])]; const f = [Array.from({ length: n }, (_, i) => n - 1 - i)]; for (let i = 0; i < n; i++) f.push([i, (i + 1) % n, n + (i + 1) % n, n + i]); return K.mesh(name, v, f, mat, parent, false); };
  const arc = (cx, cy, r, a0, a1, n) => Array.from({ length: n }, (_, i) => { const a = a0 + (a1 - a0) * i / (n - 1); return [cx + r * Math.cos(a), cy + r * Math.sin(a)]; });
  const disc = (r, n = 20) => arc(0, 0, r, 0, 2 * PI * (n - 1) / n, n);

  // ---- rear body, floor, leg shield
  I(loft('sc_tail', [[-0.79, 0.515, 0.1, 0.05, 0.045, 2.2], [-0.7, 0.505, 0.17, 0.095, 0.075, 2.3], [-0.57, 0.495, 0.2, 0.115, 0.08, 2.4], [-0.42, 0.475, 0.205, 0.13, 0.13, 2.4], [-0.27, 0.45, 0.19, 0.145, 0.19, 2.5], [-0.14, 0.42, 0.165, 0.15, 0.19, 2.6], [-0.07, 0.39, 0.14, 0.14, 0.17, 2.6]], teal, body, { cap: 0.045 }));
  I(loft('sc_shield', [[-0.16, 0.225, 0.15, 0.024, 0.04, 3], [0.02, 0.215, 0.175, 0.024, 0.04, 3], [0.17, 0.215, 0.18, 0.024, 0.04, 3], [0.265, 0.25, 0.195, 0.022, 0.035, 3], [0.315, 0.36, 0.225, 0.02, 0.032, 2.8], [0.33, 0.5, 0.235, 0.02, 0.034, 2.6], [0.318, 0.64, 0.215, 0.02, 0.034, 2.5], [0.29, 0.755, 0.155, 0.02, 0.032, 2.3]], teal, body, { cap: 0.035 }));
  I(loft('sc_bib', [[0.31, 0.345, 0.12, 0.0, 0.043, 2.6], [0.33, 0.48, 0.15, 0.0, 0.046, 2.5], [0.322, 0.62, 0.135, 0.0, 0.046, 2.4], [0.298, 0.72, 0.09, 0.0, 0.044, 2.2]], cream, body, { cap: 0.03 }), 0.007);
  I(loft('sc_glove', [[0.318, 0.42, 0.12, 0.034, 0, 2.8], [0.33, 0.5, 0.14, 0.036, 0, 2.8], [0.321, 0.62, 0.13, 0.034, 0, 2.7]], cream, body, { cap: 0.03 }), 0.007);
  I(K.sphere('sc_knob', 0.018, brass, body, 14, 8), 0.005).location = [0.288, 0, 0.6];
  boxes('sc_mat', [-0.1, -0.05, 0, 0.05, 0.1].map(y => [0.06, y, 0.242, 0.24, 0.022, 0.012]), rubber, body, 0.004);
  I(loft('sc_seat', [[-0.5, 0.615, 0.115, 0.05, 0.03, 2.4], [-0.4, 0.615, 0.15, 0.05, 0.035, 2.5], [-0.26, 0.607, 0.145, 0.045, 0.035, 2.5], [-0.14, 0.592, 0.105, 0.045, 0.035, 2.4], [-0.08, 0.578, 0.075, 0.035, 0.03, 2.2]], seatM, body, { cap: 0.035 }));
  pipe('sc_piping', [[-0.53, 0, 0.6], [-0.49, 0.118, 0.598], [-0.39, 0.153, 0.6], [-0.26, 0.149, 0.592], [-0.14, 0.11, 0.578], [-0.05, 0, 0.562], [-0.14, -0.11, 0.578], [-0.26, -0.149, 0.592], [-0.39, -0.153, 0.6], [-0.49, -0.118, 0.598], [-0.53, 0, 0.6]], 0.008, cream, body, { seg: 8 });
  // cream cheeks with a crescent moon, and two vents
  for (const s of [1, -1]) {
    const c = node('sc_cheek', body, [-0.395, s * 0.174, 0.466], [0, 0.14, s * 0.09]);
    I(K.sphere('sc_cowl', 1, cream, c, 36, 18, [0.188, 0.06, 0.108]), 0.008);
    const m = [...arc(0, 0, 0.052, 0.75, 2 * PI - 0.75, 26), ...arc(0.026, 0, 0.037, 2 * PI - 1.18, 1.18, 20)];
    const b = badge('sc_moon', s > 0 ? m : m, 0.012, brass, c); b.location = [0.035, s * 0.052, 0.002]; b.rotation_euler = [s > 0 ? 0 : 0, -0.35, 0]; if (s < 0) { b.scale = [1, -1, 1]; }
    for (const i of [0, 1, 2]) { const v = K.sphere('sc_vent', 1, deep, c, 12, 8, [0.009, 0.01, 0.034 - i * 0.006]); v.location = [-0.07 - i * 0.035, s * (0.056 - i * 0.007), 0]; v.rotation_euler = [0, 0.25, 0]; }
  }
  // engine, side pipe, under-tray: it is seen from below when it hangs
  I(boxes('sc_engine', [[-0.33, 0, 0.27, 0.26, 0.2, 0.12]], metal, body, 0.035), 0.007);
  I(pipe('sc_exhaust', [[-0.2, -0.12, 0.24], [-0.34, -0.15, 0.2], [-0.5, -0.165, 0.2], [-0.72, -0.165, 0.25], [-0.82, -0.165, 0.275]], t => 0.02 + 0.026 * Math.min(1, Math.max(0, (t - 0.35) * 5)) * (t > 0.93 ? 0.6 : 1), metal, body, { seg: 16, sub: 6 }), 0.007);
  I(pipe('sc_kick', [[-0.12, 0.1, 0.2], [-0.2, 0.155, 0.16], [-0.34, 0.17, 0.15]], 0.012, metal, body), 0.005);

  // ---- tail: rack, crate, light, plate, hitch
  for (const s of [1, -1]) I(pipe('sc_rack', [[-0.5, s * 0.13, 0.57], [-0.55, s * 0.13, 0.622], [-0.68, s * 0.13, 0.625], [-0.86, s * 0.13, 0.625]], 0.012, metal, body), 0.005);
  I(pipe('sc_rack_x', [[-0.86, -0.13, 0.625], [-0.86, 0.13, 0.625]], 0.012, metal, body, { sub: 1 }), 0.005);
  I(pipe('sc_rack_leg', [[-0.76, 0, 0.55], [-0.82, 0, 0.625]], 0.012, metal, body, { sub: 1 }), 0.005);
  if (opts.crate !== false) {
    const X = -0.69, Z = 0.64, w = 0.32, d = 0.42, L = []; for (const h of [0.04, 0.115, 0.19]) { L.push([X, d / 2, Z + h, w, 0.016, 0.055], [X, -d / 2, Z + h, w, 0.016, 0.055], [X + w / 2, 0, Z + h, 0.016, d, 0.055], [X - w / 2, 0, Z + h, 0.016, d, 0.055]); }
    I(boxes('sc_crate', L, wood, body, 0.006), 0.007);
    I(boxes('sc_crate_posts', [[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([a, b]) => [X + a * (w / 2 - 0.004), b * (d / 2 - 0.004), Z + 0.115, 0.042, 0.042, 0.225]).concat([[X, 0, Z + 0.005, w - 0.02, d - 0.02, 0.016]]), wood, body, 0.008), 0.007);
    if (opts.coil !== false) { // the tow rope, coiled, tied down with a scarf-red strap so it stays put upside down
      const pts = []; for (let i = 0; i <= 150; i++) { const a = i / 150 * 2 * PI * 4.6, q = Math.floor(i / 150 * 4.6) + (i / 150 * 4.6 % 1); pts.push([X + (0.098 + 0.006 * Math.sin(a * 0.37)) * Math.cos(a), 0.005 + (0.135 + 0.006 * Math.cos(a * 0.53)) * Math.sin(a), Z + 0.055 + q * 0.041]); }
      I(pipe('sc_coil', pts, 0.023, ropeM, body, { sub: 1, seg: 10 }), 0.006);
      I(pipe('sc_strap', [[X, -0.225, Z + 0.1], [X, -0.22, Z + 0.225], [X, -0.13, Z + 0.272], [X, 0, Z + 0.255], [X, 0.14, Z + 0.272], [X, 0.22, Z + 0.225], [X, 0.225, Z + 0.1]], 0.014, coral, body, { seg: 10 }), 0.006);
    }
  }
  I(K.sphere('sc_tail_bezel', 1, metal, body, 24, 12, [0.03, 0.06, 0.045]), 0.006).location = [-0.825, 0, 0.525];
  K.sphere('sc_tail_lamp', 1, red, body, 20, 10, [0.03, 0.047, 0.033]).location = [-0.84, 0, 0.525];
  for (const s of [1, -1]) { I(K.sphere('sc_blink_r', 0.027, amber, body, 16, 8), 0.005).location = [-0.8, s * 0.12, 0.5]; I(K.sphere('sc_blink_f', 0.03, amber, body, 16, 8), 0.006).location = [0.345, s * 0.19, 0.59]; }
  const plate = node('sc_plate', body, [-0.845, 0, 0.425], [0, 0.22, 0]);
  I(boxes('sc_plate_b', [[0, 0, 0, 0.012, 0.19, 0.11]], cream, plate, 0.012), 0.006);
  const facing = (ob, y, z) => { ob.rotation_euler = [0, 0, PI / 2]; ob.location = [-0.004, y, z]; return ob; };
  facing(badge('sc_mark_a', disc(0.026), 0.008, coral, plate), 0.058, -0.004); facing(badge('sc_mark_b', [[-0.026, -0.022], [0.026, -0.022], [0, 0.026]], 0.008, deep, plate), 0, -0.004); facing(badge('sc_mark_c', [[-0.021, -0.021], [0.021, -0.021], [0.021, 0.021], [-0.021, 0.021]], 0.008, brass, plate), -0.057, -0.004);
  I(pipe('sc_towbar', [[-0.5, 0.11, 0.27], [-0.68, 0.108, 0.285], [-0.8, 0.08, 0.32], [-0.84, 0, 0.33], [-0.8, -0.08, 0.32], [-0.68, -0.108, 0.285], [-0.5, -0.11, 0.27]], 0.015, metal, frame), 0.006);
  I(pipe('sc_ring', Array.from({ length: 20 }, (_, i) => [-0.868 + 0.036 * Math.cos(i / 20 * 2 * PI), 0, 0.33 + 0.036 * Math.sin(i / 20 * 2 * PI)]), 0.011, coral, frame, { cyclic: true, seg: 10 }), 0.005);

  // ---- wheels: five fat spokes and one yellow dot so the spin reads
  const tyreP = Array.from({ length: 22 }, (_, i) => { const a = PI - i / 22 * 2 * PI, c = Math.cos(a), s = Math.sin(a), p = 0.72; return [0.17 + 0.055 * Math.sign(c) * Math.abs(c) ** p, 0.068 * Math.sign(s) * Math.abs(s) ** p]; });
  const wheel = (parent, x) => {
    const w = node('sc_wheel', parent, [x, 0, WR]); I(lathe('sc_tyre', tyreP, rubber, w, { closed: true }), 0.009);
    const spokes = [], S = 5; for (let i = 0; i < S; i++) spokes.push(i * 2 * PI / S);
    lathe('sc_drum', [[0.002, 0.036], [0.128, 0.036], [0.128, -0.036], [0.002, -0.036]], deep, w);
    for (const s of [1, -1]) {
      const wall = s > 0 ? [[0.118, 0.058], [0.123, 0.07], [0.15, 0.073], [0.157, 0.065]] : [[0.157, -0.065], [0.15, -0.073], [0.123, -0.07], [0.118, -0.058]]; lathe('sc_whitewall', wall, cream, w);
      for (const a of spokes) { const sp = K.sphere('sc_spoke', 1, cream, w, 14, 8, [0.05, 0.014, 0.021]); sp.location = [0.075 * Math.cos(a), s * 0.044, 0.075 * Math.sin(a)]; sp.rotation_euler = [0, -a, 0]; }
      I(K.sphere('sc_hub', 1, coral, w, 20, 10, [0.036, 0.024, 0.036]), 0.005).location = [0, s * 0.056, 0];
      K.sphere('sc_dot', 1, brass, w, 12, 8, [0.017, 0.008, 0.017]).location = [0.184 * Math.cos(0.6), s * 0.063, 0.184 * Math.sin(0.6)];
    } return w; };
  const wr = wheel(frame, -WX), wf = wheel(front, WX);

  // ---- front: fender, fork, nose, headlight eye, bars
  I(loft('sc_fender', Array.from({ length: 9 }, (_, i) => { const a = (168 - i * 18.5) * PI / 180; return [WX + 0.262 * Math.cos(a), WR + 0.262 * Math.sin(a), 0.088 + 0.012 * Math.sin(PI * i / 8), 0.026, 0.018, 2.4]; }), cream, front, { cap: 0.03, sub: 3 }));
  for (const s of [1, -1]) I(pipe('sc_fork', [[WX, s * 0.1, WR], [0.522, s * 0.1, 0.4], [0.45, s * 0.055, 0.53], [0.42, 0, 0.6]], 0.019, metal, front), 0.006);
  I(loft('sc_neck', [[0.455, 0.52, 0.055, 0.045, 0.045, 2], [0.425, 0.6, 0.075, 0.062, 0.062, 2.1], [0.375, 0.71, 0.066, 0.055, 0.055, 2.1], [0.335, 0.8, 0.055, 0.045, 0.045, 2]], teal, front, { cap: 0.04 }), 0.008);
  const eye = node('sc_eye', front, [0.335, 0, 0.905], [0, 0.06, 0]); eye.scale = [1.1, 1.1, 1.1];
  I(K.sphere('sc_nacelle', 1, teal, eye, 40, 20, [0.145, 0.142, 0.14]));
  const spinX = ob => { ob.rotation_euler = [0, 0, -PI / 2]; return ob; };
  I(spinX(lathe('sc_bezel', [[0.098, 0.118], [0.103, 0.129], [0.114, 0.129], [0.123, 0.113], [0.122, 0.07], [0.11, 0.055]], metal, eye)), 0.007);
  // lamp values live in object colour, so they animate without touching the shader
  const lampNode = nt => { const o = nt.nodes.new('ShaderNodeObjectInfo'), s = nt.nodes.new('ShaderNodeSeparateColor'); nt.links.new(o.outputs.get('Color'), s.inputs.get('Color')); return s.outputs.get('Red'); };
  const math = (nt, op, a, b) => { const m = nt.nodes.new('ShaderNodeMath'); m.operation = op; [a, b].forEach((v, i) => { if (v === undefined) return; if (v && v.node) nt.links.new(v, m.inputs[i]); else m.inputs[i].default_value = v; }); return m.outputs.get('Value'); };
  const lampMat = (name, fn) => { const had = D.materials.get(name); if (had) return had; const m = D.materials.new(name); m.use_nodes = true; m.node_tree.nodes.clear(); fn(m.node_tree, m); return m; };
  const lens = K.sphere('sc_lens', 1, lampMat('sc_lens', nt => { const v = lampNode(nt), lw = nt.nodes.new('ShaderNodeLayerWeight'); lw.inputs.get('Blend').default_value = 0.5;
    const off = K.mixRGB(nt, 'MIX', lw.outputs.get('Facing'), hex('#EAF6F2'), hex('#8FB7D6')), on = K.mixRGB(nt, 'MIX', lw.outputs.get('Facing'), hex('#FFFDF0'), hex('#FFD66E')); const e = nt.nodes.new('ShaderNodeEmission'), out = nt.nodes.new('ShaderNodeOutputMaterial');
    nt.links.new(K.mixRGB(nt, 'MIX', v, off, on), e.inputs.get('Color')); nt.links.new(math(nt, 'ADD', 1, math(nt, 'MULTIPLY', v, 0.35)), e.inputs.get('Strength')); nt.links.new(e.outputs.get('Emission'), out.inputs.get('Surface')); }), eye, 32, 16, [0.045, 0.107, 0.107]);
  lens.location = [0.111, 0, 0];
  const glint = K.sphere('sc_glint', 1, white, eye, 14, 8, [0.006, 0.019, 0.026]); glint.location = [0.146, -0.043, 0.02]; glint.rotation_euler = [0.5, 0, 0];
  // the sleepy lid
  { const R = 0.172, v = [], f = [], A = 22, B = 26, a0 = 0.36, a1 = 2.9; for (let i = 0; i <= A; i++) for (let j = 0; j <= B; j++) { const p = a0 + (a1 - a0) * i / A, t = 0.03 + (PI - 0.06) * j / B; v.push([R * 1.1 * Math.sin(t) * Math.cos(p), R * 0.95 * Math.cos(t), R * Math.sin(t) * Math.sin(p)]); }
    for (let i = 0; i < A; i++) for (let j = 0; j < B; j++) { const a = i * (B + 1) + j; f.push([a, a + 1, a + B + 2, a + B + 1]); }
    const lid = K.mesh('sc_lid', v, f, teal, eye); const so = lid.modifiers.new('thick', 'SOLIDIFY'); so.thickness = 0.01; so.offset = -1; I(lid, 0.008); }
  I(pipe('sc_bar', [[0.15, -0.3, 0.9], [0.18, -0.24, 0.925], [0.26, -0.13, 0.955], [0.29, 0, 0.955], [0.26, 0.13, 0.955], [0.18, 0.24, 0.925], [0.15, 0.3, 0.9]], 0.017, metal, front), 0.006);
  for (const s of [1, -1]) {
    I(pipe('sc_grip', [[0.135, s * 0.325, 0.888], [0.17, s * 0.26, 0.915], [0.2, s * 0.21, 0.934]], 0.027, rubber, front, { seg: 14 }), 0.006);
    I(K.sphere('sc_grip_end', 0.03, cream, front, 14, 8), 0.005).location = [0.133, s * 0.33, 0.887];
    I(pipe('sc_lever', [[0.25, s * 0.16, 0.945], [0.255, s * 0.21, 0.925], [0.225, s * 0.29, 0.895]], 0.0085, metal, front), 0.004);
    I(pipe('sc_stalk', [[0.19, s * 0.23, 0.93], [0.185, s * 0.27, 1.02], [0.19, s * 0.315, 1.095]], 0.008, metal, front), 0.004);
    const mi = node('sc_mirror', front, [0.19, s * 0.33, 1.13], [0, -0.1, s * 0.18]);
    I(K.sphere('sc_mirror_b', 1, teal, mi, 24, 12, [0.026, 0.062, 0.062]), 0.006); const g = K.sphere('sc_mirror_g', 1, K.glowMat('#CFEFFF', 1, 'sc_glass'), mi, 24, 12, [0.014, 0.05, 0.05]); g.location = [-0.018, 0, 0];
    pipe('sc_cable', [[0.24, s * 0.16, 0.94], [0.36, s * 0.17, 0.84], [0.37, s * 0.1, 0.72], [0.34, s * 0.05, 0.66]], 0.007, rubber, front, { seg: 8 });
  }
  // bulb horn on its right bar: brass trumpet, red rubber bulb
  const horn = node('sc_horn', front, [0.25, -0.212, 1.005], [0, -0.14, -0.1]);
  const bell = lathe('sc_bell', [[0.006, 0.112], [0.05, 0.13], [0.054, 0.124], [0.034, 0.095], [0.017, 0.055], [0.013, -0.02], [0.004, -0.02]], brass, horn, { seg: 24 }); I(spinX(bell), 0.005);
  const bulb = K.sphere('sc_bulb', 1, coral, horn, 20, 12, [0.047, 0.037, 0.037]); bulb.location = [-0.055, 0, 0]; I(bulb, 0.006);
  I(pipe('sc_horn_foot', [[0, 0, -0.005], [-0.01, 0.005, -0.05]], 0.009, metal, horn, { sub: 1 }), 0.004);

  // ---- light: halo, visible beam, real spot
  const L = opts.beam ?? 4.5, lampAt = node('sc_lamp', eye, [0.15, 0, 0], [0, 0.03, 0]);
  const clear = (nt, m, fac, color, k) => { m.surface_render_method = 'BLENDED'; m.use_backface_culling = true; const t = nt.nodes.new('ShaderNodeBsdfTransparent'), e = nt.nodes.new('ShaderNodeEmission'), x = nt.nodes.new('ShaderNodeMixShader'), out = nt.nodes.new('ShaderNodeOutputMaterial'); e.inputs.get('Color').default_value = hex(color); e.inputs.get('Strength').default_value = k;
    nt.links.new(fac, x.inputs.get('Factor') || x.inputs[0]); nt.links.new(t.outputs.get('BSDF'), x.inputs[1]); nt.links.new(e.outputs.get('Emission'), x.inputs[2]); nt.links.new(x.outputs.get('Shader'), out.inputs.get('Surface')); };
  const facingOut = nt => { const lw = nt.nodes.new('ShaderNodeLayerWeight'); lw.inputs.get('Blend').default_value = 0.5; return math(nt, 'SUBTRACT', 1, lw.outputs.get('Facing')); };
  const beamV = [], beamF = [], SG = 40, RG = 24; for (let i = 0; i <= RG; i++) for (let j = 0; j < SG; j++) { const x = L * i / RG, r = 0.1 + x * 0.23, a = 2 * PI * j / SG; beamV.push([x, r * Math.cos(a), r * Math.sin(a)]); }
  for (let i = 0; i < RG; i++) for (let j = 0; j < SG; j++) beamF.push([i * SG + j, i * SG + (j + 1) % SG, (i + 1) * SG + (j + 1) % SG, (i + 1) * SG + j]);
  const beam = K.mesh('sc_beam', beamV, beamF, lampMat('sc_beam_' + L, (nt, m) => { const tc = nt.nodes.new('ShaderNodeTexCoord'), sx = nt.nodes.new('ShaderNodeSeparateXYZ'); nt.links.new(tc.outputs.get('Object'), sx.inputs.get('Vector'));
    const fade = math(nt, 'POWER', math(nt, 'MAXIMUM', math(nt, 'SUBTRACT', 1, math(nt, 'DIVIDE', sx.outputs.get('X'), L)), 0), 1.4), edge = math(nt, 'POWER', facingOut(nt), 1.3);
    clear(nt, m, math(nt, 'MULTIPLY', math(nt, 'MULTIPLY', fade, edge), math(nt, 'MULTIPLY', lampNode(nt), 0.85)), '#FFE9A0', 1.05); }), lampAt);
  const halo = K.sphere('sc_halo', 0.34, lampMat('sc_halo', (nt, m) => clear(nt, m, math(nt, 'MULTIPLY', math(nt, 'POWER', facingOut(nt), 3), math(nt, 'MULTIPLY', lampNode(nt), 0.7)), '#FFEDB0', 1.1)), lampAt, 32, 16); halo.data.flip_normals(); // only its far side draws, so the head stays clean and the glow sits around it
  const sd = D.lights.new('sc_spot', 'SPOT'); sd.energy = 0; sd.color = hex('#FFE3A0').slice(0, 3); sd.spot_size = 0.75; sd.spot_blend = 0.5; sd.shadow_soft_size = 0.08; const spot = K.link(D.objects.new('sc_spot', sd), lampAt); spot.rotation_euler = [0, -PI / 2 + 0.06, 0]; spot.location = [0.06, 0, 0];
  for (const o of [beam, halo]) { o.visible_shadow = false; o.hide_render = true; o.color = [0, 0, 0, 1]; } lens.color = [0, 0, 0, 1];

  // ---- sockets
  const sockets = { hitch: node('sc_hitch', frame, [-0.87, 0, 0.33]), seat: node('sc_seat_at', body, [-0.26, 0, 0.65]), grips: node('sc_grips', front, [0.17, 0, 0.91]), gripL: node('sc_gripL', front, [0.17, 0.26, 0.915]), gripR: node('sc_gripR', front, [0.17, -0.26, 0.915]), feet: node('sc_feet', body, [0.07, 0, 0.25]), lamp: lampAt };

  // ---- controls: each call adds one key
  const curves = new Map();
  const put = (ob, path, index, f, v, interp = 'BEZIER') => { const id = ob.name + path + index; let fc = curves.get(id);
    if (!fc) { ob.animation_data_create(); if (!ob.animation_data.action) ob.animation_data.action = D.actions.new(ob.name + '_act'); const a = ob.animation_data.action; fc = index === null ? a.fcurve_ensure_for_datablock(ob, path) : a.fcurve_ensure_for_datablock(ob, path, { index }); curves.set(id, fc); }
    const k = fc.keyframe_points.insert(f, v); k.interpolation = interp; };
  // Five spokes at 24 fps look like they spin backwards above 36 degrees a frame (0.14 m), so the visible turn is capped at 27.
  let rolled = null; const roll = (f, m, interp) => { let q = m / WR; if (rolled && f > rolled.f) { const d = q - rolled.t, cap = 0.47 * (f - rolled.f); rolled = { f, t: q, q: rolled.q + Math.max(-cap, Math.min(cap, d)) }; q = rolled.q; } else rolled = { f, t: q, q };
    for (const w of [wr, wf]) put(w, 'rotation_euler', 1, f, q, interp); };
  const tilt = (f, a, interp) => put(lean, 'rotation_euler', 0, f, a, interp);
  const pitch = (f, a, interp) => put(pitchN, 'rotation_euler', 1, f, -a, interp);
  const steer = (f, a, interp) => put(sTurn, 'rotation_euler', 2, f, a, interp);
  const bob = (f, z, interp) => put(body, 'location', 2, f, z, interp);
  const light = (f, v, interp) => { for (const o of [lens, beam, halo]) { o.hide_render = false; put(o, 'color', 0, f, v, interp); } put(sd, 'energy', null, f, v * 260, interp); };
  const honk = f => { const B = [0.047, 0.037, 0.037]; [[0, 1, 1], [1, 0.95, 0.5], [3, 0.95, 0.55], [5, 1.1, 1.15], [7, 1, 1]].forEach(([d, a, b]) => [a, b, b].forEach((q, i) => put(bulb, 'scale', i, f + d, q))); [[0, 1], [1, 1.22], [3, 1.15], [6, 1]].forEach(([d, q]) => [0, 1, 2].forEach(i => put(bell, 'scale', i, f + d, q))); };
  const putter = (f0, f1, amp = 0.006) => { if (amp > 0.05) amp = 0.008 * Math.min(amp, 2); /* 1 = full strength, small values are metres */ for (let f = f0; f <= f1; f++) { put(body, 'location', 2, f, amp * (0.6 * Math.sin(f * 2.1) + 0.4 * Math.sin(f * 1.27 + 1)), 'LINEAR'); put(body, 'rotation_euler', 0, f, amp * 0.9 * Math.sin(f * 1.7 + 0.5), 'LINEAR'); } };

  // preview / convenience: opts.on lamp 0..1, opts.putter [f0, f1]
  if (opts.on) light(1, opts.on); if (opts.putter) putter(...opts.putter);
  if (opts.night !== undefined) K.setGlobals({ dusk: opts.night, glow: 0.7 });
  if (opts.demo) { roll(1, 0.3); tilt(1, 0.12); steer(1, 0.3); } if (opts.hang) { root.rotation_euler = [0, 1.35, 0.5]; root.location = [0, 0, 4]; }
  return { root, roll, tilt, light, pitch, steer, bob, honk, putter, sockets };
}
