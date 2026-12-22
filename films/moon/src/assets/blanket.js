// The pond as a quilt: the moon pulls the water up to its chin. Paddy coordinates, water at z 0, see notes/blanket.md.
// opts: moon [x,y,z], elev (face elevation, degrees), chin (hem latitude below the face, degrees), frames [a,b], demo (pond + moon for previews)
const { sin, cos, abs, min, max, PI, sqrt, floor, round, asin, atan2, exp, hypot } = Math;
const clamp = (x, a = 0, b = 1) => min(b, max(a, x)), sm = x => { x = clamp(x); return x * x * (3 - 2 * x); }, lerp = (a, b, t) => a + (b - a) * t;
const fract = x => x - floor(x), hash = n => fract(sin(n * 127.1 + 311.7) * 43758.5453);
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], sub = (a, b) => add(a, b, -1);
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = a => { const l = hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

// Everything about one blanket. `got` = its objects when they came ready-made out of data/blanket_*.blend, else they are built here (slow).
function core(K, o, got) {
  const { D } = K, C = o.moon || [0, 9, 1.7], R = 3, el = (o.elev ?? 50) * PI / 180, chin = (o.chin ?? 36) * PI / 180, [F0, F1] = o.frames || [301, 420];
  const root = got ? got.root : K.empty('blanket'), F = [0, -cos(el), sin(el)], H = [0, sin(el), cos(el)], TH = 106 * PI / 180, Q = 22, NU = 10, NV = 3.5, NS = NU * Q, NT = NV * Q; // Q (even) grid steps per quilt cell: seams run exactly along triangle edges
  // ---- the surface: s -1..1 across, t 0 (hem at the chin) .. 1 (melts into the pond), p = pull
  const oval = (th, rx, ry, cy) => { const a = th * 0.93, q = 2 / 2.5, x = sin(a), y = cos(a); return [C[0] + rx * Math.sign(x) * abs(x) ** q, C[1] + cy - ry * Math.sign(y) * abs(y) ** q, -0.09]; };
  const puff = (s, t) => { const U = (s + 1) / 2 * NU, V = t * NV, a = fract(U + V), b = fract(U - V + 8); return sm(4 * a * (1 - a)) * sm(4 * b * (1 - b)); /* round valleys: a sharp crease shows every triangle in the reflections */ };
  function skin(s, t, p) {
    const th = s * TH, over = max(0, p - 1), lat = chin - over * 1.25 * cos(th / 2) ** 2, r = R + 0.13;
    const hem = [0, 1, 2].map(i => C[i] + r * (cos(lat) * ((i === 0 ? sin(th) : 0) + cos(th) * F[i]) - sin(lat) * H[i]));
    const base = oval(th, 4.6, 4.5, -1.3), front = max(0, cos(th));
    const f = [0, 1].map(i => lerp(hem[i], base[i], t ** 1.05)); // tummy first, then a long soft slope into the pond
    let z = lerp(hem[2], -0.09, sm(t * 0.94 + 0.03) * 0.8 + t * 0.2) + 0.5 * front * exp(-(((t - 0.3) / 0.19) ** 2));
    z += (0.13 * cos(5.2 * th + 0.7) + 0.07 * cos(9.1 * th - 1.1)) * sin(PI * clamp(t * 1.02)) ** 1.3 * (0.35 + t);
    const flat0 = oval(th, 3.2, 4.0, -0.4), A = add(flat0, sub(base, flat0), t);
    const e = sm(clamp(min(p, 1) * 1.32 - 0.32 * (0.6 * abs(s) + 0.4 * t)));
    let P = [lerp(A[0], f[0], e), lerp(A[1], f[1], e), lerp(-0.09, z, e)];
    const lift = sin(PI * e) * (1 - t) ** 1.4; // the hem swings up and over like a thrown sheet
    P[2] += 1.1 * lift * (0.35 + 0.65 * front); P[1] -= 0.45 * lift; P[0] *= 1 - 0.18 * lift * front;
    P[2] += 0.16 * lift * cos(11 * th); // tension folds while it is being pulled
    const d = sub(P, C), l = hypot(...d); if (l < R + 0.09) P = add(C, d, (R + 0.09) / l);
    return P;
  }
  const W = NT + 1, id = (i, j) => i * W + j;
  // flat arrays all the way: this runs for every pull stage
  const nrm = G => { const out = new Float32Array(G.length); for (let i = 0; i <= NS; i++) for (let j = 0; j <= NT; j++) { const a = id(min(NS, i + 1), j) * 3, b = id(max(0, i - 1), j) * 3, c = id(i, min(NT, j + 1)) * 3, d = id(i, max(0, j - 1)) * 3;
    const ux = G[a] - G[b], uy = G[a + 1] - G[b + 1], uz = G[a + 2] - G[b + 2], vx = G[c] - G[d], vy = G[c + 1] - G[d + 1], vz = G[c + 2] - G[d + 2], x = vy * uz - vz * uy, y = vz * ux - vx * uz, z = vx * uy - vy * ux, l = sqrt(x * x + y * y + z * z) || 1, q = id(i, j) * 3; out[q] = x / l; out[q + 1] = y / l; out[q + 2] = z / l; } return out; };
  function stage(p) { // grid positions and normals, quilted
    const B = new Float32Array((NS + 1) * W * 3); for (let i = 0; i <= NS; i++) for (let j = 0; j <= NT; j++) { const P = skin(i / NS * 2 - 1, j / NT, p), q = id(i, j) * 3; B[q] = P[0]; B[q + 1] = P[1]; B[q + 2] = P[2]; }
    const n0 = nrm(B), k = sm(p * 2.2); for (let q = 0; q < B.length; q++) B[q] += n0[q] * k * PUFF[floor(q / 3)];
    return { B, N: nrm(B), n0 };
  }
  const PS = [0, 0.12, 0.25, 0.38, 0.5, 0.62, 0.75, 0.88, 1, 1.15], LASTI = 8; let ST = null; let PUFF = null; const lump = (s, t) => 0.18 * puff(s, t) * sm((0.93 - t) * 2.8), need = () => { if (ST) return; PUFF = new Float32Array((NS + 1) * W); for (let i = 0; i <= NS; i++) for (let j = 0; j <= NT; j++) PUFF[id(i, j)] = lump(i / NS * 2 - 1, j / NT); ST = PS.map(stage); };
  const wave = (s, t, ph) => 0.035 * sin(PI * clamp(t * 1.1)) * cos(17 * t - 2.2 * abs(s) * 3 - ph), belly = (s, t) => 0.17 * exp(-(((t - 0.27) / 0.22) ** 2) - (s / 0.42) ** 2);
  const at = (G, s, t) => { const x = clamp((s + 1) / 2) * NS, y = clamp(t) * NT, i = min(NS - 1, floor(x)), j = min(NT - 1, floor(y)), u = x - i, v = y - j, a = id(i, j) * 3, b = a + W * 3, wa = (1 - u) * (1 - v), wb = u * (1 - v), wc = (1 - u) * v, wd = u * v;
    return [G[a] * wa + G[b] * wb + G[a + 3] * wc + G[b + 3] * wd, G[a + 1] * wa + G[b + 1] * wb + G[a + 4] * wc + G[b + 4] * wd, G[a + 2] * wa + G[b + 2] * wb + G[a + 5] * wc + G[b + 5] * wd]; };
  // frame on the sheet: position, X along s, Y up towards the hem, Z out. smooth normals (n0) so riders do not jitter over the quilting
  const frameAt = (S, s, t) => { const P = at(S.B, s, t), Z = norm(at(S.n0, s, t)), a = sub(at(S.B, s + 0.02, t), at(S.B, s - 0.02, t)); const Y = norm(cross(Z, a)), X = cross(Y, Z); return { P, X, Y, Z }; };
  // the same frame straight from skin(), for ready-made blankets: a few points instead of ten whole grids
  const spot = (p, s, t) => { s = clamp(s, -1, 1); t = clamp(t); const P = skin(s, t, p), a = sub(skin(min(1, s + 0.015), t, p), skin(max(-1, s - 0.015), t, p)), b = sub(skin(s, min(1, t + 0.012), p), skin(s, max(0, t - 0.012), p)), Z = norm(cross(b, a)), Y = norm(cross(Z, a)); return { P: add(P, Z, sm(p * 2.2) * lump(s, t)), X: cross(Y, Z), Y, Z }; };
  // ---- morphing meshes: every point is glued to the sheet at (s,t) with a local offset; one shape key per pull stage plus travelling ripples and breath
  const morphs = got ? got.morphs : [];
  function morph(name, pts, faces, mat, inkW) {
    const frames = new Map(), frameOf = (S, a) => { if (S !== ST[LASTI]) return frameAt(S, a[0], a[1]); let f = frames.get(a); if (!f) frames.set(a, f = frameAt(S, a[0], a[1])); return f; };
    const lay = (S, extra) => { const out = new Float32Array(pts.length * 3); let q = 0, last = null, fr = null, h = 0;
      for (const g of pts) { if (g.grid !== undefined) { const k = g.grid * 3, e = extra ? extra(g.s, g.t) : 0; out[q++] = S.B[k] + S.N[k] * e; out[q++] = S.B[k + 1] + S.N[k + 1] * e; out[q++] = S.B[k + 2] + S.N[k + 2] * e; continue; }
        if (last !== g.a) { last = g.a; fr = frameOf(S, last); h = extra ? extra(last[0], last[1]) : 0; } const [x, y, z] = g.l, { P, X, Y, Z } = fr; for (let k = 0; k < 3; k++) out[q++] = P[k] + X[k] * x + Y[k] * y + Z[k] * (z + h); } return out; };
    const fin = lay(ST[LASTI]), v = []; for (let i = 0; i < fin.length; i += 3) v.push([fin[i], fin[i + 1], fin[i + 2]]);
    const ob = K.mesh('blanket_' + name, v, faces, mat, root); ob.shape_key_add({ name: 'Basis' });
    const put = (n, co) => { const kb = ob.shape_key_add({ name: n, from_mix: false }); kb.data.foreach_set('co', co); kb.slider_min = -2; kb.slider_max = 2; };
    ST.forEach((S, i) => { if (i !== LASTI) put('p' + i, lay(S)); });
    put('wc', lay(ST[LASTI], (s, t) => wave(s, t, 0))); put('ws', lay(ST[LASTI], (s, t) => wave(s, t, PI / 2))); put('br', lay(ST[LASTI], belly));
    if (inkW) K.ink(ob, inkW); morphs.push(ob); return ob;
  }
  // ---- materials
  const water = () => { const had = D.materials.get('blanket_water'); if (had) return had; const m = D.materials.new('blanket_water'); m.use_nodes = true; const nt = m.node_tree; nt.nodes.clear();
    const n = t => nt.nodes.new(t), L = (a, b) => nt.links.new(a, b), M = (op, a, b, c) => { const x = n('ShaderNodeMath'); x.operation = op; [a, b, c].forEach((v, i) => { if (v === undefined) return; if (v && v.node) L(v, x.inputs[i]); else x.inputs[i].default_value = v; }); return x.outputs.get('Value'); };
    const step = (v, a, b) => { const r = n('ShaderNodeMapRange'); r.interpolation_type = 'SMOOTHSTEP'; L(v, r.inputs.get('Value')); r.inputs.get('From Min').default_value = a; r.inputs.get('From Max').default_value = b; return r.outputs.get('Result'); };
    const ramp = (v, rows) => { const r = n('ShaderNodeValToRGB'), e = r.color_ramp.elements; L(v, r.inputs.get('Fac')); rows.forEach(([p, c], i) => { const x = i < 2 ? e[i] : e.new(p); x.position = p; x.color = K.hex(c); }); return r.outputs.get('Color'); };
    const tc = n('ShaderNodeTexCoord'), refl = tc.outputs.get('Reflection'), sx = n('ShaderNodeSeparateXYZ'); L(refl, sx.inputs.get('Vector'));
    const h = M('MULTIPLY_ADD', sx.outputs.get('Z'), 0.5, 0.5); // 0 straight down, .5 horizon, 1 zenith: a painted sky seen in the sheet
    const eve = ramp(h, [[0, '#1F9FB4'], [1, '#3F7BEA'], [0.4, '#35C3CE'], [0.5, '#FFE9B0'], [0.57, '#FFC08C'], [0.68, '#FF9DB4'], [0.8, '#B58BEE'], [0.91, '#5E8CF2']]);
    const nig = ramp(h, [[0, '#1C4FA8'], [1, '#2F55C8'], [0.4, '#3F8FE0'], [0.5, '#F1F6FF'], [0.6, '#B4D0FF'], [0.78, '#7098F2'], [0.9, '#4168DA']]);
    let c = K.mixRGB(nt, 'MIX', K.globalNode(nt, 'dusk'), eve, nig); c = K.mixRGB(nt, 'MIX', 0.3, c, K.hex('#4FD6E2'));
    const diff = n('ShaderNodeBsdfDiffuse'), s2r = n('ShaderNodeShaderToRGB'), bw = n('ShaderNodeRGBToBW'); L(diff.outputs.get('BSDF'), s2r.inputs.get('Shader')); L(s2r.outputs.get('Color'), bw.inputs.get('Color'));
    const shade = K.mixRGB(nt, 'MULTIPLY', 1, c, K.hex('#A99BEB')); c = K.mixRGB(nt, 'MIX', step(bw.outputs.get('Val'), 0.1, 0.24), shade, c);
    // stitches along the quilting: cream dashes on water
    const uv = n('ShaderNodeSeparateXYZ'); L(tc.outputs.get('UV'), uv.inputs.get('Vector')); const U = M('MULTIPLY', uv.outputs.get('X'), NU), V = M('MULTIPLY', uv.outputs.get('Y'), NV), a = M('ADD', U, V), b = M('ADD', M('SUBTRACT', U, V), 8);
    const seam = (x, y) => { const d = M('ABSOLUTE', M('SUBTRACT', M('FRACT', M('ADD', x, 0.5)), 0.5)); return [M('SUBTRACT', 1, step(d, 0.02, 0.034)), M('SUBTRACT', 1, step(d, 0.03, 0.13)), step(M('ABSOLUTE', M('SUBTRACT', M('FRACT', M('MULTIPLY', y, 4)), 0.5)), 0.2, 0.25)]; };
    const [l1, g1, d1] = seam(a, b), [l2, g2, d2] = seam(b, a); const fade = M('SUBTRACT', 1, step(uv.outputs.get('Y'), 0.56, 0.76));
    c = K.mixRGB(nt, 'MULTIPLY', M('MULTIPLY', M('MULTIPLY', M('MAXIMUM', g1, g2), fade), 0.6), c, K.hex('#6F86E6'));
    c = K.mixRGB(nt, 'MIX', M('MULTIPLY', M('MAXIMUM', M('MULTIPLY', l1, M('SUBTRACT', 1, d1)), M('MULTIPLY', l2, M('SUBTRACT', 1, d2))), fade), c, K.hex('#FFF6DC'));
    // wet highlights: two hard windows of light sliding over every pillow
    const spot = (dir, lo, hi) => { const d = n('ShaderNodeVectorMath'); d.operation = 'DOT_PRODUCT'; L(refl, d.inputs[0]); d.inputs[1].default_value = norm(dir); return step(d.outputs.get('Value'), lo, hi); };
    c = K.mixRGB(nt, 'MIX', M('MAXIMUM', spot([-0.5, 0.5, 0.75], 0.968, 0.976), M('MULTIPLY', spot([0.55, 0.15, 0.8], 0.985, 0.99), 0.8)), c, K.hex('#FFFFFF'));
    // painted ripple lines where the quilt turns back into pond
    const wob = M('MULTIPLY', M('SINE', M('MULTIPLY', uv.outputs.get('X'), 44)), 0.014), y2 = M('ADD', uv.outputs.get('Y'), wob), brk = v => step(M('SINE', M('MULTIPLY_ADD', uv.outputs.get('X'), 31, v)), -0.55, -0.35);
    const line = (at, w, v) => M('MULTIPLY', M('SUBTRACT', 1, step(M('ABSOLUTE', M('SUBTRACT', y2, at)), w * 0.6, w)), brk(v));
    c = K.mixRGB(nt, 'MIX', M('MULTIPLY', M('MAXIMUM', line(0.74, 0.009, 0), M('MAXIMUM', line(0.83, 0.012, 2.1), line(0.91, 0.014, 4))), 0.85), c, K.hex('#F4FBFF'));
    // foam where the sheet leaves the pond
    const g = n('ShaderNodeNewGeometry'), gz = n('ShaderNodeSeparateXYZ'); L(g.outputs.get('Position'), gz.inputs.get('Vector')); c = K.mixRGB(nt, 'MIX', M('SUBTRACT', 1, step(gz.outputs.get('Z'), 0.035, 0.05)), c, K.hex('#F4FBFF'));
    const e = n('ShaderNodeEmission'), out = n('ShaderNodeOutputMaterial'); L(c, e.inputs.get('Color')); L(e.outputs.get('Emission'), out.inputs.get('Surface')); return m; };
  function geometry() { need();
  // ---- sheet
  const pts = [], faces = []; for (let i = 0; i <= NS; i++) for (let j = 0; j <= NT; j++) pts.push({ grid: id(i, j), s: i / NS * 2 - 1, t: j / NT });
  for (let i = 0; i < NS; i++) for (let j = 0; j < NT; j++) { const a = id(i, j), b = id(i, j + 1), c = id(i + 1, j + 1), d = id(i + 1, j); if ((i + j) % 2) faces.push([a, b, d], [b, c, d]); else faces.push([a, b, c], [a, c, d]); }
  const sheet = morph('sheet', pts, faces, water(), 0.03); const uvl = sheet.data.uv_layers.new({ name: 'UVMap' }), uvs = new Float32Array(faces.length * 6); let q = 0; for (const f of faces) for (const v of f) { uvs[q++] = floor(v / W) / NS; uvs[q++] = (v % W) / NT; } uvl.data.foreach_set('uv', uvs);
  // ---- turned-down top sheet: the wave crest as a fat white scalloped hem
  { const v = [], f = [], NX = 231, SC = 21; const LEN = 3.6;
    const prof = w => [[0.14, 0.0], [0.0, -0.03], [-0.13, 0.0], [-0.2, 0.1], [-0.19, 0.23], [-0.08, 0.33], [0.1, 0.36], [w * 0.4, 0.36], [w * 0.65, 0.38], [w * 0.85, 0.36], [w * 0.97, 0.29], [w, 0.2], [w * 0.95, 0.12], [w * 0.8, 0.1]];
    for (let i = 0; i <= NX; i++) { const s = (i / NX * 2 - 1) * 0.995, sc = abs(sin(SC * PI * i / NX)) ** 0.55, w = 0.44 + 0.17 * sc; const top = [s, 0]; prof(w).forEach(([d, n], k) => { v.push({ a: d > 0 ? [s, d / LEN] : top, l: [0, d < 0 ? -d : 0, n * (k > 6 ? 0.62 + 0.38 * sc : 0.9)] }); }); }
    const K1 = 14; for (let i = 0; i < NX; i++) for (let k = 0; k < K1 - 1; k++) f.push([i * K1 + k, i * K1 + k + 1, (i + 1) * K1 + k + 1, (i + 1) * K1 + k]);
    morph('hem', v, f, K.toon(['#FFFFFF', '#B9B6F2'], { name: 'blanket_foam', rim: 0.25, rimColor: '#FFC7A8', at: 0.22 }), 0.028); }
  // ---- lily pads as quilt buttons, two lotus flowers
  const pads = [[5, 2, 0.3], [4, 1, 0.24], [6.5, 1.5, 0.3], [3, 1, 0.24], [7, 1, 0.24], [3.5, 1.5, 0.3], [6, 2, 0.22], [2.5, 1.5, 0.26], [7.5, 1.5, 0.24], [4, 2, 0.24], [5.5, 2.5, 0.24]].map(([u, v, r]) => [u / NU * 2 - 1, v / NV, r]);
  { const v = [], f = []; pads.forEach(([s, t, r], k) => { const a = [s, t], b0 = v.length, rot = hash(k) * 6.28; v.push({ a, l: [0, 0, 0.17] }); for (let ring = 1; ring <= 2; ring++) for (let i = 0; i <= 22; i++) { const g = rot + 0.28 + i / 22 * (2 * PI - 0.56), rr = r * ring / 2; v.push({ a, l: [rr * cos(g), rr * sin(g), 0.17 + 0.03 * (ring - 1)] }); }
      for (let i = 0; i < 22; i++) { f.push([b0, b0 + 1 + i, b0 + 2 + i]); f.push([b0 + 1 + i, b0 + 24 + i, b0 + 25 + i, b0 + 2 + i]); } });
    morph('pads', v, f, K.toon(['#8BE05C', '#2FA57E'], { name: 'blanket_pad', at: 0.2 }), 0.02); }
  { const v = [], f = [], yv = [], yf = []; const blob = (V, Fc, a, c, ax, rx, ry, rz) => { const b0 = V.length, n = 8, m = 5; for (let i = 0; i <= m; i++) for (let j = 0; j < n; j++) { const p = PI * i / m, g = 2 * PI * j / n, x = rx * sin(p) * cos(g), y = ry * sin(p) * sin(g), z = rz * cos(p); V.push({ a, l: [c[0] + ax[0][0] * x + ax[1][0] * y + ax[2][0] * z, c[1] + ax[0][1] * x + ax[1][1] * y + ax[2][1] * z, c[2] + ax[0][2] * x + ax[1][2] * y + ax[2][2] * z] }); }
      for (let i = 0; i < m; i++) for (let j = 0; j < n; j++) Fc.push([b0 + i * n + j, b0 + (i + 1) * n + j, b0 + (i + 1) * n + (j + 1) % n, b0 + i * n + (j + 1) % n]); };
    for (const [pi, k] of [[2, 1.25], [5, 1.05]]) { const a = [pads[pi][0], pads[pi][1]]; for (let r = 0; r < 2; r++) for (let j = 0; j < 7; j++) { const g = (j + r * 0.5) / 7 * 2 * PI, tilt = r ? 1.05 : 0.5, d = [cos(g) * cos(tilt), sin(g) * cos(tilt), sin(tilt)], sd = [-sin(g), cos(g), 0], up = cross(d, sd); blob(v, f, a, [d[0] * 0.13 * k, d[1] * 0.13 * k, 0.2 + d[2] * 0.13 * k], [sd, up, d], 0.065 * k, 0.022 * k, 0.135 * k); }
      blob(yv, yf, a, [0, 0, 0.12 + 0.15 * k], [[1, 0, 0], [0, 1, 0], [0, 0, 1]], 0.05 * k, 0.05 * k, 0.05 * k); }
    morph('lotus', v, f, K.toon(['#FFC4DC', '#F0709F'], { name: 'blanket_lotus', at: 0.2 }), 0.012); morph('lotus_c', yv, yf, K.toon(['#FFE38A', '#F2A04E'], { name: 'blanket_lotus_c' })); }
  // ---- goldfish that live in the quilt, beads that run down it, drops off the hem
  const flat = (name, outline, mat, parent, z) => K.mesh(name, outline.map(([x, y]) => [x, y, z]), [outline.map((_, i) => i)], mat, parent, false);
  const fishes = [0, 1, 2].map(k => { const r = K.empty('blanket_fish' + k, root), or = K.toon(k === 1 ? ['#FFF3E4', '#F0B0B0'] : ['#FF7A3C', '#E04A5E'], { name: 'blanket_fish_m' + (k === 1), at: 0.15 });
    const b = K.sphere('blanket_fishbody' + k, 0.2, or, r, 20, 10, [1.25, 0.62, 0.38]); K.ink(b, 0.014); const tail = K.empty('blanket_fishtail' + k, r); tail.location = [-0.2, 0, 0.02];
    const t1 = K.sphere('blanket_fishfan' + k, 0.13, or, tail, 14, 8, [1.1, 0.5, 0.18]); t1.location = [-0.1, 0.07, 0]; t1.rotation_euler = [0, 0, -0.6]; const t2 = K.link(D.objects.new('blanket_fishfanb' + k, t1.data), tail); t2.location = [-0.1, -0.07, 0]; t2.rotation_euler = [0, 0, 0.6];
    for (const y of [1, -1]) { const e = K.sphere('blanket_fisheye' + k + y, 0.034, K.glowMat('#3A2450', 1), r, 10, 6); e.location = [0.15, 0.07 * y, 0.055]; } return { r, tail, k }; });
  const drop = K.toon(['#D8FBFF', '#58B8EA'], { name: 'blanket_drop', at: 0.2, rim: 0.6, rimColor: '#FFFFFF' }), beadMesh = K.sphere('blanket_bead0', 0.085, drop, root, 14, 9); K.ink(beadMesh, 0.012);
  const beads = [beadMesh]; for (let i = 1; i < 30; i++) { const b = K.link(D.objects.new('blanket_bead' + i, beadMesh.data), root); const s = b.modifiers.new('ink', 'SOLIDIFY'); s.thickness = -0.012; s.offset = -1; s.use_flip_normals = true; s.use_rim = false; s.material_offset = 1; beads.push(b); }
  return { fishes, beads }; }
  const { fishes, beads } = got || geometry();
  // ---- animation: everything is baked per frame from the pull curve, so pull() can be called in any order
  const cache = new Map(), n = F1 - F0 + 1; const put = (ob, path, i, vals) => { const k = ob.name + path + i; let fc = cache.get(k); const co = new Float32Array(n * 2); for (let j = 0; j < n; j++) { co[2 * j] = F0 + j; co[2 * j + 1] = vals[j]; }
    if (!fc) { ob.animation_data_create(); if (!ob.animation_data.action) ob.animation_data.action = D.actions.new(ob.name + '_act'); const act = ob.animation_data.action; fc = i < 0 ? act.fcurve_ensure_for_datablock(ob, path) : act.fcurve_ensure_for_datablock(ob, path, { index: i }); const have = fc.keyframe_points.length; if (have < n) fc.keyframe_points.add(n - have); cache.set(k, fc); }
    fc.keyframe_points.foreach_set('co', co); fc.update(); };
  const T = K.story.CUES, fr = K.story.fr, B0 = T.blanket;
  const GAG = [[fr(B0 - 0.55), 0], [fr(B0 - 0.3), 0.3], [fr(B0 - 0.12), 0.2], [fr(B0), 0.24], [fr(B0 + 0.42), 1.15], [fr(B0 + 0.62), 1.13], [fr(B0 + 0.85), 0.96], [fr(B0 + 1.02), 1]];
  let rows = o.pull !== undefined ? [[F0, o.pull]] : GAG, own = false;
  const curve = f => { const m = rows.length - 1; if (f <= rows[0][0]) return rows[0][1]; if (f >= rows[m][0]) return rows[m][1]; let i = 0; while (rows[i + 1][0] < f) i++; const sl = j => { if (j <= 0 || j >= m) return 0; const a = (rows[j][1] - rows[j - 1][1]) / (rows[j][0] - rows[j - 1][0]), b = (rows[j + 1][1] - rows[j][1]) / (rows[j + 1][0] - rows[j][0]); return a * b <= 0 ? 0 : 2 * a * b / (a + b); };
    const [x0, y0] = rows[i], [x1, y1] = rows[i + 1], h = x1 - x0, u = (f - x0) / h; return y0 * (1 + 2 * u) * (1 - u) ** 2 + sl(i) * h * u * (1 - u) ** 2 + y1 * u * u * (3 - 2 * u) + sl(i + 1) * h * u * u * (u - 1); };
  function bake() {
    const p = [], w = []; for (let j = 0; j < n; j++) { const v = clamp(curve(F0 + j), 0, 1.15); p.push(v); let i = 0; while (i < PS.length - 2 && PS[i + 1] <= v) i++; const u = (v - PS[i]) / (PS[i + 1] - PS[i]), a = PS.map(() => 0); a[i] = 1 - u; a[i + 1] = u; w.push(a); }
    const k1 = p.map(v => sm(v * 1.4)), ph = j => (F0 + j) * 2 * PI / 30, br = j => sin((F0 + j) * 2 * PI / 62) * k1[j];
    // a slap of extra ripple when the sheet lands
    let land = n; for (let j = 1; j < n; j++) if (p[j] >= 0.97 && p[j - 1] < 0.97) { land = j; break; } const amp = j => k1[j] * (0.7 + (j >= land ? 2.2 * exp(-(j - land) / 9) : 0));
    for (const ob of morphs) { const key = ob.data.shape_keys; PS.forEach((_, i) => { if (i !== LASTI) put(key, `key_blocks["p${i}"].value`, -1, w.map(a => a[i])); }); put(key, 'key_blocks["wc"].value', -1, p.map((_, j) => amp(j) * cos(ph(j)))); put(key, 'key_blocks["ws"].value', -1, p.map((_, j) => amp(j) * sin(ph(j)))); put(key, 'key_blocks["br"].value', -1, p.map((_, j) => br(j))); }
    const live = (j, s, t) => { j = round(clamp(j, 0, n - 1)); let P = [0, 0, 0], X = [0, 0, 0], Y = [0, 0, 0], Z = [0, 0, 0]; w[j].forEach((a, i) => { if (!a) return; const g = ST ? frameAt(ST[i], s, t) : spot(PS[i], s, t); P = add(P, g.P, a); X = add(X, g.X, a); Y = add(Y, g.Y, a); Z = add(Z, g.Z, a); }); Z = norm(Z); Y = norm(cross(Z, X)); X = cross(Y, Z); return { P: add(P, Z, wave(s, t, ph(j)) * amp(j) + belly(s, t) * br(j)), X, Y, Z }; };
    const track = (ob, f) => { const L = [[], [], []], E = [[], [], []], S = [[], [], []]; for (let j = 0; j < n; j++) { const [P, R3, sc] = f(j); P.forEach((v, i) => L[i].push(v)); sc.forEach((v, i) => S[i].push(v)); if (R3) { const [X, Y, Z] = R3; [atan2(Y[2], Z[2]), asin(clamp(-X[2], -1, 1)), atan2(X[1], X[0])].forEach((v, i) => { const q = E[i], l = q.length ? q[q.length - 1] : v; while (v - l > PI) v -= 2 * PI; while (v - l < -PI) v += 2 * PI; q.push(v); }); } }
      L.forEach((v, i) => put(ob, 'location', i, v)); S.forEach((v, i) => put(ob, 'scale', i, v)); if (E[0].length) E.forEach((v, i) => put(ob, 'rotation_euler', i, v)); };
    for (const { r, tail, k } of fishes) { const dir = k === 1 ? -1 : 1, path = j => { const a = dir * (F0 + j) / 24 * (0.62 + 0.1 * k) + k * 2.3; return [[-0.17, 0.2, 0.0][k] + [0.13, 0.12, 0.33][k] * cos(a), [0.52, 0.42, 0.72][k] + [0.13, 0.1, 0.05][k] * sin(a)]; };
      track(r, j => { const [s, t] = path(j), g = live(j, s, t), [s2, t2] = path(j + 1), h = live(j, s2, t2); let X = norm(sub(h.P, g.P)); const wig = 0.22 * sin((F0 + j) * 0.75 + k); X = norm(add(X, cross(g.Z, X), wig)); const Y = norm(cross(g.Z, X)); X = cross(Y, g.Z); const sc = sm((p[j] - 0.2) * 3) * [1.25, 1.1, 1][k]; return [add(g.P, g.Z, 0.12), [X, Y, g.Z], [sc, sc, sc].map(v => max(v, 0.001))]; });
      put(tail, 'rotation_euler', 2, p.map((_, j) => 0.6 * sin((F0 + j) * 0.75 + k - 1.2))); }
    beads.forEach((b, i) => { const h1 = hash(i + 3), h2 = hash(i * 2 + 40), h3 = hash(i * 5 + 9);
      if (i < 12) { const per = 34 + 20 * h1, s = lerp(-0.6, 0.6, (i + 0.5) / 12) + 0.05 * (h2 - 0.5); // runs down the sheet, sticks, runs
        track(b, j => { const c = ((F0 + j) / per + h3) % 1, d = c < 0.25 ? 0 : (c - 0.25) / 0.75, t = 0.17 + 0.72 * d ** 1.7, g = live(j, s, t), a = min(1, c * 6) * sm((1 - c) * 8) * sm((p[j] - 0.5) * 4) * (0.7 + 0.6 * h2), st = 1 + 0.9 * sm(d * 2); return [add(g.P, g.Z, 0.03), [g.X, g.Y, g.Z], [a, a * st, a * 0.75].map(v => max(v, 0.001))]; }); }
      else { let j0 = n; const at0 = 0.32 + 0.75 * h1; for (let j = 1; j < n; j++) if (p[j] >= at0 && p[j - 1] < at0) j0 = j; const s = (h2 - 0.5) * 1.1; // flung off the hem while it swings up
        const g0 = live(j0, s, 0.03), g1 = live(j0 - 2, s, 0.03), v0 = add([(h3 - 0.5) * 2.4, -1.6 - 1.4 * h1, 1.2 + 1.8 * h2], sub(g0.P, g1.P), 4); // m/s
        track(b, j => { const t = (j - j0) / 24, P = t < 0 ? g0.P : [g0.P[0] + v0[0] * t, g0.P[1] + v0[1] * t - 0.25, g0.P[2] + v0[2] * t - 4.9 * t * t], a = t < 0 || P[2] < 0.02 ? 0.001 : (0.7 + 1.1 * h3), st = clamp(abs(v0[2] - 9.8 * t) * 0.12, 0, 0.7); return [t < 0 || P[2] < 0.02 ? [P[0], P[1], -0.5] : P, null, [a, a, a * (1 + st)]]; }); } });
  }
  // pull() only notes the row; all rows of a shot are baked once, as soon as the shot's code next yields
  let done = got ? got.rows : null, queued = false; const flush = () => { queued = false; const now = JSON.stringify(rows); if (done === now) return; try { bake(); done = now; } catch (e) { K.problems.push('blanket pull: ' + String(e.message || e).slice(0, 200)); } };
  if (!got) flush();
  const pull = (frame, v) => { if (!own) { rows = []; own = true; } rows = rows.filter(r => r[0] !== frame); rows.push([frame, v]); rows.sort((a, b) => a[0] - b[0]); if (!queued) { queued = true; Promise.resolve().then(flush); } };
  return { root, pull, flush, moonPose: { location: C, rotation: [-el, 0, 0] }, sheet: morphs[0], fishes, beads, morphs, rows: () => JSON.stringify(rows) };
}

// ---- ready-made copies: data/blanket_<key>.blend holds the objects, data/blanket_<key>.json their names and the pull rows they were animated with.
// The key covers this source, so editing core() falls back to the slow path until it is baked again:
//   tools/bk asset blanket --opts '{"bake":true}' --views front --frame 404 --lens 38 --dist 0.5 --z 0.75
const BAKES = { s06: [{ moon: [0, 9, 1.7], elev: 42 }, []], s08: [{ moon: [0, 9, 1.7], elev: 42, frames: [475, 582] }, [[475, 1], [582, 1]]] }; // options, pull rows
const hashOf = str => { let h = 7; for (let i = 0; i < str.length; i++) h = (Math.imul(h, 31) + str.charCodeAt(i)) | 0; return (h >>> 0).toString(36); };
const keyOf = (K, o) => hashOf(core.toString() + JSON.stringify([o.moon || [0, 9, 1.7], o.elev ?? 50, o.chin ?? 36, o.frames || [301, 420], o.pull ?? null, K.story.CUES.blanket]));
function load(K, o) {
  // no file for these frames: take the one with the default frames, same shapes, and write new keys (about 1-3 s)
  const own = `data/blanket_${keyOf(K, o)}`, foreign = !fs.exists(own + '.json'), f = foreign ? `data/blanket_${keyOf(K, { ...o, frames: undefined })}` : own, { names, rows } = JSON.parse(fs.read(f + '.json')), list = Array.from(K.D.libraries.load(f + '.blend', { objects: names }).objects), by = {};
  try { for (const ob of list) { K.link(ob); by[ob.name.replace(/\.\d{3}$/, '')] = ob; } const miss = names.filter(k => !by[k]); if (miss.length) throw Error('missing ' + miss.slice(0, 3));
  if (foreign) for (const ob of list) { ob.animation_data_clear(); if (ob.data && ob.data.shape_keys) ob.data.shape_keys.animation_data_clear(); } } catch (e) { for (const ob of list) K.D.objects.remove(ob, { do_unlink: true }); throw e; } // never leave half a blanket behind
  const pick = p => names.filter(k => new RegExp(`^${p}\\d+$`).test(k)).sort((a, b) => a.slice(p.length) - b.slice(p.length)).map(k => by[k]);
  return { root: by.blanket, rows: foreign ? null : rows, morphs: ['sheet', 'hem', 'pads', 'lotus', 'lotus_c'].map(k => by['blanket_' + k]), beads: pick('blanket_bead'), fishes: pick('blanket_fish').map((r, k) => ({ r, tail: by['blanket_fishtail' + k], k })) };
}
function make(K, o) { let got = null; try { got = load(K, o); } catch (e) { K.problems.push('blanket, using slow path: ' + String(e.message || e).slice(0, 160)); } const r = core(K, o, got); if (got && got.rows === null) r.flush(); return r; }

async function bakeAll(K, which) {
  const D = K.D, say = x => K.problems.push('BAKED ' + x); let t0 = Date.now(), last; const lap = () => { const v = Date.now() - t0; t0 = Date.now(); return v + ' ms'; };
  const all = r => { const out = []; const walk = ob => { out.push(ob); for (const c of ob.children) walk(c); }; walk(r); return out; };
  const look = (r, fs_) => fs_.map(f => { K.scene().frame_set(f); const p = ['blanket_sheet', 'blanket_hem'].map(k => Float32Array.from(bulk.mesh_read({ object: k }).positions)), q = [...r.beads, ...r.fishes.map(x => x.r)].flatMap(b => [...b.location.toArray(), b.scale.x, b.rotation_euler.z]); return [...p, q]; });
  const diff = (a, b) => { let m = 0; a.forEach((x, i) => x.forEach((y, k) => { if (y.length !== b[i][k].length) m = 1e9; else for (let j = 0; j < y.length; j++) m = max(m, abs(y[j] - b[i][k][j])); })); return m.toExponential(1); };
  const wipe = r => { const obs = all(r.root), data = obs.map(x => x.data).filter(Boolean); for (const x of obs) D.objects.remove(x, { do_unlink: true }); for (const m of new Set(data)) try { if (!m.users) D.meshes.remove(m); } catch (e) { /* shared mesh already gone */ } };
  const again = (tag, o, pulls, want, at) => { const n0 = K.problems.length; lap(); const r = make(K, o); for (const [x, y] of pulls) r.pull(x, y); r.flush(); say(`${tag}, ${lap()}${K.problems.length > n0 ? ' BUT SLOW PATH' : ''}` + (want ? `, largest difference ${diff(want, look(r, at))}` : '')); return r; };
  for (const [shot, [o, pulls]] of Object.entries(BAKES)) { if (which !== true && !which.includes(shot)) continue; if (last) wipe(last);
    const [a] = o.frames || [301, 420], at = [a + 40, a + 62, a + 75, a + 100], f = `data/blanket_${keyOf(K, o)}`; lap();
    const r = core(K, o, null); for (const [x, y] of pulls) r.pull(x, y); r.flush(); say(`${shot} ${f} built slowly, ${lap()}`); const names = all(r.root).map(x => x.name), want = look(r, at);
    lap(); const w = await ba.session.save({ path: f + '.blend', copy: true, compress: true }); fs.write(f + '.json', JSON.stringify({ names, rows: r.rows(), opts: o, about: 'Ready-made blanket for src/assets/blanket.js: object names in the .blend and the pull rows it is animated with.' })); say(`${w.bytes} bytes, ${lap()}`); wipe(r);
    last = again('loaded back', o, pulls, want, at); if (o.frames) { wipe(last); wipe(again('same shapes, other frames', { ...o, frames: [a, a + 100] }, pulls.map(([x, y]) => [min(x, a + 100), y]))); last = again('loaded again', o, pulls, want, at); } }
  return last;
}

export async function build(K, o = {}) {
  const b = o.bake ? await bakeAll(K, o.bake) : make(K, o);
  if (o.demo || o.bake) { const pond = K.toon(['#7FA9F0', '#B98BE0'], { name: 'blanket_demo_pond', rim: 0.7, rimColor: '#FFB08A' }); K.mesh('blanket_pond', [[-30, -20, 0.004], [30, -20, 0.004], [30, 60, 0.004], [-30, 60, 0.004]], [[0, 1, 2, 3]], pond);
    const m = await K.asset('moon', { halo: false }, b.moonPose); m.root.parent = b.root; if (m.face) m.face(301, { lidL: 1, lidR: 1, mouth: 0.05, smile: 0.8, puff: 0.2, brow: 0, blush: 1 }); }
  return b;
}
