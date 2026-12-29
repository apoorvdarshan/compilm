# The prompts of Folded

Every picture, clip and sound that was kept for [the film](README.md), with the words it was made from and the pictures it was shown. `tools/prompts.py` writes this page from the film's ledger, so nothing here is retyped.

| | made | kept |
|---|---:|---:|
| Pictures | 693 | 348 |
| Clips | 46 | 19 |
| Voice takes | 110 | 37 |
| Sound effects | 273 | 153 |
| Music | 25 | 12 |

Another 82 calls came back with an error and made nothing.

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

Take `a`:

**`work/I2.png`**, **`work/I1.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 2K  
Drawn from [`art/v2/hook.png`](art/v2/hook.png).  

> Exactly the same picture as the reference, with two changes. Same camera, plank wall, counter, bell, light bars, every wood grain line in the same place. Change one: the string, its knot, the cream paper tag and the tag's shadow are gone; bare cloth and bare wood there. Change two: the packet has drawn one breath. Its bottom layer stays exactly where it was on the wood. All of its stacked fold layers have spread apart evenly, like slightly opened paper bellows, so the whole packet is about half as thick again: the flat check top panel sits higher by about 3 % of the picture height, same size, same angle, same check, still flat; between all the layers, on both visible sides, there are now narrow even dark violet gaps. The top fold stays joined to the stack at every corner, it does not flip up and it does not open like a mouth. The slit between the two top folds is only a little taller; inside it the same sleeping face with the same closed eyelid, dark lashes, brow and thin wire spectacle rim, unmoved and calm. All fold edges are dead straight and razor sharp like stiff pressed origami. The packet's violet shadow on the wood is a little longer. No text anywhere. `STYLE`

**`work/H0.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 2K  
Drawn from [`art/v2/hook.png`](art/v2/hook.png).  

> Exactly the same picture as the reference: same camera, plank wall, counter, bell, light bars, same packet with exactly the same folds, slit, sleeping face, eyelid, spectacle rim, check pattern and shadow, every line in the same place. Only one change: the string, its knot and the cream paper tag, and the tag's own shadow on the wood, are completely gone. Where they were we see the packet's check cloth and its straight fold edges continue unbroken at the front corner, and the bare worn wood with the packet's own violet shadow and the amber sunlight continuing naturally. No text anywhere. `STYLE`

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

**`key.png` (made as `work/key3.png`)** · picture, GPT Image 2.6 Sunburst, 9:16, 2K  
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

**`end.png` (made as `work/end1b.png`)** · picture, GPT Image 2.6 Sunburst, 9:16, 2K  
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

Take `d`:

Text that several prompts here share:

> `TEXT 1` Reference image 1 is key drawing 1 of an animated shot. Draw another drawing of the SAME shot with a LOCKED camera: every plank, every bar of light, the counter edge, the packet, its check pattern and its folded layers stay in exactly the same place, same size, same colours, line for line, so the two drawings can be laid on top of each other. Only what is listed here changes.

**`work/raw/k1a.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 2K · only a reference for `work/raw/k1d.png`  
Drawn from [`art/look/hook.png`](art/look/hook.png), [`art/look/clerk.png`](art/look/clerk.png), [`art/clerk_sheet.png`](art/clerk_sheet.png), [`art/man_sheet.png`](art/man_sheet.png).  

> One finished frame of a hand-drawn TV anime, vertical 9:16, an extreme close-up of two hands untying a string.
>
> CAMERA: we stand on the customer side of the old wooden station counter, very close, looking down at the counter at about 45 degrees. The young clerk stands on the far side, facing us and leaning over, so her forearms come in from the TOP of the picture and her fingers point DOWN toward us. Her face is out of frame. Behind her hands, filling the top quarter of the picture, only the front of her navy double-breasted uniform with two brass buttons, in soft shadow with an amber rim of light from the left.
>
> THE PACKET (exactly the cloth, colour, check and thickness of the packet in reference image 1): mustard-yellow and dark-brown window-check coat cloth folded into a neat flat hand-sized packet, like a folded letter. It lies almost square to us, turned only a few degrees clockwise, and fills the width of the picture from 14 % to 84 %, its middle at 58 % of the height. On top is ONE flat flap, folded over from the left: its free edge is a dead-straight, razor-sharp line running from front to back along the top of the packet, near the right side, with a thin hard shadow under it. The front side shows four crisp, straight, stacked folded layers. Everything about the packet is flat, exact and straight, like origami made of cloth.
>
> THE STRING AND TAG: a thin cream cotton string goes once round the packet from front to back, close to the right side, holding the flap shut, tied in a small slip knot on top. A cream paper luggage tag with cut corners and a brass eyelet hangs on the string in front of the packet at the lower right, just touching the counter, facing us, with the handwriting exactly as in reference image 1: don't unfold me.
>
> THE HANDS (the subject, perfect anatomy, elegant, slender, pale, adult, five fingers each, short clean natural nails, fine ink lines at the knuckles, a little cross-hatching in violet shadow):
>
> \- On the LEFT side of the picture her right hand: three fingertips rest lightly on the flap, holding it down, wrist and navy cuff above.
>
> \- On the RIGHT side of the picture her left hand: thumb and index finger pinch the loose end of the string and pull it up and to the right, the string drawn taut in a straight line from the knot to her fingertips; the other three fingers relaxed and slightly curled. Round this wrist, below the navy cuff, a thin RED CORD tied in a small bow, exactly as in reference image 3.
>
> LIGHT: low golden sun from the upper left in slanting bars across the worn red-brown wood, glowing amber edge light on the fingers and on the string, cool violet shadows falling to the lower right, a few specks of dust in the light. Bright, saturated, luminous. The brass bell is NOT in this picture. No other objects. No other text.
>
> `STYLE`

**`work/raw/k1d.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 2K · only a reference for `work/raw/k2b.png`  
Drawn from `work/raw/k1a.png`, [`art/look/hook.png`](art/look/hook.png), [`art/clerk_sheet.png`](art/clerk_sheet.png), [`art/man_sheet.png`](art/man_sheet.png).  

> One finished frame of a hand-drawn TV anime, vertical 9:16: an EXTREME CLOSE-UP of two hands untying a string from a folded packet. Reference image 1 is an earlier drawing of this same moment: keep its drawing style, its hands, its cloth, its wood and its light exactly, but redraw it with the camera CLOSER and with the new arrangement below.
>
> CAMERA: we stand on the customer side of the old wooden counter, looking down at about 50 degrees. The clerk stands on the far side facing us; her forearms come in from the top. Closer than reference image 1: the hands and the packet are about 1.25 times bigger, and only a thin strip of her navy uniform (no buttons) is seen along the very top edge of the picture, top 12 %.
>
> THE PACKET: mustard-yellow and dark-brown window-check coat cloth folded into a neat flat packet like a folded letter. It lies square to us, its front edge level, filling the width from 9 % to 82 % of the picture; its back edge is at 45 % of the height, its front edge at 70 %. ON TOP LIES ONE FLAT FLAP, folded over from the RIGHT side toward the left: the flap covers the right half of the top. Its FREE EDGE is one dead-straight, razor-sharp line that runs from the back edge to the front edge of the packet at 42 % of the picture width, with a thin raised thickness of cloth, a crisp ink line and a thin hard shadow beside it. The checks of the flap do not line up with the checks of the layer below, so the flap reads at once as a separate layer. The front side of the packet shows four crisp, straight, stacked folded layers. Everything flat, exact and straight, like origami made of cloth.
>
> THE STRING AND TAG: a thin cream cotton string runs once round the packet from front to back over the middle of the flap, at 62 % of the picture width, tied in a small slip knot on top. A cream paper luggage tag with cut corners and a brass eyelet hangs on it in front of the packet at the lower right, tilted a little, its lower edge just touching the counter, facing us, handwriting exactly as in reference image 1: don't unfold me.
>
> THE HANDS (the subject; perfect anatomy, slender, pale, adult, short natural nails, fine ink lines at the knuckles, cross-hatching in violet shadow):
>
> \- Her RIGHT hand is on the LEFT side of the picture. It comes in from the upper left corner, back of the hand up, fingers pointing diagonally down to the right. Its little finger is nearest to the left border, its index finger nearest to the middle of the picture, the thumb hidden under the palm. The fingertips rest lightly on the lower layer just LEFT of the flap's free edge; the tip of the index finger almost touches that edge.
>
> \- Her LEFT hand is on the RIGHT side of the picture, exactly as in reference image 1: thumb and index finger pinch the loose end of the string and pull it up and to the right, the string a straight taut line from the knot to her fingertips. Round this wrist, below the navy cuff, the thin RED CORD tied in a small bow.
>
> LIGHT: low golden sun from the upper left in slanting bars across the worn red-brown wood and across the hands, glowing amber edge light on the fingers and the string, cool violet shadows falling to the lower right, a few specks of dust. Bright, saturated, luminous. No bell, no other objects, no other text.
>
> `STYLE`

**`work/raw/k2a.png`**, **`work/raw/k2b.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 2K  
Drawn from `work/guide_crop.png`, `work/raw/k1d.png`, `art/lib/hands/raw/R01_rest.png`, `art/lib/hands/raw/L02_pinch.png`, [`art/v2/clerk.png`](art/v2/clerk.png).  

> Reference image 1 is the finished background painting of this shot. Keep it EXACTLY: same camera, same crop, same packet in the same place at the same size and angle, same check, same tag with the same handwriting, same counter, same bars of light, same counter edge at the bottom. Paint the young clerk's two hands into it. She stands behind the counter, on the far side, facing us, so both forearms come in from the TOP edge of the picture and the fingers point DOWN toward us. It becomes an extreme close-up of two hands untying a string.
>
> Three small changes to the painting:
>
> 1\. The dark gap at the front left of the packet is CLOSED: the top flap now lies flat and tight on the stack, its long front-left edge one dead-straight hard line with only a hairline shadow under it. No face, no eye, no skin in the packet, only mustard and brown check cloth in crisp straight layers.
>
> 2\. The brass bell at the left border is gone: only wood there.
>
> 3\. Behind the hands, across the very top of the picture (top 7 % only), the lower front of her navy uniform in soft violet shadow.
>
> HER RIGHT HAND is on the LEFT side of the picture, bare wrist, no cord. It comes from the top left corner, back of the hand toward us, fingers pointing down and slightly right, little finger nearest the left border, thumb on the inner side toward the middle of the picture, half hidden under the palm. Its fingertips rest lightly on the top of the packet near its left corner, holding it still.
>
> HER LEFT HAND is on the RIGHT side of the picture. It comes from the top right corner, back of the hand toward us, fingers pointing down, thumb on the inner side toward the middle of the picture, exactly like the right-hand side hand in reference image 2. Thumb and index finger pinch the loose end of the cream string that is knotted at the front right corner of the packet, and pull it straight up: the string is a taut straight thin line from the knot to her fingertips, the knot just starting to slip. The other three fingers are relaxed and curl gracefully. Round this wrist, on bare skin below the cuff, a thin vermilion RED CORD tied in a small bow with two loose ends.
>
> Both hands: the subject of the picture, large (each hand about as long as the packet is wide), slender, elegant, pale peach skin, a 26-year-old woman, perfect anatomy, exactly four fingers and one thumb each, correct joints, short natural unpainted nails, fine ink lines at the knuckles, cool violet shadow shapes with cross-hatching on the right-facing planes, glowing amber-gold light along the left-facing edges. Sleeves: navy wool with a PLAIN narrow turned navy cuff: no white shirt edge, no buttons. The hands cast soft violet shadows to the lower right on the cloth and the wood.
>
> Bright, saturated, luminous golden hour. No other objects, no other text.
>
> `STYLE`

**`work/raw/plate.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 2K  
Drawn from `work/raw/k2a.png`, `art/lib/hands/raw/L03_lift.png`.  

> `TEXT 1`
>
> REMOVE completely: both hands, both forearms and sleeves, the red cord, the string, its knot, the paper tag, and every shadow that the hands, the string and the tag cast. What was behind them is painted in: worn red-brown wood with the same slanting bars of golden light and violet shade, the strip of her navy uniform across the very top of the picture running unbroken from left to right border, and the whole top of the packet, now fully visible: one flat, even, tightly folded square of mustard cloth with its dark brown window-check lines continuing straight and regular from edge to edge, all four corners crisp, the front right corner clean and sharp. The packet keeps its own shadow on the wood. Result: an empty counter with only the folded packet on it. Nothing else, no text.
>
> `STYLE`

**`work/raw/d2.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 2K  
Drawn from `work/raw/k2a.png`, `art/lib/hands/raw/L03_lift.png`.  

> `TEXT 1`
>
> This is the moment the string gives way:
>
> \- Her LEFT hand (right side of the picture, red cord) has just pulled: the whole hand and forearm are about 150 pixels higher and a little further right than in drawing 1, the wrist cocked back, the back of the hand tightened, thumb and index finger still pinching the end of the string, the other three fingers flicked open in a graceful fan. The bow of the red cord swings up with the movement.
>
> \- The knot at the corner of the packet is gone. The string hangs from her fingers, free of the packet, in one long loose S-curve in the air, its lower end whipping toward us.
>
> \- Her RIGHT hand (left side of the picture) has not moved from its place, but its fingertips press down a little harder: the last joints bend slightly, the tendons show a little more.
>
> \- The paper tag is gone from the picture, only wood where it was, and its shadow is gone.
>
> Hands: same woman, same size, same proportions, same ink line, same skin colour, same amber edge light on the left-facing side and same violet hatched shadow as in reference image 1; perfect anatomy, exactly four fingers and one thumb on each hand, short natural nails, plain navy cuffs.
>
> `STYLE`

**`work/raw/d3.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 2K  
Drawn from `work/raw/k2a.png`, `art/lib/hands/raw/L03_lift.png`.  

> `TEXT 1`
>
> The string is off, she reaches for the first flap:
>
> \- Her LEFT hand (right side of the picture, red cord) hovers higher up near the top right, about 170 pixels higher than in drawing 1, relaxed and forgotten in the air: the wrist hangs softly, thumb and index finger still loosely hold the end of the string, the other fingers half curled. The string hangs straight down from them in a slack line with a small curl at its free end, not touching the packet.
>
> \- Her RIGHT hand (left side of the picture) has slid forward along the packet toward us: the index finger is stretched out long and slightly bent at the last joint, pointing down at the long front-left edge of the packet, its tip just hanging over that edge, about one third along the edge from the left corner, ready to slip under it. The middle, ring and little finger are drawn back and curled in the air above the cloth, the thumb is out to the inner side (toward the middle of the picture). A careful, hesitating hand. The forearm still comes from the top left corner.
>
> \- The paper tag and its shadow are gone from the picture, only wood where they were. No knot on the packet.
>
> Hands: same woman, same size, same proportions, same ink line, same skin colour, same amber edge light on the left-facing side and same violet hatched shadow as in reference image 1; perfect anatomy, exactly four fingers and one thumb on each hand, short natural nails, plain navy cuffs.
>
> `STYLE`

### s04 · 3.0 s

Straight down on the counter. Two crisp unfolds. The sheet is a man, flat as paper: coat, tie, then half a face, eye shut.

Take `b`:

**`work/counter.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 4K  
Drawn from [`art/man_flat.png`](art/man_flat.png), [`art/look/hook.png`](art/look/hook.png), [`art/bg_office.png`](art/bg_office.png).  

> An empty old wooden station counter top seen exactly from straight above, flat, no perspective: only the worn varnished wood fills the whole picture edge to edge, horizontal grain, chipped varnish, long diagonal bars of low golden window light falling from the upper left to the lower right across violet shadow, exactly like the wood and light in the references. In the upper left corner a brass desk bell seen from above, small, about one fifth of the picture width, its violet shadow falling to the lower right. Nothing else on the counter: no man, no packet, no tag, no paper, no hands, no front edge of the counter, no floor.
>
> `STYLE`

**`work/front.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 4K  
Drawn from [`art/man_flat.png`](art/man_flat.png), [`art/man_sheet.png`](art/man_sheet.png).  

> A full flat paper-doll figure of the man from the references, cut out along his own outline, lying perfectly flat and seen exactly from straight above, on a completely plain flat pure green background (#00FF00), no shadow on the green.
>
> He is the same man: 35 years old, wavy brown hair, thin round spectacles, small moustache, long gaunt face, cream shirt collar, dark green knitted tie, mustard-yellow and dark brown window-check wool overcoat.
>
> BOTH EYES ARE CLOSED, calm, lids shut, lashes down, dark tired lines under them. Mouth closed. Face strictly frontal, upright, perfectly symmetrical pose, not tilted.
>
> Layout, very important: the figure stands upright and fills the tall picture. The top of his hair is near the top edge. The head with hair and neck down to the shirt collar takes the top THIRD of the figure. The middle third is his chest: broad shoulders, wide coat lapels, shirt, tie with its knot. The bottom third is the lower overcoat: the point of the lapels, the long end of the green tie, two dark coat buttons, check cloth.
>
> The shoulders are wide, about 85 percent of the picture width, the head with hair is a little more than half as wide as the shoulders. The arms are part of one single flat shape with the coat: the left and right sides of the coat run down as straight vertical edges from the shoulders to the bottom, and the bottom edge is one straight horizontal cut. No separate arms, no hands, no legs.
>
> The sheet is smooth: NO crease lines, no grid, no folds on him.
>
> Hair outline compact with a clean cut edge and no loose flying strands. Every edge is clean and sharp against the green.
>
> `STYLE`
>
> Background stays flat pure green, no painting behind him.

**`work/back.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 4K, clear background  
Drawn from `work/front.png`, [`art/man_sheet.png`](art/man_sheet.png), [`art/look/hook.png`](art/look/hook.png).  

> The first reference is a flat paper-doll figure of a man, cut out along his own outline. Now draw the SAME flat sheet turned over: its BACK side, the man seen from behind, exactly the mirror image outline, same size and same place in the picture.
>
> We see the back of his head: only wavy brown hair in the same strands, ink lines and colour, covering the whole head shape down to the nape, both ears from behind just peeking out, a short strip of neck, the turned-up back of the coat collar. NO face, no glasses, no eyes, no tie, no shirt front.
>
> Below it the back of the mustard-yellow overcoat: the same dark brown window check with the same spacing, line width and woven cloth texture, running straight and unbroken, dead horizontal and dead vertical, with only one thin vertical centre back seam. No lapels, no buttons, no belt, no pockets.
>
> Left and right sides of the coat are straight vertical edges from the shoulders to the bottom, the bottom edge is one straight horizontal cut. Clean sharp cut outline, flat, no creases, no folds, no shadow outside the figure.
>
> `STYLE`
>
> The background is left completely empty and transparent.

**`work/tag.png`** · picture, GPT Image 2.6 Sunburst, 16:9, 2K, clear background  
Drawn from [`art/v2/hook.png`](art/v2/hook.png).  

> A single cut-out prop for an animation layer, seen from exactly straight above, lying flat: the small cream paper luggage tag from the first reference, landscape, clipped corners, brass eyelet at its left end, with the same loose cream string running from the eyelet in one soft untied curl to the upper left. On the tag, in the same thin black handwriting, on one line, exactly these words: don't unfold me. The tag is level, not tilted, no perspective. It fills most of the wide picture. Nothing else: no cloth, no table, no cast shadow, no glow. Low golden light from the upper left. `STYLE` The background is left completely empty and transparent.

**`work/R_pinch.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 2K, clear background  
Drawn from `art/lib/hands/raw/R01b_rest.png`, `art/lib/hands/raw/L02_pinch.png`.  

> A single cut-out drawing for an animation layer: ONLY the arm and hand, nothing else in the picture. Fully transparent empty background: no table, no cast shadow, no glow, no paper, no frame, no text. The drawing fills most of the tall frame but the whole hand with every fingertip stays inside with a margin. The first reference is the finished drawing of the SAME right hand from the same set: keep its proportions, skin, sleeve, ink and light exactly, only the pose is new. Her RIGHT hand. The forearm enters from the TOP LEFT edge of the picture and points down and to the right; the fingers point DOWN towards the bottom of the picture. Seen from straight above, we see the BACK of the hand; the thumb is on the RIGHT side of the picture. Pose: a precise, careful pinch, the exact mirror pose of the second reference: the pads of the thumb and the index finger almost touch at their tips, as if holding the edge of one thin sheet between them (nothing is drawn there); middle, ring and little finger relaxed, gently curled in a graceful fan. The hand of a slender 26-year-old woman, a station clerk: elegant long fingers, slim wrist, short natural unpainted nails, pale peach skin. Exactly four fingers and one thumb, correct joints and lengths, no extra or fused fingers. Snug navy blue wool uniform sleeve with a plain narrow turned cuff, no buttons, no stripes, no shirt edge. The wrist is bare: NO red cord, no bracelet. Light: low golden sun from the upper LEFT: amber-gold light shape on the left-facing planes, flat cool violet shadow shapes with fine black hatching on the right-facing planes. Bright and luminous. Crisp unbroken black ink outline all the way round the silhouette. `STYLE` The background is left completely empty and transparent.

**`work/empty.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 4K  
Drawn from `work/counter.png`.  

> Exactly the same picture as the first reference: the same old varnished wooden counter top seen from straight above, the same grain, the same chipped varnish, the same diagonal bars of low golden window light in exactly the same places, the same colours. The only change: the brass bell and its shadow are gone, the wood and the light bars simply continue there. Completely empty counter, wood edge to edge. No bell, no objects, no text.
>
> `STYLE`

### s05 · 1.5 s

Extreme close on that flat eye behind a flat lens, a crease crossing the cheek. It snaps open. The pupil shrinks to a point and finds us.

Take `b`:

Text that several prompts here share:

> `TEXT 1` same camera, same position and size of everything, same spectacle lens, eyebrow, hair, hatching, creases, cloth strip, light and colours, pixel for pixel. Only the eyelids and what is between them change. The straight pale paper creases still run over the eyelids without bending. The other reference shows the same man.

**`work/open.png`**, **`work/open-2.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 2K  
Drawn from `work/guide.png`, [`art/man_flat.png`](art/man_flat.png), [`art/man_sheet.png`](art/man_sheet.png), [`art/look/face.png`](art/look/face.png), [`art/look/hook.png`](art/look/hook.png).  

> Finished anime frame, extreme close-up, seen from straight above. Redraw the FIRST reference image (a rough, blurry layout) as a crisp, fully finished drawing at full detail. Keep its composition exactly: same position, size and tilt of the round spectacle lens, the eye, the eyebrow, the hair, the pale creases and the strip of mustard cloth on the right edge.
>
> What it is: the face of a man who is completely FLAT, like a sheet of heavy paper lying on a table, half unfolded. We see one eye of an adult man, 35, behind a thin round brass wire spectacle lens that is flat as part of the sheet. The eye is wide open, white all around a small pale grey iris, the pupil only a tiny black pinpoint, looking straight at us. Clean black upper lid line with a few short separate lashes, fine hatched lines under the eye, tired violet hollow around it. Dark brown wavy hair strands in the upper left, thin worried eyebrow above the lens, gaunt hatched cheek below.
>
> Paper creases: a grid of dead-straight, razor-thin fold lines crosses the whole face, each a fine pale worn line with a thin shadow beside it, drawn with a ruler from edge to edge. The strongest is one long straight crease crossing the cheek below the lens. Each flat panel between creases has a very slightly different brightness. No bent, wavy or torn creases, no glowing dots at the crossings.
>
> Right edge: the still-folded half of him, a flat flap of mustard yellow and dark brown window-check wool, with one dead-straight folded edge and a crisp thin violet shadow beside it.
>
> Light: low golden sun from the upper left, a broad warm amber band of light lying diagonally over the eye and the cheek, violet-teal shadow in the corners. Bright, luminous, saturated. No text, no other objects.
>
> The other references show the same man, the same drawing quality and the same light.
>
> `STYLE`

**`work/shut.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 2K  
Drawn from `work/open-2.png`, [`art/man_sheet.png`](art/man_sheet.png).  

> Exactly the same frame as the first reference image: `TEXT 1`
>
> Change: the eye is fully SHUT, asleep. The upper eyelid has come all the way down and covers the whole eyeball: a large smooth pale lid, softly domed over the round eyeball beneath, with two fine curved ink lines of the lid fold above it. It meets the lower lid in one clean, heavy, dark ink line that curves gently DOWNWARD like a shallow bowl, from the same outer corner to the same inner corner, sitting low, where the lower lid was. A row of short separate dark lashes points down from that line. No white of the eye, no iris. Calm, tired, violet hatching around it.
>
> `STYLE`

**`work/slit.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 2K  
Drawn from `work/open-2.png`, [`art/man_sheet.png`](art/man_sheet.png).  

> Exactly the same frame as the first reference image: `TEXT 1`
>
> Change: the eye has just begun to open: the upper eyelid is still two thirds of the way down, its heavy dark lash line now almost a straight horizontal line across the eye, showing only a narrow slit of eye white under it with the lower part of a small grey iris in the middle, cut off by the lid. Lashes point forward and down. The lid above is a large pale smooth surface with fine fold lines.
>
> `STYLE`

**`work/half.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 2K  
Drawn from `work/open-2.png`, [`art/man_sheet.png`](art/man_sheet.png).  

> Exactly the same frame as the first reference image: `TEXT 1`
>
> Change: the eye is three quarters open, in the middle of snapping open: the upper eyelid has been pulled up to just above the small grey iris, its heavy dark lash line a flat arch that touches the top of the iris, the lid above bunched into three fine tight parallel fold lines. Lower lid unchanged.
>
> `STYLE`

**`work/iris.png`** · picture, GPT Image 2.6 Sunburst, 1:1, 2K · only a reference for `work/iris2.png`  
Drawn from [`art/man_sheet.png`](art/man_sheet.png).  

> One single eye iris drawn very large, a perfect circle exactly in the centre of the picture, seen perfectly front on, filling 80 percent of the width, on a completely flat, even, pale ivory background with nothing else on it: no eyelids, no lashes, no skin, no shadow outside the circle. Hand-drawn anime ink and cel colour: thick black ink outer ring with slight line-weight variation, cold pale grey iris with a hint of blue-violet, hundreds of fine scratchy black ink spokes running from the pupil to the rim, a darker cool violet cel shadow across the top third of the iris, a paler warm grey crescent at the bottom. In the exact centre a tiny solid black pupil, only 6 percent of the iris width, with a crisp edge. No highlights, no reflections, no text.
>
> `STYLE`

**`work/roll_r.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 2K  
Drawn from `work/shut.png`, [`art/man_sheet.png`](art/man_sheet.png).  

> Exactly the same frame as the first reference image: same camera, same position and size of everything, same spectacle lens, eyebrow, hair, hatching, creases, cloth strip, light and colours, same dark lash line, pixel for pixel. The eye stays fully SHUT. The straight pale paper creases still run over the eyelid without bending.
>
> Only one thing changes: under the closed upper lid the eyeball has rolled far to the RIGHT side of the picture, as in a dream. The round bulge of the eyeball shows through the thin lid, on the RIGHT half of the lid: modelled only with fine curved black ink hatching and one flat, slightly darker violet-brown cel shadow shape hugging its far edge, the way a manga artist shows a moving eye under a closed lid. Subtle but clear. No glow, no white disc, no iris seen.
>
> `STYLE`

**`work/roll_l.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 2K  
Drawn from `work/shut.png`, [`art/man_sheet.png`](art/man_sheet.png).  

> Exactly the same frame as the first reference image: same camera, same position and size of everything, same spectacle lens, eyebrow, hair, hatching, creases, cloth strip, light and colours, same dark lash line, pixel for pixel. The eye stays fully SHUT. The straight pale paper creases still run over the eyelid without bending.
>
> Only one thing changes: under the closed upper lid the eyeball has rolled far to the LEFT side of the picture, as in a dream. The round bulge of the eyeball shows through the thin lid, on the LEFT half of the lid: modelled only with fine curved black ink hatching and one flat, slightly darker violet-brown cel shadow shape hugging its far edge, the way a manga artist shows a moving eye under a closed lid. Subtle but clear. No glow, no white disc, no iris seen.
>
> `STYLE`

**`work/iris2.png`** · picture, GPT Image 2.6 Sunburst, 1:1, 2K  
Drawn from `work/iris.png`.  

> One single eye iris drawn very large, a perfect circle exactly in the centre of the picture, seen perfectly front on, filling 80 percent of the width, on a completely flat, even, pale ivory background with nothing else on it: no eyelids, no lashes, no skin, no shadow outside the circle. Bold graphic hand-drawn anime ink and cel colour that must still read when the drawing is shrunk to a coin: very thick black ink outer ring with uneven weight, about sixty bold tapered black ink spokes of uneven length coming in from the rim and about thirty shorter ones going out from the pupil, clean flat pale cold grey between them, a flat darker slate-violet cel shadow across the top third, a flat pale warm crescent at the bottom. In the exact centre a small solid black pupil, only 7 percent of the iris width, with a crisp edge. No highlights, no reflections, no text.
>
> `STYLE`

### s06 · 2.25 s

Clerk's face, close. Eyes go wide, pupils shrink, hair lifts as if the air was pulled. Slow push in.

Take `b`:

**`work/v1_1.mp4`** · clip, Veo 3.1, 4 s, 9:16, 1080p  
Starts on `work/k1b.png`. Ends on `work/k3_2r.png`.  
Told to avoid: `AVOID`  

> `MOTION` Locked camera, extreme close-up of a woman in profile at a window. In the first half second she is calm, eyelids lowered, a thin strand of hair swaying barely. Then in one quick drawn move her eyes open wide and her pupils shrink to tiny pinpoints; she catches her breath and stops breathing. At the same moment the loose strands of hair around her cheek, neck and fringe lift and are pulled out towards the lower left in long taut parallel curves, as if the air was being sucked down towards the counter, and stay stretched there, trembling slightly. Her head, nose, jaw, ear, collar and neckerchief stay completely still. Lips part only slightly. Teal blue-green irises keep looking down and to the left. The window frame, clouds and horizon stay completely still, only the sun glitter on the sea twinkles. No blinking, no head turn.

**`work/v2_2.mp4`** · clip, Veo 3.1, 4 s, 9:16, 1080p  
Starts on `work/k1e_1r.png`. Ends on `work/k3_2r.png`.  
Told to avoid: blinking, closing eyes, closed eyelids, talking, open mouth, teeth, head turn, hair tucked behind ear, hair disappearing, 3D render, photorealistic, morphing, melting, changing face, new text, captions, blur, camera shake, camera move, dark, grey, flicker  

> `MOTION` Locked camera, extreme close-up of a woman in profile at a window, frozen in shock. Her face is a held drawing: her wide open eyes, tiny pinpoint pupils, teal blue-green irises, brow, nose, lips, jaw, ear, collar, button and neckerchief do not move at all. Her eyes stay wide open the whole time. The ONLY movement: the long loose strands of hair hanging beside her cheek, neck and chin are caught by a steady pull of air, swing across her cheek to the lower left in one smooth quick sweep, and stay stretched there in long taut parallel golden lines, trembling very slightly. The same strands stay the same strands the whole time and never disappear. Window frame, clouds and horizon stay completely still, the sun glitter on the sea twinkles.

**`key.png` (made as `work/k1b.png`)** · picture, GPT Image 2.6 Sunburst, 9:16, 2K  
Drawn from [`art/clerk_sheet.png`](art/clerk_sheet.png), [`art/look/clerk.png`](art/look/clerk.png), [`art/bg_office.png`](art/bg_office.png), [`art/bg_town.png`](art/bg_town.png).  

> Vertical 9:16 extreme close-up, side profile turned just barely towards us (seven-eighths profile, the far eyelashes only just showing past the bridge of the nose). The clerk from the reference sheet (the exact same woman, same ash-black hair, blunt fringe, low bun, small ear, long lashes, teal blue-green iris, navy high-collared uniform with a brass collar button, vermilion neckerchief) seen from her left side, facing LEFT. The camera is so close that her face from the fringe to the chin fills almost the whole height; the eye sits large just left of the centre and a little above the middle, the nose and lips point into free space on the left quarter of the picture, the ear is near the right edge, the bun is cut off by the frame, only the top of the collar with one brass button and a touch of the red neckerchief shows at the bottom. Her head is bent a little forward: she looks down and to the left at something lying on the counter just below the picture. Eyelid calm and lowered, lips just closed, breathing out. Slender neck, precise anatomy, elegant nose, one eye clearly visible and beautifully detailed.
>
> Directly behind her is the tall wooden office window from the reference, large and close: old dark window bars, and through the clear pane the sea with sun glitter low down, a straight horizon, towering pink and orange cumulus clouds and deep blue sky. No shelves, no poster. The low sun is behind her: a crisp burning gold rim of light follows her whole profile, her lashes, the edge of the fringe and dozens of loose inked strands of hair that glow like wire, while the side of her face towards us is in clear luminous violet-rose shadow with fine ink hatching under the cheekbone, jaw and fringe, warmed from below by amber light bounced from the counter. A few loose strands hang down in front of her cheek. Bright, luminous, saturated picture, never dark. No text anywhere.
>
> `STYLE`

**`work/c1_1.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 2K  
Drawn from `work/k3_2r.png`, `work/k2_1r.png`, [`art/clerk_sheet.png`](art/clerk_sheet.png).  

> Repaint the first reference picture as the same key drawing one moment later: exactly the same frame, same camera, the same ink drawing line for line (head, nose, lips, hair, lifted strands streaming to the lower left, ear, collar, button, neckerchief, window bars, cloud shapes, horizon, sea). TWO things change:
>
> 1\. THE LIGHT HAS STEPPED COLDER, as if someone changed one gel on the lamp. All gold and orange is gone. The crisp rim of light along her profile, lashes, fringe and loose strands is now pale icy mint-white. The cumulus clouds are pale ice-white and mint on their lit side and lilac-violet in their shadows. The sky is deep luminous teal. The sea is teal with cold silver-white glitter, the low sun a small white disc of light on the horizon. The window bars are dark blue-violet with pale mint edges. Her skin is pale porcelain with clear lavender-blue cel shadow, her hair blue-black, her uniform deep navy, the button pale brass. Only her vermilion neckerchief and a trace of rose on her lips keep their warm colour. The picture stays bright, luminous, clear and saturated, a beautiful cold dawn, NOT night, not dark, not grey.
>
> 2\. Her near eye is a little wider open than before, upper lid higher, a clear band of white all the way round the iris; the iris is smaller and paler teal; the pupil is one tiny hard black pinpoint. Still elegant and human, still looking down and to the left. The far eye matches.
>
> No text.
>
> Style: one finished frame from a late-night Japanese TV horror anime. Hand-drawn cel with fine scratchy black ink contour lines, strong line-weight variation, dense hand-hatched ink in the shadows, flat two-tone cel colour with cool violet shadow shapes, over a richly painted gouache background. Luminous cold light, saturated teal, mint and violet. Elegant, eerie, beautiful, precise anatomy. Not 3D, not a photo, not glossy, not airbrushed, no watermark, no border.

### s07 · 4.5 s

The flat man's face, mouth moving like creased paper. "たのむ…… たたんでくれ。" (Please... fold me back.) His eye rolls to the window. "みつかる。" (It'll find me.)

