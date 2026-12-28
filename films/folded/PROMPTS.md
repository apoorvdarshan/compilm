# The prompts of Folded

Every picture, clip and sound that was kept for [the film](README.md), with the words it was made from and the pictures it was shown. `tools/prompts.py` writes this page from the film's ledger, so nothing here is retyped.

| | made | kept |
|---|---:|---:|
| Pictures | 693 | 146 |
| Clips | 46 | 2 |
| Voice takes | 110 | 37 |
| Sound effects | 273 | 153 |
| Music | 21 | 10 |

Another 80 calls came back with an error and made nothing.

**How to read it.** A file name in bold is the thing that was kept. *Made as* means that the file is an exact copy of that try, *made from* that it was cut out, trimmed or touched up. Paths start at this folder, and those in `work/` or `raw/` are working files that may not be in the repository. Shots put together in code are often made of several drawings; each one is listed. Kept means one of four things: it was delivered as it is, it can be seen in the delivered clip, the job's own script loads it, or something kept was drawn from it.

Models: Eleven v4 (`eleven_v4`), GPT Image 2.6 Sunburst (`gpt-image-2.6-sunburst`), Veo 3.1 (`veo-3.1-generate-001`); sound effects by ElevenLabs.

## Words that repeat

These are long and come back in most prompts, so further down only their names appear.

> `STYLE` Style: one finished frame from a late-night Japanese TV horror anime. Hand-drawn cel with fine scratchy black ink contour lines, strong line-weight variation, dense hand-hatched ink in the shadows, flat two-tone cel colour with cool violet shadow shapes, over a richly painted gouache background. Luminous late golden-hour light, saturated amber against teal and violet. Elegant, eerie, beautiful, precise anatomy. Not 3D, not a photo, not glossy, not airbrushed, no watermark, no border.

> `MOTION` Hand-drawn 2D TV horror anime, limited animation on twos with held poses, ink linework and cel colours stay exactly as drawn.

> `AVOID` (what the video model was told not to do) 3D render, photorealistic, morphing, melting, extra fingers, changing face, new text, captions, blur, camera shake, dark, grey, flicker

## The references

Drawn first and shown to the model again and again, so the clerk, the man, the office and the light stay the same.

The first of them were drawn before the ledger began, so their prompts are not recorded here: [`art/bg_office.png`](art/bg_office.png), [`art/clerk_sheet.png`](art/clerk_sheet.png), [`art/man_sheet.png`](art/man_sheet.png).

**[`bg_town.png`](art/bg_town.png)** · picture, GPT Image 2.6 Sunburst, 9:16, 2K  
Drawn from [`bg_office.png`](art/bg_office.png).  

> Vertical 9:16 view looking out through the open lower half of the tall wooden office window from the reference: thin dark window frame at the very edges of the picture, beyond it the seaside hill town at golden hour. Tiled roofs stepping down a green hillside to a glittering sea, small harbour, a long straight horizon at mid height, a cream-and-orange train at the platform below, telegraph poles and wires, hydrangeas, and above it a huge deep blue sky with towering pink and orange cumulus clouds. No people. `STYLE`

**[`packet_navy.png`](art/packet_navy.png)** · picture, GPT Image 2.6 Sunburst, 9:16, 2K  
Drawn from [`clerk_sheet.png`](art/clerk_sheet.png), [`bg_office.png`](art/bg_office.png).  

> Vertical 9:16 close shot looking down at a shallow angle on the worn dark-wood counter from the reference office, brass desk bell softly at the left edge. In the exact centre lies one thick, neatly folded square packet the size of a hand, folded many times like a paper letter, made of the clerk's navy uniform cloth from the reference sheet, two small brass buttons in a row on its top face, tied crosswise with her vermilion red neckerchief. Razor sharp origami folds. Between two folds a narrow slit shows a little pale skin, a few ash-black hairs, and one teal eye from the reference sheet, open, looking straight up at us. A small cream paper luggage tag is tied to it, facing us, with neat black handwriting that reads exactly: don't unfold me. Calm rose and amber evening light. `STYLE`

**[`bg_shelf_packets.png`](art/bg_shelf_packets.png)** · picture, GPT Image 2.6 Sunburst, 9:16, 2K  
Drawn from [`bg_office.png`](art/bg_office.png).  

> Vertical 9:16. The same small lost-property office as the reference, same camera, same window and counter, but every pigeonhole of the back wall is now filled with neat stacks of hand-sized, razor-sharply folded square cloth packets, each tied with string and a cream paper tag, hundreds of them, every one a different cloth: grey suit wool, green summer cotton, white apron, straw-hat weave, postman blue, kimono silk, floral, stripes, tartan. No hats, dolls, umbrellas or other objects remain. In a few packets a narrow slit between folds shows a calm open human eye looking at us. Counter empty in the middle. Rose and amber evening light, violet shadows. `STYLE`

**[`bg_office_wide.png`](art/bg_office_wide.png)** · picture, GPT Image 2.6 Sunburst, 9:16, 2K  
Drawn from [`bg_office.png`](art/bg_office.png), [`clerk_sheet.png`](art/clerk_sheet.png).  

> Vertical 9:16 wide shot of the whole small lost-property office from the reference, seen from the customer's side a few metres back, one-point perspective, symmetrical. The clerk from the reference sheet stands dead centre behind the counter, full upper body visible, small in the frame, hands at her sides, facing us. Tall window with sea, clouds and orange train on the left wall, pigeonhole shelves full of tagged lost things covering the back wall, cork board with one missing-person poster on the right wall, plank ceiling with one hanging lamp, worn tiled floor in front of the counter. Same furniture, same colours and same light as the reference. `STYLE`

**[`bg_platform.png`](art/bg_platform.png)** · picture, GPT Image 2.6 Sunburst, 9:16, 2K  
Drawn from [`bg_office.png`](art/bg_office.png), [`look/clerk.png`](art/look/clerk.png).  

> Vertical 9:16 view along the seaside station platform seen through the reference office window, at golden hour, low sun from the left, long violet shadows across the concrete. Wooden roof posts on the right, cream-and-orange train standing with open doors on the left, sea and pink cumulus clouds beyond the platform's end. Six commuters stand in one receding line in the middle, facing us, still: an old woman with a shopping bag in front, a tall man in a grey suit, a young woman in a green summer dress, a postman, a man in a straw hat, a cook in a white apron. All adults, ordinary, slightly too still. `STYLE`

**[`man_flat.png`](art/man_flat.png)** · picture, GPT Image 2.6 Sunburst, 9:16, 2K  
Drawn from [`man_sheet.png`](art/man_sheet.png), [`look/face.png`](art/look/face.png), [`bg_office.png`](art/bg_office.png).  

> Vertical 9:16 shot from directly above the worn wooden counter of the reference, brass bell at the upper left edge. On the counter lies the missing man from the reference sheet himself, head and torso, completely flat, as thin as a sheet of paper, like a life-size paper doll cut exactly along the outline of his own hair, face, neck and shoulders. There is NO paper background, no white sheet, no rectangle, no poster: the bare wood is visible right up to the edge of his hair and coat. A sharp regular grid of straight fold creases runs across his whole flat body, straight through his face, spectacles, green tie and mustard check coat, each square catching the light slightly differently, like an opened map. His arms are still folded flat behind him. His face looks straight up at us, alive, gentle and frightened, eyes wide open with tiny pupils, thin lips slightly parted. He casts a thin hard paper-edge shadow on the wood. No blood, no gore. Long diagonal amber sunlight and hard violet shadow. `STYLE`

**[`look/hook.png`](art/look/hook.png)** · picture, GPT Image 2.6 Sunburst, 9:16, 2K  
Drawn from [`bg_office.png`](art/bg_office.png), [`man_sheet.png`](art/man_sheet.png).  

> Vertical 9:16 close shot looking down at a shallow angle on the worn dark-wood counter from the reference office, brass desk bell softly at the left edge. In the exact centre of the frame lies one thick, neatly folded square packet the size of a hand, folded many times like a paper letter, made of the mustard-yellow and brown window-check coat cloth from the reference sheet. The folds are razor sharp, like origami. From between two folds, one small corner of pale human skin with a few brown hairs is just visible, easy to miss. A small cream paper luggage tag is tied to it with thin string, facing us, with neat black handwriting that reads exactly: don't unfold me. Long diagonal amber sunlight and hard violet shadow cross the counter, dust motes in the light. Keep the lower fifth and upper tenth of the frame quiet. `STYLE`

**[`look/face.png`](art/look/face.png)** · picture, GPT Image 2.6 Sunburst, 9:16, 2K  
Drawn from [`clerk_sheet.png`](art/clerk_sheet.png), [`man_sheet.png`](art/man_sheet.png), [`bg_office.png`](art/bg_office.png).  

> Vertical 9:16 shot from directly above the wooden counter. A large sheet, half unfolded, lies flat on the counter with a sharp grid of square crease lines running across it like an opened paper map. The sheet IS the missing man from the reference sheet: perfectly flat, thin as paper, his mustard check coat, green tie, and his long gaunt face with round spectacles, printed-flat yet real, creases crossing straight through his nose and cheek. One half of his face is unfolded and visible with the eye wide open, staring straight up at us with a tiny pupil; the other half of his face is still folded over, showing the plain coat check on its back. The clerk's two pale slim hands in navy uniform cuffs with a thin red cord on the left wrist hold the folded flap by its edge, mid-unfold, fingertips tense. No blood, no gore. Long diagonal amber sunlight and hard violet shadow. `STYLE`

**[`look/clerk.png`](art/look/clerk.png)** · picture, GPT Image 2.6 Sunburst, 9:16, 2K  
Drawn from [`clerk_sheet.png`](art/clerk_sheet.png), [`bg_office.png`](art/bg_office.png).  

> Vertical 9:16 medium close-up of the clerk from the reference sheet standing behind the counter of the reference office, face and shoulders in the middle of the frame, leaning slightly forward and looking down at something on the counter just below frame, curious, head tilted. The low sun from the left window lights one side of her pale face amber, the other side is cool violet with fine hatching. Behind her the shelves of tagged lost things, and on the cork board one pinned missing-person poster with a drawn portrait of a gaunt man with round spectacles in a mustard check coat, no readable text. Loose inked strands of hair catch the light. `STYLE`

**[`v2/hook.png`](art/v2/hook.png)** · picture, GPT Image 2.6 Sunburst, 9:16, 2K  
Drawn from [`look/hook.png`](art/look/hook.png), [`man_sheet.png`](art/man_sheet.png).  

> Redraw exactly the first reference image: identical camera, counter, plank wall, bell, light bars, packet size, position and angle, identical paper tag with the same handwriting reading exactly: don't unfold me. Only the packet changes: its folds are crisper and sharper, like stiff pressed origami, and the slit between the two top folds is a little wider and clearly shows a closed human eyelid with dark lashes, a bit of brow and the thin wire rim of round spectacles, pale skin in violet shadow, unmistakably part of a sleeping face at phone size. Quiet and eerie, no blood. `STYLE`

**[`v2/bg_platform.png`](art/v2/bg_platform.png)** · picture, GPT Image 2.6 Sunburst, 9:16, 2K  
Drawn from [`bg_platform.png`](art/bg_platform.png).  

> Redraw exactly the reference image, same framing, same light, same train, same six people in the same places, every line the same. Only two things change: the tall man in the grey suit is now a stout older gentleman with short white hair, a white beard and a dark bowler hat, no spectacles; and the wooden sign board on the post is blank weathered wood with no writing. All six stand facing us with calm blank faces. `STYLE`

**[`v2/clerk.png`](art/v2/clerk.png)** · picture, GPT Image 2.6 Sunburst, 9:16, 2K  
Drawn from [`look/clerk.png`](art/look/clerk.png), [`man_sheet.png`](art/man_sheet.png), [`look/hook.png`](art/look/hook.png).  

> Redraw exactly the first reference image, same framing, same woman, same pose, same light, same shelves, every line the same. Only two things change. 1) The pinned poster on the cork board: it now shows the man from the second reference exactly: wavy side-parted brown hair, round wire spectacles, small moustache, dark green tie, and his mustard-yellow coat with the very large bold brown window-check, in full saturated colour, bigger and clearly readable at a glance, on plain cream paper with no writing at all. 2) On the counter in the lower right foreground, partly cropped by the bottom edge, lies the folded packet from the third reference in the same mustard window-check cloth with its cream tag hanging out of frame. Mustard appears nowhere else. Teal blue-green irises. `STYLE`

**[`v2/packet_navy.png`](art/v2/packet_navy.png)** · picture, GPT Image 2.6 Sunburst, 9:16, 2K  
Drawn from [`look/hook.png`](art/look/hook.png), [`packet_navy.png`](art/packet_navy.png), [`clerk_sheet.png`](art/clerk_sheet.png).  

> Redraw exactly the first reference image: identical camera, identical counter, plank wall behind, bell cut by the left edge, identical packet size, position and angle, identical landscape paper tag in the same place with the same handwriting reading exactly: don't unfold me. The only change is what the packet is made of: it is now the clerk's folded navy uniform cloth from the second reference, one brass button on its top face, tied with her vermilion red neckerchief, and in the dark slit between the two top folds, where the first image shows skin, one teal blue-green eye with dark lashes looks straight up at us, large enough to see at phone size. The light is a little rosier, evening. `STYLE`

**[`v2/bg_office_wide.png`](art/v2/bg_office_wide.png)** · picture, GPT Image 2.6 Sunburst, 9:16, 2K  
Drawn from [`bg_office_wide.png`](art/bg_office_wide.png), [`man_sheet.png`](art/man_sheet.png).  

> Redraw exactly the first reference image, same framing, same room, same woman, same light, every line the same. Only the poster on the right-hand cork board changes: it now shows the man from the second reference: wavy brown hair, round wire spectacles, small moustache, mustard-yellow coat with large bold brown window-check, on plain cream paper, absolutely no writing. `STYLE`

## The film, shot by shot

### s01 · 2.5 s

Close on the counter. A hand-sized square packet of mustard check coat cloth, folded like a letter, tag: "don't unfold me". It breathes: the folds swell and settle once. The desk bell trembles.

Not finished yet.

### s02 · 2.25 s

The clerk leans in behind the counter, amber on one cheek. Behind her: the missing-person poster, same coat. Her eyes go from the packet to us; her head tilts; hair strands move.

Take `a`:

**`work/vC1.mp4`** · clip, Veo 3.1, 4 s, 9:16, 1080p, seed 51  
Starts on `work/key3.png`. Ends on `work/mid1.png`.  
Told to avoid: 3D render, photorealistic, morphing, melting, changing face, new text, captions, blur, camera shake, zoom, dark, grey, flicker, head shaking, head swaying, nodding, talking, smiling, repeated blinking  

> `MOTION` Locked camera.
>
> The clerk's head, face, shoulders and uniform do not move at all, like a held drawing. She looks down at the folded packet while a few loose hair strands at both sides of her face sway gently in a light sea breeze. Then only her eyelids lift and her teal blue-green irises flick up from the packet to look straight at us, quick and precise, and stay there. The strands keep swaying gently. Mouth closed, no expression.
>
> Tiny dust motes drift in the sunbeam. Room, window, shelves, dolls, poster, bell, counter and packet are a still painting and never move.

**`work/vB2.mp4`** · clip, Veo 3.1, 4 s, 9:16, 1080p, seed 41  
Starts on `work/mid1.png`. Ends on `work/end1b.png`.  
Told to avoid: 3D render, photorealistic, morphing, melting, changing face, new text, captions, blur, camera shake, zoom, dark, grey, flicker, head shaking, head swaying, nodding, talking, smiling, repeated blinking  

> `MOTION` Locked camera.
>
> The clerk stares straight at us from under her fringe. In one single small slow movement the top of her head leans over towards the window and the sunlight, away from the man's poster, straight into the final pose, and stops dead. The head moves only once and only in that one direction; it never leans towards the poster, never swings back, never sways. The loose hanging hair strands lag behind a little and settle. Her eyes stay open and fixed on us, no blinking. Teal blue-green irises. She does not smile or speak.
>
> Tiny dust motes drift in the sunbeam. Room, window, shelves, dolls, poster, bell, counter and packet are a still painting and never move.

**[`key.png`](shots/s02/a/key.png) (made as `work/key3.png`)** · picture, GPT Image 2.6 Sunburst, 9:16, 2K  
Drawn from `work/key2.png`, [`art/look/hook.png`](art/look/hook.png), [`art/clerk_sheet.png`](art/clerk_sheet.png), [`art/look/clerk.png`](art/look/clerk.png).  

> The first reference image is the approved frame. Draw exactly the same frame again: same camera, window, shelves, objects, vine, cork board, poster with the man in the mustard check coat, bell, counter, light, colours, ink line and painting. Only two things change.
>
> 1\. She now leans in over the counter: her head is about 15 % larger and slightly lower and nearer to us, shoulders broader and foreshortened, coming forward. Still perfectly upright, not tilted, both eyes cast straight down at the packet, upper lids lowered, only the lower part of the teal blue-green irises visible, lips closed. Her hair does not touch or cover the poster. Same face, same blunt fringe, same loose glowing strands, same collar with two brass buttons and vermilion neckerchief.
>
> 2\. The folded mustard check packet on the counter lies turned at the same angle as in the second reference image: a thick square of folded cloth seen from the front at a shallow angle, turned about 30 degrees, crisp stacked folds, thin cream string tied at its right corner, the paper tag itself out of sight below the frame. Its lower part is cut by the bottom edge of the frame. It stays in the bottom 15 % of the picture and does not reach her neckerchief knot.
>
> No readable text anywhere; the shelf tags are blank.
>
> `STYLE`

**[`end.png`](shots/s02/a/end.png) (made as `work/end1b.png`)** · picture, GPT Image 2.6 Sunburst, 9:16, 2K  
Drawn from `work/key3.png`, [`art/clerk_sheet.png`](art/clerk_sheet.png), [`art/look/clerk.png`](art/look/clerk.png).  

> The first reference image is a frame of an animated shot. Draw the last frame of the same shot: exactly the same camera and the same frame, with the window, shelves, every object and tag, vine, cork board, poster, bell, packet and counter unchanged in place, size, colour and light. Only the clerk has moved.
>
> She has lifted her face a little from the packet and now looks straight into the camera, at us: both teal blue-green irises centred on the viewer, a narrow white gap under them, small dark pupils, eyes open and steady under the blunt fringe, a quiet questioning look, as if asking whether this packet is ours. Her head is tilted about 14 degrees towards the window: crown leaning to the left of the picture, chin to the right, a precise doll-like tilt, away from the poster so that the poster stays completely clear. Lips barely parted, not smiling. Same face, same size, same shoulders and collar, same neckerchief. The loose strands hang straight down by gravity from the tilted head, glowing amber on the window side. One cheek amber, the other cool violet with fine hatching.
>
> No readable text anywhere.
>
> `STYLE`

**`work/key2.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 2K · only a reference for `work/key3.png`  
Drawn from [`art/look/clerk.png`](art/look/clerk.png), [`art/clerk_sheet.png`](art/clerk_sheet.png), [`art/look/hook.png`](art/look/hook.png), [`art/man_sheet.png`](art/man_sheet.png).  

> The first reference image is the approved frame. Draw it again with the same camera, room, window, shelves, light, costume and drawing quality, with only these changes.
>
> 1\. Her head is upright and straight, not tilted, bowed forward a little; she looks straight DOWN at the counter in front of her, so the upper eyelids are lowered, the lashes are long and dark, and only the lower part of her teal blue-green irises shows under the lids. Lips closed, quiet, curious, a little too still. Face a little smaller in the frame, so more of the wall behind her can be seen.
>
> 2\. The poster on the cork board is larger and nearer to the middle, its whole sheet visible between x 66 % and x 92 % of the frame, not covered by her hair: ink portrait of the gaunt man from the man reference sheet, round spectacles, small moustache, green tie, and a coat in exactly the same mustard yellow cloth with bold dark brown window check as the folded packet in the packet reference image. No lettering on it.
>
> 3\. On the counter at the bottom centre of the frame lies that same folded mustard check packet, seen from the front, its lower part cut off by the bottom edge of the frame, no tag.
>
> No readable text anywhere; the small shelf tags are blank.
>
> `STYLE`

**`work/mid1.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 2K  
Drawn from `work/key3.png`, [`art/clerk_sheet.png`](art/clerk_sheet.png).  

> The first reference image is a frame of an animated shot. Draw the next key drawing of the same shot: exactly the same frame, every line in the same place: window, shelves, objects, tags, vine, cork board, poster, bell, packet, counter, her uniform, collar, neckerchief, the outline of her head, her hair, nose, mouth and jaw all unchanged. ONLY her eyes change: she has raised her eyes from the packet and looks straight into the camera from under the blunt fringe, without moving her head. Upper lids lifted, both teal blue-green irises looking directly at the viewer, a white gap under each iris, small dark pupils, quiet, steady, questioning, a little too still.
>
> `STYLE`

### s03 · 2.5 s

Extreme close: her fingertips (red cord on the left wrist). String slips off, tag drops, one fingertip lifts the first flap. Under it: more check.

Not finished yet.

### s04 · 3.0 s

Straight down on the counter. Two crisp unfolds. The sheet is a man, flat as paper: coat, tie, then half a face, eye shut.

Not finished yet.

### s05 · 1.5 s

Extreme close on that flat eye behind a flat lens, a crease crossing the cheek. It snaps open. The pupil shrinks to a point and finds us.

Take `d`:

Text that several prompts here share:

> `TEXT 1` Exactly the same frame as the first reference picture, the next drawing of the same animation cut. Same camera, same size, same position: the hair, eyebrow, round wire lens, every straight fold crease, the diagonal sunbeams, the cheek hatching and the yellow check cloth strip on the right stay exactly where they are, line for line. He is flat as a sheet of paper; the horizontal and the vertical hairline creases keep running dead straight across him, also across the eye. ONLY the eye inside the lens changes:

**`work/open_b.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 2K  
Drawn from `work/guide.png`, [`art/man_flat.png`](art/man_flat.png), [`art/man_sheet.png`](art/man_sheet.png), [`art/look/clerk.png`](art/look/clerk.png).  

> Vertical 9:16 extreme close-up, looking straight down at a man who is as flat as a sheet of paper lying on a counter. The first reference is a rough blurred LAYOUT: keep its composition exactly (position and size of the eye, the round lens, the eyebrow, the hair, the crease lines, the cloth strip on the right) and redraw it as a crisp, finished, richly detailed picture. The man is the one in the second and third references: thin wire round spectacles, heavy worn eyelids with tired hatched folds, brown wavy hair, pale skin, grey iris.
>
> ONE subject: his single eye behind one round lens, filling the frame. The eye is WIDE OPEN, a tall almond, clean white of the eye with a faint violet shadow under the upper lid, a finely drawn grey iris with radial ink lines, complete circle, large soft black PUPIL, the iris sitting a little up and to the left, not yet looking at us. Individual ink lashes, thick black upper lid line, fine hatching below the eye.
>
> He is FLAT: skin like smooth heavy paper, no bulge, no 3D modelling. Dead-straight razor-sharp fold creases cross him: one horizontal crease right across the cheek under the lens from edge to edge, one vertical crease through the outer part of the lens and down the cheek, each a hairline of cream light with a hairline of violet shadow beside it, perfectly straight. On the right edge of the frame a strip of mustard-yellow cloth with dark brown window check lies folded over the other half of his face: its edge is a perfectly straight vertical fold that cuts off the right rim of the lens and throws a thin, hard violet shadow on his skin.
>
> Light: a broad diagonal band of luminous late amber sun falls from the upper left across the eye and the cheek, the rest in clear violet hatched shadow. Bright, saturated, warm. No hands, no blood, no tears, no text, no second eye.
>
> `STYLE`

**`work/shut.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 2K  
Drawn from `work/open_b.png`, [`art/man_sheet.png`](art/man_sheet.png).  

> `TEXT 1` the eye is SHUT, softly closed, asleep. The upper lid comes all the way down as one smooth pale lid with two fine tired fold lines, catching the amber sunbeam; its edge is one thick clean downward curve of black ink with separate short ink lashes, resting on the lower lid. The corners of the eye stay at the same two points. No white of the eye, no iris visible. The horizontal and vertical creases cross the closed lid as straight hairlines of light. No tears, no blood, no text, no second eye. `STYLE`

**`work/big.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 2K  
Drawn from `work/open_b.png`, [`art/man_sheet.png`](art/man_sheet.png).  

> `TEXT 1` the lids stay wide open and unchanged; the grey iris is LARGER, about one and a half times as wide as in the reference, a perfect circle with fine radial ink lines and a thick dark rim, and its round black PUPIL is hugely dilated, filling two thirds of the iris, with one small cream highlight. It sits a little up and to the left, gazing past us. No tears, no blood, no text, no second eye. `STYLE`

**`work/blank.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 2K  
Drawn from `work/open_b.png`, [`art/man_sheet.png`](art/man_sheet.png).  

> `TEXT 1` the iris and the pupil are gone: the wide open eye is completely EMPTY, only the plain white of the eye with the same soft violet shadow under the upper lid, the same fine hatching and the same two straight hairline creases crossing it. The lids, lashes and eye corners do not change at all. No tears, no blood, no text, no second eye. `STYLE`

**`work/half.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 2K  
Drawn from `work/open_b.png`, [`art/man_sheet.png`](art/man_sheet.png).  

> `TEXT 1` the eye is caught HALF OPEN, in the instant of snapping open: the upper lid is raised halfway, its thick black lash line nearly a straight horizontal bar across the upper part of the iris, lower lid still a little raised. Between the lids a narrow band of eye white and the lower half of the grey iris with a large black pupil cut off by the lid. The corners of the eye stay at the same two points. No tears, no blood, no text, no second eye. `STYLE`

**`work/pin.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 2K  
Drawn from `work/open_b.png`, [`art/man_sheet.png`](art/man_sheet.png).  

> `TEXT 1` the lids stay wide open and are stretched a hair wider; the grey iris is a little SMALLER, a perfect circle with a thick dark rim and dense radial ink lines all pointing at the centre, and its black PUPIL has shrunk to a tiny hard POINT, a pin-prick exactly in the middle of the iris, no larger than a pinhead. The iris is in the exact centre of the eye, with white all round it, staring straight at us. Terror held very still. No highlight touching the pupil. No tears, no blood, no text, no second eye. `STYLE`

### s06 · 2.25 s

