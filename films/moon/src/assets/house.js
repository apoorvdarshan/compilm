// Storybook Japanese houses, 2 storeys. FRONT FACES -Y, origin on the ground in the middle of the front wall; the house runs back to +Y.
// Lane use: left side (x<0) location [-3.2, y, 0], rotation [0, 0, +PI/2]; right side (x>0) [3.2, y, 0], rotation [0, 0, -PI/2].
// opts: variant 0-5, lit 0..1 (share of windows switched on; left out = follows the global glow), lamp true = real point light at the door,
//       keys [[frame, 0..1], ..] = same as calling light() for each, all true = row of six, night true = preview at dusk 0.7.
// returns {root, size:[width, depth, ridge height], lit(v), light(frame, v), sockets:{lamp, line, roof}}. Second copies share all mesh data.
const TAU = Math.PI * 2, HP = Math.PI / 2;
const rng = s => { s = (s * 7919 + 13) % 2147483647; return () => (s = (s * 16807) % 2147483647) / 2147483647; };

const V = [
  { W: 6.6, D: 6.0, z1: 2.75, top: 5.5, rise: 2.0, ov: 0.75, roof: 'x', flare: 0.05, lean: 0.10, wall: ['#FFEFD0', '#DDA2BE'], low: ['#E39A5E', '#93506C'], wood: ['#B8694C', '#6C3D62'], trim: ['#FFF8E8', '#C9A9DA'], tile: ['#5E98DC', '#4353A8'], tileHi: ['#86BCF2', '#5870C4'], cloth: ['#FF6F61', '#B93E68'] },
  { W: 5.6, D: 6.8, z1: 2.8, top: 5.3, rise: 2.5, ov: 0.7, roof: 'y', flare: 0.07, lean: -0.14, wall: ['#FFC9BC', '#D584B2'], low: ['#FFF0DC', '#D6A6CC'], wood: ['#A65B4C', '#643763'], trim: ['#FFF6E6', '#CBA6D6'], tile: ['#F27C55', '#A3456C'], tileHi: ['#FFA278', '#C25C74'], cloth: ['#4FC6BE', '#27809E'] },
  { W: 7.2, D: 6.0, z1: 2.7, top: 5.1, rise: 1.9, ov: 0.9, roof: 'x', flare: 0.03, lean: 0.06, wall: ['#FFE09A', '#DC9698'], low: ['#B0664F', '#6A3C60'], wood: ['#8E4C4A', '#55305A'], trim: ['#F0B27A', '#A0607A'], tile: ['#4DB0AE', '#2C6798'], tileHi: ['#7ED3C6', '#3E88AE'], cloth: ['#5470D8', '#35409A'] },
  { W: 6.2, D: 6.2, z1: 2.75, top: 5.6, rise: 1.75, ov: 0.65, roof: 'hip', flare: 0.06, lean: -0.08, wall: ['#C2F0D4', '#74AECB'], low: ['#FFF3DF', '#C8ACDC'], wood: ['#C97C58', '#7B4568'], trim: ['#FFFFFF', '#B9B4EA'], tile: ['#FFA25E', '#B5526E'], tileHi: ['#FFC487', '#D26E74'], cloth: ['#FFD04E', '#E0813F'] },
  { W: 6.4, D: 5.8, z1: 2.75, top: 5.4, rise: 1.9, ov: 0.7, roof: 'x', flare: 0.06, lean: 0.14, wall: ['#A8DCFA', '#7A8CD6'], low: ['#A8DCFA', '#7A8CD6'], wood: ['#C77A56', '#75436A'], trim: ['#FFFAF0', '#B8B0EA'], tile: ['#A57FD6', '#5D44A0'], tileHi: ['#C6A2EE', '#7A5CBC'], cloth: ['#FF8FA8', '#C04E86'] },
  { W: 5.4, D: 6.4, z1: 2.8, top: 5.9, rise: 2.3, ov: 0.65, roof: 'y', flare: 0.08, lean: 0.18, wall: ['#FFD774', '#E08C74'], low: ['#EE8F62', '#A34C6A'], wood: ['#9C5548', '#5E3560'], trim: ['#FFF4DA', '#CFA2CE'], tile: ['#62C08C', '#2A7288'], tileHi: ['#93DDA0', '#3F929A'], cloth: ['#FF7E5C', '#B94468'] },
];

// ---------- materials ----------
function paneMat(K, name, o) { // emission panes; vector attribute "pane" = u, v, switch-on level; object property "lit" < 0 means follow glow
  const had = K.D.materials.get(name); if (had) return had;
  const m = K.D.materials.new(name); m.use_nodes = true; const nt = m.node_tree; nt.nodes.clear();
  const n = t => nt.nodes.new(t), L = (a, b) => nt.links.new(a, b), put = (s, v) => { if (typeof v === 'number') s.default_value = v; else L(v, s); };
  const math = (op, a, b = 0, c) => { const k = n('ShaderNodeMath'); k.operation = op; put(k.inputs[0], a); put(k.inputs[1], b); if (c !== undefined) put(k.inputs[2], c); return k.outputs.get('Value'); };
  const ramp = (v, a, b) => { const r = n('ShaderNodeMapRange'); r.interpolation_type = 'SMOOTHSTEP'; L(v, r.inputs.get('Value')); put(r.inputs.get('From Min'), a); put(r.inputs.get('From Max'), b); return r.outputs.get('Result'); };
  const at = n('ShaderNodeAttribute'); at.attribute_name = 'pane'; const sep = n('ShaderNodeSeparateXYZ'); L(at.outputs.get('Vector'), sep.inputs.get('Vector')); const [u, v, thr] = ['X', 'Y', 'Z'].map(k => sep.outputs.get(k));
  const ob = n('ShaderNodeAttribute'); ob.attribute_type = 'OBJECT'; ob.attribute_name = 'lit'; const lit = ob.outputs.get('Fac'), follow = math('LESS_THAN', lit, 0);
  const level = math('ADD', math('MULTIPLY', follow, K.globalNode(nt, 'glow')), math('MULTIPLY', math('SUBTRACT', 1, follow), lit));
  const on = ramp(math('SUBTRACT', level, thr), -0.05, 0.05), dusk = K.globalNode(nt, 'dusk'), mix = (f, a, b) => K.mixRGB(nt, 'MIX', f, a, b);
  const e = n('ShaderNodeEmission'), out = n('ShaderNodeOutputMaterial');
  if (o.halo) { // additive pool of warm light: u,v -1..1
    const r = math('SQRT', math('ADD', math('MULTIPLY', u, u), math('MULTIPLY', v, v))), k = math('POWER', math('MAXIMUM', math('SUBTRACT', 1, r), 0), 1.7);
    e.inputs.get('Color').default_value = K.hex(o.halo); L(math('MULTIPLY', math('MULTIPLY', k, on), math('ADD', math('MULTIPLY', dusk, 0.35), 0.35)), e.inputs.get('Strength'));
    const t = n('ShaderNodeBsdfTransparent'), a = n('ShaderNodeAddShader'); L(e.outputs.get('Emission'), a.inputs[0]); L(t.outputs.get('BSDF'), a.inputs[1]); L(a.outputs.get('Shader'), out.inputs.get('Surface'));
    m.surface_render_method = 'BLENDED'; m.use_transparent_shadow = true; return m;
  }
  const h = K.hex, g = ([a, b]) => mix(v, h(a), h(b));
  let off = mix(dusk, g(o.day), g(o.night));
  if (o.streak) { const d = math('ADD', u, math('MULTIPLY', v, -0.55)), band = (a, b) => math('MULTIPLY', math('GREATER_THAN', d, a), math('LESS_THAN', d, b)); off = mix(math('MULTIPLY', math('ADD', band(0.12, 0.28), band(0.34, 0.39)), 0.45), off, h('#FFFFFF')); }
  L(mix(on, off, g(o.on)), e.inputs.get('Color')); L(math('ADD', math('MULTIPLY', on, o.power ?? 0.12), 1), e.inputs.get('Strength')); L(e.outputs.get('Emission'), out.inputs.get('Surface')); return m;
}
function materials(K, i) {
  const p = V[i], t = (n, pair, o = {}) => K.toon(pair, { name: `house_${n}`, rim: 0.12, ...o });
  const grad = pair => ({ color: nt => { // plaster: a touch deeper towards the ground
    const tc = nt.nodes.new('ShaderNodeTexCoord'), s = nt.nodes.new('ShaderNodeSeparateXYZ'), r = nt.nodes.new('ShaderNodeMapRange'); nt.links.new(tc.outputs.get('Object'), s.inputs.get('Vector')); nt.links.new(s.outputs.get('Z'), r.inputs.get('Value'));
    r.inputs.get('From Min').default_value = 0; r.inputs.get('From Max').default_value = 6; const f = r.outputs.get('Result'), deep = K.mixRGB(nt, 'MIX', 0.3, K.hex(pair[0]), K.hex(pair[1])); return [K.mixRGB(nt, 'MIX', f, deep, K.hex(pair[0])), K.hex(pair[1])]; } });
  return {
    wall: t(`wall${i}`, p.wall, grad(p.wall)), low: t(`low${i}`, p.low), wood: t(`wood${i}`, p.wood), soffit: t('soffit', ['#FFC79A', '#CE8399']), trim: t(`trim${i}`, p.trim), tile: t(`tile${i}`, p.tile, { rim: 0.2 }), tileHi: t(`tilehi${i}`, p.tileHi, { rim: 0.2 }), cloth: t(`cloth${i}`, p.cloth),
    stone: K.toon('stone'), metal: t('metal', ['#F1F2FA', '#A2A3D6']), dark: t('dark', ['#6A5C8E', '#3D3568']), pot: t('pot', ['#F0875A', '#A8486A']), potB: t('potb', ['#6FB6E8', '#4460B4']), white: K.toon('cloth'),
    leaf: K.toon('leaf'), leafHi: t('leafhi', ['#9BDD58', '#3C9C78']), pink: t('pink', ['#FF8FB8', '#C4508E']), blue: t('blue', ['#7FA6FF', '#5358C8']), sun: t('sun', ['#FFD23F', '#EE8A3C']), lilac: t('lilac', ['#C79BFF', '#7D58C8']), red: t('red', ['#FF5F50', '#B53060']),
    glass: paneMat(K, 'house_glass', { day: ['#FFC0CC', '#86BEF6'], night: ['#A596F0', '#5B80E8'], on: ['#FFAE48', '#FFF1B4'], streak: true }),
    shoji: paneMat(K, 'house_shoji', { day: ['#FFDCCB', '#FFF6E6'], night: ['#A7A4EE', '#C4D0FF'], on: ['#FFBE63', '#FFF3C4'] }),
    curtain: paneMat(K, 'house_curtain', { day: ['#F59BB4', '#FFD6DA'], night: ['#6E67C8', '#8F95EC'], on: ['#FF7F4E', '#FFB765'], power: 0 }),
    curtainB: paneMat(K, 'house_curtainb', { day: ['#7CC7B8', '#C8F2DC'], night: ['#4C72BE', '#7FA8E8'], on: ['#F0A03C', '#FFE07E'], power: 0 }),
    shape: paneMat(K, 'house_shape', { day: ['#6E6BB0', '#7C7CC4'], night: ['#3A3C94', '#4A50AE'], on: ['#A8433F', '#C75A3C'], power: 0 }),
    bulb: paneMat(K, 'house_bulb', { day: ['#FFE2B0', '#FFF6DE'], night: ['#B8BCF6', '#D6DEFF'], on: ['#FFC35A', '#FFFBE0'], power: 0.5 }),
    lantern: paneMat(K, 'house_lantern', { day: ['#FF8A5C', '#FFB27E'], night: ['#C06A9A', '#D68AB4'], on: ['#FF6A3C', '#FFD27A'], power: 0.25 }),
    halo: paneMat(K, 'house_halo', { halo: '#FF9A48' }),
  };
}

