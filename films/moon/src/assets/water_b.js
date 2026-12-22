// Water, the drawn version. No probes, no ray tracing, no noise: a painted sky seen by reflection, plus real mirrored
// copies of chosen objects laid flat on the surface (so nothing under z 0 can hide them), plus drawn rings and strokes.
//   const w = await K.asset('water', { set: 'paddy' });   LAST line of a shot's build: w.mirror?.([moon, frog, pole])
//   Without a handle: (await import('../assets/water_b.js')).mirror(K)   finds the moon and what stands by the channel.
//   w.ring(frame, [x, y], 0.1)   one more set of drawn rings (strength in metres, 0.04 drip .. 0.5 plop).
// Rings come from the event list in data/ripples.json (Blood), drawn 2-3 times larger than life. If the shot has a sky with a
// `sky_dome` material, the water reflects exactly that sky; otherwise it paints its own.
// opts: set 'paddy' | 'hill' | 'patch'; area [x0, y0, x1, y1]; z; moon: object to follow; rings: false; demo (preview scene)
const D2R = Math.PI / 180;
const hash = (a, b = 0) => { const s = Math.sin(a * 127.1 + b * 311.7 + 17.3) * 43758.5453; return s - Math.floor(s); };
const LOOK = {
  // sin(elevation) -> colour, sunset then night
  sun: [[0, '#FFE08A'], [0.06, '#FFB868'], [0.15, '#FF8E78'], [0.29, '#F77BB0'], [0.45, '#A97BE6'], [0.66, '#5E86F0'], [1, '#3767DC']],
  night: [[0, '#C9E2FF'], [0.07, '#93BEFF'], [0.2, '#6394F5'], [0.42, '#466FE0'], [0.7, '#3454C4'], [1, '#2A43A8']],
};

// small node writer that works in shader and geometry trees
function W(K, nt) {
  const n = (type, props = {}) => { const x = nt.nodes.new(type); for (const k of Object.keys(props)) x[k] = props[k]; return x; };
  const put = (s, v) => { if (v && v.node) nt.links.new(v, s); else if (v !== undefined) s.default_value = v; };
  const m = (operation, a, b, c, clamp) => { const x = n('ShaderNodeMath', { operation }); if (clamp) x.use_clamp = true; [a, b, c].forEach((v, i) => { if (v !== undefined) put(x.inputs[i], v); }); return x.outputs[0]; };
  const v = (operation, a, b, scale) => { const x = n('ShaderNodeVectorMath', { operation }); put(x.inputs[0], a); if (b !== undefined) put(x.inputs[1], b); if (scale !== undefined) put(x.inputs.get('Scale'), scale); return ['DOT_PRODUCT', 'LENGTH', 'DISTANCE'].includes(operation) ? x.outputs.get('Value') : x.outputs.get('Vector'); };
  const xyz = (x, y, z) => { const c = n('ShaderNodeCombineXYZ'); put(c.inputs[0], x); put(c.inputs[1], y); put(c.inputs[2], z); return c.outputs[0]; };
  const sep = a => { const s = n('ShaderNodeSeparateXYZ'); put(s.inputs[0], a); return [s.outputs[0], s.outputs[1], s.outputs[2]]; };
  const ss = (x, a, b, lo = 0, hi = 1) => { const r = n('ShaderNodeMapRange', { interpolation_type: 'SMOOTHSTEP' }); put(r.inputs.get('Value'), x); put(r.inputs.get('From Min'), a); put(r.inputs.get('From Max'), b); put(r.inputs.get('To Min'), lo); put(r.inputs.get('To Max'), hi); return r.outputs.get('Result'); };
  const add = (...a) => a.reduce((p, q) => m('ADD', p, q)), mul = (...a) => a.reduce((p, q) => m('MULTIPLY', p, q)), sub = (a, b) => m('SUBTRACT', a, b);
  const max = (...a) => a.reduce((p, q) => m('MAXIMUM', p, q)), sin = a => m('SINE', a), cos = a => m('COSINE', a), inv = a => sub(1, a);
  return { n, put, m, v, xyz, sep, ss, add, mul, sub, max, sin, cos, inv, mix: (f, a, b, blend = 'MIX') => K.mixRGB(nt, blend, f, a, b) };
}
// The one wave everybody shares: long lazy bands across the view. Same maths in shader and geometry nodes.
const wave = (w, x, y, t) => {
  const { add, mul, sin, sub } = w;
  const a = sin(add(mul(y, 4.6), mul(sin(add(mul(x, 0.55), mul(t, 0.5))), 0.9), mul(t, 1.9)));
  const b = sin(add(mul(y, 9.7), mul(sin(sub(mul(x, 0.9), mul(t, 0.7))), 1.2), mul(t, -2.6)));
  return add(mul(a, 0.64), mul(b, 0.36));
};

