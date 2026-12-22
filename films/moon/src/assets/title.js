// End title "the moon is late" + "a compilm film". Hand-drawn chunky letters, own stroke alphabet, flat cel layers.
// The joke: the second "o" of moon IS the moon, and it turns up late: the word waits with a gap, it floats up and plugs it.
//   const t = await K.asset('title');            opts.layout 'stack' (default) | 'wide' (two lines) | 'cover' (poster, rope + scooter)
//   t.attach(cam, { x: .5, y: .3, width: .76 });  x,y = block centre as a fraction of the frame (y from the top), width = fraction of frame width
//   t.show(1172);                                 keys the whole entrance from that frame; without show() it is simply there
// Unattached it stands in the XZ plane facing -Y, block centre at the origin, opts.width metres wide (default 4).
// Materials are emission only: no light needed, no shadows cast. opts.card 'night' | 'sunset' adds a 9:16 backdrop card for a standalone cover.
const hash = n => { let h = Math.imul(n ^ 0x9e3779b9, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16; return (h >>> 0) / 4294967296; };
const wob = (t, s) => Math.sin(t * 2.1 + hash(s) * 6.28) * 0.6 + Math.sin(t * 4.7 + hash(s + 9) * 6.28) * 0.4;
const E = (cx, cy, rx, ry, a0, a1, n = 18) => Array.from({ length: n + 1 }, (_, i) => { const a = (a0 + (a1 - a0) * i / n) * Math.PI / 180; return [cx + rx * Math.cos(a), cy + ry * Math.sin(a)]; });
// w = distance between the outermost centre lines, s = strokes (centre lines), x-height 1
const G = {
  a: { w: .92, s: [E(.46, .49, .46, .52, 38, 402), [[.91, 1.02], [.90, .55], [.91, .2], [1.0, .0]]] },
  c: { w: .82, s: [E(.47, .5, .47, .52, 46, 316)] },
  e: { w: .92, s: [E(.46, .5, .46, .53, 0, 318), [[.03, .43], [.45, .44], [.92, .5]]] },
  f: { w: .58, s: [[[.66, 1.58], [.50, 1.71], [.31, 1.62], [.24, 1.3], [.23, .6], [.22, 0]], [[-.06, .98], [.24, 1.0], [.56, 1.04]]] },
  h: { w: .86, s: [[[.03, 1.74], [0, 1.0], [0, 0]], [[0, .5], [.13, .86], [.45, 1.02], [.75, .86], [.84, .5], [.86, 0]]] },
  i: { w: .02, s: [[[0, 1.02], [.01, .5], [.02, 0]]], dot: [.02, 1.52] },
  l: { w: .2, s: [[[0, 1.74], [-.01, .8], [.01, .28], [.10, .05], [.27, .02]]] },
  m: { w: 1.5, s: [[[-.02, 1.03], [0, .5], [0, 0]], [[0, .5], [.1, .85], [.37, 1.02], [.63, .87], [.72, .5], [.73, 0]], [[.73, .5], [.84, .86], [1.12, 1.03], [1.39, .87], [1.48, .5], [1.5, 0]]] },
  n: { w: .86, s: [[[-.02, 1.03], [0, .5], [0, 0]], [[0, .5], [.13, .86], [.45, 1.02], [.75, .86], [.84, .5], [.86, 0]]] },
  o: { w: 1, s: [E(.5, .5, .5, .53, 100, 470)] },
  p: { w: .92, s: [[[-.02, 1.03], [0, .3], [0, -.62]], E(.46, .5, .46, .52, 178, 538)] },
  s: { w: .7, s: [[[.67, .84], [.49, 1.01], [.24, .99], [.05, .79], [.16, .59], [.40, .49], [.64, .35], [.66, .13], [.42, -.02], [.15, .0], [-.02, .16]]] },
  t: { w: .72, s: [[[.31, 1.5], [.28, 1.0], [.27, .45], [.35, .11], [.56, .0], [.76, .09]], [[-.08, .98], [.28, 1.02], [.70, 1.07]]] },
};
const curve = (p, step = .055) => { const o = []; const c = (a, b, q, d, t) => .5 * (2 * b + (q - a) * t + (2 * a - 5 * b + 4 * q - d) * t * t + (3 * b - a - 3 * q + d) * t * t * t);
  for (let i = 0; i < p.length - 1; i++) { const a = p[i - 1] || p[i], b = p[i], q = p[i + 1], d = p[i + 2] || q; const n = Math.max(1, Math.ceil(Math.hypot(q[0] - b[0], q[1] - b[1]) / step)); for (let k = 0; k < n; k++) o.push([c(a[0], b[0], q[0], d[0], k / n), c(a[1], b[1], q[1], d[1], k / n)]); }
  o.push(p[p.length - 1]); return o; };
// Collects flat shapes (x, z) at a depth with a material slot. Positions only depend on `v` (boil variant), topology never does.
class Pen { constructor() { this.v = []; this.f = []; this.m = []; }
  poly(pts, y, m) { const b = this.v.length; for (const p of pts) this.v.push([p[0], y, p[1]]); this.f.push(pts.map((_, i) => b + i)); this.m.push(m); }
  disc(x, z, rx, rz, y, m, n = 16, rot = 0) { const c = Math.cos(rot), s = Math.sin(rot); this.poly(Array.from({ length: n }, (_, i) => { const a = 2 * Math.PI * i / n, X = rx * Math.cos(a), Z = rz * Math.sin(a); return [x + X * c - Z * s, z + X * s + Z * c]; }), y, m); }
  stroke(line, r, y, m, off = [0, 0]) { const n = line.length, L = [], R = []; for (let i = 0; i < n; i++) { const a = line[Math.max(0, i - 1)], b = line[Math.min(n - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, q = r(i / (n - 1)); const nx = -(b[1] - a[1]) / l * q, nz = (b[0] - a[0]) / l * q; L.push([line[i][0] + nx + off[0], line[i][1] + nz + off[1]]); R.push([line[i][0] - nx + off[0], line[i][1] - nz + off[1]]); if (i % 2 === 0 || i === n - 1) this.disc(line[i][0] + off[0], line[i][1] + off[1], q, q, y, m, i === 0 || i === n - 1 ? 24 : 14); }
    for (let i = 0; i < n - 1; i++) this.poly([L[i], L[i + 1], R[i + 1], R[i]], y, m); } }
const DEPTH = { lit: 0, shade: .02, ink: .1, drop: .12 };

export async function build(K, opts = {}) {
  if (opts.sheet) { const all = K.empty('title_sheet'), n = opts.sheet.length, c = Math.ceil(n / 2); for (let i = 0; i < n; i++) { const t = await build(K, { ...opts, sheet: null, show: 100 - opts.sheet[i] }); t.root.parent = all; t.root.location = [(i % c) * 5.4, 0, 40 - Math.floor(i / c) * 9.4]; } return { root: all }; } // preview only: phases of the entrance side by side, look at frame 100
  const { D } = K, layout = opts.layout || 'stack', root = K.empty('title'), pivot = K.empty('title_block', root);
  const MAT = [K.glowMat('#FFF8E2', 1, 'title_lit'), K.glowMat('#FFBE84', 1, 'title_shade'), K.glowMat('#33205A', 1, 'title_ink'), K.glowMat('#FFE27A', 1, 'title_star'), K.glowMat('#FFF3C9', 1, 'title_moon'),
    K.glowMat('#FFCB8E', 1, 'title_moonshade'), K.glowMat('#FF9E8F', 1, 'title_blush'), K.glowMat('#F4C987', 1, 'title_rope'), K.glowMat('#4FD0C4', 1, 'title_teal'), K.glowMat('#FFFFFF', 1, 'title_white'), K.glowMat('#FF5D4D', 1, 'title_red')];
  const made = [];
  // make(v) returns a Pen; variants 1 and 2 become shape keys, keyed in steps: the line "boils" like real drawings
  const flat = (name, make, parent, boil = true) => { const p = make(0); const ob = K.mesh(name, p.v, p.f, MAT[0], parent, false); for (const m of MAT.slice(1)) ob.data.materials.append(m); ob.data.polygons.foreach_set('material_index', p.m);
    ob.visible_shadow = false; ob.visible_diffuse = false; ob.visible_glossy = false; if (boil) { ob.shape_key_add({ name: 'Basis' }); for (const v of [1, 2]) { const k = ob.shape_key_add({ name: 'b' + v }); k.data.foreach_set('co', make(v).v.flat()); k.value = 0; } } made.push(ob); return ob; };
  const letter = (ch, seed, r, iw, drop, cx) => v => { const g = G[ch], p = new Pen(), k = .8; g.s.forEach((st, si) => { const q = seed * 31 + si * 7 + v * 101; const base = curve(st).map(([x, z], i) => [x - cx + wob(i * .16, q) * .011, z - .5 + wob(i * .16, q + 3) * .011]); const w = d => t => (r * (1.05 - .1 * t) * (1 + .045 * wob(t * 4, q + 5))) * (d === 1 ? 1 : d) ;
      const ri = t => w(1)(t) + iw; for (let d = 1; d <= 2; d++) p.stroke(base, ri, DEPTH.drop, 2, [drop * .3 * d / 2, -drop * d / 2]); p.stroke(base, ri, DEPTH.ink, 2); p.stroke(base, w(1), DEPTH.shade, 1); p.stroke(base, w(k), DEPTH.lit, 0, [-r * (1 - k) * .6, r * (1 - k) * .75]); });
    if (g.dot && ch === 'i') star(p, g.dot[0] - cx, g.dot[1] - .5, r * 1.75, iw, drop, seed + v * 5); return p; };
  const star = (p, x, z, R, iw, drop, seed) => { const pts = (s, o = 0) => Array.from({ length: 11 }, (_, i) => { const a = Math.PI / 2 + .12 + i * Math.PI / 5, q = (i % 2 ? .56 : 1) * R * (1 + .04 * wob(i, seed)) * s; return [x + q * Math.cos(a), z + q * Math.sin(a) - o]; });
    const fat = (s, r, y, m, o) => { const c = pts(s, o); p.poly(c.slice(0, 10), y, m); p.stroke(c, () => r, y, m); }; fat(.8, R * .2 + iw, DEPTH.drop, 2, drop); fat(.8, R * .2 + iw, DEPTH.ink, 2, 0); fat(.8, R * .2, DEPTH.shade, 5, 0); fat(.72, R * .16, DEPTH.lit, 3, -R * .05); };
  // ---- layout, in x-heights. [text, scale, x, baseline, weight]; '*' = the moon standing in for an o
  const R0 = .165, IW = .062, DR = .13, LINES = { stack: [['the', .74, .08, 2.02], ['mo*n', 1.36, 0, 0], ['is late', .98, .32, -2.08]], wide: [['the mo*n', 1, 0, 0], ['is late', 1, 1.5, -2.0]] };
  LINES.cover = LINES.stack; const letters = [], G2 = { '*': { w: 1.16 } }; let id = 0, moon = null; let lo = [1e9, 1e9], hi = [-1e9, -1e9];
  const grow = (x, z, r) => { lo = [Math.min(lo[0], x - r), Math.min(lo[1], z - r)]; hi = [Math.max(hi[0], x + r), Math.max(hi[1], z + r)]; };
  LINES[layout].forEach(([txt, s, x0, y0], li) => { let x = x0; for (const ch of txt) { if (ch === ' ') { x += .42 * s; continue; } id++; const w = (G[ch] || G2[ch]).w * s; const tilt = (hash(id * 7 + 3) - .5) * .11, dy = (hash(id * 5 + 1) - .5) * .1 * s; const cx = x + w / 2, cz = y0 + .5 * s + dy; grow(cx - w / 2, cz - .5 * s, .2 * s); grow(cx + w / 2, cz + ('thl'.includes(ch) ? 1.2 : .5) * s, .2 * s);
      if (ch === '*') moon = { x: cx, z: cz + .05 * s, r: .73 * s, s, order: letters.length }; else letters.push({ ob: flat(`title_${id}_${ch}`, letter(ch, id, R0 * (s < .9 ? 1.08 : 1), IW * (s < .9 ? 1.25 : 1), DR, G[ch].w / 2), pivot), x: cx, z: cz, s, tilt, line: li, order: letters.length }); x += w + (.33 + .18) * s; } });
  // ---- credit, one object per word
  const rope = opts.rope ?? layout === 'cover', textLo = lo[1], words = []; { const s = .36; let x = 0; const list = []; for (const word of ['a', 'compilm', 'film']) { const at = x, parts = []; for (const ch of word) { parts.push([ch, x + G[ch].w / 2, ++id]); x += G[ch].w + .56; } list.push([word, at, x - .56, parts]); x += .62; } const W = (x - 1.18) * s, mid = rope ? hi[0] - .25 - W / 2 : (lo[0] + hi[0]) / 2, z = lo[1] - (rope ? 1.45 : .78);
    for (const [word, a, b, parts] of list) { const c = (a + b) / 2; const ob = flat('title_c_' + word, v => { const all = new Pen(); for (const [ch, px, n] of parts) { const g = G[ch], sh = px - c - g.w / 2; g.s.forEach((st, si) => { const q = n * 13 + si + v * 77; const line = curve(st, .09).map(([X, Z], i) => [X + sh + wob(i * .2, q) * .014, Z - .5 + wob(i * .2, q + 2) * .014]); all.stroke(line, () => .115 + .1, DEPTH.ink, 2); all.stroke(line, () => .115 + .1, DEPTH.drop, 2, [.02, -.1]); all.stroke(line, () => .115, DEPTH.lit, 0); });
        if (g.dot) { all.disc(sh + g.dot[0], g.dot[1] - .5, .24, .24, DEPTH.ink, 2); all.disc(sh + g.dot[0], g.dot[1] - .5, .14, .14, DEPTH.lit, 3); } } return all; }, pivot); words.push({ ob, x: mid - W / 2 + c * s, z, s, tilt: 0 }); } grow(mid, z - .3, .1); }
  // ---- the moon: own empty so it can travel; face parts are separate so it can wake
  const M = K.empty('title_moon_o', pivot), mr = moon.r;
  flat('title_moon_body', v => { const p = new Pen(), blob = (rr, y, m, ox, oz) => p.poly(Array.from({ length: 56 }, (_, i) => { const a = i / 56 * 2 * Math.PI, q = rr * (1 + .008 * Math.sin(a * 3 + v * 2) + .006 * Math.sin(a * 5 + v * 4)); return [ox + q * 1.02 * Math.cos(a), oz + q * .98 * Math.sin(a)]; }), y, m); const iw = IW * moon.s, d = DR * moon.s;
    for (const k of [1, .5]) blob(mr + iw, DEPTH.drop, 2, d * .3 * k, -d * k); blob(mr + iw, DEPTH.ink, 2, 0, 0); blob(mr, .06, 5, 0, 0); blob(mr * .9, .05, 4, -mr * .06, mr * .075); for (const [x, z, r] of [[-.5, .52, .13], [.42, .6, .09], [-.18, .74, .07]]) p.disc(x * mr, z * mr, r * mr, r * mr * .8, .045, 5, 20);
    for (const sx of [-1, 1]) p.disc(sx * .56 * mr, -.2 * mr, .15 * mr, .1 * mr, .04, 6, 20); return p; }, M);
  const eye = (name, sx, open) => flat(name, v => { const p = new Pen(), x = sx * .33 * mr, z = .06 * mr; if (open) { p.disc(x, z, .095 * mr, .13 * mr, .02, 2, 24); p.disc(x - .03 * mr, z + .05 * mr, .035 * mr, .04 * mr, .01, 9, 14); } else { p.stroke(curve([[x - .15 * mr, z + .02 * mr], [x - .07 * mr, z - .06 * mr], [x + .05 * mr, z - .065 * mr], [x + .15 * mr, z + .01 * mr]], .03), () => .036 * mr, .02, 2); for (const [a, b, c, e] of [[-.1, -.04, -.14, -.12], [0, -.07, 0, -.16], [.1, -.04, .14, -.12]]) p.stroke([[x + a * mr, z + b * mr], [x + c * mr, z + e * mr]], () => .02 * mr, .02, 2); } return p; }, M, false);
  const shut = [eye('title_shutL', -1, false), eye('title_shutR', 1, false)], open = [eye('title_openL', -1, true), eye('title_openR', 1, true)];
  const smile = flat('title_smile', () => { const p = new Pen(); p.stroke(curve([[-.13, -.2], [-.05, -.29], [.06, -.29], [.15, -.18]].map(q => [q[0] * mr, q[1] * mr]), .03), () => .036 * mr, .02, 2); return p; }, M, false);
  { // halo: soft additive-looking disc behind everything
    const m = D.materials.new('title_halo'); m.use_nodes = true; m.surface_render_method = 'BLENDED'; const nt = m.node_tree; nt.nodes.clear(); const n = t => nt.nodes.new(t), tc = n('ShaderNodeTexCoord'), len = n('ShaderNodeVectorMath'), mr2 = n('ShaderNodeMapRange'), tr = n('ShaderNodeBsdfTransparent'), em = n('ShaderNodeEmission'), mx = n('ShaderNodeMixShader'), out = n('ShaderNodeOutputMaterial');
    len.operation = 'LENGTH'; nt.links.new(tc.outputs.get('Object'), len.inputs[0]); nt.links.new(len.outputs.get('Value'), mr2.inputs.get('Value')); mr2.interpolation_type = 'SMOOTHSTEP'; mr2.inputs.get('From Min').default_value = mr * .8; mr2.inputs.get('From Max').default_value = mr * 2.1; mr2.inputs.get('To Min').default_value = .75; mr2.inputs.get('To Max').default_value = 0;
    em.inputs.get('Color').default_value = K.hex('#FFF9E4'); nt.links.new(mr2.outputs.get('Result'), mx.inputs[0]); nt.links.new(tr.outputs.get('BSDF'), mx.inputs[1]); nt.links.new(em.outputs.get('Emission'), mx.inputs[2]); nt.links.new(mx.outputs.get('Shader'), out.inputs.get('Surface'));
    const p = new Pen(); p.disc(0, 0, mr * 2.1, mr * 2.1, 0, 0, 48); const h = K.mesh('title_halo', p.v, p.f, m, M, false); h.location = [0, .34, 0]; h.visible_shadow = false; made.push(h); }
  // ---- cover extra: the last e runs on into the tow rope, loops under the words, the scooter hangs off the end
  let swing = null; const ropeParts = [];
  if (rope) { const e = letters[letters.length - 1], zr = textLo - .5, x0 = lo[0] + .95, SC = 1.6; const path = curve([[e.x + .3 * e.s, e.z - .36 * e.s], [e.x + .62 * e.s, e.z - .5 * e.s], [e.x + .68 * e.s, e.z - .86 * e.s], [e.x + .3 * e.s, zr + .02], [e.x - 1.2, zr - .08], [(e.x + x0) / 2, zr + .02], [x0 + .7, zr - .02], [x0 + .1, zr - .12], [x0, zr - .45]], .07);
    ropeParts.push(flat('title_rope', v => { const p = new Pen(), l = path.map(([x, z], i) => [x + wob(i * .1, v * 17) * .012, z + wob(i * .1, v * 17 + 4) * .012]); p.stroke(l, () => .125, .16, 2); p.stroke(l, () => .066, .15, 7); for (let i = 3; i < l.length - 1; i += 3) p.stroke([[l[i][0] - .035, l[i][1] - .035], [l[i][0] + .035, l[i][1] + .035]], () => .013, .145, 2); return p; }, pivot));
    swing = K.empty('title_swing', pivot); swing.location = [x0, 0, zr - .45]; swing.scale = [SC, 1, SC]; ropeParts.push(flat('title_scooter', v => { const p = new Pen(), T = ([x, z]) => { const a = 1.15, c = Math.cos(a), s = Math.sin(a), X = (x + .52) * 1.15, Z = (z - .36) * 1.15; return [X * c + Z * s, -X * s + Z * c - .62]; };
      const st = (pts, r, m, y) => p.stroke(curve(pts, .06).map(T), () => r, y, m), dot = (x, z, r, m, y) => { const q = T([x, z]); p.disc(q[0], q[1], r, r, y, m, 24); };
      const shapes = [[[[-.42, .42], [-.2, .5], [.0, .4], [.05, .22]], .13], [[[-.3, .2], [.1, .16], [.36, .2]], .08], [[[.36, .2], [.42, .5], [.38, .82]], .07], [[[.28, .86], [.44, .84]], .04]];
      p.stroke([[0, 0], [0, -.62]], () => .125 / SC, .19, 2); p.stroke([[0, 0], [0, -.62]], () => .066 / SC, .17, 7);
      for (const [x, z] of [[-.36, .06], [.46, .06]]) { dot(x, z, .24, 2, .14); dot(x, z, .1, 9, .06); } for (const [s, r] of shapes) st(s, r + .055, 2, .13); shapes.forEach(([s, r], i) => st(s, r, i === 3 ? 2 : 8, .1)); st([[-.44, .6], [-.1, .62]], .115, 2, .125); st([[-.44, .6], [-.1, .62]], .06, 10, .09); dot(.5, .68, .15, 2, .125); dot(.5, .68, .1, 3, .08); return p; }, swing)); grow(x0, zr - 2.75, .2); }
  // ---- card for a standalone 9:16 cover
  const w0 = hi[0] - lo[0], h0 = hi[1] - lo[1], mid = [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2], S = (opts.width ?? 4) / w0;
  pivot.scale = [S, S, S]; pivot.location = [-mid[0] * S, 0, -mid[1] * S];
  if (opts.card) { const cw = (opts.width ?? 4) / .78, ch = cw * 16 / 9, m = D.materials.new('title_card'); m.use_nodes = true; const nt = m.node_tree; nt.nodes.clear(); const n = t => nt.nodes.new(t), tc = n('ShaderNodeTexCoord'), sep = n('ShaderNodeSeparateXYZ'), ramp = n('ShaderNodeValToRGB'), em = n('ShaderNodeEmission'), out = n('ShaderNodeOutputMaterial'); nt.links.new(tc.outputs.get('Generated'), sep.inputs.get('Vector')); nt.links.new(sep.outputs.get('Z'), ramp.inputs.get('Fac'));
    const cols = opts.card === 'sunset' ? ['#FFC27A', '#FF8E7E', '#8A63C8', '#3558B8'] : ['#BFD8FF', '#7FA6F2', '#4A69D0', '#2C3FA0']; ramp.color_ramp.elements[1].position = 1; for (const q of [.3, .65]) ramp.color_ramp.elements.new(q); [0, 1, 2, 3].forEach(i => { ramp.color_ramp.elements[i].color = K.hex(cols[i]); });
    nt.links.new(ramp.outputs.get('Color'), em.inputs.get('Color')); nt.links.new(em.outputs.get('Emission'), out.inputs.get('Surface')); const z = ch * (opts.cardY ?? .18); K.mesh('title_card', [[-cw / 2, .6, -ch / 2 - z], [cw / 2, .6, -ch / 2 - z], [cw / 2, .6, ch / 2 - z], [-cw / 2, .6, ch / 2 - z]], [[0, 1, 2, 3]], m, root, false); }
  // ---- rest pose
  const rest = o => { o.ob.location = [o.x, 0, o.z]; o.ob.scale = [o.s, 1, o.s]; o.ob.rotation_euler = [0, -o.tilt, 0]; }; letters.forEach(rest); words.forEach(rest); M.location = [moon.x, .16, moon.z]; shut[0].hide_render = true; open[1].hide_render = true;
  const vis = (ob, rows) => K.key(ob, 'hide_render', rows.map(([f, on]) => [f, on ? 0 : 1]), 'CONSTANT');
  // Entrance: letters pop on (0-9), a beat with a hole in the word, the moon floats up behind "late" and squeezes in (9-18), winks (20).
  function show(frame, o = {}) { const F = frame, end = F + (o.hold ?? 96), land = F + (o.late ?? 16); vis(M, [[F - 400, false]]);
    for (const L of letters) { const t = F + L.order * .55, side = L.line === (layout === 'wide' ? 0 : 1) ? Math.sign(L.x - moon.x) * (1 / (1 + Math.abs(L.x - moon.x) * .5)) : 0; const a = Math.floor(t); vis(L.ob, [[F - 400, false], [a, true]]);
      K.key(L.ob, 'scale', [[a, [.3 * L.s, 1, .2 * L.s]], [a + 3, [.92 * L.s, 1, 1.2 * L.s]], [a + 5, [1.07 * L.s, 1, .92 * L.s]], [a + 8, [L.s, 1, L.s]]]);
      const loc = [[a, [L.x, 0, L.z - .5 * L.s]], [a + 3, [L.x, 0, L.z + .12 * L.s]], [a + 6, [L.x, 0, L.z]]]; if (side) loc.push([land - 1, [L.x - side * .1, 0, L.z]], [land + 2, [L.x + side * .26, 0, L.z + .05]], [land + 6, [L.x - side * .03, 0, L.z]], [land + 9, [L.x, 0, L.z]]); K.key(L.ob, 'location', loc);
      const rot = [[a, [0, -L.tilt - .5, 0]], [a + 4, [0, -L.tilt + .1, 0]]]; for (let f = a + 8, i = 0; f <= end; f += 12, i++) rot.push([f, [0, -L.tilt + .035 * Math.sin(i * 1.7 + L.x), 0]]); K.key(L.ob, 'rotation_euler', rot); }
    const z0 = moon.z - (layout === 'wide' ? 2.6 : 2.9) * 1, up = F + 5; for (const c of M.children) vis(c, [[F - 400, false], [up, c !== open[0] && c !== open[1]]]);
    K.key(M, 'location', [[up, [moon.x + .5, .16, z0]], [land - 5, [moon.x + .22, .16, moon.z - 1.1]], [land, [moon.x - .02, .16, moon.z + .3]], [land + 4, [moon.x, .16, moon.z - .07]], [land + 8, [moon.x, .16, moon.z + .02]], [end, [moon.x, .16, moon.z]]]);
    K.key(M, 'scale', [[up, [.5, 1, .5]], [land - 5, [.86, 1, .98]], [land, [.92, 1, 1.12]], [land + 3, [1.1, 1, .92]], [land + 6, [.98, 1, 1.03]], [land + 9, [1, 1, 1]], [end, [1.03, 1, 1.03]]]);
    K.key(M, 'rotation_euler', [[up, [0, -.7, 0]], [land - 3, [0, .22, 0]], [land + 3, [0, -.1, 0]], [land + 8, [0, .05, 0]], [end, [0, -.04, 0]]]);
    vis(shut[0], [[F - 400, false], [up, true], [land + 3, false]]); vis(open[0], [[F - 400, false], [land + 3, true]]); vis(open[1], [[F - 400, false]]);
    words.forEach((w, i) => { const a = F + 9 + i * 2; vis(w.ob, [[F - 400, false], [a, true]]); K.key(w.ob, 'location', [[a, [w.x, 0, w.z - .35]], [a + 4, [w.x, 0, w.z + .05]], [a + 7, [w.x, 0, w.z]]]); K.key(w.ob, 'scale', [[a, [w.s * .7, 1, w.s * .4]], [a + 4, [w.s, 1, w.s * 1.1]], [a + 7, [w.s, 1, w.s]]]); });
    for (const ob of made) { const sk = ob.data.shape_keys; if (sk) for (const v of [1, 2]) { const rows = []; for (let f = F, i = 0; f <= end; f += 4, i++) rows.push([f, i % 3 === v ? 1 : 0]); K.key(sk, `key_blocks["b${v}"].value`, rows, 'CONSTANT'); } }
    if (swing) { const rows = []; for (let f = F, i = 0; f <= end; f += 10, i++) rows.push([f, [0, (i % 2 ? .16 : -.16), 0]]); K.key(swing, 'rotation_euler', rows); for (const n of ropeParts) vis(n, [[F - 400, false], [F + 9, true]]); } }
  // Stick to the camera: width and position as fractions of the 9:16 frame. Give lens if the camera's lens is animated.
  function attach(cam, a = {}) { const d = a.dist ?? 1.6, H = d * 36 / (a.lens ?? cam.data.lens), W = H * K.story.W / K.story.H, k = W * (a.width ?? .76) / (opts.width ?? 4); root.parent = cam; root.rotation_euler = [-Math.PI / 2, 0, 0]; root.scale = [k, k, k]; root.location = [((a.x ?? .5) - .5) * W, (.5 - (a.y ?? (layout === 'cover' ? .3 : .34))) * H, -d]; return root; }
  if (opts.lift) root.location = [0, 0, opts.lift];
  if (opts.show) show(opts.show);
  return { root, show, attach, size: [w0 * S, h0 * S], letters: letters.map(l => l.ob), moon: M };
}
