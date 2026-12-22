// Trees and plants: chunky cel foliage in layered clumps, gently swaying. Origin on the ground, Z up, metres.
//   K.asset('trees', {kind, variant, seed, height, sway, detail, count, flowers, color, petals})
// kind      default height   variants
//   round      7.0   0 big spreading tree, 1 taller poplar-like tree, 2 small garden tree
//   pine       6.0   0 leaning cloud-pruned pine, 1 straight cedar cone, 2 low bonsai-like pine reaching sideways (+X)
//   cherry     5.0   pink umbrella crown; petals: number of falling petals (default 10, 0 = none)
//   hydrangea  1.1   variant 0 mixed, 1 blue, 2 pink; count = flower heads (default 11)
//   bush       1.0   variant 0 mound, 1 long hedge piece (2.6 m along X); flowers: true adds small blossoms
//   reeds      1.7   0 pampas plumes, 1 cattails; count = plumes (default 7)
//   sunflower  1.8   count = stems (default 1); heads face -Y, turn root to face elsewhere
// detail: 1 normal, 0 for far away (about a third of the triangles). sway: 1 normal, 0 still.
// Returns {root, height, gust(frame, amount, yaw)}: gust keys an extra lean of the whole plant, amount 0..1, away from yaw (0 = towards +X).
// All meshes, materials and sway actions are shared between copies, so dozens of plants stay cheap.

const TAU = Math.PI * 2, INK = '#3A2450';
const rng = seed => { let a = (Math.imul(seed + 11, 2654435761) ^ 0x9E3779B9) >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const add = (a, b, s = 1) => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s];
const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const fib = (n, i) => { const z = 1 - 2 * (i + 0.5) / n, r = Math.sqrt(1 - z * z), a = i * 2.399963; return [r * Math.cos(a), r * Math.sin(a), z]; };

// Mesh builder: vertices with chosen normals, faces with a material slot; ink hulls are baked in so meshes can be shared.
class Build {
  constructor() { this.v = []; this.n = []; this.f = []; this.m = []; }
  vert(p, n) { this.v.push(p); this.n.push(n); return this.v.length - 1; }
  face(ids, mat) { this.f.push(ids); this.m.push(mat); }
  hull(v0, f0, width, slot, nrm) { const v1 = this.v.length, f1 = this.f.length; for (let i = v0; i < v1; i++) { const n = nrm ? nrm(i - v0) : this.n[i]; this.vert(add(this.v[i], n, width), mul(n, -1)); }
    for (let i = f0; i < f1; i++) this.face(this.f[i].map(k => k - v0 + v1).reverse(), slot); }
  done(K, name, mats) { const me = K.D.meshes.new(name); me.from_pydata(this.v, [], this.f); me.update(); for (const m of mats) me.materials.append(m);
    me.polygons.foreach_set('material_index', this.m); me.shade_smooth(); me.normals_split_custom_set_from_vertices(this.n.map(unit)); me.update(); return me; }
}
const cached = (K, name, make) => K.D.meshes.get(name) || make();
const inkMat = K => { const key = 'ink' + INK; let m = K.D.materials.get(key); if (!m) { m = K.glowMat(INK, 1, key); m.use_backface_culling = true; m.use_backface_culling_shadow = true; } return m; };

