# sky (agent 9)
`await K.asset('sky', {set})` once per shot (sets load it themselves). It owns the world, the dome and the only two suns; all follow `dusk`.
- Sunset glow is at azimuth 10 deg right of +Y. Back sun comes from the back right (casts the shadows), front key from the front left (no shadows).
- Cel levels: lit surfaces about 0.45-0.8, ground in shadow about 0.26 (K.toon turns at 0.32). Extra lamps are fine, extra suns are not.
- Optional opts: `yaw` turns sky and lights together, `key` / `back` scale the lights (1 = normal), `drift` cloud speed (1), `dome: false` lights only.
- Clouds move by the scene frame number inside the shader: nothing to key. The dome (radius 2800) casts no shadow. Clouds reach 60 deg up, clear above.
- Plates: `cd blood/skyplate && blood run --release` rewrites data/sky_far.png, sky_near.png, sky_lut.png (colours are in colour.blood) and look/sky/blood_preview.png.
- Loading it twice in one shot is safe: the second call returns the first sky (its opts are ignored).
- Water copies the material called 'sky_dome': do not rename it.
- `blood run --release -- view DIR OUT yaw pitch lens dusk frame` writes one 1080x1920 view of the sky alone, filtered like the renderer: check clouds at 1:1 without a render slot. Plates are written to a temp name and renamed.
