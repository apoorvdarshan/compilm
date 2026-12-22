// The village lane. Runs along Y (y -12..76), x -2.5..2.5, houses from |x| 3, open lot at +X y 18..30.
// It loads its own sky (light rig) and distance: pass {sky:false} to leave them out.
// Only what the shot's camera can see is built (ZONES): the shot comes from opts.shot, else from the running tools/bk job, else all is built.
// build() returns {root, sky, lampWave(frame, y), lampSet(frame, v), flicker(frame, i), lamps, lot}.
//   Out of the box: everything is lit until frame 560, then lamps, lanterns, shops and windows wait in the dark and pop on as the moon of
//   data/tow.bin reaches them (577-792), and the wires across the lane stretch over the moon and twang back.
//   lampWave(frame, y): your own wave front instead, called in increasing frames (sparse is fine); things light when y drops below them.
//   lampSet(frame, v) keys everything at once. flicker(frame, i) = one tired lamp (lamps[i]).
//   For s10 the houses at +X between the side camera and the lane (y 10..18 and 30..38) are hidden during frames 660-744.
import { Vector } from 'mathutils';

const hash = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const RAD = Math.PI / 180;

// ---- many simple solids in one mesh -------------------------------------------------------------------------------
function batch() {
  const v = [], f = [], mi = [], mats = [], idx = new Map();
  const slot = m => { if (!idx.has(m.name)) { idx.set(m.name, mats.length); mats.push(m); } return idx.get(m.name); };
  const put = (pts, faces, mat, o = {}) => {
    const b = v.length, [rx, ry, rz] = o.rot || [0, 0, 0], c = Math.cos, s = Math.sin, at = o.at || [0, 0, 0];
    for (let [x, y, z] of pts) {
      [y, z] = [y * c(rx) - z * s(rx), y * s(rx) + z * c(rx)]; [x, z] = [x * c(ry) + z * s(ry), -x * s(ry) + z * c(ry)];
      [x, y] = [x * c(rz) - y * s(rz), x * s(rz) + y * c(rz)]; v.push([x + at[0], y + at[1], z + at[2]]);
    }
    const m = slot(mat); for (const q of faces) { f.push(q.map(i => i + b)); mi.push(m); }
  };
  const B = {
    put, v,
    // box centred at `at`, size s; t = top shrink
    box(at, s, mat, rot, t = 0) { const [x, y, z] = s.map(q => q / 2), X = x - t, Y = y - t;
      put([[-x, -y, -z], [x, -y, -z], [x, y, -z], [-x, y, -z], [-X, -Y, z], [X, -Y, z], [X, Y, z], [-X, Y, z]], [[3, 2, 1, 0], [4, 5, 6, 7], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]], mat, { at, rot }); return B; },
    cyl(at, r0, r1, h, mat, rot, n = 14) { const p = [], q = []; for (const [r, z] of [[r0, 0], [r1, h]]) for (let j = 0; j < n; j++) p.push([r * Math.cos(2 * Math.PI * j / n), r * Math.sin(2 * Math.PI * j / n), z]);
      for (let j = 0; j < n; j++) q.push([j, (j + 1) % n, n + (j + 1) % n, n + j]); q.push(Array.from({ length: n }, (_, i) => n - 1 - i), Array.from({ length: n }, (_, i) => n + i)); put(p, q, mat, { at, rot }); return B; },
    ball(at, r, mat, sc = [1, 1, 1], seg = 12, rings = 8) { const p = [[0, 0, r * sc[2]]], q = []; for (let i = 1; i < rings; i++) for (let j = 0; j < seg; j++) { const a = Math.PI * i / rings, b = 2 * Math.PI * j / seg; p.push([r * sc[0] * Math.sin(a) * Math.cos(b), r * sc[1] * Math.sin(a) * Math.sin(b), r * sc[2] * Math.cos(a)]); }
      p.push([0, 0, -r * sc[2]]); const id = (i, j) => 1 + (i - 1) * seg + j % seg, z = p.length - 1; for (let j = 0; j < seg; j++) { q.push([0, id(1, j), id(1, j + 1)], [z, id(rings - 1, j + 1), id(rings - 1, j)]); for (let i = 1; i < rings - 1; i++) q.push([id(i, j), id(i + 1, j), id(i + 1, j + 1), id(i, j + 1)]); } put(p, q, mat, { at }); return B; },
    done(K, name, parent, o = {}) { const ob = K.mesh(name, v, f, null, parent, !!o.smooth); for (const m of mats) ob.data.materials.append(m); ob.data.polygons.foreach_set('material_index', mi); ob.data.update();
      if (o.bevel) { const b = ob.modifiers.new('bevel', 'BEVEL'); b.width = o.bevel; b.segments = 2; b.limit_method = 'ANGLE'; } if (o.ink) K.ink(ob, o.ink); return ob; },
  };
  return B;
}

// y: plots and props built in full; ground: paving; side: only this side of the lane. Beyond y the far end is closed with light houses.
const ZONES = { s07: { y: [8, 30], ground: [0, 81] }, s09: { y: [30, 60], ground: [24, 81] }, s10: { y: [8, 44], ground: [2, 48], side: -1 }, s11: { y: [0, 22], ground: [-4, 81] } };

