// rice: rows of chunky cel rice clumps, instanced, bending in travelling gusts. Rows run along Y (vanishing lines).
// await K.asset('rice')                       whole paddy: both sides of the mirror channel plus everything behind it, y 2.6..90
// await K.asset('rice', { area: [x0, x1, y0, y1] })   one block; or a list of blocks [[x0,x1,y0,y1], ..]
// opts: rows      number of rows across EACH block (default: one every `gap` = 0.8 m)
//       step      clump spacing along a row (0.46)          max   cap on clumps (12000; spacing widens and clumps grow)
//       lod       'near' | 'mid' | 'far' | 'auto' (by distance from eye [x, y], default [0, -6])
//       scale     clump size (1 = about 0.85 m tall)         seed
//       z(x, y)   ground height function for terraces        mask(x, y) false = no clump there
//       wind      strength (1)                               tone  'day' greens (default) or 'gold'
//       silver    true or { center: [x, y], from, to, frames: [a, b], width }: a silver ring runs outwards over the field and
//                 leaves the tips silver. It is the scene property "silver" (ring radius, metres, world), times global `glow`.
//                 true = centre (0, 40), CUES.silver_wave. If the scene is already keyed on "silver", that is used instead.
//       demo      { dusk, glow } adds the real sky and water, for previews only
// returns { root, count, silver(frame, radius) }
const hash = (a, b = 0, c = 0) => { let h = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263) ^ Math.imul(c | 0, 2147483647 ^ 0x5bd1e995); h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967296; };
const LODS = { near: { blades: 17, levels: [0, 0.22, 0.46, 0.7, 0.88, 1], w: 0.036, fold: true }, mid: { blades: 9, levels: [0, 0.35, 0.7, 1], w: 0.056, fold: true }, far: { blades: 6, levels: [0, 0.45, 1], w: 0.1, fold: false } };
const VARIANTS = 3;

// one clump: blades fan out, arch over and end in a point. Attribute "bl" = across 0..1, along 0..1, blade random, bend weight
function clumpMesh(K, lod, v) {
  const name = `rice_${lod}_${v}`, had = K.D.meshes.get(name); if (had) return had;
  const L = LODS[lod], V = [], F = [], A = [];
  for (let b = 0; b < L.blades; b++) {
    const r = k => hash(b * 7 + k, v + 11, 5), out = (b + 0.5) / L.blades; // out: 0 = upright heart, 1 = outer arching blade
    const az = b * 2.39996 + r(1) * 0.7, dx = Math.cos(az), dy = Math.sin(az), sx = -dy, sy = dx;
    const H = 0.92 - 0.3 * out + 0.14 * (r(2) - 0.5), reach = 0.09 + 0.42 * out + 0.12 * r(3), droop = 0.08 + 0.44 * out * (0.6 + 0.6 * r(4));
    const W = L.w * (0.85 + 0.45 * r(5)), rnd = r(6), base = 0.012 + 0.03 * out; let prev = null;
    for (const s of L.levels) {
      const h = reach * s ** 1.65, x = dx * (base + h), y = dy * (base + h), z = H * (s * 1.12 - droop * s ** 3 - 0.12 * s ** 2) - 0.05;
      const w = W * (s < 0.4 ? 0.3 + 1.75 * s : 1) * (1 - Math.max(0, s - 0.4) / 0.6) ** 0.75, bw = Math.max(0, z) ** 1.5, i = V.length;
      const put = (u, k, out2) => { V.push([x + sx * k * w - dx * out2 * w, y + sy * k * w - dy * out2 * w, z + out2 * w * 0.3]); A.push(u, s, rnd, bw); };
      if (s === 1) { put(0.5, 0, 0); if (L.fold) F.push([prev, prev + 1, i], [prev + 1, prev + 2, i]); else F.push([prev, prev + 1, i]); }
      else if (L.fold) { put(0, -1, 0.35); put(0.5, 0, 0); put(1, 1, 0.35); if (prev !== null) F.push([prev, prev + 1, i + 1, i], [prev + 1, prev + 2, i + 2, i + 1]); prev = i; }
      else { put(0, -1, 0); put(1, 1, 0); if (prev !== null) F.push([prev, prev + 1, i + 1, i]); prev = i; }
    }
  }
  const me = K.D.meshes.new(name); me.from_pydata(V, [], F); me.update(); me.shade_smooth();
  me.attributes.new({ name: 'bl', type: 'FLOAT_COLOR', domain: 'POINT' }).data.foreach_set('color', new Float32Array(A));
  return me;
}

