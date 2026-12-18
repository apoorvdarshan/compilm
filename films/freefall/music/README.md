# A Hat for the Captain

Instrumental score for *Free Fall*. The clarinet's C–F–A call becomes the long violin and flute line at 43.05, then returns in miniature on the title. The wedding scene has a four-note allusion to the public-domain Bridal Chorus from Wagner's *Lohengrin* (1850). All parts are played from individual samples. No backing tracks, loops, dialogue or effects.

From the film directory, with `uv`, `curl`, and FFmpeg (tested with 9.1, `ebur128` enabled):

```sh
uv venv out/music-work/env --python 3.12
uv pip install --python out/music-work/env/bin/python numpy==2.5.5 scipy==1.18.1 soundfile==0.14.0
out/music-work/env/bin/python -B music/library.py
out/music-work/env/bin/python -B music/score.py
```

The first run downloads selected samples from [VS Chamber Orchestra: Community Edition](https://github.com/sgossner/VSCO-2-CE/tree/440300901dfe9275fd84e0b7763af1f8443ae62e), [CC0 1.0](https://github.com/sgossner/VSCO-2-CE/blob/440300901dfe9275fd84e0b7763af1f8443ae62e/LICENSE). Recordings by Sam Gossner and Simon Dalzell; sample cutting by Elan Hickler/Soundemote. The downloader checks Git blob hashes. The sample cache and environment stay under `out/music-work`. After that, rendering works offline.

`score.py` uses seconds, concert MIDI pitch numbers and relative amplitudes. `pit.py` renders stereo with seeded variations, attack alignment, a small room, dynamics and loudness metering. It writes the attack list to `out/music-work/notes.tsv` and an **unnormalized floating-point intermediate** that can exceed full scale. Use only **`out/music.wav`** for playback and mixing: 2,880,000 frames at 48 kHz, 24-bit stereo, starting at picture time zero. Keep the rests at 41.8 and 55.65; the drop is at 56.95, title at 58 and final chord at 58.911.