// ---------- mesh builder: everything lands in a few merged meshes ----------
function Builder(bend) {
  const layers = new Map(); let cur = null, T = [1, 0, 0, 0, 0];
  const X = p => [T[0] * p[0] - T[1] * p[1] + T[2], T[1] * p[0] + T[0] * p[1] + T[3], p[2] + T[4]];
  const b = { layers,
    on(name, o, fn) { let l = layers.get(name); if (!l) { l = { v: [], f: [], m: [], s: [], pane: [], mats: [], ...o }; if (l.pivot) { l.pivot = bend(X(l.pivot)); l.axis = l.spin ? (Math.abs(T[0]) > 0.5 ? 1 : 0) : (Math.abs(T[0]) > 0.5 ? 0 : 1); } layers.set(name, l); } const was = cur; cur = l; fn(); cur = was; },
    main: fn => b.on('main', { ink: 0.028 }, fn), fine: fn => b.on('fine', { ink: 0.013 }, fn), glass: fn => b.on('glass', { lit: true }, fn), halo: fn => b.on('halo', { lit: true }, fn),
    at(o, rz, fn) { const was = T, c = Math.cos(rz), s = Math.sin(rz), q = X(o); T = [was[0] * c - was[1] * s, was[1] * c + was[0] * s, ...q]; fn(); T = was; },
    // o.ref: outward direction, or 'c' = away from the centre; o.thr: window switch-on level; o.uv: [x0,x1,z0,z1]
    add(vs, fs, mat, o = {}) {
      const l = cur, base = l.v.length; let mi = l.mats.indexOf(mat); if (mi < 0) mi = l.mats.push(mat) - 1; let ce = null; if (o.ref === 'c') ce = [0, 1, 2].map(k => vs.reduce((a, p) => a + p[k], 0) / vs.length);
      for (const f0 of fs) { let f = f0; if (o.ref) { let nx = 0, ny = 0, nz = 0, m = [0, 0, 0]; f.forEach((a, i) => { const p = vs[a], q = vs[f0[(i + 1) % f0.length]]; nx += (p[1] - q[1]) * (p[2] + q[2]); ny += (p[2] - q[2]) * (p[0] + q[0]); nz += (p[0] - q[0]) * (p[1] + q[1]); m = m.map((w, k) => w + p[k] / f0.length); });
          const r = ce ? m.map((w, k) => w - ce[k]) : o.ref; if (nx * r[0] + ny * r[1] + nz * r[2] < 0) f = f0.slice().reverse(); }
        l.f.push(f.map(a => a + base)); l.m.push(mi); l.s.push(o.smooth ? 1 : 0); }
      let B = o.uv; if (!B) { B = [1e9, -1e9, 1e9, -1e9]; if (o.thr !== undefined) for (const p of vs) B = [Math.min(B[0], p[0]), Math.max(B[1], p[0]), Math.min(B[2], p[2]), Math.max(B[3], p[2])]; }
      for (const p of vs) { l.v.push(bend(X(p))); l.pane.push(o.thr === undefined ? 0 : (p[0] - B[0]) / (B[1] - B[0] || 1) * (o.halo ? 2 : 1) - (o.halo ? 1 : 0), o.thr === undefined ? 0 : (p[2] - B[2]) / (B[3] - B[2] || 1) * (o.halo ? 2 : 1) - (o.halo ? 1 : 0), o.thr ?? 0); }
    },
    box(x0, x1, y0, y1, z0, z1, mat, c = 0.03) { // chamfered block
      const X2 = [x0, x1], Y2 = [y0, y1], Z2 = [z0, z1]; c = Math.min(c, (x1 - x0) / 3, (y1 - y0) / 3, (z1 - z0) / 3); if (c <= 0) { const v = []; for (const z of Z2) for (const [i, j] of [[0, 0], [1, 0], [1, 1], [0, 1]]) v.push([X2[i], Y2[j], z]); return b.add(v, [[3, 2, 1, 0], [4, 5, 6, 7], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]], mat); }
      const v = [], id = (i, j, k, a) => (i * 4 + j * 2 + k) * 3 + a; for (const i of [0, 1]) for (const j of [0, 1]) for (const k of [0, 1]) for (const a of [0, 1, 2]) v.push([X2[i] + (a === 0 ? 0 : c * (1 - 2 * i)), Y2[j] + (a === 1 ? 0 : c * (1 - 2 * j)), Z2[k] + (a === 2 ? 0 : c * (1 - 2 * k))]);
      const f = []; for (const s of [0, 1]) { f.push([id(s, 0, 0, 0), id(s, 1, 0, 0), id(s, 1, 1, 0), id(s, 0, 1, 0)], [id(0, s, 0, 1), id(1, s, 0, 1), id(1, s, 1, 1), id(0, s, 1, 1)], [id(0, 0, s, 2), id(1, 0, s, 2), id(1, 1, s, 2), id(0, 1, s, 2)]); for (const t of [0, 1]) f.push([id(s, t, 0, 0), id(s, t, 1, 0), id(s, t, 1, 1), id(s, t, 0, 1)], [id(s, 0, t, 0), id(s, 1, t, 0), id(s, 1, t, 2), id(s, 0, t, 2)], [id(0, s, t, 1), id(1, s, t, 1), id(1, s, t, 2), id(0, s, t, 2)]); for (const t of [0, 1]) for (const u of [0, 1]) f.push([id(s, t, u, 0), id(s, t, u, 1), id(s, t, u, 2)]); }
      b.add(v, f, mat, { ref: 'c' }); },
    plate(poly, y, th, mat) { // flat shape [x,z].. facing -Y, th thick towards +Y
      let A = 0; poly.forEach((p, i) => { const q = poly[(i + 1) % poly.length]; A += p[0] * q[1] - q[0] * p[1]; }); const P = A < 0 ? poly.slice().reverse() : poly, n = P.length; // seen from -Y: counter-clockwise
      b.add([...P.map(p => [p[0], y, p[1]]), ...P.map(p => [p[0], y + th, p[1]])], [P.map((_, i) => i), P.map((_, i) => 2 * n - 1 - i), ...P.map((_, i) => [i, n + i, n + (i + 1) % n, (i + 1) % n])], mat); },
    pane(poly, y, mat, thr, uv, halo) { b.add(poly.map(p => [p[0], y, p[1]]), [poly.map((_, i) => i)], mat, { thr, uv, halo, ref: [0, -1, 0] }); },
    lathe(o, prof, mat, seg = 16, ax = 'z', thr) { const v = [], f = [], n = prof.length; for (const [r, h] of prof) for (let j = 0; j < seg; j++) { const a = TAU * j / seg, p = [r * Math.cos(a), r * Math.sin(a), h]; v.push(ax === 'z' ? [o[0] + p[0], o[1] + p[1], o[2] + h] : [o[0] + p[0], o[1] - h, o[2] + p[1]]); }
      for (let i = 0; i < n - 1; i++) for (let j = 0; j < seg; j++) f.push([i * seg + j, i * seg + (j + 1) % seg, (i + 1) * seg + (j + 1) % seg, (i + 1) * seg + j]); if (prof[0][0] > 0.001) f.push(Array.from({ length: seg }, (_, j) => seg - 1 - j)); if (prof[n - 1][0] > 0.001) f.push(Array.from({ length: seg }, (_, j) => (n - 1) * seg + j)); b.add(v, f, mat, { smooth: true, thr }); },
    ring(o, R, r, h, mat, seg = 24) { const v = [], f = []; [[R, 0], [R, h], [r, h], [r, 0]].forEach(([q, t]) => { for (let j = 0; j < seg; j++) { const a = TAU * j / seg; v.push([o[0] + q * Math.cos(a), o[1] - t, o[2] + q * Math.sin(a)]); } }); for (let i = 0; i < 4; i++) for (let j = 0; j < seg; j++) { const k = (i + 1) % 4; f.push([i * seg + j, i * seg + (j + 1) % seg, k * seg + (j + 1) % seg, k * seg + j]); } b.add(v, f, mat); },
    ball(o, r, mat, sc = [1, 1, 1], bump = 0, seg = 12, thr) { const v = [], f = [], R = Math.max(5, Math.round(seg * 0.6)); for (let i = 0; i <= R; i++) for (let j = 0; j < seg; j++) { const a = Math.PI * i / R, t = TAU * j / seg, q = r * (1 + bump * Math.sin(t * 4 + i) * Math.sin(a * 5)); v.push([o[0] + q * sc[0] * Math.sin(a) * Math.cos(t), o[1] + q * sc[1] * Math.sin(a) * Math.sin(t), o[2] - q * sc[2] * Math.cos(a)]); }
      for (let i = 0; i < R; i++) for (let j = 0; j < seg; j++) f.push([i * seg + j, i * seg + (j + 1) % seg, (i + 1) * seg + (j + 1) % seg, (i + 1) * seg + j]); b.add(v, f, mat, { smooth: true, thr }); },
    tube(pts, r, mat, seg = 8) { const v = [], f = [], nrm = a => { const l = Math.hypot(...a) || 1; return a.map(w => w / l); }, cr = (a, c) => [a[1] * c[2] - a[2] * c[1], a[2] * c[0] - a[0] * c[2], a[0] * c[1] - a[1] * c[0]]; let u = null;
      pts.forEach((p, i) => { const q0 = pts[Math.max(0, i - 1)], q1 = pts[Math.min(pts.length - 1, i + 1)], t = nrm(q1.map((w, k) => w - q0[k])); if (!u) u = nrm(cr(t, Math.abs(t[2]) > 0.8 ? [1, 0, 0] : [0, 0, 1])); u = nrm(u.map((w, k) => w - t[k] * (u[0] * t[0] + u[1] * t[1] + u[2] * t[2]))); const w = cr(t, u); for (let j = 0; j < seg; j++) { const a = TAU * j / seg; v.push(p.map((c, k) => c + r * (Math.cos(a) * u[k] + Math.sin(a) * w[k]))); } });
      for (let i = 0; i < pts.length - 1; i++) for (let j = 0; j < seg; j++) f.push([i * seg + j, i * seg + (j + 1) % seg, (i + 1) * seg + (j + 1) % seg, (i + 1) * seg + j]); const e = (pts.length - 1) * seg; f.push(Array.from({ length: seg }, (_, j) => seg - 1 - j), Array.from({ length: seg }, (_, j) => e + j)); b.add(v, f, mat, { smooth: true }); },
  };
  return b;
}

