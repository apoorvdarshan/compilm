# compilm.com content

Every page under `site/content/` is a Markdown file that `site/scripts/build.mjs` turns into
`site/public/<path>/index.html`, with the shared header, footer, structured data and the sitemap.
Run `npm run build` in `site/` (it also runs before `npm run deploy`).

## Front matter

```yaml
---
title: "Unique page title, 60 characters or fewer"
description: "Meta description, 120 to 155 characters, plain and specific"
path: /for/saas/              # canonical path, with a trailing slash
section: for                  # films | work | for | how | guides | compare | faq | blog
h1: "Optional heading if it should differ from the title"
summary: "One sentence shown on the section's index page"
published: 2026-12-09         # first published (blog, how, guides, compare)
updated: 2026-12-09           # last meaningful change; used for the sitemap's lastmod
related: [/work/launch-film/, /how/rendering-in-cycles/]   # 2 to 5 internal paths
draft: true                   # optional: the build leaves the page out of the site entirely (see Drafts below)
vertical: true                # optional, for 9:16 films: a vertical player, and the images of one paragraph side by side
faq:                          # optional; rendered as a FAQ section with FAQPage data
  - q: "Question?"
    a: "Answer in one to three sentences."
sources:                      # required whenever the page states outside facts (platform specs, prices of other things)
  - title: "Name of the official page"
    url: https://example.com/official-page
offer: { name: "Launch film", price: 1499 }   # package pages only
checkout:                                      # package pages only: the Contra checkout in the page's Book section
  link: CjXuL6m0-compilm-launch-film-50percent-to-start   # the payment link's slug on Contra
  pay: 749.5                                   # what the checkout charges, in US dollars
  title: "Book a launch film"
  text: "One or two sentences above the checkout: what is paid now and what is paid later."
  service: https://contra.com/s/...            # the same package as a Contra service
# film pages only (all required; the films page and the home page are built from them):
video: KIlTt6RtLVk                             # YouTube ID
uploaded: "2026-12-21T07:53:19Z"               # when the current YouTube video went public
released: "2026-12-09T12:01:34Z"               # original release for sorting; omit if the same as uploaded
short: false                                   # optional: true for a YouTube Short
duration: PT1M24S                              # the film's length, ISO 8601
image: /images/blink-1920.jpg                  # hero still; also /images/<slug>-960.jpg and both sizes as .webp
alt: "What the hero still shows"
length: "84 seconds"
model: "Claude Opus 5.5"                       # the AI model that made the film
language: "Python"
stack: "Blender 5.3 and Cycles; ffmpeg; ElevenLabs for sound"
code: https://github.com/apoorvdarshan/compilm/tree/main/films/blink
synopsis: "Two or three sentences for the home page"
credit: "Made entirely in code by Claude Opus 5.5, directed by Apoorv Darshan. Sound by ElevenLabs."
                                               # the credit line under the film on the home page: how this film was made
---
```

The body is Markdown: no H1 (the template adds it), start with an intro paragraph, use `##` and `###`
for sections, tables where they help. Images: `![alt text](/images/blink/still-901.jpg)`.
Link to other pages with their paths, for example `[launch film](/work/launch-film/)`.
The template adds a "Commission a film" block at the end of every page, so don't write your own.

## Drafts

A page with `draft: true` is skipped by the build: no page, no card on a hub or the home page, no sitemap entry. So a
film's pages can wait in `content/` until the film is out. Mark what is still missing with `TODO` and a note (`#`
comments in the front matter, `<!-- TODO: ... -->` in the body), or with `{MODEL}` and `{YOUTUBE_ID}`. The build refuses
to publish a page that still contains any of them. To publish a draft, fill in every placeholder, delete the TODO notes,
then delete the `draft: true` line. Drafts now: none.

## Writing rules

- Plain, specific, short sentences. British spelling, as on the rest of the site ("modelled", "colour").
- No em dashes, no exclamation marks, no emojis, no hype ("revolutionary", "cutting-edge", "seamless",
  "unleash", "game-changing", "stunning").