// ---- painted cloud banks as distance fields (soft picture, razor edges at any size). R,G big cumulus; B,A low bank.
function cloudImage(K) {
  const had = K.D.images.get('waterb_clouds'); if (had) return had;
  const w = 384, h = 160, AZ = 120, EL = 50, px = new Float32Array(w * h * 4).fill(1);
  const bank = (ch, cx, base, width, height, seed) => { const c = [], n = Math.round(width / 3.2);
    for (let i = 0; i <= n; i++) { const u = i / n * 2 - 1, env = Math.pow(1 - u * u * 0.96, 0.6) * (0.72 + 0.5 * hash(seed, i)); const r = 2.0 + height * 0.36 * env; c.push([cx + u * width / 2, base + r * 0.35, r]); if (env > 0.55) c.push([cx + u * width / 2 + (hash(seed, i + 40) - 0.5) * 2.4, base + height * env * 0.68, r * (0.62 + 0.3 * hash(seed, i + 80))]); }
    const x0 = Math.max(0, Math.floor((cx - width / 2 - 12 + AZ / 2) / AZ * w)), x1 = Math.min(w, Math.ceil((cx + width / 2 + 12 + AZ / 2) / AZ * w)), y0 = Math.max(0, Math.floor((base - 6) / EL * h)), y1 = Math.min(h, Math.ceil((base + height * 1.9 + 8) / EL * h));
    for (let j = y0; j < y1; j++) for (let i = x0; i < x1; i++) { const x = (i + 0.5) / w * AZ - AZ / 2, y = (j + 0.5) / h * EL; let s = 99, l = 99;
      for (const [a, b, r] of c) { const dx = x - a, dy = y - b; const d = Math.sqrt(dx * dx + dy * dy) - r; if (d < s) s = d; const ex = dx + r * 0.2, ey = dy - r * 0.34, e = Math.sqrt(ex * ex + ey * ey) - r * 0.74; if (e < l) l = e; }
      s = Math.max(s, base - y); const o = (j * w + i) * 4 + ch; px[o] = Math.min(px[o], 0.5 + s / 8); px[o + 1] = Math.min(px[o + 1], 0.5 + l / 8); } };
  bank(0, -17, 13, 30, 11, 1); bank(0, 15, 17, 24, 9, 2); bank(0, 44, 12, 26, 12, 3); bank(0, -48, 16, 24, 10, 4); bank(0, -3, 31, 16, 5, 5); bank(0, 30, 34, 20, 6, 6); bank(0, -36, 36, 18, 5, 7);
  bank(2, -30, 4.5, 40, 5, 11); bank(2, 6, 5, 30, 4, 12); bank(2, 38, 4.5, 36, 5.5, 13); bank(2, -58, 4, 20, 5, 14);
  const im = K.D.images.new('waterb_clouds', { width: w, height: h, alpha: true, float_buffer: true }); im.colorspace_settings.name = 'Non-Color'; im.alpha_mode = 'CHANNEL_PACKED'; im.pixels.foreach_set(px); im.update(); im.pack(); return im;
}
function ramp(K, w, fac, rows) { const r = w.n('ShaderNodeValToRGB'); w.put(r.inputs.get('Fac'), fac); const e = r.color_ramp.elements; while (e.length > 2) e.remove(e[1]); e[0].position = rows[0][0]; e[0].color = K.hex(rows[0][1]); e[1].position = rows.at(-1)[0]; e[1].color = K.hex(rows.at(-1)[1]); for (const [p, c] of rows.slice(1, -1)) { const q = e.new(p); q.color = K.hex(c); } return r.outputs.get('Color'); }

// ---- one set of drawn rings. E = [x, y, start second], S = strength in metres (negative: starts at the moon's edge).
const SLOTS = 14, SPEED = 2.7, EDGE = 2.62, lifeOf = s => Math.min(2.3, Math.max(0.8, 0.75 + 5 * Math.abs(s)));
function ringGroup(K) {
  const had = K.D.node_groups.get('waterb_ring'); if (had) return had;
  const g = K.D.node_groups.new('waterb_ring', 'ShaderNodeTree'); const I = (name, t = 'NodeSocketFloat') => g.interface.new_socket({ name, in_out: 'INPUT', socket_type: t }), O = (name, t = 'NodeSocketFloat') => g.interface.new_socket({ name, in_out: 'OUTPUT', socket_type: t });
  I('P', 'NodeSocketVector'); I('E', 'NodeSocketVector'); I('S'); I('T'); O('Slope', 'NodeSocketVector'); O('Light'); O('Dark');
  const w = W(K, g), i = w.n('NodeGroupInput').outputs, o = w.n('NodeGroupOutput').inputs, { m, v, ss, mul, add, sub, sin, cos } = w;
  const [ex, ey, t0] = w.sep(i.get('E')), S = m('ABSOLUTE', i.get('S')), r0 = mul(m('LESS_THAN', i.get('S'), 0), EDGE), age = sub(i.get('T'), t0), life = m('MINIMUM', m('MAXIMUM', add(0.75, mul(S, 5)), 0.8), 2.3);
  const flat = v('MULTIPLY', v('SUBTRACT', i.get('P'), w.xyz(ex, ey, 0)), [1, 1, 0]), d = v('LENGTH', flat), dir = v('NORMALIZE', flat);
  const u = m('DIVIDE', age, life), live = mul(m('GREATER_THAN', u, 0), m('GREATER_THAN', S, 0.001), ss(u, 0.35, 1, 1, 0));
  const lam = m('MINIMUM', add(0.34, mul(S, 2.3)), 1.45), front = add(r0, mul(SPEED, m('MAXIMUM', age, 0))), x = m('DIVIDE', sub(front, d), lam); // x: wavelengths behind the front
  const win = mul(ss(x, 0, 0.35), ss(x, 1.7, 3.1, 1, 0), ss(d, r0, add(r0, 0.15)), live), ph = mul(x, 2 * Math.PI);
  const thick = add(0.5, mul(u, 0.45)); // lines get thinner as they die
  w.put(o.get('Light'), mul(ss(sin(ph), thick, add(thick, 0.08)), ss(win, 0.05, 0.16), ss(u, 0.6, 1, 1, 0)));
  w.put(o.get('Dark'), mul(ss(sin(add(ph, -1.5)), add(thick, 0.12), add(thick, 0.2)), ss(win, 0.12, 0.25), ss(u, 0.3, 0.8, 1, 0)));
  w.put(o.get('Slope'), v('SCALE', dir, undefined, mul(cos(ph), win, m('MINIMUM', add(0.05, mul(S, 0.4)), 0.2))));
  return g;
}
// Pack the event list into slots that never overlap in time, strongest first; each slot is a keyed 4-vector on the object.
function keySlots(K, obs, events) {
  const slots = Array.from({ length: SLOTS }, () => []); let left = 0;
  for (const e of [...events].sort((a, b) => b[3] - a[3])) { const a = e[2], b = a + lifeOf(e[3]), s = slots.find(q => q.every(k => b <= k[0] || a >= k[1])); if (s) s.push([a, b, e]); else left++; }
  for (const ob of obs) slots.forEach((q, i) => { ob['r' + i] = [0.5, 0.5, 0.5, 0.5]; q.sort((a, b) => a[0] - b[0]);
    K.key(ob, `["r${i}"]`, [[-20, [0, -50, -100, 0]], ...q.map(([a, , [x, y, t, s, moon]]) => [Math.max(-19, Math.floor(a * 24)), [x, y, t, moon ? -s : s]])], 'CONSTANT'); });
  return left;
}

