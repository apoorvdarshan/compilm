// Distance: everything far away, painted flat like a storybook backdrop and lit by nothing, so it always sits right behind
// the set. Depth is colour only: near = deep teal/violet, far = the colour of the sky. Reads the globals `dusk` and `glow`.
//   const d = await K.asset('distance', { set: 'paddy' | 'village' | 'hill', train: true, birds: true, village: true, pylons: true });
//   ridges:false and ground:false leave out the mountains and fields and keep only the living things.
//   d.train(f0, f1, x0, x1)   the little train crosses from x0 to x1 (metres) between two frames
//   d.birds(f0, f1, [x,y,z], [x,y,z])   the flock flies from A to B (the last bird is late and flaps twice as hard)
// Without those calls both follow SCHED below, so every shot already has something moving far away.
import { SHOTS } from '../story.js';
const PI = Math.PI, sin = Math.sin, cos = Math.cos, abs = Math.abs;
const hash = n => { const x = sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const mix = (a, b, t) => a + (b - a) * t, smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const tri = x => abs(((x % 1) + 1) % 1 - 0.5) * 4 - 1;

const SETS = {
  paddy: { c: [0, -8], z: 0, span: [-80, 80], tall: 1, near: 96, trackY: 150, gap: 1, flock: 1 },
  village: { c: [0, 28], z: 0, span: [-180, 180], tall: 1.9, near: 74, trackY: 175, gap: 0, flock: 1 },
  hill: { c: [0, 0], z: -25, span: [-125, 125], tall: 1.5, near: 110, trackY: 165, gap: 1, flock: 1 },
};
// far to near: [shade, lit, rim, mist] by day, by night, and at dusk 0.4..0.7, where every layer back is paler and the last is nearly the sky
const LAYERS = [
  { R: 410, H: 66, n: 9, kind: 'mount', w: 1.5, day: ['#EE8FB2', '#FBAFA6', '#FFF2C4', '#FFD3A6'], night: ['#86A5F2', '#A5BFFA', '#F0F6FF', '#C3D6FF'], mid: ['#E29ABF', '#EDA9C2', '#FFDCD6', '#EFA4BC'] },
  { R: 345, H: 47, n: 13, kind: 'mount', w: 1.35, day: ['#C274BC', '#E592BA', '#FFDCA0', '#FFBCA8'], night: ['#6486E2', '#83A3F2', '#DDE9FF', '#ABC4FA'], mid: ['#C996D0', '#D9A6D0', '#FFD4DA', '#E8A4C4'] },
  { R: 285, H: 35, n: 17, kind: 'mount', w: 1.25, day: ['#9A67BE', '#C481C2', '#FFBE8E', '#F6A2B2'], night: ['#4768CE', '#6386E4', '#C6DAFF', '#8FADF4'], mid: ['#B490D6', '#C6A0D8', '#F9CCDF', '#DCA3CC'] },
  { R: 235, H: 15, n: 0, kind: 'forest', day: ['#6460B4', '#7F7CC6', '#FFB28C', '#D58FC0'], night: ['#3757BC', '#4C74D2', '#B4D0FF', '#7596EA'], mid: ['#9F87D2', '#AF97D8', '#F0C2E0', '#CB9DD2'] },
  { R: 205, H: 9, n: 0, kind: 'forest', day: ['#41689F', '#4F92A8', '#FFC07C', '#A884C4'], night: ['#2C4CAE', '#3E70C8', '#A4CCFF', '#6386E0'], mid: ['#8D80CC', '#9A92D4', '#E4BAE0', '#B897D2'] },
];
const HAZE = ['#FFBFAE', '#93AFF6', '#DBA2CA'], NIGHT = '#8DA4FF';
const SCHED = { // shot: { train: [centre x, direction], birds: [x, y, z at mid shot] }
  paddy: { s01: { birds: [2, 84, 32] }, s02: { train: [22, 1], birds: [0, 96, 28] }, s03: { birds: [3, 130, 30] }, s04: { birds: [-6, 120, 32] }, s05: { train: [-15, -1] }, s06: { birds: [3, 96, 29] }, s08: { train: [6, 1], birds: [6, 110, 30] } },
  village: { s07: {}, s09: { birds: [-4, 130, 46] }, s10: {}, s11: { birds: [6, 120, 44] } },
  hill: { s12: { train: [-18, 1], birds: [-6, 80, 14] }, s13: { birds: [-12, 90, 22] }, s14: { train: [-10, 1], birds: [14, 95, 12] }, s15: {}, s16: { train: [10, -1] }, s17: { train: [168, -1], birds: [78, 84, 24] } },
};

const built = {}; // a set and a shot may both ask for the same distance: the second one gets the first one back
export async function build(K, o = {}) {
  const set = SETS[o.set] ? o.set : 'paddy', S = SETS[set], hex = K.hex, D = K.D;
  if (!o.preview && built[set] && D.objects.get('distance_' + set)) return built[set];
  const root = K.empty('distance_' + set), [cx, cy] = S.c;
  const lerp3 = (a, b, t) => [0, 1, 2].map(i => mix(a[i], b[i], t)), hd = hex(HAZE[0]), hn = hex(HAZE[1]), nt3 = hex(NIGHT);
  // ---- materials
  // Warm day mixed with blue night turns grey, and pushing saturation there made hills heavy. So dusk 0.4..0.7 has its own painted colours:
  // weight `mid` is exactly 0 up to 0.25 (s01-s06) and from 0.8 on; the gentle saturation push only lives outside it.
  const calc = nt => (op, a, b) => { const x = nt.nodes.new('ShaderNodeMath'); x.operation = op; [a, b].forEach((v, i) => { if (v && v.node) nt.links.new(v, x.inputs[i]); else x.inputs[i].default_value = v; }); return x.outputs.get('Value'); };
  const midW = nt => { const st = (lo, hi) => { const r = nt.nodes.new('ShaderNodeMapRange'); r.interpolation_type = 'SMOOTHSTEP'; nt.links.new(K.globalNode(nt, 'dusk'), r.inputs.get('Value')); r.inputs.get('From Min').default_value = lo; r.inputs.get('From Max').default_value = hi; return r.outputs.get('Result'); }, q = calc(nt); return q('MULTIPLY', st(0.25, 0.4), q('SUBTRACT', 1, st(0.7, 0.8))); };
  const vivid = (nt, c, w) => { const q = calc(nt), d = K.globalNode(nt, 'dusk'), push = q('MULTIPLY', 2.0, q('MULTIPLY', d, q('SUBTRACT', 1, d)));
    const h = nt.nodes.new('ShaderNodeHueSaturation'); nt.links.new(q('ADD', 1, q('MULTIPLY', push, q('SUBTRACT', 1, w))), h.inputs.get('Saturation')); nt.links.new(c, h.inputs.get('Color')); return h.outputs.get('Color'); };
  const flat = D.materials.get('dist_flat') || (() => { const m = D.materials.new('dist_flat'); m.use_nodes = true; const nt = m.node_tree; nt.nodes.clear();
    const at = n => { const a = nt.nodes.new('ShaderNodeAttribute'); a.attribute_type = 'GEOMETRY'; a.attribute_name = n; return a.outputs.get('Color'); };
    const e = nt.nodes.new('ShaderNodeEmission'), out = nt.nodes.new('ShaderNodeOutputMaterial'); const w = midW(nt); nt.links.new(vivid(nt, K.mixRGB(nt, 'MIX', w, K.mixRGB(nt, 'MIX', K.globalNode(nt, 'dusk'), at('cd'), at('cn')), at('cm')), w), e.inputs.get('Color'));
    nt.links.new(e.outputs.get('Emission'), out.inputs.get('Surface')); return m; })();
  const ridgeMat = (L, i) => { const m = D.materials.new(`dist_ridge${i}`); m.use_nodes = true; const nt = m.node_tree; nt.nodes.clear(); const n = t => nt.nodes.new(t), dusk = K.globalNode(nt, 'dusk');
    const a = n('ShaderNodeAttribute'); a.attribute_type = 'GEOMETRY'; a.attribute_name = 'm'; const sep = n('ShaderNodeSeparateXYZ'); nt.links.new(a.outputs.get('Vector'), sep.inputs[0]);
    const step = (s, lo, hi, to = 1) => { const r = n('ShaderNodeMapRange'); r.interpolation_type = 'SMOOTHSTEP'; nt.links.new(s, r.inputs.get('Value')); r.inputs.get('From Min').default_value = lo; r.inputs.get('From Max').default_value = hi; r.inputs.get('To Max').default_value = to; return r.outputs.get('Result'); };
    const mw = midW(nt), [shade, lit, rim, mist] = L.day.map((c, k) => K.mixRGB(nt, 'MIX', mw, K.mixRGB(nt, 'MIX', dusk, hex(c), hex(L.night[k])), hex(L.mid[k])));
    let c = K.mixRGB(nt, 'MIX', step(sep.outputs.get('Y'), -0.02, 0.02), shade, lit); const w = L.R * 0.0021;
    c = K.mixRGB(nt, 'MIX', step(sep.outputs.get('X'), 0.04, 0.8), mist, c);
    const inv = n('ShaderNodeMath'); inv.operation = 'SUBTRACT'; inv.inputs[0].default_value = 0.85; nt.links.new(step(sep.outputs.get('Z'), w * 0.55, w, 0.85), inv.inputs[1]);
    c = K.mixRGB(nt, 'MIX', inv.outputs.get('Value'), c, rim);
    const e = n('ShaderNodeEmission'), out = n('ShaderNodeOutputMaterial'); nt.links.new(vivid(nt, c, mw), e.inputs.get('Color')); nt.links.new(e.outputs.get('Emission'), out.inputs.get('Surface')); return m; };
  // ---- painter: quads and fans with baked day and night colour
  const brush = () => ({ v: [], f: [], cd: [], cn: [], cm: [] }), hm = hex(HAZE[2]);
  const between = (d, n, haze = 0) => { const c = lerp3(d, n, 0.5), l = 0.21 * c[0] + 0.72 * c[1] + 0.07 * c[2]; return lerp3(c.map(x => Math.max(0, l + (x - l) * 1.2)), hm, haze); };
  const tone = (c, haze = 0, lamp = 0) => { const t = tone2(c, haze, lamp); t.push(lamp ? lerp3(t[0], t[1], 0.55) : between(t[0], t[1], Math.min(0.75, 0.05 + haze * 1.1))); return t; };
  const tone2 = (c, haze, lamp) => { const h = hex(c); return lamp ? [lerp3(h, [1, 1, 1], 0.12), [0, 1, 2].map(i => h[i] * (1 + lamp))] : [lerp3(h, hd, haze), lerp3([0, 1, 2].map(i => h[i] * nt3[i] * 1.05), hn, haze * 0.8 + 0.06)]; };
  const face = (p, pts, t, t2) => { const b = p.v.length; pts.forEach((q, i) => { p.v.push(q); const u = t2 && i >= pts.length / 2 ? t2 : t; p.cd.push(...u[0], 1); p.cn.push(...u[1], 1); p.cm.push(...(u[2] || between(u[0], u[1])), 1); }); p.f.push(pts.map((_, i) => b + i)); };
  const paint = (p, name, parent) => { const ob = K.mesh(name, p.v, p.f, flat, parent, false); for (const k of ['cd', 'cn', 'cm']) { const a = ob.data.attributes.new({ name: k, type: 'FLOAT_COLOR', domain: 'POINT' }); a.data.foreach_set('color', new Float32Array(p[k])); } ob.visible_shadow = false; return ob; };
  // local frame standing at angle a, radius R: x along the horizon, y away from the viewer, z up
  const at = (a, R, z0 = 0) => (x, y, z) => [cx + (R + y) * sin(a) + x * cos(a), cy + (R + y) * cos(a) - x * sin(a), S.z + z0 + z];
  const plain = (X, Y, z0 = 0) => (x, y, z) => [X + x, Y + y, S.z + z0 + z];
  const disc = (p, T, x, y, z, r, t, n = 14, sq = 1) => face(p, Array.from({ length: n }, (_, i) => T(x + r * cos(2 * PI * i / n), y, z + r * sq * sin(2 * PI * i / n))), t);
  const rect = (p, T, x0, x1, z0, z1, y, t, t2) => face(p, [T(x0, y, z0), T(x1, y, z0), T(x1, y, z1), T(x0, y, z1)], t, t2);
  const bar = (p, T, x0, z0, x1, z1, y, w, t) => { const L = Math.hypot(x1 - x0, z1 - z0) || 1, nx = -(z1 - z0) / L * w / 2, nz = (x1 - x0) / L * w / 2; face(p, [T(x0 - nx, y, z0 - nz), T(x1 - nx, y, z1 - nz), T(x1 + nx, y, z1 + nz), T(x0 + nx, y, z0 + nz)], t); };

  // ---- ground: broad bands of field so nothing ends in a void
  if (o.ground !== false) { const p = brush(), cols = ['#8FD08A', '#F7B7A8', '#74BF95', '#B9D98A', '#F4A9B4', '#7FB7A8', '#A9CE94', '#E7A3BC', '#8FA8B8'], A = [Math.max(-180, S.span[0] - 12), Math.min(180, S.span[1] + 12)];
    for (let i = 0; i < 9; i++) { const r0 = S.near + i * 14, r1 = i === 8 ? 420 : r0 + 14, t = tone(cols[i], 0.2 + i * 0.07); for (let k = 0; k < 48; k++) { const a = u => (A[0] + (A[1] - A[0]) * u / 48) * PI / 180, g = (q, r) => [cx + r * sin(q), cy + r * cos(q), S.z - 0.2]; face(p, [g(a(k), r0), g(a(k), r1), g(a(k + 1), r1), g(a(k + 1), r0)], t); } }
    paint(p, 'dist_ground', root); }

  // ---- ridges
  const a0 = S.span[0] * PI / 180, a1 = S.span[1] * PI / 180, full = S.span[1] === 180;
  if (o.ridges !== false) LAYERS.forEach((L, li) => { const v = [], f = [], m = [], H = L.H * S.tall;
    if (L.kind === 'mount') { const n = Math.round(L.n * (a1 - a0) / 2.8), pitch = (a1 - a0) * L.R / n, C = full ? 48 : 64, rows = [0, 0.12, 0.26, 0.42, 0.58, 0.74, 0.87, 0.95, 1];
      for (let i = 0; i <= n - (full ? 1 : 0); i++) { const s = li * 40 + i, ac = a0 + (a1 - a0) * i / n + (hash(s) - 0.5) * 0.45 * pitch / L.R, dip = S.gap ? 0.5 + 0.5 * smooth(0.02, 0.42, abs(ac - 0.03)) : 1;
        const h = H * dip * mix(0.62, 1, hash(s + 9)), w = pitch * L.w * mix(0.85, 1.25, hash(s + 5)) * (0.75 + dip * 0.25), p = mix(1.15, 1.7, hash(s + 3)), sk = (hash(s + 7) - 0.5) * 0.5, R = L.R + (i % 3) * 5, toC = ac > 0 ? -1 : 1, ear = li === 0 && i % 4 === 1, ph = hash(s + 2) * 9;
        const crest = x => { const u = x + sk * (1 - x * x) * 0.6; let y = Math.pow(Math.max(0, cos(u * PI / 2)), p); if (ear) y = Math.max(y * 0.74, 1 - Math.pow(abs(u + 0.27) / 0.3, 0.9) * 0.42, 0.93 - Math.pow(abs(u - 0.22) / 0.28, 0.9) * 0.42) * smooth(1, 0.55, abs(u)); return h * (y + (0.028 * sin(x * 11 + ph) + 0.018 * sin(x * 23 + ph * 2)) * smooth(1, 0.7, abs(x))); };
        const px = -sk * 0.6, b = v.length;
        for (let j = 0; j <= C; j++) { const x = j / C * 2 - 1, y = Math.max(0.01, crest(x)), sl = (crest(x + 0.01) - crest(x - 0.01)) / (0.02 * w), k = 1 / Math.sqrt(1 + sl * sl);
          for (const t of rows) { const z = y * t, q = z / h, a = ac + x * w / L.R; v.push([cx + R * sin(a), cy + R * cos(a), S.z + z]);
            const edge = px + (1 - q) * 0.34 * -toC + 0.085 * tri(q * 3.1 + ph) * (0.4 + (1 - q)); let side = (x - edge) * toC; side = Math.max(side, 0.05 - abs(x - (px - toC * (0.3 + (1 - q) * 0.42))) - q * 0.09); m.push(z / (H * 0.62), side, (y - z) * k); } }
        const W = rows.length; for (let j = 0; j < C; j++) for (let r = 0; r < W - 1; r++) f.push([b + j * W + r, b + (j + 1) * W + r, b + (j + 1) * W + r + 1, b + j * W + r + 1]); }
    } else { for (let q = 0; q < 3; q++) { const R = L.R - q * 6, len = (a1 - a0) * R, step = full ? 0.85 : 0.6, N = Math.round(len / step), trees = [], hs = 1 - q * 0.27, b = v.length;
        for (let x = 0, i = 0; x < len; i++) { const s = li * 1000 + q * 300 + i, ced = hash(s) < 0.3; trees.push(ced ? { x, r: mix(1.5, 2.2, hash(s + 1)), h: mix(6, 9.5, hash(s + 2)), c: 1 } : { x, r: mix(2.6, 4.8, hash(s + 1)), h: mix(0.6, 2.4, hash(s + 2)), c: 0 }); x += ced ? 2.4 : mix(3, 5.6, hash(s + 4)); }
        let k0 = 0; const rows = [0, 0.4, 0.7, 0.87, 1];
        for (let j = 0; j <= N; j++) { const x = j * step, a = a0 + x / R, dip = S.gap ? mix(0.4, 1, smooth(0.04, 0.4, abs(a))) : 1, hill = H * hs * dip * (0.55 + 0.25 * sin(a * 9 + li * 2 + q) + 0.2 * sin(a * 21 + q * 3)); while (k0 < trees.length - 1 && trees[k0].x < x - 9) k0++;
          let top = 0, rel = 0; for (let k = k0; k < trees.length && trees[k].x < x + 9; k++) { const t = trees[k], d = (x - t.x) / t.r; if (abs(d) >= 1) continue; const y = t.c ? t.h * Math.pow(1 - abs(d), 0.8) : t.h + t.r * Math.sqrt(1 - d * d); if (y > top) { top = y; rel = d; } }
          const y = Math.max(0.5, hill) + top * (0.6 + 0.4 * dip), side0 = a > 0 ? -1 : 1; for (const t of rows) { const z = y * t; v.push([cx + R * sin(a), cy + R * cos(a), S.z + z]); m.push(z / (H * 0.5), Math.max(1.5 - (y - z) * 0.55 + rel * side0 * 0.6, -1), (y - z) * 0.9); } }
        const W = rows.length; for (let j = 0; j < N; j++) for (let r = 0; r < W - 1; r++) f.push([b + j * W + r, b + (j + 1) * W + r, b + (j + 1) * W + r + 1, b + j * W + r + 1]); } }
    const ob = K.mesh('dist_ridge' + li, v, f, ridgeMat(L, `${li}_${set}`), root, false); const at2 = ob.data.attributes.new({ name: 'm', type: 'FLOAT_VECTOR', domain: 'POINT' }); at2.data.foreach_set('vector', new Float32Array(m)); ob.visible_shadow = false;
    // flat scroll-painting mist lying between the ridges, drifting sideways
    if (L.kind === 'mount') { const p = brush(), pv = K.empty('dist_mist_pivot' + li, root); pv.location = [cx, cy, 0]; const t = [lerp3(hex(L.day[3]), [1, 1, 1], 0.12), lerp3(hex(L.night[3]), [1, 1, 1], 0.1), lerp3(hex(L.mid[3]), [1, 1, 1], 0.12)], g = Math.round(5 * (a1 - a0) / 2.8), R = L.R - 9;
      for (let i = 0; i < g; i++) { const ac = a0 + (a1 - a0) * (i + 0.2 + 0.6 * hash(li * 50 + i)) / g, z0 = H * mix(0.16, 0.3, hash(li * 60 + i)); let xo = 0;
        for (let k = 0; k < 3; k++) { const hh = Math.min(2.1, H * mix(0.03, 0.05, hash(i * 7 + k + li))), len = L.R * mix(0.16, 0.34, hash(i * 11 + k * 3 + li)) * (1 - k * 0.22), z = z0 + k * hh * 1.92, pts = []; xo += (hash(i * 5 + k) - 0.5) * len * 0.7;
          for (const [sx, s0] of [[1, -PI / 2], [-1, PI / 2]]) for (let e = 0; e <= 8; e++) { const q = s0 + PI * e / 8; pts.push([xo + sx * len / 2 + hh * cos(q), z + hh * sin(q)]); }
          face(p, pts.map(([x, zz]) => { const a = ac + x / R; return [R * sin(a), R * cos(a), S.z + zz]; }), t); } }
      paint(p, 'dist_mist' + li, pv); K.key(pv, 'rotation_euler', [[1, [0, 0, -0.05 * (li % 2 ? -1 : 1)]], [1200, [0, 0, 0.05 * (li % 2 ? -1 : 1)]]], 'LINEAR'); } });

  // ---- far hamlets: roofs, lit windows, a bath-house chimney, round trees
  const roofs = ['#4F7FC0', '#D8685A', '#5A6FB4', '#3E9A9C', '#B8587C'], dark = ['#34559E', '#A8436A', '#3F4C98', '#256F8C', '#853A72'], walls = ['#FFE0C4', '#F7C6B8', '#E9C2DA', '#FFD3A8'];
  if (o.village !== false) { const p = brush();
    // [roof, roof in shade]; a house either shows its long tiled slope or its gable end
    const house = (T, s, hz) => { const w = mix(6, 9, hash(s)), two = hash(s + 1) > 0.5, h = two ? 5.1 : 2.9, k = Math.floor(hash(s + 2) * 5), rc = tone(roofs[k], hz), rd = tone(dark[k], hz), wc = tone(walls[Math.floor(hash(s + 3) * 4)], hz), wood = tone('#8D62A0', hz), cap = tone('#FFE0AE', hz * 0.4), gable = hash(s + 8) < 0.42, rh = gable ? w * 0.36 : mix(2.3, 3.1, hash(s + 4));
      rect(p, T, -w / 2, w / 2, -1, h, -3, wc); rect(p, T, -w / 2, w / 2, -1, 0.55, -3.1, wood); rect(p, T, -w / 2, w / 2, h - 0.55, h, -3.1, wood);
      const slope = (x, z0, r, y0, inset) => { const n = 4, X = t => x + 0.9 - inset * t, Z = t => z0 - 0.35 + r * Math.pow(t, 1.3); for (let i = 0; i < n; i++) { const a = i / n, b = (i + 1) / n, c = u => [0, 1, 2].map(q => lerp3(rd[q], rc[q], u)); face(p, [T(-X(a), y0 + a * 2, Z(a)), T(X(a), y0 + a * 2, Z(a)), T(X(b), y0 + b * 2, Z(b)), T(-X(b), y0 + b * 2, Z(b))], c(a), c(b)); }
        for (let q = -x + 0.4; q < x; q += 1.05) bar(p, T, q * X(0) / x, Z(0), q * X(1) / x, Z(1), y0 - 0.12, 0.13, rd); bar(p, T, -X(0), Z(0), X(0), Z(0), y0 - 0.2, 0.26, cap); };
      if (gable) { face(p, [T(-w / 2, -3, h), T(w / 2, -3, h), T(0, -3, h + rh)], wc); disc(p, T, 0, -3.1, h + rh * 0.42, 0.42, wood, 10); for (const d of [-1, 1]) { bar(p, T, d * (w / 2 + 0.95), h - 0.6, 0, h + rh + 0.3, -3.6, 0.62, rc); bar(p, T, d * (w / 2 + 0.95), h - 0.24, 0, h + rh + 0.68, -3.65, 0.16, cap); } }
      else { slope(w / 2, h, rh, -4, 1.5); bar(p, T, -w / 2 + 0.5, h + rh - 0.2, w / 2 - 0.5, h + rh - 0.2, -2.2, 0.5, rd); bar(p, T, -w / 2 + 0.4, h + rh + 0.1, w / 2 - 0.4, h + rh + 0.1, -2.3, 0.18, cap); for (const d of [-1, 1]) disc(p, T, d * (w / 2 - 0.5), -2.4, h + rh - 0.05, 0.42, rd, 8); }
      if (two) slope(w / 2, 2.75, 0.75, -4.6, 0.3);
      const nw = Math.floor(w / 2.4); for (let fl = 0; fl < (two ? 2 : 1); fl++) for (let i = 0; i < nw; i++) { const x = (i - (nw - 1) / 2) * 2.25, on = hash(s * 3 + i + fl * 7) < 0.74, z0 = fl ? 3.55 : 0.75, z1 = fl ? 4.55 : 2.1; rect(p, T, x - 0.82, x + 0.82, z0 - 0.12, z1 + 0.12, -3.2, wood); rect(p, T, x - 0.68, x + 0.68, z0, z1, -3.3, on ? tone(hash(s + i) < 0.35 ? '#FFBE62' : '#FFE08A', 0, 0.35) : tone('#7C84CC', hz)); rect(p, T, x - 0.06, x + 0.06, z0, z1, -3.4, wood); } };
    // tree: a cloud of leaves, sunset catching its crown from behind, light side towards the sun
    const tree = (T, x, y, r, s, hz) => { const d = hash(s + 11) < 0.5 ? 1 : -1, c = [[0, 0.95, 0.86], [-0.72, 0.6, 0.6], [0.74, 0.62, 0.56], [-0.42, 1.4, 0.58], [0.4, 1.46, 0.52], [0, 0.4, 0.8]], sh = tone('#2B6F8A', hz), li = tone('#4FA585', hz), hi = tone('#8CCB7C', hz * 0.8), rim = tone('#FFD08E', hz * 0.4);
      for (const [a, b, q] of c) disc(p, T, x + a * r * d, y + 0.12, r * b + r * 0.07, r * q * 1.03, rim, 14); for (const [a, b, q] of c) disc(p, T, x + a * r * d, y, r * b, r * q, sh, 14);
      for (const [a, b, q] of c.slice(0, 5)) disc(p, T, x + (a + 0.09) * r * d, y - 0.12, r * (b + 0.13), r * q * 0.74, li, 12); for (const [a, b, q] of [c[3], c[4], c[2]]) disc(p, T, x + (a + 0.14) * r * d, y - 0.24, r * (b + 0.24), r * q * 0.36, hi, 10); };
    const cedar = (T, x, y, h, hz) => { const sh = tone('#2A5F8C', hz), li = tone('#4A93A0', hz), rim = tone('#FFD08E', hz * 0.4); for (const [t, g, o, z] of [[rim, 0.18, 0.1, 0.22], [sh, 0, 0, 0]]) for (let i = 0; i < 3; i++) { const b = h * (0.06 + i * 0.27), w = h * (0.21 - i * 0.045) + g; face(p, [T(x - w, y + o, b + z), T(x + w, y + o, b + z), T(x + w * 0.12, y + o, b + h * 0.42 + z), T(x - w * 0.12, y + o, b + h * 0.42 + z)], t); } for (let i = 0; i < 3; i++) { const b = h * (0.1 + i * 0.27), w = h * (0.15 - i * 0.035); face(p, [T(x, y - 0.1, b), T(x + w, y - 0.1, b), T(x + w * 0.2, y - 0.1, b + h * 0.3), T(x, y - 0.1, b + h * 0.3)], li); } };
    // rows of houses: [centre angle, houses per row, rows, metres up per row]
    const cl = set === 'paddy' ? [[-0.44, 7, 2, 1.6], [-0.2, 4, 1, 0], [0.24, 5, 2, 1.6], [0.52, 7, 2, 2], [-0.82, 5, 1, 0], [0.92, 5, 1, 0]] : set === 'hill' ? [[-0.36, 6, 3, 1.4], [-0.1, 4, 2, 1], [0.22, 6, 3, 1.4], [0.7, 8, 3, 1.6], [-0.9, 5, 2, 1], [1.15, 5, 2, 1]] : [[0, 9, 5, 4.2], [-0.75, 6, 3, 3], [0.75, 6, 3, 3], [-1.57, 9, 4, 4], [PI, 9, 4, 4.2], [2.3, 5, 2, 3], [-2.3, 5, 2, 3]];
    const R0 = { paddy: 128, village: 112, hill: 124 }[set];
    for (const [c, [ac, n, rows, up]] of cl.entries()) for (let q = rows - 1; q >= 0; q--) { const R = R0 + q * 13, hz = 0.08 + q * 0.06, gap = 10.4, wide = (n - q * 0.7) * gap / 2 + 5;
      if (up) { const T = at(ac, R), m = 14, Z = x => q * up + 0.35 + 0.5 * sin(x * 0.13 + q * 2 + c), e = x => smooth(wide, wide - 9, abs(x)); for (let i = 0; i < m; i++) { const x0 = mix(-wide, wide, i / m), x1 = mix(-wide, wide, (i + 1) / m), y0 = -5.4 + x0 * x0 / (2 * R) * -1, y1 = -5.4 - x1 * x1 / (2 * R); face(p, [T(x0, y0, -1), T(x1, y1, -1), T(x1, y1, -1 + (Z(x1) + 1) * e(x1)), T(x0, y0, -1 + (Z(x0) + 1) * e(x0))], tone('#5C8FA6', hz + 0.05), tone('#86C08E', hz)); } }
      for (let i = 0; i < n; i++) { const s = c * 53 + q * 17 + i * 1.7 + 4; if (abs(i - (n - 1) / 2) * gap > wide - 4) continue; const a = ac + ((i - (n - 1) / 2) * gap + (q % 2) * 4 + (hash(s + 5) - 0.5) * 2.4) / R, T = at(a, R + hash(s + 9) * 2.5, q * up);
        if (hash(s + 12) < 0.84) house(T, s, hz); else { tree(T, -2, -3, 2.6, s, hz); cedar(T, 1.8, -2.6, 9, hz); } if (hash(s + 6) < 0.6) tree(T, 5.3, -4.4, mix(1.3, 2.1, hash(s + 7)), s, hz); else if (hash(s + 6) < 0.8) cedar(T, 5.2, 1.5, mix(7, 11, hash(s + 7)), hz + 0.05); } }
    // chimney of the bath house
    const T = at(set === 'village' ? 0.055 : cl[2][0] + 0.035, R0 + 3, 0), q = tone('#E88A78', 0.15), r = tone('#FFF0DC', 0.1); bar(p, T, 0, 0, 0, 13, -5, 1.15, q); for (const z of [9.6, 11.6]) rect(p, T, -0.62, 0.62, z, z + 0.8, -5.1, r);
    paint(p, 'dist_hamlet', root);
    const [sx, sy, sz] = T(0, -5.2, 13.6); for (let i = 0; i < 6; i++) { const pp = brush(); disc(pp, (x, y, z) => [x, y, z], 0, 0, 0, 1, [hex('#FFE3DC').slice(0, 3), hex('#C9D9FF').slice(0, 3)], 18); const ob = paint(pp, 'dist_puff' + i, root), per = 144, off = i * per / 6 - per; const kf = []; for (let c = 0; c < 10; c++) kf.push(c);
      const path = u => [sx + 1.2 * u + 3.2 * u * u + 0.5 * sin(u * 9 + 1), sy - i * 0.06, sz + 9 * u], size = u => (0.35 + 1.5 * u) * smooth(0, 0.08, u) * smooth(1, 0.72, u);
      const lo = [], sc = []; for (let f = off, c = 0; f < 1210; f += per, c++) for (let k = 0; k <= 8; k++) { const u = k / 8, fr = f + u * (per - 1); lo.push([fr, path(u)]); const g = Math.max(0.001, size(u)); sc.push([fr, [g, g, g]]); } K.key(ob, 'location', lo, 'LINEAR'); K.key(ob, 'scale', sc, 'LINEAR'); } }

  // ---- pylons walking away over the fields
  if (o.pylons !== false) { const p = brush(), P = set === 'village' ? [[-120, 150], [-60, 178], [4, 206], [70, 236], [140, 262]] : [[-104, 108], [-62, 146], [-18, 186], [34, 224], [92, 258], [160, 290]], H = 23, arms = [[14.5, 5], [17.6, 4], [20.6, 3]];
    const hz = i => 0.1 + i * 0.11, col = '#6A4FA6';
    P.forEach(([X, Y], i) => { const T = plain(X, Y), t = tone(col, hz(i)), w = 0.24 + i * 0.05, leg = z => mix(2.7, 0.35, Math.pow(z / H, 0.7)); let pz = 0; for (const z of [0, 5, 9, 12.4, 15, 17.6, 20, H]) { if (z) for (const s of [-1, 1]) { bar(p, T, s * leg(pz), pz, s * leg(z), z, 0, w * 1.25, t); bar(p, T, s * leg(pz), pz, -s * leg(z), z, 0.02, w * 0.7, t); } pz = z; }
      for (const [z, r] of arms) { bar(p, T, -r, z, r, z, -0.05, w, t); for (const s of [-1, 1]) { bar(p, T, s * r, z, s * leg(z) * 0.9, z + 1.4, -0.05, w * 0.8, t); bar(p, T, s * r, z, s * r, z - 1.1, -0.05, w * 0.9, tone('#FFE0C0', hz(i))); } }
      disc(p, T, 0, -0.2, H + 0.3, 0.42, tone('#FF5A5A', 0, 0.5), 10);
      const N = P[i + 1]; if (N) for (const [z, r] of arms) for (const s of [-1, 1]) { const seg = 14; let q = null; for (let k = 0; k <= seg; k++) { const u = k / seg, pt = [mix(X, N[0], u) + s * r, mix(Y, N[1], u), S.z + z - 1.1 - 4.2 * 4 * u * (1 - u) * 0.8]; if (q) { const ww = 0.06 + 0.0003 * pt[1]; face(p, [[q[0], q[1], q[2] - ww], [pt[0], pt[1], pt[2] - ww], [pt[0], pt[1], pt[2] + ww], [q[0], q[1], q[2] + ww]], tone('#7E62B4', hz(i) + 0.1)); } q = pt; } } });
    paint(p, 'dist_pylons', root); }

  // ---- railway: a long low viaduct and a two-car train with somebody asleep in every other window
  const out = { root }; const vz = { paddy: 9.4, village: 15, hill: 11 }[set]; // high enough to clear the roofs in front
  if (o.train !== false) { const p = brush(), T = plain(0, S.trackY), t = tone('#B493CC', 0.16), t2 = tone('#D9A8C0', 0.2), half = 270, bay = 12;
    for (let x = -half; x < half; x += bay) { rect(p, T, x - 0.9, x + 0.9, -0.5, vz - 0.8, 0, t2, t); const n = 10; for (let k = 0; k < n; k++) { const u = k / n, w = (k + 1) / n, X = q => x + 0.9 + q * (bay - 1.8), Z = q => vz - 6 + 4.8 * Math.sqrt(Math.max(0, 1 - (2 * q - 1) ** 2)); face(p, [T(X(u), 0, Z(u)), T(X(w), 0, Z(w)), T(X(w), 0, vz), T(X(u), 0, vz)], t); } rect(p, T, x - 0.9, x + 0.9, vz - 0.9, vz, 0, t); }
    rect(p, T, -half, half, vz - 0.25, vz + 0.3, -0.3, tone('#FFD2B0', 0.1)); for (let x = -half + 4; x < half; x += 18) { bar(p, T, x, vz, x, vz + 6.3, 0.9, 0.2, tone('#7A5CA8', 0.15)); bar(p, T, x, vz + 5.8, x + 1.8, vz + 5.8, 0.9, 0.16, tone('#7A5CA8', 0.15)); }
    paint(p, 'dist_viaduct', root);
    const tr = K.empty('dist_train', root), q = brush(), T0 = (x, y, z) => [x, y, z], hz = 0.03;
    for (const c of [-1, 1]) { const X = c * 6.7, L = 6.3; rect(q, T0, X - L, X + L, 0.75, 1.95, 0, tone('#F2553F', hz)); rect(q, T0, X - L, X + L, 1.95, 2.2, 0, tone('#FFFFFF', hz)); rect(q, T0, X - L, X + L, 2.2, 3.75, 0, tone('#FFE9C8', hz));
      face(q, [T0(X - L, 0, 3.75), T0(X + L, 0, 3.75), T0(X + L - 0.45, 0, 4.3), T0(X - L + 0.45, 0, 4.3)], tone('#7C6CC0', hz)); rect(q, T0, X - L + 0.45, X + L - 0.45, 4.22, 4.4, -0.05, tone('#FFD9A8', 0));
      rect(q, T0, X - L + 0.5, X + L - 0.5, 0.35, 0.78, 0.05, tone('#4A3A78', hz)); for (const w of [-4.6, -3.2, 3.2, 4.6]) disc(q, T0, X + w, -0.05, 0.48, 0.47, tone('#3C3068', hz), 12);
      for (let i = 0; i < 6; i++) { const x = X - 4.75 + i * 1.9; rect(q, T0, x - 0.74, x + 0.74, 2.3, 3.45, -0.08, tone('#FFE48C', 0, 0.55)); if ((i + (c > 0)) % 2) { disc(q, T0, x + 0.12, -0.14, 2.62, 0.3, tone('#8A4E78', 0), 10); rect(q, T0, x - 0.3, x + 0.5, 2.3, 2.45, -0.13, tone('#8A4E78', 0)); } }
      for (const d of [-1, 1]) rect(q, T0, X + d * 5.85 - 0.34, X + d * 5.85 + 0.34, 0.8, 3.45, -0.1, tone('#FFC23D', hz)); }
    rect(q, T0, -0.45, 0.45, 0.9, 3.5, 0.1, tone('#5A4688', 0.05)); for (const s of [-1, 1]) disc(q, T0, s * 13.05, -0.15, 1.45, 0.34, tone('#FFF3B8', 0, 0.8), 12);
    paint(q, 'dist_train_body', tr);
    const z = S.z + vz + 0.3; let rows = [];
    out.train = (f0, f1, x0, x1) => { const y = S.trackY - 1.2; K.key(tr, 'location', [[f0, [x0, y, z]], [f1, [x1, y, z]]], 'LINEAR'); return out; };
    for (const [s, e] of Object.entries(SCHED[set])) { const [f0, f1] = SHOTS[s], c = e.train; if (!c) { rows.push([f0, [-400, S.trackY, z]], [f1, [-400, S.trackY, z]]); continue; } const v = 11 / 24 * c[1], h = (f1 - f0) / 2; rows.push([f0, [c[0] - v * h, S.trackY - 1.2, z]], [f1, [c[0] + v * h, S.trackY - 1.2, z]]); }
    if (rows.length) K.key(tr, 'location', rows, 'LINEAR'); }

  // ---- seven birds flying home; the last one is late too
  if (o.birds !== false) { const flock = K.empty('dist_flock', root), dark = [hex('#6A3C78').slice(0, 3), hex('#F4F8FF').slice(0, 3)], under = [hex('#A2527E').slice(0, 3), hex('#C3D3FF').slice(0, 3)];
    const body = brush(), I = (x, y, z) => [x, y, z]; face(body, [[1.05, 0, 0.1], [0.72, 0, 0.24], [0.45, 0, 0.2], [0, 0, 0.27], [-0.6, 0, 0.12], [-1.05, 0, 0.16], [-1, 0, -0.04], [-0.5, 0, -0.1], [0.1, 0, -0.14], [0.55, 0, 0]], dark); const seg = 5, wing = s => { const w = brush(); let q = null; for (let k = 0; k <= seg; k++) { const u = k / seg, y = s * 1.7 * u, z = 0.42 * sin(u * 2.6), le = 0.36 + 0.12 * sin(u * 3) - 0.55 * u * u, te = -0.3 + 0.1 * u - 0.45 * u * u + (k === seg ? 0.1 : 0); if (q) face(w, [[q[0], q[2], q[3]], [le, y, z], [te, y, z], [q[1], q[2], q[3]]], k > 3 ? dark : u < 0.5 ? under : dark); q = [le, te, y, z]; } return w; };
    const mB = paint(body, 'dist_bird_body0'), mL = paint(wing(1), 'dist_wing_l0'), mR = paint(wing(-1), 'dist_wing_r0'); const V = [[0, 0, 0], [-3.4, 2.4, 0.9], [-3.8, -2.6, -1.1], [-7.2, 4.6, 2.1], [-7.6, -4.8, -2.0], [-11.4, 7, 2.9], [-18.5, -2, -4.2]];
    V.forEach((q, i) => { const b = K.empty('dist_bird' + i, flock), late = i === 6, per = late ? 9 : 17 + (i % 3) * 2, ph = i * 5; b.scale = late ? [0.72, 0.72, 0.72] : [1, 1, 1]; const ob = i ? D.objects.new('dist_bird_body' + i, mB.data) : mB; if (i) K.link(ob); ob.parent = b;
      const L = i ? K.link(D.objects.new('dist_wing_l' + i, mL.data)) : mL, R = i ? K.link(D.objects.new('dist_wing_r' + i, mR.data)) : mR; L.parent = b; R.parent = b; const kl = [], kr = [], kz = [];
      for (let f = -ph, c = 0; f < 1215; f += per / 2, c++) { const glide = !late && (Math.floor(c / 2) + i) % 6 === 5, up = c % 2 === 0, a = glide ? 0.12 : up ? 0.78 : -0.62; kl.push([f, a]); kr.push([f, -a]); kz.push([f, [q[0] + 0.5 * sin(f * 0.02 + i * 2), q[1], q[2] + (up ? -0.13 : 0.16) + 0.45 * sin(f * 0.03 + i)]]); }
      K.key(L, 'rotation_euler', kl.map(([f, a]) => [f, [a, 0, 0]])); K.key(R, 'rotation_euler', kr.map(([f, a]) => [f, [a, 0, 0]])); K.key(b, 'location', kz); });
    out.birds = (f0, f1, A, B) => { flock.rotation_euler = [0, 0, Math.atan2(B[1] - A[1], B[0] - A[0])]; flock.animation_data_clear(); K.key(flock, 'location', [[f0, A], [f1, B]], 'LINEAR'); return out; };
    const rows = [], rot = [], dir = [-5.6 / 24, 1.5 / 24, 0.45 / 24]; for (const [s, e] of Object.entries(SCHED[set])) { const [f0, f1] = SHOTS[s], c = e.birds || [0, -300, -80], h = (f1 - f0) / 2, sg = c[0] < 0 ? -1 : 1, d = [dir[0] * sg, dir[1], dir[2]], a = Math.atan2(d[1], d[0]); rows.push([f0, c.map((x, i) => x - d[i] * h)], [f1, c.map((x, i) => x + d[i] * h)]); rot.push([f0, [0, 0, a]], [f1, [0, 0, a]]); }
    K.key(flock, 'location', rows, 'LINEAR'); K.key(flock, 'rotation_euler', rot, 'CONSTANT'); }
  if (o.preview) return preview(K, o, out, S);
  built[set] = out; return out;
}

// tools/bk preview only: a film-like eye instead of a bounding-box one. opts.preview = { eye:[x,y,z], reach, up, dusk, glow, moon }
async function preview(K, o, out, S) { const p = o.preview, [x, y, z] = p.eye || [0, -7, 1.4], d = p.reach || 100, up = p.up ?? 12; const fl = K.D.objects.get('floor'); if (fl) K.D.objects.remove(fl);
  K.setGlobals({ dusk: p.dusk ?? 0, glow: p.glow ?? 0.35 }); if (p.sky !== false) await K.asset('sky', { set: o.set }); if (o.set !== 'village') { if (p.water !== false) await K.asset('water', { set: o.set || 'paddy' }); }
  if (p.moon) await K.asset('moon', { bubble: true }, { location: [0, 9, 1.7], rotation: [0, 75 * Math.PI / 180, 0] });
  // tools/bk aims at the middle of these two specks from (extent * lens/36 * 2.025 * --dist) in front: run it with --dist 0.25 --lens 35 --z 0
  const R = d / (35 / 36 * 2.025 * 0.25), r = K.empty('dist_probe'), m = K.toon('ink'); K.mesh('dist_speck', [[x, y + d - R / 2, z + up], [x, y + d - R / 2, z + up + 1e-3], [x + 1e-3, y + d - R / 2, z + up], [x, y + d + R / 2, z + up], [x, y + d + R / 2, z + up + 1e-3], [x + 1e-3, y + d + R / 2, z + up]], [[0, 1, 2], [3, 4, 5]], m, r); return { ...out, root: r }; }