// Foliage colour. Object colour red = how high and outside the clump sits (0 deep .. 1 top); faces that look up get a crisp highlight.
const SETS = {
  round: { deep: '#3FAE5C', lit: '#86D64F', hi: '#D2F26B', shade: '#1F7F78', shadeHi: '#3BA57C', rim: '#FFB070' },
  garden: { deep: '#52B94F', lit: '#A3DD4C', hi: '#E4F56E', shade: '#25857A', shadeHi: '#4BAE77', rim: '#FFB070' },
  pine: { deep: '#2A9474', lit: '#53BC70', hi: '#A9E26A', shade: '#1C6276', shadeHi: '#2C8780', rim: '#FF9F78' },
  cherry: { deep: '#FF8DB9', lit: '#FFB6D3', hi: '#FFE9F0', shade: '#B268C4', shadeHi: '#DE86C6', rim: '#FFB48A' },
  bush: { deep: '#45B257', lit: '#93D94C', hi: '#DDF56C', shade: '#1F8078', shadeHi: '#42A878', rim: '#FFB070' },
};
function leafMat(K, set, shift = 0) {
  const c = SETS[set];
  return K.toon([c.lit, c.shade], { name: `tree_${set}_${shift}`, soft: 0.05, at: 0.22, rim: 0.22, rimColor: c.rim, nightTint: 0.55, color: nt => {
    const L = (a, b) => nt.links.new(a, b), info = nt.nodes.new('ShaderNodeObjectInfo'), sep = nt.nodes.new('ShaderNodeSeparateColor'); L(info.outputs.get('Color'), sep.inputs.get('Color'));
    const t = nt.nodes.new('ShaderNodeMath'); t.operation = 'ADD'; t.use_clamp = true; L(sep.outputs.get('Red'), t.inputs[0]); t.inputs[1].default_value = shift; const T = t.outputs.get('Value');
    const geo = nt.nodes.new('ShaderNodeNewGeometry'), xyz = nt.nodes.new('ShaderNodeSeparateXYZ'); L(geo.outputs.get('Normal'), xyz.inputs.get('Vector'));
    const up = nt.nodes.new('ShaderNodeMapRange'); up.interpolation_type = 'SMOOTHSTEP';
    // scalloped highlight edge: a gentle sine wobble in the clump's own space
    const tc = nt.nodes.new('ShaderNodeTexCoord'), vm = op => { const q = nt.nodes.new('ShaderNodeVectorMath'); q.operation = op; return q; }, sc = vm('SCALE'), sn = vm('SINE'), dp = vm('DOT_PRODUCT'), wob = nt.nodes.new('ShaderNodeMath');
    L(tc.outputs.get('Object'), sc.inputs[0]); sc.inputs.get('Scale').default_value = 11; L(sc.outputs.get('Vector'), sn.inputs[0]); L(sn.outputs.get('Vector'), dp.inputs[0]); dp.inputs[1].default_value = [0.11, 0.11, 0.05];
    wob.operation = 'ADD'; L(xyz.outputs.get('Z'), wob.inputs[0]); L(dp.outputs.get('Value'), wob.inputs[1]); L(wob.outputs.get('Value'), up.inputs.get('Value')); up.inputs.get('From Min').default_value = 0.56 - shift * 0.9; up.inputs.get('From Max').default_value = 0.66 - shift * 0.9;
    const amt = nt.nodes.new('ShaderNodeMath'); amt.operation = 'MULTIPLY'; L(up.outputs.get('Result'), amt.inputs[0]); L(T, amt.inputs[1]);
    const hi = K.mixRGB(nt, 'MIX', K.globalNode(nt, 'dusk'), K.hex(c.hi), K.mixRGB(nt, 'MIX', 0.8, K.hex(c.hi), K.hex('#EAF4FF')));
    const cool = nt.nodes.new('ShaderNodeMath'); cool.operation = 'MULTIPLY'; L(K.globalNode(nt, 'dusk'), cool.inputs[0]); cool.inputs[1].default_value = 0.42; const night = v => K.mixRGB(nt, 'MIX', cool.outputs.get('Value'), v, K.hex(set === 'cherry' ? '#E6C4FF' : '#86C8EC'));
    const lit = K.mixRGB(nt, 'MIX', amt.outputs.get('Value'), night(K.mixRGB(nt, 'MIX', T, K.hex(c.deep), K.hex(c.lit))), hi);
    const half = nt.nodes.new('ShaderNodeMath'); half.operation = 'MULTIPLY'; L(amt.outputs.get('Value'), half.inputs[0]); half.inputs[1].default_value = 0.55;
    const shade = K.mixRGB(nt, 'MIX', half.outputs.get('Value'), K.mixRGB(nt, 'MIX', T, K.hex(c.shade), K.hex(c.shadeHi)), K.hex(c.lit));
    return [lit, shade];
  } });
}
// Flat colour taken from the object, with a violet shade: flower heads.
const petalMat = K => K.toon(['#FFFFFF', '#8888CC'], { name: 'tree_petal', soft: 0.06, at: 0.2, rim: 0.2, color: nt => { const info = nt.nodes.new('ShaderNodeObjectInfo'), c = info.outputs.get('Color'); return [c, K.mixRGB(nt, 'MULTIPLY', 1, c, K.hex('#B9A2EC'))]; } });
const petalHi = K => K.toon(['#FFFFFF', '#8888CC'], { name: 'tree_petal_hi', soft: 0.06, at: 0.2, rim: 0.2, color: nt => { const info = nt.nodes.new('ShaderNodeObjectInfo'), c = info.outputs.get('Color'); const l = K.mixRGB(nt, 'MIX', 0.5, c, K.hex('#FFFFFF')); return [l, K.mixRGB(nt, 'MULTIPLY', 1, l, K.hex('#BFAAF0'))]; } });

