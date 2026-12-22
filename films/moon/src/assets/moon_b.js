// The moon, rival take: a grumpy baby. The face is flat hand-drawn shapes that hug the ball, and a painted crescent shadow
// travels with it, so it reads as "moon" in any light. All drawn features live in ONE mesh; every expression is a shape key.
//   face(frame, {lidL, lidR 0 open..1 shut, mouth 0..1, smile -1..1, puff 0..1, brow -1 grumpy..0..1 raised, blush 0..1})
//   squash(frame, z): squashes along WORLD up, whatever way the moon is rolled. bubble(frame, 0..1): nose bubble size.
//   lookX / lookY -1..1 move the glints and slide the eyes. breathe(frame, 0..1) swells the ball.
//   opts: bubble (true = breathes with CUES.snore_*, 'manual' = you key it), breathe, halo, light, tie [x,y,z] direction, face (static values), sheet (preview grid), dusk/glow (sheet only)
const R = 3, KEYS = ['lidL', 'lidR', 'mouth', 'smile', 'puff', 'brow', 'blush', 'lookX', 'lookY'], SIGNED = ['smile', 'brow', 'lookX', 'lookY'];
const ASLEEP = { lidL: 1, lidR: 1, mouth: 0.1, smile: -0.35, puff: 0.15, brow: -0.25, blush: 0.6 };
const G = (d2, s) => Math.exp(-d2 / (2 * s * s)), lerp = (a, b, t) => a + (b - a) * t;
const dirOf = (x, z) => { const a = x / R, b = z / R; return [Math.sin(a) * Math.cos(b), -Math.cos(a) * Math.cos(b), Math.sin(b)]; };
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], norm = a => { const l = Math.hypot(...a); return a.map(v => v / l); };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const CHEEK = [dirOf(1.72, -1.0), dirOf(-1.72, -1.0)], NOSE = dirOf(0, -0.52);
// Body surface: a ball with chubby cheeks and a button nose; puff blows the cheeks up.
const rad = (d, puff) => { let r = R; for (const c of CHEEK) { const a = 2 - 2 * dot(d, c); r += 0.15 * G(a, 0.3) + puff * 0.5 * G(a, 0.25); } return r + 0.2 * G(2 - 2 * dot(d, NOSE), 0.075); };
const on = (d, off = 0, puff = 0) => { const r = rad(d, puff) + off; return [d[0] * r * 1.02, d[1] * r, d[2] * r * 0.97]; };

function painter() { // collects grids of points written as functions of the expression state
  const parts = []; let n = 0; const faces = [], mats = [];
  const grid = (fn, nu, nv, mat, off, map) => { const at = n; for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) n++;
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = at + i * (nv + 1) + j; faces.push([a, a + nv + 1, a + nv + 2, a + 1]); mats.push(mat); }
    parts.push({ fn, nu, nv, off, map: map || dirOf }); };
  const disc = (fn, mat, off, o = {}) => grid((u, v, S) => fn(Math.cos(u * 2 * Math.PI) * v, Math.sin(u * 2 * Math.PI) * v, S), o.seg || 36, o.rings || 6, mat, off, o.map);
  const stroke = (line, width, mat, off, o = {}) => grid((u, v, S) => { const t = 0.5 - 0.5 * Math.cos(Math.PI * u), e = 0.004, a = line(Math.max(0, t - e), S), b = line(Math.min(1, t + e), S), c = line(t, S);
    let dx = b[0] - a[0], dz = b[1] - a[1]; const l = Math.hypot(dx, dz) || 1, w = width(t, S) * Math.pow(Math.max(0, 1 - (2 * t - 1) ** 2), o.taper ?? 0.3) * (2 * v - 1); return [c[0] - dz / l * w, c[1] + dx / l * w]; }, o.seg || 28, 4, mat, off, o.map);
  const verts = S => parts.flatMap(p => { const out = []; for (let i = 0; i <= p.nu; i++) for (let j = 0; j <= p.nv; j++) { const q = p.fn(i / p.nu, j / p.nv, S); out.push(on(p.map(q[0], q[1]), p.off + 0.006, S.puff || 0)); } return out; });
  return { grid, disc, stroke, verts, faces, mats };
}