// ---- geometry nodes that hand the frame's time and the moon's place to the shaders, as plain attributes
function infoNodes(K, ob, moon) {
  const g = K.D.node_groups.new(ob.name + '_info', 'GeometryNodeTree'); g.is_modifier = true;
  g.interface.new_socket({ name: 'Geometry', in_out: 'INPUT', socket_type: 'NodeSocketGeometry' }); g.interface.new_socket({ name: 'Geometry', in_out: 'OUTPUT', socket_type: 'NodeSocketGeometry' });
  const w = W(K, g), a = w.n('NodeGroupInput'), z = w.n('NodeGroupOutput'), oi = w.n('GeometryNodeObjectInfo', { transform_space: 'ORIGINAL' }); oi.name = 'MOON'; if (moon) oi.inputs.get('Object').default_value = moon;
  const store = (geo, name, type, val) => { const s = w.n('GeometryNodeStoreNamedAttribute', { data_type: type, domain: 'POINT' }); w.put(s.inputs.get('Geometry'), geo); s.inputs.get('Name').default_value = name; w.put(s.inputs.get('Value'), val); return s.outputs.get('Geometry'); };
  const pos = moon ? oi.outputs.get('Location') : [0, 9, 1.7];
  let geo = store(a.outputs.get('Geometry'), 'wb_t', 'FLOAT', w.n('GeometryNodeInputSceneTime').outputs.get('Seconds')); geo = store(geo, 'wb_m', 'FLOAT_VECTOR', pos); w.put(z.inputs.get('Geometry'), geo);
  ob.modifiers.new('info', 'NODES').node_group = g; return g;
}
const attr = (w, name, out) => { const a = w.n('ShaderNodeAttribute', { attribute_type: 'GEOMETRY' }); a.attribute_name = name; return a.outputs.get(out); };

function ringEvents(K, set) {
  if (set !== 'paddy') return [];
  let ev = null; try { ev = JSON.parse(fs.read('data/ripples.json')).events; } catch (e) { K.problems.push('water_b: no data/ripples.json, using the cue list'); }
  if (ev) return ev.map(([t, x, y, r0, s]) => [x, y, t, s, r0 > 0]);
  const C = K.story.CUES; return [...[0, 1, 2, 3, 6, 7].map(i => [0, 9, 0.4 + 2.6 * i, 0.06, true]), ...C.prod.map(t => [0, 9, t, 0.09, true]), [0, 9, C.roll_start, 0.17, true], [0, 9, C.roll_end, 0.2, true], [0, 9, C.plop, 0.3, false], [0, 9, C.plop + 0.34, 0.5, false]];
}
function ringField(K, w, P, t, moonPos, opt) {
  const [, , mz] = w.sep(moonPos), edge = w.m('SQRT', w.max(0.01, w.sub(9, w.mul(mz, mz)))); if (opt.rings === false || opt.set !== 'paddy') return { slope: [0, 0, 0], light: w.add(0, 0), dark: w.add(0, 0), edge };
  const g = ringGroup(K), [x, y] = w.sep(P), fade = w.mul(w.ss(w.m('ABSOLUTE', x), 6.6, 9, 1, 0), w.ss(y, 20, 24, 1, 0)); let slope = null, light = null, dark = null; // dies before the rice starts
  // a group node's sockets are rebuilt when the tree updates: keep the nodes, never a socket, and fetch each one just before linking it
  const rings = []; for (let k = 0; k < SLOTS; k++) rings.push(w.n('ShaderNodeGroup', { node_tree: g })); K.bpy.context.view_layer.update();
  rings.forEach((r, k) => { const a = w.n('ShaderNodeAttribute', { attribute_type: 'OBJECT' }); a.attribute_name = 'r' + k; w.put(r.inputs.get('P'), P); w.put(r.inputs.get('T'), t); w.put(r.inputs.get('E'), a.outputs.get('Vector')); w.put(r.inputs.get('S'), a.outputs.get('Alpha')); });
  for (const r of rings) { slope = w.v('ADD', slope || [0, 0, 0], r.outputs.get('Slope')); light = w.m('MAXIMUM', light || 0, r.outputs.get('Light')); dark = w.m('MAXIMUM', dark || 0, r.outputs.get('Dark')); }
  return { slope: w.v('SCALE', slope, undefined, fade), light: w.mul(light, fade), dark: w.mul(dark, fade), edge };
}