- Facts only from the fact sheet below, from the films' own code in `films/`, or from official sources listed
  under `sources`. Never invent clients, testimonials, results, view counts, statistics, awards or guarantees.
- Platform specs (sizes, lengths, file limits) must come from the platform's own help pages, checked today.
  If you can't verify a number, leave it out.
- The studio's line is the motto, word for word: "Every film AI-made. Every original open source." Describe the
  studio with it, or in plain words that mean the same (AI makes every Compilm film, with whichever tools give the
  best result). Never describe Compilm as a studio that makes films "entirely in code" or "in code".
- "Made entirely in code" is a fact about particular films, not a promise: blink, satellite, seed, four and
  …anyway were each made entirely in code. Keep each film's own credit, such as blink's
  "made entirely in code by Claude Opus 5.5". Don't promise code, Blender or any other tool for future films or
  for commissions.
- Studio-level statements must stay true for future films: don't name an AI model as the maker of Compilm films
  in general.
- "Open source" is for Compilm's original films. Commissions stay private unless the client wants them shown, so
  never call a client's film open source or say it will be published.
- Each page must be genuinely different from every other page. No templated paragraphs with a word swapped.
- Don't mention booking dates or availability; link to [the packages](/work/#packages) instead.
- App Store preview videos must show the app itself (Apple's rule), so never suggest a Compilm film as an
  App Store preview. Suggest it for launch posts, websites, Product Hunt, social and ads instead.

## Fact sheet

**Compilm** is a film studio. Its motto: "Every film AI-made. Every original open source." Directed by
Apoorv Darshan. Website https://compilm.com.

- **AI-made.** AI makes every Compilm film. AI models write the code, build the sets and characters, and make
  the images, video, voices and music, with whichever tools give the best result: code (Python, Three.js),
  Blender, AI image and video models, and ElevenLabs. "Made entirely in code" is not a rule for future films.
- **The first five were made entirely in code.** blink, satellite, seed, four and …anyway: nothing in them was
  modelled, painted or keyframed by hand, and AI wrote the code that built every set, light and camera move. Say
  this about those films, with each film's own credit, not about the studio.
- **Open source.** Every original film's source (code, prompts, project files, settings) is public on GitHub:
  https://github.com/apoorvdarshan/compilm. The code is under the MIT licence (`LICENSE` at the root of the
  repository; blink also keeps its own MIT licence in `films/blink/LICENSE`). The films (the videos, stills,
  sound, music and artwork, on GitHub and on compilm.com) are under CC BY 4.0 (`LICENSE-FILMS.md`): anyone may
  share and adapt them for any purpose, commercially too, with credit to Compilm (compilm.com). Other people's
  work keeps its own licence: the fonts under the SIL Open Font License, and …anyway's Poly Haven textures under
  CC0.
- **Commissions stay private** unless the client wants them shown, and neither licence covers them. The client
  gets the finished film in the formats they need, plus the source files that made it.

**blink** (the first Compilm film):
- 84 seconds, 24 fps, 2,016 frames, 1920×818 (2.35:1). Made entirely in code by Claude Opus 5.5,
  directed by Apoorv Darshan. Watch: https://youtu.be/KIlTt6RtLVk. Code (MIT):
  https://github.com/apoorvdarshan/compilm/tree/main/films/blink
- Story: a terminal cursor waits for its programmer to go to bed. Then it pushes out of the laptop screen,
  explores the desk, squeezes out under the window, flies over the city at night and races home before
  dawn. When the programmer comes back and types `git status`, something new is there.
- About 3,000 lines of Python in all: about 2,700 build the picture in Blender 5.3, about 300 make the sound. Every material is a procedural node graph (no image
  textures). The only downloaded asset is a font (JetBrains Mono). Every move is a function of time.
  20 shots, each with its own camera; all but the end title camera pull their own focus.
