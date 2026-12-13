<p align="center">
  <a href="https://compilm.com"><img src="site/public/icon-512.png" width="96" alt="Compilm logo"></a>
</p>

<h1 align="center">Compilm</h1>

<p align="center"><b>Short films made entirely in code.</b><br>
Nothing is modelled, painted or keyframed by hand. AI writes the code that builds every set, light and camera move, and every frame is rendered one by one.</p>

<p align="center">
  <a href="https://compilm.com"><img src="https://img.shields.io/badge/website-compilm.com-000000?style=for-the-badge" alt="Website"></a>
  <a href="https://www.youtube.com/@compilm"><img src="https://img.shields.io/badge/YouTube-@compilm-FF0000?style=for-the-badge&logo=youtube&logoColor=white" alt="YouTube"></a>
  <a href="https://x.com/compilmstudio"><img src="https://img.shields.io/badge/X-@compilmstudio-000000?style=for-the-badge&logo=x&logoColor=white" alt="X"></a>
  <a href="https://www.instagram.com/compilmstudio/"><img src="https://img.shields.io/badge/Instagram-@compilmstudio-E4405F?style=for-the-badge&logo=instagram&logoColor=white" alt="Instagram"></a>
  <a href="https://www.linkedin.com/company/compilm"><img src="https://img.shields.io/badge/LinkedIn-Compilm-0A66C2?style=for-the-badge" alt="LinkedIn"></a>
</p>

<p align="center">Directed by <a href="https://apoorvdarshan.com">Apoorv Darshan</a> · <a href="https://compilm.com/work/">Commission a film</a> · <a href="https://ko-fi.com/apoorvdarshan">Support on Ko-fi</a></p>

---

## The films

<table>
  <tr>
    <td width="50%" valign="top">
      <a href="https://youtu.be/KDLIlA7cDzg"><img src="site/public/images/four-960.jpg" alt="four: two copies of a girl under a red emergency light in a lift mirror"></a>
      <h3>four <sub>· 60 s · 2026</sub></h3>
      A girl rides a lift alone at night, and the mirror behind her stops copying her. Anime horror in Japanese with English subtitles.<br><br>
      <b>Made by</b> Claude Fable 5.2 · <b>Stack</b> Python + Blender 5.3.1, no .blend file<br>
      <a href="https://youtu.be/KDLIlA7cDzg">▶ Watch</a> · <a href="films/four">Code</a> · <a href="https://compilm.com/films/four/">About</a>
    </td>
    <td width="50%" valign="top">
      <a href="https://youtu.be/9URHbIkW48c"><img src="site/public/images/seed-960.jpg" alt="seed: a young maple in full leaf on an empty city corner in golden light"></a>
      <h3>seed <sub>· 90 s · 2026</sub></h3>
      A maple seed lands in a dead city and grows for a thousand years while the city crumbles around it.<br><br>
      <b>Made by</b> Claude Fable 5.2 · <b>Stack</b> JavaScript, GLSL + Three.js<br>
      <a href="https://youtu.be/9URHbIkW48c">▶ Watch</a> · <a href="films/seed/three">Code</a> · <a href="https://compilm.com/films/seed/">About</a>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <a href="https://youtu.be/w-j8NjaFq3w"><img src="site/public/images/satellite-960.jpg" alt="satellite: a communications satellite over the night side of the Earth"></a>
      <h3>satellite <sub>· 86 s · 2026</sub></h3>
      A satellite listens as the world's lights go out, one country after another, until one comes back on.<br><br>
      <b>Made by</b> Claude Opus 5.5 · <b>Stack</b> Python + Blender 5.3, Cycles<br>
      <a href="https://youtu.be/w-j8NjaFq3w">▶ Watch</a> · <a href="films/satellite">Code</a> · <a href="https://compilm.com/films/satellite/">About</a>
    </td>
    <td width="50%" valign="top">
      <a href="https://youtu.be/W0XzeUd7pP4"><img src="site/public/images/blink-960.jpg" alt="blink: a glowing cursor on top of a laptop lid at night"></a>
      <h3>blink <sub>· 84 s · 2026</sub></h3>
      A terminal cursor waits for its programmer to go to bed, then escapes the laptop and explores the city at night.<br><br>
      <b>Made by</b> Claude Opus 5.5 · <b>Stack</b> Python + Blender 5.3, Cycles<br>
      <a href="https://youtu.be/W0XzeUd7pP4">▶ Watch</a> · <a href="films/blink">Code</a> · <a href="https://compilm.com/films/blink/">About</a>
    </td>
  </tr>