// ---------- roofs ----------
const PROF = [[0, 0], [0.09, 0.08], [0.21, 0.115], [0.33, 0.08], [0.42, 0], [0.71, -0.025], [1, 0]];
// one tiled slope: eaves along local x at y 0, climbing to +y. Rounded pantiles in overlapping courses, kicked-up corners.
function slope(b, L, run, rise, o) {
  const n = Math.max(2, Math.round(L / 0.42)), p = L / n, rows = Math.max(1, Math.round(run / 0.6)), lim = o.lim || (() => 1), up = o.up ?? 0.24, rnd = o.rnd;
  const H = (x, t) => rise * (0.7 * t + 0.3 * t * t) + up * Math.abs(2 * x / L) ** 5 * (1 - t) ** 2;
  b.main(() => {
    for (let r = 0; r < rows; r++) for (let c = 0; c < n; c++) {
      const x0 = -L / 2 + c * p; if (lim(x0 + p / 2) <= r / rows + 0.02) continue; const mat = rnd() < 0.13 ? 'tileHi' : 'tile', lift = 0.055 + rnd() * 0.02, v = [], f = [], g = [], q = PROF.length, drop = r ? lift + 0.02 : 0.16;
      for (const [u, h] of PROF) { const x = x0 + u * p, t = Math.min(r / rows, lim(x)); v.push([x, run * t, H(x, t) + h + lift]); } for (const [u, h] of PROF) { const x = x0 + u * p, t = Math.min((r + 1) / rows, lim(x)); v.push([x, run * t, H(x, t) + h]); }
      for (let i = 0; i < q - 1; i++) { f.push([i, i + 1, q + i + 1, q + i]); g.push([i, i + 1, q + i + 1, q + i]); }
      b.add(v, f, mat, { smooth: true, ref: [0, 0, 1] }); b.add([...v.slice(0, q), ...v.slice(0, q).map(w => [w[0], w[1] + 0.01, w[2] - drop])], g, r ? 'tile' : 'tileHi', { ref: [0, -1, 0] });
      if (!r) b.lathe([x0 + 0.21 * p, 0.0, H(x0 + 0.21 * p, 0) + 0.075], [[0.105, 0], [0.105, 0.05], [0.07, 0.065]], 'tileHi', 10, 'y');
    }
    const nx = 12, ny = 4, v = [], f = []; for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const x = -L / 2 + L * i / nx, t = Math.min(j / ny, lim(x)); v.push([x, run * t + 0.04, H(x, t) - 0.15]); }
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) f.push([j * (nx + 1) + i, j * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i]); b.add(v, f, 'soffit', { ref: [0, 0, -1] });
    const tr = Math.min(1, 1.5 / run), nr = Math.round(L / 0.42); if (run > 1.4) for (let i = 1; i < nr; i++) { const x = -L / 2 + L * i / nr, t1 = Math.min(tr, lim(x)); if (t1 < 0.12) continue; b.tube([0.02, 0.5, 1].map(k => [x, run * t1 * k + 0.05, H(x, t1 * k) - 0.19]), 0.05, 'wood', 4); } // rafters: what the street sees
    const w = []; for (let i = 0; i <= nx; i++) { const x = -L / 2 + L * i / nx; w.push([x, 0.03, H(x, 0) - 0.02], [x, 0.03, H(x, 0) - 0.17]); } b.add(w, Array.from({ length: nx }, (_, i) => [2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2]), 'trim', { ref: [0, -1, 0] });
    if (o.verge) for (const s of [-1, 1]) { const T = [0, 0.15, 0.32, 0.5, 0.68, 0.85, 1], x = s * L / 2; b.tube(T.map(t => [x - s * 0.08, run * t, H(x, t) + 0.09]), 0.115, 'tileHi');
      b.at([x, 0, 0], HP, () => b.plate([...T.map(t => [run * t, H(x, t) + 0.02]), ...T.slice().reverse().map(t => [run * t, H(x, t) - 0.27])], s > 0 ? -0.05 : -0.02, 0.07, 'trim')); }
  });
  return H;
}
function ridge(b, a, c, sag = 0.16) { b.main(() => { const N = 8, P = Array.from({ length: N + 1 }, (_, i) => { const u = i / N; return a.map((w, k) => w + (c[k] - w) * u + (k === 2 ? sag * (2 * u - 1) ** 4 : 0)); }); b.tube(P.map(p => [p[0], p[1], p[2] - 0.02]), 0.21, 'tile', 10); b.tube(P.map(p => [p[0], p[1], p[2] + 0.17]), 0.13, 'tileHi', 10);
  for (const [e, s] of [[P[0], -1], [P[N], 1]]) { const d = [c[0] - a[0], c[1] - a[1]], h = Math.atan2(d[1], d[0]); b.at(e, h, () => b.at([s * 0.02, 0, 0], s > 0 ? HP : -HP, () => { b.lathe([0, 0, 0.08], [[0.3, -0.05], [0.3, 0.06], [0.2, 0.11]], 'tile', 14, 'y'); b.ball([0, -0.1, 0.08], 0.11, 'tileHi', [1, 0.6, 1]); b.ball([-0.2, 0, 0.36], 0.1, 'tileHi'); b.ball([0.2, 0, 0.36], 0.1, 'tileHi'); })); } }); }