- Rendered in Cycles on the GPU of an Apple M4 laptop: 20 samples with adaptive sampling and
  OpenImageDenoise, AgX colour, motion blur, lens bloom in the compositor. About 7 seconds a frame,
  just under four hours for all 2,016 frames.
- Sound: the score is one Eleven Music composition planned section by section; 46 sound effects come from
  the ElevenLabs sound effects API. The Blender build writes a cue sheet, and `audio/mix.py` places all 71
  sound events on their frames with ffmpeg and normalises the loudness.
- Stills: `/images/blink/still-589.jpg`, `/images/blink/still-683.jpg`, `/images/blink/still-901.jpg`,
  `/images/blink/still-1801.jpg` (frames 589, 683, 901 and 1801, 1920×818).

**satellite** (the second Compilm film):
- 86 seconds, 24 fps, 2,064 frames, 1920×818 (2.35:1). Made entirely in code by Claude Opus 5.5,
  directed by Apoorv Darshan. Watch: https://youtu.be/k1YNxWAPgLI. Code (MIT):
  https://github.com/apoorvdarshan/compilm/tree/main/films/satellite
- Story: a communications satellite hangs over the night side of the Earth, its dish turned down to the cities.
  The lights go out, one country after another, until it is alone. It keeps searching until it passes into the
  Earth's shadow. In the dark, far below, one light comes on.
- About 2,000 lines of Python driving Blender 5.3. The Earth is at true scale 400 km below the satellite:
  continents from warped noise, thousands of separate city lights, an atmosphere computed for every camera ray
  with a green airglow layer at 95 km. The only downloaded asset is a font (JetBrains Mono).
- Rendered in Cycles on the GPU of an Apple M4 laptop, AgX colour: about 6 seconds a frame, 3 hours 23 minutes
  for all 2,064 frames.
- Sound: one Eleven Music score and nine ElevenLabs sound effects, placed as 49 sound events from a cue sheet.
- Stills: `/images/satellite/still-400.jpg`, `/images/satellite/still-600.jpg`, `/images/satellite/still-1681.jpg`.

**seed** (the third Compilm film):
- 90 seconds, 24 fps, 2,160 frames, 1920×818 (2.35:1). Made entirely in code by Claude Fable 5.2,
  directed by Apoorv Darshan. Watch: https://youtu.be/3iQSBcGUUzs. Code (MIT):
  https://github.com/apoorvdarshan/compilm/tree/main/films/seed/three
- Story: a maple key spins down into a dead city and lands in a crack in the sidewalk. It grows through a
  thousand years of seasons and storms while the city crumbles, until the streets are a forest and a new key
  falls from its crown.
- About 3,000 lines of JavaScript and GLSL with Three.js, drawn as a cartoon: two flat tones of light with a
  coloured shade, ink lines found from the shapes, painted skies. The film is a web page that can draw any
  frame from its number; headless Chrome (driven by Playwright) draws each frame on the graphics card, each a
  blend of 24 to 48 sub-frames, and ffmpeg encodes it. About half an hour for all 2,160 frames on an Apple M4
  laptop. Downloaded: a font (JetBrains Mono) and the Three.js library.
- One maple of about 2,300 branches and 50,000 leaves, worked out once as it stands in its thousandth year and
  grown through every year by the shaders. 10 shots and a title card.
- Its story, timing and sound come from a first draft built in Blender by Claude Opus 5.5. Sound: one Eleven
  Music score and 13 ElevenLabs sound effects, placed as 18 sound events.
- Stills: `/images/seed/still-440.jpg`, `/images/seed/still-925.jpg`, `/images/seed/still-1490.jpg`,
  `/images/seed/still-1585.jpg`, `/images/seed/still-1880.jpg`.
**four** (the fourth Compilm film):
- 60 seconds, 24 fps, 1,440 frames, 1920×818 (2.35:1). Anime horror in Japanese with English subtitles. Made entirely in
  code by Claude Fable 5.2, directed by Apoorv Darshan. Watch: https://youtu.be/Gvf6IN4pFEA. Code (MIT):
  https://github.com/apoorvdarshan/compilm/tree/main/films/four
