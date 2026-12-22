// Villagers: granny (1.3 m), shopkeeper (1.65 m), kid (1.05 m, paper lantern), tall (2.0 m, straw hat).
// Origin on the ground between the feet, they FACE +X like the girl (so a camera at -X looking +X sees their backs).
//   const g = await K.asset('villagers', { who: 'granny' }, { location, rotation: [0, 0, yaw] });
//   g.lookUp(frame, 0..1)   keys head, back, arms and props; call it once per pose: lookUp(415, 0); lookUp(431, 1). It eases,
//                           overshoots and settles by itself. granny shades her eyes, shopkeeper scratches his head,
//                           kid goes on tiptoe and lifts the lantern, tall catches the hat that slides off.
//   g.turn(frame, yaw)      head yaw in radians (+ = their left), to glance at each other.
//   opts: who, phase (0..1 idle offset), up (static 0..1), keys [[frame, 0..1], ..] (same as calling lookUp), who:'all' = line-up along Y, 0.95 m apart (lookUp/turn drive everybody).
// They always breathe and sway, frames 1..1200.
const R = Math.PI / 180;
const add = (a, b) => a.map((x, i) => x + b[i]), sub = (a, b) => a.map((x, i) => x - b[i]), mul = (a, s) => a.map(x => x * s);
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len = a => Math.sqrt(dot(a, a)), norm = a => mul(a, 1 / (len(a) || 1));
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const lerp = (a, b, t) => Array.isArray(a) ? a.map((x, i) => x + (b[i] - x) * t) : a + (b - a) * t;
const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const cat = (rows, u) => { const n = rows.length - 1, i = Math.min(n - 1, Math.max(0, Math.floor(u))), t = u - i, p = k => rows[Math.min(n, Math.max(0, k))];
  return rows[0].map((_, c) => { const a = p(i - 1)[c], b = p(i)[c], d = p(i + 1)[c], e = p(i + 2)[c]; return 0.5 * (2 * b + (d - a) * t + (2 * a - 5 * b + 4 * d - e) * t * t + (3 * b - a - 3 * d + e) * t * t * t); }); };
const dirOf = (az, el) => [Math.cos(el * R) * Math.cos(az * R), Math.cos(el * R) * Math.sin(az * R), Math.sin(el * R)];
const rotY = (p, c, th) => { const d = sub(p, c), s = Math.sin(th), k = Math.cos(th); return add(c, [d[0] * k + d[2] * s, d[1], -d[0] * s + d[2] * k]); };

const C = { kimono: ['#FF86A0', '#B24C95'], smock: ['#FFF6E6', '#C7ABDD'], silver: ['#F1ECFF', '#A394DA'], teal: ['#46D3C2', '#2380A0'], straw: ['#FFE388', '#E39A5E'], coral: ['#FF6B57', '#B93A66'],
  indigo: ['#4666D8', '#34349A'], plum: ['#8A62B8', '#553A8C'], shirt: ['#FFFAF0', '#C9B0E2'], suit: ['#35C79C', '#1F7490'], trouser: ['#7D76DC', '#4B3F9C'], hat: ['#FFD93B', '#F09A3A'], bag: ['#FF5A4C', '#B52E5E'],
  sock: ['#FFFFFF', '#BDB2E6'], tee: ['#7FD9FF', '#4C86D6'], shorts: ['#4A62C4', '#352F86'], leather: ['#C97B4A', '#7C4263'] };