// Puff: a ball of rounded bumps with a flat-ish belly, chunky leaves laid over it like shingles. Radius 1.
function puff(K, name, o) {
  return cached(K, name, () => {
    const R = rng(o.seed), B = new Build(), seg = o.seg || 44, rings = o.rings || 24, nb = o.bumps || 24, h = o.h ?? 0.28, w = 2.35 / Math.sqrt(nb), belly = o.belly ?? 0.62, flat = o.flat ?? 1;
    const cs = Array.from({ length: nb }, (_, i) => { const c = fib(nb, i); return { d: unit([c[0] + (R() - 0.5) * 0.34, c[1] + (R() - 0.5) * 0.34, c[2] + (R() - 0.5) * 0.34]), s: 0.85 + R() * 0.3 }; });
    const surf = d => { let best = -1, c = null; for (const b of cs) { const a = Math.acos(clamp(dot(d, b.d), -1, 1)) / (w * b.s), q = a < 1 ? Math.sqrt(1 - a * a) * b.s : 0; if (q > best) { best = q; c = b; } }
      const r = 1 - h + h * best, k = d[2] < 0 ? belly : 1; const p = [d[0] * r, d[1] * r, d[2] * r * k * flat]; const nn = unit(add(mul(d, r), c.d, -0.55)); return { p, n: unit([lerp(d[0], nn[0], 0.8), lerp(d[1], nn[1], 0.8), lerp(d[2], nn[2], 0.8) / Math.max(0.5, flat)]) }; };
    const top = surf([0, 0, 1]), ids = [[B.vert(top.p, top.n)]];
    for (let i = 1; i < rings; i++) { const row = []; for (let j = 0; j < seg; j++) { const a = Math.PI * i / rings, b = TAU * j / seg, s = surf([Math.sin(a) * Math.cos(b), Math.sin(a) * Math.sin(b), Math.cos(a)]); row.push(B.vert(s.p, s.n)); } ids.push(row); }
    const bot = surf([0, 0, -1]); ids.push([B.vert(bot.p, bot.n)]);
    for (let j = 0; j < seg; j++) { const k = (j + 1) % seg; B.face([ids[0][0], ids[1][j], ids[1][k]], 0); B.face([ids[rings][0], ids[rings - 1][k], ids[rings - 1][j]], 0); for (let i = 1; i < rings - 1; i++) B.face([ids[i][j], ids[i + 1][j], ids[i + 1][k], ids[i][k]], 0); }
    B.hull(0, 0, o.ink ?? 0.03, 2);
    const nl = o.leaves ?? 70, len = o.len ?? 0.26, wid = o.wid ?? 0.5;
    for (let i = 0; i < nl; i++) { const f = fib(nl, i); let d = unit([f[0] + (R() - 0.5) * 0.3, f[1] + (R() - 0.5) * 0.3, f[2] + (R() - 0.5) * 0.3]); if (d[2] < -0.45) continue; const s = surf(d);
      let t = add([(R() - 0.5) * 1.1, (R() - 0.5) * 1.1, o.up ? 0.9 : -0.8], mul(d, 0.2)); t = unit(add(t, d, -dot(t, d))); const lift = o.lift ?? 0.4, T = unit(add(mul(t, Math.cos(lift)), d, Math.sin(lift))), S = unit(cross(T, d)), l = len * (0.75 + R() * 0.5);
      if (o.style === 'blossom') blossom(B, add(s.p, d, 0.035), d, l * 0.62, R() * TAU, 1, 3, s.n);
      else if (o.style === 'needle') { const n = 5; for (let q = 0; q < n; q++) { const a = (q / (n - 1) - 0.5) * 1.9, dir = unit(add(mul(T, Math.cos(a)), S, Math.sin(a))); leaf(B, add(s.p, d, -0.01), dir, unit(cross(dir, d)), d, l, l * wid, q % 2 ? 0 : 1, 3, s.n); } }
      else { const lite = R() < 0.5 ? 1 : 0; for (const [a, k] of [[-0.75, 0.8], [0.75, 0.8], [0, 1.08]]) { const dir = unit(add(mul(T, Math.cos(a)), S, Math.sin(a))); leaf(B, add(add(s.p, d, 0.004 + k * 0.012), dir, l * 0.1), dir, unit(cross(dir, d)), d, l * k, l * k * wid, lite, 3, s.n); } } }
    return B.done(K, name, o.mats);
  });
}
// One flat pointed leaf with a slightly bigger dark card behind it (reads as a drawn edge from the front).
function leaf(B, p, T, S, N, l, w, slot, back, nrm) {
  const at = (u, s, z = 0) => add(add(add(p, T, u * l), S, s * w * 0.5), N, z), U = unit(add(nrm, N, 0.3));
  const o = [[0, 0], [0.28, 0.82], [0.6, 0.86], [1, 0], [0.6, -0.86], [0.28, -0.82]], a = o.map(([u, s]) => B.vert(at(u, s, 0.02 * l), unit(add(U, S, s * 0.12))));
  B.face(a, slot); if (back === undefined) return; const g = o.map(([u, s]) => B.vert(at(0.5 + (u - 0.5) * 1.13, s * 1.28, -0.05 * l), nrm)); B.face(g, back);
}
function blossom(B, p, N, r, rot, slot, back, nrm) {
  const X = unit(cross(N, Math.abs(N[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0])), Y = cross(N, X), ring = (k, z, s) => { const ids = []; for (let i = 0; i < 20; i++) { const a = TAU * i / 20, rr = k * (0.62 + 0.38 * Math.abs(Math.cos(2.5 * a))); ids.push(B.vert(add(add(add(p, X, Math.cos(a + rot) * rr), Y, Math.sin(a + rot) * rr), N, z), nrm)); } B.face(ids, s); };
  ring(r, 0.012, slot); ring(r * 1.14, 0, back);
}
// Tapered limb along points [x,y,z,r]; flat < 1 makes a blade. Ink hull baked in.
function limb(B, pts, seg, slot, ink, inkSlot, o = {}) {
  const v0 = B.v.length, f0 = B.f.length, rows = []; let X = null;
  pts.forEach((p, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], T = unit([b[0] - a[0], b[1] - a[1], b[2] - a[2]]); X = X ? unit(add(X, T, -dot(X, T))) : unit(cross(T, o.side || (Math.abs(T[1]) < 0.8 ? [0, 1, 0] : [1, 0, 0]))); const Y = cross(T, X);
    rows.push(Array.from({ length: seg }, (_, j) => { const c = Math.cos(TAU * j / seg), s = Math.sin(TAU * j / seg), k = o.flare && i === 0 ? 1 + 0.35 * Math.max(0, Math.cos(j * TAU * 3 / seg)) : 1; return B.vert(add(add(p, X, c * p[3] * k), Y, s * p[3] * k * (o.flat ?? 1)), unit(add(mul(X, c * (o.flat ?? 1)), Y, s))); })); });
  for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < seg; j++) { const k = (j + 1) % seg; B.face([rows[i][j], rows[i][k], rows[i + 1][k], rows[i + 1][j]], slot); }
  B.face(rows[rows.length - 1].slice(), slot); if (ink) B.hull(v0, f0, ink, inkSlot);
}
// Smooth a coarse path of [x,y,z,r]
const spline = (P, n = 5) => { const out = []; for (let i = 0; i < P.length - 1; i++) { const a = P[Math.max(0, i - 1)], b = P[i], c = P[i + 1], d = P[Math.min(P.length - 1, i + 2)]; for (let k = 0; k < n; k++) { const t = k / n; out.push(b.map((_, q) => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t * t * t))); } } out.push(P[P.length - 1]); return out; };
// Broad solid leaf (sunflower, hydrangea): closed top and bottom, ink all round, drooping tip.
function bigLeaf(B, p, T, up, l, w, slot, ink, inkSlot, droop = 0.35) {
  const S = unit(cross(T, up)), N = unit(cross(S, T)), rows = [[0, 0.1], [0.12, 0.72], [0.32, 1], [0.56, 0.84], [0.8, 0.42], [1, 0.02]], v0 = B.v.length, f0 = B.f.length, side = [];
  for (const sgn of [1, -1]) { const g = rows.map(([u, k]) => [-1, 0, 1].map(s => { const c = add(add(add(p, T, u * l * (1 - 0.25 * droop * u)), S, s * k * w * 0.5), N, (Math.abs(s) * 0.16 * w * k) - droop * u * u * l * 0.7 + sgn * 0.02 * w); return B.vert(c, unit(add(mul(N, sgn), S, -s * 0.35 * sgn))); }));
    for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < 2; j++) { const q = [g[i][j], g[i + 1][j], g[i + 1][j + 1], g[i][j + 1]]; B.face(sgn > 0 ? q.reverse() : q, slot); } side.push(g); }
  const off = i => { const n = B.n[v0 + i], s = (i % 3) - 1; return unit(add(mul(n, 0.8), S, s * 1.1)); }; B.hull(v0, f0, ink, inkSlot, off);
}

