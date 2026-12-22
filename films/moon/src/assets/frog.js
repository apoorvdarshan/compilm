// Deadpan fat frog, 0.42 m tall, 0.6 m wide. Origin on the ground under its belly, faces -Y.
// build(K, {lid: 0..1 resting lid, name}) -> {root, body, blink(frame, len), croak(frame, size), lids(frame, l, r), look(frame, yaw, pitch),
//   squash(frame, z), idle(f0, f1)}. Every call only ADDS keys at its own frames, so calls can be mixed in any order.
export function build(K, opts = {}) {
  const N = opts.name || 'frog', rest = opts.lid ?? 0.42, INK = opts.ink ?? 0.0065;
  const root = K.empty(N), body = K.empty(N + '_body', root);
  // ---------- body surface: rows of [z, half width, front y, back y]
  const R = [[0, 0.03, -0.0, 0.05], [0.004, 0.16, -0.12, 0.15], [0.03, 0.25, -0.2, 0.225], [0.085, 0.28, -0.232, 0.25], [0.145, 0.262, -0.222, 0.222], [0.2, 0.23, -0.203, 0.17],
    [0.25, 0.204, -0.19, 0.125], [0.295, 0.18, -0.172, 0.09], [0.33, 0.14, -0.14, 0.055], [0.352, 0.085, -0.095, 0.02], [0.36, 0.002, -0.036, -0.032]];
  const cr = (a, b, c, d, t) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
  const row = t => { const x = Math.min(Math.max(t, 0), 1) * (R.length - 1), i = Math.min(Math.floor(x), R.length - 2), g = k => R[Math.min(Math.max(k, 0), R.length - 1)]; return [0, 1, 2, 3].map(k => cr(g(i - 1)[k], g(i)[k], g(i + 1)[k], g(i + 2)[k], x - i)); };
  const pw = v => Math.sign(v) * Math.pow(Math.abs(v), 0.86);
  const at = (phi, t) => { const [z, w, f, b] = row(t); return [w * pw(Math.sin(phi)), (f + b) / 2 - (b - f) / 2 * pw(Math.cos(phi)), z]; };
  const tz = z => { let a = 0, b = 1; for (let i = 0; i < 30; i++) { const m = (a + b) / 2; if (row(m)[0] < z) a = m; else b = m; } return (a + b) / 2; };
  const sub = (a, b) => a.map((v, i) => v - b[i]), add = (a, b, k = 1) => a.map((v, i) => v + b[i] * k), len = a => Math.hypot(...a), nrm = a => { const l = len(a) || 1; return a.map(v => v / l); };
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const on = (phi, z, off = 0) => { const t = tz(z), p = at(phi, t); const n = nrm(cross(sub(at(phi + 0.02, t), at(phi - 0.02, t)), sub(at(phi, t + 0.004), at(phi, t - 0.004)))); return add(p, n, off); };
  // ---------- drawn markings: signed distances stored per vertex, cut crisp in the shader
  const mouthZ = phi => 0.243 - 0.036 * Math.pow(Math.min(Math.abs(phi) / 1.12, 1.3), 3.2) + 0.004 * Math.cos(phi * 5) * (Math.abs(phi) < 0.32 ? 1 : 0);
  const marks = (vs, spots) => ({ spot: vs.map(p => Math.max(...spots.map(([x, y, z, r]) => r - len(sub(p, [x, y, z]))))) });
  const NS = 96, NR = 72, v = [], f = [], belly = [], blush = [];
  const ck = [-1, 1].map(s => on(s * 0.93, 0.262));
  for (let i = 0; i <= NR; i++) for (let j = 0; j < NS; j++) { const phi = -Math.PI + 2 * Math.PI * j / NS, t = i / NR, p = at(phi, t); v.push(p);
    const edge = 1.12 - 0.35 * Math.pow(1 - Math.min(p[2] / 0.23, 1), 2); belly.push(Math.min((mouthZ(phi) - p[2]), (edge - Math.abs(phi)) * 0.2));
    blush.push(Math.max(...ck.map(c => { const d = sub(p, c); return 0.027 - Math.hypot(d[0], d[1], d[2] * 1.5); }))); }
  for (let i = 0; i < NR; i++) for (let j = 0; j < NS; j++) { const k = (j + 1) % NS; f.push([i * NS + j, i * NS + k, (i + 1) * NS + k, (i + 1) * NS + j]); }
  f.push(Array.from({ length: NS }, (_, j) => NS - 1 - j)); f.push(Array.from({ length: NS }, (_, j) => NR * NS + j));
  const cut = (nt, name, e = 0.0012) => { const a = nt.nodes.new('ShaderNodeAttribute'); a.attribute_type = 'GEOMETRY'; a.attribute_name = name; const r = nt.nodes.new('ShaderNodeMapRange'); nt.links.new(a.outputs.get('Fac'), r.inputs.get('Value')); r.inputs.get('From Min').default_value = -e; r.inputs.get('From Max').default_value = e; return r.outputs.get('Result'); };
  const GR = ['#86E84C', '#1F9A72'], SP = ['#4CC24A', '#187C6C'], CR = ['#FFF6C4', '#EDB08E'], BL = ['#FF9C86', '#D9707E'];
  const skin = K.toon(GR, { name: N + '_skin', soft: 0.05, rim: 0.3, rimColor: '#FFC27A', color: nt => [0, 1].map(i => { let c = K.mixRGB(nt, 'MIX', cut(nt, 'spot'), K.hex(GR[i]), K.hex(SP[i])); c = K.mixRGB(nt, 'MIX', cut(nt, 'belly'), c, K.hex(CR[i])); return K.mixRGB(nt, 'MIX', cut(nt, 'blush', 0.004), c, K.hex(BL[i])); }) });
  const setAttr = (ob, o) => { for (const k of ['spot', 'belly', 'blush']) { const n = ob.data.vertices.length, a = ob.data.attributes.new({ name: k, type: 'FLOAT', domain: 'POINT' }); a.data.foreach_set('value', new Float32Array(o[k] || Array(n).fill(-1))); } };
  const hull = K.mesh(N + '_hull', v, f, skin, body); const S0 = [[-0.045, 0.015, 0.35, 0.03], [0.06, 0.06, 0.32, 0.042], [-0.09, 0.115, 0.24, 0.045], [0.01, 0.15, 0.2, 0.05], [0.13, 0.13, 0.19, 0.04], [0.205, -0.005, 0.2, 0.03], [-0.21, 0.02, 0.19, 0.034], [0.012, -0.075, 0.352, 0.017]];
  setAttr(hull, { ...marks(v, S0), belly, blush }); K.ink(hull, INK);
  // ---------- limbs: one swept tube with round ends, or several merged into one mesh
  const limbs = (name, list, mat, parent) => { const V = [], F = [], SG = 14;
    for (const [pts, rad] of list) { const P = [], n = pts.length - 1, M = 22; const g = (a, k) => a[Math.min(Math.max(k, 0), n)];
      for (let i = 0; i <= M; i++) { const x = i / M * n, k = Math.min(Math.floor(x), n - 1), t = x - k; P.push([[0, 1, 2].map(c => cr(g(pts, k - 1)[c], g(pts, k)[c], g(pts, k + 1)[c], g(pts, k + 2)[c], t)), cr(g(rad, k - 1), g(rad, k), g(rad, k + 1), g(rad, k + 2), t)]); }
      const d0 = nrm(sub(P[0][0], P[1][0])), d1 = nrm(sub(P[M][0], P[M - 1][0])), A = [], B = []; for (let i = 1; i <= 5; i++) { const a = i / 5 * Math.PI / 2 * 0.98; A.unshift([add(P[0][0], d0, P[0][1] * Math.sin(a)), P[0][1] * Math.cos(a)]); B.push([add(P[M][0], d1, P[M][1] * Math.sin(a)), P[M][1] * Math.cos(a)]); }
      const Q = [...A, ...P, ...B], b0 = V.length; let u = null;
      Q.forEach(([p, r], i) => { const d = nrm(sub(Q[Math.min(i + 1, Q.length - 1)][0], Q[Math.max(i - 1, 0)][0])); u = u || nrm(cross(d, Math.abs(d[2]) > 0.8 ? [1, 0, 0] : [0, 0, 1])); u = nrm(add(u, d, -(u[0] * d[0] + u[1] * d[1] + u[2] * d[2]))); const w = cross(d, u); for (let j = 0; j < SG; j++) { const a = 2 * Math.PI * j / SG; V.push(add(add(p, u, r * Math.cos(a)), w, r * Math.sin(a))); } });
      for (let i = 0; i < Q.length - 1; i++) for (let j = 0; j < SG; j++) { const k = (j + 1) % SG; F.push([b0 + i * SG + j, b0 + i * SG + k, b0 + (i + 1) * SG + k, b0 + (i + 1) * SG + j]); }
      F.push(Array.from({ length: SG }, (_, j) => b0 + SG - 1 - j)); F.push(Array.from({ length: SG }, (_, j) => b0 + (Q.length - 1) * SG + j)); }
    const ob = K.mesh(name, V, F, mat, parent); return ob; };
  const paw = (s, x, y, turn, L, r) => [-0.62, 0, 0.62].map((a, i) => { const q = turn * s + a * 0.95, l = L * (i === 1 ? 1.12 : 1), dx = Math.sin(q), dy = -Math.cos(q); return [[[x, y, r * 1.1], [x + dx * l * 0.5, y + dy * l * 0.5, r * 0.8], [x + dx * l * 0.85, y + dy * l * 0.85, r * 0.75], [x + dx * l, y + dy * l, r * 0.95]], [r * 1.05, r * 0.72, r * 0.8, r * 1.15]]; });
  for (const s of [-1, 1]) { const id = s < 0 ? '_R' : '_L';
    const arm = limbs(N + '_arm' + id, [[[[s * 0.2, -0.1, 0.155], [s * 0.222, -0.175, 0.1], [s * 0.19, -0.232, 0.05], [s * 0.17, -0.25, 0.022]], [0.05, 0.042, 0.032, 0.026]], ...paw(s, s * 0.168, -0.25, 0.1, 0.05, 0.017)], skin, body); setAttr(arm, {}); K.ink(arm, INK * 0.85);
    const th = K.sphere(N + '_thigh' + id, 0.1, skin, body, 40, 24, [0.74, 1.3, 0.98]); th.location = [s * 0.268, 0.05, 0.094]; th.rotation_euler = [0.12, s * 0.16, s * 0.22]; setAttr(th, marks(Array.from(th.data.vertices).map(q => Array.from(q.co)), [[s * 0.07, -0.03, 0.05, 0.034], [s * 0.06, 0.055, 0.045, 0.026], [s * 0.074, -0.085, -0.005, 0.02]])); K.ink(th, INK);
    const ft = limbs(N + '_foot' + id, [[[[s * 0.29, 0.06, 0.03], [s * 0.305, -0.03, 0.026], [s * 0.305, -0.1, 0.022]], [0.032, 0.03, 0.026]], ...paw(s, s * 0.305, -0.1, 0.28, 0.085, 0.02)], skin, body); setAttr(ft, {}); K.ink(ft, INK * 0.85); }
  // ---------- face
  const inkM = K.glowMat(K.PAL.ink[0], 1, 'frogink'); const mp = []; for (let i = 0; i <= 44; i++) { const phi = -1.16 + 2.32 * i / 44; mp.push(on(phi, mouthZ(phi), 0.0015)); } K.tube(N + '_mouth', mp, 0.0058, inkM, body);
  for (const s of [-1, 1]) { const d = K.sphere(N + '_dimple' + s, 0.0105, inkM, body, 14, 8); d.location = mp[s < 0 ? 0 : 44]; const n = K.sphere(N + '_nostril' + s, 0.0062, inkM, body, 12, 8, [0.8, 0.8, 1.25]); n.location = on(s * 0.17, 0.296, 0); }
  const cap = (name, r, half, mat, parent, sx = 1, sz = 1, cx = 0, cz = 0) => { const V = [[0, 0, 0]], F = [], SG = 36, RG = 7; const put = (x, z) => { x = x * sx + cx; z = z * sz + cz; const q = Math.hypot(x, z) || 1e-9, a = Math.min(q, 1.5); return [r * Math.sin(a) * x / q, -r * Math.cos(a), r * Math.sin(a) * z / q]; }; V[0] = put(0, 0);
    for (let i = 1; i <= RG; i++) for (let j = 0; j < SG; j++) { const a = 2 * Math.PI * j / SG; V.push(put(half * i / RG * Math.cos(a), half * i / RG * Math.sin(a))); } for (let j = 0; j < SG; j++) { const k = (j + 1) % SG; F.push([0, 1 + j, 1 + k]); for (let i = 0; i < RG - 1; i++) F.push([1 + i * SG + j, 1 + (i + 1) * SG + j, 1 + (i + 1) * SG + k, 1 + i * SG + k]); } return K.mesh(name, V, F, mat, parent); };
  const ER = 0.08, eyeM = K.toon(['#FFFBE6', '#FFD79A'], { name: 'frog_eye', rim: 0, glow: 0.05, at: 0.2 }), lidM = K.toon(['#B4F26A', '#3FAE6C'], { name: 'frog_lid', rim: 0.2, rimColor: '#FFC27A' }), white = K.glowMat('#FFFFFF', 1.15, 'frog_glint');
  const lid = {}, gaze = {};
  for (const s of [-1, 1]) { const id = s < 0 ? 'R' : 'L'; const e = K.empty(N + '_eye' + id, body); e.location = [s * 0.112, -0.062, 0.348]; e.rotation_euler = [0.02, s * 0.07, s * 0.1];
    const md = K.sphere(N + '_mound' + id, ER * 1.13, skin, e, 40, 24); md.location = [0, 0.022, -0.006]; setAttr(md, {}); K.ink(md, INK);
    const ball = K.sphere(N + '_ball' + id, ER, eyeM, e, 40, 24); K.ink(ball, INK * 0.9);
    gaze[id] = K.empty(N + '_gaze' + id, e); cap(N + '_pupil' + id, ER * 1.012, 0.5, inkM, gaze[id], 1.18, 0.98); cap(N + '_glint' + id, ER * 1.03, 0.15, white, gaze[id], 1, 1, -0.24, 0.04); cap(N + '_glintb' + id, ER * 1.03, 0.07, white, gaze[id], 1, 1, 0.26, -0.24);
    // lid: upper half shell that tips forward about the eye's X axis
    lid[id] = K.empty(N + '_lid' + id, e); const V = [[0, 0, ER * 1.075]], F = [], SG = 48, RG = 16, LR = ER * 1.075; for (let i = 1; i <= RG; i++) for (let j = 0; j < SG; j++) { const a = Math.PI / 2 * i / RG, b = 2 * Math.PI * j / SG; V.push([LR * Math.sin(a) * Math.cos(b), LR * Math.sin(a) * Math.sin(b), LR * Math.cos(a)]); }
    for (let j = 0; j < SG; j++) { const k = (j + 1) % SG; F.push([0, 1 + j, 1 + k]); for (let i = 0; i < RG - 1; i++) F.push([1 + i * SG + j, 1 + (i + 1) * SG + j, 1 + (i + 1) * SG + k, 1 + i * SG + k]); }
    const L = K.mesh(N + '_lidshell' + id, V, F, lidM, lid[id]); K.ink(L, INK * 0.8); K.tube(N + '_lidline' + id, Array.from({ length: 48 }, (_, j) => [LR * 1.005 * Math.cos(2 * Math.PI * j / 48), LR * 1.005 * Math.sin(2 * Math.PI * j / 48), 0]), 0.0052, inkM, lid[id], true); }
  // ---------- vocal sac: hides inside the throat, scales out forward
  const sac = K.empty(N + '_sac', body); sac.location = [0, -0.115, 0.178]; const SR = 0.165; const bag = K.sphere(N + '_bag', SR, K.toon(['#FFF3B0', '#F79C86'], { name: 'frog_sac', soft: 0.09, rim: 0.4, rimColor: '#FFB08A' }), sac, 48, 28, [1.12, 1, 0.94]); bag.location = [0, -SR * 0.72, -0.012]; K.ink(bag, INK);
  const shine = K.sphere(N + '_shine', 0.03, white, sac, 20, 12, [1.25, 0.35, 0.7]); shine.location = [-0.082, -SR * 0.72 - 0.121, 0.075]; shine.rotation_euler = [-0.45, -0.5, -0.6];
  // ---------- keys. Tracks merge rows, because K.key replaces the whole curve.
  const T = {}; const put = (ob, path, rows) => { const k = ob.name + path, m = T[k] || (T[k] = new Map()); for (const [fr, val] of rows) m.set(fr, val); K.key(ob, path, [...m.entries()].sort((a, b) => a[0] - b[0])); };
  const ang = x => -0.62 + 1.12 * x;  // 0 wide open .. 1 shut
  const lids = (fr, l, r = l) => { put(lid.L, 'rotation_euler', [[fr, [ang(l), 0, 0]]]); put(lid.R, 'rotation_euler', [[fr, [ang(r), 0, 0]]]); };
  const sc3 = (z, k = 0.5) => { const w = 1 / Math.pow(z, k); return [w, w, z]; };
  const squash = (fr, z) => put(body, 'scale', [[fr, sc3(z)]]);
  const SAC0 = 0.24, sacK = x => { const q = SAC0 + (1 - SAC0) * x; return [q, q, q]; };
  for (const id of ['L', 'R']) lid[id].rotation_euler = [ang(rest), 0, 0]; sac.scale = sacK(0);
  // slow blink: the right eye follows two frames late, which is the joke
  const blink = (fr, n = 9) => { const h = Math.round(n * 0.4), rows = (o, k) => [[fr - 1 + o, rest], [fr + h + o, 1], [fr + h + 2 + o, 1], [fr + n + 2 + o + k, rest]].map(([a, b]) => [a, [ang(b), 0, 0]]); put(lid.L, 'rotation_euler', rows(0, 0)); put(lid.R, 'rotation_euler', rows(2, 1)); };
  const croak = (fr, size = 1) => { put(sac, 'scale', [[fr - 1, sacK(0)], [fr + 3, sacK(1.08 * size)], [fr + 5, sacK(0.9 * size)], [fr + 7, sacK(1.02 * size)], [fr + 9, sacK(0.93 * size)], [fr + 13, sacK(0)]]);
    put(body, 'scale', [[fr - 4, sc3(1)], [fr - 1, sc3(0.9)], [fr + 3, sc3(1.09)], [fr + 5, sc3(0.98)], [fr + 7, sc3(1.03)], [fr + 9, sc3(1)], [fr + 13, sc3(0.97)], [fr + 16, sc3(1)]]); };
  const look = (fr, yaw = 0, pitch = 0) => { for (const id of ['L', 'R']) put(gaze[id], 'rotation_euler', [[fr, [pitch, 0, yaw]]]); };
  const idle = (a, b) => { for (let i = 0, x = a; x <= b; x += 5, i++) put(sac, 'scale', [[x, sacK(i % 2 ? 0.13 : 0.04)]]); };
  return { root, body, blink, croak, lids, look, squash, idle, rest };
}
