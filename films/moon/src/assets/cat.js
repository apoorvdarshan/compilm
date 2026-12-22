// CAT: chubby orange tabby, permanently unimpressed. About 0.56 m tall sitting, origin on the ground under it, FACES +X (like the girl).
//   const cat = await K.asset('cat', {pose: 'sit'}, {location, rotation, scale});
//   cat.pose(frame, 'sit' | 'ride' | 'look_up' | 'leap')   keys that frame (two calls = a move between them)
//   cat.tail(frame, x)           x -1..1 swish            cat.squash(frame, z)       1 = rest, 0.6 = pancake landing, 1.2 = stretch
//   cat.look(frame, yaw, pitch)  radians, pitch + = up     cat.blink(frame, slow)     cat.meow(frame, 0..1)
// It breathes, blinks and flicks its ears by itself; opts.idle = false turns that off. opts.sheet lines up all poses for a preview.
// blink closes and reopens by itself; meow, tail, look and squash hold until you key them back.
const R = Math.PI / 180, hyp = Math.hypot, clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const POSES = {
  //       body: loc, pitch, scale        head: loc, pitch (+ = nose down)  front legs: shoulder, swing, splay     thighs: loc, pitch
  sit: { body: [[-0.055, 0, 0.13], 0, [1, 1, 1]], head: [[0.045, 0, 0.36], 2], leg: [[0.082, 0.06, 0.176], -17, 0], hip: [[-0.022, 0.13, 0.083], 0], ear: [0, 0], eyes: 1, tail: 0 },
  look_up: { body: [[-0.05, 0, 0.133], -7, [1, 1, 1.03]], head: [[0.005, 0, 0.372], -32], leg: [[0.078, 0.06, 0.178], -18, 0], hip: [[-0.022, 0.13, 0.083], 0], ear: [-20, 14], eyes: 1.45, tail: 0 },
  ride: { body: [[-0.08, 0, 0.192], 64, [0.94, 1.04, 1.08]], head: [[0.142, 0, 0.3], 3], leg: [[0.085, 0.09, 0.118], -58, 10], hip: [[-0.13, 0.135, 0.09], 4], ear: [34, 26], eyes: 0.8, tail: 1 },
  leap: { body: [[-0.06, 0, 0.2], 82, [0.9, 0.92, 1.2]], head: [[0.18, 0, 0.27], -8], leg: [[0.1, 0.075, 0.17], -92, 16], hip: [[-0.2, 0.1, 0.17], 55], ear: [18, 10], eyes: 1.7, tail: 1 },
};
// Catmull-Rom through rows of numbers
const spline = (P, t) => { const n = P.length - 1, x = clamp(t) * n, i = Math.min(n - 1, Math.floor(x)), f = x - i, g = k => P[clamp(k, 0, n)], a = g(i - 1), b = g(i), c = g(i + 1), d = g(i + 2);
  return b.map((_, k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * f + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * f * f + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * f * f * f)); };
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
// how far inside a tapering brush stroke (points [x,y,z,width]) p lies; > 0 = painted
const stroke = (p, S) => { let best = -1; for (let i = 0; i + 1 < S.length; i++) { const a = S[i], b = S[i + 1], ab = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], ap = [p[0] - a[0], p[1] - a[1], p[2] - a[2]];
  const t = clamp((ab[0] * ap[0] + ab[1] * ap[1] + ab[2] * ap[2]) / (ab[0] ** 2 + ab[1] ** 2 + ab[2] ** 2 + 1e-9)); best = Math.max(best, a[3] + (b[3] - a[3]) * t - hyp(ap[0] - ab[0] * t, ap[1] - ab[1] * t, ap[2] - ab[2] * t)); } return best; };
const dir = (yaw, pitch) => [Math.cos(pitch) * Math.cos(yaw), Math.cos(pitch) * Math.sin(yaw), Math.sin(pitch)];