function drawFace() {
  const p = painter(), INK = 0, LID = 1, GLINT = 2, IRIS = 3, MOUTH = 4, TONGUE = 5, BLUSH = 6, HATCH = 7, NOSEC = 8, BROW = 9;
  for (const sg of [1, -1]) {
    const L = S => S[sg > 0 ? 'lidL' : 'lidR'], cx = sg * 1.16, cz = -0.08, h = 0.64, w = 0.54;
    const c = s => Math.sqrt(Math.max(0, 1 - s * s)), shut = s => -0.16 - 0.24 * (1 - s * s);
    const tilt = (s, S) => S.brow * 0.13 * -s * sg, X = (s, S) => cx + lerp(w, 0.62, L(S)) * s;
    const top = (s, S) => lerp(h * c(s), shut(s) + 0.01, L(S)), bot = (s, S) => lerp(-h * c(s), shut(s) - 0.01, L(S));
    const E = (s, t, S) => [X(s, S) + 0.12 * S.lookX, cz + 0.1 * S.lookY + tilt(s, S) + lerp(bot(s, S), top(s, S), t)], phi = u => Math.sin((u - 0.5) * Math.PI);
    // heavy coloured eyelid, eye, inner colour, two glints, then the thick lash line on top
    p.grid((u, v, S) => { const s = phi(u); return [lerp(X(s, S), cx + (w + 0.11) * s, v) + 0.12 * S.lookX, cz + 0.1 * S.lookY + tilt(s, S) + lerp(top(s, S), (h + 0.14) * c(s) - 0.03, v)]; }, 32, 8, LID, 0.012);
    p.grid((u, v, S) => E(phi(u), v, S), 32, 10, INK, 0.02);
    p.disc((a, b, S) => E(0.02 + 0.62 * a, 0.25 + 0.17 * b - 0.05 * (1 - a * a), S), IRIS, 0.028);
    p.disc((a, b, S) => E(-0.26 + 0.33 * a + 0.2 * S.lookX, 0.7 + 0.16 * b + 0.08 * S.lookY, S), GLINT, 0.036);
    p.disc((a, b, S) => E(0.36 + 0.15 * a + 0.2 * S.lookX, 0.36 + 0.075 * b + 0.1 * S.lookY, S), GLINT, 0.036);
    p.stroke((t, S) => { const s = Math.sin((t - 0.5) * Math.PI * 0.98); return E(s, 1, S); }, (t, S) => lerp(0.06, 0.095, L(S)), INK, 0.044, { taper: 0.22, seg: 36 });
    for (const [s0, len, ang] of [[0.72, 0.2, -0.95], [0.97, 0.24, -0.45]]) p.stroke((t, S) => { const s = sg * s0, b = E(s, 1, S), a = lerp(-ang * 0.8, ang, L(S)), l = lerp(0.8, 0.72, L(S)) * len; return [b[0] + sg * Math.cos(a) * l * t, b[1] + Math.sin(a) * l * t + 0.04 * t * t]; }, t => 0.055 * (1.15 - 0.6 * t), INK, 0.044, { seg: 8 });
    // stubby brows, one furrow line each
    p.stroke((t, S) => { const o = t * 2 - 1, b = S.brow; return [sg * (1.0 + 0.32 * o + 0.1 * b), 0.93 + 0.08 * (1 - o * o) + b * (0.2 - 0.2 * o)]; }, () => 0.125, BROW, 0.03, { taper: 0.4 });
    p.stroke((t, S) => [sg * (0.13 + 0.05 * t), 0.72 + (0.12 - 0.12 * S.brow) * (t - 0.3)], (t, S) => 0.008 - 0.036 * S.brow, BROW, 0.03, { seg: 8 });
    // blush: a flat patch with three pencil strokes
    const B = S => 0.6 + 0.6 * S.blush;
    p.disc((a, b, S) => [sg * 1.9 + 0.56 * a * B(S), -1.0 + 0.36 * b * B(S)], BLUSH, 0.014);
    for (const k of [-1, 0, 1]) p.stroke((t, S) => [sg * 1.9 + (k * 0.2 + 0.17 * (t - 0.5)) * B(S), -1.0 + 0.27 * (t - 0.5) * B(S)], (t, S) => 0.03 * B(S), HATCH, 0.022, { seg: 8 });
  }
  p.disc((a, b) => [0.21 * a, -0.52 + 0.155 * b], NOSEC, 0.012); p.disc((a, b) => [-0.06 + 0.055 * a, -0.45 + 0.035 * b], GLINT, 0.02, { seg: 16, rings: 2 });
  // mouth: one line when shut (pout / smile), a huge egg when it yawns, one baby tooth
  const mz = -1.14, rt = s => Math.sqrt(Math.max(0, 1 - s * s)), mid = (s, S) => (0.01 + 0.012 * S.smile) * Math.cos(s * 6) + S.smile * (0.24 * s * s - 0.1) - 0.42 * S.mouth;
  const up = (s, S) => mid(s, S) + S.mouth * 0.78 * rt(s), lo = (s, S) => mid(s, S) - S.mouth * 1.28 * rt(s), MX = (s, S) => (0.38 + 0.12 * S.smile + 0.5 * S.mouth) * s;
  const M = (s, t, S, g = 0) => [MX(s, S) + g * s, mz + lerp(lo(s, S) - g * rt(s), up(s, S) + g * rt(s), t)], ph = u => Math.sin((u - 0.5) * Math.PI);
  p.grid((u, v, S) => M(ph(u), v, S, 0.065), 40, 10, INK, 0.016);
  p.grid((u, v, S) => M(0.985 * ph(u), v, S), 40, 10, MOUTH, 0.026); // zero height when shut, so it vanishes into the line
  p.grid((u, v, S) => { const s = 0.78 * ph(u); return M(s, lerp(0.03, 0.42 - 0.12 * s * s + 0.04 * Math.cos(s * 9), v), S); }, 28, 6, TONGUE, 0.034);
  p.grid((u, v, S) => M(-0.12 + 0.36 * u, lerp(0.985, 0.87 - 0.03 * Math.sin(u * Math.PI), v), S), 8, 4, GLINT, 0.04);
  p.stroke((t, S) => { const o = 2 * t - 1; return [0.16 * o, mz - 0.3 - S.mouth * 1.62 + 0.05 * (1 - o * o) - 0.02 * S.smile]; }, (t, S) => 0.02 - 0.02 * S.smile, BROW, 0.022, { seg: 10 });
  return p;
}

