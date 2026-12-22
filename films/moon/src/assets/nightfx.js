// nightfx: all the light magic. K.asset('nightfx', {fx: 'stars'}) and so on; fx may also be a list: ['stars','fireflies'].
// The defaults fit the hill set (s14-s17); dust fits the paddy set (s01-s06). Load it AFTER the set: silver drapes itself over it.
//  stars      pop on in a ring spreading from the moon at CUES.stars_on. opts: radius (dome, 700), always (all on already), count (keeps the biggest)
//  fireflies  120 breathing lights. opts: center [0,0,0], size 1, count
//  silver     ring of silver light running over the fields at CUES.silver_wave. opts: center (under the moon), reach (m), drape (true: cast rays on your own ground), crest 0.55, glaze 0.02 (light left behind)
//  moonbeams  slow soft rays round the moon. opts: moon (its root, or [x,y,z]; else follows Blood `rise`), radius 14, power 1
//  dust       golden motes for sunset. opts: area [x0,x1,y0,y1,z0,z1], count 90, size, color, from, to (frames)
// Everything is one shader clock (scene property nfx_t = frame), so nothing recompiles per frame.
// Materials and the 120 keyed fireflies are appended from data/nightfx_<hash>.blend (node and key creation from JavaScript is slow).
// After changing a material below or fireflies.bin, bake again: tools/bk asset nightfx --opts '{"bake":true}' --views front --pct 5
const rnd = s => { let a = s | 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const lerp = (a, b, u) => a + (b - a) * u, clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const norm = v => { const l = Math.hypot(...v) || 1; return v.map(x => x / l); };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

function clock(K) { const s = K.scene(); s['nfx_t'] = 0.5; K.key(s, '["nfx_t"]', [[-50, -50], [2000, 2000]], 'LINEAR'); }
// tiny node language: m('ADD', a, b) with sockets or numbers
function lang(nt) {
  const put = (s, v) => { if (v && v.node) nt.links.new(v, s); else s.default_value = v; };
  const m = (op, a, b, c) => { const n = nt.nodes.new('ShaderNodeMath'); n.operation = op; put(n.inputs[0], a); if (b !== undefined) put(n.inputs[1], b); if (c !== undefined) put(n.inputs[2], c); return n.outputs.get('Value'); };
  const sat = (v, a, b, smooth = true) => { const n = nt.nodes.new('ShaderNodeMapRange'); if (smooth) n.interpolation_type = 'SMOOTHSTEP'; put(n.inputs.get('Value'), v); put(n.inputs.get('From Min'), a); put(n.inputs.get('From Max'), b); return n.outputs.get('Result'); };
  const at = (name, out = 'Fac') => { const n = nt.nodes.new('ShaderNodeAttribute'); n.attribute_type = 'GEOMETRY'; n.attribute_name = name; return n.outputs.get(out); };
  const xyz = v => { const n = nt.nodes.new('ShaderNodeSeparateXYZ'); nt.links.new(v, n.inputs.get('Vector')); return [n.outputs.get('X'), n.outputs.get('Y'), n.outputs.get('Z')]; };
  return { put, m, sat, at, xyz };
}
// additive light: transparent + emission
function lightMat(K, name, fn) {
  const had = K.D.materials.get(name); if (had) return had; const mat = K.D.materials.new(name); mat.use_nodes = true; mat.surface_render_method = 'BLENDED'; mat.use_transparency_overlap = true; mat.use_backface_culling = false;
  const nt = mat.node_tree; nt.nodes.clear(); const g = lang(nt); const [color, strength, cover] = fn(nt, g);                       // cover 0..1 hides what is behind, so colour survives on pale ground
  const e = nt.nodes.new('ShaderNodeEmission'); g.put(e.inputs.get('Color'), color); g.put(e.inputs.get('Strength'), strength);
  const t = nt.nodes.new('ShaderNodeBsdfTransparent'), a = nt.nodes.new('ShaderNodeAddShader'), o = nt.nodes.new('ShaderNodeOutputMaterial'); if (cover) g.put(t.inputs.get('Color'), K.mixRGB(nt, 'MIX', cover, [1, 1, 1, 1], [0, 0, 0, 1]));
  nt.links.new(t.outputs.get('BSDF'), a.inputs[0]); nt.links.new(e.outputs.get('Emission'), a.inputs[1]); nt.links.new(a.outputs.get('Shader'), o.inputs.get('Surface')); return mat;
}
const noShadow = ob => { ob.visible_shadow = false; return ob; };

// levels: objColor(nt) -> [R, G, B, Alpha] of the object's own colour
function objColor(nt) { const i = nt.nodes.new('ShaderNodeObjectInfo'), c = nt.nodes.new('ShaderNodeSeparateColor'); nt.links.new(i.outputs.get('Color'), c.inputs.get('Color')); return { rgb: i.outputs.get('Color'), r: c.outputs.get('Red'), g: c.outputs.get('Green'), a: i.outputs.get('Alpha') }; }
// Soft ball that looks the same from everywhere: brightness from the facing angle, with a solid coloured core.
function ball(K, nt, { m, sat }, tint, level) {
  const g = nt.nodes.new('ShaderNodeNewGeometry'), d = nt.nodes.new('ShaderNodeVectorMath'); d.operation = 'DOT_PRODUCT'; nt.links.new(g.outputs.get('Normal'), d.inputs[0]); nt.links.new(g.outputs.get('Incoming'), d.inputs[1]);
  const f = m('ABSOLUTE', d.outputs.get('Value')), hot = sat(f, 0.92, 0.98), soft = m('POWER', f, 4), lum = m('ADD', m('MULTIPLY', soft, 0.55), m('MULTIPLY', hot, 0.5));
  const cover = m('MULTIPLY', m('MINIMUM', level, 1), m('MAXIMUM', hot, m('MULTIPLY', soft, 0.5)));
  return [K.mixRGB(nt, 'MIX', m('MULTIPLY', hot, 0.5), tint, K.hex('#FFFFC8')), m('MULTIPLY', lum, level), cover];
}
const MATS = {
  // object colour R = brightness
  nfx_spark: (K, nt, { m, sat, at, xyz }) => {
    const t = K.globalNode(nt, 'nfx_t'), age = m('SUBTRACT', t, at('on')), life = at('life'), kind = at('kind'), [x, y] = xyz(at('q', 'Vector'));
    const u = m('SUBTRACT', m('MINIMUM', m('MAXIMUM', m('DIVIDE', age, 9), 0), 1), 1), u2 = m('MULTIPLY', u, u);
    const back = m('ADD', 1, m('ADD', m('MULTIPLY', m('MULTIPLY', u2, u), 4.4), m('MULTIPLY', u2, 3.4)));           // springy pop
    const fade = m('SUBTRACT', 1, sat(m('DIVIDE', age, life), 0.25, 1));
    const tw = m('ADD', 1, m('MULTIPLY', 0.2, m('SINE', m('ADD', m('MULTIPLY', t, at('w')), at('ph')))));
    const s = m('MAXIMUM', m('MULTIPLY', m('MULTIPLY', back, fade), tw), 0.001), k = m('MULTIPLY', s, 0.5);
    const ax = m('DIVIDE', m('ABSOLUTE', x), k), ay = m('DIVIDE', m('ABSOLUTE', y), k), r = m('SQRT', m('ADD', m('MULTIPLY', x, x), m('MULTIPLY', y, y))), rs = m('DIVIDE', r, k);
    const cross4 = m('SUBTRACT', 1, sat(m('ADD', m('POWER', ax, 0.55), m('POWER', ay, 0.55)), 0.82, 1.02)), dot = m('SUBTRACT', 1, sat(rs, 0.34, 0.5));
    const core = m('MAXIMUM', m('MULTIPLY', cross4, kind), m('MULTIPLY', dot, m('SUBTRACT', 1, m('MULTIPLY', kind, 0.45))));
    const halo = m('MULTIPLY', m('MULTIPLY', m('POWER', m('MAXIMUM', m('SUBTRACT', 1, r), 0), 3), 0.42), m('MINIMUM', s, 1.4));
    const v = m('MINIMUM', m('MAXIMUM', m('DIVIDE', age, 15), 0), 1), ring = m('MULTIPLY', m('SUBTRACT', 1, sat(m('ABSOLUTE', m('SUBTRACT', r, m('MULTIPLY', m('POWER', v, 0.6), 0.9))), 0.015, 0.05)), m('MULTIPLY', m('SUBTRACT', 1, v), kind));
    const on = m('GREATER_THAN', age, 0), sum = m('ADD', m('MULTIPLY', core, 1.5), m('ADD', halo, m('MULTIPLY', ring, 0.8)));
    const tint = K.mixRGB(nt, 'MIX', at('hue'), K.hex('#A9C4FF'), K.hex('#FFD98C')), col = K.mixRGB(nt, 'MIX', m('MULTIPLY', core, 0.75), tint, K.hex('#FFFDF2'));
    return [col, m('MULTIPLY', m('MULTIPLY', sum, on), objColor(nt).r)];
  },
  // object colour R = crest, G = light left behind
  nfx_silver: (K, nt, { m, sat, at }) => {
    const c = objColor(nt), a = m('SUBTRACT', K.globalNode(nt, 'nfx_t'), at('on'));
    const band = (at0, w, k) => m('MULTIPLY', m('SUBTRACT', 1, sat(m('ABSOLUTE', m('SUBTRACT', a, at0)), w * 0.45, w)), k);
    const front = m('MULTIPLY', sat(a, -0.6, 0.4), m('EXPONENT', m('MULTIPLY', m('MAXIMUM', a, 0), -0.22)));
    const lines = m('ADD', band(0.9, 1.1, 0.75), m('ADD', band(5, 0.7, 0.3), band(8.5, 0.5, 0.18))), glaze = m('MULTIPLY', sat(a, 0, 14), c.g);
    return [K.mixRGB(nt, 'MIX', m('MINIMUM', m('ADD', lines, m('MULTIPLY', front, 0.4)), 1), K.hex('#8FB4FF'), K.hex('#F2F6FF')), m('MULTIPLY', at('edge'), m('ADD', glaze, m('MULTIPLY', m('ADD', lines, m('MULTIPLY', front, 0.4)), c.r)))];
  },
  // object colour R = power
  nfx_beams: (K, nt, { m, sat, at, xyz }) => {
    const [x, y] = xyz(at('q', 'Vector')), t = K.globalNode(nt, 'nfx_t'), th = m('ARCTAN2', y, x), r = m('SQRT', m('ADD', m('MULTIPLY', x, x), m('MULTIPLY', y, y)));
    const w = (n, sp, ph) => m('SINE', m('ADD', m('MULTIPLY', th, n), m('ADD', m('MULTIPLY', t, sp), ph))), rays = sat(m('ADD', w(9, 0.018, 0), m('ADD', w(5, -0.013, 1.7), m('MULTIPLY', w(14, 0.01, 4), 0.6))), -1.4, 2.4), hoop = m('SUBTRACT', 1, sat(m('ABSOLUTE', m('SUBTRACT', r, 0.43)), 0.003, 0.024));
    const gp = nt.nodes.new('ShaderNodeNewGeometry'), low = sat(xyz(gp.outputs.get('Position'))[2], -2, 6);
    const inv = m('MAXIMUM', m('SUBTRACT', 1, r), 0), halo = m('MULTIPLY', m('POWER', inv, 4), 0.62), shaft = m('MULTIPLY', m('MULTIPLY', rays, m('POWER', inv, 2)), 0.3);
    return [K.mixRGB(nt, 'MIX', inv, K.hex('#8FB0FF'), K.hex('#F3ECFF')), m('MULTIPLY', m('ADD', m('MULTIPLY', hoop, 0.13), m('ADD', halo, shaft)), m('MULTIPLY', low, m('MULTIPLY', K.globalNode(nt, 'glow'), objColor(nt).r)))];
  },
  // fireflies: object colour R = brightness (shots re-key it as [brightness, 0, 0, 1], keep it that way)
  nfx_fly: (K, nt, g) => ball(K, nt, g, K.hex('#A6F03C'), objColor(nt).r),
  // dust: object colour = tint, its alpha = brightness
  nfx_orb: (K, nt, g) => { const o = objColor(nt); return ball(K, nt, g, o.rgb, o.a); },
};
function material(K, name) { const m = lightMat(K, name, (nt, g) => MATS[name](K, nt, g)); if (name === 'nfx_orb' || name === 'nfx_fly') m.use_backface_culling = true; return m; }

// ---- the bake
function hash(t) { let h = 2166136261; for (let i = 0; i < t.length; i++) h = Math.imul(h ^ t.charCodeAt(i), 16777619); return (h >>> 0).toString(36); }
// The key covers this source, the firefly header and data. Stars are not baked: stars.bin is read on every build.
function blendPath(K) { const d = K.blood('fireflies'); let q = 7; if (d) { const w = new Int32Array(d.f32.buffer, d.f32.byteOffset, d.f32.length); for (let i = 0; i < w.length; i += 7) q = Math.imul(q ^ w[i], 16777619); }
  return `data/nightfx_${hash([lang, lightMat, objColor, material, ball, flock, orbMesh, curve1, ...Object.values(MATS)].map(String).join() + (d ? [d.first, d.frames, d.step, d.count, d.f32.length, q].join('_') : 'none'))}.blend`; }
const NEEDS = { stars: ['nfx_spark'], fireflies: [], silver: ['nfx_silver', 'nfx_spark'], moonbeams: ['nfx_beams'], dust: ['nfx_orb'] };
function append(K, list) { const materials = [...new Set(list.flatMap(f => NEEDS[f] || []))].filter(n => !K.D.materials.get(n)), collections = list.includes('fireflies') && !K.D.collections.get('nfx_flock') ? ['nfx_flock'] : []; if (!materials.length && !collections.length) return;
  try { K.D.libraries.load(blendPath(K), { ...(materials.length && { materials }), ...(collections.length && { collections }) }); } catch (e) { K.problems.push('nightfx: slow path, bake again: ' + String(e.message || e).slice(0, 140)); } }
async function bake(K, root) {
  let t = Date.now(); const lap = () => { const d = Date.now() - t; t = Date.now(); return d + ' ms'; }, say = x => K.problems.push('(info) ' + x), path = blendPath(K);
  for (const n in MATS) { const m = material(K, n); m.use_fake_user = true; say(`${n}: ${m.node_tree.nodes.length} nodes, ${lap()}`); }
  const col = flock(K); K.scene().collection.children.link(col); say(`flock: ${col.objects.length} objects, ${lap()}`);
  const f = await ba.session.save({ path, copy: true, compress: true }); say(`${f.path} ${f.bytes} bytes, ${lap()}`);
  for (const o of Array.from(col.objects)) K.D.objects.remove(o); K.D.collections.remove(col); for (const n in MATS) K.D.materials.remove(K.D.materials.get(n)); K.D.meshes.remove(K.D.meshes.get('nfx_orb')); lap();
  for (const fx in make) { RISE = null; append(K, [fx]); const a = lap(); await make[fx](K, {}, root); say(`${fx}: append ${a}, build ${lap()}`); }
}

// One mesh of sparkles: rows {p, n (faces this way), size (half quad, m), on (frame), life (frames), kind (0 dot..1 four-point), hue (0 blue..1 gold), ph, w}
function sparks(K, name, rows, parent, power = 1) {
  const mat = material(K, 'nfx_spark');
  const V = [], F = [], A = { on: [], life: [], kind: [], hue: [], ph: [], w: [] }, Q = [];
  for (const o of rows) { const n = norm(o.n), up = Math.abs(n[2]) > 0.9 ? [0, 1, 0] : [0, 0, 1]; let a = norm(cross(up, n)), b = cross(n, a); const c = Math.cos(o.roll || 0), s = Math.sin(o.roll || 0); [a, b] = [a.map((v, i) => v * c + b[i] * s), b.map((v, i) => v * c - a[i] * s)];
    const i0 = V.length; for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { V.push(o.p.map((v, i) => v + (a[i] * x + b[i] * y) * o.size)); Q.push(x, y, 0); for (const k in A) A[k].push(o[k]); } F.push([i0, i0 + 1, i0 + 2, i0 + 3]); }
  const ob = K.mesh(name, V, F, mat, parent, false), me = ob.data;
  for (const k in A) me.attributes.new({ name: k, type: 'FLOAT', domain: 'POINT' }).data.foreach_set('value', new Float32Array(A[k]));
  me.attributes.new({ name: 'q', type: 'FLOAT_VECTOR', domain: 'POINT' }).data.foreach_set('vector', new Float32Array(Q)); ob.color = [power, 0, 0, 1]; return noShadow(ob);
}
function orbMesh(K) { const had = K.D.meshes.get('nfx_orb'); if (had) return had; const tmp = K.sphere('nfx_orb', 1, material(K, 'nfx_fly'), null, 24, 14), me = tmp.data; K.D.objects.remove(tmp); return me; }
function curve1(K, ob, path, index, rows) { ob.animation_data_create(); if (!ob.animation_data.action) ob.animation_data.action = K.D.actions.new(ob.name + '_act'); const fc = ob.animation_data.action.fcurve_ensure_for_datablock(ob, path, { index }); fc.keyframe_points.add(rows.length); fc.keyframe_points.foreach_set('co', new Float32Array(rows.flat())); fc.update(); }
// All fireflies as one collection: 4 curves each (x, y, z, brightness), so it can be appended in one go. 
function flock(K) {
  const d = K.blood('fireflies'), n = d ? d.count || 120 : 120, me = orbMesh(K), r = rnd(77), col = K.D.collections.new('nfx_flock'), f0 = d ? d.first : 1027, f1 = d ? d.first + d.frames * d.step - 1 : end(K), st = d ? Math.floor(d.stride / n) : 4; if (!d) K.problems.pop();
  const root = K.D.objects.new('nfx_flock_root', null); col.objects.link(root);
  for (let i = 0; i < n; i++) { const ob = K.D.objects.new('nfx_fly' + i, me); col.objects.link(ob); ob.parent = root; ob.visible_shadow = false; const h = [r(), r(), r(), r(), r(), r()], a = h[0] * 6.283, rad = 1.2 + 9 * Math.sqrt(h[1]), sz = lerp(0.1, 0.18, h[2]), P = [[], [], [], [[f0 - 6, 0]]];
    for (let f = f0; f <= f1; f += 2) { let v;
      if (d) { const k = clamp(Math.floor((f - d.first) / d.step), 0, d.frames - 1) * d.stride + i * st; v = [d.f32[k], d.f32[k + 1], d.f32[k + 2], d.f32[k + 3]]; }
      else { const t = (f - 1027) / 24; v = [Math.cos(a + t * 0.12) * rad + 0.6 * Math.sin(t * 1.3 + h[2] * 9), Math.sin(a + t * 0.12) * rad + 0.6 * Math.cos(t * 1.1 + h[3] * 9), 0.3 + 5 * h[4] + t * (0.25 + 0.8 * h[5]) + 0.25 * Math.sin(t * 2 + h[2] * 7), 0.55 + 0.45 * Math.sin(t * (1.8 + h[3]) + h[0] * 20)]; }
      v[3] = 1.25 * clamp(v[3], 0, 1); v.forEach((q, j) => P[j].push([f, q])); }
    ob.color = [0, 0, 0, 1]; ob.scale = [sz, sz, sz]; for (let j = 0; j < 3; j++) curve1(K, ob, 'location', j, P[j]); curve1(K, ob, 'color', 0, P[3]); }
  return col;
}
const end = K => K.story.LAST + 6;                                                                        // film end plus the hold
let RISE = null;                                                                                          // read once per build
const moonAt = (K, f) => { if (!RISE) { RISE = K.blood('rise'); if (!RISE) { K.problems.pop(); RISE = { none: true }; } } const d = RISE; if (d.none) { const u = clamp((f - 949) / (end(K) - 949), 0, 1); return [0, lerp(14, 70, u), lerp(5, 95, u * u * (3 - 2 * u))]; } const i = clamp(Math.floor((f - d.first) / d.step), 0, d.frames - 1) * d.stride; return [d.f32[i], d.f32[i + 1], d.f32[i + 2]]; };
const cam = K => K.D.objects.get('CAM') || K.camera([0, -10, 3], [0, 0, 3]);

const make = {
  stars(K, o, root) {
    const R = o.radius ?? 700, eye = o.eye || [0, 0, 2], [t0, t1] = K.story.CUES.stars_on.map(K.story.fr), mp = moonAt(K, (t0 + t1) / 2), md = norm(mp.map((v, i) => v - eye[i])), r = rnd(301), rows = [];
    const d = K.blood('stars'), n = Math.min(o.count || 1500, d ? d.count || Math.floor(d.f32.length / (d.fields || 8)) : 1500); if (!d) K.problems.splice(K.problems.findIndex(p => p.startsWith('blood stars')) >>> 0, 1);
    // Blood spreads the stars from its own moon_dir: turn the set so they spread from where the moon really is
    const from = norm((d && d.moon_dir) || md), ax = cross(from, md), sn = Math.hypot(...ax), cs = from.reduce((q, v, i) => q + v * md[i], 0), ux = sn > 1e-5 ? ax.map(v => v / sn) : [1, 0, 0];
    const turn = v => { const c = cross(ux, v), k = ux.reduce((q, a, i) => q + a * v[i], 0) * (1 - cs); return v.map((a, i) => a * cs + c[i] * sn + ux[i] * k); };
    for (let i = 0; i < n; i++) { let dir, size, hue, on, ph = r() * 6.283, w = lerp(0.1, 0.3, r());
      if (d) { const k = i * (d.fields || 8); dir = [d.f32[k], d.f32[k + 1], d.f32[k + 2]]; dir = turn(dir); size = d.f32[k + 3]; hue = 1 - d.f32[k + 4]; on = d.f32[k + 5]; ph = d.f32[k + 6] * 6.283; w = d.f32[k + 7] * 6.283 / 24; }
      else { const z = lerp(0.03, 1, r()), a = r() * 2 * Math.PI, q = Math.sqrt(1 - z * z); dir = [q * Math.cos(a), q * Math.sin(a), z]; size = r() ** 5; hue = r() < 0.25 ? 0.6 + 0.4 * r() : 0.25 * r();
        const ang = Math.acos(clamp(dir[0] * md[0] + dir[1] * md[1] + dir[2] * md[2], -1, 1)); on = t0 + (t1 - t0) * clamp(ang / 1.3, 0, 1) ** 0.8 + (r() - 0.5) * 8; }
      if (o.always) on = -40; if (dir[2] < 0.02) continue; const big = d ? i < 24 : size > 0.6, mid = d ? i < 204 : size > 0.25;
      rows.push({ p: dir.map((v, j) => eye[j] + v * R), n: dir.map(v => -v), size: R * (big ? 0.042 * size : mid ? 0.021 * (0.35 + size) : 0.0135 * (0.3 + size)), on, life: 1e6, kind: big || (mid && i % 3 === 0) ? 1 : 0, hue, ph, w }); }
    return { stars: sparks(K, 'nfx_stars', rows, root, 1.15) };
  },
  fireflies(K, o, root) {
    const col = K.D.collections.get('nfx_flock') || flock(K), top = Array.from(col.objects).find(b => b.type === 'EMPTY'), obs = Array.from(col.objects).filter(b => b.type === 'MESH'), n = o.count || 120, k = o.size ?? 1;
    K.scene().collection.children.link(col); col.name = 'nfx_flock_used'; top.parent = root; top.location = o.center || [0, 0, 0];
    obs.forEach((b, i) => { if (i >= n) K.D.objects.remove(b); else if (k !== 1) b.scale = [b.scale.x * k, b.scale.y * k, b.scale.z * k]; }); return { flies: obs.slice(0, n) };
  },
  async silver(K, o, root) {
    const [t0, t1] = K.story.CUES.silver_wave.map(K.story.fr), mp = moonAt(K, t0), C = o.center || [mp[0], Math.max(45, mp[1]), -25], reach = o.reach ?? 260, base = C[2], r = rnd(9);
    const arrive = q => t0 + (t1 - t0) * (q / reach) ** 0.7;                                 // the ring speeds up as it opens
    let near = null; if (o.drape === undefined) try { near = (await import('./hill_set.js')).ground; } catch (e) { near = null; }
    // same terraces as hill_set's `level`, plus its slope below the lookout; drape:true casts rays on whatever is there, drape:false is flat
    const level = (x, y) => { const s = Math.max(0, Math.abs(x + 4) - 72 - 0.1 * Math.max(0, y - 60)), q = Math.max(0, y - 235), z = base + 1.3 * Math.round((s * s / (s + 70) * 0.2 + q * 0.07) / 1.3) + 0.45; return near && x > -96 && x < 48 && y > -58 && y < 44 ? Math.max(z, near(x, y)) : z; };
    let ground = o.drape === false ? () => base : level;
    if (o.drape === true) { const s = K.scene(), skip = /sky|moon|cloud|nfx|star|bird|pylon|wire|rope|girl|scooter|train|tree/i; K.bpy.context.view_layer.update(); const dg = K.bpy.context.evaluated_depsgraph_get();
      ground = (x, y) => { let z = 40; for (let i = 0; i < 6; i++) { const [hit, loc, , , ob] = s.ray_cast(dg, K.Vector([x, y, z]), K.Vector([0, 0, -1])); if (!hit || loc.z < base - 15) return base; if (!skip.test(ob.name)) return loc.z; z = loc.z - 0.05; } return base; }; }
    const NR = 56, NA = 96, V = [[C[0], C[1], ground(C[0], C[1]) + 0.35]], on = [arrive(0)], F = [], edge = [1];
    for (let i = 1; i <= NR; i++) for (let j = 0; j < NA; j++) { const q = reach * (i / NR) ** 1.35, a = 2 * Math.PI * j / NA, x = C[0] + q * Math.cos(a), y = C[1] + q * Math.sin(a); V.push([x, y, ground(x, y) + 0.35]); on.push(arrive(q)); edge.push(clamp((NR - i) / 12, 0, 1) * (V[V.length - 1][2] > base + 12 ? 0 : 1)); }
    const id = (i, j) => 1 + (i - 1) * NA + j % NA; for (let j = 0; j < NA; j++) F.push([0, id(1, j), id(1, j + 1)]);
    for (let i = 1; i < NR; i++) for (let j = 0; j < NA; j++) { const q = [id(i, j), id(i + 1, j), id(i + 1, j + 1), id(i, j + 1)], zs = q.map(k => V[k][2]); if (Math.max(...zs) - Math.min(...zs) < 14) F.push(q); }
    const ob = noShadow(K.mesh('nfx_silver', V, F, material(K, 'nfx_silver'), root)); ob.color = [o.crest ?? 0.55, o.glaze ?? 0.02, 0, 1]; for (const [k, v] of [['on', on], ['edge', edge]]) ob.data.attributes.new({ name: k, type: 'FLOAT', domain: 'POINT' }).data.foreach_set('value', new Float32Array(v));
    const rows = []; for (let i = 0; i < 1100; i++) { const q = reach * 0.9 * Math.sqrt(r()), a = r() * 6.283, x = C[0] + q * Math.cos(a), y = C[1] + q * Math.sin(a); if (y < 6) continue; const gz = ground(x, y); if (gz > base + 12) continue; const sz = lerp(0.65, 1.9, r() ** 2.5) * (0.6 + y / 90);
      rows.push({ p: [x, y, gz + 0.5 + sz * 0.6], n: norm([-x, -y, 14]), size: sz, on: arrive(q) + r() * 5, life: lerp(16, 46, r()), kind: r() < 0.5 ? 1 : 0, hue: r() < 0.15 ? 0.8 : 0.1, ph: r() * 6.283, w: 0.3 }); }
    return { wave: ob, glints: sparks(K, 'nfx_glints', rows, root, 1.15), arrive };
  },
  moonbeams(K, o, root) {
    const R = o.radius ?? 14, V = [[0, 0, 0]], Q = [0, 0, 0], F = [], N = 64; for (let j = 0; j < N; j++) { const a = 2 * Math.PI * j / N; V.push([R * Math.cos(a), R * Math.sin(a), 0]); Q.push(Math.cos(a), Math.sin(a), 0); F.push([0, 1 + j, 1 + (j + 1) % N]); }
    const ob = noShadow(K.mesh('nfx_beams', V, F, material(K, 'nfx_beams'), root)); ob.color = [o.power ?? 1, 0, 0, 1]; ob.data.attributes.new({ name: 'q', type: 'FLOAT_VECTOR', domain: 'POINT' }).data.foreach_set('vector', new Float32Array(Q));
    if (Array.isArray(o.moon)) ob.location = o.moon; else if (o.moon) { const c = ob.constraints.new('COPY_LOCATION'); c.target = o.moon; } else { const P = []; for (let f = 955; f <= end(K); f += 3) P.push([f, moonAt(K, f)]); K.key(ob, 'location', P); }
    const c = ob.constraints.new('DAMPED_TRACK'); c.target = cam(K); c.track_axis = 'TRACK_Z'; return { beams: ob };
  },
  dust(K, o, root) {
    const [x0, x1, y0, y1, z0, z1] = o.area || [-9, 9, -3, 16, 0.6, 7], n = o.count || 90, G = 9, r = rnd(5), a = o.from ?? -12, b = o.to ?? 620, obs = [], mat = material(K, 'nfx_orb'), tint = K.hex(o.color || '#FFC46B'), W = x1 - x0, SG = 12, RG = 7;
    for (let g = 0; g < G; g++) { const V = [], F = [], h = Array.from({ length: 8 }, r), m = Math.floor(n / G) + (g < n % G ? 1 : 0);
      for (let i = 0; i < m; i++) { const c = [(r() - 0.5) * W * 0.35, lerp(y0, y1, r()), lerp(z0, z1, r())], q = lerp(0.025, 0.075, r() ** 2) * (o.size ?? 1), o0 = V.length, id = (u, v) => o0 + 1 + (u - 1) * SG + v % SG; V.push([c[0], c[1], c[2] + q]);
        for (let u = 1; u < RG; u++) for (let v = 0; v < SG; v++) { const A = Math.PI * u / RG, B = 2 * Math.PI * v / SG; V.push([c[0] + q * Math.sin(A) * Math.cos(B), c[1] + q * Math.sin(A) * Math.sin(B), c[2] + q * Math.cos(A)]); }
        V.push([c[0], c[1], c[2] - q]); const e = V.length - 1; for (let v = 0; v < SG; v++) { F.push([o0, id(1, v), id(1, v + 1)], [e, id(RG - 1, v + 1), id(RG - 1, v)]); for (let u = 1; u < RG - 1; u++) F.push([id(u, v), id(u + 1, v), id(u + 1, v + 1), id(u, v + 1)]); } }
      const ob = noShadow(K.mesh('nfx_motes' + g, V, F, mat, root)), P = [[], [], [], []], sp = lerp(0.2, 0.5, h[0]);
      for (let f = a; f <= b; f += 8) { const t = f / 24, u = ((((g + h[1]) / G * W + t * sp) % W) + W) % W; [x0 + u, 0.35 * Math.sin(t * 0.7 + h[2] * 9), 0.4 * Math.sin(t * (0.6 + 0.5 * h[3]) + h[4] * 9), 0.85 * clamp(Math.min(7 * u / W - 0.4, 7 * (1 - u / W) - 0.4), 0, 1) * (0.7 + 0.3 * Math.sin(t * 1.7 + h[5] * 9))].forEach((v, j) => P[j].push([f, v])); }
      ob.color = [tint[0], tint[1], tint[2], 0]; for (let j = 0; j < 3; j++) curve1(K, ob, 'location', j, P[j]); curve1(K, ob, 'color', 3, P[3]); obs.push(ob); }
    return { motes: obs };
  },
};
export async function build(K, opts = {}) {
  const list = [].concat(opts.fx || 'stars').flatMap(s => s.split(',')), root = K.empty('nightfx_' + list.join('_')), out = { root }; clock(K); RISE = null; if (opts.bake) { await bake(K, root); return out; }
  append(K, list);
  if (opts.demo) demo(K, opts, root);
  for (const fx of list) { if (!make[fx]) throw Error('nightfx: unknown fx ' + fx); const t = Date.now(); Object.assign(out, await make[fx](K, opts, root)); if (opts.time) K.problems.push(`(info) ${fx} ${Date.now() - t} ms`); }
  return out;
}
// Preview only (opts.demo: 'night' | 'up' | 'sunset'): a mock-up valley and a fixed camera, so tools/bk asset shows it in context.
function demo(K, o, root) {
  const fl = K.D.objects.get('floor'); if (fl) K.D.objects.remove(fl); const day = o.demo === 'sunset'; K.setGlobals({ dusk: day ? 0.1 : 1, glow: 1 });
  const dm = K.D.materials.new('nfx_demo_sky'); dm.use_nodes = true; const nt = dm.node_tree; nt.nodes.clear(); const g = lang(nt), tc = nt.nodes.new('ShaderNodeNewGeometry'), z = g.xyz(tc.outputs.get('Position'))[2];
  const e = nt.nodes.new('ShaderNodeEmission'), ou = nt.nodes.new('ShaderNodeOutputMaterial'); g.put(e.inputs.get('Color'), K.mixRGB(nt, 'MIX', g.sat(z, -100, day ? 500 : 900), K.hex(day ? '#FFB07A' : '#7FA6EE'), K.hex(day ? '#7C7BD8' : '#2B3FA0'))); nt.links.new(e.outputs.get('Emission'), ou.inputs.get('Surface'));
  K.sphere('sky_demo', 1500, dm, root, 48, 24);
  const V = [], F = [], N = 60; for (let i = 0; i <= N; i++) for (let j = 0; j <= N; j++) { const x = (i / N - 0.5) * 500, y = -20 + j / N * 420, h = -25 + 5 * Math.round(1.6 * (1 + Math.sin(x * 0.03 + 1) * Math.cos(y * 0.025))) + Math.max(0, y - 220) * 0.25; V.push([x, y, h]); }
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) F.push([i * (N + 1) + j, (i + 1) * (N + 1) + j, (i + 1) * (N + 1) + j + 1, i * (N + 1) + j + 1]);
  if (!day) { K.mesh('demo_ground', V, F, K.toon('rice'), root, false); K.box('demo_hill', 8, 8, 1, K.toon('grass'), root).location = [0, 0, -0.5]; }
  const mo = K.sphere('moon_demo', 3, K.glowMat('#FFF0C8', 1), root); const P = []; for (let f = 950; f <= end(K); f += 4) P.push([f, moonAt(K, f)]); if (day) mo.location = [0, 9, 1.7]; else K.key(mo, 'location', P);
  const c = cam(K), e2 = K.empty('demo_cam', root); const [loc, tgt] = { night: [[1, -9, 2.4], [0, 40, 12]], up: [[0.5, -1, 1.2], [0, 60, 62]], sunset: [[0, -9, 1.6], [0, 9, 2.6]] }[o.demo] || [[0, -9, 2], [0, 20, 5]]; e2.location = loc; K.aim(e2, tgt); c.constraints.new('COPY_TRANSFORMS').target = e2;
}
