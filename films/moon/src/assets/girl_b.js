// Girl, rival design: round cream helmet with painted gold stars, tomato raincoat, mustard rain boots, a striped scarf that trails.
// 1.45 m, origin on the ground, faces +X, her right hand is -Y. In ride/lean/rideHonk the origin is the scooter's origin.
// build(K, opts) -> { root, pose(frame, name, amount=1), look(frame, yaw, pitch), face(frame, name), sockets: {handR, handL, head, back} }
//  names: ride lean stand prod honk tie wave walkA walkB  + extras rideHonk pushA pushB lookUp
//  amount: lean 0 = ride..1 = full tuck; ride 0 = squashed on the seat..1; prod 0 = wound up..1 = thrust; honk 0..1 = press;
//          tie 0 = hands together..1 = tug; wave 0..1 = the two ends of the wave; others blend from stand. One walk step = 0.36 m.
//  look: radians, yaw + = her left (+Y), pitch + = up. face names: calm happy grit oh shut.
//  Hand sockets: +X runs out along the hand (a pole parented to handR points forward in 'prod').
// opts: seat [x,y,z], grips [x,y,z] (left one, mirrored), deck [x,y,z] (left foot) fit another scooter; `pose`, `amount`, `sheet:[..]` for previews.
let UID = 0;
const { sin, cos, PI, hypot, max, min, abs } = Math;
const D2R = PI / 180, lerp = (a, b, t) => a + (b - a) * t, V = {
  add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], mul: (a, s) => [a[0] * s, a[1] * s, a[2] * s],
  dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  len: a => hypot(...a), norm: a => { const l = hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, mix: (a, b, t) => a.map((v, i) => lerp(v, b[i], t)),
};
const rotE = ([rx, ry, rz], [x, y, z]) => { // Euler XYZ: X first, then Y, then Z
  [y, z] = [y * cos(rx) - z * sin(rx), y * sin(rx) + z * cos(rx)]; [x, z] = [x * cos(ry) + z * sin(ry), -x * sin(ry) + z * cos(ry)]; [x, y] = [x * cos(rz) - y * sin(rz), x * sin(rz) + y * cos(rz)]; return [x, y, z]; };
const invE = ([rx, ry, rz], [x, y, z]) => { [x, y] = [x * cos(rz) + y * sin(rz), -x * sin(rz) + y * cos(rz)]; [x, z] = [x * cos(ry) - z * sin(ry), x * sin(ry) + z * cos(ry)]; [y, z] = [y * cos(rx) + z * sin(rx), -y * sin(rx) + z * cos(rx)]; return [x, y, z]; };
const quat = (X, Y, Z) => { const [a, b, c] = X, [d, e, f] = Y, [g, h, i] = Z, t = a + e + i; // columns X,Y,Z -> [w,x,y,z]
  if (t > 0) { const s = 2 * Math.sqrt(t + 1); return [s / 4, (f - h) / s, (g - c) / s, (b - d) / s]; }
  if (a > e && a > i) { const s = 2 * Math.sqrt(1 + a - e - i); return [(f - h) / s, s / 4, (d + b) / s, (g + c) / s]; }
  if (e > i) { const s = 2 * Math.sqrt(1 + e - a - i); return [(g - c) / s, (d + b) / s, s / 4, (h + f) / s]; }
  const s = 2 * Math.sqrt(1 + i - a - e); return [(b - d) / s, (g + c) / s, (h + f) / s, s / 4]; };
const aimQ = (d, up) => { const X = V.norm(d); let Y = V.cross(up, X); if (V.len(Y) < 0.05) Y = V.cross([-1, 0, 0.2], X); Y = V.norm(Y); return quat(X, Y, V.cross(X, Y)); };

export async function build(K, opts = {}) {
  if (opts.sheet) { const root = K.empty('girlB_sheet'), n = opts.cols || 3, yaw = opts.yaw ?? -0.6; let i = 0;
    for (const s of opts.sheet) { const [name, am, ly, lp] = [].concat(s), g = await one(K, { ...opts, pose: name, amount: am }); if (ly !== undefined) g.look(1, ly, lp || 0); K.link(g.root, root); g.root.location = [0, (i % n - (n - 1) / 2) * 1.5, -Math.floor(i / n) * 1.85]; g.root.rotation_euler = [0, 0, yaw]; i++; }
    return { root }; }
  return one(K, opts);
}

