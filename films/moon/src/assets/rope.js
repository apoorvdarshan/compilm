// The tow rope: fat three-strand cartoon rope drawn along Blood's Verlet points, a bow on the moon and a hitch knot on the scooter.
// const rope = await K.asset('rope', { data: 'rope_tow', from: scooter.sockets.hitch, to: moon.sockets.tie });
//   data   rope_s08 | rope_tow | rope_climb | rope_rise (default rope_s08); without the file a sagging line between from and to
//   from, to  empties the ends are glued to, LIVE (geometry nodes): move or re-key them whenever you like, the bend stays Blood's
//   demo true: both knots close up, 'tow': with moon and scooter      moon   optional moon root: the rope is kept outside its 3 m ball      radius 0.062      bow, hitch: false leaves that knot out
//   bowSize 1.5 (1 when knotRadius is given)
//   belt   true also ties the moon up like a parcel (rope round it, behind the face)      twist  metres per strand turn
// returns { root, rope, bow, hitch, belt, data, wiggle(frame, x) }  wiggle keys an extra kick of the bow, x about -1..1
const TAU = Math.PI * 2, lerp = (a, b, t) => a + (b - a) * t, clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const add = (a, b) => a.map((v, i) => v + b[i]), sub = (a, b) => a.map((v, i) => v - b[i]), mul = (a, k) => a.map(v => v * k), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], len = a => Math.hypot(...a), unit = a => mul(a, 1 / (len(a) || 1));
const INK = 'ink#3A2450', SEG = 30, SPLAY = 0.5; // SPLAY: loops swept towards the face, so the bow reads from the side too
// three round strands side by side: radius (1 = outside) and how deep in the groove (0..1) at angle a
const lobe = a => { const p = ((a % (TAU / 3)) + TAU / 3) % (TAU / 3) - TAU / 6, c = 0.43, r = c * Math.cos(p) + Math.sqrt(Math.max(0, 0.57 * 0.57 - (c * Math.sin(p)) ** 2)); return [r, clamp((0.86 - r) / 0.16)]; };

function strandMat(K) {
  return K.toon('rope', { name: 'rope_strands', soft: 0.05, at: 0.26, rim: 0.25, rimColor: '#FFC58A', nightTint: 0.35, color: nt => {
    const a = nt.nodes.new('ShaderNodeAttribute'); a.attribute_type = 'GEOMETRY'; a.attribute_name = 'groove'; const g = a.outputs.get('Fac');
    return [K.mixRGB(nt, 'MIX', g, K.hex('#FFD796'), K.hex('#A85C48')), K.mixRGB(nt, 'MIX', g, K.hex('#D08A5C'), K.hex('#7A3F55'))]; } });
}
// A stiff piece of the same rope as a mesh: pts -> twisted sweep. taper(t) scales the thickness.
function piece(K, name, pts, r, parent, o = {}) {
  const n = pts.length, cyc = !!o.cyclic, V = [], F = [], G = [], tan = pts.map((p, i) => unit(sub(pts[cyc ? (i + 1) % n : Math.min(n - 1, i + 1)], pts[cyc ? (i + n - 1) % n : Math.max(0, i - 1)])));
  let u = unit(cross(tan[0], Math.abs(tan[0][2]) < 0.9 ? [0, 0, 1] : [1, 0, 0])), s = 0; const pitch = o.twist || r * 8, L = pts.reduce((a, p, i) => a + (i ? len(sub(p, pts[i - 1])) : 0), 0) + (cyc ? len(sub(pts[0], pts[n - 1])) : 0);
  const turns = cyc ? Math.round(L / pitch * 3) / 3 : L / pitch;
  pts.forEach((p, i) => { if (i) s += len(sub(p, pts[i - 1])); u = unit(sub(u, mul(tan[i], dot(u, tan[i])))); const w = cross(tan[i], u), k = r * (o.taper ? o.taper(i / (n - 1)) : 1), a0 = TAU * turns * s / L;
    for (let j = 0; j < SEG; j++) { const a = TAU * j / SEG, [q, g] = lobe(a - a0); V.push(add(p, add(mul(u, Math.cos(a) * q * k), mul(w, Math.sin(a) * q * k)))); G.push(g); } });
  for (let i = 0; i < (cyc ? n : n - 1); i++) for (let j = 0; j < SEG; j++) { const a = i * SEG, b = ((i + 1) % n) * SEG, k = (j + 1) % SEG; F.push([a + j, a + k, b + k, b + j]); }
  if (!cyc) { F.push(Array.from({ length: SEG }, (_, j) => SEG - 1 - j)); F.push(Array.from({ length: SEG }, (_, j) => (n - 1) * SEG + j)); }
  const ob = K.mesh(name, V, F, strandMat(K), parent), at = ob.data.attributes.new({ name: 'groove', type: 'FLOAT', domain: 'POINT' }); at.data.foreach_set('value', G);
  return K.ink(ob, o.ink ?? 0.013);
}
const path = (n, f) => Array.from({ length: n }, (_, i) => f(i / (n - 1)));
// frayed end: a little brush of fibres
function fray(K, name, at, dir, r, parent) { const e = K.empty(name, parent); e.location = at; e.rotation_euler = K.Vector(dir).to_track_quat('Z', 'Y').to_euler();
  const wrap = K.cyl(name + '_whip', r * 1.12, r * 1.12, r * 1.5, K.toon(['#FF6B5A', '#B83A62'], { name: 'rope_whip' }), e, 20); wrap.location = [0, 0, -r * 0.7]; K.ink(wrap, 0.011);
  for (let i = 0; i < 7; i++) { const a = i * TAU / 6, c = K.cyl(`${name}_f${i}`, r * 0.42, r * 0.12, r * (3 + 0.7 * Math.sin(i * 2.4)), K.toon('rope'), e, 8); c.location = i === 6 ? [0, 0, r * 0.5] : [Math.cos(a) * r * 0.5, Math.sin(a) * r * 0.5, r * 0.5]; c.rotation_euler = i === 6 ? [0, 0, 0] : [-Math.sin(a) * 0.42, Math.cos(a) * 0.42, 0]; K.ink(c, 0.009); } return e; }