Take `a`:

Text that several prompts here share:

> `TEXT 1` same camera, same framing, same hair, ear, spectacles, nose, moustache, chin, jaw outline, collar, coat, cloth panel, creases, light and shadow. This is the next drawing of an animation of a flat paper man speaking, so everything stays in exactly the same place and ONLY TWO small things change:
>
> `TEXT 2` it changes only within the flat surface of the paper, the jaw does not drop, the chin does not move, nothing bulges. The lips keep their thin ink lines but break in small straight angular facets where the horizontal and vertical fold creases cross them, like a paper mouth folded open. Any opening is flat ink-black with a thin dark violet inner edge, neat, no gore, no tongue sticking out.
>
> `TEXT 3` same camera, same framing, same hair, forehead, eyebrows, ears, spectacle frames, nose, moustache, chin, jaw outline, collar, tie, coat, wood, creases, light and shadow, same small blue window reflection on the left lens. This is the next drawing of an animation of a man who is flat as paper, so everything stays in exactly the same place and ONLY TWO small things change, drawn in the same ink line and cel colour:
>
> `TEXT 4` it changes only within the flat surface, the jaw does not drop, the chin does not move, nothing bulges; the lips break in small straight angular facets where the fold creases cross them, like a paper mouth.

**`veo/v2.mp4`** · clip, Veo 3.1, 6 s, 9:16, 1080p  
Starts on `key.png`.  
Told to avoid: 3D render, photorealistic, morphing, melting, bending cloth, head turning, jaw dropping, tongue, lip gloss, changing face, new text, captions, blur, camera shake, zoom, dark, grey, flicker, green eyes  

> `MOTION` Straight down view of a man who is as flat as a sheet of paper lying on a wooden counter. Almost everything is completely still. He whispers up to us, weak and polite, for two and a half seconds: only his thin lips move, small uneven speaking shapes, first a short word of three syllables, a pause with one slow tired blink, then a phrase of five syllables, then the lips close. The mouth moves only within the flat surface of the paper; his jaw, chin, cheeks, nose, moustache, ears and hair stay perfectly still and flat. Then both eyes suddenly roll to the LEFT side of the picture, towards the small blue window reflection on the left lens, and stay there wide open, and he whispers one more word of four syllables, barely opening his lips, then holds still. Creases, coat, tie and wooden counter do not move at all. Fine dust drifts in the sunbeam. Locked camera, no zoom.

**`key.png` (made as `draw/keyF2.png`)** · picture, GPT Image 2.6 Sunburst, 9:16, 2K  
Drawn from `work/layout2.png`, [`art/man_sheet.png`](art/man_sheet.png).  

> Finish this picture. The FIRST reference image is a rough paste-up: its left part (hair, ear, left lens and eye, nose, moustache, mouth, chin, collar, wooden counter) is finished and must stay exactly as it is, line for line, colour for colour, same place, same size. Its right part (the hair, forehead, eye, lens, cheek, ear, neck, coat on the right side) is only a rough paste with a diagonal seam and wrong light: redraw the right part in the same hand, the same place and the same size, so that both halves become one perfect frame with no seam, no diagonal band, no diagonal shadow line.
>
> What it shows: straight down view of a missing man who is as flat as one sheet of paper, now completely unfolded on a worn wooden counter, cut exactly along the outline of his own hair, ears, neck and coat; bare wood is visible beside his neck on both sides, with a thin hard paper-edge shadow falling to the lower right. His whole face looks straight up at us: both eyes wide open behind two flat round wire spectacle lenses, both the same size and both level, grey irises, small pupils, tired, gentle, pleading, worried eyebrows, fine lashes, dark hatched bags. Whole nose, small neat moustache, thin dry lips.
>
> A regular square grid of straight razor-sharp fold creases runs across the whole flat face, hair, neck, tie and coat, the same thin pale lines as on the left, level and upright, meeting the left ones exactly. The upright crease nearest the middle of the face is a little deeper than the others. Each square catches the light a little differently, like an opened map.
>
> Light: luminous late sun from the upper left. The bright golden beam that lies across his left cheek, nose and mouth continues in one straight diagonal band across the right cheek and jaw; the rest of the right side falls in clear luminous lavender-violet shade, never dark, every line readable, the right eye pale and bright in it. On the wood: amber light streaks and teal-violet shadow, as on the left. No thread, no stitching, no rope outline. No cloth over the face, no hands, no blood, no gore, no text, no tag.
>
> `STYLE`

**`draw/keyB1.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 2K  
Drawn from [`art/man_flat.png`](art/man_flat.png), [`art/man_sheet.png`](art/man_sheet.png), [`art/look/face.png`](art/look/face.png), [`art/look/clerk.png`](art/look/clerk.png).  

> Vertical 9:16 close-up seen from exactly straight above a worn wooden counter. On the wood lies the missing man from the reference sheet, his head and collar completely flat, as thin as one sheet of paper, cut exactly along the outline of his own hair, ear, neck and coat (see the flat-man reference). The bare wood is visible right up to the edge of his hair: no paper background, no white sheet, no rectangle. His face is large and upright, filling most of the width: his eyes sit about one third down the frame, his mouth sits just below the middle of the frame, and his collar, green tie and mustard and brown window-check coat fill the bottom.
>
> He is fully unfolded: the whole face is visible, both round flat spectacle lenses, both eyes open wide with grey irises and tiny pinpoint pupils, looking straight up at us, tired, gentle, pleading, fine lashes and dark hatched bags.
>
> The whole nose, the whole small moustache and the whole mouth are visible: thin dry lips just closed. Pale skin with the ink of a drawing on paper. A regular grid of straight, razor-sharp fold creases runs across his whole flat face, spectacles, tie and coat; one horizontal crease runs exactly along the line of his lips. Each square of the grid catches the light slightly differently, like an opened map.
>
> Bright slanting golden window light comes from the upper left and lies across his eyes, nose and mouth in one broad luminous amber beam, with teal-violet shadow shapes on the rest. Pale luminous skin, very readable face. No hands, no blood, no gore, no text, no tag.
>
> `STYLE`

**`draw/keyC1.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 2K  
Drawn from `work/layout1.png`, [`art/man_sheet.png`](art/man_sheet.png), [`art/look/face.png`](art/look/face.png), [`art/look/clerk.png`](art/look/clerk.png).  

> Redraw the FIRST reference image (a rough layout) as one finished, beautiful, consistent anime frame. Keep its composition exactly: same camera from straight above, same size and position of the eye, spectacle lens, nose, moustache, mouth, chin, collar, tie, and the same dead-straight diagonal edge of folded cloth covering the right side of his face.
>
> What it shows: a missing man who has been folded like paper and is only half unfolded. He lies on a worn wooden counter, completely flat, as thin as one sheet of paper, cut exactly along the outline of his own hair, ear, neck and coat. The bare wood is visible at the left right up to the edge of his hair; a thin hard paper-edge shadow lies on the wood. The right side of the picture is a big flat panel of his own mustard and brown window-check coat cloth, still folded over his face; its edge is one razor-sharp, perfectly straight diagonal line from the top to the bottom of the picture, with a thin hard violet shadow falling on his face beside it, and two or three straight fold creases across the cloth, parallel or at right angles to that edge. The cloth hides his other eye completely.
>
> Only ONE eye is visible, behind one flat round wire spectacle lens: wide open, grey iris, tiny pupil, looking straight up at us; tired, gentle, pleading; delicate lashes, drawn eyelids, dark hatched bags, eyebrow raised in worry. A small crisp reflection of a window with teal-blue sky sits on the upper left rim of the lens, not touching the iris. Whole nose, whole small neat moustache, whole mouth visible: thin dry lips closed, a gentle tired mouth, exactly on a horizontal crease.
>
> A regular grid of straight, razor-sharp fold creases runs across his flat face, neck, tie and coat, thin and precise, each square catching the light a little differently, like an opened map.
>
> Light: luminous late sun from the upper left. One broad bright golden beam lies across his eye, nose and mouth; his skin is pale and luminous there, not orange; the rest falls in clear violet and teal shadow shapes; amber streaks and teal-violet shadow on the wood. Bright, clear, colourful picture. No thread, no stitching, no rope outline. No hands, no blood, no gore, no text, no tag.
>
> `STYLE`

**`draw/poseO1.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 2K  
Drawn from `key.png` (saved again since).  

> Exactly the same picture as the reference, line for line and colour for colour: `TEXT 1`
>
> 1\) MOUTH: open for the vowel OH: small and narrow, corners pulled in, a small upright angular lozenge-shaped opening, no teeth. The mouth is a drawing on a flat creased sheet: `TEXT 2`
>
> 2\) EYE: completely shut: the upper lid is down, one clean dark curved lash line, no iris and no white visible, gentle and tired. Same eyelid drawing style, same grey iris, same lens, same window reflection.
>
> Nothing else changes. No text.
>
> `STYLE`

**`draw/poseA1.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 2K  
Drawn from `key.png` (saved again since).  

> Exactly the same picture as the reference, line for line and colour for colour: `TEXT 1`
>
> 1\) MOUTH: wide open for the vowel AH: a tall angular opening, about as tall as the moustache is, straight-edged like a flattened hexagon, a thin row of upper teeth visible at the top edge. The mouth is a drawing on a flat creased sheet: `TEXT 2`
>
> 2\) EYE: half closed in tiredness: the upper lid lowered to cover the top half of the iris, eye still looking straight up at us. Same eyelid drawing style, same grey iris, same lens, same window reflection.
>
> Nothing else changes. No text.
>
> `STYLE`

**`draw/poseM1.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 2K  
Drawn from `key.png` (saved again since).  

> Exactly the same picture as the reference, line for line and colour for colour: `TEXT 1`
>
> 1\) MOUTH: firmly closed for the sound MM: the lips pressed together to one thin, slightly crooked straight ink line lying exactly along the horizontal crease, no teeth, no opening. The mouth is a drawing on a flat creased sheet: `TEXT 2`
>
> 2\) EYE: open but softened, pleading: lower lid slightly raised, upper lid a little lowered, looking straight up at us, a thin wet highlight along the lower lid. Same eyelid drawing style, same grey iris, same lens, same window reflection.
>
> Nothing else changes. No text.
>
> `STYLE`

**`draw/poseI1.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 2K  
Drawn from `key.png` (saved again since).  

> Exactly the same picture as the reference, line for line and colour for colour: `TEXT 1`
>
> 1\) MOUTH: for the vowel EE: stretched wide, lips thin and tense, teeth closed together and visible as one narrow even strip, corners pulled out unevenly, one corner a little lower. The mouth is a drawing on a flat creased sheet: `TEXT 2`
>
> 2\) EYE: as wide open as it can go, white visible all around, the iris rolled far to the LEFT side of the picture and slightly up, the pupil shrunk to a tiny point; terror held still. Same eyelid drawing style, same grey iris, same lens, same window reflection.
>
> Nothing else changes. No text.
>
> `STYLE`

**`draw/poseE1.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 2K  
Drawn from `key.png` (saved again since).  

> Exactly the same picture as the reference, line for line and colour for colour: `TEXT 1`
>
> 1\) MOUTH: open for the vowel EH: wide and flat, corners pulled slightly outwards and unevenly, a low angular opening half as tall as an AH mouth, the thin row of upper teeth visible. The mouth is a drawing on a flat creased sheet: `TEXT 2`
>
> 2\) EYE: wide open, but the iris and pupil have rolled far to the LEFT side of the picture and slightly up, touching the left corner of the eye beside the window reflection; mostly white of the eye visible on the right; frightened. Same eyelid drawing style, same grey iris, same lens, same window reflection.
>
> Nothing else changes. No text.
>
> `STYLE`

**`draw/poseU1.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 2K  
Drawn from `key.png` (saved again since).  

> Exactly the same picture as the reference, line for line and colour for colour: `TEXT 1`
>
> 1\) MOUTH: for the vowel OO: lips pushed together, narrow, a very small dark angular slit in the centre, small straight pleats around the lips where the paper creases. The mouth is a drawing on a flat creased sheet: `TEXT 2`
>
> 2\) EYE: wide open, iris half way between the centre and the left corner of the eye, looking a little to the left and up. Same eyelid drawing style, same grey iris, same lens, same window reflection.
>
> Nothing else changes. No text.
>
> `STYLE`

**`draw/eye_half1.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 2K  
Drawn from `key.png`.  

> Exactly the same picture as the reference, line for line and colour for colour: `TEXT 3`
>
> 1\) BOTH EYES, inside the two spectacle lenses: half closed, on the way to a blink: the upper lids cover the top half of the grey irises, looking straight up at us. The left eye and the right eye do the same thing, level and equal in size.
>
> 2\) MOUTH: barely parted, only air: one thin straight-edged slit of flat ink-black between dry lips, no teeth. The mouth is a drawing on a flat creased sheet: `TEXT 4`
>
> Nothing else changes. No text, no gore.
>
> `STYLE`

**`draw/eye_mid1.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 2K  
Drawn from `key.png`.  

> Exactly the same picture as the reference, line for line and colour for colour: `TEXT 3`
>
> 1\) BOTH EYES, inside the two spectacle lenses: wide open, both grey irises half way between the centre and the LEFT corner of the eye, looking to the left side of the picture; each iris is a full circle well inside the white of the eye; small pupils. The left eye and the right eye do the same thing, level and equal in size.
>
> 2\) MOUTH: unchanged, exactly as in the reference. The mouth is a drawing on a flat creased sheet: `TEXT 4`
>
> Nothing else changes. No text, no gore.
>
> `STYLE`

**`draw/eye_roll1.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 2K  
Drawn from `key.png`.  

> Exactly the same picture as the reference, line for line and colour for colour: `TEXT 3`
>
> 1\) BOTH EYES, inside the two spectacle lenses: as wide open as they can go in frozen terror, the whites visible above and below; both grey irises have rolled hard to the LEFT side of the picture and slightly up, towards the window reflection. Each iris stays INSIDE the eye opening and is partly cut off by the left corner of its own eyelids; it never covers the lash line, the skin or the spectacle rim. Pupils are tiny black points. The right three quarters of each eye is empty pale white with two or three fine ink veins. The left eye and the right eye do the same thing, level and equal in size.
>
> 2\) MOUTH: teeth lightly closed for the sound TS: lips narrow and tense, a small flat angular opening showing one thin strip of closed teeth. The mouth is a drawing on a flat creased sheet: `TEXT 4`
>
> Nothing else changes. No text, no gore.
>
> `STYLE`

**`draw/eye_soft1.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 2K  
Drawn from `key.png`.  

> Exactly the same picture as the reference, line for line and colour for colour: `TEXT 3`
>
> 1\) BOTH EYES, inside the two spectacle lenses: open but softened, pleading and tired: lower lids slightly raised, upper lids a little lowered, irises a little larger, looking straight up at us, a thin bright wet highlight along each lower lid. The left eye and the right eye do the same thing, level and equal in size.
>
> 2\) MOUTH: a small breath in: lips parted a little, a small crooked angular opening of flat ink-black, one corner lower than the other, no teeth. The mouth is a drawing on a flat creased sheet: `TEXT 4`
>
> Nothing else changes. No text, no gore.
>
> `STYLE`

**`draw/eye_blank1.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 2K  
Drawn from `key.png`.  

> Exactly the same picture as the reference, line for line and colour for colour: `TEXT 3`
>
> 1\) BOTH EYES, inside the two spectacle lenses: this is the cel layer before the irises are painted: the same open eyelids and lashes as in the reference, but the eyeballs are empty: plain smooth pale lavender-cream white with a soft violet shadow under the upper lid, no iris, no pupil, no ring, no lines across them. The left eye and the right eye do the same thing, level and equal in size.
>
> 2\) MOUTH: unchanged, exactly as in the reference. The mouth is a drawing on a flat creased sheet: `TEXT 4`
>
> Nothing else changes. No text, no gore.
>
> `STYLE`

**`draw/eye_shut1.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 2K  
Drawn from `key.png`.  

> Exactly the same picture as the reference, line for line and colour for colour: `TEXT 3`
>
> 1\) BOTH EYES, inside the two spectacle lenses: completely shut: the upper lids are down, each eye one clean dark curved lash line with fine lashes, no iris and no white visible, gentle and tired. The left eye and the right eye do the same thing, level and equal in size.
>
> 2\) MOUTH: open for the vowel AH but only a little, a whisper: a low angular six-sided opening of flat ink-black, about as tall as a finger is thin, thin upper teeth at its top edge. The mouth is a drawing on a flat creased sheet: `TEXT 4`
>
> Nothing else changes. No text, no gore.
>
> `STYLE`

### s08 · 3.75 s

Through the open window: sea, town, pink clouds. A straight line of light crosses the sky. The horizon folds up along it, then the hills, exact as origami.

Take `c`:

**`work/plates/paper.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 2K  

> The blank BACK of a large sheet of old handmade Japanese paper, seen perfectly flat and straight on, filling the whole picture edge to edge: warm cream and pale straw colour, hand-painted in gouache, with fine long plant fibres, soft uneven tone, a few faint pale violet and amber stains where paint on the other side has soaked through, very light. Even flat light, no folds, no creases, no edges, no objects, no drawing, no text, no shadow, no vignette. Painted by hand as a background for a Japanese TV anime, matte, not a photo.

**`work/plates/near.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 2K  
Drawn from [`art/bg_town.png`](art/bg_town.png).  

> Exactly the same painting as the reference, same framing, same drawing, but only the foreground is kept, in exactly the same places and size: the telegraph poles with their insulators and wires, the big hydrangea bushes at lower left, the nearest row of tiled-roof houses just behind the fence, the fence, the rails, the cream and orange train, the station building behind it, the wooden station canopy with its tiled roof, posts and lamp, the platform and the bench, and the wooden window frame with the open sash at the bottom. Everything behind them (sky, clouds, sea, harbour, boats, far cape, hillside, hillside houses and trees) is replaced by one perfectly flat solid pure green #00FF00 with no texture, no shading and no shadows, also seen through the gaps between poles, wires, posts and under the canopy roof. Clean sharp ink edges against the green. No text.
>
> `STYLE`

**`work/plates/land.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 2K  
Drawn from [`art/bg_town.png`](art/bg_town.png).  

> Exactly the same painting as the reference, same framing, same drawing, but only the middle-distance land is kept: the far green cape, the wooded hillside with its tiled-roof houses climbing on the right, the houses and trees of the little town and harbour, the breakwater with the small white lighthouse and the moored boats, all in exactly the same places and size. The sky and the sea are replaced by one perfectly flat solid pure green #00FF00 with no texture and no shading. The foreground is gone: no window frame, no telegraph poles, no wires, no train, no station roof, no platform, no bench, no hydrangeas in front. Where the foreground stood, the hillside town simply continues downwards: more tiled roofs, garden trees, lanes and hydrangea bushes, richly painted down to the bottom edge of the picture. On the right the hillside continues to the right edge. No text.
>
> `STYLE`

**`work/plates/sky.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 2K  
Drawn from [`art/bg_town.png`](art/bg_town.png).  

> Exactly the same painting as the reference, same framing, same sky, same clouds in exactly the same places, same horizon line at the same height, same sun glitter on the sea in the same place. Only this changes: everything that stands in front of the sky and the sea is gone. No window frame, no hills, no land, no houses, no trees, no telegraph poles, no wires, no lighthouse, no breakwater, no boats, no train, no station, no flowers. The clouds continue to all edges of the picture, and the open sea continues down from the horizon to the very bottom edge of the picture: calm violet and teal water with fine horizontal ink ripples and a broad column of golden sun glitter. Only sky and sea. No text.
>
> `STYLE`

**`work/plates/gulls.png`** · picture, GPT Image 2.6 Sunburst, 1:1, 1K  

> Animation model sheet on one perfectly flat solid pure green #00FF00 background with no texture and no shadows. The same small seagull drawn four times in a 2 by 2 grid, well apart, each complete and not touching the others: seen from the side and slightly below, flying to the right, body level. Top left: wings raised high in a V. Top right: wings straight out, gliding. Bottom left: wings swept down. Bottom right: wings half raised, slightly bent. White body and wings, warm amber sunlight along the upper edges, violet two-tone cel shadow underneath, dark grey wing tips, small orange beak, clean confident black ink contour line of varying weight. Simple, graceful, readable at a very small size. Hand-drawn 2D Japanese TV anime cel. No text, no numbers, no frames, no grid lines.

### s09 · 2.75 s

The platform. Six commuters standing in low sun. One by one, back to front, each creases and folds flat, neat as shirts. The last one looks at us.

Take `a`:

**`gen/bg_live.mp4`** · clip, Veo 3.1, 4 s, 9:16, 4K  
Starts on `gen/plate.png`. Ends on `gen/plate.png`.  
Told to avoid: people, person, figure, 3D render, photorealistic, camera movement, zoom, morphing, new objects, text, flicker, dark  

> `MOTION` A locked, completely still camera on an empty seaside station platform at golden hour. Nobody is there and nobody comes. Everything stays exactly in place: train, roof, posts, bench, floor. Only small things move: the sunlight glitters and twinkles on the sea, the enamel lamp under the roof sways barely, the hydrangea leaves and flower heads tremble a little in a light sea breeze, patches of leaf-shadow light on the floor at the left shimmer gently. The clouds do not move. The train doors stay as they are.

**`gen/lady.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 2K, clear background  
Drawn from [`art/bg_platform.png`](art/bg_platform.png), `work/plat_crop1.jpg`.  

> Character cut-out for animation: the old woman from the front of the reference picture, alone, drawn complete from hat to shoes, filling the height of the picture. Fully transparent background, no floor, no shadow on the floor. Same person exactly: small elderly woman about seventy-five, mauve crocheted cloche hat, short wavy silver hair, plum knitted cardigan over a cream blouse with small mauve flowers and a round collar, long pleated brown skirt, white socks, brown loafers, both hands in front holding a woven straw basket with leeks and a paper bag. She stands bolt upright and faces us squarely, seen straight on. Calm, blank, polite face; her eyelids are lowered, she looks down at the ground in front of her feet. Warm amber rim light on her left side of the picture, cool violet cel shadow on the right side, a few loose silver hairs glowing in the sun. Crisp clean black ink outline. Fine detailed wrinkles, detailed eyelids and lashes, perfect hands with five fingers. No text.
>
> `STYLE`

**`gen/plate.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 4K  
Drawn from [`art/bg_platform.png`](art/bg_platform.png), [`art/bg_town.png`](art/bg_town.png).  

> The same seaside station platform as the reference picture, same train, same roof, same sea, same golden evening, but COMPLETELY EMPTY: no people at all, no figures, no bags, nothing standing on the floor, no human shadows. Eye level camera a little above head height, looking along the platform; the horizon line of the sea sits at 28 percent of the picture height. The old cream and vermilion local train stands along the left edge with one open door, taking only the left quarter of the picture. The platform floor is wide and open and fills the whole lower half: pale warm concrete slabs with fine straight joints, lit by low sun, a clear empty diagonal strip from the lower left corner to the middle distance right of centre. The wooden posts, the bench, the station wall and the pink and violet hydrangea boxes are pushed far to the right edge, inside the right fifth of the picture, so the middle is free. Only the posts cast long thin violet shadows, lying to the right. Glittering sea, green headland with tiled roofs, towering pink and amber clouds, enamel lamp hanging from the roof beams. The station name board is blank bare wood with no writing. No letters, no text anywhere.
>
> `STYLE`

**`gen/five_front.png`** · picture, GPT Image 2.6 Sunburst, 16:9, 4K, clear background  
Drawn from [`art/bg_platform.png`](art/bg_platform.png), [`art/man_flat.png`](art/man_flat.png).  

> Character cut-outs for animation: the five commuters from the reference picture (NOT the old woman), each one drawn complete from head to shoes, standing side by side in a row with wide empty gaps between them, not overlapping, all exactly the same height in the picture, all feet on one level line. Fully transparent background, no floor, no shadow on the floor. Each stands bolt upright, facing us squarely, arms straight down close to the body, feet together, a calm blank polite face, looking straight ahead into nothing. Seen straight on, no perspective tilt. From left to right:
>
> 1\. the tall thin office man: round wire glasses, tousled dark hair, grey three-piece suit with brown fleck, white shirt, dark red striped tie, white pocket square, black shoes, empty hands.
>
> 2\. the young woman: dark wavy hair to the collar, green dress with cream flowers, square neckline, short sleeves, belt bow, calf length skirt, sandals, empty hands together in front.
>
> 3\. the postman: navy peaked cap with a red band and no letters, navy uniform with buttons, light shirt and tie, vermilion leather satchel worn across the body, no letters or marks on it.
>
> 4\. the farmer: wide straw hat, white towel around the neck, light ochre work shirt with rolled sleeves, brown belt, dark trousers.
>
> 5\. the cook: white cook's cap, white short-sleeved cook's jacket, long white apron, dark trousers, black shoes.
>
> Warm amber rim light on their left side, cool violet cel shadow on their right side, crisp clean black ink outline all round so each can be cut out like a paper figure. Adults with correct anatomy and perfect hands. No text.
>
> `STYLE`

**`gen/packets.png`** · picture, GPT Image 2.6 Sunburst, 16:9, 4K, clear background  
Drawn from `work/five_ref.png`, [`art/look/hook.png`](art/look/hook.png).  

> Five neatly folded square packets of cloth, each one a commuter's clothes folded as exactly as a shirt in a shop: razor sharp straight edges, square corners, six or seven thin even layers visible at the front edge. They lie on the ground in one row with wide gaps between them, seen from standing height a few steps away, so each top face is a foreshortened four-sided shape and the front edge shows the layers. All five the same size, the same viewing angle, front edge horizontal, not touching each other. Fully transparent background, no floor, no shadow on the floor. No string, no tags, no labels, no body parts, no faces. From left to right, made of the cloth of the people in the reference picture:
>
> 1\. charcoal grey suit cloth with one jacket button and a strip of dark red striped tie running straight across the top.
>
> 2\. green dress cloth with cream flowers, the thin belt running straight across.
>
> 3\. navy postman's uniform with two brass buttons and the vermilion strap running straight across.
>
> 4\. light ochre work shirt with a band of white towel folded across.
>
> 5\. white cook's jacket with two buttons.
>
> Warm amber light from the left on the top faces, cool violet cel shadow on the right and front edges, crisp black ink outline. No text.
>
> `STYLE`

**`gen/five_back.png`** · picture, GPT Image 2.6 Sunburst, 16:9, 4K, clear background  
Drawn from `work/five_ref.png`.  

> The five character cut-outs of the reference picture turned round: the SAME five people, same order from left to right, same positions, same heights, same body outlines, but now seen exactly from BEHIND. We see only the backs: back of the hair, back of the grey-brown suit jacket with a centre vent; back of the wavy hair and of the green flowered dress with belt; back of the postman's navy cap and navy uniform with the vermilion satchel strap; back of the straw hat, towel round the neck, ochre shirt and dark trousers; back of the cook's cap, white jacket and the tied apron strings over dark trousers. No faces. Standing bolt upright, feet together, all feet on one level line, wide gaps between them, not overlapping. Fully transparent background, no floor, no floor shadow. Warm amber rim light on the left side, cool violet cel shadow on the right side, crisp black ink outline all round. No text.
>
> `STYLE`

**`gen/lady_head_eyes.png`** · picture, GPT Image 2.6 Sunburst, 1:1, 2K, clear background  
Drawn from `work/lady_head_ref.png`.  

> Redraw this exact picture larger and with finer detail: the head and shoulders of the old woman, exactly the same framing, same position and size in the picture, same face, same mauve crocheted hat, same silver hair, same collar with small mauve flowers, same plum cardigan, same amber rim light on the left and violet shadow on the right. Fully transparent background. Only ONE thing changes: her eyes. The eyelids have lifted, wide open, and she looks straight into the camera, straight at us: pale grey irises, tiny pin-point black pupils, white showing all round the iris, thin eyelids and lashes, fine red-brown lines at the lids. The rest of the face stays perfectly calm, blank and polite, mouth closed. Fine detailed ink wrinkles, delicate hatching. No text.
>
> `STYLE`

**`gen/gent.png`** · picture, GPT Image 2.6 Sunburst, 1:1, 4K, clear background  
Drawn from `work/gent_ref.png`, `work/five_ref.png`, [`art/v2/bg_platform.png`](art/v2/bg_platform.png).  

> Two character cut-outs for animation, side by side with a wide empty gap: the SAME man, on the left seen exactly from the FRONT, on the right seen exactly from BEHIND, same height, same body outline mirrored, feet on one level line. He is the stout old gentleman from the first reference picture (standing in the queue behind the old woman): about seventy, black bowler hat, short white hair, full trimmed white beard and moustache, NO spectacles, calm blank polite face with grey eyes, charcoal grey tweed three-piece suit, white shirt, dark red striped tie, white pocket square, black shoes. His hands are EMPTY and hang straight down close to the body; no briefcase. Bolt upright, feet together, facing us squarely, looking straight ahead into nothing, no perspective tilt. Drawing style, line, light and pose exactly like the second reference picture. The back view shows the back of the bowler, white hair at the neck, and the plain back of the grey jacket with a centre vent. Both figures complete from hat to shoes, filling the height of the picture. Fully transparent background, no floor, no shadow on the floor. Warm amber rim light on the left side, cool violet cel shadow on the right side, crisp clean black ink outline all round. Perfect hands. No text.
>
> `STYLE`

**`gen/props.png`** · picture, GPT Image 2.6 Sunburst, 16:9, 2K, clear background  
Drawn from [`art/v2/bg_platform.png`](art/v2/bg_platform.png), `work/five_ref.png`.  

> Two separate objects for animation, side by side with a very wide empty gap, each standing upright on its own on the ground, seen from standing height a few steps away, slightly from above. On the left: an old dark brown leather briefcase with a brass lock and a curved handle, standing on its base, front side facing us. On the right: a small woven straw shopping basket with two upright handles, empty, standing on its base. Both exactly like the ones the grey-suited man and the woman in the green dress hold in the reference picture. Fully transparent background, no floor, no shadow on the floor, no people, no hands. Warm amber light from the left, cool violet cel shadow on the right side, crisp black ink outline. No letters, no text.
>
> `STYLE`

**`gen/lady_head_half.png`** · picture, GPT Image 2.6 Sunburst, 1:1, 2K, clear background  
Drawn from `gen/lady_head_eyes.png`.  

> Exactly the same picture as the reference, same framing, same position, same size, same line for line: hat, hair, wrinkles, mouth, collar, cardigan do not change at all. Fully transparent background. Only ONE thing changes: her eyes are HALF open, the upper lids halfway down over pale grey irises, tiny black pupils just showing under the lids, on their way up towards us. Calm, blank, polite. No text.
>
> `STYLE`

**`gen/lady_head_down.png`** · picture, GPT Image 2.6 Sunburst, 1:1, 2K, clear background  
Drawn from `gen/lady_head_eyes.png`.  

> Exactly the same picture as the reference, same framing, same position, same size, same line for line: hat, hair, wrinkles, mouth, collar, cardigan do not change at all. Fully transparent background. Only ONE thing changes: her eyelids are LOWERED. She looks down at the ground in front of her feet; the upper lids cover the irises, only the dark lash line and a thin sliver of eye show under each lid, soft fine wrinkles on the lids. Calm, blank, polite. No text.
>
> `STYLE`

### s10 · 2.75 s

Counter, frantic hands folding the man back, wrong. His flat paper hand closes round her wrist, over the red cord.

Take `b`:

Text that several prompts here share:

> `TEXT 1` Only the woman from the FIRST reference, cut out on a fully transparent empty background: seen from behind over her shoulder, her head with the low bun and loose stray hair lit amber along the rim, a sliver of cheek and lashes, navy collar with white piping and one brass button, navy uniform shoulders, both navy sleeves with thin white cuff lines and both bare hands. Exactly the same position, size, camera, ink lines, colours and light as in the first reference: her head, hair, collar and shoulder do not move or change at all.
>
> `TEXT 2` no man, no cloth, no counter, no bell, no shadow on the ground, no backdrop. The ear is small and natural, half covered by hair. The arms are complete down to the bottom edge of the picture. LEFT wrist (left in the picture) has the thin red cord with two loose ends; the RIGHT wrist has none. Exactly five fingers on each hand, perfect elegant anatomy, thin tense pale fingers, short plain nails, flat two-tone colour with violet shadow and black ink contour.