Clerk's face, close. Eyes go wide, pupils shrink, hair lifts as if the air was pulled. Slow push in.

Not finished yet.

### s07 · 4.5 s

The flat man's face, mouth moving like creased paper. "たのむ…… たたんでくれ。" (Please... fold me back.) His eye rolls to the window. "みつかる。" (It'll find me.)

Not finished yet.

### s08 · 3.75 s

Through the open window: sea, town, pink clouds. A straight line of light crosses the sky. The horizon folds up along it, then the hills, exact as origami.

Not finished yet.

### s09 · 2.75 s

The platform. Six commuters standing in low sun. One by one, back to front, each creases and folds flat, neat as shirts. The last one looks at us.

Not finished yet.

### s10 · 2.75 s

Counter, frantic hands folding the man back, wrong. His flat paper hand closes round her wrist, over the red cord.

Not finished yet.

### s11 · 2.75 s

Her raised forearm, close, sunlit. A dead-straight crease draws itself across the wrist. The hand tips over along it, flat, silent.

Not finished yet.

### s12 · 2.5 s

Her face, frontal, very close. A crease runs down the middle of her face, through one iris; the two halves slip a hair out of line. One tear follows the crease.

Not finished yet.

### s13 · 4.0 s

Wide, the whole office, her small in the centre. The room folds: walls, shelves, window, light swing in as flat panels, she folds with them, smaller each time, to one square.

Not finished yet.

### s14 · 2.75 s

The counter again, same frame as s01, calm evening light. A navy packet, brass button, red neckerchief tied as string. Tag: "don't unfold me". Between two folds a teal eye opens and looks up. Bell: one clear ding.

Not finished yet.

### s15 · 3.0 s

Pull back: every pigeonhole behind now holds a folded packet, hundreds, every cloth different, all tagged. One after another, eyes open in them. From below frame a hand (ours) reaches in and pinches the navy packet's corner.

Not finished yet.

### s16 · 1.5 s

Black. Title: FOLDED, one crease through the letters. The title folds shut along the crease. Cut.

Take `a`:

**`work/check1.png`** · picture, GPT Image 2.6 Sunburst, 3:2, 2K · only a reference for `work/shut1.png`  
Drawn from [`art/look/hook.png`](art/look/hook.png), [`art/man_flat.png`](art/man_flat.png).  

> A flat sheet of heavy wool coat cloth filling the entire picture edge to edge, seen perfectly straight from above with no perspective. It is exactly the cloth of the folded packet and of the man's coat in the reference images: mustard yellow with a dark brown window check, the brown stripes woven as small crosshatched dots, stripes dead straight, horizontal and vertical, evenly spaced, about ten checks across the picture. Fine hand-inked weave marks, small scratchy black ink strokes, a few areas of dense hatching. Luminous saturated golden-hour light over the whole cloth, amber highlights, no big shadows, evenly bright. Only cloth: no folds, no packet, no tag, no bell, no table, no person, no text.
>
> `STYLE`

**`work/hatch1.png`** · picture, GPT Image 2.6 Sunburst, 3:2, 2K  

> A flat sheet of plain white paper filled edge to edge with one even field of hand-drawn black ink hatching, as an anime ink artist fills a cast shadow: long parallel diagonal pen strokes from upper right to lower left at about 55 degrees, fine, scratchy, slightly uneven in weight and spacing, some strokes broken, a second sparse layer crossing at a shallow angle in places. Evenly dense over the whole picture, about half white and half black, fine enough that there are about ninety strokes across the picture width. Pure black ink on pure white only: no grey wash, no colour, no objects, no border, no text, no vignette.

**`work/open2.png`** · picture, GPT Image 2.6 Sunburst, 3:2, 2K  
Drawn from `work/guide_open.png`, [`art/look/hook.png`](art/look/hook.png).  

> The first reference image is an exact layout guide: six tall letters spelling FOLDED on pure black. Repaint exactly these six shapes, in exactly the same positions, sizes, angles, gaps and proportions, every corner on the same spot; do not space them out, do not round the corners.
>
> Each letter is a completely flat piece cut with a craft knife out of thin warm paper, like the paper tag in the second reference image: razor-sharp cut corners, flat like a cel, zero relief. Not embossed, not bevelled, not metal, not leather, no stitching, no rivets, no inner outline.
>
> Drawing: one fine scratchy black ink contour of varying weight exactly on the cut edge, slightly overshooting at a few corners; a narrow fringe of short dense hand-hatched ink strokes along the right-hand and bottom edges; paper fibres, two or three tiny ink flecks and a few worn pale scuffs. Colour: luminous flat pale gold paper, warm amber tint at the far left melting to pale cream-gold at the right, evenly lit, no shadow bands, no spotlight.
>
> The background is pure flat black #000000 right up to the ink line: no glow, no halo, no light on the background, no shadow, no table, no border, no other objects. The only written word is FOLDED, spelled F, O, L, D, E, D. No crease and no fold line on the letters.
>
> `STYLE`

**`work/shut1.png`** · picture, GPT Image 2.6 Sunburst, 3:2, 2K  
Drawn from `work/guide_shut.png`, `work/check1.png`, [`art/look/hook.png`](art/look/hook.png).  

> The first reference image is an exact layout guide: a row of six abstract flat cut-out shapes on pure black. Repaint exactly these shapes, in exactly the same positions, sizes, angles, gaps and proportions, every corner on the same spot.
>
> All the ochre shapes are completely flat pieces cut with a craft knife out of one sheet of the mustard yellow and dark brown window-check coat cloth in the second reference image (the check pattern runs straight on across all the shapes as if they were still one sheet: brown stripes dead straight, horizontal and vertical, woven as tiny crosshatched dots, small squares, about two stripes per shape). The one small cream block stays pale gold paper, lying just under the cloth beside it. Seen perfectly straight from above, zero relief, not embossed, not bevelled, no stitching.
>
> Drawing: one fine scratchy black ink contour of varying weight exactly on the cut edge; a narrow fringe of short dense hand-hatched ink strokes along the right-hand and bottom edges. The long straight top edge is a razor-sharp fold: a thin pale highlight runs along it, dead straight. Bright saturated golden-hour amber light, evenly lit.
>
> The background is pure flat black #000000 right up to the ink line: no glow, no halo, no light on the background, no shadow, no table, no border, no other objects, no text.
>
> `STYLE`

## Shared drawings

Faces, hands, eyes, packets and paper that any shot could use.

<details>
<summary><b>art/lib/clerk_faces</b>, 22 kept</summary>

Text that several prompts here share:

> `TEXT 1` identical size, position, crop, head angle, face outline, nose, ears, every lock of the fringe, every loose hair strand, bun, collar, brass buttons, vermilion neckerchief, identical amber light shapes and violet shadows, identical ink line weight and colours.
>
> `TEXT 2` It is the next drawing in an animation sequence, so it must overlay the first reference exactly. The head does not tilt, move, grow or shrink; the chin and jaw stay where they are. Irises stay TEAL blue-green with fine radial ink lines. ONLY the expression changes:

**`raw/tq_00.png`** · picture, GPT Image 2.6 Sunburst, 3:4, 2K, clear background  
Drawn from [`art/clerk_sheet.png`](art/clerk_sheet.png), [`art/look/clerk.png`](art/look/clerk.png).  

> Character animation cel for a TV anime: a cut-out drawing of ONE adult woman, the station clerk from the reference sheet (the exact same woman, age 26), isolated on a fully transparent background. Nothing at all behind her: no room, no colour, no glow, no paper, no cast shadow.
>
> FRAMING: three-quarter view, her head and shoulders turned toward the LEFT of the picture (toward the window and the sun), head upright, chin level, both eyes visible, far cheek contour clean, the low bun visible behind on the right side, her left ear (near side) partly visible behind loose strands. Head and shoulders: the crown of the hair is well inside the top of the picture with clear space above it, every loose strand of hair is inside the picture, head centred in the picture, eyes at 42 percent of the height, chin at 66 percent, high collar and vermilion neckerchief knot below it, shoulders running off the bottom edge.
>
> FACE: same face as the first reference: long elegant oval face, pale skin, narrow nose drawn with one fine line, large detailed TEAL blue-green irises with fine radial ink lines and a dark round pupil, tired lower lids with tiny ink hatching, thin dark brows, small pale lips. Expression: neutral and polite at the end of a long day, eyes open and calm, looking level out to the left of the picture, the way her face points, lips closed.
>
> HAIR AND COSTUME: black hair in a low bun, blunt fringe with separate pointed locks, many thin loose ink strands. Navy uniform with high collar edged in a thin cream line, one round brass button on each side of the collar, vermilion neckerchief tied in a small knot.
>
> LIGHT: low golden sun from the LEFT of the picture as in the second reference: it falls onto the front of her face: clean hard-edged amber light shapes on forehead, nose, cheek and chin, on the front of the neck and collar, thin glowing amber edges on the left hair strands, cool violet two-tone shadow with fine hand hatching on the near cheek, jaw and ear on the right, under the fringe and under the chin. Bright, luminous, saturated.
>
> Crisp clean edges all around the figure, ink strands sharply drawn. No text.
>
> `STYLE`

**`raw/front_00.png`** · picture, GPT Image 2.6 Sunburst, 3:4, 2K, clear background  
Drawn from [`art/clerk_sheet.png`](art/clerk_sheet.png), [`art/look/clerk.png`](art/look/clerk.png).  

> Character animation cel for a TV anime: a cut-out drawing of ONE adult woman, the station clerk from the reference sheet (the exact same woman, age 26), isolated on a fully transparent background. Nothing at all behind her: no room, no colour, no glow, no paper, no cast shadow.
>
> FRAMING: front view, head perfectly upright and square to us, not tilted, not turned, face symmetrical on the vertical centre line of the picture. Head and shoulders: the crown of the hair is well inside the top of the picture with clear space above it, every loose strand of hair is inside the picture, eyes at 42 percent of the height, chin at 66 percent, high collar and vermilion neckerchief knot below it, shoulders running off the bottom edge.
>
> FACE: same face as the first reference: long elegant oval face, pale skin, narrow nose drawn with one fine line, large detailed TEAL blue-green irises with fine radial ink lines and a dark round pupil, tired lower lids with tiny ink hatching, thin dark brows, small pale lips. Expression: neutral and polite at the end of a long day, eyes open and calm, looking straight into the camera, lips closed.
>
> HAIR AND COSTUME: black hair in a low bun, blunt fringe with separate pointed locks, many thin loose ink strands. Navy uniform with high collar edged in a thin cream line, one round brass button on each side of the collar, vermilion neckerchief tied in a small knot.
>
> LIGHT: low golden sun from the LEFT of the picture exactly like the second reference: a clean hard-edged amber light shape on the left cheek, side of the nose, left neck and left shoulder, thin glowing amber edges on the left hair strands, cool violet two-tone shadow with fine hand hatching on the right side of the face, under the fringe and under the chin. Bright, luminous, saturated.
>
> Crisp clean edges all around the figure, ink strands sharply drawn. No text.
>
> `STYLE`

**[`cels/front_07_eh.png`](art/lib/clerk_faces/cels/front_07_eh.png) (made from `raw/front_07_eh.png`)** · picture, GPT Image 2.6 Sunburst, 3:4, 2K, clear background  
Drawn from `raw/front_00.png`, [`art/clerk_sheet.png`](art/clerk_sheet.png).  

> Exactly the same drawing as the FIRST reference image, an animation cel of the same adult woman on a fully transparent background: `TEXT 1` `TEXT 2` she breathes a small startled Japanese 'eh...?': eyes open wide, whole irises visible with a thin line of white above and below, pupils half their size, brows raised, small mouth open in a flat narrow oval about as wide as her closed lips, dark violet inside, upper teeth just hinted. Nothing at all behind her: no room, no glow, no shadow. Restrained, elegant, precise anatomy, both eyes matching. No blood, no text.
>
> `STYLE`

**[`cels/tq_05_dread.png`](art/lib/clerk_faces/cels/tq_05_dread.png) (made from `raw/tq_05_dread.png`)** · picture, GPT Image 2.6 Sunburst, 3:4, 2K, clear background  
Drawn from `raw/tq_00.png`, [`art/clerk_sheet.png`](art/clerk_sheet.png).  

> Exactly the same drawing as the FIRST reference image, an animation cel of the same adult woman on a fully transparent background: `TEXT 1` `TEXT 2` she sees something impossible in the sky outside, up and to the left: eyes wide, whole irises visible and turned slightly up and left with a bright amber window glint in each, pupils small, brows lifted, lips parted, breath stopped. Nothing at all behind her: no room, no glow, no shadow. Restrained, elegant, precise anatomy, both eyes matching. No blood, no text.
>
> `STYLE`

**[`cels/front_05_notice.png`](art/lib/clerk_faces/cels/front_05_notice.png) (made from `raw/front_05_notice.png`)** · picture, GPT Image 2.6 Sunburst, 3:4, 2K, clear background  
Drawn from `raw/front_00.png`, [`art/clerk_sheet.png`](art/clerk_sheet.png).  

> Exactly the same drawing as the FIRST reference image, an animation cel of the same adult woman on a fully transparent background: `TEXT 1` `TEXT 2` she has just recognised something: she looks straight into the camera, upper lids raised a little so the whole iris is visible, pupils slightly smaller, inner ends of the brows lifted by a hair, lips just parted with a thin dark gap. Nothing at all behind her: no room, no glow, no shadow. Restrained, elegant, precise anatomy, both eyes matching. No blood, no text.
>
> `STYLE`

**[`cels/front_03_half.png`](art/lib/clerk_faces/cels/front_03_half.png) (made from `raw/front_03_half.png`)** · picture, GPT Image 2.6 Sunburst, 3:4, 2K, clear background  
Drawn from `raw/front_00.png`, [`art/clerk_sheet.png`](art/clerk_sheet.png).  

> Exactly the same drawing as the FIRST reference image, an animation cel of the same adult woman on a fully transparent background: `TEXT 1` `TEXT 2` the middle drawing of a slow blink: upper lids have come down so that only the lowest third of each iris is still visible as a narrow teal sliver under the thick lash line, lid skin drawn smooth above it, brows and lips unchanged. Nothing at all behind her: no room, no glow, no shadow. Restrained, elegant, precise anatomy, both eyes matching. No blood, no text.
>
> `STYLE`

**[`cels/front_06_glance.png`](art/lib/clerk_faces/cels/front_06_glance.png) (made from `raw/front_06_glance.png`)** · picture, GPT Image 2.6 Sunburst, 3:4, 2K, clear background  
Drawn from `raw/front_00.png`, [`art/clerk_sheet.png`](art/clerk_sheet.png).  

> Exactly the same drawing as the FIRST reference image, an animation cel of the same adult woman on a fully transparent background: `TEXT 1` `TEXT 2` head still, only the eyes glance sideways to the LEFT edge of the picture, toward the window: both irises moved to the left corners of the eyes with white visible on the right side of each, lids a little raised, brows drawn together in unease with one tiny ink crease between them, lips pressed closed. Nothing at all behind her: no room, no glow, no shadow. Restrained, elegant, precise anatomy, both eyes matching. No blood, no text.
>
> `STYLE`

**[`cels/tq_06_fright.png`](art/lib/clerk_faces/cels/tq_06_fright.png) (made from `raw/tq_06_fright.png`)** · picture, GPT Image 2.6 Sunburst, 3:4, 2K, clear background  
Drawn from `raw/tq_00.png`, [`art/clerk_sheet.png`](art/clerk_sheet.png).  

> Exactly the same drawing as the FIRST reference image, an animation cel of the same adult woman on a fully transparent background: `TEXT 1` `TEXT 2` the peak of silent terror, no scream: eyes open as wide as they can go, white all around, irises shrunk to about half their normal size, pupils a single tiny black POINT, dense nervous ink hatching under the eyes, brows high and drawn together, mouth open a little in a small still dark shape. Nothing at all behind her: no room, no glow, no shadow. Restrained, elegant, precise anatomy, both eyes matching. No blood, no text.
>
> `STYLE`

**[`cels/tq_03_tous.png`](art/lib/clerk_faces/cels/tq_03_tous.png) (made from `raw/tq_03_tous.png`)** · picture, GPT Image 2.6 Sunburst, 3:4, 2K, clear background  
Drawn from `raw/tq_00.png`, [`art/clerk_sheet.png`](art/clerk_sheet.png).  

> Exactly the same drawing as the FIRST reference image, an animation cel of the same adult woman on a fully transparent background: `TEXT 1` `TEXT 2` head still, only the eyes turn: both irises and pupils have moved to the RIGHT so that she looks straight at US, into the camera, out of the corners of her eyes, white visible on the left side of each iris, lids calm, lips closed. Nothing at all behind her: no room, no glow, no shadow. Restrained, elegant, precise anatomy, both eyes matching. No blood, no text.
>
> `STYLE`

**[`cels/front_08_wide.png`](art/lib/clerk_faces/cels/front_08_wide.png) (made from `raw/front_08_wide.png`)** · picture, GPT Image 2.6 Sunburst, 3:4, 2K, clear background  
Drawn from `raw/front_00.png`, [`art/clerk_sheet.png`](art/clerk_sheet.png).  

> Exactly the same drawing as the FIRST reference image, an animation cel of the same adult woman on a fully transparent background: `TEXT 1` `TEXT 2` eyes stretched wide open in dawning fear, staring straight into the camera: white visible all around the irises, irises a little smaller, pupils shrunk to small dots, lids drawn with thin tense ink lines and extra fine hatching below, brows lifted and tense, lips parted slightly, breath held. Nothing at all behind her: no room, no glow, no shadow. Restrained, elegant, precise anatomy, both eyes matching. No blood, no text.
>
> `STYLE`

**[`cels/front_10_panic.png`](art/lib/clerk_faces/cels/front_10_panic.png) (made from `raw/front_10_panic.png`)** · picture, GPT Image 2.6 Sunburst, 3:4, 2K, clear background  
Drawn from `raw/front_00.png`, [`art/clerk_sheet.png`](art/clerk_sheet.png).  

> Exactly the same drawing as the FIRST reference image, an animation cel of the same adult woman on a fully transparent background: `TEXT 1` `TEXT 2` frantic concentration: she is trying to do something with her hands very fast and failing; wide eyes looking DOWN at the counter just below the picture, small pupils, brows steeply knotted upward in the middle, clenched upper and lower teeth visible between tight parted lips, two small beads of sweat on temple and cheek drawn as clean ink cel shapes. Nothing at all behind her: no room, no glow, no shadow. Restrained, elegant, precise anatomy, both eyes matching. No blood, no text.
>
> `STYLE`

**[`cels/front_04_shut.png`](art/lib/clerk_faces/cels/front_04_shut.png) (made from `raw/front_04_shut.png`)** · picture, GPT Image 2.6 Sunburst, 3:4, 2K, clear background  
Drawn from `raw/front_00.png`, [`art/clerk_sheet.png`](art/clerk_sheet.png).  

> Exactly the same drawing as the FIRST reference image, an animation cel of the same adult woman on a fully transparent background: `TEXT 1` `TEXT 2` both eyes gently CLOSED: smooth pale upper lids fully down, one thick dark downward-curved lash line per eye with fine lashes, a thin lid fold line above, brows and closed lips unchanged and calm. Nothing at all behind her: no room, no glow, no shadow. Restrained, elegant, precise anatomy, both eyes matching. No blood, no text.
>
> `STYLE`

**[`cels/tq_02_down.png`](art/lib/clerk_faces/cels/tq_02_down.png) (made from `raw/tq_02_down.png`)** · picture, GPT Image 2.6 Sunburst, 3:4, 2K, clear background  
Drawn from `raw/tq_00.png`, [`art/clerk_sheet.png`](art/clerk_sheet.png).  

> Exactly the same drawing as the FIRST reference image, an animation cel of the same adult woman on a fully transparent background: `TEXT 1` `TEXT 2` both eyes look down at something small on the counter below left: upper lids lowered more than half way with thick dark lash lines, irises low and partly covered by the lids, brows relaxed, lips closed. Nothing at all behind her: no room, no glow, no shadow. Restrained, elegant, precise anatomy, both eyes matching. No blood, no text.
>
> `STYLE`

**[`cels/front_12_smile.png`](art/lib/clerk_faces/cels/front_12_smile.png) (made from `raw/front_12_smile.png`)** · picture, GPT Image 2.6 Sunburst, 3:4, 2K, clear background  
Drawn from `raw/front_00.png`, [`art/clerk_sheet.png`](art/clerk_sheet.png).  

> Exactly the same drawing as the FIRST reference image, an animation cel of the same adult woman on a fully transparent background: `TEXT 1` `TEXT 2` her polite customer-service smile, and it is wrong: lips closed and curved up small and perfectly symmetrical, cheeks calm, while the eyes do not smile at all: wide, unblinking, empty, the irises flat teal without any highlight, pupils small dots, looking straight into the camera, brows perfectly relaxed. Nothing at all behind her: no room, no glow, no shadow. Restrained, elegant, precise anatomy, both eyes matching. No blood, no text.
>
> `STYLE`

**[`cels/front_09_fright.png`](art/lib/clerk_faces/cels/front_09_fright.png) (made from `raw/front_09_fright.png`)** · picture, GPT Image 2.6 Sunburst, 3:4, 2K, clear background  
Drawn from `raw/front_00.png`, [`art/clerk_sheet.png`](art/clerk_sheet.png).  

> Exactly the same drawing as the FIRST reference image, an animation cel of the same adult woman on a fully transparent background: `TEXT 1` `TEXT 2` the peak of silent terror, no scream: eyes open as wide as they can go and round, white all around, irises shrunk to about half their normal diameter and pale teal, pupils shrunk to a single tiny black POINT in the centre, dense nervous ink hatching under the eyes, brows high and drawn together, mouth open a little in a small still dark shape, face a shade paler. Nothing at all behind her: no room, no glow, no shadow. Restrained, elegant, precise anatomy, both eyes matching. No blood, no text.
>
> `STYLE`

**[`cels/front_02_down.png`](art/lib/clerk_faces/cels/front_02_down.png) (made from `raw/front_02_down.png`)** · picture, GPT Image 2.6 Sunburst, 3:4, 2K, clear background  
Drawn from `raw/front_00.png`, [`art/clerk_sheet.png`](art/clerk_sheet.png).  

> Exactly the same drawing as the FIRST reference image, an animation cel of the same adult woman on a fully transparent background: `TEXT 1` `TEXT 2` both eyes look straight DOWN at something small lying on a counter just below the picture: upper lids lowered a little more than half way with their dark lash line following, the irises sit low, lower part hidden by the lower lid, pupils looking down, brows relaxed, lips closed. Nothing at all behind her: no room, no glow, no shadow. Restrained, elegant, precise anatomy, both eyes matching. No blood, no text.
>
> `STYLE`

**[`cels/tq_04_shut.png`](art/lib/clerk_faces/cels/tq_04_shut.png) (made from `raw/tq_04_shut.png`)** · picture, GPT Image 2.6 Sunburst, 3:4, 2K, clear background  
Drawn from `raw/tq_00.png`, [`art/clerk_sheet.png`](art/clerk_sheet.png).  

> Exactly the same drawing as the FIRST reference image, an animation cel of the same adult woman on a fully transparent background: `TEXT 1` `TEXT 2` both eyes gently CLOSED: smooth pale lids fully down, one thick dark downward-curved lash line per eye with fine lashes, a thin lid fold above, brows and lips unchanged and calm. Nothing at all behind her: no room, no glow, no shadow. Restrained, elegant, precise anatomy, both eyes matching. No blood, no text.
>
> `STYLE`

**[`cels/front_11_tear.png`](art/lib/clerk_faces/cels/front_11_tear.png) (made from `raw/front_11_tear.png`)** · picture, GPT Image 2.6 Sunburst, 3:4, 2K, clear background  
Drawn from `raw/front_00.png`, [`art/clerk_sheet.png`](art/clerk_sheet.png).  

> Exactly the same drawing as the FIRST reference image, an animation cel of the same adult woman on a fully transparent background: `TEXT 1` `TEXT 2` completely still, looking straight into the camera, eyes a little wide and brimming: a bright rim of water along both lower lids with small amber highlights, one single clear tear drawn as a clean cel shape running straight down the cheek from the inner corner of her eye on the RIGHT side of the picture, brows lifted at the inner ends, lips closed and trembling with one tiny ink crease at the corner. Nothing at all behind her: no room, no glow, no shadow. Restrained, elegant, precise anatomy, both eyes matching. No blood, no text.
>
> `STYLE`

**`raw/front_10_panic_b.png`** · picture, GPT Image 2.6 Sunburst, 3:4, 2K, clear background  
Drawn from `raw/front_00.png`, [`art/clerk_sheet.png`](art/clerk_sheet.png).  

> Exactly the same drawing as the FIRST reference image, an animation cel of the same adult woman on a fully transparent background: `TEXT 1` `TEXT 2` frightened, close to tears, hurrying with her hands out of the picture: eyes wide and round, looking DOWN at the counter just below the picture, irises low with white visible above them, small pupils. BROWS: worried and frightened, never angry: the INNER ends (next to the nose) are pulled UP and the outer ends slope DOWN, like this: / \\, with one tiny ink crease between them. Mouth slightly open in a short unsteady breath, soft lips, only the edge of the upper teeth visible, no clenched teeth, no snarl. Two small beads of sweat on the cheek on the right side of the picture, drawn as clean ink cel shapes. She looks scared and desperate, not aggressive. Nothing at all behind her: no room, no glow, no shadow. Restrained, elegant, precise anatomy, both eyes matching. No blood, no text.
>
> `STYLE`

**`raw/front_06_glance_b.png`** · picture, GPT Image 2.6 Sunburst, 3:4, 2K, clear background  
Drawn from `raw/front_00.png`, [`art/clerk_sheet.png`](art/clerk_sheet.png).  

> Exactly the same drawing as the FIRST reference image, an animation cel of the same adult woman on a fully transparent background: `TEXT 1` `TEXT 2` head still, only the eyes glance sideways to the LEFT edge of the picture, toward the window, because she heard something there: both irises moved to the left corners of the eyes, full teal iris visible, white visible on the right side of each, upper lids raised round and soft. BROWS: worried and frightened, never angry: the INNER ends (next to the nose) are pulled UP and the outer ends slope DOWN, like this: / \\, with one tiny ink crease between them. Lips closed, a little tense. She looks uneasy and vulnerable. Nothing at all behind her: no room, no glow, no shadow. Restrained, elegant, precise anatomy, both eyes matching. No blood, no text.
>
> `STYLE`

