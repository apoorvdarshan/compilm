// Paddy water: a sharp mirror bent by the simulated ripples, tinted, with drawn ring lines, a contact line and glints.
// The bounce is worked out in the shader: a copy of the real sky material looked up in the reflected direction, the far land and
// rice as painted bands, and the moon as a ray-traced ball with its sleeping face. Exact, noiseless, never limited by the frame edge.
// opts: set 'paddy' | 'hill' | 'village'; z; rects [[x0,y0,x1,y1],..] own outline; mirror 'trace' (default) | 'ssr' (EEVEE screen-space,
//       also catches houses and poles, but loses whatever is outside the frame); bank, stars, weed: false; calm 0..1; sun [x,y,z].
// returns {root, mat, contact(frame, x, y, r, strength), mirror([moon, ...])}: contact = the bright line round what sits in the water;
//       mirror() ties the reflected moon to the real one (position, turn, size). Call it last; without it a resting moon at (0,9,1.7) is shown.
const TAU = Math.PI * 2;
const rnd = (i, s = 0) => { let h = Math.imul(i + 1, 374761393) ^ Math.imul(s + 7, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const RIP = { x0: -9, x1: 9, y0: 2.6, y1: 24, n: 64, pad: 2 };

// Small expression builder for shader maths.
function nodes(K, nt) {
  const n = (t, set) => { const o = nt.nodes.new(t); if (set) for (const k of Object.keys(set)) o[k] = set[k]; return o; };
  const put = (s, v) => { if (v && v.node) nt.links.new(v, s); else s.default_value = v; };
  const m = (op, a, b, c, clamp) => { const o = n('ShaderNodeMath'); o.operation = op; if (clamp) o.use_clamp = true; put(o.inputs[0], a); if (b !== undefined) put(o.inputs[1], b); if (c !== undefined) put(o.inputs[2], c); return o.outputs.get('Value'); };
  const add = (...a) => a.reduce((p, q) => m('ADD', p, q)), mul = (...a) => a.reduce((p, q) => m('MULTIPLY', p, q));
  const sub = (a, b) => m('SUBTRACT', a, b), sin = a => m('SINE', a), cos = a => m('COSINE', a);
  const step = (a, b, v) => { const o = n('ShaderNodeMapRange'); o.interpolation_type = 'SMOOTHSTEP'; put(o.inputs.get('Value'), v); put(o.inputs.get('From Min'), Math.min(a, b)); put(o.inputs.get('From Max'), Math.max(a, b)); if (a > b) { o.inputs.get('To Min').default_value = 1; o.inputs.get('To Max').default_value = 0; } return o.outputs.get('Result'); };
  const xyz = (x, y, z) => { const o = n('ShaderNodeCombineXYZ'); put(o.inputs[0], x); put(o.inputs[1], y); put(o.inputs[2], z); return o.outputs[0]; };
  const sep = v => { const o = n('ShaderNodeSeparateXYZ'); put(o.inputs[0], v); return [o.outputs[0], o.outputs[1], o.outputs[2]]; };
  const vec = (op, a, b) => { const o = n('ShaderNodeVectorMath'); o.operation = op; put(o.inputs[0], a); if (b !== undefined) put(o.inputs[1], b); return op === 'DOT_PRODUCT' || op === 'LENGTH' ? o.outputs.get('Value') : o.outputs.get('Vector'); };
  const mix = (f, a, b, mode = 'MIX') => K.mixRGB(nt, mode, f, a, b);
  return { n, put, m, add, mul, sub, sin, cos, step, xyz, sep, vec, mix, g: name => K.globalNode(nt, name) };
}

// Scene floats the shader reads: made once, keyed so they survive frame changes.
function sceneFloat(K, name, rows, interp = 'LINEAR') { const s = K.scene(); s[name] = 0.5; s[name] = rows[0][1]; K.key(s, `["${name}"]`, rows, interp); }

// Every ripple frame in one float picture (slope x, slope y), so the shader only slides its UVs.
// data/ripples_atlas.exr is that picture, baked once (see BAKE at the end); the slow JavaScript below only runs when it is missing or older data.
function rippleAtlas(K) {
  if (!K.rebake) try { const meta = JSON.parse(fs.read('data/ripples_atlas.json')), head = JSON.parse(fs.read('data/ripples.json'));
    if (meta.key !== `${head.count}_${head.peak}_${head.frames}`) throw Error('ripples.bin changed, bake again'); const had = K.D.images.get('waterRipples'); if (had) return { im: had, ...meta };
    const im = K.D.images.load('data/ripples_atlas.exr'); im.name = 'waterRipples'; im.colorspace_settings.name = 'Non-Color'; im.alpha_mode = 'CHANNEL_PACKED'; return { im, ...meta }; } catch (e) { K.problems.push('water atlas, using slow path: ' + String(e.message || e).slice(0, 160)); }
  const { n, pad } = RIP, cw = (RIP.x1 - RIP.x0) / n, ch = (RIP.y1 - RIP.y0) / n; const had = K.D.images.get('waterRipples');
  const src = K.blood('ripples'); let count, first, step, H;
  if (src && src.f32.length >= n * n) { const st = src.stride || n * n; count = Math.min(src.count || 1e9, Math.floor(src.f32.length / st)); first = src.first ?? 1; step = src.step ?? 2; H = (k, i, j) => src.f32[k * st + j * n + i]; }
  else { // rings pushed out by each snore, the prods and the plop
    count = 144; first = 1; step = 4; const C = K.story.CUES; const ev = [...C.snore_out.map(t => [t, 1]), [6.9, .8], [9.5, .6], ...C.prod.map(t => [t, .55]), [C.roll_start, 1.2], [C.roll_end, 1.2], [C.blanket, .8], [C.plop, 2]];
    const R = new Float32Array(n * n); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) R[j * n + i] = Math.hypot(RIP.x0 + (i + .5) * cw, RIP.y0 + (j + .5) * ch - 9);
    const buf = new Float32Array(count * n * n);
    for (let k = 0; k < count; k++) { const t = (first + k * step - 1) / 24; for (const [t0, a] of ev) { const u = t - t0; if (u < 0 || u > 7) continue; const front = 2.4 + u * 2.1, fade = a * Math.exp(-u * .42) * Math.min(1, u * 3);
      for (let q = 0; q < n * n; q++) { const d = R[q] - front; if (d > 1 || d < -4.4) continue; buf[k * n * n + q] += fade * Math.sin(d * 4.2) * Math.exp(-((d + 1.4) * (d + 1.4)) / 1.6); } } }
    H = (k, i, j) => buf[k * n * n + j * n + i]; }
  const T = n + pad * 2, cols = Math.ceil(Math.sqrt(count)), rows = Math.ceil(count / cols), W = cols * T, Hh = rows * T;
  if (had) return { im: had, count, first, step, T, cols, W, Hh };
  const gain = src ? 1 : .05;
  const px = new Float32Array(W * Hh * 4); const cl = v => v < 0 ? 0 : v > n - 1 ? n - 1 : v;
  for (let k = 0; k < count; k++) { const ox = (k % cols) * T, oy = Math.floor(k / cols) * T;
    for (let b = 0; b < T; b++) for (let a = 0; a < T; a++) { const i = cl(a - pad), j = cl(b - pad), o = ((oy + b) * W + ox + a) * 4;
      px[o] = Math.round((H(k, cl(i + 1), j) - H(k, cl(i - 1), j)) / (2 * cw) * gain * 2048) / 2048; px[o + 1] = Math.round((H(k, i, cl(j + 1)) - H(k, i, cl(j - 1))) / (2 * ch) * gain * 2048) / 2048; px[o + 3] = 1; } }
  const im = K.D.images.new('waterRipples', W, Hh, { alpha: true, float_buffer: true }); im.colorspace_settings.name = 'Non-Color'; im.pixels.foreach_set(px); im.update(); try { im.pack(); } catch (e) { /* stays in memory */ }
  return { im, count, first, step, T, cols, W, Hh };
}

// The shader is two node groups: A = ripples and the bounced direction, B = everything seen in that direction plus the drawn light.
const base = E => { const geo = E.n('ShaderNodeNewGeometry'), P = geo.outputs.get('Position'), I = geo.outputs.get('Incoming'), [x, y] = E.sep(P); return { P, I, x, y, t: E.m('DIVIDE', E.g('w_frame'), 24), dusk: E.g('dusk'), dist: E.n('ShaderNodeCameraData').outputs.get('View Distance') }; };
const scaled = (E, nt, v, k) => { const o = E.n('ShaderNodeVectorMath'); o.operation = 'SCALE'; nt.links.new(v, o.inputs[0]); E.put(o.inputs.get('Scale'), k); return o.outputs.get('Vector'); };
const socketsA = [['Dir', 'NodeSocketVector'], ['N', 'NodeSocketVector'], ['Sy', 'NodeSocketFloat'], ['Amp', 'NodeSocketFloat'], ['Crest', 'NodeSocketFloat']];
function groupA(K, set, o, A) {
  const nt = K.D.node_groups.new('water_A_' + set, 'ShaderNodeTree'); for (const [name, socket_type] of socketsA) nt.interface.new_socket({ name, in_out: 'OUTPUT', socket_type });
  const E = nodes(K, nt), { n, m, add, mul, sub, sin, cos, step, xyz, sep, vec, mix, g } = E, { I, x, y, t, dist } = base(E);
  const big = set === 'hill' ? 6 : 1, near = m('DIVIDE', (set === 'hill' ? 90 : 13), m('MAXIMUM', dist, 1), undefined, true);
  // 1. swell: a few bent sine trains; glassy pools and ruffled patches drift over each other
  const warp = mul(1.7, sin(add(mul(x, .31 / big), mul(y, .17 / big), mul(t, .13)))), warp2 = mul(1.4, sin(add(mul(x, -.23 / big), mul(y, .29 / big), mul(t, .09))));
  const patch = add(.35, mul(.65, step(-.5, .9, add(sin(add(mul(y, .55 / big), warp, mul(t, -.35))), mul(.6, sin(add(mul(x, .4 / big), warp2)))))));
  const waves = [[2.7, .22, .97, .020, 1.1, warp], [1.25, -.38, .92, .021, 1.9, warp2], [.62, .12, .99, .011, 2.9, warp], [1.9, .85, .52, .010, 1.4, warp2]];
  let sx = null, sy = null; const calm = 1 - (o.calm ?? 0);
  for (const [L, dx, dy, a, w, ph] of waves) { const k = TAU / (L * big); const c = mul(a * calm, cos(add(mul(x, k * dx), mul(y, k * dy), mul(t, -w), mul(ph, 1.6)))); sx = sx ? add(sx, mul(c, dx)) : mul(c, dx); sy = sy ? add(sy, mul(c, dy)) : mul(c, dy); }
  const amp = mul(patch, near); sx = mul(sx, amp); sy = mul(sy, amp);
  let crest = null;
  // 2. simulated rings
  if (set === 'paddy') { const rec = m('MINIMUM', m('MAXIMUM', m('DIVIDE', sub(g('w_frame'), A.first), A.step), 0), A.count - 1.001), k0 = m('FLOOR', rec), fr = sub(rec, k0);
    const gx = m('DIVIDE', sub(x, RIP.x0), RIP.x1 - RIP.x0, undefined, true), gy = m('DIVIDE', sub(y, RIP.y0), RIP.y1 - RIP.y0, undefined, true);
    const tap = k => { const col = m('FLOORED_MODULO', k, A.cols), row = m('FLOOR', m('DIVIDE', add(k, .01), A.cols)); const u = m('DIVIDE', add(mul(col, A.T), RIP.pad, mul(gx, RIP.n)), A.W), v = m('DIVIDE', add(mul(row, A.T), RIP.pad, mul(gy, RIP.n)), A.Hh);
      const tx = n('ShaderNodeTexImage', { interpolation: 'Cubic', extension: 'EXTEND' }); nt.links.new(xyz(u, v, 0), tx.inputs.get('Vector')); return tx.outputs.get('Color'); };
    const s = mix(fr, tap(k0), tap(add(k0, 1))), [rx, ry] = sep(s);
    const fade = mul(step(9, 7.5, m('ABSOLUTE', x)), step(24, 22.5, y), step(2.6, 3.1, y), g('w_rings'));
    // big splashes are squeezed so the mirror still reads
    const soft = v => m('DIVIDE', v, add(1, mul(m('ABSOLUTE', v), 3))), lift = mul(fade, .9); sx = add(sx, mul(soft(rx), lift)); sy = add(sy, mul(soft(ry), lift));
    crest = mul(fade, step(.045, .062, ry)); }
  const N = vec('NORMALIZE', xyz(mul(sx, -1), mul(sy, -1), 1));
  const [ax, ay, az] = sep(vec('REFLECT', scaled(E, nt, I, -1), N)), R = vec('NORMALIZE', xyz(ax, ay, m('MAXIMUM', az, .012)));
  const out = n('NodeGroupOutput').inputs; [R, N, sy, amp, crest ?? 0].forEach((v, i) => E.put(out[i], v)); return nt;
}
function groupB(K, set, o) {
  const nt = K.D.node_groups.new('water_B_' + set, 'ShaderNodeTree'); for (const [name, socket_type] of [['Sky', 'NodeSocketColor'], ...socketsA]) nt.interface.new_socket({ name, in_out: 'INPUT', socket_type }); nt.interface.new_socket({ name: 'Color', in_out: 'OUTPUT', socket_type: 'NodeSocketColor' });
  const E = nodes(K, nt), { n, m, add, mul, sub, sin, step, xyz, sep, vec, mix, g } = E, H = K.hex, { P, I, x, y, t, dusk, dist } = base(E), big = set === 'hill' ? 6 : 1;
  const gi = n('NodeGroupInput').outputs, [sky, R, N, sy, amp, crest] = [0, 1, 2, 3, 4, 5].map(i => gi[i]);
  // 3. mirror: the sunset almost untouched, violet only when looking down into the water
  const cosv = m('ABSOLUTE', vec('DOT_PRODUCT', N, I)), graze = step(.62, .10, cosv);
  const tint = mix(dusk, mix(graze, H('#B79BE6'), H('#FBEDF4')), mix(graze, H('#7C98E6'), H('#D3E4FF')));
  const seen = traced(K, E, { nt, P, R, x, y, t, dusk, set, sky });
  // 4. own colour of the water, seen when looking down into it
  const body = mix(dusk, mix(graze, H('#4A3F98'), H('#0C0614')), mix(graze, H('#2850AE'), H('#081024')));
  let em = mix(1, mix(1, seen, tint, 'MULTIPLY'), body, 'ADD');
  const line = mix(dusk, H('#FFE3AE'), H('#D2E4FF'));
  const plus = (c, f, k) => mix(mul(f, k), c, line);
  // long lazy light bands on the ruffled patches: flat drawn shapes, not noise
  const band = mul(step(.018, .03, sy), amp, .30); em = plus(em, band, 1);
  if (set === 'paddy') em = plus(em, crest, .5);
  // 5. where the moon meets the water: bright rim, thin violet edge under it, soft shade beyond; widths are as seen by the camera,
  //    so the line stays clear from a low angle. The waterline comes from the (bound) moon itself and breathes with it.
  if (set === 'paddy') { const cx = m('DIVIDE', sub(x, g('w_mx')), .93), cy = sub(y, g('w_my')), r = m('MAXIMUM', m('SQRT', add(mul(cx, cx), mul(cy, cy))), .01), mr = mul(g('w_mr'), 1.034), mz = g('w_mz'), wl = m('SQRT', m('MAXIMUM', sub(mul(mr, mr), mul(mz, mz)), .0001)), size = m('DIVIDE', mr, 3);
    const wob = mul(.05, sin(add(mul(m('ARCTAN2', cy, cx), 7), mul(t, 1.3)))), d = sub(r, wl), [ix, iy, iz] = sep(I), flat = m('SQRT', m('MAXIMUM', sub(1, mul(iz, iz)), .001)), a = m('DIVIDE', add(mul(cx, ix), mul(cy, iy)), mul(r, flat)), seenAs = m('SQRT', m('MAXIMUM', sub(1, mul(a, a, flat, flat)), .0004)), ds = m('DIVIDE', mul(d, seenAs), size);
    const on = mul(g('w_contact'), m('GREATER_THAN', mr, m('ABSOLUTE', mz))), edge = mix(dusk, H('#8A55A6'), H('#3C55B6')), rimC = mix(dusk, H('#FFF6DE'), H('#E6F0FF'));
    em = mix(mul(step(.70, .12, ds), on, .50), em, mix(dusk, H('#C57DAE'), H('#5F7FD8'))); em = mix(mul(step(.165, .135, ds), on, .85), em, edge); em = mix(mul(step(.115, .070, ds), on, .97), em, rimC);
    const out = mul(m('ABSOLUTE', sub(add(d, wob), add(.62, mul(.10, sin(mul(t, TAU / 2.6)))))), seenAs); em = plus(em, mul(step(.026, .012, out), on), .6);
    // shallow, muddy foot of the road bank with a lapping light edge
    const sh0 = add(sub(y, 2.78), mul(.09, sin(add(mul(x, 1.7), mul(t, .5)))), mul(.05, sin(add(mul(x, 4.1), mul(t, -.8)))), mul(.04, sin(mul(t, 1.7)))); const sh = step(.75, .0, sh0); em = mix(mul(sh, .55), em, mix(dusk, H('#8A5270'), H('#34407E'))); em = plus(em, mul(step(.0, .03, sh0), step(.10, .06, sh0)), .7); }
  // 6. glitter: twinkling dashes on the path between the eye and the light
  const sd = o.sun || [0, .985, .17];
  const refl = vec('REFLECT', scaled(E, nt, I, -1), xyz(0, 0, 1));
  const [rx, ry] = sep(refl), side = m('ABSOLUTE', sub(m('DIVIDE', rx, m('MAXIMUM', ry, .05)), sd[0] / sd[1])), path = step(.30, .02, side);
  const spark = (sc, sp, r0, seed) => { const vo = n('ShaderNodeTexVoronoi', { voronoi_dimensions: '2D', feature: 'F1' }); nt.links.new(xyz(add(mul(x, sc), seed, mul(t, .05)), mul(y, sc * .55), 0), vo.inputs.get('Vector')); vo.inputs.get('Scale').default_value = 1; const [a, b] = sep(vo.outputs.get('Color'));
    const pulse = step(.55, 1, sin(add(mul(t, sp), mul(a, TAU)))), keep = step(.70, .74, b); return mul(step(r0, r0 * .55, m('DIVIDE', vo.outputs.get('Distance'), m('MAXIMUM', pulse, .05))), pulse, keep); };
  const far = step(70 * big, 25 * big, dist); em = plus(em, mul(spark(.85 / big, 2.4, .17, 3.3), path, far), .9);
  em = mix(1, em, H('#FFF8E6'), 'DARKEN'); // nothing reaches pure white
  E.put(n('NodeGroupOutput').inputs[0], em); return nt;
}

// Both groups, appended from data/water_nodes.blend when it was baked from exactly this source, else built here (slow: hundreds of nodes).
const hash = str => { let h = 7; for (let i = 0; i < str.length; i++) h = (Math.imul(h, 31) + str.charCodeAt(i)) | 0; return (h >>> 0).toString(36); };
const source = A => hash([base, scaled, nodes, groupA, groupB, traced].map(String).join() + JSON.stringify([RIP, A.count, A.first, A.step, A.T, A.cols, A.W, A.Hh]));
function groups(K, set, o) {
  const A = rippleAtlas(K), D = K.D, names = ['water_A_' + set, 'water_B_' + set], had = names.map(k => D.node_groups.get(k)); let g = had.every(Boolean) ? had : null;
  if (!g && !K.renode && o.calm === undefined && !o.sun) try { if (JSON.parse(fs.read('data/water_nodes.json')).source !== source(A)) throw Error('shader changed, bake again'); D.libraries.load('data/water_nodes.blend', { node_groups: names }); g = names.map(k => D.node_groups.get(k)); if (!g.every(Boolean)) throw Error('groups missing'); } catch (e) { g = null; K.problems.push('water nodes, using slow path: ' + String(e.message || e).slice(0, 160)); }
  if (!g) g = [groupA(K, set, o, A), groupB(K, set, o)];
  for (const q of Array.from(g[0].nodes)) if (q.bl_idname === 'ShaderNodeTexImage') q.image = A.im; return g;
}

function material(K, set, o, mode) {
  const name = `water_${set}_${mode}`; const had = K.D.materials.get(name); if (had) return had;
  const [gA, gB] = groups(K, set, o), src = mode === 'trace' ? K.D.materials.get('sky_dome') : null; const mat = src ? src.copy() : K.D.materials.new(name); mat.name = name; mat.use_nodes = true; const nt = mat.node_tree, L = (a, b) => nt.links.new(a, b);
  const use = g => { const q = nt.nodes.new('ShaderNodeGroup'); q.node_tree = g; return q; };
  // the reflection is the real sky material, looked up in the bounced direction
  if (src) { const all = Array.from(nt.nodes), em = all.find(q => q.bl_idname === 'ShaderNodeEmission'), l0 = em.inputs.get('Color').links[0], from = l0.from_node.name, at = Array.from(l0.from_node.outputs).findIndex(q => q.identifier === l0.from_socket.identifier), dirs = [];
    for (const l of Array.from(nt.links)) if (l.from_node.bl_idname === 'ShaderNodeTexCoord') dirs.push([l.to_node.name, Array.from(l.to_node.inputs).findIndex(q => q.identifier === l.to_socket.identifier)]);
    const a = use(gA), b = use(gB); for (const [q, i] of dirs) L(a.outputs.get('Dir'), nt.nodes.get(q).inputs[i]); L(nt.nodes.get(from).outputs[at], b.inputs.get('Sky')); for (const [k] of socketsA) L(a.outputs.get(k), b.inputs.get(k)); L(b.outputs.get('Color'), nt.nodes.get(em.name).inputs.get('Color')); return mat; }
  nt.nodes.clear(); const E = nodes(K, nt), { n, step, sep, mix, g } = E, H = K.hex, a = use(gA), out = n('ShaderNodeOutputMaterial');
  if (mode === 'ssr') { const gl = n('ShaderNodeBsdfAnisotropic', { distribution: 'GGX' }); gl.inputs.get('Roughness').default_value = 0; gl.inputs.get('Color').default_value = H('#F2E0F2'); L(a.outputs.get('N'), gl.inputs.get('Normal')); L(gl.outputs.get('BSDF'), out.inputs.get('Surface')); return mat; }
  const rz = sep(a.outputs.get('Dir'))[2], ramp = rows => { let q = H(rows[0][1]); for (let i = 1; i < rows.length; i++) q = mix(step(rows[i - 1][0], rows[i][0], rz), q, H(rows[i][1])); return q; }; // no sky loaded yet
  const b = use(gB), e = n('ShaderNodeEmission'); L(mix(g('dusk'), ramp([[0, '#FFD27A'], [.12, '#FFB06B'], [.3, '#FF8E86'], [.52, '#E07CC0'], [.8, '#5F6FE0']]), ramp([[0, '#A9D3FF'], [.12, '#7FB2F7'], [.35, '#5486E6'], [.7, '#3158C4']])), b.inputs.get('Sky')); for (const [k] of socketsA) L(a.outputs.get(k), b.inputs.get(k)); L(b.outputs.get('Color'), e.inputs.get('Color')); L(e.outputs.get('Emission'), out.inputs.get('Surface')); return mat;
}

// What a ray bounced off the water hits: the sky painting, far land, rice walls, the sleeping moon (with its face).
function traced(K, E, { nt, P, R, x, y, t, dusk, set, sky }) {
  const { n, m, add, mul, sub, sin, step, xyz, sep, vec, mix, g } = E, H = K.hex, scale = (v, k) => scaled(E, nt, v, k), [Rx, Ry, rz] = sep(R); let c = sky;
  if (set === 'paddy') { // hills on the horizon, then rice fields (same places as paddy_set) as upright painted walls
    const azm = m('ARCTAN2', Rx, Ry), hill = add(.050, mul(.022, sin(add(mul(azm, 7), .6))), mul(.012, sin(add(mul(azm, 17), 2)))); c = mix(mul(step(.004, -.004, sub(rz, hill)), .85), c, mix(dusk, mix(step(0, .07, rz), H('#F2A2A4'), H('#CB92CC')), H('#5E7FD6')));
    const wall = (tt, ok, along) => { const h = mul(rz, tt), top = add(.56, mul(.10, sin(mul(along, 5.3))), mul(.08, sin(add(mul(along, 11.7), mul(t, 1.5))))); const f = mul(.72, step(.03, -.03, sub(h, top)), ok, m('GREATER_THAN', tt, 0)); const v = m('DIVIDE', h, .85, undefined, true);
      c = mix(f, c, mix(dusk, mix(step(.1, .95, v), H('#5FB07C'), H('#C6E27A')), mix(step(.1, .95, v), H('#3A6CB4'), H('#A6D6F2')))); };
    const within = (v, a, b) => mul(m('GREATER_THAN', v, a), m('LESS_THAN', v, b)), ry = m('MAXIMUM', Ry, .02);
    for (const [y0, x0, x1] of [[59, -44, -6], [42, 9, 40], [26, -34, 3]]) { const tt = m('DIVIDE', sub(y0, y), ry), hx = add(x, mul(Rx, tt)); wall(tt, within(hx, x0, x1), hx); }
    for (const s of [1, -1]) { const tt = m('DIVIDE', sub(10.2 * s, x), mul(s, m('MAXIMUM', mul(Rx, s), .001))), hy = add(y, mul(Ry, tt)); wall(tt, mul(within(hy, 3.2, 23.8), m('GREATER_THAN', mul(Rx, s), .001), m('LESS_THAN', mul(x, s), 10.2)), hy); } }
  // the moon
  const rad = g('w_mr'), oc = scale(vec('SUBTRACT', P, xyz(g('w_mx'), g('w_my'), g('w_mz'))), m('DIVIDE', 1, rad)), b = vec('DOT_PRODUCT', oc, R), cc = vec('DOT_PRODUCT', oc, oc), d = m('SQRT', m('MAXIMUM', sub(cc, mul(b, b)), 0)), front = mul(m('LESS_THAN', b, 0), g('w_mon'));
  const hit = mul(step(1.012, .998, d), front), tt = sub(mul(b, -1), m('SQRT', m('MAXIMUM', sub(1, mul(d, d)), 0))), q = vec('NORMALIZE', vec('ADD', oc, scale(R, tt))), qz = sep(q)[2];
  const ro = n('ShaderNodeVectorRotate'); ro.rotation_type = 'EULER_XYZ'; ro.invert = true; nt.links.new(q, ro.inputs.get('Vector')); nt.links.new(xyz(g('w_ma'), g('w_mb'), g('w_mc')), ro.inputs.get('Rotation')); const f = ro.outputs.get('Vector'), D2 = Math.PI / 180;
  const dirv = (a, e) => [Math.sin(a * D2) * Math.cos(e * D2), -Math.cos(a * D2) * Math.cos(e * D2), Math.sin(e * D2)], spot = (a, e, w, soft) => step(Math.cos((w + soft) * D2), Math.cos((w - soft) * D2), vec('DOT_PRODUCT', f, dirv(a, e)));
  let mo = mix(step(-.90, -.45, qz), H('#FFC09A'), H('#FFE7B6')); for (const [a, e, w] of [[27, 50, 12], [-6, 62, 6.5], [-46, 38, 8.5], [62, 14, 7], [-24, -56, 7], [95, -35, 10]]) mo = mix(mul(spot(a, e, w, .6), .8), mo, H('#FFDCA6'));
  mo = mix(mul(m('MAXIMUM', spot(43, -22, 9.5, 4), spot(-43, -22, 9.5, 4)), .85), mo, H('#FF9C90'));
  for (const s of [27, -27]) mo = mix(mul(spot(s, 1, 14.5, .4), sub(1, spot(s, 5, 15.2, .4))), mo, H('#5A2F5E')); mo = mix(spot(0, -21, 4.2, .4), mo, H('#7E2550'));
  mo = mix(.14, mo, H('#E58FA8')); mo = mix(step(.972, .984, d), mo, H('#7C4470')); mo = mix(mul(dusk, .25), mo, H('#DCE6FF'));
  c = mix(mul(step(1.55, .97, d), front, .30), c, mix(dusk, H('#FFE0A8'), H('#D6E4FF')));
  return mix(hit, c, mo);
}

export async function build(K, opts = {}) {
  if (opts.shot) return inShot(K, opts);
  if (opts.bake) return bake(K, opts.bake);
  if (opts.full) return full(K, opts);
  const set = opts.set || 'paddy', S = K.scene(), root = K.empty('water');
  const z = opts.z ?? (set === 'hill' ? -25 : set === 'village' ? 0.012 : 0);
  const C = K.story.CUES, F = K.story.fr;
  sceneFloat(K, 'w_frame', [[1, 1], [1200, 1200]]);
  if (set === 'paddy') { sceneFloat(K, 'w_cx', [[1, 0]]); sceneFloat(K, 'w_cy', [[1, 9]]); sceneFloat(K, 'w_cr', [[1, 2.5]]);
    sceneFloat(K, 'w_rings', [[1, 1], [576, 1], [600, 0]]); sceneFloat(K, 'w_contact', [[1, 1], [F(C.rope_snap), 1], [F(C.plop), 0]]); }
  const put = (k, v) => { S[k] = 0.5; S[k] = v; }; for (const [k, v] of [['w_mx', 0], ['w_my', 9], ['w_mz', 1.7], ['w_mr', 3], ['w_ma', 0], ['w_mb', 75 * Math.PI / 180], ['w_mc', 0]]) put(k, v);
  sceneFloat(K, 'w_mon', set === 'paddy' ? [[1, 1], [F(C.rope_snap) + 2, 1], [F(C.plop) - 4, 0]] : [[1, 0]]);
  let mode = opts.mirror || 'trace', mat; try { mat = material(K, set, opts, mode); } catch (e) { K.problems.push('water trace, using ssr: ' + String(e.message || e).slice(0, 200)); mode = 'ssr'; mat = material(K, set, opts, mode); }
  // surface
  if (set === 'village' && !opts.rects) { const spots = [[-1.1, 6, 1.0, .55], [1.3, 12, .8, .7], [-.6, 19, 1.3, .5], [1.2, 27, .9, .8], [-1.3, 34, .8, .6], [.4, 43, 1.2, .6]];
    spots.forEach(([cx, cy, a, b], q) => { const v = []; for (let i = 0; i < 40; i++) { const u = i / 40 * TAU, r = 1 + .16 * Math.sin(3 * u + q) + .10 * Math.sin(5 * u + q * 2.3); v.push([cx + a * r * Math.cos(u), cy + b * r * Math.sin(u) * 1.6, z]); } K.mesh(`waterPuddle${q}`, v, [v.map((_, i) => i)], mat, root, false); }); }
  else { const R = opts.rects || (set === 'hill' ? [[-260, 24, 260, 420]] : [[-90, 2.6, 90, 90]]); const v = [], f = []; for (const [x0, y0, x1, y1] of R) { const b = v.length; v.push([x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]); f.push([b, b + 1, b + 2, b + 3]); } K.mesh('waterSurface', v, f, mat, root, false); }
  // Screen-space mode. No plane probe: in this Blender it only sees the world colour and switches the working ray tracing off.
  if (mode === 'ssr') { const ev = S.eevee; ev.use_raytracing = true; ev.ray_tracing_method = 'SCREEN'; const q = ev.ray_tracing_options; q.resolution_scale = '1'; q.trace_max_roughness = 0.2; q.use_denoise = false; q.screen_trace_quality = 0.5; }
  if (set === 'paddy' && opts.bank !== false) bank(K, root);
  if (set === 'paddy' && opts.weed !== false) weed(K, root);
  if (set === 'paddy' && opts.stars !== false) stars(K, root);
  const contact = (f, x, y, r, a) => { for (const [k, v] of [['w_cx', x], ['w_cy', y], ['w_cr', r], ['w_contact', a]]) { S[k] = v; S.keyframe_insert(`["${k}"]`, { frame: f }); } };
  // drivers read the real moon every frame, through whatever it is parented to
  const mirror = list => { const all = (Array.isArray(list) ? list : [list]).map(a => a && (a.root || a)).filter(Boolean), mo = all.find(o => /^moon(?!_bed)/.test(o.name)); if (!mo) return false;
    for (const [k, type, ex] of [['w_mx', 'LOC_X', 'v'], ['w_my', 'LOC_Y', 'v'], ['w_mz', 'LOC_Z', 'v'], ['w_mr', 'SCALE_X', 'v*2.96'], ['w_ma', 'ROT_X', 'v'], ['w_mb', 'ROT_Y', 'v'], ['w_mc', 'ROT_Z', 'v']]) { const dr = S.driver_add(`["${k}"]`).driver; dr.type = 'SCRIPTED'; const v = dr.variables.new(); v.name = 'v'; v.type = 'TRANSFORMS'; const tg = v.targets[0]; tg.id = mo; tg.transform_type = type; tg.transform_space = 'WORLD_SPACE'; dr.expression = ex; }
    K.key(S, '["w_mon"]', [[1, 1]]); return true; };
  if (opts.preview) await preview(K, root, opts);
  return { root, mat, contact, mirror };
}

// Rounded wet mud lip along the road side of the water.
function bank(K, root) {
  const n = 260, prof = [[-.42, .20], [-.26, .19], [-.10, .13], [.04, .05], [.16, -.06]], v = [], f = [];
  for (let i = 0; i <= n; i++) { const x = -45 + 90 * i / n, w = .07 * Math.sin(x * 1.3) + .05 * Math.sin(x * 3.1 + 1) + .03 * Math.sin(x * 6.7), h = 1 + .22 * Math.sin(x * 2.3 + .6) + .12 * Math.sin(x * 5.1); for (const [dy, dz] of prof) v.push([x, 2.68 + dy + w * (dy + .5), dz * h]); }
  const p = prof.length; for (let i = 0; i < n; i++) for (let k = 0; k < p - 1; k++) { const a = i * p + k; f.push([a, a + p, a + p + 1, a + 1]); }
  K.mesh('waterBank', v, f, K.toon('mud', { name: 'waterMud', rim: .5, rimColor: '#FFB08A' }), root);
}

// Drifting rounds of duckweed and fallen petals near the bank: scale and foreground colour.
function weed(K, root) {
  const mats = [K.toon('leaf', { name: 'padLeaf', at: .2 }), K.toon('rice', { name: 'padRice', at: .2 }), K.toon(['#FFC4D0', '#F28FB4'], { name: 'padPetal', at: .2 })], kinds = [[.15, .25], [.11, .2], [.06, .5]], bins = [0, 1, 2, 3].map(() => ({ v: [], f: [], m: [] }));
  const spots = [[-5.4, 3.5], [-3.7, 3.2], [3.6, 3.4], [5.2, 4.1], [6.9, 5.8], [-6.8, 6.2], [2.2, 3.1], [-7.6, 9.5], [7.7, 11]]; let q = 0;
  spots.forEach(([cx, cy], s) => { const k = 5 + Math.floor(rnd(s, 1) * 7); for (let i = 0; i < k; i++, q++) { const a = rnd(q, 2) * TAU, r = Math.sqrt(rnd(q, 3)) * .85, kind = rnd(q, 4) < .5 ? 0 : rnd(q, 4) < .85 ? 1 : 2, [rad, notch] = kinds[kind], sc = rad * (.7 + rnd(q, 6) * .8), turn = rnd(q, 5) * TAU, X = cx + r * Math.cos(a) * 1.4, Y = Math.max(3.0, cy + r * Math.sin(a) * .7), b = bins[s % 4], o = b.v.length;
    b.v.push([X, Y, 0]); for (let e = 0; e <= 14; e++) { const u = turn + notch + (TAU - 2 * notch) * e / 14; b.v.push([X + sc * Math.cos(u), Y + sc * Math.sin(u), 0]); } for (let e = 1; e <= 14; e++) { b.f.push([o, o + e, o + e + 1]); b.m.push(kind); } } });
  bins.forEach((b, i) => { const ob = K.mesh('waterPads' + i, b.v, b.f, mats[0], root, false); ob.data.materials.append(mats[1]); ob.data.materials.append(mats[2]); ob.data.polygons.foreach_set('material_index', new Int32Array(b.m)); ob.data.update(); K.key(ob, 'location', [[1, [0, 0, .012]], [300, [.5 * (i % 2 ? -1 : 1), .12 * (i - 1.5), .012]], [600, [0, 0, .012]]]); });
}

// A handful of four-point sparkles that pop on the glitter path.
function stars(K, root) {
  const v = [[0, 0, 0]], f = []; for (let i = 0; i < 16; i++) { const a = i / 16 * TAU, r = i % 4 === 0 ? (i % 8 === 0 ? .55 : 1) : i % 2 ? .13 : .1; v.push([r * Math.cos(a), 0, r * Math.sin(a)]); } for (let i = 1; i <= 16; i++) f.push([0, i, i % 16 + 1]);
  const mat = K.glowMat('#FFEBB4', 1, 'waterStar'); const base = K.mesh('waterStarMesh', v, f, mat, null, false), me = base.data; K.D.objects.remove(base);
  for (let i = 0; i < 9; i++) { const ob = K.link(K.D.objects.new('waterStar' + i, me), root); const y = 5 + 26 * Math.pow(rnd(i, 1), 1.3); let x = (rnd(i, 2) - .5) * (3 + y * .75); if (Math.hypot(x, y - 9) < 3.3) x += x < 0 ? -3.2 : 3.2; ob.location = [x, y, .10]; ob.hide_probe_plane = true;
    const s = .20 + y * .012, rows = [], per = 60 + Math.floor(rnd(i, 3) * 50); let f0 = 1 - Math.floor(rnd(i, 4) * per); for (; f0 < 600; f0 += per) rows.push([f0, [0, 0, 0]], [f0 + 5, [s, s, s]], [f0 + 9, [s * .7, s * .7, s * .7]], [f0 + 16, [0, 0, 0]]); K.key(ob, 'scale', rows); }
}

// Asset preview only: the hero situation with whatever moon and sky exist by now.
async function preview(K, root, o) {
  const fl = K.D.objects.get('floor'); if (fl) fl.hide_render = true; const free = Array.from(root.children); for (const c of free) c.parent = null;
  K.setGlobals({ dusk: o.dusk ?? .1, glow: o.glow ?? .35 });
  const sky = await K.asset(o.sky || 'sky', { set: o.set || 'paddy' });
  if (sky.standin) { const m = K.D.materials.new('pvSky'); m.use_nodes = true; const nt = m.node_tree; nt.nodes.clear(); const E = nodes(K, nt); const p = E.sep(E.n('ShaderNodeNewGeometry').outputs.get('Position')); const h = E.m('DIVIDE', p[2], 380);
    let c = E.mix(E.step(0, .25, h), K.hex('#FFB169'), K.hex('#FF7F9A')); c = E.mix(E.step(.15, .8, h), c, K.hex('#3F6BD8')); const e = E.n('ShaderNodeEmission'); nt.links.new(c, e.inputs.get('Color')); const u = E.n('ShaderNodeOutputMaterial'); nt.links.new(e.outputs.get('Emission'), u.inputs.get('Surface')); K.sphere('pvDome', 400, m, null, 48, 24);
    const cl = K.glowMat('#FFD9C0', 1, 'pvCloud'), cs = K.glowMat('#E889A8', 1, 'pvCloud2'); for (let i = 0; i < 26; i++) { const b = K.sphere('pvC' + i, 14 + rnd(i, 1) * 22, i % 3 ? cl : cs, null, 24, 12, [1.5, 1, .8]); b.location = [(rnd(i, 2) - .5) * 330, 300, 18 + rnd(i, 3) * 60]; } }
  if ((o.set || 'paddy') === 'paddy') { const moon = await K.asset(o.moon || 'moon', {}); moon.root.location = [0, 9, 1.7]; moon.root.rotation_euler = [0, 75 * Math.PI / 180, 0]; if (moon.face) moon.face(1, { lidL: 1, lidR: 1, mouth: .1, smile: 0, puff: 0, brow: 0, blush: 1 });
    const post = K.cyl('pvPost', .08, .08, 4, K.toon('wood'), null); post.location = [-6, 12, -.5]; const post2 = K.cyl('pvPost2', .08, .08, 3, K.toon('helmet'), null); post2.location = [5.5, 6, -.5]; }
  const mk = K.mesh('pvFrame', [[-4.45, 6, 2], [4.45, 6, 2]], [], null, root, false); mk.location = o.at || [0, 0, 0];
}

// Asset preview only: this water inside the real paddy set, several cameras and hours in one go (small stills in look/water).
async function full(K, o) {
  const S = K.scene(), D = K.D, say = x => K.problems.push('T ' + x), root = K.empty('water_full'), fl = D.objects.get('floor'); if (fl) D.objects.remove(fl); const su = D.objects.get('sun'); if (su) D.objects.remove(su);
  const set = await K.asset('paddy_set', {}), moon = await K.asset('moon', { asleep: true }, { location: [0, 9, 1.7], rotation: [0, 75 * Math.PI / 180, 0] }); const W = D.objects.get('waterSurface'), own = W.data.materials[0];
  try { say('bound ' + set.water.mirror([moon])); } catch (e) { say('mirror ' + e.message); }
  const cams = { a: [[.2, -2.4, 2.5], [0, 9, 1.95], 30], b: [[-6, -7, 5.2], [0, 9.5, .8], 34], c: [[.1, -14, 2.2], [0, 9, 2.4], 60] };
  for (const [tag, cam, f, dusk, mode] of o.full) { try { K.setGlobals({ dusk, glow: dusk > .5 ? .7 : .35 }); W.data.materials[0] = mode ? material(K, 'paddy', {}, mode) : own; S.eevee.use_raytracing = mode === 'ssr'; K.camera(...cams[cam]); S.frame_set(f); const r = await ba.render.frame({ path: `look/water/f_${o.tag || 0}_${tag}.png`, percentage: o.pct || 35, samples: 12, frame: f }); say(`${tag} ${Math.round(r.render_ms)}ms luma ${Math.round((r.stats?.mean_luma ?? 0) * 100) / 100} m=${['w_mx', 'w_my', 'w_mz', 'w_mr', 'w_mb'].map(k => S[k].toFixed(2))}`); } catch (e) { say(tag + ' ' + e.message + (e.stack || '').slice(0, 300)); } }
  K.mesh('pvFrame', [[-1, 6, 2], [1, 6, 2]], [], null, root, false); return { root };
}
// BAKE, after editing the shader functions above (nodes) or when ripples.bin changes (atlas):
//   tools/bk asset water --opts '{"bake":["atlas","nodes"]}' --views front --pct 5
async function bake(K, what) {
  const D = K.D, say = x => K.problems.push('BAKED ' + x); let t0 = Date.now(); const lap = () => { const v = Date.now() - t0; t0 = Date.now(); return v + ' ms'; };
  if (what.includes('atlas')) { K.rebake = true; let A; try { A = rippleAtlas(K); } finally { delete K.rebake; } const head = JSON.parse(fs.read('data/ripples.json')), r = await ba.image.save({ image: A.im.name, path: 'data/ripples_atlas.exr', bit_depth: 16, raw: true }); const { im, ...meta } = A;
    fs.write('data/ripples_atlas.json', JSON.stringify({ ...meta, key: `${head.count}_${head.peak}_${head.frames}`, about: 'Atlas of ripples.bin for src/assets/water.js: R,G = slope along x,y in steps of 1/2048. 68 px tiles (2 px border), `cols` per row, tile 0 bottom left.' })); D.images.remove(im); say(`atlas ${r.bytes} bytes, ${lap()}`); }
  if (what.includes('nodes')) { const A = rippleAtlas(K); say('atlas load ' + lap()); K.renode = true; const all = []; try { for (const set of ['paddy', 'hill', 'village']) { const g = groups(K, set, {}); all.push(...g); say(`${set}: ${g.map(q => q.nodes.length)} nodes, ${lap()}`); } } finally { delete K.renode; }
    for (const g of all) { g.use_fake_user = true; for (const q of Array.from(g.nodes)) if (q.bl_idname === 'ShaderNodeTexImage') q.image = null; }
    const r = await ba.session.save({ path: 'data/water_nodes.blend', copy: true, compress: true }); fs.write('data/water_nodes.json', JSON.stringify({ source: source(A), about: 'Node groups of src/assets/water.js, baked by it; see BAKE there.' })); say(`nodes ${r.bytes} bytes, ${lap()}`);
    for (const g of all) D.node_groups.remove(g); lap(); const g = groups(K, 'paddy', {}); say(`append back: ${g.map(q => q.name + ' ' + q.nodes.length)}, ${lap()}`); }
  const root = K.empty('water_bake'); K.mesh('bakeMark', [[-1, 0, 0], [1, 0, 0]], [], null, root, false); return { root };
}

import { PICKS } from '../picks.js';
async function inShot(K, o) {
  if (o.bake) await bake(K, o.bake);
  for (const k of ['floor', 'sun']) { const q = K.D.objects.get(k); if (q) K.D.objects.remove(q); }
  const had = PICKS.water; PICKS.water = 'water_dev'; try { const m = await import(`../shots/${o.shot}.js`); await m.build(K); if (o.bind) { const mo = K.D.objects.get('moon'); K.problems.push('bind ' + o.bind + ' ' + !!mo); } } finally { if (had === undefined) delete PICKS.water; else PICKS.water = had; }
  const S = K.scene(), f = o.frame; S.frame_set(f); const cam = K.D.objects.get('CAM'), hold = K.empty('camHold'); hold.matrix_world = cam.matrix_world.copy(); cam.animation_data_clear(); const c = cam.constraints.new('COPY_TRANSFORMS'); c.target = hold;
  const root = K.empty('dev'); K.mesh('devMark', [[-1, 0, 0], [1, 0, 0]], [], null, root, false); return { root };
}
