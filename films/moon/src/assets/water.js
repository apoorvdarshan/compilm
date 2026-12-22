// Paddy water: a real planar mirror (EEVEE plane probe + ray tracing) bent by ripples, tinted, with drawn ring lines and glints.
// opts: set 'paddy' | 'hill' | 'village'; z (height); rects [[x0,y0,x1,y1],..] own outline; bank, stars, weed: false to leave them out;
//       calm 0..1 (less swell); sun [x,y,z] direction towards the light whose glitter path we draw.
// returns {root, mat, probe, contact(frame, x, y, r, strength)}: the bright line hugging whatever sits in the water (moon by default).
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

// Every ripple frame in one float picture (slope x, slope y, height), so the shader only slides its UVs.
function rippleAtlas(K) {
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
      px[o] = (H(k, cl(i + 1), j) - H(k, cl(i - 1), j)) / (2 * cw) * gain; px[o + 1] = (H(k, i, cl(j + 1)) - H(k, i, cl(j - 1))) / (2 * ch) * gain; px[o + 2] = H(k, i, j) * gain; px[o + 3] = 1; } }
  const im = K.D.images.new('waterRipples', W, Hh, { alpha: true, float_buffer: true }); im.colorspace_settings.name = 'Non-Color'; im.pixels.foreach_set(px); im.update(); try { im.pack(); } catch (e) { /* stays in memory */ }
  return { im, count, first, step, T, cols, W, Hh };
}