**[`cels/front_13_fright_hair.png`](art/lib/clerk_faces/cels/front_13_fright_hair.png) (made from `raw/front_13_fright_hair.png`)** · picture, GPT Image 2.6 Sunburst, 3:4, 2K, clear background  
Drawn from `raw/front_00.png`, [`art/clerk_sheet.png`](art/clerk_sheet.png).  

> Exactly the same drawing as the FIRST reference image, an animation cel of the same adult woman on a fully transparent background: identical size, position, crop, head angle, face outline, nose, ears, bun, collar, brass buttons, vermilion neckerchief, identical amber light shapes and violet shadows, identical ink line weight and colours. `TEXT 2` the peak of silent terror, no scream: eyes open as wide as they can go and round, white all around, irises shrunk to about half their normal diameter and pale teal, pupils a single tiny black POINT, dense nervous ink hatching under the eyes, inner ends of the brows pulled up, mouth open a little in a small still dark shape. AND the hair reacts as if all the air was suddenly pulled down and toward us: the fringe locks lift and spread apart from the forehead, the long loose strands at both sides float up and outward in long clean separate ink curves, amber-lit on the left. All strands stay inside the picture. Head, bun and costume do not move. Nothing at all behind her: no room, no glow, no shadow. Restrained, elegant, precise anatomy, both eyes matching. No blood, no text.
>
> `STYLE`

**`raw/front_09_fright_b.png`** · picture, GPT Image 2.6 Sunburst, 3:4, 2K, clear background  
Drawn from `raw/front_00.png`, [`art/clerk_sheet.png`](art/clerk_sheet.png).  

> Exactly the same drawing as the FIRST reference image, an animation cel of the same adult woman on a fully transparent background: `TEXT 1` `TEXT 2` the peak of silent terror, no scream: eyes open as wide as they can go and round, white all around, irises shrunk to about half their normal diameter and pale teal, pupils a single tiny black POINT, dense nervous ink hatching under the eyes, inner ends of the brows pulled up, mouth open a little in a small still dark shape. Skin colour, amber light and violet shadow on the face stay exactly as in the first reference, not paler. Nothing at all behind her: no room, no glow, no shadow. Restrained, elegant, precise anatomy, both eyes matching. No blood, no text.
>
> `STYLE`

</details>

<details>
<summary><b>art/lib/eyes</b>, 10 kept</summary>

Text that several prompts here share:

> `TEXT 1` Framing, exact, identical to the first reference image (use it ONLY for framing, drawing style and light, not for the person): the centre of the iris sits in the exact centre of the frame width and at 45 % of its height. The eye, corner to corner, spans 76 % of the frame width and lies perfectly horizontal, seen frontal and level. The outer corner is on the left and has NO pink tear duct, just a clean pointed corner; the inner corner with one small pink tear duct is on the right.
>
> `TEXT 2` Iris drawn with dozens of fine radial ink strokes, darker ring at the edge, round black pupil of medium size in the exact centre of the iris, one small clean warm highlight at the upper left. The eye looks straight into the camera, quiet and polite, a little too still.
>
> `TEXT 3` low amber sun from the left, a clean-edged band of saturated gold over the outer part of the lid, temple and cheek; cool violet flat shadow shapes on the nose side. Bright, luminous, saturated picture. Flat cel colour with fine paper grain and ink hatching, not airbrushed. No text, no letters, no symbols, no hands, no second eye, no tears.

**[`her_calm_open.png`](art/lib/eyes/her_calm_open.png) (made from `work/her_calm_open.png`)** · picture, GPT Image 2.6 Sunburst, 9:16, 2K  
Drawn from `work/ref/clerk_front.png`, [`art/clerk_sheet.png`](art/clerk_sheet.png), [`art/look/clerk.png`](art/look/clerk.png).  

> Extreme close-up of ONE eye, vertical frame, frontal and perfectly level. The woman of the first reference images (the clerk, an adult of 26): her eye on the LEFT side of the picture. Only this one eye is in the frame.
>
> Framing, exact: the centre of the iris sits in the exact centre of the frame's width and at 45 % of its height. The eye, corner to corner, spans 76 % of the frame width and lies perfectly horizontal. The outer corner is on the left, the inner corner with the small pink tear duct is on the right. Above: the smooth upper eyelid with its double-lid fold, then the thin dark eyebrow, then the tips of her blunt black fringe hanging in from the top edge as separate scratchy ink strands. On the right edge: the start of the bridge of her nose. Below: pale smooth cheek filling the rest of the frame.
>
> The eye is open and calm, tired, heavy upper lid just touching the top of the iris; short straight ink lower lashes; fine hatched violet shadow under the eye, exactly like the reference sheet. Iris teal blue-green, drawn with dozens of fine radial ink strokes, darker ring at the edge, round black pupil of medium size in the exact centre of the iris, one small clean warm window-shaped highlight at the upper left of the iris. She looks straight into the camera.
>
> Light: low amber sun from the left, a clean-edged band of saturated gold on the outer part of the lid, temple and cheek; cool violet flat shadow shapes on the nose side. Bright, luminous picture. Skin is flat cel colour with fine paper grain and ink hatching, not airbrushed.
>
> No text, no tag, no hands, no second eye, no tears.
>
> `STYLE`

**[`his_flat_open.png`](art/lib/eyes/his_flat_open.png) (made from `work/his_flat_open.png`)** · picture, GPT Image 2.6 Sunburst, 9:16, 2K  
Drawn from `work/ref/man_front.png`, [`art/man_sheet.png`](art/man_sheet.png), `work/ref/man_flat_eye.png`, [`art/man_flat.png`](art/man_flat.png).  

> Extreme close-up of ONE eye, vertical frame, seen straight from above: the face of the man in the reference images (adult, 35), who has been unfolded and lies FLAT as a sheet of paper, exactly like the third reference: his skin is a flat printed sheet with a grid of dead-straight, razor-sharp fold creases, each crease a hairline highlight beside a hairline shadow. His eye on the LEFT side of the picture. Only this one eye is in the frame.
>
> Framing, exact: the centre of the iris sits in the exact centre of the frame's width and at 45 % of its height. The eye, corner to corner, spans 76 % of the frame width and lies perfectly horizontal. The outer corner is on the left, the inner corner with the tear duct is on the right. Around it one big perfectly round thin wire spectacle rim, flat, whose circle reaches almost to both side edges of the frame, with one crisp diagonal pale glare band across the lower left of the lens, not touching the iris. Above: heavy eyelid, thin worried brown eyebrow, tips of wavy brown hair from the top edge. On the right edge: the bridge of the nose and the spectacle bridge. Below: hollow cheek with ink hatching. Exactly two creases: one dead-straight vertical crease running the full height of the frame to the left of the iris, crossing the rim and the cheek, and one dead-straight horizontal crease across the full width of the cheek below the rim. No crease touches the iris.
>
> The eye is wide open, white all round the iris; tired wrinkles and fine hatched violet bags under it. Iris grey, drawn with dozens of fine radial ink strokes, darker ring at the edge, round black pupil of medium size in the exact centre of the iris. He looks straight into the camera.
>
> Light: low amber sun from the left, a clean-edged band of saturated gold over the outer part of the lid and cheek; cool violet flat shadow shapes on the nose side. Bright, luminous picture. Flat cel colour with fine paper grain, not airbrushed.
>
> No text, no hands, no second eye, no wood table visible.
>
> `STYLE`

**[`her_wide_open.png`](art/lib/eyes/her_wide_open.png) (made from `work/her_wide_open.png`)** · picture, GPT Image 2.6 Sunburst, 9:16, 2K  
Drawn from `work/her_calm_open.png`, `work/ref/clerk_wide.png`, [`art/clerk_sheet.png`](art/clerk_sheet.png).  

> Redraw the first reference image as the next key drawing of the same animation cut: exactly the same frame, same size, same position, same hair, same eyebrow place, same skin, same light, same corners of the eye. Only the eye itself changes: it is now WIDE open in silent terror. The upper lid is pulled up high, showing clean white all the way round the iris, above and below it. The iris has kept its centre in exactly the same place and is a little smaller, about 75 % of its old width, a complete circle; the pupil has shrunk to a tiny hard black point in its exact centre. Iris still teal blue-green with dozens of fine radial ink strokes and a dark ring, same small window-shaped highlight at the upper left. The lid fold is stretched thin, upper lashes stand up and separate, a few very fine red-violet ink lines at the inner corner of the white, thin tension lines under the lower lid. The second reference shows her expression and how the white looks. She looks straight into the camera. No tears, no text, no second eye.
>
> `STYLE`

**[`straw_open.png`](art/lib/eyes/straw_open.png) (made from `work/straw_open.png`)** · picture, GPT Image 2.6 Sunburst, 9:16, 2K  
Drawn from `work/her_calm_open.png`, `work/ref/c5_straw.png`, [`art/bg_platform.png`](art/bg_platform.png).  

> Extreme close-up of ONE eye, vertical frame. The person is the farmer of the second reference image: about 55, sun-browned weathered skin, wide woven straw hat, long dark untidy hair.
>
> `TEXT 1` Only this one eye is in the frame. The right edge of the frame is the start of the bridge of the nose.
>
> His eye is open, slightly squinting, deep crow's feet and creases in tanned skin, rough bushy eyebrow with a few grey hairs, sparse lashes. Iris light amber hazel, glowing in the sun. Across the top edge of the frame: the woven straw brim, its weave drawn clearly; sunlight falls through the weave as a small regular pattern of golden dots and violet shadow over the brow and lid. Below: weathered cheek with stubble as short ink ticks.
>
> `TEXT 2`
>
> Light: `TEXT 3`
>
> `STYLE`

**[`suit_open.png`](art/lib/eyes/suit_open.png) (made from `work/suit_open.png`)** · picture, GPT Image 2.6 Sunburst, 9:16, 2K  
Drawn from `work/her_calm_open.png`, `work/ref/c2_suit.png`, [`art/bg_platform.png`](art/bg_platform.png).  

> Extreme close-up of ONE eye, vertical frame. The person is the tall office worker of the second reference image: about 45, gaunt, messy black-brown hair, thin round wire spectacles.
>
> `TEXT 1` Only this one eye is in the frame. The right edge of the frame is the start of the bridge of the nose.
>
> His eye is open, exhausted, heavy lid with two folds, dark hatched violet bags below, short lashes, straight dark eyebrow pinched towards the nose. Iris dark umber brown. A thin round wire spectacle rim circles the eye, reaching nearly to both side edges, the clear lens without glare over the eye. From the top edge: loose black-brown strands of hair. Below: hollow cheek with ink hatching and one long line.
>
> `TEXT 2`
>
> Light: `TEXT 3`
>
> `STYLE`

**[`old_open.png`](art/lib/eyes/old_open.png) (made from `work/old_open.png`)** · picture, GPT Image 2.6 Sunburst, 9:16, 2K  
Drawn from `work/her_calm_open.png`, `work/ref/c1_old.png`, [`art/bg_platform.png`](art/bg_platform.png).  

> Extreme close-up of ONE eye, vertical frame. The person is the old woman of the second reference image: about 75, silver-grey wavy hair, plum crocheted cloche hat.
>
> `TEXT 1` Only this one eye is in the frame. The right edge of the frame is the start of the bridge of the nose.
>
> Her eye is open under a soft, heavy, drooping lid; dozens of fine precise wrinkles: crow's feet fanning out from the outer corner, folds and bags below, all as thin confident ink lines; sparse short lashes; thin grey eyebrow. Iris pale grey-brown with a faint milky ring. Along the top edge of the frame: the plum crocheted brim of the hat, its stitches visible, and a few silver strands of hair falling in from the left. Below: thin wrinkled cheek.
>
> `TEXT 2`
>
> Light: `TEXT 3`
>
> `STYLE`

**[`girl_open.png`](art/lib/eyes/girl_open.png) (made from `work/girl_open.png`)** · picture, GPT Image 2.6 Sunburst, 9:16, 2K  
Drawn from `work/her_calm_open.png`, `work/ref/c3_girl.png`, [`art/bg_platform.png`](art/bg_platform.png).  

> Extreme close-up of ONE eye, vertical frame. The person is the young woman of the second reference image: about 28, dark brown curly hair, soft face, elegant.
>
> `TEXT 1` Only this one eye is in the frame. The right edge of the frame is the start of the bridge of the nose.
>
> Her eye is large, wide open and almond shaped, long separate curved upper lashes, delicate lower lashes, clear double-lid fold, a soft fine dark eyebrow. Iris deep warm chestnut brown. From the top edge and down the left side: loose dark brown CURLS, drawn as springy ink strands, some lit gold. Below: smooth clear cheek with a faint blush drawn as a few short hatch lines, and two tiny freckles.
>
> `TEXT 2`
>
> Light: `TEXT 3`
>
> `STYLE`

**[`his_window_open.png`](art/lib/eyes/his_window_open.png) (made from `work/his_window_open.png`)** · picture, GPT Image 2.6 Sunburst, 9:16, 2K  
Drawn from `work/his_flat_open.png`, [`art/man_sheet.png`](art/man_sheet.png).  

> Redraw the first reference image as the next key drawing of the same animation cut: exactly the same frame, same size, same position, same spectacle rim, same glare band, same hair, eyebrow, nose, same two creases, same light, same corners and lids of the eye. Only the iris moves: the eye has rolled as far as it can to the LEFT, towards a window outside the frame. The whole grey iris with its pupil now sits against the left (outer) corner of the white, its left edge just hidden behind the outer lids; the rest of the eyeball to the right is empty clean white with three very fine violet-red ink lines. The lids are open just as wide, the lower lid a little more tense. The pupil is smaller, a small hard black dot. The outer (left) corner of the eye is a clean pointed corner with NO pink tear duct; only the inner right corner has one. The iris still has dozens of fine radial ink strokes and a dark ring. The skin stays a flat printed sheet of paper. No text, no second eye.
>
> `STYLE`

**[`post_open.png`](art/lib/eyes/post_open.png) (made from `work/post_open.png`)** · picture, GPT Image 2.6 Sunburst, 9:16, 2K  
Drawn from `work/her_calm_open.png`, `work/ref/c4_post.png`, [`art/bg_platform.png`](art/bg_platform.png).  

> Extreme close-up of ONE eye, vertical frame. The person is the young postman of the second reference image: about 30, neat short black hair, navy uniform cap with a dark red band and a black peak.
>
> `TEXT 1` Only this one eye is in the frame. The right edge of the frame is the start of the bridge of the nose.
>
> His eye is open, long and narrow, clean single fold, serious; straight thick black eyebrow; short lashes; one tiny mole under the outer corner. Iris dark slate blue-black. Across the top edge of the frame: the glossy black curved peak of the cap with a thin gold cord, a slice of dark red band above it, no badge visible; the peak throws a clean curved violet shadow across the brow and upper lid. Below: smooth young cheek.
>
> `TEXT 2`
>
> Light: `TEXT 3`
>
> `STYLE`

**`work/corner_fix.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 2K  
Drawn from `work/ref/corner_three.png`, `work/his_window_shut_c.png` (saved again since).  

> The first reference image is a sheet of three panels stacked edge to edge, each a very close crop of the OUTER (left) corner of the same drawn eye: open in the top panel, half shut in the middle, shut in the bottom panel. A thin wire spectacle rim runs down the left side and one straight vertical fold crease runs down the right part of each panel.
>
> Redraw the sheet with everything at exactly the same size, place, colour and ink line, and correct one anatomical mistake only: at the outer corner there must be NO pink tear duct, no pink fleshy bead and no loop. The upper lid line and the lower lid line simply run together into one clean, sharp, dark ink point, and the clean cream-white of the eyeball with its violet hatching continues right into that point (top and middle panels). In the bottom panel the single lash line just tapers to a sharp point at the left. Everything else unchanged: rim, crease, hatching, lashes, gold light, paper grain. No text, no border, no gutter.
>
> `STYLE`

</details>

<details>
<summary><b>art/lib/hair</b>, 2 kept</summary>

**[`look_clean.png`](art/lib/hair/look_clean.png) (made from `raw/clean_look.png`)** · picture, GPT Image 2.6 Sunburst, 9:16, 2K  
Drawn from [`art/look/clerk.png`](art/look/clerk.png), [`art/clerk_sheet.png`](art/clerk_sheet.png).  

> Exactly the same frame as the first reference image, pixel for pixel: same camera, same crop, same woman, same tilted head, same face, same teal eyes, same uniform, neckerchief, bell, counter, shelves, poster, window and light. Only ONE thing changes: every thin loose flyaway strand of hair is gone. Her hair is now neatly combed and pinned: the full mass of black hair with its golden rim light on the left keeps exactly the same silhouette and the blunt fringe is unchanged, but no single stray hairs float outside the silhouette, none hang down over her cheek, ear, neck, collar, shoulders or jacket, none cross the shelves or the wall behind her. Where strands used to be, the uniform, collar, neck, ear, shelves and wall are painted in cleanly, continuing the same ink lines and colours.
>
> `STYLE`

**[`front_clean.png`](art/lib/hair/front_clean.png) (made from `raw/clean_front.png`)** · picture, GPT Image 2.6 Sunburst, 3:4, 2K, clear background  
Drawn from `art/lib/clerk_faces/raw/front_00.png`.  

> Exactly the same cut-out drawing as the reference image, pixel for pixel, on a fully transparent background: same crop, same size and position, same woman, same face, same teal eyes, same expression, same collar, buttons, neckerchief, shoulders and light. Only ONE thing changes: every thin loose flyaway strand of hair is gone. Her hair is neatly combed and pinned: the full mass of black hair with its golden rim light on the left keeps exactly the same silhouette, the blunt fringe is unchanged, the low bun stays, but no single stray hairs float outside the silhouette and none hang down over her cheeks, ears, neck, collar, shoulders or jacket. Where strands used to be, the skin, ears, neck, collar and uniform are painted in cleanly, continuing the same ink lines and colours.
>
> `STYLE`

</details>

<details>
<summary><b>art/lib/hands</b>, 20 kept</summary>

Text that several prompts here share:

> `TEXT 1` A single cut-out drawing for an animation layer: ONLY the arm and hand, nothing else in the picture. Fully transparent empty background: no table, no cast shadow, no glow, no paper, no frame, no text. The drawing fills most of the tall frame but the whole hand with every fingertip stays inside with a margin.
>
> `TEXT 2` The forearm enters from the TOP RIGHT edge of the picture and points down and to the left; the fingers point DOWN towards the bottom of the picture. Seen from above, we see the BACK of the hand; the thumb is on the LEFT side of the picture.
>
> `TEXT 3` The hand of a slender 26-year-old woman, a station clerk: elegant long fingers, slim wrist, short natural unpainted nails, pale peach skin. Exactly four fingers and one thumb, correct joints and lengths, no extra or fused fingers.
>
> `TEXT 4` Light: low golden sun from the upper LEFT. Clean amber-gold light shape on the left-facing planes, pale peach skin, and flat cool violet shadow shapes with fine black hatching on the right-facing planes. Bright and luminous, never muddy. Crisp unbroken black ink outline all the way round the silhouette. Same drawing hand, line weight, skin colour and shading as the references.
>
> `TEXT 5` The hand of a gaunt 35-year-old man who is a PERFECTLY FLAT sheet, cut exactly along his own outline like a paper doll, drawn with the same ink lines and skin as the man in the reference. Long bony elegant fingers, one thumb and four fingers, correct lengths. The whole flat sheet carries a regular grid of dead-straight thin pale crease lines, horizontal and vertical, exactly like the creases in the flat man reference, running straight across skin and sleeve alike. A very thin pale cut-paper edge rims the silhouette. No thickness, no bulging volume. Sleeve end: mustard yellow wool coat with a brown window check, and a narrow strip of white shirt cuff.
>
> `TEXT 6` A thin vermilion red cord is tied round this wrist, exactly at the narrowest place, with one small bow knot and two short loose ends, exactly like the wrist drawing at the bottom of the character sheet.
>
> `TEXT 7` Her RIGHT hand. The forearm enters from the TOP LEFT edge of the picture and points down and to the right; the fingers point DOWN towards the bottom of the picture. Seen from above, we see the BACK of the hand; the thumb is on the RIGHT side of the picture.
>
> `TEXT 8` VERY IMPORTANT, the sun is on the LEFT side of the picture: the LEFT outline of the sleeve, forearm, hand and of every single finger carries the amber-gold light shape; the RIGHT side of the sleeve, forearm, hand and of every finger is in flat violet hatched shadow. Never the other way round.

**[`L01_rest.png`](art/lib/hands/L01_rest.png) (made from `raw/L01_rest.png`)** · picture, GPT Image 2.6 Sunburst, 9:16, 2K, clear background  
Drawn from [`art/clerk_sheet.png`](art/clerk_sheet.png), [`art/look/clerk.png`](art/look/clerk.png).  

> `TEXT 1` Her LEFT hand. `TEXT 2` Pose: the hand rests lightly, palm down on an invisible table, relaxed, fingers gently spread and softly curved, a quiet careful hand. A thin vermilion red cord is tied round this wrist, just past the cuff, with one small bow knot and two short loose ends, exactly like the wrist drawing at the bottom of the character sheet. `TEXT 3` Snug navy blue wool uniform sleeve with a plain narrow turned cuff, no buttons, no stripes. `TEXT 4` `STYLE` For this cut-out the background is left completely empty and transparent.

**[`M01_open.png`](art/lib/hands/M01_open.png) (made from `raw/M01_open.png`)** · picture, GPT Image 2.6 Sunburst, 9:16, 2K, clear background  
Drawn from [`art/man_flat.png`](art/man_flat.png), [`art/man_sheet.png`](art/man_sheet.png).  

> `TEXT 1` His LEFT hand, PALM side to us, seen straight on: forearm enters from the BOTTOM edge, fingers point straight UP, fingers straight and slightly apart, thumb on the LEFT side of the picture, held a little away from the palm. Drawn palm lines, no nails visible because this is the palm side. Sleeve at the bottom. `TEXT 5` `TEXT 4` `STYLE` For this cut-out the background is left completely empty and transparent.

**[`L04_press.png`](art/lib/hands/L04_press.png) (made from `raw/L04_press.png`)** · picture, GPT Image 2.6 Sunburst, 9:16, 2K, clear background  
Drawn from `raw/L01_rest.png`, [`art/clerk_sheet.png`](art/clerk_sheet.png), [`art/look/clerk.png`](art/look/clerk.png).  

> `TEXT 1` The first reference is the finished drawing of the SAME hand from the same set: keep its proportions, skin, sleeve, ink and light exactly, only the pose is new. Her LEFT hand. `TEXT 2` Pose: pressing a crease flat: the four fingers straight, held close together side by side, laid flat and pressing down firmly, first finger joints slightly bent back from the pressure, thumb stretched out to the side. A thin vermilion red cord is tied round this wrist, just past the cuff, with one small bow knot and two short loose ends, exactly like the wrist drawing at the bottom of the character sheet. `TEXT 3` Snug navy blue wool uniform sleeve with a plain narrow turned cuff, no buttons, no stripes. `TEXT 4` `STYLE` For this cut-out the background is left completely empty and transparent.

**[`L02_pinch.png`](art/lib/hands/L02_pinch.png) (made from `raw/L02_pinch.png`)** · picture, GPT Image 2.6 Sunburst, 9:16, 2K, clear background  
Drawn from `raw/L01_rest.png`, [`art/clerk_sheet.png`](art/clerk_sheet.png), [`art/look/clerk.png`](art/look/clerk.png).  

> `TEXT 1` The first reference is the finished drawing of the SAME hand from the same set: keep its proportions, skin, sleeve, ink and light exactly, only the pose is new. Her LEFT hand. `TEXT 2` Pose: a precise, careful pinch: the pads of the thumb and the index finger almost touch at their tips, as if holding the edge of one thin sheet between them (nothing is drawn there, leave a hairline gap); middle, ring and little finger relaxed, gently curled in a graceful fan behind. A thin vermilion red cord is tied round this wrist, just past the cuff, with one small bow knot and two short loose ends, exactly like the wrist drawing at the bottom of the character sheet. `TEXT 3` Snug navy blue wool uniform sleeve with a plain narrow turned cuff, no buttons, no stripes. `TEXT 4` `STYLE` For this cut-out the background is left completely empty and transparent.

**[`L03_lift.png`](art/lib/hands/L03_lift.png) (made from `raw/L03_lift.png`)** · picture, GPT Image 2.6 Sunburst, 9:16, 2K, clear background  
Drawn from `raw/L01_rest.png`, [`art/clerk_sheet.png`](art/clerk_sheet.png), [`art/look/clerk.png`](art/look/clerk.png).  

> `TEXT 1` The first reference is the finished drawing of the SAME hand from the same set: keep its proportions, skin, sleeve, ink and light exactly, only the pose is new. Her LEFT hand. `TEXT 2` Pose: the index finger is extended alone, long and straight, its fingertip and nail hooked slightly upward as if lifting the edge of a flap from below; thumb held close beside it, not touching; middle, ring and little finger loosely curled back under the hand. A thin vermilion red cord is tied round this wrist, just past the cuff, with one small bow knot and two short loose ends, exactly like the wrist drawing at the bottom of the character sheet. `TEXT 3` Snug navy blue wool uniform sleeve with a plain narrow turned cuff, no buttons, no stripes. `TEXT 4` `STYLE` For this cut-out the background is left completely empty and transparent.

**[`L05_claw.png`](art/lib/hands/L05_claw.png) (made from `raw/L05_claw.png`)** · picture, GPT Image 2.6 Sunburst, 9:16, 2K, clear background  
Drawn from `raw/L01_rest.png`, [`art/clerk_sheet.png`](art/clerk_sheet.png), [`art/look/clerk.png`](art/look/clerk.png).  

> `TEXT 1` The first reference is the finished drawing of the SAME hand from the same set: keep its proportions, skin, sleeve, ink and light exactly, only the pose is new. Her LEFT hand. `TEXT 2` Pose: frantic and tense: all five fingers spread wide and bent like a rake, fingertips digging down, tendons standing out on the back of the hand, knuckles sharp. Panic, but still an elegant exact hand. A thin vermilion red cord is tied round this wrist, just past the cuff, with one small bow knot and two short loose ends, exactly like the wrist drawing at the bottom of the character sheet. `TEXT 3` Snug navy blue wool uniform sleeve with a plain narrow turned cuff, no buttons, no stripes. `TEXT 4` `STYLE` For this cut-out the background is left completely empty and transparent.

**[`L06_raised_back.png`](art/lib/hands/L06_raised_back.png) (made from `raw/L06_raised_back.png`)** · picture, GPT Image 2.6 Sunburst, 9:16, 2K, clear background  
Drawn from `raw/L01_rest.png`, [`art/clerk_sheet.png`](art/clerk_sheet.png), [`art/look/clerk.png`](art/look/clerk.png).  

> `TEXT 1` The first reference is the finished drawing of the SAME hand from the same set: keep its proportions, skin, sleeve, ink and light exactly, only the pose is new. Her LEFT arm raised upright: the forearm rises vertically from the BOTTOM edge of the picture, the hand is at the top, fingers pointing UP, relaxed and slightly parted, seen straight on from the BACK of the hand (nails visible), thumb on the RIGHT side of the picture. The navy sleeve has slipped down and covers only the lowest quarter; a long bare stretch of forearm and the whole wrist are clearly visible, wrist straight and in the middle of the picture. `TEXT 6` `TEXT 3` Snug navy blue wool uniform sleeve with a plain narrow turned cuff, no buttons, no stripes. `TEXT 4` `STYLE` For this cut-out the background is left completely empty and transparent.

**[`L08_caught.png`](art/lib/hands/L08_caught.png) (made from `raw/L08_caught.png`)** · picture, GPT Image 2.6 Sunburst, 9:16, 2K, clear background  
Drawn from `raw/L01_rest.png`, [`art/clerk_sheet.png`](art/clerk_sheet.png), [`art/look/clerk.png`](art/look/clerk.png).  

> `TEXT 1` The first reference is the finished drawing of the SAME hand from the same set: keep its proportions, skin, sleeve, ink and light exactly, only the pose is new. Her LEFT hand, caught and pulling back in shock. `TEXT 2` Pose: all fingers splayed wide apart and stiff, bent slightly backwards, wrist held rigid. The sleeve is pushed far up the arm, so there is a LONG bare stretch of forearm and wrist between cuff and hand, completely free, with nothing holding it. `TEXT 6` `TEXT 3` Snug navy blue wool uniform sleeve with a plain narrow turned cuff, no buttons, no stripes. `TEXT 4` `STYLE` For this cut-out the background is left completely empty and transparent.

**[`L07_raised_palm.png`](art/lib/hands/L07_raised_palm.png) (made from `raw/L07_raised_palm.png`)** · picture, GPT Image 2.6 Sunburst, 9:16, 2K, clear background  
Drawn from `raw/L01_rest.png`, [`art/clerk_sheet.png`](art/clerk_sheet.png), [`art/look/clerk.png`](art/look/clerk.png).  

> `TEXT 1` The first reference is the finished drawing of the SAME hand from the same set: keep its proportions, skin, sleeve, ink and light exactly, only the pose is new. Her LEFT arm raised upright: the forearm rises vertically from the BOTTOM edge of the picture, the hand is at the top, seen straight on from the PALM side (no nails, fine palm lines), fingers pointing UP and softly curved, a little limp, thumb on the LEFT side of the picture. The navy sleeve has slipped down and covers only the lowest quarter; a long bare stretch of inner forearm with two faint tendons and the whole wrist are clearly visible, wrist straight and in the middle of the picture. `TEXT 6` `TEXT 3` Snug navy blue wool uniform sleeve with a plain narrow turned cuff, no buttons, no stripes. `TEXT 4` `STYLE` For this cut-out the background is left completely empty and transparent.

**[`R01_rest.png`](art/lib/hands/R01_rest.png) (made from `raw/R01_rest.png`)** · picture, GPT Image 2.6 Sunburst, 9:16, 2K, clear background  
Drawn from `raw/L01_rest.png`, [`art/clerk_sheet.png`](art/clerk_sheet.png), [`art/look/clerk.png`](art/look/clerk.png).  

> `TEXT 1` The first reference shows her LEFT hand from the same set: match its proportions, skin, sleeve, ink and light, but draw the other hand. `TEXT 7` Pose: the hand rests lightly, palm down on an invisible table, relaxed, fingers gently spread and softly curved, a quiet careful hand. `TEXT 3` Snug navy blue wool uniform sleeve with a plain narrow turned cuff, no buttons, no stripes. This is her RIGHT hand: the wrist is bare, NO red cord, no bracelet, no string on the wrist. `TEXT 4` `STYLE` For this cut-out the background is left completely empty and transparent.

**[`M02_back.png`](art/lib/hands/M02_back.png) (made from `raw/M02_back.png`)** · picture, GPT Image 2.6 Sunburst, 9:16, 2K, clear background  
Drawn from `raw/M01_open.png`, [`art/man_flat.png`](art/man_flat.png), [`art/man_sheet.png`](art/man_sheet.png).  

> `TEXT 1` The first reference is the PALM side of this same flat sheet. Now draw the sheet turned over: the BACK of the same hand, seen straight on. Forearm enters from the BOTTOM edge, fingers point straight UP, straight and slightly apart; the outline is the exact mirror image of the first reference, so the thumb is on the RIGHT side of the picture. Knuckles, tendons and four short plain fingernails and one thumbnail are drawn on it. Same size and same place in the picture as the reference, mirrored. `TEXT 5` `TEXT 4` `STYLE` For this cut-out the background is left completely empty and transparent.

**[`M06_press.png`](art/lib/hands/M06_press.png) (made from `raw/M06_press.png`)** · picture, GPT Image 2.6 Sunburst, 9:16, 2K, clear background  
Drawn from `raw/M01_open.png`, [`art/man_flat.png`](art/man_flat.png), [`art/man_sheet.png`](art/man_sheet.png).  

> `TEXT 1` His LEFT hand, the BACK side to us, lying palm down and pressing a crease politely flat: forearm enters from the BOTTOM edge, the four fingers point straight UP, perfectly straight and held tightly together side by side in one neat flat block, thumb on the RIGHT side of the picture lying close along the hand. Calm, tidy, exact. Knuckles, tendons, four short plain fingernails and a thumbnail. `TEXT 5` `TEXT 4` `STYLE` For this cut-out the background is left completely empty and transparent.

**`raw/R01b_rest.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 2K, clear background  
Drawn from `raw/R01_rest.png`, `raw/L01_rest.png`.  