// Shared sway: 8 phases for each strength. Uses delta channels, so an object keeps its own placement.
function sway(K, ob, phase, amp, shift) {
  if (!amp) return ob; const p = ((phase % 8) + 8) % 8, A = Math.max(0.005, Math.round(amp * 200) / 200), S = Math.round(shift * 100) / 100, name = `tree_sway_${p}_${A}_${S}`, had = K.D.actions.get(name);
  if (had) { ob.animation_data_create(); ob.animation_data.action = had; ob.animation_data.action_slot = had.slots[0]; return ob; }
  ob.animation_data_create(); ob.animation_data.action = K.D.actions.new(name); const rot = [], loc = [], q = p * TAU / 8;
  for (let f = -23; f <= 1225; f += 8) { const t = f / 24, g = 0.75 + 0.35 * Math.sin(t * 0.55 + q * 0.5), a = Math.sin(t * 2.1 + q), b = Math.sin(t * 3.3 + q * 1.7), c = 0.35 + 0.65 * a; rot.push([f, [A * g * 0.5 * b, A * g * c, A * g * 0.4 * a]]); loc.push([f, [S * g * c, S * g * 0.4 * b, S * g * 0.3 * Math.sin(t * 4.2 + q)]]); }
  K.key(ob, 'delta_rotation_euler', rot); K.key(ob, 'delta_location', loc); return ob;
}

// Preview only: every kind side by side ({kind:'lineup', set:'tall'|'small', dusk: 0..1}).
function lineup(K, o) {
  if (o.dusk) K.setGlobals({ dusk: o.dusk, glow: 1 });
  const root = K.empty('tree_lineup'), rows = o.set === 'small' ? [['hydrangea', 0, -2.6], ['reeds', 0, -1.2], ['sunflower', 0, 0, { count: 3 }], ['reeds', 1, 1.2], ['bush', 0, 2.5, { flowers: true }]] : [['pine', 0, -8.6], ['cherry', 0, -2.9], ['round', 0, 3.2], ['pine', 1, 7.6], ['round', 1, 10.8]];
  for (const [kind, variant, x, more] of rows) { const r = build(K, { kind, variant, ...more }); r.root.parent = root; r.root.location = [x, 0, 0]; } return { root };
}

