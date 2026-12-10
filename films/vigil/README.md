# vigil (working title)

Compilm's second film, made entirely in code: a short war film about heavy armoured soldiers, grim and epic.
Nothing is modelled, painted or keyframed by hand. Python builds every set, plate, light and camera move in
Blender 5.3; every move is a function of time; Cycles renders each frame; ElevenLabs makes the score and the
sound effects; ffmpeg cuts the sound onto its frames and encodes the film.

The armour is an original design: a faceted great-helm with one horizontal visor slit, a keeled cuirass,
lamellar shoulders of stacked slats, a back unit of glowing radiator fins and a ribbed undersuit. The emblem
is a vertical bar in a ring.

## Versions

| Version | Length | What happens |
| --- | --- | --- |
| v1 | 38 s | **The forge.** Molten metal pours in a vast dark hall. Plates come down on cables and lock onto the figure one by one, each lock throwing sparks; the helm comes down last; the visor flickers alive and the head lifts. |
| v32 | 271.5 s | **The cry.** Where the charge begins: low in front of him, he throws his blade arm out at the machines and lifts his head, visor and blade flaring against the burning sky, and the line roars through its helms (a new war-cry sound); then they run. And the score now follows the picture's loudness plan more closely: in the mix each music section is steered 70% of the way to its target loudness (at most 8 dB), cross-fading at the section boundaries, so the quiet beats are quieter and the climax larger (every unencoded version remixed). |
| v31 | 269 s | **The long night.** Between the machine's fall and the dawn: he kneels among the wreckage, blade in the ash and visor dark, while the night goes over him; the smoke and the clouds have cleared, the stars wheel overhead, the fires of the plain burn low on the horizon and at the end the first light greys behind the ruins. The vigil itself. (A night-sky dome, light-emitting, over the scene for the shot only; the air's haze and the clouds hidden for it; a cold moon in place of the dawn's sun.) |
| v30 | 265 s | **The nod.** The reverse of the six: close on him by the standard in the low gold light, he turns his head to them and bows it once, the crimson of the banner behind him. Then the day goes. |
| v29 | 262 s | **The six.** After the dawn wide where the reinforcements' pods come down: low beside him on the rim, on a long lens, the six walk out of the sunrise towards him in a file, backlit, their long shadows reaching for the camera, the six who stand with him in the last line. Before the day goes (the sunset and the nightfall follow). |
| v28 | 258.5 s | **The mark.** In the forge, before the shoulders are fitted: the top slat of a pauldron lies red-hot on the anvil, mottled with scale; the press comes down with the brotherhood's emblem as its die, sparks burst across the anvil, and as it lifts the ring and the bar are left burning white-gold in the plate, cooling, the same mark the bearer carries on the banner (`build_mark.py`, its own scene, cues in `audio/cues_mark.json`). |
| v27 | 254.5 s | **The sunset, and the step re-lit.** Between the dawn and the nightfall, back in orbit: behind the warship, its engines burning, the sun sinks to the world's limb and goes down behind it, the starlight following it so the hull's lit edges go dark: the fleet keeps its watch while the day passes (frames 517–612 of `prologue.blend`, cues in `audio/cues_sunset.json`). And the step (S16) is re-rendered with the plain's firelight staying on him as he walks out of the pod (light-linked, keyed to the shot). |
| v26 | 250.5 s | **Under the horde, and the hatch re-lit.** A third shot of the horde: low on the ash, one of the walkers towers over the lens and strides past while the rest come on along the burning horizon. And the hatch (S15) is re-rendered: as the door flies, the plain's firelight floods the doorway and he stands lit in it, the red of the pod behind him (light-linked lights that reach only him; the smoke thinned for the shot). |
| v25 | 246.5 s | **The standard.** After the march, a third shot on the launch deck: the bearer walks at the head of the host in step with it, the banner raised in his left fist; the camera tracks back before him and tilts up from his helm to the crimson gonfalon and its emblem against the deck's light. The banner that is held high in the battle, falls with him and is raised again is now introduced. (`scene/standard.py`, frames 169–264 of `march.blend`, cues in `audio/cues_standard.json`.) |
| v24 | 242.5 s | **The lances.** Between the launch and the entry, back in orbit: under the warship's keel, its escorts in formation, the fleet's lances strike down at the burning world ahead of the drop and bloom white-hot on the night side while the pods fall away below. Built in the prologue's scene (frames 421–516 of `prologue.blend`, cues in `audio/cues_lances.json`) and spliced in by assembly. |
| v23 | 238.5 s | **The seven.** A new last image before the title: the six who came out of the dawn step up to the rim beside him and turn to face the plain, seen square-on from below at the height of their helms; their blades come out one by one down the line to him, and his flares. Seven again, as before the battle. |
| v22 | 234 s | **Resolve.** Between the standard falling and the blow: low at his front-left, he stands under the machine with his blade lit and lifts his head to it; then from behind him, up into its horned face, its eyes flare red over its horns and it roars. The score falls away for a moment and his breath is heard inside the helm (a new `music_duck` cue dips the score in the mix). |
| v21 | 231 s | **The ranks.** Before the oath, the camera goes down the line at the height of their helms, brother by brother, lit from below by the burning field, and comes to rest on him. The dawn and the landing site get a fuller wind bed, so the hush after the battle no longer drops to near silence (every version's mix redone). |
| v20 | 228 s | **The fleet.** The warship is no longer alone: sixteen of its sisters fly in formation round it (instances of it, moving with it), and before the push into the hangar a wide finds the whole armada strung out over the burning world. |
| v19 | 224.5 s | **The machine falls.** After the hero's cut, the white-out dies to black; out of the dark an ember glow comes up on him and on the lead machine still reared over him, and it goes over backwards, its legs buckling, and crashes into the ash where its wreck lies at dawn, its eyes going out. |
| v18 | 221 s | **The standard falls.** At the end of the battle the bearer still holds the banner high; the lead machine's foot comes down on him and throws him into the ash, his visor stuttering out, and the standard topples and falls (a free copy takes over from the one in his fist at the instant it leaves it). Low in the ash beside it, its emblem lit by the fires. Then the hero's charge. The clash is re-rendered with the bearer down, and the lead machine's rearing now runs on the machines' own clock. |
| v17 | 217 s | **The last of them.** Before the title, high behind the seven on the rim, rising: the plain of red lights to the end of the world, few against many. The last wide at dawn is re-rendered so the reinforcements come down again (since the battle went in, their timing had been left behind). |
| v16 | 213.5 s | **The oath.** The line has formed on the rim and the machines are coming out of the smoke: before they do, the seven raise their blades to the burning sky together, hold them there, and bring them back down to the ready. The machines keep their own clock and wait through it, so everything after is reused frame for frame. The reinforcements' streaks across the dawn sky now follow the epilogue wherever inserts put it. |
| v15 | 209.5 s | **The fallen.** At dawn, after his visor comes back on and before he rises: one of the brothers who did not, lying in the ash with ash falling on him; then low across the field from the dead to the kneeling one against the low sun, the focus going from one to the other. |
| v14 | 204.5 s | **The horde.** After the horizon, before the pods of the line, its own scene on the dead world: the red lights are eyes. Through a gap in the ruins, past the fires, a long lens finds a wall of spider-walkers under the burning sky; then out on the plain the front of them strides on, legs stabbing the ash. A flipbook again: one walker's stride baked into 32 meshes, and geometry nodes carry 170 of them forward, drop each onto the terrain by ray cast and pick its pose. |
| v13 | 197.5 s | **The burn inside.** Cut into the middle of the entry, its own scene: the same cabin and the same soldier as before the launch, as the pod meets the air; it shakes itself apart round him, the lamps strobe, the walls glow with the heat outside, his visor burns brighter. The descent through the smoke is re-rendered in fire to match the entry: the plasma bow, the torn wake round the hull, a light at the shield that sets the cloud it falls through alight, and a trail torn by noise instead of a white tube. |
| v12 | 194.5 s | **The march.** After the klaxon, before the cabin, its own scene: the host files down the launch deck to the drop pods, four columns in step between rows of pods with their hatches open and red light inside, beacons turning overhead; at boot height the armoured legs stride past the lens. Every soldier walks by flipbook: one stride baked into 24 meshes, and geometry nodes pick each soldier's mesh from scene time as they carry him down the deck. |
| v11 | 187.5 s | **The entry.** Cut in between the launch and the descent, its own scene: falling beside the pod as it meets the air, a bow of plasma blooms in front of the heat shield and a torn wake of fire streams back round the hull while sparks rush past; then from above, the glowing shield and the fire streaming off it over the veins of the burning world. Camera and pod angles are now continuous from frame to frame, which cleans up the descent, the machines and the clash (a wrap through 180 degrees had been spinning them inside the motion blur). |
| v10 | 181.5 s | **The vigil.** A coda before the title: the dawn drains back into the burning night; the six who came out of the haze reach the standard; the hero turns from it and steps to the rim to face the plain, where the enemy's red lights come back one by one, thousands of them; his visor flares and the blade slides out of his forearm, burning, raised against the sky. The title moves to the very end. The forge is re-rendered with new iron: soft rust run down in streaks, the hall's walls in great welded plates. |
| v9 | 171.5 s | **The muster.** Cut in after the forge, its own scene: a vast dark hall in the warship where the host stands in ranks, four hundred strong, heads bowed and visors dark, against a cold light in the haze. The new soldier stands at the centre of the front rank, and from him a wave runs out through the host: each visor flickers alight and each head lifts as it passes (geometry nodes, a function of time and distance). Then the host stamps once, as one. |
| v8 | 161.5 s | **The launch.** Cut in between the cabin and the descent, built as its own scene: under the warship's belly a bay's doors swing open, its pod drops past the camera and its booster flares; the release runs away down the racks in a wave of blue fire. Inside the hero's bay the clamps let go and the pod falls towards the veins of fire below. Then a wide: three warships pour a rain of pods into the burning atmosphere. |
| v7 | 150.5 s | **The line endures.** In the last wide, six soldiers walk out of the dawn haze towards the planted standard, visors lit, against the sun. Only that shot is re-rendered. Opens with "Compilm presents" over the stars; the score is the take whose loudness best follows the picture. |
| v6 | 150.5 s | **The battle.** Inserted between the charge and the cut: a soldier severs a walker's leg and it comes down in the ash; a red bolt throws another soldier down; the standard-bearer holds the banner high while a foot slams down beside him; a foot crashes down beside the hero under the lead machine's belly. Everything after it moves 14 s on and is reused, so only the battle is rendered. |
| v5 | 136.5 s | **The prologue.** In orbit over the burning world: stars, the planet's night side laced with fire, a warship two kilometres long (thousands of lit windows scattered by geometry nodes) sliding overhead; the camera pushes into a glowing hangar on its flank, which becomes the forge. Then all of v4. |
| v4 | 122.5 s | **The standard.** At dawn the hero rises, pulls the blade from the ash and sheathes it, walks to the fallen banner (path walking: the body turns to its heading), lifts it upright and plants it on the crater rim while reinforcements streak across the pale sky. An extreme wide: one figure and one standard on the rim at sunrise. |
| v3 | 107.5 s | **The stand** and **the vigil.** More pods streak down; six soldiers walk up into a line on the crater rim; blades slide out of their forearms and ignite; twelve-metre spider-walkers stalk out of the smoke (legs solved by IK onto planted feet); the line charges and the hero cuts down the first machine in a white-out. Dawn: wrecks smoking, two of the line in the ash, the hero kneeling with the blade planted, visor dark, until it flickers on. |
| v2 | 68.5 s | **The drop.** A klaxon; strapped into a drop pod; the pod falls burning through clouds of smoke and hits a dead world; dust, debris; the hatch blows and the figure walks out of the crater (two-bone IK keeps the planted feet still) to face a horizon of thousands of red lights. |

## Build it yourself

You need Blender 5.3 and ffmpeg. The sound needs an ElevenLabs API key (read from a file outside the repository; it is
never stored in it). Run everything from this folder.

The film is several scenes. The main one (`build.py`) is the forge, the dead world and everything on it; the others are
built on their own and cut in: the orbit (`build_prologue.py`), the muster, the march, the launch, the entry, the cabin
and the horde (`build_<name>.py`). Each builds a `.blend` and a cue sheet in `audio/`.

```sh
blender -b --factory-startup -P build.py                     # vigil.blend (about 2 minutes) and audio/cues.json
blender -b --factory-startup -P build_launch.py              # launch.blend and audio/cues_launch.json (and so on)
blender -b vigil.blend -P render.py -- --frames=169,565 --percent=50 --samples=16 --out=out/stills   # test frames
blender -b vigil.blend -P render.py -- --frames=169 --percent=40 --cpu=1 --out=out/stills          # on the CPU, beside a render
```

A version never renders what an earlier one already has. Each version freezes the blends it needs in `out/<version>/`,
renders only its new frames, and `tools/assemble.py` gathers its whole cut from every version's renders (a table of
frame ranges per version), so an insert costs only its own frames. The render queue is a chain of detached scripts
(`tools/pipeline*.sh`, each waiting for the one before), so it survives the shell that started it.

