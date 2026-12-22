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
  const r = math(nt, 'SQRT', math(nt, 'ADD', math(nt, 'MULTIPLY', math(nt, 'MULTIPLY', x, x), 0.45), math(nt, 'MULTIPLY', y, y))), t = nt.nodes.new('ShaderNodeBsdfTransparent'), out = nt.nodes.new('ShaderNodeOutputMaterial'); const k = smooth(nt, r, r0, r1); nt.links.new(K.mixRGB(nt, 'MIX', o.prop ? math(nt, 'MULTIPLY', k, K.globalNode(nt, o.prop)) : k, K.hex(o.inner || '#FFFFFF'), K.hex(o.tint || '#7C8CE6')), t.inputs.get('Color')); nt.links.new(t.outputs.get('BSDF'), out.inputs.get('Surface'));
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
    const band = math(nt, 'MULTIPLY', smooth(nt, d, -0.035, 0.0), math(nt, 'SUBTRACT', 1, smooth(nt, d, 0.0, 0.20))); const on = math(nt, 'MULTIPLY', smooth(nt, u, 0.02, 0.2), math(nt, 'SUBTRACT', 1, u)); return [K.hex('#DCE8FF'), math(nt, 'MULTIPLY', math(nt, 'MULTIPLY', band, on), 0.3)]; }, { add: true });
  const o = noShadow(K.mesh('s14_pulse', v, f, m, parent)); o.scale = [R, R, 1]; const a = o.constraints.new('COPY_LOCATION'); a.target = target; const c = o.constraints.new('DAMPED_TRACK'); c.target = K.D.objects.get('CAM'); c.track_axis = 'TRACK_Z'; return o; }

