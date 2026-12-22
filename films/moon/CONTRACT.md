# The Moon Is Late: contract for all 50 agents

52.5 s vertical cartoon, 1080x1920, 24 fps, no dialogue. Funny first, then beautiful. The sun has set but the moon never
came up: a girl on a scooter finds it asleep in a rice field and tows it back into the sky. Joke at the end: her scooter
is still tied to it. **Blood** (language) computes motion, sky plates, music and sound. **Baku** (Blender) builds and renders.
Read `src/story.js` (clock, shots, cues) and `src/kit.js` (helpers) first. Your job is your numbered section in `ROSTER.md`.

## Look (the film dies here if we get it wrong)
- Bright, luminous, saturated magic hour: pink/orange cumulus, deep blue zenith, sky mirrored in water, warm lamps against
  violet/teal shade. Night is BLUE AND SILVER AND BRIGHT, never dark. Frame mean luma 85-150 of 255 (tools/bk prints it).
- Cel look: two flat tones with a soft edge (`K.toon`), thin plum ink lines (`K.ink`), rounded chunky shapes, big clear
  silhouettes. Storybook anime, not realistic, not "default Blender", not grey, no noise textures, no photoreal grime.
- Rich but readable: a phone screen, seen for one second. One clear subject per shot. Key action stays inside
  x 12-88 %, y 12-78 % of the frame (app buttons cover the rest).
- Characters are appealing or they are cut: big head, tiny body, simple dot/arc features, strong poses, squash and stretch.
- Something moves in every shot, all the time. No shot sits still for more than half a second. No shot flashes over 3 Hz.
- Original designs only. No logos, no real brands, no existing characters. Any writing on signs is simple made-up shapes.

## Units and sets (metres, Z up)
- **paddy**: road along X, y -1.6..1.6, top z 0.5. Water z 0 for y 2.6..90, open mirror channel x -9..9, y 2.6..24, rice
  rows elsewhere. Moon asleep: centre (0, 9, 1.7), lying on its cheek (rotation y +75 deg), face towards -Y (camera side).
  Sunset horizon at +Y. Girl usually near (-1.5, 0, 0.5). Cameras sit at y < -2 looking +Y.
- **village**: lane along Y, y 0..60, x -2.5..2.5, z 0. Houses start at |x| 3, eaves about 5.5 m. She rides from y 50 to y 2,
  towards the camera, moon bouncing above the roofs (centre z 6-9) on an 8 m rope. On the +X side y 18..30 is an open lot for
  the side camera of s10 at about (16, 24, 2.5) looking -X.
- **hill**: lookout, flat 8 x 8 m, at the origin (z 0). Valley with fields 25 m below towards +Y, moon rises over +Y. The road
  climbs to it from (-40, -6, -16); `hill_set` returns `road(u)` -> [x,y,z,heading] for u 0..1.

## Modules
- `src/assets/NAME.js`: `export function build(K, opts)` (async allowed) returns `{root, ...}`. Everything parented under
  `root` (a `K.empty`). Unique object names. Deterministic: no Math.random, use a seeded hash. Under 300k triangles; instance
  repeats by sharing mesh data. Load other assets only with `await K.asset('name', opts, {location, rotation, scale})`: missing
  ones become a stand-in, so never wait for anyone.
- `src/shots/sNN.js`: `export async function build(K)`: loads its set and characters, keys GLOBAL frame numbers, sets the
  camera with `K.cameraMove`, sets `K.setGlobals({dusk, glow})` or keys them on `K.scene()` as `'["dusk"]'`. Hold 6 frames of
  motion past both ends. Dusk: s01-s06 0..0.25, s07 0.55, s08 0.5, s09-s11 0.65, s12 0.7, s13 0.8, s14-s17 1. Glow: asleep
  0.35, awake 0.7, up 1.