// Bow, local axes: +Z out of the moon (the rope leaves this way), loops along X.
function makeBow(K, r, parent) {
  const root = K.empty('rope_bow', parent), R = r * 1.25, parts = {};
  for (const [tag, s] of [['L', 1], ['R', -1]]) {
    const lp = parts['loop' + tag] = K.empty('rope_loop' + tag, root); lp.location = [0, 0, R * 1.5]; lp.rotation_euler = [0, 0, -s * SPLAY];
    piece(K, 'rope_loop_m' + tag, path(44, t => { const a = t * TAU, w = Math.sin(a / 2) ** 1.5; return [s * 0.66 * w * (0.5 - 0.5 * Math.cos(a)) ** 0.35, s * 0.05 * Math.sin(a), 0.2 * Math.sin(a) * w + 0.17 * w]; }), R, lp, { taper: t => 0.8 + 0.2 * Math.sin(Math.PI * t) });
    const tl = parts['tail' + tag] = K.empty('rope_tail' + tag, root); tl.location = [0, 0, R * 1.5]; const q = t => [s * (0.05 + 0.3 * t + 0.1 * Math.sin(t * 3)), -0.06 - 0.05 * t, 0.12 * t + 0.42 * t * t];
    piece(K, 'rope_tail_m' + tag, path(24, q), R * 0.92, tl); fray(K, 'rope_fray' + tag, q(1), sub(q(1), q(0.93)), R * 0.92, tl);
  }
  // the knot itself: one fat wrap over the crossing, and the rope's own collar
  const k = parts.knot = K.empty('rope_knot', root); k.location = [0, 0, R * 1.5];
  for (let i = -1; i < 2; i++) { const c = piece(K, 'rope_wrap' + (i + 1), path(33, t => t).slice(0, 32).map(t => [i * R * 1.25 + R * 0.25 * Math.sin(t * TAU), R * 1.75 * Math.cos(t * TAU), R * 1.75 * Math.sin(t * TAU)]), R * 0.95, k, { cyclic: true }); c.rotation_euler = [0, 0, i * 0.12]; }
  return { root, parts };
}
function makeHitch(K, r, parent) { const root = K.empty('rope_hitch', parent), R = r * 1.05; // rope leaves towards -X
  for (let i = 0; i < 3; i++) piece(K, 'rope_coil' + i, path(33, t => t).slice(0, 32).map(t => [-R * (0.2 + 1.7 * i) + R * 0.2 * Math.sin(t * TAU), R * 1.6 * Math.cos(t * TAU), R * 1.6 * Math.sin(t * TAU)]), R, root, { cyclic: true });
  const tail = K.empty('rope_htail', root), q = t => [-R * 1.6 - 0.07 * t, R * 1.4 + 0.13 * t, -0.03 * t - 0.2 * t * t]; piece(K, 'rope_htail_m', path(16, q), R * 0.9, tail); fray(K, 'rope_hfray', q(1), sub(q(1), q(0.92)), R * 0.9, tail); return { root, tail }; }