const relink = (nt, from, to) => { for (const l of Array.from(nt.links)) if (l.from_socket.node.name === from.node.name && l.from_socket.identifier === from.identifier) { const s = l.to_socket; nt.links.remove(l); nt.links.new(to, s); } };
// ---- the sky, painted, seen along direction R (sockets rx ry rz)
function paintSky(K, w, [rx, ry, rz], dusk) {
  const { m, ss, mul, sub, mix } = w, up = m('MAXIMUM', rz, 0.002);
  let c = mix(dusk, ramp(K, w, up, LOOK.sun), ramp(K, w, up, LOOK.night));
  const tex = w.n('ShaderNodeTexImage', { interpolation: 'Cubic', extension: 'MIRROR' }); tex.image = cloudImage(K);
  const az = mul(m('ARCTAN2', rx, ry), 1 / D2R), el = mul(m('ARCSINE', up), 1 / D2R);
  w.put(tex.inputs.get('Vector'), w.xyz(w.add(m('DIVIDE', az, 120), 0.5), m('MINIMUM', m('DIVIDE', el, 50), 0.995), 0));
  const s = w.n('ShaderNodeSeparateColor'); w.put(s.inputs[0], tex.outputs.get('Color')); const far = [s.outputs[2], tex.outputs.get('Alpha')], near = [s.outputs[0], s.outputs[1]];
  const lay = (cur, [sil, lit], day, night, e) => { const [L, S, R] = [0, 1, 2].map(k => mix(dusk, K.hex(day[k]), K.hex(night[k]))); let q = mix(ss(lit, 0.5 - e * 2, 0.5 + e * 2, 1, 0), S, L); q = mix(mul(ss(sil, 0.455 - e, 0.455 + e), 0.8), q, R); return mix(ss(sil, 0.5 - e, 0.5 + e, 1, 0), cur, q); };
  c = lay(c, far, ['#FFE7B0', '#FFA98C', '#FFF6D8'], ['#D6E6FF', '#8FB2FA', '#F2F7FF'], 0.012);
  c = lay(c, near, ['#FFD0B4', '#E886BC', '#FFF0C4'], ['#C4D8FF', '#6E93EE', '#EAF2FF'], 0.012);
  return c;
}