> `TEXT 1` Exactly the same drawing as the first reference: same RIGHT hand, same pose, same outline, same place, same size, same sleeve, line for line. ONLY THE LIGHT CHANGES: in the reference the sun comes from the right, which is wrong. `TEXT 8` The second reference shows how the light must lie. `TEXT 7` `TEXT 3` Snug navy blue wool uniform sleeve with a plain narrow turned cuff, no buttons, no stripes. This is her RIGHT hand: the wrist is bare, NO red cord, no bracelet, no string on the wrist. `TEXT 4` `STYLE` For this cut-out the background is left completely empty and transparent.

**[`R06_smooth.png`](art/lib/hands/R06_smooth.png) (made from `raw/R06_smooth.png`)** · picture, GPT Image 2.6 Sunburst, 9:16, 2K, clear background  
Drawn from `raw/R01b_rest.png`, [`art/v2/clerk.png`](art/v2/clerk.png).  

> `TEXT 1` The first reference is the finished drawing of the SAME hand from the same set: keep its proportions, skin, sleeve, ink and light exactly, only the pose is new. `TEXT 7` Pose: running along a crease to sharpen it: the thumb is stretched out straight and its nail presses down along an invisible straight edge, the four fingers bent together in a loose half fist beside it, only the outer edge of the thumb and the index knuckle bear the weight. `TEXT 8` `TEXT 3` Snug navy blue wool uniform sleeve with a plain narrow turned cuff, no buttons, no stripes. This is her RIGHT hand: the wrist is bare, NO red cord, no bracelet, no string on the wrist. `TEXT 4` `STYLE` For this cut-out the background is left completely empty and transparent.

**[`R05_ours_open.png`](art/lib/hands/R05_ours_open.png) (made from `raw/R05_ours_open.png`)** · picture, GPT Image 2.6 Sunburst, 9:16, 2K, clear background  
Drawn from `raw/R01b_rest.png`, [`art/v2/clerk.png`](art/v2/clerk.png).  

> `TEXT 1` Same drawing style, ink, skin and light as the first reference, a slender adult woman's hand. This is a RIGHT hand reaching up into the picture: the bare forearm enters from the BOTTOM edge of the picture, slightly from the right, NO sleeve at all, and the hand reaches UP; we see the BACK of the hand, the thumb is on the LEFT side of the picture. Pose: thumb and index finger open like a careful pincer pointing up, a clear gap of two finger widths between their tips; middle, ring and little finger softly curled. `TEXT 8` `TEXT 3` This is her RIGHT hand: the wrist is bare, NO red cord, no bracelet, no string on the wrist. `TEXT 4` `STYLE` For this cut-out the background is left completely empty and transparent.

**[`R03_pinch_open.png`](art/lib/hands/R03_pinch_open.png) (made from `raw/R03_pinch_open.png`)** · picture, GPT Image 2.6 Sunburst, 9:16, 2K, clear background  
Drawn from `raw/R01b_rest.png`, [`art/v2/clerk.png`](art/v2/clerk.png).  

> `TEXT 1` The first reference is the finished drawing of the SAME hand from the same set: keep its proportions, skin, sleeve, ink and light exactly, only the pose is new. `TEXT 7` Pose: about to pick up the corner of a small packet: thumb and index finger open like a wide careful pincer, a clear gap of two finger widths between their tips, both tips at the same height; middle, ring and little finger softly curled behind. `TEXT 8` `TEXT 3` Snug navy blue wool uniform sleeve with a plain narrow turned cuff, no buttons, no stripes. This is her RIGHT hand: the wrist is bare, NO red cord, no bracelet, no string on the wrist. `TEXT 4` `STYLE` For this cut-out the background is left completely empty and transparent.

**`raw/M06b_press.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 2K, clear background  
Drawn from `raw/M02_back.png`, [`art/man_flat.png`](art/man_flat.png).  

> `TEXT 1` The first reference is the BACK of this flat left hand. Draw the same back of the same hand again: same knuckles, tendons and five nails, same wrist, shirt cuff and sleeve, same crease grid, thumb on the RIGHT side of the picture. ONLY THE FINGERS CHANGE: the four fingers are now perfectly straight and held tightly together side by side in one neat flat block pointing straight UP, and the thumb lies close along the side of the hand. It presses a crease politely flat. This is the BACK of the hand: absolutely no palm lines. `TEXT 5` `TEXT 4` `STYLE` For this cut-out the background is left completely empty and transparent.

**[`R02_string.png`](art/lib/hands/R02_string.png) (made from `raw/R02_string.png`)** · picture, GPT Image 2.6 Sunburst, 9:16, 2K, clear background  
Drawn from `raw/R01b_rest.png`, [`art/v2/clerk.png`](art/v2/clerk.png).  

> `TEXT 1` The first reference is the finished drawing of the SAME hand from the same set: keep its proportions, skin, sleeve, ink and light exactly, only the pose is new. `TEXT 7` Pose: delicately holding the end of a thin string: thumb pad and index fingertip pressed exactly together at one point, thumb and index forming a slim almond-shaped gap, middle finger just behind the index, ring and little finger lifted and gracefully curved. No string is drawn. `TEXT 8` `TEXT 3` Snug navy blue wool uniform sleeve with a plain narrow turned cuff, no buttons, no stripes. This is her RIGHT hand: the wrist is bare, NO red cord, no bracelet, no string on the wrist. `TEXT 4` `STYLE` For this cut-out the background is left completely empty and transparent.

**[`R05b_ours_shut.png`](art/lib/hands/R05b_ours_shut.png) (made from `raw/R05b_ours_shut.png`)** · picture, GPT Image 2.6 Sunburst, 9:16, 2K, clear background  
Drawn from `raw/R05_ours_open.png`, [`art/v2/clerk.png`](art/v2/clerk.png).  

> `TEXT 1` Exactly the same drawing as the first reference, same place, same size, same forearm, same light, line for line. ONLY ONE THING CHANGES: the thumb and the index finger have closed, their pads now touch at the tips, gripping one thin edge. The bare forearm comes from the bottom edge, no sleeve. `TEXT 8` `TEXT 3` This is her RIGHT hand: the wrist is bare, NO red cord, no bracelet, no string on the wrist. `TEXT 4` `STYLE` For this cut-out the background is left completely empty and transparent.

**[`R04_pinch_shut.png`](art/lib/hands/R04_pinch_shut.png) (made from `raw/R04_pinch_shut.png`)** · picture, GPT Image 2.6 Sunburst, 9:16, 2K, clear background  
Drawn from `raw/R03_pinch_open.png`, [`art/v2/clerk.png`](art/v2/clerk.png).  

> `TEXT 1` Exactly the same drawing as the first reference, same place, same size, same arm, same sleeve, same light, line for line. ONLY ONE THING CHANGES: the thumb and the index finger have closed, their pads now touch at the tips, gripping one thin edge. `TEXT 7` `TEXT 8` `TEXT 3` Snug navy blue wool uniform sleeve with a plain narrow turned cuff, no buttons, no stripes. This is her RIGHT hand: the wrist is bare, NO red cord, no bracelet, no string on the wrist. `TEXT 4` `STYLE` For this cut-out the background is left completely empty and transparent.

</details>

<details>
<summary><b>art/lib/man_parts</b>, 14 kept</summary>

Text that several prompts here share:

> `TEXT 1` The first reference image is the approved key drawing: a thin man who is FLAT, a paper cut-out lying on a wood counter, seen from straight above, with a grid of dead-straight pale creases. Draw exactly the same frame again: same crop, same size, every line in exactly the same place, same colours, same brightness, same ink, same creases, same spectacles, same hair, same jaw outline, same nose. ONLY ONE THING CHANGES:
>
> `TEXT 2` His mouth is only ink printed on flat paper, so it changes shape within the plane of the paper: a clean flat drawn shape, no bulging lips, no 3D. The straight pale crease lines run unbroken over the lips and over the dark opening, in exactly the same place as in the reference. The jaw and chin outline do not move. The moustache keeps its shape and place, only its lower hairs follow the lip a little. The eyes, spectacles and brows are identical to the reference. He is worn, gentle and polite, barely whispering; restrained, never shouting, never smiling. Clean teeth where they show, drawn as one simple pale band with very few lines.
>
> `TEXT 3` Both eyes match. The spectacles, the brows, the nose, the mouth, the moustache, the hair and every crease line are identical to the reference and in exactly the same place; the straight pale crease lines run unbroken over the eyes and eyelids because he is only ink on flat paper. Clean, precise, beautiful eyes with fine hatching. The second reference shows how the same man's eyes are drawn.

**[`close/base.png`](art/lib/man_parts/close/base.png) (made from `work/base.png`)** · picture, GPT Image 2.6 Sunburst, 1:1, 2K  
Drawn from `work/crop2048.png`, [`art/man_sheet.png`](art/man_sheet.png).  

> Redraw the first reference image as a crisp, clean, high-resolution finished drawing. Exactly the same frame, same crop, same size, every line in exactly the same place: the flat paper-cut face of the thin man, round wire spectacles, small moustache, the grid of dead-straight pale creases, the wood counter behind. Nothing moves, nothing is added, nothing is removed. Only the sharpness improves: razor-clean black ink contour lines, fine separate hatching strokes, flat cel colours, thin precise crease lines with a pale edge and a hairline shadow. Same colours and same brightness as the first reference. The second reference shows the same man for his drawing style. No text.
>
> `STYLE`

**`work/raw/m_a.png`** · picture, GPT Image 2.6 Sunburst, 1:1, 2K  
Drawn from `work/base_fix.png`, [`art/man_sheet.png`](art/man_sheet.png).  

> `TEXT 1` the mouth is now OPEN for the vowel A, spoken in a whisper: a rounded, softly uneven opening about as tall as two thirds of its width, narrower than the moustache, dark violet-black inside, the thin edge of the upper teeth at the top, a dull mauve tongue low inside, thin lips around it. The lower lip has moved down, and the small hatched shadow under it is lower and shorter.
>
> `TEXT 2`
>
> No text.
>
> `STYLE`

**`work/raw/m_closed.png`** · picture, GPT Image 2.6 Sunburst, 1:1, 2K  
Drawn from `work/base_fix.png`, [`art/man_sheet.png`](art/man_sheet.png).  

> `TEXT 1` the mouth is now CLOSED at rest: lips meet in one thin, slightly wavering ink line, corners a touch lower than the middle, a small shadow under the lower lip. No teeth, no opening.
>
> `TEXT 2`
>
> No text.
>
> `STYLE`

**`work/raw/m_i.png`** · picture, GPT Image 2.6 Sunburst, 1:1, 2K  
Drawn from `work/base_fix.png`, [`art/man_sheet.png`](art/man_sheet.png).  

> `TEXT 1` the mouth now says the vowel I (ee): a wide, very shallow slit, corners pulled sideways towards the ends of the moustache, upper and lower teeth almost touching as one pale band with a thin dark line between them, thin tense lips.
>
> `TEXT 2`
>
> No text.
>
> `STYLE`

**`work/raw/e_shut.png`** · picture, GPT Image 2.6 Sunburst, 1:1, 2K  
Drawn from `work/base_fix.png`, [`art/man_sheet.png`](art/man_sheet.png).  

> `TEXT 1` both eyes are now SHUT: the upper eyelids are lowered completely and rest gently on the lower lids, each eye one long calm downward-curving dark lash line with short fine lashes, smooth pale lids above with a soft fold and violet shadow, tired hatching below. No white and no iris is visible at all.
>
> `TEXT 3`
>
> No text.
>
> `STYLE`

**`work/raw/m_e.png`** · picture, GPT Image 2.6 Sunburst, 1:1, 2K  
Drawn from `work/base_fix.png`, [`art/man_sheet.png`](art/man_sheet.png).  

> `TEXT 1` the mouth now says the vowel E (eh): half open, a medium-wide, shallow opening with a straight upper edge and a curved lower edge, a pale band of upper teeth, a dull mauve tongue behind, one corner slightly lower than the other.
>
> `TEXT 2`
>
> No text.
>
> `STYLE`

**`work/raw/e_half.png`** · picture, GPT Image 2.6 Sunburst, 1:1, 2K  
Drawn from `work/base_fix.png`, [`art/man_sheet.png`](art/man_sheet.png).  

> `TEXT 1` both eyes are now HALF OPEN: the upper lids have come down heavily to cover the top half of each eye, a calm, exhausted look straight up at us; below the lid we see the lower half of a normal-sized grey iris with a dark pupil touching the lid, and a little white at each side.
>
> `TEXT 3`
>
> No text.
>
> `STYLE`

**`work/raw/e_open.png`** · picture, GPT Image 2.6 Sunburst, 1:1, 2K  
Drawn from `work/base_fix.png`, [`art/man_sheet.png`](art/man_sheet.png).  

> `TEXT 1` both eyes are now OPEN in a normal, tired, gentle way, no longer staring: upper lids relaxed and lower than in the reference, cutting off the top of a normal-sized grey iris, about twice as wide as in the reference, with a clear dark pupil and one tiny highlight, looking straight up at us, sad and polite.
>
> `TEXT 3`
>
> No text.
>
> `STYLE`

**`work/raw/m_u2.png`** · picture, GPT Image 2.6 Sunburst, 1:1, 2K  
Drawn from `work/base_fix.png`, [`art/man_sheet.png`](art/man_sheet.png).  

> `TEXT 1` the mouth now says the vowel U, whispered: the lips are gently gathered towards the middle, a short narrow dark slit about one quarter as wide as the moustache, a little thicker in its middle, with a small cupid's-bow upper lip in dull mauve above it and a small dull mauve lower lip with fine hatching below it, all drawn small, quiet and natural. No teeth. Absolutely no radiating lines, no tick marks, no ring around the mouth.
>
> `TEXT 2`
>
> No text.
>
> `STYLE`

**`work/raw/m_o2.png`** · picture, GPT Image 2.6 Sunburst, 1:1, 2K  
Drawn from `work/base_fix.png`, [`art/man_sheet.png`](art/man_sheet.png).  

> `TEXT 1` the mouth now says the vowel O, whispered: a small, soft, irregular rounded opening, slightly wider than it is tall, about one third as wide as the moustache, flat along its top edge and rounded below, dark violet-black inside, no teeth, thin dull mauve lips drawn naturally with an uneven ink contour, a short hatched shadow under the lower lip. Natural drawn human mouth. Absolutely no radiating lines, no tick marks, no ring around the mouth.
>
> `TEXT 2`
>
> No text.
>
> `STYLE`

**`work/raw/m_breath2.png`** · picture, GPT Image 2.6 Sunburst, 1:1, 2K  
Drawn from `work/base_fix.png`, [`art/man_sheet.png`](art/man_sheet.png).  

> `TEXT 1` the mouth is now UNEVEN and half stuck, as if the paper were still folded there. The lips are parted in a narrow dark gap with a pale band of upper teeth that starts at the left mouth corner and gets WIDER towards the right, until it reaches the vertical crease line on the RIGHT of the nose (the crease that passes through the right half of the moustache). Exactly on that vertical crease the opening is cut off by a dead-straight vertical edge lying on the crease itself. To the right of that crease the lips are closed: only one thin ink line continues to the right mouth corner, a hair lower. Nothing is cut off anywhere else. Absolutely no radiating lines, no tick marks, no ring around the mouth.
>
> `TEXT 2`
>
> No text.
>
> `STYLE`

**`work/raw/m_pressed2.png`** · picture, GPT Image 2.6 Sunburst, 1:1, 2K  
Drawn from `work/base_fix.png`, [`art/man_sheet.png`](art/man_sheet.png).  

> `TEXT 1` the mouth is now PRESSED shut for the sound M: lips rolled inwards into one short, firm, almost straight ink line, clearly shorter than the moustache, slightly thicker in the middle, with a narrow soft hatched shadow directly under it. No teeth, no opening. Absolutely no radiating lines, no tick marks, no ring around the mouth.
>
> `TEXT 2`
>
> No text.
>
> `STYLE`

**`work/tall.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 4K  
Drawn from `work/tall_ref.png`, [`art/man_sheet.png`](art/man_sheet.png).  

> Redraw the first reference image as one crisp, clean, high-resolution finished drawing. Exactly the same frame, same crop, same size, every line in exactly the same place: the flat paper-cut head of the thin man lying on a wood counter seen from straight above, brown wavy hair, round wire spectacles, small moustache, white collar, green knit tie, mustard check coat, the grid of dead-straight pale folded creases with soft light on each panel. The middle of the reference, his face, is already sharp: keep it exactly. Bring the hair, the collar, the tie, the coat and the wood up to the same sharpness and the same ink line quality. Nothing moves, nothing is added, nothing is removed. The creases are folds in flat paper: thin, dead straight, pale edge with a hairline shadow, not string, not stitches. Same colours and brightness as the first reference. The second reference shows the same man for his drawing style. No text.
>
> `STYLE`

**`work/raw/m_a2.png`** · picture, GPT Image 2.6 Sunburst, 1:1, 2K  
Drawn from `work/base_fix.png`, [`art/man_sheet.png`](art/man_sheet.png).  

> `TEXT 1` the mouth is now OPEN for the vowel A, but only whispered: a modest, softly uneven opening about as tall as one third of its width, a little narrower than the opening in the reference, dark violet-black inside, only the thin edge of the upper teeth at the top as one plain pale band, no visible tongue, thin lips drawn with one contour line, the lower lip dropped slightly below the horizontal crease line, a short hatched shadow under it. One corner is a hair lower than the other. Weak, sad, polite. Absolutely no radiating lines, no tick marks, no ring around the mouth.
>
> `TEXT 2`
>
> No text.
>
> `STYLE`

</details>

<details>
<summary><b>art/lib/packets</b>, 11 kept</summary>

Text that several prompts here share:

> `TEXT 1` A production asset sheet for a hand-drawn anime film: exactly four separate folded cloth packets in a 2 x 2 grid, isolated cut-outs on a fully transparent background. Wide empty transparent gaps between them; nothing touches the picture edge or a neighbour, including string ends and tags.
>
> `TEXT 2` What they are: each packet is one person's clothes, folded flat and exact by an unseen, very careful hand into a neat square stack, like a shirt on a shop shelf, then tied once round with something of that person's and tagged. We never see a body. Whose clothes they are must be obvious in one second.
>
> `TEXT 3` Camera and light, identical for all four: seen from the front at shelf height, only slightly from above, so we see the thick stack of dead-straight horizontal folded edges in front and a narrow strip of the top. Square on, no rotation, level flat base. Every packet is about as wide as it is tall, 82 % of its cell, all the same scale. Low golden sun comes from the upper left: warm amber light on the left edge and top, cool violet hatched shadow on the right side and under each fold. A confident unbroken black ink contour runs all the way round each packet. The packets float free: no shelf, no floor, no ground shadow, no glow, no grid lines, no frame.
>
> `TEXT 4` The tag: every packet has one small cream card luggage tag with clipped corners and a brass eyelet, hanging on a short string on the right half of the front, completely blank. No letters, numbers, logos or symbols anywhere on anything.
>
> `TEXT 5` The references show the cloth drawing, the ink line, the tag, the colour and the light to match exactly: the navy packet (the drawing style to match), packets on shelves, the mustard check packet. Do not copy their backgrounds.
>
> `TEXT 6` Drawing: this is a frame of 2D cel animation drawn with a dip pen, NOT an app icon, sticker, game item or 3D render. Thin scratchy black pen lines of uneven weight on every fold, seam and button; flat colour in exactly two tones with hard-edged violet shadow shapes; shadows built from visible parallel pen hatching, exactly like the navy packet reference. No soft airbrushed gradients, no puffy rounded pillow edges, no fuzzy fabric texture. The folds are pressed as sharp as origami: flat planes, straight knife edges, corners almost square, slightly too perfect to be human work. Below the tie the front shows six to nine thin tightly stacked folded edges.
>
> `TEXT 7` Rules: crisp flat folds, straight edges, exact right angles, nothing sagging or melting; rich saturated clean colour, bright, never grey or muddy; dense fine hatching; the cloth pattern follows each fold.
>
> `TEXT 8` Every packet has exactly one opening between two folds in the upper middle of the front, a clean almond slit about half the packet wide. Inside the slit we see a sliver of that person's pale face and ONE single living human eye, wide open, calm, looking straight at us: beautifully and precisely drawn, detailed iris with fine radial lines, one small white highlight, lashes, a lid crease, cool violet shadow under the cloth edge. One eye only per packet, never two. The string and the tag must not cross the eye. Quiet and polite, no blood, no wound: the eye simply lives between folded cloth.

