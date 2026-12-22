// s14 (961-1032): from behind her. The moon lifts off, brightens, and a wave of silver runs over the fields below.
// Helpers at the top are shared with s15.
export const h = (i, k = 0) => { const s = Math.sin(i * 127.1 + k * 311.7 + 17.3) * 43758.5453; return s - Math.floor(s); };
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const ease = x => { x = clamp(x); return x * x * (3 - 2 * x); };
export const lerp = (a, b, t) => a + (b - a) * t;
export const range = (a, b, s = 1) => { const r = []; for (let f = a; f < b; f += s) r.push(f); r.push(b); return r; };
// a keyed 0..n scene number that materials read with K.globalNode
export function prop(K, name, rows, interp = 'LINEAR') { const s = K.scene(); s[name] = 0.5; K.key(s, `["${name}"]`, rows, interp); }
export const math = (nt, op, a, b, c, cl) => { const m = nt.nodes.new('ShaderNodeMath'); m.operation = op; m.use_clamp = !!cl; [a, b, c].forEach((v, i) => { if (v === undefined || v === null) return; if (v.node) nt.links.new(v, m.inputs[i]); else m.inputs[i].default_value = v; }); return m.outputs.get('Value'); };
export const smooth = (nt, v, a, b) => { const r = nt.nodes.new('ShaderNodeMapRange'); r.interpolation_type = 'SMOOTHSTEP'; nt.links.new(v, r.inputs.get('Value')); const put = (n, x) => { if (x.node) nt.links.new(x, r.inputs.get(n)); else r.inputs.get(n).default_value = x; }; put('From Min', a); put('From Max', b); return r.outputs.get('Result'); };
export const attr = (nt, name, out = 'Fac') => { const a = nt.nodes.new('ShaderNodeAttribute'); a.attribute_name = name; return a.outputs.get(out); };
export function flat(K, name, fn, { add = false, mix = false } = {}) { const had = K.D.materials.get(name); if (had) return had; const m = K.D.materials.new(name); m.use_nodes = true; const nt = m.node_tree; nt.nodes.clear();
  const [col, str] = fn(nt); const e = nt.nodes.new('ShaderNodeEmission'); if (col.node) nt.links.new(col, e.inputs.get('Color')); else e.inputs.get('Color').default_value = col; if (str !== undefined) { if (str.node) nt.links.new(str, e.inputs.get('Strength')); else e.inputs.get('Strength').default_value = str; }
  const out = nt.nodes.new('ShaderNodeOutputMaterial'); let sh = e.outputs.get('Emission');
  if (add) { const t = nt.nodes.new('ShaderNodeBsdfTransparent'), a = nt.nodes.new('ShaderNodeAddShader'); nt.links.new(sh, a.inputs[0]); nt.links.new(t.outputs.get('BSDF'), a.inputs[1]); sh = a.outputs.get('Shader'); m.surface_render_method = 'BLENDED'; }
  if (mix) { const t = nt.nodes.new('ShaderNodeBsdfTransparent'), a = nt.nodes.new('ShaderNodeMixShader'); for (const l of Array.from(e.inputs.get('Strength').links)) nt.links.remove(l); e.inputs.get('Strength').default_value = 1; nt.links.new(str, a.inputs[0]); nt.links.new(t.outputs.get('BSDF'), a.inputs[1]); nt.links.new(sh, a.inputs[2]); sh = a.outputs.get('Shader'); m.surface_render_method = 'BLENDED'; }
  nt.links.new(sh, out.inputs.get('Surface')); return m; }
export const noShadow = ob => { ob.visible_shadow = false; return ob; };
// soft additive disc (halo, firefly glow). Unit radius, faces -Z..+Z; aim it at the camera with a TRACK_TO or a parent.
export function disc(K, name, color, power, parent, falloff = 2.2, prop0, mode = 'add') { const n = 40, v = [[0, 0, 0]], f = []; for (let j = 0; j < n; j++) { const a = 2 * Math.PI * j / n; v.push([Math.cos(a), Math.sin(a), 0]); f.push([0, 1 + j, 1 + (j + 1) % n]); }
  const m = flat(K, `disc_${color}_${power}_${falloff}_${prop0 || ''}_${mode}`, nt => { const g = nt.nodes.new('ShaderNodeTexCoord'), l = nt.nodes.new('ShaderNodeVectorMath'); l.operation = 'LENGTH'; nt.links.new(g.outputs.get('Object'), l.inputs[0]);
    let k = math(nt, 'POWER', math(nt, 'SUBTRACT', 1, l.outputs.get('Value'), null, true), falloff); k = math(nt, 'MULTIPLY', k, power); if (prop0) k = math(nt, 'MULTIPLY', k, K.globalNode(nt, prop0)); return [K.hex(color), k]; }, { [mode]: true });
  return noShadow(K.mesh(name, v, f, m, parent)); }