const under = (rise, run, ov, d) => { const c = t => 0.7 * t + 0.3 * t * t, t = (ov + d) / run; return rise * (c(t) - c(ov / run)); };
function roof(b, p, rnd) { // main roof on the wall top; returns ridge height
  const { W, D, top, rise, ov } = p, c = t => 0.7 * t + 0.3 * t * t;
  const half = (p.roof === 'x' ? D : W) / 2, run = half + ov, z = top - rise * c(ov / run) + 0.12, o = { rnd, verge: true };
  const gable = (w, d) => { const n = 6, pts = [[-w, p.z1], [w, p.z1]]; for (let i = 0; i <= n; i++) pts.push([w - w * i / n, top + under(rise, run, ov, w * i / n) - 0.04]); for (let i = n - 1; i >= 0; i--) pts.push([-(w - w * i / n), top + under(rise, run, ov, w * i / n) - 0.04]); return pts; };
  if (p.roof === 'x') { const L = W + 1.1; b.main(() => b.at([W / 2, D / 2, 0], HP, () => b.plate(gable(D / 2), 0, W, 'wall'))); b.at([0, -ov, z], 0, () => slope(b, L, run, rise, o)); b.at([0, D + ov, z], Math.PI, () => slope(b, L, run, rise, o)); ridge(b, [-L / 2 - 0.05, D / 2, z + rise + 0.1], [L / 2 + 0.05, D / 2, z + rise + 0.1]); }
  if (p.roof === 'y') { const L = D + 1.2; b.main(() => b.plate(gable(W / 2), 0, D, 'wall')); b.at([-W / 2 - ov, D / 2, z], -HP, () => slope(b, L, run, rise, o)); b.at([W / 2 + ov, D / 2, z], HP, () => slope(b, L, run, rise, o)); ridge(b, [0, D / 2 - L / 2 - 0.05, z + rise + 0.1], [0, D / 2 + L / 2 + 0.05, z + rise + 0.1]); }
  if (p.roof === 'hip') { const L = W + 2 * ov, M = D * 0.94 + 2 * ov, r2 = M / 2, y0 = D / 2; b.main(() => b.box(-W / 2, W / 2, 0, D, p.z1, top + 0.1, 'wall', 0.05)); const q = { rnd, up: 0.3 };
    b.at([0, y0 - r2, z], 0, () => slope(b, L, r2, rise, { ...q, lim: x => Math.min(1, (L / 2 - Math.abs(x)) / r2) })); b.at([0, y0 + r2, z], Math.PI, () => slope(b, L, r2, rise, { ...q, lim: x => Math.min(1, (L / 2 - Math.abs(x)) / r2) }));
    for (const s of [-1, 1]) { b.at([s * L / 2, y0, z], s > 0 ? HP : -HP, () => slope(b, M, r2, rise, { ...q, lim: x => 1 - Math.abs(x) / r2 })); b.main(() => { for (const k of [-1, 1]) { const P = Array.from({ length: 7 }, (_, i) => { const t = i / 6; return [s * (L / 2 - r2 * t), y0 + k * (r2 - r2 * t), z + rise * c(t) + 0.3 * (1 - t) ** 3 + 0.12]; }); b.tube(P, 0.15, 'tileHi'); b.ball(P[0], 0.2, 'tileHi'); } }); }
    ridge(b, [-(L / 2 - r2) - 0.1, y0, z + rise + 0.12], [L / 2 - r2 + 0.1, y0, z + rise + 0.12], 0.08); }
  return z + rise + 0.45;
}
// small tiled roof over the ground floor
function skirt(b, x0, x1, z, run, rise, rnd, posts = true) { const L = x1 - x0; b.at([(x0 + x1) / 2, -run, z], 0, () => slope(b, L, run, rise, { rnd, verge: true, up: 0.1 })); b.main(() => { b.tube([[x0, -0.06, z + rise + 0.09], [x1, -0.06, z + rise + 0.09]], 0.1, 'tileHi'); if (posts) for (const x of [x0 + 0.35, x1 - 0.35]) { b.tube([[x, -0.02, z - 0.55], [x, -run * 0.72, z + 0.02]], 0.055, 'wood'); } }); }

