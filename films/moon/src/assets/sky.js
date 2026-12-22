// Sky dome and the ONE light rig, everything driven by the scene's "dusk" (0 sunset, ~0.55 afterglow, 1 bright moonlit night).
// opts: set (accepted; every set shares this one sky), yaw (radians, turns sunset and lights away from +Y), key (front key gain), back (back light gain),
//       drift (cloud speed gain), dome:false (lights only). Returns {root, back, front, dome}.
// Cel maths: K.toon turns lit at diffuse 0.32. Ambient is about 0.10, the back light alone or the key on a camera-facing surface goes over it,
// ground in shadow stays under it. Extra lamps are fine, extra suns are not.
const KEYS = [0, 0.55, 1];
const lerp3 = v => { const [a, b, c] = v.map(x => +x.toFixed(5)), f = x => `(${x.toFixed(5)})`;
  return `${f(a)}+${f(b - a)}*min(d/${KEYS[1]},1)+${f(c - b)}*max((d-${KEYS[1]})/${(1 - KEYS[1]).toFixed(2)},0)`; };

export function build(K, opts = {}) {
  const { D, hex } = K, scene = K.scene(), root = K.empty('sky'); root.rotation_euler = [0, 0, 0];
  // A set and its shot may both ask for the sky: the first one wins, so the light never doubles.
  const had = D.objects.get('sky_back'); if (had) return { root, back: had, front: D.objects.get('sky_front'), dome: D.objects.get('sky_dome') };
  const drive = (owner, path, index, vals) => { const fc = index < 0 ? owner.driver_add(path) : owner.driver_add(path, index); const dr = fc.driver; dr.type = 'SCRIPTED';
    const v = dr.variables.new(); v.name = 'd'; v.type = 'SINGLE_PROP'; const t = v.targets[0]; t.id_type = 'SCENE'; t.id = scene; t.data_path = '["dusk"]'; dr.expression = lerp3(vals); };
  const light = (name, o) => { const l = D.lights.new(name, 'SUN'); l.angle = o.angle; l.use_shadow = o.shadow; const ob = K.link(D.objects.new(name, l), root);
    // aim: elevation of the source above the horizon and azimuth of the source from +Y (positive towards +X), degrees
    const r = Math.PI / 180; ob.rotation_euler = [0, 0, 0];
    drive(ob, 'rotation_euler', 0, o.elev.map(e => -(90 - e) * r)); drive(ob, 'rotation_euler', 2, o.az.map(a => -a * r));
    drive(l, 'energy', -1, o.energy); for (let c = 0; c < 3; c++) drive(l, 'color', c, o.color.map(h => hex(h)[c])); return ob; };
  const kg = opts.key ?? 1, bg = opts.back ?? 1;
  // Back light: hot sun low behind the scene, turning into high silver moonlight.
  const back = light('sky_back', { shadow: true, angle: 0.012, elev: [22, 30, 48], az: [20, 14, -12], energy: [3.5, 3.2, 3.4].map(e => e * bg), color: ['#FFB067', '#FF9CB4', '#C9DCFF'] });
  // Front key: soft sky light from behind the camera's left shoulder, no shadows, so every face reads.
  const front = light('sky_front', { shadow: false, angle: 0.4, elev: [20, 22, 26], az: [208, 208, 208], energy: [1.55, 1.5, 1.5].map(e => e * kg), color: ['#FFD3C4', '#E3C2FF', '#BBD0FF'] });

  // World: flat coloured fill only (the picture is the dome).
  const w = scene.world; w.use_nodes = true; { const nt = w.node_tree; nt.nodes.clear(); const e = nt.nodes.new('ShaderNodeBackground'), out = nt.nodes.new('ShaderNodeOutputWorld');
    const dusk = K.globalNode(nt, 'dusk'); nt.links.new(K.mixRGB(nt, 'MIX', dusk, hex('#7A5C9C'), hex('#4F66B8')), e.inputs.get('Color')); e.inputs.get('Strength').default_value = 0.8; nt.links.new(e.outputs.get('Background'), out.inputs.get('Surface')); }

  let dome = null;
  if (opts.dome !== false) {
    dome = K.sphere('sky_dome', 2800, skyMat(K, root, opts), root, 96, 48); dome.visible_shadow = false; dome.visible_volume_scatter = false;
  }
  if (opts.yaw) root.rotation_euler = [0, 0, opts.yaw];
  if (opts.test !== undefined) return preview(K, root, dome, opts);
  return { root, back, front, dome };
}

