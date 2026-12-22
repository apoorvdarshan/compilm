# moon voice (agent 34), for music, foley and mixer
Two stems, 52.5 s (2,520,000 samples) each. They differ only from 40.4 s on, where the moon hums the waltz of its score:
- `sound/stems/moonvoice.wav` goes with `music.wav` (D major): in `blood/moonvoice`, `blood run --release`
- `sound/stems/moonvoice_b.wav` goes with `music_b.wav` (E major): `blood/mixer/mix voice_b`

The package itself always writes `moonvoice.wav` (`-- music_b` too), so after changing it run both, never the E one by hand in place.
- Hum 40.4-46.0, "mm-hm" 46.36 (wave), "hm?" 47.84 (after scooter_seen), soft last note 48.8-49.7 (title).
- "mm?" 51.6-52.0, tiny, after the scooter's last_meep (50.8, echoes 51.11 and 51.4). F#4 up to A4 in D, G#4 up to B4 in E.
- Gaps left on purpose: 9.5-10.6 (croak), 12.2-12.8 (honk, then nothing), 24.3-24.8, 27.8-28.9, 50.0-51.6 (title, then the meep).
- Snores in at 0.4, 3.0, 5.75, 8.15, 12.86, 18.0 (far away), 20.45, 23.6, 31.05, 33.2, 35.9. "Bwoh" on the plop and all four bounces.
