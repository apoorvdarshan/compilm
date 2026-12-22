// Laundry: a washing line ('line') and the same washing snagged on the moon ('dragged').
// line:    runs along local X, washing hangs in -Z, front is -Y. Origin = middle of the line itself (string it anywhere). Give opts.height
//          (metres, try 3.3) to get poles, feet and a basket, with the origin on the ground. opts.length, opts.wind. snatch(frame) = the moon takes it.
// dragged: with opts.moon (the moon's root object, already keyed) it follows the moon by itself: leave root at the world origin.
//          Without it, origin = moon centre. Motion is Blood's `cloth` (673-792: it hangs across the lane until 695, then streams
//          behind the moon), so no separate 'line' is needed in s10; opts.first/last are no longer needed. The forehead line with socks and shorts lands
//          at 698, the striped nightcap at 705 (opts.worn / opts.cap false to drop them). sockets.cat = clear seat beside the cap.
//          grab(frame) re-times all that for the stand-in motion ('maths').
const TAU = Math.PI * 2, { sin, cos, min, max, abs, sqrt, floor, PI } = Math;
const clamp = (x, a = 0, b = 1) => min(b, max(a, x)), mix = (a, b, t) => a + (b - a) * t, ss = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], sub = (a, b) => add(a, b, -1);
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = a => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);

// ---------- printed cloth: a small painted image, lit colour from the print, shade = print shifted to violet ----------
const inHeart = (x, y) => { y = -y + 0.12; x *= 1.15; const a = x * x + y * y - 0.32; return a * a * a - x * x * y * y * y * 0.9 < 0; };
const PRINT = {
  stripe: (u, v) => v < 0.035 || v > 0.965 ? '#FFFFFF' : (u * 5.5 + 0.25) % 1 < 0.48 ? '#469FEF' : '#FFFFFF',
  hearts: (u, v) => { if (v < 0.13) return v > 0.052 && v < 0.082 ? '#FFFFFF' : '#F0506E'; if (abs(u - 0.5) < 0.008 && v < 0.5) return '#D98AA8';
    const r = floor(v * 4.4), x = ((u * 4 + (r % 2) * 0.5) % 1) - 0.5, y = ((v * 4.4) % 1) - 0.5; return inHeart(x * 2, y * 2) ? '#F0506E' : '#FFF4EE'; },
  shirt: (u, v) => { if (abs(u - 0.5) < 0.006 && v > 0.14) return '#D9762E'; if (Math.hypot((u - 0.53), (((v * 5) % 1) - 0.5) / 5) < 0.017 && v > 0.16) return '#FFFFFF';
    if (v < 0.17 && abs(u - 0.5) < 0.15 - v * 0.35) return '#FFFFFF'; const c = floor(u * 4.4 + 0.3), x = u * 4.4 + 0.3 - c - 0.5, y = ((v * 4.4 + (c % 2) * 0.5) % 1) - 0.5, r = Math.hypot(x, y), a = Math.atan2(y, x);
    return r < 0.085 ? '#FF7B54' : r < 0.25 + 0.075 * cos(5 * a) ? '#FFFFFF' : '#FFB72E'; },
  sock: (u, v) => v < 0.1 ? '#FFFFFF' : u > 0.8 || (u < 0.2 && v > 0.62 && v < 0.95) ? '#FFD24A' : (v * 6.5) % 1 < 0.5 ? '#FF5F5A' : '#FFF6EC',
  sock2: (u, v) => v < 0.1 ? '#FFFFFF' : u > 0.8 || (u < 0.2 && v > 0.62 && v < 0.95) ? '#FF7FA8' : (v * 6.5) % 1 < 0.5 ? '#35BFA8' : '#F2FFF4',
  socks: (u, v) => PRINT[u < 0.5 ? 'sock' : 'sock2']((u * 2) % 1, v),
  quilt: (u, v) => { const n = 4, i = floor(u * n), j = floor(v * n), x = u * n - i, y = v * n - j; if (min(x, y, 1 - x, 1 - y) < 0.045) return '#FFFFFF'; const c = ['#FF8FB0', '#FFE08A', '#8FE0C4', '#A9A2F5'][(i + j * 2 + (j >> 1)) % 4]; const d = abs(x - 0.5) + abs(y - 0.5); return d < 0.24 ? '#FFFFFF' : c; },
  sheet: (u, v) => v > 0.9 && v < 0.94 ? '#FF9CB8' : '#FFFFFF',
  pj: (u, v) => { const n = 3, r = floor(v * 4), x = ((u * n + (r % 2) * 0.5) % 1) - 0.5, y = (((v * 4) % 1) - 0.5) * 1.02; if (v < 0.03 || v > 0.97) return '#FFFFFF'; const a = Math.hypot(x, y) < 0.27, b = Math.hypot(x - 0.13, y - 0.06) < 0.22; return a && !b ? '#FFE27A' : '#8E86F0'; },
  cap: (u, v) => (v * 5 + u) % 1 < 0.52 ? '#2E7FEA' : '#FFFFFF',
};
function print(K, name, tint = '#BBAAE4') {
  const key = 'laundry_' + name, had = K.D.materials.get(key); if (had) return had;
  const S = 256, G = S + 1, im = K.D.images.new(key, S, S), px = new Float32Array(S * S * 4).fill(1), f = PRINT[name], memo = {}, g = new Float32Array(G * G * 3);
  // one sample per pixel corner, each pixel averages its four: soft edges for a quarter of the work
  for (let y = 0, o = 0; y < G; y++) for (let x = 0; x < G; x++) { const h = f(min(x / S, 0.9999), min(y / S, 0.9999)), q = memo[h] || (memo[h] = rgb(h)); g[o++] = q[0]; g[o++] = q[1]; g[o++] = q[2]; }
  for (let y = 0, o = 0; y < S; y++) for (let x = 0; x < S; x++, o++) { const a = (y * G + x) * 3, b = a + G * 3; for (let c = 0; c < 3; c++) px[o++] = (g[a + c] + g[a + 3 + c] + g[b + c] + g[b + 3 + c]) / 4; }
  im.pixels.foreach_set(px); im.update(); im.pack();
  return K.toon(['#FFFFFF', '#B9B4E6'], { name: key, soft: 0.05, rim: 0.18, glow: 0.06, nightTint: 0.42, rimColor: '#FFC0A8', color: nt => { const t = nt.nodes.new('ShaderNodeTexImage'); t.image = im; t.extension = 'EXTEND'; const c = t.outputs.get('Color'); return [c, K.mixRGB(nt, 'MULTIPLY', 1, c, K.hex(tint))]; } });
}

