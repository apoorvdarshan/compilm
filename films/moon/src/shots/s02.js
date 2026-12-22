// s02 (97..168): she putters past a moon asleep in a rice field, leaves, one empty beat, squeak, walks it back in, stares.
const A = 91, Z = 174;                       // built range: 6 frames either side of the cut
const RIDE = 119, OUT = 131, BRAKE = 138, BACK = 152, STOP = 160, TURN = 161;
const ROAD = 0.5, V = 7.0;                   // road top, riding speed m/s
const END = 1.0;                             // where the scooter stops
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const smooth = x => { x = clamp(x); return x * x * (3 - 2 * x); };
const mix = (a, b, t) => a + (b - a) * t;
const hash = i => { const s = Math.sin(i * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };

// Scooter origin along the road. Off screen it jumps from "gone" to "waiting to back in".
const STEPS = [[144, 148], [148, 152], [152, 156], [156, 160]], STRIDE = 0.62;
function roadX(f) {
  if (f <= 141) return -0.75 + V * (f - RIDE) / 24;
  let x = END + STRIDE * STEPS.length;
  for (const [a, b] of STEPS) { const u = clamp((f - a) / (b - a)); x -= STRIDE * mix(u, smooth(u), 0.65); }
  return x;
}

export async function build(K) {
  const { story, bpy } = K, D = K.D;
  K.setGlobals({ dusk: 0.06, glow: 0.35 });
  const set = await K.asset('paddy_set', { shot: 's02' });
  if (set.standin) await blockout(K);

  // ---- the moon, asleep: breathes, cheeks fill, never notices anything
  const moon = await K.asset('moon', { bubble: true, asleep: true }, { location: [0, 9, 1.7], rotation: [0, 75 * Math.PI / 180, 0] });
  const breath = [[A, 0.55], [102, 1], [118, 0.12], [134, 0.0], [162, 1], [Z, 0.45]];
  for (const [f, b] of breath) {
    moon.face?.(f, { lidL: 1, lidR: 1, mouth: 0.1 + 0.18 * (1 - b), smile: 0.15, puff: b, brow: 0, blush: 0.6 });
    moon.squash?.(f, 0.97 + 0.06 * b);
  }

  // ---- girl + scooter
  const scooter = await K.asset('scooter'), girl = await K.asset('girl');
  const sx = [], sr = [], gx = [], gr = [];
  for (let f = A; f <= Z; f++) {
    const x = roadX(f), riding = f <= 141, walk = f >= 144 && f <= STOP;
    const bump = riding ? 0.018 * Math.sin(f * 2.1) + 0.012 * Math.sin(f * 3.7) : 0;
    const settle = f > STOP ? Math.exp(-(f - STOP) / 3) * Math.sin((f - STOP) * 1.5) : 0;
    sx.push([f, [x + settle * 0.03, riding ? 0 : -0.12, ROAD + bump]]);
    sr.push([f, [walk || f > STOP ? 0.05 + 0.03 * Math.sin(f * 0.8) * (walk ? 1 : 0) : 0, riding ? -0.03 + 0.02 * Math.sin(f * 0.9) : 0.03 * settle, 0]]);
    if (riding) { gx.push([f, [x, 0, ROAD + bump * 1.8 + 0.01]]); gr.push([f, [0, 0.03, 0]]); }
    else { // on foot, moon side of the scooter; a small startled hop once she really sees it
      const u = ((f - 144) % 4) / 4, hop = f > TURN + 1 && f < TURN + 6 ? 0.13 * Math.sin(Math.PI * (f - TURN - 1) / 5) : 0;
      gx.push([f, [x + 0.16, 0.42, ROAD + (walk ? 0.05 * Math.sin(Math.PI * u) : 0) + hop]]);
      gr.push([f, [0, walk ? -0.09 : -0.02 * settle, 0]]);
    }
    if (f % 2 === 1 || !riding) { scooter.roll?.(f, x); }
    scooter.light?.(f, 1);
  }
  K.key(scooter.root, 'location', sx, 'LINEAR'); K.key(scooter.root, 'rotation_euler', sr, 'LINEAR');
  K.key(girl.root, 'location', gx, 'LINEAR'); K.key(girl.root, 'rotation_euler', gr, 'LINEAR');
  if (girl.pose) {
    girl.pose(A, 'ride', 1); girl.pose(141, 'ride', 1);
    girl.pose(143, 'walkA', 1); girl.pose(144, 'walkA', 1); girl.pose(148, 'walkB', 1); girl.pose(152, 'walkA', 1); girl.pose(156, 'walkB', 1); girl.pose(STOP, 'stand', 1); girl.pose(Z, 'stand', 1);
  }
  if (girl.look) { // eyes on the road, half a glance just as she leaves ("wait..."), then the slow stare
    for (const [f, y, p] of [[A, 0, 0], [121, 0, 0], [126, 1.0, 0.05], [141, 1.0, 0.05], [143, 0, 0], [STOP - 2, 0, 0], [STOP + 1, 0.12, -0.08], [STOP + 4, 1.35, 0.1], [Z, 1.35, 0.14]]) girl.look(f, y, p);
  }

  // ---- dust: exhaust putts behind her, then the brake cloud that slides in from off screen
  const dust = K.toon(['#FFF3E2', '#F0B7B4'], { name: 's02_dust', rim: 0, soft: 0.1 });
  const puff = (i, f0, life, from, to, r) => {
    const ob = K.sphere('s02_puff' + i, 1, dust, null, 20, 12); K.ink(ob, 0.09);
    const rows = [], loc = [];
    for (let k = 0; k <= 8; k++) { const u = k / 8, f = f0 + life * u, s = r * Math.max(0.02, Math.sin(Math.PI * Math.pow(u, 0.45)));
      rows.push([f, [s, s, s * 0.88]]); loc.push([f, from.map((v, j) => mix(v, to[j], 1 - (1 - u) ** 2.2))]); }
    K.key(ob, 'scale', rows, 'LINEAR'); K.key(ob, 'location', loc, 'LINEAR');
    K.key(ob, 'hide_render', [[f0 - 1, 1], [f0, 0], [f0 + life, 1]], 'CONSTANT');
  };
  let n = 0;
  for (let f = 100; f <= 132; f += 3) { const x = roadX(f) - 0.95, h = hash(n);
    puff(n++, f, 17 + 5 * h, [x, -0.05, ROAD + 0.22], [x - 0.25 + 0.3 * h, -0.1 - 0.25 * h, ROAD + 0.62 + 0.3 * h], 0.11 + 0.06 * h); }
  for (let i = 0; i < 11; i++) { const h = hash(50 + i), g = hash(80 + i);
    puff(n++, BRAKE + Math.floor(i * 0.5), 16 + 9 * h, [2.5 + 0.3 * g, -0.5 + 0.8 * g, ROAD + 0.1], [1.75 - 1.15 * h, -0.55 + 0.9 * g, ROAD + 0.18 + 0.55 * g * (1 - 0.5 * h)], 0.13 + 0.17 * g); }

  // ---- camera: tries to follow her, loses her, stays with the moon, then leans in on the stare
  const cam = (f, x, y, z, tx, tz, lens) => [f, [x, y, z], [tx, 9, tz], lens];
  K.cameraMove([
    cam(A, -1.75, -7.8, 2.45, -1.0, 2.2, 40), cam(108, -1.35, -7.8, 2.45, -0.75, 2.2, 40), cam(RIDE, -0.55, -7.8, 2.45, -0.05, 2.2, 40),
    cam(OUT, 0.18, -7.8, 2.45, 0.35, 2.2, 40), cam(BRAKE, 0.24, -7.78, 2.45, 0.3, 2.2, 40), cam(BACK, 0.2, -7.7, 2.42, 0.22, 2.18, 40.3),
    cam(STOP, 0.16, -7.55, 2.38, 0.2, 2.16, 41), cam(Z, 0.12, -7.2, 2.3, 0.2, 2.12, 42.5),
  ]);
}

// Only while paddy_set is missing: enough shapes to judge timing and framing.
async function blockout(K) {
  const sky = await K.asset('sky', { set: 'paddy' });
  if (sky.standin) { K.sun({ energy: 3, dir: [-0.4, 0.75, -0.5] }); K.scene().world.node_tree.nodes.get('Background').inputs.get('Color').default_value = K.hex('#F7A6A0'); K.scene().world.node_tree.nodes.get('Background').inputs.get('Strength').default_value = 0.9; }
  K.box('road', 80, 3.2, 0.5, K.toon('road'), null).location = [0, 0, 0.25];
  K.mesh('water', [[-90, 1.6, 0], [90, 1.6, 0], [90, 200, 0], [-90, 200, 0]], [[0, 1, 2, 3]], K.toon(['#FFB59A', '#A66BB0'], { rim: 0 }), null);
}