// skull with fat cheeks, a two-lobed muzzle and cheek tufts. Every drawn feature sits on this function.
function skull(yaw, pitch) {
  const d = dir(yaw, pitch), y = Math.abs(wrap(yaw));
  const p = [0.122 * d[0], 0.158 * (1 + 0.13 * Math.exp(-(((pitch + 0.4) / 0.5) ** 2))) * d[1], (d[2] < 0 ? 0.108 : 0.122) * d[2]];
  p[0] += 0.02 * Math.exp(-(((y - 0.17) / 0.24) ** 2) - ((pitch + 0.34) / 0.22) ** 2);
  for (const [ty, tp, a] of [[1.42, -0.18, 0.03], [1.38, -0.58, 0.034]]) { const g = a * Math.exp(-((hyp((y - ty) * Math.cos(tp), pitch - tp) / 0.15) ** 2)); p[1] += Math.sign(d[1]) * g; p[2] -= g * 0.55; p[0] -= g * 0.2; }
  return p;
}
const skullN = (y, p) => { const e = 0.01, a = skull(y - e, p), b = skull(y + e, p), c = skull(y, p - e), d = skull(y, p + e), u = b.map((v, i) => v - a[i]), w = d.map((v, i) => v - c[i]);
  const n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], l = hyp(...n) || 1; return n.map(v => v / l); };
const onSkull = (y, p, off) => { const n = skullN(y, p); return skull(y, p).map((v, i) => v + n[i] * off); };

