# Folded: contract for all 100 agents

A 44-second vertical anime horror short, 1080x1920, 24 fps. Read `STORY.md` first (all of it: the rule of the world, your
shot, the shots on both sides of it), then your numbered line in `ROSTER.md`. The director is asleep on nobody's approval:
you are trusted to judge your own work, so judge it hard.

## The look (non-negotiable)
- Late-night Japanese TV horror anime: hand-drawn cel, scratchy black ink lines, dense hatching, pale faces, detailed eyes,
  over richly painted backgrounds. **Bright, luminous, saturated golden hour**: amber against teal and violet. Never dark,
  grey, muddy, glossy, 3D or photoreal. Mean luma of a frame 70-150 of 255.
- Every image prompt ends with the text of `art/STYLE.txt`. Every image is made WITH the master references, so the clerk, the
  man, the office and the light stay identical across shots:
  - `art/clerk_sheet.png` the clerk (26). Navy double-breasted uniform, high collar, brass buttons, vermilion neckerchief,
    low bun, blunt fringe, teal eyes, **red cord on her LEFT wrist**.
  - `art/man_sheet.png` the missing man (35). Round spectacles, small moustache, mustard and brown window-check coat, green tie.
  - `art/man_flat.png` how he looks unfolded: a flat body cut along his own outline with a grid of creases. NEVER a picture
    on white paper.
  - `art/bg_office.png` the office, `art/bg_office_wide.png` the same office wide, `art/bg_town.png` the view from the
    window, `art/bg_platform.png` the platform and six commuters, `art/packet_navy.png` the last packet,
    `art/bg_shelf_packets.png` the shelves full of packets.
  - `art/look/hook.png`, `art/look/clerk.png` approved finished frames. Match their quality exactly or beat it.
- Known slips in the masters: the poster in `bg_office_wide.png` shows a woman; it must show the man, like in `look/clerk.png`.
- Original characters only. Never name or imitate a real artist, studio or existing character in a prompt.
- Everyone is an adult. No blood, no gore, no nudity. People fold like paper: clean, exact, quiet.
- Written words appear only where STORY.md says so ("don't unfold me", FOLDED). No other readable text anywhere. Check spelling.
- One clear subject per shot, readable on a phone in one second. Key action inside x 10-88 %, y 12-78 % of the frame.

## Motion
- It must read as drawn animation: strong held poses, clear timing, small precise secondary motion (hair, dust, string), not
  floaty morphing. Something moves in every shot from its first frame. The first frame of every shot is already a good picture.
- Folds are geometry: dead-straight crease, flat panels, exact angles. If a video model bends or melts a fold, reject the take.
- No strobing: never more than 3 flashes a second. No camera shake unless your line says so.
- Reject a take for: extra or fused fingers, swimming lines, changing costume, sliding background, face drift, a jump at the
  start, 3D look, new text, dull colour.

## Tools
- `cd /Users/apoorvdarshan/compilm/.wt/folded/films/folded` first; paths relative to it.
- `tools/flow -h`: draws images, animates video, makes sound effects, voices and music through one shared queue (calls may wait;
  give shell calls a 600000 ms timeout). Always pass `--who yourjob`. NEVER look for, read or print the API key, and never call the
  service any other way.
  - Images: `tools/flow image ... --res 2K --quality high` is 1152x2048. Up to 10 `--ref`.
  - Video: Veo 3.1. `--start` and optionally `--end` frame (best control; strongly preferred). Clips are 4, 6 or 8 s, 24 fps,
    `--res 1080p`. Shots are shorter than that: describe the action so it happens at film speed, then give the best window. Say what
    stays still as well as what moves. Begin with "Hand-drawn 2D TV horror anime, limited animation on twos with held poses, ink linework
    and cel colours stay exactly as drawn." `--neg` replaces the default negative prompt. `--model veo-3.1-fast-generate-001` for quick
    trials. ByteDance models are not approved for this account: don't try them. If a prompt is refused by the safety filter, reword it
    honestly as folding paper art; don't fight it more than twice.
  - Often the best anime is made of DRAWINGS, not video: draw 3-8 key poses of the same frame (`--ref` your key.png plus the masters,
    "exactly the same frame, only X changes"), align them exactly, and time them in code on twos, with small layers (hair, dust, light)
    moving on top. Use whichever route looks best for your shot, or mix both.
- Shared libraries may appear in `art/lib/` while you work (hands, faces, crease and fold code, dust, packets): use them if they help,
  never wait for them.
- Limits per agent: 24 images, 10 video takes, 40 sounds. Think before each call; look at each result.
- Code: `uv run --with numpy --with opencv-python-headless --with pillow python x.py` for exact geometric folds and compositing of
  painted plates; ffmpeg for everything else. Work at 1080x1920 or above, 24 fps.
- LOOK at your work. Stills: read the file. Clips: `ffmpeg -i a.mp4 -vf "fps=6,scale=300:-2,tile=6x4" -frames:v 1 sheet1.jpg` and read it,
  plus full-size frames of faces and hands. The read tool caches by path: always a NEW filename.
- Write only inside the folder your roster line names. No git, no installs, no posting, no subagents of your own, no other network.

## What a shot job delivers (in `shots/sNN/<a|b|c|d>/`)
1. `key.png` first frame (and `end.png` last frame when used), approved by your own hard look.
2. `pick.mp4`: your best take, uncut, exactly as delivered or as rendered (never re-encoded twice).
3. `pick.json`: `{"in": seconds, "len": seconds, "speed": 1.0, "step": 1 or 2, "why": "...", "weak": "..."}`: the window that
   plays in the film (`len` = the shot's length in STORY.md; `speed` other than 1 only if it truly helps; `step` 2 = hold each
   drawing for two frames).
4. `pick_sheet.jpg`: contact sheet of that window.

Your last message to the director: at most 6 lines. What you delivered, what is good, what is still weak, honestly. Never claim you
heard a sound or checked something you did not check.

## What the first tests taught
- Veo keeps this drawing style perfectly from a start frame: faces, hair light, poster, even the tag's handwriting survive. It tends to
  OVERDO motion (the packet opened its mouth like a puppet when asked to breathe) and it may turn her teal eyes green: say "small",
  "barely", "teal blue-green irises" and give an end frame when the end pose matters. It usually finishes the action in 2-3 s, then holds.
- `shots/test/clerk_v.mp4` and `shots/test/hook_v.mp4` are the director's quick tests: beat them.
- A 4 s clip takes about 2 minutes plus the queue; a picture about 50 s. While one is drawing, plan the next step.