function drawMarks() { // flat craters all round the ball, and a baby curl on the forehead
  const p = painter(), near = (lon, lat) => { const d = dirOf(lon * R, lat * R), e = norm(cross([0, 0, 1], d)).map(v => -v), n = cross(e, d); return (x, z) => norm([0, 1, 2].map(i => d[i] + (-e[i] * x + n[i] * z) / R)); };
  const C = [[-0.62, 0.62, 0.52], [-0.28, 1.0, 0.24], [0.68, 0.7, 0.36], [-1.12, 0.1, 0.4], [1.2, 0.28, 0.55], [-0.98, -0.72, 0.3], [0.5, -0.98, 0.26], [1.35, -0.42, 0.3],
    [2.05, 0.5, 0.62], [2.75, -0.1, 0.8], [2.2, -0.62, 0.42], [-2.5, 0.62, 0.5], [-1.85, 0.35, 0.34], [-2.1, -0.35, 0.66], [-2.95, -0.75, 0.4], [3.05, 0.75, 0.32], [-1.5, -0.95, 0.4]];
  for (const [lon, lat, r] of C) { const map = near(lon, lat), wob = (a, b) => 1 + 0.05 * Math.sin(3 * Math.atan2(b, a) + lon * 7);
    p.disc((a, b) => [r * 1.12 * a * wob(a, b) + r * 0.09, r * 0.94 * b * wob(a, b) - r * 0.1], 0, 0.006, { map }); p.disc((a, b) => [r * 1.08 * a * wob(a, b), r * 0.9 * b * wob(a, b)], 1, 0.011, { map });
    p.grid((u, v) => { const t = lerp(0.18, 1.12, u) * Math.PI, k = lerp(0.98, 0.98 - 0.42 * Math.sin(u * Math.PI), v); return [r * 1.08 * Math.cos(t) * k * wob(Math.cos(t), Math.sin(t)), r * 0.9 * Math.sin(t) * k * wob(Math.cos(t), Math.sin(t))]; }, 28, 4, 2, 0.016, map); }
  p.stroke(t => { const a = 1.2 + t * 8.0, r = 0.05 + 0.44 * t; return [0.1 + r * Math.cos(a), 2.05 + r * Math.sin(a) * 0.95 + 0.5 * t ** 4]; }, t => 0.05 + 0.055 * t, 3, 0.02, { seg: 60 });
  return p;
}