**`raw/s3.png`** · picture, GPT Image 2.6 Sunburst, 1:1, 2K, clear background  
Drawn from [`art/packet_navy.png`](art/packet_navy.png), [`art/bg_shelf_packets.png`](art/bg_shelf_packets.png), [`art/look/hook.png`](art/look/hook.png).  

> `TEXT 1`
>
> `TEXT 2`
>
> `TEXT 3`
>
> `TEXT 4`
>
> `TEXT 5`
>
> TOP LEFT: the mountaineer: scarlet and black buffalo-check flannel shirt, grey wool knee socks folded in, tied with a blue and white climbing rope and a steel carabiner.
>
> TOP RIGHT: the pearl diver: thin white cotton diving clothes and white head cloth, an old round brass-rimmed diving mask with blue glass on top, tied with wet-dark hemp rope with one shell.
>
> BOTTOM LEFT: the baseball player: cream flannel uniform with thin navy pinstripes, a navy cap folded flat on top, tied with a brown leather glove lace, a worn white ball with red stitching held in the knot.
>
> BOTTOM RIGHT: the beekeeper: pale honey-coloured canvas suit with a folded black mesh veil, thick ochre leather gloves on top, tied with green garden twine and a sprig of lavender.
>
> `TEXT 6`
>
> `TEXT 7` No eyes, no faces, no skin, no hands: only cloth and small belongings.
>
> `STYLE`

**`raw/e1.png`** · picture, GPT Image 2.6 Sunburst, 1:1, 2K, clear background  
Drawn from [`art/packet_navy.png`](art/packet_navy.png), [`art/bg_shelf_packets.png`](art/bg_shelf_packets.png), [`art/look/hook.png`](art/look/hook.png).  

> `TEXT 1`
>
> `TEXT 2`
>
> `TEXT 3`
>
> `TEXT 4`
>
> `TEXT 5`
>
> TOP LEFT: the missing man, 35: thick mustard-yellow wool coat with a wide dark-brown window check, exactly like the reference packet; tied round with his bottle-green silk necktie; folded slightly wrong, one layer a finger out of line. In the slit: a gentle tired dark-brown man's eye behind the round lens of thin wire spectacles.
>
> TOP RIGHT: the old lady with the shopping basket, 80: plum-purple cable-knit wool cardigan with wooden buttons, a cream blouse with small maroon flowers folded in the middle, a brown pleated skirt at the bottom; tied with a strand of the same plum wool. In the slit: an old woman's eye, soft wrinkles, heavy lid, pale hazel iris, grey lashes.
>
> BOTTOM LEFT: the office worker, 45: warm grey-brown herringbone tweed suit, waistcoat with a row of small buttons, white shirt edge; tied with his maroon and cream diagonal-striped necktie, a folded white handkerchief in the breast pocket. In the slit: a worn-out man's eye with bags under it, straight brow, dark iris.
>
> BOTTOM RIGHT: the young woman from the platform, 25: leaf-green summer dress printed with big pale cream flowers, tied with its own thin green fabric belt in a bow. In the slit: a young woman's large clear eye, long lashes, warm brown iris, a curl of dark hair.
>
> `TEXT 6`
>
> `TEXT 7` `TEXT 8`
>
> `STYLE`

**`raw/e2.png`** · picture, GPT Image 2.6 Sunburst, 1:1, 2K, clear background  
Drawn from [`art/packet_navy.png`](art/packet_navy.png), [`art/bg_shelf_packets.png`](art/bg_shelf_packets.png), [`art/look/hook.png`](art/look/hook.png).  

> `TEXT 1`
>
> `TEXT 2`
>
> `TEXT 3`
>
> `TEXT 4`
>
> `TEXT 5`
>
> TOP LEFT: the postman, 30: deep blue serge uniform with two gold buttons and thin red piping, tied round with the wide red leather strap of his mail bag with a brass buckle. In the slit: a young man's alert dark-blue-black eye with a thick straight brow.
>
> TOP RIGHT: the rice farmer, 60: faded straw-coloured work shirt and brown trousers, a white cotton hand towel with a thin blue stripe folded in, tied with plaited golden rice-straw rope. In the slit: a sun-browned man's eye with deep laughing crow's feet, amber iris.
>
> BOTTOM LEFT: the cook, 50: spotless white cotton double-breasted cook's jacket with cloth knot buttons and a white apron, cool lilac shadows, one small soy-brown splash, tied with the long white apron strings. In the slit: a narrow serious man's eye, near-black iris, thin arched brow.
>
> BOTTOM RIGHT: the bride, 27: heavy white silk wedding kimono woven with white and pale gold cranes, scarlet lining showing as thin lines at every folded edge, tied with a scarlet and gold braided cord with small tassels. In the slit: a bride's eye with a fine stroke of red at the outer corner, white powdered skin, deep brown iris.
>
> `TEXT 6`
>
> `TEXT 7` `TEXT 8`
>
> `STYLE`

**`raw/s6.png`** · picture, GPT Image 2.6 Sunburst, 1:1, 2K, clear background  
Drawn from [`art/packet_navy.png`](art/packet_navy.png), [`art/bg_shelf_packets.png`](art/bg_shelf_packets.png), [`art/look/hook.png`](art/look/hook.png).  

> `TEXT 1`
>
> `TEXT 2`
>
> `TEXT 3`
>
> `TEXT 4`
>
> `TEXT 5`
>
> TOP LEFT: the pilot: brown leather flying jacket with a thick cream sheepskin collar, leather helmet with goggles folded flat on top, tied with a long white silk scarf.
>
> TOP RIGHT: the fortune teller: deep purple velvet shawl with embroidered gold stars and moons and a gold fringe, tied with a string of small brass coins without marks and red glass beads.
>
> BOTTOM LEFT: the circus performer: harlequin costume in diamonds of red, yellow and turquoise, a white pleated ruff on top, three black pompoms down the front, tied with a gold ribbon.
>
> BOTTOM RIGHT: the hotel porter: crimson jacket with rows of small gold buttons and gold cord, round flat crimson pillbox cap on top, white gloves, tied with a gold luggage strap.
>
> `TEXT 6`
>
> `TEXT 7` No eyes, no faces, no skin, no hands: only cloth and small belongings.
>
> `STYLE`

**`raw/s1.png`** · picture, GPT Image 2.6 Sunburst, 1:1, 2K, clear background  
Drawn from [`art/packet_navy.png`](art/packet_navy.png), [`art/bg_shelf_packets.png`](art/bg_shelf_packets.png), [`art/look/hook.png`](art/look/hook.png).  

> `TEXT 1`
>
> `TEXT 2`
>
> `TEXT 3`
>
> `TEXT 4`
>
> `TEXT 5`
>
> TOP LEFT: the nurse: starched white and pale-blue striped cotton uniform, stiff white collar, a small upside-down silver fob watch with a blank face pinned to the front, tied with a white gauze bandage closed with a safety pin.
>
> TOP RIGHT: the carpenter: deep indigo cotton work coat with a wide plain white band, tied with a tan leather tool belt, a flat red carpenter's pencil and a folding wooden rule without marks tucked in.
>
> BOTTOM LEFT: the painter: cream linen smock covered with dabs of cobalt, vermilion, yellow and green paint, tied with a paint-stained rag strip, two thin brushes tucked under it.
>
> BOTTOM RIGHT: the dressmaker: rose-pink wool crepe dress with a neat white collar, tied round with a yellow measuring tape that has only small tick marks and no numbers, a red tomato pincushion with pins on top, a small pair of scissors tucked in.
>
> `TEXT 6`
>
> `TEXT 7` No eyes, no faces, no skin, no hands: only cloth and small belongings.
>
> `STYLE`

**`raw/s5.png`** · picture, GPT Image 2.6 Sunburst, 1:1, 2K, clear background  
Drawn from [`art/packet_navy.png`](art/packet_navy.png), [`art/bg_shelf_packets.png`](art/bg_shelf_packets.png), [`art/look/hook.png`](art/look/hook.png).  

> `TEXT 1`
>
> `TEXT 2`
>
> `TEXT 3`
>
> `TEXT 4`
>
> `TEXT 5`
>
> TOP LEFT: the farmer's wife: indigo cotton with a small white woven splash pattern, a white cooking smock with elastic cuffs, a red and white dotted headscarf, tied with red cotton sleeve cord.
>
> TOP RIGHT: the sailor: navy and white striped jersey between two halves of a thick navy pea coat with black buttons, tied with tarred rope in a perfect reef knot.
>
> BOTTOM LEFT: the doctor: long white coat folded over a sky-blue shirt and a burgundy tie, tied round with the black rubber tube of a stethoscope, its silver disc hanging in front.
>
> BOTTOM RIGHT: the mechanic: orange-brown boiler suit with oil stains and big pocket with a steel spanner, a red shop rag, tied with a black rubber fan belt.
>
> `TEXT 6`
>
> `TEXT 7` No eyes, no faces, no skin, no hands: only cloth and small belongings.
>
> `STYLE`

**`raw/s2.png`** · picture, GPT Image 2.6 Sunburst, 1:1, 2K, clear background  
Drawn from [`art/packet_navy.png`](art/packet_navy.png), [`art/bg_shelf_packets.png`](art/bg_shelf_packets.png), [`art/look/hook.png`](art/look/hook.png).  

> `TEXT 1`
>
> `TEXT 2`
>
> `TEXT 3`
>
> `TEXT 4`
>
> `TEXT 5`
>
> TOP LEFT: the inn hostess: violet silk kimono with a fine white hemp-leaf pattern, a stiff gold brocade sash folded across the middle, tied with a flat jade-green braided cord.
>
> TOP RIGHT: the sumo wrestler: an enormous thick stack, wider than the others, indigo and white cotton robe with a huge bold wave pattern, tied with a very wide heavy purple silk belt with hanging stiff strings.
>
> BOTTOM LEFT: the ballet dancer: many thin layers of pale pink tulle and a satin bodice, tied with pink satin shoe ribbons, one flat satin pointe shoe folded on top.
>
> BOTTOM RIGHT: the band leader: black tuxedo with shining midnight-blue satin lapels, a white pleated dress shirt in the middle, a red carnation in the buttonhole, tied with an undone black bow tie, a thin conductor's baton tucked in.
>
> `TEXT 6`
>
> `TEXT 7` No eyes, no faces, no skin, no hands: only cloth and small belongings.
>
> `STYLE`

**`raw/e3.png`** · picture, GPT Image 2.6 Sunburst, 1:1, 2K, clear background  
Drawn from [`art/packet_navy.png`](art/packet_navy.png), [`art/bg_shelf_packets.png`](art/bg_shelf_packets.png), [`art/look/hook.png`](art/look/hook.png).  

> `TEXT 1`
>
> `TEXT 2`
>
> `TEXT 3`
>
> `TEXT 4`
>
> `TEXT 5`
>
> TOP LEFT: the fisherman, 65: bright yellow oilskin coat over a thick navy ribbed jumper, tied with knotted teal fishing net cord with one round orange cork float. In the slit: a weathered man's eye, white bushy brow, pale sea-grey iris.
>
> TOP RIGHT: the night-club singer, 38: emerald green velvet evening gown with a band of black lace and one long black satin glove folded on top, tied round with a string of pearls. In the slit: a glamorous woman's eye, sharp black winged eyeliner, violet eyeshadow, golden-brown iris.
>
> BOTTOM LEFT: the station master, 58: black wool uniform with two rows of gold braid on the folded cuff and a line of brass buttons, white cotton gloves folded on top, tied with a red braided whistle cord, a small brass whistle hanging from it. In the slit: a stern older man's eye, grey brow, steel-blue iris.
>
> BOTTOM RIGHT: the bathhouse lady, 45: turquoise and white cotton summer kimono with bold morning-glory flowers, a small pink towel folded in the middle, tied with an orange sash with a flat knot. In the slit: a friendly woman's eye, a small beauty mark under it, chestnut iris.
>
> `TEXT 6`
>
> `TEXT 7` `TEXT 8`
>
> `STYLE`

**`raw/s7.png`** · picture, GPT Image 2.6 Sunburst, 1:1, 2K, clear background  
Drawn from [`art/packet_navy.png`](art/packet_navy.png), [`art/bg_shelf_packets.png`](art/bg_shelf_packets.png), [`art/look/hook.png`](art/look/hook.png).  

> `TEXT 1`
>
> `TEXT 2`
>
> `TEXT 3`
>
> `TEXT 4`
>
> `TEXT 5`
>
> TOP LEFT: the grandfather: moss-green knitted cardigan with leather buttons over a checked brown shirt, a flat tweed cap on top, a wooden pipe tucked in, tied with striped trouser braces with brass clips.
>
> TOP RIGHT: the swimmer: red and white wide-striped old-fashioned bathing costume, a thick mint-green towel, a yellow rubber bathing cap with a flower on top, tied with a blue swimming-lane cord.
>
> BOTTOM LEFT: the kendo fencer: thick quilted indigo jacket with a white diamond stitch and pleated black trousers, tied with bright red flat armour cords in a formal knot.
>
> BOTTOM RIGHT: the sleeper, taken in the middle of the night: pale-blue and white striped flannel pyjamas with round white buttons, a small feather pillow folded in half on top, a dark blue silk eye mask, tied with a grey dressing-gown cord with a tassel.
>
> `TEXT 6`
>
> `TEXT 7` No eyes, no faces, no skin, no hands: only cloth and small belongings.
>
> `STYLE`

**`raw/s4.png`** · picture, GPT Image 2.6 Sunburst, 1:1, 2K, clear background  
Drawn from [`art/packet_navy.png`](art/packet_navy.png), [`art/bg_shelf_packets.png`](art/bg_shelf_packets.png), [`art/look/hook.png`](art/look/hook.png).  

> `TEXT 1`
>
> `TEXT 2`
>
> `TEXT 3`
>
> `TEXT 4`
>
> `TEXT 5`
>
> TOP LEFT: the professor: chestnut-brown wide corduroy jacket with an oval leather elbow patch facing us, an orange and teal argyle knitted vest in the middle, tied with a burgundy wool scarf with a fringe, a fountain pen clipped to the pocket.
>
> TOP RIGHT: the motorcyclist: black leather jacket with a diagonal silver zip and red quilted lining, round goggles with amber lenses on top, tied with a studded leather belt.
>
> BOTTOM LEFT: the widow: matt black silk mourning kimono, a line of white under-collar, black lace veil, tied with a thin black cord and a loop of clear crystal prayer beads, one white chrysanthemum.
>
> BOTTOM RIGHT: the holiday-maker: loud orange and turquoise shirt with palm leaves and hibiscus flowers, white linen trousers, sunglasses folded on top, tied with a brown leather camera strap.
>
> `TEXT 6`
>
> `TEXT 7` No eyes, no faces, no skin, no hands: only cloth and small belongings.
>
> `STYLE`

**[`shelf_empty.png`](art/lib/packets/shelf_empty.png) (made from `raw/shelf_empty.png`)** · picture, GPT Image 2.6 Sunburst, 9:16, 2K  
Drawn from [`art/bg_shelf_packets.png`](art/bg_shelf_packets.png), [`art/look/clerk.png`](art/look/clerk.png), [`art/man_sheet.png`](art/man_sheet.png).  

> Redraw the first reference picture exactly, same camera, same frame, same window, sea, town, train, ivy, wooden shelf wall, every divider and plank in exactly the same place, same counter, same brass bell on the left, same wooden box of blank tags on the right, same light and colours. Only two things change.
>
> 1\. Every pigeonhole is now completely EMPTY: no packets, no cloth, no string, no tags. We look into clean empty wooden boxes, each with a painted plank back wall and a flat plank floor, amber light falling in from the left on the floor and right wall of each box, deep warm violet-brown shade under the top edge, fine ink hatching in the corners. Not black: warm, readable wood.
>
> 2\. The sheet of paper pinned on the cork board on the right shows a pencil portrait of the missing man exactly like the poster in the second reference: thin man, messy dark hair, round spectacles, small moustache, mustard check coat. No writing on it.
>
> No people, no letters or numbers anywhere.
>
> `STYLE`

</details>

<details>
<summary><b>art/lib/paper_back</b>, 10 kept</summary>

Text that several prompts here share:

> `TEXT 1` The surface is hand-made warm cream Japanese paper, painted in gouache and ink like a background painting of the same film: pale cream (like the paper tags in the last reference), long fine hair-thin fibres lying in all directions, tiny flecks, soft uneven watercolour tide marks, a few fine dry-brush strokes and very light hatching at the borders. Flat even soft light, no cast shadow, no curl, no crease, no fold, no torn edge, no table: the sheet fills the whole frame edge to edge, seen perfectly straight on.
>
> `TEXT 2` exactly the same brightness and the same density of marks in the corners, at the edges and in the centre. No border, no frame line, no vignette, no darker edges, no hatching at the edges or in the corners, no curl, no crease, no torn edge, no cast shadow, no table. Seen perfectly straight on, flat even light.

**`raw/cloth_navy.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 2K  
Drawn from [`art/packet_navy.png`](art/packet_navy.png), [`art/look/hook.png`](art/look/hook.png).  

> The BACK of a folded person, where her uniform was. Reference 1 shows the front: a navy blue wool uniform. Draw the plain reverse side of that flat navy cloth filling the whole frame: it is warm cream Japanese paper, and the navy dye has soaked through from the other side. `TEXT 1`
>
> What soaked through: soft pale indigo and violet blooms with fine darker tide lines at their borders, like ink through blotting paper, and in them the fine dotted imprint of a diagonal twill weave; patches of long straight parallel ink hatching from the shadows of the front, very faint; between them wide areas of clean cream paper. No garment shape, no buttons, no seams, no text, no person.
>
> Beautiful, quiet, delicate, luminous.
>
> `STYLE`

**`raw/man.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 2K  
Drawn from [`art/man_flat.png`](art/man_flat.png), [`art/look/hook.png`](art/look/hook.png).  

> The BACK of a flat paper man. Reference 1 shows the front: a man flat as paper, cut along his own outline, with a grid of dead-straight creases, lying on a wooden counter beside a brass bell. Keep exactly the same frame, the same counter, the same bell, the same light, the same silhouette outline in the same position and size, and the same grid of creases, but now the flat shape shows its plain unpainted reverse side: warm cream Japanese paper, pale like the paper tags in the last reference, with long hair-thin fibres. Only a ghost of the man has soaked through from the other side, about a fifth of its strength: soft broken sepia-violet traces of the hair, the round spectacles, the brows and the moustache, the collar, a pale grey-green stain behind the tie, pale mustard stain with faint brown window-check lines behind the coat. No open eyes, only two pale empty circles where the spectacles are. The creases are razor-sharp straight hairlines. No text.
>
> Beautiful, quiet, eerie, luminous.
>
> `STYLE`

**`raw/plain.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 2K  
Drawn from [`art/look/hook.png`](art/look/hook.png).  

> A completely plain, blank sheet: the clean back of a painting, nothing on it. `TEXT 1`
>
> Almost nothing soaked through: only a few very pale ochre and lilac tide marks, some pin-prick dots of sepia ink, long hair-thin fibres. Even tone from corner to corner, no vignette, no picture, no pattern, no text.
>
> Beautiful, quiet, delicate, luminous.
>
> `STYLE`

**`raw/town.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 2K  
Drawn from [`art/bg_town.png`](art/bg_town.png), [`art/look/hook.png`](art/look/hook.png).  

> The BACK of a painted sheet. Reference 1 is the painting on the front. Draw the plain unpainted reverse side of that same sheet, where only a ghost of the painting has soaked through. `TEXT 1`
>
> The ghost: keep exactly the same framing, the same positions and the same sizes as reference 1, not mirrored, but faint, about a fifth of its strength: the heaviest black ink lines come through as soft broken sepia-violet lines, thinner and interrupted, with small round dots where the ink pooled; the strong colours come through only as pale blurred stains, dusty blue behind the sky, peach and rose behind the clouds, pale gold behind the light on the sea, grey-green behind the hills, a faint coral stain behind the train. Large areas stay clean cream paper. At first glance it is a blank cream page; at second glance you recognise the town. No readable text anywhere, no people.
>
> Beautiful, quiet, delicate, luminous.
>
> `STYLE`

**`raw/skin.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 2K  
Drawn from [`art/look/clerk.png`](art/look/clerk.png), [`art/look/hook.png`](art/look/hook.png).  

> The BACK of a folded person, where the skin was. Draw the plain reverse side of flat paper skin filling the whole frame: it is warm cream Japanese paper, slightly rosier and smoother than the tags in the last reference, and only the drawing's ink has soaked through from the other side. `TEXT 1`
>
> What soaked through: very pale rose and cool violet cel-shadow shapes with soft borders, large and calm, a few long elegant sepia-violet contour lines, thin and broken, that wander like faint veins, and some small patches of fine parallel ink hatching, all very faint. Mostly clean luminous cream-rose paper. No body, no face, no eye, no hand, no hair, no wound, no blood, no text.
>
> Beautiful, quiet, delicate, a little uncanny.
>
> `STYLE`

**`raw/room.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 2K  
Drawn from [`art/bg_office_wide.png`](art/bg_office_wide.png), [`art/look/hook.png`](art/look/hook.png).  

> The BACK of a painted sheet. Reference 1 is the painting on the front. Draw the plain unpainted reverse side of that same sheet, where only a ghost of the painting has soaked through. `TEXT 1`
>
> The ghost: keep exactly the same framing, the same positions and the same sizes as reference 1, not mirrored, but faint, about a fifth of its strength: the heaviest black ink lines of beams, window bars, shelves, counter and floor tiles come through as soft broken sepia-violet lines, thinner and interrupted, with small round dots where the ink pooled; the strong colours come through only as pale blurred stains, faded teal behind the walls, amber behind the sunlit counter, dusty violet behind the ceiling, pale rose and blue behind the window. The woman is only a pale navy-violet stain in the shape of a standing figure, with no face at all. The poster and the tags are blank pale shapes. Large areas stay clean cream paper. At first glance it is a blank cream page; at second glance you recognise the room. No readable text anywhere.
>
> Beautiful, quiet, delicate, luminous.
>
> `STYLE`

**`raw/sky.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 2K  
Drawn from [`art/bg_town.png`](art/bg_town.png), [`art/look/hook.png`](art/look/hook.png).  

> The BACK of a painted sky. Reference 1 shows the front: a deep blue evening sky with huge pink, orange and gold summer clouds. Draw the plain unpainted reverse side of a sheet that holds only that sky and those clouds, no sea, no land, no window. `TEXT 1`
>
> What soaked through from the front: the towering clouds as pale blurred peach, rose and lemon stains with soft broken sepia-violet traces of their inked edges; behind them the deep blue as dusty pale blue and lilac blooms with fine tide lines; small dots where the ink pooled; about a fifth of the strength of the front. Large areas stay clean cream paper. At first glance a blank cream page; at second glance a sky. No text, no birds, no sun.
>
> Beautiful, quiet, delicate, luminous.
>
> `STYLE`

**`raw/plain2.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 2K  
Drawn from [`art/look/hook.png`](art/look/hook.png).  

> A completely plain, blank sheet of paper filling the whole frame: the clean back of a painting. The surface is hand-made warm cream Japanese paper, painted in gouache by a background painter: pale cream like the paper tag in the last reference, long hair-thin fibres lying in all directions, tiny flecks, a soft uneven wash. It is an endless texture cut out of the middle of a much larger sheet: `TEXT 2`
>
> Nothing is drawn on it. Only very pale, wide ochre and lilac tide marks where a little water once dried, a few pin-prick dots of sepia ink, and the fibres. No picture, no pattern, no lines, no hatching, no text.
>
> Beautiful, quiet, delicate, luminous.
>
> `STYLE`

**`raw/cloth_check2.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 2K  
Drawn from `raw/plain2.png`, [`art/look/hook.png`](art/look/hook.png).  

> The BACK of a coat of folded cloth, laid perfectly flat and filling the whole frame. Reference 1 is the plain paper it is made of. Reference 2 shows the front of the cloth: mustard-yellow with a brown window-check of single wide bands. Draw the reverse side: the same warm cream paper, with only the check soaked through from the other side. The surface is hand-made warm cream Japanese paper, painted in gouache by a background painter: pale cream like the plain paper of reference 1, long hair-thin fibres lying in all directions, tiny flecks, a soft uneven wash. It is cut out of the middle of a much larger sheet: `TEXT 2`
>
> What soaked through: a large regular window-check of single brown bands, each band one sixth as wide as the squares between them, some running exactly horizontal and some exactly vertical, dead straight as if ruled, evenly spaced, four squares across the frame and seven down, right up to all four edges. The bands are pale sepia-violet, about a third of the strength of the front, soft at their borders, broken here and there where the paper held, and made of the small dotted diagonal imprint of the weave, a little darker where two bands cross. The squares are clean cream paper with faint uneven mustard stains and a few loose ochre threads. No garment shape, no buttons, no seams, no text, no person.
>
> Beautiful, quiet, delicate, luminous.
>
> `STYLE`

**`raw/sky2.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 2K  
Drawn from `raw/plain2.png`, `test/bg_town_mix3.png` (no longer in the folder), [`art/bg_town.png`](art/bg_town.png).  

> The BACK of a sheet with a painted sky. Reference 1 is the plain paper. Reference 2 shows how paint soaks through to the back of such a sheet: match that look exactly. Reference 3 is the front, use only its sky and clouds. The surface is hand-made warm cream Japanese paper, painted in gouache by a background painter: pale cream like the plain paper of reference 1, long hair-thin fibres lying in all directions, tiny flecks, a soft uneven wash. It is cut out of the middle of a much larger sheet: `TEXT 2`
>
> Draw only sky, from the top edge to the bottom edge, no horizon, no sea, no land, no window: huge towering summer clouds stacked over the whole height of the frame, some cut by the left and right edges. They have soaked through only as pale blurred peach, rose and lemon stains on cream paper, with soft broken sepia-violet traces and pooled ink dots along the heaviest edges; between the clouds the deep blue of the front comes through as dusty pale indigo and lilac blooms with fine tide lines. Large areas stay clean cream paper, spread evenly. At first glance a blank cream page; at second glance a sky. No text, no birds, no sun.
>
> Beautiful, quiet, delicate, luminous.
>
> `STYLE`