async function one(K, opts) {
  const pre = opts.name || 'cat', root = K.empty(pre), sq = K.empty(pre + '_squash', root), all = K.empty(pre + '_breath', sq);
  // ---- fur: one material, colours picked by painted fields so the edges stay crisp at any size
  const fur = K.toon('cat', { name: 'cat_fur', rim: 0.22, soft: 0.05, color: nt => {
    const mask = name => { const a = nt.nodes.new('ShaderNodeAttribute'); a.attribute_type = 'GEOMETRY'; a.attribute_name = name; const r = nt.nodes.new('ShaderNodeMapRange'); r.interpolation_type = 'SMOOTHSTEP';
      nt.links.new(a.outputs.get('Fac'), r.inputs.get('Value')); r.inputs.get('From Min').default_value = -0.0012; r.inputs.get('From Max').default_value = 0.0012; return r.outputs.get('Result'); };
    const s = mask('stripe'), c = mask('cream'), pick = (a, b, d) => K.mixRGB(nt, 'MIX', c, K.mixRGB(nt, 'MIX', s, K.hex(a), K.hex(b)), K.hex(d));
    return [pick('#FFA04C', '#E9632C', '#FFF3DC'), pick('#D2604F', '#A23C50', '#E3AEB4')]; } });
  const flat = (name, a, b) => K.toon([a, b || a], { name: 'cat_' + name, rim: 0 });
  const INK = flat('ink', '#3A2450'), PINK = flat('pink', '#FF9C97', '#D9688A'), EYE = flat('eye', '#F6F49A', '#D9D68E'), MOUTH = flat('mouth', '#8A2C4E');
  // closed surface: v 0 (top pole) .. 1 (bottom pole), u anticlockwise seen from the top. paint(p, u, v) -> [stripe, cream]
  const surf = (name, nu, nv, fn, paint, mat, parent, ink) => { const V = [], UV = [], F = []; const put = (u, v) => { V.push(fn(u, v)); UV.push([u, v]); };
    put(0, 0); for (let i = 1; i < nv; i++) for (let j = 0; j < nu; j++) put(j / nu, i / nv); put(0, 1);
    const id = (i, j) => 1 + (i - 1) * nu + j % nu, z = V.length - 1;
    for (let j = 0; j < nu; j++) { F.push([0, id(1, j), id(1, j + 1)]); F.push([z, id(nv - 1, j + 1), id(nv - 1, j)]); }
    for (let i = 1; i < nv - 1; i++) for (let j = 0; j < nu; j++) F.push([id(i, j), id(i + 1, j), id(i + 1, j + 1), id(i, j + 1)]);
    const ob = K.mesh(`${pre}_${name}`, V, F, mat, parent);
    if (mat === fur) { const m = V.map((p, i) => paint ? paint(p, ...UV[i]) : [-1, -1]); ['stripe', 'cream'].forEach((n, k) => ob.data.attributes.new({ name: n, type: 'FLOAT', domain: 'POINT' }).data.foreach_set('value', new Float32Array(m.map(x => x[k])))); }
    if (ink) K.ink(ob, ink); return ob; };
  // lathe from rows [z, radius, x offset]
  const lathe = (name, prof, sx, sy, paint, mat, parent, ink, nu = 40, nv = 40) => surf(name, nu, nv, (u, v) => { const [z, r, x] = spline(prof, v), a = 2 * Math.PI * u, q = Math.max(0, r); return [x + q * sx * Math.cos(a), q * sy * Math.sin(a), z]; }, paint, mat, parent, ink);
  const W = 0.0065;

  // ---- body: a pear with fishbone stripes down the back and a cream bib
  const bodyPaint = p => { const yaw = Math.atan2(p[1], p[0]), a = Math.PI - Math.abs(yaw), z = p[2]; let s = 0.011 * clamp((0.17 - z) / 0.1) - a * 0.13;
    for (const [z0, w, a0] of [[0.1, 0.0125, 1.5], [0.048, 0.0155, 1.6], [-0.01, 0.018, 1.45], [-0.068, 0.017, 1.3]]) s = Math.max(s, w * (1 - (a / a0) ** 2) - Math.abs(z - z0 + 0.022 * a * a * 0.6));
    return [s, 0.1 * (1 - hyp(yaw / 0.72, (z - 0.03) / 0.17))]; };
  const body = lathe('body', [[0.18, 0, 0], [0.172, 0.05, 0], [0.145, 0.088, 0], [0.1, 0.116, 0], [0.04, 0.153, 0.004], [-0.03, 0.183, 0.012], [-0.085, 0.183, 0.012], [-0.12, 0.145, 0.004], [-0.13, 0.075, 0], [-0.13, 0, 0]], 0.94, 1, bodyPaint, fur, all, W, 72, 56);
  // collar and bell: a cool accent between two orange shapes
  const ring = Array.from({ length: 40 }, (_, i) => { const a = i / 40 * 2 * Math.PI; return [0.1 * Math.cos(a), 0.106 * Math.sin(a), 0.122 - 0.01 * Math.cos(a)]; });
  K.tube(pre + '_collar', ring, 0.0125, K.toon('scooter', { name: 'cat_collar', rim: 0.2 }), body, true);
  const bell = K.sphere(pre + '_bell', 0.022, K.toon(['#FFE066', '#E8963C'], { name: 'cat_bell', rim: 0.3 }), body, 20, 12); bell.location = [0.118, 0, 0.096]; K.ink(bell, 0.004);

  // ---- head
  const headAt = K.empty(pre + '_head_pose', all), headLook = K.empty(pre + '_head_look', headAt);
  const marks = []; const mark = (pts, both = true) => { const S = g => pts.map(([y, p, w]) => [...dir(g * y * R, p * R), w]); marks.push(S(1)); if (both) marks.push(S(-1)); };
  mark([[0, 27, 0.0], [0, 40, 0.05], [0, 62, 0.062], [0, 88, 0.06], [180, 62, 0.05], [180, 42, 0]], false);
  mark([[17, 32, 0], [23, 46, 0.048], [34, 62, 0.05], [62, 76, 0]]);
  mark([[56, 3, 0], [78, 7, 0.045], [104, 12, 0.05], [138, 18, 0]]);
  mark([[66, -20, 0], [88, -16, 0.045], [112, -11, 0.045], [140, -7, 0]]);
  mark([[128, 44, 0], [152, 36, 0.045], [180, 27, 0.06]]); mark([[140, 10, 0], [160, 3, 0.045], [180, -3, 0.055]]);
  surf('head', 120, 72, (u, v) => skull(2 * Math.PI * u, Math.PI / 2 - Math.PI * v), (p, u, v) => { const y = wrap(2 * Math.PI * u), f = Math.PI / 2 - Math.PI * v, d = dir(y, f);
    return [0.13 * Math.max(...marks.map(S => stroke(d, S))), 0.05 * Math.max(1 - hyp(y / 0.56, (f + 0.42) / 0.36), 1 - hyp(y / 0.95, (f + 0.95) / 0.42))]; }, fur, headLook, W);
  // a flat shape drawn on the face. shape(a) -> [yaw, pitch] offsets in degrees of the outline round its middle
  const draw = (name, at, base, mid, shape, off, mat, parent) => { const n = 36, rings = 5, o = skull(base[0] * R, base[1] * R), V = [], F = []; const P = (y, p) => onSkull((at[0] + y) * R, (at[1] + p) * R, off).map((v, i) => v - o[i]);
    V.push(P(...mid)); for (let i = 1; i <= rings; i++) for (let j = 0; j < n; j++) { const [y, p] = shape(2 * Math.PI * j / n), k = i / rings; V.push(P(mid[0] + (y - mid[0]) * k, mid[1] + (p - mid[1]) * k)); }
    const id = (i, j) => 1 + (i - 1) * n + j % n; for (let j = 0; j < n; j++) { F.push([0, id(1, j), id(1, j + 1)]); for (let i = 1; i < rings; i++) F.push([id(i, j), id(i + 1, j), id(i + 1, j + 1), id(i, j + 1)]); }
    return K.mesh(`${pre}_${name}`, V, F, mat, parent); };
  const line = (name, pts, r, off, mat, parent, o = [0, 0, 0]) => K.tube(`${pre}_${name}`, Array.from({ length: 13 }, (_, i) => { const [y, p] = spline(pts, i / 12); return onSkull(y * R, p * R, off).map((v, k) => v - o[k]); }), r, mat, parent);
  // eyes: big ovals chopped flat by a heavy lid
  const eyes = [], lids = [], pupils = [], LID = 6, H = 0.038;
  for (const g of [1, -1]) { const at = [g * 28, 2], base = [at[0], at[1] - 11.5]; const e = K.empty(`${pre}_eye${g}`, headLook); e.location = skull(base[0] * R, base[1] * R); eyes.push(e);
    const lidAt = y => LID + g * y * 0.05; // flat as a closing shutter
    const cut = (cy, rx, ry, cp) => a => { const y = cy + rx * Math.cos(a), p = cp + ry * Math.sin(a); return [y, Math.min(p, lidAt(y))]; };
    draw(`eyerim${g}`, at, base, [0, 0], cut(0, 17, 13.8, -0.5), 0.0016, INK, e);
    draw(`eyeball${g}`, at, base, [0, 0], cut(0, 15.2, 11.9, -0.3), 0.0034, EYE, e);
    const pu = K.empty(`${pre}_pupil${g}`, e); pupils.push(pu);
    draw(`pupil${g}`, at, base, [-g * 1.5, -0.5], cut(-g * 1.5, 7, 9.6, 0.4), 0.0052, INK, pu);
    draw(`shine${g}`, at, base, [1, 2], a => [1 + 2.3 * Math.cos(a), 2.2 + 2.3 * Math.sin(a)], 0.0068, flat('white', '#FFFFFF'), pu);
    const l = K.empty(`${pre}_lid${g}`, headLook); l.location = e.location.toArray(); lids.push(l);
    line(`lidline${g}`, [-17, -8.5, 0, 8.5, 17].map(y => [at[0] + y, at[1] + lidAt(y) + 0.3]), 0.0052, 0.003, INK, l, skull(base[0] * R, base[1] * R)); }
  // nose, flat little frown, whiskers, and a mouth for complaining
  draw('nose', [0, -11], [0, -11], [0, 0], a => [5.4 * Math.cos(a) * (0.72 + 0.34 * Math.sin(a)), 3.1 * Math.sin(a)], 0.0042, PINK, headLook);
  line('philtrum', [[0, -13.5], [0, -15], [0, -17]], 0.0024, 0.0012, INK, headLook);
  for (const g of [1, -1]) { line(`frown${g}`, [[0, -17], [g * 4.5, -17.4], [g * 9, -19.4], [g * 12, -23]], 0.0026, 0.0012, INK, headLook);
    [[-13, 0.012], [-18, -0.008], [-23, -0.03]].forEach(([p, dz], i) => { const a = onSkull(g * 27 * R, p * R, 0); K.tube(`${pre}_whisker${g}${i}`, Array.from({ length: 9 }, (_, k) => { const t = k / 8; return [a[0] - 0.05 * t * t + 0.012 * t, a[1] + g * 0.165 * t, a[2] + dz * t * 1.5 - 0.02 * t * t]; }), 0.0019, INK, headLook); }); }
  const yell = K.empty(pre + '_meow', headLook); yell.location = skull(0, -24 * R); yell.scale = [0.001, 0.001, 0.001];
  draw('maw', [0, -24], [0, -24], [0, 0], a => [10 * Math.cos(a) * (1 - 0.18 * Math.sin(a)), 8.5 * Math.sin(a)], 0.005, MOUTH, yell); draw('tongue', [0, -24], [0, -24], [0, -4], a => [6 * Math.cos(a), -4.4 + 3.2 * Math.sin(a)], 0.0068, PINK, yell);
  // ears
  const ears = [], flicks = [];
  for (const g of [1, -1]) { const e = K.empty(`${pre}_ear${g}`, headLook); e.location = [-0.004, g * 0.092, 0.078]; ears.push([e, g]); const fl = K.empty(`${pre}_earflick${g}`, e); flicks.push(fl);
    lathe(`earfur${g}`, [[0.112, 0, 0], [0.108, 0.01, 0], [0.09, 0.024, 0], [0.05, 0.045, 0], [0.0, 0.063, 0], [-0.03, 0.066, 0], [-0.034, 0, 0]], 0.42, 1, p => [p[2] - 0.076 - 0.004 * Math.cos(p[1] * 260), -1], fur, fl, W, 32, 28);
    lathe(`earpink${g}`, [[0.08, 0, 0.012], [0.076, 0.007, 0.012], [0.05, 0.024, 0.014], [0.012, 0.039, 0.017], [-0.02, 0.044, 0.017], [-0.024, 0, 0.017]], 0.34, 1, null, PINK, fl, 0, 24, 18); }

  // ---- limbs
  const legs = [], hips = [];
  for (const g of [1, -1]) { const l = lathe(`leg${g}`, [[0.012, 0, 0], [0.008, 0.024, 0], [-0.015, 0.044, 0], [-0.075, 0.039, 0], [-0.12, 0.036, 0.002], [-0.145, 0.043, 0.012], [-0.166, 0.046, 0.018], [-0.18, 0.036, 0.018], [-0.183, 0, 0.018]], 1.05, 1,
      p => [Math.max(...[-0.05, -0.088].map(z => 0.0085 * (1 - (p[1] * g < 0 ? 0.5 : 0)) - Math.abs(p[2] - z - p[1] * g * 0.2))) , -0.127 - p[2] + 0.004 * Math.cos(p[1] * 150)], fur, all, W, 32, 40); legs.push([l, g]);
    for (const t of [-0.014, 0.014]) K.tube(`${pre}_toe${g}${t}`, [[0.062, t, -0.146], [0.0665, t, -0.16], [0.06, t, -0.174]], 0.0021, INK, l);
    const S = [[[-60, 62, 0], [-10, 50, 0.13], [40, 30, 0]], [[-75, 30, 0], [-20, 12, 0.14], [35, -5, 0]]].map(s => s.map(([x, z, w]) => [Math.sin(x * R) * 0.9, g * Math.cos(x * R) * Math.cos(z * R), Math.sin(z * R), w]));
    const h = surf(`hip${g}`, 40, 30, (u, v) => { const d = dir(2 * Math.PI * u, Math.PI / 2 - Math.PI * v); return [0.088 * d[0], 0.06 * d[1], 0.085 * d[2]]; }, p => [0.07 * Math.max(...S.map(s => stroke([p[0] / 0.088, p[1] / 0.06, p[2] / 0.085], s))), -1], fur, all, W); hips.push([h, g]);
    const paw = surf(`backpaw${g}`, 32, 20, (u, v) => { const d = dir(2 * Math.PI * u, Math.PI / 2 - Math.PI * v); return [0.062 * d[0], 0.038 * d[1] * (1 + 0.15 * d[0]), 0.031 * d[2]]; }, p => [-1, p[0] - 0.008 + 0.005 * Math.cos(p[1] * 140)], fur, h, W); paw.location = [0.088, g * 0.026, -0.056]; paw.rotation_euler = [0, 0, g * 0.22];
    for (const t of [-0.013, 0.013]) K.tube(`${pre}_btoe${g}${t}`, [[0.05, t, 0.016], [0.061, t, 0.004], [0.06, t, -0.01]], 0.0021, INK, paw); }

  // ---- tail: thick tube, posed with shape keys (resting on the ground with a raised tip, or up in the wind)
  const T = { sit: [[-0.13, 0, 0.07], [-0.22, -0.02, 0.045], [-0.285, -0.1, 0.04], [-0.275, -0.21, 0.042], [-0.215, -0.295, 0.055], [-0.18, -0.335, 0.115], [-0.205, -0.35, 0.175], [-0.25, -0.345, 0.195]],
    ride: [[-0.17, 0, 0.15], [-0.27, 0, 0.15], [-0.345, 0, 0.2], [-0.34, 0, 0.3], [-0.305, 0, 0.39], [-0.33, 0, 0.475], [-0.4, 0, 0.505], [-0.45, 0, 0.47]] };
  const swish = { sit: s => { const k = clamp((s - 0.3) / 0.7) ** 1.6; return [-0.05 * k, -0.05 * k, 0.075 * k]; }, ride: s => [0.02 * Math.sin(s * 5) * s, 0.2 * s * s * (1.35 - 0.6 * s), -0.015 * s] };
  const tailV = (which, sway) => { const nu = 24, nv = 72, at = s => { const p = spline(T[which], s), d = swish[which](s); return p.map((v, i) => v + d[i] * sway); }, V = []; let N = null;
    const frames = Array.from({ length: nv + 1 }, (_, i) => { const s = i / nv, a = at(Math.max(0, s - 0.01)), b = at(Math.min(1, s + 0.01)), t = b.map((v, k) => v - a[k]), l = hyp(...t), c = at(s), T1 = t.map(v => v / l); if (!N) N = [0, 1, 0]; const q = N[0] * T1[0] + N[1] * T1[1] + N[2] * T1[2]; N = N.map((v, k) => v - q * T1[k]); const m = hyp(...N); N = N.map(v => v / m);
      return { c, N, B: [T1[1] * N[2] - T1[2] * N[1], T1[2] * N[0] - T1[0] * N[2], T1[0] * N[1] - T1[1] * N[0]], r: (0.034 + 0.008 * s) * Math.sqrt(clamp(1 - ((s - 0.86) / 0.14) ** 2 * (s > 0.86 ? 1 : 0))) * (s < 0.03 ? Math.sqrt(s / 0.03) : 1) }; });
    return (u, v) => { const f = frames[Math.round((1 - v) * nv)], a = 2 * Math.PI * u, r = f.r; return f.c.map((x, k) => x + r * (Math.cos(a) * f.N[k] + Math.sin(a) * f.B[k])); }; };
  const tail = surf('tail', 24, 72, tailV('sit', 0), (p, u, v) => { const s = 1 - v; return [0.5 * Math.max(...[0.2, 0.36, 0.52, 0.68].map(k => 0.036 - Math.abs(s - k))), 0.5 * (s - 0.845 + 0.012 * Math.cos(u * 8 * Math.PI))]; }, fur, all, W);
  tail.shape_key_add({ name: 'Basis' }); const nV = tail.data.vertices.length; const base = tailV('sit', 0), rideV = tailV('ride', 0);
  const shape = (name, fn) => { const co = new Float32Array(nV * 3); const nu = 24, nv = 72; let i = 0; const put = (u, v) => { const p = fn(u, v); co[i++] = p[0]; co[i++] = p[1]; co[i++] = p[2]; }; put(0, 0); for (let a = 1; a < nv; a++) for (let j = 0; j < nu; j++) put(j / nu, a / nv); put(0, 1);
    const kb = tail.shape_key_add({ name }); kb.data.foreach_set('co', co); kb.slider_min = -1.5; kb.slider_max = 1.5; kb.value = 0; return kb; };
  shape('ride', rideV); shape('swishSit', tailV('sit', 1)); const rs = tailV('ride', 1); shape('swishRide', (u, v) => { const a = base(u, v), b = rideV(u, v); return rs(u, v).map((x, k) => a[k] + x - b[k]); });
  const keysID = tail.data.shape_keys;

  // ---- keys. Every call remembers its frame, then rewrites that curve.
  const tracks = new Map();
  const put = (ob, path, frame, val) => { const id = ob.name + path; if (!tracks.has(id)) tracks.set(id, new Map()); const m = tracks.get(id); m.set(frame, val); K.key(ob, path, [...m].sort((a, b) => a[0] - b[0])); };
  const at = (m, f, dflt) => { const r = [...m].sort((a, b) => a[0] - b[0]); if (!r.length) return dflt; if (f <= r[0][0]) return r[0][1]; for (let i = 1; i < r.length; i++) if (f <= r[i][0]) { const t = (f - r[i - 1][0]) / (r[i][0] - r[i - 1][0]), e = t * t * (3 - 2 * t); return r[i - 1][1] + (r[i][1] - r[i - 1][1]) * e; } return r[r.length - 1][1]; };
  const tailUp = new Map(), tailX = new Map(), open = new Map(), shut = new Map(); const union = (...m) => [...new Set(m.flatMap(x => [...x.keys()]))].sort((a, b) => a - b);
  const keyTail = () => { const F = union(tailUp, tailX), rows = fn => F.map(f => [f, fn(at(tailUp, f, 0), at(tailX, f, 0))]);
    K.key(keysID, 'key_blocks["ride"].value', rows(w => w)); K.key(keysID, 'key_blocks["swishSit"].value', rows((w, x) => x * (1 - w))); K.key(keysID, 'key_blocks["swishRide"].value', rows((w, x) => x * w)); };
  const keyEyes = () => { const F = union(open, shut), z = f => Math.max(0.03, at(open, f, 1) * (1 - at(shut, f, 0)));
    for (const e of eyes) K.key(e, 'scale', F.map(f => [f, [1, 1, z(f)]])); for (const l of lids) { const b = l.location.toArray(); K.key(l, 'location', F.map(f => [f, [b[0], b[1], eyes[0].location.z + (z(f) - 1) * H]])); } };
  const setPose = (f, name) => { const P = POSES[name] || POSES.sit;
    put(body, 'location', f, P.body[0]); put(body, 'rotation_euler', f, [0, P.body[1] * R, 0]); put(body, 'scale', f, P.body[2]); put(headAt, 'location', f, P.head[0]); put(headAt, 'rotation_euler', f, [0, P.head[1] * R, 0]);
    for (const [o, g] of legs) { const [l, s, x] = P.leg; put(o, 'location', f, [l[0], g * l[1], l[2]]); put(o, 'rotation_euler', f, [0, s * R, g * x * R]); }
    for (const [o, g] of hips) { const [l, s] = P.hip; put(o, 'location', f, [l[0], g * l[1], l[2]]); put(o, 'rotation_euler', f, [0, s * R, 0]); }
    for (const [o, g] of ears) put(o, 'rotation_euler', f, [-g * (17 + P.ear[1]) * R, -P.ear[0] * R, g * 16 * R]);
    open.set(f, P.eyes); tailUp.set(f, P.tail); keyEyes(); keyTail(); };
  const cat = { root, sockets: { head: headLook, back: body },
    pose(f, name = 'sit') { if (!cat.posed) { cat.posed = true; tracks.clear(); open.clear(); tailUp.clear(); } setPose(f, name); return cat; },
    tail(f, x = 0) { tailX.set(f, clamp(x, -1.4, 1.4)); keyTail(); return cat; },
    squash(f, z = 1) { const w = 1 / Math.sqrt(Math.max(0.2, z)); put(sq, 'scale', f, [w, w, z]); return cat; },
    look(f, yaw = 0, pitch = 0) { put(headLook, 'rotation_euler', f, [0, -pitch, yaw]); return cat; },
    blink(f, slow = false) { const k = slow ? 4 : 1; for (const [d, v] of [[-3 * k, 0], [0, 1], [k, 1], [1 + 4 * k, 0]]) shut.set(f + d, v); keyEyes(); return cat; },
    meow(f, x = 1) { const s = Math.max(0.001, x); put(yell, 'scale', f, [s, 0.6 * s + 0.4 * s * s, s]); return cat; } };
  if (opts.idle !== false) { let h = opts.seed ?? 7; const rnd = () => ((h = (h * 1103515245 + 12345) % 2147483648) / 2147483648);
    K.key(all, 'scale', Array.from({ length: 62 }, (_, i) => [1 + i * 20, i % 2 ? [1.012, 1.012, 0.985] : [0.996, 0.996, 1.01]]));
    for (let f = 40 + rnd() * 30; f < 1200; f += 62 + rnd() * 60) for (const [d, v] of [[-3, 0], [0, 1], [1, 1], [5, 0]]) shut.set(Math.round(f) + d, v);
    flicks.forEach((fl, i) => { const rows = [[1, [0, 0, 0]]]; for (let f = 20 + rnd() * 40; f < 1190; f += 45 + rnd() * 80) { const n = Math.round(f), g = i ? -1 : 1; rows.push([n, [0, 0, 0]], [n + 2, [-g * 0.3, -0.12, g * 0.35]], [n + 4, [g * 0.06, 0, 0]], [n + 6, [-g * 0.18, 0, g * 0.2]], [n + 9, [0, 0, 0]]); } K.key(fl, 'rotation_euler', rows); }); }
  setPose(1, opts.pose || 'sit'); if (opts.tail !== undefined) cat.tail(1, opts.tail); if (opts.look) cat.look(1, ...opts.look); if (opts.meow) cat.meow(1, opts.meow); if (opts.squash) cat.squash(1, opts.squash);
  for (const [fn, ...args] of opts.keys || []) cat[fn](...args); // previews: keys: [['pose', 1, 'sit'], ['pose', 12, 'look_up']]
  return cat;
}

export async function build(K, opts = {}) {
  if (!opts.sheet) return one(K, opts);
  const root = K.empty('cat_sheet'), list = Array.isArray(opts.sheet) ? opts.sheet : Object.keys(POSES).map(pose => ({ pose })); // each: opts plus at [x,y] and turn (degrees)
  for (let i = 0; i < list.length; i++) { const o = list[i], c = await one(K, { ...o, name: `cat${i}` }); c.root.parent = root; c.root.location = [...(o.at || [i * 0.85, 0]), 0]; c.root.rotation_euler = [0, 0, (o.turn ?? -65) * R]; }
  return { root };
}