// ---------- shapes: a patch of cells in the unit square (u right, v down), rounded, puffed into a closed shell ----------
function pattern(nu, nv, mask, round = 0, puff = 0, warp = null) {
  const id = new Map(), uv = [], q = [], edge = new Map(); const vid = (i, j) => { const k = i * 1000 + j; if (!id.has(k)) { id.set(k, uv.length); uv.push([i / nu, j / nv]); } return id.get(k); };
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) if (mask((i + 0.5) / nu, (j + 0.5) / nv)) { const f = [vid(i, j), vid(i + 1, j), vid(i + 1, j + 1), vid(i, j + 1)]; q.push(f); for (let e = 0; e < 4; e++) edge.set(f[e] * 1e5 + f[(e + 1) % 4], [f[e], f[(e + 1) % 4]]); }
  const rim = [...edge.values()].filter(([a, b]) => !edge.has(b * 1e5 + a)), N = uv.map(() => new Set()), B = uv.map(() => []);
  for (const [a, b] of edge.values()) { N[a].add(b); N[b].add(a); } for (const [a, b] of rim) { B[a].push(b); B[b].push(a); }
  for (let k = 0; k < round; k++) { const o = uv.map(p => p.slice()); uv.forEach((p, i) => { const n = B[i].length ? B[i] : [...N[i]]; p[0] = mix(o[i][0], n.reduce((s, m) => s + o[m][0], 0) / n.length, 0.6); p[1] = mix(o[i][1], n.reduce((s, m) => s + o[m][1], 0) / n.length, 0.6); }); }
  const d = uv.map((_, i) => B[i].length ? 0 : 99); for (let k = 0; k < 8; k++) uv.forEach((_, i) => { for (const m of N[i]) d[i] = min(d[i], d[m] + 1); });
  const n = uv.length, w = d.map(x => 0.012 + puff * sqrt(clamp(x / 5) * (2 - clamp(x / 5)))); const tex = uv.map(p => [p[0], p[1]]); if (warp) uv.forEach(p => { const r = warp(p[0], p[1]); p[0] = r[0]; p[1] = r[1]; });
  const faces = [...q, ...q.map(f => f.map(i => i + n).reverse()), ...rim.map(([a, b]) => [b, a, a + n, b + n])]; return { uv, w, tex, faces, n };
}
const SHAPES = {
  sheet: () => pattern(18, 18, () => true, 1),
  johns: () => pattern(20, 24, (u, v) => v < 0.36 || abs(u - 0.5) > 0.05 + (v - 0.36) * 0.1, 2, 0.12, (u, v) => [0.5 + (u - 0.5) * (0.86 + 0.16 * v), v]),
  socks: () => pattern(26, 20, (u, v) => { const h = (u * 2) % 1; return v < 0.98 && (h < 0.52 || (v > 0.62 && h < 0.94)); }, 3, 0.1),
  shorts: () => pattern(20, 18, (u, v) => v < 0.42 || abs(u - 0.5) > 0.05 + (v - 0.42) * 0.16, 2, 0.11, (u, v) => [0.5 + (u - 0.5) * (0.8 + 0.28 * v), v]),
  shirt: () => pattern(26, 22, (u, v) => !(abs(u - 0.5) < 0.1 && v < 0.06) && (abs(u - 0.5) < 0.27 || v < 0.36), 3, 0.11, (u, v) => { const a = max(0, abs(u - 0.5) - 0.25); return [u, v + a * 0.75]; }),
  sock: () => pattern(14, 20, (u, v) => (u < 0.5 && v < 0.98) || (v > 0.64 && v < 0.98), 4, 0.1),
};