function flat(K, day, night) { const key = `moonb_${day}_${night}`, had = K.D.materials.get(key); if (had) return had; const m = K.D.materials.new(key); m.use_nodes = true; const nt = m.node_tree; nt.nodes.clear();
  const e = nt.nodes.new('ShaderNodeEmission'), o = nt.nodes.new('ShaderNodeOutputMaterial'); nt.links.new(K.mixRGB(nt, 'MIX', K.globalNode(nt, 'dusk'), K.hex(day), K.hex(night)), e.inputs.get('Color')); nt.links.new(e.outputs.get('Emission'), o.inputs.get('Surface')); return m; }

const mathOf = nt => (op, a, b, c) => { const n = nt.nodes.new('ShaderNodeMath'); n.operation = op; [a, b, c].forEach((v, i) => { if (v === undefined) return; if (v && v.node) nt.links.new(v, n.inputs[i]); else n.inputs[i].default_value = v; }); return n.outputs.get('Value'); };
const stepOf = nt => (v, a, b) => { const r = nt.nodes.new('ShaderNodeMapRange'); r.interpolation_type = 'SMOOTHSTEP'; nt.links.new(v, r.inputs.get('Value')); r.inputs.get('From Min').default_value = a; r.inputs.get('From Max').default_value = b; return r.outputs.get('Result'); };

function skin(K) { // self-lit cel ball: painted crescent in two steps + a little of the scene's light + rim
  const had = K.D.materials.get('moonb_skin'); if (had) return had; const m = K.D.materials.new('moonb_skin'); m.use_nodes = true; const nt = m.node_tree; nt.nodes.clear(); const N = t => nt.nodes.new(t), L = (a, b) => nt.links.new(a, b), M = mathOf(nt), step = stepOf(nt);
  const dusk = K.globalNode(nt, 'dusk'), glow = K.globalNode(nt, 'glow'), dn = (a, b) => K.mixRGB(nt, 'MIX', dusk, K.hex(a), K.hex(b));
  const tc = N('ShaderNodeTexCoord'), sx = N('ShaderNodeSeparateXYZ'); L(tc.outputs.get('Object'), sx.inputs.get('Vector')); const x = M('DIVIDE', sx.outputs.get('X'), R), z = M('DIVIDE', sx.outputs.get('Z'), R);
  const away = (cx, cz) => { const a = M('SUBTRACT', x, cx), b = M('SUBTRACT', z, cz); return M('SQRT', M('ADD', M('MULTIPLY', a, a), M('MULTIPLY', b, b))); };
  const c1 = step(away(-0.2, 0.17), 0.985, 1.0), c2 = step(away(-0.1, 0.085), 1.0, 1.015);
  const df = N('ShaderNodeBsdfDiffuse'); df.inputs.get('Color').default_value = [1, 1, 1, 1]; const s2 = N('ShaderNodeShaderToRGB'), bw = N('ShaderNodeRGBToBW'); L(df.outputs.get('BSDF'), s2.inputs.get('Shader')); L(s2.outputs.get('Color'), bw.inputs.get('Color'));
  const dim = M('MULTIPLY', M('SUBTRACT', 1, step(bw.outputs.get('Val'), 0.12, 0.2)), 0.3);
  let c = K.mixRGB(nt, 'MIX', glow, dn('#FFE9AE', '#FFF6D8'), dn('#FFF6CF', '#FFFDF2'));
  c = K.mixRGB(nt, 'MIX', dim, c, dn('#FFC58F', '#C9CEFF')); c = K.mixRGB(nt, 'MIX', c1, c, dn('#FFC387', '#CBD3FF')); c = K.mixRGB(nt, 'MIX', c2, c, dn('#F2948A', '#9DA8F2'));
  const lw = N('ShaderNodeLayerWeight'); lw.inputs.get('Blend').default_value = 0.25; c = K.mixRGB(nt, 'ADD', M('MULTIPLY', step(lw.outputs.get('Facing'), 0.62, 0.8), 0.22), c, dn('#FF9A6A', '#A9C4FF'));
  const e = N('ShaderNodeEmission'), o = N('ShaderNodeOutputMaterial'); L(c, e.inputs.get('Color')); L(e.outputs.get('Emission'), o.inputs.get('Surface')); return m;
}