// The cut from s13 is a match: same camera, moon, girl, rope, dusk and glow at 960/961. From there one move: the moon gathers itself, lights
// up, and as its silver runs out over the fields the camera cranes back and up and evening turns into the blue night that s15 opens on.
export async function build(K) {
  const A = 955, B = 1038, DEG = Math.PI / 180, raw = risePath(K), F = range(A, B, 2), s = K.scene();
  const rise = f => { const q = raw(f), k = ease((f - 966) / 60); return { ...q, p: [q.p[0] + 0.75 * k, q.p[1], q.p[2] + 1.0] }; };
  K.setGlobals({ dusk: 0.8, glow: 0.66 }); K.key(s, '["dusk"]', [[A, 0.8], [965, 0.8], [1000, 1], [B, 1]]); K.key(s, '["glow"]', [[A, 0.62], [961, 0.67], [966, 0.64], [975, 0.84], [988, 0.88], [B, 1]]);
  prop(K, 's14_night', [[A, 0], [965, 0], [1000, 1], [B, 1]], 'BEZIER');
  const hill = await K.asset('hill_set', { skyOpts: { key: 0.8 } }), sky = hill.standin || !hill.sky ? await K.asset('sky', { set: 'hill', key: 0.8 }) : hill.sky, fx = K.empty('s14_fx'); if (sky.standin) nightSky(K, fx);
  for (const n of ['hill_lamp', 'hill_bulb']) { const o = K.D.objects.get(n); if (o) o.hide_render = true; } // only a sliver of it would show at the left edge
  if (hill.moonAt) for (const f of range(A, B, 6)) hill.moonAt(f, rise(f).p);
  // moon: gathers itself, then swells as it lights up
  const moon = await K.asset('moon', { bubble: false }), size = f => 1 + 0.32 * ease((f - 966) / 9) - 0.06 * ease((f - 975) / 9), home = f => 1 - ease((f - 963) / 22);
  K.key(moon.root, 'location', F.map(f => [f, rise(f).p])); K.key(moon.root, 'rotation_euler', F.map(f => { const q = rise(f).r, k = home(f), e = [-7 * DEG, -1.8 * DEG, -3 * DEG]; return [f, q.map((v, i) => lerp(v, e[i], k))]; })); K.key(moon.root, 'scale', F.map(f => [f, [size(f), size(f), size(f)]]));
  if (moon.squash) for (const [f, z] of [[A, 1], [961, 1], [966, 0.92], [973, 1.08], [979, 0.98], [988, 1.02], [1000, 1], [1014, 1.02], [B, 1]]) moon.squash(f, z);
  if (moon.face) for (const [f, o] of [[A, { lidL: 0, lidR: 0, mouth: 0.33, smile: 1, puff: 0.5, brow: 0.85, blush: 1, lookX: 0.17, lookY: 0.63 }], [961, { lidL: 0, lidR: 0, mouth: 0.33, smile: 1, puff: 0.5, brow: 0.85, blush: 1, lookX: 0.17, lookY: 0.63 }], [965, { lidL: 0.9, lidR: 0.9, mouth: 0, smile: 0.7, puff: 0.9, brow: -0.2 }], [968, { lidL: 0.95, lidR: 0.95, mouth: 0, smile: 0.7, puff: 1, brow: -0.3 }], [973, { lidL: 0, lidR: 0, mouth: 0.6, smile: 1, puff: 0, brow: 1, lookX: 0, lookY: 0 }], [996, { lidL: 0, lidR: 0, mouth: 0.35, smile: 1, puff: 0.1, brow: 0.6, lookY: -0.5 }], [1010, { lidL: 0, lidR: 0, mouth: 0.3, smile: 1, brow: 0.5, lookX: -0.4, lookY: -0.5 }], [B, { lidL: 0.1, lidR: 0.1, mouth: 0.25, smile: 0.9, puff: 0.2, brow: 0.4, blush: 1, lookX: 0.1, lookY: -0.5 }]]) moon.face(f, o);
  // its face warms to the full cream of s15 as it switches on
  const fill = K.lamp('s14_fill', [0, 0, 0], { energy: 1, color: '#FFDDA6', size: 2 }, fx); fill.data.use_shadow = false; K.key(fill, 'location', F.map(f => { const q = rise(f).p; return [f, [q[0] - 1.5, q[1] - 7.5, q[2] + 1.5]]; })); K.key(fill.data, 'energy', [[A, 1], [965, 1], [974, 1600], [984, 1300], [B, 1500]]);
  // the rope: from its bow down to the right and out of frame, where the scooter stands; the far end slides away with the edge of the picture
  const far = K.empty('s14_far', fx); K.key(far, 'location', F.map(f => { const k = ease((f - 961) / 34); return [f, [lerp(2.18, 6.0, k), lerp(1.7, 2.6, k), 0.33 + 0.9 * ease((f - 1000) / 38)]]; }));
  await K.asset('rope', { data: 'rope_rise', from: far, to: moon.sockets?.tie, moon: moon.root, hitch: false });
  // girl, back to us; a hop on tiptoe when the light hits her, then she follows the wave with her head
  const G = [-0.9, 1.9, 0], girl = await K.asset('girl', {}, { rotation: [0, 0, Math.PI / 2] });
  K.key(girl.root, 'location', [[A, G], [973, G], [977, [G[0], G[1] - 0.12, 0.17]], [981, [G[0], G[1] - 0.22, 0]], [B, [G[0], G[1] - 0.22, 0]]]); K.key(girl.root, 'scale', [[A, [1, 1, 1]], [967, [1, 1, 1]], [972, [1.03, 1.03, 0.95]], [976, [0.97, 0.97, 1.07]], [981, [1.05, 1.05, 0.92]], [986, [1, 1, 1]], [B, [1, 1, 1]]]);
  if (girl.pose) { girl.pose(A, 'stand', 1); girl.pose(B, 'stand', 1); for (const [f, y, p] of [[A, 0, 0.6], [961, 0, 0.6], [974, 0, 0.4], [990, 0.05, 0.45], [1002, 0.5, -0.05], [1016, -0.5, -0.05], [1028, 0, 0.45], [B, 0, 0.5]]) girl.look(f, y, p); }
  // the cat sits beside her (offset from notes/cat_hill.md), back to us, and tips its head back as the moon goes up; slow tail
  const cat = await K.asset('cat', { pose: 'look_up' }, { location: [G[0] + 0.85, G[1] + 0.2, 0], rotation: [0, 0, Math.PI / 2] });
  if (cat.pose) { cat.pose(A, 'look_up'); cat.pose(B, 'look_up'); for (const [f, y, p] of [[A, 0, -0.12], [968, 0, -0.12], [982, 0, 0.08], [1010, 0.06, 0.2], [B, 0, 0.32]]) cat.look(f, y, p); for (let f = A, i = 0; f <= B + 16; f += 16, i++) cat.tail(f, i % 2 ? 0.7 : -0.7); }
  // camera: opens on s13's last set-up (35 mm, low behind her), then cranes back and up to open the whole valley under the moon
  const cb = K.blood('climb'), at = cb ? (949 - cb.first) * cb.stride + 4 : 0, c = cb ? [cb.f32[at], cb.f32[at + 1], cb.f32[at + 2]] : [0, 7.2, 3.7];
  const l0 = [c[0] - 0.4, c[1] - 12.07, c[2] - 2.24], l1 = [0.6, -9.6, 5.5], p0 = Math.atan2(2.91, 12.07), y0 = Math.atan2(0.4, 12.07);
  const cam = f => { const u = ease((f - 963) / 42), d = (f - 1005) * 0.012 * ease((f - 987) / 18), l = l0.map((v, i) => lerp(v, l1[i], u)), p = lerp(p0, -4 * DEG, ease((f - 963) / 40)), y = lerp(y0, 0.4 * DEG, u); l[1] -= d; l[2] += d; return [f, l, [l[0] + 30 * Math.tan(y), l[1] + 30, l[2] + 30 * Math.tan(p)], lerp(35, 27, ease((f - 963) / 30))]; };
  K.cameraMove(range(A, B, 3).map(cam), 'LINEAR');
  nightGlass(K, 27, { at: [0, 0.14], r: [0.26, 0.66], tint: '#5A6DDC', prop: 's14_night' });
  pulse(K, moon.root, 30, 971, 992, fx);
  // one wavefront: glints from nightfx, field colour from hill_set, crest and dusk pane from sweep(), all on the same clock
  const REACH = 312; await K.asset('nightfx', { fx: ['silver'], center: [0, 8, -25], reach: REACH }); const [t0, t1] = K.story.CUES.silver_wave.map(K.story.fr);
  if (hill.silver) K.key(s, '["hs_r"]', [[t0 - 1, 0.02], ...range(t0, t1 + 10, 3).map(f => [f, 0.02 + REACH * ((f - t0) / (t1 - t0)) ** (1 / 0.7)])], 'LINEAR');
  prop(K, 's14_pane', [[A, 0], [963, 0], [982, 1], [B, 1]]); sweep(K, fx);
}
// A pane lying over the valley: holds the fields in violet dusk until the wavefront has passed, and carries the bright crest itself.
function sweep(K, parent) { const m = K.D.materials.new('s14_sweep'); m.use_nodes = true; m.surface_render_method = 'BLENDED'; const nt = m.node_tree; nt.nodes.clear(); const g = nt.nodes.new('ShaderNodeTexCoord'), sp = nt.nodes.new('ShaderNodeSeparateXYZ'); nt.links.new(g.outputs.get('Object'), sp.inputs[0]); const x = sp.outputs.get('X'), y = sp.outputs.get('Y');
  const r = math(nt, 'SQRT', math(nt, 'ADD', math(nt, 'MULTIPLY', x, x), math(nt, 'MULTIPLY', y, y))), wob = math(nt, 'MULTIPLY', math(nt, 'SINE', math(nt, 'MULTIPLY', x, 0.09)), 2.5), d = math(nt, 'SUBTRACT', K.globalNode(nt, 'hs_r'), math(nt, 'ADD', r, wob)); // metres behind the front
  const w = math(nt, 'MULTIPLY', r, 0.10), dn = math(nt, 'DIVIDE', d, w), past = smooth(nt, dn, -0.3, 1.2), crest = math(nt, 'MULTIPLY', smooth(nt, dn, -0.35, 0.05), math(nt, 'SUBTRACT', 1, smooth(nt, dn, 0.15, 2.6))), rim = math(nt, 'MULTIPLY', smooth(nt, r, 46, 70), math(nt, 'SUBTRACT', 1, smooth(nt, r, 270, 300)));
  const t = nt.nodes.new('ShaderNodeBsdfTransparent'), e = nt.nodes.new('ShaderNodeEmission'), a = nt.nodes.new('ShaderNodeAddShader'), o = nt.nodes.new('ShaderNodeOutputMaterial'); nt.links.new(K.mixRGB(nt, 'MIX', math(nt, 'MULTIPLY', math(nt, 'MULTIPLY', rim, K.globalNode(nt, 's14_pane')), math(nt, 'SUBTRACT', 1, past)), K.hex('#FFFFFF'), K.hex('#8A7FD6')), t.inputs.get('Color'));
  e.inputs.get('Color').default_value = K.hex('#DCEBFF'); nt.links.new(math(nt, 'MULTIPLY', math(nt, 'MULTIPLY', crest, rim), 0.62), e.inputs.get('Strength')); nt.links.new(t.outputs.get('BSDF'), a.inputs[0]); nt.links.new(e.outputs.get('Emission'), a.inputs[1]); nt.links.new(a.outputs.get('Shader'), o.inputs.get('Surface'));
  const v = [], f = [], N = 96; for (let j = 0; j < N; j++) { const q = 2 * Math.PI * j / N; for (const R of [45, 302]) v.push([R * Math.cos(q), R * Math.sin(q), 0]); const k = (j + 1) % N; f.push([2 * j, 2 * j + 1, 2 * k + 1, 2 * k]); } const ob = noShadow(K.mesh('s14_sweep', v, f, m, parent, false)); ob.location = [0, 8, -18]; return ob; }
