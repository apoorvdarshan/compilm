// THE moon: big soft sleepy baby. Radius 3, origin at the centre, face towards -Y, top +Z.
// L = the moon's own left (+X, the cheek that lies in the water when asleep), R = -X.
// build(K, opts): bubble (drool bubble + breathing in time with CUES.snore_*), breathe, halo, light, tie [x,y,z] direction,
//   face {...} start values, sheet (preview: a grid of expressions).
// face(frame, {lidL, lidR, mouth, smile, puff, brow, blush, lookX, lookY}): missing values keep the last ones. brow -1 grumpy .. 1 raised.
// squash(frame, z, roll = 0): volume kept; roll = the root's rotation about Y when the squash should be along WORLD up.
// extras: bubble(frame, 0..1), breathe(frame, 0..1), surface(az, el, lift) -> local point on the skin (degrees).
const R = 3, SZ = 0.94, RAD = Math.PI / 180;
const dir = (az, el) => [Math.sin(az * RAD) * Math.cos(el * RAD), -Math.cos(az * RAD) * Math.cos(el * RAD), Math.sin(el * RAD)];
const chub = z => 1 + 0.035 * Math.exp(-(((z + 0.9) / 1.2) ** 2)); // a little wider at the cheeks: a baby, not a ball
const at = (az, el, lift = 0) => { const d = dir(az, el), z = d[2] * R * SZ, w = chub(z); return [d[0] * (R * w + lift), d[1] * (R * w + lift), d[2] * (R + lift) * SZ]; };
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const ss = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const ASLEEP = { lidL: 1, lidR: 1, mouth: 0.1, smile: 0.35, puff: 0.1, brow: 0, blush: 0.75, lookX: 0, lookY: 0 };
// azimuth, elevation, angular radius (degrees)
const CRATERS = [[27, 50, 12], [-6, 62, 6.5], [-46, 38, 8.5], [62, 14, 7], [-24, -56, 7], [-74, -8, 11], [100, 44, 14], [150, 5, 18], [-130, 35, 15], [-160, -30, 11], [95, -35, 10], [180, 62, 9]];

// lid = true: the same skin without craters, a breath warmer, for the eyelids
function skin(K, lid = false) {
  const name = lid ? 'moon_lid' : 'moon_skin', had = K.D.materials.get(name); if (had) return had;
  const hex = K.hex;
  const m = K.toon('moon', { name, soft: 0.17, at: 0.34, rim: lid ? 0 : 0.28, rimColor: '#FFB27E', nightTint: 0.1, color: nt => {
    if (lid) return [hex('#FFEEBC'), hex('#FFCC9C')];
    const n = t => nt.nodes.new(t), L = (a, b) => nt.links.new(a, b);
    const tc = n('ShaderNodeTexCoord'), mp = n('ShaderNodeVectorMath'); mp.operation = 'MULTIPLY_ADD'; L(tc.outputs.get('Generated'), mp.inputs[0]); mp.inputs[1].default_value = [2, 2, 2]; mp.inputs[2].default_value = [-1, -1, -1];
    const nn = n('ShaderNodeVectorMath'); nn.operation = 'NORMALIZE'; L(mp.outputs.get('Vector'), nn.inputs[0]); const P = nn.outputs.get('Vector');
    const disc = (d, a, soft) => { const v = n('ShaderNodeVectorMath'); v.operation = 'DOT_PRODUCT'; L(P, v.inputs[0]); v.inputs[1].default_value = d;
      const r = n('ShaderNodeMapRange'); r.interpolation_type = 'SMOOTHSTEP'; L(v.outputs.get('Value'), r.inputs.get('Value')); r.inputs.get('From Min').default_value = Math.cos((a + soft) * RAD); r.inputs.get('From Max').default_value = Math.cos((a - soft) * RAD); return r.outputs.get('Result'); };
    const math = (op, a, b) => { const k = n('ShaderNodeMath'); k.operation = op; [a, b].forEach((v, i) => { if (v && v.node) L(v, k.inputs[i]); else if (v !== undefined) k.inputs[i].default_value = v; }); return k.outputs.get('Value'); };
    let floor = null, cres = null;
    for (const [az, el, a] of CRATERS) { const o = disc(dir(az, el), a, 0.5), i = disc(dir(az + a * 0.26, el - a * 0.3), a * 0.98, 0.5); const c = math('SUBTRACT', o, math('MULTIPLY', o, i)); floor = floor ? math('MAXIMUM', floor, o) : o; cres = cres ? math('MAXIMUM', cres, c) : c; }
    const at_ = n('ShaderNodeAttribute'); at_.attribute_type = 'OBJECT'; at_.attribute_name = 'blush';
    const bl = math('MULTIPLY', math('MAXIMUM', disc(dir(43, -22), 9.5, 4.5), disc(dir(-43, -22), 9.5, 4.5)), at_.outputs.get('Fac'));
    const stack = (base, f, c, b) => K.mixRGB(nt, 'MIX', bl, K.mixRGB(nt, 'MIX', cres, K.mixRGB(nt, 'MIX', floor, hex(base), hex(f)), hex(c)), hex(b));
    return [stack('#FFF3CB', '#FFE3A6', '#F9C98B', '#FF9C90'), stack('#FFD0A0', '#F9BA8C', '#E99F82', '#F98484')];
  } });
  // global glow lifts the whole skin towards warm white and makes it emit
  const nt = m.node_tree, em = Array.from(nt.nodes).find(x => x.bl_idname === 'ShaderNodeEmission'), src = em.inputs.get('Color').links[0].from_socket;
  const g = K.globalNode(nt, 'glow'); const mr = nt.nodes.new('ShaderNodeMapRange'); nt.links.new(g, mr.inputs.get('Value')); mr.inputs.get('From Min').default_value = 0; mr.inputs.get('To Max').default_value = 0.5;
  const lift = K.mixRGB(nt, 'MIX', mr.outputs.get('Result'), src, hex('#FFF7E2')); nt.links.remove(em.inputs.get('Color').links[0]); nt.links.new(lift, em.inputs.get('Color'));
  const st = nt.nodes.new('ShaderNodeMapRange'); nt.links.new(g, st.inputs.get('Value')); st.inputs.get('To Min').default_value = 1.02; st.inputs.get('To Max').default_value = 1.16; nt.links.new(st.outputs.get('Result'), em.inputs.get('Strength'));
  return m;
}