function haloMat(K, Rh) { // additive glow on the far side of a shell, so it never washes over the face
  const had = K.D.materials.get('moonb_halo'); if (had) return had; const m = K.D.materials.new('moonb_halo'); m.use_nodes = true; m.surface_render_method = 'BLENDED'; m.use_backface_culling = true; const nt = m.node_tree; nt.nodes.clear(); const N = t => nt.nodes.new(t), L = (a, b) => nt.links.new(a, b), M = mathOf(nt), step = stepOf(nt);
  const g = N('ShaderNodeNewGeometry'), d = N('ShaderNodeVectorMath'); d.operation = 'DOT_PRODUCT'; L(g.outputs.get('Normal'), d.inputs[0]); L(g.outputs.get('Incoming'), d.inputs[1]); const cs = M('ABSOLUTE', d.outputs.get('Value')), edge = Math.sqrt(1 - (R / Rh) ** 2);
  const soft = M('POWER', M('MINIMUM', M('DIVIDE', cs, edge), 1), 2.6), ring = step(cs, edge * 0.80, edge * 0.86), a = M('MULTIPLY', M('ADD', M('MULTIPLY', soft, 0.5), M('MULTIPLY', ring, 0.16)), K.globalNode(nt, 'glow'));
  const e = N('ShaderNodeEmission'), t = N('ShaderNodeBsdfTransparent'), add = N('ShaderNodeAddShader'), o = N('ShaderNodeOutputMaterial'); L(K.mixRGB(nt, 'MIX', K.globalNode(nt, 'dusk'), K.hex('#FFD27A'), K.hex('#D9E2FF')), e.inputs.get('Color')); L(a, e.inputs.get('Strength'));
  L(e.outputs.get('Emission'), add.inputs[0]); L(t.outputs.get('BSDF'), add.inputs[1]); L(add.outputs.get('Shader'), o.inputs.get('Surface')); return m;
}

function bubbleMat(K) { const had = K.D.materials.get('moonb_bubble'); if (had) return had; const m = K.D.materials.new('moonb_bubble'); m.use_nodes = true; m.surface_render_method = 'BLENDED'; m.use_backface_culling = true; const nt = m.node_tree; nt.nodes.clear(); const N = t => nt.nodes.new(t), L = (a, b) => nt.links.new(a, b), M = mathOf(nt), step = stepOf(nt);
  const lw = N('ShaderNodeLayerWeight'); lw.inputs.get('Blend').default_value = 0.5; const f = lw.outputs.get('Facing'), ink = step(f, 0.8, 0.84), rim = step(f, 0.5, 0.56);
  const c = K.mixRGB(nt, 'MIX', ink, K.mixRGB(nt, 'MIX', rim, K.hex('#BFEFFF'), K.hex('#6CC8FF')), K.hex('#5A4C9C')), al = M('ADD', 0.42, M('ADD', M('MULTIPLY', rim, 0.35), M('MULTIPLY', ink, 0.35)));
  const e = N('ShaderNodeEmission'), t = N('ShaderNodeBsdfTransparent'), mx = N('ShaderNodeMixShader'), o = N('ShaderNodeOutputMaterial'); L(c, e.inputs.get('Color')); L(al, mx.inputs[0]); L(t.outputs.get('BSDF'), mx.inputs[1]); L(e.outputs.get('Emission'), mx.inputs[2]); L(mx.outputs.get('Shader'), o.inputs.get('Surface')); return m; }