function maker(K, tag) {
  const D = K.D, W = 0.011;
  const mat = p => K.toon(typeof p === 'string' && C[p] ? C[p] : p, { rim: 0.28 });
  const flat = (h, s = 1) => K.glowMat(h, s);
  let n = 0;
  // A node is an empty plus its rest position in figure space; geometry is modelled in figure space.
  const node = (name, parent, p) => { const e = K.empty(`${tag}_${name}`, parent ? parent.e : null); e.location = parent ? sub(p, parent.p) : p; return { e, p }; };
  const put = (name, verts, faces, m, nd, ink = W) => { const ob = K.mesh(`${tag}_${name}_${n++}`, verts.map(q => sub(q, nd.p)), faces, m, nd.e); if (ink) K.ink(ob, ink); return ob; };
  const loft = (rings, seg, caps = true) => { const v = rings.flat(), f = [], m = rings.length;
    for (let i = 0; i < m - 1; i++) for (let j = 0; j < seg; j++) f.push([i * seg + j, i * seg + (j + 1) % seg, (i + 1) * seg + (j + 1) % seg, (i + 1) * seg + j]);
    if (caps) { f.push(Array.from({ length: seg }, (_, j) => seg - 1 - j)); f.push(Array.from({ length: seg }, (_, j) => (m - 1) * seg + j)); } return [v, f]; };
  // Body of revolution with elliptical rows [z, rx, ry, cx]
  const shape = rows => { const z0 = rows[0][0], z1 = rows[rows.length - 1][0]; const at = z => { let i = 0; while (i < rows.length - 2 && z > rows[i + 1][0]) i++; const u = i + (z - rows[i][0]) / (rows[i + 1][0] - rows[i][0]); return cat(rows, Math.min(rows.length - 1, Math.max(0, u))); };
    const S = (z, a, off = 0) => { const q = at(z), c = Math.cos(a * R), s = Math.sin(a * R); return [(q[3] || 0) + (Math.max(0.002, q[1]) + off) * c, (Math.max(0.002, q[2]) + off) * s, z]; }; S.z0 = z0; S.z1 = z1;
    S.n = (z, a) => norm([Math.cos(a * R), Math.sin(a * R), 0]); return S; };
  const body = (name, S, z0, z1, m, nd, o = {}) => { const N = o.n || 22, seg = 48, rings = []; for (let i = 0; i <= N; i++) { const z = lerp(z0, z1, i / N); rings.push(Array.from({ length: seg }, (_, j) => { const a = 360 * j / seg, k = o.fold ? o.fold * (1 - i / N) ** 2 * Math.cos(a * R * (o.folds || 9)) : 0; return S(z, a, (o.off || 0) + k); })); }
    return put(name, ...loft(rings, seg), m, nd, o.ink); };
  // Closed cloth patch hugging a body between heights and angles (angles may be functions of t from bottom to top)
  const patch = (name, S, z0, z1, a0, a1, off, th, m, nd, o = {}) => { const nu = o.nu || 28, nv = o.nv || 14, v = [], f = [], F = q => typeof q === 'function' ? q : () => q, A0 = F(a0), A1 = F(a1), Z0 = F(z0), Z1 = F(z1);
    for (const layer of [off + th, off - 0.004]) for (let i = 0; i <= nv; i++) for (let j = 0; j <= nu; j++) { const t = i / nv, u = j / nu, z = lerp(Z0(u), Z1(u), t); v.push(S(z, lerp(A0(t), A1(t), u), layer + (o.flare || 0) * (1 - t) ** 2)); }
    const id = (l, i, j) => l * (nv + 1) * (nu + 1) + i * (nu + 1) + j;
    for (let i = 0; i < nv; i++) for (let j = 0; j < nu; j++) { f.push([id(0, i, j), id(0, i, j + 1), id(0, i + 1, j + 1), id(0, i + 1, j)]); f.push([id(1, i, j), id(1, i + 1, j), id(1, i + 1, j + 1), id(1, i, j + 1)]); }
    for (let j = 0; j < nu; j++) { f.push([id(1, 0, j), id(1, 0, j + 1), id(0, 0, j + 1), id(0, 0, j)]); f.push([id(0, nv, j), id(0, nv, j + 1), id(1, nv, j + 1), id(1, nv, j)]); }
    for (let i = 0; i < nv; i++) { f.push([id(0, i, 0), id(0, i + 1, 0), id(1, i + 1, 0), id(1, i, 0)]); f.push([id(1, i, nu), id(1, i + 1, nu), id(0, i + 1, nu), id(0, i, nu)]); }
    return put(name, v, f, m, nd, o.ink); };
  const disc = (name, S, z, a, r, m, nd, off = 0.006, pet = 0) => { const v = [S(z, a, off)], f = [], q = S(z, a), R0 = Math.hypot(q[0], q[1]) || 0.1, N = 20; for (let j = 0; j < N; j++) { const b = 2 * Math.PI * j / N, rr = r * (1 + pet * Math.cos(5 * b)); v.push(S(z + rr * Math.sin(b), a + rr * Math.cos(b) / R0 / R, off)); } for (let j = 0; j < N; j++) f.push([0, 1 + j, 1 + (j + 1) % N]); return put(name, v, f, m, nd, 0); };
  // Swept tube. pts: figure space, rad: number | [r..] | fn(t) -> r or [side, normal]; up: vector or per-point vectors
  const sweep = (name, pts, rad, m, nd, o = {}) => { const N = o.n || Math.max(8, (pts.length - 1) * 6), seg = o.seg || 16, P = [], U = [], ud = Math.abs(norm(sub(pts[pts.length - 1], pts[0]))[2]) > 0.8 ? [1, 0, 0] : [0, 0, 1]; for (let i = 0; i <= N; i++) { const u = i / N * (pts.length - 1); P.push(cat(pts, u)); U.push(Array.isArray((o.up || ud)[0]) ? cat(o.up, u) : (o.up || ud)); }
    const RR = t => { const q = typeof rad === 'function' ? rad(t) : Array.isArray(rad) ? cat(rad.map(x => [x]), t * (rad.length - 1))[0] : rad; return Array.isArray(q) ? q : [q, q]; };
    const rings = []; const cap = o.round === false ? 1 : 4; const T = i => norm(sub(P[Math.min(N, i + 1)], P[Math.max(0, i - 1)]));
    const ring = (p, t, u, r, k) => { let s = cross(t, u); if (len(s) < 1e-3) s = cross(t, [0.3, 1, 0.2]); s = norm(s); const w = norm(cross(s, t)); return Array.from({ length: seg }, (_, j) => { const b = 2 * Math.PI * j / seg; return add(p, add(mul(s, r[0] * k * Math.cos(b)), mul(w, r[1] * k * Math.sin(b)))); }); };
    for (let c = 0; c < cap; c++) { const a = c / cap * Math.PI / 2, r = RR(0); rings.push(ring(sub(P[0], mul(T(0), Math.min(...r) * (cap > 1 ? Math.cos(a) : 0))), T(0), U[0], r, cap > 1 ? Math.max(0.05, Math.sin(a)) : 1)); }
    for (let i = 0; i <= N; i++) rings.push(ring(P[i], T(i), U[i], RR(i / N), 1));
    if (cap > 1) for (let c = cap - 1; c >= 0; c--) { const a = c / cap * Math.PI / 2, r = RR(1); rings.push(ring(add(P[N], mul(T(N), Math.min(...r) * Math.cos(a))), T(N), U[N], r, Math.max(0.05, Math.sin(a)))); }
    const [v, f] = loft(rings, seg); return put(name, v, f.map(q => q.slice().reverse()), m, nd, o.ink); };
  const blob = (name, c, fn, m, nd, o = {}) => { const seg = o.seg || 40, N = o.rings || 26, rings = []; for (let i = 1; i < N; i++) { const el = 90 - 180 * i / N; rings.push(Array.from({ length: seg }, (_, j) => { const az = -360 * j / seg, d = dirOf(az, el), r = typeof fn === 'function' ? fn(((az % 360) + 540) % 360 - 180, el) : fn; return add(c, Array.isArray(r) ? d.map((x, k) => x * r[k]) : mul(d, r)); })); }
    return put(name, ...loft(rings, seg), m, nd, o.ink); };
  // Oriented flat bead on a surface point (eyes, mouth, buttons): w sideways, h up, d along the normal
  const bead = (name, p, nr, w, h, d, m, nd, ink = 0) => { const s = norm(cross([0, 0, 1], nr)), u = norm(cross(nr, s)), rings = []; for (let i = 1; i < 8; i++) { const a = Math.PI * i / 8; rings.push(Array.from({ length: 18 }, (_, j) => { const b = 2 * Math.PI * j / 18; return add(p, add(add(mul(s, w * Math.sin(a) * Math.cos(b)), mul(u, h * Math.sin(a) * Math.sin(b))), mul(nr, -d * Math.cos(a)))); })); } return put(name, ...loft(rings, 18), m, nd, ink); };
  const bow = (c, out, w, m, nd, tail = 1.3) => { const s = norm(cross([0, 0, 1], out)); for (const k of [-1, 1]) { sweep('bowloop', [c, add(c, add(mul(s, k * w * 0.55), [out[0] * 0.02, out[1] * 0.02, w * 0.34])), add(c, add(mul(s, k * w), [0, 0, w * 0.12]))], t => [lerp(w * 0.12, w * 0.42, Math.sin(Math.min(1, t * 1.15) * Math.PI * 0.62)), 0.02], m, nd, { up: out });
      sweep('bowtail', [c, add(c, add(mul(s, k * w * 0.3), [out[0] * 0.03, out[1] * 0.03, -w * tail * 0.5])), add(c, add(mul(s, k * w * 0.48), [out[0] * 0.02, out[1] * 0.02, -w * tail]))], t => [lerp(w * 0.1, w * 0.2, t), 0.012], m, nd, { up: out }); }
    bead('bowknot', add(c, mul(out, 0.012)), out, w * 0.2, w * 0.2, 0.035, m, nd, W); };
  return { mat, flat, node, put, shape, body, patch, disc, sweep, blob, bead, bow, W };
}