function floatProp(K, name, value) { const s = K.scene(); if (s.get(name) == null) { s[name] = 0.5; s[name] = value; } }

// Blood wind as one float atlas: a 33x33 tile per record (wrapped edge repeated, so linear filtering interpolates between cells)
function windAtlas(K) {
  const b = K.blood('wind'); if (!b) return null;
  const n = b.grid?.[0] ?? 32, e = n + 1, count = Math.min(b.count ?? Infinity, Math.floor(b.f32.length / b.stride)), cols = 18, rows = Math.ceil(count / cols), W = cols * e, H = rows * e;
  let im = K.D.images.get('rice_wind');
  if (!im) {
    const px = new Float32Array(W * H * 4);
    for (let c = 0; c < count; c++) { const ox = (c % cols) * e, oy = Math.floor(c / cols) * e;
      for (let y = 0; y < e; y++) for (let x = 0; x < e; x++) { const q = ((oy + y) * W + ox + x) * 4; px[q] = px[q + 1] = px[q + 2] = b.f32[c * b.stride + (y % n) * n + x % n]; px[q + 3] = 1; } }
    im = K.D.images.new('rice_wind', W, H, { alpha: false, float_buffer: true }); im.colorspace_settings.name = 'Non-Color'; im.pixels.foreach_set(px); im.update(); im.pack();
  }
  return { im, n, e, cols, count, W, H, first: b.first, step: b.step, tile: b.tile ?? 48, dir: b.dir || [0.93, 0.37] };
}