**`work/compB.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 2K · only a reference for `work/k1a.png`  
Drawn from [`art/man_flat.png`](art/man_flat.png), [`art/man_sheet.png`](art/man_sheet.png), [`art/clerk_sheet.png`](art/clerk_sheet.png), [`art/look/clerk.png`](art/look/clerk.png), [`art/look/hook.png`](art/look/hook.png).  

> Vertical 9:16 anime frame. Camera: high over the shoulder of a young woman clerk, looking steeply down past her onto a wooden counter top in low golden evening sun.
>
> FOREGROUND, right edge and bottom right corner, large, cropped by the frame: the clerk seen from behind and above, three-quarter back view: black hair in a low bun, loose stray strands lit amber along the rim, pale ear, the line of her cheek and the tip of her lashes, high navy uniform collar with white piping, navy uniform shoulder. She is bent over the counter in panic.
>
> MIDDLE, the clear subject: on the counter lies the man from the reference, but he is completely FLAT, thin as a sheet of paper, cut along his own outline, face up, upright in the picture, head towards the top of the frame, like the flat man reference: wavy brown hair, round spectacles, small moustache, mustard and brown window-check coat, green tie, a fine square grid of dead-straight fold creases over all of him. One side of him, the right half in the picture, has been folded over towards the left along one dead-straight vertical crease: this flap is a flat clean panel showing only the plain back of the cloth, mustard and brown window check, and it covers exactly half of his face and half of his chest. The other half of his face is still open: one calm grey eye behind one round lens looking up at her, half the moustache, half a closed gentle mouth.
>
> HANDS, all anatomically perfect, five fingers each, clearly separated. HER two hands reach in from the bottom of the frame, navy sleeves, pale living rounded hands with tense splayed fingertips, fumbling at the lower edge of the flap: her LEFT hand is on the left with a thin red cord tied round the wrist, her RIGHT hand is on the right with no cord. HIS one hand comes in from the left at the end of his own flat check sleeve: arm and hand are a flat paper cut-out, thin as card, with a pale paper edge and a small hard shadow under it, dead-straight fold creases across elbow, wrist and knuckles, fingers straight and together, laid calmly and exactly on the flap over his own face, smoothing it down. Her hands are frantic; his is perfectly calm, helping her.
>
> BACKGROUND: the worn reddish-brown wooden counter with long diagonal bars of amber sunlight and violet shadow falling from the upper left; a brass desk bell at the top left corner. Fine dust in the light. No tag, no text, no letters anywhere.
>
> `STYLE`

**`work/k1b.png`**, **`work/k1a.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 2K  
Drawn from `work/compB.png`, [`art/man_flat.png`](art/man_flat.png), [`art/clerk_sheet.png`](art/clerk_sheet.png), [`art/man_sheet.png`](art/man_sheet.png), [`art/look/clerk.png`](art/look/clerk.png).  

> Redraw the FIRST reference image as the finished frame: same camera, same framing, same woman seen from behind on the right, same flat man, same counter, same bell, same light, same drawing quality. Vertical 9:16. Change only these things:
>
> 1\. The folded flap that covers the right half of the man is now perfect geometry: a flat panel of mustard and brown window-check cloth with four DEAD-STRAIGHT edges and sharp corners, like a folded sheet of card. Its left edge is a straight vertical line running exactly down the middle of his forehead, nose, mouth and tie. Its right edge is the crease, one straight line from top to bottom, no curve, no bulge, no rounded corner, no wavy bottom. It lies completely flat. The bottom edge of the flap and the bottom edge of his coat are one straight line.
>
> 2\. Her two hands are HIGHER in the picture, on the lower part of the flap and coat, wrists at about two thirds of the picture height, so there is open wooden counter below them: both hands press down hard and hurriedly on the cloth with tense splayed fingers. LEFT hand on the left with the thin red cord round the wrist, clearly visible, the cord's little loose ends hanging; RIGHT hand on the right side, no cord. Five fingers each, perfect anatomy, elegant thin hands, short plain nails. Navy sleeves with a thin white cuff line.
>
> 3\. His one arm is clearly a FLAT PAPER CUT-OUT lying on top of his chest: no roundness, no volume, an even pale paper edge all round it and a thin hard shadow, sleeve in the same check, white cuff as a flat band. It comes from the left at chest height, forearm horizontal, and his flat hand lies on the flap above her hands, fingers straight and close together, pointing right, thumb on the upper side, with dead-straight creases ruled across the wrist and across the knuckles. It is calm and exact.
>
> 4\. Her ear is small, natural and half covered by hair. Only a sliver of her cheek and her lashes can be seen past it.
>
> His visible eye is open and calm, looking up at her. No text, no letters, no tag anywhere.
>
> `STYLE`

**`work/c4.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 2K, clear background  
Drawn from `work/k1b.png`, [`art/clerk_sheet.png`](art/clerk_sheet.png), [`art/look/clerk.png`](art/look/clerk.png).  

> `TEXT 1` Nothing else in the picture: `TEXT 2`
>
> ONLY the hands and forearms change pose. Her LEFT hand has reached across to the right: it lies flat, palm down, on the table in the middle of the picture, fingers straight and slightly spread, pointing up, the palm centred at 48 percent of the picture width and 64 percent of the height, the bare WRIST with the red cord centred at 41 percent of the width and 73 percent of the height, a good length of bare wrist showing, the sleeve rising to it from the bottom left. The hand is frozen still. Her RIGHT hand has drawn back to the right, held in the air just in front of her shoulder at 66 percent of the width and 68 percent of the height, fingers half curled in fear.
>
> `STYLE`

**`work/c3.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 2K, clear background  
Drawn from `work/k1b.png`, [`art/clerk_sheet.png`](art/clerk_sheet.png), [`art/look/clerk.png`](art/look/clerk.png).  

> `TEXT 1` Nothing else in the picture: `TEXT 2`
>
> ONLY the hands change pose. She has just jerked both hands up off the table in fright: the hands hover in the air, a little larger because they are nearer to us, wrists bent back, fingers spread wide open and stiff, slightly curved, the left hand a little lower left than before and the right hand a little further right than before, a clear gap between them.
>
> `STYLE`

**`work/plate.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 2K  
Drawn from `work/k1b.png`, [`art/man_flat.png`](art/man_flat.png), [`art/man_sheet.png`](art/man_sheet.png).  

> Exactly the same frame as the FIRST reference: same camera, same size, same position of everything, same light, same line drawing. Remove from it: the woman completely (head, hair, body, sleeves, both hands, red cord), the man's horizontal arm with its sleeve and hand, and the folded cloth flap. What was hidden behind them is now painted in and clearly visible:
>
> \- the worn wooden counter top continues across the whole right side and bottom, with the same diagonal bars of amber light and violet shadow from the upper left, the counter's front edge along the bottom, the teal boards at the top right;
>
> \- the flat man lies there open: his whole hair, forehead, BOTH round lenses, both calm grey eyes open looking at us, nose, small moustache, closed gentle mouth, white shirt collar, green tie, both lapels of the mustard and brown window-check coat. The left half of him is exactly where and how it is in the first reference. He is a flat paper cut-out with a fine square grid of dead-straight creases. On the right his body ends in one DEAD-STRAIGHT vertical edge at 57 percent of the picture width, from the top of his hair to the bottom of the coat, like a sheet of paper that has been folded away behind along a ruler: his right lens and right eye are complete but the outer cheek, ear and shoulder on that side are gone behind the edge. Bottom edge of the coat is one straight horizontal line where it was.
>
> No hands, no arms, no woman anywhere. No text.
>
> `STYLE`

**`work/c1.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 2K, clear background  
Drawn from `work/k1b.png`, [`art/clerk_sheet.png`](art/clerk_sheet.png), [`art/look/clerk.png`](art/look/clerk.png).  

> `TEXT 1` Nothing else in the picture: `TEXT 2`
>
> Pose of the hands: exactly as in the first reference, both hands pressing down with bent, splayed fingers.
>
> `STYLE`

**`end.png` (made from `work/end.png`)** · picture, GPT Image 2.6 Sunburst, 9:16, 2K  
Drawn from `work/k1b.png`, [`art/clerk_sheet.png`](art/clerk_sheet.png), [`art/man_flat.png`](art/man_flat.png).  

> Exactly the same frame as the FIRST reference: same camera, same man, same flap, same counter, bell and light, same woman's head, hair, collar and shoulder. Only the hands change:
>
> \- Her LEFT hand has reached across: it lies flat and frozen, palm down, on the folded cloth flap in the middle of the picture, fingers straight and a little spread, pointing up. Her bare left wrist is at 41 percent of the picture width and 73 percent of the height, the navy sleeve coming to it from the bottom left.
>
> \- The man's flat paper arm has slid straight down to that height, still perfectly horizontal, coming from the left edge. His flat paper hand lies across her left wrist and has closed round it, on top of the thin red cord: the back of his hand is flat, the four fingers are folded down along one dead-straight crease over the far side of her wrist, the thumb folded down on the near side, exact like folded card. The red cord's loose ends stick out from under his hand.
>
> \- Her RIGHT hand has drawn back to the right and hovers in front of her shoulder, fingers half curled in fear.
>
> \- The man's one visible eye looks straight up at her, calm and kind.
>
> Five fingers on each of her hands, perfect anatomy. Everyone calm and clean, no blood. No text.
>
> `STYLE`

**`work/arm.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 2K, clear background  
Drawn from `work/k1b.png`, [`art/man_flat.png`](art/man_flat.png).  

> Only the man's flat paper arm from the FIRST reference, cut out on a fully transparent empty background: the horizontal strip of mustard and brown window-check sleeve, the flat white cuff band and the flat pale hand with four straight fingers close together pointing right and the thumb on the upper side. Exactly the same position, size, ink lines and colours as in the first reference. It is a paper cut-out: no volume, a thin even pale paper edge all round, dead-straight creases ruled across the wrist and across the knuckles, a faint straight crease across the middle of the fingers. The sleeve strip continues straight on to the left edge of the picture. Nothing else in the picture: no man, no woman, no cloth flap, no counter, no shadow, no backdrop.
>
> `STYLE`

**`work/c2.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 2K, clear background  
Drawn from `work/k1b.png`, [`art/clerk_sheet.png`](art/clerk_sheet.png), [`art/look/clerk.png`](art/look/clerk.png).  

> `TEXT 1` Nothing else in the picture: `TEXT 2`
>
> ONLY the hands change pose. She is pushing harder and in a hurry: both hands are now pressed almost flat, wrists bent, fingers long and spread wide, knuckles tense, both hands turned slightly inward towards each other and about two centimetres nearer to each other than in the first reference, the left thumb and the right thumb nearly touching. Wrists stay close to where they were.
>
> `STYLE`

**`work/pdown.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 2K  
Drawn from `work/plate.png`, [`art/man_sheet.png`](art/man_sheet.png).  

> Exactly the same frame as the FIRST reference, line for line: same flat man, same counter, bell, light, creases, same size and position of everything. ONLY his two eyes change: behind the round lenses both grey irises have rolled down and to the right of the picture, watching something at the lower right near his chest; the upper lids are lowered a little with them, calm, tired and gentle. Irises plain grey. Nothing else changes. No hands, no woman, no text.
>
> `STYLE`

**`work/pshut.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 2K  
Drawn from `work/plate.png`, [`art/man_sheet.png`](art/man_sheet.png).  

> Exactly the same frame as the FIRST reference, line for line: same flat man, same counter, bell, light, creases, same size and position of everything. ONLY his two eyes change: behind the round lenses both eyes are gently closed, smooth lowered lids with a single soft dark lash line, peaceful, polite. Nothing else changes. No hands, no woman, no text.
>
> `STYLE`

**`work/c4b.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 2K, clear background  
Drawn from `work/c4.png`, `work/c3.png`.  

> Exactly the same picture as the FIRST reference, line for line, on a fully transparent empty background: the same woman seen from behind over her shoulder, same position, size, hair, collar, shoulder, both sleeves, red cord. ONLY the fingers of her LEFT hand (left in the picture, the one with the red cord) change: the hand is still flat in the same place and the wrist, cord and sleeve do not move, but the four fingers have gone stiff with fright, spread wide apart like a fan and strained slightly upward off the table, the thumb pulled away from the palm, tendons standing out on the back of the hand. It is a left hand seen from the back with the fingers up, so the thumb is on the RIGHT side. Her right hand is the same, held in the air, a little more clenched. Exactly five fingers on each hand, perfect elegant anatomy. Nothing else in the picture, no shadow, no backdrop.
>
> `STYLE`

### s11 · 2.75 s

Her raised forearm, close, sunlit. A dead-straight crease draws itself across the wrist. The hand tips over along it, flat, silent.

Take `d`:

**`work/kB1.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 2K  
Drawn from [`art/look/clerk.png`](art/look/clerk.png), [`art/clerk_sheet.png`](art/clerk_sheet.png), [`art/look/face.png`](art/look/face.png), [`art/bg_office.png`](art/bg_office.png).  

> Vertical 9:16 anime frame, close on a young woman's own raised LEFT forearm and hand. The hand stands upright, palm towards us, fingers up, thumb on the LEFT side of the picture. She has just pulled it free and holds it up into the low evening sun to look at it.
>
> EXACT PLACEMENT: the bare forearm rises almost vertically out of a navy uniform sleeve; the sleeve cuff with thin white lining edge and one small brass button occupies only the bottom 16 percent of the picture. Narrowest point of the wrist at 48 percent of the picture height and 56 percent of its width. Tip of the middle finger at 15 percent of the height. The hand is about 40 percent of the picture width. Leave clear open background on the left of the forearm.
>
> THE HAND: slender, pale, adult, perfect anatomy, exactly four fingers and one thumb, every finger clearly separated from the next, softly bent, alive, a little tense. Two or three fine ink palm lines, two faint tendons at the wrist. A thin vermilion red cord is tied round the forearm just BELOW the wrist, at 53 percent of the height, small bow and two loose hanging ends on the RIGHT side. Strong amber sunlight on its left side with a glowing golden rim, flat cool violet cel shadow with hand-hatched ink on its right side, crisp scratchy black contour.
>
> BACKGROUND: very simple and luminous, painted: only the worn TEAL painted plank wall of the office with flaking paint, crossed by broad diagonal bars of amber sunlight and violet shadow of the window frame falling from the upper left, one dark wooden shelf edge with a hanging blank paper tag at the far right, gold dust motes floating in the beams. The pale hand stands out clearly against the teal. No face, no other hand, no text, no letters anywhere.
>
> `STYLE`

**`work/kC2.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 2K · only a reference for `work/h1.png`  
Drawn from `work/guide_key.png`, [`art/look/clerk.png`](art/look/clerk.png).  

> Redraw the FIRST reference picture as the finished, approved frame. Keep its drawing and its framing exactly: the same raised left forearm and hand at exactly the same place and size, palm to us, thumb on the left, the same red cord with its bow on the right, the same navy cuff with thin white edge and one brass button, the same teal plank wall with flaking paint, the same diagonal bars of sunlight, the same dark shelf edge with the blank tag at the far right. Do not zoom, do not move or recompose anything.
>
> Only these things change:
>
> 1\. The outer borders of the first picture are rough filler: paint them properly. The plank wall and the light bars simply continue to every edge. At the bottom the navy sleeve continues straight down out of the frame with a few clean folds and hatching; nothing is mirrored or smeared.
>
> 2\. MORE SUN on the hand: a broad bar of late amber sunlight lies across the palm, the fingers and the forearm from the left, warm glowing cream-gold on the whole left two thirds of the skin, with a hard clean edge to a cool violet cel shadow with fine ink hatching on the right third. The skin is pale, the brightest thing in the picture. The light bars on the wall glow a little more. The whole frame is luminous and saturated: amber against teal and violet.
>
> 3\. Perfect anatomy: four slender fingers and one thumb, clearly separated, softly bent and alive, natural finger lengths; seen from the palm side no fingernails are visible on the four fingers, only soft fingertips; the thumb nail seen from the side. Fine palm lines, two faint tendons at the wrist.
>
> 4\. The contour of the arm and the hand is a crisp, closed, scratchy black ink line of varying weight all the way round.
>
> No face, no other hand, no text, no letters.
>
> `STYLE`

**`work/bg1.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 2K  
Drawn from `work/kB1.png`, [`art/v2/clerk.png`](art/v2/clerk.png).  

> The FIRST reference picture, but with the arm, the hand, the red cord and the sleeve completely gone: only the painted background remains, finished and complete. Same framing, same camera, nothing moved: the worn TEAL painted plank wall with vertical boards and flaking paint showing warm wood, the dark wooden shelf edge with one hanging blank paper tag at the far right edge, and the late sun.
>
> Light: broad, dead-straight parallel diagonal bars of glowing amber sunlight with the soft shadow of the window's glazing bars, all falling in ONE direction from the upper left down to the lower right across the whole wall, strongest at upper left, still clearly there in the middle, softer lower right; cool violet shadow between them. A little brighter and more luminous than the reference. A few gold dust motes. The wall is painted a touch softer and simpler in the middle, where a pale hand will stand in front of it.
>
> Nothing else: no person, no hand, no arm, no shadow of a hand, no text, no letters, no mirrored or repeated patterns.
>
> `STYLE`

**`work/h2.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 2K, clear background  
Drawn from `work/kC2.png`, [`art/v2/clerk.png`](art/v2/clerk.png).  

> The arm from the FIRST reference picture alone, cut out on a fully transparent background, one animation drawing later: exactly the same raised LEFT forearm, wrist, red cord with bow on the right, at exactly the same place and size in the frame; only the FINGERS have moved. The hand is startled: all four fingers and the thumb have sprung apart, stretched long and tense, spread like a star, the fingertips bent back a little, the tendons of the wrist and the hollow of the palm drawn tight with a few sharp ink strokes. Palm to us, thumb on the left, the heel of the hand and the wrist have not moved at all.
>
> Same crisp scratchy black ink contour, same amber sunlight on the left two thirds of the skin, same hard-edged cool violet hatched cel shadow on the right third. Skin is pale warm ivory in the sunlight, not yellow, not green. The sleeve is a PLAIN navy cuff: one clean dark navy edge, NO button, NO white shirt edge; the plain navy sleeve goes straight down out of the bottom of the frame.
>
> No fingernails visible on the four fingers from this side. Perfect anatomy: four fingers, one thumb, natural lengths. No background, no wall, no light bars, no glow, no cast shadow, no dust, no text.
>
> `STYLE`

**`work/h1.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 2K, clear background  
Drawn from `work/kC2.png`, [`art/v2/clerk.png`](art/v2/clerk.png).  

> The arm from the FIRST reference picture alone, cut out on a fully transparent background: exactly the same drawing at exactly the same place and size in the frame, same raised LEFT forearm and open living hand, palm to us, fingers up and softly bent, thumb on the left, same palm lines, same crisp scratchy black ink contour, same amber sunlight on the left two thirds of the skin and same hard-edged cool violet hatched cel shadow on the right third, same thin vermilion red cord with its small bow and two loose tails on the right.
>
> Two corrections: skin is pale warm ivory in the sunlight, not yellow, not green. The sleeve is a PLAIN navy cuff: one clean dark navy edge, NO button, NO white shirt edge, NO lining; the plain navy sleeve goes straight down out of the bottom of the frame with a few clean folds and hatching, amber light on its left edge.
>
> No fingernails visible on the four fingers from this side. Perfect anatomy: four fingers, one thumb. No background, no wall, no light bars, no glow around the arm, no cast shadow, no dust, no text.
>
> `STYLE`

**`work/h1b.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 2K, clear background  
Drawn from `work/h1.png`.  

> The arm from the FIRST reference picture alone, cut out on a fully transparent background, the next animation drawing: exactly the same raised LEFT forearm, wrist, palm, red cord with bow and plain navy sleeve at exactly the same place and size in the frame, same light, same ink. Only the fingers have moved a very little, as a living hand does when she looks at it: the index, middle, ring and little finger have each curled slightly further in towards the palm, the thumb has drawn a little closer to the palm. A small, soft, natural movement. Nothing else changes.
>
> Perfect anatomy: four fingers, one thumb. No fingernails visible on the four fingers. No background, no glow, no cast shadow, no text.
>
> `STYLE`

**`work/h4.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 2K, clear background  
Drawn from `work/guide_back.png` (saved again since), `work/h1.png`.  

> The FIRST reference picture is a flat paper cut-out of a hand, already turned over. Draw its other side: the BACK of a woman's LEFT hand, fingers up, thumb on the RIGHT side. Keep the outline exactly: the same silhouette, line for line, at exactly the same place and size in the frame, the same four straight fingers with narrow gaps, the same thumb, the same dead-straight slanted cut at the bottom of the wrist. Transparent background.
>
> Inside that outline replace the palm drawing by the back of the hand: a neat short fingernail on each of the four fingers and on the thumb, two or three fine ink strokes over each finger joint, four small knuckle marks, three long very light tendon lines fanning towards the wrist. The hand is perfectly FLAT, like stiff paper: one single even tone of pale warm ivory with a very fine paper grain, no roundness, no shading, no violet shadow, no hatching except the few joint strokes. Crisp, clean, closed black ink outline, same thickness as in the reference.
>
> Perfect anatomy: four fingers with four nails, one thumb with one nail. No palm lines. No arm, no sleeve, no cord, no background, no glow, no cast shadow, no text.
>
> `STYLE`

**`work/h2b.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 2K, clear background  
Drawn from `work/r_h2.png` (saved again since), `work/h1.png`.  

> The arm from the FIRST reference picture alone, cut out on a fully transparent background, the next animation drawing: exactly the same raised LEFT forearm, wrist, red cord with bow and plain navy sleeve at exactly the same place and size in the frame, same light, same ink. Only the fingers have moved: the hand is still spread and tense, but the four fingers are now held STRAIGHT and stiff like a fan, no longer bent backwards, a little closer together than before, the thumb straight and a little closer to the palm. The hand is trying not to move. Palm to us, thumb on the left.
>
> Same amber light on the left two thirds of the skin, same hard-edged cool violet hatched shadow on the right third. Perfect anatomy: four fingers, one thumb, natural lengths. No fingernails visible on the four fingers. No background, no glow, no cast shadow, no text.
>
> `STYLE`

**`work/h23.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 2K, clear background  
Drawn from `work/r_h2.png` (saved again since), `work/r_h3.png`.  

> An animation in-between drawing: exactly halfway between the FIRST reference picture (living hand, fingers spread) and the SECOND reference picture (hand turned flat like paper, fingers straight and close together). The arm alone, cut out on a fully transparent background; the raised LEFT forearm, wrist, red cord with bow and plain navy sleeve stay at exactly the same place and size in the frame as in the first picture.
>
> The hand, palm to us, thumb on the left: the four fingers are straight and halfway closed together, a narrow V of space between each, the thumb halfway to the palm. The hand is already losing its roundness: the violet shadow side has shrunk to a thin strip along the right edge, with a dead-straight border, the rest of the hand is an almost even pale warm ivory tone, few ink lines, clean outline.
>
> Perfect anatomy: four fingers, one thumb, natural lengths. No fingernails. No background, no glow, no cast shadow, no text.
>
> `STYLE`

### s12 · 2.5 s

Her face, frontal, very close. A crease runs down the middle of her face, through one iris; the two halves slip a hair out of line. One tear follows the crease.

Take `a`:

**`work/v3a.mp4`**, **`work/v3b.mp4`** · clip, Veo 3.1, 4 s, 9:16, 1080p  
Starts on `work/key_plate.png`.  
Told to avoid: 3D render, photorealistic, morphing, melting, changing face, head turn, head movement, talking, tears falling, cracks, new text, captions, blur, camera shake, zoom, push in, dark, grey, flicker  

> Hand-drawn 2D TV horror anime, limited animation on twos, ink linework and cel colours stay exactly as drawn. Extreme close-up, locked camera, no zoom, no pan. A steady warm breeze from the window on the left blows through her loose hair during the whole clip: the long thin golden strands hanging on the left side, the fine dark strands on the right side of her cheek and the tips of the fringe wave and stream gently to the right in slow clear S-curves, each strand moving separately, clearly visible, never stopping. Her head, face, eyes, nose, lips, neck and collar stay completely still like a held drawing; eyes stay open looking at us. Warm steady light.

**`work/key_plate.png` (made as `work/kC2.png`)** · picture, GPT Image 2.6 Sunburst, 9:16, 2K  
Drawn from `work/kA3.png`, `work/kA2.png`, [`art/clerk_sheet.png`](art/clerk_sheet.png).  

> Redraw the first reference picture as the same finished frame of the same woman (adult, 26), same tilt of the head, same light, same linework, but with the camera moved clearly closer: an extreme close-up. Her face fills the picture. The top of her head is cut off by the top edge, so only the dark fringe hair is at the top and no shelves are visible above her. Exact layout, measured in percent of the picture: her eye on the left is complete, lashes starting at 7 percent of the width, iris at 25 percent of the width and 50 percent of the height; the iris of her eye on the right is at 62 percent of the width and 41 percent of the height; directly below that iris, on the same vertical line at 62 percent of the width, come the corner of her lips at 71 percent of the height and the point of her chin at 86 percent of the height. Only a little hatched neck and navy collar with white piping show at the bottom. The skin directly below the right-hand iris, all the way down to the chin, is one smooth clean area with no hair strands crossing it, and no hair strand crosses either iris. Expression: she knows what is happening to her and is too polite to scream: eyes opened wide, upper lids lifted so that a thin line of white shows above both irises, irises teal blue-green, pupils tiny black pinpoints, tears brimming along both lower lids but not one has fallen, inner ends of the brows raised together, lips barely parted. Both eyes look straight into the lens. Warm amber sunlight from the left on her cheek, nose and hair rims, cool soft violet shade on the right side of her face, clear luminous skin. Behind her only small soft out-of-focus patches of amber and teal at the edges. Smooth unbroken skin: no lines, cracks or scars. No hands, no text. `STYLE`

**`work/kA3.png`**, **`work/kA2.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 2K · only a reference for `work/kC2.png`  
Drawn from [`art/clerk_sheet.png`](art/clerk_sheet.png), [`art/look/clerk.png`](art/look/clerk.png), [`art/bg_office.png`](art/bg_office.png).  

> Vertical 9:16 extreme close-up portrait, the most beautiful frame of the film. The clerk from the reference sheet (adult, 26), the same face exactly: pale skin, blunt black fringe, low bun, large tired teal blue-green eyes with long inked lashes, thin nose, small lips. Her face fills almost the whole picture, from the fringe at the top edge to the chin at 80 percent of the height, a little navy high collar with white piping and a touch of vermilion neckerchief at the very bottom. She faces the camera directly and looks straight into the lens. Her head is tipped sideways by about 18 degrees, crown leaning towards the left side of the picture, chin towards the right, so that the iris of her eye on the RIGHT side of the picture, the middle of her lips and the point of her chin stand exactly one above the other on the vertical centre line of the picture. Her other eye is lower, on the left, whole and clear of hair. Expression: silent, polite terror held completely still: eyes wide, both irises fully visible with tiny pinpoint pupils, wet shine along the lower lids, brows slightly raised together, lips barely parted. No tear has fallen yet. Smooth clean unbroken skin, no lines, scars or cracks on her face. The fringe is parted enough that both eyes and the skin around them are completely unobstructed. Low golden sun from the left window lights her face in warm amber and rims the loose inked strands of hair in gold; soft violet hatched shadow on the right side of her face, under the fringe and under the chin. Behind her only a narrow, soft, out-of-focus painted glow of the lost-property office shelves in amber, teal and violet. No hands, no text, no tags. `STYLE`

### s13 · 4.0 s

Wide, the whole office, her small in the centre. The room folds: walls, shelves, window, light swing in as flat panels, she folds with them, smaller each time, to one square.

Take `c`:

**`work/clerk.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 2K, clear background  
Drawn from [`art/clerk_sheet.png`](art/clerk_sheet.png), [`art/look/clerk.png`](art/look/clerk.png).  

> The clerk from the reference sheet, a woman of 26, drawn alone as a cut-out figure on a fully transparent background. Exactly frontal and perfectly symmetrical upright pose, standing straight like a paper doll, seen from the top of her head down to her knees, arms hanging straight at her sides close to the body, hands relaxed and flat against her skirt. The figure fills the height of the picture with a small margin above the hair and at the sides, and the skirt runs out of the bottom edge.
>
> Same person and costume as the sheet: black hair in a low bun with a blunt fringe and fine loose strands, pale face, teal blue-green eyes, navy double-breasted uniform jacket with high collar and two columns of round brass buttons, vermilion neckerchief knotted at the throat with two tails, long navy pleated skirt, thin red cord tied round her LEFT wrist (on the right-hand side of the picture).
>
> Expression: very still, quiet dread, eyes open a little too wide, small pupils, looking straight at us, lips just parted, one thin tear line on the cheek under one eye.
>
> Warm amber window light from the left side of the picture touches her hair, one cheek, one shoulder and sleeve with a hard cel edge; cool violet shadow on the other side. Clean closed black contour all round the figure so it can be cut out. No floor, no background, no shadow around her, no text.
>
> `STYLE`

**`work/wood.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 2K · only a reference for `work/wood2.png`  
Drawn from [`art/packet_navy.png`](art/packet_navy.png), [`art/look/hook.png`](art/look/hook.png).  

> The top of the old wooden service counter from the references, seen from exactly straight above, camera looking vertically down, perfectly flat, no perspective, no horizon, the wood fills the whole picture edge to edge. Broad worn planks of dark red-brown wood with horizontal grain, scratches and flaking varnish, painted in gouache with fine ink lines. Long diagonal bars of bright amber evening window light run from the upper left to the lower right, with cool violet shadow bars between them. At the left edge, a little above the middle, the round brass desk bell from the references seen from directly above: concentric circles, a small round button in its centre, a dark red wooden ring base, about a third of it cut off by the left edge of the picture, with a violet shadow falling to its lower right. The large centre and right of the counter are completely empty. No packet, no hands, no paper, no text.
>
> `STYLE`

**`work/navy.png`** · picture, GPT Image 2.6 Sunburst, 1:1, 2K  
Drawn from [`art/packet_navy.png`](art/packet_navy.png).  

> A flat square piece of navy blue wool uniform cloth seen from exactly straight above, filling the whole picture edge to edge, no perspective, no folds, no wrinkles, pressed perfectly flat like starched paper. The same deep navy with a violet tint as the packet in the first reference, matte, visible fine woven texture, gentle hand-drawn ink hatching strokes here and there, slightly lighter and warmer towards the upper left where evening light touches it, cooler violet towards the lower right. Two straight vertical columns of round brass uniform buttons, three buttons in each column, evenly spaced, exactly aligned, placed at one third and two thirds of the width, each with an ink outline, a small highlight and a small violet shadow to its lower right. One fine straight line of stitching runs along each of the four sides close to the edge. Nothing else, no text.
>
> `STYLE`

**`work/room.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 4K · only a reference for `work/shade.png`  
Drawn from [`art/bg_office_wide.png`](art/bg_office_wide.png), [`art/look/clerk.png`](art/look/clerk.png), [`art/man_sheet.png`](art/man_sheet.png).  

> Repaint exactly the same frame as the first reference: the same lost-property office of a small Japanese seaside station, same camera, same size, same colours, same golden light from the big paned window on the left, same shelves and objects, same hanging brass lamp, same potted ivy, same beams, same teal plank walls. Only two things are taken away: the woman is gone and the whole wooden service counter with its bell and tag box is gone. The room is empty and open. Where they stood we now see the lower shelves complete, the dark wooden plinth of the shelf wall meeting the floor, and the worn stone tile floor running from the bottom edge of the picture all the way back to the shelf wall, crossed by long diagonal bars of amber window light.
>
> Strict one-point perspective, ruler exact: the back wall is a perfect upright rectangle, and the ceiling edges, window rails, wall rails, skirting boards and floor joints all run to one single vanishing point in the centre of the picture. The four edges where walls, ceiling and floor meet are clean straight lines that can be clearly seen.
>
> The paper pinned to the cork board on the right wall is the hand-drawn portrait from the second reference: the thin man of 35 with round spectacles, small moustache, mustard and brown window-check coat and tie, on aged paper. No writing at all on that paper, no writing on the tags, no text anywhere. No people in the room.
>
> `STYLE`

**`work/shade.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 4K · only a reference for `work/nolampshade.png`  
Drawn from `work/room.png`.  

> Exactly the same frame as the reference, same camera, every object and every line in exactly the same place. Only the light changes: a shutter has closed over the sun, so no direct sunlight enters the room any more. There are no sun beams, no bars of light and no golden patches on the floor, the shelves, the walls or the window frame. Everything is in clear, luminous, cool violet and teal evening shade, still bright enough to read every object and colour, not dark, not grey. The brass lamp still glows warm amber and gives a soft warm glow to the shelf tops near it. The view and sky outside the window stay the same, a little calmer. No people, no writing.
>
> `STYLE`

**`work/closed.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 2K, clear background  
Drawn from `work/clerk.png`.  

> Exactly the same drawing as the reference, same frame, same size, same position, every line identical, on a fully transparent background. Only one thing changes: both her eyes are closed, calm, the upper lashes resting on the cheeks in two clean dark downward curves. Everything else, hair, face outline, mouth, tear line, uniform, buttons, neckerchief, hands and light, stays exactly as it is. No glow around her, no text.
>
> `STYLE`

**`work/half.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 2K, clear background  
Drawn from `work/clerk.png`.  

> Exactly the same drawing as the reference, same frame, same size, same position, every line identical, on a fully transparent background. Only one thing changes: her upper eyelids have come half down over the teal eyes, so only the lower half of each iris is seen. Everything else, hair, face outline, mouth, tear line, uniform, buttons, neckerchief, hands and light, stays exactly as it is. No glow around her, no text.
>
> `STYLE`

**`work/full.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 2K, clear background  
Drawn from `work/clerk.png`, [`art/clerk_sheet.png`](art/clerk_sheet.png).  