</table>

Every film's sound comes from ElevenLabs, and ffmpeg makes the final encode. Each film's folder has a README that explains how to build and render it.

## How a film is made in code

- **One clock.** Every frame is a function of its time: shots, cameras, acting, light and sound all read the same timeline, so any frame can be rendered on its own.
- **No hand work.** Sets, characters, materials and cameras are built by scripts. The only downloads are fonts and, for seed, the Three.js library.
- **Readable.** Every film can be built again from this repository, changed like software, and read line by line.

The details, with excerpts from the code, are on the website: [How it's made](https://compilm.com/how/) (for example [the mirror in four](https://compilm.com/how/four-the-mirror/) or [a maple grown through a thousand years](https://compilm.com/how/seed-tree-through-a-thousand-years/)).

## Commission a film

We make short films for launches, entirely in code, and you get the film in every format you need plus the code that made it.

| Package | Price | Length | Ready in |
| --- | --- | --- | --- |
| [Title sting](https://compilm.com/work/title-sting/) | $149 | 5–10 s | 2 days |
| [Teaser](https://compilm.com/work/teaser/) | $499 | 15–30 s | 5 days |
| [Launch film](https://compilm.com/work/launch-film/) | $1,499 | 60–90 s | 2 weeks |
| [Custom](https://compilm.com/work/custom/) | Quote | Longer films or a series | Quoted |

Book on the website, email apoorvdarshan@gmail.com, or hire us on [Upwork](https://www.upwork.com/freelancers/apoorvdarshan) or [Contra](https://contra.com/apoorvxi/services).

## What's in this repository

| Folder | What it is |
| --- | --- |
| [`films/four`](films/four) | four: the character, the lift, the layered renderer, the compositor, the Japanese voices, the mix and the subtitles. |
| [`films/seed`](films/seed) | seed: the film is in [`three/`](films/seed/three), drawn with Three.js; the folder above holds the first draft built in Blender, and the sound. |
| [`films/satellite`](films/satellite) | satellite: the Earth, the satellite, the cameras, the sound and the encode scripts. |
| [`films/blink`](films/blink) | blink: the Blender scene, animation, cameras, sound and encode scripts. |
| [`lab`](lab) | Tests and experiments, such as the anime character test four grew out of. |
| [`site`](site) | The website at https://compilm.com: static HTML and CSS built from Markdown, served by a Cloudflare Worker. |

<details>
<summary><b>Working on the website</b></summary>

```sh
cd site
npm install
npm run dev       # local preview
npm run build     # build the content pages, section indexes, RSS feed and sitemap
npm run deploy    # build, deploy to compilm.com, then ping IndexNow with recently changed pages
```

Most pages (films, packages, guides, how it's made, glossary, FAQ, blog) are Markdown files in `site/content/`.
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

</details>

## Licences

blink's code is MIT licensed (`films/blink/LICENSE`). No licence is stated for the other films' code. The fonts are JetBrains Mono and Instrument Sans, used under the SIL Open Font License (`films/blink/LICENSES/`, `site/public/fonts/`).

<p align="center"><sub>If you'd like to see more films, <a href="https://ko-fi.com/apoorvdarshan">buy us a coffee</a>.</sub></p>