// ---------- baking: every frame of motion is one absolute shape key; one curve plays them ----------
function baked(K, name, faces, tex, mat, parent, count, at, o) {
  const p0 = at(0), nv = p0.length / 3, vs = []; for (let i = 0; i < nv; i++) vs.push([p0[3 * i], p0[3 * i + 1], p0[3 * i + 2]]);
  const ob = K.mesh(name, vs, faces, mat, parent), me = ob.data;
  if (tex) { const l = me.uv_layers.new({ name: 'UVMap' }), a = new Float32Array(faces.reduce((s, f) => s + f.length, 0) * 2); let k = 0; for (const f of faces) for (const i of f) { a[k++] = tex[i % tex.length][0]; a[k++] = tex[i % tex.length][1]; } l.data.foreach_set('uv', a); }
  if (count > 1) { const T = []; for (let k = 0; k < count; k++) { const kb = ob.shape_key_add({ name: 'k' + k, from_mix: false }); if (!k) me.shape_keys.use_relative = false; if (k) kb.data.foreach_set('co', at(k)); kb.interpolation = 'KEY_LINEAR'; }
    for (const kb of me.shape_keys.key_blocks) T.push(kb.frame); const sk = me.shape_keys;
    K.key(sk, 'eval_time', o.loop ? [[1, T[0]], [1 + o.step * (count - 1), T[count - 1]]] : [[o.first, T[0]], [o.first + o.step * (count - 1), T[count - 1]]], 'LINEAR');
    if (o.loop) { const a = sk.animation_data.action, fc = a.layers.get(0).strips.get(0).channelbag(a.slots.get(0)).fcurves.get(0); fc.modifiers.new('CYCLES'); } }
  if (o.sub) { const m = ob.modifiers.new('sub', 'SUBSURF'); m.levels = o.sub; m.render_levels = o.sub; }
  if (o.ink) K.ink(ob, o.ink); return ob;
}
// P(u, v, k) -> point; the shell sits either side of it along the surface normal
const shell = (sh, P, count) => k => { const { uv, w, n } = sh, a = new Float32Array(n * 6), e = 0.02; for (let i = 0; i < n; i++) { const [u, v] = uv[i], p = P(u, v, k % count), N = norm(cross(sub(P(u + e, v, k % count), p), sub(P(u, v + e, k % count), p)));
  for (let c = 0; c < 3; c++) { a[3 * i + c] = p[c] + N[c] * w[i]; a[3 * (i + n) + c] = p[c] - N[c] * w[i]; } } return a; };
const tubeOf = (n, seg, r, S) => ({ faces: (() => { const f = []; for (let i = 0; i < n - 1; i++) for (let j = 0; j < seg; j++) f.push([i * seg + j, i * seg + (j + 1) % seg, (i + 1) * seg + (j + 1) % seg, (i + 1) * seg + j]); return f; })(),
  at: k => { const a = new Float32Array(n * seg * 3), pts = Array.from({ length: n }, (_, i) => S(i / (n - 1), k)); for (let i = 0; i < n; i++) { const T = norm(sub(pts[min(n - 1, i + 1)], pts[max(0, i - 1)])), A = norm(cross(T, abs(T[2]) > 0.9 ? [1, 0, 0] : [0, 0, 1])), B = cross(T, A); for (let j = 0; j < seg; j++) { const q = TAU * j / seg; for (let c = 0; c < 3; c++) a[(i * seg + j) * 3 + c] = pts[i][c] + r * (A[c] * cos(q) + B[c] * sin(q)); } } return a; } });
const BOX = [[0, 3, 2, 1], [4, 5, 6, 7], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]];
// pegs: G(k) -> list of [point, along, down]
const pegs = (n, G, sc = 1) => ({ faces: Array.from({ length: n }, (_, i) => BOX.map(f => f.map(v => v + i * 8))).flat(), at: k => { const a = [], g = G(k); for (const [p, x, d] of g) { const X = norm(x), Z = norm(d), Y = norm(cross(Z, X)); for (const [z, w] of [[-0.09, 0.028], [0.13, 0.045]]) for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { for (let c = 0; c < 3; c++) a.push(p[c] + sc * (X[c] * sx * w + Y[c] * sy * 0.05 + Z[c] * z)); } } return new Float32Array(a); } });

const hashOf = t => { let h = 7; for (let i = 0; i < t.length; i++) h = (Math.imul(h, 31) + t.charCodeAt(i)) | 0; return (h >>> 0).toString(36); };
const bakeFile = (K, ...data) => { const pick = data.map(d => { const a = [d.first, d.frames, d.stride]; for (let i = 0; i < d.f32.length; i += 1 + floor(d.f32.length / 400)) a.push(d.f32[i].toFixed(3)); return a.join(); });
  return `data/laundry_${hashOf(fs.read('src/assets/laundry.js') + [K.toon, K.ink, K.mesh, K.mixRGB, K.globalNode, K.empty, K.key].map(String).join('') + JSON.stringify(K.PAL) + pick.join('|'))}.blend`; };