- Story: a girl rides a lift alone at night; the mirror stops copying her and whispers "Don't get off at four"; the doors
  open on four and a voice outside calls in her own voice; at the end there are two of her in the mirror.
- Python driving Blender 5.3.1, no .blend file, no keyframes. Emission-only materials (no lights), ray-cast shadows,
  colour ramps per material, inverted-hull ink lines. The mirror is separate renders (mirrored camera, or her posed
  otherwise), composited with ffmpeg. Character on twos, breathing on fours. Lip-sync per Japanese kana from ElevenLabs
  timestamps (Eleven v4, one voice directed three ways). Rendered on an Apple M4 MacBook Air GPU: 1,673 layer renders and
  1,241 copies in 52 minutes. Mix mastered to -16 LUFS (blink -15, satellite -18).
- Stills: `/images/four/still-60.jpg`, `still-430`, `still-745`, `still-960`, `still-1300`, `still-1380`.

**…anyway** (the fifth Compilm film):
- 21 seconds, 30 fps, 630 frames, 1080×1920 (9:16), the first vertical Compilm film: a meme film with original
  characters. Made entirely in code by Claude Opus 5.5, as 82 AI agents working in parallel, directed by Apoorv Darshan.
  Watch: https://www.youtube.com/shorts/zEweAdBwwMc. Code (MIT): https://github.com/apoorvdarshan/compilm/tree/main/films/anyway
- Story: a meteor hits a giant ape on a seaside promenade at sunset. A crystal takes hold of him and he powers up like
  an anime hero: a gold aura, lightning, floating cars, hair that spikes up and turns gold. A bored giant lizard flicks him
  out to sea with its tail and says "…anyway." Both monsters are our own designs and have no names; never name or compare
  them with characters from other films.
- JavaScript and GLSL with Three.js 0.187, drawn frame by frame by headless Chrome (Playwright), 4 sub-frames a frame over
  a 180° shutter. Built by 82 AI agents in parallel, most of them owning one piece in its own file, to one written
  contract (`films/anyway/CONTRACT.md`) and one clock (`src/story.js`); some pieces in up to four separate takes, the best
  one kept (the film uses the second lizard take and the first take of everything else, plus the opt-in pieces far,
  air and hit); review agents that only checked. 8 shots and an end card.
- Downloaded: 10 CC0 textures from Poly Haven (no HDRI in the film), the Three.js library, and four fonts under the SIL
  Open Font License that appear in the film: Dela Gothic One, Chakra Petch, Outfit and JetBrains Mono.
- Sound: all from ElevenLabs: 27 sound effects, the one line (Eleven v4) and one Eleven Music score, placed as 42 sound
  events, mastered to -14 LUFS. A frame at 1080×1920 with 4 sub-frames draws in about half a second, measured shot by
  shot on the Apple M4 MacBook Air (no total render time is recorded). Stills: `/images/anyway/still-58.jpg`,
  `still-109`, `still-316`, `still-364`, `still-517` (1080×1920).

**Free Fall** (the sixth Compilm original):
- 60 seconds, 30 fps, 1,800 frames, 1080×1920 (9:16). Directed by Apoorv Darshan. GPT-6.3 Astra Fast worked
  with twelve parallel AI agents. Watch: https://www.youtube.com/shorts/2-w3-_KNskg.
  Source: https://github.com/apoorvdarshan/compilm/tree/main/films/freefall
- Story: on his first flight, Pip crashes a wedding, eats a sandwich in mid-air and rescues a kitten.
- 22 shots in Three.js 0.187.0 and GLSL, with four OpenAI-generated background paintings. WebKit drew each
  frame with 24 samples. The nine sandwich bites and their sounds follow the same timetable.