function haloMat(K, Rh) {
  const had = K.D.materials.get('moon_halo'); if (had) return had;
  const m = K.D.materials.new('moon_halo'); m.use_nodes = true; m.surface_render_method = 'BLENDED'; m.use_backface_culling = true; const nt = m.node_tree; nt.nodes.clear();
  const n = t => nt.nodes.new(t), L = (a, b) => nt.links.new(a, b), math = (op, a, b) => { const k = n('ShaderNodeMath'); k.operation = op; [a, b].forEach((v, i) => { if (v && v.node) L(v, k.inputs[i]); else if (v !== undefined) k.inputs[i].default_value = v; }); return k.outputs.get('Value'); };
  const lw = n('ShaderNodeLayerWeight'); lw.inputs.get('Blend').default_value = 0.5; const c = math('SUBTRACT', 1, lw.outputs.get('Facing'));
  const b = math('SQRT', math('MAXIMUM', math('SUBTRACT', 1, math('MULTIPLY', c, c)), 0)); // how far the sight line passes from the centre, 0..1
  const r = n('ShaderNodeMapRange'); L(b, r.inputs.get('Value')); r.inputs.get('From Min').default_value = R / Rh; r.inputs.get('From Max').default_value = 1; r.inputs.get('To Min').default_value = 1; r.inputs.get('To Max').default_value = 0;
  const a = math('POWER', r.outputs.get('Result'), 2.4), g = K.globalNode(nt, 'glow');
  const e = n('ShaderNodeEmission'); L(K.mixRGB(nt, 'MIX', K.globalNode(nt, 'dusk'), K.hex('#FFD9A0'), K.hex('#C9DBFF')), e.inputs.get('Color')); L(math('MULTIPLY', a, math('MULTIPLY', math('POWER', g, 0.7), 0.72)), e.inputs.get('Strength'));
  const t = n('ShaderNodeBsdfTransparent'), add = n('ShaderNodeAddShader'), out = n('ShaderNodeOutputMaterial'); L(t.outputs.get('BSDF'), add.inputs[0]); L(e.outputs.get('Emission'), add.inputs[1]); L(add.outputs.get('Shader'), out.inputs.get('Surface')); return m;
}