</details>

<details>
<summary><b>art/lib/town</b>, 19 kept</summary>

Text that several prompts here share:

> `TEXT 1` Everything that remains stays exactly where it is, at exactly the same size and position in the picture, line for line, same colours, same light, same brushwork. Do not zoom, crop, shift, enlarge, redraw or recompose. No people, no text, no border.

**`work/p1.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 4K  
Drawn from `work/canvas.png`.  

> Take this exact painting and make two changes only. (1) The flat grey border around it is empty canvas: paint the scene onwards into it on all four sides, seamlessly, so the painting fills the whole picture. (2) Remove the wooden window completely: no window frame on the left, right or top, no opened sash with glass at the bottom, no sill, no brass latches. Where the window was, continue the view outside: at the bottom left more hydrangea bushes and leaves, at the bottom right the station platform paving running towards us in low sun, on the right the station roof, wall and bench continue, on the left sea and sky and hydrangeas continue, at the top more deep blue sky with the thin pink clouds. Everything else stays exactly where it is, at exactly the same size and position in the picture, line for line: the same clouds, sea, sun glitter, headland, houses, lighthouse, boats, poles and wires, cream and orange train, station canopy, bench. Do not zoom, crop, shift or recompose. No people, no text, no frame, no border.
>
> `STYLE`

**`work/p2.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 4K · only a reference for `work/track.png`  
Drawn from `work/p1.png`.  

> This exact painting with one change only: the cream and orange train is gone. Where it stood we now see the empty railway track with its rails, sleepers and ballast running away along the platform edge into the distance, the low stone wall and wooden fence beside the track, hydrangeas and the tile-roofed houses behind, all continued naturally. The station canopy, posts, lamp, bench, platform paving, poles, wires, flowers, houses, sea and sky are untouched. Everything that remains stays exactly where it is, at exactly the same size and position in the picture, line for line, same colours, same light. Do not zoom, crop, shift or recompose. No people, no text, no frame, no border.
>
> `STYLE`

**`work/p5.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 4K  
Drawn from `work/p1.png`.  

> This exact painting with all land taken away: no headland, no hills, no trees, no houses, no harbour, no boats, no poles, no wires, no train, no platform, no station, no flowers. Only the same sky with the same clouds above, and below the same straight horizon line the same open sea, violet near the horizon and turning teal towards the viewer, filling the whole width and running all the way down to the bottom edge, with the same column of golden sun glitter in the same place under the sun, spreading into broken golden flecks towards us, small hand-inked wave lines getting larger towards the bottom. Everything that remains stays exactly where it is, at exactly the same size and position in the picture, line for line, same colours, same light. Do not zoom, crop, shift or recompose. No people, no text, no frame, no border.
>
> `STYLE`

**`work/p6.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 4K  
Drawn from `work/p1.png`.  

> This exact painting with every cloud taken away and all land taken away. A completely clear, cloudless evening sky, painted in smooth gouache with fine brush texture: the same deep ultramarine blue at the top, passing down through softer blue and lavender to rose pink and a thin band of glowing peach just above the same straight horizon line, which stays at exactly the same height. Below it only the same open sea to the bottom edge. No clouds, no wisps, no streaks, no stars, no sun disc, no birds. Everything that remains stays exactly where it is, at exactly the same size and position in the picture, line for line, same colours, same light. Do not zoom, crop, shift or recompose. No people, no text, no frame, no border.
>
> `STYLE`

**`work/p3.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 4K  
Drawn from `work/p1.png`.  

> This exact painting with the whole foreground taken away: no train, no railway track, no fence, no platform, no paving, no station building, no canopy roof, no posts, no lamp, no bench, no big hydrangea bushes, no telegraph poles, no wires. In their place the hillside town continues all the way down to the bottom edge and to the right edge: more tile-roofed wooden houses with warm windows, narrow lanes and stone steps, garden walls, green and gold trees, small hydrangea gardens, seen from the same high viewpoint in the same low sun, on the left the harbour shore and town roofs. The sky, clouds, sea, sun glitter, headland, hills, houses on the hillside, lighthouse, breakwater and boats are untouched. Everything that remains stays exactly where it is, at exactly the same size and position in the picture, line for line, same colours, same light. Do not zoom, crop, shift or recompose. No people, no text, no frame, no border.
>
> `STYLE`

**`work/rejected/train.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 4K, clear background  
Drawn from `work/p1.png`.  

> Only the cream and orange two-car local train from this painting, cut out as a separate cel layer on a fully transparent background. The train is at exactly the same place, size, angle and perspective in the picture as in the painting, and it is complete: the wooden station posts that stood in front of it are gone, so its side, windows, doors, wheels and both cars are drawn whole. Nothing else: no platform, no track, no ground shadow, no post, no wires, no houses, no sky. Destination board blank. No people.
>
> `STYLE`

**`work/p4.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 4K  
Drawn from `work/p1.png`.  

> This exact painting with everything built by people taken away: no houses, no roofs, no walls, no harbour, no breakwater, no lighthouse, no boats, no poles, no wires, no train, no track, no platform, no station, no flowers beds, no bench. Only nature is left: the same sky and clouds, the same sea with the sun glitter, the same far headland, and the same hillside of dense round green and gold trees sloping down from the right to a rocky shore with small waves, the forest continuing down over the whole right side and across the whole bottom of the picture where the town and the station were. Everything that remains stays exactly where it is, at exactly the same size and position in the picture, line for line, same colours, same light. Do not zoom, crop, shift or recompose. No people, no text, no frame, no border.
>
> `STYLE`

**`work/rejected/station.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 4K, clear background  
Drawn from `work/p1.png`.  

> Only the foreground from this painting, cut out as a separate cel layer on a fully transparent background: the station building at the right with its tiled canopy roof, wooden posts and braces, hanging lamp, windows and bench, the whole stone platform paving down to the bottom edge, the railway track beside it, the low wall and wooden fence, and the big hydrangea bushes at the lower left. All at exactly the same place, size and perspective in the picture as in the painting, line for line. Fully transparent everywhere else, also under the canopy between the posts: no train, no houses, no hills, no trees, no sea, no sky, no telegraph poles, no wires. No people, no text.
>
> `STYLE`

**`work/rejected/cmid.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 4K, clear background  
Drawn from `work/p5.png`.  

> Only the lower cloud bank at the left of this painting (the long heaped cumulus bank left of the centre), cut out as a separate cel layer on a fully transparent background. It is at exactly the same place and size in the picture as in the painting, billow for billow, same butter yellow, apricot and coral light with cool violet shadow shapes. The tall tower in front of it at the right is gone, so the bank continues behind it to the right for another third of the picture width with lower rounded billows and then tapers off. Crisp hand-painted edges, its flat base breaks into thin violet and pink streaks. Nothing else: no sky, no blue, no high wisps, no sea, no land.
>
> `STYLE`

**`work/cfar.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 4K  
Drawn from `work/p5.png`.  

> This exact painting with one change only: the big heaped cumulus clouds in the middle are gone, both the tall tower at the right and the lower bank at the left. Only the thin feathery pink wisps high in the sky remain, exactly where they are, and the flat bands of pink, peach and lavender stratus streaks lying low above the horizon, which now continue across the whole width. Where the big clouds were we see clear sky passing smoothly from ultramarine to soft blue to lavender and rose. The sea and the horizon are untouched. Everything that remains stays exactly where it is, at exactly the same size and position in the picture, line for line, same colours, same light. Do not zoom, crop, shift or recompose. No people, no text, no frame, no border.
>
> `STYLE`

**`work/rejected/window.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 4K, clear background  
Drawn from `work/canvas.png`.  

> Only the wooden window from this painting, cut out as a separate cel layer on a fully transparent background: the dark timber frame standing at the left and right edges, and at the bottom the opened slanted sash with its three glass panes full of sunset reflections, its brass handle and two brass stays, and the wooden sill below in striped evening light. It is at exactly the same place and size in the picture as in the painting, line for line. The flat grey border around the painting is empty canvas: there the timber frame, the sill and the wooden wall below it simply continue outwards to the edges of the picture. The whole opening of the window is fully transparent: no sky, no clouds, no sea, no houses, no flowers, no train, no platform outside the panes. No people, no text.
>
> `STYLE`

**`work/rejected/poles.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 4K, clear background  
Drawn from `work/p1.png`.  

> Only the two big wooden telegraph poles from this painting with their crossbars, white insulators and thin black sagging wires, cut out as a separate cel layer on a fully transparent background: the tall pole at the left and the smaller pole near the centre, and the wires running between them and off to the left. The poles are complete down to the ground. All at exactly the same place and size in the picture as in the painting, line for line. Nothing else: no flowers, no houses, no sea, no sky, no train, no fence.
>
> `STYLE`

**`work/cbig.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 4K  
Drawn from `work/p5.png`.  

> This exact painting with one change only: the lower cumulus bank left of the centre is gone. The tall towering cumulus cloud right of the centre with its front puffs stays exactly as it is, billow for billow, and its left flank, where the bank covered or touched it, is finished with its own rounded sunlit billows over a flat violet base. Where the bank stood we now see clear blue sky, softening to lavender and rose near the horizon. The thin pink wisps high in the sky, the flat streaks low above the horizon and the sea are untouched. `TEXT 1`
>
> `STYLE`

**`work/cmid.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 4K  
Drawn from `work/p5.png`.  

> This exact painting with one change only: the tall towering cumulus cloud right of the centre is gone, with its front puffs. The lower cumulus bank left of the centre stays exactly as it is and continues to the right, behind where the tower stood, with more low rounded billows of the same size and the same butter yellow, apricot and coral light and violet shadow shapes, getting lower and tapering off near the right edge. Where the tower stood higher up we now see the clear ultramarine sky. The thin pink wisps high in the sky, the flat streaks low above the horizon and the sea are untouched. `TEXT 1`
>
> `STYLE`

**`work/poles.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 4K  
Drawn from `work/p1.png`.  

> This exact painting, but everything except the two big telegraph poles is painted over with one perfectly flat, even, pure green colour (#00FF00) like a cel painter's mask: no texture, no gradient, no shadow in the green. Kept: the tall wooden pole at the left with its crossbars and white insulators, the smaller wooden pole near the centre, and all the thin black sagging wires between them and off to the left edge. Both poles are complete down to where they enter the ground. `TEXT 1`
>
> `STYLE`

**`work/window.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 4K  
Drawn from `work/canvas.png`.  