// ---------- parts, all on a wall whose outside is y < 0 ----------
const rect = (x0, x1, z0, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
const CAT = [[-0.2, 0], [0.2, 0], [0.24, 0.16], [0.2, 0.34], [0.12, 0.46], [0.17, 0.58], [0.17, 0.82], [0.09, 0.72], [-0.07, 0.72], [-0.15, 0.82], [-0.15, 0.58], [-0.1, 0.46], [-0.2, 0.3], [-0.24, 0.14]];
const VASE = [[-0.1, 0], [0.1, 0], [0.14, 0.14], [0.06, 0.3], [0.12, 0.5], [0.24, 0.62], [0.08, 0.56], [0.06, 0.8], [-0.02, 0.56], [-0.2, 0.7], [-0.1, 0.5], [-0.06, 0.3], [-0.14, 0.14]];
function halo(b, x, z, r, thr, y = -0.13) { b.halo(() => b.pane(rect(x - r, x + r, z - r, z + r), y, 'halo', thr, undefined, true)); }
function win(b, x, z, w, h, o = {}) { // x centre, z sill
  const x0 = x - w / 2, x1 = x + w / 2, z1 = z + h, thr = o.thr ?? 0.3, fr = o.frame || 'trim', uv = [x0, x1, z, z1], cu = o.curtain || 'curtain';
  b.glass(() => { b.pane(rect(x0, x1, z, z1), -0.03, o.paper ? 'shoji' : 'glass', thr, uv);
    if (!o.paper && cu !== 'none') { for (const s of [-1, 1]) { const e = s < 0 ? x0 : x1, k = q => e - s * w * q; b.pane([[e, z], [k(0.17), z], [k(0.08), z + h * 0.36], [k(0.16), z + h * 0.62], [k(0.3), z1], [e, z1]], -0.036, cu, thr, uv); } const n = 6, P = [[x0, z1], [x1, z1]]; for (let i = 0; i <= n * 2; i++) P.push([x1 - w * i / (n * 2), z1 - h * (0.1 + (i % 2 ? 0.05 : 0))]); b.pane(P, -0.041, cu, thr, uv); }
    const S = o.shape; if (S) { const k = Math.min(0.95, h * 0.62); b.pane((S === 'cat' ? CAT : VASE).map(q => [x + (o.sx ?? 0.16) * w + q[0] * k, z + 0.04 + q[1] * k]), -0.046, 'shape', thr, uv); } });
  b.fine(() => { const t = 0.085, d = 0.12; b.box(x0 - t, x0 + 0.01, -d, 0, z, z1, fr, 0.015); b.box(x1 - 0.01, x1 + t, -d, 0, z, z1, fr, 0.015); b.box(x0 - t - 0.03, x1 + t + 0.03, -d - 0.02, 0, z1, z1 + t + 0.03, fr, 0.015); b.box(x0 - t - 0.06, x1 + t + 0.06, -d - 0.09, 0, z - t, z, fr, 0.015);
    const nx = o.nx ?? 2, nz = o.nz ?? 1; for (let i = 1; i < nx; i++) { const X = x0 + w * i / nx; b.box(X - 0.028, X + 0.028, -0.09, -0.03, z, z1, fr, 0); } for (let i = 1; i < nz; i++) { const Z = z + h * i / nz; b.box(x0, x1, -0.075, -0.03, Z - 0.02, Z + 0.02, fr, 0); }
    if (o.bars) for (let i = 1; i < o.bars; i++) { const X = x0 + w * i / o.bars; b.box(X - 0.03, X + 0.03, -0.13, -0.08, z, z1, 'wood', 0); }
    if (o.shutters) for (const s of [-1, 1]) { const c = s < 0 ? x0 - 0.1 - w * 0.2 : x1 + 0.1 + w * 0.2, q = w * 0.19; b.box(c - q, c + q, -0.08, 0, z - 0.02, z1 + 0.04, 'cloth', 0.02); for (let i = 1; i < 6; i++) b.box(c - q + 0.05, c + q - 0.05, -0.11, -0.07, z + h * i / 6 - 0.03, z + h * i / 6 + 0.03, 'cloth', 0); } });
  if (o.awning) b.main(() => { const n = Math.round((w + 0.5) / 0.26), L = w + 0.5, q = L / n; for (let i = 0; i < n; i++) { const a = x - L / 2 + i * q, m = i % 2 ? 'white' : 'cloth', za = z1 + 0.42, zb = z1 + 0.1; b.add([[a, 0, za], [a + q, 0, za], [a + q, -0.62, zb], [a, -0.62, zb]], [[0, 1, 2, 3]], m, { ref: [0, 0, 1] }); b.add([[a, 0, za - 0.03], [a + q, 0, za - 0.03], [a + q, -0.61, zb - 0.03], [a, -0.61, zb - 0.03]], [[0, 1, 2, 3]], m, { ref: [0, 0, -1] }); const F = [[a, zb + 0.02], [a + q, zb + 0.02]]; for (let k = 0; k <= 6; k++) F.push([a + q / 2 + q / 2 * Math.cos(Math.PI * k / 6), zb - 0.1 - q * 0.45 * Math.sin(Math.PI * k / 6)]); b.plate(F, -0.63, 0.02, m); } });
  if (o.flowers) { const c = o.flowers, rnd = rng(Math.round(x * 97 + z * 31 + 400)); b.main(() => b.box(x0 - 0.05, x1 + 0.05, -0.45, -0.13, z - 0.38, z - 0.1, o.boxMat || 'wood', 0.03)); b.fine(() => { const n = Math.round(w / 0.2); for (let i = 0; i <= n; i++) { const X = x0 + w * i / n, hh = z - 0.05 + rnd() * 0.08; b.ball([X, -0.3 - rnd() * 0.06, hh], 0.15 + rnd() * 0.05, i % 2 ? 'leaf' : 'leafHi', [1, 1, 0.85], 0.12, 9); if (rnd() < 0.8) b.ball([X + 0.06, -0.42 - rnd() * 0.05, hh + 0.09], 0.075, c[i % c.length], [1, 1, 1], 0.2, 7); if (rnd() < 0.5) b.ball([X, -0.46, hh - 0.2 - rnd() * 0.15], 0.09, 'leafHi', [0.8, 0.6, 1.3], 0.1, 8); } }); }
  if (o.halo !== 0) halo(b, x, z + h * 0.5, Math.max(w, h) * (o.halo || 0.95), thr);
}
function round(b, x, z, r, thr, fr = 'trim') { const P = Array.from({ length: 28 }, (_, i) => [x + r * Math.cos(TAU * i / 28), z + r * Math.sin(TAU * i / 28)]); b.glass(() => b.pane(P, -0.03, 'shoji', thr)); b.fine(() => { b.ring([x, 0, z], r + 0.13, r - 0.01, 0.13, fr); for (const k of [-0.45, 0, 0.45]) { const q = r * Math.sqrt(1 - k * k); b.box(x + k * r - 0.025, x + k * r + 0.025, -0.09, -0.03, z - q, z + q, 'wood', 0); b.box(x - q, x + q, -0.08, -0.03, z + k * r - 0.022, z + k * r + 0.022, 'wood', 0); } }); halo(b, x, z, r * 2.1, thr); }
function lampAt(b, x, z, thr = 0.1) { b.fine(() => { b.tube([[x, 0, z + 0.2], [x, -0.16, z + 0.27], [x, -0.26, z + 0.2]], 0.022, 'dark', 6); b.lathe([x, -0.26, z + 0.08], [[0.2, 0], [0.16, 0.07], [0.05, 0.14]], 'dark', 14); }); b.glass(() => b.ball([x, -0.26, z + 0.03], 0.11, 'bulb', [1, 1, 1], 0, 12, thr)); halo(b, x, z - 0.02, 0.95, thr, -0.42); }
function lantern(b, x, y, z, s = 1, thr = 0.12, k = 'a') { b.on(`lantern_${k}`, { ink: 0.013, lit: true, pivot: [x, y, z + 0.62 * s], sway: [0.09, 0.075, x * 3], swayAxis: 1 }, () => { b.tube([[x, y, z + 0.62 * s], [x, y, z + 0.42 * s]], 0.015, 'dark', 6); b.lathe([x, y, z], [[0.13, -0.42], [0.13, -0.36], [0.2, -0.3], [0.24, -0.18], [0.25, 0], [0.24, 0.18], [0.2, 0.3], [0.13, 0.36]].map(q => [q[0] * s, q[1] * s]), 'lantern', 16, 'z', thr); for (const h of [-0.41, 0.38]) b.lathe([x, y, z + h * s], [[0.15 * s, -0.035 * s], [0.15 * s, 0.035 * s]], 'dark', 14); for (const h of [-0.24, -0.08, 0.08, 0.24]) b.ring2(x, y, z + h * s, (Math.abs(h) > 0.2 ? 0.228 : 0.25) * s); }); halo(b, x, z, 0.95 * s, thr, y - 0.3 * s); }
function door(b, x, w, h, o = {}) { const x0 = x - w / 2, x1 = x + w / 2, thr = o.thr ?? 0.2, uv = [x0, x1, 0.2, h];
  b.glass(() => b.pane(rect(x0, x1, 0.16, h), -0.03, 'shoji', thr, uv));
  b.main(() => { b.box(x0 - 0.14, x0, -0.16, 0, 0, h + 0.02, 'wood', 0.02); b.box(x1, x1 + 0.14, -0.16, 0, 0, h + 0.02, 'wood', 0.02); b.box(x0 - 0.24, x1 + 0.24, -0.2, 0, h, h + 0.17, 'wood', 0.03); b.box(x0 - 0.3, x1 + 0.3, -0.75, 0, 0, 0.16, 'stone', 0.05); });
  b.fine(() => { for (const [a, c, y] of [[x0, x + 0.05, -0.07], [x - 0.05, x1, -0.11]]) { b.box(a, a + 0.07, y - 0.03, y + 0.03, 0.16, h, 'wood', 0); b.box(c - 0.07, c, y - 0.03, y + 0.03, 0.16, h, 'wood', 0); b.box(a, c, y - 0.03, y + 0.03, 0.16, 0.72, 'wood', 0.02); b.box(a, c, y - 0.03, y + 0.03, h - 0.08, h, 'wood', 0); for (let i = 1; i < 4; i++) b.box(a + (c - a) * i / 4 - 0.016, a + (c - a) * i / 4 + 0.016, y - 0.02, y + 0.02, 0.72, h, 'wood', 0); for (let i = 1; i < 4; i++) b.box(a, c, y - 0.02, y + 0.02, 0.72 + (h - 0.72) * i / 4 - 0.016, 0.72 + (h - 0.72) * i / 4 + 0.016, 'wood', 0); } }); halo(b, x, h * 0.6, w * 0.95, thr, -0.17); }
function noren(b, x, z, w, h, n, mat = 'cloth', y = -0.32) { b.fine(() => b.tube([[x - w / 2 - 0.12, y, z], [x + w / 2 + 0.12, y, z]], 0.03, 'wood')); for (let i = 0; i < n; i++) b.on(`noren_${i}`, { ink: 0.013, pivot: [x, y, z], sway: [0.13, 0.085, i * 0.7], swayAxis: 0 }, () => { const q = w / n, a = x - w / 2 + i * q + 0.015, c = a + q - 0.03; b.plate([[a, z + 0.03], [c, z + 0.03], [c + 0.02, z - h * 0.5], [c - 0.01, z - h], [(a + c) / 2, z - h - 0.03], [a + 0.01, z - h], [a - 0.02, z - h * 0.5]], y - 0.012, 0.024, mat); b.lathe([(a + c) / 2, y - 0.012, z - h * 0.52], [[q * 0.27, 0], [q * 0.27, 0.012]], 'white', 16, 'y'); b.lathe([(a + c) / 2 + q * 0.1, y - 0.024, z - h * 0.52 + q * 0.06], [[q * 0.2, 0], [q * 0.2, 0.008]], mat, 14, 'y'); }); }
function futon(b, x, y, z, w, k, m = 'cloth', len = 0.85) { b.on(`futon_${k}`, { ink: 0.02, pivot: [x, y, z + 0.06], sway: [0.035, 0.06, x], swayAxis: 0 }, () => { const n = 5, q = w / n; for (let i = 0; i < n; i++) { const P = [[-0.16, -len], [-0.17, -len * 0.5], [-0.13, -0.02], [-0.07, 0.1], [0.05, 0.1], [0.11, 0], [0.13, -0.35], [0.05, -0.36], [0.03, 0.0], [-0.03, 0.01], [-0.07, -0.1], [-0.07, -len * 0.5], [-0.05, -len + 0.03]]; b.at([x - w / 2 + (i + 1) * q, y, z], HP, () => b.plate(P, 0, q, i % 2 ? 'white' : m)); } }); }
function rail(b, x0, x1, dep, z, o = {}) { // balcony: slab, railing, brackets
  const m = o.mat || 'wood', h = 0.95, st = o.style || 'bars', run = (p, q, n) => { for (let i = 0; i <= n; i++) { const t = i / n, X = p[0] + (q[0] - p[0]) * t, Y = p[1] + (q[1] - p[1]) * t; b.box(X - 0.03, X + 0.03, Y - 0.03, Y + 0.03, z, z + h, m, 0); } };
  b.main(() => { b.box(x0 - 0.08, x1 + 0.08, -dep - 0.08, 0, z - 0.2, z, o.slab || m, 0.04); for (const x of [x0 + 0.3, x1 - 0.3]) b.tube([[x, 0, z - 0.85], [x, -dep * 0.8, z - 0.18]], 0.06, 'wood'); b.box(x0 - 0.1, x1 + 0.1, -dep - 0.07, -dep + 0.07, z + h, z + h + 0.1, m, 0.03); for (const x of [x0, x1]) b.box(x - 0.06, x + 0.06, -dep, 0, z + h, z + h + 0.1, m, 0.03); for (const x of [x0, x1]) b.box(x - 0.07, x + 0.07, -dep - 0.07, -dep + 0.07, z, z + h + 0.18, m, 0.03);
    if (st === 'panel') { b.box(x0, x1, -dep - 0.03, -dep + 0.03, z + 0.1, z + h - 0.08, o.fill || 'cloth', 0.02); for (const x of [x0, x1]) b.box(x - 0.03, x + 0.03, -dep, 0, z + 0.1, z + h - 0.08, o.fill || 'cloth', 0.02); } });
  b.fine(() => { if (st === 'bars') { run([x0, -dep], [x1, -dep], Math.round((x1 - x0) / 0.24)); run([x0, -dep], [x0, 0], 4); run([x1, -dep], [x1, 0], 4); } if (st === 'cross') { const n = Math.round((x1 - x0) / 0.9), q = (x1 - x0) / n; for (let i = 0; i < n; i++) { const a = x0 + i * q; b.tube([[a, -dep, z + 0.05], [a + q, -dep, z + h]], 0.03, m, 6); b.tube([[a + q, -dep, z + 0.05], [a, -dep, z + h]], 0.03, m, 6); b.box(a - 0.035, a + 0.035, -dep - 0.03, -dep + 0.03, z, z + h, m, 0); } run([x0, -dep], [x0, 0], 3); run([x1, -dep], [x1, 0], 3); } if (st === 'panel') for (let i = 1, n = Math.round((x1 - x0) / 0.5); i < n; i++) { const X = x0 + (x1 - x0) * i / n; b.box(X - 0.025, X + 0.025, -dep - 0.06, -dep, z + 0.05, z + h, m, 0); } }); }
function ac(b, x, z, k, y = -0.04) { b.main(() => { b.box(x - 0.45, x + 0.45, y - 0.42, y, z, z + 0.68, 'metal', 0.05); b.tube([[x + 0.36, y - 0.15, z + 0.66], [x + 0.4, y - 0.12, z + 0.95], [x + 0.4, y, z + 1.05]], 0.045, 'trim'); }); b.fine(() => { b.lathe([x - 0.1, y - 0.42, z + 0.34], [[0.28, 0], [0.28, 0.02]], 'dark', 20, 'y'); b.ring([x - 0.1, y - 0.42, z + 0.34], 0.3, 0.25, 0.06, 'metal', 20); for (let i = 0; i < 4; i++) b.box(x + 0.25, x + 0.39, y - 0.45, y - 0.41, z + 0.15 + i * 0.1, z + 0.19 + i * 0.1, 'dark', 0); for (const s of [-0.3, 0.3]) b.box(x + s - 0.05, x + s + 0.05, y - 0.4, y, z - 0.08, z, 'dark', 0); });
  b.on(`fan_${k}`, { ink: 0, pivot: [x - 0.1, y - 0.45, z + 0.34], spin: 0.33 }, () => { for (let i = 0; i < 3; i++) { const a = TAU * i / 3, P = [[0.03, -0.03], [0.14, -0.1], [0.23, -0.05], [0.23, 0.06], [0.12, 0.05], [0.03, 0.03]].map(([r, t]) => [x - 0.1 + r * Math.cos(a) - t * Math.sin(a), z + 0.34 + r * Math.sin(a) + t * Math.cos(a)]); b.plate(P, y - 0.455, 0.01, 'metal'); } }); }
function plant(b, x, y, z, r, kind, seed, pm = 'pot') { const rnd = rng(seed * 131 + 7); b.main(() => b.lathe([x, y, z], [[r * 0.62, 0], [r * 0.86, r * 1.05], [r * 1.02, r * 1.05], [r * 1.02, r * 1.35], [r * 0.8, r * 1.35]], pm, 14)); const t = z + r * 1.3; b.fine(() => {
  if (kind === 'hyd') { b.ball([x, y, t + r * 0.75], r * 1.25, 'leaf', [1, 1, 0.85], 0.12, 12); const C = ['blue', 'lilac', 'pink']; for (let i = 0; i < 7; i++) { const a = i * 2.4, e = i < 2 ? 0.3 : 1; b.ball([x + r * 1.0 * e * Math.cos(a), y + r * 1.0 * e * Math.sin(a), t + r * (1.65 - e * 0.75 + rnd() * 0.35)], r * 0.52, C[(seed + i) % 3], [1, 1, 0.85], 0.16, 10); } }
  if (kind === 'blade') for (let i = 0; i < 9; i++) { const a = i * 2.4, l = r * (3.2 + rnd() * 1.6), k = r * (0.5 + rnd() * 0.9); b.add([[x + 0.04 * Math.sin(a), y - 0.04 * Math.cos(a), t - 0.05], [x - 0.04 * Math.sin(a), y + 0.04 * Math.cos(a), t - 0.05], [x + k * 0.5 * Math.cos(a) - r * 0.2 * Math.sin(a), y + k * 0.5 * Math.sin(a) + r * 0.2 * Math.cos(a), t + l * 0.55], [x + k * 1.6 * Math.cos(a), y + k * 1.6 * Math.sin(a), t + l], [x + k * 0.5 * Math.cos(a) + r * 0.2 * Math.sin(a), y + k * 0.5 * Math.sin(a) - r * 0.2 * Math.cos(a), t + l * 0.55]], [[0, 1, 2, 3, 4]], i % 2 ? 'leaf' : 'leafHi'); }
  if (kind === 'bush') { for (let i = 0; i < 5; i++) { const a = i * 2.4, e = i ? r * 0.6 : 0; b.ball([x + e * Math.cos(a), y + e * Math.sin(a), t + r * (i ? 0.6 : 1.3) + rnd() * r * 0.4], r * 0.85, i % 2 ? 'leafHi' : 'leaf', [1, 1, 1], 0.12, 10); } for (let i = 0; i < 6; i++) { const a = i * 1.9 + 3.6; b.ball([x + r * 1.15 * Math.cos(a), y + r * 1.15 * Math.sin(a), t + r * (0.5 + rnd() * 1.3)], r * 0.24, ['red', 'sun', 'pink'][seed % 3], [1, 1, 1], 0, 7); } }
  if (kind === 'sun') for (let i = 0; i < 3; i++) { const X = x + (i - 1) * r * 0.9, h = r * (4 + (i % 2) * 1.6 + rnd()); b.tube([[x, y, t - 0.05], [X, y, t + h]], 0.025, 'leaf', 6); b.lathe([X, y - 0.03, t + h], Array.from({ length: 2 }, (_, k) => [r * 0.85, k * 0.03]), 'sun', 11, 'y'); b.lathe([X, y - 0.06, t + h], [[r * 0.4, 0], [r * 0.36, 0.05]], 'pot', 10, 'y'); b.ball([X + 0.08, y - 0.02, t + h * 0.5], r * 0.5, 'leafHi', [1.4, 0.3, 0.6], 0, 8); } }); }
function siding(b, x0, x1, z0, z1, mat, n) { b.main(() => { const h = (z1 - z0) / n; for (let i = 0; i < n; i++) { const a = z0 + i * h; b.add([[x0, -0.05, a], [x1, -0.05, a], [x1, -0.02, a + h], [x0, -0.02, a + h], [x0, 0, a], [x1, 0, a]], [[0, 1, 2, 3], [4, 5, 1, 0]], mat); } }); }
const proud = (b, fn) => b.at([0, -0.035, 0], 0, fn); // openings on boarded walls stand clear of the boards
function pipe(b, x, top, m = 'trim') { b.fine(() => { b.tube([[x, -0.5, top + 0.02], [x, -0.12, top - 0.35], [x, -0.1, top - 0.6], [x, -0.1, 0.25], [x, -0.3, 0.1]], 0.05, m); for (const z of [1.2, 2.4, 4]) b.box(x - 0.08, x + 0.08, -0.17, 0, z, z + 0.06, m, 0); }); }
function antenna(b, x, y, z) { b.fine(() => { b.tube([[x, y, z - 0.6], [x, y, z + 1.5]], 0.03, 'metal', 6); b.tube([[x - 0.7, y, z + 1.35], [x + 0.6, y, z + 1.35]], 0.022, 'metal', 6); for (let i = 0; i < 6; i++) { const X = x - 0.66 + i * 0.24, l = 0.18 + i * 0.05; b.tube([[X, y - l, z + 1.35], [X, y + l, z + 1.35]], 0.016, 'metal', 6); } }); }
function mailbox(b, x, z) { b.main(() => { b.box(x - 0.19, x + 0.19, -0.24, 0, z, z + 0.34, 'red', 0.04); }); b.fine(() => { b.box(x - 0.13, x + 0.13, -0.26, -0.23, z + 0.22, z + 0.26, 'dark', 0); b.box(x - 0.22, x + 0.22, -0.28, 0, z + 0.33, z + 0.38, 'red', 0.015); }); }
function timber(b, W, z0, z1, xs) { b.main(() => { for (const x of xs) b.box(x - 0.08, x + 0.08, -0.06, 0.02, z0, z1, 'wood', 0.02); }); }

// ---------- the six houses ----------
const DRESS = [
  (b, p, r) => { const w = p.W / 2; // 0 family house: blue tiles, long balcony with futons
    siding(b, -w, w, 0.3, 2.62, 'low', 8); timber(b, w, 0.3, 5.45, [-w + 0.08, w - 0.08]); skirt(b, -w - 0.25, 0.75, 2.62, 1.15, 0.5, r); proud(b, () => door(b, -1.75, 1.7, 2.15, { thr: 0.15 })); lampAt(b, -0.45, 1.95);
    proud(b, () => win(b, 1.75, 0.95, 1.9, 1.3, { thr: 0.3, shape: 'cat', flowers: ['pink', 'white', 'red'], awning: true })); win(b, -1.75, 3.55, 1.5, 1.35, { thr: 0.42, shape: 'vase', nx: 2, curtain: 'curtainB' }); win(b, 1.55, 3.1, 2.2, 1.95, { thr: 0.25, nx: 3, curtain: 'curtain' });
    rail(b, 0.25, 3.1, 1.0, 2.98, { style: 'bars', mat: 'trim' }); futon(b, 0.95, -1.0, 4.0, 0.95, 'a'); futon(b, 2.2, -1.0, 4.0, 0.95, 'b', 'blue', 0.7); ac(b, 2.95, 0.35, 'a'); plant(b, -3.0, -0.45, 0, 0.27, 'hyd', 1); plant(b, -0.5, -0.4, 0, 0.21, 'bush', 2, 'potB'); plant(b, 0.1, -0.45, 0, 0.26, 'hyd', 3); plant(b, 1.2, -0.45, 0, 0.18, 'blade', 4); mailbox(b, -0.45, 1.1); pipe(b, -w + 0.3, 5.4); antenna(b, 1.9, 3.4, 7.4); },
  (b, p, r) => { const w = p.W / 2; // 1 pink gable to the street, bay window, moon window
    timber(b, w, 0, 5.2, [-w + 0.08, w - 0.08]); b.main(() => { b.box(-w - 0.03, w + 0.03, -0.09, 0.02, 2.72, 2.92, 'wood', 0.02); b.box(-w, w, -0.08, 0.02, 5.1, 5.27, 'wood', 0.02); for (const s of [-1, 1]) b.tube([[s * 2.05, -0.02, 5.25], [s * 1.0, -0.02, 6.2]], 0.07, 'wood'); });
    round(b, 0, 6.02, 0.5, 0.3); b.main(() => { b.box(-1.75, 1.75, -0.6, 0, 3.3, 3.62, 'wood', 0.04); b.box(-1.65, 1.65, -0.5, 0, 3.6, 4.85, 'wall', 0.03); for (const s of [-1, 0, 1]) b.tube([[s * 1.3, 0, 2.85], [s * 1.3, -0.5, 3.32]], 0.06, 'wood'); });
    b.at([0, -0.5, 0], 0, () => win(b, 0, 3.72, 2.9, 1.05, { thr: 0.25, nx: 4, shape: 'vase', sx: -0.22, halo: 0.7 })); skirt(b, -1.95, 1.95, 4.86, 0.75, 0.3, r, false);
    door(b, 1.35, 1.6, 2.15, { thr: 0.15 }); noren(b, 1.35, 2.14, 1.6, 0.62, 4); win(b, -1.35, 0.95, 1.7, 1.25, { thr: 0.38, shape: 'cat', sx: -0.12, flowers: ['sun', 'white'], curtain: 'curtainB', frame: 'wood' }); b.main(() => { b.box(-w - 0.02, w + 0.02, -0.06, 0.02, 0, 0.55, 'cloth', 0.02); });
    lampAt(b, 0.05, 2.1); plant(b, -2.45, -0.4, 0, 0.25, 'sun', 5); plant(b, -1.8, -0.35, 0, 0.18, 'bush', 7, 'potB'); plant(b, 0.12, -0.45, 0, 0.24, 'hyd', 6); plant(b, 2.55, -0.4, 0, 0.24, 'blade', 8, 'potB'); mailbox(b, 0.05, 1.15); pipe(b, w - 0.25, 5.1); },
  (b, p, r) => { const w = p.W / 2; // 2 machiya: long lattice front, slatted upper windows, lanterns, blind
    skirt(b, -w - 0.3, w + 0.3, 2.66, 1.3, 0.55, r); timber(b, w, 0, 2.7, [-w + 0.08, -0.55, 1.75, w - 0.08]); timber(b, w, 3.2, 5.1, [-w + 0.08, 0, w - 0.08]); b.main(() => b.box(-w, w, -0.05, 0.02, 4.82, 5.0, 'wood', 0.02));
    win(b, -2.05, 0.7, 2.6, 1.6, { paper: true, thr: 0.2, nx: 1, bars: 15, frame: 'wood', halo: 0.75 }); door(b, 0.6, 1.8, 2.2, { thr: 0.12 }); noren(b, 0.6, 2.2, 1.9, 0.8, 4, 'cloth', -0.42); win(b, 2.6, 0.9, 1.2, 1.35, { thr: 0.36, frame: 'wood', shape: 'vase', sx: 0, curtain: 'none', bars: 5 });
    for (const [x, q] of [[-1.8, 0.3], [1.8, 0.45]]) win(b, x, 3.62, 2.5, 0.95, { paper: true, thr: q, nx: 1, bars: 11, frame: 'trim', halo: 0.6 }); lantern(b, -0.75, -0.75, 1.95, 1.15, 0.1, 'a'); lantern(b, 1.95, -0.75, 1.95, 1.15, 0.1, 'b');
    b.main(() => { b.box(-3.4, -0.85, -0.62, -0.18, 0.36, 0.46, 'trim', 0.03); for (const x of [-3.2, -1.05]) b.box(x - 0.05, x + 0.05, -0.55, -0.25, 0, 0.37, 'wood', 0); }); plant(b, -3.0, -0.4, 0.46, 0.15, 'bush', 9, 'potB'); plant(b, -2.4, -0.42, 0.46, 0.16, 'hyd', 10); plant(b, 2.35, -0.45, 0, 0.22, 'blade', 11, 'potB'); plant(b, 2.95, -0.5, 0, 0.28, 'hyd', 12); plant(b, 3.45, -0.35, 0, 0.18, 'bush', 13);
    b.main(() => { for (let i = 0; i < 3; i++) b.box(-0.6 + i * 1.2 - 0.35, -0.6 + i * 1.2 + 0.35, -0.03, 0.02, 5.05, 5.08, 'trim', 0); }); },
  (b, p, r) => { const w = p.W / 2; // 3 mint seaside-modern: two balconies, striped awning, dish, water tank
    b.main(() => { b.box(-w - 0.04, w + 0.04, -0.07, 0.02, 2.6, 2.82, 'trim', 0.03); b.box(-w - 0.02, w + 0.02, -0.05, 0.02, 0, 0.5, 'cloth', 0.02); }); win(b, -1.45, 0.95, 2.2, 1.35, { thr: 0.22, nx: 3, awning: true, shape: 'cat', sx: 0.2, flowers: ['red', 'pink'], boxMat: 'trim' }); door(b, 1.65, 1.5, 2.15, { thr: 0.15 }); lampAt(b, 0.45, 2.0);
    rail(b, -w + 0.15, 0.95, 1.1, 2.95, { style: 'panel', mat: 'trim', fill: 'cloth' }); win(b, -1.1, 3.1, 2.7, 2.0, { thr: 0.3, nx: 3, curtain: 'curtainB' }); win(b, 2.05, 3.65, 1.15, 1.25, { thr: 0.4, shape: 'vase', sx: 0, flowers: ['lilac', 'white'] }); futon(b, -1.6, -1.1, 3.98, 1.25, 'a', 'red', 0.62);
    b.main(() => { b.tube([[-w + 0.2, -1.0, 5.0], [0.9, -1.0, 5.0]], 0.035, 'metal', 6); for (const x of [-w + 0.2, 0.9]) b.tube([[x, -1.0, 3.9], [x, -1.0, 5.05]], 0.04, 'metal', 6); }); b.on('wash', { ink: 0.013, pivot: [-0.2, -1.0, 5.0], sway: [0.12, 0.075, 1], swayAxis: 0 }, () => { [['white', 0.5], ['sun', 0.36], ['blue', 0.4]].forEach(([m, l], i) => { const x = -0.45 + i * 0.5; b.plate([[x - 0.2, 5], [x + 0.2, 5], [x + 0.21, 5 - l], [x - 0.19, 5 - l - 0.03]], -1.01, 0.02, m); }); });
    b.main(() => { b.tube([[w - 0.35, -0.02, 5.1], [w - 0.35, -0.3, 5.2]], 0.035, 'metal', 6); }); b.fine(() => b.lathe([w - 0.35, -0.32, 5.22], [[0.06, 0], [0.24, 0.05], [0.31, 0.14], [0.29, 0.14], [0.2, 0.07], [0.0, 0.03]], 'metal', 16, 'y')); ac(b, 2.45, 2.9, 'a'); ac(b, -2.6, 0.3, 'b', -0.1); plant(b, 0.35, -0.45, 0, 0.26, 'bush', 15, 'potB'); plant(b, 2.75, -0.45, 0, 0.24, 'sun', 16); plant(b, -0.35, -0.42, 0, 0.18, 'hyd', 17); pipe(b, w - 0.12, 5.4); mailbox(b, 0.45, 1.1); },
  (b, p, r) => { const w = p.W / 2; // 4 blue clapboard, white trim, shutters, drying deck on the roof
    siding(b, -w, w, 0.3, 2.7, 'low', 9); siding(b, -w, w, 2.9, 5.4, 'wall', 9); b.main(() => { for (const x of [-w, w]) b.box(x - 0.1, x + 0.1, -0.11, 0.1, 0, 5.45, 'trim', 0.03); b.box(-w, w, -0.12, 0.02, 2.68, 2.92, 'trim', 0.03); });
    proud(b, () => { win(b, -1.85, 3.55, 1.05, 1.3, { thr: 0.28, shutters: true, flowers: ['red', 'white'], boxMat: 'trim' }); win(b, 1.85, 3.55, 1.05, 1.3, { thr: 0.42, shutters: true, flowers: ['sun', 'white'], boxMat: 'trim', shape: 'cat', sx: 0 }); round(b, 0, 4.2, 0.42, 0.22); door(b, 0, 1.6, 2.15, { thr: 0.12 }); }); skirt(b, -1.35, 1.35, 2.42, 1.1, 0.5, r); lampAt(b, 1.25, 1.75);
    proud(b, () => { win(b, -2.1, 0.95, 1.5, 1.3, { thr: 0.34, curtain: 'curtainB', shape: 'vase', nx: 2 }); win(b, 2.2, 0.95, 1.3, 1.3, { thr: 0.25, nx: 2 }); });
    b.main(() => { const X0 = -2.4, X1 = 0.4, Y0 = 0.7, Y1 = 2.5, z = 7.15; b.box(X0, X1, Y0, Y1, z, z + 0.12, 'wood', 0.03); for (const x of [X0 + 0.1, X1 - 0.1]) for (const y of [Y0 + 0.1, Y1 - 0.1]) b.box(x - 0.06, x + 0.06, y - 0.06, y + 0.06, z - 1.4, z + 1.0, 'wood', 0.02); for (const h of [0.5, 0.95]) { b.box(X0, X1, Y0 + 0.06, Y0 + 0.14, z + h, z + h + 0.08, 'wood', 0.02); b.box(X0, X0 + 0.08, Y0, Y1, z + h, z + h + 0.08, 'wood', 0.02); b.box(X1 - 0.08, X1, Y0, Y1, z + h, z + h + 0.08, 'wood', 0.02); } b.tube([[X0 + 0.1, 1.6, z + 2.0], [X1 - 0.1, 1.6, z + 2.0]], 0.035, 'trim', 6); for (const x of [X0 + 0.2, X1 - 0.2]) b.tube([[x, 1.6, z], [x, 1.6, z + 2.1]], 0.04, 'wood', 6); });
    b.on('wash', { ink: 0.015, pivot: [-1, 1.6, 9.15], sway: [0.14, 0.075, 2], swayAxis: 0 }, () => { [['white', 0.95, 0.42], ['cloth', 0.7, 0.3], ['sun', 0.8, 0.3]].forEach(([m, l, q], i) => { const x = -1.75 + i * 0.8; b.plate([[x - q, 9.17], [x + q, 9.17], [x + q + 0.02, 9.17 - l], [x - q + 0.03, 9.13 - l]], 1.585, 0.03, m); }); });
    ac(b, 2.65, 0.1, 'a', -0.12); plant(b, -1.15, -0.5, 0, 0.27, 'hyd', 18); plant(b, 1.15, -0.5, 0, 0.27, 'hyd', 19, 'potB'); plant(b, -2.8, -0.4, 0, 0.25, 'blade', 20, 'potB'); plant(b, -2.1, -0.4, 0, 0.19, 'bush', 21); mailbox(b, -1.12, 1.15); },
  (b, p, r) => { const w = p.W / 2; // 5 tall yellow gable with ivy, bath-house chimney, cross balcony
    timber(b, w, 0, 5.8, [-w + 0.08, w - 0.08]); b.main(() => { b.box(-w - 0.03, w + 0.03, -0.09, 0.02, 2.72, 2.92, 'wood', 0.02); b.box(-w, w, -0.08, 0.02, 5.62, 5.8, 'wood', 0.02); });
    for (let i = 0; i < 2; i++) win(b, -0.42 + i * 0.84, 6.15, 0.55, 0.8, { thr: 0.3, nx: 1, nz: 2, halo: 1.0, curtain: 'none' }); rail(b, -1.6, 1.6, 0.95, 3.05, { style: 'cross', mat: 'trim' }); win(b, 0, 3.15, 2.4, 2.05, { thr: 0.22, nx: 4, nz: 2, shape: 'cat', sx: -0.28 }); futon(b, 0.85, -0.95, 4.08, 0.95, 'a', 'cloth', 0.75);
    door(b, -1.3, 1.6, 2.2, { thr: 0.12 }); noren(b, -1.3, 2.2, 1.6, 0.6, 3); win(b, 1.3, 0.95, 1.6, 1.3, { thr: 0.36, frame: 'trim', awning: true, flowers: ['blue', 'white', 'lilac'], curtain: 'curtainB', shape: 'vase' }); lampAt(b, 0.12, 2.05);
    const q = rng(77); b.fine(() => { for (let i = 0; i < 46; i++) { const t = i / 46, x = w - 0.1 - q() * (0.35 + 0.9 * Math.sin(t * 3.0) ** 2), z = 0.1 + t * 5.2 + q() * 0.3; b.ball([x, -0.07 - q() * 0.1, z], 0.17 + q() * 0.13, q() < 0.45 ? 'leafHi' : 'leaf', [1, 0.55, 0.85], 0.14, 9); if (q() < 0.25) b.ball([x - 0.05, -0.24, z + 0.05], 0.07, 'pink', [1, 1, 1], 0.2, 7); } });
    b.main(() => { const x = -1.75, y = 3.6; b.lathe([x, y, 5.8], [[0.36, 0], [0.3, 2.9], [0.38, 2.92], [0.38, 3.08], [0.24, 3.08]], 'low', 16); for (const h of [1.9, 2.4]) b.lathe([x, y, 5.8 + h], [[0.35, 0], [0.34, 0.12]], 'trim', 16); }); plant(b, -2.45, -0.45, 0, 0.24, 'blade', 22, 'potB'); plant(b, 0.0, -0.45, 0, 0.2, 'hyd', 23); mailbox(b, 0.12, 1.15); },
];
function sides(b, p, i) { // plain but lived-in side and back walls
  const { W, D } = p, a = [['s', W / 2, HP], ['t', -W / 2, -HP]];
  for (const [k, x, rz] of a) b.at([x, D / 2, 0], rz, () => { const j = (i + (k === 's' ? 0 : 1)) % 2; b.main(() => { b.box(-D / 2, D / 2, -0.06, 0.02, p.z1 - 0.06, p.z1 + 0.12, i === 3 || i === 4 ? 'trim' : 'wood', 0.02); }); win(b, j ? -1.3 : 1.2, 3.55, 1.3, 1.2, { thr: 0.3 + j * 0.1, shape: j ? 'vase' : 0, curtain: j ? 'curtain' : 'curtainB', flowers: j ? ['pink', 'white'] : 0 }); win(b, j ? 1.2 : -1.2, 1.1, 1.2, 1.1, { thr: 0.2 + j * 0.2, bars: 6, paper: !j, nx: 1 }); ac(b, j ? -0.9 : 1.1, 0.25, `${k}`); plant(b, j ? 2.2 : -2.3, -0.35, 0, 0.24, j ? 'bush' : 'hyd', i + 30); });
  b.at([0, D, 0], Math.PI, () => { win(b, -1.2, 3.5, 1.3, 1.2, { thr: 0.3 }); win(b, 1.3, 1.1, 1.3, 1.1, { thr: 0.4, paper: true, nx: 3 }); });
}

function make(K, i) { // returns template objects for one variant
  const p = V[i], rnd = rng(i + 5), bend = q => { const t = q[2] / 6, k = 1 + p.flare * (t - 0.35); return [q[0] * k + p.lean * t * t, (q[1] - p.D / 2) * (1 + p.flare * 0.5 * (t - 0.35)) + p.D / 2, q[2] + 0.03 * Math.sin(q[0] * 0.9 + i)]; };
  const b = Builder(bend); b.ring2 = (x, y, z, r) => { const n = 16; b.tube(Array.from({ length: n + 1 }, (_, j) => [x + r * Math.cos(TAU * j / n), y + r * Math.sin(TAU * j / n), z]), 0.012, 'cloth', 5); };
  b.main(() => { b.box(-p.W / 2 - 0.08, p.W / 2 + 0.08, -0.08, p.D + 0.08, -0.4, 0.3, 'stone', 0.05); b.box(-p.W / 2, p.W / 2, 0, p.D, 0.2, p.z1 + 0.02, 'low', 0.04); });
  const H = roof(b, p, rnd); DRESS[i](b, p, rnd); sides(b, p, i);
  const M = materials(K, i), out = [], coll = [];
  for (const [name, l] of b.layers) { const piv = l.pivot || [0, 0, 0], v = l.v.map(q => [q[0] - piv[0], q[1] - piv[1], q[2] - piv[2]]), ob = K.mesh(`house${i}_${name}`, v, l.f, null, null, false), me = ob.data;
    for (const k of l.mats) me.materials.append(M[k]); me.polygons.foreach_set('material_index', l.m); me.polygons.foreach_set('use_smooth', l.s); if (l.lit) { me.attributes.new({ name: 'pane', type: 'FLOAT_VECTOR', domain: 'POINT' }).data.foreach_set('vector', l.pane); } me.update();
    if (l.ink) K.ink(ob, l.ink); ob.location = piv; out.push([ob, l]); }
  return { out, H };
}
const CACHE = new Map(); let count = 0;
export async function build(K, opts = {}) {
  if (opts.night) K.setGlobals({ dusk: 0.7, glow: opts.glow ?? 0.35 });
  if (opts.all) { const root = K.empty('house_row'); for (let i = 0; i < 6; i++) { const h = await build(K, { variant: i, lit: opts.lit }); h.root.parent = root; const c = i % 3, r = i < 3 ? 0 : 1; h.root.location = opts.all === 2 ? [(c - 1) * 8.6, 0, r ? 0 : 11.2] : [(i - 2.5) * 8.4, 0, 0]; } return { root }; }
  const i = (((opts.variant ?? 0) % 6) + 6) % 6, root = K.empty(`house_${count++}_v${i}`), had = CACHE.get(i), t = had || make(K, i); if (!had) CACHE.set(i, t); const lits = [];
  for (const [o, l] of t.out) { const ob = had ? K.link(o.copy()) : o; ob.parent = root; if (l.lit) { ob['lit'] = -0.5; ob['lit'] = opts.lit ?? -1; lits.push(ob); }
    if (!had) { const drive = (ax, ex) => { const f = ob.driver_add('rotation_euler', ax); f.driver.type = 'SCRIPTED'; f.driver.expression = ex; }; if (l.sway) drive(l.swayAxis === 1 ? 1 : l.axis, `${l.sway[0]}*sin(frame*${l.sway[1]}+${l.sway[2].toFixed(2)})+${(l.sway[0] * 0.35).toFixed(3)}*sin(frame*${(l.sway[1] * 2.3).toFixed(3)}+1)`); if (l.spin) drive(l.axis, `frame*${l.spin}`); } }
  const p = V[i], so = (n, at) => { const e = K.empty(`${root.name}_${n}`, root); e.location = at; return e; }, sockets = { lamp: so('lamp', [0, -0.9, 2.1]), line: so('line', [0, -0.6, 4.6]), roof: so('roof', [0, p.D / 2, t.H]) };
  const bulb = opts.lamp ? K.lamp(`${root.name}_bulb`, [0, -1.1, 2.0], { energy: 60, color: '#FFB566', size: 0.4 }, root) : null, rows = [];
  const api = { root, size: [p.W, p.D, t.H], variant: i, sockets, lit(v) { for (const o of lits) o['lit'] = v; }, light(frame, v) { rows.push([frame, v]); rows.sort((a, c) => a[0] - c[0]); for (const o of lits) K.key(o, '["lit"]', rows); if (bulb) K.key(bulb.data, 'energy', rows.map(([f, q]) => [f, 60 * q])); } };
  for (const [f, v] of opts.keys || []) api.light(f, v); return api;
}