- Sound: no dialogue. The original Python score, *A Hat for the Captain*, uses 266 CC0 orchestral samples
  from VSCO 2 CE. Synthesised effects and eight reworked ElevenLabs clips from four and …anyway. Stereo
  master at 48 kHz, -14.6 LUFS. Stills: `/images/freefall/still-451.jpg`, `still-583.jpg`, `still-1138.jpg`.

**Eyes** (the seventh Compilm original):
- 46 seconds, 30 fps, 1,380 frames, 1080×1920 (9:16), stereo, no dialogue, loops. Anime horror with nothing bloody.
  Flashing images at 6.2, 16.9, 25.2 and 35 seconds. Directed by Apoorv Darshan. Claude Fable 5.2 worked with a
  team of parallel AI agents (twenty in the first wave). Watch: https://www.youtube.com/shorts/WcqhOe35-3s.
  Source: https://github.com/apoorvdarshan/compilm/tree/main/films/eyes
- Story: a girl scratches an itch in her palm, and an eye opens there and looks at her. Then eyes open on her
  bedroom walls, in the corridor, on a neon street in the rain and across the whole sky. The moon is an eye and
  pins her in a beam of light. She squeezes her eyes shut. In the dark her eye opens again, and as we pull back it
  is the eye in someone else's palm, with a fingernail coming to scratch it.
- 10 shots in Three.js 0.187.0 and GLSL. Every picture is drawn in code: no image files or 3D models. Each eye is
  one quad whose fragment shader draws the lids, ball and iris; a sky of thousands is one instanced draw. The palm
  and ending shots are cel animation made of distance shapes in fragment shaders. WebKit drew each frame as the
  average of 12 exposures.
- Sound: no dialogue. The score is synthesised in Python. The effects are synthesised too, apart from five short
  recordings reused from four. Stereo mix at 48 kHz, about -14 LUFS. Stills: `/images/eyes/still-205.jpg`,
  `still-1038.jpg`, `still-1071.jpg` (1080×1920). `/images/eyes/dev.jpg` (1500×630) is the cover of the DEV article.

**The Moon Is Late** (the eighth Compilm original):
- 52.5 seconds, 24 fps, 1,260 frames, 1080×1920 (9:16), stereo, no dialogue. A cartoon. Directed by Apoorv Darshan.
  Claude Opus 5.6 worked with a team of 50 parallel AI agents. Watch: https://www.youtube.com/shorts/LDo7vZrSzB4.
  Source: https://github.com/apoorvdarshan/compilm/tree/main/films/moon
- Story: the sun has set but the moon is asleep, face down in a flooded rice field. A girl on a scooter prods it and
  honks at it; it rolls over and pulls the pond up like a blanket. She ties it to her scooter and tows it through the
  village (roofs, a washing line, a cat) and up a hill, where it wakes, yawns and rises. Her scooter is still tied to it.