// night glass: a tinted pane on the camera that multiplies the edges of the frame down to deep blue. at = centre (0,0 middle .. 0.5 edge)
export function nightGlass(K, lens, o = {}) { const cam = K.D.objects.get('CAM'), d = 0.12, H = d * 36 / lens * 1.04, W = H * 9 / 16, m = K.D.materials.new('night_glass'); m.use_nodes = true; m.surface_render_method = 'BLENDED'; const nt = m.node_tree; nt.nodes.clear(); const [cx, cy] = o.at || [0, 0], [r0, r1] = o.r || [0.22, 0.75];
  const g = nt.nodes.new('ShaderNodeTexCoord'), sp = nt.nodes.new('ShaderNodeSeparateXYZ'); nt.links.new(g.outputs.get('Object'), sp.inputs[0]); const x = math(nt, 'SUBTRACT', math(nt, 'DIVIDE', sp.outputs.get('X'), W), cx), y = math(nt, 'SUBTRACT', math(nt, 'DIVIDE', sp.outputs.get('Y'), H), cy);
  const r = math(nt, 'SQRT', math(nt, 'ADD', math(nt, 'MULTIPLY', math(nt, 'MULTIPLY', x, x), 0.45), math(nt, 'MULTIPLY', y, y))), t = nt.nodes.new('ShaderNodeBsdfTransparent'), out = nt.nodes.new('ShaderNodeOutputMaterial'); nt.links.new(K.mixRGB(nt, 'MIX', smooth(nt, r, r0, r1), K.hex(o.inner || '#FFFFFF'), K.hex(o.tint || '#7C8CE6')), t.inputs.get('Color')); nt.links.new(t.outputs.get('BSDF'), out.inputs.get('Surface'));
  cam.data.clip_start = 0.05; const q = noShadow(K.mesh('night_glass', [[-W / 2, -H / 2, 0], [W / 2, -H / 2, 0], [W / 2, H / 2, 0], [-W / 2, H / 2, 0]], [[0, 1, 2, 3]], m, cam, false)); q.location = [0, 0, -d]; return q; }
// moon path + tumble: Blood `rise` when it is there, otherwise a gentle lift. Returns f -> {p, r, sq}
export function risePath(K) { const b = K.blood('rise'); if (b) return f => { const i = clamp(Math.floor((f - b.first) / (b.step || 1)), 0, b.frames - 1) * b.stride, d = b.f32; return { p: [d[i], d[i + 1], d[i + 2]], r: [d[i + 3], d[i + 4], d[i + 5]], sq: d[i + 6], sc: [d[i + 7], d[i + 8], d[i + 9]], data: true }; };
  return f => { const u = (f - 961) / 240; return { p: [0.5 * Math.sin(u * 9), 15 + 16 * u, 4.6 + 44 * u ** 1.25], r: [0, 0.07 * Math.sin(u * 14), 0], sq: 1 }; }; }

// stand-in night sky and lights, only until sky.js is there
export function nightSky(K, root) { const m = flat(K, 'night_dome', nt => { const g = nt.nodes.new('ShaderNodeNewGeometry'), s = nt.nodes.new('ShaderNodeSeparateXYZ'), nz = nt.nodes.new('ShaderNodeVectorMath'); nz.operation = 'NORMALIZE'; nt.links.new(g.outputs.get('Position'), nz.inputs[0]); nt.links.new(nz.outputs.get('Vector'), s.inputs[0]); const z = s.outputs.get('Z');
    let c = K.mixRGB(nt, 'MIX', smooth(nt, z, -0.05, 0.35), K.hex('#A9B8F2'), K.hex('#5272DC')); c = K.mixRGB(nt, 'MIX', smooth(nt, z, 0.25, 0.95), c, K.hex('#2B45B4')); return [c, 1]; });
  noShadow(K.sphere('night_dome', 1500, m, root, 48, 24)); K.sun({ energy: 2.6, color: '#C9D8FF', dir: [0.3, 0.6, -0.7] }); K.sun({ energy: 1.6, color: '#FFE6D0', dir: [-0.4, -0.7, -0.5] }); }