function material(K, set, o) {
  const name = `water_${set}`; const had = K.D.materials.get(name); if (had) return had;
  const mat = K.D.materials.new(name); mat.use_nodes = true; const nt = mat.node_tree; nt.nodes.clear();
  const E = nodes(K, nt), { n, m, add, mul, sub, sin, cos, step, xyz, sep, vec, mix, g } = E; const H = K.hex;
  const geo = n('ShaderNodeNewGeometry'), P = geo.outputs.get('Position'), I = geo.outputs.get('Incoming'); const [x, y] = sep(P);
  const t = m('DIVIDE', g('w_frame'), 24), dusk = g('dusk'), dist = n('ShaderNodeCameraData').outputs.get('View Distance');
  const big = set === 'hill' ? 6 : 1, near = m('DIVIDE', (set === 'hill' ? 90 : 13) , m('MAXIMUM', dist, 1), undefined, true);
  // 1. swell: a few bent sine trains; glassy pools and ruffled patches drift over each other
  const warp = mul(1.7, sin(add(mul(x, .31 / big), mul(y, .17 / big), mul(t, .13)))), warp2 = mul(1.4, sin(add(mul(x, -.23 / big), mul(y, .29 / big), mul(t, .09))));
  const patch = add(.35, mul(.65, step(-.5, .9, add(sin(add(mul(y, .55 / big), warp, mul(t, -.35))), mul(.6, sin(add(mul(x, .4 / big), warp2)))))));
  const waves = [[2.7, .22, .97, .020, 1.1, warp], [1.25, -.38, .92, .021, 1.9, warp2], [.62, .12, .99, .017, 2.9, warp], [1.9, .85, .52, .010, 1.4, warp2]];
  let sx = null, sy = null; const calm = 1 - (o.calm ?? 0);
  for (const [L, dx, dy, a, w, ph] of waves) { const k = TAU / (L * big); const c = mul(a * calm, cos(add(mul(x, k * dx), mul(y, k * dy), mul(t, -w), mul(ph, 1.6)))); sx = sx ? add(sx, mul(c, dx)) : mul(c, dx); sy = sy ? add(sy, mul(c, dy)) : mul(c, dy); }
  const amp = mul(patch, near); sx = mul(sx, amp); sy = mul(sy, amp);
  let crest = null;
  // 2. simulated rings
  if (set === 'paddy') { const A = rippleAtlas(K); const rec = m('MINIMUM', m('MAXIMUM', m('DIVIDE', sub(g('w_frame'), A.first), A.step), 0), A.count - 1.001), k0 = m('FLOOR', rec), fr = sub(rec, k0);
    const gx = m('DIVIDE', sub(x, RIP.x0), RIP.x1 - RIP.x0, undefined, true), gy = m('DIVIDE', sub(y, RIP.y0), RIP.y1 - RIP.y0, undefined, true);
    const tap = k => { const col = m('FLOORED_MODULO', k, A.cols), row = m('FLOOR', m('DIVIDE', add(k, .01), A.cols)); const u = m('DIVIDE', add(mul(col, A.T), RIP.pad, mul(gx, RIP.n)), A.W), v = m('DIVIDE', add(mul(row, A.T), RIP.pad, mul(gy, RIP.n)), A.Hh);
      const tx = n('ShaderNodeTexImage', { interpolation: 'Cubic', extension: 'EXTEND' }); tx.image = A.im; nt.links.new(xyz(u, v, 0), tx.inputs.get('Vector')); return tx.outputs.get('Color'); };
    const s = mix(fr, tap(k0), tap(add(k0, 1))), [rx, ry] = sep(s);
    const fade = mul(step(9, 7.5, m('ABSOLUTE', x)), step(24, 22.5, y), step(2.6, 3.1, y), g('w_rings'));
    // big splashes are squeezed so the mirror still reads
    const soft = v => m('DIVIDE', v, add(1, mul(m('ABSOLUTE', v), 3))), lift = mul(fade, .9); sx = add(sx, mul(soft(rx), lift)); sy = add(sy, mul(soft(ry), lift));
    crest = mul(fade, step(.045, .062, ry)); }
  const N = vec('NORMALIZE', xyz(mul(sx, -1), mul(sy, -1), 1));
  // 3. mirror, a touch darker and cooler than the sky so land and water separate
  const cosv = m('ABSOLUTE', vec('DOT_PRODUCT', N, I)), graze = step(.62, .10, cosv);
  const tint = mix(dusk, mix(graze, H('#A58CD8'), H('#F6E3F2')), mix(graze, H('#7C98E6'), H('#D3E4FF')));
  const gl = n('ShaderNodeBsdfAnisotropic', { distribution: 'GGX' }); gl.inputs.get('Roughness').default_value = 0.0; E.put(gl.inputs.get('Color'), tint); nt.links.new(N, gl.inputs.get('Normal'));
  // 4. own colour of the water, seen when looking down into it
  let body = mix(dusk, mix(graze, H('#5A4FA6'), H('#2A1640')), mix(graze, H('#2E55B4'), H('#0C1636')));
  let em = mix(1, body, H('#000000'), 'ADD');
  const line = mix(dusk, H('#FFE9C6'), H('#DCEBFF'));
  const plus = (c, f, k) => mix(mul(f, k), c, line, 'ADD');
  // long lazy light bands on the ruffled patches: flat drawn shapes, not noise
  const band = mul(step(.018, .03, sy), amp, .16); em = plus(em, band, 1);
  if (crest) { em = plus(em, crest, .42); }
  // 5. contact line round the moon, two thin rings breathing outwards
  if (set === 'paddy') { const cx = sub(x, g('w_cx')), cy = sub(y, g('w_cy')), r = m('SQRT', add(mul(cx, cx), mul(cy, cy))), wob = mul(.07, sin(add(mul(m('ARCTAN2', cy, cx), 7), mul(t, 1.3)))), d = add(sub(r, g('w_cr')), wob);
    const br = mul(.10, sin(mul(t, TAU / 2.6))); const l1 = mul(step(-.02, .02, d), step(.15, .09, d)), d2 = sub(d, add(.42, br)), l2 = mul(step(-.02, .01, d2), step(.09, .05, d2), .55); em = plus(em, mul(add(l1, l2), g('w_contact')), .8);
    // shallow, muddy foot of the road bank with a lapping light edge
    const ds = add(sub(y, 2.78), mul(.09, sin(add(mul(x, 1.7), mul(t, .5)))), mul(.05, sin(add(mul(x, 4.1), mul(t, -.8)))), mul(.04, sin(mul(t, 1.7)))); const sh = step(.75, .0, ds); em = mix(mul(sh, .55), em, mix(dusk, H('#8A5270'), H('#34407E'))); em = plus(em, mul(step(.0, .03, ds), step(.10, .06, ds)), .7); }
  // 6. glitter: twinkling dashes on the path between the eye and the light
  const sd = o.sun || [0, .985, .17];
  const neg = n('ShaderNodeVectorMath'); neg.operation = 'SCALE'; nt.links.new(I, neg.inputs[0]); neg.inputs.get('Scale').default_value = -1; const refl = vec('REFLECT', neg.outputs.get('Vector'), xyz(0, 0, 1));
  const [rx, ry] = sep(refl), side = m('ABSOLUTE', sub(m('DIVIDE', rx, m('MAXIMUM', ry, .05)), sd[0] / sd[1])), path = step(.30, .02, side);
  const spark = (sc, sp, r0, seed) => { const vo = n('ShaderNodeTexVoronoi', { voronoi_dimensions: '2D', feature: 'F1' }); nt.links.new(xyz(add(mul(x, sc), seed, mul(t, .05)), mul(y, sc * .55), 0), vo.inputs.get('Vector')); vo.inputs.get('Scale').default_value = 1; const [a, b] = sep(vo.outputs.get('Color'));
    const pulse = step(.55, 1, sin(add(mul(t, sp), mul(a, TAU)))), keep = step(.45, .5, add(mul(b, .75), mul(path, .4))); return mul(step(r0, r0 * .55, m('DIVIDE', vo.outputs.get('Distance'), m('MAXIMUM', pulse, .05))), pulse, keep); };
  const far = step(70 * big, 25 * big, dist); em = plus(em, mul(add(spark(2.1 / big, 3.4, .16, 3.3), spark(4.4 / big, 4.6, .15, 11.7)), path, far), 1.5);
  const e = n('ShaderNodeEmission'); nt.links.new(em, e.inputs.get('Color'));
  const sum = n('ShaderNodeAddShader'); nt.links.new(gl.outputs.get('BSDF'), sum.inputs[0]); nt.links.new(e.outputs.get('Emission'), sum.inputs[1]);
  const out = n('ShaderNodeOutputMaterial'); nt.links.new(sum.outputs[0], out.inputs.get('Surface')); return mat;
}