- Animated material values are read with `K.globalNode(nt,'dusk'|'glow')`, never by keying node sockets.
- Fixed interfaces (rivals share them):
  - `moon`: radius 3, origin at centre, face -Y. Returns `{root, face(frame, {lidL, lidR, mouth, smile, puff, brow, blush}),
    squash(frame, z)}`; lids 0 open..1 shut, mouth 0..1 open (yawn 1), smile -1..1, puff = cheek 0..1; each call KEYS that frame.
    `sockets: {tie, top}` empties. It glows with global `glow` and lights things near it (point light).
  - `girl`: 1.45 m, origin on the ground, faces +X. `{root, pose(frame, name, amount), look(frame, yaw, pitch), sockets: {handR, handL}}`;
    names: ride, lean, stand, prod, honk, tie, wave, walkA, walkB. In ride/lean her origin equals the scooter's origin.
  - `scooter`: 1.7 m long, origin on the ground mid-wheelbase, faces +X. `{root, roll(frame, metres), tilt(frame, rad), light(frame, 0..1),
    sockets: {hitch, seat, grips}}`.
  - `sky`: opts `{set, yaw}`. Backdrop AND the light rig (warm back sun, soft front key so faces read, violet fill, moonlight), all
    driven by `dusk`. Shots add no suns.
  - `water`: opts `{set}`; mirror surface with ripples. `rice`: opts `{rows, area}`.
- Blood data: `data/NAME.bin` little-endian f32 plus `data/NAME.json` header `{first, frames, stride, step, about}`; frame f starts at
  float `floor((f-first)/step)*stride`. Read with `K.blood('NAME')` -> header + `.f32`, or null (then fall back to simple maths).
  Under 5 MB each. Names and strides: `tow` 577-792 stride 14 = scooter x,y,z,heading, moon x,y,z, rx,ry,rz, squash, lean, speed, contact;
  `climb` 793-960 same stride (scooter on hill road, moon behind it); `rise` 961-1200 stride 14 = moon x,y,z,rx,ry,rz,squash,
  hanging scooter x,y,z,rx,ry,rz, 0; `rope_s08`, `rope_tow`, `rope_climb`, `rope_rise` stride 120 = 40 points xyz, from hitch to moon;
  `ripples`, `wind`, `fireflies`, `stars`, `cloth`: layout in the header's `about`.

## Working rules
- `cd /private/var/folders/lz/q5g78gnn0039f4ks9758z0ym0000gn/T/opencode/moon/films/moon` first, then RELATIVE paths only.
- Edit only the files your section names. Never edit kit.js, story.js, picks.js, tools/ or another agent's file. No git commands
  (the director commits). No installs, no network, no posting, no subagents of your own.
- Render ONLY with `tools/bk` (`tools/bk -h`): three Blender workers are shared by everybody, so a call may queue. Never start a Baku
  session or Blender yourself. At most about 8 render calls; use `--pct 30` to 50. LOOK at each picture with the read tool and be
  harsh: would someone stop scrolling for it? Fix the worst thing, repeat. Stop when it is good, not when it merely runs.
- Baku scripts are JavaScript, not Python: read `~/.config/opencode/skills/baku/references/js.md` and `animation.md` before writing.
- Blood: work in your own package `blood/NAME/` (`blood new`), read `~/.config/opencode/skills/blood/SKILL.md` and `blood guide`; `blood run
  --release` must write the file into `../../data` or `../../sound/stems`. It is pre-alpha: write small, test often. If Blood truly
  cannot do something, say so in your report; never quietly swap in Python or JavaScript.
- Sound: 48 kHz stereo WAV (16 or 24 bit), exactly 52.500 s (2,520,000 samples) per stem, starting at film time 0, peak under -3 dBFS,
  hitting `CUES`. You cannot hear it: check with ffmpeg volumedetect/showspectrumpic and say that you only measured it.
- Finish with at most 8 lines: files made, what works, what is weak, the path of your best picture. No claims you did not check.