function surface(K, ob, opt) {
  const real = K.D.materials.get('sky_dome'), m0 = real ? real.copy() : K.D.materials.new('waterb_surface'); m0.name = 'waterb_surface'; m0.use_nodes = true; const nt = m0.node_tree; if (!real) nt.nodes.clear(); const w = W(K, nt), { m, v, ss, mul, add, sub, mix } = w;
  const geo = w.n('ShaderNodeNewGeometry'), P = geo.outputs.get('Position'), I = geo.outputs.get('Incoming'), [x, y] = w.sep(P), [, , iz] = w.sep(I), t = attr(w, 'wb_t', 'Fac'), mp = attr(w, 'wb_m', 'Vector'), dusk = K.globalNode(nt, 'dusk');
  const dist = w.n('ShaderNodeCameraData').outputs.get('View Distance'), calm = m('MINIMUM', 1, m('DIVIDE', 11, dist)); // far water lies still, so nothing shimmers
  const rf = ringField(K, w, P, t, mp, opt), wv = wave(w, x, y, t);
  const slope = v('ADD', w.xyz(mul(wv, calm, 0.012), mul(wv, calm, 0.03), 0), v('SCALE', rf.slope, undefined, calm));
  const N = v('NORMALIZE', v('SUBTRACT', [0, 0, 1], slope)), R = v('REFLECT', v('SCALE', I, undefined, -1), N), r = w.sep(v('NORMALIZE', R));
  let c; if (!real) c = paintSky(K, w, r, dusk);
  else { // the very same sky, looked up along the mirrored line of sight
    const all = Array.from(nt.nodes), up = w.xyz(r[0], r[1], m('MAXIMUM', r[2], 0.004)); for (const q of all) if (q.type === 'TEX_COORD') relink(nt, q.outputs.get('Object'), up);
    const em = all.find(q => q.type === 'EMISSION'); c = em.inputs.get('Color').links[0].from_socket; nt.nodes.remove(em); nt.nodes.remove(all.find(q => q.type === 'OUTPUT_MATERIAL'));
  }
  // far hills, then the rice bank round the channel, both drawn where the mirrored line of sight would meet them
  const slopeUp = m('DIVIDE', r[2], m('MAXIMUM', m('SQRT', add(mul(r[0], r[0]), mul(r[1], r[1]))), 0.01)), az = m('ARCTAN2', r[0], r[1]);
  const ridge = add(0.05, mul(w.sin(add(mul(az, 7), 0.6)), 0.018), mul(w.sin(mul(az, 17)), 0.008));
  c = mix(mul(ss(sub(ridge, slopeUp), -0.002, 0.002), opt.set === 'paddy' ? 1 : 0), c, mix(dusk, K.hex('#C583C6'), K.hex('#7FA4F0')));
  if (opt.set === 'paddy') {
    const tx = m('DIVIDE', sub(9, m('ABSOLUTE', x)), m('MAXIMUM', m('ABSOLUTE', r[0]), 0.001)), ty = m('DIVIDE', sub(24, y), m('MAXIMUM', r[1], 0.001)), tt = m('MINIMUM', m('MAXIMUM', tx, 0), m('MAXIMUM', ty, 0));
    const hx = add(x, mul(r[0], tt)), hy = add(y, mul(r[1], tt)), hz = mul(r[2], tt), along = add(hx, hy);
    const blades = add(0.62, mul(m('ABSOLUTE', w.sin(mul(along, 4.2))), 0.16), mul(m('ABSOLUTE', w.sin(mul(along, 7.9))), 0.09)), inside = mul(m('LESS_THAN', m('ABSOLUTE', x), 9), m('LESS_THAN', y, 24));
    const green = mix(ss(hz, 0.28, 0.4), mix(dusk, K.hex('#3FA082'), K.hex('#2F6FC0')), mix(dusk, K.hex('#8FD067'), K.hex('#6FB4E8')));
    c = mix(mul(ss(sub(blades, hz), -0.02, 0.02), inside), c, green);
  }
  if (opt.painted) { // no mirrored copy yet: a painted moon, so the pond is never empty under it
    const to = v('SUBTRACT', mp, P), dir = w.xyz(...r), b = v('DOT_PRODUCT', to, dir), c2 = v('DOT_PRODUCT', to, to), dd = m('SQRT', m('MAXIMUM', sub(c2, mul(b, b)), 0)), front = m('GREATER_THAN', b, 0), hz = mul(b, r[2]);
    const body = mix(ss(hz, 0.6, 1.5), K.hex('#F2A9A0'), K.hex('#FFE9BC')); c = mix(mul(ss(dd, 2.97, 3.02, 1, 0), front), c, K.hex('#7A4A78')); c = mix(mul(ss(dd, 2.9, 2.95, 1, 0), front), c, mix(dusk, body, K.hex('#DCE6FF')));
  }
  // looking down you see a little of the water itself
  c = mix(ss(iz, 0.25, 0.95, 0, 0.5), c, mix(dusk, K.hex('#54B6D6'), K.hex('#3F78E0')));
  const e = w.n('ShaderNodeEmission'); w.put(e.inputs.get('Color'), c); const out = w.n('ShaderNodeOutputMaterial'); nt.links.new(e.outputs[0], out.inputs.get('Surface')); ob.data.materials.append(m0); return m0;
}