// ---- bake -------------------------------------------------------------------------------------------------------------------------------------
// Making the lane takes a minute of JavaScript, so it is made once per shot zone and kept in data/lane_set_<shot>.blend: `_still` (welded, or
// sways by itself; linked), `_lamps` (light-up parts with their keys, parts that switch off; linked, exchanged for editable copies the first time a
// lamp control is called) and `_hand` (poles, long wires, puddles: shots change them by name; appended). The key covers every file whose content ends up in the bake: this file,
// kit.js, story.js, picks.js, each asset loaded here (house, shop, props, trees), whatever those load in turn, every data file any of them names, and
// the opts. It is worked out afresh at each load and compared with the key stored inside the .blend; any difference makes the lane again.
// By hand: tools/bk asset lane_set --opts '{"bake":"s07"}' --views front --pct 5   (one zone per call, so nothing foreign is saved with it)
const BAKES = ['house', 'shop', 'props', 'trees'], FILE = tag => `data/lane_set_${tag}.blend`, RUNTIME = ['shot', 'bake', 'preview', 'sky', 'mirror'];
function sources(PICKS) {
  const files = {}, add = (path, data) => { if (path in files) return; let h = 7, t; try { if (data) { const b = fs.read_bytes(path); for (let i = 0; i < b.length; i++) h = (Math.imul(h, 31) + b[i]) | 0; files[path] = (h >>> 0).toString(36); return; } t = fs.read(path); } catch (e) { files[path] = 'none'; return; }
    for (let i = 0; i < t.length; i++) h = (Math.imul(h, 31) + t.charCodeAt(i)) | 0; const own = path === self; files[own ? 'lane_set.js' : path] = (h >>> 0).toString(36); if (own) files[path] = '-';
    for (const m of t.matchAll(/\bdata\/[\w.-]+\.(?!blend)\w+/g)) add(m[0], true); for (const m of t.matchAll(/\bblood\(\s*['"`](\w+)/g)) { add(`data/${m[1]}.json`, true); add(`data/${m[1]}.bin`, true); }
    if (!own) { for (const m of t.matchAll(/\basset\(\s*['"`](\w+)/g)) add(asset(m[1])); for (const m of t.matchAll(/(?:from|import\()\s*['"`]\.\.?\/(?:assets\/)?(\w+)\.js/g)) { const q = path.includes('/assets/') && fs.exists(`src/assets/${m[1]}.js`) ? `src/assets/${m[1]}.js` : `src/${m[1]}.js`; add(q); } } };
  const asset = n => `src/assets/${PICKS[n] || n}.js`, self = asset('lane_set'); add(self); for (const n of BAKES) add(asset(n)); for (const n of ['kit', 'story', 'picks']) add(`src/${n}.js`); delete files[self]; return files;
}
const keyOf = (files, tag, opts) => { const o = Object.fromEntries(Object.entries(opts).filter(([k]) => !RUNTIME.includes(k)).sort()); const t = JSON.stringify([Object.entries(files).sort(), tag, o]); let a = 7, b = 11; for (let i = 0; i < t.length; i++) { a = (Math.imul(a, 31) + t.charCodeAt(i)) | 0; b = (Math.imul(b, 37) + t.charCodeAt(i)) | 0; } return (a >>> 0).toString(36) + (b >>> 0).toString(36); };

export async function build(K, opts = {}) {
  const { D } = K, t0 = Date.now(), log = [], lap = n => log.push(`${n} ${((Date.now() - t0) / 1000).toFixed(2)}`), scene = K.scene(), { PICKS } = await import('../picks.js');
  if (typeof opts.bake === 'string') opts = { ...opts, shot: opts.bake };
  const shot = ZONES[opts.shot] ? opts.shot : typeof params !== 'undefined' && params && ZONES[params.name] ? params.name : '', tag = shot || 'all', path = FILE(tag), names = ['hand', 'lamps', 'still'].map(n => `lane_${tag}_${n}`), edit = tag === 's07';
  if (opts.preview) { for (const n of ['sun', 'floor']) { const o = D.objects.get(n); if (o) D.objects.remove(o); } K.setGlobals({ dusk: opts.preview.dusk ?? 0.65, glow: opts.preview.glow ?? 0.7 }); }
  const files = sources(PICKS), key = keyOf(files, tag, opts), side = path.replace('.blend', '.json'); lap('key');
  let hand = null, lamps = null, still = null; const get = (n, link) => { const c = D.libraries.load(path, { collections: [names[n]], ...(link ? { link: true } : {}) }).collections[0]; if (!c || c['lane_key'] !== key) throw Error('the .blend holds another version'); return c; };
  if (!opts.bake && fs.exists(side) && fs.exists(path)) try { const head = JSON.parse(fs.read(side));
    if (head.key !== key) K.problems.push(`info: lane_set makes ${tag} again (slow, once), changed: ` + ([...new Set([...Object.keys(files), ...Object.keys(head.files)])].filter(f => files[f] !== head.files[f]).join(', ') || 'opts'));
    else { hand = get(0); lap('hand'); lamps = get(1, !edit); lap('lamps'); still = get(2, true); lap('still'); } } catch (e) { for (const c of [hand, lamps, still]) if (c) D.collections.remove(c); hand = lamps = still = null; K.problems.push('info: lane_set, making it again: ' + String(e.message || e).slice(0, 160)); }
  let fresh = !hand; if (fresh) { [hand, lamps, still] = await make(K, shot, log, lap, names); for (const c of [hand, lamps, still]) { c['lane_key'] = key; c.use_fake_user = true; }
    // never store a mix: not if a source changed while this ran, or so recently that an older version of it may already have been loaded
    const now = sources(PICKS), late = Object.keys(files).filter(f => { try { return now[f] !== files[f] || Date.now() / 1000 - fs.stat(f === 'lane_set.js' ? `src/assets/${PICKS.lane_set || 'lane_set'}.js` : f).modified_at < (Date.now() - t0) / 1000 + (opts.bake ? 10 : 300); } catch (e) { return files[f] !== 'none'; } });
    if (!shot) K.problems.push('info: whole lane (no shot named) is not stored'); else if (late.length) K.problems.push('info: lane_set not saved, edited just now: ' + late.join(', ')); else try { const f = await ba.session.save({ path, copy: true, compress: true }); fs.write(side, JSON.stringify({ key, bytes: f.bytes, files })); lap(`saved ${Math.round(f.bytes / 1024)} KB`); } catch (e) { K.problems.push('lane_set not saved: ' + String(e.message || e).slice(0, 160)); } }
  for (const c of [hand, lamps, still]) scene.collection.children.link(c); const root = Array.from(hand.all_objects).find(o => o.name.startsWith('lane_root')); lap('placed');
  const editable = () => { if (!fresh && !edit) { scene.collection.children.unlink(lamps); lamps = get(1); scene.collection.children.link(lamps); fresh = true; } return Array.from(lamps.all_objects); };
  if (opts.bake) K.problems.push('info: ' + log.join(', '), 'info: key covers ' + Object.keys(files).join(', ')); (await import('../kit.js')).timings.push(['lane:', log.filter(l => /^(key|hand|lamps \d|still|placed)/.test(l)).join(' ')]);

  // puddles mirror through screen tracing; no light probe (see notes/water.md)
  if (opts.mirror !== false) { const ev = scene.eevee; ev.use_raytracing = true; ev.ray_tracing_method = 'SCREEN'; const q = ev.ray_tracing_options; q.resolution_scale = '1'; q.trace_max_roughness = 0.2; q.use_denoise = false; q.screen_trace_quality = 0.8; }
  const ctl = controls(K, editable); lap('ready');
  let sky = null; if (opts.sky !== false) { sky = await K.asset('sky', { set: 'village', yaw: 0 }); lap('sky'); const far = await K.asset('distance', { set: 'village' }); lap('distance'); if (!opts.preview) { sky.root.parent = root; far.root.parent = root; } }
  const out = { root, sky, ...ctl, lot: { x: [3, 17], y: [18, 30] } }; Object.defineProperty(out, 'lamps', { get: ctl.list, enumerable: false });
  if (opts.preview) return preview(K, opts.preview, out, [hand, lamps, still].flatMap(c => Array.from(c.all_objects)), log);
  return out;
}

// ---- lights by hand: lamps are found again by the note each light-up part carries: "index|y|low|high|pop|watts" ------------------------------
const put = (K, l, rows) => { l.rows = rows.sort((a, b) => a[0] - b[0]).filter((r, i, a) => !i || r[0] > a[i - 1][0]); for (const o of l.obs) K.key(o, '["lit"]', l.rows, 'LINEAR'); for (const [d, w] of l.lights) K.key(d, 'energy', l.rows.map(([f, v]) => [f, v * w]), 'LINEAR'); };
const pops = (l, f) => [[f - 1, l.lo], [f + 2, l.hi * l.pop], [f + 6, l.hi * 0.72], [f + 10, l.hi * 1.08], [f + 15, l.hi]];
function controls(K, editable) {
  let found = null, last = null, own = false;
  const list = () => { if (found) return found; const by = new Map(); for (const o of editable()) { if (o.type !== 'MESH' && o.type !== 'LIGHT') continue; if (!Array.from(o.keys()).includes('lane_lamp')) continue; const [i, y, lo, hi, pop, w] = String(o['lane_lamp']).split('|').map(Number); if (!by.has(i)) by.set(i, { i, y, lo, hi, pop, obs: [], lights: [], rows: [[1, hi]], done: false }); if (o.type === 'LIGHT') by.get(i).lights.push([o.data, w]); else by.get(i).obs.push(o); }
    return found = Array.from(by.values()).sort((a, b) => a.i - b.i); };
  function lampWave(frame, y) { for (const l of list()) { if (!last) { l.done = y < l.y + 0.5; put(K, l, [[frame - 8, l.done ? l.hi : l.lo]]); } else if (!l.done && y < l.y + 0.5) { l.done = true; put(K, l, [...l.rows, ...pops(l, Math.round(last[0] + clamp((last[1] - l.y - 0.5) / ((last[1] - y) || 1), 0, 1) * (frame - last[0])))]); } } last = [frame, y]; }
  const lampSet = (frame, v) => { for (const l of list()) put(K, l, [...(own ? l.rows : []), [frame, l.lo + (l.hi - l.lo) * v]]); own = true; };
  // a tired lamp: slow stutter, under 3 Hz
  const flicker = (frame, i = 0) => { const l = list()[i]; if (l) put(K, l, [...l.rows, ...[[0, 1], [2, 0.12], [9, 0.12], [11, 0.8], [17, 0.75], [19, 0.08], [28, 0.08], [31, 1.4], [38, 1]].map(([d, v]) => [frame + d, v * l.hi])]); return l; };
  return { list, lampWave, lampSet, flicker };
}

async function make(K, shot, log, lap, names) {
  const { D, toon, hex, empty, key } = K, root = empty('lane_root'), Z = ZONES[shot] || { y: [-12, 60], ground: [-14, 81] };
  const inZone = (x, y, m = 0) => y >= Z.y[0] - m && y <= Z.y[1] + m && (!Z.side || Math.sign(x) === Z.side || Math.abs(x) > 3.3);

  // ---- materials ---------------------------------------------------------------------------------------------------
  const T = (a, b, o) => toon([a, b], { rim: 0, ...o });
  const slab = [T('#DDB2C2', '#8D78BA'), T('#CFA0B8', '#7F6BAC'), T('#E8C3C6', '#9A84C2'), T('#D6A9C6', '#8672B8')];
  const M = { joint: T('#94709E', '#5C4C90'), kerb: T('#D8CBDD', '#8F86BE'), gutter: T('#7468A8', '#4B4288'), soil: T('#D09A78', '#855A88'), grass: toon('grass', { rim: 0 }), grass2: T('#96DA55', '#2F9478'),
    wood: toon('wood', { rim: 0.15 }), dark: T('#7A5570', '#4C3768'), metal: toon('metal'), teal: T('#5CC7BE', '#2C7F9E'), pole: T('#C9A08E', '#7A5C92'), stone: toon('stone', { rim: 0.1 }), cream: toon('cream', { rim: 0.1 }), red: toon('helmet', { rim: 0.2 }), yellow: T('#FFCF4A', '#E08A4A') };
  const node = (nt, t) => nt.nodes.new(t);
  // object property 'lit' (0..1.5), the same one house, shop and props use
  const onAttr = nt => { const a = node(nt, 'ShaderNodeAttribute'); a.attribute_type = 'OBJECT'; a.attribute_name = 'lit'; return a.outputs.get('Fac'); };
  function onMat(name, off, on, gain) { const had = D.materials.get(name); if (had) return had; const m = D.materials.new(name); m.use_nodes = true; const nt = m.node_tree; nt.nodes.clear();
    const e = node(nt, 'ShaderNodeEmission'), out = node(nt, 'ShaderNodeOutputMaterial'), mul = node(nt, 'ShaderNodeMath'); mul.operation = 'MULTIPLY_ADD'; const a = onAttr(nt); nt.links.new(a, mul.inputs[0]); mul.inputs[1].default_value = gain - 1; mul.inputs[2].default_value = 1;
    nt.links.new(K.mixRGB(nt, 'MIX', a, hex(off), hex(on)), e.inputs.get('Color')); nt.links.new(mul.outputs.get('Value'), e.inputs.get('Strength')); nt.links.new(e.outputs.get('Emission'), out.inputs.get('Surface')); return m; }
  // soft additive glow: `disc` fades by distance from the object's centre, otherwise by facing (a ball)
  function haloMat(name, color, gain, disc) { const had = D.materials.get(name); if (had) return had; const m = D.materials.new(name); m.use_nodes = true; m.surface_render_method = 'BLENDED'; const nt = m.node_tree; nt.nodes.clear(); const L = (a, b) => nt.links.new(a, b);
    let fall; if (disc) { const tc = node(nt, 'ShaderNodeTexCoord'), ln = node(nt, 'ShaderNodeVectorMath'); ln.operation = 'LENGTH'; L(tc.outputs.get('Object'), ln.inputs[0]); fall = ln.outputs.get('Value'); } else { const lw = node(nt, 'ShaderNodeLayerWeight'); lw.inputs.get('Blend').default_value = 0.5; fall = lw.outputs.get('Facing'); }
    const mr = node(nt, 'ShaderNodeMapRange'); mr.interpolation_type = 'SMOOTHSTEP'; L(fall, mr.inputs.get('Value')); mr.inputs.get('From Min').default_value = 1; mr.inputs.get('From Max').default_value = disc ? 0.1 : 0.0;
    const p = node(nt, 'ShaderNodeMath'); p.operation = 'POWER'; L(mr.outputs.get('Result'), p.inputs[0]); p.inputs[1].default_value = disc ? 1.2 : 2.2; const s = node(nt, 'ShaderNodeMath'); s.operation = 'MULTIPLY'; L(p.outputs.get('Value'), s.inputs[0]); L(onAttr(nt), s.inputs[1]);
    const g = node(nt, 'ShaderNodeMath'); g.operation = 'MULTIPLY'; L(s.outputs.get('Value'), g.inputs[0]); g.inputs[1].default_value = gain; const e = node(nt, 'ShaderNodeEmission'); e.inputs.get('Color').default_value = hex(color); L(g.outputs.get('Value'), e.inputs.get('Strength'));
    const t = node(nt, 'ShaderNodeBsdfTransparent'), add = node(nt, 'ShaderNodeAddShader'), out = node(nt, 'ShaderNodeOutputMaterial'); L(e.outputs.get('Emission'), add.inputs[0]); L(t.outputs.get('BSDF'), add.inputs[1]); L(add.outputs.get('Shader'), out.inputs.get('Surface')); return m; }
  const pane = onMat('lane_pane', '#7C8FD6', '#FFC768', 1.15);
  const setOn = (ob, v) => { ob['lit'] = 0.5; ob['lit'] = v; return ob; };

  // ---- loading other agents' assets (each shares its meshes between repeats); my own stand-ins are copied ---------------
  const protos = new Map(), mark = lap;
  function cloneTree(ob, parent) { const c = ob.copy(); K.scene().collection.objects.link(c); c.parent = parent; for (const k of Array.from(ob.children)) cloneTree(k, c); return c; }
  const missing = new Set(), placed = new Set(), keep = new Set(Array.from(D.objects).map(o => o.name)); const tree_ = o => [o, ...Array.from(o.children).flatMap(tree_)];
  async function place(name, o, loc, rz = 0, s = 1, fb) { let r = null; const id = name + (o.kind || ''); if (!missing.has(id)) { const n0 = D.objects.length; r = await K.asset(name, o); if (r.standin) { missing.add(id); r = null; if (D.objects.length > n0 + 1) for (const q of Array.from(D.objects)) if (!q.parent && !keep.has(q.name) && !placed.has(q.name)) for (const w of tree_(q).reverse()) D.objects.remove(w); } }
    if (!r) { if (!fb) return null; if (!protos.has(id + fb.key)) { const m = fb(); protos.set(id + fb.key, m); r = { root: m, mine: true }; } else r = { root: cloneTree(protos.get(id + fb.key), root), mine: true }; }
    placed.add(r.root.name); r.root.parent = root; r.root.location = loc; r.root.rotation_euler = [0, 0, rz]; r.root.scale = [s, s, s]; return r; }
  const facing = sx => sx > 0 ? -Math.PI / 2 : Math.PI / 2;

  // ---- ground: slabs, gutters, kerbs, lot ------------------------------------------------------------------------------
  const [Y0, Y1] = Z.ground, open = !Z.side || Z.side < 0;
  { const g = batch(); g.box([0, 34, -0.2], [90, 130, 0.3], M.grass); g.box([0, (Y0 + Y1) / 2, -0.08], [4.7, Y1 - Y0, 0.16], M.joint); g.done(K, 'lane_ground', root);
    const s = batch(); let n = 0; for (let y = Y0, r = 0; y < Y1; r++) { const h = 0.62 + 0.3 * hash(r + 5); let x = -2.0; while (x < 2.0 - 0.05) { let w = 0.6 + 0.65 * hash(++n * 1.7); if (2.0 - x - w < 0.45) w = 2.0 - x; s.box([x + w / 2, y + h / 2, -0.012], [w - 0.045, h - 0.045, 0.05], slab[Math.floor(hash(n * 3.1) * 4)], null, 0.018); x += w; } y += h; }
    s.done(K, 'lane_slabs', root);
    const k = batch(); for (const sx of [-1, 1]) for (let y = Y0; y < Y1; y += 1.02) { const lot = sx > 0 && y > 17.6 && y < 29.6; k.box([sx * 2.19, y + 0.5, -0.03], [0.3, 1.02, 0.02], M.gutter); if (!lot || y > 28.6 || y < 18.6) k.box([sx * 2.68, y + 0.5, 0.03], [0.62, 0.99, 0.12], M.kerb, null, 0.02); else k.box([sx * 2.5, y + 0.5, 0.02], [0.3, 0.98, 0.1], M.kerb, null, 0.02);
      if (Math.floor(y / 1.02) % 5 === 0) for (let i = 0; i < 5; i++) k.box([sx * 2.19, y + 0.2 + i * 0.13, 0.01], [0.27, 0.06, 0.03], M.metal); }
    k.done(K, 'lane_kerb', root, { ink: 0.012 });
    if (!shot || shot === 's10') { const l = batch(); l.box([10.4, 24, -0.05], [15.4, 11.6, 0.12], M.soil); for (let i = 0; i < 70; i++) { const x = 3.4 + 14 * hash(i * 2.3), y = 18.4 + 11.2 * hash(i * 5.9); if (Math.abs(y - 24) < 1.6 && x < 13) continue; const a = 0.10 + 0.14 * hash(i); for (let j = 0; j < 4; j++) l.put([[-0.035, 0, 0], [0.035, 0, 0], [(j - 1.5) * 0.07, 0.02, a * 2]], [[0, 1, 2], [2, 1, 0]], j % 2 ? M.grass : M.grass2, { at: [x + (j - 1.5) * 0.06, y, 0], rot: [0, 0, j] }); }
    l.done(K, 'lane_lot', root); } }

  // ---- my own simple house: background rows, and the stand-in when house.js is missing ----------------------------------
  const huts = new Map(), WALL = [['#FFE3C2', '#C890B4'], ['#FFD0C0', '#C27FAE'], ['#DDEBE4', '#8F96CC'], ['#FFF0D2', '#CDA0B8'], ['#F6C9D6', '#B07FBE'], ['#FFDCA0', '#CC8AA0']], ROOF = [['#5C8CCB', '#3E4F9A'], ['#E0765A', '#97456A'], ['#4FA6A8', '#2F5F92'], ['#7D7FCB', '#4B4590'], ['#5C8CCB', '#3E4F9A'], ['#D9698A', '#8A3F7A']];
  function hut(v) { if (huts.has(v)) return huts.get(v); const r = empty('hut' + v, root), b = batch(), w = batch(), W = 6.5, wall = T(...WALL[v % 6]), tile = T(...ROOF[v % 6]), tile2 = T(ROOF[v % 6][1], ROOF[(v + 3) % 6][1]);
    b.box([0, 3.3, 1.4], [W, 6.4, 2.8], M.wood); b.box([0, 3.5, 4.1], [W - 0.2, 6, 2.8], wall);
    for (const x of [-W / 2 + 0.1, 0, W / 2 - 0.1]) b.box([x, 0.42, 4.1], [0.16, 0.16, 2.8], M.dark); for (const z of [3.05, 5.35]) b.box([0, 0.42, z], [W, 0.16, 0.16], M.dark);
    b.box([0, -0.25, 2.95], [W + 0.3, 1.1, 0.14], tile, [0.32, 0, 0]);
    const a = 0.52, len = 4.75; for (const s of [-1, 1]) { b.box([0, 3.5 + s * 2.05, 6.55], [W + 0.9, len, 0.2], tile, [-s * a, 0, 0]); for (let i = 0; i < 13; i++) b.box([-W / 2 - 0.35 + i * (W + 0.7) / 12, 3.5 + s * 2.05, 6.68], [0.13, len + 0.04, 0.1], tile2, [-s * a, 0, 0]); }
    b.box([0, 3.5, 7.75], [W + 1, 0.45, 0.35], tile2); b.put([[-W / 2 + 0.12, 0.5, 5.4], [-W / 2 + 0.12, 6.5, 5.4], [-W / 2 + 0.12, 3.5, 7.4], [W / 2 - 0.12, 0.5, 5.4], [W / 2 - 0.12, 6.5, 5.4], [W / 2 - 0.12, 3.5, 7.4]], [[0, 2, 1], [3, 4, 5]], wall);
    for (const [x, z, ww, hh, d] of [[-1.6, 4.25, 1.7, 1.3, 0.46], [1.6, 4.25, 1.7, 1.3, 0.46], [-1.5, 1.35, 2.5, 1.9, 0.08], [1.7, 1.2, 1.5, 2.1, 0.08]]) { w.box([x, d, z], [ww, 0.08, hh], pane); for (const q of [-1, 0, 1]) b.box([x + q * ww / 2, d - 0.05, z], [0.08, 0.1, hh + 0.1], M.dark); for (const q of [-1, 0.15, 1]) b.box([x, d - 0.05, z + q * hh / 2], [ww + 0.1, 0.1, 0.08], M.dark); }
    b.box([1.7, -0.12, 2.1], [1.7, 0.05, 0.6], v % 2 ? M.red : M.teal);
    b.done(K, `hut${v}_body`, r, { ink: 0.025 }); setOn(w.done(K, `hut${v}_win`, r), 0.85); huts.set(v, r); return r; }
  const shrub = (k = 0) => () => { const r = empty('shrub' + k, root), b = batch(), g = [T('#6FCB5A', '#23786F'), T('#93DC58', '#2E9076')]; for (let i = 0; i < 6; i++) b.ball([(hash(i + k) - 0.5) * 1.1, (hash(i * 3 + k) - 0.5) * 0.9, 0.35 + 0.5 * hash(i * 7 + k)], 0.42 + 0.2 * hash(i + 2), g[i % 2]); b.done(K, 'shrub_m' + k, r, { smooth: true, ink: 0.02 }); return r; };
  const tree = () => { const r = empty('ftree', root), b = batch(), g = [T('#5FC25A', '#1F6E70'), T('#8AD957', '#2B8874'), T('#4BAE5E', '#1F6078')]; b.cyl([0, 0, 0], 0.28, 0.18, 2.6, M.wood); for (let i = 0; i < 9; i++) b.ball([(hash(i) - 0.5) * 2.8, (hash(i * 3) - 0.5) * 2.6, 2.9 + 2 * hash(i * 7)], 0.95 + 0.5 * hash(i + 2), g[i % 3], [1, 1, 0.85]); b.done(K, 'ftree_m', r, { smooth: true, ink: 0.03 }); return r; };

  // ---- things that light up: every light-up part of the other assets reads the object property "lit" ----------------------------
  const lamps = [];
  function lit(y, r, o = {}) { const all = Array.isArray(r) ? r : tree_(r.root), l = { y, obs: [], lights: [], lo: o.lo ?? 0.03, hi: o.hi ?? 1, pop: o.pop ?? 1.5, rows: null, done: false };
    for (const q of all) { if (q.type === 'LIGHT') { q.data.use_shadow = false; l.lights.push([q.data, o.watts ?? q.data.energy, q]); } else if (Array.from(q.keys()).includes('lit')) l.obs.push(q); } if (l.obs.length || l.lights.length) lamps.push(l); return l; }

  // ---- buildings: fixed plots of 7.6 m -------------------------------------------------------------------------------------------
  const P = 7.6, plots = [];
  ['house3', 'house0', 'house1', 'shop2', 'shop3', 'house0', 'shop1', 'house4', 'house3', 'shop2', 'house5'].forEach((n, i) => plots.push([-1, 30 - P * (5 - i) + P / 2, n]));
  ['house4', 'shop3', 'house0'].forEach((n, i) => plots.push([1, 18 - P * (3 - i) + P / 2, n])); ['house4', 'shop0', 'house3', 'house0', 'shop2', 'house2'].forEach((n, i) => plots.push([1, 30 + P * i + P / 2, n]));
  const wild = [], bld = new Map();
  for (const [i, [sx, y, what]] of plots.entries()) { const nm = what.slice(0, -1), vr = +what.slice(-1), fb = () => hut(vr); fb.key = vr; if (!inZone(sx, y) || (shot && y > Z.y[1])) { if (y > Z.y[1] && y < Z.ground[1] && !Z.side) { const h = cloneTree(hut((vr + (nm === 'shop' ? 2 : 0)) % 6), root); h.location = [sx * (3.6 + 0.25 * hash(i)), y, 0.04]; h.rotation_euler = [0, 0, facing(sx)]; h.scale = [1.06, 1, 0.94 + 0.16 * hash(i + 7)]; } continue; }
    const r = await place(nm, { variant: vr, lights: true }, [sx * ((nm === 'house' ? 3.5 : 3.62) + 0.22 * hash(i + 3)), y + 0.3 * (hash(i) - 0.5), 0.04], facing(sx) + (hash(i + 9) - 0.5) * 0.05, 1, fb); if (r.mine) continue;
    const k = (r.size ? clamp((P - 0.5) / r.size[0], 0.95, 1.16) : 1); r.root.scale = [k, k, k * (0.97 + 0.1 * hash(i + 21))]; for (const q of tree_(r.root)) bld.set(q.name, nm === 'house' ? 3.6 : 2.9); lit(y, r, nm === 'house' ? { lo: 0.18, hi: 1, pop: 1 } : { lo: 0.05, hi: 1, pop: 1.3 }); if (sx > 0 && (Math.abs(y - 14.2) < 1 || Math.abs(y - 33.8) < 1)) wild.push(...tree_(r.root)); }
  mark('buildings');
  // second row: roofs and trees that fill the gaps
  for (let i = 0; i < 9; i++) for (const sx of [-1, 1]) { const y = -6 + i * 9 + (sx > 0 ? 3 : 0); if (sx > 0 && y > 8 && y < 42 || y < Z.ground[0] || y > Z.ground[1] || Z.side && sx !== Z.side) continue; const h = cloneTree(hut((i * 2 + (sx > 0 ? 1 : 0)) % 6), root); h.location = [sx * (13 + 1.5 * hash(i + sx)), y, 0.6 + 0.9 * hash(i * 3 + sx)]; h.rotation_euler = [0, 0, facing(sx)]; }
  for (const h of huts.values()) if (!Array.from(protos.values()).includes(h)) for (const o of tree_(h)) o.hide_render = true;
  tree.key = ''; for (const [x, y, k] of [[-11, 3, 1.3], [-11.2, 30, 1.2], [-11, 52, 1.3], [10.8, 2.6, 1.3], [11, 45.4, 1.2], [-10.5, 68, 1.3], [10.8, 67, 1.3], [-9.5, 84, 1.5], [10, 84, 1.6], [-5.6, 80.4, 1.2], [5.4, 81, 1.25]]) { if (y < Z.ground[0] || y > Z.ground[1] + 5 || Z.side && Math.sign(x) !== Z.side) continue; if (!protos.has('bg')) protos.set('bg', tree()); const t = cloneTree(protos.get('bg'), root); t.location = [x, y, 0.4]; t.rotation_euler = [0, 0, x + y]; t.scale = [k, k, k * 1.15]; }
  if (protos.has('bg')) for (const o of tree_(protos.get('bg'))) o.hide_render = true;
  { const b = batch(); for (let i = 0; i < 24; i++) b.box([-12 + i * 1.02, 81.4, 0.4], [1, 0.5, 0.75 + 0.1 * hash(i)], i % 3 ? M.stone : M.kerb, null, 0.03); b.done(K, 'lane_endwall', root, { ink: 0.02 }); }
  mark('back rows');

  // ---- poles and wires ------------------------------------------------------------------------------------------------------
  const PL = { L: [-0.4, 7.2, 22.4, 37.6, 52.8, 68], R: [2.8, 10.4, 18, 30, 37.6, 52.8, 68] }, wireMat = K.glowMat('#4A3568', 1, 'lane_wire'), top = 6.75;
  { const b = batch(); for (const [side, ys] of Object.entries(PL)) for (const y of ys) { if (y < Z.ground[0] || y > Z.ground[1]) continue; const x = side === 'L' ? -3.12 : 3.12, s = Math.sign(x); b.cyl([x, y, 0], 0.13, 0.095, 7.5, M.pole, null, 12); b.cyl([x, y, 0.9], 0.142, 0.14, 0.24, M.yellow, null, 12); b.cyl([x, y, 1.14], 0.14, 0.138, 0.24, M.dark, null, 12);
        for (const z of [6.75, 7.15]) { b.box([x, y, z], [1.0, 0.1, 0.1], M.wood); for (const q of [-0.42, 0.42]) b.cyl([x + q, y, z + 0.04], 0.05, 0.035, 0.14, M.cream, null, 8); }
        if (hash(y) > 0.4) { b.cyl([x + s * 0.3, y, 5.75], 0.2, 0.2, 0.55, M.metal, null, 14); b.box([x + s * 0.15, y, 6.0], [0.3, 0.08, 0.08], M.dark); } }
    b.done(K, 'lane_poles', root, { ink: 0.016 }); }
  const wireTube = (name, pts, r = 0.022) => { const n = 6, v = [], f = []; pts.forEach((p, i) => { const q = pts[Math.min(i + 1, pts.length - 1)], o = pts[Math.max(i - 1, 0)], t = Vector([q[0] - o[0], q[1] - o[1], q[2] - o[2]]).normalized(), a = t.cross(Vector([0.13, 0.99, 0.05])).normalized().length > 0.2 ? t.cross(Vector(Math.abs(t.y) > 0.8 ? [1, 0, 0] : [0, 1, 0])).normalized() : Vector([1, 0, 0]), c = t.cross(a); for (let j = 0; j < n; j++) { const u = 2 * Math.PI * j / n, C = Math.cos(u) * r, S = Math.sin(u) * r; v.push([p[0] + a.x * C + c.x * S, p[1] + a.y * C + c.y * S, p[2] + a.z * C + c.z * S]); } if (i) for (let j = 0; j < n; j++) f.push([(i - 1) * n + j, (i - 1) * n + (j + 1) % n, i * n + (j + 1) % n, i * n + j]); }); return { v, f }; };
  { const v = [], f = []; for (const [side, ys] of Object.entries(PL)) for (const [q, z] of [[-0.42, 6.92], [0.42, 6.92], [-0.42, 7.32], [0.42, 7.32]]) { const x = (side === 'L' ? -3.12 : 3.12) + q; if (Math.abs(x) < 3) continue; const pts = []; ys.forEach((a, i) => { const e = ys[i + 1] ?? a + 14; for (let k = 0; k < 10; k++) { const u = k / 10; pts.push([x, a + (e - a) * u, z - 0.022 * (e - a) * 4 * u * (1 - u)]); } }); const t = wireTube('', pts, 0.018), b = v.length; v.push(...t.v); f.push(...t.f.map(p => p.map(i => i + b))); }
    K.mesh('lane_wires_long', v, f, wireMat, root); }
  // crossing wires can stretch over the passing moon
  const cross = [];
  for (const [i, [yl, yr]] of [[-0.4, 2.8], [7.2, 10.4], [22.4, 18], [37.6, 30], [52.8, 52.8], [68, 68]].entries()) for (const dz of [0, 0.4]) { if (Math.max(yl, yr) < Z.ground[0]) continue; const N = 28, rest = [], up = []; for (let k = 0; k <= N; k++) { const u = k / N, c = 2 * u - 1, y = yl + (yr - yl) * u, z = top + dz + 0.1; rest.push([2.7 * c, y, z - (0.35 + 0.15 * hash(i + dz)) * (1 - c * c)]);
        const a = (1 - u) * (Math.PI + 0.25) - 0.125; up.push([3.18 * Math.cos(a), y, z + 0.4 + 3.18 * Math.sin(a)]); } up[0] = rest[0]; up[N] = rest[N];
      const A = wireTube('', rest, 0.02), B = wireTube('', up, 0.02), ob = K.mesh(`lane_cross${i}_${dz ? 'b' : 'a'}`, A.v, A.f, wireMat, root); ob.shape_key_add({ name: 'rest', from_mix: false }); const kb = ob.shape_key_add({ name: 'up', from_mix: false }); kb.data.foreach_set('co', B.v.flat()); kb.slider_min = -1; kb.slider_max = 2; kb.value = 0; cross.push({ ob, y: (yl + yr) / 2, z: top + dz + 0.5, rows: [] }); }

  // ---- where the towed moon is: Blood's tow data, else the same ride in simple maths ------------------------------------------------
  let tow = null; try { if (fs.exists('data/tow.json') && fs.exists('data/tow.bin')) tow = K.blood('tow'); } catch (e) { tow = null; } if (tow && !(tow.first > 0 && tow.stride > 6 && tow.f32.length >= tow.stride * 200)) tow = null;
  const moonAt = f => { if (tow) { const n = Math.floor(tow.f32.length / tow.stride), i = clamp(Math.floor((f - tow.first) / (tow.step || 1)), 0, n - 1) * tow.stride; return [tow.f32[i + 5], tow.f32[i + 6]]; } return [56.2 - (clamp(f, 577, 792) - 577) * 0.223, 7.2]; };
  // wires across the lane: pushed up over the moon, then a twang
  const R = 3.15; for (const w of cross) { let off = 0; for (let f = 570; f <= 800; f++) { const [my, mz] = moonAt(f), d = my - w.y; let v = 0; if (f > 576 && Math.abs(d) < R) { v = Math.max(0, (mz + Math.sqrt(R * R - d * d) - w.z + 0.35) / R); off = f; } else if (off && f - off < 40) v = 0.5 * Math.exp(-(f - off) / 9) * Math.cos((f - off) * 0.95); w.rows.push([f, v]); } key(w.ob.data.shape_keys, 'key_blocks["up"].value', w.rows, 'LINEAR'); }

  // ---- lamp posts, rows of paper lanterns, light pools on the ground ---------------------------------------------------------------
  const pool = haloMat('lane_pool', '#FF9E4E', 0.4, true), disc = K.mesh('lamp_pool_m', [[-1, -1, 0], [1, -1, 0], [1, 1, 0], [-1, 1, 0]], [[0, 1, 2, 3]], pool, root); let nd = 0;
  for (const [i, [sx, y]] of [[-1, 3.4], [1, 6.4], [-1, 11.6], [1, 17.2], [-1, 19.2], [-1, 26.2], [1, 30.9], [-1, 34.4], [1, 41.4], [-1, 45.2], [1, 49.4], [-1, 56.6], [1, 60.4], [-1, 64], [1, 71.6]].entries()) { if (!inZone(0, y, 4) || (Z.side && sx !== Z.side && y > 18 && y < 30)) continue;
    const r = await place('props', { kind: 'lamp_post', variant: i % 3 === 1 ? 1 : 0, lamp: true, halo: true }, [sx * 2.66, y, 0.08], facing(sx)); if (!r) continue; const d = nd++ ? disc.copy() : disc; if (nd > 1) K.link(d); d.parent = root; d.location = [sx * 1.7, y, 0.026]; d.scale = [2.2, 2.5, 1]; d['lit'] = 0.5; d['lit'] = 1; d.visible_shadow = false; lit(y, [...tree_(r.root), d], { watts: 105 }); }
  // paper lanterns: one light mesh each, no ink; paper and caps in the same object
  { const paper = (name, core, edge, off) => { const had = D.materials.get(name); if (had) return had; const m = D.materials.new(name); m.use_nodes = true; const nt = m.node_tree; nt.nodes.clear(); const lw = node(nt, 'ShaderNodeLayerWeight'), e = node(nt, 'ShaderNodeEmission'), out = node(nt, 'ShaderNodeOutputMaterial'); lw.inputs.get('Blend').default_value = 0.4; nt.links.new(K.mixRGB(nt, 'MIX', onAttr(nt), hex(off), K.mixRGB(nt, 'MIX', lw.outputs.get('Facing'), hex(core), hex(edge))), e.inputs.get('Color')); e.inputs.get('Strength').default_value = 1.08; nt.links.new(e.outputs.get('Emission'), out.inputs.get('Surface')); return m; };
    const kinds = [paper('lane_paper_r', '#FFC65A', '#FF5238', '#B9476A'), paper('lane_paper_y', '#FFF7CC', '#FFB452', '#C7B4DC')].map((m, k) => { const b = batch(), R = k ? 0.17 : 0.2; for (const [z0, z1, a, c] of [[-0.62, -0.5, 0.62, 0.92], [-0.5, -0.38, 0.95, 1], [-0.38, -0.26, 1, 0.95], [-0.26, -0.14, 0.92, 0.62]]) b.cyl([0, 0, z0], R * a, R * c, z1 - z0, m, null, 14); for (const z of [-0.66, -0.15]) b.cyl([0, 0, z], R * 0.62, R * 0.62, 0.05, M.dark, null, 12); b.cyl([0, 0, -0.1], 0.008, 0.008, 0.1, M.dark, null, 4); b.cyl([0, 0, -0.82], 0.03, 0.012, 0.16, k ? M.red : M.yellow, null, 6); return b.done(K, 'lantern_m' + k, root, { smooth: true }); });
    let n = 0; for (const [i, [sx, y, what]] of plots.entries()) if (what[0] === 'h' && inZone(sx, y)) for (let j = 0; j < 3; j++) { const yy = y - 2.2 + j * 2.2, src = kinds[(i + j) % 2], c = src.copy(); K.link(c); c.parent = root; c.location = [sx * 2.74, yy, 2.92]; c['lit'] = 0.5; c['lit'] = 1; key(c, 'rotation_euler', Array.from({ length: 27 }, (_, q) => [402 + q * 15, [0.05 * Math.sin(q * 1.3 + j), 0.1 * Math.sin(q * 1.7 + yy), 0]])); lit(yy, [c]); if (sx > 0 && (Math.abs(y - 14.2) < 1 || Math.abs(y - 33.8) < 1)) wild.push(c); n++; }
    for (const k of kinds) k.hide_render = true;
    if (n) { const b = batch(); for (const [sx, y, what] of plots) if (what[0] === 'h' && inZone(sx, y)) b.box([sx * 2.74, y, 2.95], [0.05, 5.9, 0.05], M.dark); b.done(K, 'lane_rails', root); } }
  mark('lamps');

  // ---- puddles ---------------------------------------------------------------------------------------------------------------
  { const m = D.materials.get('lane_mirror') || puddleMat(K);
    const v = [], f = [], rimv = [], rimf = []; for (const [i, [x, y, a, b]] of [[-0.75, 1.6, 0.9, 1.1], [0.95, 5.2, 0.8, 1.7], [-1.0, 9.4, 0.75, 1.4], [0.5, 13.4, 1.2, 1.3], [-0.6, 18.4, 1.1, 1.9], [0.8, 24.5, 1.0, 2.0], [-0.9, 30.5, 0.9, 2.0], [0.75, 34.4, 1.0, 1.7], [-0.7, 38.6, 1.2, 1.6], [0.9, 42.6, 0.9, 1.9], [-0.8, 46.8, 1.1, 1.7], [0.5, 51, 1.3, 1.8], [-0.7, 56, 1.1, 2.0], [0.6, 61.5, 1.2, 2.2], [6.4, 23, 1.7, 0.9], [9.3, 25.6, 1.1, 0.7]].entries()) { const n = 40, s = v.length; const ring = k => Array.from({ length: n }, (_, j) => { const t = 2 * Math.PI * j / n, r = (1 + 0.16 * Math.sin(3 * t + i) + 0.1 * Math.sin(5 * t + 2 * i)) * k; return [x + a * r * Math.cos(t), y + b * r * Math.sin(t)]; }); const z = x > 3 ? 0.024 : 0.02; v.push(...ring(1).map(p => [...p, z])); f.push(Array.from({ length: n }, (_, j) => s + j)); const q = rimv.length; rimv.push(...ring(1.0).map(p => [...p, z - 0.002]), ...ring(1.08).map(p => [...p, z - 0.003])); for (let j = 0; j < n; j++) rimf.push([q + j, q + n + j, q + n + (j + 1) % n, q + (j + 1) % n]); }
    const pud = K.mesh('lane_puddles', v, f, m, root, false); pud['t'] = 0.5; const dr = pud.driver_add('["t"]').driver; dr.type = 'SCRIPTED'; dr.expression = 'frame*0.13'; K.mesh('lane_puddle_rims', rimv, rimf, M.joint, root, false);
  }
  mark('puddles');
  // ---- props ------------------------------------------------------------------------------------------------------------------
  const V = (kind, variant, x, y, rz, s = 1) => [kind, variant, x, y, rz ?? facing(x), s];
  for (const [kind, variant, x, y, rz, s] of [V('planter', 0, -2.68, 7.9), V('vending', 0, -2.82, 9.4), V('mailbox', 0, 2.62, 11.4), V('bicycle', 0, -2.6, 14.6, 1.45), V('crate', 0, 2.66, 13.6), V('bench', 0, -2.68, 21.4), V('planter', 0, -2.66, 24.3), V('planter', 1, -2.66, 28.4), V('planter', 1, 2.68, 1.4), V('planter', 0, 2.68, 4.6),
    V('planter', 0, -2.66, 31.8), V('vending', 1, 2.84, 36.2), V('bicycle', 0, 2.6, 39.4, 1.7), V('planter', 1, -2.66, 40.4), V('mailbox', 0, -2.62, 43.2), V('sign', 3, 2.6, 46.2), V('crate', 0, -2.66, 48.2), V('planter', 0, 2.68, 51.6), V('bicycle', 0, -2.6, 54.2, 1.5), V('planter', 1, 2.68, 57.2),
    V('bench', 0, 4.2, 18.9, 0), V('bicycle', 0, 5.4, 29.2, 0.15), V('crate', 0, 7.6, 18.9, 0.3)]) { if (!inZone(x, y, 2) || (Math.abs(x) > 3.3 && shot && shot !== 's10') || (shot === 's07' && x > 0 && y < 11)) continue; const r = await place('props', { kind, variant, lamp: false, bird: false }, [x, y, Math.abs(x) < 3 ? 0.09 : 0.02], rz, s); if (r) lit(y, r); }
  const sh = shrub(0); sh.key = ''; for (const [kind, variant, x, y, s] of [['bush', 1, 6.6, 30.1, 1], ['hydrangea', 0, 5.6, 17.7, 0.9], ['bush', 1, 9.4, 17.9, 1], ['bush', 1, -3.5, 14.8, 0.6], ['hydrangea', 0, -3.5, 30, 0.7], ['hydrangea', 0, 3.5, 45.2, 0.7], ['bush', 1, -3.5, 45.2, 0.6]]) if (inZone(x, y, 2) && (Math.abs(x) < 4 || !shot || shot === 's10')) await place('trees', { kind, variant, seed: 2, count: 7, detail: 0 }, [x, y, 0], 0, s, sh);
  if (Y1 > 60) for (const [x, k] of [[-4.4, 1.6], [-1.7, 1.3], [1.5, 1.4], [4.5, 1.7]]) { if (!protos.has('hedge')) { const h = shrub(3)(); protos.set('hedge', h); for (const o of tree_(h)) o.hide_render = true; } const h = cloneTree(protos.get('hedge'), root); for (const o of tree_(h)) o.hide_render = false; h.location = [x, 80, 0]; h.scale = [k, k, k]; h.rotation_euler = [0, 0, x]; }
  mark('props');

  // ---- slim, weld, then the keys that switch parts off ------------------------------------------------------------------------
  slim(K, tree_(root), bld); mark('slim');
  const gone = weld(K, root, tree_(root), lamps, new Set(wild.map(o => o.name))); mark('weld');
  const sway = new Set(tree_(root).filter(o => { for (let q = o; q; q = q.parent) if (busy(q)) return true; return false; }).map(o => o.name)), goneNames = new Set(gone.map(o => o.name));
  for (const o of gone) key(o, 'hide_render', [[1, 0], [673, 1], [745, 0]], 'CONSTANT');

  // ---- lights play by themselves -------------------------------------------------------------------------------------------------
  for (const l of lamps) { let f = 571; while (f < 792 && moonAt(f)[0] > l.y + 3.5) f++; put(K, l, [[1, l.hi], [560, l.hi], ...(f <= 572 ? [] : [[561, l.lo], ...pops(l, f)])]); }
  mark('light keys');

  // notes for controls(), then everything into one collection of its own
  lamps.forEach((l, i) => { const t = w => [i, l.y.toFixed(3), l.lo, l.hi, l.pop, w].join('|'); for (const o of l.obs) o['lane_lamp'] = t(0); for (const [, w, o] of l.lights) o['lane_lamp'] = t(w); });
  // Parts that move by their own keys keep their chain of parents; the others are cut loose, so empties that carry nothing are left behind.
  const cols = names.map(n => D.collections.new(n)), all = tree_(root), at = new Map(all.map(o => [o.name, o.matrix_world.copy()])), into = cols.map(() => new Set()), chain = new Set(); into[0].add(root.name);
  for (const o of all) { if (o === root || o.type === 'EMPTY' || (o.hide_render && !goneNames.has(o.name))) continue; const to = into[/^lane_(poles|wires_long|puddle)/.test(o.name) ? 0 : o.type === 'LIGHT' || goneNames.has(o.name) || Array.from(o.keys()).includes('lane_lamp') ? 1 : 2]; to.add(o.name); if (sway.has(o.name)) for (let q = o; q && q.name !== root.name; q = q.parent) { to.add(q.name); chain.add(q.name); } }
  for (const o of all) { if (o.name === root.name || !into.some(t => t.has(o.name))) continue; if (!chain.has(o.name)) { o.parent = into[0].has(o.name) ? root : null; o.matrix_world = at.get(o.name); } else if (o.parent && o.parent.name === root.name) o.parent = null; }
  for (const o of all) { for (const c of Array.from(o.users_collection)) c.objects.unlink(o); into.forEach((t, i) => { if (t.has(o.name)) cols[i].objects.link(o); }); }
  for (const o of all.filter(o => !into.some(t => t.has(o.name)))) D.objects.remove(o); // else their meshes are saved too
  // points on a half-millimetre grid pack a little better
  for (const me of new Set(cols.flatMap(c => Array.from(c.all_objects)).filter(o => o.type === 'MESH' && !o.data.shape_keys).map(o => o.data.name))) { const v = D.meshes.get(me).vertices, co = new Float32Array(v.length * 3); v.foreach_get('co', co); for (let i = 0; i < co.length; i++) co[i] = Math.round(co[i] * 2048) / 2048; v.foreach_set('co', co); D.meshes.get(me).update(); } mark('collected ' + cols.map(c => c.all_objects.length).join('+'));
  return cols;
}

// Puddle: a true mirror by screen tracing. That only finds what is on screen, so where the mirrored ray meets nothing (Raycast node) and leaves the
// top of the picture (from the pixel's own window position, so it fits any lens and tilt) it goes on as a painted evening sky with soft clouds. Slow ripples bend both.
function puddleMat(K) {
  const { D, hex } = K, m = D.materials.new('lane_mirror'); m.use_nodes = true; const nt = m.node_tree; nt.nodes.clear(); const n = t => nt.nodes.new(t), L = (a, b) => nt.links.new(a, b);
  const math = (op, a, b, c) => { const x = n('ShaderNodeMath'); x.operation = op; [a, b, c].forEach((v, i) => { if (v === undefined) return; if (v.node) L(v, x.inputs[i]); else x.inputs[i].default_value = v; }); return x.outputs.get('Value'); };
  const xyz = o => { const x = n('ShaderNodeSeparateXYZ'); L(o, x.inputs[0]); return ['X', 'Y', 'Z'].map(k => x.outputs.get(k)); }, smooth = (v, a, b) => { const x = n('ShaderNodeMapRange'); x.interpolation_type = 'SMOOTHSTEP'; L(v, x.inputs.get('Value')); x.inputs.get('From Min').default_value = a; x.inputs.get('From Max').default_value = b; return x.outputs.get('Result'); };
  const geo = n('ShaderNodeNewGeometry'), tc = n('ShaderNodeTexCoord'), at = n('ShaderNodeAttribute'); at.attribute_type = 'OBJECT'; at.attribute_name = 't'; const t = at.outputs.get('Fac'), [px, py] = xyz(geo.outputs.get('Position'));
  const wave = (kx, ky, w) => math('SINE', math('ADD', math('ADD', math('MULTIPLY', px, kx), math('MULTIPLY', py, ky)), math('MULTIPLY', t, w)));
  const nv = n('ShaderNodeCombineXYZ'), nn = n('ShaderNodeVectorMath'); nn.operation = 'NORMALIZE'; L(math('MULTIPLY', math('ADD', wave(9, 4, 1), wave(-5, 13, -1.3)), 0.005), nv.inputs[0]); L(math('MULTIPLY', math('ADD', wave(3, 11, 1.1), wave(12, -6, 0.8)), 0.006), nv.inputs[1]); nv.inputs[2].default_value = 1; L(nv.outputs[0], nn.inputs[0]); const N = nn.outputs.get('Vector');
  const inc = n('ShaderNodeVectorMath'); inc.operation = 'SCALE'; L(geo.outputs.get('Incoming'), inc.inputs[0]); inc.inputs.get('Scale').default_value = -1; const rf = n('ShaderNodeVectorMath'); rf.operation = 'REFLECT'; L(inc.outputs.get('Vector'), rf.inputs[0]); L(N, rf.inputs[1]); const R = rf.outputs.get('Vector'), [rx, ry, rz] = xyz(R);
  // screen height of the mirrored ray, 1 = top edge
  const vt = n('ShaderNodeVectorTransform'); vt.vector_type = 'VECTOR'; vt.convert_from = 'WORLD'; vt.convert_to = 'CAMERA'; L(R, vt.inputs[0]); const [, cy, cz] = xyz(vt.outputs[0]), [, qy, qz] = xyz(tc.outputs.get('Camera')), [, wy] = xyz(tc.outputs.get('Window'));
  const here = math('DIVIDE', math('ABSOLUTE', qy), math('ABSOLUTE', qz)), half = math('DIVIDE', here, math('MAXIMUM', math('ABSOLUTE', math('SUBTRACT', math('MULTIPLY', wy, 2), 1)), 0.05)), up = math('DIVIDE', math('DIVIDE', cy, math('MAXIMUM', math('ABSOLUTE', cz), 0.05)), half), ray = n('ShaderNodeRaycast'); L(geo.outputs.get('Position'), ray.inputs.get('Position')); L(R, ray.inputs.get('Direction')); ray.inputs.get('Length').default_value = 45; const off = math('MULTIPLY', smooth(up, 0.8, 0.98), math('SUBTRACT', 1, ray.outputs.get('Is Hit')));
  const ramp = n('ShaderNodeValToRGB'), e = ramp.color_ramp.elements; [[0.15, '#F58CB4'], [0.8, '#4A50C8'], [0.32, '#C56FCB'], [0.5, '#8A5FD2']].forEach(([q, c], i) => { const k = i < 2 ? e[i] : e.new(q); k.position = q; k.color = hex(c); }); L(rz, ramp.inputs.get('Fac'));
  const hz = math('MAXIMUM', rz, 0.12), u = math('DIVIDE', rx, hz), v = math('DIVIDE', ry, hz), S = (a, b, c) => math('SINE', math('ADD', math('ADD', math('MULTIPLY', u, a), math('MULTIPLY', v, b)), c));
  const puff = math('ADD', math('ADD', math('MULTIPLY', S(2.1, 1.3, 0.4), S(-1.1, 3.1, 1.9)), math('MULTIPLY', S(5.2, 2.4, 2.2), 0.28)), math('MULTIPLY', S(-3.7, 6.8, 0.6), 0.2)), cloud = K.mixRGB(nt, 'MIX', smooth(puff, 0.22, 0.32), ramp.outputs.get('Color'), K.mixRGB(nt, 'MIX', smooth(puff, 0.45, 0.6), hex('#D98AD6'), hex('#FFC1CC')));
  const paint = n('ShaderNodeEmission'); L(cloud, paint.inputs.get('Color')); const gl = n('ShaderNodeBsdfGlossy'); gl.inputs.get('Roughness').default_value = 0.02; gl.inputs.get('Color').default_value = [0.94, 0.95, 1, 1]; L(N, gl.inputs.get('Normal'));
  const tint = n('ShaderNodeEmission'); L(K.mixRGB(nt, 'MIX', K.globalNode(nt, 'dusk'), hex('#FFB3A0'), hex('#6F86F0')), tint.inputs.get('Color')); const a = n('ShaderNodeMixShader'), b = n('ShaderNodeMixShader'), out = n('ShaderNodeOutputMaterial'); L(off, a.inputs[0]); L(gl.outputs.get('BSDF'), a.inputs[1]); L(paint.outputs.get('Emission'), a.inputs[2]); b.inputs[0].default_value = 0.1; L(a.outputs.get('Shader'), b.inputs[1]); L(tint.outputs.get('Emission'), b.inputs[2]); L(b.outputs.get('Shader'), out.inputs.get('Surface')); return m;
}

// Weld all plain meshes that never move into a few big ones; loading time goes with the number of separate things, not with their size. Parts of
// one lamp that share its "lit" become one part. Left alone: anything keyed or driven, my own lane_ parts (shots use them by name), bushes, and
// materials that look at their object's own coordinates.
const busy = o => { const a = o.animation_data; return !!(a && (a.action || a.drivers.length)) || !!(o.data && o.type === 'MESH' && o.data.shape_keys); };
function weld(K, root, all, lamps, wild) {
  const { D, bpy } = K, C = bpy.context, seen = new Map(), groups = new Map(), gone = [], lampOf = new Map(); lamps.forEach((l, i) => l.obs.forEach(o => lampOf.set(o.name, i))); C.view_layer.update();
  const own = nt => Array.from(nt.nodes).some(q => q.bl_idname === 'ShaderNodeObjectInfo' || (q.bl_idname === 'ShaderNodeTexCoord' && ['Object', 'Generated', 'UV'].some(k => q.outputs.get(k).is_linked)) || (q.bl_idname === 'ShaderNodeGroup' && q.node_tree && own(q.node_tree)));
  const plain = m => { if (!m || !m.node_tree) return true; if (!seen.has(m.name)) seen.set(m.name, !own(m.node_tree)); return seen.get(m.name); };
  const props = o => Array.from(o.keys()).filter(k => k !== 'lit');
  for (const o of all) { if (o.type !== 'MESH') continue; const hidden = o.hide_render, w = wild.has(o.name); let moving = false; for (let q = o; q; q = q.parent) if (busy(q)) moving = true;
    if (hidden || moving || o.children.length || o.modifiers.length || o.constraints.length || /^(lane_|tree_)/.test(o.name) || !Array.from(o.data.materials).every(plain) || o.matrix_world.determinant() < 0) { if (w && !hidden) gone.push(o); continue; }
    const li = lampOf.get(o.name), lv = li === undefined && Array.from(o.keys()).includes('lit') ? o['lit'].toFixed(2) : '', id = [w ? 'wild' : '', li ?? '', lv, o.visible_shadow, li === undefined && !lv ? Math.floor(o.matrix_world.translation.y / 20) : ''].join('|'); if (!groups.has(id)) groups.set(id, { w, li, list: [] }); groups.get(id).list.push(o); }
  let n = 0; for (const q of groups.values()) { const { list } = q, t = q.t = D.objects.new('lane_weld' + n, D.meshes.new('lane_weld' + n)); n++; K.link(t, root); t.visible_shadow = list[0].visible_shadow; if (Array.from(list[0].keys()).includes('lit')) { const v = list[0]['lit']; t['lit'] = 0.5; t['lit'] = v; } }
  C.view_layer.update(); for (const { w, li, list, t } of groups.values()) { if (li !== undefined) { const names = new Set(list.map(o => o.name)); lamps[li].obs = [...lamps[li].obs.filter(o => !names.has(o.name)), t]; }
    for (const o of Array.from(C.selected_objects)) o.select_set(false); for (const o of [t, ...list]) { o.hide_select = false; o.select_set(true); } C.view_layer.objects.active = t; bpy.ops.object.join(); if (w) gone.push(t); }
  K.problems.push(`info: welded into ${n}; own-coordinate materials ${Array.from(seen).filter(q => !q[1]).map(q => q[0]).join(' ')}`); return gone;
}

// Every outline is a modifier, so every copy would be its own mesh. Bake each (mesh + outline) once and share it; cut away the back halves of the
// buildings, which the lane never sees (small faces only, so walls stay closed); hairline outlines go.
const BAKED = new Map();
function slim(K, obs, bld) {
  const { D } = K, C = K.bpy.context, groups = new Map(), done = new Set(Array.from(BAKED.values()).map(m => m.name)); let g = null;
  const cutter = () => { if (g) return g; g = D.node_groups.new('lane_cut', 'GeometryNodeTree'); for (const io of ['INPUT', 'OUTPUT']) g.interface.new_socket({ name: 'Geometry', in_out: io, socket_type: 'NodeSocketGeometry' }); g.interface.new_socket({ name: 'Back', in_out: 'INPUT', socket_type: 'NodeSocketFloat' }); const n = t => g.nodes.new(t), L = (a, b) => g.links.new(a, b);
    const i = n('NodeGroupInput'), o = n('NodeGroupOutput'), del = n('GeometryNodeDeleteGeometry'), pos = n('GeometryNodeInputPosition'), sep = n('ShaderNodeSeparateXYZ'), area = n('GeometryNodeInputMeshFaceArea'), far = n('ShaderNodeMath'), small = n('ShaderNodeMath'), both = n('ShaderNodeMath'); del.domain = 'FACE'; far.operation = 'GREATER_THAN'; small.operation = 'LESS_THAN'; both.operation = 'MULTIPLY';
    L(pos.outputs[0], sep.inputs[0]); L(sep.outputs.get('Y'), far.inputs[0]); L(i.outputs.get('Back'), far.inputs[1]); L(area.outputs[0], small.inputs[0]); small.inputs[1].default_value = 0.5; L(far.outputs[0], both.inputs[0]); L(small.outputs[0], both.inputs[1]); L(both.outputs[0], del.inputs.get('Selection')); L(i.outputs.get('Geometry'), del.inputs.get('Geometry')); L(del.outputs[0], o.inputs[0]); return g; };
  for (const ob of obs) { if (ob.type !== 'MESH' || ob.data.shape_keys || done.has(ob.data.name)) continue; const mods = Array.from(ob.modifiers); for (const m of mods) if (m.type === 'SOLIDIFY' && Math.abs(m.thickness) < 0.0095) ob.modifiers.remove(m);
    const left = Array.from(ob.modifiers), back = bld.get(ob.name); if (busy(ob) || /^(lane_|tree_)/.test(ob.name) || left.some(m => !['SOLIDIFY', 'BEVEL', 'SUBSURF', 'WEIGHTED_NORMAL', 'ARRAY', 'MIRROR'].includes(m.type)) || (!left.length && back === undefined)) continue;
    const id = [ob.data.name, back ?? '', ...left.map(m => m.type + (m.type === 'SOLIDIFY' ? m.thickness : m.width).toFixed(4))].join('|'); if (!groups.has(id)) groups.set(id, []); groups.get(id).push(ob); }
  for (const [id, list] of groups) { const had = BAKED.get(id); if (had) { for (const ob of list) { ob.modifiers.clear(); ob.data = had; } groups.delete(id); continue; } for (const ob of list.slice(1)) ob.modifiers.clear(); const back = bld.get(list[0].name); if (back !== undefined) { const m = list[0].modifiers.new('cut', 'NODES'); m.node_group = cutter(); const sock = Array.from(g.interface.items_tree).find(q => q.name === 'Back'); m.properties.inputs[sock.identifier].value = back; } }
  C.view_layer.update(); const dg = C.evaluated_depsgraph_get(), baked = []; for (const [id, list] of groups) baked.push([id, list, D.meshes.new_from_object(list[0].evaluated_get(dg), { preserve_all_data_layers: true, depsgraph: dg })]);
  for (const [id, list, me] of baked) { BAKED.set(id, me); list[0].modifiers.clear(); for (const ob of list) ob.data = me; }
}

// tools/bk preview only: stand in the lane instead of framing the whole set. opts.preview = {eye:[x,y,z], rise, side:true, dusk, glow}; run with
// --lens 35 --dist 1 --z -(rise/20). The moon of the tow data is shown at --frame N.
async function preview(K, p, out, objs, log) {
  const [x, y, z] = p.eye || [0, -4, 1.3], d = 40, r = K.empty('lane_probe'), R = d / (35 / 36 * 2.025), c = p.side ? [x - d, y, z + (p.rise ?? 5)] : [x, y + d, z + (p.rise ?? 5)];
  K.mesh('lane_speck', [[c[0], c[1] - R / 2, c[2]], [c[0], c[1] + R / 2, c[2]], [c[0], c[1], c[2] + 1e-3]], [], null, r);
  if (p.ride !== false) { const m = await K.asset('moon', {}), w = K.blood('tow'); if (w) K.key(m.root, 'location', Array.from({ length: 216 }, (_, i) => [577 + i, Array.from(w.f32.subarray(i * w.stride + 4, i * w.stride + 7))]), 'LINEAR'); }
  K.scene().frame_set(p.at || 612); K.bpy.context.view_layer.update(); { const l = out.list(), show = l.slice(0, 40).filter((q, i) => i % 3 === 0).map(q => `y${q.y.toFixed(0)}:${q.obs.length ? q.obs[0]['lit'].toFixed(2) : '-'}/${q.lights.length ? q.lights[0][0].energy.toFixed(0) : '-'}`); K.problems.push('info: lit at ' + (p.at || 612) + ' ' + show.join(' ')); }
  const by = {}; let tot = 0; for (const o of objs) if (o.type === 'MESH' && !o.hide_render) { const n = (o.data.loops.length - 2 * o.data.polygons.length) * (Array.from(o.modifiers).some(m => m.type === 'SOLIDIFY') ? 2 : 1), k = o.name.slice(0, 7); by[k] = (by[k] || 0) + n; tot += n; }
  K.problems.push(`info: ${objs.length} objects, ${new Set(objs.filter(o => o.type === 'MESH').map(o => o.data.name)).size} meshes, ${Math.round(tot / 1000)}k triangles; ` + Object.entries(by).sort((a, b) => b[1] - a[1]).slice(0, 14).map(([k, n]) => `${k} ${Math.round(n / 1000)}k`).join(', '), 'info: ' + log.join(', '));
  return { ...out, root: r };
}