> This exact painting with two changes only. (1) Everything seen outside through the window opening is painted over with one perfectly flat, even, pure green colour (#00FF00) like a cel painter's mask: sky, clouds, sea, houses, trees, flowers, train, platform. The three glass panes of the opened slanted sash at the bottom keep their painted sunset reflections. (2) The flat grey border around the painting is empty canvas: there the dark timber window frame at the left and right, a timber lintel across the top, and the wooden sill and wooden wall boards below continue outwards to all four edges of the picture. The frame, sash, brass handle, brass stays, sill and its striped evening light are untouched. `TEXT 1`
>
> `STYLE`

**`work/station.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 4K  
Drawn from `work/p1.png`.  

> This exact painting, but everything behind the station foreground is painted over with one perfectly flat, even, pure cyan colour (#00FFFF) like a cel painter's mask: no texture, no gradient in the cyan. Flat cyan replaces the sky, clouds, sea, headland, hills, trees, all houses of the town, the train, the telegraph poles and the wires, also where they are seen under the canopy between the posts. Kept: the station building with its tiled canopy roof, posts, braces, hanging lamp, windows and bench, the stone platform down to the bottom edge, the empty railway track with rails, sleepers and ballast beside the platform, the low stone wall and wooden fence behind the track, and the big hydrangea bushes at the lower left with every leaf edge crisp. `TEXT 1`
>
> `STYLE`

**`work/train.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 4K  
Drawn from `work/p1.png`.  

> This exact painting, but everything except the cream and orange train is painted over with one perfectly flat, even, pure green colour (#00FF00) like a cel painter's mask: no texture, no gradient, no shadow in the green. The two-car train stays at its exact small size and position near the middle of the picture, and it is complete: the station posts that covered parts of it are gone and its side, windows, doors and wheels are drawn whole. Destination board blank. `TEXT 1`
>
> `STYLE`

**`work/track.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 4K  
Drawn from `work/station.png`, `work/p2.png`.  

> This exact painting, but only the railway line is kept and everything else is painted over with one perfectly flat, even, pure cyan colour (#00FFFF) like a cel painter's mask: no texture, no gradient in the cyan. Kept: the empty single railway track with its rails, sleepers and ballast, the low stone wall beside it and the wooden fence with small hydrangeas on the wall. It is complete: the canopy posts, the platform and the big hydrangea bushes that covered parts of it are gone, so the track, wall and fence run unbroken from the far distance near the right edge, along the same line, down towards us to the lower left until they leave the picture at the left edge, getting larger with perspective. Flat cyan replaces the sky, sea, town, station, canopy, posts, bench, platform paving and big bushes. The parts already visible stay exactly where they are, at exactly the same size and position, line for line, same colours, same light. Do not zoom, crop, shift or recompose. No train, no people, no text, no border.
>
> `STYLE`

</details>

## Cover and the rest

Pictures and clips made around the film.

<details>
<summary><b>cover</b>, 10 kept</summary>

**`work/b1.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 2K · only a reference for `work/b3.png`  
Drawn from [`art/clerk_sheet.png`](art/clerk_sheet.png), [`art/look/clerk.png`](art/look/clerk.png), [`art/look/hook.png`](art/look/hook.png), [`art/man_sheet.png`](art/man_sheet.png).  

> Key art for an anime horror short, vertical poster. The young lost-property clerk from the reference sheet (26, adult, navy double-breasted uniform with high collar and brass buttons, vermilion neckerchief, black hair in a low bun, blunt fringe, teal blue-green eyes) stands behind her counter facing us and holds out a small folded packet to us on her two open hands, politely, like something precious. The packet is in the exact centre of the picture, big, sharp and close to us: a neat hand-sized square folded from mustard wool coat cloth with a brown window check, flat dead-straight folds stacked like a folded shirt, tied with thin cream string. In the dark slit between two of its folds, one wide open human eye behind a small round spectacle lens looks straight at us: pale grey iris, tiny pupil. From the string hangs a cream paper luggage tag with the handwritten words "don't unfold me." in black ink, large and perfectly readable, spelled exactly like that, on one or two lines.
>
> Above the packet her face, close, calm, head tilted a little, half in amber light, half in violet shadow, her teal eyes looking straight at us as well. Perfect elegant hands: exactly four fingers and a thumb each, natural joints, short clean nails; a thin red cord tied round her LEFT wrist (the wrist on the right side of the picture). Behind her, softer and simpler: the pigeonhole shelves of the lost-property office in deep teal and violet, golden sunbeams falling diagonally from the window on the left, floating dust.
>
> Composition: her face in the upper third, packet and hands in the middle, the lowest fifth of the picture is only calm dark navy cloth and shadow, without detail. Bright, luminous, saturated golden light; strong silhouette, readable at the size of a stamp. No other text anywhere.
>
> `STYLE`

**`work/c1.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 2K · only a reference for `work/c2.png`  
Drawn from [`art/bg_town.png`](art/bg_town.png), [`art/clerk_sheet.png`](art/clerk_sheet.png), [`art/bg_platform.png`](art/bg_platform.png), [`art/look/clerk.png`](art/look/clerk.png).  

> Key art for an anime horror short, vertical poster, a breathtaking impossible view. A young station clerk (26, adult, navy uniform dress with vermilion neckerchief, black hair in a low bun, as in the reference sheet) stands alone, small, full figure, on an old seaside railway platform at golden hour, in the lower middle of the picture, seen from behind and a little to one side, her head turned back over her shoulder to look at us. In front of her the whole world is being folded shut like a sheet of paper: along one dead-straight horizontal crease in the bay, the sea, the harbour town with tiled roofs, the green hills and the railway line bend up at an exact right angle and stand vertically like the other half of an open book, filling the upper part of the picture, so that we look at the roofs, streets, boats and glittering sea of the folded half from above, as on a wall. A cream and orange local train runs along the rail that now climbs straight up the standing half. A second dead-straight crease shines as a thin line of white-gold light. The top edge of the folded world is cut dead straight like the edge of a sheet of paper, showing a thin warm cream paper edge, and above it a strip of the ordinary evening sky with huge pink and gold clouds. The folded parts are flat, exact panels, never bent or melted.
>
> On the platform to her left and right, where the other passengers stood, lie six small neat square packets of folded clothes (dress cloth, suit cloth, school-teacher tweed, a raincoat, an apron, a fisherman's jacket), each tied with string, each casting a long violet shadow.
>
> Pink, violet and blue hydrangeas in one lower corner. Saturated amber, pink and gold light against teal sea and violet shadow, bright and luminous. The top 25 percent of the picture (sky) is calm enough to carry a title later. No text anywhere.
>
> `STYLE`

**`work/a_plate.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 2K, clear background  
Drawn from [`art/clerk_sheet.png`](art/clerk_sheet.png), [`art/look/clerk.png`](art/look/clerk.png), [`art/man_flat.png`](art/man_flat.png).  

> The young station clerk from the reference sheet (26 years old, adult), a perfectly frontal, perfectly upright, almost symmetrical portrait, head and shoulders, seen straight on at eye level. Nose, lips, chin, collar and the knot of the vermilion neckerchief lie exactly on one vertical centre line; both eyes are at exactly the same height. She looks straight into our eyes. Teal blue-green irises, very detailed, slightly too wide open, small pupils; tired beautiful eyes with fine lashes; lips barely parted; she is holding her breath. Pale face. Blunt black fringe that stays above the eyes, low bun, a few loose fine strands. Navy double-breasted uniform with high collar and white piping, brass buttons, vermilion neckerchief.
>
> Strong warm amber evening light from the left on her left-of-picture cheek and hair, cool violet hatched shadow on the right-of-picture side of her face.
>
> She is a flat body of printed paper cut out exactly along her own outline: a clean cut silhouette with a hair-thin warm cream paper edge all the way round. The whole figure is inside the picture with free space above her head and at both sides; the head is large, about 55 percent of the picture width; the shoulders end at a clean straight cut at the bottom. Completely transparent background, nothing behind her, no shadow, no text.
>
> `STYLE`

**`work/c2.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 2K  
Drawn from `work/c1.png`, [`art/bg_town.png`](art/bg_town.png), [`art/clerk_sheet.png`](art/clerk_sheet.png).  

> Redraw this key art for an anime horror short (first reference) with the same station clerk, the same platform, the same six tied packets of folded clothes, hydrangeas, light, clouds and palette, but make the fold of the world unmistakable: this is NOT a board or a screen standing in the sea, it is the land itself bent up.
>
> The ground in front of the platform is one continuous country: at the left the glittering sea with the sun's golden path, in the middle the curved shoreline and a harbour wall, at the right tiled roofs, trees and the single railway track that starts beside the platform and runs straight away from us. Halfway up the picture this ground meets one dead-straight horizontal crease, a hairline of white-gold light from the left picture edge to the right picture edge. At the crease everything continues without any break and climbs exactly vertically: the same shoreline, the same golden path on the water, the same roofs seen from directly above, the same track with a cream and orange local train driving straight up it. Every line crosses the crease at the same point, only its direction changes by ninety degrees. The standing half fills the full width of the picture and is cut off at both sides by the picture edges. It is one shade cooler and more violet than the ground because it stands against the light, and it throws a wide straight-edged shadow band onto the ground near the crease.
>
> Its top edge is cut dead straight like a sheet of paper, thin, with a hair of warm cream paper edge; the right end of that top edge is folded over towards us once more as a clean flat triangle that shows the plain cream back of the paper. Above it, in the top quarter of the picture, only calm deep blue evening sky with big pink and gold clouds, room for a title.
>
> The clerk stands small and complete in the lower middle on the platform, back three-quarters to us, head turned to look at us over her shoulder, wind in her loose hair and vermilion neckerchief, the thin red cord on her LEFT wrist, long violet shadow. All fold panels are flat with exact straight edges, nothing bends or melts. No text anywhere.
>
> `STYLE`

**`work/a_bg_shelf.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 2K  
Drawn from [`art/bg_shelf_packets.png`](art/bg_shelf_packets.png).  

> Background plate only, no people, no text: a wall of old wooden pigeonholes seen exactly straight on, filling the whole vertical picture edge to edge, about five columns and nine rows, every pigeonhole holding one neat square packet of folded clothes tied with thin cream string, every cloth different (mustard check, vermilion silk, teal raincoat, white school blouse, violet kimono with small waves, green tweed, pink floral dress, navy stripes), each with a small blank cream paper tag. In many of the packets there is a dark straight slit between two folds and in it one wide open human eye, each a different colour, all of them looking straight at us. Warm low sunbeams fall diagonally from the upper left across the shelf, bright glowing amber on the cloth and wood, violet hatched shadow in the holes, floating golden dust. Bright, luminous and saturated, not dark, slightly softer and simpler in the ink lines than a foreground would be. Tags are blank: no writing anywhere.
>
> `STYLE`

**`work/c3.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 2K  
Drawn from `work/c_guide.png`, [`art/clerk_sheet.png`](art/clerk_sheet.png), `work/c2.png`.  

> The first reference image is a finished key-art picture with a rough block-in painted over its middle strip. Finish it: repaint the whole picture as one seamless finished frame, keeping the composition, camera, sky, clouds, standing half of the world with its train, platform, six tied packets, hydrangeas, light and palette exactly as they are.
>
> Only the ground strip between the platform and the glowing horizontal crease is new. Follow the block-in exactly there: one wide single railway track, its bed as broad as the platform shed at our end, whose two rails run away from us and touch the glowing crease at exactly the two points where the two rails of the standing half begin, so that each rail bends sharply upwards by ninety degrees at the crease and carries on straight up under the train; a sandy shore with a line of white foam that touches the crease exactly where the foam line of the standing half begins; between shore and track, green gardens with a few tiled roofs, hydrangeas and a low wooden fence. No second lighthouse, no second harbour on the ground strip, only open water with the sun's golden path at the left, which also continues straight across the crease.
>
> The standing half fills the full width of the picture behind the shed: its left and right side edges are NOT visible, it runs out of the picture on both sides. Its top edge is cut dead straight like thin paper with a hair of cream edge, and its upper right corner is folded over towards us as a clean flat triangle showing the plain cream back of the paper, larger than now, about a fifth of the picture width.
>
> The crease is one razor-sharp dead-straight hairline of white-gold light across the full width.
>
> The clerk (second reference for face and costume): same place, a quarter larger than now, seen from behind and a little to the side, head turned over her shoulder so that her pale calm face and teal blue-green eyes look straight at us; low bun, loose strands and vermilion neckerchief moving in the wind, plain navy cuffs without buttons, the visible wrist is bare, no cord. Bright luminous saturated golden evening light. No text anywhere.
>
> `STYLE`

**`work/b3.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 2K · only a reference for `work/f1.png`  
Drawn from `work/b1.png`, [`art/v2/hook.png`](art/v2/hook.png), [`art/clerk_sheet.png`](art/clerk_sheet.png).  

> Key art for an anime horror short, vertical poster. Take the woman, her face, her slight head tilt, her calm look, her hair, her light and her beautiful hands from the first reference, and the folded packet from the second reference.
>
> The young lost-property clerk (26, adult) faces us and holds out the packet to us on her two open palms, politely, like something precious. The packet is real folded wool coat cloth, exactly like the second reference: a neat hand-sized square of mustard cloth with a big brown window check, folded like a perfectly pressed shirt into five or six thin flat even layers, straight crisp edges, soft woven texture; clearly cloth, not a box, not a parcel, no lid. We see its square top from above, foreshortened, and its front edge with the stacked layers. At the front edge the top layer is lifted a little into a wide dark almond-shaped gap, and from inside this gap one big wide-open human eye stares straight at us through a round thin-rimmed spectacle lens: clean pale white, light grey iris with a dark ring, tiny black pupil, dark lashes, pale skin and a little brown hair around it. The eye is large, a quarter of the packet's width, brightly lit by the sun, impossible to miss even in a tiny picture.
>
> Thin cream string is tied over the top of the packet, and from it hangs a cream paper luggage tag at the lower right, clear of the eye, with the handwritten words "don't unfold me." in black ink, perfectly readable, spelled exactly like that.
>
> Composition: the top of her hair is just inside the picture; her face fills the upper third; the packet with both hands sits exactly in the middle; the fingertips end at two thirds of the picture height; below them only the front of her navy double-breasted uniform jacket in soft blue-violet light with two rows of brass buttons at the outer sides, calm, simple, clearly lighter than black.
>
> Fitted navy sleeves with plain navy cuffs, no white edge at the cuffs. Exactly four fingers and a thumb on each hand, thumbs on the outer sides, a thin red cord tied round her LEFT wrist, the wrist on the right side of the picture. Teal blue-green eyes looking straight at us. Behind her the pigeonhole shelves in teal and violet, simple and soft, with golden sunbeams and dust from the window on the left. Bright, luminous, saturated. No other text anywhere.
>
> `STYLE`

**`work/b4.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 2K  
Drawn from `work/b_pad.png`, [`art/clerk_sheet.png`](art/clerk_sheet.png).  

> The first reference image is a finished key-art picture placed a little smaller on a blurred canvas. Extend it to fill the whole canvas: paint the missing margin on all four sides so that it becomes one seamless picture with no visible border: at the top the last curve of her hair and dark shelf above it, at the left more of the golden window, at the right more pigeonholes, at the bottom more of her navy double-breasted jacket with the same soft blue-violet light, one more calm area without buttons in the middle.
>
> Keep everything inside the finished part exactly as it is: the same face, eyes, tilt, hair, hands, fingers, red cord, packet, string, tag, position and size. Improve only this: the big human eye in the dark gap of the packet is a little larger and brighter, clean pale white, light grey iris with a dark ring, tiny black pupil looking straight at us behind the round spectacle lens. The tag reads exactly "don't unfold me." Nothing else is written anywhere.
>
> `STYLE`

**`work/w1.png`** · picture, GPT Image 2.6 Sunburst, 16:9, 2K  
Drawn from `work/b3.png`, [`art/v2/hook.png`](art/v2/hook.png), [`art/clerk_sheet.png`](art/clerk_sheet.png).  

> Recompose this key art for an anime horror short as a wide landscape picture, 16:9. The same young lost-property clerk (26, adult), the same calm face with a slight head tilt, the same light, hair, navy double-breasted uniform with brass buttons and vermilion neckerchief, the same two beautiful hands with a thin red cord round her LEFT wrist (the wrist on the right side of the picture), plain navy cuffs, and the same folded mustard packet with big brown window check, cream string and cream tag as in the first reference picture. The packet is real folded coat cloth in five or six thin even flat layers with crisp straight edges. In the lifted dark gap at its front edge one big wide-open human eye stares straight at us through a round thin-rimmed spectacle lens: clean pale white, light grey iris with a dark ring, tiny black pupil, large and brightly lit, impossible to miss even in a tiny picture. The tag reads exactly "don't unfold me." in handwritten black ink, large and perfectly readable. Exactly four fingers and a thumb on each hand, thumbs on the outer sides. Her teal blue-green eyes look straight at us.
>
> Composition: she stands behind her counter in the right half of the picture, the middle line of her face at two thirds of the picture width, her head complete with a little air above it, leaning slightly forward and holding the packet far out towards us, so that packet and hands are big and close to the camera, in the right half as well, complete inside the picture with the fingertips above the lower edge. The left 45 percent of the picture is quiet and deep: the pigeonhole wall of the lost-property office in teal and violet, every pigeonhole holding a neat folded packet of different cloth with a small blank tag, softer and simpler than the foreground, crossed by broad golden sunbeams with floating dust from a tall window at the far left edge. This left part stays calm in contrast so that a large title can be laid over it later. Bright, luminous, saturated golden light against teal and violet. No other text anywhere.
>
> `STYLE`

**`work/f1.png`** · picture, GPT Image 2.6 Sunburst, 4:3, 2K  
Drawn from `work/b3.png`, [`art/v2/hook.png`](art/v2/hook.png), [`art/clerk_sheet.png`](art/clerk_sheet.png).  

> Recompose this key art for an anime horror short as a landscape picture, 4:3. The same young lost-property clerk (26, adult), the same calm face with a slight head tilt, the same light, hair, navy double-breasted uniform with brass buttons and vermilion neckerchief, the same two beautiful hands with a thin red cord round her LEFT wrist (the wrist on the right side of the picture), plain navy cuffs, and the same folded mustard packet with big brown window check, cream string and cream tag as in the first reference picture. The packet is real folded coat cloth in five or six thin even flat layers with crisp straight edges. In the lifted dark gap at its front edge one big wide-open human eye stares straight at us through a round thin-rimmed spectacle lens: clean pale white, light grey iris with a dark ring, tiny black pupil, large and brightly lit, impossible to miss even in a tiny picture. The tag reads exactly "don't unfold me." in handwritten black ink, large and perfectly readable. Exactly four fingers and a thumb on each hand, thumbs on the outer sides. Her teal blue-green eyes look straight at us.
>
> Composition: she faces us exactly in the middle of the picture, head complete with a little air above it, her face in the upper half, packet and hands big and close to us in the middle of the picture, the fingertips end at three quarters of the picture height; below them only the calm navy front of her jacket and her wide sleeves in soft blue-violet light, so that a large title can be laid over the lowest quarter later. At the left the tall window with golden evening light and broad sunbeams with dust, at the right and behind her the pigeonhole wall in teal and violet, every pigeonhole holding a neat folded packet of different cloth with a small blank tag, softer and simpler than the foreground. Bright, luminous, saturated. No other text anywhere.
>
> `STYLE`

</details>

## Sound

Raw recordings as they came from the service; the scripts beside them trim, layer and place them. Voice names are read from the file names when the ledger does not have them.

<details>
<summary><b>sound/ambience</b>, 9 kept</summary>

| file | kind | asked for |
|---|---|---|
| `raw/gulls_b.mp3` | sound effect 30 s | Sparse lonely seagull cries far off over the sea, long pauses between calls, natural outdoor reverb |
| `raw/higurashi_a.mp3` | sound effect 30 s | Japanese evening cicadas, higurashi, a chorus of tanna japonensis singing kana-kana-kana from a wooded hillside at sunset, clear descending metallic trills overlapping from several trees, field recording, no music, no voices |
| `raw/still_b.mp3` | sound effect 30 s | Inside a large sheet of paper held perfectly still, faint dry papery air, extremely quiet, close, eerie stillness, no music, no melody |
| `raw/railcar_a.mp3` | sound effect 30 s | Old diesel railcar idling at a small country station platform, heard from inside a building, soft low steady engine rumble, distant, no horn |
| `raw/cicadas_far.mp3` | sound effect 30 s | Distant constant shimmering drone of many summer cicadas in trees, heard through an open window from inside a quiet wooden room, warm evening, no birds, no music |
| `raw/room_b.mp3` | sound effect 30 s | Near-silent interior room tone, old wooden room, soft warm air, very low hum, no events |
| `raw/gull_c.mp3` | sound effect 10 s | Black-tailed gulls, umineko, mewing like cats, two or three distant calls over a harbour, natural, clean background |
| `raw/sea_b.mp3` | sound effect 30 s | Distant ocean surf heard from high on a hillside, a soft continuous airy wash that slowly swells and falls, far away, no splashes, no bubbles, no birds |
| `raw/sea_c.mp3` | sound effect 30 s | Far-off calm sea at evening, gentle hush of long slow waves on a beach a kilometre away, smooth, airy, quiet |

</details>

<details>
<summary><b>sound/end</b>, 12 kept</summary>

| file | kind | asked for |
|---|---|---|
| `raw/inhale_crowd_b.mp3` | sound effect 4 s | Many people very quietly gasp in one soft breath together and then hold it, hushed, close, dry room, silence afterwards, no voice, no words. |
| `raw/inhale_crowd_a.mp3` | sound effect 4 s | A hundred people in one quiet wooden room all breathe in softly through the nose at the same moment, then hold their breath in complete silence. No voices. |
| `raw/tick_tissue.mp3` | sound effect 8 s | Foley, ten separate takes with silence between them: two small pieces of dry tissue paper parting with one soft tiny click, like an eyelid opening. Extremely close, dry, very quiet. |
| `raw/inhale_one.mp3` | sound effect 3 s | One small soft breath in through the nose, a young woman waking up, extremely close microphone, dry, then held. No voice. |
| `raw/exhale_crowd_a.mp3` | sound effect 5 s | A hundred people in one quiet wooden room slowly breathe out together, one very long soft exhale through barely open lips, fading away. No voices, no words. |
| `raw/tick_paper.mp3` | sound effect 8 s | Foley, twelve separate takes with silence between them: one tiny dry tick of stiff paper popping open by a few millimetres. Extremely close, dry, very short. |
| `raw/mbox_note_a.mp3` | sound effect 5 s | One single note of an old music box: one steel tine plucked once, warm and slightly dull, long ring fading to silence. No melody, no other notes. |
| `raw/mbox_mech.mp3` | sound effect 6 s | The tiny clockwork of an old music box running down: soft regular ticking of a small gear that slows and stops. No notes, no melody, close, dry. |
| `raw/mbox_note_b.mp3` | sound effect 5 s | A single high note played once on an antique cylinder music box, close microphone inside the wooden case, soft pluck, long decay, then silence. |
| `raw/breaths_many.mp3` | sound effect 8 s | Foley, ten separate takes with silence between them: ten different people, men and women, each take one very small quick breath in through the nose, startled and quiet, then nothing. Extremely close, dry, no voices. |
| `raw/exhale_crowd_b.mp3` | sound effect 5 s | Very many people hidden behind paper let go of a held breath together, one long hushed airy sigh that slowly thins out to nothing. No voice, no words, no wind. |
| `raw/settle_wool.mp3` | sound effect 4 s | A small tightly folded packet of stiff wool cloth settles on a wooden counter: two tiny soft fibre creaks a second apart, then stillness. Extremely close, dry, silent room. |

</details>

<details>
<summary><b>sound/folds</b>, 10 kept</summary>

| file | kind | asked for |
|---|---|---|
| `raw/nail_b.mp3` | sound effect 1 s | A single tiny paper crease, one short dry tick, crisp thin paper folded once, macro microphone, no reverb, nothing else. |
| `raw/sheet_b.mp3` | sound effect 2.5 s | Heavy cardstock creased once, sharp dry crack running left to right along a straight line, isolated foley, very close, no reverb. |
| `raw/body_a.mp3` | sound effect 3 s | A person-sized sheet of thick stiff starched paper folds flat in one exact movement: air pushed out, heavy paper creak, one dry decisive crack, then total silence. Foley, no music, no voice. |
| `raw/wall_a.mp3` | sound effect 3.5 s | An enormous sheet of stiff card as big as a wall folds over once along a straight line: deep push of air, long fast dry crackle along the crease, one huge flat dry snap. No explosion, no wood, no metal, no music. |
| `raw/sheet_a.mp3` | sound effect 2.5 s | A poster-sized sheet of heavy stiff paper folded over once along a straight line: a quick push of air, a run of fine dry crackle racing along the crease, then one hard flat snap as it closes. Isolated foley, dry, silence afterwards. |
| `raw/crackle_a.mp3` | sound effect 4 s | Continuous slow crackle of one crease drawing itself through thick stiff paper, fine dry separate ticks, extreme close microphone, no hands, no reverb, no music. |
| `raw/snap_a.mp3` | sound effect 1 s | One single flat dry snap of stiff paper closing on itself, one hit only, very close microphone, dead dry, silence before and after. |
| `raw/swell_b.mp3` | sound effect 2.5 s | Small folded packet of stiff paper gently expanding then relaxing once, sparse tiny dry ticks and a faint soft fibre rustle, extreme close microphone, very quiet, silence at the end. |
| `raw/stroke_a.mp3` | sound effect 2 s | A bone folder pressed along a fold in thick stiff paper, one long steady straight stroke, fine dry grain, stops dead. Extreme close microphone, no room. |
| `raw/breath_b.mp3` | sound effect 3 s | Thin tissue paper sheets gently drawn together then apart once, like a slow inhale and exhale, soft dry rustle, two clear phases with a short pause between them, very close, no voice, no wind. |

</details>

<details>
<summary><b>sound/folds_b</b>, 19 kept</summary>

Text that several prompts here share:

> `TEXT 1` Isolated foley recording, very close microphone, dead dry studio booth, no reverb, no music, no voice, no background noise.

| file | kind | asked for |
|---|---|---|
| `raw/linen_snap.mp3` | sound effect 6 s | A heavily starched linen napkin snapped taut between two hands, four single sharp dry snaps, one second of silence between each. `TEXT 1` |
| `raw/card_snap.mp3` | sound effect 6 s | One new playing card bent and released with a single crisp click against a wooden table, five separate clicks with a second of silence between each. `TEXT 1` |
| `raw/tin_flex.mp3` | sound effect 6 s | A sheet of old corrugated roof tin flexed once by hand, one short dull metallic pop as the sheet oil-cans, four separate pops with silence between. `TEXT 1` |
| `raw/linen_crackle.mp3` | sound effect 5 s | Stiff over-starched linen shirt being slowly unfolded, tiny dry crackles of starch breaking, sparse and crisp. `TEXT 1` |
| `raw/tin_big.mp3` | sound effect 7 s | A very large sheet of roof tin lifted by wind and dropped flat once, one deep heavy metallic slam with a short shudder. `TEXT 1` |
| `raw/card_riffle.mp3` | sound effect 5 s | The corner of a deck of new playing cards run slowly under a thumb, even dry ticking, then a clean stop. `TEXT 1` |
| `raw/linen_press.mp3` | sound effect 6 s | A thumbnail pressing one hard straight crease into stiff starched linen, a dry fine-grained scrape about half a second long, repeated four times with silence between. `TEXT 1` |
| `raw/card_edge.mp3` | sound effect 5 s | One stiff playing card slapped flat on a wooden table, dry flat smack, four times with a second of silence between each. `TEXT 1` |
| `raw/tin_seam.mp3` | sound effect 6 s | A tinsmith folding a straight seam in thin roofing sheet metal with a folding brake, one slow dry metal crunch ending in a clean stop, twice. `TEXT 1` |
| `raw/sail_draw.mp3` | sound effect 6 s | Heavy stiff sail canvas dragged slowly over itself while being folded on a wooden dock, coarse dry cloth friction, then dropped flat with a soft heavy thud. `TEXT 1` |
| `raw/linen_lay.mp3` | sound effect 6 s | A crisply ironed folded cotton sheet patted flat with an open palm, one short dry soft pat, five times with a second of silence between. `TEXT 1` |
| `raw/tin_groan.mp3` | sound effect 6 s | A huge tin roof slowly bending under load, one long low dry creak of sheet metal and wooden rafters, building tension, then one hard clack and silence. `TEXT 1` |
| `raw/sail_crack.mp3` | sound effect 5 s | One single hard whip-crack of thick heavy canvas pulled suddenly tight by two people, then complete silence. `TEXT 1` |
| `raw/sail_lay.mp3` | sound effect 6 s | A thick stack of folded heavy canvas dropped flat on a wooden floor, one short soft deep thud with a puff of air, three times with silence between. `TEXT 1` |
| `raw/tin_damped.mp3` | sound effect 6 s | A thick steel roof sheet struck once with a leather mallet while held firmly, one short dead heavy metal thud with no ringing, four times with silence between. `TEXT 1` |
| `raw/roof_slam.mp3` | sound effect 6 s | A massive wooden and tin barn door slammed flat shut one single time, huge dry flat impact, no echo, then complete silence. `TEXT 1` |
| `raw/linen_air.mp3` | sound effect 5 s | A large freshly ironed cotton bed sheet billowed open once and sinking onto a bed, soft broad breathy rush of cloth and air, three times with silence between. `TEXT 1` |
| `raw/linen_flick.mp3` | sound effect 5 s | A stiff starched linen tablecloth flicked open once with a short crisp cloth snap, three times with one second of silence between. `TEXT 1` |
| `raw/linen_swell.mp3` | sound effect 5 s | A tightly folded bundle of stiff starched cloth slowly swelling and creaking, tiny dry fibres straining, very quiet, then settling. `TEXT 1` |

</details>

<details>
<summary><b>sound/foley_1</b>, 32 kept</summary>

| file | kind | asked for |
|---|---|---|
| `raw/string_slip.mp3` | sound effect 4 s | Foley: a bow of thin cotton string is pulled undone in one slow smooth pull, the string hisses through its own loop, comes free, and falls loosely on wood. Extremely close, dry, silent room. |
| `raw/uniform_lean.mp3` | sound effect 4 s | Foley: a person in a thick wool uniform leans slowly forward over an old wooden counter. Soft heavy wool rustle, then one small wood creak under the weight. Close, dry, no voice, no footsteps. |
| `raw/bell_tremble_a.mp3` | sound effect 4 s | A small brass counter bell trembling by itself on a wooden counter: the loose clapper barely chatters against the inside of the thin brass dome, a very fast, very quiet metallic shiver that swells and dies away. Close microphone, dry quiet room, nothing else. |
| `raw/button_tick.mp3` | sound effect 5 s | Foley, four separate takes with silence between them: one small brass coat button touches the edge of a varnished wooden counter, a single light tick each time. Close, dry. |
| `raw/tag_stir.mp3` | sound effect 6 s | Foley, five separate takes with silence between them: a small stiff cardboard luggage tag shifts and scrapes a few millimetres on a varnished wooden counter, tiny dry card sound. Very close, dry. |
| `raw/string_creak.mp3` | sound effect 5 s | Foley, four separate takes with silence between them: thin cotton twine pulled slowly tight around cloth, a tiny dry fibre creak. Extremely close, dry. |
| `raw/finger_graze.mp3` | sound effect 5 s | Foley, three separate takes with silence between them: one fingertip slides slowly over rough wool tweed cloth. Intimate, extremely close, dry, quiet. |
| `raw/tag_drop.mp3` | sound effect 6 s | Foley, four separate takes with silence between them: a small stiff cardboard luggage tag with a metal eyelet drops flat on a wooden counter from a few centimetres, one clean light tap, one tiny bounce. Very close, dry. |
| `raw/flap_lift.mp3` | sound effect 5 s | Foley, three separate takes with silence between them: the stiff starched flap of a folded wool coat is lifted open slowly with one fingertip, a short dry crackle at the crease, then the cloth peels off the layer under it. Extremely close, dry, no zipper. |
| `raw/palm_press.mp3` | sound effect 5 s | Foley, three separate takes with silence between them: the flat of a hand smooths a large sheet of thick paper down on a wooden counter, one short dry stroke. Close, dry, quiet. |
| `raw/unfold_flop_b.mp3` | sound effect 5 s | Foley, two separate takes with silence between them: a heavy folded wool coat is opened out in one quick clean movement, the whole flat panel swings over and slaps softly down on a wooden counter, a soft puff of air. Close, dry. |
| `raw/eye_snap_a.mp3` | sound effect 6 s | Foley, five separate takes with silence between them: one stiff paper flap snaps open in an instant, a very short, hard, dry paper click like a single playing card flicked by a thumbnail. Extremely close, dry, silent room. |
| `raw/unfold_flop_a.mp3` | sound effect 6 s | Foley, three separate takes with silence between them: a big heavy sheet of stiff creased paper, like an old folded map, is opened with one crisp exact movement and lands flat on a wooden table. Close, dry. |
| `raw/pupil_shrink.mp3` | sound effect 4 s | A small ring of stiff paper twists tighter and tighter to a point: a thin dry rising creak that gets smaller and higher and then stops. Extremely close, dry, quiet, silent room. |
| `raw/eye_snap_b.mp3` | sound effect 6 s | Foley, four separate takes with silence between them: the paper leaf shutter of an old camera flicks open once, tiny, sharp, dry, papery, no motor and no film winding. Extremely close, dry. |
| `raw/mouth_c.mp3` | sound effect 8 s | Foley, ten separate slow bends with small gaps: thick brown wrapping paper bends along an old crease and relaxes, a low leathery dry creak each time. Extremely close, quiet, no voice. |
| `raw/drum_paper.mp3` | sound effect 5 s | One soft deep thump of a fingertip on a very large tight sheet of paper, like a huge paper drum, low, round and dry, short decay. Close, silent room, no music. |
| `raw/hair_lift.mp3` | sound effect 5 s | Foley, two separate takes with silence between them: a few long dry strands of hair lift and brush softly past the microphone, silky, airy, very quiet, extremely close. No voice. |
| `raw/mouth_a.mp3` | sound effect 8 s | Foley, twelve separate short movements with small gaps: a stiff creased sheet of paper is flexed open and shut by two fingers like a mouth speaking slowly, soft dry crumples of different lengths. Extremely close, dry, quiet, no voice. |
| `raw/lens_tick.mp3` | sound effect 5 s | Foley, five separate takes with silence between them: a thin round spectacle lens in a wire frame touches varnished wood, one tiny glassy tick each time. Very close, dry. |
| `raw/eye_roll.mp3` | sound effect 5 s | Foley, three separate takes with silence between them: a small round disc of card turns slowly under a sheet of paper, a soft dry sliding rub with a tiny stop at the end. Extremely close, dry, quiet. |
| `raw/paper_throat.mp3` | sound effect 6 s | A slow weak breath of air pushed out through a narrow slit between two sheets of paper, dry, thin, slightly buzzing and fluttering at the edges, three slow breaths. Extremely close, no voice, no whistle. |
| `raw/palm_press_b.mp3` | sound effect 5 s | Foley recorded loud and clear, three separate takes with silence between them: an open hand slides firmly across a large sheet of thick stiff paper to flatten it on a wooden table, one dry whispering stroke each time. |
| `raw/air_pull_b.mp3` | sound effect 4 s | Soft reversed whoosh: air sucked quickly inwards through a narrow gap, airy breath-like noise that grows from nothing for two seconds and is cut off dead at its loudest point. Clean, close, no tone, no rumble, no voice, no music. |
| `raw/cloth_swell_c.mp3` | sound effect 5 s | Foley recorded loud and clear, two separate takes with silence between them: a big fold of heavy woollen cloth is stretched tight slowly, straining and creaking softly in its fibres, then let go so it sinks back. Close, dry. |
| `raw/hair_lift_b.mp3` | sound effect 4 s | Foley recorded loud and clear: a long soft brush of dry silky hair sweeps slowly past the microphone, airy, light and smooth, two sweeps with silence between them. No voice, no hum. |
| `raw/mouth_d.mp3` | sound effect 8 s | Foley recorded loud and clear, ten separate takes with silence between them: a stiff folded paper is opened and closed once, a short soft two-part crinkle, open then shut, like a paper puppet's lips. Extremely close, dry. |
| `raw/mouth_unstick.mp3` | sound effect 5 s | Foley recorded loud and clear, four separate takes with silence between them: two sheets of old dry paper that have been pressed together for years are slowly parted, a thin delicate crackling peel. Extremely close, dry. |
| `raw/paper_grip.mp3` | sound effect 5 s | Foley recorded loud and clear, three separate takes with silence between them: a stiff sheet of thick paper is suddenly wrapped and gripped tight around a wrist, one dry slap of paper, then a short tight crumple that holds. Close, dry. |
| `raw/cloth_rustle.mp3` | sound effect 6 s | Clothing foley recorded loud and clear: two hands gently squeeze and release a folded thick wool coat, soft crumpled cloth rustle, slow, uneven, three separate squeezes with silence between them. Close, dry, no zipper, no voice. |
| `raw/sheet_lift.mp3` | sound effect 6 s | Foley recorded loud and clear, four separate takes with silence between them: a single sheet of paper pinned at its top edge lifts in a small draught and falls back softly against a wooden wall, one gentle papery flap each time. Close, dry. |
| `raw/lace_untie.mp3` | sound effect 5 s | Foley recorded loud and clear, three separate takes with silence between them: a cotton shoelace bow is untied with one slow pull, the woven cord rubs through its own loop with a soft fuzzy zip and comes loose. Extremely close, dry, no squeak, no voice. |

</details>

<details>
<summary><b>sound/foley_2</b>, 30 kept</summary>

| file | kind | asked for |
|---|---|---|
| `raw/crease_a.mp3` | sound effect 2 s | One single sharp crease pressed into a sheet of stiff thick paper: a fingernail runs once along the fold, crisp and dry, then silence. Extreme close-up microphone, dead studio, no reverb, no music. |
| `raw/crease_b.mp3` | sound effect 1.5 s | A stiff sheet of card is snapped flat along a straight score line: one dry clean crack, then silence. Close microphone, dead room, no reverb. |
| `raw/c1_cook.mp3` | sound effect 2 s | A stiffly starched white cotton apron is folded flat in one quick neat move: crisp cloth snap and a palm smoothing it. Close, dry, one action only. |
| `raw/sky_sheet.mp3` | sound effect 5 s | A gigantic stiff sheet of paper, big as a ship's sail, slowly bends over in still air outdoors: low flexing boom, creaking fibres, one slow movement, then it lies flat. No wind, no music. |
| `raw/sea_lift.mp3` | sound effect 4 s | The flat surface of a calm sea is lifted up like a sheet: a heavy smooth surge of water rising, then it stops dead, cut to silence. No waves crashing, no gulls, no music. |
| `raw/hills.mp3` | sound effect 3 s | Hundreds of old ceramic roof tiles and wooden house frames in a far village shift once, all together: a short dry clatter that stops at the same instant. Distant, outdoors, no voices. |
| `raw/c3_postman.mp3` | sound effect 2 s | A heavy wool uniform coat is folded flat in one quick neat move, a leather satchel creaks and one small brass buckle clicks. Close, dry, one action only. |
| `raw/c2_farmer.mp3` | sound effect 2 s | A dry straw hat and a worn cotton shirt are pressed flat in one quick neat move: short straw crunch, soft cloth pat. Close, dry, one action only. |
| `raw/c5_suit.mp3` | sound effect 2 s | A wool suit jacket is folded flat in one quick neat move, smooth heavy cloth, and one briefcase latch clicks shut. Close, dry, one action only. |
| `raw/c4_dress.mp3` | sound effect 2 s | A light summer cotton dress is folded flat in one quick neat move: a soft flutter of thin cloth, then a flat pat. Close, dry, one action only. |
| `raw/paper_grip.mp3` | sound effect 1.5 s | A strip of stiff paper wraps quickly and tightly around a wrist: one dry slap of paper, then a short tight squeeze creak. Close, dry, no voice. |
| `raw/hands_frantic.mp3` | sound effect 4 s | Hands hurriedly folding stiff cloth and thick paper the wrong way on a wooden counter: fast crumpling, palms pressing, folds slipping open, starting again. Close, dry, no voice, no breath, no music. |
| `raw/building_a.mp3` | sound effect 4 s | A wooden station building folds flat like a cardboard box: one huge paper crease, timbers knock in unison, window glass rattles once, then everything stops dead. Not an explosion, no debris, no music. |
| `raw/building_b.mp3` | sound effect 3 s | A whole wall of a wooden room swings over like a page and lies flat against another wall: a wide push of air, one deep dry paper crack, wood knock, then stops dead. No debris, no music. |
| `raw/packet_land.mp3` | sound effect 1 s | A small tightly folded cloth packet lands on an old wooden counter: one soft dense pat. Close, dry. |
| `raw/bell.mp3` | sound effect 6 s | An old brass reception desk bell is struck once with a fingertip: one single clear ding, a long pure ring slowly fading in a quiet wooden room. No other sound. |
| `raw/eyes_wave.mp3` | sound effect 4 s | Hundreds of tiny paper flaps flick open one after another in a spreading wave: small soft dry clicks, more and more, then stillness. Close, no music, no voice. |
| `mat/eyelids.wav` | sound effect 4 s | Single eyelids opening one at a time, extremely close: tiny soft moist clicks, each one separate, with silence between them. No breathing, no voice. |
| `mat/title_shut.wav` | sound effect 1.5 s | A thick board cover is folded shut: one dry, heavy, final clap in total silence. Dead room, no reverb. |
| `mat/pinch.wav` | sound effect 1.5 s | Two fingertips pinch the corner of a folded cloth packet and begin to lift it: faint cloth squeak and drag. Extremely close, dry. |
| `raw/map_fold.mp3` | sound effect 2 s | Folding a large stiff paper map once, one crisp paper snap, foley, close mic, dry |
| `raw/bell_b.mp3` | sound effect 5 s | Hotel reception desk bell, one single ding, clear and bright, long natural ring out |
| `raw/panel_thud.mp3` | sound effect 3 s | Huge wooden panel falls flat onto a wooden floor, one single heavy slam with a push of air, large room |
| `raw/beam.mp3` | sound effect 3 s | Old wooden house beam groans and cracks once, deep wood creak, interior |
| `raw/panes.mp3` | sound effect 1.5 s | Old window panes rattle in a wooden frame, one short shake, close |
| `raw/sheet_snap.mp3` | sound effect 1.5 s | Bed sheet snapped taut once, crisp cotton cloth snap, foley, close mic |
| `raw/card_bend.mp3` | sound effect 3 s | Large thick cardboard sheet bending slowly, creaking and popping, foley, close mic |
| `raw/drop_paper.mp3` | sound effect 1 s | One single water drop lands softly on thick dry paper, tiny wet tap, foley, extreme close mic, dry |
| `raw/cloth_fold.mp3` | sound effect 2 s | Folding a heavy cotton shirt flat on a table, two quick neat folds then one soft pat, foley, close mic |
| `raw/wicker_b.mp3` | sound effect 2 s | Old straw basket slowly pressed flat, dry reeds creaking and crackling softly, foley |

</details>

<details>
<summary><b>sound/hook</b>, 14 kept</summary>

| file | kind | asked for |
|---|---|---|
| `raw/breath_c.mp3` | sound effect 4 s | Something alive breathing inside a tightly wrapped cloth parcel: the wool swells and tightens with a dry creak as it breathes in, holds, then sinks and settles with a soft rustle as it breathes out. Extreme close-up foley, silence around it. |
| `raw/string_a.mp3` | sound effect 4 s | Thin cotton string tied around a wool parcel being pulled tighter and tighter: slow dry creak, stick-slip ticks of fibre under tension, rising in pitch, stopping just before it snaps. Extreme close-up foley, dry, silent room. |
| `raw/ding_a.mp3` | sound effect 5 s | One single ding of an old brass hotel counter bell, soft tap, pure bright tone, long clean ring fading to silence. Close microphone, dry room, nothing else. |
| `raw/say_old.mp3`, `raw/say_ginji.mp3` (Ginji), `raw/say_soichiro.mp3` (Soichiro) | voice line | \[whispers\] \[inhales slowly\] ひらかないで…… |
| `raw/say_masamune.mp3` (Masamune), `raw/say_soichiro2.mp3` (Soichiro), `raw/say_daichi.mp3` (Daichi) | voice line | \[whispers, barely audible, polite, tired\] ひらかないで…… |
| `raw/air_soichiro.mp3` (Soichiro), `raw/air_old.mp3` | voice line | \[inhales slowly, deeply, through the nose\] …… \[exhales slowly, trembling\] ……はぁ…… |
| `raw/rope_c.mp3` | sound effect 4 s | Old mooring rope under great strain, slow groaning fibre creak, very close, dry, about to snap, then sudden silence. |
| `raw/rope_b.mp3` | sound effect 5 s | Foley, three separate pulls with short silence between them: a string around a parcel is pulled tight, each pull a short dry rising creak, each one tighter and higher than the last. Extremely close, dry, no wood, no music. |
| `raw/leather_a.mp3` | sound effect 4 s | Tight dry leather strap slowly stretched, a long squeaking creak rising in pitch, extremely close, silent room, stops suddenly. |

</details>

<details>
<summary><b>sound/score_a</b>, 24 kept</summary>

| file | kind | asked for |
|---|---|---|
| `src/sfx_pizz.mp3` | sound effect 3 s | One single pizzicato pluck of a viola string, note D4, round and dry, studio close microphone |
| `src/sfx_cel.mp3` | sound effect 4 s | One single celesta note D5, soft felt hammer on steel plate with wooden resonator, rings out, dry studio, nothing else |
| `src/sfx_vc.mp3` | sound effect 5 s | Cello section of eight players holding one single sustained low note D3, soft, warm vibrato, no melody, dry studio, one pitch only |
| `src/sfx_vn.mp3` | sound effect 5 s | Violin section of ten players holding one single sustained note D5, soft, warm vibrato, no melody, dry studio, one pitch only |
| `src/vn_d6.mp3` | sound effect 5 s | Violin section of ten players holding one single sustained very high note D6, soft, silvery, warm vibrato, no melody, dry studio, one pitch only |
| `src/vnf_a4.mp3` | sound effect 5 s | Violin section of sixteen players holding one single sustained note A4, full passionate forte, rich bow sound, warm vibrato, no melody, dry studio, one pitch only |
| `src/vcf_a2.mp3` | sound effect 5 s | Cello section of ten players holding one single sustained low note A2, full passionate forte, rich bow sound, warm vibrato, no melody, dry studio, one pitch only |
| `src/vn_a5.mp3` | sound effect 5 s | Violin section of ten players holding one single sustained high note A5, soft, warm vibrato, no melody, dry studio, one pitch only |
| `src/vn_a4.mp3` | sound effect 5 s | Violin section of ten players holding one single sustained note A4, soft, warm vibrato, no melody, dry studio, one pitch only |
| `src/pizz_d3.mp3` | sound effect 3 s | One single pizzicato pluck of a cello string, note D3, round and dry, studio close microphone |
| `src/va_a3.mp3` | sound effect 5 s | Viola section of eight players holding one single sustained note A3, soft, warm vibrato, no melody, dry studio, one pitch only |
| `src/vaf_d4.mp3` | sound effect 5 s | Viola section of ten players holding one single sustained note D4, full passionate forte, rich bow sound, warm vibrato, no melody, dry studio, one pitch only |
| `src/bs_d2.mp3` | sound effect 5 s | Double bass section of four players holding one single sustained low note D2, very soft, no melody, dry studio, one pitch only |
| `src/vc_a2.mp3` | sound effect 5 s | Cello section of eight players holding one single sustained low note A2, soft, warm vibrato, no melody, dry studio, one pitch only |
| `src/pizz_a4.mp3` | sound effect 3 s | Violin section, one single pizzicato pluck together, note A4, round and dry, studio close microphone |
| `src/pizz_d2.mp3` | sound effect 3 s | One single pizzicato pluck of a double bass string, low note D2, round, warm, dry, studio close microphone |
| `src/cel_a4.mp3` | sound effect 4 s | One single celesta note A4, soft felt hammer on steel plate with wooden resonator, rings out, dry studio, nothing else |
| `src/cel_a5.mp3` | sound effect 4 s | One single celesta note A5, soft felt hammer on steel plate with wooden resonator, rings out, dry studio, nothing else |
| `src/box_d6.mp3` | sound effect 4 s | One single plucked note of an antique music box comb, note D6, rings out, dry close microphone, nothing else |
| `src/box_a5.mp3` | sound effect 4 s | One single plucked note of an antique music box comb, note A5, rings out, dry close microphone, nothing else |
| `src/box2_a6.mp3` | sound effect 4 s | One single plucked note of an antique music box comb, high note A6 at 1760 hertz, rings out, dry close microphone, nothing else |
| `src/box2_fs6.mp3` | sound effect 4 s | One single plucked note of an antique music box comb, note F sharp 6 at 1480 hertz, rings out, dry close microphone, nothing else |
| `src/cel2_e5.mp3` | sound effect 4 s | One single celesta note E5 at 659 hertz, soft felt hammer on steel plate with wooden resonator, rings out, dry studio, nothing else |
| `src/cel2_d6.mp3` | sound effect 4 s | One single celesta note D6 at 1175 hertz, soft felt hammer on steel plate with wooden resonator, rings out, dry studio, nothing else |

</details>

<details>
<summary><b>sound/score_b</b>, 7 kept</summary>

| file | kind | asked for |
|---|---|---|
| `raw/glass_low.mp3` | sound effect 12 s | One very low sustained note from a huge glass bowl being bowed, constant pitch, dark humming resonance with faint glassy beating, close and dry, no melody |
| `raw/glass_bow.mp3` | sound effect 12 s | One single long note of a crystal glass bowl played with a violin bow, constant pitch, trembling glassy overtones, soft bow hair friction, slow swell and long decay, close, dry, no melody, no other sounds |
| `raw/glass_rim.mp3` | sound effect 12 s | One single sustained musical note from a wet finger circling the rim of a thin crystal wine glass, pure steady singing tone at one constant pitch, slow gentle swell, very close, dry quiet studio, no melody, no other sounds |
| `raw/low_drum.mp3` | sound effect 7 s | One single extremely soft hit on a huge bass drum with a large felt mallet in a big empty wooden hall, deep sub boom, long quiet decay, nothing else |
| `raw/breath_paper.mp3` | sound effect 8 s | One slow breath drawn in through a sheet of dry paper, thin papery air rushing in, swelling then stopping abruptly, very close, dry, no voice |
| `raw/radio_static.mp3` | sound effect 10 s | Quiet steady static of an old wooden AM radio at low volume between words, soft warm hiss with tiny crackles and faint mains hum, no voices, no music |
| `raw/tune_b.mp3` | music 21 s | Instrumental nostalgic 1960s Japanese mood ballad in mono vintage sound, no vocals. 80 BPM, 4/4, A minor. The melody is exactly this, played slowly and clearly, one phrase repeated: pickup eighth note E4, bar one A4 (dotted quarter) B4 (eighth) C5 (quarter) E5 (quarter), bar two F5 (dotted quarter) E5 (eighth) C5 (quarter) B4 (quarter), bar three long A4. Chords: A minor, then D minor to E7, then A minor. Lead melody on solo violin section, warm and simple, nylon-string guitar arpeggios, upright bass, vibraphone. Melody starts at once. |

</details>

<details>
<summary><b>sound/score_c</b>, 9 kept</summary>

| file | kind | asked for |
|---|---|---|
| `raw/choir_a.mp3` | music 25 s | Wordless choir of hundreds of ordinary people, men and women, old and young, all humming very softly with closed mouths, "mmm", one long sustained unison note D with low octave, close and dry, breathy, calm, a cappella. No words, no vowels, no instruments, no percussion, no organ, no synth. Slowly more and more people join until it is a huge gentle wall of humming. Tender and uncanny. |
| `raw/hum_a.mp3`, `raw/hum_b.mp3` | music 45 s | Solo a cappella. One woman alone, humming a slow old lullaby with her mouth closed: only "mmm", no words, no lyrics, no "la", no "ooh". Extremely close to the microphone, dry, intimate, soft warm low alto register, small natural breaths between phrases, tender and unhurried, a little tired, as if folding laundry beside a sleeping child. Simple melody in G minor, rocking 6/8, 80 bpm, each note long and clear. Completely unaccompanied: no instruments, no harmony, no second voice, no reverb, no percussion, no room noise. Starts immediately with the humming. |
| `raw/man_1.mp3` | music 25 s | A gentle tired man in his thirties hums alone, mouth closed, "mmm" only, no words, very close microphone, completely dry, soft baritone, almost a whisper, clear pitch. Long separate notes of a slow lullaby in G minor, D3, G3, A3, B-flat 3, 80 bpm. A cappella: no instruments, no harmony, no second voice, no reverb. |
| `raw/tune_2.mp3`, `raw/tune_1.mp3` | music 40 s | Solo a cappella, one woman alone humming a lullaby with her mouth closed: only "mmm", no words, no lyrics, no "la", no "ooh". Extremely close to the microphone, completely dry, soft warm mezzo voice, clear pitch, gentle scoops between notes, small natural breaths. 80 bpm, rocking 6/8. The tune is a small mirror: it goes D4 (long) G4 (short) A4 (long) B-flat4 (short), G4, D4; then back again D4, G4, B-flat4 (long) A4 (short) G4 (long) D4 (short). This eight-beat tune repeats all the way through, the same each time, a clear steady pulse. Medium register around G4. No instruments, no harmony, no second voice, no reverb, no percussion, no room noise. Starts immediately with the humming. |
| `raw/mother_2.mp3`, `raw/mother_1.mp3` | music 40 s | A mother hums an old Japanese-style lullaby to a sleeping child, alone, mouth closed, "mmm" only, no words. Recorded with the microphone almost touching her lips: dry, breathy, intimate, tiny lip and nose sounds, soft mezzo voice in the octave from D4 to B-flat 4. Pentatonic minor melody in G minor using D, G, A, B-flat and one sad E-flat. Rocking 6/8 at 80 bpm, long-short long-short, every note clear and separate in pitch but tied together, with a quiet breath after every second bar. Tender, patient, slightly too calm. A cappella: no instruments, no harmony, no second voice, no reverb. |
| `raw/crowd_1.mp3` | music 24 s | A cappella: about a hundred ordinary untrained people, men, women, old people, humming one single long note together in unison and octaves, mouths closed, 'mmm' only, no words, no open vowels. The note is A and never changes. Human, breathy, slightly out of tune with each other, everyone breathing at different moments, close and dry like a crowded small room. No melody, no chords, no harmony, no instruments, no organ, no synth, no percussion, no reverb. |

</details>

<details>
<summary><b>sound/voice_clerk</b>, 9 kept</summary>

| file | kind | asked for |
|---|---|---|
| `raw/b3_sara.mp3` (Sara) | voice line | \[shaky breathing\] …… \[trembling inhale\] …… \[trembling exhale\] …… \[breathing fast and quietly, panicking\] …… \[shaky breath in\] …… \[shaky breath out\] …… \[hyperventilating softly\] |
| `raw/b1_sara.mp3` (Sara) | voice line | \[soft curious inhale through the nose\]<br>\[long pause\]<br>\[inhales slowly and quietly\] …… \[holds breath\]<br>\[long pause\]<br>\[small curious breath in\]<br>\[long pause\]<br>\[exhales softly through the nose\] |
| `raw/b4_sara.mp3` (Sara) | voice line | \[crying very quietly, trying not to be heard\] …… \[sniffles\] …… \[shaky inhale\] …… \[soft whimper\] …… \[trembling exhale\] …… \[quiet sob, held back\] |
| `raw/x5_crying.mp3` | sound effect 6 s | Close, dry studio recording of one young adult woman, very near the microphone, no room echo, no music, no words, no background noise. She cries almost silently: a shivering breath in through the nose, a tiny suppressed whimper, a trembling breath out. |
| `raw/x4_shaking.mp3` | sound effect 5 s | Close, dry studio recording of one young adult woman, very near the microphone, no room echo, no music, no words, no background noise. Fast, uneven, trembling frightened breathing through the mouth, in and out, quiet, controlled panic, air only. |
| `raw/e3_sara.mp3` (Sara), `raw/e3_sara_s5.mp3` (Sara) | voice line | \[whispers\] \[quiet disbelief, voice almost gone\] え…………？<br>\[long pause\]<br>\[whispers\] \[quiet disbelief, slow, the voice thins out into breath\] えぇ…………？<br>\[long pause\]<br>\[whispers\] \[stunned, small, slowly rising\] え…………？ \[soft exhale\] |
| `raw/b6_sara.mp3` (Sara) | voice line | \[crying silently, a tiny whimper behind closed lips\] ん……っ<br>\[long pause\]<br>\[shaky sniff\] …… \[trembling, tearful\] ……ぅ……<br>\[long pause\]<br>\[suppressed sob, almost no voice\] っ……ん……<br>\[long pause\]<br>\[shuddering inhale, crying quietly\] …… \[trembling exhale\] |
| `raw/b8_sara.mp3` (Sara) | voice line | \[stuttering inhale, breath catching three times, then one long shaking breath in\] ……っ……っ……はぁっ<br>\[long pause\]<br>\[shuddering breath in, on the edge of tears\] ……ひっ……<br>\[long pause\]<br>\[trembling inhale that keeps rising\] …… |

</details>

<details>
<summary><b>sound/voice_clerk_b</b>, 11 kept</summary>

| file | kind | asked for |
|---|---|---|
| `raw/br_shake.mp3` | voice line | \[shaky inhale\] …… \[trembling slow exhale\] ……<br>\[shaky inhale\] …… \[trembling slow exhale\] …… |
| `raw/e_long.mp3` | voice line | \[very tired, low chest voice, almost no voice left\] え…………？<br>\[long pause\]<br>\[tired, low, slowly realising, trailing upward\] え……？<br>\[long pause\]<br>\[flat and exhausted, then frightened, low\] え……？ |
| `raw/e_breath.mp3` | voice line | \[sharp inhale\] \[low, tired, frightened whisper\] え……？<br>\[long pause\]<br>\[holds breath\] \[low, quiet, unsure\] ……え？ |
| `raw/br_sharp.mp3` | voice line | \[sharp frightened inhale\] …… \[holds breath\] ……<br>\[quick gasp, mouth closed after\] …… \[silence\] ……<br>\[sudden sharp inhale\] |
| `raw/br_shake2.mp3` | voice line | \[very shaky trembling exhale, cold with fear\] …… \[very shaky trembling exhale\] …… \[stuttering inhale\] …… \[trembling exhale\] |
| `raw/e_slow.mp3` | voice line | \[worn out, low, half asleep, then slowly understanding\] ……え……え……？<br>\[long pause\]<br>\[low, drawn out, almost to herself\] えっ……え……？ |
| `raw/br_hurry.mp3` | voice line | \[breathing fast and shallow, panicking, hurrying\] …… \[quick inhale\] \[quick exhale\] \[quick inhale\] \[quick exhale\] \[quick inhale\] …… \[sharp inhale, freezes\] |
| `raw/br_nose.mp3` | voice line | \[breathes in through the nose, tired\] …… \[breathes out through the nose, tired\] …… \[breathes in through the nose, tired\] …… \[breathes out through the nose, tired\] |
| `raw/x_nose.mp3` | sound effect 4 s | Close-up foley of a tired woman breathing slowly in through her nose, then a pause. Soft airflow only, no humming, no voice. |
| `raw/br_choke.mp3` | voice line | \[inhales, breath catches in the throat\] …… \[holds breath\] …… \[tiny exhale\] …… \[inhales, breath catches in the throat\] |
| `raw/br_cry3.mp3` | voice line | \[silent sob\] …… \[stuttering breath in\] …… \[silent sob\] …… \[long trembling breath out\] |

</details>

<details>
<summary><b>sound/voice_man</b>, 7 kept</summary>

| file | kind | asked for |
|---|---|---|
| `raw/c1_soichiro.mp3` (Soichiro) | voice line | \[whispering, worn out, gentle and polite, barely any breath\] たのむ……。 \[weak, dry throat\] たたんでくれ。 \[long pause\] \[frightened whisper\] みつかる。 |
| `raw/c3_ren.mp3` (Ren), `raw/c3_xfun.mp3` (Xfun), `raw/c3_daichi.mp3` (Daichi) | voice line | \[tired, soft-spoken, hoarse, pleading politely\] たのむ。 \[sighs\] たたんでくれ。 \[long pause\] \[nervous, low voice\] みつかる。 |
| `raw/c4_daichi.mp3` (Daichi), `raw/c4_soichiro.mp3` (Soichiro) | voice line | \[worn out, soft-spoken, dry crackling throat, courteous and pleading\] たのむ。 \[exhales\] たたんで、くれ。 \[long pause\] \[hushed, afraid\] みつかる。 |
| `raw/c9_soichiro.mp3` (Soichiro) | voice line | \[very tired man, soft-spoken, dry papery voice, polite, pleading\] たのむ。 \[inhales\] たたんでくれ。 \[long pause\] \[voice trembling with fear, hushed\] みつかる。 |

</details>

<details>
<summary><b>sound/voice_man_b</b>, 7 kept</summary>

| file | kind | asked for |
|---|---|---|
| `raw/r2_xfun.mp3` (Xfun) | voice line | \[old man, soft low voice, gentle and tired, close to the microphone\] \[slowly\] たのむ……<br>\[long pause\]<br>\[softly, kindly, a little hoarse\] \[slowly\] たたんでくれ。<br>\[long pause\]<br>\[hushed, low, sorry for her\] みつかる。<br>\[long pause\]<br>\[old man smiling sadly, breathy low voice\] たのむ……<br>\[long pause\]<br>\[gentle, patient, like a grandfather asking a small favour\] たたんで……くれ。<br>\[long pause\]<br>\[very quiet, calm, warning her kindly\] みつかる……。 |
| `raw/r3b_masamune.mp3` (Masamune), `raw/r4_xfun.mp3` (Xfun), `raw/r4_masamune.mp3` (Masamune) | voice line | \[elderly man, frail but warm, low quiet voice, unhurried\] たのむ……<br>\[pause\]<br>\[warm, quiet, the way one asks to be tucked in\] たたんで……くれ。<br>\[long pause\]<br>\[quiet low voice, gentle, certain\] みつかる。<br>\[long pause\]<br>\[elderly man, dry throat, soft and polite\] たのむ……。<br>\[pause\]<br>\[almost a lullaby, kind, slow\] たたんで……くれ……。<br>\[long pause\]<br>\[softly, calmly, looking away\] みつかる……。 |
| `raw/r3a_masamune.mp3` (Masamune) | voice line | \[old man smiling sadly, breathy low voice, voice thin with age\] \[exhales softly\] たのむ……<br>\[pause\]<br>\[gentle, patient, like a grandfather asking a small favour\] たたんで……くれ。<br>\[long pause\]<br>\[low and soft, almost kind, warning her\] みつかる……。<br>\[long pause\]<br>\[old man, gentle low murmur, very close\] たのむ……<br>\[pause\]<br>\[tender, tired, no strength left, polite\] たたんで……くれ。<br>\[long pause\]<br>\[low murmur, sorry for her, falling away\] みつかる……。 |
| `raw/paper_crackle.mp3` | sound effect 8 s | Old brittle folded letter being flexed again and again along its creases, small dry separate crackles and ticks, quiet. Isolated foley recording, very close microphone, dead dry studio booth, no reverb, no music, no voice, no background noise. |
| `raw/paper_rustle.mp3` | sound effect 8 s | Continuous soft rustling of one sheet of thin dry Japanese paper slowly crumpled and opened between two hands, dense fine crackle, steady level, never stopping. Isolated foley recording, very close microphone, dead dry studio booth, no reverb, no music, no voice, no background noise. |

</details>

## The count, folder by folder

The rest are tries that no delivered file uses. They are only counted here.

| folder | made | kept |
|---|---:|---:|
| `art` | 6 | 6 |
| `art/lib/clerk_faces` | 22 | 22 |
| `art/lib/eyes` | 21 | 10 |
| `art/lib/hair` | 4 | 2 |
| `art/lib/hands` | 20 | 20 |
| `art/lib/man_parts` | 20 | 14 |
| `art/lib/packets` | 19 | 11 |
| `art/lib/paper_back` | 12 | 10 |
| `art/lib/town` | 20 | 19 |
| `art/look` | 3 | 3 |
| `art/v2` | 5 | 5 |
| `cover` | 12 | 10 (not delivered yet) |
| `shots/s01/a` | 12 | 0 (not delivered yet) |
| `shots/s01/b` | 16 | 0 (not delivered yet) |
| `shots/s01/d` | 17 | 0 (not delivered yet) |
| `shots/s02/a` | 12 | 6 |
| `shots/s02/b` | 17 | 0 (not delivered yet) |
| `shots/s02/d` | 14 | 0 (not delivered yet) |
| `shots/s03/a` | 14 | 0 (not delivered yet) |
| `shots/s03/b` | 13 | 0 (not delivered yet) |
| `shots/s03/d` | 9 | 0 (not delivered yet) |
| `shots/s04/a` | 6 | 0 (not delivered yet) |
| `shots/s04/b` | 8 | 0 (not delivered yet) |
| `shots/s04/d` | 4 | 0 (not delivered yet) |
| `shots/s05/a` | 10 | 0 (not delivered yet) |
| `shots/s05/b` | 10 | 0 (not delivered yet) |
| `shots/s05/d` | 7 | 6 |
| `shots/s06/a` | 11 | 0 (not delivered yet) |
| `shots/s06/b` | 14 | 0 (not delivered yet) |
| `shots/s06/d` | 13 | 0 (not delivered yet) |
| `shots/s07/a` | 21 | 0 (not delivered yet) |
| `shots/s07/b` | 12 | 0 (not delivered yet) |
| `shots/s07/d` | 18 | 0 (not delivered yet) |
| `shots/s08/a` | 12 | 0 (not delivered yet) |
| `shots/s08/b` | 9 | 0 (not delivered yet) |
| `shots/s08/c` | 5 | 0 (not delivered yet) |
| `shots/s08/d` | 8 | 0 (not delivered yet) |
| `shots/s09/a` | 12 | 0 (not delivered yet) |
| `shots/s09/b` | 8 | 0 (not delivered yet) |
| `shots/s09/d` | 12 | 0 (not delivered yet) |
| `shots/s10/a` | 14 | 0 (not delivered yet) |
| `shots/s10/b` | 14 | 0 (not delivered yet) |
| `shots/s10/d` | 22 | 0 (not delivered yet) |
| `shots/s11/a` | 9 | 0 (not delivered yet) |
| `shots/s11/b` | 9 | 0 (not delivered yet) |
| `shots/s11/d` | 12 | 0 (not delivered yet) |
| `shots/s12/a` | 11 | 0 (not delivered yet) |
| `shots/s12/b` | 12 | 0 (not delivered yet) |
| `shots/s12/d` | 15 | 0 (not delivered yet) |
| `shots/s13/a` | 10 | 0 (not delivered yet) |
| `shots/s13/b` | 4 | 0 (not delivered yet) |
| `shots/s13/c` | 14 | 0 (not delivered yet) |
| `shots/s13/d` | 9 | 0 (not delivered yet) |
| `shots/s14/a` | 16 | 0 (not delivered yet) |
| `shots/s14/b` | 19 | 0 (not delivered yet) |
| `shots/s14/d` | 17 | 0 (not delivered yet) |
| `shots/s15/a` | 14 | 0 (not delivered yet) |
| `shots/s15/b` | 8 | 0 (not delivered yet) |
| `shots/s15/d` | 9 | 0 (not delivered yet) |
| `shots/s16/a` | 5 | 4 |
| `shots/s16/b` | 6 | 0 (not delivered yet) |
| `shots/test` | 2 | 0 |
| `sound/ambience` | 28 | 9 |
| `sound/end` | 32 | 12 |
| `sound/folds` | 19 | 10 |
| `sound/folds_b` | 26 | 19 |
| `sound/foley_1` | 39 | 32 |
| `sound/foley_2` | 39 | 30 |
| `sound/hook` | 25 | 14 |
| `sound/score_a` | 36 | 24 |
| `sound/score_b` | 18 | 7 |
| `sound/score_c` | 21 | 9 |
| `sound/voice_clerk` | 29 | 9 |
| `sound/voice_clerk_b` | 30 | 11 |
| `sound/voice_man` | 37 | 7 |
| `sound/voice_man_b` | 25 | 7 |