function bubbleMat(K) {
  const had = K.D.materials.get('moon_bubble'); if (had) return had;
  const m = K.D.materials.new('moon_bubble'); m.use_nodes = true; m.surface_render_method = 'BLENDED'; m.use_backface_culling = true; const nt = m.node_tree; nt.nodes.clear(); const n = t => nt.nodes.new(t), L = (a, b) => nt.links.new(a, b);
  const lw = n('ShaderNodeLayerWeight'); lw.inputs.get('Blend').default_value = 0.4; const r = n('ShaderNodeMapRange'); L(lw.outputs.get('Facing'), r.inputs.get('Value')); r.inputs.get('From Min').default_value = 0.35; r.inputs.get('From Max').default_value = 0.8; r.inputs.get('To Min').default_value = 0.3; r.inputs.get('To Max').default_value = 0.95;
  const e = n('ShaderNodeEmission'); L(K.mixRGB(nt, 'MIX', r.outputs.get('Result'), K.hex('#9FE3FF'), K.hex('#F2FCFF')), e.inputs.get('Color'));
  const t = n('ShaderNodeBsdfTransparent'), mx = n('ShaderNodeMixShader'), out = n('ShaderNodeOutputMaterial'); L(r.outputs.get('Result'), mx.inputs[0]); L(t.outputs.get('BSDF'), mx.inputs[1]); L(e.outputs.get('Emission'), mx.inputs[2]); L(mx.outputs.get('Shader'), out.inputs.get('Surface')); return m;
}