export async function build(K, opts = {}) {
  const set = opts.set || 'paddy', S = K.scene(), root = K.empty('water');
  const z = opts.z ?? (set === 'hill' ? -25 : set === 'village' ? 0.012 : 0);
  const C = K.story.CUES, F = K.story.fr;
  sceneFloat(K, 'w_frame', [[1, 1], [1200, 1200]]);
  if (set === 'paddy') { sceneFloat(K, 'w_cx', [[1, 0]]); sceneFloat(K, 'w_cy', [[1, 9]]); sceneFloat(K, 'w_cr', [[1, 2.5]]);
    sceneFloat(K, 'w_rings', [[1, 1], [576, 1], [600, 0]]); sceneFloat(K, 'w_contact', [[1, 1], [F(C.rope_snap), 1], [F(C.plop), 0]]); }
  const mat = material(K, set, opts);
  // surface
  if (set === 'village' && !opts.rects) { const spots = [[-1.1, 6, 1.0, .55], [1.3, 12, .8, .7], [-.6, 19, 1.3, .5], [1.2, 27, .9, .8], [-1.3, 34, .8, .6], [.4, 43, 1.2, .6]];
    spots.forEach(([cx, cy, a, b], q) => { const v = []; for (let i = 0; i < 40; i++) { const u = i / 40 * TAU, r = 1 + .16 * Math.sin(3 * u + q) + .10 * Math.sin(5 * u + q * 2.3); v.push([cx + a * r * Math.cos(u), cy + b * r * Math.sin(u) * 1.6, z]); } K.mesh(`waterPuddle${q}`, v, [v.map((_, i) => i)], mat, root, false); }); }
  else { const R = opts.rects || (set === 'hill' ? [[-260, 24, 260, 420]] : [[-90, 2.6, 90, 90]]); const v = [], f = []; for (const [x0, y0, x1, y1] of R) { const b = v.length; v.push([x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]); f.push([b, b + 1, b + 2, b + 3]); } K.mesh('waterSurface', v, f, mat, root, false); }
  // the mirror itself
  let probe = null;
  const lp = K.D.lightprobes.new('waterMirror', 'PLANE'); probe = K.link(K.D.objects.new('waterMirror', lp), root);
  if (set === 'hill') { probe.location = [0, 222, z]; probe.scale = [262, 200, 1]; } else if (set === 'village') { probe.location = [0, 26, z]; probe.scale = [4, 28, 1]; } else { probe.location = [0, 46, z]; probe.scale = [92, 45, 1]; }
  const ev = S.eevee; ev.use_raytracing = true; try { ev.ray_tracing_method = 'SCREEN'; const q = ev.ray_tracing_options; q.resolution_scale = '1'; q.trace_max_roughness = 0.2; q.use_denoise = false; q.screen_trace_quality = 0.5; } catch (e) { K.problems.push('water rt: ' + e.message); }
  if (set === 'paddy' && opts.bank !== false) bank(K, root);
  if (set === 'paddy' && opts.weed !== false) weed(K, root);
  if (set === 'paddy' && opts.stars !== false) stars(K, root);
  const contact = (f, x, y, r, a) => { for (const [k, v] of [['w_cx', x], ['w_cy', y], ['w_cr', r], ['w_contact', a]]) { S[k] = v; S.keyframe_insert(`["${k}"]`, { frame: f }); } };
  if (opts.preview) await preview(K, root, opts);
  return { root, mat, probe, contact };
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
  const disc = (name, m, r, notch) => { const v = [[0, 0, 0]], f = [], q = 14; for (let i = 0; i <= q; i++) { const a = notch + (TAU - 2 * notch) * i / q; v.push([r * Math.cos(a), r * Math.sin(a), 0]); } for (let i = 1; i <= q; i++) f.push([0, i, i + 1]); const ob = K.mesh(name, v, f, m, null, false); const me = ob.data; K.D.objects.remove(ob); return me; };
  const A = [disc('padA', K.toon('leaf', { name: 'padLeaf', at: .2 }), .15, .25), disc('padB', K.toon('rice', { name: 'padRice', at: .2 }), .11, .2), disc('petal', K.toon(['#FFC4D0', '#F28FB4'], { name: 'padPetal', at: .2 }), .06, .5)];
  const groups = [0, 1, 2, 3].map(i => { const e = K.empty('waterDrift' + i, root); K.key(e, 'location', [[1, [0, 0, .012]], [300, [.5 * (i % 2 ? -1 : 1), .12 * (i - 1.5), .012]], [600, [0, 0, .012]]]); return e; });
  const spots = [[-5.4, 3.5], [-3.7, 3.2], [3.6, 3.4], [5.2, 4.1], [6.9, 5.8], [-6.8, 6.2], [2.2, 3.1], [-7.6, 9.5], [7.7, 11]]; let q = 0;
  spots.forEach(([cx, cy], s) => { const k = 5 + Math.floor(rnd(s, 1) * 7); for (let i = 0; i < k; i++, q++) { const a = rnd(q, 2) * TAU, r = Math.sqrt(rnd(q, 3)) * .85; const ob = K.link(K.D.objects.new('waterPad' + q, A[rnd(q, 4) < .5 ? 0 : rnd(q, 4) < .85 ? 1 : 2]), groups[s % 4]); ob.location = [cx + r * Math.cos(a) * 1.4, Math.max(3.0, cy + r * Math.sin(a) * .7), 0]; ob.rotation_euler = [0, 0, rnd(q, 5) * TAU]; const sc = .7 + rnd(q, 6) * .8; ob.scale = [sc, sc, 1]; } });
}