```sh
python3 tools/assemble.py v18                                # out/v18/all/: the cut, as links to rendered frames
ELEVEN_KEY_FILE=/path/to/key python3 audio/make_audio.py --sfx --music=v18   # sound effects and the score (cached)
python3 audio/score_takes.py v18 1                           # another take of the score; keeps the one that follows the picture
python3 audio/mix.py v18                                     # out/v18/vigil_mix.wav from out/v18/cues.json
./encode.sh v18                                              # out/vigil_v18.mp4
```

## Where things are

| File | What it does |
| --- | --- |
| `scene/armour.py` | The armoured figure: a joint hierarchy with every plate a separate object, so plates can arrive one by one |
| `scene/foundry.py` | The forge: hall, molten channel, furnace, crucible and its pour, gantry, dais, haze, lights |
| `scene/planet.py` | The dead world: noise terrain with a crater, ruins, fires, burning sky, smoke clouds, falling ash and the enemy lights (geometry nodes driven by scene time) |
| `scene/pod.py` | The drop pod (hull cut open with a boolean, heat shield, fins, hatch, fire trail) and its cabin |
| `scene/drop.py` | Act II: the fall, the impact (flash, dust volume, ballistic debris), the hatch, the walk out with leg IK |
| `scene/walk.py` | Walking for any figure: planned footfalls on the terrain and two-bone leg IK |
| `scene/machine.py` | The enemy spider-walker: hull, eyes, searchlight, four legs solved by IK, a stalking gait |
| `scene/stand.py` | Acts III and IV: pods, the squad, blades, machines, the charge, the clash, dawn, the fallen, the kneeling hero |
| `scene/epilogue.py` | Act V: rising from the kneel, the walk to the banner, lifting and planting it, the reinforcements |
| `scene/horde.py`, `build_horde.py` | The horde, its own scene: the dead world, a walker's stride baked into 32 meshes, 170 walkers carried across the plain onto the terrain by geometry nodes |
| `build_cabin.py` | The burn inside, its own scene: the cabin and its soldier, the shaking, the strobe, the heat coming through |
| `scene/march.py`, `build_march.py` | The march, its own scene: the launch deck with its rows of open pods and turning beacons, a stride baked into 24 meshes, the host walked down the deck by geometry nodes |
| `scene/entry.py`, `build_entry.py` | The entry, its own scene: the pod, the plasma bow, the wake of fire (noise torn along it), sparks in geometry nodes, other pods burning far off |
| `scene/fall.py` | The machine falls: inserted between the white-out and the dawn |
| `build_mark.py` | The mark: the emblem pressed into the shoulder plate (its own scene) |
| `scene/relight.py` | Re-lighting for shots that read too dark (the hatch, the step), keyed to that shot only |
| `scene/standard.py` | The standard: the bearer at the head of the host (a third shot of the march's scene) |
| `scene/cry.py` | The cry: inserted where the charge begins |
| `scene/night.py` | The long night: inserted between the fall and the dawn |
| `scene/nod.py` | The nod: inserted after the six |
| `scene/six.py` | The six: inserted after the dawn wide, before the coda |
| `scene/seven.py` | The seven: inserted after the last wide, before the title |
| `scene/resolve.py` | Resolve: inserted between the battle and the blow |
| `scene/ranks.py` | The ranks: inserted before the oath |
| `scene/oath.py` | The oath: the blades raised and lowered over the line, inserted before the machines (which hold still through it, `stand.MACHINE_WARP`) |
| `scene/fallen.py` | The fallen: two shots inserted before the rise (cameras and a soft key light in `scene/shots.py`) |
| `scene/coda.py` | The coda: nightfall (the dawn run backwards, the sun set), the enemy's lights coming back one by one, the hero's last steps, the visor and the blade |
| `scene/battle.py` | The inserted battle: the severed leg and the collapse, the bolt, the raised banner, the stomps |
| `scene/muster.py`, `build_muster.py` | The muster, its own scene: the hall, the hero's armour posed once and baked into a body and a head, four hundred soldiers set out by geometry nodes, the wave that wakes them (visors read it per instance) |
| `scene/launch.py`, `build_launch.py` | The launch, its own scene: racks of bays under the belly (doors, lamps, clamps, lit shafts), 96 pods that fall, light their boosters and catch fire in the air, a rain of hundreds more for the wide, the ground seen from just above it |
| `scene/space.py`, `build_prologue.py` | The prologue, built as its own scene: star field, the burning planet and its atmosphere, the warship |
| `tools/pipeline.sh` … `tools/pipeline29.sh` | Render every version in order (resumable, detached) and encode each one when its frames are complete |
| `tools/queue.sh`, `tools/assemble.py`, `tools/finish.sh` | Render versions one after another, reuse frames of unchanged acts, encode when a render ends |
| `scene/anim.py` | The timeline and choreography: the assembly, cables, sparks (ballistic, bouncing), visor, head lift |
| `scene/shots.py` | One camera per shot, focus pulls, per-shot exposure, the end title |
| `scene/materials.py` | Every material, all procedural: worn gunmetal plate, steel, ribbed undersuit, molten metal, sparks |
| `audio/make_audio.py` | ElevenLabs sound effects (with variants) and the score, planned section by section |
| `audio/mix.py` | Places every sound on its frame from the cue sheet and masters the mix |

The code is MIT licensed (`LICENSE`). JetBrains Mono is used under the SIL Open Font License (`LICENSES/`).