// tools/bk asset sky --opts '{"test":0.6}' --lens 35 --views front : a ball, a post and ground under the rig, seen from inside the dome.
function preview(K, root, dome, opts) {
  const { D } = K;
  K.setGlobals({ dusk: opts.test, glow: 0.6 }); const r = K.empty('sky_preview'); const st = D.objects.get('sun'); if (st) D.objects.remove(st);
  const b = K.sphere('pv_ball', 3, K.toon('moon'), r); b.location = [0, 9, 3];
  const c = K.box('pv_box', 1, 1, 2.4, K.toon('scooter'), r); c.location = [-4, 4, 1.2]; const h = K.sphere('pv_head', 0.8, K.toon('skin'), r); h.location = [4, 4, 0.8];
  return { root: r, dome };
}

function skyMat(K, root, opts) {
  const { D, hex } = K, m = D.materials.new('sky_dome'); m.use_nodes = true; const nt = m.node_tree; nt.nodes.clear();
  const n = t => nt.nodes.new(t), L = (a, b) => nt.links.new(a, b);
  const put = (s, v) => { if (v && v.node) L(v, s); else s.default_value = v; };
  const math = (op, a, b, clamp) => { const x = n('ShaderNodeMath'); x.operation = op; put(x.inputs[0], a); if (b !== undefined) put(x.inputs[1], b); x.use_clamp = !!clamp; return x.outputs.get('Value'); };
  const dusk = K.globalNode(nt, 'dusk');
  const k1 = math('DIVIDE', dusk, KEYS[1], true), k2 = math('DIVIDE', math('SUBTRACT', dusk, KEYS[1]), 1 - KEYS[1], true);
  const by = (a, b, c) => K.mixRGB(nt, 'MIX', k2, K.mixRGB(nt, 'MIX', k1, a, b), c);
  const tc = n('ShaderNodeTexCoord'); tc.object = root; const nv = n('ShaderNodeVectorMath'); nv.operation = 'NORMALIZE'; L(tc.outputs.get('Object'), nv.inputs[0]);
  const sp = n('ShaderNodeSeparateXYZ'); L(nv.outputs.get('Vector'), sp.inputs[0]); const [x, y, z] = ['X', 'Y', 'Z'].map(k => sp.outputs.get(k));
  // Cloud layers drift on their own: the scene's frame number is read in the shader, nothing is keyed.
  const SUN = 10, el90 = math('DIVIDE', math('ARCSINE', z), Math.PI / 2), elc = math('MAXIMUM', el90, 0), elD = math('MULTIPLY', elc, 90);
  const azT = math('DIVIDE', math('ARCTAN2', x, y), 2 * Math.PI); // turns, -0.5..0.5 from +Y towards +X
  const away = math('ABSOLUTE', math('SUBTRACT', math('FRACT', math('ADD', azT, 0.5 - SUN / 360)), 0.5)); // 0 at the sunset, 0.5 opposite
  const prox = math('POWER', math('SUBTRACT', 1, math('MULTIPLY', away, 2)), 2.2);
  const load = (file, space) => { const im = D.images.get(file) || D.images.load(`data/${file}`); im.colorspace_settings.name = space; im.alpha_mode = 'CHANNEL_PACKED'; return im; };
  let lut, far, near; try { lut = load('sky_lut.png', 'sRGB'); far = load('sky_far.png', 'Non-Color'); near = load('sky_near.png', 'Non-Color'); } catch (e) { K.problems.push('sky plates: ' + String(e.message || e).slice(0, 200)); lut = null; }
  const uv = (u, v) => { const c = n('ShaderNodeCombineXYZ'); put(c.inputs[0], u); put(c.inputs[1], v); return c.outputs.get('Vector'); };
  const tex = (im, u, v, ext) => { const t = n('ShaderNodeTexImage'); t.image = im; t.extension = ext; t.interpolation = 'Linear'; L(uv(u, v), t.inputs.get('Vector')); return t; };
  let grad;
  if (!lut) {
    const ramp = stops => { const r = n('ShaderNodeValToRGB'); const e = r.color_ramp.elements; stops.forEach(([p, c], i) => { const q = i < 2 ? e[i] : e.new(p); q.position = p; q.color = hex(c); }); L(elc, r.inputs.get('Fac')); return r.outputs.get('Color'); };
    grad = by(ramp([[0, '#FFD27A'], [1, '#2C50B8'], [0.07, '#FFB06B'], [0.17, '#FF8E86'], [0.32, '#E07CC0'], [0.52, '#7E70DC']]),
      ramp([[0, '#FF9E7A'], [1, '#22348F'], [0.06, '#FF7F92'], [0.16, '#D46CC0'], [0.32, '#7F5FCF'], [0.55, '#3E4DB8']]),
      ramp([[0, '#A9D3FF'], [1, '#16277A'], [0.08, '#7FB2F7'], [0.22, '#5486E6'], [0.45, '#3158C4'], [0.7, '#203C9C']]));
  } else {
    // table row (from the top): group 0 sky / 1 cloud, three 32-row bands each
    const look = (group, t, p) => { const u = math('ADD', math('MULTIPLY', t, 255 / 256), 0.5 / 256);
      return by(...[0, 1, 2].map(b => tex(lut, u, math('SUBTRACT', 1 - ((group * 3 + b) * 32 + 0.5) / 192, math('MULTIPLY', p, 31 / 192)), 'EXTEND').outputs.get('Color'))); };
    const exp = v => math('EXPONENT', v);
    grad = look(0, math('SQRT', elc), prox);
    const ha = math('MULTIPLY', away, 360 * 0.6), glow = math('MULTIPLY', exp(math('DIVIDE', math('SQRT', math('ADD', math('MULTIPLY', ha, ha), math('MULTIPLY', elD, elD))), -9)), 0.5);
    grad = K.mixRGB(nt, 'MIX', glow, grad, look(1, 1, 1));
    const haze = math('MULTIPLY', exp(math('DIVIDE', elD, -3.2)), 0.8);
    const low = n('ShaderNodeMapRange'); low.interpolation_type = 'SMOOTHSTEP'; L(elD, low.inputs.get('Value')); low.inputs.get('From Min').default_value = 1.2; low.inputs.get('From Max').default_value = 5;
    const inside = math('LESS_THAN', elD, 59.9), window_ = math('MULTIPLY', low.outputs.get('Result'), inside);
    const frame = K.globalNode(nt, 'frame_current'), drift = opts.drift ?? 1;
    for (const [im, degPerFrame] of [[far, 0.006], [near, 0.022]]) {
      const u = math('ADD', math('ADD', azT, 0.5), math('MULTIPLY', frame, degPerFrame * drift / 360));
      const t = tex(im, u, math('SUBTRACT', 1, math('DIVIDE', math('SUBTRACT', 60, elD), 60)), 'REPEAT');
      const ch = n('ShaderNodeSeparateColor'); L(t.outputs.get('Color'), ch.inputs[0]); const [tone, rim, tint] = ['Red', 'Green', 'Blue'].map(k => ch.outputs.get(k));
      const p = math('ADD', prox, math('MULTIPLY', math('SUBTRACT', tint, 0.5), 0.3), true);
      let c = K.mixRGB(nt, 'MIX', rim, look(1, math('MULTIPLY', tone, 0.92), p), look(1, 1, p));
      c = K.mixRGB(nt, 'MIX', haze, c, grad);
      grad = K.mixRGB(nt, 'MIX', math('MULTIPLY', t.outputs.get('Alpha'), window_), grad, c);
    }
  }
  const e = n('ShaderNodeEmission'); L(grad, e.inputs.get('Color')); const out = n('ShaderNodeOutputMaterial'); L(e.outputs.get('Emission'), out.inputs.get('Surface'));
  return m;
}