- 17 shots in Blender 5.3 (EEVEE, 32 samples), scripted in JavaScript through Baku (https://github.com/anomalyco/baku).
  Fourteen programs in Blood (https://blood-lang.org) make the motion data, the cloud plates (8,192 pixels wide), the
  music and all the sound. No recordings, no downloaded models. Render: 1 hour 49 minutes on a MacBook Air M4.
- Sound: 48 kHz stereo, about -14 LUFS. Stills: `/images/moon/still-186.jpg`, `still-762.jpg`, `still-1150.jpg` (1080×1920).

**Folded** (the ninth Compilm original):
- 44.25 seconds, 24 fps, 1,062 frames, 1080×1920 (9:16), stereo, Japanese with English subtitles. Anime horror, no blood.
  Written and directed by Claude Opus 5.6 with 85 AI agents, from a brief by Apoorv Darshan (the only film he didn't direct).
  Watch: https://www.youtube.com/shorts/tbOPEMehtuo. Source: https://github.com/apoorvdarshan/compilm/tree/main/films/folded
- Story: a clerk at a seaside lost-property office finds a packet tagged "don't unfold me", folded from the coat on a
  missing-person poster. Public texts stop there and don't give away what is inside or what follows.
- 16 shots. Pictures by GPT Image 2.6, movement by Veo 3.1 and Python, voices, sound effects and instrument notes by
  ElevenLabs, music put together in Python. Not hand-drawn and not made entirely in code: never call it either.
- Stills: `/images/folded/still-5.jpg`, `still-95.jpg`, `still-118.jpg` (1080×1920).

**Packages** (prices in US dollars; 50% to start, 50% on delivery, except the title sting, which is paid in
full when you book; the client gets the finished film in the formats they need and the source files that made it,
and the film stays private unless the client wants it shown):

| Package | Price | Length | Ready in | Includes |
|---|---|---|---|---|
| Title sting | $149 | 5–10 s | 2 days | Their product's name typed by the blink cursor; horizontal and vertical versions |
| Teaser | $499 | 15–30 s | 5 days | Original short film about the launch; vertical and horizontal; music and sound; 1 round of changes |
| Launch film | $1,499 | 60–90 s | 2 weeks | A film like blink written for the launch; original music and sound; every format; 2 rounds of changes |
| Custom | Quote | Longer films or a series | Quoted | Idea, timeline and price after a brief |

Add-ons: rush delivery +50%, an extra round of changes $99. Contact: apoorvdarshan@gmail.com, Upwork
https://www.upwork.com/freelancers/apoorvdarshan or Contra https://contra.com/apoorvxi/services.
Packages: https://compilm.com/work/#packages

Booking: each package page has a Book section (`#book`) with a Contra checkout that takes the first payment by
card: $149 for a title sting (the full price), $249.50 for a teaser and $749.50 for a launch film (50% each).
After a payment we email the client to take the brief. The checkout is a Contra payment link embedded in the
page; Contra only loads it on the sites allowed in its embed settings (compilm.com).

## Page map

Hubs are generated automatically: `/films/`, `/for/`, `/how/`, `/guides/`, `/compare/`, `/blog/`.

- Films: `/films/folded/`, `/films/moon/`, `/films/eyes/`, `/films/freefall/`, `/films/anyway/`, `/films/four/`, `/films/seed/`, `/films/satellite/`, `/films/blink/`
- Packages: `/work/title-sting/`, `/work/teaser/`, `/work/launch-film/`, `/work/custom/`
- Launch films for: `/for/app-launches/`, `/for/saas/`, `/for/product-hunt/`, `/for/open-source/`,
  `/for/ai-startups/`, `/for/developer-tools/`, `/for/mobile-apps/`, `/for/games/`, `/for/crowdfunding/`,
  `/for/browser-extensions/`, `/for/hardware/`, `/for/events/`
- How it's made: `/how/blender-python-film/`, `/how/procedural-materials/`,
  `/how/animation-functions-of-time/`, `/how/cameras-in-code/`, `/how/building-a-city-in-code/`,
  `/how/the-laptop-in-code/`, `/how/rendering-in-cycles/`, `/how/scoring-with-eleven-music/`,
  `/how/sound-cue-sheet/`, `/how/encoding-for-social/`, `/how/anyway-agents-in-parallel/`
- Guides: `/guides/launch-video-sizes/`, `/guides/launch-video-length/`,
  `/guides/product-hunt-launch-video/`, `/guides/x-video-specs/`, `/guides/linkedin-video-specs/`,
  `/guides/instagram-reels-specs/`, `/guides/youtube-launch-video/`, `/guides/launch-video-checklist/`
- Compare: `/compare/code-made-film-vs-motion-graphics/`, `/compare/code-made-film-vs-ai-video-generators/`
- `/faq/`
- Glossary (hub `/glossary/`): ten entries such as `/glossary/emission-shading/`
- New on 2026-12-13: 30 how-it's-made pages for four, seed and satellite, 25 guides, 18 audiences, 7 comparisons, 9 blog posts; the hubs list them all.
- Blog: `/blog/introducing-compilm-and-blink/`, `/blog/why-make-films-in-code/`
