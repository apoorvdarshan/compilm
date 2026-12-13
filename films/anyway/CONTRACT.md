# …anyway — build contract for every module (read all of it before you start)

Project: `FILM=/private/tmp/claude-501/-Users-apoorvdarshan-compilm/b38a48dd-730a-423b-a49c-797d62e6a5c5/scratchpad/wt/films/anyway`
(a git worktree on branch `anyway`; do NOT run git commands, do NOT switch branches, the lead commits).

## The film (21 s, vertical 1080×1920, 30 fps) — a meme parody, original characters only
A giant ape (ours, NOT King Kong: no name, no Kong design) and a giant lizard (ours, NOT Godzilla: no name, no
Godzilla design, no maple-leaf dorsal plates, no atomic breath). Riffs on the new kaiju trailer where a space crystal
infects the ape. Story beats and exact times live in `src/story.js` (T, SHOTS, state(t)). Summary:
- A 0–2.6 street level in a seaside Japanese town at magic hour; a cyan meteor streaks over the rooftops and hits the ape's left shoulder (2.15).
- B 2.6–4.4 close on the ape: a crystal glows in his shoulder, cyan veins crawl up his neck, his eyes go blank white (3.25), two anime zoom punches (3.3, 3.85).
- C1 4.4–7.2 he starts to SCREAM (4.6): golden aura erupts (5.0), ground cracks, cars and rocks float up (5.6+).
- C2 7.2–9.4 closer, camera circling: lightning, debris rising; at 8.4 his hair spikes up and turns GOLD with a huge flash (anime power-up parody).
- C3 9.4–12.0 the whole city, power-up at full blast… and at the edge of frame the giant lizard stands there, bored, half-lidded.
- D 12.0–13.0 the lizard glances at the camera (12.05), then casually flicks its tail (12.3–12.75); 12.6 contact = anime impact frames.
- E 13.0–16.0 the ape flies out to sea tumbling, gets tiny, twinkle star (14.6), far-off splash (15.3); floating debris drops back down; a little house lands upside down.
- F 16.0–19.4 close on the lizard, deadpan: "…anyway." (16.9–17.8). He turns and wanders off (18.4+).
- G 19.4–21.0 end card "…anyway."