// Shape keys add up in straight lines, but these drawings slide over a ball: without help, lids + puffed cheeks sink into the skin.
// So every pair of moods that misses the surface by over 6 mm gets a corrective key, driven by the product of the two.
function shapeKeys(ob, verts, keys) {
  const flat = S => new Float32Array(verts(S).flat()), P0 = flat({}), one = {}, sg = k => SIGNED.includes(k), quad = [], n = P0.length; ob.shape_key_add({ name: 'Basis', from_mix: false });
  const add = (name, d) => { const kb = ob.shape_key_add({ name, from_mix: false }); kb.data.foreach_set('co', d.map((v, i) => v + P0[i])); return kb; }, big = d => d.reduce((m, v) => Math.max(m, Math.abs(v)), 0) > 0.006;
  for (const k of keys) { const a = flat({ [k]: 1 }), b = sg(k) ? flat({ [k]: -1 }) : flat({ [k]: 0.5 }), d = new Float32Array(n), q = new Float32Array(n);
    for (let i = 0; i < n; i++) { if (sg(k)) { d[i] = (a[i] - b[i]) / 2; q[i] = (a[i] + b[i]) / 2 - P0[i]; } else { d[i] = a[i] - P0[i]; q[i] = b[i] - (a[i] + P0[i]) / 2; } }
    const kb = add(k, d); if (sg(k)) kb.slider_min = -1; one[k] = a; if (big(q)) quad.push([`${k}_bend`, q, sg(k) ? 'a*a' : '4*a*(1-a)', [k]]); }
  keys.forEach((k, i) => keys.slice(i + 1).forEach(l => { const c = flat({ [k]: 1, [l]: 1 }), q = c.map((v, i) => v - one[k][i] - one[l][i] + P0[i]); if (big(q)) quad.push([`${k}_${l}`, q, 'a*b', [k, l]]); }));
  const id = ob.data.shape_keys;
  for (const [name, q, expr, src] of quad) { const kb = add(name, q); kb.slider_min = -1; const d = kb.driver_add('value').driver; d.type = 'SCRIPTED'; src.forEach((k, i) => { const v = d.variables.new(); v.name = 'ab'[i]; v.type = 'SINGLE_PROP'; v.targets[0].id_type = 'KEY'; v.targets[0].id = id; v.targets[0].data_path = `key_blocks["${k}"].value`; }); d.expression = expr; }
  return id;
}
const full = s => { const o = {}; for (const k of KEYS) o[k] = s[k] || 0; return o; };