// A handful of four-point sparkles that pop on the glitter path.
function stars(K, root) {
  const v = [[0, 0, 0]], f = []; for (let i = 0; i < 16; i++) { const a = i / 16 * TAU, r = i % 4 === 0 ? (i % 8 === 0 ? .55 : 1) : i % 2 ? .13 : .1; v.push([r * Math.cos(a), 0, r * Math.sin(a)]); } for (let i = 1; i <= 16; i++) f.push([0, i, i % 16 + 1]);
  const mat = K.glowMat('#FFF6DA', 1.25, 'waterStar'); const base = K.mesh('waterStarMesh', v, f, mat, null, false), me = base.data; K.D.objects.remove(base);
  for (let i = 0; i < 22; i++) { const ob = K.link(K.D.objects.new('waterStar' + i, me), root); const y = 5 + 26 * Math.pow(rnd(i, 1), 1.3); let x = (rnd(i, 2) - .5) * (3 + y * .75); if (Math.hypot(x, y - 9) < 3.3) x += x < 0 ? -3.2 : 3.2; ob.location = [x, y, .10]; ob.hide_probe_plane = true;
    const s = .10 + y * .009, rows = [], per = 60 + Math.floor(rnd(i, 3) * 50); let f0 = 1 - Math.floor(rnd(i, 4) * per); for (; f0 < 600; f0 += per) rows.push([f0, [0, 0, 0]], [f0 + 5, [s, s, s]], [f0 + 9, [s * .7, s * .7, s * .7]], [f0 + 16, [0, 0, 0]]); K.key(ob, 'scale', rows); }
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
  if (o.test) await test(K);
  const mk = K.mesh('pvFrame', [[-4.45, 6, 2], [4.45, 6, 2]], [], null, root, false); mk.location = o.at || [0, 0, 0];
}