function material(K, o, silver) {
  const wind = o.wind ?? 1, name = `rice_mat_${o.tone || 'day'}_${wind}_${silver ? silver.center.join(',') + ',' + silver.width : ''}`;
  const had = K.D.materials.get(name); if (had) return had;
  const C = o.tone === 'gold' ? { root: '#2F8F7C', mid: '#A9C24C', tip: '#FFE27A', crest: '#FFF3A6' } : { root: '#1C8F86', mid: '#3DBE5E', tip: '#B9E84F', crest: '#FFF07E' };
  const S = {};
  const mat = K.toon('rice', { name, rim: 0, soft: 0.12, at: 0.2, nightTint: 0.55, color: nt => {
    const N = t => nt.nodes.new(t), put = (s, v) => { if (v && v.node) nt.links.new(v, s); else s.default_value = v; };
    const M = (op, a, b = 0, c = 0) => { const n = N('ShaderNodeMath'); n.operation = op; put(n.inputs[0], a); put(n.inputs[1], b); if (['MULTIPLY_ADD', 'SMOOTH_MIN'].includes(op)) put(n.inputs[2], c); return n.outputs.get('Value'); };
    const add = (a, b) => M('ADD', a, b), mul = (a, b) => M('MULTIPLY', a, b), sub = (a, b) => M('SUBTRACT', a, b), sin = a => M('SINE', a);
    const step = (v, a, b) => { const n = N('ShaderNodeMapRange'); n.interpolation_type = 'SMOOTHSTEP'; put(n.inputs.get('Value'), v); n.inputs.get('From Min').default_value = a; n.inputs.get('From Max').default_value = b; return n.outputs.get('Result'); };
    const mix = (f, a, b) => K.mixRGB(nt, 'MIX', f, typeof a === 'string' ? K.hex(a) : a, typeof b === 'string' ? K.hex(b) : b);
    const at = N('ShaderNodeAttribute'); at.attribute_type = 'GEOMETRY'; at.attribute_name = 'bl';
    const sp = N('ShaderNodeSeparateXYZ'); nt.links.new(at.outputs.get('Vector'), sp.inputs[0]);
    const u = sp.outputs.get('X'), v = sp.outputs.get('Y'), rnd = sp.outputs.get('Z'), w = at.outputs.get('Alpha');
    const oi = N('ShaderNodeObjectInfo'), lp = N('ShaderNodeSeparateXYZ'); nt.links.new(oi.outputs.get('Location'), lp.inputs[0]);
    const X = lp.outputs.get('X'), Y = lp.outputs.get('Y'), own = oi.outputs.get('Random'), t = K.globalNode(nt, 'rice_t');
    // gust per clump (0 upright, 1 strongest): Blood's wind field, between cells and between records; sines only if it is missing
    const B = windAtlas(K), dir = B ? B.dir : [0.93, 0.37], fract = a => M('FRACT', a), floor = a => M('FLOOR', a); let gust;
    if (B) {
      const rec = M('MINIMUM', M('MAXIMUM', M('DIVIDE', add(mul(t, 24), 1 - B.first), B.step), 0), B.count - 1.001), r0 = floor(rec);
      const cx = add(mul(fract(M('DIVIDE', X, B.tile)), B.n), 0.5), cy = add(mul(fract(M('DIVIDE', Y, B.tile)), B.n), 0.5);
      const tap = k => { const row = floor(M('DIVIDE', add(k, 0.01), B.cols)), col = sub(k, mul(row, B.cols)), uv = N('ShaderNodeCombineXYZ'), tx = N('ShaderNodeTexImage');
        put(uv.inputs[0], M('DIVIDE', add(mul(col, B.e), cx), B.W)); put(uv.inputs[1], M('DIVIDE', add(mul(row, B.e), cy), B.H)); tx.image = B.im; tx.interpolation = 'Linear'; tx.extension = 'EXTEND'; nt.links.new(uv.outputs[0], tx.inputs[0]);
        const sx = N('ShaderNodeSeparateXYZ'); nt.links.new(tx.outputs.get('Color'), sx.inputs[0]); return sx.outputs.get('X'); };
      const g0 = tap(r0), g1 = tap(add(r0, 1)); gust = add(g0, mul(sub(g1, g0), sub(rec, r0)));
    } else {
      const front = add(add(mul(X, 0.22), mul(Y, 0.09)), mul(t, -2.0)), wob = mul(sin(add(add(mul(X, 0.07), mul(Y, 0.19)), mul(t, 0.45))), 1.5);
      const g1 = M('POWER', add(mul(sin(add(front, wob)), 0.5), 0.5), 2), g2 = add(mul(sin(add(add(mul(X, 0.5), mul(Y, 0.33)), mul(t, -3.3))), 0.5), 0.5);
      gust = add(mul(g1, 0.55), mul(g2, 0.15));
    }
    const flut = sin(add(add(mul(t, 7.5), mul(rnd, 6.28)), mul(X, 2.7)));
    let ring = 0, wake = 0, rx = 0, ry = 0;
    if (silver) {
      const px = sub(X, silver.center[0]), py = sub(Y, silver.center[1]), r = M('SQRT', add(mul(px, px), mul(py, py)));
      const k = M('DIVIDE', sub(K.globalNode(nt, 'silver'), add(r, mul(sin(mul(X, 0.35)), silver.width * 0.12))), silver.width);
      ring = mul(step(k, 0, 0.16), sub(1, step(k, 0.3, 1))); wake = step(k, 0.1, 0.5); rx = M('DIVIDE', px, add(r, 1)); ry = M('DIVIDE', py, add(r, 1));
    }
    const lean = mul(w, add(mul(gust, 0.8 * wind), mul(flut, 0.03 * wind))), push = silver ? mul(mul(ring, w), 0.45) : 0;
    const dx = silver ? add(mul(lean, dir[0]), mul(push, rx)) : mul(lean, dir[0]), dy = silver ? add(mul(lean, dir[1]), mul(push, ry)) : mul(lean, dir[1]);
    const all = silver ? add(lean, push) : lean, cb = N('ShaderNodeCombineXYZ'); put(cb.inputs[0], dx); put(cb.inputs[1], dy); put(cb.inputs[2], mul(mul(all, all), -0.75)); S.disp = cb.outputs[0];
    // colour: flat bands up the blade, one light and one dark half, a thin dark edge near the lens, bright crest where the gust passes
    const vv = add(v, mul(sub(own, 0.5), 0.22)), far = step(M('ABSOLUTE', depth(nt)), 7, 20);
    const crest = mul(step(gust, 0.38, 0.47), step(vv, 0.42, 0.5));
    const night = step(K.globalNode(nt, 'dusk'), 0.4, 1); // at night the yellows go cool, or the crest turns beige under the blue tint
    let c = mix(step(vv, 0.06, 0.26), mix(night, C.root, '#2C7FA8'), mix(night, C.mid, '#2FA99A')); c = mix(step(vv, 0.58, 0.68), c, mix(night, C.tip, '#7FE3D2')); c = mix(mul(crest, 0.8), c, mix(night, C.crest, '#D4F6FF'));
    const half = mul(mul(step(u, 0.49, 0.53), 0.5), sub(1, mul(far, 0.6))), edge = mul(step(M('ABSOLUTE', sub(u, 0.5)), 0.4, 0.44), mul(sub(1, far), 0.75));
    c = mix(half, c, K.mixRGB(nt, 'MULTIPLY', 1, c, K.hex('#7FC9A0'))); c = mix(edge, c, '#1C5A66');
    S.vv = vv; S.ring = ring; S.wake = wake; S.far = far; S.crest = crest; S.h = { step, mix, mul, add, sub, put, N };
    return [c, K.mixRGB(nt, 'MULTIPLY', 1, c, K.hex('#8FC4DC'))];
  } });
  const nt = mat.node_tree, { step, mix, mul, add, sub, put, N } = S.h; const node = id => Array.from(nt.nodes).find(n => n.bl_idname === id);
  // shade the field as one soft carpet, not blade by blade: normal = up, tipped towards the viewer
  const geo = N('ShaderNodeNewGeometry'), sc = N('ShaderNodeVectorMath'); sc.operation = 'SCALE'; nt.links.new(geo.outputs.get('Incoming'), sc.inputs[0]); sc.inputs.get('Scale').default_value = 0.7;
  const up = N('ShaderNodeVectorMath'); up.operation = 'ADD'; nt.links.new(sc.outputs[0], up.inputs[0]); up.inputs[1].default_value = [0, 0, 0.8]; const nn = N('ShaderNodeVectorMath'); nn.operation = 'NORMALIZE'; nt.links.new(up.outputs[0], nn.inputs[0]);
  nt.links.new(nn.outputs[0], node('ShaderNodeBsdfDiffuse').inputs.get('Normal'));
  // after the kit's night tint: distance haze, moonlit tips, silver wave
  const em = node('ShaderNodeEmission'), inp = em.inputs.get('Color'); let c = inp.links[0].from_node.outputs.get('Result'); nt.links.remove(inp.links[0]);
  const dusk = K.globalNode(nt, 'dusk'), glow = K.globalNode(nt, 'glow'), hz = step(depth(nt), 18, 95);
  c = mix(mul(hz, 0.55), c, mix(dusk, '#FFC07E', '#6F93EE'));
  c = mix(mul(mul(mul(dusk, glow), step(S.vv, 0.5, 0.62)), 0.42), c, '#A9DDFF');
  if (silver) { c = mix(mul(mul(S.wake, glow), mul(step(S.vv, 0.3, 0.5), 0.5)), c, '#BFE4FF'); c = mix(mul(mul(S.ring, glow), mul(step(S.vv, 0.12, 0.4), 0.95)), c, '#F6FBFF'); }
  nt.links.new(c, inp); nt.links.new(S.disp, node('ShaderNodeOutputMaterial').inputs.get('Displacement')); mat.displacement_method = 'DISPLACEMENT'; mat.use_backface_culling = false;
  return mat;
}
function depth(nt) { return nt.nodes.new('ShaderNodeCameraData').outputs.get('View Distance'); }