export async function build(K, opts = {}) {
  const D = K.D, root = K.empty('rope_root'), r = opts.radius ?? 0.062, name = opts.data || 'rope_s08'; let d = K.blood(name);
  // no data: a plain sag of 40 points, one frame, still glued to its ends
  if (!d) d = { first: 1, frames: 1, stride: 120, step: 1, tension: [0], missing: true, f32: Float32Array.from(path(40, t => [2 - 2 * t, 6 * t, 0.9 - 3 * t * (1 - t)]).flat()) };
  // preview only: the real moon and scooter driven by the same Blood frames, rope glued between them
  if (opts.demo === 'tow') { const src = K.blood(name.replace('rope_', '')), hang = name === 'rope_rise', sc = await K.asset('scooter'), mo = await K.asset('moon', { halo: false }), R = f => src.f32.subarray((f - src.first) * 14, (f - src.first) * 14 + 14); sc.root.parent = root; mo.root.parent = root;
    const fs = Array.from({ length: src.frames }, (_, k) => src.first + k), put = (o, p, i) => K.key(o.root, p, fs.map(f => [f, Array.from(R(f).subarray(i, i + 3))]), 'LINEAR'); if (hang) { put(mo, 'location', 0); put(mo, 'rotation_euler', 3); put(sc, 'location', 7); put(sc, 'rotation_euler', 10); }
    else { put(sc, 'location', 0); K.key(sc.root, 'rotation_euler', fs.map(f => [f, [0, 0, R(f)[3]]]), 'LINEAR'); put(mo, 'location', 4); put(mo, 'rotation_euler', 7); } opts = { ...opts, demo: false, from: sc.sockets?.hitch, to: mo.sockets?.tie }; }
  // preview only: both knots close together on a short sagging piece
  if (opts.demo) d = { first: 1, frames: 1, stride: 120, step: 1, tension: [0], length: 2, f32: Float32Array.from(path(40, t => [0.95 - 1.75 * t, 0, 0.55 - 1.5 * t * (1 - t) + 0.5 * t * t]).flat()) };
  const F = Math.floor(d.f32.length / 120), step = d.step || 1, P = (f, i) => { const k = clamp(Math.round((f - d.first) / step), 0, F - 1) * 120 + i * 3; return [d.f32[k], d.f32[k + 1], d.f32[k + 2]]; };

  // every frame of every point sits in one loose mesh; the node tree looks the current frame up
  const me = D.meshes.new('rope_points'); me.vertices.add(F * 40); me.vertices.foreach_set('co', d.f32.subarray(0, F * 120)); me.update();
  const rope = K.link(D.objects.new('rope_line', me), root); const mat = strandMat(K);
  { const seed = K.ink(K.sphere('rope_inkseed', 0.001, mat, root, 6, 4), 0.0001); seed.hide_render = true; seed.hide_viewport = true; }
  const g = D.node_groups.new('rope_nodes', 'GeometryNodeTree'); g.is_modifier = true;
  g.interface.new_socket({ name: 'Geometry', in_out: 'INPUT', socket_type: 'NodeSocketGeometry' }); g.interface.new_socket({ name: 'Geometry', in_out: 'OUTPUT', socket_type: 'NodeSocketGeometry' });
  const n = (t, p = {}) => { const x = g.nodes.new(t); for (const k in p) x[k] = p[k]; return x; }, put = (s, v) => { if (v && v.node) g.links.new(v, s); else s.default_value = v; };
  const m = (op, a, b, c) => { const x = n('ShaderNodeMath', { operation: op }); put(x.inputs[0], a); if (b !== undefined) put(x.inputs[1], b); if (c !== undefined) put(x.inputs[2], c); return x.outputs[0]; };
  const v = (op, a, b, out = 'Vector') => { const x = n('ShaderNodeVectorMath', { operation: op }); put(x.inputs[0], a); if (b !== undefined) { if (op === 'SCALE') put(x.inputs.get('Scale'), b); else put(x.inputs[1], b); } return x.outputs.get(out); };
  const inp = n('NodeGroupInput').outputs.get('Geometry'), i = n('GeometryNodeInputIndex').outputs[0], t = m('DIVIDE', i, 39), pos = n('GeometryNodeInputPosition').outputs[0];
  const fr = m('MINIMUM', m('MAXIMUM', m('DIVIDE', m('SUBTRACT', n('GeometryNodeInputSceneTime').outputs.get('Frame'), d.first), step), 0), F - 1), f0 = m('FLOOR', fr), ft = m('SUBTRACT', fr, f0), f1 = m('MINIMUM', m('ADD', f0, 1), F - 1);
  const look = (f, k) => { const s = n('GeometryNodeSampleIndex', { data_type: 'FLOAT_VECTOR', domain: 'POINT' }); put(s.inputs.get('Geometry'), inp); put(s.inputs.get('Value'), pos); put(s.inputs.get('Index'), m('ADD', m('MULTIPLY', f, 40), k)); return s.outputs[0]; };
  const at = k => { const a = look(f0, k), b = look(f1, k); return v('ADD', a, v('SCALE', v('SUBTRACT', b, a), ft)); };
  const where = ob => { const o = n('GeometryNodeObjectInfo', { transform_space: 'RELATIVE' }); o.inputs.get('Object').default_value = ob; return o.outputs.get('Location'); };
  const big = ob => { const o = n('GeometryNodeObjectInfo', { transform_space: 'RELATIVE' }); o.inputs.get('Object').default_value = ob; return v('DOT_PRODUCT', o.outputs.get('Scale'), [1 / 3, 1 / 3, 1 / 3], 'Value'); }; // a scaled moon keeps its own skin
  let p = at(i);
  if (opts.from) p = v('ADD', p, v('SCALE', v('SUBTRACT', where(opts.from), at(0)), m('SUBTRACT', 1, t)));
  if (opts.to) p = v('ADD', p, v('SCALE', v('SUBTRACT', where(opts.to), at(39)), t));
  if (opts.moon) { const c = where(opts.moon), o = v('SUBTRACT', p, c), l = v('LENGTH', o, undefined, 'Value'), k = m('MAXIMUM', 1, m('DIVIDE', m('MULTIPLY', m('MULTIPLY', big(opts.moon), 3.0 + r), m('LESS_THAN', t, 0.96)), l)); p = v('ADD', c, v('SCALE', o, k)); }
  const line = n('GeometryNodeMeshLine'); put(line.inputs.get('Count'), 40);
  const toC = n('GeometryNodeMeshToCurve'); put(toC.inputs.get('Mesh'), line.outputs[0]);
  const sp = n('GeometryNodeSetPosition'); put(sp.inputs.get('Geometry'), toC.outputs[0]); put(sp.inputs.get('Position'), p);
  const ty = n('GeometryNodeCurveSplineType', { spline_type: 'CATMULL_ROM' }); put(ty.inputs.get('Curve'), sp.outputs[0]);
  const rs = n('GeometryNodeResampleCurve'); put(rs.inputs.get('Curve'), ty.outputs[0]); put(rs.inputs.get('Count'), 360);
  // strands must not roll when the rope swings: normals come from one fixed axis, the one the rope runs along least
  const mean = [0, 0, 0]; for (let f = 0; f < F; f += 4) sub(P(d.first + f * step, 39), P(d.first + f * step, 0)).forEach((x, k) => { mean[k] += Math.abs(x); }); const ax = mean.indexOf(Math.min(...mean));
  const nm = n('GeometryNodeSetCurveNormal'); put(nm.inputs.get('Curve'), rs.outputs[0]); try { nm.inputs.get('Mode').default_value = 'Free'; } catch (e) { nm.mode = 'FREE'; } put(nm.inputs.get('Normal'), [0, 1, 2].map(k => k === ax ? 1 : 0));
  const tl = n('GeometryNodeSetCurveTilt'); put(tl.inputs.get('Curve'), nm.outputs[0]); put(tl.inputs.get('Tilt'), m('MULTIPLY', n('GeometryNodeSplineParameter').outputs.get('Factor'), TAU * (d.length || 8) / (opts.twist || r * 8)));
  // section: three strands; the depth of the groove rides along as an attribute
  const prof = D.curves.new('rope_section', 'CURVE'); prof.dimensions = '3D'; const ps = prof.splines.new('POLY'); ps.points.add(SEG - 1); ps.points.foreach_set('co', path(SEG + 1, x => x).slice(0, SEG).flatMap(x => { const a = x * TAU, q = lobe(a)[0] * r; return [Math.cos(a) * q, Math.sin(a) * q, 0, 1]; })); ps.use_cyclic_u = true;
  const pob = K.link(D.objects.new('rope_section', prof), root); pob.hide_render = true; pob.hide_viewport = true; const po = n('GeometryNodeObjectInfo', { transform_space: 'ORIGINAL' }); po.inputs.get('Object').default_value = pob;
  const st = n('GeometryNodeStoreNamedAttribute', { data_type: 'FLOAT', domain: 'POINT' }); put(st.inputs.get('Geometry'), po.outputs.get('Geometry')); st.inputs.get('Name').default_value = 'groove'; const gr = m('DIVIDE', m('SUBTRACT', 0.86, m('DIVIDE', v('LENGTH', pos, undefined, 'Value'), r)), 0.16); put(st.inputs.get('Value'), m('MINIMUM', m('MAXIMUM', gr, 0), 1));
  const sweep = (section, material, flip) => { const c = n('GeometryNodeCurveToMesh'); put(c.inputs.get('Curve'), tl.outputs[0]); put(c.inputs.get('Profile Curve'), section); if (c.inputs.get('Fill Caps')) c.inputs.get('Fill Caps').default_value = true; let o = c.outputs[0];
    if (flip) { const x = n('GeometryNodeFlipFaces'); put(x.inputs.get('Mesh'), o); o = x.outputs[0]; } const s = n('GeometryNodeSetMaterial'); put(s.inputs.get('Geometry'), o); s.inputs.get('Material').default_value = material; const h = n('GeometryNodeSetShadeSmooth'); put(h.inputs[0], s.outputs[0]); return h.outputs[0]; };
  const ring = n('GeometryNodeCurvePrimitiveCircle'); put(ring.inputs.get('Resolution'), 16); put(ring.inputs.get('Radius'), r * 0.97 + (opts.ink ?? 0.014));
  const join = n('GeometryNodeJoinGeometry'); g.links.new(sweep(st.outputs[0], mat, false), join.inputs[0]); g.links.new(sweep(ring.outputs[0], D.materials.get(INK), true), join.inputs[0]);
  put(n('NodeGroupOutput').inputs.get('Geometry'), join.outputs[0]); rope.modifiers.new('rope', 'NODES').node_group = g;

  // ---- knots. The bow stands on the moon's skin (the socket's place in moon space gives the way out)
  const last = d.first + (F - 1) * step, frames = Array.from({ length: F }, (_, k) => d.first + k * step), res = { root, rope, data: d };
  const stand = (e, out, side) => { const z = unit(out), x = unit(sub(side, mul(z, dot(side, z)))), y = cross(z, x); e.rotation_mode = 'QUATERNION'; e.rotation_quaternion = quat(x, y, z); };
  if (opts.bow !== false) {
    const bow = res.bow = makeBow(K, opts.knotRadius ?? r, opts.to || root), bs = opts.bowSize ?? (opts.knotRadius ? 1 : 1.5); bow.root.scale = [bs, bs, bs];
    if (opts.to) { const l = opts.to.location.toArray(); stand(bow.root, len(l) > 0.5 ? l : [0, -0.25, -1], [1, 0, 0]); }
    else { stand(bow.root, opts.demo ? [0.35, -0.25, -1] : sub(P(d.first, 34), P(d.first, 39)), [1, 0, 0]); K.key(bow.root, 'location', frames.map(f => [f, P(f, 39)]), 'LINEAR'); }
    // loops and tails lag behind the tie point: a light spring, driven by how the knot is thrown about
    let a = 0, w = 0, b = 0, wb = 0; const rows = { a: [], b: [] }, acc = f => { const q = sub(add(P(f + 1, 39), P(f - 1, 39)), mul(P(f, 39), 2)); return [q[0], q[2] + q[1] * 0.5]; };
    for (const f of frames) { const [ax1, az1] = acc(f), snap = d.snap && f >= d.snap ? Math.exp(-(f - d.snap) / 5) * Math.cos((f - d.snap) * 1.5) * 0.5 : 0; w += (-a * 0.42 - clamp(ax1 * 5, -0.35, 0.35)) - w * 0.24; a = clamp(a + w, -0.9, 0.9); wb += (-b * 0.5 + clamp(az1 * 5, -0.35, 0.35)) - wb * 0.22; b = clamp(b + wb, -0.7, 0.7);
      rows.a.push([f, a + 0.05 * Math.sin(f * 0.31)]); rows.b.push([f, clamp(b + snap + 0.05 * Math.sin(f * 0.23 + 1), -0.8, 0.8)]); }
    if (F > 1) for (const [tag, s] of [['L', 1], ['R', -1]]) { K.key(bow.parts['loop' + tag], 'rotation_euler', rows.a.map(([f, x], k) => [f, [0, x * 0.35 - s * rows.b[k][1] * 0.6, -s * SPLAY]]), 'LINEAR'); K.key(bow.parts['tail' + tag], 'rotation_euler', rows.a.map(([f, x], k) => [f, [rows.b[k][1] * 0.4, x * 0.8 - s * rows.b[k][1], 0]]), 'LINEAR'); }
    res.wiggle = (frame, x) => { for (const [tag, s] of [['L', 1], ['R', -1]]) { const e = bow.parts['loop' + tag]; e.delta_rotation_euler = [0, -s * 0.5 * x, 0]; e.keyframe_insert('delta_rotation_euler', { frame }); const q = bow.parts['tail' + tag]; q.delta_rotation_euler = [0, -s * 0.8 * x, 0]; q.keyframe_insert('delta_rotation_euler', { frame }); } };
    if (opts.belt) { const q = opts.to ? opts.to.location.toArray() : [0, -0.7, -2.9], o = unit(q), par = opts.to ? opts.to.parent : root, sz = 0.965; res.belt = piece(K, 'rope_belt', path(181, x => x).slice(0, 180).map(x => { const a = x * TAU; return [Math.sin(a) * (3 + r * 0.6), o[1] * Math.cos(a) * (3 + r * 0.6), o[2] * Math.cos(a) * (3 * sz + r * 0.6)]; }), r, par, { cyclic: true, twist: r * 8 }); }
  }
  if (opts.hitch !== false) { const h = res.hitch = makeHitch(K, opts.knotRadius ?? r, opts.from || root); if (!opts.from) K.key(h.root, 'location', frames.map(f => [f, P(f, 0)]), 'LINEAR'); if (F > 1) K.key(h.tail, 'rotation_euler', frames.map(f => [f, [0.18 * Math.sin(f * 0.9), 0.12 * Math.sin(f * 0.7), 0]]), 'LINEAR'); }
  return res;
}
// columns x, y, z of a rotation -> [w, x, y, z]
function quat(x, y, z) { const m = [[x[0], y[0], z[0]], [x[1], y[1], z[1]], [x[2], y[2], z[2]]], t = m[0][0] + m[1][1] + m[2][2];
  if (t > 0) { const s = Math.sqrt(t + 1) * 2; return [s / 4, (m[2][1] - m[1][2]) / s, (m[0][2] - m[2][0]) / s, (m[1][0] - m[0][1]) / s]; }
  if (m[0][0] > m[1][1] && m[0][0] > m[2][2]) { const s = Math.sqrt(1 + m[0][0] - m[1][1] - m[2][2]) * 2; return [(m[2][1] - m[1][2]) / s, s / 4, (m[0][1] + m[1][0]) / s, (m[0][2] + m[2][0]) / s]; }
  if (m[1][1] > m[2][2]) { const s = Math.sqrt(1 + m[1][1] - m[0][0] - m[2][2]) * 2; return [(m[0][2] - m[2][0]) / s, (m[0][1] + m[1][0]) / s, s / 4, (m[1][2] + m[2][1]) / s]; }
  const s = Math.sqrt(1 + m[2][2] - m[0][0] - m[1][1]) * 2; return [(m[1][0] - m[0][1]) / s, (m[0][2] + m[2][0]) / s, (m[1][2] + m[2][1]) / s, s / 4]; }