export async function build(K, opts = {}) {
  if (opts.sheet) return sheet(K, opts);
  const D = K.D, root = K.empty('moonb'), level = K.empty('moonb_level', root), chest = K.empty('moonb_chest', level), turn = K.empty('moonb_turn', chest);
  // level stays upright in the world and carries the squash; turn gives the root's roll back to the ball inside it
  const lim = level.constraints.new('LIMIT_ROTATION'); lim.use_limit_x = lim.use_limit_y = lim.use_limit_z = true; lim.owner_space = 'WORLD';
  const cp = turn.constraints.new('COPY_ROTATION'); cp.target = root; cp.owner_space = 'LOCAL'; cp.target_space = 'WORLD';
  // ball
  const seg = 144, rings = 72, dirs = [[0, 0, 1]], f = [], id = (i, j) => 1 + (i - 1) * seg + (j % seg);
  for (let i = 1; i < rings; i++) for (let j = 0; j < seg; j++) { const a = Math.PI * i / rings, b = 2 * Math.PI * j / seg; dirs.push([Math.sin(a) * Math.cos(b), Math.sin(a) * Math.sin(b), Math.cos(a)]); } dirs.push([0, 0, -1]); const z = dirs.length - 1;
  for (let j = 0; j < seg; j++) { f.push([0, id(1, j), id(1, j + 1)]); f.push([z, id(rings - 1, j + 1), id(rings - 1, j)]); } for (let i = 1; i < rings - 1; i++) for (let j = 0; j < seg; j++) f.push([id(i, j), id(i + 1, j), id(i + 1, j + 1), id(i, j + 1)]);
  const ball = K.mesh('moonb_ball', dirs.map(d => on(d)), f, skin(K), turn), ballKeys = shapeKeys(ball, S => dirs.map(d => on(d, 0, S.puff || 0)), ['puff']); K.ink(ball, 0.045, '#5A3566');
  // drawings
  const put = (name, p, S0, cols) => { const ob = K.mesh(name, p.verts(S0), p.faces, null, turn, false); for (const c of cols) ob.data.materials.append(flat(K, ...c)); ob.data.polygons.foreach_set('material_index', new Int32Array(p.mats)); ob.visible_shadow = false; return ob; };
  put('moonb_marks', drawMarks(), {}, [['#FFFBE2', '#FFFFFF'], ['#FFD79A', '#E3E6FF'], ['#F5AE83', '#B4BCF7'], ['#EE9F78', '#A9B0EE']]);
  const art = drawFace(), face0 = put('moonb_face', art, full({}), [['#3A2450', '#2E2158'], ['#FFCF9A', '#CDD0FB'], ['#FFFFFF', '#FFFFFF'], ['#7D5BE6', '#5E86FF'], ['#8C2B52', '#7A2B63'], ['#FF7F86', '#FF8FA6'], ['#FF9F8C', '#FFB0BC'], ['#F0707A', '#EC83A6'], ['#FF9E7C', '#FFB9B4'], ['#8A4A63', '#5B4A92']]);
  const faceKeys = shapeKeys(face0, S => art.verts(full(S)), KEYS);
  // glow
  const Rh = 4.7, halo = K.sphere('moonb_halo', Rh, haloMat(K, Rh), turn, 64, 32); halo.data.flip_normals(); halo.visible_shadow = false; if (opts.halo === false) halo.hide_render = halo.hide_viewport = true;
  const lamp = K.lamp('moonb_light', [0, 0, 0], { energy: 300, color: '#FFE6B0', size: 2.5 }, turn); lamp.data.use_shadow = false;
  const dr = lamp.data.driver_add('energy').driver; dr.type = 'SCRIPTED'; const va = dr.variables.new(); va.name = 'g'; va.type = 'SINGLE_PROP'; va.targets[0].id_type = 'SCENE'; va.targets[0].id = K.scene(); va.targets[0].data_path = '["glow"]'; dr.expression = opts.light === false ? '0*g' : '900*g';
  // nose bubble, growing from one nostril
  const nose = K.empty('moonb_bubble', turn), at = on(dirOf(-0.17, -0.58), 0.02); nose.location = at; const bd = norm([-0.62, -0.7, -0.3]);
  const bub = K.sphere('moonb_bub', 1, bubbleMat(K), nose, 40, 20); bub.location = bd; bub.visible_shadow = false; const gl = K.sphere('moonb_bubglint', 0.2, flat(K, '#FFFFFF', '#FFFFFF'), bub, 16, 8, [1, 0.25, 0.6]); gl.location = [-0.42, -0.78, 0.42]; gl.rotation_euler = [-0.45, 0.5, -0.5]; gl.visible_shadow = false;
  // sockets
  const tie = K.empty('moonb_tie', turn), top = K.empty('moonb_top', turn); tie.location = on(norm(opts.tie || [0, -0.25, -1])); top.location = on([0, 0, 1]);
  const curve = (idb, path, i) => { idb.animation_data_create(); if (!idb.animation_data.action) idb.animation_data.action = D.actions.new(root.name + '_' + idb.name); const a = idb.animation_data.action; return i === undefined ? a.fcurve_ensure_for_datablock(idb, path) : a.fcurve_ensure_for_datablock(idb, path, { index: i }); };
  const put1 = (idb, path, frame, v, i) => { const fc = curve(idb, path, i), k = fc.keyframe_points.insert(frame, v); k.interpolation = 'BEZIER'; k.handle_left_type = k.handle_right_type = 'AUTO_CLAMPED'; fc.update(); };
  const set = v => { for (const k of KEYS) if (v[k] !== undefined) { faceKeys.key_blocks.get(k).value = v[k]; if (k === 'puff') ballKeys.key_blocks.get(k).value = v[k]; } };
  const face = (frame, v = {}) => { for (const k of KEYS) if (v[k] !== undefined) { put1(faceKeys, `key_blocks["${k}"].value`, frame, v[k]); if (k === 'puff') put1(ballKeys, 'key_blocks["puff"].value', frame, v[k]); } };
  const squash = (frame, s) => { const w = 1 / Math.sqrt(s);[w, w, s].forEach((v, i) => put1(level, 'scale', frame, v, i)); };
  const size = v => Math.max(0.001, 0.62 * v), bubble = (frame, v) => { for (let i = 0; i < 3; i++) put1(nose, 'scale', frame, size(v), i); };
  const breathe = (frame, v) => [1 + 0.012 * v, 1 + 0.012 * v, 1 + 0.035 * v].forEach((x, i) => put1(chest, 'scale', frame, x, i));
  set({ ...ASLEEP, ...(opts.face || {}) }); nose.scale = [0.001, 0.001, 0.001];
  const CU = K.story.CUES, FR = K.story.fr, T0 = CU.snore_in[1] - CU.snore_in[0];
  if (opts.breathe ?? opts.bubble === true) for (let k = -1; k < 14; k++) { breathe(FR(CU.snore_in[0] + k * T0), 0); breathe(FR(CU.snore_out[0] + k * T0), 1); }
  if (opts.bubble && opts.bubble !== 'manual') { if (typeof opts.bubble === 'number') { const s = size(opts.bubble); nose.scale = [s, s, s]; } else { const { CUES, fr } = K.story, T = CUES.snore_in[1] - CUES.snore_in[0]; for (let k = -1; k < 14; k++) { const a = CUES.snore_in[0] + k * T, b = CUES.snore_out[0] + k * T; for (const [t, v] of [[a, 1], [a + 0.9, 0.28], [b, 0.24], [b + 0.5, 0.62], [b + 1.25, 0.96]]) bubble(fr(t), v); } } }
  return { root, face, squash, bubble, breathe, surface: (az, el, lift = 0) => { const a = az * Math.PI / 180, e = el * Math.PI / 180; return on([Math.sin(a) * Math.cos(e), -Math.cos(a) * Math.cos(e), Math.sin(e)], lift); }, body: ball, sockets: { tie, top }, parts: { ball, face: face0, halo, lamp } };
}