> Exactly the woman of the first reference, same drawing, same face, same hair, same costume, same light, same frontal paper-doll pose, now seen full length from the top of her hair to the soles of her shoes, alone on a fully transparent background. Standing perfectly straight and symmetrical, feet side by side, arms straight down close to the body, hands flat against her skirt. Long navy pleated skirt to mid calf, black stockings, plain black leather loafers as on the reference sheet. The whole figure fits inside the picture with a small margin above the hair and under the shoes.
>
> Navy double-breasted uniform jacket with high collar and two columns of brass buttons, vermilion neckerchief with two tails, thin red cord tied round her LEFT wrist (right-hand side of the picture). Teal blue-green eyes looking straight at us, a little too wide, lips just parted, one thin tear line.
>
> Hard-edged amber window light from the left on hair, cheek, shoulder, sleeve and skirt; cool violet shadow on the other side. Clean closed black contour. No glow or halo around her, no floor, no shadow, no text.
>
> `STYLE`

**`work/counter.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 4K  
Drawn from [`art/v2/bg_office_wide.png`](art/v2/bg_office_wide.png), [`art/man_flat.png`](art/man_flat.png).  

> Exactly the same frame as the first reference, same camera, same room, same woman, same counter, same brass bell on the left, same box of blank tags on the right, same light, every line in exactly the same place. Only one thing is added: in the middle of the counter top, between the bell and the tag box, lies the flat paper man of the second reference folded back up wrongly in a hurry: a flat, thin, untidy stack of mustard and brown window-check cloth about as wide as the woman's shoulders, lying flat on the wood in the same perspective as the counter, edges dead straight, corners not matching, one flat strip of dark green tie sticking out. A thin violet shadow to its right. No face visible, no hand, no text.
>
> `STYLE`

**`work/nolamp.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 4K  
Drawn from `work/room.png`.  

> Exactly the same frame as the reference, same camera, same light, same bars of sun on the floor, every object, plank, beam and line in exactly the same place. Only two small things change. First, the hanging brass lamp with its chain and ceiling rose is gone: where it hung we see only the plain dark violet-brown ceiling boards and beams continuing cleanly, no lamp, no bulb, no glow. Second, the potted ivy on the top left of the shelf is trimmed short: a compact round plant in its blue and white pot whose leaves stay close to the pot, no leaves hanging down over the wall post or the window on the left, so the wooden corner post between window and shelf is completely free. No people, no writing.
>
> `STYLE`

**`work/wood2.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 4K  
Drawn from `work/wood.png`, [`art/v2/packet_navy.png`](art/v2/packet_navy.png).  

> The same old wooden service counter top as the first reference, seen from exactly straight above but from much higher up, so that everything appears a little more than half as big: camera looking vertically down, perfectly flat, no perspective, no horizon, wood fills the whole picture edge to edge. Six or seven broad worn planks of dark red-brown wood with horizontal grain and flaking varnish, painted in gouache with fine ink lines. Broad diagonal bars of bright amber evening window light run from the upper left to the lower right, about eight parallel bars, with cool violet shadow bars between them; the brightest and broadest bar crosses the centre of the picture.
>
> At the left edge, at about one third of the height, stands the brass desk bell of the reference seen from directly above: perfect concentric circles, small round button exactly in its centre, dark red wooden ring base. The whole bell is about one quarter of the picture width across and almost completely inside the picture, its left side just touching the left edge. Its short violet shadow falls to its lower right.
>
> Everything else is empty wood. No packet, no hands, no paper, no text.
>
> `STYLE`

**`work/nolampshade.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 4K  
Drawn from `work/nolamp.png`, `work/shade.png`.  

> Exactly the same frame as the first reference, same camera, every object, plank, tile and line in exactly the same place: same compact potted plant, same bare ceiling without any lamp. Only the light changes, to the light of the second reference: no direct sunlight enters the room any more. No sun beams, no bars of light, no golden patches on the floor, the shelves, the walls or the window frame. Everything lies in clear, luminous, cool violet and teal evening shade, bright enough to read every object and colour, not dark, not grey. The view and the sky outside the window stay as in the second reference. No lamp, no people, no writing.
>
> `STYLE`

**`work/navyplain.png`** · picture, GPT Image 2.6 Sunburst, 1:1, 2K  
Drawn from `work/navy.png`.  

> Exactly the same flat square of navy wool uniform cloth as the reference, same weave, same colour, same fine ink hatching, same line of stitching along the four edges, seen from exactly straight above, pressed perfectly flat. Only the six brass buttons and their shadows are gone: plain navy cloth where they were. The warm evening light in the upper left corner is much softer and fainter, so the cloth is a calm even deep navy with a violet tint all over. Nothing else, no text.
>
> `STYLE`

### s14 · 2.75 s

The counter again, same frame as s01, calm evening light. A navy packet, brass button, red neckerchief tied as string. Tag: "don't unfold me". Between two folds a teal eye opens and looks up. Bell: one clear ding.

Take `d`:

Text that several prompts here share:

> `TEXT 1` ONLY the eye inside the opening changes. It is the eye of the woman in image 2: pale skin with a warm rose shade, black ink lashes, the same loose strands of black hair at the left and right ends of the opening, the same eye position, the same inner and outer eye corners.
>
> `TEXT 2` Teal blue-green iris where it is visible, never lime, never plain blue. Drawn as crisply and finely as the rest of the picture, same line weight, same flat two-tone cel colour. Exactly one eye. No new objects, no tears, no blood, no new text.

**`work/E1a.png`**, **`work/E1b.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 2K  
Drawn from `work/cropE.png`, [`art/clerk_sheet.png`](art/clerk_sheet.png).  

> This is one drawing in a sequence of animation key poses. Redraw image 1 as EXACTLY the same picture: same crop, same scale, same navy cloth folds, same red neckerchief, knot, cord, brass button and tag, same counter and light, every line in the same place to the pixel. The opening between the two folds keeps exactly the same shape, size and place, with the same straight fold edges. `TEXT 1`
>
> The eye now: FULLY CLOSED, asleep and calm. A smooth pale upper eyelid covers the whole eyeball, gently domed, with one thin lid crease line above. The closed lash line is one thick black ink curve that dips softly downward from corner to corner, low in the opening, with long fine black lashes fanning down onto the cheek. No iris, no eye white, no gap.
>
> `TEXT 2`
>
> `STYLE`

**`work/E2a.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 2K  
Drawn from `work/cropE.png`, [`art/clerk_sheet.png`](art/clerk_sheet.png).  

> This is one drawing in a sequence of animation key poses. Redraw image 1 as EXACTLY the same picture: same crop, same scale, same navy cloth folds, same red neckerchief, knot, cord, brass button and tag, same counter and light, every line in the same place to the pixel. The opening between the two folds keeps exactly the same shape, size and place, with the same straight fold edges. `TEXT 1`
>
> The eye now: JUST BEGINNING TO OPEN. The heavy pale upper eyelid still covers three quarters of the eyeball; between the thick black upper lash line and the lower lid there is only a narrow dark crescent, a sliver, in which the lowest part of the teal iris glints with one tiny highlight. Long upper lashes point down and forward. Sleepy, slow.
>
> `TEXT 2`
>
> `STYLE`

**`work/P2a.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 2K  
Drawn from [`art/v2/packet_navy.png`](art/v2/packet_navy.png), [`art/clerk_sheet.png`](art/clerk_sheet.png).  

> This is one drawing in a sequence of animation key poses. Redraw image 1 as EXACTLY the same picture: same camera, same crop, same counter, plank wall, brass bell, bars of light, the same navy packet in the same place with the same folds, button, knot and the same eye opening, every line in the same place to the pixel. Only the loose ends change, because the packet was put down on the counter a moment ago and they have not come to rest yet:
>
> The two pointed tails of the red neckerchief are almost down: their tips hang just above the counter, slightly further left than in image 1, with a last small curl upward at the very tip, about 2 % of the picture width higher than in image 1, and a narrow violet shadow just below each tip. The cream paper tag is almost flat, turned about 2 degrees clockwise around its brass eyelet. The writing on it is the same handwriting and reads exactly: don't unfold me.
>
> The eye in the opening is closed, a calm pale lid with a dark curved lash line.
>
> `STYLE`

**`work/E4a.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 2K  
Drawn from `work/cropE.png`, [`art/clerk_sheet.png`](art/clerk_sheet.png).  

> This is one drawing in a sequence of animation key poses. Redraw image 1 as EXACTLY the same picture: same crop, same scale, same navy cloth folds, same red neckerchief, knot, cord, brass button and tag, same counter and light, every line in the same place to the pixel. The opening between the two folds keeps exactly the same shape, size and place, with the same straight fold edges. `TEXT 1`
>
> The eye now: OPEN, LOOKING DOWN AT THE PAPER TAG at the lower right. The upper eyelid is a little lowered, following the gaze, thin lid crease above it. The whole teal iris and black pupil have moved down and to the right inside the eye, so the iris touches the lower right part of the lower lid and is partly cut by it; a clear area of pale eye white shows at the upper left of the iris. One small white highlight. She is reading her own tag.
>
> `TEXT 2`
>
> `STYLE`

**`work/E5b.png`**, **`work/E5a.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 2K  
Drawn from `work/cropE.png`, [`art/clerk_sheet.png`](art/clerk_sheet.png).  

> This is one drawing in a sequence of animation key poses. Redraw image 1 as EXACTLY the same picture: same crop, same scale, same navy cloth folds, same red neckerchief, knot, cord, brass button and tag, same counter and light, every line in the same place to the pixel. The upper fold has been lifted a little by the opening eye: the upper edge of the opening is higher by about one third of the opening's height, still one dead-straight razor-sharp fold edge; the lower edge stays exactly where it is. `TEXT 1`
>
> The eye now: WIDE OPEN in sudden silent recognition, staring straight out of the picture into our eyes. The upper lid is raised so far that the complete round teal iris is visible with a thin line of pale eye white both above it and below it. The iris is a full perfect circle, fine radial ink lines, dark outer ring, small black pupil in the exact centre, one crisp white highlight at the upper left. Upper lashes spread upward against the navy fold.
>
> `TEXT 2`
>
> `STYLE`

**`work/E3a.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 2K  
Drawn from `work/cropE.png`, [`art/clerk_sheet.png`](art/clerk_sheet.png).  

> This is one drawing in a sequence of animation key poses. Redraw image 1 as EXACTLY the same picture: same crop, same scale, same navy cloth folds, same red neckerchief, knot, cord, brass button and tag, same counter and light, every line in the same place to the pixel. The opening between the two folds keeps exactly the same shape, size and place, with the same straight fold edges. `TEXT 1`
>
> The eye now: HALF OPEN, looking down. The pale upper eyelid is lowered over the upper half of the eyeball, with its lid crease visible. Below the thick black lash line the lower half of the teal iris and the bottom of the black pupil are visible, turned downward and to the right, towards the paper tag below. A little eye white at the left of the iris.
>
> `TEXT 2`
>
> `STYLE`

**`work/B1a.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 2K  
Drawn from `work/cropB.png`.  

> One drawing in a sequence of animation key poses. Redraw image 1 as EXACTLY the same picture: same crop, same scale, same wooden counter, same light, the same brass desk bell with the same dome, the same reflections, the same wooden base, every line in the same place to the pixel. ONLY the push button on top changes: it is PRESSED DOWN. The flat round brass button cap keeps exactly its size, shape and tilt but sits lower, straight down by about one third of the height of its stem, so the stem below it is shorter; the brass collar on the dome stays where it is. Behind the place where the cap was, the wood of the counter is painted in. No hand, no finger, no motion lines, no text.
>
> `STYLE`

**`work/N1b.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 2K  
Drawn from [`art/v2/packet_navy.png`](art/v2/packet_navy.png), [`art/v2/hook.png`](art/v2/hook.png).  

> Redraw image 1 as EXACTLY the same picture: same camera, same crop, same counter, plank wall, brass bell, bars of light and shadow, same navy packet in the same place with the same folds, button, red bands, round red knot and the same eye opening, every line in the same place to the pixel. It is the clean background layer for an animation. Only these loose things are REMOVED, and what lies behind them is painted in:
>
> 1\. The two long pointed red tails that hang down from the knot are gone. The round red knot itself stays, and so do the flat red bands that run round the packet. Where the tails were we now see the continuous near-left side of the packet: its neat stack of flat navy fold layers, straight fold edges running from the left corner to the near corner, and below it the violet shadow and the wood of the counter.
>
> 2\. The cream paper tag, its brass eyelet and its cream cord are gone. Where they were we now see the red band, the navy near corner of the packet with its stacked fold layers, and the wooden counter with the packet's violet hatched shadow on it.
>
> Nothing is added. No text anywhere.
>
> `STYLE`

### s15 · 3.0 s

Pull back: every pigeonhole behind now holds a folded packet, hundreds, every cloth different, all tagged. One after another, eyes open in them. From below frame a hand (ours) reaches in and pinches the navy packet's corner.

Take `d`:

**`work/B_open4k.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 4K  
Drawn from `work/guideB.png`, [`art/packet_navy.png`](art/packet_navy.png), [`art/look/clerk.png`](art/look/clerk.png).  

> The first reference is a rough paste-up of the frame. Turn it into one finished, seamless drawing with EXACTLY the same composition: same camera, same window at the left, same shelf wall with the same pigeonholes and the same cloths, same counter edge heights, same navy packet in the same place and the same size, same wooden box of blank tags at the right.
>
> Repair the paste-up: the counter top is one continuous worn dark-wood surface with long diagonal amber bars of window light; the brass desk bell is whole and round, standing on the counter behind and to the left of the navy packet; the window sill is clean and continuous.
>
> THE POINT OF THE PICTURE: every pigeonhole holds folded people. EVERY SINGLE packet on the wall, without exception, has one narrow almond slit between two of its straight folds, and out of every slit ONE calm, wide open human eye looks straight at us. One eye per packet, all of them the same generous size, as large as the three eyes already in the paste-up, about two thirds of the packet's width, round iris fully visible, small dark pupil, a tiny highlight, fine lashes, a little pale skin around it. The irises differ: brown, hazel, grey, green, dark, pale blue; all adults, some old, some young. The eyes are the brightest, clearest accents on the wall. The string bow sits on top of each packet and the blank cream tag hangs to one side so that it never covers the eye. Cloths all different: grey suit wool, green cotton, white apron, straw weave, postman blue, red kimono silk with cranes, florals, stripes, tartan. The folds are flat and straight as folded paper.
>
> The navy packet on the counter is exactly the packet of the second reference: navy uniform cloth, two brass buttons, tied crosswise with the vermilion neckerchief, one teal eye open between two folds, cream tag with neat black handwriting that reads exactly: don't unfold me. Hard violet shadow to its right.
>
> On the cork board at the right hangs a sheet with an ink portrait of the gaunt man with round spectacles, small moustache and mustard window-check coat from the third reference, seen in the same steep perspective as the wall, no lettering. All other tags are blank. No people, no hands. No other text anywhere. Luminous rose and amber evening light, violet shadows, sharp clean ink lines everywhere.
>
> `STYLE`

**`work/C_open_1.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 4K  
Drawn from `work/guideE.png`, [`art/v2/packet_navy.png`](art/v2/packet_navy.png), [`art/v2/hook.png`](art/v2/hook.png).  

> Image 1 is a rough paste-up of one frame. Redraw it as one finished, seamless drawing with EXACTLY the same composition: same camera, same window at the left, same shelf wall with the same pigeonholes, the same packets with the same cloths and the same open eyes, same poster of the man, same counter edges, same navy packet in the same place, size and angle, same bell, same box of blank tags.
>
> Repair only this:
>
> 1\. The counter top is ONE continuous worn dark-wood surface in one tone, with no vertical seams. The long diagonal bars of amber window light and violet shadow run on unbroken from the left across the bell and the packet to the right, at the same angle as in the middle of the paste-up.
>
> 2\. The brass desk bell is one whole, round, clean bell on its dark red wooden base, exactly where it is now, with its violet shadow to the lower right.
>
> 3\. The wall under the shelves is one clean band of old vertical planks with peeling teal and brown paint, crossed by the same amber light, like in the paste-up.
>
> 4\. The wide packet in the second column of the shelves, just above the middle of the wall, is made of the coat cloth of image 3: mustard yellow with a wide dark brown window check. Its eye is calm, wide open and grey, and sits behind one thin round metal spectacle rim. It is the only mustard check packet on the wall.
>
> 5\. Every other packet on the wall keeps its one wide open human eye looking straight at us, all irises different. No packet without an eye. Straight, flat, neat folds. String bows and blank cream tags as they are, never covering an eye.
>
> The navy packet is exactly the packet of image 2, turned at the same angle: navy uniform cloth, ONE round brass button, vermilion neckerchief tied crosswise with a knot and two tails, one teal blue-green eye open between two straight folds, and the cream landscape tag with clipped corners lying at its lower right with neat black handwriting on one line that reads exactly: don't unfold me.
>
> All other tags and papers are blank. No people, no hands. No other text anywhere. Luminous, bright, saturated rose and amber evening light, violet shadows, sharp clean ink lines everywhere.
>
> `STYLE`

**`work/half_1.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 4K  
Drawn from `work/C_open_1.png`.  

> Redraw image 1 as exactly the same frame, line for line: same camera, same crop, same window, same shelves and pigeonholes, same cloths, same string bows, same blank tags in the same places, same poster, same bell, same box, same counter, same light, and the same navy packet with its open teal eye and its tag with the same handwriting, spelled exactly: don't unfold me.
>
> Only ONE thing changes: on the shelf wall every eye is only HALF open, as if just waking. In every packet the slit between the folds is half as high as in image 1, a narrow flat opening in the same place and of the same width, and in it the same eye with its heavy upper lid lowered so far that it covers the pupil's upper half: only the lower half of the iris shows under a thick line of dark lashes. Sleepy, calm, all looking at us. The cloth folds come closer together around the narrower slit. The mustard check packet keeps its thin round spectacle rim.
>
> The eye in the navy packet on the counter stays fully open. No hands, no people, no new text.
>
> `STYLE`

**`work/pinch_2.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 4K  
Drawn from `work/C_open_1.png`.  

> Redraw image 1 as exactly the same frame, line for line: same camera, same crop, same shelves with the same open eyes, same bell, same counter and light, same navy packet in the same place with the same neckerchief, button, teal eye, string and tag with the same handwriting, spelled exactly: don't unfold me.
>
> Only ONE thing is added: our own hand. One bare adult LEFT forearm and hand comes in from the bottom edge of the frame, a little left of the centre, reaching away from us up to the packet, seen from above and behind like our own arm. The back of the hand is towards us, the fingers point up the frame and slightly to the right, the thumb is on the RIGHT side of the hand. The tip of the index finger lies on top of the outermost LEFT corner of the navy packet (the sharp corner at the far left, just under the red band) and the tip of the thumb is under it: thumb and index finger PINCH exactly that corner of the top cloth layer, gently and precisely, like the corner of a letter. Middle, ring and little finger are loosely curled beside the index finger, clear of the packet. The hand is about as long as the packet is wide.
>
> A calm, slender, beautifully drawn hand: exactly four fingers and one thumb, correct joints and knuckles, short clean nails, fine tendons, fine ink hatching. Bare wrist and bare forearm, no sleeve, no cord, no ring, no watch. Warm pale skin, amber rim light along its left side, cool violet hatched shadow on its right side, a crisp violet cast shadow on the wood to the lower right. The hand does not cover the teal eye, the knot, the tag or the bell.
>
> No other people, no second hand, no new text.
>
> `STYLE`

**`work/shut_1.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 4K  
Drawn from `work/C_open_1.png`.  

> Redraw image 1 as exactly the same frame, line for line: same camera, same crop, same window, same shelves and pigeonholes, same cloths, same string bows, same blank tags in the same places, same poster, same bell, same box, same counter, same light, and the same navy packet with its open teal eye and its tag with the same handwriting, spelled exactly: don't unfold me.
>
> Only ONE thing changes: on the shelf wall there are no eyes any more. In every packet in the pigeonholes the slit has closed: the two folds lie flat on each other again and the same cloth with the same pattern runs on across the place where the eye was, with one thin straight dark fold line there. Plain, neat, silent folded cloth packets, each still tied with its string and its blank tag. No skin, no lids, no lashes, no eyes anywhere on the shelves. The mustard check packet has no spectacle rim now.
>
> The eye in the navy packet on the counter stays open. No hands, no people, no new text.
>
> `STYLE`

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

## The other takes

Most shots were made two to four times by different agents. These takes were finished, or something kept was drawn from them, but another one is in the film.

<details>
<summary><b>shots/s01/b</b>, 10 kept</summary>

**`v2.mp4`** · clip, Veo 3.1, 4 s, 9:16, 1080p, seed 77  
Starts on `key.png` (saved again since). Ends on `end.png` (saved again since).  
Told to avoid: `AVOID`  

> `MOTION` Locked camera, no zoom. Three pale fingertips grip the edge of the folded cloth packet from inside. In the first half second they tighten their grip a little and freeze. Then, quickly and quietly, the three fingers slide straight back into the dark slit, one after another, until they are gone. The top fold of the cloth drops shut after them, flat, into one dead straight line. A few grains of dust puff out of the closing fold. Then nothing moves: the packet lies perfectly flat and neat. The paper tag stirs barely once on its string, its handwriting stays exactly the same. The brass bell trembles very slightly. Gold dust drifts in the sunbeam. Counter, shelf, wall and light stay completely still.

**`key_v1.png` (made as `k_a2_1.png`)** · picture, GPT Image 2.6 Sunburst, 9:16, 2K  
Drawn from `k_a1.png`, [`art/man_sheet.png`](art/man_sheet.png), [`art/look/face.png`](art/look/face.png).  

> Exactly the same frame as the first reference picture: same camera, same packet, same slit, same layers, same tag and handwriting "don't unfold me.", same string, same bell, shelf, counter and light, all in exactly the same place. ONLY the fingers change.
>
> New fingers: three long, slender, elegant, pale fingers of a thin adult man, index, middle and ring finger, close together side by side with narrow gaps, natural different lengths, coming out of the dark slit and bending down over the edge of the layer below, gripping it with quiet tension. We see the back of the last two joints of each finger, the knuckle joint bent at the edge, narrow oval clean nails, tapered tips pressing into the cloth. Drawn like a fine manga hand: thin confident ink contours, few wrinkles, light hatching only at the joints, warm pale skin lit amber from the left, flat cool violet shadow on the right side of each finger, violet cast shadow on the cloth. One hairline-straight pale paper crease crosses all three fingers at the same height. Not stubby, not thick, not grey, not old, not hairy.
>
> `STYLE`

**`key4.png` (made as `k4_1.png`)** · picture, GPT Image 2.6 Sunburst, 9:16, 2K  
Drawn from `k_wall.png`, [`art/man_sheet.png`](art/man_sheet.png), [`art/v2/hook.png`](art/v2/hook.png).  

> Exactly the same frame as the first reference picture: same camera, same plank wall, same packet, same slit, same layers, same string, same tag and handwriting "don't unfold me.", same counter and light, all in exactly the same place. ONLY two changes.
>
> 1\. The fingers. They are now clearly ONE hand: exactly four slender pale fingers of a thin adult man, index, middle, ring and little finger, side by side and close together, almost touching, only hair-thin dark gaps between them, all parallel, coming out of the middle of one single dark gap and hooking down over the edge of the layer below, gripping it with quiet tension. Natural lengths: the middle finger longest, the little finger clearly shortest and thinnest. We see the backs of the last two joints of each finger, bent at the edge, narrow oval clean nails, tapered tips pressing into the cloth. Fine manga hand drawing: thin confident ink contours, few wrinkles, light hatching only at the joints, warm pale skin lit amber from the left, flat cool violet shadow on the right side of each finger, one joined violet cast shadow on the cloth. One hairline-straight pale paper crease crosses all four fingers in one straight horizontal line. No thumb, no palm, no separate collars of cloth around the fingers.
>
> 2\. The brass bell is calmer: it stands mostly in violet shadow, deep bronze, with only one thin amber rim of light on its left side, clearly darker than the packet. Same size, same place.
>
> `STYLE`

**`k_a1.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 2K · only a reference for `k_end1.png`  
Drawn from [`art/look/hook.png`](art/look/hook.png), [`art/man_sheet.png`](art/man_sheet.png), [`art/bg_office.png`](art/bg_office.png), [`art/packet_navy.png`](art/packet_navy.png).  

> Vertical 9:16 anime frame. Tight close shot, camera low, just above the worn wooden counter of the reference, looking at the FRONT edge of the same folded packet of mustard and brown window-check coat cloth as in the reference, as big as possible: the packet fills the width from the left 8 percent to the right 92 percent of the frame and sits in the middle of the height. The packet is a flat, neat square, only as big as a hand, folded like a letter from many layers, every fold a dead straight ruled line with sharp corners, the front edge facing us shows five flat stacked layers. Under the top layer there is one long narrow dark slit, straight as a ruler, running almost the whole width of the front edge.
>
> Out of that slit, from INSIDE the packet, come exactly three pale human fingertips of an adult man, index, middle and ring finger side by side, only the last joint and a half of each finger, hooked down over the edge of the layer below, gripping it, as if somebody inside the packet is holding it shut. Fingers perfectly drawn, slender, bony, short clean nails facing us, fine ink hatching in the joints, thin violet cast shadow under them. One hairline-straight pale paper crease runs across all three fingers. There is clearly no room for a hand in there. This is quiet, not gory, no blood.
>
> From the right front corner of the packet a thin cream string holds a cream paper luggage tag with a brass eyelet; the tag lies flat on the wood in front of the packet, lower centre, large, turned to us, almost straight, its handwriting in black ink big and perfectly legible: "don't unfold me." These are the only words in the picture.
>
> Behind, upper left, the brass desk bell of the reference, partly cropped; behind it the teal painted wooden boards and the pigeonhole shelf in soft shadow. Long diagonal bars of amber window light cross the counter and the packet, hard violet shadows, gold dust in the beam. Bright, luminous, saturated.
>
> `STYLE`

**`k_end1.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 2K  
Drawn from `k_a1.png`, [`art/look/hook.png`](art/look/hook.png).  

> Exactly the same frame as the first reference picture: same camera, same counter, bell, shelf, light, same tag and handwriting "don't unfold me.", same string, all in exactly the same place. ONLY the packet's top layer changes: there are no fingers and the slit is closed. The top layer lies perfectly flat on the layers below, its front edge one dead straight ruled horizontal fold line from corner to corner, only a hair-thin black line between it and the layer below. The packet is a perfect, neat, tight square. Nothing shows that anybody is inside.
>
> `STYLE`

**`k_empty.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 2K · only a reference for `k_mid4.png`  
Drawn from `key.png` (saved again since).  

> Exactly the same frame as the first reference picture: same camera, same packet, same raised top layer and slit, same layers, same tag and handwriting "don't unfold me.", same string, bell, shelf, counter and light, all in exactly the same place. ONLY one change: there are no fingers at all. The slit under the raised top layer is empty and dark, deep violet black, with a little hatching. The layers below are free, straight and neat, with no finger shadows.
>
> `STYLE`

**`k_notag.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 2K  
Drawn from `k_empty.png`.  

> Exactly the same frame as the first reference picture: same camera, same packet, same bell, shelf, counter and light, all in exactly the same place. ONLY one change: the paper tag and its string are gone completely, with their shadows. Where the tag was there is only the bare worn wooden counter top with the same painted grain, the same warm orange light and violet shadow, continuing naturally; where the string was, only the cloth layers and the wood. No writing anywhere.
>
> `STYLE`

**`k_wall.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 2K · only a reference for `k4_1.png`  
Drawn from `key.png` (saved again since), [`art/v2/hook.png`](art/v2/hook.png).  

> Exactly the same frame as the first reference picture: same camera, same bell, same packet, same three fingers, same slit, same string, same tag and handwriting "don't unfold me.", same counter and same light on it, all in exactly the same place. ONLY one change: the shelf with the vase, suitcase, ball, satchel, pouch and boxes behind the counter is gone. The whole wall behind the counter, from the left edge to the right edge, is now the plain weathered vertical wooden plank wall of the second reference picture: peeling teal paint over amber wood, dark gaps between the planks, long diagonal bars of amber window light and violet shadow falling across it from the upper left, deeper teal and violet towards the right. No objects, no shelf, no words on the wall.
>
> `STYLE`

**`k_tips4.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 2K  
Drawn from `key4.png`, `k_empty.png`.  

> Exactly the same frame as the first reference picture: same camera, same packet, same raised top layer and dark slit, same layers, same tag and handwriting "don't unfold me.", same string, bell, plank wall, counter and light, all in exactly the same place. ONLY the hand changes: the same four slender fingers, close together, have almost completely pulled back into the slit. Inside the dark, in violet shadow under the top layer, only the four small fingertips with their nails can still just be seen, behind the edge of the first layer, not touching it any more. Same finger widths, same order, same left-right positions. The layers below are free, straight and neat.
>
> `STYLE`

**`k_mid4.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 2K  
Drawn from `key4.png`, `k_empty.png`.  

> Exactly the same frame as the first reference picture: same camera, same packet, same raised top layer and dark slit, same layers, same tag and handwriting "don't unfold me.", same string, bell, plank wall, counter and light, all in exactly the same place. ONLY the hand changes: the same four slender fingers, close together, have pulled back halfway into the slit. Only the last joint of each finger is still outside, the four tips and nails resting on the edge of the first layer just below the slit, the rest already hidden in the dark under the top layer. Same finger widths, same order, same left-right positions, same ink drawing, same skin colour, one short violet shadow. The layers below are free, straight and neat again.
>
> `STYLE`

</details>

<details>
<summary><b>shots/s02/b</b>, 10 kept</summary>

Text that several prompts here share:

> `TEXT 1` The background painting, shelves, window, cork board and the poster stay completely still like a painted plate; the man on the poster never moves. The blurred yellow check packet and its string in the foreground stay completely still.
>
> `TEXT 2` Exactly the same frame as the first reference image: same camera, same framing, same room, window, shelves, poster, blurred mustard check packet with string in the foreground, same uniform, same neckerchief, same light, every object in the same place at the same size. ONLY her head and eyes change.

**`work/v_ab1.mp4`** · clip, Veo 3.1, 4 s, 9:16, 1080p  
Starts on `work/a2.png`. Ends on `work/b1.png`.  
Told to avoid: `AVOID`  

> `MOTION` Locked camera, no zoom. The woman looks down at the packet in front of her. Loose strands of hair sway a little. For half a second only her eyes move, tracing the cloth. Then her eyes slide sharply to the corner, towards the poster on picture right, and her head follows with one small clean turn, about 25 degrees, and stops. She holds that sideways look, completely still, only the hair strands settling. `TEXT 1` Her uniform, collar and neckerchief barely move. Her irises stay teal blue-green. Lips do not talk. A few dust motes drift in the sunbeams.

**`work/v_bd2.mp4`** · clip, Veo 3.1, 4 s, 9:16, 1080p  
Starts on `work/b1.png`. Ends on `work/d2.png`.  
Told to avoid: wide eyes, shocked, surprised, staring eyes, blinking, frowning, talking, 3D render, photorealistic, morphing, melting, changing face, new text, captions, blur, camera shake, zoom, dark, grey, flicker  

> `MOTION` Locked camera, no zoom. The woman is looking sideways at the poster. After a short moment her head turns back to the front in one quick clean move and tilts to the side, and her eyes come back down to the lens. Her expression stays blank, tired and calm the whole time: heavy eyelids, the eyes never widen, brows never move, no blink, no surprise. She stops in the tilted pose and holds it, looking at us, perfectly still, only the loose strands of hair swinging a little and settling. `TEXT 1` Her uniform and neckerchief barely move. Her irises stay teal blue-green. Lips do not talk.

**`work/v_db1.mp4`** · clip, Veo 3.1, 4 s, 9:16, 1080p  
Starts on `work/d1.png`. Ends on `work/b1.png`.  
Told to avoid: wide eyes, shocked, surprised, blinking, closed eyes, frowning, talking, walking, leaning, body moving sideways, 3D render, photorealistic, morphing, melting, changing face, changing background, new text, captions, blur, camera shake, pan, zoom, dark, grey, flicker  

> `MOTION` Locked camera, no zoom. The woman looks at us with her head tilted, still, for a moment; loose strands of hair sway a little. Then her eyes slide sharply to the corner, towards the poster on picture right, and her head follows with one small clean turn on the spot, about 25 degrees, and stops. Her head stays in the same place in the frame, it never slides sideways; only the neck turns. She holds that sideways look, completely still, only the hair strands settling. Heavy calm eyelids, she does not blink, brows never move, eyes never widen. `TEXT 1` Her shoulders, uniform and neckerchief do not move. Her irises stay teal blue-green. Lips do not talk.

**`work/v_db2.mp4`** · clip, Veo 3.1, 4 s, 9:16, 1080p  
Starts on `work/d2.png`. Ends on `work/b1.png`.  
Told to avoid: wide eyes, shocked, surprised, blinking, closed eyes, frowning, talking, walking, leaning, body moving sideways, 3D render, photorealistic, morphing, melting, changing face, changing background, new text, captions, blur, camera shake, pan, zoom, dark, grey, flicker  

> `MOTION` Locked camera, no zoom. The woman looks at us with her head tilted, still, for a moment; loose strands of hair sway a little. Then her eyes slide sharply to the corner, towards the poster on picture right, and her head follows with one small clean turn on the spot, about 25 degrees, and stops. Her head stays in the same place in the frame, it never slides sideways; only the neck turns. She holds that sideways look, completely still, only the hair strands settling. Heavy calm eyelids, she does not blink, brows never move, eyes never widen. `TEXT 1` Her shoulders, uniform and neckerchief do not move. Her irises stay teal blue-green. Lips do not talk.