// one soft ring of light leaving the moon as it brightens: this is what starts the wave
export function pulse(K, target, R, f0, f1, parent) { prop(K, 'pulse', [[f0 - 12, 0], [f0, 0], [f1, 1], [f1 + 60, 1]]); const n = 72, v = [[0, 0, 0]], f = []; for (let j = 0; j < n; j++) { const a = 2 * Math.PI * j / n; v.push([Math.cos(a), Math.sin(a), 0]); f.push([0, 1 + j, 1 + (j + 1) % n]); }
  const m = flat(K, 's14_pulse', nt => { const g = nt.nodes.new('ShaderNodeTexCoord'), l = nt.nodes.new('ShaderNodeVectorMath'); l.operation = 'LENGTH'; nt.links.new(g.outputs.get('Object'), l.inputs[0]); const r = l.outputs.get('Value'), u = math(nt, 'POWER', K.globalNode(nt, 'pulse'), 0.6), d = math(nt, 'SUBTRACT', math(nt, 'MULTIPLY', u, 0.94), r);
    const band = math(nt, 'MULTIPLY', smooth(nt, d, -0.035, 0.0), math(nt, 'SUBTRACT', 1, smooth(nt, d, 0.0, 0.20))); const on = math(nt, 'MULTIPLY', smooth(nt, u, 0.02, 0.2), math(nt, 'SUBTRACT', 1, u)); return [K.hex('#DCE8FF'), math(nt, 'MULTIPLY', math(nt, 'MULTIPLY', band, on), 0.75)]; }, { add: true });
  const o = noShadow(K.mesh('s14_pulse', v, f, m, parent)); o.scale = [R, R, 1]; const a = o.constraints.new('COPY_LOCATION'); a.target = target; const c = o.constraints.new('DAMPED_TRACK'); c.target = K.D.objects.get('CAM'); c.track_axis = 'TRACK_Z'; return o; }