async function one(K, opts) {
  const D = K.D, id = `girlB${UID++}_`, root = K.empty(id + 'root');
  const M = {
    coat: K.toon(['#FF5546', '#BE2B63'], { name: 'gb_coat', rim: 0.3, soft: 0.05 }), cream: K.toon(['#FFF3DC', '#DDA5B4'], { name: 'gb_cream', rim: 0.25 }), helmet: K.toon(['#FFF4DE', '#DB9FBB'], { name: 'gb_helmet', rim: 0.3, soft: 0.04 }),
    gold: K.toon(['#FFC32E', '#EC7F3C'], { name: 'gb_gold', rim: 0.2, soft: 0.05 }), skin: K.toon(['#FFDDC2', '#F6A996'], { name: 'gb_skin', rim: 0.2, soft: 0.1, at: 0.2 }), hair: K.toon(['#74405C', '#40214A'], { name: 'gb_hair', rim: 0.35, soft: 0.05 }),
    legs: K.toon(['#5566C4', '#35348A'], { name: 'gb_legs' }), blush: K.toon(['#FF9C8C', '#F07C88'], { name: 'gb_blush', rim: 0, soft: 0.1, at: 0.2 }), ink: K.glowMat('#2E1A40', 1, 'gb_ink'), white: K.glowMat('#FFFFFF', 1, 'gb_white'), tongue: K.glowMat('#FF7F86', 1, 'gb_tongue'),
  };
  const noShadow = ob => { ob.visible_shadow = false; return ob; };
  // ---- shape builders ---------------------------------------------------------------------------------------------------
  const solid = (name, v, f, mat, parent) => { let vol = 0; for (const q of f) for (let i = 1; i < q.length - 1; i++) vol += V.dot(v[q[0]], V.cross(v[q[i]], v[q[i + 1]])); return K.mesh(name, v, vol < 0 ? f.map(q => [...q].reverse()) : f, mat, parent); };
  // closed tube through pts with radii [ra (side), rb (up)]; matOf(ring) picks a material slot
  function loft(name, pts, rad, mats, parent, o = {}) { const seg = o.seg || 14, v = [], f = [], mi = [], n = pts.length;
    for (let i = 0; i < n; i++) { const t = V.norm(V.sub(pts[min(n - 1, i + 1)], pts[max(0, i - 1)])), S = V.norm(V.cross(t, o.up || [0, 0, 1])), U = V.cross(S, t), [a, b] = [].concat(rad[i], rad[i]);
      for (let j = 0; j < seg; j++) { const w = 2 * PI * j / seg, q = V.add(pts[i], V.add(V.mul(S, (Array.isArray(rad[i]) ? rad[i][0] : a) * cos(w)), V.mul(U, (Array.isArray(rad[i]) ? rad[i][1] : a) * sin(w)))); if (o.floor !== undefined) q[2] = max(q[2], o.floor); v.push(q); } }
    for (let i = 0; i < n - 1; i++) for (let j = 0; j < seg; j++) { f.push([i * seg + j, i * seg + (j + 1) % seg, (i + 1) * seg + (j + 1) % seg, (i + 1) * seg + j]); mi.push(o.matOf ? o.matOf(i) : 0); }
    const a = v.length; v.push(pts[0], pts[n - 1]); for (let j = 0; j < seg; j++) { f.push([a, (j + 1) % seg, j]); mi.push(o.matOf ? o.matOf(0) : 0); f.push([a + 1, (n - 1) * seg + j, (n - 1) * seg + (j + 1) % seg]); mi.push(o.matOf ? o.matOf(n - 2) : 0); }
    const list = [].concat(mats), ob = solid(id + name, v, f, list[0], parent); for (const m of list.slice(1)) ob.data.materials.append(m); if (list.length > 1) ob.data.polygons.foreach_set('material_index', mi); return ob; }
  const curve = (pts, n) => { const r = []; for (let i = 0; i <= n; i++) { const t = i / n, [a, b, c] = pts; r.push([0, 1, 2].map(k => (1 - t) ** 2 * a[k] + 2 * t * (1 - t) * b[k] + t * t * c[k])); } return r; };
  const lock = (name, p, r, parent, mat = M.hair, up) => { const n = 9, pts = curve(p, n); return K.ink(loft(name, pts, pts.map((_, i) => { const t = i / n, w = r * (t < 0.45 ? lerp(0.75, 1, t / 0.45) : Math.sqrt(max(0, 1 - ((t - 0.45) / 0.56) ** 2))); return [w, w * 0.62]; }), mat, parent, { seg: 12, up }), 0.008); };
  // flat outline hugging a sphere of radius R at azimuth/elevation; its empty can be scaled (blink) or turned (brows)
  function decal(name, parent, R, az, el, outline, mat, lift = 0.004, rings = 4) { const e = K.empty(id + name + '_e', parent), v = [], f = [], n = outline.length;
    const put = (y, z) => v.push([Math.sqrt(max(0, R * R - y * y - z * z)) - R + lift, y, z]); const cy = outline.reduce((s, p) => s + p[0], 0) / n, cz = outline.reduce((s, p) => s + p[1], 0) / n; put(cy, cz);
    for (let r = 1; r <= rings; r++) for (const [y, z] of outline) put(lerp(cy, y, r / rings), lerp(cz, z, r / rings));
    for (let j = 0; j < n; j++) { const k = (j + 1) % n; f.push([0, 1 + j, 1 + k]); for (let r = 0; r < rings - 1; r++) f.push([1 + r * n + j, 1 + (r + 1) * n + j, 1 + (r + 1) * n + k, 1 + r * n + k]); }
    e.location = [R * cos(el) * cos(az), R * cos(el) * sin(az), R * sin(el)]; e.rotation_euler = [0, -el, az]; const ob = noShadow(K.mesh(id + name, v, f, mat, e)); return { e, ob }; }
  const oval = (a, b, n = 24) => Array.from({ length: n }, (_, i) => [a * cos(2 * PI * i / n), b * sin(2 * PI * i / n)]);
  const star = (r, k = 0.52, n = 80) => Array.from({ length: n }, (_, i) => { const w = 2 * PI * i / n, u = abs(((w / (2 * PI) * 5) % 1) - 0.5) * 2, q = r * lerp(k, 1, u ** 1.25) * (u > 0.93 ? 0.97 : 1); return [q * sin(w), q * cos(w)]; });
  const stroke = (pts, w) => { const L = [], Rr = [], n = pts.length; for (let i = 0; i < n; i++) { const a = pts[max(0, i - 1)], b = pts[min(n - 1, i + 1)], l = hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l, ny = (b[0] - a[0]) / l, r = w * (i === 0 || i === n - 1 ? 0.55 : 1); L.push([pts[i][0] + nx * r, pts[i][1] + ny * r]); Rr.push([pts[i][0] - nx * r, pts[i][1] - ny * r]); } return { L, R: Rr }; };
  function strokeDecal(name, parent, R, az, el, pts, w, mat, lift = 0.005) { const { L, R: Q } = stroke(pts, w), e = K.empty(id + name + '_e', parent), v = [], f = [], n = pts.length; for (const p of [...L, ...Q]) v.push([Math.sqrt(R * R - p[0] ** 2 - p[1] ** 2) - R + lift, p[0], p[1]]); for (let i = 0; i < n - 1; i++) f.push([i, n + i, n + i + 1, i + 1]);
    e.location = [R * cos(el) * cos(az), R * cos(el) * sin(az), R * sin(el)]; e.rotation_euler = [0, -el, az]; return { e, ob: noShadow(K.mesh(id + name, v, f, mat, e, false)) }; }

  // ---- hierarchy: root > hips > breath > (coat, scarf, neck > look > head); arms hang on hips, legs on root ------------------
  const hips = K.empty(id + 'hips', root), breath = K.empty(id + 'breath', hips), neck = K.empty(id + 'neck', breath), look = K.empty(id + 'look', neck); neck.location = [0, 0, 0.38];
  // coat: bell with a cream hem band
  const prof = [[0.42, 0.05], [0.405, 0.115], [0.37, 0.16], [0.31, 0.19], [0.24, 0.205], [0.16, 0.22], [0.08, 0.238], [0.0, 0.258], [-0.045, 0.272], [-0.055, 0.276], [-0.1, 0.29], [-0.112, 0.285], [-0.106, 0.268], [-0.03, 0.245], [0.02, 0.05]];
  const NS = 40, cv = [], cf = [], cm = []; for (const [z, r] of prof) for (let j = 0; j < NS; j++) { const w = 2 * PI * j / NS, fold = z < 0.05 ? 1 + 0.035 * cos(6 * w + 0.6) * min(1, (0.05 - z) / 0.12) : 1; cv.push([r * 0.92 * fold * cos(w), r * fold * sin(w), z]); }
  for (let i = 0; i < prof.length - 1; i++) for (let j = 0; j < NS; j++) { cf.push([i * NS + j, (i + 1) * NS + j, (i + 1) * NS + (j + 1) % NS, i * NS + (j + 1) % NS]); cm.push(i === 9 || i === 10 || i === 11 ? 1 : 0); }
  cf.push(Array.from({ length: NS }, (_, j) => j)); cm.push(0); cf.push(Array.from({ length: NS }, (_, j) => (prof.length - 1) * NS + NS - 1 - j)); cm.push(0);
  const coat = solid(id + 'coat', cv, cf, M.coat, breath); coat.data.materials.append(M.cream); coat.data.polygons.foreach_set('material_index', cm);
  const shape = (ob, name, base, fn) => { if (!ob.data.shape_keys) ob.shape_key_add({ name: 'Basis' }); const k = ob.shape_key_add({ name }); k.data.foreach_set('co', new Float32Array(base.flatMap(fn))); k.value = 0; };
  shape(coat, 'sit', cv, ([x, y, z]) => { const t = min(1, max(0, (0.1 - z) / 0.2)), fr = max(0, x / 0.26 + 0.25); return [x * (1 + 0.1 * t) + 0.17 * t * fr, y * (1 + 0.12 * t), z + t * (0.02 + 0.085 * min(1, fr))]; });
  shape(coat, 'swing', cv, ([x, y, z]) => { const t = min(1, max(0, (0.15 - z) / 0.25)); return [x - 0.07 * t, y * (1 + 0.06 * t), z + 0.03 * t * (x < 0 ? 1 : 0)]; });
  K.ink(coat, 0.011);
  for (const [i, z] of [0.27, 0.175, 0.08].entries()) { const r = [0.2, 0.217, 0.238][i] * 0.92, b = K.sphere(id + 'button' + i, 0.021, M.cream, breath, 14, 8, [0.55, 1, 1]); b.location = [r + 0.004, 0.028, z]; K.ink(b, 0.006); }
  for (const s of [-1, 1]) { const a = s * 52 * D2R, p = K.box(id + 'pocket' + s, 0.022, 0.1, 0.032, M.coat, breath, 0.009); p.location = [0.226 * 0.92 * cos(a), 0.226 * sin(a), 0.115]; p.rotation_euler = [0, -0.17, a]; K.ink(p, 0.006); }

  // ---- head (origin = neck joint) -----------------------------------------------------------------------------------------
  const FR = 0.285, face = K.empty(id + 'face', look); face.location = [0.02, 0, 0.255]; face.scale = [1, 1.07, 0.96];
  K.ink(K.sphere(id + 'skin', FR, M.skin, face, 48, 28), 0.009);
  const hairB = K.sphere(id + 'hairback', 0.292, M.hair, look, 40, 24, [0.93, 1.1, 0.96]); hairB.location = [-0.05, 0, 0.232]; K.ink(hairB, 0.01);
  const on = (az, el, r = 1.0) => [FR * r * cos(el * D2R) * cos(az * D2R), FR * r * cos(el * D2R) * sin(az * D2R), FR * r * sin(el * D2R)];
  for (const [i, [az, el, az2, el2, r]] of [[-50, 34, -48, 1, 0.052], [-26, 36, -32, 7, 0.062], [2, 38, -8, 9, 0.066], [27, 36, 18, 6, 0.062], [50, 34, 44, 1, 0.052]].entries()) noShadow(lock('bang' + i, [on(az, el, 1.0), on(lerp(az, az2, 0.4), lerp(el, el2, 0.55), 1.08), on(az2, el2, 1.02)], r, face, M.hair, on(az, 0)));
  for (const s of [-1, 1]) { noShadow(lock('side' + s, [on(72 * s, 30, 1.0), on(76 * s, -6, 1.13), on(58 * s, -36, 1.05)], 0.062, face, M.hair, on(72 * s, 0))); lock('sideb' + s, [on(98 * s, 25, 1.0), on(100 * s, -10, 1.14), on(88 * s, -44, 1.1)], 0.075, face, M.hair, on(98 * s, 0)); }
  const dots = [], arcs = [], brows = [];
  for (const s of [-1, 1]) { const az = s * 25 * D2R, el = -5 * D2R;
    const e = decal('eye' + s, face, FR, az, el, oval(0.032, 0.05), M.ink, 0.004); dots.push(e); const g = noShadow(K.mesh(id + 'spark' + s, oval(0.0115, 0.0135, 14).map(([y, z]) => [0.0065, y + 0.009, z + 0.02]), [Array.from({ length: 14 }, (_, i) => i)], M.white, e.e, false)); g.name = id + 'spark' + s; e.spark = g;
    arcs.push(strokeDecal('arc' + s, face, FR, az, el, Array.from({ length: 13 }, (_, i) => { const t = i / 12 * 2 - 1; return [t * 0.044, 0.018 - 0.034 * t * t]; }), 0.0085, M.ink));
    brows.push(strokeDecal('brow' + s, face, FR, s * 26 * D2R, 13 * D2R, Array.from({ length: 9 }, (_, i) => { const t = i / 8 * 2 - 1; return [t * 0.036, -0.008 * t * t]; }), 0.0075, M.ink, 0.02));
    decal('blush' + s, face, FR, s * 45 * D2R, -21 * D2R, oval(0.042, 0.027), M.blush, 0.003); }
  const mEl = -23 * D2R, mouths = {
    calm: [strokeDecal('m_calm', face, FR, 0, mEl, Array.from({ length: 11 }, (_, i) => { const t = i / 10 * 2 - 1; return [t * 0.024, 0.01 * t * t - 0.004]; }), 0.0065, M.ink).ob],
    grit: [strokeDecal('m_grit', face, FR, 0, mEl, Array.from({ length: 17 }, (_, i) => { const t = i / 16 * 2 - 1; return [t * 0.038, 0.007 * sin(t * 9) - 0.006 * t * t]; }), 0.0065, M.ink).ob],
    oh: [decal('m_oh', face, FR, 0, mEl, oval(0.017, 0.021), M.ink, 0.004).ob],
    happy: [decal('m_hap', face, FR, 0, mEl, Array.from({ length: 30 }, (_, i) => { const w = 2 * PI * i / 30; return [0.046 * cos(w), sin(w) > 0 ? 0.01 - 0.007 * sin(w) : 0.052 * sin(w) + 0.01]; }), M.ink, 0.004).ob, decal('m_ton', face, FR, 0, mEl - 0.09, oval(0.024, 0.013), M.tongue, 0.006).ob],
  };
  // helmet: a cap tipped back, trim along the rim, peak, stars, bobble
  const HR = 0.335, TH = 103 * D2R, hel = K.empty(id + 'helmet', look); hel.location = [-0.012, 0, 0.288]; hel.rotation_euler = [0, -26 * D2R, 0];
  { const v = [[0, 0, HR]], f = [], n = 18, s = 56; for (let i = 1; i <= n; i++) for (let j = 0; j < s; j++) { const a = TH * i / n, b = 2 * PI * j / s; v.push([HR * sin(a) * cos(b), HR * 1.02 * sin(a) * sin(b), HR * cos(a)]); }
    for (let j = 0; j < s; j++) { f.push([0, 1 + j, 1 + (j + 1) % s]); for (let i = 0; i < n - 1; i++) f.push([1 + i * s + j, 1 + (i + 1) * s + j, 1 + (i + 1) * s + (j + 1) % s, 1 + i * s + (j + 1) % s]); }
    noShadow(K.ink(K.mesh(id + 'shell', v, f, M.helmet, hel), 0.012));
    const rim = Array.from({ length: 48 }, (_, j) => { const b = 2 * PI * j / 48; return [HR * sin(TH) * cos(b), HR * 1.02 * sin(TH) * sin(b), HR * cos(TH)]; }); noShadow(K.ink(K.tube(id + 'rim', rim, 0.026, M.coat, hel, true), 0.008));
    const pv = [], pf = [], pn = 20; for (let i = 0; i <= pn; i++) { const b = (i / pn * 2 - 1) * 50 * D2R, w = 0.02 + 0.066 * Math.sqrt(max(0, cos(b * 90 / 50.5))), q = [HR * sin(TH) * cos(b), HR * 1.02 * sin(TH) * sin(b), HR * cos(TH)], o = [q[0] + w * cos(b * 0.5) * 0.98, q[1] + w * sin(b * 0.5), q[2] + w * 0.12]; pv.push([q[0], q[1], q[2] + 0.014], [o[0], o[1], o[2] + 0.009], [o[0], o[1], o[2] - 0.009], [q[0], q[1], q[2] - 0.014]); }
    for (let i = 0; i < pn; i++) for (let k = 0; k < 4; k++) pf.push([i * 4 + k, (i + 1) * 4 + k, (i + 1) * 4 + (k + 1) % 4, i * 4 + (k + 1) % 4]); pf.push([3, 2, 1, 0], [pn * 4, pn * 4 + 1, pn * 4 + 2, pn * 4 + 3]); noShadow(K.ink(solid(id + 'peak', pv, pf, M.coat, hel), 0.008)); }
  const helS = K.empty(id + 'helmetS', hel); helS.scale = [1, 1.02, 1];
  for (const [i, [az, el, r]] of [[180, 42, 0.135], [98, 30, 0.115], [-98, 30, 0.115], [0, 24, 0.08]].entries()) { decal('starI' + i, helS, HR, az * D2R, el * D2R, star(r * 1.17, 0.56), M.ink, 0.003, 5); decal('star' + i, helS, HR, az * D2R, el * D2R, star(r), M.gold, 0.007, 5); }
  for (const s of [-1, 1]) { const st = K.tube(id + 'strap' + s, curve([on(74 * s, 12, 1.17), on(66 * s, -30, 1.22), on(14 * s, -62, 1.04)], 10), 0.0115, M.legs, face); noShadow(K.ink(st, 0.005)); }
  // pigtails, each on its own swinging empty
  const pig = [-1, 1].map(s => { const e = K.empty(id + 'pig' + s, look); e.location = [-0.1, s * 0.295, 0.125]; const w = K.empty(id + 'pigw' + s, e); const t = K.sphere(id + 'tie' + s, 0.036, M.gold, w, 16, 10); K.ink(t, 0.007);
    const n = 10, pts = curve([[0, 0, 0], [-0.03, s * 0.17, 0.0], [-0.06, s * 0.17, -0.19]], n); K.ink(loft('tail' + s, pts, pts.map((_, i) => { const t = i / n; return t < 0.5 ? lerp(0.03, 0.074, sin(t * PI)) : 0.074 * Math.sqrt(max(0.0004, 1 - ((t - 0.5) / 0.5) ** 2.4)); }), M.hair, w, { seg: 14, up: [1, 0, 0] }), 0.009); return { e, w, s }; });

  // ---- scarf --------------------------------------------------------------------------------------------------------------
  const wrap = K.tube(id + 'wrap', Array.from({ length: 28 }, (_, i) => { const w = 2 * PI * i / 28; return [0.135 * cos(w) + 0.005, 0.15 * sin(w), 0.385 + 0.022 * cos(w - 2.4)]; }), 0.056, M.gold, breath, true); K.ink(wrap, 0.01);
  { const k = K.sphere(id + 'knot', 0.058, M.gold, breath, 18, 12, [0.9, 1, 1.1]); k.location = [-0.13, 0.11, 0.375]; K.ink(k, 0.008); }
  const scarfs = [[0.98, 0.075, 0.13, 0, 0], [0.7, 0.066, 0.06, -0.08, 1.1]].map(([len, wd, y0, dz, ph], q) => { const n = 26, v = [], f = [], mi = [], T = [], sec = [[-1, -0.35], [-1, 0.35], [-0.8, 1], [0.8, 1], [1, 0.35], [1, -0.35], [0.8, -1], [-0.8, -1]], th = 0.013, S = sec.length;
    const hang = s => [-0.165 - 0.1 * Math.sqrt(s) - 0.02 * q, y0 + (q ? -0.07 : 0.05) * s, 0.37 - len * 0.62 * s], trail = s => [-0.15 - len * s, y0 + (0.2 - 0.1 * q) * s, 0.375 + dz * s + 0.3 * s * (1 - 0.35 * s)];
    for (let i = 0; i <= n; i++) { const s = i / n, w = wd * (0.62 + 0.38 * min(1, s * 4)) * (1 + 0.25 * s), h = hang(s), t = trail(s); for (const [a, b] of sec) { v.push([h[0] + b * th, h[1] + a * w, h[2]]); T.push({ s, t: [t[0], t[1] + b * th + a * w * 0.35, t[2] + a * w * 0.94] }); } }
    for (let i = 0; i < n; i++) for (let k = 0; k < S; k++) { f.push([i * S + k, i * S + (k + 1) % S, (i + 1) * S + (k + 1) % S, (i + 1) * S + k]); mi.push([0, 0, 0, 0, 1, 1][(i + 2 * q) % 6]); } f.push([...Array(S).keys()].reverse(), [...Array(S).keys()].map(k => n * S + k)); mi.push(0, 1);
    const ob = solid(id + 'scarf' + q, v, f, M.gold, breath); ob.data.materials.append(M.cream); ob.data.polygons.foreach_set('material_index', mi); let i = 0; shape(ob, 'trail', v, () => T[i++].t);
    for (const [nm, p] of [['wa', 0], ['wb', PI / 2]]) { i = 0; shape(ob, nm, v, c => { const s = T[i++].s, d = s ** 0.8 * sin(s * 7.2 + p + ph); return [c[0], c[1] + 0.085 * d, c[2] + 0.085 * d]; }); } K.ink(ob, 0.009); return ob; });

  // ---- limbs: rubber-hose curves whose points are keyed ---------------------------------------------------------------------
  function limb(name, radii, mat, parent) { const cu = D.curves.new(id + name, 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = 1; cu.bevel_resolution = 5; cu.resolution_u = 8; cu.use_fill_caps = true; const s = cu.splines.new('NURBS'); s.points.add(3); s.points.foreach_set('co', [0, 0, 0, 1, 0, 0, -0.1, 1, 0, 0, -0.2, 1, 0, 0, -0.3, 1]); s.order_u = 3; s.use_endpoint_u = true; radii.forEach((r, i) => { s.points[i].radius = r; }); cu.materials.append(mat); const ob = K.link(D.objects.new(id + name, cu), parent); K.ink(ob, 0.01); return ob; }
  const S2 = { R: -1, L: 1 }, arm = {}, leg = {}, hand = {}, foot = {}, sock = {};
  for (const k of ['R', 'L']) { const s = S2[k]; arm[k] = limb('arm' + k, [0.066, 0.066, 0.068, 0.074], M.coat, hips); leg[k] = limb('leg' + k, [0.075, 0.072, 0.066, 0.062], M.legs, root);
    const h = hand[k] = K.empty(id + 'hand' + k, hips); h.rotation_mode = 'QUATERNION'; const m = K.sphere(id + 'mitt' + k, 0.06, M.skin, h, 24, 14, [1.12, 0.92, 0.82]); m.location = [0.05, 0, 0]; K.ink(m, 0.008); const th = K.sphere(id + 'thumb' + k, 0.027, M.skin, h, 14, 9, [1.3, 1, 1]); th.location = [0.055, -s * 0.045, 0.03]; K.ink(th, 0.007);
    const cuff = K.cyl(id + 'cuff' + k, 0.08, 0.078, 0.036, M.cream, h, 22); cuff.rotation_euler = [0, PI / 2, 0]; cuff.location = [-0.026, 0, 0]; K.ink(cuff, 0.008); const so = sock['hand' + k] = K.empty(id + 'socket' + k, h); so.location = [0.055, 0, 0];
    const b = foot[k] = K.empty(id + 'foot' + k, root); const pts = [[-0.004, 0, 0.225], [-0.004, 0, 0.222], [-0.002, 0, 0.19], [0, 0, 0.188], [0, 0, 0.13], [0.018, 0, 0.088], [0.058, 0, 0.066], [0.1, 0, 0.06], [0.135, 0, 0.056], [0.158, 0, 0.052]];
    K.ink(loft('boot' + k, pts, [0.07, 0.092, 0.092, 0.083, 0.082, 0.09, 0.091, 0.086, 0.066, 0.012], [M.gold, M.cream], b, { seg: 20, up: [0, 1, 0], floor: 0.012, matOf: i => i < 2 ? 1 : 0 }), 0.01);
    const sole = K.sphere(id + 'sole' + k, 1, M.hair, b, 24, 10, [0.135, 0.088, 0.02]); sole.location = [0.045, 0, 0.018]; }

  // ---- key plumbing: every channel keeps its curve, each call adds one key ----------------------------------------------------
  const curves = new Map(), fcs = (ob, path, dim) => { const k = ob.name + path; if (curves.has(k)) return curves.get(k); ob.animation_data_create(); if (!ob.animation_data.action) ob.animation_data.action = D.actions.new(ob.name + '_act'); const act = ob.animation_data.action; const r = Array.from({ length: dim || 1 }, (_, i) => dim ? act.fcurve_ensure_for_datablock(ob, path, { index: i }) : act.fcurve_ensure_for_datablock(ob, path)); curves.set(k, r); return r; };
  const put = (ob, path, f, v, constant) => { const a = Array.isArray(v), c = fcs(ob, path, a ? v.length : 0); c.forEach((fc, i) => { const k = fc.keyframe_points.insert(f, a ? v[i] : v); if (constant) k.interpolation = 'CONSTANT'; }); };
  const bulk = (ob, path, i, rows) => { const c = fcs(ob, path, i === null ? 0 : 3), fc = c[i ?? 0], n = rows.length; if (fc.keyframe_points.length !== n) fc.keyframe_points.add(n - fc.keyframe_points.length); fc.keyframe_points.foreach_set('co', new Float32Array(rows.flat())); fc.update(); };

  // ---- poses: everything in root space --------------------------------------------------------------------------------------
  const seat = opts.seat || [-0.26, 0, 0.65], grip = opts.grips || [0.17, 0.26, 0.91], deck = opts.deck || [0.07, 0.1, 0.25];
  const mirror = p => ({ ...p, hr: [-p.hr[0], p.hr[1], -p.hr[2]], head: [-p.head[0], p.head[1], -p.head[2]], hR: [p.hL[0], -p.hL[1], p.hL[2]], hL: [p.hR[0], -p.hR[1], p.hR[2]], fR: [p.fL[0], -p.fL[1], p.fL[2], p.fL[3], -p.fL[4]], fL: [p.fR[0], -p.fR[1], p.fR[2], p.fR[3], -p.fR[4]] });
  const mixP = (a, b, t) => { const o = { ...(t < 0.5 ? a : b) }; for (const k in a) if (Array.isArray(a[k]) && Array.isArray(b[k])) o[k] = V.mix(a[k], b[k], t); else if (typeof a[k] === 'number' && typeof b[k] === 'number') o[k] = lerp(a[k], b[k], t); return o; };
  const base = { h: [0, 0, 0.42], hr: [0, 0, 0], sq: 1, head: [0, 0, 0], hR: [0.05, -0.33, 0.47], hL: [0.05, 0.33, 0.47], fR: [0, -0.1, 0, 0, -0.22], fL: [0, 0.1, 0, 0, 0.22], sit: 0, swing: 0, trail: 0.08, pig: 0, face: 'calm', brow: 0 };
  const P = {
    stand: () => ({ ...base, hr: [0.05, 0.02, 0], head: [-0.09, 0.02, 0.04], fL: [0.03, 0.115, 0, 0, 0.35] }),
    lookUp: () => ({ ...base, hr: [0, -0.1, 0], head: [0, -0.5, 0], face: 'oh', brow: 0.5 }),
    ride: a => ({ ...base, h: [seat[0], 0, seat[2] + 0.095 - 0.05 * (1 - a)], hr: [0, 0.1 + 0.1 * (1 - a), 0], sq: lerp(0.86, 1, a), head: [0, -0.06, 0], hR: [grip[0] - 0.05, -grip[1], grip[2] + 0.03], hL: [grip[0] - 0.05, grip[1], grip[2] + 0.03], dR: [1, 0.05, -0.12], dL: [1, -0.05, -0.12], fR: [deck[0], -deck[1], deck[2], 0, -0.12], fL: [deck[0], deck[1], deck[2], 0, 0.12], sit: 1, trail: 0.85, pig: 0.6 }),
    lean: a => mixP(P.ride(1), { ...P.ride(1), h: [seat[0] + 0.09, 0, seat[2] + 0.13], hr: [0, 0.62, 0], head: [0, -0.5, 0], trail: 1, pig: 1, face: 'grit', brow: -1, sq: 1.03 }, a),
    rideHonk: a => ({ ...P.ride(1), hr: [0, lerp(0.1, 0.3, a), 0], hR: [grip[0] - 0.06, -grip[1] + 0.12, lerp(grip[2] + 0.2, grip[2] + 0.05, a)], head: [0, lerp(-0.1, 0.1, a), 0], face: a > 0.5 ? 'shut' : 'grit', trail: 0.1, pig: 0 }),
    prod: a => ({ ...base, h: [lerp(-0.1, 0.07, a), 0, lerp(0.37, 0.385, a)], hr: [0, lerp(-0.06, 0.3, a), lerp(-0.35, -0.12, a)], head: [0, lerp(0.02, -0.2, a), lerp(0.3, 0.1, a)], hR: [lerp(-0.12, 0.2, a), -0.27, lerp(0.63, 0.7, a)], hL: [lerp(0.2, 0.5, a), -0.17, lerp(0.7, 0.8, a)], dR: [1, 0.12, 0.22], dL: [1, 0.12, 0.22], fR: [-0.21, -0.12, 0, lerp(0, 0.35, a), -0.5], fL: [0.17, 0.11, 0, 0, 0.1], swing: a * 0.6, trail: 0.12 + 0.12 * a, pig: 0.3 * a, face: 'grit', brow: -0.7 }),
    honk: a => ({ ...base, h: [lerp(-0.02, 0.05, a), 0, lerp(0.43, 0.385, a)], hr: [0, lerp(-0.04, 0.32, a), 0.12], sq: lerp(1.04, 0.93, a), head: [0.12 * a, lerp(-0.05, 0.12, a), -0.1], hR: [lerp(0.27, 0.42, a), -0.13, lerp(1.02, 0.86, a)], dR: [1, 0, lerp(0.2, -0.45, a)], hL: [0.02 + 0.13 * a, lerp(0.42, 0.4, a), lerp(0.62, 0.93, a)], fR: [-0.05, -0.1, 0, 0, -0.2], fL: [0.05, 0.12, 0, 0, 0.3], face: a > 0.4 ? 'shut' : 'grit', brow: -0.6, trail: 0.1 }),
    tie: a => ({ ...base, h: [lerp(-0.02, -0.1, a), 0, lerp(0.36, 0.33, a)], hr: [0, lerp(0.5, 0.16, a), 0], head: [0, lerp(0.18, 0.12, a), 0], hR: [lerp(0.36, 0.27, a), lerp(-0.05, -0.2, a), lerp(0.5, 0.6, a)], hL: [lerp(0.36, 0.27, a), lerp(0.05, 0.2, a), lerp(0.52, 0.6, a)], dR: [1, lerp(0.7, 0.35, a), 0.1], dL: [1, lerp(-0.7, -0.35, a), 0.1], fR: [0.05, -0.17, 0, -0.2 * a, -0.45], fL: [0.05, 0.17, 0, -0.2 * a, 0.45], sit: 0.3, face: 'grit', brow: -0.6 }),
    wave: a => ({ ...base, h: [0, 0.02, lerp(0.435, 0.445, a)], hr: [lerp(0.07, 0.14, a), -0.05, 0], head: [lerp(0.06, -0.12, a), -0.14, 0], hR: [0.03, lerp(-0.62, -0.42, a), lerp(1.2, 1.36, a)], dR: [0.05, lerp(-0.75, 0.12, a), 1], hL: [-0.02, 0.37, 0.56], fR: [0, -0.1, 0.0, 0.18, -0.2], fL: [0, 0.1, 0.0, 0.18, 0.3], face: 'happy', brow: 0.8 }),
    walkA: a => mixP(P.stand(), { ...base, h: [0.01, 0, 0.4], hr: [0.05, 0.1, 0.16], head: [-0.07, 0, -0.12], hR: [-0.21, -0.29, 0.53], hL: [0.24, 0.25, 0.56], fR: [0.18, -0.08, 0.012, -0.32, -0.06], fL: [-0.19, 0.08, 0.05, 0.62, 0.06], swing: 0.4, trail: 0.24, pig: 0.2 }, a),
    walkB: a => mirror(P.walkA(a)),
    pushA: a => { const w = P.walkA(a); return { ...w, hr: [0, 0.36, 0.05], head: [0, -0.2, 0], hR: [0.4, -0.22, 0.8], hL: [0.4, 0.22, 0.8], dR: [1, 0, 0], dL: [1, 0, 0], face: 'grit' }; },
    pushB: a => mirror(P.pushA(a)),
    pass: () => ({ ...base, h: [0, 0, 0.445], hr: [-0.03, 0.06, 0], head: [0.03, 0.03, 0], hR: [0.02, -0.33, 0.49], hL: [0.02, 0.33, 0.49], fR: [0.0, -0.09, 0.1, 0.3, -0.05], fL: [0, 0.085, 0, 0, 0.05], swing: 0.2, trail: 0.18, pig: 0.05 }),
  };
  const bend = (a, b, L, pole) => { const d = V.sub(b, a), l = V.len(d) || 1e-4, u = V.mul(d, 1 / l), h = Math.sqrt(max(0, L * L - l * l / 4)); let p = V.sub(pole, V.mul(u, V.dot(pole, u))); p = V.norm(p); const kn = V.add(V.mix(a, b, 0.5), V.mul(p, h * 1.25)); return [a, V.mix(a, kn, 0.78), V.mix(b, kn, 0.78), b]; };
  const lastQ = {}, trails = new Map();
  function apply(f, p, faceToo = true) {
    put(hips, 'location', f, p.h); put(hips, 'rotation_euler', f, p.hr); const w = 1 / Math.sqrt(p.sq), sc = [w, w, p.sq]; put(hips, 'scale', f, sc); put(neck, 'rotation_euler', f, p.head);
    const toH = q => { const v = invE(p.hr, V.sub(q, p.h)); return [v[0] / sc[0], v[1] / sc[1], v[2] / sc[2]]; }, fromH = q => V.add(p.h, rotE(p.hr, [q[0] * sc[0], q[1] * sc[1], q[2] * sc[2]]));
    for (const k of ['R', 'L']) { const s = S2[k], a = [0, s * 0.135, 0.31], b = toH(p['h' + k]), up = p['h' + k][2] > 1, pts = bend(a, b, 0.215, up ? [-0.3, s, -0.4] : [-0.35, s * 0.8, -0.75]);
      pts.forEach((q, i) => put(arm[k].data, `splines[0].points[${i}].co`, f, [...q, 1])); put(hand[k], 'location', f, b);
      const dir = p['d' + k] ? invE(p.hr, p['d' + k]) : V.sub(b, pts[1]); let q = aimQ(dir, [0, 0, 1]); const near = lastQ[k]; if (near && near.reduce((t, v, i) => t + v * q[i], 0) < 0) q = q.map(v => -v); lastQ[k] = q; put(hand[k], 'rotation_quaternion', f, q);
      const F = p['f' + k], j = fromH([0.01, s * 0.082, p.sit > 0.5 ? 0.0 : -0.02]), ank = V.add([F[0], F[1], F[2]], rotE([0, F[3], F[4]], [0, 0, 0.17])); put(foot[k], 'location', f, F.slice(0, 3)); put(foot[k], 'rotation_euler', f, [0, F[3], F[4]]);
      bend(j, ank, p.sit > 0.5 ? 0.25 : 0.15, [1, s * 0.25, p.sit > 0.5 ? 0.5 : 0]).forEach((q, i) => put(leg[k].data, `splines[0].points[${i}].co`, f, [...q, 1])); }
    put(coat.data.shape_keys, 'key_blocks["sit"].value', f, p.sit); put(coat.data.shape_keys, 'key_blocks["swing"].value', f, p.swing);
    for (const g of pig) put(g.e, 'rotation_euler', f, [g.s * 0.5 * p.pig, 0.45 * p.pig, g.s * 0.75 * p.pig]);
    trails.set(f, p.trail); flutter(); if (faceToo) setFace(f, p.face, p.brow);
  }
  // scarf: 16-frame travelling wave whose size follows the trail value of the poses
  const N0 = -24, N1 = 1236;
  function flutter() { const ks = [...trails.keys()].sort((a, b) => a - b), at = f => { if (f <= ks[0]) return trails.get(ks[0]); for (let i = 1; i < ks.length; i++) if (f <= ks[i]) return lerp(trails.get(ks[i - 1]), trails.get(ks[i]), (f - ks[i - 1]) / (ks[i] - ks[i - 1])); return trails.get(ks[ks.length - 1]); };
    const A = [], B = []; for (let f = N0, i = 0; f <= N1; f += 4, i++) { const m = 0.3 + 0.85 * at(f); A.push([f, m * [1, 0, -1, 0][i % 4]]); B.push([f, -m * [0, 1, 0, -1][i % 4]]); }
    for (const s of scarfs) { bulk(s.data.shape_keys, 'key_blocks["wa"].value', null, A); bulk(s.data.shape_keys, 'key_blocks["wb"].value', null, B); put(s.data.shape_keys, 'key_blocks["trail"].value', ks.length ? lastF : 1, at(lastF)); } }
  let lastF = 1; for (const s of scarfs) for (const n of ['wa', 'wb']) { const k = s.data.shape_keys.key_blocks.get(n); k.slider_min = -2; k.slider_max = 2; }
  function setFace(f, name, brow = 0) { const shut = name === 'shut' || name === 'happy', m = name === 'shut' ? 'grit' : name;
    for (const e of dots) { put(e.ob, 'hide_render', f, shut ? 1 : 0, true); put(e.spark, 'hide_render', f, shut ? 1 : 0, true); } for (const e of arcs) { put(e.ob, 'hide_render', f, shut ? 0 : 1, true); put(e.e, 'scale', f, [1, 1, name === 'shut' ? -1 : 1], true); }
    for (const k in mouths) for (const o of mouths[k]) put(o, 'hide_render', f, k === m ? 0 : 1, true);
    brows.forEach((b, i) => { const s = i ? 1 : -1, el = (13 + 3 * brow - (brow < 0 ? -2 * brow : 0)) * D2R, az = s * (26 - (brow < 0 ? 3 : 0)) * D2R; put(b.e, 'location', f, [FR * cos(el) * cos(az), FR * cos(el) * sin(az), FR * sin(el)]); put(b.e, 'rotation_euler', f, [s * (brow < 0 ? -0.42 * brow : -0.12), -el, az]); }); }

  // ---- things that never stop: breathing, blinking, pigtail sway ---------------------------------------------------------------
  { const off = (opts.seed ?? 0) * 7, br = [], sw = [], bl = [[N0, 1]]; for (let f = N0, i = 0; f <= N1; f += 13, i++) { const k = i % 2 ? 1 : -1; br.push([f + off % 13, k]); }
    bulk(breath, 'scale', 0, br.map(([f, k]) => [f, 1 - 0.006 * k])); bulk(breath, 'scale', 1, br.map(([f, k]) => [f, 1 - 0.006 * k])); bulk(breath, 'scale', 2, br.map(([f, k]) => [f, 1 + 0.013 * k]));
    for (const g of pig) { for (let f = N0, i = 0; f <= N1; f += 9, i++) sw.push([f, (i % 2 ? 1 : -1) * 0.09]); bulk(g.w, 'rotation_euler', 0, sw.splice(0)); }
    if (opts.blink !== false) { for (let f = 20 + off, i = 0; f < N1; i++) { bl.push([f - 2, 1], [f, 0.1], [f + 1, 0.1], [f + 4, 1]); f += 46 + ((i * 37 + 11) % 43); } for (const e of dots) { bulk(e.e, 'scale', 2, bl); bulk(e.e, 'scale', 0, [[1, 1]]); bulk(e.e, 'scale', 1, bl.map(([f, v]) => [f, 1 + 0.12 * (1 - v)])); } } }

  const calls = new Map();
  function pose(f, name = 'stand', amount) { const key = P[name] && name !== 'pass' ? name : 'stand', a = min(1.2, max(0, amount ?? 1)); lastF = f;
    // a step between two walk keys: lift the passing foot half way
    const prev = [...calls.keys()].filter(k => k < f).sort((x, y) => y - x)[0]; if (prev !== undefined && f - prev >= 4 && f - prev <= 30) { const q = calls.get(prev); const st = q + key; if (st === 'walkBwalkA' || st === 'walkAwalkB') { const m = Math.round((f + prev) / 2); lastF = m; apply(m, key === 'walkA' ? P.pass() : mirror(P.pass())); lastF = f; } }
    calls.set(f, key); apply(f, P[key](a)); return api; }
  function lookAt(f, yaw = 0, pitch = 0) { put(look, 'rotation_euler', f, [0, -pitch, yaw]); return api; }
  const head = K.empty(id + 'socketHead', look); head.location = [0, 0, 0.64]; const back = K.empty(id + 'socketBack', breath); back.location = [-0.24, 0, 0.2];
  const api = { root, pose, look: lookAt, face: (f, n, brow) => { setFace(f, n, brow ?? (n === 'grit' ? -0.7 : n === 'happy' ? 0.8 : n === 'oh' ? 0.6 : 0)); return api; }, sockets: { ...sock, head, back } };
  pose(-500, opts.pose || 'stand', opts.amount); calls.clear();
  if (opts.pole) { const p = K.cyl(id + 'pole', 0.02, 0.015, 2.2, M.gold, sock.handR, 10); p.rotation_euler = [0, PI / 2, 0]; p.location = [-0.35, 0, 0]; K.ink(p, 0.006); }
  if (opts.scooterGhost) { const s = K.box(id + 'g_seat', 0.45, 0.24, 0.1, M.legs, root, 0.04); s.location = [seat[0], 0, seat[2] - 0.05]; const d = K.box(id + 'g_deck', 0.4, 0.36, 0.06, M.legs, root, 0.02); d.location = [deck[0], 0, deck[2] - 0.03]; K.tube(id + 'g_bar', [[grip[0], -grip[1] - 0.06, grip[2]], [grip[0], grip[1] + 0.06, grip[2]]], 0.022, M.legs, root); }
  return api;
}