**`work/a2.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 2K  
Drawn from [`art/clerk_sheet.png`](art/clerk_sheet.png), [`art/man_sheet.png`](art/man_sheet.png), [`art/look/clerk.png`](art/look/clerk.png), [`art/look/hook.png`](art/look/hook.png), [`art/bg_office.png`](art/bg_office.png).  

> Vertical 9:16 anime frame, extreme LOW ANGLE from counter height, wide lens. We are where the lost packet lies, looking up past it at the station clerk from the first reference sheet (same woman exactly: black hair with blunt fringe, low bun and loose strands, pale face, teal blue-green irises, navy uniform with high collar and brass buttons, vermilion neckerchief).
>
> FOREGROUND: along the bottom fifth of the frame a big soft out-of-focus corner of the folded packet of mustard-yellow cloth with dark brown window-check lines, rising from the lower right, with its string. Blurred, glowing in the sun, check pattern still clear.
>
> SUBJECT, sharp: the clerk looms over it from above, her face tilted down to us, nearly frontal, filling the middle of the frame, her chin nearest, shoulders dark and wide like a roof, long strands of hair falling forward around her face towards the lens. Her head sits left of centre. Her eyes, heavy-lidded, look down at the packet, just under the lens. Lips closed. Warm amber sun on her left-hand cheek (picture left), cool violet hatched shadow on the other.
>
> BEHIND, sharp: over her shoulder, upper right of the frame, large and fully visible, a missing-person poster pinned to a cork board on the teal wall: ink and colour portrait of the man from the second reference sheet, wavy brown hair, round spectacles, small moustache, white collar, dark green tie, MUSTARD-YELLOW COAT WITH DARK BROWN WINDOW CHECK, the very same cloth as the packet. The poster is brightly sunlit. No lettering on it. Wooden pigeonhole shelves with tagged lost things and ceiling beams in steep perspective, on the left the tall window with golden-pink clouds. Dust in the sunbeams.
>
> The picture must read in one second: the yellow check cloth in front of her is the coat on the poster behind her. No hands visible. No text, no letters anywhere.
>
> `STYLE`

**`work/c2.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 2K  
Drawn from `work/a2.png`, [`art/clerk_sheet.png`](art/clerk_sheet.png), [`art/man_sheet.png`](art/man_sheet.png).  

> `TEXT 2`
>
> New pose: she has understood. Her head is tilted a few degrees more towards picture left and has come slightly lower and nearer to the packet. Her eyes are now open wider, upper lids lifted clear of the irises, looking straight down into the lens at us, teal blue-green irises whole and round with small dark pupils, a thin white line above each iris. Brows barely drawn together. Lips slightly parted, breath held. Restrained, not a scream, not surprise acting: cold recognition. A few loose strands of hair hang forward towards the lens. Same woman, same face, same age, same hair with blunt fringe and low bun, same ink line quality. Her head does not cover the poster.
>
> No hands. No text, no letters anywhere.
>
> `STYLE`

**`work/b1.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 2K  
Drawn from `work/a2.png`, [`art/clerk_sheet.png`](art/clerk_sheet.png), [`art/man_sheet.png`](art/man_sheet.png).  

> `TEXT 2`
>
> New pose: she has turned her head a little towards the poster (towards picture right, about 25 degrees, chin a little lower), and her eyes have slid hard into the corners, looking sideways over her shoulder at the poster of the man on picture right. Both teal blue-green irises sit at the picture-right corners of her eyes, whites visible on the left side of each eye. Eyelids a little more open than before. Lips just parted. Quiet, wary, a thought arriving. Loose strands of hair have swung slightly with the turn. Same woman, same face, same age, same hair with blunt fringe and low bun, same ink line quality. Her head stays the same size and in the same place, left of centre; it does not cover the poster.
>
> No hands. No text, no letters anywhere.
>
> `STYLE`

**`work/d2.png`**, **`work/d1.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 2K  
Drawn from `work/a2.png`, `work/c2.png`, [`art/clerk_sheet.png`](art/clerk_sheet.png), [`art/look/clerk.png`](art/look/clerk.png).  

> `TEXT 2`
>
> New pose: she has recognised the cloth and looks straight down into the lens at us. Her head is tilted clearly to one side, about 14 degrees, crown towards picture left, face frontal, seen slightly from below. Her expression is almost blank: calm, cold, quiet. Eyes open but NOT wide: the upper lids rest on the top of the irises and cover a sliver of them, no white visible above the irises; teal blue-green irises aimed exactly at the camera, small dark pupils, one tiny highlight. Brows level and relaxed, no frown, no anger, no surprise. Lips closed or barely parted. Loose strands of hair hang and sway forward past her cheek towards the packet. Same woman, same face, same age, same hair with blunt fringe and low bun, same fine ink line quality as the reference. Her head stays the same size and does not cover the poster.
>
> No hands. No text, no letters anywhere.
>
> `STYLE`

**`work/p1.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 2K  
Drawn from `work/a2.png`, [`art/man_sheet.png`](art/man_sheet.png), [`art/v2/hook.png`](art/v2/hook.png).  

> Exactly the same picture as the first reference image, unchanged in every part: same camera, same woman, same pose, same room, same light, same foreground packet. ONLY ONE THING changes: on the pinned poster at the upper right, the man's coat is repainted with a much BIGGER window check, the same cloth as the packet in the foreground and in the third reference image: large plain mustard-yellow squares divided by single wide dark brown woven lines, only about three squares across each side of the coat, lines following the lapels and shoulders. The man's face, wavy brown hair, round spectacles, small moustache, white collar, dark green knitted tie, the poster paper, its position, size, angle, the four brass tacks and the sunlight on it all stay exactly the same. No lettering anywhere.
>
> `STYLE`

</details>

<details>
<summary><b>shots/s03/a</b>, 1 kept</summary>

**`work/key_b.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 2K  
Drawn from [`art/look/hook.png`](art/look/hook.png), [`art/clerk_sheet.png`](art/clerk_sheet.png), [`art/look/clerk.png`](art/look/clerk.png).  

> Vertical 9:16 anime film frame. EXTREME CLOSE-UP on an old wooden station counter in raking golden hour light: a woman's LEFT hand is about to undo the string of a small folded packet. High three-quarter camera looking down, very near.
>
> THE PACKET (same packet, same cloth, same angle on the counter as in the first reference image, but the camera is now more than twice as close, so the packet is cropped by the left edge of the frame): a hand-sized packet folded from a mustard-yellow wool coat with dark brown window-check bands, pressed flat like a folded letter, several exact thin layers. The top layer is one flat stiff rectangular FLAP with a dead-straight, razor-sharp free edge along the packet's RIGHT side; that straight edge runs diagonally from the packet's front corner (lower centre of the frame) up to its back right corner. The flap lies closed and flat.
>
> At the front corner a thin cream cotton string is tied through the flap in one small slip knot, holding the flap shut. From the string hangs the cream paper tag with a brass eyelet, resting against the front of the packet, handwritten in black ink exactly: "don't unfold me."
>
> THE HAND: one adult woman's left hand, slender, pale, elegant, enters from the upper right corner of the frame, back of the hand towards us, fingers pointing down and to the left. Her thumb and index finger pinch the loose end of the string and draw it taut, just lifted above the packet; the middle, ring and little fingers are relaxed and gently curved behind the index. Exactly five fingers, correct joints, short clean oval nails, fine ink lines on the knuckles and tendons. Around the wrist, clearly visible in the upper right, a thin bright RED CORD tied in a small bow with two loose ends. Above it the edge of a dark navy uniform cuff at the top right corner. Only this one hand in the picture.
>
> LIGHT: low sun from the left, saturated amber bands and violet shadows crossing the wood, gold rim light along the fingers and the string, cool violet cel shadow on the shaded side of the hand, a few dust specks in the light. Worn varnished orange-brown wood fills the background. No bell, no face, no other objects. The knot, the fingertips and the straight flap edge are the centre of the picture, between one fifth and three quarters of the height. The only text is the handwriting on the tag.
>
> The second reference is the character's model sheet: match her hand, skin, cuff and red cord. The third reference is an approved finished frame: match its ink line, cel shading and light exactly.
>
> `STYLE`

</details>

<details>
<summary><b>shots/s04/d</b>, 1 kept</summary>

**`work/bg.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 2K  
Drawn from [`art/man_flat.png`](art/man_flat.png), [`art/look/hook.png`](art/look/hook.png).  

> Vertical 9:16 anime background plate, camera looking EXACTLY straight down (90 degrees, no perspective tilt, no horizon) at the empty top of the old varnished wooden counter of the first reference picture. The flat worn red-brown wood fills the whole frame from edge to edge: long fine horizontal grain, scratches, flakes of old varnish, no plank gaps, no counter front edge, no wall.
>
> In the top left corner, small and cropped by the corner of the frame, the same round brass desk bell seen from directly above (round dome, round button in its middle, dark wooden base ring), only its lower right part visible, no larger than a quarter of the picture width.
>
> At the right edge, a little below the middle of the picture, one small cream paper luggage tag lies face down on the wood, completely blank, with a brass eyelet and a thin loose curl of cream cotton string; it is partly cropped by the right edge of the frame.
>
> Everything else is EMPTY wood: no person, no packet, no cloth, no hands, no writing.
>
> Light: low golden evening sun through a window from the upper left: broad, straight, hard-edged diagonal bars of luminous amber light running from the upper left to the lower right, with cool violet shadow bars between them, exactly the light of the first reference. One especially broad bright amber bar crosses the upper middle of the frame. Bright, luminous, saturated, never dark: even the shadow bars are a clear glowing violet-plum.
>
> `STYLE`

</details>

<details>
<summary><b>shots/s05/d</b>, 6 kept</summary>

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

</details>

<details>
<summary><b>shots/s06/a</b>, 9 kept</summary>

Text that several prompts here share:

> `TEXT 1` Style: one finished frame from a late-night Japanese TV horror anime. Hand-drawn cel with fine scratchy black ink contour lines, strong line-weight variation, dense hand-hatched ink in the shadows, flat two-tone cel colour with cool violet shadow shapes. Luminous late golden-hour light, saturated amber against teal and violet. Elegant, eerie, beautiful, precise anatomy. Not 3D, not a photo, not glossy, not airbrushed, no watermark, no border.

**`w/t2.mp4`** · clip, Veo 3.1, 4 s, 9:16, 1080p  
Starts on `w/keyA.png`. Ends on `w/endA_2p.png`.  
Told to avoid: `AVOID`  

> Hand-drawn 2D TV horror anime, limited animation on twos with strong held poses, ink linework and cel colours stay exactly as drawn. In the first second her eyes go wide: the upper lids flick up in three drawings and the pupils of her teal blue-green irises pinch down to pinpoints, locked on the lens. As if a breath of air were sucked out of the room towards the camera, the loose strands of hair at both sides rise from her cheeks in long tapering curves and float there, weightless, slowly waving; the tips of the fringe stir. Her lips part barely. After that her face is a held drawing and only the hair moves. Eyes stay open, no blink. Head and body do not move. Window, wall and shelves are a still painting. A few dust motes drift towards the camera through the amber light. Very slow push in.

**`w/t1.mp4`** · clip, Veo 3.1, 4 s, 9:16, 1080p  
Starts on `w/keyA.png`. Ends on `w/endA_1p.png`.  
Told to avoid: `AVOID`  

> `MOTION` The woman looks calmly straight into the lens for a brief beat. Then, suddenly, within a few frames, her upper eyelids snap wide open and stay open, her pupils shrink to tiny sharp dots, her teal blue-green irises stay teal blue-green. At the same moment the air is pulled towards the viewer: the thin loose strands beside her cheeks lift off and float outward and forward, drifting and swaying gently, the tips of her fringe lift a little. Last, her lips part very slightly, a small caught breath, then she holds completely still, frozen, only the floating strands of hair keep moving. No blinking after the eyes open. Head, neck, uniform, neckerchief and background stay completely still. Slow, smooth, tiny push in.

**`w/keyA.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 2K  
Drawn from [`art/look/clerk.png`](art/look/clerk.png), [`art/clerk_sheet.png`](art/clerk_sheet.png), [`art/bg_office.png`](art/bg_office.png).  

> A close-up frame of the clerk from the reference sheet, seen from the counter top in front of her, camera a little below her chin level and looking slightly up: she is leaning over the counter and looking straight down at us, as if we were the sheet lying on the counter. Her face fills the frame: crown of the head just inside the top edge, chin at about 72 percent of the height, a strip of high navy collar with two small brass buttons and the knot of the vermilion neckerchief at the bottom edge. Eyes at about 45 percent of the height, both fully visible, large, beautifully detailed, teal blue-green irises with normal round dark pupils and one small white highlight each, looking straight into the lens. This is the moment just BEFORE she is frightened: calm, attentive, puzzled, upper lids relaxed, lips closed. Blunt fringe, thin loose strands of hair hanging straight down beside her cheeks, low bun behind. Hard golden-hour sunlight from the window on the left strikes her cheek, nose edge and hair in clear flat amber shapes; the other side of the face falls in luminous violet cel shadow with fine ink hatching. Behind her, very simple and softly painted: warm amber window light on the left, dark teal panelling and a few dim wooden pigeonholes with blank tags on the right. No poster, no writing. Head almost upright, tilted only a few degrees. Exactly the same woman, uniform, ink line and light as in the reference images.
>
> `STYLE`

**`w/endA_1.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 2K  
Drawn from `w/keyA.png`, [`art/clerk_sheet.png`](art/clerk_sheet.png), [`art/look/clerk.png`](art/look/clerk.png).  

> Redraw the FIRST reference image as the later key pose of the same animation cut: exactly the same frame, same camera, same head position and size, same face outline, nose, ears, uniform, buttons, neckerchief, background and light, line for line. ONLY these things change:
>
> 1\. Eyes: the upper lids have snapped up, so both eyes are very wide open with white visible all the way round each iris. The irises stay teal blue-green and keep their place, a little smaller, and each pupil has shrunk to a tiny sharp black dot. One small white highlight each. She stares straight into the lens.
>
> 2\. Brows: raised a little and drawn slightly together under the fringe.
>
> 3\. Mouth: lips just parted, a small dark gap, as if a breath stopped halfway. Not a scream, no teeth.
>
> 4\. Hair: the air is being pulled towards the viewer. The thin loose strands beside her cheeks have lifted off and float outward and forward towards the lens in long, clean, tapering curves, the nearest ones larger and bolder; the tips of the fringe lift and separate slightly, showing a little more forehead. The mass of hair and the bun stay as they are.
>
> 5\. A few fine extra ink hatching lines under the eyes.
>
> Restrained, silent fright, still beautiful. Same adult woman. No text.
>
> `STYLE`

**`w/celA.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 2K, clear background  
Drawn from `w/keyA.png`, [`art/clerk_sheet.png`](art/clerk_sheet.png).  

> Redraw the FIRST reference image as an animation cel: exactly the same woman at exactly the same position, size and angle in the frame, same face, eyes, expression, fringe, hair mass, ears, bun, collar, buttons, neckerchief, same light and ink lines, line for line, cropped by the frame edges in exactly the same way. Two changes only:
>
> 1\. The background is completely empty and transparent. Clean, crisp ink edge around the hair, ears, neck and shoulders. No glow, no shadow behind her.
>
> 2\. ALL the long thin loose strands of hair are removed: nothing hangs beside the cheeks, over the ears, in front of the neck, the collar or the uniform, and no stray flyaway hairs stick out from the top or sides of the head. The hair is a neat mass with fringe and low bun; the side locks end in short points beside the upper ears. The cheeks, ears, neck, collar and shoulders are fully visible and cleanly drawn.
>
> `TEXT 1`

**`w/bg.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 2K  
Drawn from `w/keyA.png`, [`art/bg_office.png`](art/bg_office.png).  

> Redraw the FIRST reference image as an empty background painting: exactly the same frame, camera, framing and light, but the woman is gone. Paint in everything that was hidden behind her, continuing it naturally: the tall wooden window with glowing pink and amber clouds on the left edge exactly where it is now, then weathered teal wooden wall panelling in the middle, the dark wooden pigeonholes with the two blank paper tags at the top right exactly where they are now, warm amber light raking softly across the wall from the left, wood panelling below. Simple, calm, softly out of focus, painterly gouache, luminous. No people, no hair, no clothing, no writing.
>
> `STYLE`

**`w/celE.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 2K, clear background  
Drawn from `w/endA_1.png`, [`art/clerk_sheet.png`](art/clerk_sheet.png).  

> Redraw the FIRST reference image as an animation cel: exactly the same frightened woman at exactly the same position, size and angle in the frame, same face, same wide open eyes with white all round the teal irises and pinpoint pupils, same brows, same barely parted lips, same lifted fringe tips, hair mass, ears, bun, collar, buttons, neckerchief, same light and ink lines, line for line, cropped by the frame edges in exactly the same way. Two changes only:
>
> 1\. The background is completely empty and transparent. Clean, crisp ink edge around the hair, ears, neck and shoulders. No glow, no shadow behind her.
>
> 2\. ALL the long thin loose strands of hair are removed: nothing hangs beside the cheeks, over the ears, in front of the neck, the collar or the uniform, and no stray flyaway hairs stick out from the top or sides of the head. The hair is a neat mass with fringe and low bun; the side locks end in short points beside the upper ears. The cheeks, ears, neck, collar and shoulders are fully visible and cleanly drawn.
>
> `TEXT 1`

**`w/celH.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 2K, clear background  
Drawn from `w/celA.png`, `w/celE.png`.  

> Animation in-between cel. The FIRST reference is the calm drawing, the SECOND is the frightened drawing of the same woman in the same frame. Draw the one drawing exactly HALFWAY between them: same position, size and angle in the frame, same jaw, nose, ears, bun, collar, buttons, neckerchief, uniform and light, line for line, cropped by the frame edges in exactly the same way.
>
> Eyes: upper lids half way up, eyes clearly wider than the calm drawing but not yet round, a thin line of white just showing above the teal blue-green irises; pupils half the calm size; irises centred at the same place, looking straight into the lens; one small white highlight each. Brows half raised. Lips closed, as in the calm drawing. Fringe tips just starting to separate and lift.
>
> Background completely empty and transparent, crisp ink edge around the figure, no glow, no loose strands of hair anywhere.
>
> `TEXT 1`

**`w/celE2.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 2K, clear background  
Drawn from `w/celE.png`, [`art/clerk_sheet.png`](art/clerk_sheet.png).  

> Redraw the FIRST reference image, an animation cel, exactly as it is, line for line: same woman, same position and size in the frame, same wide round eyes, same teal blue-green irises and pinpoint pupils looking straight into the lens, same nose, parted lips, jaw, ears, hair mass, bun, collar, buttons, neckerchief, light and colours, cropped by the frame edges in exactly the same way. ONE change only: her eyebrows. At the moment they look angry. Redraw them as silent fear and disbelief: both brows raised higher, the INNER ends lifted up and slightly towards each other, the outer ends lower, thin and soft, so they slope upwards to the middle of the forehead under the fringe. Remove the dark hatching between the brows and the eyes, leave only one fine fold line above each eyelid.
>
> Background completely empty and transparent, crisp ink edge around the figure, no glow, no loose strands of hair anywhere.
>
> `TEXT 1`

</details>

<details>
<summary><b>shots/s07/b</b>, 11 kept</summary>

Text that several prompts here share:

> `TEXT 1` Exactly the FIRST image again, the same drawing traced line for line: same crop, same camera, same scale, same position of every line, same fold creases, same colours and light, same paper grain. It shows a man who is a completely flat sheet of cut paper lying on a wooden counter, seen from a very low angle: his chin points to the lower left, his forehead to the upper right.
>
> `TEXT 2` The mouth stays in the same place under the moustache, on the same slant from upper left to lower right, printed flat in the plane of the paper with no volume, no saliva, no gore; the moustache, nose and chin shadow stay where they are. It is a paper mouth: the lip contours are slightly angular ink lines, and from both mouth corners two or three dead-straight hairline creases fan out a short way over the cheek, like paper that is being pulled.

**`work/veo1.mp4`** · clip, Veo 3.1, 6 s, 9:16, 1080p  
Starts on `work/k1.png`.  
Told to avoid: `AVOID`  

> `MOTION` Locked camera, no zoom. A man who is completely flat like a sheet of cut paper lies on a wooden counter; he has no volume and never rises from the surface. Only his printed mouth and eyes move, in the plane of the paper: at once he begins to speak quietly, small uneven mouth shapes, three slow syllables, a short pause, then five more syllables; then both of his small grey pupils slide to the left, towards the window, and he says one last short word. The sheet, his hair, glasses, creases and the paper edge stay flat and still. Behind him, softly out of focus, the clerk holds her breath: loose strands of hair drift barely, her teal blue-green eyes tremble a little, and at the very end her eyes turn towards the window at the left. She does not speak. Fine dust floats in the sunbeam.

**`work/veo3.mp4`** · clip, Veo 3.1, 6 s, 9:16, 1080p  
Starts on `work/k1.png`. Ends on `work/veo1_end.png`.  
Told to avoid: 3D render, photorealistic, talking, moving lips, standing up, morphing, melting, changing face, new text, captions, camera shake, zoom, dark, grey, flicker  

> Hand-drawn 2D TV horror anime, limited animation on twos with long held poses, ink linework and cel colours stay exactly as drawn. Locked camera, no zoom. Only the clerk behind the counter moves, softly out of focus the whole time. For the first four seconds she stays leaning over, frozen with fear, staring down at the flat paper man: her lips stay slightly parted and do not move, she is silent; only loose golden strands of hair drift slowly and her shoulders tremble barely with one held breath. Then, in one quick clear move, she turns her head and her teal blue-green eyes to the left towards the bright window, and holds that pose. The flat paper man, the counter, window, shelves and poster stay completely still. Fine dust floats in the sunbeam.

**`work/k1.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 2K  
Drawn from `work/guide_a.png`, [`art/man_flat.png`](art/man_flat.png), [`art/man_sheet.png`](art/man_sheet.png), [`art/clerk_sheet.png`](art/clerk_sheet.png), [`art/look/clerk.png`](art/look/clerk.png), [`art/bg_office.png`](art/bg_office.png).  

> Redraw the FIRST image as one finished anime frame. Keep its camera, composition and placement exactly: a very low camera skimming along the wooden counter, 9:16 vertical.
>
> SUBJECT, sharp, y 52 to 76 percent of the frame: the missing man, who is completely FLAT, like a sheet of paper cut out along his own outline, lying on the counter. His face lies diagonally, chin and neck towards the lower left, hair towards the upper right, and it is strongly foreshortened by the grazing camera, exactly as in the first image: a flat printed picture seen from its edge. He has NO volume at all: the nose, lips, glasses and ears do not rise from the surface. Along his nearest edge we see how thin he is: a clean pale cut paper edge, one hair thick, and a narrow dark shadow gap between the sheet and the wood. An exact grid of dead-straight fold creases crosses his face, pale hairlines, each square panel catching the light a tiny bit differently. Round thin spectacles drawn flat, small moustache, brown wavy hair, both eyes open with small grey pupils looking straight up out of the sheet, tired, polite, afraid; mouth closed, lips only just parted. At the lower left his white collar and the mustard and brown window-check coat begin, also flat, also creased.
>
> BEHIND, completely out of focus, painted as big soft shapes with no ink lines: the young clerk in the navy uniform with brass buttons and vermilion neckerchief, leaning over the counter towards him, blunt dark fringe, low bun, pale face, teal blue-green eyes wide with shock, lips parted, golden rim light on her hair from the window at the left. Behind her the soft shelves, the glowing window with pink clouds and sea at the left, the teal wall at the right.
>
> FOREGROUND, lower quarter: warm old wood of the counter with long bars of amber sunlight and violet shadow running towards us, the man's thin cast shadow. Fine dust in the sunbeam. No tag, no text, no letters anywhere, no hands.
>
> `STYLE`

**`work/e_half.png`** · picture, GPT Image 2.6 Sunburst, 3:2, 2K  
Drawn from `work/crop_e.png`, [`art/man_flat.png`](art/man_flat.png), [`art/man_sheet.png`](art/man_sheet.png).  

> `TEXT 1` ONLY ONE THING changes: ONLY HIS EYELIDS. Both upper eyelids have come down half way over the eyes, heavy and tired, covering the upper half of each small grey iris; pale skin-coloured lids with fine ink hatching and one dark lash line each. Spectacles, brows and everything else stay as they are. Everything else stays identical, nothing moves, nothing is redesigned, no zoom, no text. The other images only show who he is.
>
> `STYLE`

**`work/m_a.png`** · picture, GPT Image 2.6 Sunburst, 3:2, 2K  
Drawn from `work/crop_m.png`, [`art/man_flat.png`](art/man_flat.png), [`art/man_sheet.png`](art/man_sheet.png).  

> `TEXT 1` ONLY ONE THING changes: ONLY HIS MOUTH. He is saying a soft 'ah': the lower lip has moved towards the lower left (towards the chin), so the mouth is open about three times wider than before: a flat, almost black violet opening with a pale row of upper teeth along its upper edge. `TEXT 2` Everything else stays identical, nothing moves, nothing is redesigned, no zoom, no text. The other images only show who he is.
>
> `STYLE`

**`work/m_o.png`** · picture, GPT Image 2.6 Sunburst, 3:2, 2K  
Drawn from `work/crop_m.png`, [`art/man_flat.png`](art/man_flat.png), [`art/man_sheet.png`](art/man_sheet.png).  

> `TEXT 1` ONLY ONE THING changes: ONLY HIS MOUTH. He is saying a quiet 'oh': the mouth has become short and rounded, about half as long as before, a small flat almost black oval opening with mauve lips drawn round it, no teeth. `TEXT 2` Everything else stays identical, nothing moves, nothing is redesigned, no zoom, no text. The other images only show who he is.
>
> `STYLE`

**`work/m_closed.png`** · picture, GPT Image 2.6 Sunburst, 3:2, 2K  
Drawn from `work/crop_m.png`, [`art/man_flat.png`](art/man_flat.png), [`art/man_sheet.png`](art/man_sheet.png).  

> `TEXT 1` ONLY ONE THING changes: ONLY HIS MOUTH. The lips are now gently pressed shut: one long, thin, slightly wavering black ink line, thin mauve lips, no teeth, no opening. `TEXT 2` Everything else stays identical, nothing moves, nothing is redesigned, no zoom, no text. The other images only show who he is.
>
> `STYLE`

**`work/e_shut.png`** · picture, GPT Image 2.6 Sunburst, 3:2, 2K  
Drawn from `work/crop_e.png`, [`art/man_flat.png`](art/man_flat.png), [`art/man_sheet.png`](art/man_sheet.png).  

> `TEXT 1` ONLY ONE THING changes: ONLY HIS EYELIDS. Both eyes are now fully closed in a blink: smooth pale skin-coloured lids with fine ink hatching, one clean dark curved lash line each at the lower edge of the eye, no eyeball visible. Spectacles, brows and everything else stay as they are. Everything else stays identical, nothing moves, nothing is redesigned, no zoom, no text. The other images only show who he is.
>
> `STYLE`

**`work/m_e.png`** · picture, GPT Image 2.6 Sunburst, 3:2, 2K  
Drawn from `work/crop_m.png`, [`art/man_flat.png`](art/man_flat.png), [`art/man_sheet.png`](art/man_sheet.png).  

> `TEXT 1` ONLY ONE THING changes: ONLY HIS MOUTH. He is saying a weak 'eh': the mouth is stretched a little longer than before and open about twice as wide, with a flat dark gap between an upper and a lower row of small pale teeth, corners pulled out straight. `TEXT 2` Everything else stays identical, nothing moves, nothing is redesigned, no zoom, no text. The other images only show who he is.
>
> `STYLE`

**`work/m_u.png`** · picture, GPT Image 2.6 Sunburst, 3:2, 2K  
Drawn from `work/crop_m.png`, [`art/man_flat.png`](art/man_flat.png), [`art/man_sheet.png`](art/man_sheet.png).  

> `TEXT 1` ONLY ONE THING changes: ONLY HIS MOUTH. He is saying a breathy 'oo': the lips are pursed, mouth only a third as long as before, a tiny black slit in the middle of pushed-together mauve lips with small vertical wrinkles. `TEXT 2` Everything else stays identical, nothing moves, nothing is redesigned, no zoom, no text. The other images only show who he is.
>
> `STYLE`

**`work/clean.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 2K  
Drawn from `work/k1.png`, [`art/bg_office.png`](art/bg_office.png).  

> Exactly the FIRST image again: same camera, same crop, same light, same out-of-focus clerk and room in the upper half, line for line. ONLY ONE THING changes: the flat paper man and his shadow are gone. The wooden counter is completely empty: the same warm old wood, with the same long bars of amber sunlight and violet shadow running diagonally across it, continuing naturally over the area where he lay, up to the same straight far edge of the counter at the same height. No objects, no hands, no text.
>
> `STYLE`

</details>

<details>
<summary><b>shots/s08/a</b>, 11 kept</summary>

**`work/life1.mp4`** · clip, Veo 3.1, 4 s, 9:16, 1080p  
Starts on [`art/bg_town.png`](art/bg_town.png). Ends on [`art/bg_town.png`](art/bg_town.png).  
Told to avoid: `AVOID`  

> `MOTION` Locked camera, absolutely no camera movement, no zoom. A calm golden evening seen through an open window. Only small things move: the sun's golden glitter on the sea twinkles, the big clouds drift barely to the right, two small white seagulls glide slowly across the sky, the hydrangea leaves and flowers in the foreground stir a little in a light breeze, the lamp under the station roof sways slightly. The train stands still, the houses, the poles, the platform, the station roof and the wooden window frame stay completely still.

**`work/fold_v1.mp4`** · clip, Veo 3.1, 4 s, 9:16, 1080p  
Starts on [`art/bg_town.png`](art/bg_town.png). Ends on `work/endA.png`.  
Told to avoid: `AVOID`  

> `MOTION` Locked camera. First a dead-straight razor-thin line of white-gold light draws itself diagonally across the sky from the left to the upper right and stops. A short stillness. Then the far sea folds up like a flat sheet of stiff paper hinged at the harbour: its straight edge rises through the sky and locks exactly onto the line of light. Then the green hillside folds up as one flat triangle and stops dead. Rigid flat panels, straight edges, exact mechanical movement, nothing bends. The window frame, poles, town, train, platform and flowers in the foreground stay completely still.

**`work/fg.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 2K  
Drawn from [`art/bg_town.png`](art/bg_town.png).  

> Exactly the same picture as the reference image, traced line for line, every object in the identical position, size, colour and ink line. One change only: the whole sky, all the clouds and the whole sea are gone, and in their place is one perfectly flat, even, pure magenta colour (#FF00FF) with no texture, no gradient and no glow. Everything else stays: the wooden window frame, the open sash at the bottom with its glass, the telegraph poles and their thin black wires, the green headland and hills, the trees, all the houses and roofs, the harbour wall with the lighthouse, the boats, the station roof, the train, the platform, the bench, the hydrangeas. Clean hard edges against the magenta, no magenta tint on the objects. No text.
>
> `STYLE`

**`work/endA.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 2K  
Drawn from [`art/bg_town.png`](art/bg_town.png).  

> Exactly the same frame as the first reference image: same open wooden window, same camera, same telegraph pole and wires, same station roof, same cream and orange train, same platform, bench, hydrangeas and town in the foreground, all unchanged and in the same places. One change only: the distance has been folded up like a sheet of origami paper.
>
> The far sea no longer lies flat. It has been folded up along a dead-straight horizontal crease just behind the harbour and now stands upright as one enormous perfectly flat sheet that covers most of the sky. We see the water's surface on it as if from high above: violet and teal ripples, and the sun's golden glitter path running straight up the sheet, widening as it climbs, luminous as if lit from behind through thin paper. Its top edge is one single dead-straight, razor-sharp diagonal line crossing the whole picture, from the left side at one third of the height up to the right side near the top, with a thin cream-white paper edge burning with gold light. Above that straight edge only a wedge of deep blue sky and the pink-gold top of the cumulus cloud remains, cut off cleanly by the edge.
>
> On the right the green hillside with its village has also been folded up, along a second dead-straight crease, into one large flat triangle with a sharp point that leans across the sea sheet: its tiled roofs, trees and lanes are seen from directly above like a painted map standing on end. Its straight edges have the same thin lit paper edge, and it throws one clean straight-edged violet shadow on the sea sheet.
>
> Flat panels, exact angles, no curls, no torn edges, no wrinkles. Calm, silent, impossible, very beautiful. No people, no text, no writing.
>
> `STYLE`

**`work/P_sea.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 2K  
Drawn from `work/endA.png`.  

> Using the reference image, paint only the upright sheet of sea on its own, as one flat texture filling the entire picture from edge to edge: the surface of the evening sea seen straight on from high above, no horizon, no perspective, no sky, no land. Same hatched violet, plum and teal ripples, same ink line weight, same scale of waves and the same colours as in the reference. The sun's golden glitter path runs vertically up the picture exactly where it is in the reference: narrow at the bottom, centred a third of the way across from the left, and widening and drifting right as it climbs, brightest at the top. To the right of the path the ripples continue unbroken to the right edge, violet with touches of rose. Remove the window, poles, wires, village, station, train, flowers, clouds, the glowing lines and the triangular shadow completely. Even flat lighting, no frame, no boats, no text.
>
> `STYLE`

**`work/P_hill.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 2K  
Drawn from `work/endA.png`.  

> Using the reference image, paint only the folded-up hillside from the right of it on its own, as one flat texture filling the entire picture from edge to edge: a seaside village hillside seen straight down from above like a painted map, no horizon, no perspective, no sky, no sea. The same grey-violet tiled roofs, the same winding sand-coloured lane, the same golden-green round trees with hatched shadows, the same pink hydrangea bushes, same scale, same ink line weight, same colours as the triangle in the reference, and where the triangle shows houses, trees and lane keep them in the same places. The same kind of roofs, trees and lanes simply continue over the rest of the picture. Remove the window, poles, wires, station, train, sea, clouds, glowing lines and shadows completely. Even flat evening light, no frame, no people, no text.
>
> `STYLE`

