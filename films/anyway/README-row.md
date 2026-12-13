# …anyway in the root README (draft)

A draft for the lead: the film-grid cell for `README.md` at the top of the repository, the whole grid re-flowed with it,
and the other lines of that README that change with this film. Nothing here has been applied.

Placeholders to fill in: `{MODEL}` (the AI credit, as in `films/anyway/README.md`) and `{YOUTUBE}` (the film's link).

## The cell

```html
    <td width="50%" valign="top">
      <a href="{YOUTUBE}"><img src=".github/readme/anyway.gif" width="100%" alt="…anyway in motion"></a>
      <h3>…anyway <sub>· 21 s · anime meme</sub></h3>
      A crystal from space turns a giant ape into a screaming, golden anime hero. A bored giant lizard flicks him out to sea. Vertical, 9:16.<br><br>
      <b>Made by</b> {MODEL} · <b>Stack</b> JavaScript, GLSL + Three.js<br>
      <a href="{YOUTUBE}">▶ Watch on YouTube</a> · <a href="films/anyway">Code</a> · <a href="https://compilm.com/films/anyway/">About the film</a>
    </td>
```

## The grid with …anyway first

The grid lists the newest film first, so …anyway takes the first cell and the other four move along one place. This
replaces the `<table>` under "The films"; the other cells are copied unchanged from the current README.

```html
<table>
  <tr>
    <td width="50%" valign="top">
      <a href="{YOUTUBE}"><img src=".github/readme/anyway.gif" width="100%" alt="…anyway in motion"></a>
      <h3>…anyway <sub>· 21 s · anime meme</sub></h3>
      A crystal from space turns a giant ape into a screaming, golden anime hero. A bored giant lizard flicks him out to sea. Vertical, 9:16.<br><br>
      <b>Made by</b> {MODEL} · <b>Stack</b> JavaScript, GLSL + Three.js<br>
      <a href="{YOUTUBE}">▶ Watch on YouTube</a> · <a href="films/anyway">Code</a> · <a href="https://compilm.com/films/anyway/">About the film</a>
    </td>
    <td width="50%" valign="top">
      <a href="https://youtu.be/KDLIlA7cDzg"><img src=".github/readme/four.gif" width="100%" alt="four in motion"></a>
      <h3>four <sub>· 60 s · anime horror</sub></h3>
      A girl rides a lift alone at night, and the mirror behind her stops copying her. Japanese, with English subtitles.<br><br>
      <b>Made by</b> Claude Fable 5.2 · <b>Stack</b> Python + Blender 5.3.1, no .blend file<br>
      <a href="https://youtu.be/KDLIlA7cDzg">▶ Watch on YouTube</a> · <a href="films/four">Code</a> · <a href="https://compilm.com/films/four/">About the film</a>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <a href="https://youtu.be/9URHbIkW48c"><img src=".github/readme/seed.gif" width="100%" alt="seed in motion"></a>
      <h3>seed <sub>· 90 s · a thousand years</sub></h3>
      A maple seed lands in a dead city and grows for a thousand years while the city crumbles around it.<br><br>
      <b>Made by</b> Claude Fable 5.2 · <b>Stack</b> JavaScript, GLSL + Three.js<br>
      <a href="https://youtu.be/9URHbIkW48c">▶ Watch on YouTube</a> · <a href="films/seed/three">Code</a> · <a href="https://compilm.com/films/seed/">About the film</a>
    </td>
    <td width="50%" valign="top">
      <a href="https://youtu.be/w-j8NjaFq3w"><img src=".github/readme/satellite.gif" width="100%" alt="satellite in motion"></a>
      <h3>satellite <sub>· 86 s · lights out</sub></h3>
      A satellite listens as the world's lights go out, one country after another, until one comes back on.<br><br>
      <b>Made by</b> Claude Opus 5.5 · <b>Stack</b> Python + Blender 5.3, Cycles<br>
      <a href="https://youtu.be/w-j8NjaFq3w">▶ Watch on YouTube</a> · <a href="films/satellite">Code</a> · <a href="https://compilm.com/films/satellite/">About the film</a>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <a href="https://youtu.be/W0XzeUd7pP4"><img src=".github/readme/blink.gif" width="100%" alt="blink in motion"></a>
      <h3>blink <sub>· 84 s · the first film</sub></h3>
      A terminal cursor waits for its programmer to go to bed, then escapes the laptop and explores the city at night.<br><br>
      <b>Made by</b> Claude Opus 5.5 · <b>Stack</b> Python + Blender 5.3, Cycles<br>
      <a href="https://youtu.be/W0XzeUd7pP4">▶ Watch on YouTube</a> · <a href="films/blink">Code</a> · <a href="https://compilm.com/films/blink/">About the film</a>
    </td>
    <td width="50%" valign="top"></td>
  </tr>
</table>
```

## The GIF

The other films' GIFs are wide, 480×204. A 9:16 GIF in a half-width cell would stand about four times as tall as its
neighbours, so cut it from the 16:9 version, where the cameras adapt their lens to keep the subject in frame.
`build.sh` already does this:

```sh
./build.sh preview --src=16x9 --aspect=480:204 --seg=8.1-9.4,12.0-12.6,16.7-17.9   # -> out/readme/anyway_16x9_480x204.gif
```

The seconds are a suggestion (the gold flash, the glance and the swing, "…anyway."); `build.sh` warns when the GIF is
over 3 MB. Copy the result to `.github/readme/anyway.gif`.

## Other lines that change

1. "What's in this repository": a new first row.

   ```markdown
   | [`films/anyway`](films/anyway) | …anyway: the town, the sea, the ape and the lizard, the effects, the cameras, the finish and the lettering, each piece in its own module; the renderer and the soundtrack. |
   ```

2. "How a film is made in code": the "No hand work." bullet says the only downloads are fonts and, for seed, the
   Three.js library. …anyway also uses Three.js and Poly Haven textures:

   ```markdown
   - **No hand work.** Sets, characters, materials and cameras are built by scripts. The only downloads are fonts, the Three.js library (for seed and …anyway) and, for …anyway, surface textures from Poly Haven (CC0).
   ```

3. "Licences": add …anyway's fonts and textures.

   ```markdown
   blink's code is MIT licensed (`films/blink/LICENSE`). No licence is stated for the other films' code. The fonts are used under the SIL Open Font License: JetBrains Mono and Instrument Sans (`films/blink/LICENSES/`, `site/public/fonts/`), and in …anyway also Dela Gothic One, Chakra Petch, Outfit and Bangers (`films/anyway/assets/fonts/`). …anyway's textures are from Poly Haven, under CC0.
   ```

4. The hero GIF's alt text names the films it shows ("Moments from four, seed, satellite and blink"). Change it only if
   the GIF is made again with …anyway in it.