function one(K, opts = {}) {
  const { D } = K, root = K.empty('moon'), sqA = K.empty('moon_sqA', root), sqS = K.empty('moon_sqS', sqA), bodyG = K.empty('moon_body_grp', sqS);
  const line = K.glowMat('#5A2F5E', 1, 'moon_line'), lidMat = skin(K, true);
  const shapeKeys = (ob, defs) => { ob.shape_key_add({ name: 'Basis' }); const n = ob.data.vertices.length, base = new Float32Array(n * 3); ob.data.vertices.foreach_get('co', base); const out = {};
    for (const [name, fn] of Object.entries(defs)) { const kb = ob.shape_key_add({ name }), co = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const p = fn([base[i * 3], base[i * 3 + 1], base[i * 3 + 2]], i); co.set(p, i * 3); } kb.data.foreach_set('co', co); kb.slider_min = -2; kb.slider_max = 2; kb.value = 0; out[name] = kb; } return out; };

  // --- body: one soft ball that can puff, yawn and breathe
  const body = K.sphere('moon_body', R, skin(K), bodyG, 128, 80, [1, 1, SZ]); body['blush'] = 0.5; body['blush'] = 0.75;
  { const n = body.data.vertices.length, co = new Float32Array(n * 3); body.data.vertices.foreach_get('co', co); for (let i = 0; i < n; i++) { const w = chub(co[i * 3 + 2]); co[i * 3] *= w; co[i * 3 + 1] *= w; } body.data.vertices.foreach_set('co', co); }
  const bulge = (p, d, w) => { const l = Math.hypot(...p) || 1, c = (p[0] * d[0] + p[1] * d[1] + p[2] * d[2]) / l; return Math.exp(-(1 - c) / (1 - Math.cos(w * RAD))); };
  const chL = dir(46, -25), chR = dir(-46, -25);
  const bk = shapeKeys(body, {
    puff: p => { const k = 1 + 0.105 * (bulge(p, chL, 20) + bulge(p, chR, 20)); return [p[0] * k, p[1] * k, p[2] * k]; },
    yawn: p => { const t = ss(0.2, -2.6, p[2]), u = ss(0.6, 2.8, p[2]); return [p[0] * (1 - 0.05 * t), p[1] * (1 - 0.03 * t) - 0.12 * t, p[2] - 0.5 * t + 0.1 * u]; },
    breath: p => { const t = 0.5 + 0.5 * Math.sin((p[2] / R) * 1.4); return [p[0] * (1 + 0.03 * t), p[1] * (1 + 0.03 * t), p[2] * (1 + 0.02 * t)]; },
  });
  K.ink(body, 0.04, '#7C4470');

  // --- things that slide on the skin: drawn in the face plane, then projected from inside so they always hug it
  const hug = (ob, lift) => { const s = ob.modifiers.new('hug', 'SHRINKWRAP'); s.target = body; s.wrap_method = 'PROJECT'; s.wrap_mode = 'ABOVE_SURFACE'; s.use_project_y = true; s.use_project_x = false; s.use_project_z = false; s.use_negative_direction = true; s.use_positive_direction = false; s.offset = lift; return ob; };
  const N = 56, MZ = -0.98, loop = Array.from({ length: N }, (_, i) => 2 * Math.PI * i / N);
  // mouth outline for angle a, inset q (1 = the edge, 0 = the middle), grown by t
  const mouthPt = (a, o, s, q = 1, t = 0) => { const cx = Math.cos(a), sy = Math.sin(a), w0 = 0.27 + 0.13 * Math.max(0, s), x0 = w0 * cx * q, z0 = MZ + s * 0.17 * ((x0 / 0.3) ** 2 - 0.45);
    const x1 = 0.86 * cx * (1 - 0.14 * sy) * q, z1 = -1.5 + (sy > 0 ? 0.72 : 0.9) * sy * q; return [lerp(x0, x1, o) + t * cx, 0, lerp(z0, z1, o) + t * sy]; };
  const tonguePt = (a, o, s, q = 1) => { const c = mouthPt(a, 0, s, 0.7 * q), cx = Math.cos(a), sy = Math.sin(a), hump = sy > 0 ? 0.34 + 0.1 * Math.cos(2 * a) : 0.36; return [lerp(c[0], 0.57 * cx * q, o), 0, lerp(c[2], -1.95 + hump * sy * q, o)]; };
  const disk = (name, pt, mat, lift, rings = 7) => { const args = [], f = []; for (let r = 1; r <= rings; r++) for (const a of loop) args.push([a, r / rings]); args.push([0, 0]); const c = args.length - 1;
    for (let j = 0; j < N; j++) { const k = (j + 1) % N; f.push([c, j, k]); for (let r = 0; r < rings - 1; r++) f.push([r * N + j, (r + 1) * N + j, (r + 1) * N + k, r * N + k]); }
    const ob = K.mesh(name, args.map(([a, q]) => pt(a, 0, 0, q)), f, mat, bodyG); const ks = shapeKeys(ob, { open: (_, i) => pt(args[i][0], 1, 0, args[i][1]), smile: (_, i) => pt(args[i][0], 0, 1, args[i][1]) }); hug(ob, lift); return ks; };
  const ringArgs = [], ringF = []; for (let r = 0; r < 3; r++) for (const a of loop) ringArgs.push([a, r === 0 ? 0.96 : 1, [0, 0, 0.07][r]]);
  for (let r = 0; r < 2; r++) for (let j = 0; j < N; j++) ringF.push([r * N + j, (r + 1) * N + j, (r + 1) * N + (j + 1) % N, r * N + (j + 1) % N]);
  const lips = K.mesh('moon_lips', ringArgs.map(([a, q, t]) => mouthPt(a, 0, 0, q, t)), ringF, line, bodyG), lk = shapeKeys(lips, { open: (_, i) => mouthPt(ringArgs[i][0], 1, 0, ringArgs[i][1], ringArgs[i][2]), smile: (_, i) => mouthPt(ringArgs[i][0], 0, 1, ringArgs[i][1], ringArgs[i][2]) }); hug(lips, 0.03);
  const mouthKeys = [lk, disk('moon_mouth', mouthPt, K.glowMat('#7E2550', 1, 'moon_mouth_in'), 0.022), disk('moon_tongue', tonguePt, K.glowMat('#FF7F86', 1, 'moon_tongue'), 0.034, 5)];

  // --- nose: a tiny button
  const nose = K.sphere('moon_nose', 0.15, K.toon(['#FFD6A0', '#F29A80'], { name: 'moon_nose', soft: 0.1, rim: 0, nightTint: 0.12 }), bodyG, 24, 14, [1.25, 0.8, 0.9]); nose.location = at(0, -9, 0.02);

  // --- eyes: glossy eyeball, two lids that roll over it, lash line with short lashes
  const taper = (name, pts, rad, mat, parent, prof = t => Math.sin(Math.PI * t) ** 0.5) => { const ob = K.tube(name, pts, rad, mat, parent); ob.data.splines[0].points.foreach_set('radius', pts.map((_, i) => Math.max(0.05, prof(i / (pts.length - 1))))); return ob; };
  const cap = (name, deg, rr, mat, parent, sq = 1) => { const v = [[0, -rr, 0]], f = [], S = 40, Q = 8; for (let q = 1; q <= Q; q++) for (let j = 0; j < S; j++) { const t = deg * RAD * q / Q, a = 2 * Math.PI * j / S; const p = [Math.sin(t) * Math.cos(a) * sq, -Math.cos(t), Math.sin(t) * Math.sin(a)], l = rr / Math.hypot(...p); v.push(p.map(c => c * l)); }
    for (let j = 0; j < S; j++) { const k = (j + 1) % S; f.push([0, 1 + j, 1 + k]); for (let q = 0; q < Q - 1; q++) f.push([1 + q * S + j, 1 + (q + 1) * S + j, 1 + (q + 1) * S + k, 1 + q * S + k]); } return K.mesh(name, v, f, mat, parent); };
  const lune = (name, rr, sgn, mat, parent) => { const v = [], f = [], S = 36, T = 20; for (let t = 0; t <= T; t++) for (let s = 0; s <= S; s++) { const u = 0.01 + (Math.PI - 0.02) * s / S, w = sgn * Math.PI * 0.97 * t / T; v.push([rr * Math.cos(u), -rr * Math.sin(u) * Math.cos(w), rr * Math.sin(u) * Math.sin(w)]); }
    for (let t = 0; t < T; t++) for (let s = 0; s < S; s++) { const a = t * (S + 1) + s, q = [a, a + 1, a + S + 2, a + S + 1]; f.push(sgn > 0 ? q : q.reverse()); } return K.mesh(name, v, f, mat, parent); };
  const EYE = 0.8, eyes = {};
  for (const side of [1, -1]) { const tag = side > 0 ? 'L' : 'R', az = 27 * side, el = 0;
    const g = K.empty('moon_eye' + tag, bodyG); g.location = at(az, el, 0.2 - EYE * 0.56); g.rotation_euler = [-el * RAD, 0, az * RAD]; g.scale = [EYE * 0.94, EYE * 0.56, EYE * 1.08];
    K.sphere('moon_white' + tag, 1, K.toon(['#FFFFFF', '#E6DDFA'], { name: 'moon_white', soft: 0.1, at: 0.2, rim: 0, nightTint: 0.1 }), g, 40, 24);
    const gaze = K.empty('moon_gaze' + tag, g);
    cap('moon_iris' + tag, 52, 1.012, K.glowMat('#3B2157', 1, 'moon_iris'), gaze); const low = cap('moon_iris_low' + tag, 33, 1.02, K.glowMat('#7E5BD6', 1, 'moon_iris_low'), gaze, 1.2); low.rotation_euler = [16 * RAD, 0, 0]; cap('moon_pupil' + tag, 29, 1.028, K.glowMat('#1F1238', 1, 'moon_pupil'), gaze);
    const hl = K.glowMat('#FFFFFF', 1.2, 'moon_hl'), h1 = cap('moon_hlA' + tag, 14, 1.036, hl, g), h2 = cap('moon_hlB' + tag, 7, 1.036, hl, g); h1.rotation_euler = [-20 * RAD, 0, (-17 - az * 0.45) * RAD]; h2.rotation_euler = [17 * RAD, 0, (16 - az * 0.45) * RAD];
    const up = K.empty('moon_lidU' + tag, g), lo = K.empty('moon_lidD' + tag, g);
    lune('moon_lidU_m' + tag, 1.1, 1, lidMat, up); lune('moon_lidD_m' + tag, 1.07, -1, lidMat, lo);
    const arc = (rr, w = 0) => Array.from({ length: 25 }, (_, i) => { const u = 0.3 + (Math.PI - 0.6) * i / 24; return [rr * Math.cos(u), -rr * Math.sin(u) * Math.cos(w), rr * Math.sin(u) * Math.sin(w)]; });
    taper('moon_lashline' + tag, arc(1.12), 0.09, line, up); taper('moon_lowline' + tag, arc(1.075), 0.03, line, lo);
    for (const [k, len] of [[0, 0.3], [1, 0.32], [2, 0.27]]) { const u = side > 0 ? 0.5 + k * 0.38 : Math.PI - 0.5 - k * 0.38, pts = []; for (let i = 0; i <= 7; i++) { const t = i / 7, rr = 1.12 + 0.16 * t, w = -len * t + 0.12 * t * t, uu = u - side * 0.22 * t; pts.push([rr * Math.cos(uu), -rr * Math.sin(uu) * Math.cos(w), rr * Math.sin(uu) * Math.sin(w)]); } taper('moon_lash' + tag + k, pts, 0.055, line, up, t => 1 - 0.85 * t); }
    const tear = K.sphere('moon_tear' + tag, 0.2, K.glowMat('#BFEBFF', 1.05, 'moon_tear'), g, 20, 12, [0.8, 0.9, 1.15]); tear.location = [side * 0.9, -0.72, -0.42]; tear.scale = [0.001, 0.001, 0.001];
    // brow turns about the moon's centre, so it slides on the skin
    const bp = K.empty('moon_browP' + tag, bodyG), bt = K.empty('moon_browT' + tag, bp), b0 = at(az * 0.93, 27, 0.04); bt.location = b0; const bw = [-0.24, -0.16, -0.08, 0, 0.08, 0.16, 0.24].map(x => { const e = dir(az * 0.93 + x / R / RAD, 27 + (0.1 - 0.75 * x * x) * 9), p = e.map((v, i) => v * (R + 0.05) * (i === 2 ? SZ : 1)); return p.map((v, i) => v - b0[i]); });
    taper('moon_brow' + tag, bw, 0.08, K.glowMat('#D27F7C', 1, 'moon_brow'), bt, t => Math.sin(Math.PI * (0.1 + 0.8 * t)) ** 0.6);
    eyes[tag] = { g, side, az, el, up, lo, gaze, tear, bp, bt };
  }

  // --- drool bubble at the low corner of the mouth, grows out of its own pivot
  const bubP = K.empty('moon_bubble_grp', bodyG); bubP.location = [0.44, -2.83, -0.98 * SZ]; bubP.scale = [0.001, 0.001, 0.001];
  if (opts.bubble) { const b = K.sphere('moon_bubble', 0.62, bubbleMat(K), bubP, 40, 24); b.location = [0.34, -0.5, -0.1]; b.visible_shadow = false; const s = cap('moon_bubble_hl', 13, 0.63, K.glowMat('#FFFFFF', 1.2, 'moon_hl'), bubP, 1.3); s.location = [0.34, -0.5, -0.1]; s.rotation_euler = [-0.6, 0, -0.55]; }

  // --- glow: halo shell (only its far side draws, so it always sits behind the ball) and a lamp driven by the global
  if (opts.halo !== false) { const Rh = 5.6, h = K.sphere('moon_halo', Rh, haloMat(K, Rh), root, 64, 40); h.data.flip_normals(); h.visible_shadow = false; }
  if (opts.light !== false) { const l = K.lamp('moon_light', [0, 0, 0], { energy: 150, color: '#FFE9BE', size: 1.5 }, root); l.data.use_shadow = false; const d = l.data.driver_add('energy').driver; d.type = 'SCRIPTED'; const v = d.variables.new(); v.name = 'g'; v.type = 'SINGLE_PROP'; v.targets[0].id_type = 'SCENE'; v.targets[0].id = K.scene(); v.targets[0].data_path = '["glow"]'; d.expression = `${opts.power ?? 1100}*g*g`; }
  const sock = (n, p) => { const e = K.empty(n, bodyG); e.location = p; return e; }, td = opts.tie || [0, -0.25, -1], tl = Math.hypot(...td);
  const sockets = { tie: sock('moon_tie', [td[0] / tl * R, td[1] / tl * R, td[2] / tl * R * SZ]), top: sock('moon_top', [0, 0, R * SZ]) };

  // --- acting
  const cur = { ...ASLEEP };
  const put = (ob, path, v, frame) => { if (path[0] === '[') ob[path.slice(2, -2)] = v; else ob[path] = v; if (frame != null) ob.keyframe_insert(path, { frame }); };
  const face = (frame, f = {}) => { Object.assign(cur, f); const c = cur, o = clamp(c.mouth, 0, 1.15), s = clamp(c.smile, -1, 1), sm = Math.max(0, s), shut = -47 + 32 * ss(0.5, 1, o);
    put(bk.puff, 'value', c.puff, frame); put(bk.yawn, 'value', ss(0.15, 1, o) * Math.max(1, o), frame); put(body, '["blush"]', c.blush, frame);
    for (const k of mouthKeys) { put(k.open, 'value', o, frame); put(k.smile, 'value', s * (1 - 0.6 * o), frame); }
    for (const [tag, e] of Object.entries(eyes)) { const lid = clamp(tag === 'L' ? c.lidL : c.lidR, 0, 1), open = 52 + 8 * Math.max(0, c.brow), lowOpen = -58 + 26 * sm;
      put(e.g, 'location', at(e.az, e.el, 0.2 - EYE * 0.56 + 0.1 * c.puff), frame); put(e.up, 'rotation_euler', [-lerp(open, shut, lid) * RAD, 0, 0], frame); put(e.lo, 'rotation_euler', [-lerp(lowOpen, shut + 1, ss(0.45, 1, lid)) * RAD, 0, 0], frame);
      put(e.gaze, 'rotation_euler', [-(c.lookY * 26 + 2) * RAD, 0, (-e.az * 0.55 + c.lookX * 26) * RAD], frame);
      const t = Math.max(0.001, ss(0.75, 1, o) * lid); put(e.tear, 'scale', [t, t, t], frame);
      put(e.bp, 'rotation_euler', [-(c.brow > 0 ? 6 * c.brow : 7 * c.brow) * RAD - 2 * RAD * ss(0.5, 1, o), 0, 0], frame); put(e.bt, 'rotation_euler', [0, e.side * (c.brow < 0 ? 0.55 : 0.2) * c.brow, 0], frame); }
  };
  const squash = (frame, z, roll = 0) => { const k = 1 / Math.sqrt(z); put(sqA, 'rotation_euler', [0, -roll, 0], frame); put(sqS, 'scale', [k, k, z], frame); put(bodyG, 'rotation_euler', [0, roll, 0], frame); };
  const bubble = (frame, v) => { const s = Math.max(0.001, v); put(bubP, 'scale', [s, s, s], frame); };
  const breathe = (frame, v) => put(bk.breath, 'value', v, frame);
  face(null, opts.face || {});
  if (opts.bubble && opts.bubble !== 'manual') { const [a] = K.story.CUES.snore_in, [b] = K.story.CUES.snore_out, per = K.story.CUES.snore_in[1] - a; for (let i = -1; i < 14; i++) { bubble(K.story.fr(a + i * per + 0.15), 0.95); bubble(K.story.fr(b + i * per - 0.1), 0.34); bubble(K.story.fr(b + i * per + 0.6), 0.8); } }
  if (opts.breathe ?? opts.bubble) { const [a] = K.story.CUES.snore_in, [b] = K.story.CUES.snore_out, per = K.story.CUES.snore_in[1] - a; for (let i = -1; i < 14; i++) { breathe(K.story.fr(a + i * per), 0); breathe(K.story.fr(b + i * per), 1); } }
  return { root, face, squash, bubble, breathe, surface: at, sockets, body };
}

export function build(K, opts = {}) {
  if (!opts.sheet) return one(K, opts);
  if (opts.globals) K.setGlobals(opts.globals); // preview only
  const root = K.empty('moon_sheet'), F = [
    { bubble: true }, { face: { lidL: 1, lidR: 0.35, mouth: 0.05, smile: -0.3, brow: 0.3 } }, { face: { lidL: 1, lidR: 1, mouth: 1, smile: 0, brow: 0.6, puff: 0.2 } },
    { face: { lidL: 0.12, lidR: 0.12, mouth: 0.4, smile: 1, brow: 0.7, blush: 1, lookY: 0.4 } }, { face: { lidL: 0.55, lidR: 0.55, mouth: 0, smile: -0.8, brow: -1 } }, { face: { lidL: 1, lidR: 1, mouth: 0, smile: 1, puff: 1, blush: 1 } }];
  F.forEach((f, i) => { const m = one(K, { ...f, halo: i === 0 }); m.root.parent = root; m.root.location = [(i % 3) * 7, 0, 10 - Math.floor(i / 3) * 7]; });
  return { root };
}