function strokes(K, ob, opt) {
  const m0 = K.D.materials.new('waterb_strokes'); m0.use_nodes = true; m0.surface_render_method = 'BLENDED'; const nt = m0.node_tree; nt.nodes.clear(); const w = W(K, nt), { m, v, ss, mul, add, sub, mix, max } = w;
  const geo = w.n('ShaderNodeNewGeometry'), P = geo.outputs.get('Position'), [x, y] = w.sep(P), t = attr(w, 'wb_t', 'Fac'), mp = attr(w, 'wb_m', 'Vector'), dusk = K.globalNode(nt, 'dusk'), dist = w.n('ShaderNodeCameraData').outputs.get('View Distance');
  const rf = ringField(K, w, P, t, mp, opt); let light = rf.light, dark = mul(rf.dark, 0.5);
  // lens-shaped dashes on a brick grid; each one opens, slides and closes in its own time
  const dashes = (cw, ch, seed, dens, speed) => { const row = m('FLOOR', m('DIVIDE', y, ch)), sx = add(m('DIVIDE', x, cw), mul(row, 0.37), mul(t, speed)), col = m('FLOOR', sx), wn = w.n('ShaderNodeTexWhiteNoise', { noise_dimensions: '3D' }); w.put(wn.inputs.get('Vector'), w.xyz(col, row, seed));
    const q = w.n('ShaderNodeSeparateColor'); w.put(q.inputs[0], wn.outputs.get('Color')); const [a, b, c] = [0, 1, 2].map(i => q.outputs[i]); const life = m('MAXIMUM', w.sin(add(mul(a, 6.283), mul(t, add(1.1, mul(b, 0.9))))), 0);
    const u = m('DIVIDE', sub(m('FRACT', sx), add(0.42, mul(b, 0.16))), mul(add(0.16, mul(c, 0.2)), m('MAXIMUM', life, 0.02))), yy = m('DIVIDE', sub(m('FRACT', m('DIVIDE', y, ch)), add(0.35, mul(a, 0.3))), mul(life, 0.1));
    return mul(ss(add(m('ABSOLUTE', yy), mul(u, u)), 0.85, 1, 1, 0), m('LESS_THAN', b, dens), m('GREATER_THAN', life, 0.05)); };
  light = max(light, mul(dashes(1.9, 0.62, 3, 0.42, 0.05), ss(dist, 16, 30, 1, 0))); light = max(light, mul(dashes(5.2, 2.3, 8, 0.5, -0.03), ss(dist, 14, 22), ss(dist, 60, 90, 1, 0)));
  if (opt.set === 'paddy') {
    // waterline round the moon: a bright lip with a soft shadow outside it, breathing with the snore
    const [mx, my, mz] = w.sep(mp), dx = sub(x, mx), dy = sub(y, my), d = m('SQRT', add(mul(dx, dx), mul(dy, dy))), an = m('ARCTAN2', dy, dx), wob = add(mul(w.sin(add(mul(an, 9), mul(t, 1.7))), 0.035), mul(w.sin(sub(mul(an, 5), mul(t, 2.3))), 0.03)), out = sub(d, add(rf.edge, wob)), wet = m('LESS_THAN', m('ABSOLUTE', mz), 2.95);
    light = max(light, mul(ss(out, 0.13, 0.16, 1, 0), wet)); dark = max(dark, mul(ss(out, 0.16, 0.75, 0.55, 0), wet));
    // shore line on the road side
    const sh = sub(y, add(2.72, mul(w.sin(add(mul(x, 2.1), t)), 0.035), mul(w.sin(sub(mul(x, 4.7), mul(t, 1.4))), 0.02))); light = max(light, mul(ss(m('ABSOLUTE', sh), 0.025, 0.04, 1, 0), 0.9)); dark = max(dark, ss(sh, 0, 0.35, 0, 0));
  }
  const col = mix(ss(sub(light, dark), -0.02, 0.02), mix(dusk, K.hex('#8A4FA8'), K.hex('#2F4DB8')), mix(dusk, K.hex('#FFF6DC'), K.hex('#F3F8FF')));
  const e = w.n('ShaderNodeEmission'); w.put(e.inputs.get('Color'), col); const tr = w.n('ShaderNodeBsdfTransparent'), mx = w.n('ShaderNodeMixShader'); w.put(mx.inputs[0], m('MINIMUM', max(mul(light, 0.92), dark), 1)); nt.links.new(tr.outputs[0], mx.inputs[1]); nt.links.new(e.outputs[0], mx.inputs[2]);
  const out = w.n('ShaderNodeOutputMaterial'); nt.links.new(mx.outputs[0], out.inputs.get('Surface')); ob.data.materials.append(m0); return m0;
}