function figure(K, who, o = {}) {
  const M = maker(K, who), { mat, flat, node, shape, body, patch, disc, sweep, blob, bead, bow } = M;
  const phase = (o.phase ?? { granny: 0.1, shopkeeper: 0.45, kid: 0.75, tall: 0.3 }[who]) || 0;
  const root = node(who, null, [0, 0, 0]), idle = node('idle', root, [0, 0, 0]);
  const skin = mat('skin'), dark = flat('#3A2450'), blush = flat('#FF8F86');
  const F = { granny: { hip: [-0.02, 0, 0.56], neck: [0.08, 0, 0.94], head: [0.12, 0, 1.115], r: [0.2, 0.212, 0.19], pitch: [0.14, -0.62], lean: [0.02, -0.16] },
    shopkeeper: { hip: [0, 0, 0.52], neck: [0, 0, 1.2], head: [0.04, 0, 1.4], r: [0.215, 0.232, 0.212], pitch: [0.05, -0.66], lean: [0, -0.13] },
    kid: { hip: [0, 0, 0.36], neck: [0, 0, 0.635], head: [0.02, 0, 0.8], r: [0.19, 0.205, 0.18], pitch: [0.04, -0.6], lean: [0, -0.14] },
    tall: { hip: [0, 0, 0.92], neck: [0.0, 0, 1.6], head: [0.03, 0, 1.785], r: [0.18, 0.18, 0.198], pitch: [0.16, -0.68], lean: [0.03, -0.12] } }[who];
  const hips = node('hips', idle, F.hip), chest = node('chest', hips, F.hip), neck = node('neck', chest, F.neck), head = node('head', neck, F.neck);
  const H = (az, el, off = 0) => { const d = dirOf(az, el); return add(F.head, d.map((x, i) => x * (F.r[i] + off))); };
  // ---- head shared by everybody
  blob('skull', F.head, F.r, skin, head);
  const mouthN = node('mouth', head, H(0, -27, -0.002)), eyesN = node('eyes', head, H(0, -4, 0));
  const ey = who === 'kid' ? 0.026 : 0.021;
  for (const s of [-1, 1]) { const az = 24 * s, el = -5;
    if (who === 'granny') { sweep('eye', [H(az - 8, el - 3, 0.004), H(az, el + 3, 0.006), H(az + 8, el - 3, 0.004)], 0.007, dark, eyesN, { ink: 0 }); }
    else { bead('eye', H(az, el, 0.001), dirOf(az, el), ey * 0.8, ey * 1.15, 0.01, dark, eyesN); bead('glint', H(az - 2, el + 3, 0.011), dirOf(az, el), ey * 0.26, ey * 0.3, 0.004, flat('#FFFFFF'), eyesN); }
    bead('blush', H(az * 1.75, -20, -0.001), dirOf(az * 1.75, -20), 0.034, 0.021, 0.005, blush, head);
    if (who !== 'kid') { blob('ear', H(94 * s, -8, 0.006), [0.03, 0.022, 0.042], skin, head, { seg: 16, rings: 10 }); } }
  bead('mouth', H(0, -27, 0), dirOf(0, -20), 0.02, 0.026, 0.008, flat('#A3345A'), mouthN);
  blob('nose', H(0, -13, 0.004), [0.014, 0.017, 0.013], skin, head, { seg: 14, rings: 8, ink: 0 });
  const hair = (m, o2) => blob('hair', F.head, (az, el) => { const a = Math.abs(az), front = Math.max(ss(o2.az - 7, o2.az + 7, a), ss(-6, 6, el - (o2.h + (o2.part || 0) * Math.cos(az * R * (o2.k || 3))))); const k = front * ss(o2.nape - 8, o2.nape + 8, el + (o2.jag || 0) * Math.abs(Math.sin(az * R * 5))); return F.r.map(x => x * lerp(0.93, o2.fat || 1.085, k)); }, m, head, { seg: 72, rings: 44 });
  const L = {}; // arms: {S, H(v,f), pole(v), r, sleeve, L1, L2}
  const arm = (side, a) => { const up = node('upper' + side, chest, a.S), fo = node('fore' + side, chest, a.S), ha = node('hand' + side, chest, a.S);
    const z = node; const Z = { e: up.e, p: [0, 0, 0] }, Zf = { e: fo.e, p: [0, 0, 0] }, Zh = { e: ha.e, p: [0, 0, 0] };
    sweep('upper' + side, [[0, 0, 0], [0, 0, a.L1]], [a.r[0], a.r[1]], a.mUp, Z, { up: [1, 0, 0] });
    sweep('fore' + side, [[0, 0, 0], [0, 0, a.L2 - a.r[2] - 0.022]], [a.r[1] * (a.puff || 0.98), a.r[2]], a.mFo, Zf, { up: [1, 0, 0] });
    if (a.cuff) sweep('cuff' + side, [[0, 0, a.L2 * a.cuff[0]], [0, 0, a.L2 * a.cuff[1]]], a.cuff[2], a.mCuff, Zf, { up: [1, 0, 0], round: false });
    blob('hand' + side, [0, 0, 0], a.hand || [0.045, 0.045, 0.05], skin, Zh, { seg: 20, rings: 12 }); L[side] = { ...a, up, fo, ha, Zh }; return Zh; };
  const shoe = (x, y, m, sole, l = 0.13, w = 0.062, h = 0.06, nd = idle) => { blob('shoe', [x + 0.035, y, h * 0.62], [l, w, h], m, nd, { seg: 24, rings: 14 }); if (sole) sweep('sole', [[x + 0.035 - l * 0.8, y, 0.014], [x + 0.035 + l * 0.8, y, 0.014]], t => [w * (0.62 + 0.36 * Math.sin(Math.PI * (0.12 + 0.76 * t))), 0.014], sole, nd, { up: [0, 0, 1] }); };
  const extra = []; // functions (v, f) -> [[ob, path, value], ...]
  let tip = 0;

  if (who === 'granny') {
    const kim = mat('kimono'), sm = mat('smock'), sil = mat('silver'), dot1 = flat('#FFE9C9');
    const S = shape([[0.045, 0.185, 0.215, 0], [0.12, 0.205, 0.24, 0], [0.34, 0.2, 0.238, -0.01], [0.56, 0.185, 0.222, -0.03], [0.7, 0.192, 0.228, -0.02], [0.82, 0.17, 0.212, 0.02], [0.9, 0.118, 0.152, 0.06], [0.96, 0.06, 0.07, 0.085]]);
    body('robe', S, 0.045, 0.62, kim, idle, { fold: 0.012, folds: 11 }); body('top', S, 0.5, 0.96, kim, chest);
    for (const [z, a] of [[0.1, 180], [0.13, 150], [0.12, 212], [0.24, 168], [0.25, 196], [0.36, 182], [0.12, 115], [0.12, 245], [0.11, 80], [0.12, 40], [0.1, 0], [0.12, 320], [0.12, 283]]) disc('dot', S, z, a, 0.022, dot1, idle, 0.017, 0.28);
    patch('smockLow', S, 0.17, 0.6, -152, 152, 0.012, 0.014, sm, idle, { flare: 0.022, nu: 48 }); patch('smockTop', S, 0.5, u => 0.925 - 0.15 * Math.exp(-(((u - 0.5) / 0.1) ** 2)), t => lerp(-152, -164, t), t => lerp(152, 164, t), 0.012, 0.014, sm, chest, { nu: 48 });
    patch('collar', S, 0.885, 0.95, -178, 178, 0.004, 0.018, mat('teal'), chest, { nu: 40, nv: 4 }); for (const s of [-1, 1]) sweep('lapel', [S(0.93, 62 * s, 0.014), S(0.875, 26 * s, 0.014), S(0.775, -7 * s, s > 0 ? 0.012 : 0.006)], () => [0.019, 0.008], mat('sock'), chest, { up: [1, 0, 0.3], ink: 0.006 });
    for (const s of [-1, 1]) { patch('pocket', S, 0.3, 0.44, 22 * s - 17, 22 * s + 17, 0.036, 0.008, mat('teal'), idle, { nv: 6, nu: 8 }); disc('pflower', S, 0.368, 22 * s, 0.036, dot1, idle, 0.05, 0.3); }
    patch('sash', S, 0.53, 0.59, -178, 178, 0.024, 0.012, mat('teal'), idle, { nu: 48, nv: 4 }); bow(S(0.565, 180, 0.045), [-1, 0, 0], 0.13, mat('teal'), idle, 1.5);
    for (const s of [-1, 1]) { shoe(0.03, 0.085 * s, mat('sock'), mat('coral'), 0.115, 0.058, 0.055); }
    hair(sil, { az: 72, h: 30, part: -9, k: 2.4, nape: -44 }); const b = add(F.head, [-0.165, 0, 0.17]); blob('bun', b, (az, el) => 0.098 * (1 + 0.035 * Math.cos(5 * (az + el) * R)), sil, head); sweep('bunband', Array.from({ length: 13 }, (_, i) => { const a = i / 12 * 2 * Math.PI, u = [0.7, 0, 0.71], w = [0, 1, 0]; return add(add(F.head, [-0.112, 0, 0.115]), add(mul(u, 0.078 * Math.cos(a)), mul(w, 0.078 * Math.sin(a)))); }), 0.016, mat('coral'), head, { up: [-0.7, 0, 0.7] });
    sweep('pin', [add(b, [0.02, 0.15, 0.06]), add(b, [-0.01, -0.13, -0.03])], 0.009, mat('straw'), head); blob('pinball', add(b, [0.022, 0.16, 0.063]), 0.026, mat('coral'), head, { seg: 18, rings: 10 });
    for (const s of [-1, 1]) sweep('glass', Array.from({ length: 17 }, (_, i) => { const a = i / 16 * 2 * Math.PI; return H(24 * s + 13.5 * Math.cos(a), -5 + 14 * Math.sin(a), 0.014); }), 0.0055, mat('coral'), head, { ink: 0, up: [1, 0, 0] });
    const a = { r: [0.066, 0.07, 0.05], mUp: sm, mFo: sm, puff: 1.12, L1: 0.2, L2: 0.2, cuff: [0.6, 0.76, 0.056], mCuff: kim, hand: [0.046, 0.046, 0.052] };
    arm('L', { ...a, S: [0.02, 0.185, 0.815], H: () => [-0.275, 0.045, 0.56], pole: () => [-0.3, 1, 0.1], rot: () => [0, 0, 0] });
    const brow = add(H(-34, 17, 0.03), [0.03, -0.01, 0]);
    arm('R', { ...a, S: [0.02, -0.185, 0.815], H: (v, f, p) => add(lerp([-0.28, -0.03, 0.59], rotY(brow, F.neck, p), v), mul([0.1, -0.24, 0], Math.sin(Math.PI * Math.min(1, Math.max(0, v))))), pole: v => lerp([-0.3, -1, 0.1], [-0.1, -1, -0.5], v), rot: v => [0, lerp(0, 0.9, v), 0] });
    // round paper fan behind her back
    const fan = node('fan', { e: L.L.ha.e, p: [0, 0, 0] }, [0, 0, 0]), Z = { e: fan.e, p: [0, 0, 0] }; const face = (r, x, m, ink) => { const N = 28, v = [], f = []; for (const xx of [x - 0.007, x + 0.007]) for (let j = 0; j < N; j++) { const t = 2 * Math.PI * j / N; v.push([xx, r * 1.05 * Math.sin(t), 0.215 + r * Math.cos(t)]); } f.push(Array.from({ length: N }, (_, j) => j)); f.push(Array.from({ length: N }, (_, j) => 2 * N - 1 - j)); for (let j = 0; j < N; j++) f.push([j, N + j, N + (j + 1) % N, (j + 1) % N]); return M.put('fan', v, f, m, Z, ink); };
    sweep('fanstick', [[0, 0, -0.06], [0, 0, 0.2]], 0.01, mat('wood'), Z); face(0.125, 0, mat('straw'), 0.01); face(0.066, -0.008, mat('coral'), 0);
    fan.e.location = [-0.03, 0.01, 0]; K.key(fan.e, 'rotation_euler', wave(26, phase, s => [0.62 + 0.16 * s, -0.12, 0]));
  }
  if (who === 'shopkeeper') {
    const sh = mat('shirt'), ap = mat('indigo'), tr = mat('plum');
    const S = shape([[0.4, 0.17, 0.21, 0], [0.5, 0.25, 0.292, 0.015], [0.66, 0.298, 0.335, 0.045], [0.84, 0.288, 0.332, 0.035], [1.0, 0.245, 0.312, 0.0], [1.11, 0.185, 0.262, -0.005], [1.185, 0.1, 0.13, 0], [1.24, 0.07, 0.08, 0]]);
    body('trunk', S, 0.4, 0.62, tr, idle); body('shirt', S, 0.53, 1.2, sh, chest);
    for (const s of [-1, 1]) { sweep('leg', [[0, 0.125 * s, 0.5], [0.0, 0.135 * s, 0.28], [0, 0.135 * s, 0.13]], [0.125, 0.11, 0.092], tr, idle); sweep('ankle', [[0, 0.135 * s, 0.14], [0, 0.135 * s, 0.07]], 0.05, skin, idle); shoe(0, 0.135 * s, skin, mat('wood'), 0.12, 0.062, 0.055); }
    patch('apronLow', S, u => 0.29 + 0.05 * Math.abs(u - 0.5), 0.72, -112, 112, 0.012, 0.016, ap, idle, { nu: 44, flare: 0.0 }); patch('bib', S, 0.6, 1.04, t => lerp(-108, -34, ss(0.1, 0.9, t)), t => lerp(108, 34, ss(0.1, 0.9, t)), 0.012, 0.014, ap, chest, { nu: 40 });
    disc('mark', S, 0.86, 0, 0.09, flat('#FFF3D6'), chest, 0.034); disc('mark2', S, 0.86, 0, 0.055, flat('#FF6B57'), chest, 0.038, 0.25);
    patch('tie', S, 0.665, 0.715, -178, 178, 0.018, 0.016, ap, chest, { nu: 48, nv: 4 }); bow(S(0.69, 180, 0.045), [-1, 0, 0], 0.15, ap, chest, 1.4);
    for (const s of [-1, 1]) { const P = [[0.7, 180 - 62 * s], [0.84, 180 - 34 * s], [0.97, 180], [1.07, 180 + 34 * s], [1.135, 180 + 72 * s], [1.08, 180 + 125 * s]]; sweep('strap', P.map(q => S(q[0], q[1], 0.012 + (s > 0 ? 0.006 : 0))), () => [0.03, 0.012], ap, chest, { up: P.map(q => add(S.n(q[0], q[1]), [0, 0, 0.5 * ss(1, 1.12, q[0])])), n: 40 }); }
    patch('collar', S, 1.15, 1.215, -165, 165, 0.004, 0.018, sh, chest, { nu: 32, nv: 4 });
    { const y = 0.19, m = mat('coral'); sweep('towel', [[-0.235, y + 0.02, 0.82], [-0.225, y, 0.98], [-0.13, y - 0.005, 1.135], [0.0, y, 1.165], [0.13, y, 1.115], [0.235, y + 0.01, 0.95]], () => [0.068, 0.017], m, chest, { up: [[-1, 0, 0.05], [-1, 0, 0.3], [-0.6, 0, 1], [0, 0, 1], [0.6, 0, 1], [1, 0, 0.2]], n: 36, round: false }); sweep('towelstripe', [[-0.258, y - 0.045, 0.86], [-0.258, y + 0.085, 0.862]], () => [0.012, 0.006], flat('#FFF3D6'), chest, { up: [-1, 0, 0], ink: 0 }); }
    hair(mat('hair'), { az: 82, h: 34, nape: -30, fat: 1.06, jag: 7 });
    bead('bald', H(180, 80, 0.012), dirOf(180, 80), 0.075, 0.066, 0.014, skin, head, 0.006); for (const s of [-1, 0, 1]) sweep('lasthair', [H(180 + 8 * s, 80, 0.022), H(180 + 30 * s, 79, 0.045), H(180 + 60 * s, 77, 0.055)], 0.0045, dark, head, { ink: 0 });
    const band = Array.from({ length: 41 }, (_, i) => { const az = 360 * i / 40; return H(az, 24 - 6 * Math.cos((az - 180) * R), 0.02); }); sweep('band', band, t => 0.026 * (1 + 0.16 * Math.sin(t * 2 * Math.PI * 13)), mat('sock'), head, { n: 160 });
    bead('bandknot', H(180, 18, 0.045), [-1, 0, 0.2], 0.042, 0.04, 0.035, mat('sock'), head, M.W); for (const s of [-1, 1]) sweep('bandtail', [H(180, 18, 0.05), add(H(180, 16, 0.07), [-0.02, 0.07 * s, 0.03]), add(H(180, 10, 0.07), [-0.03, 0.13 * s, 0.0 - 0.03 * s])], t => [0.012 + 0.022 * t, 0.011], mat('sock'), head, { up: [-1, 0, 0] });
    for (const s of [-1, 1]) sweep('brow', [H(16 * s, 10, 0.004), H(24 * s, 13, 0.006), H(33 * s, 10, 0.004)], 0.0085, mat('hair'), head, { ink: 0 }); sweep('tash', [H(-13, -20, 0.006), H(-6, -17.5, 0.012), H(0, -19, 0.012), H(6, -17.5, 0.012), H(13, -20, 0.006)], t => 0.004 + 0.011 * Math.sin(Math.PI * t), mat('hair'), head, { ink: 0 });
    const a = { r: [0.095, 0.088, 0.05], mUp: sh, mFo: skin, puff: 0.64, L1: 0.24, L2: 0.27, cuff: [-0.02, 0.24, 0.086], mCuff: sh, hand: [0.056, 0.056, 0.06] };
    arm('L', { ...a, S: [-0.01, 0.275, 1.04], H: () => [0.0, 0.36, 0.72], pole: () => [-0.45, 1, 0.1], rot: () => [0, 0, 0] });
    const itch = add(H(-138, 34, 0.035), [0, 0, 0]);
    arm('R', { ...a, S: [-0.01, -0.275, 1.04], H: (v, f, p) => { const w = ss(0.6, 1, v); return add(lerp([0.03, -0.4, 0.62], add(rotY(itch, F.neck, p), [0, 0.02 * w * Math.sin(f * 0.95), 0.018 * w * Math.cos(f * 0.95)]), v), mul([-0.05, -0.2, 0], Math.sin(Math.PI * Math.min(1, Math.max(0, v))))); }, pole: v => lerp([-0.6, -1, 0], [-0.1, -1, 0.1], v), rot: () => [0, 0, 0] });
  }
  if (who === 'kid') {
    const te = mat('tee'), so = mat('shorts'), hm = mat('hat'), bg = mat('bag'), hr = mat('hair');
    const S = shape([[0.27, 0.12, 0.145, 0], [0.33, 0.142, 0.17, 0.005], [0.43, 0.14, 0.165, 0.01], [0.54, 0.118, 0.15, 0.0], [0.61, 0.08, 0.1, 0], [0.66, 0.05, 0.055, 0]]);
    body('hips', S, 0.27, 0.4, so, idle); body('tee', S, 0.355, 0.65, te, chest); for (const z of [0.4, 0.465, 0.53]) patch('stripe', S, z, z + 0.026, -179, 179, 0.0, 0.006, mat('sock'), chest, { nu: 40, nv: 2, ink: 0 });
    for (const s of [-1, 1]) { sweep('short', [[0, 0.075 * s, 0.33], [0, 0.085 * s, 0.215]], [0.075, 0.083], so, idle, { round: false }); const ft = node('foot' + s, idle, [0.1, 0.085 * s, 0.0]);
      sweep('leg', [[0, 0.083 * s, 0.26], [0, 0.083 * s, 0.13]], 0.042, skin, idle); sweep('sock', [[0, 0.083 * s, 0.16], [0, 0.083 * s, 0.105]], 0.046, mat('sock'), idle); shoe(-0.005, 0.085 * s, mat('coral'), mat('sock'), 0.088, 0.055, 0.052, ft); extra.push(v => [[ft.e, 'rotation_euler', [0, 0.42 * Math.max(0, v), 0]], [ft.e, 'location', add(ft.p, [0, 0, -0.045 * Math.max(0, v)])]]); }
    tip = 0.045;
    // school bag
    { const m = [-0.215, 0, 0.475], b = K.box('kid_bag', 0.17, 0.27, 0.27, bg, chest.e, 0.05); b.location = sub(m, chest.p); b.data.shade_smooth(); K.ink(b, 0.011);
      const fl = K.box('kid_flap', 0.03, 0.262, 0.2, bg, chest.e, 0.014); fl.location = sub([-0.305, 0, 0.505], chest.p); fl.data.shade_smooth(); K.ink(fl, 0.009);
      const lid = K.box('kid_lid', 0.19, 0.262, 0.03, bg, chest.e, 0.014); lid.location = sub([-0.215, 0, 0.608], chest.p); K.ink(lid, 0.009);
      for (const y of [-0.07, 0.07]) { sweep('bagstrap', [[-0.326, y, 0.58], [-0.328, y, 0.395]], () => [0.013, 0.006], mat('leather'), chest, { up: [-1, 0, 0], ink: 0.006 }); bead('buckle', [-0.332, y, 0.43], [-1, 0, 0], 0.017, 0.017, 0.008, mat('straw'), chest, 0.005); }
      for (const s of [-1, 1]) sweep('shoulder', [[-0.13, 0.085 * s, 0.6], [-0.03, 0.095 * s, 0.63], [0.09, 0.09 * s, 0.575], [0.145, 0.09 * s, 0.47], [0.1, 0.12 * s, 0.38], [-0.1, 0.14 * s, 0.37]], () => [0.02, 0.01], bg, chest, { up: [[0, 0, 1], [0, 0, 1], [1, 0, 0.6], [1, 0, 0], [1, 0.4 * s, -0.4], [0, s, 0]], n: 30 });
      const ch = node('charm', chest, [-0.22, -0.145, 0.44]); sweep('charmstring', [[-0.22, -0.145, 0.44], [-0.22, -0.158, 0.38]], 0.005, dark, ch, { ink: 0 }); blob('charm', [-0.22, -0.162, 0.35], [0.03, 0.03, 0.033], hm, ch, { seg: 18, rings: 12 }); K.key(ch.e, 'rotation_euler', wave(17, phase, s => [0.1, 0.32 * s, 0])); }
    hair(hr, { az: 64, h: 14, nape: -46, fat: 1.1, jag: 9 });
    const hat = node('hat', head, add(F.head, [-0.02, 0, 0.06])), hc = add(F.head, [-0.022, 0, 0.066]);
    const HS = shape([[hc[2] - 0.035, 0.31, 0.325, hc[0]], [hc[2] - 0.012, 0.275, 0.29, hc[0]], [hc[2] + 0.012, 0.226, 0.241, hc[0]], [hc[2] + 0.06, 0.216, 0.231, hc[0]], [hc[2] + 0.12, 0.185, 0.198, hc[0]], [hc[2] + 0.165, 0.12, 0.13, hc[0]], [hc[2] + 0.188, 0.03, 0.03, hc[0]]]);
    body('hat', HS, hc[2] - 0.035, hc[2] + 0.188, hm, hat, { n: 34 }); patch('ribbon', HS, hc[2] + 0.02, hc[2] + 0.062, -179.5, 179.5, 0.001, 0.008, mat('coral'), hat, { nu: 48, nv: 3, ink: 0.007 }); blob('button', [hc[0], 0, hc[2] + 0.193], [0.022, 0.022, 0.014], hm, hat, { seg: 16, rings: 8 });
    for (const s of [-1, 1]) sweep('hatband', [add(hc, [-0.215, 0.012 * s, 0.03]), add(hc, [-0.27, 0.045 * s, 0.0]), add(hc, [-0.32, 0.055 * s, -0.075])], t => [0.012 + 0.012 * t, 0.006], mat('coral'), hat, { up: [-1, 0, 0.4], ink: 0.007 });
    const a = { r: [0.052, 0.046, 0.036], mUp: te, mFo: skin, puff: 0.86, L1: 0.13, L2: 0.14, cuff: [-0.02, 0.1, 0.05], mCuff: te, hand: [0.04, 0.04, 0.043] };
    arm('L', { ...a, S: [0.0, 0.135, 0.565], H: (v, f, p) => lerp([0.09, 0.2, 0.36], [0.02, 0.27, 0.45], v), pole: () => [-0.4, 1, -0.2], rot: () => [0, 0, 0] });
    const h = arm('R', { ...a, S: [0.0, -0.135, 0.565], H: v => lerp([0.13, -0.26, 0.52], [0.05, -0.27, 0.8], v), pole: () => [-0.2, -1, -0.5], rot: v => [lerp(0.62, 0.36, v), lerp(0.28, 0.1, v), 0] });
    // lantern on a bamboo stick; hang node stays upright, swing node swings
    const st = 0.4, hang = node('hang', h, [0, 0, st]), sw = node('swing', hang, [0, 0, st]), Q = { e: sw.e, p: [0, 0, 0] };
    sweep('stick', [[0, 0, -0.07], [0, 0, 0.17], [0, 0, st + 0.015]], [0.013, 0.012, 0.01], mat('straw'), h);
    sweep('string', [[0, 0, 0], [0, 0, -0.07]], 0.004, dark, Q, { ink: 0 }); const lc = -0.215, LS = shape([[lc - 0.115, 0.05, 0.05, 0], [lc - 0.105, 0.075, 0.075, 0], [lc - 0.06, 0.122, 0.122, 0], [lc, 0.138, 0.138, 0], [lc + 0.06, 0.122, 0.122, 0], [lc + 0.105, 0.075, 0.075, 0], [lc + 0.115, 0.05, 0.05, 0]]);
    { const N = 56, seg = 40, rings = []; for (let i = 0; i <= N; i++) { const z = lerp(lc - 0.115, lc + 0.115, i / N); rings.push(Array.from({ length: seg }, (_, j) => LS(z, 360 * j / seg, -0.007 * Math.abs(Math.cos(i / N * Math.PI * 7)) ** 6))); } const v = rings.flat(), f = []; for (let i = 0; i < N; i++) for (let j = 0; j < seg; j++) f.push([i * seg + j, i * seg + (j + 1) % seg, (i + 1) * seg + (j + 1) % seg, (i + 1) * seg + j]); const pl = M.put('paper', v, f, paper(K), Q, 0.009); pl.visible_shadow = false; }
    for (const [z, r] of [[lc + 0.112, 0.056], [lc - 0.132, 0.056]]) sweep('cap', [[0, 0, z], [0, 0, z + 0.022]], r, mat('coral'), Q, { round: false, up: [1, 0, 0] }); sweep('tassel', [[0, 0, lc - 0.13], [0, 0, lc - 0.215]], [0.006, 0.02], mat('coral'), Q, { up: [1, 0, 0] });
    for (const az of [0, 120, 240]) disc('lmark', LS, lc, az + 60, 0.042, flat('#FF6A4A'), Q, 0.004, 0.3);
    const lt = K.lamp('kid_lantern', [0, 0, lc], { energy: o.lantern ?? 7, color: '#FFB25C', size: 0.12 }, sw.e); lt.data.use_shadow = false; L.R.hang = hang; K.key(sw.e, 'rotation_euler', wave(21, phase, (s, i) => [0.2 * s, 0.1 * Math.cos(i * 1.3), 0]));
  }
  if (who === 'tall') {
    const su = mat('suit'), tr = mat('trouser'), stw = mat('straw');
    const S = shape([[0.6, 0.158, 0.198, -0.01], [0.75, 0.142, 0.182, 0], [0.95, 0.118, 0.15, 0], [1.15, 0.122, 0.165, 0], [1.35, 0.12, 0.188, -0.01], [1.46, 0.098, 0.172, -0.005], [1.53, 0.06, 0.085, 0], [1.56, 0.05, 0.058, 0]]);
    body('coat', S, 0.6, 0.99, su, idle, { fold: 0.006, folds: 6 }); body('coatTop', S, 0.86, 1.555, su, chest); sweep('throat', [[0, 0, 1.5], [0.005, 0, 1.68]], [0.05, 0.046], skin, chest, { up: [1, 0, 0] });
    patch('belt', S, 0.925, 0.968, 128, 232, 0.004, 0.012, su, idle, { nu: 20, nv: 3 }); for (const a of [140, 220]) bead('btn', S(0.947, a, 0.02), S.n(0, a), 0.014, 0.014, 0.008, stw, idle, 0.005); sweep('vent', [S(0.612, 180, 0.012), S(0.76, 180, 0.004), S(0.9, 180, 0.004)], 0.0055, dark, idle, { ink: 0 });
    patch('shirtcollar', S, 1.525, 1.585, -172, 172, 0.012, 0.012, mat('sock'), chest, { nu: 32, nv: 4 }); bow([0.075, 0, 1.52], [1, 0, 0.1], 0.06, mat('coral'), chest, 0.5);
    for (const s of [-1, 1]) { sweep('leg', [[0, 0.075 * s, 0.75], [0.015, 0.08 * s, 0.42], [0, 0.082 * s, 0.1]], [0.075, 0.058, 0.055], tr, idle); sweep('sock', [[0, 0.082 * s, 0.12], [0, 0.082 * s, 0.06]], 0.036, mat('coral'), idle); shoe(0.02, 0.085 * s, mat('leather'), null, 0.14, 0.055, 0.055); }
    hair(mat(['#A85B4A', '#5E2F55']), { az: 84, h: 30, nape: -34, fat: 1.08, jag: 10 });
    const p0 = add(F.head, [-0.01, 0, 0.1]), hat = node('hat', head, add(p0, [-0.12, 0, 0.02])), hz = p0[2];
    const HS = shape([[hz, 0.262, 0.272, p0[0]], [hz + 0.008, 0.268, 0.278, p0[0]], [hz + 0.024, 0.262, 0.272, p0[0]], [hz + 0.03, 0.168, 0.174, p0[0]], [hz + 0.05, 0.16, 0.166, p0[0]], [hz + 0.118, 0.156, 0.162, p0[0]], [hz + 0.13, 0.142, 0.148, p0[0]], [hz + 0.134, 0.06, 0.06, p0[0]]]);
    body('boater', HS, hz, hz + 0.134, stw, hat, { n: 40 }); patch('hatribbon', HS, hz + 0.036, hz + 0.082, -179.5, 179.5, 0.001, 0.007, mat('coral'), hat, { nu: 48, nv: 3, ink: 0.007 });
    extra.push((v, f, V) => { const s = Math.max(0, V(f - 4)); return [[hat.e, 'rotation_euler', [0.0, -0.34 * s, 0]], [hat.e, 'location', add(sub(hat.p, head.p), [-0.05 * s, 0, -0.012 * s])]]; });
    for (const s of [-1, 1]) sweep('brow', [H(15 * s, 12, 0.004), H(24 * s, 16, 0.006), H(34 * s, 12, 0.004)], 0.006, mat(['#A85B4A', '#5E2F55']), head, { ink: 0 });
    const a = { r: [0.056, 0.05, 0.047], mUp: su, mFo: su, puff: 1, L1: 0.31, L2: 0.31, cuff: [0.8, 0.88, 0.046], mCuff: mat('sock'), hand: [0.046, 0.046, 0.056] };
    const h = arm('L', { ...a, S: [-0.005, 0.18, 1.42], H: v => lerp([0.05, 0.27, 0.84], [0.0, 0.29, 0.86], v), pole: () => [-1, 0.4, 0], rot: () => [0, 0, 0] });
    { const c = node('case', h, [0, 0, 0]), Z = { e: c.e, p: [0, 0, 0] }; const b = K.box('tall_case', 0.36, 0.1, 0.25, mat('leather'), c.e, 0.03); b.location = [0, 0, -0.19]; K.ink(b, 0.011); sweep('handle', [[-0.06, 0, -0.06], [-0.045, 0, -0.012], [0.045, 0, -0.012], [0.06, 0, -0.06]], 0.011, mat('leather'), Z); for (const x of [-0.1, 0.1]) { const q = K.box('tall_clasp', 0.045, 0.108, 0.05, stw, c.e, 0.008); q.location = [x, 0, -0.1]; } K.key(c.e, 'rotation_euler', wave(24, phase, s => [0.03 * s, 0.09 * s, 0.12])); }
    const grip = add(p0, [-0.03, -0.15, 0.135]);
    arm('R', { ...a, S: [-0.005, -0.18, 1.42], H: (v, f, p) => add(lerp([0.06, -0.26, 0.84], rotY(grip, F.neck, p - 0.12 * v), v), mul([0.1, -0.24, 0], Math.sin(Math.PI * Math.min(1, Math.max(0, v))))), pole: v => lerp([-1, -0.4, 0], [-0.1, -1, 0.05], v), rot: () => [0, 0, 0] });
  }

  // ---- idle: breathing and a slow weight shift, always on
  K.key(idle.e, 'rotation_euler', wave(who === 'kid' ? 19 : 31, phase, (s, i) => [0.022 * s * (who === 'kid' ? 1.7 : 1), 0.008 * Math.cos(i * 2.1), 0]));
  K.key(hips.e, 'scale', wave(23, phase + 0.3, s => [1 - 0.006 * s, 1 - 0.006 * s, 1 + 0.012 * s]));
  { const rows = [[1, [1, 1, 1]]]; for (let f = 20 + Math.round(phase * 40), i = 0; f < 1200; f += 58 + (i * 37) % 41, i++) rows.push([f, [1, 1, 1]], [f + 2, [1, 1, 0.12]], [f + 4, [1, 1, 1]]); if (who !== 'granny') K.key(eyesN.e, 'scale', rows, 'LINEAR'); }

  // ---- lookUp: everything below is rebaked on each call, one key per frame through the moves
  const rows = [], yaws = [];
  const curve = list => f => { if (!list.length) return 0; let x = list[0][1]; for (let i = 1; i < list.length; i++) { const [f0, a] = list[i - 1], [f1, b] = list[i]; if (f >= f1) x = b; else if (f > f0) { x = lerp(a, b, ss(0, 1, (f - f0) / (f1 - f0))); break; } else break; }
    for (let i = 1; i < list.length; i++) { const t = f - list[i][0]; if (t > 0) x += (list[i][1] - list[i - 1][1]) * 0.1 * Math.exp(-t / 6) * Math.sin(t * 0.52); } return x; };
  const quat = d => { const q = K.Vector(d).to_track_quat('Z', 'Y'); return [q.w, q.x, q.y, q.z]; };
  function pose(f) { const V = curve(rows), v = V(f), vb = V(f - 2), vq = V(f - 1), va = vq > 1 ? 1 + (vq - 1) * 0.3 : vq < 0 ? vq * 0.3 : vq, out = [], pitch = lerp(F.pitch[0], F.pitch[1], v);
    out.push([head.e, 'rotation_euler', [0, pitch, 0]], [chest.e, 'rotation_euler', [0, lerp(F.lean[0], F.lean[1], vb), 0]], [neck.e, 'rotation_euler', [0, 0, curve(yaws)(f)]], [mouthN.e, 'scale', [1, lerp(1.1, 0.95, v), lerp(0.22, 1.1, Math.max(0, v))]]);
    if (tip) out.push([idle.e, 'location', [0, 0, tip * Math.max(0, v)]]);
    for (const k of Object.keys(L)) { const a = L[k], S = a.S, h = a.H(va, f, lerp(F.pitch[0], F.pitch[1], va)), dv = sub(h, S), d = Math.max(0.03, len(dv)), n = mul(dv, 1 / d); let l1 = a.L1, l2 = a.L2; const m = 0.985 * (l1 + l2), st = d > m ? d / m : 1; l1 *= st; l2 *= st;
      const x = Math.min(l1, Math.max(-l1, (l1 * l1 - l2 * l2 + d * d) / (2 * d))), y = Math.sqrt(Math.max(0, l1 * l1 - x * x)), po = a.pole(va), pp = norm(sub(po, mul(n, dot(po, n)))), E = add(S, add(mul(n, x), mul(pp, y))), e1 = sub(E, S), e2 = sub(h, E);
      out.push([a.up.e, 'rotation_quaternion', quat(e1)], [a.up.e, 'scale', [1, 1, st]], [a.fo.e, 'location', sub(E, chest.p)], [a.fo.e, 'rotation_quaternion', quat(e2)], [a.fo.e, 'scale', [1, 1, len(e2) / a.L2]], [a.ha.e, 'location', sub(h, chest.p)]);
      const r = a.rot(va); out.push([a.ha.e, 'rotation_euler', r]); if (a.hang) { a.hang.e.rotation_mode = 'ZYX'; out.push([a.hang.e, 'rotation_euler', r.map(q => -q)]); } }
    for (const x of extra) out.push(...x(v, f, V)); return out; }
  for (const k of Object.keys(L)) for (const q of [L[k].up, L[k].fo]) q.e.rotation_mode = 'QUATERNION';
  const idleKeep = new Set([idle.e.name]);
  function bake() { const T = new Set([1]); for (const list of [rows, yaws]) list.forEach(([f, v], i) => { T.add(f); if (i && v !== list[i - 1][1]) { for (let q = list[i - 1][0]; q <= f + 26; q++) T.add(q); } });
    if (who === 'shopkeeper' && rows.length && rows[rows.length - 1][1] > 0.5) for (let q = rows[rows.length - 1][0]; q < rows[rows.length - 1][0] + 110; q++) T.add(q);
    const fs_ = [...T].sort((a, b) => a - b), ch = new Map(); for (const f of fs_) for (const [ob, path, val] of pose(f)) { const id = ob.name + '|' + path; if (!ch.has(id)) ch.set(id, { ob, path, rows: [] }); const c = ch.get(id); let q = val; if (path === 'rotation_quaternion' && c.rows.length) { const p = c.rows[c.rows.length - 1][1]; if (p.reduce((s, x, i) => s + x * q[i], 0) < 0) q = q.map(x => -x); } c.rows.push([f, q]); }
    if (fs_.length < 2) { for (const c of ch.values()) c.ob[c.path] = c.rows[0][1]; return; }
    const seen = new Set(); for (const c of ch.values()) { if (!seen.has(c.ob.name) && !idleKeep.has(c.ob.name)) { seen.add(c.ob.name); const ad = c.ob.animation_data; if (ad && ad.action) { const old = ad.action; ad.action = null; K.D.actions.remove(old); } } K.key(c.ob, c.path, c.rows, 'LINEAR'); } }
  const set = (list, f, v) => { const i = list.findIndex(r => r[0] === f); if (i >= 0) list[i][1] = v; else list.push([f, v]); list.sort((a, b) => a[0] - b[0]); bake(); };
  bake();
  return { root: root.e, lookUp: (f, v = 1) => set(rows, f, v), turn: (f, y = 0) => set(yaws, f, y), sockets: { head: head.e }, who };
}
// Extremes of a sine as BEZIER keys, frames -20..1240. fn(sign, index) -> value
function wave(half, phase, fn) { const rows = []; let i = 0; for (let f = -20 - Math.round(phase * 2 * half); f < 1240 + half; f += half, i++) rows.push([f, fn(i % 2 ? 1 : -1, i)]); return rows; }
function paper(K) { const had = K.D.materials.get('kid_paper'); if (had) return had; const m = K.D.materials.new('kid_paper'); m.use_nodes = true; const nt = m.node_tree; nt.nodes.clear(); const lw = nt.nodes.new('ShaderNodeLayerWeight'); lw.inputs.get('Blend').default_value = 0.45;
  const c = K.mixRGB(nt, 'MIX', lw.outputs.get('Facing'), K.hex('#FFF2B4'), K.hex('#FF9A3E')), e = nt.nodes.new('ShaderNodeEmission'); nt.links.new(c, e.inputs.get('Color')); e.inputs.get('Strength').default_value = 1.08; const out = nt.nodes.new('ShaderNodeOutputMaterial'); nt.links.new(e.outputs.get('Emission'), out.inputs.get('Surface')); return m; }

export function build(K, opts = {}) {
  const who = opts.who || 'granny';
  if (who !== 'all') { const g = figure(K, who, opts); if (opts.up !== undefined) g.lookUp(1, opts.up); for (const [f, v] of opts.keys || []) g.lookUp(f, v); return g; }
  const root = K.empty('villagers_all'), members = ['tall', 'granny', 'shopkeeper', 'kid'].map((w, i) => { const g = figure(K, w, opts); g.root.parent = root; g.root.location = [0, (1.5 - i) * 0.95, 0]; return g; });
  const all = { root, members, lookUp: (f, v) => members.forEach(m => m.lookUp(f, v)), turn: (f, y) => members.forEach(m => m.turn(f, y)) }; if (opts.up !== undefined) all.lookUp(1, opts.up); for (const [f, v] of opts.keys || []) all.lookUp(f, v); return all;
}