function blocks(o) {
  const a = o.area; if (!a) return null; if (typeof a === 'number') return [[-a / 2, a / 2, -a / 2, a / 2]];
  if (!Array.isArray(a)) return [[a.x0 ?? a.x?.[0], a.x1 ?? a.x?.[1], a.y0 ?? a.y?.[0], a.y1 ?? a.y?.[1]]];
  if (Array.isArray(a[0])) return a[0].length === 2 && a.length === 2 ? [[a[0][0], a[1][0], a[0][1], a[1][1]]] : a;
  return a.length === 2 ? [[-a[0] / 2, a[0] / 2, -a[1] / 2, a[1] / 2]] : [a];
}

export async function build(K, o = {}) {
  let id = 0; while (K.D.objects.get(`rice_${id}`)) id++;
  const root = K.empty(`rice_${id}`), seed = o.seed ?? id, s = K.scene();
  let silver = null;
  if (o.silver) {
    const q = o.silver === true ? {} : o.silver, cue = K.story.CUES.silver_wave.map(K.story.fr);
    silver = { center: q.center || [0, 40], width: q.width ?? 18, from: q.from ?? -2, to: q.to ?? 190, frames: q.frames || cue };
    if (s.get('silver') == null) { floatProp(K, 'silver', silver.from); K.key(s, '["silver"]', [[silver.frames[0], silver.from], [silver.frames[1], silver.to]], 'LINEAR'); }
  }
  if (s.get('rice_t') == null) { floatProp(K, 'rice_t', 0); K.key(s, '["rice_t"]', [[-23, -1], [1201, 50]], 'LINEAR'); }
  const mat = material(K, o, silver), paddy = !o.area, eye = o.eye || [0, -6];
  const list = blocks(o) || [[-28, -9.5, 2.9, 23.6], [9.5, 28, 2.9, 23.6], [-62, 62, 24.6, 90]];
  const inside = (x, y) => (!paddy || Math.abs(x) < 17 + 0.5 * y) && (!o.mask || o.mask(x, y));
  let gap = o.gap ?? 0.8, step = o.step ?? 0.46, grow = 1;
  const area = list.reduce((n, [a, b, c, d]) => n + Math.abs((b - a) * (d - c)), 0) * (paddy ? 0.72 : 1), cap = o.max ?? 12000;
  // far clumps stand further apart along the row; when over the cap everything gets a bit wider and bigger
  const per = o.lod === 'far' || (!o.lod && area > 1500) ? 1.7 : 1, n0 = area / (gap * step * per); if (n0 > cap) { grow = Math.sqrt(n0 / cap); gap *= grow; step *= grow; }
  const bins = {}; let count = 0;
  list.forEach(([x0, x1, y0, y1], bi) => {
    const rows = Math.max(1, Math.round(o.rows ?? (x1 - x0) / gap)), dx = (x1 - x0) / rows;
    for (let i = 0; i < rows; i++) for (let y = y0 + step * (0.3 + 0.4 * hash(i, bi, seed)), j = 0; y < y1; j++) {
      const x = x0 + dx * (i + 0.5), r = k => hash(i * 9 + k, j, seed * 31 + bi), dist = Math.hypot(x - eye[0], y - eye[1]);
      const lod = o.lod && o.lod !== 'auto' ? o.lod : dist < 17 ? 'near' : dist < 34 ? 'mid' : 'far', wide = lod === 'far' ? 1.7 : lod === 'mid' ? 1.2 : 1;
      const px = x + (r(1) - 0.5) * 0.12, py = y + (r(2) - 0.5) * 0.14; y += step * wide;
      if (!inside(px, py)) continue; const z = o.z ? o.z(px, py) : 0; if (z == null || Number.isNaN(z)) continue;
      const sz = (o.scale ?? 1) * grow ** 0.7 * (0.82 + 0.36 * r(3)) * (lod === 'far' ? 1.12 : 1), an = r(4) * 6.283, k = `${lod}_${Math.floor(r(5) * VARIANTS)}`;
      const B = bins[k] || (bins[k] = { v: [], f: [] }), n = B.v.length, h = sz * Math.SQRT1_2;
      for (let q = 0; q < 4; q++) B.v.push([px + h * Math.cos(an + q * Math.PI / 2), py + h * Math.sin(an + q * Math.PI / 2), z]);
      B.f.push([n, n + 1, n + 2, n + 3]); count++;
    }
  });
  // face instancing: every small quad places, turns and scales one shared clump
  for (const [k, B] of Object.entries(bins)) {
    const [lod, v] = k.split('_'), at = K.mesh(`rice_${id}_at_${k}`, B.v, B.f, null, root, false); at.instance_type = 'FACES'; at.use_instance_faces_scale = true; at.instance_faces_scale = 1; at.show_instancer_for_render = false; at.show_instancer_for_viewport = false;
    let me = clumpMesh(K, lod, +v); if (me.materials.length && me.materials[0].name !== mat.name) { const n = `rice_${lod}_${v}_${mat.name}`; me = K.D.meshes.get(n) || Object.assign(me.copy(), { name: n }); me.materials.clear(); } if (!me.materials.length) me.materials.append(mat);
    const ob = K.link(K.D.objects.new(`rice_${id}_clump_${k}`, me), at); ob.visible_shadow = false;
  }
  // demo: { dusk, glow } = judge it under the real sky and water (previews only)
  if (o.demo) { for (const n of ['floor', 'sun']) { const x = K.D.objects.get(n); if (x) x.hide_render = true; } await K.asset('sky', { set: 'paddy' }); await K.asset('water', { set: 'paddy' }); K.setGlobals({ dusk: o.demo.dusk ?? 0.1, glow: o.demo.glow ?? 0.35 }); }
  const waves = [];
  return { root, count, silver: (frame, radius) => { floatProp(K, 'silver', radius); waves.push([frame, radius]); waves.sort((a, b) => a[0] - b[0]); K.key(s, '["silver"]', waves, 'LINEAR'); } };
}