// ---- mirrored copies -------------------------------------------------------------------------------------------------
// A cel material whose light is worked out from the real object's normal, so the copy is lit like the thing it mirrors.
function mirrorMat(K, src) {
  const key = 'wbm_' + src.name, had = K.D.materials.get(key); if (had) return had; const mt = src.copy(); mt.name = key; if (!mt.node_tree) return mt; const nt = mt.node_tree, w = W(K, nt), { m, v, mul, add, mix } = w;
  const N = attr(w, 'wb_n', 'Vector'), swap = (a, b) => relink(nt, a, b);
  for (const nd of Array.from(nt.nodes)) {
    if (nd.type === 'SHADERTORGB') { const key1 = m('MAXIMUM', v('DOT_PRODUCT', N, [-0.36, -0.8, 0.48]), 0), back = m('MAXIMUM', v('DOT_PRODUCT', N, [0.45, 0.62, 0.64]), 0), e = add(0.17, mul(key1, 0.5), mul(back, 0.5)); swap(nd.outputs.get('Color'), w.xyz(e, mul(e, 0.93), mul(e, 0.95))); }
    if (nd.type === 'LAYER_WEIGHT' && !nd.inputs.get('Normal').is_linked) w.put(nd.inputs.get('Normal'), v('MULTIPLY', N, [1, 1, -1]));
    if (nd.type === 'TEX_COORD') { swap(nd.outputs.get('Generated'), attr(w, 'wb_g', 'Vector')); swap(nd.outputs.get('Object'), attr(w, 'wb_p', 'Vector')); swap(nd.outputs.get('Normal'), N); }
    if (nd.type === 'NEW_GEOMETRY') { swap(nd.outputs.get('Position'), attr(w, 'wb_w', 'Vector')); swap(nd.outputs.get('Normal'), N); }
  }
  // seen in water: a touch cooler and softer
  const em = Array.from(nt.nodes).find(q => q.type === 'EMISSION'); if (em) { const s = em.inputs.get('Color'), l = s.is_linked ? s.links[0] : null; let c = l ? l.from_socket : Array.from(s.default_value); if (l) nt.links.remove(l); const dusk = K.globalNode(nt, 'dusk'); c = mix(1, c, [0.93, 0.86, 1, 1], 'MULTIPLY'); w.put(s, mix(0.16, c, mix(dusk, K.hex('#F08FB4'), K.hex('#5F8CF0')))); }
  return mt;
}
const NOT = /halo|beam|glow_|bubble|aura|sky|cloud|dome|rice|road|dike|ground|mud|floor|hill|mount|water|star|firefl|silver/i;
const tree = ob => [ob, ...Array.from(ob.children).flatMap(tree)];
export function mirror(K, what) {
  const D = K.D; let obs; const drawn = o => ['MESH', 'CURVE'].includes(o.type) && !NOT.test(o.name) && !o.hide_render;
  if (what) obs = [].concat(what).map(r => r && (r.root || r)).filter(Boolean).flatMap(tree).filter(drawn);
  else { K.bpy.context.view_layer.update(); obs = Array.from(K.scene().objects).filter(drawn).filter(o => { let lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (const c of o.bound_box) { const q = o.matrix_world.matmul(K.Vector(Array.from(c))).toArray(); q.forEach((e, i) => { lo[i] = Math.min(lo[i], e); hi[i] = Math.max(hi[i], e); }); } return hi[2] > 0.15 && hi[1] > 3 && lo[1] < 30 && lo[0] < 12 && hi[0] > -12 && Math.max(...hi.map((h, i) => h - lo[i])) < 16; }); }
  const moon = obs.map(o => { let p = o; while (p.parent) p = p.parent; return p; }).find(p => /^moon/i.test(p.name)) || findMoon(K);
  for (const n of ['waterb_top', 'waterb_lines']) { const o = D.objects.get(n); if (moon && o) { o.modifiers.clear(); infoNodes(K, o, moon); } }
  if (moon && PAINT.get('now')) PAINT.get('now')(false);
  const old = D.objects.get('waterb_mirror'); if (old) D.objects.remove(old); if (!obs.length) return null;
  const g = D.node_groups.new('waterb_mirror', 'GeometryNodeTree'); g.is_modifier = true; g.interface.new_socket({ name: 'Geometry', in_out: 'OUTPUT', socket_type: 'NodeSocketGeometry' });
  const w = W(K, g), { m, v, mul, add, sub } = w, join = w.n('GeometryNodeJoinGeometry'), pos = () => w.n('GeometryNodeInputPosition').outputs[0];
  const store = (geo, name, domain, val) => { const s = w.n('GeometryNodeStoreNamedAttribute', { data_type: 'FLOAT_VECTOR', domain }); w.put(s.inputs.get('Geometry'), geo); s.inputs.get('Name').default_value = name; w.put(s.inputs.get('Value'), val); return s.outputs.get('Geometry'); };
  const mats = new Map();
  for (const o of obs) { const oi = w.n('GeometryNodeObjectInfo', { transform_space: 'RELATIVE' }); oi.inputs.get('Object').default_value = o; const im = w.n('FunctionNodeInvertMatrix'), tp = w.n('FunctionNodeTransformPoint'); w.put(im.inputs[0], oi.outputs.get('Transform')); w.put(tp.inputs.get('Vector'), pos()); w.put(tp.inputs.get('Transform'), im.outputs[0]);
    let geo = oi.outputs.get('Geometry'); if (o.type === 'MESH' && o.data.vertices.length < 6000) { const sd = w.n('GeometryNodeSubdivideMesh'); w.put(sd.inputs.get('Mesh'), geo); sd.inputs.get('Level').default_value = Math.max(...o.dimensions.toArray()) > 1 ? 2 : 1; geo = sd.outputs[0]; }
    geo = store(geo, 'wb_n', 'CORNER', w.n('GeometryNodeInputNormal').outputs[0]); geo = store(geo, 'wb_p', 'POINT', tp.outputs[0]);
    if (o.type === 'MESH') { const lo = o.data.texspace_location.toArray(), sz = o.data.texspace_size.toArray(); geo = store(geo, 'wb_g', 'POINT', v('DIVIDE', v('SUBTRACT', tp.outputs[0], lo.map((a, i) => a - sz[i])), sz.map(a => 2 * a || 1))); } g.links.new(geo, join.inputs[0]);
    for (const s of o.material_slots) if (s.material) mats.set(s.material.name, s.material); }
  let geo = store(join.outputs[0], 'wb_w', 'POINT', pos());
  for (const mt of mats.values()) { const r = w.n('GeometryNodeReplaceMaterial'); w.put(r.inputs.get('Geometry'), geo); r.inputs.get('Old').default_value = mt; r.inputs.get('New').default_value = mirrorMat(K, mt); geo = r.outputs[0]; }
  // slide every mirrored point along its line of sight until it lies on the water, wobbling more the higher it stands
  const cam = w.n('GeometryNodeInputActiveCamera'), ci = w.n('GeometryNodeObjectInfo', { transform_space: 'RELATIVE' }); g.links.new(cam.outputs[0], ci.inputs.get('Object')); const [cx, cy, cz] = w.sep(ci.outputs.get('Location')), [px, py, pz0] = w.sep(pos()), pz = m('MAXIMUM', pz0, 0), s = m('DIVIDE', cz, add(cz, pz)), wx = add(cx, mul(sub(px, cx), s)), wy = add(cy, mul(sub(py, cy), s));
  const t = w.n('GeometryNodeInputSceneTime').outputs.get('Seconds'), wv = wave(w, wx, wy, t), amp = mul(m('MINIMUM', mul(pz, 0.1), 0.16), 1), nx = add(wx, mul(wv, amp)), ny = add(wy, mul(wv, amp, 0.25));
  const depth = v('LENGTH', v('SUBTRACT', w.xyz(px, py, mul(pz, -1)), ci.outputs.get('Location'))), st = w.n('GeometryNodeAttributeStatistic', { data_type: 'FLOAT', domain: 'POINT' }); w.put(st.inputs.get('Geometry'), geo); w.put(st.inputs.get('Attribute'), depth);
  const dn = m('DIVIDE', sub(depth, st.outputs.get('Min')), m('MAXIMUM', st.outputs.get('Range'), 0.01)), sp = w.n('GeometryNodeSetPosition'); w.put(sp.inputs.get('Geometry'), geo); w.put(sp.inputs.get('Position'), w.xyz(nx, ny, sub(0.06, mul(dn, 0.05))));
  const fl = w.n('GeometryNodeFlipFaces'); w.put(fl.inputs[0], sp.outputs[0]); const out = w.n('NodeGroupOutput'); w.put(out.inputs.get('Geometry'), fl.outputs[0]);
  const ob = K.mesh('waterb_mirror', [[0, 0, -0.2]], [], null, D.objects.get('water_b')); ob.modifiers.new('mirror', 'NODES').node_group = g; ob.visible_shadow = false;
  // values the originals carry as object properties (blush and friends) follow along by driver
  for (const mt of mats.values()) for (const nd of Array.from(mt.node_tree ? mt.node_tree.nodes : [])) if (nd.type === 'ATTRIBUTE' && nd.attribute_type === 'OBJECT') { const k = nd.attribute_name, o = obs.find(q => Array.from(q.keys()).includes(k)); if (!o || Array.from(ob.keys()).includes(k) || typeof o[k] !== 'number') continue;
    ob[k] = 0.503; const dr = ob.driver_add(`["${k}"]`).driver; dr.type = 'SCRIPTED'; const q = dr.variables.new(); q.name = 'q'; q.type = 'SINGLE_PROP'; q.targets[0].id = o; q.targets[0].data_path = `["${k}"]`; dr.expression = 'q'; }
  return ob;
}
const PAINT = new Map();
function findMoon(K) { return Array.from(K.scene().objects).find(o => !o.parent && /^moon/i.test(o.name)) || null; }