const LOOKS = { asleep: ASLEEP, oneEye: { lidL: 0.3, lidR: 1, mouth: 0, smile: -0.8, puff: 0.3, brow: -0.8, blush: 0.5 }, yawn: { lidL: 1, lidR: 1, mouth: 1, smile: 0, puff: 0, brow: 0.7, blush: 0.8 },
  smile: { lidL: 0, lidR: 0, mouth: 0.28, smile: 1, puff: 0.1, brow: 0.6, blush: 1 }, pout: { lidL: 0.42, lidR: 0.42, mouth: 0, smile: -1, puff: 1, brow: -1, blush: 1 }, awake: { lidL: 0.12, lidR: 0.12, mouth: 0.08, smile: 0.2, puff: 0, brow: 0.2, blush: 0.5 } };
async function sheet(K, opts) { // preview only: a grid of moods
  const root = K.empty('moonb_sheet'), names = opts.moods || Object.keys(LOOKS), cols = opts.cols || 3; K.setGlobals({ dusk: opts.dusk ?? 0.1, glow: opts.glow ?? 0.5 });
  for (const [i, n] of names.entries()) { const m = await build(K, { face: LOOKS[n], bubble: n === 'asleep' ? 1 : 0 }); m.root.parent = root; m.root.location = [(i % cols) * 7.6, 0, 5 + (Math.ceil(names.length / cols) - 1 - Math.floor(i / cols)) * 7.6]; if (opts.roll) m.root.rotation_euler = opts.roll; if (opts.squash) m.squash(1, opts.squash); }
  return { root };
}