const LX = 1.0; // clear of the bench and lamp on the left, the tree on the right
export async function build(K) {
  const A = 955, B = 1038, DEG = Math.PI / 180, LENS = 27, raw = risePath(K), F = range(A, B, 2), s = K.scene();
  const rise = f => { const q = raw(f); return { ...q, p: [q.p[0] + LX + 0.15, q.p[1], q.p[2]] }; };
  // the moon switches the night on: last violet dusk, then its light arrives
  K.setGlobals({ dusk: 0.8, glow: 0.6 }); K.key(s, '["dusk"]', [[A, 0.8], [966, 0.8], [1006, 1], [B, 1]]); K.key(s, '["glow"]', [[A, 0.84], [964, 0.7], [973, 1], [982, 0.92], [B, 1]]);
  const hill = await K.asset('hill_set', { swing: false, skyOpts: { key: 0.7 } }), sky = hill.standin || !hill.sky ? await K.asset('sky', { set: 'hill' }) : hill.sky, fx = K.empty('s14_fx'); if (sky.standin) nightSky(K, fx);
  if (hill.moonAt) for (const f of range(A, B, 6)) hill.moonAt(f, rise(f).p);
  // moon: gathers itself, then swells as it lights up
  const moon = await K.asset('moon', { bubble: false }), size = f => 1.06 + 0.30 * ease((f - 964) / 10) - 0.06 * ease((f - 974) / 9);
  K.key(moon.root, 'location', F.map(f => [f, rise(f).p])); K.key(moon.root, 'rotation_euler', F.map(f => [f, rise(f).r])); K.key(moon.root, 'scale', F.map(f => [f, [size(f), size(f), size(f)]]));
  if (moon.squash) for (const [f, z] of [[A, 0.98], [963, 0.93], [970, 1.07], [977, 0.98], [986, 1.02], [998, 1], [1014, 1.02], [B, 1]]) moon.squash(f, z);
  if (moon.face) for (const [f, o] of [[A, { lidL: 0.05, lidR: 0.05, mouth: 0.2, smile: 0.8, puff: 0.3, brow: 0.6, blush: 0.8, lookX: 0, lookY: 0.4 }], [963, { lidL: 0.9, lidR: 0.9, mouth: 0, smile: 0.6, puff: 0.8, brow: -0.2 }], [971, { lidL: 0, lidR: 0, mouth: 0.6, smile: 1, puff: 0, brow: 1, lookY: 0 }], [996, { lidL: 0, lidR: 0, mouth: 0.35, smile: 1, puff: 0.1, brow: 0.6, lookY: -0.5 }], [1010, { lidL: 0, lidR: 0, mouth: 0.3, smile: 1, brow: 0.5, lookX: -0.4, lookY: -0.5 }], [B, { lidL: 0.1, lidR: 0.1, mouth: 0.3, smile: 1, puff: 0.1, brow: 0.5, blush: 1, lookX: 0.3, lookY: -0.5 }]]) moon.face(f, o);
  // the rope still hangs from it, down behind the railing: nobody asks what is on the other end yet
  const rp = []; for (let i = 0; i <= 30; i++) { const u = i / 30; rp.push([0.5 * u + 0.12 * Math.sin(u * 9), 0, -16 * u]); }
  const rope = K.tube('s14_rope', rp, 0.05, K.toon('rope', { name: 's14_ropem', nightTint: 0.2, at: 0.15 }), fx); K.key(rope, 'location', F.map(f => { const q = rise(f).p; return [f, [q[0] + 0.5, q[1] + 0.3, q[2] - 2.75 * size(f)]]; })); K.key(rope, 'rotation_euler', F.map(f => [f, [0, 0.05 * Math.sin(f * 0.12), 0]]));
  // its face warms to full moonlight as it switches on (and matches s15)
  const fill = K.lamp('s14_fill', [0, 0, 0], { energy: 100, color: '#FFDDA6', size: 2 }, fx); fill.data.use_shadow = false; K.key(fill, 'location', F.map(f => { const q = rise(f).p; return [f, [q[0] - 1.5, q[1] - 7.5, q[2] + 1.5]]; })); K.key(fill.data, 'energy', [[A, 420], [964, 420], [973, 1700], [982, 1350], [B, 1500]]);
  // girl, back to us; a hop on tiptoe when the light hits her, then she follows the wave with her head
  const gx = LX - 0.35, gy = 2.0, gz = hill.ground ? hill.ground(gx, gy) : 0, girl = await K.asset('girl', { wind: 0.8 }, { rotation: [0, 0, Math.PI / 2] });
  K.key(girl.root, 'location', [[A, [gx, gy, gz]], [972, [gx, gy, gz]], [976, [gx, gy - 0.12, gz + 0.17]], [980, [gx, gy - 0.22, gz]], [B, [gx, gy - 0.22, gz]]]); K.key(girl.root, 'scale', [[A, [1, 1, 1]], [970, [1.03, 1.03, 0.95]], [975, [0.97, 0.97, 1.07]], [980, [1.05, 1.05, 0.92]], [985, [1, 1, 1]], [B, [1, 1, 1]]]);
  if (girl.pose) { girl.pose(A, 'stand', 1); girl.pose(B, 'stand', 1); for (const [f, y, p] of [[A, 0, 0.15], [972, 0, 0.3], [990, 0.05, 0.45], [1002, 0.5, -0.05], [1016, -0.5, -0.05], [1028, 0, 0.45], [B, 0, 0.5]]) girl.look(f, y, p); }
  // camera: at her shoulder with the moon right in front of her, then a crane up that opens the whole valley under it
  const cam = f => { const u = ease((f - 963) / 40), pre = f < 963 ? (f - 963) * 0.02 : 0, d = (f - 1003) * 0.012 * ease((f - 985) / 18), l = [LX + lerp(0.5, 0.15, u), lerp(-4.7 + pre, -9.6, u) - d, lerp(1.15, 5.5, u) + d], p = lerp(8, -4, ease((f - 963) / 38)) * DEG; return [f, l, [l[0] + lerp(-0.6, 0, u), l[1] + 30, l[2] + 30 * Math.tan(p)], LENS]; };
  K.cameraMove(range(A, B, 3).map(cam), 'LINEAR');
  nightGlass(K, LENS, { at: [0, 0.16], r: [0.30, 0.74], inner: '#FFFFFF', tint: '#7080E2' });
  pulse(K, moon.root, 30, 969, 990, fx);
  // one wavefront: glints from nightfx, field colour from hill_set, on the same clock
  const REACH = 312; await K.asset('nightfx', { fx: ['silver'], center: [LX, 8, -25], reach: REACH }); const [t0, t1] = K.story.CUES.silver_wave.map(K.story.fr);
  if (hill.silver) K.key(s, '["hs_r"]', [[t0 - 1, 0.02], ...range(t0, t1 + 10, 3).map(f => [f, 0.02 + REACH * ((f - t0) / (t1 - t0)) ** (1 / 0.7)])], 'LINEAR');
  sweep(K, fx);
}
// A pane lying over the valley: holds the fields in violet dusk until the wavefront has passed, and carries the bright crest itself.
function sweep(K, parent) { const m = K.D.materials.new('s14_sweep'); m.use_nodes = true; m.surface_render_method = 'BLENDED'; const nt = m.node_tree; nt.nodes.clear(); const g = nt.nodes.new('ShaderNodeTexCoord'), sp = nt.nodes.new('ShaderNodeSeparateXYZ'); nt.links.new(g.outputs.get('Object'), sp.inputs[0]); const x = sp.outputs.get('X'), y = sp.outputs.get('Y');
  const r = math(nt, 'SQRT', math(nt, 'ADD', math(nt, 'MULTIPLY', x, x), math(nt, 'MULTIPLY', y, y))), wob = math(nt, 'MULTIPLY', math(nt, 'SINE', math(nt, 'MULTIPLY', x, 0.09)), 2.5), d = math(nt, 'SUBTRACT', K.globalNode(nt, 'hs_r'), math(nt, 'ADD', r, wob)); // metres behind the front
  const w = math(nt, 'MULTIPLY', r, 0.10), dn = math(nt, 'DIVIDE', d, w), past = smooth(nt, dn, -0.3, 1.2), crest = math(nt, 'MULTIPLY', smooth(nt, dn, -0.35, 0.05), math(nt, 'SUBTRACT', 1, smooth(nt, dn, 0.15, 2.6))), rim = math(nt, 'MULTIPLY', smooth(nt, r, 46, 70), math(nt, 'SUBTRACT', 1, smooth(nt, r, 270, 300)));
  const t = nt.nodes.new('ShaderNodeBsdfTransparent'), e = nt.nodes.new('ShaderNodeEmission'), a = nt.nodes.new('ShaderNodeAddShader'), o = nt.nodes.new('ShaderNodeOutputMaterial'); nt.links.new(K.mixRGB(nt, 'MIX', math(nt, 'MULTIPLY', rim, math(nt, 'SUBTRACT', 1, past)), K.hex('#FFFFFF'), K.hex('#8A7FD6')), t.inputs.get('Color'));
  e.inputs.get('Color').default_value = K.hex('#DCEBFF'); nt.links.new(math(nt, 'MULTIPLY', math(nt, 'MULTIPLY', crest, rim), 0.62), e.inputs.get('Strength')); nt.links.new(t.outputs.get('BSDF'), a.inputs[0]); nt.links.new(e.outputs.get('Emission'), a.inputs[1]); nt.links.new(a.outputs.get('Shader'), o.inputs.get('Surface'));
  const v = [], f = [], N = 96; for (let j = 0; j < N; j++) { const q = 2 * Math.PI * j / N; for (const R of [45, 302]) v.push([R * Math.cos(q), R * Math.sin(q), 0]); const k = (j + 1) % N; f.push([2 * j, 2 * j + 1, 2 * k + 1, 2 * k]); } const ob = noShadow(K.mesh('s14_sweep', v, f, m, parent, false)); ob.location = [0, 8, -18]; return ob; }