export function build(K, opts = {}) {
  if (opts.kind === 'lineup') return lineup(K, opts);
  const kind = opts.kind || 'round', variant = opts.variant ?? 0, seed = opts.seed ?? 1, detail = opts.detail ?? 1, wind = opts.sway ?? 1, R = rng(seed * 131 + variant * 17 + kind.length * 7), ink = inkMat(K), tag = `tree_${kind}_${variant}_${seed}_${detail}`;
  const root = K.empty(tag), bend = K.empty(tag + '_bend', root); sway(K, bend, Math.floor(R() * 8), 0.012 * wind, 0);
  const rnd = (a, b) => a + (b - a) * R();
  const put = (me, loc, o = {}) => { const ob = K.link(K.D.objects.new(me.name + '_o', me), o.parent || bend); ob.location = loc; ob.rotation_euler = o.rot || [0, 0, 0]; ob.scale = o.scale || [1, 1, 1]; ob.color = o.color || [0.5, 0.5, 0.5, 1]; if (o.amp !== 0) sway(K, ob, o.phase ?? Math.floor(R() * 8), (o.amp ?? 0.05) * wind, (o.shift ?? 0.04) * wind); return ob; };
  const low = detail < 1, geo = low ? { seg: 24, rings: 14 } : {}, leaves = n => low ? Math.round(n * 0.4) : n;
  const mats = set => [leafMat(K, set), leafMat(K, set, 0.3), ink, K.toon([SETS[set].shadeHi, SETS[set].shade], { name: `tree_${set}_back`, rim: 0, at: 0.3 })];
  // clumps: [x, y, z, radius, tone 0..1]
  const crown = (set, style, list, o = {}) => { list.forEach(([x, y, z, r, t], i) => { const k = (i * 3 + seed) % 4, me = puff(K, `tree_puff_${set}_${style.name}_${k}_${detail}`, { ...style, ...geo, seed: 40 + k * 7 + set.length, leaves: leaves(style.leaves), mats: mats(set) });
    put(me, [x, y, z], { rot: [rnd(-0.12, 0.12), rnd(-0.12, 0.12), rnd(0, TAU)], scale: [r, r, r * (o.sz ?? 0.88)], color: [clamp(t), R(), 0, 1], amp: o.amp ?? 0.05, shift: (o.shift ?? 0.05) * (0.4 + z / 6) }); }); };
  const trunkMesh = (name, limbs, mat) => cached(K, name, () => { const B = new Build(); limbs.forEach((L, i) => limb(B, spline(L), low ? 8 : 12, 0, 0.022, 1, { flare: i === 0 }));
    // a few drawn bark strokes, all round the trunk
    const P = spline(limbs[0]), q = rng(limbs.length + 3), top = Math.floor(P.length * 0.62); if (!low) for (let i = 0; i < 22; i++) { const k = 2 + Math.floor(q() * (top - 2)), a = i * 2.399963, p = P[k], T = unit([P[k + 1][0] - p[0], P[k + 1][1] - p[1], P[k + 1][2] - p[2]]), X = unit(cross(T, [0, 1, 0])), Y = cross(T, X), d = add(mul(X, Math.cos(a)), Y, Math.sin(a)), l = p[3] * (0.8 + q() * 0.9); leaf(B, add(add(p, d, p[3] * 1.015), T, -l / 2), T, unit(cross(T, d)), d, l, p[3] * 0.17, 2, undefined, d); }
    return B.done(K, name, [mat, ink, K.toon(['#8E5268', '#5C3563'], { name: 'tree_bark_line', rim: 0, at: 0.25 })]); });
  const bark = K.toon(['#C98560', '#80486A'], { name: 'tree_bark', rim: 0.3, at: 0.25 }), barkDark = K.toon(['#A8627A', '#5E3A6C'], { name: 'tree_bark_dark', rim: 0.3, at: 0.25 }), stalk = K.toon(['#8FD257', '#2F9470'], { name: 'tree_stalk', rim: 0.2, at: 0.22 });
  const LEAFY = { name: 'leafy', bumps: 20, h: 0.3, leaves: 44, len: 0.27, wid: 0.58, ink: 0.026 };
  let height = 1;

  if (kind === 'round') {
    height = [7, 8.5, 3.4][variant] ?? 7;
    if (variant === 1) { // tall, egg-shaped
      put(trunkMesh(tag + '_t', [[[0, 0, -0.1, 0.42], [0.05, 0, 0.8, 0.27], [-0.05, 0, 2.4, 0.22], [0.05, 0, 5, 0.12]], [[0, 0, 1.9, 0.14], [0.6, -0.1, 2.7, 0.1], [0.9, -0.2, 3.3, 0.06]]], bark), [0, 0, 0], { amp: 0 });
      const L = []; [[2.5, 1.0, 5, 0.2], [3.7, 1.25, 6, 0.4], [5.0, 1.05, 5, 0.62], [6.2, 0.7, 4, 0.8]].forEach(([z, rr, n, t], q) => { for (let i = 0; i < n; i++) { const a = TAU * (i + q * 0.5) / n + rnd(-0.2, 0.2); L.push([Math.cos(a) * rr, Math.sin(a) * rr, z + rnd(-0.25, 0.25), rnd(0.95, 1.2) * (q === 3 ? 0.85 : 1), t + rnd(-0.12, 0.12)]); } }); L.push([0, 0, 7.4, 1.0, 1], [0, 0, 4.5, 1.5, 0.3]); crown('garden', LEAFY, L);
    } else { const s = variant === 2 ? 0.48 : 1;
      put(trunkMesh(tag + '_t', [[[0, 0, -0.1, 0.62], [0.06, 0, 0.7, 0.4], [-0.1, 0, 1.8, 0.33], [0.05, 0, 3.2, 0.24], [0.1, 0, 4.6, 0.12]], [[-0.08, 0, 1.75, 0.22], [-0.8, -0.15, 2.7, 0.17], [-1.7, -0.3, 3.4, 0.1]], [[0, 0, 2.1, 0.2], [0.8, -0.2, 2.9, 0.15], [1.8, -0.2, 3.7, 0.08]], [[0, 0, 2.3, 0.16], [0.2, 0.7, 3.2, 0.12], [0.3, 1.5, 3.9, 0.08]]].map(l => l.map(p => p.map(v => v * s))), bark), [0, 0, 0], { amp: 0 });
      const L = [[0, 0.1, 4.75, 1.75, 0.2], [0.35, 0, 6.15, 1.2, 1]]; for (let i = 0; i < 8; i++) { const a = TAU * i / 8 + rnd(-0.16, 0.16), big = i % 2; L.push([Math.cos(a) * (big ? 2.1 : 2.65), Math.sin(a) * (big ? 1.9 : 2.2), (big ? 4.35 : 3.75) + rnd(-0.2, 0.25), big ? rnd(1.15, 1.4) : rnd(0.78, 0.98), rnd(0.12, 0.45)]); }
      for (let i = 0; i < 5; i++) { const a = TAU * (i + 0.4) / 5 + rnd(-0.2, 0.2); L.push([Math.cos(a) * 1.5, Math.sin(a) * 1.4, 5.25 + rnd(-0.25, 0.3), rnd(0.9, 1.25), rnd(0.55, 0.9)]); }
      crown(variant === 2 ? 'garden' : 'round', LEAFY, L.map(p => [p[0] * s, p[1] * s, p[2] * s, p[3] * s, p[4]])); }
  } else if (kind === 'cherry') {
    height = 5;
    put(trunkMesh(tag + '_t', [[[0, 0, -0.1, 0.48], [0.1, 0, 0.5, 0.3], [-0.12, 0, 1.3, 0.25], [0.15, 0, 2.2, 0.18], [0.3, 0, 3.4, 0.08]], [[-0.1, 0, 1.2, 0.18], [-0.8, -0.15, 1.9, 0.14], [-1.5, -0.1, 2.7, 0.09], [-2.1, 0, 3.1, 0.05]], [[0.1, 0, 1.9, 0.15], [0.9, -0.2, 2.5, 0.12], [1.9, -0.25, 3.0, 0.05]], [[0, 0, 1.7, 0.13], [0.1, 0.7, 2.4, 0.1], [0, 1.4, 3, 0.05]]], barkDark), [0, 0, 0], { amp: 0 });
    const L = [[0.1, 0, 3.45, 1.45, 0.35], [0.15, 0, 4.25, 0.95, 1]]; for (let i = 0; i < 9; i++) { const a = TAU * i / 9 + rnd(-0.15, 0.15), far = i % 2 ? 2.35 : 1.95; L.push([Math.cos(a) * far, Math.sin(a) * far * 0.85, 2.95 + rnd(-0.3, 0.25), rnd(0.72, 0.98), rnd(0.1, 0.5)]); } for (let i = 0; i < 5; i++) { const a = TAU * (i + 0.3) / 5; L.push([Math.cos(a) * 1.2, Math.sin(a) * 1.1, 3.75 + rnd(-0.15, 0.2), rnd(0.8, 1.0), rnd(0.6, 0.95)]); }
    crown('cherry', { name: 'bloom', style: 'blossom', bumps: 24, h: 0.3, leaves: 80, len: 0.24, ink: 0.026 }, L);
    const n = opts.petals ?? 10, pm = cached(K, 'tree_petal_one', () => { const B = new Build(); leaf(B, [0, 0, 0], [1, 0, 0], [0, 1, 0], [0, 0, 1], 0.12, 0.09, 0, undefined, [0, 0, 1]); return B.done(K, 'tree_petal_one', [K.toon(['#FFD3E4', '#E79BD6'], { name: 'tree_petal_fall', rim: 0, glow: 0.15 })]); });
    for (let i = 0; i < n; i++) { const ob = K.link(K.D.objects.new(`${tag}_petal${i}`, pm), root), T = Math.round(rnd(110, 190)), loc = [], rot = []; let f = 1 - Math.round(rnd(0, T)); while (f < 1210) { const x = rnd(-2.2, 1.6), y = rnd(-2, 1.4); for (let q = 0; q <= 6; q++) { const u = q / 6; loc.push([f + Math.round(u * (T - 1)), [x + u * 1.5 + Math.sin(u * 9 + i) * 0.28, y + Math.cos(u * 7 + i) * 0.2, 2.8 * (1 - u) + 0.03]]); rot.push([f + Math.round(u * (T - 1)), [Math.sin(u * 11 + i) * 0.9, u * 7, u * 4]]); } f += T; } K.key(ob, 'location', loc, 'LINEAR'); K.key(ob, 'rotation_euler', rot, 'LINEAR'); }
  } else if (kind === 'pine') {
    const PAD = { name: 'pad', style: 'needle', bumps: 20, h: 0.26, leaves: 62, len: 0.3, wid: 0.2, lift: 0.75, up: true, flat: 0.62, belly: 0.35, ink: 0.024 };
    if (variant === 1) { height = 8; put(trunkMesh(tag + '_t', [[[0, 0, -0.1, 0.4], [0, 0, 0.7, 0.24], [0, 0, 3, 0.2], [0, 0, 7, 0.08]]], bark), [0, 0, 0], { amp: 0 });
      const L = []; [[1.45, 1.12, 7, 0.08], [2.15, 1.02, 6, 0.2], [2.9, 0.88, 6, 0.34], [3.65, 0.74, 5, 0.46], [4.4, 0.6, 5, 0.58], [5.15, 0.45, 4, 0.7], [5.85, 0.3, 3, 0.82]].forEach(([z, rr, n, t], q) => { for (let i = 0; i < n; i++) { const a = TAU * (i + q * 0.5) / n + rnd(-0.12, 0.12); L.push([Math.cos(a) * rr, Math.sin(a) * rr, z + rnd(-0.16, 0.16), 0.46 + rr * 0.44, t + rnd(-0.08, 0.14)]); } }); L.push([0, 0, 6.5, 0.55, 0.92], [0.02, 0, 7.1, 0.42, 1], [0, 0, 7.6, 0.27, 1]);
      crown('pine', { ...PAD, name: 'cedar', seg: 28, rings: 16, leaves: 34, bumps: 14, up: false, lift: 0.5, flat: 0.8, belly: 0.55, ink: 0.034 }, L, { sz: 1.3 });
    } else { height = variant === 2 ? 2.8 : 6; const s = variant === 2 ? 0.62 : 1, sx = variant === 2 ? 1.35 : 1, sz = variant === 2 ? 0.72 : 1, m = p => [p[0] * s * sx, p[1] * s, p[2] * s * sz];
      const TR = [[[0, 0, -0.1, 0.5], [0.12, 0, 0.6, 0.33], [-0.35, 0, 1.6, 0.28], [-0.1, 0, 2.7, 0.23], [0.65, 0, 3.7, 0.18], [0.6, 0, 5, 0.1]], [[-0.3, 0, 1.9, 0.17], [-1.1, -0.1, 2.3, 0.13], [-1.9, -0.15, 2.75, 0.07]], [[0, 0, 2.8, 0.16], [1, -0.1, 2.85, 0.13], [2.1, -0.15, 3.15, 0.07]], [[0.6, 0, 3.6, 0.13], [-0.2, 0.1, 4.1, 0.1], [-0.9, 0, 4.45, 0.05]]];
      put(trunkMesh(tag + '_t', TR.map(l => l.map(p => [...m(p), p[3] * s])), bark), [0, 0, 0], { amp: 0 });
      const L = [[-1.95, -0.15, 2.95, 1.05, 0.35], [-1.25, 0.35, 3.1, 0.8, 0.2], [2.2, -0.15, 3.35, 1.15, 0.4], [1.45, 0.35, 3.35, 0.85, 0.2], [-0.95, 0, 4.65, 0.95, 0.65], [-0.3, 0.3, 4.55, 0.75, 0.45], [1.35, 0.1, 4.75, 0.9, 0.7], [0.6, 0, 5.45, 1.1, 1], [0.15, -0.35, 5.15, 0.7, 0.8], [0.4, 0.75, 4.0, 0.95, 0.15]];
      crown('pine', PAD, L.map(p => [...m([p[0] + rnd(-0.1, 0.1), p[1], p[2] + rnd(-0.08, 0.08)]), p[3] * s * (variant === 2 ? 1.1 : 1), p[4]])); }
  } else if (kind === 'bush') {
    height = 1; const L = variant === 1 ? [[-1.0, 0, 0.42, 0.52, 0.35], [-0.35, -0.08, 0.55, 0.6, 0.7], [0.35, 0.05, 0.5, 0.58, 0.5], [1.0, -0.03, 0.44, 0.52, 0.65], [0, 0.25, 0.4, 0.55, 0.2]] : [[-0.45, 0, 0.36, 0.46, 0.35], [0.42, -0.05, 0.38, 0.48, 0.5], [0, 0.12, 0.6, 0.55, 0.9], [0.05, -0.36, 0.28, 0.38, 0.6]];
    crown('bush', { ...LEAFY, name: 'bushy', leaves: 34, len: 0.33, bumps: 16, ink: 0.034 }, L, { amp: 0.035, shift: 0.02 });
    if (opts.flowers) { const B = new Build(); const me = cached(K, 'tree_bush_flower', () => { blossom(B, [0, 0, 0], [0, 0, 1], 0.075, 0, 0, 1, [0, 0, 1]); return B.done(K, 'tree_bush_flower', [petalHi(K), petalMat(K)]); }); const col = K.hex(opts.color || '#FF8FB4');
      for (let i = 0; i < 16; i++) { const c = L[i % L.length], d = unit([rnd(-1, 1), rnd(-1.2, 0.5), rnd(0.1, 1)]); put(me, [c[0] + d[0] * c[3] * 1.02, c[1] + d[1] * c[3] * 1.02, c[2] + d[2] * c[3] * 0.92], { rot: Array.from(K.Vector(d).to_track_quat('Z', 'Y').to_euler()), color: col, amp: 0.035, shift: 0.02 }); } }
  } else if (kind === 'hydrangea') {
    height = 1.1; const n = opts.count ?? 11, bm = [K.toon(['#6CCB57', '#1F8478'], { name: 'tree_hyd_leaf', rim: 0.2, at: 0.22 }), ink];
    const lm = cached(K, `tree_hyd_leaves_${seed % 3}`, () => { const B = new Build(), q = rng(seed % 3 + 90); for (let i = 0; i < 54; i++) { const a = i * 2.399963, u = (i + 0.5) / 54, el = lerp(1.25, 0.12, u), rr = lerp(0.12, 0.42, u), d = [Math.cos(a) * Math.cos(el), Math.sin(a) * Math.cos(el), Math.sin(el)]; bigLeaf(B, [Math.cos(a) * rr, Math.sin(a) * rr, lerp(0.72, 0.2, u)], unit(add(d, [0, 0, 0.12])), [0, 0, 1], 0.34 + q() * 0.1, 0.24 + q() * 0.05, 0, 0.007, 1, 0.55); } return B.done(K, `tree_hyd_leaves_${seed % 3}`, bm); });
    crown('bush', { ...LEAFY, name: 'bushy', leaves: 34, len: 0.33, bumps: 16, ink: 0.034 }, [[0, 0, 0.36, 0.54, 0.25], [0.26, -0.12, 0.22, 0.36, 0.1], [-0.27, -0.1, 0.22, 0.36, 0.15]], { amp: 0.02, shift: 0.005 });
    put(lm, [0, 0, 0], { amp: 0.02, shift: 0 });
    const hm = [0, 1].map(k => puff(K, `tree_hyd_head_${k}`, { seed: 70 + k, style: 'blossom', bumps: 40, h: 0.1, seg: 28, rings: 16, leaves: 70, len: 0.42, belly: 0.8, ink: 0.045, mats: [petalMat(K), petalHi(K), ink, petalMat(K)] })), cols = [['#7FB2FF', '#B79AFF', '#FF9CCB', '#8FD0FF', '#D59BFF'], ['#6FA6FF', '#8FC8FF', '#9A9BFF'], ['#FF8DBB', '#FFB0D0', '#E58CF0']][variant] || ['#7FB2FF'];
    for (let i = 0; i < n; i++) { const u = (i + 0.5) / n, a = i * 2.399963 + seed, el = lerp(1.35, 0.35, Math.sqrt(u)); put(hm[i % 2], [Math.cos(a) * Math.cos(el) * 0.66, Math.sin(a) * Math.cos(el) * 0.6, 0.3 + Math.sin(el) * 0.62], { rot: [rnd(-0.3, 0.3), rnd(-0.3, 0.3), rnd(0, TAU)], scale: Array(3).fill(rnd(0.17, 0.225)), color: K.hex(cols[Math.floor(R() * cols.length)]), amp: 0.07, shift: 0.015 }); }
  } else if (kind === 'reeds') {
    height = 1.7; const n = opts.count ?? 7, blade = K.toon(['#B7DE62', '#3C9F78'], { name: 'tree_blade', rim: 0.25, rimColor: '#FFB070', at: 0.2 }), plume = K.toon(['#FFEBC2', '#E3A0B4'], { name: 'tree_plume', rim: 0.5, rimColor: '#FFB070', at: 0.2 }), cat = K.toon(['#B8694A', '#6E3B5E'], { name: 'tree_cattail', rim: 0.35, at: 0.25 });
    for (let g = 0; g < 4; g++) { const nm = `tree_reed_blades_${variant}_${g}_${seed % 3}`; put(cached(K, nm, () => { const B = new Build(), q = rng(g * 9 + seed % 3 + variant * 31); for (let i = 0; i < 9; i++) { const a = q() * TAU, rr = q() * 0.2, l = 0.75 + q() * 0.7, o = 0.2 + q() * (variant ? 0.25 : 0.6), c = [Math.cos(a), Math.sin(a)], w = 0.022 + q() * 0.012; limb(B, spline([[0, 1], [0.35, 1.2], [0.7, 0.85], [1, 0.08]].map(([u, k]) => [c[0] * (rr + o * u * u), c[1] * (rr + o * u * u), l * (u - 0.32 * u * u * o), w * k]), 3), 4, 0, 0.005, 1, { flat: 0.3, side: [c[0], c[1], 0] }); } return B.done(K, nm, [blade, ink]); }), [0, 0, 0], { amp: 0.07, shift: 0, phase: g * 2 }); }
    for (let i = 0; i < n; i++) { const k = i % 3, nm = `tree_reed_plume_${variant}_${k}`; const me = cached(K, nm, () => { const B = new Build(), h = 1.12 + k * 0.14, b = 0.12 + k * 0.05; limb(B, spline([[0, 0, 0, 0.014], [0.03, 0, h * 0.6, 0.012], [b, 0, h, 0.009]], 4), 6, 0, 0.004, 2);
        if (variant === 1) { limb(B, [[b, 0, h - 0.02, 0.02], [b + 0.005, 0, h, 0.042], [b + 0.03, 0, h + 0.24, 0.042], [b + 0.032, 0, h + 0.265, 0.02]], 10, 1, 0.007, 2); limb(B, [[b + 0.032, 0, h + 0.26, 0.007], [b + 0.05, 0, h + 0.4, 0.002]], 5, 0, 0.003, 2); }
        else for (let s = 0; s < 7; s++) { const u = s / 6, a = s * 2.4, base = [b + u * 0.1, 0, h - 0.05 + u * 0.2], dx = 0.16 + 0.05 * Math.cos(a), dy = Math.sin(a) * 0.09; limb(B, spline([[...base, 0.012], [base[0] + dx * 0.45, dy * 0.7, base[2] + 0.17, 0.046], [base[0] + dx * 1.1, dy * 1.2, base[2] + 0.21, 0.038], [base[0] + dx * 1.75, dy * 1.3, base[2] + 0.1, 0.004]], 3), 7, 1, 0.006, 2); }
        return B.done(K, nm, [stalk, variant === 1 ? cat : plume, ink]); }); const a = i * 2.4 + seed; put(me, [Math.cos(a) * 0.14, Math.sin(a) * 0.12, 0], { rot: [rnd(-0.12, 0.12), rnd(-0.06, 0.2), rnd(-0.7, 0.7)], scale: Array(3).fill(rnd(0.88, 1.12)), amp: 0.08, shift: 0 }); }
  } else if (kind === 'sunflower') {
    height = 1.8; const n = opts.count ?? 1, yel = K.toon(['#FFD12E', '#F08A35'], { name: 'tree_sun_petal', rim: 0.3, rimColor: '#FF9A5A', at: 0.2 }), yel2 = K.toon(['#FFB21F', '#E0703A'], { name: 'tree_sun_petal2', rim: 0.2, at: 0.2 }), seedM = K.toon(['#9A5040', '#5E2F56'], { name: 'tree_sun_seed', rim: 0.3, at: 0.25 }), dotM = K.toon(['#D98A48', '#8E4A5A'], { name: 'tree_sun_dot', rim: 0, at: 0.25 }), lf = K.toon(['#6FCB4E', '#238570'], { name: 'tree_sun_leaf', rim: 0.2, at: 0.22 });
    for (let i = 0; i < n; i++) { const k = (i + seed) % 3, stem = K.empty(`${tag}_stem${i}`, bend), a = i * 2.399963 + seed, rr = n > 1 ? 0.32 * Math.sqrt(i + 0.3) : 0; stem.location = [Math.cos(a) * rr * 1.4, Math.sin(a) * rr, 0]; const sc = n > 1 ? rnd(0.78, 1.12) : 1; stem.scale = [sc, sc, sc]; stem.rotation_euler = [0, 0, rnd(-0.35, 0.35) * (n > 1 ? 1 : 0.4)]; const ph = Math.floor(R() * 8); sway(K, stem, ph, 0.05 * wind, 0);
      const bx = [0.06, -0.08, 0.02][k]; const st = cached(K, `tree_sun_stem_${k}`, () => { const B = new Build(), q = rng(k + 5); limb(B, spline([[0, 0, -0.05, 0.034], [bx, 0.02, 0.6, 0.03], [-bx * 0.5, 0.05, 1.2, 0.026], [0, 0.03, 1.5, 0.024], [0, -0.05, 1.56, 0.022]], 4), 8, 0, 0.007, 2); for (let j = 0; j < 6; j++) { const an = j * 2.5 + k + 0.4, z = 0.28 + j * 0.18, L = 0.42 - j * 0.03; bigLeaf(B, [bx * Math.sin(z * 2.2) * 0.8, 0.03, z], unit([Math.cos(an), Math.sin(an) * 0.9, 0.55]), [0, 0, 1], L + q() * 0.05, L * 0.8, 1, 0.008, 2, 0.8); } return B.done(K, `tree_sun_stem_${k}`, [stalk, lf, ink]); });
      put(st, [0, 0, 0], { parent: stem, amp: 0 });
      const head = cached(K, 'tree_sun_head', () => { const B = new Build(); // faces -Y
        for (const [cnt, r0, l, w, y, slot, o] of [[15, 0.12, 0.2, 0.115, 0.02, 1, 0.5], [15, 0.11, 0.17, 0.115, -0.008, 0, 0]]) for (let j = 0; j < cnt; j++) { const t = TAU * (j + o) / cnt, wob = 1 + 0.12 * Math.sin(j * 5.1 + slot), T = unit([Math.cos(t), -0.16 + 0.12 * Math.sin(j * 3.3), Math.sin(t)]); bigLeaf(B, [Math.cos(t) * r0, y, Math.sin(t) * r0], T, [0, -1, 0], l * wob, w, slot, 0.006, 4, 0.12); }
        const v0 = B.v.length, f0 = B.f.length, rows = []; for (let q = 0; q <= 6; q++) { const e = q / 6 * Math.PI / 2; rows.push(Array.from({ length: 24 }, (_, j) => { const t = TAU * j / 24, c = Math.cos(e), s = Math.sin(e); return B.vert([Math.cos(t) * c * 0.145, -0.015 - s * 0.06, Math.sin(t) * c * 0.145], unit([Math.cos(t) * c, -s * 1.6 - 0.2, Math.sin(t) * c])); })); }
        for (let q = 0; q < 6; q++) for (let j = 0; j < 24; j++) { const m = (j + 1) % 24; B.face([rows[q][j], rows[q][m], rows[q + 1][m], rows[q + 1][j]], 2); } B.hull(v0, f0, 0.007, 4);
        for (let j = 0; j < 46; j++) { const rr2 = 0.13 * Math.sqrt((j + 0.5) / 46), t = j * 2.399963, y = -0.015 - 0.06 * Math.sqrt(Math.max(0, 1 - (rr2 / 0.145) ** 2)) - 0.004, c = [Math.cos(t) * rr2, y, Math.sin(t) * rr2]; B.face([0, 1, 2, 3, 4, 5].map(m => B.vert([c[0] + Math.cos(m * TAU / 6) * 0.0075, c[1], c[2] + Math.sin(m * TAU / 6) * 0.0075], [0, -1, 0.2])), 3); }
        limb(B, [[0, 0.075, 0, 0.03], [0, 0.03, 0, 0.1], [0, 0.0, 0, 0.13]], 14, 5, 0.006, 4); return B.done(K, 'tree_sun_head', [yel, yel2, seedM, dotM, ink, stalk]); });
      put(head, [0, -0.09, 1.6], { parent: stem, rot: [-0.18 + rnd(-0.12, 0.12), rnd(-0.2, 0.2), 0], scale: Array(3).fill(n > 1 ? rnd(0.95, 1.2) : 1.15), amp: 0.09, shift: 0.01, phase: ph + 1 }); }
  } else throw Error('trees: unknown kind ' + kind);

  if (opts.height) { const s = opts.height / height; bend.scale = [s, s, s]; }
  const G = K.empty(tag + '_gust'); G.parent = root; bend.parent = G; const rows = [];
  const gust = (frame, amount, yaw = 0) => { const i = rows.findIndex(r => r[0] === frame), v = [-Math.sin(yaw) * amount * 0.3, Math.cos(yaw) * amount * 0.3, 0]; if (i >= 0) rows[i][1] = v; else rows.push([frame, v]); rows.sort((a, b) => a[0] - b[0]); K.key(G, 'rotation_euler', rows); };
  return { root, height: opts.height || height, gust };
}