async function test(K) {
  const S = K.scene(), D = K.D, say = x => K.problems.push('T ' + x), ev = S.eevee; S.frame_set(60);
  say(`rt=${ev.use_raytracing} method=${ev.ray_tracing_method} scale=${ev.ray_tracing_options.resolution_scale} engine=${S.render.engine}`);
  try { const d = await ba.schema.describe({ id: 'LightProbePlane' }); say(JSON.stringify(d).slice(0, 1500)); } catch (e) { say(e.message); }
  try { const d = await ba.schema.describe({ id: 'SceneEEVEE' }); say(JSON.stringify((d.properties || d.props || []).map?.(p => p.name || p.identifier) || d).slice(0, 1500)); } catch (e) { say(e.message); }
  K.camera([0, -8, 2.35], [0, 6, 2], 28); K.bpy.context.view_layer.update();
  const shot = async (n, x = {}) => { try { const r = await ba.render.frame({ path: `look/water/t_${Date.now() % 1e6}_${n}.png`, percentage: 25, samples: 8, height: 1080, ...x }); say(`${n} ${r.path} ${r.render_ms} ${JSON.stringify(r.warnings || '')}`); } catch (e) { say(n + ' ' + e.message.slice(0, 300)); } };
  await shot('asis'); await shot('full', { preset: 'eevee_full' });
  const lp = D.objects.get('waterMirror'); lp.data.clip_end = 4000; try { lp.data.influence_distance = 1; } catch (e) { say(e.message); } await shot('clip');
  const m = D.materials.new('tGloss'); m.use_nodes = true; const nt = m.node_tree; nt.nodes.clear(); const gl = nt.nodes.new('ShaderNodeBsdfAnisotropic'), out = nt.nodes.new('ShaderNodeOutputMaterial'); gl.inputs.get('Roughness').default_value = 0.05; nt.links.new(gl.outputs.get('BSDF'), out.inputs.get('Surface')); const w = D.objects.get('waterSurface'), old = w.data.materials[0]; w.data.materials[0] = m; await shot('plain');
  lp.hide_render = true; await shot('noprobe'); ev.ray_tracing_method = 'PROBE'; await shot('probe'); w.data.materials[0] = old; lp.hide_render = false; ev.ray_tracing_method = 'SCREEN';
}