export async function build(K, opts = {}) {
  if (opts.demo) { const m = await K.asset('moon', {}); m.root.location = [0, 0, 7]; opts = { ...opts, moon: m.root }; if (m.face) m.face(1, { lidL: 1, lidR: 1, mouth: 0.1, smile: 0.2, puff: 0.3, brow: 0, blush: 1 }); } // preview only
  const mode = opts.mode || 'line', tag = (opts.name || 'laundry') + '_' + mode; let root, pegMat, ropeMat, all = [];
  const LOOP = 48, STEP = 3, CNT = LOOP / STEP + 1, L = { loop: true, step: STEP }, ph = k => TAU * (k % (CNT - 1)) / (CNT - 1);
  const mats = () => { pegMat = K.toon(['#FFC23D', '#DB6F4A'], { name: 'laundry_peg', nightTint: 0.4 }), ropeMat = K.toon(['#FFF3DC', '#C79ABF'], { name: 'laundry_string', nightTint: 0.4, glow: 0.05 }); };
  const piece = (nm, shape, pr, P, parent, cnt, o) => { const sh = SHAPES[shape](), ob = baked(K, `${tag}_${nm}`, sh.faces, sh.tex, print(K, pr), parent, cnt, shell(sh, P, cnt), { sub: 1, ink: 0.028, ...o }); all.push(ob); return ob; };
  const part = (nm, g, mat, parent, cnt, o) => { const ob = baked(K, `${tag}_${nm}`, g.faces, null, mat, parent, cnt, g.at, { ink: 0.014, ...o }); all.push(ob); return ob; };
  const showFrom = (obs, f, on = true) => { for (const ob of obs) for (const p of ['hide_render', 'hide_viewport']) K.key(ob, p, [[f - 1, on ? 1 : 0], [f, on ? 0 : 1]], 'CONSTANT'); };

  if (mode === 'line') { root = K.empty(tag); mats();
    const len = opts.length ?? 7.4, stand = opts.height != null, H = opts.height ?? 0.26, wind = opts.wind ?? 1, half = len / 2, wood = K.toon('wood'), posts = [];
    const Z = x => H - 0.26 * (1 - (x / half) ** 2);
    const items = opts.items || [['sheetA', 'sheet', 'stripe', 1.85, 1.95], ['shorts', 'shorts', 'hearts', 1.15, 0.98], ['shirt', 'shirt', 'shirt', 1.5, 1.35], ['sockA', 'sock', 'sock', 0.46, 0.92], ['sockB', 'sock', 'sock2', 0.46, 0.92], ['sheetB', 'sheet', 'pj', 1.35, 1.5]];
    const tot = items.reduce((s, i) => s + i[3], 0), gap = (len - 0.5 - tot) / (items.length - 1); let x = -half + 0.25; const pg = [];
    items.forEach(([nm, shape, pr, w, h], n) => { const x0 = x, a = n * 1.7, big = shape === 'sheet' ? 1 : 0.55; x += w + gap; const inset = shape === 'shorts' ? 0.14 : 0.05, m = shape === 'shirt' ? [0.3, 0.7] : shape === 'sock' ? [0.25] : [inset, 1 - inset]; for (const u of m) pg.push([[x0 + u * w, 0, Z(x0 + u * w) + 0.01], [1, 0, 0], [0, 0, -1]]);
      const P = (u, v, k) => { const t = ph(k), X = x0 + u * w, sw = wind * (0.2 + 0.17 * sin(t - x0 * 0.5) + 0.05 * sin(2 * t + a)), l = v * h; const fold = big * (0.03 + 0.075 * v) * sin(u * TAU * (shape === 'sheet' ? 2.5 : 1.2) + a + 0.6 * sin(t + a)), rip = wind * big * 0.13 * v * sin(u * 4.2 + v * 3.2 - 2 * t + a);
        return [X + 0.035 * big * v * sin(t + a), 0.012 + sin(sw) * l + fold + rip, Z(X) - 0.02 - cos(sw) * l - (shape === 'sheet' ? 0.07 * sin(PI * u) ** 2 * (1 - v) : 0)]; };
      piece(nm, shape, pr, P, root, CNT, L); });
    part('string', tubeOf(40, 6, 0.017, s => { const X = mix(-half, half, s); return [X, 0, Z(X)]; }), ropeMat, root, 1, {});
    part('pegs', pegs(pg.length, () => pg), pegMat, root, 1, {});
    const wash = all.slice();
    if (stand && opts.posts !== false) for (const s of [-1, 1]) { const g = K.empty(`${tag}_post${s}`, root); g.location = [s * half, 0, 0]; posts.push(g);
      const p = K.cyl(`${tag}_pole${s}`, 0.075, 0.06, H + 0.22, wood, g, 14); K.ink(p, 0.022); const b = K.cyl(`${tag}_arm${s}`, 0.045, 0.045, 0.9, wood, g, 12); b.rotation_euler = [PI / 2, 0, 0]; b.location = [0, 0.45, H]; K.ink(b, 0.02); const c = K.sphere(`${tag}_knob${s}`, 0.1, K.toon('helmet'), g, 20, 12); c.location = [0, 0, H + 0.25]; K.ink(c, 0.02);
      const f = K.cyl(`${tag}_foot${s}`, 0.24, 0.17, 0.2, K.toon('stone'), g, 18); K.ink(f, 0.022); }
    if (stand && opts.basket !== false) { const g = K.empty(`${tag}_basket`, root); g.location = [-half + 1.1, -0.75, 0]; const b = K.cyl(`${tag}_tub`, 0.3, 0.42, 0.42, K.toon('scooter'), g, 28); K.ink(b, 0.024); const r = K.tube(`${tag}_tubrim`, Array.from({ length: 28 }, (_, i) => [0.42 * cos(TAU * i / 28), 0.42 * sin(TAU * i / 28), 0.42]), 0.035, K.toon('cream'), g, true);
      const heap = K.sphere(`${tag}_heap`, 0.36, K.toon(['#FF9CB8', '#C67AB8']), g, 28, 14, [1, 1, 0.62]); heap.location = [0, 0, 0.43]; K.ink(heap, 0.02); }
    // the moon goes by and the washing is gone: poles whip after it and wobble
    const snatch = (frame, dir = 1) => { showFrom(wash, frame, false); posts.forEach((g, i) => { const r = [[frame - 6, [0, 0, 0]], [frame - 1, [0, dir * 0.16, 0]]]; for (let n = 1; n < 9; n++) r.push([frame - 1 + n * 4, [0, dir * 0.3 * cos(n * PI) * 0.7 ** n * (i ? 1 : 0.8), 0]]); r.push([frame + 40, [0, 0, 0]]); K.key(g, 'rotation_euler', r); }); };
    return { root, wash, posts, snatch, show: f => showFrom(all, f, true), hide: f => showFrom(all, f, false), sockets: { left: posts[0], right: posts[1] } };
  }

  // ---------- dragged ----------
  const five = [['sheetA', 'sheet', 'stripe', 2.3, 2.3], ['shorts', 'shorts', 'hearts', 1.75, 1.5], ['shirt', 'shirt', 'shirt', 2.0, 1.8], ['sock', 'sock', 'sock', 0.85, 1.6], ['sheetB', 'sheet', 'pj', 1.9, 1.9]];
  const raw = opts.data === false ? null : K.blood('cloth'), tow = raw && raw.tow_used !== false ? K.blood('tow') : null, data = raw && tow ? raw : null;
  // Baked once into data/laundry_<hash of this file, the kit and the Blood data>.blend: building takes 10-40 s, loading a fraction of one. A missing or stale
  // file is rebuilt and saved on first use, or by: tools/bk asset laundry --opts '{"mode":"dragged","bake":true}' --views front --pct 5
  const full = !!data && tag === 'laundry_dragged' && opts.radius == null, file = full ? bakeFile(K, data, tow) : null; let trail, head, cap, stored = false;
  if (full && !opts.bake && fs.exists(file)) try { const col = K.D.libraries.load(file, { collections: ['laundry_baked'] }).collections[0], obs = Array.from(col.objects), get = n => { const o = obs.find(q => q.name.split('.')[0] === tag + n); if (!o) throw Error('no ' + tag + n); return o; };
    [root, trail, head, cap] = ['', '_trail', '_head', '_cap'].map(get); all = obs.filter(o => o.type === 'MESH'); K.scene().collection.children.link(col); stored = true; } catch (e) { K.problems.push('laundry bake unreadable, building it: ' + String(e.message || e).slice(0, 200)); }
  if (!stored) { mats(); root = K.empty(tag); trail = K.empty(`${tag}_trail`, root); head = K.empty(`${tag}_head`, root); cap = K.empty(`${tag}_cap`, head);
  if (data) { // Blood's cloth, taken relative to the moon so it follows whatever the shot does with it
    const lo = data.first, hi = lo + data.frames - 1, cnt = hi - lo + 1, O = { first: lo, step: 1 }, N = data.n || 12, buf = data.f32;
    const base = k => (lo + k - data.first) * data.stride, mo = k => { const i = clamp(floor((lo + k - tow.first) / (tow.step || 1)), 0, floor(tow.f32.length / tow.stride) - 1) * tow.stride; return [tow.f32[i + 4], tow.f32[i + 5], tow.f32[i + 6]]; };
    const M = Array.from({ length: cnt }, (_, k) => mo(k));
    // cubic weights over the 12 points of one axis, straight extrapolation past the hem; [value weights, slope weights]
    const wts = x => { const g = clamp(x, -0.1, 1.1) * (N - 1), i = clamp(floor(g), 0, N - 2), t = g - i, t2 = t * t, t3 = t2 * t, a = new Float64Array(N), b = new Float64Array(N);
      const W = [(-t3 + 2 * t2 - t) / 2, (3 * t3 - 5 * t2 + 2) / 2, (-3 * t3 + 4 * t2 + t) / 2, (t3 - t2) / 2], D = [(-3 * t2 + 4 * t - 1) / 2, (9 * t2 - 10 * t) / 2, (-9 * t2 + 8 * t + 1) / 2, (3 * t2 - 2 * t) / 2];
      for (let q = 0; q < 4; q++) { const j = i + q - 1; for (const [o, w] of [[a, W[q]], [b, D[q]]]) { if (j < 0) { o[0] += 2 * w; o[1] -= w; } else if (j > N - 1) { o[N - 1] += 2 * w; o[N - 2] -= w; } else o[j] += w; } }
      const id = []; for (let j = 0; j < N; j++) if (a[j] || b[j]) id.push(j); return [id, a, b]; };
    const pin = { sheet: [0.4, 10.6], shorts: [1.6, 9.4], shirt: [3.2, 7.8], sock: [1.3, 4.3] }, kit = five.map(([nm, shape, pr]) => [nm, shape, pr, pin[shape]]), pg = [];
    kit.forEach(([nm, shape, pr, pins], p) => { const sh = SHAPES[shape](), n = sh.n, T = sh.uv.map(([u, v]) => { const [ci, ca, cb] = wts(u), [ri, ra, rb] = wts(v), l = []; for (const r of ri) for (const c of ci) l.push((r * N + c) * 3, ra[r] * ca[c], ra[r] * cb[c], rb[r] * ca[c]); return Float64Array.from(l); });
      for (const c of pins) pg.push([p, c]);
      const at = k => { const a = new Float32Array(n * 6), b0 = base(k) + p * N * N * 3, m = M[k]; for (let i = 0; i < n; i++) { const l = T[i]; let x = 0, y = 0, z = 0, ux = 0, uy = 0, uz = 0, vx = 0, vy = 0, vz = 0;
          for (let q = 0; q < l.length; q += 4) { const o = b0 + l[q], X = buf[o], Y = buf[o + 1], Q = buf[o + 2], w = l[q + 1], du = l[q + 2], dv = l[q + 3]; x += X * w; y += Y * w; z += Q * w; ux += X * du; uy += Y * du; uz += Q * du; vx += X * dv; vy += Y * dv; vz += Q * dv; }
          let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const L = sh.w[i] / (Math.hypot(nx, ny, nz) || 1); nx *= L; ny *= L; nz *= L; const j = 3 * i, h = j + 3 * n; x -= m[0]; y -= m[1]; z -= m[2];
          a[j] = x + nx; a[j + 1] = y + ny; a[j + 2] = z + nz; a[h] = x - nx; a[h + 1] = y - ny; a[h + 2] = z - nz; } return a; };
      const ob = baked(K, `${tag}_${nm}`, sh.faces, sh.tex, print(K, pr), trail, cnt, at, { ...O, sub: 1, ink: 0.032 }); all.push(ob); });
    const g3 = (k, i) => { const o = base(k) + i * 3, m = M[k]; return [buf[o] - m[0], buf[o + 1] - m[1], buf[o + 2] - m[2]]; }, NL = data.line.points, L0 = data.line.offset / 3;
    part('string', tubeOf(NL, 6, 0.032, (s, k) => g3(k, L0 + Math.round(s * (NL - 1)))), ropeMat, trail, cnt, O);
    part('pegs', pegs(pg.length, k => pg.map(([p, c]) => { const i = floor(c), t = c - i, a = g3(k, p * N * N + i), b = g3(k, p * N * N + i + 1), d = g3(k, p * N * N + N + i); return [a.map((v, e) => mix(v, b[e], t)), sub(b, a), sub(d, a)]; }), 1.7), pegMat, trail, cnt, O);
  }
  if (!data) { // stand-in motion until the Blood cloth exists: a whipping string with the washing streaming off it
    const S = (s, k) => { const t = ph(k), q = s / 9; return [0.2 + 0.5 * q * sin(t - s * 0.8), 2.25 + s * 0.96, 2.0 - 0.03 * s * s * 0.6 + 0.5 * q * sin(2 * t - s * 0.95)]; }; let s0 = 0.45; const pg = [];
    for (const [nm, shape, pr, w, h] of five) { const b = s0, a = b * 2.1; s0 += w + 0.12; for (const u of shape === 'sock' ? [0.25] : shape === 'shirt' ? [0.3, 0.7] : [0.08, 0.92]) pg.push(b + u * w);
      piece(nm, shape, pr, (u, v, k) => { const t = ph(k), p = S(b + u * w, k), l = v * h, an = 0.75 + 0.22 * sin(2 * t - b) + 0.1 * v * sin(2 * t - v * 3 + a), y = p[1] + sin(an) * l * 0.8, wv = 0.26 * v * sin(3.1 * (u * w * 0.5 + v * h * 0.55) - 2 * t + a) + 0.06 * v * sin(u * 9 + a); return [p[0] + wv, y, p[2] - cos(an) * l - 0.02]; }, trail, CNT, L); }
    part('string', tubeOf(48, 6, 0.026, (s, k) => S(s * s0, k)), ropeMat, trail, CNT, L); part('pegs', pegs(pg.length, k => pg.map(s => [S(s, k), sub(S(s + 0.1, k), S(s, k)), [0, 0.5, -0.85]]), 1.5), pegMat, trail, CNT, L);
  }
  // Washing that landed on the moon itself: a line across the forehead, a sock for an ear, shorts for the other. (azimuth from the face, elevation) on the sphere.
  const R = opts.radius ?? 3.06, sph = (az, el, r) => [r * sin(az) * cos(el), -r * cos(az) * cos(el), r * sin(el)], deg = PI / 180;
  if (full || opts.worn !== false) {
    const arc = a => sph(a * deg, (57 - 0.0042 * (a + 5) ** 2) * deg, R + 0.05); const pg = [];
    for (const [nm, shape, pr, az, wd, hd, side] of [['earA', 'sock', 'sock2', -70, 20, 46, -1], ['earB', 'sock', 'sock', -96, 20, 46, -1], ['earC', 'shorts', 'hearts', 66, 36, 36, 1]]) {
      const el = a => (57 - 0.0042 * (a + 5) ** 2) - 1; for (const u of shape === 'sock' ? [0.25] : [0.14, 0.86]) pg.push(az + (u - 0.5) * wd);
      piece(nm, shape, pr, (u, v, k) => { const t = ph(k), a = az + (u - 0.5) * wd; return sph((a + side * 3 * v * sin(t + az)) * deg, (el(a) - v * hd) * deg, R + 0.1 + v * (0.34 + 0.24 * sin(2 * t + az * 0.03)) + 0.05 * v * sin(u * 7 + t)); }, head, CNT, L); }
    part('band', tubeOf(56, 6, 0.026, s => arc(mix(-150, 140, s))), ropeMat, head, 1, {}); part('bandpegs', pegs(pg.length, () => pg.map(a => [arc(a), sub(arc(a + 2), arc(a)), sub(sph(a * deg, 0, R), arc(a))]), 1.7), pegMat, head, 1, {});
  }
  // The nightcap: a striped sheet, twisted to a point, a balled-up yellow sock for a pompom.
  if (full || opts.cap !== false) {
    const TH = 35 * deg, ns = 44, na = 48, dirx = cos(3.2), diry = sin(3.2);
    const C = (s, k) => { const t = ph(k), b = ss(0.22, 0.95, s), q = b * (2.55 + 0.1 * sin(t)), sway = b * b * 0.3 * sin(t + 0.6), up = R * cos(TH) - 0.12 + 1.75 * sin(min(1, s * 1.75) * PI / 2) - 1.1 * ss(0.5, 1, s) * (1 + 0.2 * sin(t * 2 + 1)); return [q * dirx - sway * diry, q * diry + sway * dirx, up]; };
    const Rr = s => mix(R * sin(TH) + 0.1, 0.2, clamp(s * 1.04) ** 0.86) + 0.12 * sin(PI * clamp(s / 0.5));
    const faces = [], tex = []; for (let i = 0; i <= ns; i++) for (let j = 0; j <= na; j++) tex.push([j / na, i / ns]);
    const at = k => { k %= CNT - 1; const a = new Float32Array((ns + 1) * na * 3); let A = [1, 0, 0]; for (let i = 0; i <= ns; i++) { const s = i / ns, c = C(s, k), T = norm(sub(C(s + 0.01, k), C(max(0, s - 0.01), k))); A = norm(sub(A, [T[0] * (A[0] * T[0] + A[1] * T[1] + A[2] * T[2]), T[1] * (A[0] * T[0] + A[1] * T[1] + A[2] * T[2]), T[2] * (A[0] * T[0] + A[1] * T[1] + A[2] * T[2])])); const B = cross(T, A);
      for (let j = 0; j < na; j++) { const q = TAU * j / na, f = 1 + 0.055 * ss(0.08, 0.5, s) * sin(6 * q + 5 * s) + 0.03 * ss(0, 0.2, s) * sin(3 * q + 1), r = Rr(s) * f; for (let e = 0; e < 3; e++) a[(i * na + j) * 3 + e] = c[e] + r * (A[e] * cos(q) + B[e] * sin(q)); } } return a; };
    for (let i = 0; i < ns; i++) for (let j = 0; j < na; j++) faces.push([i * na + j, i * na + (j + 1) % na, (i + 1) * na + (j + 1) % na, (i + 1) * na + j]);
    const uvOf = faces.flatMap((f, n) => { const i = floor(n / na), j = n % na; return [[j / na, i / ns], [(j + 1) / na, i / ns], [(j + 1) / na, (i + 1) / ns], [j / na, (i + 1) / ns]]; });
    const body = baked(K, `${tag}_capbody`, faces, null, print(K, 'cap'), cap, CNT, at, { ...L }); const l = body.data.uv_layers.new({ name: 'UVMap' }); l.data.foreach_set('uv', new Float32Array(uvOf.flat())); K.ink(body, 0.04); all.push(body);
    // rolled brim, lumpy like a folded sheet
    const nb = 72, mb = 14, bf = [], bat = () => { const a = []; for (let i = 0; i < nb; i++) { const q = TAU * i / nb, lump = 1 + 0.1 * sin(9 * q) + 0.05 * sin(4 * q + 1); for (let j = 0; j < mb; j++) { const p = TAU * j / mb, rr = R * sin(TH) + 0.1 + 0.2 * lump * cos(p), z = R * cos(TH) + 0.05 + 0.27 * lump * sin(p); a.push(rr * cos(q), rr * sin(q), z); } } return new Float32Array(a); };
    for (let i = 0; i < nb; i++) for (let j = 0; j < mb; j++) bf.push([i * mb + j, ((i + 1) % nb) * mb + j, ((i + 1) % nb) * mb + (j + 1) % mb, i * mb + (j + 1) % mb]);
    all.push(baked(K, `${tag}_brim`, bf, null, K.toon('cloth', { name: 'laundry_brim', nightTint: 0.4, glow: 0.05, rim: 0.15 }), cap, 1, bat, { ink: 0.04 }));
    const pr = 0.5, ps = []; { const m = 20, r = 14; for (let i = 0; i <= r; i++) for (let j = 0; j < m; j++) { const a = PI * i / r, b = TAU * j / m, w = pr * (1 + 0.07 * sin(5 * b + 4 * a) * sin(a)); ps.push([w * sin(a) * cos(b), w * sin(a) * sin(b), w * cos(a)]); } const pf = []; for (let i = 0; i < r; i++) for (let j = 0; j < m; j++) pf.push([i * m + j, (i + 1) * m + j, (i + 1) * m + (j + 1) % m, i * m + (j + 1) % m]);
      all.push(baked(K, `${tag}_pompom`, pf, null, K.toon(['#FFD24A', '#F08A4A'], { name: 'laundry_pom', nightTint: 0.35, glow: 0.05 }), cap, CNT, k => { const e = C(1.02, k % (CNT - 1)); return new Float32Array(ps.flatMap(p => [p[0] + e[0], p[1] + e[1], p[2] + e[2] - 0.2])); }, { ...L, sub: 1, ink: 0.04 })); }
    cap.rotation_euler = [-24 * deg, -27 * deg, 0];
  }
  if (full) { const { D } = K, sc = K.scene(), col = D.collections.new('laundry_baked'); for (const o of [root, trail, head, cap, ...all]) { col.objects.link(o); sc.collection.objects.unlink(o); } sc.collection.children.link(col);
    try { const w = await ba.session.save({ path: file, copy: true, compress: true }); K.problems.push(`laundry note: baked ${all.length} objects, ${w.bytes} bytes into ${file}`); } catch (e) { K.problems.push('laundry could not save its bake: ' + String(e.message || e).slice(0, 200)); } }
  }
  if (full) { const drop = all.filter(o => (opts.worn === false && /_(ear|band)/.test(o.name)) || (opts.cap === false && /_(cap|brim|pompom)/.test(o.name))); all = all.filter(o => !drop.includes(o)); for (const o of drop) K.D.objects.remove(o); }
  const cat = K.empty(`${tag}_cat`, head); cat.location = [0.6, -0.2, 2.9];
  if (opts.moon) { const m = opts.moon, find = o => /_top$/.test(o.name) ? o : Array.from(o.children).map(find).find(Boolean), top = find(m), con = (ob, type, target) => { const c = ob.constraints.new(type); c.target = target; return c; };
    con(trail, 'COPY_LOCATION', m); con(head, 'COPY_LOCATION', m); con(head, 'COPY_ROTATION', m).use_z = false; if (top) con(head, 'COPY_SCALE', top); }
  function mine(p) { return all.filter(o => { for (let q = o.parent; q; q = q.parent) if (q.name === p.name) return true; return false; }); }
  const capOn = frame => { showFrom(mine(cap), frame, true); K.key(cap, 'location', [[frame, [-0.8, 1.6, 2.6]], [frame + 7, [0, 0, 0]], [frame + 40, [0, 0, 0]]]); K.key(cap, 'scale', [[frame, [0.8, 0.8, 1.3]], [frame + 7, [0.97, 0.97, 1.06]], [frame + 10, [1.07, 1.07, 0.8]], [frame + 14, [0.98, 0.98, 1.08]], [frame + 19, [1, 1, 1]]]); };
  const grab = (frame, capDelay = 12) => { showFrom(all.filter(o => !mine(cap).includes(o)), frame, true); K.key(trail, 'scale', [[frame, [1.2, 0.3, 1.1]], [frame + 6, [0.95, 1.12, 0.96]], [frame + 11, [1, 0.97, 1.02]], [frame + 16, [1, 1, 1]]]); if (opts.cap !== false) capOn(frame + capDelay); };
  if (data && opts.moon) { showFrom(all.filter(o => o.name.includes('ear') || o.name.includes('band')), 698, true); if (opts.cap !== false) capOn(705); }
  const attach = m => { root.parent = m; return root; };
  return { root, trail, head, cap, grab, capOn, attach, from: data ? 'blood' : 'maths', show: f => showFrom(all, f, true), hide: f => showFrom(all, f, false), sockets: { cat, trail } };
}