export async function build(K, opts = {}) {
  const opt = { set: 'paddy', ...opts }, root = K.empty('water_b'), z = opt.z ?? (opt.set === 'hill' ? -25 : 0), [x0, y0, x1, y1] = opt.area || (opt.set === 'paddy' ? [-90, 2.6, 90, 90] : opt.set === 'hill' ? [-70, 20, 70, 160] : [-1, -1, 1, 1]);
  const moon = opt.moon ? (opt.moon.root || opt.moon) : findMoon(K);
  const quad = (name, dz) => { const o = K.mesh(name, [[x0, y0, z + dz], [x1, y0, z + dz], [x1, y1, z + dz], [x0, y1, z + dz]], [[0, 1, 2, 3]], null, root, false); infoNodes(K, o, moon); o.visible_shadow = false; return o; };
  const top = quad('waterb_top', 0), lines = quad('waterb_lines', 0.07);
  const events = ringEvents(K, opt.set), rekey = () => events.length ? keySlots(K, [top, lines], events) : 0; root['rings_left_out'] = rekey();
  const paint = painted => { for (const [o, f] of [[top, surface], [lines, strokes]]) { const m0 = o.data.materials[0]; o.data.materials.clear(); if (m0) K.D.materials.remove(m0); f(K, o, { ...opt, painted }); } }; paint(opt.set === 'paddy');
  PAINT.set('now', paint);
  const api = { root, top, lines, mirror: what => mirror(K, what), ring: (frame, at, strength = 0.1) => { events.push([at[0], at[1], (frame - 1) / 24, strength, false]); rekey(); } };
  if (!opt.demo) return api;
  // preview: `tools/bk asset water_b --opts '{"demo":1}' --views front --lens 35 --z 0.1 --frame 60`; the real field, seen like s03
  const D = K.D, fl = D.objects.get('floor'), st = D.objects.get('sun'), show = K.empty('demo'), say = (what, e) => K.problems.push(`water_b ${what}: ${String(e && e.message || e).slice(0, 160)} ${String(e && e.stack || '').slice(0, 400)}`);
  if (fl) fl.hide_render = true; if (st) D.objects.remove(st); K.setGlobals({ dusk: opt.dusk ?? 0.1, glow: (opt.dusk ?? 0) > 0.5 ? 0.8 : 0.35 });
  for (const n of [top, lines]) D.objects.remove(n); D.objects.remove(root); let mine = null; // the set brings its own copy of this water
  const K2 = { ...K, asset: async (n, o, tf) => { if (n !== 'water') return K.asset(n, o, tf); try { mine = await build(K, { ...o, demo: undefined, painted: opt.painted }); return mine; } catch (e) { say('build', e); return { root: K.empty('water_lost'), standin: true }; } } };
  try { await (await import('./paddy_set.js')).build(K2, {}); } catch (e) { say('set', e); }
  const mo = await K.asset(opt.moon_b ? 'moon_b' : 'moon', { bubble: true }, { location: [0, 9, 1.7], rotation: [0, 75 * D2R, 0] });
  if (mo.face) mo.face(1, { lidL: 1, lidR: 1, mouth: 0.15, smile: 0.2, puff: 0.3, brow: 0, blush: 0.8 }); if (opt.gone) K.key(mo.root, 'location', [[540, [0, 9, 1.7]], [555, [0, 9, 7.5]]]);
  if (mine && !opt.painted) try { mine.mirror([mo]); } catch (e) { say('mirror', e); }
  K.mesh('demo_frame', [[-4.06, 9, 1.9], [4.06, 9, 1.9]], [], null, show); return { root: show };
}