**`work/fg2.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 2K  
Drawn from `work/endA.png`, `work/fg.png`.  

> Exactly the same picture as the reference image, traced line for line, every remaining object in the identical position, size, colour and ink line. One change only: everything behind the foreground is replaced with one perfectly flat, even, pure magenta colour (#FF00FF) with no texture, no gradient and no glow: the sky, the clouds, the big upright sheet of sea, the big triangle of hillside with its roofs seen from above, the triangular shadow and all the glowing cream lines become flat magenta. What stays: the wooden window frame, the open sash at the bottom with its glass, the telegraph poles with insulators and their thin black wires, the harbour water and boats and lighthouse below the straight waterline, the town, trees and roofs below that line, the one house on its stone wall at the far right, the station roof, the train, the platform, the bench, the hydrangeas. Clean hard edges against the magenta, no magenta tint on the objects. No text.
>
> `STYLE`

**`work/gull.png`** · picture, GPT Image 2.6 Sunburst, 1:1, 2K  

> An animator's sheet: four small drawings of the same white seagull seen from the side at a distance, gliding towards the left, arranged in a two by two grid with wide empty space between them, all the same size and the same tilt. Top left: both wings raised high. Top right: wings half raised. Bottom left: wings spread level in a long shallow curve. Bottom right: wings pushed down. Simple elegant shapes, thin black ink contour, warm cream-white lit side, cool violet shadow side, dark wing tips, small beak. The background is one perfectly flat, even, pure green colour (#00FF00) with no texture and no shadow. No text, no numbers, no grid lines.
>
> `STYLE`

**`work/sea_c.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 2K  
Drawn from [`art/bg_town.png`](art/bg_town.png).  

> The next drawing of the same animated scene: exactly the same picture as the reference image, traced line for line, every object in the identical position, size, colour and ink line, same sky and same clouds. One change only: the surface of the sea has moved on by one drawing. In the sun's golden glitter path every gold dash of light has slipped a little to the right, the bright clusters have broken up and re-formed at slightly different heights, and the small violet and blue ripple strokes across the whole sea have shifted in the same way. The glitter path keeps the same place, width and brightness. The horizon stays the same dead-level line at the same height. Nothing else changes. No text.
>
> `STYLE`

**`work/sea_b.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 2K  
Drawn from [`art/bg_town.png`](art/bg_town.png).  

> The next drawing of the same animated scene: exactly the same picture as the reference image, traced line for line, every object in the identical position, size, colour and ink line, same sky and same clouds. One change only: the surface of the sea has moved on by one drawing. In the sun's golden glitter path every gold dash of light has slipped a little to the left, some have gone out and new ones have lit between them, and the small violet and blue ripple strokes across the whole sea have shifted in the same way. The glitter path keeps the same place, width and brightness. The horizon stays the same dead-level line at the same height. Nothing else changes. No text.
>
> `STYLE`

**`work/seaflat.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 2K  
Drawn from [`art/bg_town.png`](art/bg_town.png).  

> Exactly the same picture as the reference image, same sky, same clouds, same dead-level horizon at exactly the same height, same golden glitter path in exactly the same place, but everything in front of the sea has been taken away so that only sky and open sea remain: no window frame, no poles, no wires, no headland, no hills, no trees, no houses, no harbour, no boats, no station, no train, no platform, no flowers. The calm evening sea with its small hatched violet, blue and gold ripples simply continues to both side edges and down to the bottom edge of the picture, the ripples growing larger and more teal towards the bottom, exactly the same ripple size and colours as the reference near the horizon. No land anywhere, no text.
>
> `STYLE`

</details>

<details>
<summary><b>shots/s08/d</b>, 7 kept</summary>

**`work/raw/fg.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 2K, clear background  
Drawn from [`art/bg_town.png`](art/bg_town.png).  

> Cut-out layer for animation, transparent background. From this exact picture keep ONLY the nearest things: the wooden window frame on the left and right edges, the opened window sash with its three glass panes, brass latches and sill at the bottom, the hydrangea bushes, the telegraph poles with their insulators and wires, the wooden fence and rails, the cream and orange train, the station roof with its posts and lamp, the platform and the bench. Everything stays exactly where it is, same size, same position, line for line. Remove the sky, clouds, sea, boats, breakwater, headland, hillside, the distant houses and all trees behind the railway: all those areas are fully transparent, also between the poles, between the wires, under the station roof and between its posts. Crisp ink outlines. No people, no text.
>
> `STYLE`

**`work/raw/hills.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 2K, clear background  
Drawn from [`art/bg_town.png`](art/bg_town.png).  

> Cut-out layer for animation, transparent background. From this exact picture keep ONLY the land in the middle distance: the green headland on the right with its long wooded ridge, the hillside with all its tiled houses and trees, the harbour-side houses, and the row of low tiled houses and trees behind the railway. Everything stays exactly where it is, same size, same position, line for line. Remove the sky, the clouds, the sea, the breakwater and the boats: those areas are fully transparent. Also remove the window frame, sash and sill, all telegraph poles and wires, the hydrangeas, the train, the station roof with its posts, the platform and the bench; where these stood in front of the land, the wooded hillside with tiled houses, trees and garden walls continues behind them, painted in the same way, down to about four fifths of the picture height and out to the right-hand edge. Crisp ink outline along the silhouette of the trees and roofs. No people, no text.
>
> `STYLE`

**`work/raw/sky.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 2K  
Drawn from [`art/bg_town.png`](art/bg_town.png).  

> Repaint this exact picture with everything on land removed, so that only the SKY and the open SEA remain. Remove the window frame, sash, sill, telegraph poles, wires, hills, headland, houses, trees, flowers, train, station roof, platform and bench. Keep the clouds, the blue sky, the straight horizon line, the golden sun glitter on the water, the little breakwater with the white lighthouse and the small fishing boats exactly where they are, same size, same position, line for line. Where land and objects were, the sea simply continues: the same violet, teal and gold water with fine horizontal ripples in ink, all the way down to the bottom edge and out to both side edges of the picture. The horizon is one perfectly level straight line across the full width, at the same height as in the reference. Full-bleed painting, no frame. No people, no text.
>
> `STYLE`

**`work/raw/hillsback.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 2K, clear background  
Drawn from `work/raw/hills.png`.  

> Cut-out layer, transparent background. The reference picture is the FRONT of a cut-out paper sheet: a hillside with tiled houses and trees. Paint the BACK of the same cut-out, in exactly the same position with exactly the same silhouette (do not mirror it, do not move or resize anything): warm cream Japanese washi paper with fine fibres, and the front's ink and colour soaking through it. Roofs, houses, trees and walls are still clearly recognisable, but as a stain: about half the strength of the front, warm and pale: dusty olive and ochre trees, lilac-grey roofs, sepia-violet ink lines that broke through in places, small pooled ink dots along the heaviest lines. A crisp thin ink outline and a thin bright paper edge run round the silhouette. Outside the silhouette everything is fully transparent. No people, no text.
>
> `STYLE`

**`work/raw/void.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 2K  

> A large blank sheet of glowing Japanese washi paper seen straight on, lit by low late golden-hour sun from the left: deep warm honey gold at the top slowly turning to luminous cream gold in the lower half, fine paper fibres, gouache brush texture, very faint perfectly straight old fold lines pressed into it as an exact square grid, each a hairline of light with a hairline of violet shadow beside it, soft long shadow of a window bar falling diagonally across one corner. Nothing else at all: no picture, no objects, no border, no torn edge. The sheet fills the picture edge to edge. No text.
>
> `STYLE`

**`work/raw/skyback.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 2K  
Drawn from `work/raw/sky.png`, `art/lib/paper_back/raw/sky.png`.  

> The reverse side of a painted sheet of paper. The reference picture is the FRONT of the sheet; paint the BACK of the same sheet, seen with the picture in exactly the same position (do not mirror it, do not move or resize anything): warm cream Japanese washi paper with fine fibres, and the front's ink and colour soaking through it. The clouds, the level horizon line, the sea with its fine horizontal ripples, the golden sun path, the little breakwater with lighthouse and boats are all still clearly recognisable, but as a stain: about half the strength of the front, warm and pale, dusty blue-lilac sea, peach and cream clouds, sepia-violet ink lines that broke through in places, small pooled ink dots along the heaviest lines. Same strength of bleed-through over the whole sheet, right to all four edges. The sheet fills the whole picture edge to edge: no border, no margin, no torn edge, no frame. No people, no text.
>
> `STYLE`

**`work/raw/gulls.png`** · picture, GPT Image 2.6 Sunburst, 1:1, 1K, clear background  

> Animation model sheet on a fully transparent background: one small seagull in flight drawn four times in a 2 by 2 grid, evenly spaced, same bird, same size, same side view flying to the left, each in a different wing position of one flap: top left wings raised high, top right wings level and stretched wide, bottom left wings pushed down, bottom right gliding with wings slightly bent. White body with warm golden light on the upper edges, cool violet cel shadow underneath, dark wing tips, crisp black ink outline. Simple clear shapes that still read when the bird is very small. Nothing else: no sky, no grid lines, no shadow, no text.
>
> `STYLE`

</details>

<details>
<summary><b>shots/s09/d</b>, 12 kept</summary>

Text that several prompts here share:

> `TEXT 1` The figure stands perfectly upright and still, facing us straight on, feet together, arms close to the body, symmetrical as a paper doll, seen from eye level, the whole figure visible from the top of the head to the soles of the shoes with a small margin, filling the height of the picture.
>
> `TEXT 2` a warm amber rim and amber planes on the left side of the picture, cool violet cel shadow on the right side. Same character, same clothes and same drawing style as in the reference picture of the platform.

**`raw/f_girl.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 2K, clear background  
Drawn from [`art/bg_platform.png`](art/bg_platform.png), [`art/look/clerk.png`](art/look/clerk.png).  

> One single full-length figure, cut out alone on a fully transparent background, nothing else in the picture: no ground, no shadow on the ground, no scenery, no text. The young woman from the reference: an adult of about 28, dark wavy bobbed hair, green summer dress with a big cream flower pattern, short sleeves, belt, hem below the knee, brown sandals, both hands holding a small woven basket in front of her. `TEXT 1` Low golden sun comes from the upper left: `TEXT 2` Calm, polite, tired evening-commuter face, detailed eyes looking past us into the distance. Clean closed black ink outline all the way round.
>
> `STYLE`

**`raw/f_cook.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 2K, clear background  
Drawn from [`art/bg_platform.png`](art/bg_platform.png), [`art/look/clerk.png`](art/look/clerk.png).  

> One single full-length figure, cut out alone on a fully transparent background, nothing else in the picture: no ground, no shadow on the ground, no scenery, no text. The cook from the reference: about 40, round friendly tired face, low white cook's cap, white cook's jacket, long white apron tied at the waist, grey trousers, dark shoes, hands at his sides. `TEXT 1` Low golden sun comes from the upper left: `TEXT 2` Calm, polite, tired evening-commuter face, detailed eyes looking past us into the distance. Clean closed black ink outline all the way round.
>
> `STYLE`

**`raw/f_man.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 2K, clear background  
Drawn from [`art/bg_platform.png`](art/bg_platform.png), [`art/look/clerk.png`](art/look/clerk.png).  

> One single full-length figure, cut out alone on a fully transparent background, nothing else in the picture: no ground, no shadow on the ground, no scenery, no text. The tall thin office worker from the reference: about 45, untidy dark hair, clean-shaven, NO spectacles, NO moustache, tired long face, grey tweed three-piece suit, white shirt, burgundy striped tie, black shoes, a dark brown leather briefcase held in the hand on the right side of the picture, close to his leg. `TEXT 1` Low golden sun comes from the upper left: `TEXT 2` Calm, polite, tired evening-commuter face, detailed eyes looking past us into the distance. Clean closed black ink outline all the way round.
>
> `STYLE`

**`raw/f_old.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 2K, clear background  
Drawn from [`art/bg_platform.png`](art/bg_platform.png), [`art/look/clerk.png`](art/look/clerk.png).  

> One single full-length figure, cut out alone on a fully transparent background, nothing else in the picture: no ground, no shadow on the ground, no scenery, no text. The old woman from the front of the reference: about 75, small, grey curled hair under a knitted mauve cloche hat, mauve knitted cardigan over a cream blouse with small flowers, long brown pleated skirt, white socks, brown loafers, both hands holding the handles of a woven straw shopping basket with leeks in front of her. Her heavy-lidded eyes look down and away past us to the right side of the picture, not at us. `TEXT 1` Low golden sun comes from the upper left: `TEXT 2` Calm, polite, tired evening-commuter face, detailed eyes looking past us into the distance. Clean closed black ink outline all the way round.
>
> `STYLE`

**`raw/f_farm.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 2K, clear background  
Drawn from [`art/bg_platform.png`](art/bg_platform.png), [`art/look/clerk.png`](art/look/clerk.png).  

> One single full-length figure, cut out alone on a fully transparent background, nothing else in the picture: no ground, no shadow on the ground, no scenery, no text. The farmer from the reference: about 50, sun-browned, wide straw hat, pale ochre work shirt with a folded white towel round his neck, dark brown trousers with a belt, work shoes, hands at his sides. `TEXT 1` Low golden sun comes from the upper left: `TEXT 2` Calm, polite, tired evening-commuter face, detailed eyes looking past us into the distance. Clean closed black ink outline all the way round.
>
> `STYLE`

**`raw/plate.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 2K  
Drawn from [`art/bg_platform.png`](art/bg_platform.png), [`art/look/clerk.png`](art/look/clerk.png).  

> The same seaside station platform as the reference, seen in the same golden evening light, but completely EMPTY: not one person, no bags, no shadows of people. Camera at a standing person's eye level with a slightly long lens, looking down the length of the platform. The horizon of the glittering sea sits at 29 percent from the top of the picture. On the left, the cream and orange local train stands at the platform, running away into the distance, its first door open. Above and right, the dark wooden platform roof with its beams, one hanging enamel lamp, wooden posts along the right side only. On the right edge, a bench and pink and violet hydrangeas in planters. Between train and posts lies a wide, clean, empty stretch of worn platform paving with thin straight joints, taking up the whole lower two thirds of the picture, lit warm amber by low sun from the upper left, with a few violet shadow bars of the roof posts falling to the lower right. Huge pink cumulus clouds in a blue violet sky over the bay and the green hills. No signs, no writing, no letters, no symbols, no numbers anywhere; the post signs are gone.
>
> `STYLE`

**`raw/f_post.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 2K, clear background  
Drawn from [`art/bg_platform.png`](art/bg_platform.png), [`art/look/clerk.png`](art/look/clerk.png).  

> One single full-length figure, cut out alone on a fully transparent background, nothing else in the picture: no ground, no shadow on the ground, no scenery, no text. The postman from the reference: about 35, dark navy uniform jacket with brass buttons, navy trousers, peaked navy cap with a red band and NO symbol, a red leather satchel with NO symbol on it, worn across the body on a strap, black shoes, hands at his sides. `TEXT 1` Low golden sun comes from the upper left: `TEXT 2` Calm, polite, tired evening-commuter face, detailed eyes looking past us into the distance. Clean closed black ink outline all the way round.
>
> `STYLE`

**`raw/plate2.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 2K  
Drawn from `raw/plate.png`.  

> Exactly the same picture as the first reference: same camera, same framing, same train, same roof, same lamp, same posts, same sea, sky, bench and flowers, every line in the same place. Only ONE thing changes: the long violet shadow bars lying across the middle of the platform floor are all gone. The paving is clean, evenly sunlit amber and rose stone from the platform edge all the way to the wooden posts, with the same thin straight joints, small cracks and speckled gouache texture. Nobody on the platform, no shadows of people, no writing anywhere.
>
> `STYLE`

**`raw/packets.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 2K, clear background  
Drawn from [`art/v2/bg_platform.png`](art/v2/bg_platform.png), [`art/v2/hook.png`](art/v2/hook.png).  

> A sheet of SIX small folded packets of clothes, two columns and three rows, evenly spaced, not touching, each alone on a fully transparent background, no ground, no cast shadow, no text, no tags, no string. Each packet is a set of clothes folded flat and square like a freshly pressed shirt in a shop: a perfect low square block, dead-straight sharp edges, exact right angles, five or six thin even layers visible along the front edge, about a quarter as high as it is wide. Every packet is seen from the same view: straight on from the front and a little above, so we see its neat front edge of stacked layers and its square top surface foreshortened in perspective, narrower at the back. The packets are made from the clothes of the six people in the reference picture of the platform:
>
> top left: white cook's cloth with a white apron band across the top and two cloth buttons; top right: pale ochre work shirt cloth, a strip of white towel, dark brown trouser cloth layers and a narrow edge of woven straw;
>
> middle left: dark navy uniform cloth with two brass buttons, a strip of red leather strap across it; middle right: green summer dress cloth with big cream flowers and a neat green belt band;
>
> bottom left: grey tweed cloth with a folded burgundy striped tie lying straight down the middle and a cream pocket square corner; bottom right: mauve knitted wool with small buttons and brown pleated skirt layers.
>
> Low golden sun from the upper left: glowing amber edge on the left side, cool violet cel shadow on the right side and under the top edge. Clean closed black ink outline round each packet, fine hatching.
>
> `STYLE`

**`raw/old_shut.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 2K, clear background  
Drawn from `raw/f_old.png`.  

> Exactly the same drawing as the reference: same old woman, same size, same position, same pose, same head angle, same hat, hair, wrinkles, clothes, basket and light, every line in the same place, alone on a fully transparent background. Only ONE thing changes: both her eyes are gently closed, wrinkled lids down in the middle of a slow blink, short lashes, no iris visible.
>
> `STYLE`

**`raw/f_man2.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 2K, clear background  
Drawn from [`art/v2/bg_platform.png`](art/v2/bg_platform.png), `raw/f_man.png`.  

> One single full-length figure, cut out alone on a fully transparent background, nothing else in the picture: no ground, no shadow on the ground, no scenery, no text. The second person in the first reference picture: a sturdy older office gentleman of about 65 with a black bowler hat, neat full white beard, white hair, tired kind eyes, NO spectacles, grey tweed three-piece suit, white shirt, burgundy striped tie, cream pocket square, black shoes, a dark brown leather briefcase held in the hand on the right side of the picture, close against his leg. The figure stands perfectly upright and still, facing us straight on, feet together, arms close to the body, symmetrical as a paper doll, seen from eye level, the whole figure visible from the top of the hat to the soles of the shoes with a small margin, filling the height of the picture. Low golden sun comes from the upper left: a warm amber rim and glowing amber planes on the left side of the picture, cool violet cel shadow on the right side. Same character, same clothes and same drawing style as in the reference picture of the platform; same size, scale and pose as the figure in the second reference. Calm, polite, tired evening-commuter face, detailed eyes looking past us into the distance. Clean closed black ink outline all the way round.
>
> `STYLE`

**`raw/old_look.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 2K, clear background  
Drawn from `raw/f_old.png`.  

> Exactly the same drawing as the reference: same old woman, same size, same position, same pose, same head angle, same hat, hair, wrinkles, clothes, basket and light, every line in the same place, alone on a fully transparent background. Only ONE thing changes: her eyes. The irises have slid round to look straight out at us, the viewer, dead centre into the lens, while her head stays turned slightly away as before. Upper lids raised a little so that the full dark grey iris with a small pinpoint pupil is seen in both eyes, one tiny amber highlight in each. Her mouth stays closed and polite. Calm, knowing, frightening because nothing else moves.
>
> `STYLE`

</details>

<details>
<summary><b>shots/s11/a</b>, 4 kept</summary>

**`work/keyA.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 2K · only a reference for `work/keyC2.png`  
Drawn from [`art/clerk_sheet.png`](art/clerk_sheet.png), [`art/look/clerk.png`](art/look/clerk.png), [`art/look/hook.png`](art/look/hook.png), [`art/bg_office.png`](art/bg_office.png).  

> Vertical 9:16 close shot with one single subject: the raised LEFT forearm and hand of the young woman clerk from the reference sheet, alone in the frame, held straight up in front of the wall. We see the BACK of her left hand, thumb on the right side of the picture. The forearm enters from the bottom edge just left of centre and stands almost perfectly vertical. Bottom quarter: the navy uniform sleeve with its plain cuff, fallen back a little. Above it a bare, pale, slim forearm and wrist; one thin vermilion red cord is tied round the forearm just above the cuff with a small knot and two loose thin tails hanging down. The narrowest part of the wrist is exactly at the middle height of the picture, bare and unmarked. Above it the slender hand is open, four long elegant fingers and one thumb, slightly spread and tense with fear, fingertips one seventh from the top of the picture. Perfect anatomy, exactly five digits, short natural nails, fine tendon lines on the back of the hand.
>
> Low golden sun from the window on the left gives the left edge of the hand, fingers and sleeve a bright amber rim and a hard-edged amber cel light shape; the right side is cool violet cel shadow with fine ink hatching. Behind: the office's old teal painted plank wall with worn paint, vertical boards, crossed by diagonal shafts of glowing amber window light, and on the boards to the right the hard violet shadow of the same raised hand. Dust motes in the sunbeam. Nothing else in the picture: no face, no other person, no text, no poster.
>
> `STYLE`

**`work/keyB.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 2K · only a reference for `work/keyC2.png`  
Drawn from [`art/clerk_sheet.png`](art/clerk_sheet.png), [`art/look/clerk.png`](art/look/clerk.png), [`art/look/hook.png`](art/look/hook.png), [`art/bg_office.png`](art/bg_office.png).  

> Vertical 9:16 close shot with one single subject: the raised LEFT forearm and hand of the young woman clerk from the reference sheet, alone in the frame. We see the BACK of her left hand, thumb on the right side of the picture. The forearm enters from the bottom edge and rises straight up through the centre. Bottom quarter: navy uniform sleeve with plain cuff, fallen back a little. Above it a bare, pale, slim forearm and wrist; one thin vermilion red cord is tied round the forearm just above the cuff with a small knot and two loose thin tails hanging down. The narrowest part of the wrist is exactly at the middle height of the picture, bare and unmarked. Above it the slender hand is open, four long elegant fingers and one thumb, slightly spread and tense with fear, fingertips one seventh from the top of the picture. Perfect anatomy, exactly five digits, short natural nails, fine tendon lines.
>
> She holds it up into the golden-hour light: behind it, large and simple, the tall office window with thin dark wooden bars on the left, a deep blue-violet sky with one towering pink and amber cumulus cloud directly behind the hand, and the dark teal plank wall on the right. The sun from the left gives the hand a bright amber rim and a hard-edged amber cel light shape, a little warm red glow at the edges of the fingers; the rest of the skin is cool violet cel shadow with fine ink hatching. Dust motes in the sunbeam. Nothing else in the picture: no face, no other person, no text, no poster.
>
> `STYLE`

**`work/keyC2.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 2K · only a reference for `work/bg.png`  
Drawn from `work/keyA.png`, `work/keyB.png`, [`art/clerk_sheet.png`](art/clerk_sheet.png), [`art/look/clerk.png`](art/look/clerk.png), [`art/look/hook.png`](art/look/hook.png).  

> Vertical 9:16. Same picture as the FIRST reference image (raised left forearm and hand of the clerk against the old teal plank wall, diagonal amber window light from the left, hard violet shadow of the hand on the boards at the right), but redrawn with these changes only:
>
> 1\. The camera is a little further back, so the arm is smaller: the longest fingertip is at 12 percent of the picture height, the narrowest part of the bare wrist at 45 percent, the thin vermilion red cord at 55 percent, the top of the navy cuff at 67 percent, and the navy sleeve continues straight down to the bottom edge of the picture. The arm stands perfectly vertical in the middle of the picture, its wrist at 48 percent of the picture width. A long empty stretch of clean unmarked skin lies between the hand and the cord.
>
> 2\. The hand is drawn with the richness of the SECOND reference image: slender, elegant, expressive long fingers slightly spread and tense, fine tendon lines, denser fine ink hatching in the violet shadow side, a brighter glowing amber cel light shape along the left edges, a little warm red glow at the finger edges. We see the BACK of the left hand, thumb on the right side. Exactly four fingers and one thumb, perfect anatomy, short natural nails.
>
> 3\. The window light is brighter and more golden, the whole picture luminous and saturated: amber light against teal and violet.
>
> The cord has a small knot at the right and two thin loose tails hanging down. Nothing else in the picture: no face, no person, no text, no poster, no window.
>
> `STYLE`

**`work/bg.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 2K  
Drawn from `work/keyC2.png`.  

> Exactly the same picture as the reference image, same camera, same size, same painted boards, same paint chips, same diagonal shafts of amber window light in exactly the same places, but the arm, the hand, the sleeve, the red cord AND their violet shadow on the wall are completely gone. Only the empty old teal plank wall with the amber light remains; the light shafts and boards continue naturally where the arm and its shadow were. Nothing is added. No text.
>
> `STYLE`

</details>

<details>
<summary><b>shots/s11/b</b>, 7 kept</summary>

**`work/concept.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 2K · only a reference for `work/bell_a.png`  
Drawn from [`art/look/clerk.png`](art/look/clerk.png), [`art/clerk_sheet.png`](art/clerk_sheet.png), [`art/look/hook.png`](art/look/hook.png), [`art/look/face.png`](art/look/face.png).  

> Extreme close shot at counter height inside the seaside station's lost-property office, portrait frame. Two things only: her raised LEFT hand in front, and the big brass desk bell close behind it.
>
> FRONT, sharp: her slender left forearm rises straight up, exactly vertical, from the bottom edge of the frame, centred. Navy uniform cuff with a thin white piping and one brass button at the very bottom, then a bare pale wrist with a thin red cord tied round it in a small bow, then her open left hand, PALM TOWARDS US, fingers pointing straight up, fingers together, thumb on the LEFT side of the hand. Exactly four fingers and one thumb, elegant long fingers, perfect anatomy, delicate palm lines. Low sun from the left lights the left edge of hand and arm in amber, cool violet cel shadow on the right side with fine hatching. The wrist is in the middle of the frame height; the fingertips reach to about one fifth from the top.
>
> BEHIND, large: the polished brass bell with its round push knob, its dome so close that it is almost as wide as the frame, standing on the worn wooden counter. In the curved brass we see the reflection of the clerk's own face, gently curved by the dome, large and centred behind the hand so the hand covers most of it: dark hair with blunt fringe, loose strands, one frightened teal eye visible to the right of the fingers, the navy collar and red neckerchief below. The reflection is tinted gold but clear.
>
> BACKGROUND: teal painted planks and a strip of shelf far behind, diagonal bars of golden window light with dust.
>
> `STYLE`

**`work/arm_a.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 2K  
Drawn from `work/concept.png`, [`art/clerk_sheet.png`](art/clerk_sheet.png).  

