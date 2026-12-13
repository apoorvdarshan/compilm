# Compilm

**Short films made entirely in code.**

Compilm is a film studio. Nothing in a Compilm film is modelled, painted or keyframed by hand: AI writes the code that builds every set, light and camera move, and every frame is rendered one by one. Directed by [Apoorv Darshan](https://apoorvdarshan.com). This repository holds the films and the website.

Website: https://compilm.com · YouTube: [@compilm](https://www.youtube.com/@compilm) · Instagram: [@compilmstudio](https://www.instagram.com/compilmstudio/) · [LinkedIn](https://www.linkedin.com/company/compilm) · X: [@compilmstudio](https://x.com/compilmstudio) · [Product Hunt](https://www.producthunt.com/products/compilm)

## Films

| Film | Length | Made by | Language and tech stack | Code |
| --- | --- | --- | --- | --- |
| **four** · [watch on YouTube](https://youtu.be/KDLIlA7cDzg) | 60 s | Claude Fable 5.2, directed by Apoorv Darshan | Python: Blender 5.3.1 with Cycles, no .blend file; Japanese voices by ElevenLabs | [`films/four`](films/four) |
| **seed** · [watch on YouTube](https://youtu.be/9URHbIkW48c) | 90 s | Claude Fable 5.2, directed by Apoorv Darshan | JavaScript and GLSL: Three.js on WebGL, drawn in headless Chrome | [`films/seed/three`](films/seed/three) |
| **satellite** · [watch on YouTube](https://youtu.be/w-j8NjaFq3w) | 86 s | Claude Opus 5.5, directed by Apoorv Darshan | Python: Blender 5.3 and Cycles | [`films/satellite`](films/satellite) |
| **blink** · [watch on YouTube](https://youtu.be/W0XzeUd7pP4) | 84 s | Claude Opus 5.5, directed by Apoorv Darshan | Python: Blender 5.3 and Cycles | [`films/blink`](films/blink) |

Every film's sound comes from ElevenLabs, and ffmpeg makes the final encode.

[![blink: a glowing cursor on top of a laptop lid at night](site/public/images/blink-1920.jpg)](https://youtu.be/W0XzeUd7pP4)

## Commission a film

We make short films for launches, entirely in code. Email apoorvdarshan@gmail.com with what you're launching and when it ships, or hire us on [Upwork](https://www.upwork.com/freelancers/apoorvdarshan) or [Contra](https://contra.com/apoorvxi/services).

Packages: a title sting for $149, a teaser for $499, a launch film for $1,499, or a custom film by quote. Details at https://compilm.com/work/#packages More at https://compilm.com/work/

## Support

If you'd like to see more films, you can [buy us a coffee on Ko-fi](https://ko-fi.com/apoorvdarshan).

## What's in this repository

| Folder | What it is |
| --- | --- |
| [`films/seed`](films/seed) | seed: the film itself is in [`three/`](films/seed/three), drawn with Three.js; the folder above it holds the first draft built in Blender, and the sound. Each has a README that explains how to build it. |
| [`films/satellite`](films/satellite) | satellite: the Earth, the satellite, the cameras, the sound and the encode scripts. Its README explains how to build and render it. |
| [`films/blink`](films/blink) | blink: the Blender scene, animation, cameras, sound and encode scripts. Its README explains how to build and render it. |
| [`site`](site) | The website at https://compilm.com: plain HTML and CSS, served as static assets by a Cloudflare Worker. |

Each new film gets its own folder in `films/`.

### The website

```sh
cd site
npm install
npm run dev       # local preview
npm run build     # build the content pages, section indexes, RSS feed and sitemap
npm run deploy    # build, deploy to compilm.com, then ping IndexNow with recently changed pages
```

Most pages (films, packages, guides, how it's made, FAQ, blog) are Markdown files in `site/content/`.
`site/scripts/build.mjs` turns them into HTML in `site/public/`, keeps the header and footer of the
hand-written pages (`index.html`, `work/index.html`, `404.html`) in sync, and regenerates `sitemap.xml`.
The format, writing rules and fact sheet are in `site/content/README.md`.

Short links, set in `site/public/_redirects`:

| Link | Goes to |
| --- | --- |
| `/youtube` | the Compilm YouTube channel |
| `/github` | this repository |
| `/instagram` | @compilmstudio |
| `/linkedin` | the Compilm LinkedIn page |
| `/x` | @compilmstudio on X |
| `/kofi` | Ko-fi |
| `/producthunt` | Compilm on Product Hunt |
| `/upwork` | Hire Compilm on Upwork |
| `/contra` | Hire Compilm on Contra |

## Licenses

blink's code is MIT licensed (`films/blink/LICENSE`). The fonts are JetBrains Mono and Instrument Sans, used under the SIL Open Font License (`films/blink/LICENSES/`, `site/public/fonts/`).