## Art direction (the bar is HIGH — the user rejected anything that looks cheap or blocky)
Anime feature-film look: painterly-real, saturated magic-hour BACKGROUNDS (think Makoto Shinkai: glowing pink/orange
cumulus, deep blue zenith, warm windows, wet reflective streets, dense everyday detail, lush trees, tangled power lines)
+ cel-shaded CHARACTERS with clean outlines and rim light + stylised 2D anime EFFECTS (aura flames with hard edges, speed
lines, impact frames, sparkles). Reference for the environment quality and light (look at these images with your read tool):
`/private/tmp/claude-501/-Users-apoorvdarshan-compilm/b38a48dd-730a-423b-a49c-797d62e6a5c5/scratchpad/norio-video/full_1.5.jpg`,
`.../full_9.5.jpg`, `.../full_16.5.jpg` and the contact sheet `.../sheet.jpg` (a Three.js scene by norio — match the QUALITY, don't copy it).
Never cheap primitives that read as blobs/boxes: bevel edges, add secondary detail, vary sizes and colours, weather surfaces.

## World (metres; x east, y up, z south/inland). See LAYOUT in src/story.js.
Sea: z < -30 to the horizon, water level y = -0.6, the sun sets over the sea (toward -z, slightly -x), elevation ~2°.
Beach z -30..0, promenade/seawall z 0..40 along x -700..700. City z > 40. Harbor x -700..-200, z -220..40.
Ape feet at (0,0,30), faces +z; upright height 60 m (+10 m gold hair). Lizard feet at (62,0,70), faces +z, height 64 m, tail 78 m.
Keep plazaApe (centre (0,30), r 70) and plazaLizard (centre (62,70), r 45) free of buildings. Shot-A lane: x = -10, z 140..310,
5.5 m wide, its north end opens toward the ape. Splash point (260,0,-820). Upside-down house lands at (-34,0,78).
Light (story.light): low warm sun from the sea side, cool sky fill, warm fog. The lead sets scene lights, fog and the env map.

## Tech rules
- Three.js 0.187.0, ES modules, import from `'three'` and `'three/addons/...'` (importmap in index.html). WebGL2 in headless Chrome (Apple M4, Metal).
- The renderer uses `reversedDepthBuffer: true` (precision for a 20 km world). Never use the `gl_Position = p.xyww` sky trick;
  a sky is a big sphere that follows the camera. If you read depth, handle `USE_REVERSED_DEPTH_BUFFER` (far = 0).
- Linear HDR scene, `NoToneMapping`; the post module (look/post.js) tone-maps and outputs sRGB. Light values are physical-ish (sun ~2.6).
- GLSL ES 3.00: never name variables `flat`, `smooth`, `sample`, `centroid`, `patch`, `cross`, `input`, `output`, `filter`. End every GLSL
  chunk you prepend with a newline (a `#define` must start its own line).
- DETERMINISTIC: everything is a pure function of film time t (and S). No Math.random() at draw time (seeded hash only),
  no state carried from frame to frame, no physics integration. Frames render out of order and sub-frames go backwards in time.
- Performance: the whole film must render at ≲3 s per frame at 1080×1920 with 4 sub-frames. Use InstancedMesh / merged
  geometry, share materials, keep per-module cost modest (state it in your report). Build time ≲20 s per module.
- No ready-made 3D models: everything is built in code. Allowed assets: Poly Haven CC0 textures/HDRIs (download with curl from
  `https://api.polyhaven.com/files/<id>` → pick 1k/2k jpg maps → save as `assets/tex/<id>/diff.jpg`, `nor.jpg` (nor_gl), `rough.jpg`;
  HDRIs as `assets/hdri/<name>.hdr`), and OFL/open fonts in `assets/fonts/` with their licence file. List every asset in your report.

## Module interface (every file under src/env, chars, fx, cam, look, hud)
```js
export default class Thing {
  constructor(ctx) { /* build; add your root Object3D to ctx.scene; set this.root */ }
  async init() { /* optional: load textures etc. */ }
  update(t, S) { /* pose / animate from t and S; called every (sub)frame */ }
  // optional: this.passes = [ ...three Pass objects ] (post, anime2d, hud only); this.envMap (sky only)
}
```
`ctx` = { THREE, scene, renderer, camera, W, H, ST (story module), T, LAYOUT, get(name), tex(id) → Promise<{diff,nor,rough}>,
image(path, srgb) → Promise<Texture>, hdr(name) → Promise<DataTexture>, film }.
`ctx.get('ape')` / `ctx.get('lizard')` return the real character or a stand-in with the same interface:
`joint(name, target?) → world Vector3` for names head, eyeL, eyeR, mouth, chest, back, shoulderL, shoulderR, crystal, handL, handR,
footL, footR, hairTop (ape) and head, mouth, eyeL, eyeR, chest, tailTip, tailMid, footL, footR (lizard); `bounds() → {center, radius, height}`;
`root` (Object3D). Shared helpers you may import: `src/lib/sdf.js` (SDF primitives + surface-nets mesher), `src/chars/toon.js`
(toonMaterial, outline), `src/env/foliage.js` (makeTree, makeBush, scatter), `src/props/vehicles.js` (makeCar, makeBoat).
The lead owns film.js, story.js, main.js, placeholders, render.mjs: never edit them. If you need a change there, say so in your report.

## Your own test scene and how to look at it
Write `tests/<yourmodule>.js`:
```js
export const modules = ['sky', '<yourmodule>'];          // which modules to load (others are off). Load 'sky' if it exists, for context.
export const placeholders = ['ape'];                      // stand-ins you need (optional)
export async function setup(film) { /* optional: add a ground plane, extra props */ }
export function camera(t, S, film) { return { pos: [x,y,z], look: [x,y,z], fov: 45 }; }  // optional: otherwise the film's cameras
export function update(t, S, film) { /* optional */ }
```
Render stills: `cd $FILM && node render.mjs --test=<yourmodule> --t=2,5.5,8.6 --scale=0.5 --out=out/<yourmodule> --sheet`
(writes PNGs and `out/<yourmodule>/sheet.jpg`; look at them with your read tool). `--scale=1` for the final check, `--samples=4` for
motion blur, `--wide` for 16:9. The whole film with everything that exists: `node render.mjs --t=1.5,6,10.5 --scale=0.5 --out=out/<you>-film --sheet`.
At most 6 renders run at once machine-wide (render.mjs waits for a slot) — keep renders small and few frames until the end.
Console errors from the page are printed; `modules:` shows which modules loaded.

## Working method
1. Read story.js, film.js, this file, the reference images. 2. Get a solid first version rendering within ~10 minutes.
3. Look-dev loop: render, LOOK at the stills critically against the reference quality, fix, repeat (at least 3 rounds;
check scale, silhouette, colour, light, detail density, artefacts). 4. Final full-resolution still(s). 5. Report.
Only edit your own files (listed in your brief) plus files you create under `tests/` and `assets/`.
## Wave 2 additions (more agents joined; read this if your brief mentions it)
- Opt-in modules (new pieces: far, haze, gags, hit, rays) stay out of the full film until the lead promotes them.
  Render the full film with yours: `node render.mjs --with=far --t=1.5,10.5 --scale=0.5 --out=out/far-film --sheet`.
- Alternative takes (sky_b, street_b, ape_b, ape_c, lizard_b, lizard_c, aura_b, anime2d_b, cam_b, post_b, hud_b) live in their
  own files and stand in for their base module when loaded: in a test list `modules: ['sky', 'ape_b']` (then `ctx.get('ape')`
  returns yours); full film: `node render.mjs --pick=ape:ape_b --t=... --scale=0.5 --out=out/ape_b-film --sheet`.
  Several takes of the same piece are built at once by different agents and the lead keeps the best one. Make yours the best,
  and never read or copy another take of the same piece.
- `rays` passes run on the linear HDR image BEFORE look/post's passes (so bloom and the grade apply on top).
- About 42 agents share this machine now: keep renders small (--scale=0.4–0.5, ≤6 frames) until your final check.
## Wave 3 additions
- About 72 agents share this machine now (10 render slots). Keep test renders at --scale=0.4 or less and ≤5 frames until your
  final check; only the dailies agent renders the whole film.
- More alternative takes (same rules as wave 2): ape_d, lizard_d, sky_c, city_b, sea_b, shore_b, street_c, meteor_b, aura_c,
  lightning_b, debris_b, dust_b, splash_b, cam_c, post_c.
- New opt-in modules: air, crystals, sparkles (render with --with=...).
- QA agents (review, determinism, perf, dailies, critic, timing, wide) write reports under out/ and never edit src.