> The raised arm from the first reference picture, alone, as an animation cel on a completely flat, even, pure green background (#00FF00), no shadow, no other objects, no gradient.
>
> Exactly vertical, centred: her slender LEFT forearm and open hand, PALM TOWARDS US, fingers straight up and close together, thumb on the LEFT side of the hand, slightly apart. Exactly four fingers and one thumb, long elegant fingers, perfect anatomy, delicate ink palm lines. A thin red cord is tied round the forearm a little below the wrist, small neat bow, two hanging ends. Below it a longer navy uniform sleeve with white piping at the cuff and one brass button, running down out of the bottom edge of the frame. The whole arm is smaller in the frame than in the reference: fingertips at one tenth from the top, the narrowest part of the wrist at 45 percent of the height, cord at 52 percent, cuff at 62 percent, sleeve all the way down to the bottom edge.
>
> Same drawing as the reference: scratchy black ink contour all the way round, amber sunlight along the left edge, pale skin, cool violet cel shadow with fine ink hatching along the right side.
>
> Style: hand-drawn cel from a late-night Japanese TV horror anime, fine scratchy black ink contour lines, strong line-weight variation, hand-hatched ink shadows, flat two-tone cel colour with cool violet shadow shapes. Elegant, precise anatomy. Not 3D, not a photo, not glossy, no watermark, no border, no text.

**`work/bell_a.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 2K  
Drawn from `work/concept.png`, [`art/clerk_sheet.png`](art/clerk_sheet.png), [`art/look/clerk.png`](art/look/clerk.png), [`art/look/hook.png`](art/look/hook.png).  

> The first reference picture, exactly the same frame, same bell, same wooden base, same counter, same planks, shelf and light, but the raised hand, wrist, cord and sleeve in front are completely GONE. Nothing stands in front of the bell now: we see the whole brass dome.
>
> Important correction: the dome is SOLID POLISHED BRASS, an opaque metal mirror, not glass. Her face is only a REFLECTION on the metal: everything in it is tinted warm gold and bronze, slightly bulged by the round surface, with thin curved brass highlights and small scratches of the metal running across it, and the reflected office window as curved bright panes at the left edge. The edges of the reflection melt into plain dark gold and bronze metal; there is no transparency.
>
> The reflection: the clerk from the character sheet, frontal, centred, looking straight at us, her whole face visible: blunt dark fringe, loose strands, both teal blue-green eyes the same size, wide open in quiet shock with small pupils, eyebrows slightly raised and drawn together, lips slightly parted, pale skin, amber light on the left cheek, violet shadow on the right cheek, navy collar and red neckerchief below. Beautiful, precise, symmetrical, perfect anatomy.
>
> `STYLE`

**`work/live_a.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 2K, clear background  
Drawn from `work/arm_grey.png`, [`art/clerk_sheet.png`](art/clerk_sheet.png).  

> The same animation cel as the first reference picture: same raised LEFT forearm, same navy sleeve and button, same red cord and bow, same place, same size, same drawing style, on the same kind of clear empty background with no shadow and no glow. ONLY the hand changes: it is alive and tense. PALM TOWARDS US, thumb on the LEFT, the fingers are spread a little apart and slightly curled towards us at the tips, rounded and three-dimensional, the tendons of the wrist just visible, as if she has just pulled the hand free and is staring at it. Exactly four fingers and one thumb, long elegant fingers, perfect anatomy, delicate palm lines, scratchy black ink contour, amber sunlight along the left edge, cool violet cel shadow and hatching on the right side. Wrist, cord and sleeve exactly as in the reference.
>
> Style: hand-drawn cel from a late-night Japanese TV horror anime. Not 3D, not a photo, no text, no border.

**`work/back_a.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 2K, clear background  
Drawn from `work/arm_flip_grey.png`, [`art/clerk_sheet.png`](art/clerk_sheet.png).  

> An animation cel on a clear empty background, no shadow, no glow: the OTHER SIDE of the hand in the first reference picture. The reference shows the outline of a hand with the thumb on the RIGHT. Draw exactly this outline again, same size, same place, fingers straight up and close together, but now we see the BACK of her LEFT hand: thumb on the RIGHT, four long elegant fingers with neat short natural oval fingernails at the tips, soft knuckles, faint tendons, a few delicate ink lines, pale skin. Exactly four fingers and one thumb, perfect anatomy. Flat and quiet like a paper cut-out, scratchy black ink contour, flat pale cel colour with cool violet shadow shapes and fine hatching. Same sleeve and red cord below, without the bow.
>
> Style: hand-drawn cel from a late-night Japanese TV horror anime. Not 3D, not a photo, no text, no border.

**`work/bell_b.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 2K  
Drawn from `work/bell_a.png`, [`art/clerk_sheet.png`](art/clerk_sheet.png), [`art/man_flat.png`](art/man_flat.png).  

> The first reference picture redrawn in exactly the same frame: same camera, same big brass desk bell with knob, same wooden base, same counter, planks, shelf and diagonal light. ONE thing changes: the surface of the dome. At the moment it looks like a girl inside a glass jar; it must look like a SOLID GOLDEN BRASS MIRROR BALL that reflects a whole room.
>
> The dome is opaque polished brass. Its whole surface carries one curved fisheye reflection of the room in front of it, painted in gold, amber, bronze and dark umber: the tall office window as bright bent panes on the left side, bent shelf lines and ceiling beams curving along the rim on the right and top, the counter edge as a curved band along the bottom, all squeezed and bending towards the edge of the dome. In the middle of this fisheye reflection the clerk's face, frontal, large, looking straight at us, slightly bulged as in a convex mirror. The reflection is tinted: her skin is warm pale gold, her hair dark bronze-black, her uniform dark bronze-violet, her neckerchief deep copper red; only her two irises keep a clear teal blue-green. A few long soft curved streaks of brass shine and fine circular polishing lines run over her hair and cheek, so we feel the metal in front of us. A bright sharp highlight on the upper left shoulder of the dome.
>
> Her face: same clerk as the character sheet, blunt dark fringe, loose strands, eyes wide open in quiet shock with small pupils, both eyes the same size and level, lips slightly parted, perfect anatomy, delicate ink lines, beautiful. Face the same place and the same size as in the first reference picture.
>
> `STYLE`

**`work/live_b.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 2K, clear background  
Drawn from `work/arm_grey.png`.  

> The same animation cel as the first reference picture: same raised LEFT forearm, same thin red cord with its small bow, same place, same size, same drawing style, on a completely clear empty background with no shadow and no glow. Two changes only.
>
> 1\. The hand is ALIVE: PALM TOWARDS US, thumb on the LEFT. A natural, slender, tense hand: long fingers spread softly apart like a fan, nearly straight, only the fingertips bent very slightly towards us, thumb held away to the left. Exactly four fingers and one thumb, perfect anatomy, elegant, delicate palm lines, two fine tendons at the wrist. The base of the palm and the wrist sit at exactly the same height as in the reference.
>
> 2\. The sleeve is plain dark navy cloth with a simple hem: NO button, NO white piping, no shirt edge.
>
> Scratchy black ink contour, amber sunlight along the left edge, pale skin, cool violet cel shadow and fine hatching on the right side.
>
> Style: hand-drawn cel from a late-night Japanese TV horror anime. Not 3D, not a photo, no text, no border.

</details>

<details>
<summary><b>shots/s12/b</b>, 3 kept</summary>

**`work/plate_b.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 2K  
Drawn from [`art/clerk_sheet.png`](art/clerk_sheet.png), [`art/look/clerk.png`](art/look/clerk.png), [`art/bg_office.png`](art/bg_office.png).  

> Vertical 9:16 very close frontal portrait of the clerk from the reference sheet, one exquisite finished anime frame. The same woman, 26: pale long face, blunt black fringe, loose scratchy strands, low bun just visible, teal blue-green eyes, navy high collar with white piping, a small piece of vermilion neckerchief at the bottom edge. Camera directly in front of her at eye height. Her whole head leans gently to one side, about fifteen degrees, crown towards the left of the picture, chin towards the right, like the second reference picture. Composition: the eye on the right side of the picture is in the exact horizontal middle of the picture, a little above mid height; the tip of her chin is straight below it, also in the horizontal middle, at about three quarters of the height; the other eye is in the left third and slightly lower.
>
> She stares straight at us, knowing what is about to happen. Eyes open wide, irises nearly full circles, teal blue-green with fine radial ink strokes and a dark outer ring, small black pupils, one clean white highlight in each, a thin line of wetness on the lower lids, fine separate lashes. Brows slightly knitted, lips barely parted, breath held. No tears yet. Smooth clean skin between the right-hand eye and the chin, no hair strands crossing it.
>
> Lighting: low amber sun from the left warms the left cheek, nose and lips in flat crisp shapes, the right cheek falls into luminous pale violet with fine cross-hatching; gold light burns in the loose strands. Background simple and painted: glowing window with peach clouds over a teal sea on the left, teal wooden wall on the right. Bright, luminous, saturated. No text.
>
> `STYLE`

**`work/plate_c.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 4K · only a reference for `work/bg.png`  
Drawn from `work/layout1.png`, [`art/clerk_sheet.png`](art/clerk_sheet.png).  

> Finish this drawing. The first reference picture is our approved close-up of the clerk, turned and moved into its final framing; a flat grey wedge along the right edge is still empty. Redraw it as one complete, perfectly finished vertical 9:16 frame at the highest level of detail: exactly the same framing, the same size and position of the head, the same tilt, the same face, the same expression, the same eyes, the same hair, the same light. Do not re-centre or straighten her. The eye on the right side of the picture stays where it is, straight above the point of her chin. Fill the empty wedge with the rest of her hair, the low bun, her shoulder and the teal wooden wall.
>
> Improve only the finish: crisp fine ink lines, separate delicate lashes, irises teal blue-green with fine radial ink strokes, dark outer ring and small round black pupils, both irises looking straight into the lens, a thin shining line of wetness gathered on both lower lids, soft pink at the inner corners of the eyes. Lips barely parted, brows a little knitted. No tears on the cheeks. The skin from the right-hand eye straight down to the chin stays clean, without hair or marks. The window on the left and the wooden wall on the right stand upright. The second reference picture is the character sheet. No text.
>
> `STYLE`

**`work/bg.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 2K  
Drawn from `work/plate_c.png`, [`art/bg_office.png`](art/bg_office.png).  

> The same painted background as in the reference picture, but with the woman completely removed: an empty corner of the seaside station office. On the left a tall wooden window standing upright, lit gold by the low sun, with a deep blue sky, huge peach and pink clouds, a glittering teal sea, green hills and tiled roofs beyond the glass. In the middle and on the right an old teal-painted plank wall, paint flaking to orange wood, planks standing exactly vertical, long diagonal bars of amber sunlight and violet shadow of the window frame falling across the planks. Nobody in the picture, no hair, no figure, no furniture in front. Simple large shapes, luminous and bright, so that a face in front of it stays the subject. Vertical 9:16. No text.
>
> Style: background painting for a late-night Japanese TV horror anime, richly painted gouache with fine dry brush texture and sparse ink lines. Luminous late golden-hour light, saturated amber against teal and violet. Not 3D, not a photo, not glossy, no watermark, no border.

</details>

<details>
<summary><b>shots/s12/d</b>, 13 kept</summary>

**`work/k_b.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 2K  
Drawn from [`art/clerk_sheet.png`](art/clerk_sheet.png), [`art/look/clerk.png`](art/look/clerk.png), [`art/bg_office.png`](art/bg_office.png).  

> The most beautiful close-up of a late-night Japanese TV horror anime. The clerk from the reference sheet, 26, extremely close and frontal, vertical 9:16: the frame cuts through her fringe at the top and through her high navy collar at the bottom, so that her eyes, nose, mouth and chin own the picture. Her head leans gently, about 12 degrees: forehead towards the upper right, chin towards the lower left. The eye on the left of the picture is in full sunlight and is the centre of the composition: its iris lies on the picture's vertical middle line, a little above half height.
>
> She looks straight at us. Teal blue-green irises like stained glass: near-black outline, fine radial ink strokes, small pupil, one crisp pale-gold window highlight, water gathered on the lower lids that catches the light. Upper lashes as sharp clustered black ink wedges, a fine crease above the lid, delicate lower lashes. Thin straight brows, the inner ends lifted in quiet disbelief. Small elegant nose drawn with two strokes. Lips slightly parted, soft muted rose, one ink accent under the lower lip. She is not screaming, not crying yet: she has understood, and she is holding perfectly still.
>
> Low golden-hour sun from a window on the left: the left part of the face glows warm peach-gold, with an exact hard-edged cel shadow in clear violet-rose on the right part, delicate cross-hatching inside the shadow. Gold rim light on the left hair and cheek. Black hair with violet sheen and scratchy ink strands, blunt fringe ending above the eyes; eyes, nose, cheeks and mouth are free of hair. Two or three long loose strands beside the jaw.
>
> Behind her only soft painted shapes: amber window glow left, violet-brown shelves, teal boards right. No text, no poster, no other faces, no tears on the cheeks, no lines or cracks on the face.
>
> `STYLE`

**`work/k_a.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 2K  
Drawn from [`art/clerk_sheet.png`](art/clerk_sheet.png), [`art/look/clerk.png`](art/look/clerk.png), [`art/bg_office.png`](art/bg_office.png).  

> One finished frame of a hand-drawn TV anime: a very close frontal portrait of the young woman clerk from the reference sheet (same face, same teal blue-green eyes, same blunt black fringe, same low bun, navy high collar with a white piping edge, vermilion neckerchief just visible at the bottom edge). Vertical 9:16.
>
> Framing: her face fills the picture, from the top of the fringe to the collar. She faces us directly, both eyes fully visible, but her head is tilted about 12 degrees so that her chin points a little to the LEFT side of the picture and the top of her head leans to the RIGHT side. Because of that tilt the iris of the eye on the left side of the picture sits exactly on the vertical centre line of the picture, about 42 percent down from the top, and her chin is also close to that centre line. Both irises are large, about 100 pixels wide, perfectly round, and drawn with extreme care: dark teal rim, fine radiating ink lines, small sharp pupil, one clean amber window reflection.
>
> Expression: she has just seen something impossible happen to her own hand and has gone completely quiet. Eyes open wide and looking straight into the lens, wet along the lower lids but no tear has fallen. Inner ends of the thin brows drawn up slightly. Lips parted a few millimetres, dry, as if she had stopped in the middle of a breath. Restrained, dignified, heartbreaking, beautiful. An adult of 26.
>
> Light: low golden sun from the window on the LEFT. The left side of her face is warm luminous peach and gold with a glowing rim along the cheek and hair, the right side falls into clear cool violet shadow with fine hatching at the temple, beside the nose and under the lip. A thin gold edge on the lower lashes. Skin clean and pale, no blemishes, no blush marks.
>
> Hair: heavy black fringe with ink strands and gold rim light on the left; the fringe is parted just enough that both eyes and the skin around them are completely clear, no hair crossing the eyes, nose or mouth. A few long loose strands hang outside the cheeks.
>
> Background: behind her, soft and simple, the office in golden hour: glowing amber window light on the left, dark violet wood shelves in the middle, teal painted boards on the right, loosely painted in gouache, no readable text, no other people, no poster.
>
> `STYLE`

**`work/m_b.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 2K  
Drawn from `work/guide2.png`, `work/k_b.png`, [`art/clerk_sheet.png`](art/clerk_sheet.png), [`art/look/clerk.png`](art/look/clerk.png).  

> The first reference is a rough layout with grey empty corners. Paint over it as one finished, full-frame 9:16 picture, the most beautiful portrait of a late-night Japanese TV horror anime. Keep the layout EXACTLY: the head leans the same way (chin towards the lower left, crown towards the upper right), the same size, and both irises, the nose, the mouth, the chin and the jaw stay at exactly the same places in the picture. Fill the grey corners so that the room behind her is upright and level: window with glowing amber evening light on the left, dark violet wood shelves behind, teal painted boards on the right, all softly and loosely painted, no text, no poster, no other people. Her shoulders and navy high collar with white piping, two brass buttons and vermilion neckerchief stay level at the bottom.
>
> The second reference gives the light: low golden sun from the window on the left, the left part of her face glowing warm peach-gold, a clean hard-edged cel shadow in clear violet-rose falling across the right part of the face from the brow along the nose to the chin, delicate hatching at its edge, gold rim light on the left hair and cheek.
>
> The third reference is her: the same woman of 26, the same calm, slender face, small nose, small muted-rose mouth, blunt black fringe, low bun, teal blue-green eyes.
>
> Eyes, drawn with extreme care: round irises, dark teal rim, fine even radiating ink lines, small sharp black pupil exactly in the centre, one clean pale-gold window highlight high on the left of each iris, a thin bright line of water along the lower lid, not spilling. Upper lashes as crisp black ink wedges, delicate lower lashes. She looks straight into the lens. Inner ends of the brows lifted a little. Lips barely parted. Her look is wide awake, tender and terribly sad, as if she were saying goodbye without a word.
>
> Skin perfectly clean: no hair strands across the eyes, cheeks, nose, mouth, chin or neck; the fringe ends above the eyes. Loose strands only outside the face, against the room. No tears on the cheeks, no lines or cracks on the face.
>
> `STYLE`

**`work/bg.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 2K  
Drawn from `work/plate.png`, [`art/bg_office.png`](art/bg_office.png).  

> Background painting for an animation: redraw the first reference picture WITHOUT the woman. The camera, the room, the window on the left, the ivy, the shelf with the books and boxes, the amber light, the violet shadows, the teal painted boards on the right stay exactly where they are, same size, same position, same colours and brushwork, pixel for pixel. Where she was, the room simply continues behind: dark violet wood shelves with softly painted books, boxes and a hat in warm dim light, the window frame and its sill going down on the left, and the teal boards on the right. Empty room, nobody in it, no hair, no figure, no poster, no writing. Loose, soft gouache, slightly out of focus, luminous golden hour.
>
> `STYLE`

**`work/e0.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 2K  
Drawn from `work/plate.png`, [`art/clerk_sheet.png`](art/clerk_sheet.png).  

> This is an animation drawing: redraw the first reference picture EXACTLY as it is, same framing, same size, same position of every line: hair, every strand, fringe, brows, nose, mouth, jaw, ears, collar, buttons, neckerchief, background, colours, light and shadow shapes all stay identical, pixel for pixel. Only the eyes change: refine both eyes, keeping the lids, lashes, iris size, iris position and gaze into the lens exactly where they are. In each iris the reflection becomes one small clean pale-gold window: a slightly slanted rectangle made of four little panes divided by a thin dark cross, upper left of the pupil (not a heart, not a flower). The irises are deep teal blue-green with a near-black rim and very fine even radial ink lines, a soft lighter teal crescent low in the iris, a crisp round black pupil in the centre. Along each lower lid lies a smooth, thin, continuous line of clear water with two or three tiny bright glints, like a brimming edge, instead of beads. The whites are pale warm on the lit side and pale violet in shadow, with a soft shadow under the upper lid.
>
> `STYLE`

**`work/e4.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 2K  
Drawn from `work/e0.png`, [`art/clerk_sheet.png`](art/clerk_sheet.png).  

> This is an animation drawing: redraw the first reference picture EXACTLY as it is, same framing, same size, same position of every line: hair, every strand, fringe, nose, jaw, ears, collar, buttons, neckerchief, background, colours, light and shadow shapes all stay identical, pixel for pixel. Only her expression changes, very slightly, to a quiet goodbye: the inner ends of both brows are drawn up a little more, with one tiny ink crease between them; both upper lids are a little lower, softer and tired, still looking straight into the lens, irises in exactly the same place with the same teal blue-green colour and the same little four-pane pale-gold window reflection, the pupils shrunk to small sharp points; the lips have closed softly, one calm thin ink line, the corners held very still. The lower lids are plain: one clean ink line, a narrow pale lid rim, delicate lower lashes, completely dry, no beads, no bubbles, no chain, no drops, no wet highlights. No tears.
>
> `STYLE`

**`key.png` (made from `work/key.png`)** · picture, GPT Image 2.6 Sunburst, 9:16, 2K  
Drawn from `work/plate.png`, [`art/clerk_sheet.png`](art/clerk_sheet.png).  

> Compositing plate: redraw the first reference picture EXACTLY as it is, the woman in the same framing, same size, same position of every line and every single loose hair strand, same colours and light on her. Only the background is replaced: everything behind her (window, ivy, shelf, books, boxes, wooden wall, teal boards) becomes one completely flat, uniform, pure bright green, hex 00FF00, with no texture, no shadow and no gradient. Between the loose strands of hair the same flat green shows. No green light on her skin, hair or uniform. The edges of the hair stay crisp ink drawing.

**`work/e0b.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 2K  
Drawn from `work/e0.png`, [`art/clerk_sheet.png`](art/clerk_sheet.png).  

> This is an animation drawing: redraw the first reference picture EXACTLY as it is, same framing, same size, same position of every line: hair, every strand, fringe, nose, jaw, ears, collar, buttons, neckerchief, background, colours, light and shadow shapes all stay identical, pixel for pixel. Only one thing changes: the row of small wet beads along both lower lids is removed. The lower lids are plain: one clean ink line, a narrow pale lid rim, delicate lower lashes, completely dry, no beads, no bubbles, no chain, no drops, no wet highlights. Irises, pupils, window reflections, whites, upper lids, lashes, brows and mouth stay exactly as they are.
>
> `STYLE`

**`work/e2.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 2K  
Drawn from `work/e0.png`, [`art/clerk_sheet.png`](art/clerk_sheet.png).  

> This is an animation drawing: redraw the first reference picture EXACTLY as it is, same framing, same size, same position of every line: hair, every strand, fringe, nose, jaw, ears, collar, buttons, neckerchief, background, colours, light and shadow shapes all stay identical, pixel for pixel. Only the eyes change: the in-between drawing of a slow blink. Both upper lids have come down so far that only the lower third of each iris is still visible beneath the thick black upper lashes; the irises themselves have not moved at all and look into the lens. Smooth lid skin with one fine fold line above, lit warm gold on the left eye and violet-rose on the right eye. The lower lids are plain: one clean ink line, a narrow pale lid rim, delicate lower lashes, completely dry, no beads, no bubbles, no chain, no drops, no wet highlights. Brows and mouth stay as they are.
>
> `STYLE`

**`work/e3b.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 2K  
Drawn from `work/e0.png`, [`art/clerk_sheet.png`](art/clerk_sheet.png).  

> This is an animation drawing: redraw the first reference picture EXACTLY as it is, same framing, same size, same position of every line: hair, every strand, fringe, nose, jaw, ears, collar, buttons, neckerchief, background, colours, light and shadow shapes all stay identical, pixel for pixel. Only the eyes change: both eyes are gently and completely CLOSED, in the middle of a slow blink. Smooth softly curved upper lids with one fine fold line above, warm peach-gold on the left eye, violet-rose on the right eye. The thick black upper lashes lie along the closed line as crisp downward ink wedges, exactly where the lower lid edge was. The lash line is plain solid black ink, completely dry: no beads, no bubbles, no chain, no drops, no highlights on it. Brows and mouth stay as they are.
>
> `STYLE`

**`work/e1.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 2K  
Drawn from `work/e0.png`, [`art/clerk_sheet.png`](art/clerk_sheet.png).  

> This is an animation drawing: redraw the first reference picture EXACTLY as it is, same framing, same size, same position of every line: hair, every strand, fringe, nose, jaw, ears, collar, buttons, neckerchief, background, colours, light and shadow shapes all stay identical, pixel for pixel. Only the eyes change: she now looks DOWN at her own hand, which is somewhere below the right edge of the picture. Both upper lids are lowered by almost half, their thick black lashes lower with them; both irises have moved down and a little to the right, the lower part of each iris hidden by the lower lid, the same teal blue-green irises with the same little four-pane pale-gold window reflection. The skin of the lowered lids is smooth, with one fine fold line. The lower lids are plain: one clean ink line, a narrow pale lid rim, delicate lower lashes, completely dry, no beads, no bubbles, no chain, no drops, no wet highlights. Brows and mouth stay as they are.
>
> `STYLE`

**`work/e5.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 2K  
Drawn from `work/e0b.png`, [`art/clerk_sheet.png`](art/clerk_sheet.png).  

> This is an animation drawing: redraw the first reference picture EXACTLY as it is, same framing, same size, same position of every line: hair, every strand, fringe, nose, jaw, ears, collar, buttons, neckerchief, background, colours, light and shadow shapes all stay identical, pixel for pixel. Only the eyes and brows change, very slightly: she feels something pass through her. Both upper lids are lifted a few millimetres so that a thin strip of white shows above each iris; the irises stay exactly the same size and in exactly the same place, looking into the lens, same teal blue-green colour, same little four-pane pale-gold window reflection; the pupils have shrunk to tiny sharp black points. The brows are raised a hair. Restrained, not a scream. The lower lids are plain: one clean ink line, a narrow pale lid rim, delicate lower lashes, completely dry, no beads, no bubbles, no chain, no drops, no wet highlights. Mouth stays as it is.
>
> `STYLE`

**`work/e1b.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 2K  
Drawn from `work/e0b.png`, [`art/clerk_sheet.png`](art/clerk_sheet.png).  

> This is an animation drawing: redraw the first reference picture EXACTLY as it is, same framing, same size, same position of every line: hair, every strand, fringe, nose, jaw, ears, collar, buttons, neckerchief, background, colours, light and shadow shapes all stay identical, pixel for pixel. Only the eyes change: the in-between drawing as her gaze rises from her hand to the lens. The upper lids are lowered by about a quarter, a little of the top of each iris hidden by them; both irises sit just a little lower and a little further right than in the reference, the same size, the same teal blue-green colour, the same little four-pane pale-gold window reflection. One fine fold line above each lid. The lower lids are plain: one clean ink line, a narrow pale lid rim, delicate lower lashes, completely dry, no beads, no bubbles, no chain, no drops, no wet highlights. Brows and mouth stay as they are.
>
> `STYLE`

</details>

<details>
<summary><b>shots/s16/b</b>, 4 kept</summary>

**`work/letters1.png`** · picture, GPT Image 2.6 Sunburst, 16:9, 2K  
Drawn from `work/ref_tag_hook.png`, `work/ref_tag_navy.png`.  

> Only handwriting: one single word, FOLDED, written in black ink on completely plain flat pure white. Capital letters, spelled F, O, L, D, E, D, on one level line, very large, filling 88 percent of the picture width. It is written by the same hand with the same pen as the words on the paper tag in the references: quick, slanted to the right, thin elegant personal pen strokes with thick and thin, slightly uneven, letters not quite the same size, a tiny dry-ink skip here and there. A little heavier than in the references so that it reads as a film title. Solid black ink, crisp edges. Nothing else: no paper texture, no tag, no lines, no underline, no full stop, no shadow, no other marks.

**`work/tag_front.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 2K  
Drawn from `work/ref_tag_navy.png`, `work/ref_tag_hook.png`.  

> One old blank paper luggage tag, the very same kind of tag as in the references, alone on a completely flat pure black background. Seen perfectly straight on, no perspective, no rotation: its sides are exactly vertical, its top and bottom exactly horizontal. Portrait tag, taller than wide (about 5 wide to 7 tall), all four corners clipped at the same 45 degree angle, filling 86 percent of the picture width, centred. One small brass eyelet near the middle of the top edge, its hole showing black. No string.
>
> The paper is completely blank: no writing at all, no lines, no printing, no crease, no fold. Warm pale cream paper painted in gouache, long hair-thin fibres, faint tide marks, small flecks, worn and slightly nicked edges, a scratchy black ink contour line with strong line-weight variation, a little fine hatching along the borders. Flat even warm light over the whole tag, no cast shadow, no light bands, no vignette.
>
> `STYLE`

**`work/twine.png`** · picture, GPT Image 2.6 Sunburst, 1:1, 2K, clear background  
Drawn from `work/ref_twine.png`.  

> Only the string from the reference, nothing else: a short doubled loop of cream cotton twine going straight up into one small tight knot, and from the knot two loose cut ends that curl freely, one up to the left, one up to the right, ending in little frayed tips. Exactly the drawing of the reference: twisted cotton strands, scratchy black ink contour with strong line-weight variation, fine hatched ink between the twists, flat two-tone cel colour, warm cream in the light, violet-brown in the shade. The bottom of the picture shows the rounded bottom end of the doubled loop, complete. The string is large, centred, nothing cropped. No tag, no eyelet, no paper, no shadow on the ground, no glow, no other object. Clear transparent background.
>
> `STYLE`

**`work/tag_back.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 2K, clear background  
Drawn from `work/v_tag_front.png`, `work/ref_tag_hook.png`.  

> The plain back of the very same paper luggage tag as in the first reference: exactly the same outline, the same size, the same place in the picture, the same clipped corners, the eyelet in the same place. Seen perfectly straight on, no perspective, no rotation, alone on a completely flat pure black background.
>
> This is its reverse side: a slightly rougher, slightly yellower cream paper with long hair-thin fibres, soft uneven tide marks, a few dry-brush strokes, small flecks; the back of the brass eyelet is a flatter, thinner crimped ring, its hole showing black. Completely blank: no writing at all, no lines, no printing, no crease, no fold, no string. Scratchy black ink contour line with strong line-weight variation, a little fine hatching along the borders. Flat even warm light over the whole tag, no cast shadow, no light bands, no vignette.
>
> `STYLE`

</details>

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

**`cels/front_07_eh.png` (made from `raw/front_07_eh.png`)** · picture, GPT Image 2.6 Sunburst, 3:4, 2K, clear background  
Drawn from `raw/front_00.png`, [`art/clerk_sheet.png`](art/clerk_sheet.png).  

> Exactly the same drawing as the FIRST reference image, an animation cel of the same adult woman on a fully transparent background: `TEXT 1` `TEXT 2` she breathes a small startled Japanese 'eh...?': eyes open wide, whole irises visible with a thin line of white above and below, pupils half their size, brows raised, small mouth open in a flat narrow oval about as wide as her closed lips, dark violet inside, upper teeth just hinted. Nothing at all behind her: no room, no glow, no shadow. Restrained, elegant, precise anatomy, both eyes matching. No blood, no text.
>
> `STYLE`

**`cels/tq_05_dread.png` (made from `raw/tq_05_dread.png`)** · picture, GPT Image 2.6 Sunburst, 3:4, 2K, clear background  
Drawn from `raw/tq_00.png`, [`art/clerk_sheet.png`](art/clerk_sheet.png).  

> Exactly the same drawing as the FIRST reference image, an animation cel of the same adult woman on a fully transparent background: `TEXT 1` `TEXT 2` she sees something impossible in the sky outside, up and to the left: eyes wide, whole irises visible and turned slightly up and left with a bright amber window glint in each, pupils small, brows lifted, lips parted, breath stopped. Nothing at all behind her: no room, no glow, no shadow. Restrained, elegant, precise anatomy, both eyes matching. No blood, no text.
>
> `STYLE`

**`cels/front_05_notice.png` (made from `raw/front_05_notice.png`)** · picture, GPT Image 2.6 Sunburst, 3:4, 2K, clear background  
Drawn from `raw/front_00.png`, [`art/clerk_sheet.png`](art/clerk_sheet.png).  

> Exactly the same drawing as the FIRST reference image, an animation cel of the same adult woman on a fully transparent background: `TEXT 1` `TEXT 2` she has just recognised something: she looks straight into the camera, upper lids raised a little so the whole iris is visible, pupils slightly smaller, inner ends of the brows lifted by a hair, lips just parted with a thin dark gap. Nothing at all behind her: no room, no glow, no shadow. Restrained, elegant, precise anatomy, both eyes matching. No blood, no text.
>
> `STYLE`

**`cels/front_03_half.png` (made from `raw/front_03_half.png`)** · picture, GPT Image 2.6 Sunburst, 3:4, 2K, clear background  
Drawn from `raw/front_00.png`, [`art/clerk_sheet.png`](art/clerk_sheet.png).  

> Exactly the same drawing as the FIRST reference image, an animation cel of the same adult woman on a fully transparent background: `TEXT 1` `TEXT 2` the middle drawing of a slow blink: upper lids have come down so that only the lowest third of each iris is still visible as a narrow teal sliver under the thick lash line, lid skin drawn smooth above it, brows and lips unchanged. Nothing at all behind her: no room, no glow, no shadow. Restrained, elegant, precise anatomy, both eyes matching. No blood, no text.
>
> `STYLE`

**`cels/front_06_glance.png` (made from `raw/front_06_glance.png`)** · picture, GPT Image 2.6 Sunburst, 3:4, 2K, clear background  
Drawn from `raw/front_00.png`, [`art/clerk_sheet.png`](art/clerk_sheet.png).  

> Exactly the same drawing as the FIRST reference image, an animation cel of the same adult woman on a fully transparent background: `TEXT 1` `TEXT 2` head still, only the eyes glance sideways to the LEFT edge of the picture, toward the window: both irises moved to the left corners of the eyes with white visible on the right side of each, lids a little raised, brows drawn together in unease with one tiny ink crease between them, lips pressed closed. Nothing at all behind her: no room, no glow, no shadow. Restrained, elegant, precise anatomy, both eyes matching. No blood, no text.
>
> `STYLE`

**`cels/tq_06_fright.png` (made from `raw/tq_06_fright.png`)** · picture, GPT Image 2.6 Sunburst, 3:4, 2K, clear background  
Drawn from `raw/tq_00.png`, [`art/clerk_sheet.png`](art/clerk_sheet.png).  

> Exactly the same drawing as the FIRST reference image, an animation cel of the same adult woman on a fully transparent background: `TEXT 1` `TEXT 2` the peak of silent terror, no scream: eyes open as wide as they can go, white all around, irises shrunk to about half their normal size, pupils a single tiny black POINT, dense nervous ink hatching under the eyes, brows high and drawn together, mouth open a little in a small still dark shape. Nothing at all behind her: no room, no glow, no shadow. Restrained, elegant, precise anatomy, both eyes matching. No blood, no text.
>
> `STYLE`

**`cels/tq_03_tous.png` (made from `raw/tq_03_tous.png`)** · picture, GPT Image 2.6 Sunburst, 3:4, 2K, clear background  
Drawn from `raw/tq_00.png`, [`art/clerk_sheet.png`](art/clerk_sheet.png).  

> Exactly the same drawing as the FIRST reference image, an animation cel of the same adult woman on a fully transparent background: `TEXT 1` `TEXT 2` head still, only the eyes turn: both irises and pupils have moved to the RIGHT so that she looks straight at US, into the camera, out of the corners of her eyes, white visible on the left side of each iris, lids calm, lips closed. Nothing at all behind her: no room, no glow, no shadow. Restrained, elegant, precise anatomy, both eyes matching. No blood, no text.
>
> `STYLE`

**`cels/front_08_wide.png` (made from `raw/front_08_wide.png`)** · picture, GPT Image 2.6 Sunburst, 3:4, 2K, clear background  
Drawn from `raw/front_00.png`, [`art/clerk_sheet.png`](art/clerk_sheet.png).  

> Exactly the same drawing as the FIRST reference image, an animation cel of the same adult woman on a fully transparent background: `TEXT 1` `TEXT 2` eyes stretched wide open in dawning fear, staring straight into the camera: white visible all around the irises, irises a little smaller, pupils shrunk to small dots, lids drawn with thin tense ink lines and extra fine hatching below, brows lifted and tense, lips parted slightly, breath held. Nothing at all behind her: no room, no glow, no shadow. Restrained, elegant, precise anatomy, both eyes matching. No blood, no text.
>
> `STYLE`

**`cels/front_10_panic.png` (made from `raw/front_10_panic.png`)** · picture, GPT Image 2.6 Sunburst, 3:4, 2K, clear background  
Drawn from `raw/front_00.png`, [`art/clerk_sheet.png`](art/clerk_sheet.png).  

> Exactly the same drawing as the FIRST reference image, an animation cel of the same adult woman on a fully transparent background: `TEXT 1` `TEXT 2` frantic concentration: she is trying to do something with her hands very fast and failing; wide eyes looking DOWN at the counter just below the picture, small pupils, brows steeply knotted upward in the middle, clenched upper and lower teeth visible between tight parted lips, two small beads of sweat on temple and cheek drawn as clean ink cel shapes. Nothing at all behind her: no room, no glow, no shadow. Restrained, elegant, precise anatomy, both eyes matching. No blood, no text.
>
> `STYLE`

**`cels/front_04_shut.png` (made from `raw/front_04_shut.png`)** · picture, GPT Image 2.6 Sunburst, 3:4, 2K, clear background  
Drawn from `raw/front_00.png`, [`art/clerk_sheet.png`](art/clerk_sheet.png).  

> Exactly the same drawing as the FIRST reference image, an animation cel of the same adult woman on a fully transparent background: `TEXT 1` `TEXT 2` both eyes gently CLOSED: smooth pale upper lids fully down, one thick dark downward-curved lash line per eye with fine lashes, a thin lid fold line above, brows and closed lips unchanged and calm. Nothing at all behind her: no room, no glow, no shadow. Restrained, elegant, precise anatomy, both eyes matching. No blood, no text.
>
> `STYLE`

**`cels/tq_02_down.png` (made from `raw/tq_02_down.png`)** · picture, GPT Image 2.6 Sunburst, 3:4, 2K, clear background  
Drawn from `raw/tq_00.png`, [`art/clerk_sheet.png`](art/clerk_sheet.png).  

> Exactly the same drawing as the FIRST reference image, an animation cel of the same adult woman on a fully transparent background: `TEXT 1` `TEXT 2` both eyes look down at something small on the counter below left: upper lids lowered more than half way with thick dark lash lines, irises low and partly covered by the lids, brows relaxed, lips closed. Nothing at all behind her: no room, no glow, no shadow. Restrained, elegant, precise anatomy, both eyes matching. No blood, no text.
>
> `STYLE`

**`cels/front_12_smile.png` (made from `raw/front_12_smile.png`)** · picture, GPT Image 2.6 Sunburst, 3:4, 2K, clear background  
Drawn from `raw/front_00.png`, [`art/clerk_sheet.png`](art/clerk_sheet.png).  

> Exactly the same drawing as the FIRST reference image, an animation cel of the same adult woman on a fully transparent background: `TEXT 1` `TEXT 2` her polite customer-service smile, and it is wrong: lips closed and curved up small and perfectly symmetrical, cheeks calm, while the eyes do not smile at all: wide, unblinking, empty, the irises flat teal without any highlight, pupils small dots, looking straight into the camera, brows perfectly relaxed. Nothing at all behind her: no room, no glow, no shadow. Restrained, elegant, precise anatomy, both eyes matching. No blood, no text.
>
> `STYLE`

**`cels/front_09_fright.png` (made from `raw/front_09_fright.png`)** · picture, GPT Image 2.6 Sunburst, 3:4, 2K, clear background  
Drawn from `raw/front_00.png`, [`art/clerk_sheet.png`](art/clerk_sheet.png).  

> Exactly the same drawing as the FIRST reference image, an animation cel of the same adult woman on a fully transparent background: `TEXT 1` `TEXT 2` the peak of silent terror, no scream: eyes open as wide as they can go and round, white all around, irises shrunk to about half their normal diameter and pale teal, pupils shrunk to a single tiny black POINT in the centre, dense nervous ink hatching under the eyes, brows high and drawn together, mouth open a little in a small still dark shape, face a shade paler. Nothing at all behind her: no room, no glow, no shadow. Restrained, elegant, precise anatomy, both eyes matching. No blood, no text.
>
> `STYLE`

**`cels/front_02_down.png` (made from `raw/front_02_down.png`)** · picture, GPT Image 2.6 Sunburst, 3:4, 2K, clear background  
Drawn from `raw/front_00.png`, [`art/clerk_sheet.png`](art/clerk_sheet.png).  

> Exactly the same drawing as the FIRST reference image, an animation cel of the same adult woman on a fully transparent background: `TEXT 1` `TEXT 2` both eyes look straight DOWN at something small lying on a counter just below the picture: upper lids lowered a little more than half way with their dark lash line following, the irises sit low, lower part hidden by the lower lid, pupils looking down, brows relaxed, lips closed. Nothing at all behind her: no room, no glow, no shadow. Restrained, elegant, precise anatomy, both eyes matching. No blood, no text.
>
> `STYLE`

**`cels/tq_04_shut.png` (made from `raw/tq_04_shut.png`)** · picture, GPT Image 2.6 Sunburst, 3:4, 2K, clear background  
Drawn from `raw/tq_00.png`, [`art/clerk_sheet.png`](art/clerk_sheet.png).  

> Exactly the same drawing as the FIRST reference image, an animation cel of the same adult woman on a fully transparent background: `TEXT 1` `TEXT 2` both eyes gently CLOSED: smooth pale lids fully down, one thick dark downward-curved lash line per eye with fine lashes, a thin lid fold above, brows and lips unchanged and calm. Nothing at all behind her: no room, no glow, no shadow. Restrained, elegant, precise anatomy, both eyes matching. No blood, no text.
>
> `STYLE`

**`cels/front_11_tear.png` (made from `raw/front_11_tear.png`)** · picture, GPT Image 2.6 Sunburst, 3:4, 2K, clear background  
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

**`cels/front_13_fright_hair.png` (made from `raw/front_13_fright_hair.png`)** · picture, GPT Image 2.6 Sunburst, 3:4, 2K, clear background  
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
<summary><b>art/lib/eyes</b>, 11 kept</summary>

Text that several prompts here share:

> `TEXT 1` Framing, exact, identical to the first reference image (use it ONLY for framing, drawing style and light, not for the person): the centre of the iris sits in the exact centre of the frame width and at 45 % of its height. The eye, corner to corner, spans 76 % of the frame width and lies perfectly horizontal, seen frontal and level. The outer corner is on the left and has NO pink tear duct, just a clean pointed corner; the inner corner with one small pink tear duct is on the right.
>
> `TEXT 2` Iris drawn with dozens of fine radial ink strokes, darker ring at the edge, round black pupil of medium size in the exact centre of the iris, one small clean warm highlight at the upper left. The eye looks straight into the camera, quiet and polite, a little too still.
>
> `TEXT 3` low amber sun from the left, a clean-edged band of saturated gold over the outer part of the lid, temple and cheek; cool violet flat shadow shapes on the nose side. Bright, luminous, saturated picture. Flat cel colour with fine paper grain and ink hatching, not airbrushed. No text, no letters, no symbols, no hands, no second eye, no tears.

**`her_calm_open.png` (made from `work/her_calm_open.png`)** · picture, GPT Image 2.6 Sunburst, 9:16, 2K  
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

**`his_flat_open.png` (made from `work/his_flat_open.png`)** · picture, GPT Image 2.6 Sunburst, 9:16, 2K  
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

**`her_wide_open.png` (made from `work/her_wide_open.png`)** · picture, GPT Image 2.6 Sunburst, 9:16, 2K  
Drawn from `work/her_calm_open.png`, `work/ref/clerk_wide.png`, [`art/clerk_sheet.png`](art/clerk_sheet.png).  

> Redraw the first reference image as the next key drawing of the same animation cut: exactly the same frame, same size, same position, same hair, same eyebrow place, same skin, same light, same corners of the eye. Only the eye itself changes: it is now WIDE open in silent terror. The upper lid is pulled up high, showing clean white all the way round the iris, above and below it. The iris has kept its centre in exactly the same place and is a little smaller, about 75 % of its old width, a complete circle; the pupil has shrunk to a tiny hard black point in its exact centre. Iris still teal blue-green with dozens of fine radial ink strokes and a dark ring, same small window-shaped highlight at the upper left. The lid fold is stretched thin, upper lashes stand up and separate, a few very fine red-violet ink lines at the inner corner of the white, thin tension lines under the lower lid. The second reference shows her expression and how the white looks. She looks straight into the camera. No tears, no text, no second eye.
>
> `STYLE`

**`straw_open.png` (made from `work/straw_open.png`)** · picture, GPT Image 2.6 Sunburst, 9:16, 2K  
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

**`suit_open.png` (made from `work/suit_open.png`)** · picture, GPT Image 2.6 Sunburst, 9:16, 2K  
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

**`old_open.png` (made from `work/old_open.png`)** · picture, GPT Image 2.6 Sunburst, 9:16, 2K  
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

**`girl_open.png` (made from `work/girl_open.png`)** · picture, GPT Image 2.6 Sunburst, 9:16, 2K  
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

**`his_window_open.png` (made from `work/his_window_open.png`)** · picture, GPT Image 2.6 Sunburst, 9:16, 2K  
Drawn from `work/his_flat_open.png`, [`art/man_sheet.png`](art/man_sheet.png).  

> Redraw the first reference image as the next key drawing of the same animation cut: exactly the same frame, same size, same position, same spectacle rim, same glare band, same hair, eyebrow, nose, same two creases, same light, same corners and lids of the eye. Only the iris moves: the eye has rolled as far as it can to the LEFT, towards a window outside the frame. The whole grey iris with its pupil now sits against the left (outer) corner of the white, its left edge just hidden behind the outer lids; the rest of the eyeball to the right is empty clean white with three very fine violet-red ink lines. The lids are open just as wide, the lower lid a little more tense. The pupil is smaller, a small hard black dot. The outer (left) corner of the eye is a clean pointed corner with NO pink tear duct; only the inner right corner has one. The iris still has dozens of fine radial ink strokes and a dark ring. The skin stays a flat printed sheet of paper. No text, no second eye.
>
> `STYLE`

**`cook_open.png` (made from `work/cook_open.png`)** · picture, GPT Image 2.6 Sunburst, 9:16, 2K  
Drawn from `work/her_calm_open.png`, `work/ref/c6_cook.png`, [`art/bg_platform.png`](art/bg_platform.png).  

> Extreme close-up of ONE eye, vertical frame. The person is the cook of the second reference image: about 50, broad face, white cook's cap, close-cropped black hair.
>
> `TEXT 1` Only this one eye is in the frame. The right edge of the frame is the start of the bridge of the nose.
>
> His eye is open, small and narrow with a heavy smooth monolid and no visible lid fold, puffy below, thick short blunt black eyebrow, very short lashes. Iris almost black, warm dark brown only in the sunlit part, so that the pupil is still just visible. Across the top edge of the frame: the clean white cotton band of the cap with its stitched seam and a few cropped black hairs under it. Below: broad full cheek with three tiny beads of sweat catching gold light.
>
> `TEXT 2`
>
> Light: `TEXT 3`
>
> `STYLE`

**`post_open.png` (made from `work/post_open.png`)** · picture, GPT Image 2.6 Sunburst, 9:16, 2K  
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
Drawn from `work/ref/corner_three.png`, `work/his_window_shut_c.png` (no longer in the folder).  

> The first reference image is a sheet of three panels stacked edge to edge, each a very close crop of the OUTER (left) corner of the same drawn eye: open in the top panel, half shut in the middle, shut in the bottom panel. A thin wire spectacle rim runs down the left side and one straight vertical fold crease runs down the right part of each panel.
>
> Redraw the sheet with everything at exactly the same size, place, colour and ink line, and correct one anatomical mistake only: at the outer corner there must be NO pink tear duct, no pink fleshy bead and no loop. The upper lid line and the lower lid line simply run together into one clean, sharp, dark ink point, and the clean cream-white of the eyeball with its violet hatching continues right into that point (top and middle panels). In the bottom panel the single lash line just tapers to a sharp point at the left. Everything else unchanged: rim, crease, hatching, lashes, gold light, paper grain. No text, no border, no gutter.
>
> `STYLE`

</details>

<details>
<summary><b>art/lib/hair</b>, 2 kept</summary>

**`look_clean.png` (made from `raw/clean_look.png`)** · picture, GPT Image 2.6 Sunburst, 9:16, 2K  
Drawn from [`art/look/clerk.png`](art/look/clerk.png), [`art/clerk_sheet.png`](art/clerk_sheet.png).  

> Exactly the same frame as the first reference image, pixel for pixel: same camera, same crop, same woman, same tilted head, same face, same teal eyes, same uniform, neckerchief, bell, counter, shelves, poster, window and light. Only ONE thing changes: every thin loose flyaway strand of hair is gone. Her hair is now neatly combed and pinned: the full mass of black hair with its golden rim light on the left keeps exactly the same silhouette and the blunt fringe is unchanged, but no single stray hairs float outside the silhouette, none hang down over her cheek, ear, neck, collar, shoulders or jacket, none cross the shelves or the wall behind her. Where strands used to be, the uniform, collar, neck, ear, shelves and wall are painted in cleanly, continuing the same ink lines and colours.
>
> `STYLE`

**`front_clean.png` (made from `raw/clean_front.png`)** · picture, GPT Image 2.6 Sunburst, 3:4, 2K, clear background  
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

**`L01_rest.png` (made from `raw/L01_rest.png`)** · picture, GPT Image 2.6 Sunburst, 9:16, 2K, clear background  
Drawn from [`art/clerk_sheet.png`](art/clerk_sheet.png), [`art/look/clerk.png`](art/look/clerk.png).  

> `TEXT 1` Her LEFT hand. `TEXT 2` Pose: the hand rests lightly, palm down on an invisible table, relaxed, fingers gently spread and softly curved, a quiet careful hand. A thin vermilion red cord is tied round this wrist, just past the cuff, with one small bow knot and two short loose ends, exactly like the wrist drawing at the bottom of the character sheet. `TEXT 3` Snug navy blue wool uniform sleeve with a plain narrow turned cuff, no buttons, no stripes. `TEXT 4` `STYLE` For this cut-out the background is left completely empty and transparent.

**`M01_open.png` (made from `raw/M01_open.png`)** · picture, GPT Image 2.6 Sunburst, 9:16, 2K, clear background  
Drawn from [`art/man_flat.png`](art/man_flat.png), [`art/man_sheet.png`](art/man_sheet.png).  

> `TEXT 1` His LEFT hand, PALM side to us, seen straight on: forearm enters from the BOTTOM edge, fingers point straight UP, fingers straight and slightly apart, thumb on the LEFT side of the picture, held a little away from the palm. Drawn palm lines, no nails visible because this is the palm side. Sleeve at the bottom. `TEXT 5` `TEXT 4` `STYLE` For this cut-out the background is left completely empty and transparent.

**`L04_press.png` (made from `raw/L04_press.png`)** · picture, GPT Image 2.6 Sunburst, 9:16, 2K, clear background  
Drawn from `raw/L01_rest.png`, [`art/clerk_sheet.png`](art/clerk_sheet.png), [`art/look/clerk.png`](art/look/clerk.png).  

> `TEXT 1` The first reference is the finished drawing of the SAME hand from the same set: keep its proportions, skin, sleeve, ink and light exactly, only the pose is new. Her LEFT hand. `TEXT 2` Pose: pressing a crease flat: the four fingers straight, held close together side by side, laid flat and pressing down firmly, first finger joints slightly bent back from the pressure, thumb stretched out to the side. A thin vermilion red cord is tied round this wrist, just past the cuff, with one small bow knot and two short loose ends, exactly like the wrist drawing at the bottom of the character sheet. `TEXT 3` Snug navy blue wool uniform sleeve with a plain narrow turned cuff, no buttons, no stripes. `TEXT 4` `STYLE` For this cut-out the background is left completely empty and transparent.

**`L02_pinch.png` (made from `raw/L02_pinch.png`)** · picture, GPT Image 2.6 Sunburst, 9:16, 2K, clear background  
Drawn from `raw/L01_rest.png`, [`art/clerk_sheet.png`](art/clerk_sheet.png), [`art/look/clerk.png`](art/look/clerk.png).  

> `TEXT 1` The first reference is the finished drawing of the SAME hand from the same set: keep its proportions, skin, sleeve, ink and light exactly, only the pose is new. Her LEFT hand. `TEXT 2` Pose: a precise, careful pinch: the pads of the thumb and the index finger almost touch at their tips, as if holding the edge of one thin sheet between them (nothing is drawn there, leave a hairline gap); middle, ring and little finger relaxed, gently curled in a graceful fan behind. A thin vermilion red cord is tied round this wrist, just past the cuff, with one small bow knot and two short loose ends, exactly like the wrist drawing at the bottom of the character sheet. `TEXT 3` Snug navy blue wool uniform sleeve with a plain narrow turned cuff, no buttons, no stripes. `TEXT 4` `STYLE` For this cut-out the background is left completely empty and transparent.

**`L03_lift.png` (made from `raw/L03_lift.png`)** · picture, GPT Image 2.6 Sunburst, 9:16, 2K, clear background  
Drawn from `raw/L01_rest.png`, [`art/clerk_sheet.png`](art/clerk_sheet.png), [`art/look/clerk.png`](art/look/clerk.png).  

> `TEXT 1` The first reference is the finished drawing of the SAME hand from the same set: keep its proportions, skin, sleeve, ink and light exactly, only the pose is new. Her LEFT hand. `TEXT 2` Pose: the index finger is extended alone, long and straight, its fingertip and nail hooked slightly upward as if lifting the edge of a flap from below; thumb held close beside it, not touching; middle, ring and little finger loosely curled back under the hand. A thin vermilion red cord is tied round this wrist, just past the cuff, with one small bow knot and two short loose ends, exactly like the wrist drawing at the bottom of the character sheet. `TEXT 3` Snug navy blue wool uniform sleeve with a plain narrow turned cuff, no buttons, no stripes. `TEXT 4` `STYLE` For this cut-out the background is left completely empty and transparent.

**`L05_claw.png` (made from `raw/L05_claw.png`)** · picture, GPT Image 2.6 Sunburst, 9:16, 2K, clear background  
Drawn from `raw/L01_rest.png`, [`art/clerk_sheet.png`](art/clerk_sheet.png), [`art/look/clerk.png`](art/look/clerk.png).  

> `TEXT 1` The first reference is the finished drawing of the SAME hand from the same set: keep its proportions, skin, sleeve, ink and light exactly, only the pose is new. Her LEFT hand. `TEXT 2` Pose: frantic and tense: all five fingers spread wide and bent like a rake, fingertips digging down, tendons standing out on the back of the hand, knuckles sharp. Panic, but still an elegant exact hand. A thin vermilion red cord is tied round this wrist, just past the cuff, with one small bow knot and two short loose ends, exactly like the wrist drawing at the bottom of the character sheet. `TEXT 3` Snug navy blue wool uniform sleeve with a plain narrow turned cuff, no buttons, no stripes. `TEXT 4` `STYLE` For this cut-out the background is left completely empty and transparent.

**`L06_raised_back.png` (made from `raw/L06_raised_back.png`)** · picture, GPT Image 2.6 Sunburst, 9:16, 2K, clear background  
Drawn from `raw/L01_rest.png`, [`art/clerk_sheet.png`](art/clerk_sheet.png), [`art/look/clerk.png`](art/look/clerk.png).  

> `TEXT 1` The first reference is the finished drawing of the SAME hand from the same set: keep its proportions, skin, sleeve, ink and light exactly, only the pose is new. Her LEFT arm raised upright: the forearm rises vertically from the BOTTOM edge of the picture, the hand is at the top, fingers pointing UP, relaxed and slightly parted, seen straight on from the BACK of the hand (nails visible), thumb on the RIGHT side of the picture. The navy sleeve has slipped down and covers only the lowest quarter; a long bare stretch of forearm and the whole wrist are clearly visible, wrist straight and in the middle of the picture. `TEXT 6` `TEXT 3` Snug navy blue wool uniform sleeve with a plain narrow turned cuff, no buttons, no stripes. `TEXT 4` `STYLE` For this cut-out the background is left completely empty and transparent.

**`L08_caught.png` (made from `raw/L08_caught.png`)** · picture, GPT Image 2.6 Sunburst, 9:16, 2K, clear background  
Drawn from `raw/L01_rest.png`, [`art/clerk_sheet.png`](art/clerk_sheet.png), [`art/look/clerk.png`](art/look/clerk.png).  

> `TEXT 1` The first reference is the finished drawing of the SAME hand from the same set: keep its proportions, skin, sleeve, ink and light exactly, only the pose is new. Her LEFT hand, caught and pulling back in shock. `TEXT 2` Pose: all fingers splayed wide apart and stiff, bent slightly backwards, wrist held rigid. The sleeve is pushed far up the arm, so there is a LONG bare stretch of forearm and wrist between cuff and hand, completely free, with nothing holding it. `TEXT 6` `TEXT 3` Snug navy blue wool uniform sleeve with a plain narrow turned cuff, no buttons, no stripes. `TEXT 4` `STYLE` For this cut-out the background is left completely empty and transparent.

**`L07_raised_palm.png` (made from `raw/L07_raised_palm.png`)** · picture, GPT Image 2.6 Sunburst, 9:16, 2K, clear background  
Drawn from `raw/L01_rest.png`, [`art/clerk_sheet.png`](art/clerk_sheet.png), [`art/look/clerk.png`](art/look/clerk.png).  

> `TEXT 1` The first reference is the finished drawing of the SAME hand from the same set: keep its proportions, skin, sleeve, ink and light exactly, only the pose is new. Her LEFT arm raised upright: the forearm rises vertically from the BOTTOM edge of the picture, the hand is at the top, seen straight on from the PALM side (no nails, fine palm lines), fingers pointing UP and softly curved, a little limp, thumb on the LEFT side of the picture. The navy sleeve has slipped down and covers only the lowest quarter; a long bare stretch of inner forearm with two faint tendons and the whole wrist are clearly visible, wrist straight and in the middle of the picture. `TEXT 6` `TEXT 3` Snug navy blue wool uniform sleeve with a plain narrow turned cuff, no buttons, no stripes. `TEXT 4` `STYLE` For this cut-out the background is left completely empty and transparent.

**`R01_rest.png` (made from `raw/R01_rest.png`)** · picture, GPT Image 2.6 Sunburst, 9:16, 2K, clear background  
Drawn from `raw/L01_rest.png`, [`art/clerk_sheet.png`](art/clerk_sheet.png), [`art/look/clerk.png`](art/look/clerk.png).  

> `TEXT 1` The first reference shows her LEFT hand from the same set: match its proportions, skin, sleeve, ink and light, but draw the other hand. `TEXT 7` Pose: the hand rests lightly, palm down on an invisible table, relaxed, fingers gently spread and softly curved, a quiet careful hand. `TEXT 3` Snug navy blue wool uniform sleeve with a plain narrow turned cuff, no buttons, no stripes. This is her RIGHT hand: the wrist is bare, NO red cord, no bracelet, no string on the wrist. `TEXT 4` `STYLE` For this cut-out the background is left completely empty and transparent.

**`M02_back.png` (made from `raw/M02_back.png`)** · picture, GPT Image 2.6 Sunburst, 9:16, 2K, clear background  
Drawn from `raw/M01_open.png`, [`art/man_flat.png`](art/man_flat.png), [`art/man_sheet.png`](art/man_sheet.png).  

> `TEXT 1` The first reference is the PALM side of this same flat sheet. Now draw the sheet turned over: the BACK of the same hand, seen straight on. Forearm enters from the BOTTOM edge, fingers point straight UP, straight and slightly apart; the outline is the exact mirror image of the first reference, so the thumb is on the RIGHT side of the picture. Knuckles, tendons and four short plain fingernails and one thumbnail are drawn on it. Same size and same place in the picture as the reference, mirrored. `TEXT 5` `TEXT 4` `STYLE` For this cut-out the background is left completely empty and transparent.

**`M06_press.png` (made from `raw/M06_press.png`)** · picture, GPT Image 2.6 Sunburst, 9:16, 2K, clear background  
Drawn from `raw/M01_open.png`, [`art/man_flat.png`](art/man_flat.png), [`art/man_sheet.png`](art/man_sheet.png).  

> `TEXT 1` His LEFT hand, the BACK side to us, lying palm down and pressing a crease politely flat: forearm enters from the BOTTOM edge, the four fingers point straight UP, perfectly straight and held tightly together side by side in one neat flat block, thumb on the RIGHT side of the picture lying close along the hand. Calm, tidy, exact. Knuckles, tendons, four short plain fingernails and a thumbnail. `TEXT 5` `TEXT 4` `STYLE` For this cut-out the background is left completely empty and transparent.

**`raw/R01b_rest.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 2K, clear background  
Drawn from `raw/R01_rest.png`, `raw/L01_rest.png`.  

> `TEXT 1` Exactly the same drawing as the first reference: same RIGHT hand, same pose, same outline, same place, same size, same sleeve, line for line. ONLY THE LIGHT CHANGES: in the reference the sun comes from the right, which is wrong. `TEXT 8` The second reference shows how the light must lie. `TEXT 7` `TEXT 3` Snug navy blue wool uniform sleeve with a plain narrow turned cuff, no buttons, no stripes. This is her RIGHT hand: the wrist is bare, NO red cord, no bracelet, no string on the wrist. `TEXT 4` `STYLE` For this cut-out the background is left completely empty and transparent.

**`R06_smooth.png` (made from `raw/R06_smooth.png`)** · picture, GPT Image 2.6 Sunburst, 9:16, 2K, clear background  
Drawn from `raw/R01b_rest.png`, [`art/v2/clerk.png`](art/v2/clerk.png).  

> `TEXT 1` The first reference is the finished drawing of the SAME hand from the same set: keep its proportions, skin, sleeve, ink and light exactly, only the pose is new. `TEXT 7` Pose: running along a crease to sharpen it: the thumb is stretched out straight and its nail presses down along an invisible straight edge, the four fingers bent together in a loose half fist beside it, only the outer edge of the thumb and the index knuckle bear the weight. `TEXT 8` `TEXT 3` Snug navy blue wool uniform sleeve with a plain narrow turned cuff, no buttons, no stripes. This is her RIGHT hand: the wrist is bare, NO red cord, no bracelet, no string on the wrist. `TEXT 4` `STYLE` For this cut-out the background is left completely empty and transparent.

**`R05_ours_open.png` (made from `raw/R05_ours_open.png`)** · picture, GPT Image 2.6 Sunburst, 9:16, 2K, clear background  
Drawn from `raw/R01b_rest.png`, [`art/v2/clerk.png`](art/v2/clerk.png).  

> `TEXT 1` Same drawing style, ink, skin and light as the first reference, a slender adult woman's hand. This is a RIGHT hand reaching up into the picture: the bare forearm enters from the BOTTOM edge of the picture, slightly from the right, NO sleeve at all, and the hand reaches UP; we see the BACK of the hand, the thumb is on the LEFT side of the picture. Pose: thumb and index finger open like a careful pincer pointing up, a clear gap of two finger widths between their tips; middle, ring and little finger softly curled. `TEXT 8` `TEXT 3` This is her RIGHT hand: the wrist is bare, NO red cord, no bracelet, no string on the wrist. `TEXT 4` `STYLE` For this cut-out the background is left completely empty and transparent.

**`R03_pinch_open.png` (made from `raw/R03_pinch_open.png`)** · picture, GPT Image 2.6 Sunburst, 9:16, 2K, clear background  
Drawn from `raw/R01b_rest.png`, [`art/v2/clerk.png`](art/v2/clerk.png).  

> `TEXT 1` The first reference is the finished drawing of the SAME hand from the same set: keep its proportions, skin, sleeve, ink and light exactly, only the pose is new. `TEXT 7` Pose: about to pick up the corner of a small packet: thumb and index finger open like a wide careful pincer, a clear gap of two finger widths between their tips, both tips at the same height; middle, ring and little finger softly curled behind. `TEXT 8` `TEXT 3` Snug navy blue wool uniform sleeve with a plain narrow turned cuff, no buttons, no stripes. This is her RIGHT hand: the wrist is bare, NO red cord, no bracelet, no string on the wrist. `TEXT 4` `STYLE` For this cut-out the background is left completely empty and transparent.

**`raw/M06b_press.png`** · picture, GPT Image 2.6 Sunburst, 9:16, 2K, clear background  
Drawn from `raw/M02_back.png`, [`art/man_flat.png`](art/man_flat.png).  

> `TEXT 1` The first reference is the BACK of this flat left hand. Draw the same back of the same hand again: same knuckles, tendons and five nails, same wrist, shirt cuff and sleeve, same crease grid, thumb on the RIGHT side of the picture. ONLY THE FINGERS CHANGE: the four fingers are now perfectly straight and held tightly together side by side in one neat flat block pointing straight UP, and the thumb lies close along the side of the hand. It presses a crease politely flat. This is the BACK of the hand: absolutely no palm lines. `TEXT 5` `TEXT 4` `STYLE` For this cut-out the background is left completely empty and transparent.

**`R02_string.png` (made from `raw/R02_string.png`)** · picture, GPT Image 2.6 Sunburst, 9:16, 2K, clear background  
Drawn from `raw/R01b_rest.png`, [`art/v2/clerk.png`](art/v2/clerk.png).  

> `TEXT 1` The first reference is the finished drawing of the SAME hand from the same set: keep its proportions, skin, sleeve, ink and light exactly, only the pose is new. `TEXT 7` Pose: delicately holding the end of a thin string: thumb pad and index fingertip pressed exactly together at one point, thumb and index forming a slim almond-shaped gap, middle finger just behind the index, ring and little finger lifted and gracefully curved. No string is drawn. `TEXT 8` `TEXT 3` Snug navy blue wool uniform sleeve with a plain narrow turned cuff, no buttons, no stripes. This is her RIGHT hand: the wrist is bare, NO red cord, no bracelet, no string on the wrist. `TEXT 4` `STYLE` For this cut-out the background is left completely empty and transparent.

**`R05b_ours_shut.png` (made from `raw/R05b_ours_shut.png`)** · picture, GPT Image 2.6 Sunburst, 9:16, 2K, clear background  
Drawn from `raw/R05_ours_open.png`, [`art/v2/clerk.png`](art/v2/clerk.png).  

> `TEXT 1` Exactly the same drawing as the first reference, same place, same size, same forearm, same light, line for line. ONLY ONE THING CHANGES: the thumb and the index finger have closed, their pads now touch at the tips, gripping one thin edge. The bare forearm comes from the bottom edge, no sleeve. `TEXT 8` `TEXT 3` This is her RIGHT hand: the wrist is bare, NO red cord, no bracelet, no string on the wrist. `TEXT 4` `STYLE` For this cut-out the background is left completely empty and transparent.

**`R04_pinch_shut.png` (made from `raw/R04_pinch_shut.png`)** · picture, GPT Image 2.6 Sunburst, 9:16, 2K, clear background  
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

**`close/base.png` (made from `work/base.png`)** · picture, GPT Image 2.6 Sunburst, 1:1, 2K  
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

**`shelf_empty.png` (made from `raw/shelf_empty.png`)** · picture, GPT Image 2.6 Sunburst, 9:16, 2K  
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
<summary><b>art/lib/town</b>, 18 kept</summary>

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
<summary><b>sound/score_c</b>, 11 kept</summary>

| file | kind | asked for |
|---|---|---|
| `raw/choir_a.mp3` | music 25 s | Wordless choir of hundreds of ordinary people, men and women, old and young, all humming very softly with closed mouths, "mmm", one long sustained unison note D with low octave, close and dry, breathy, calm, a cappella. No words, no vowels, no instruments, no percussion, no organ, no synth. Slowly more and more people join until it is a huge gentle wall of humming. Tender and uncanny. |
| `raw/hum_a.mp3`, `raw/hum_b.mp3` | music 45 s | Solo a cappella. One woman alone, humming a slow old lullaby with her mouth closed: only "mmm", no words, no lyrics, no "la", no "ooh". Extremely close to the microphone, dry, intimate, soft warm low alto register, small natural breaths between phrases, tender and unhurried, a little tired, as if folding laundry beside a sleeping child. Simple melody in G minor, rocking 6/8, 80 bpm, each note long and clear. Completely unaccompanied: no instruments, no harmony, no second voice, no reverb, no percussion, no room noise. Starts immediately with the humming. |
| `raw/man_1.mp3` | music 25 s | A gentle tired man in his thirties hums alone, mouth closed, "mmm" only, no words, very close microphone, completely dry, soft baritone, almost a whisper, clear pitch. Long separate notes of a slow lullaby in G minor, D3, G3, A3, B-flat 3, 80 bpm. A cappella: no instruments, no harmony, no second voice, no reverb. |
| `raw/tune_2.mp3`, `raw/tune_1.mp3` | music 40 s | Solo a cappella, one woman alone humming a lullaby with her mouth closed: only "mmm", no words, no lyrics, no "la", no "ooh". Extremely close to the microphone, completely dry, soft warm mezzo voice, clear pitch, gentle scoops between notes, small natural breaths. 80 bpm, rocking 6/8. The tune is a small mirror: it goes D4 (long) G4 (short) A4 (long) B-flat4 (short), G4, D4; then back again D4, G4, B-flat4 (long) A4 (short) G4 (long) D4 (short). This eight-beat tune repeats all the way through, the same each time, a clear steady pulse. Medium register around G4. No instruments, no harmony, no second voice, no reverb, no percussion, no room noise. Starts immediately with the humming. |
| `raw/mother_2.mp3`, `raw/mother_1.mp3` | music 40 s | A mother hums an old Japanese-style lullaby to a sleeping child, alone, mouth closed, "mmm" only, no words. Recorded with the microphone almost touching her lips: dry, breathy, intimate, tiny lip and nose sounds, soft mezzo voice in the octave from D4 to B-flat 4. Pentatonic minor melody in G minor using D, G, A, B-flat and one sad E-flat. Rocking 6/8 at 80 bpm, long-short long-short, every note clear and separate in pitch but tied together, with a quiet breath after every second bar. Tender, patient, slightly too calm. A cappella: no instruments, no harmony, no second voice, no reverb. |
| `raw/crowd_1.mp3` | music 24 s | A cappella: about a hundred ordinary untrained people, men, women, old people, humming one single long note together in unison and octaves, mouths closed, 'mmm' only, no words, no open vowels. The note is A and never changes. Human, breathy, slightly out of tune with each other, everyone breathing at different moments, close and dry like a crowded small room. No melody, no chords, no harmony, no instruments, no organ, no synth, no percussion, no reverb. |
| `raw/village_1.mp3`, `raw/village_2.mp3` | music 30 s | A cappella crowd of about a hundred ordinary untrained people, men and women, old and young, all humming the same lullaby together with their mouths closed: only "mmm", no words, no lyrics, no "la", no "ooh". Close, dry, breathy, human, slightly out of tune and slightly late with each other, calm. Men one octave below the women, everybody on the same melody, no harmony, no chords. 80 bpm, rocking. The tune is a small mirror: it goes D4 (long) G4 (short) A4 (long) B-flat4 (short), G4, D4; then back again D4, G4, B-flat4 (long) A4 (short) G4 (long) D4 (short). This eight-beat tune repeats all the way through, the same each time, a clear steady pulse, with long held notes at the end of each phrase. No solo voice, no instruments, no organ, no synthesizer, no percussion, no reverb. Starts immediately with the humming. |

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
| `art/lib/eyes` | 21 | 11 |
| `art/lib/hair` | 4 | 2 |
| `art/lib/hands` | 20 | 20 |
| `art/lib/man_parts` | 20 | 14 |
| `art/lib/packets` | 19 | 11 |
| `art/lib/paper_back` | 12 | 10 |
| `art/lib/town` | 20 | 18 |
| `art/look` | 3 | 3 |
| `art/v2` | 5 | 5 |
| `cover` | 12 | 10 |
| `shots/s01/a` | 12 | 3 |
| `shots/s01/b` | 16 | 10 |
| `shots/s01/d` | 17 | 0 (not delivered yet) |
| `shots/s02/a` | 12 | 6 |
| `shots/s02/b` | 17 | 10 |
| `shots/s02/d` | 14 | 0 (not delivered yet) |
| `shots/s03/a` | 14 | 1 (not delivered yet) |
| `shots/s03/b` | 13 | 0 (not delivered yet) |
| `shots/s03/d` | 9 | 7 |
| `shots/s04/a` | 6 | 0 (not delivered yet) |
| `shots/s04/b` | 8 | 6 |
| `shots/s04/d` | 4 | 1 (not delivered yet) |
| `shots/s05/a` | 10 | 0 (not delivered yet) |
| `shots/s05/b` | 10 | 9 |
| `shots/s05/d` | 7 | 6 |
| `shots/s06/a` | 11 | 9 |
| `shots/s06/b` | 14 | 4 |
| `shots/s06/d` | 13 | 0 (not delivered yet) |
| `shots/s07/a` | 21 | 16 |
| `shots/s07/b` | 12 | 11 |
| `shots/s07/d` | 18 | 0 (not delivered yet) |
| `shots/s08/a` | 12 | 11 |
| `shots/s08/b` | 9 | 0 (not delivered yet) |
| `shots/s08/c` | 5 | 5 |
| `shots/s08/d` | 8 | 7 |
| `shots/s09/a` | 12 | 11 |
| `shots/s09/b` | 8 | 0 (not delivered yet) |
| `shots/s09/d` | 12 | 12 |
| `shots/s10/a` | 14 | 0 (not delivered yet) |
| `shots/s10/b` | 14 | 13 |
| `shots/s10/d` | 22 | 0 (not delivered yet) |
| `shots/s11/a` | 9 | 4 (not delivered yet) |
| `shots/s11/b` | 9 | 7 |
| `shots/s11/d` | 12 | 9 |
| `shots/s12/a` | 11 | 5 |
| `shots/s12/b` | 12 | 3 (not delivered yet) |
| `shots/s12/d` | 15 | 13 |
| `shots/s13/a` | 10 | 0 (not delivered yet) |
| `shots/s13/b` | 4 | 0 (not delivered yet) |
| `shots/s13/c` | 14 | 13 |
| `shots/s13/d` | 9 | 0 (not delivered yet) |
| `shots/s14/a` | 16 | 0 (not delivered yet) |
| `shots/s14/b` | 19 | 0 (not delivered yet) |
| `shots/s14/d` | 17 | 10 |
| `shots/s15/a` | 14 | 0 (not delivered yet) |
| `shots/s15/b` | 8 | 0 (not delivered yet) |
| `shots/s15/d` | 9 | 5 |
| `shots/s16/a` | 5 | 4 |
| `shots/s16/b` | 6 | 4 |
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
| `sound/score_c` | 25 | 11 |
| `sound/voice_clerk` | 29 | 9 |
| `sound/voice_clerk_b` | 30 | 11 |
| `sound/voice_man` | 37 | 7 |
| `sound/voice_man_b` | 25 | 7 |
