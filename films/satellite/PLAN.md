# satellite: the plan

**The last satellite.** A communications satellite drifts alone in orbit after the Earth's lights go out.

## Story

We open on the night side of the Earth from low orbit: thousands of city lights sliding slowly beneath, strung along
coasts and roads, the thin green airglow standing over the horizon. A gold-wrapped communications satellite hangs over
it in the dawn light, its dish pointed down, and through it we hear the world: a crowd of faint radio voices and data.

Then the lights begin to go out. One coastal city first, then the country around it, then region after region, each
grid dropping in a few flickering seconds, the darkness spreading towards the horizon while the voices on the radio
drop out one by one into static. The last city, far off under the airglow, flickers and dies. The Earth below is black.

The satellite is alone. It keeps working: its telemetry beeps on, unanswered, and its dish turns slowly, searching.
Then it passes into the Earth's shadow: the sunlight on the gold foil goes orange, red, and out, and it becomes a
silhouette against the airglow. In the dark, far below, one small light comes on. The title.

No dialogue: the story is told by the lights on the Earth and by the radio.

## The world (all procedural)

- One fixed sun from behind-left (the approved look F), the Earth's night side below. The satellite stays nadir-pointing
  while the Earth turns beneath it at the true orbital rate (about 7.7 km/s of ground track), and the sun sinks with
  it, faster in the last act, until the satellite is in shadow.
- The lights go out by region: each region (a grid of about 1,000 km) has its own moment, a general wave from the
  first city out to the horizon, with towns flickering as their grid fails. The last city is placed where shot 6 looks.
- The sunset colour is computed from the height at which the sunlight grazes the atmosphere (Rayleigh extinction).

## Shot list (86 s, 24 fps, 1920x818)

| # | Time | Shot | Camera | What happens |
|---|---|---|---|---|
| 1 | 0-8 | S1_night | Wide, looking ahead and down along the track, tilting up to the horizon | Fade up on the night side: cities slide beneath, the green airglow over the horizon. Radio voices, faint |
| 2 | 8-16 | S2_satellite | The approved look F, a slow push in | The satellite over the lit Earth, sun from behind-left on the gold foil. Telemetry under the voices |
| 3 | 16-22 | S3_dish | Close, beside the dish, looking down past it at the Earth | The dish and its gold feed pointed at the cities; the voices clearer |
| 4 | 22-30 | S4_first | The dish's view, straight down, following the city as the Earth turns | A big city and the towns and roads round it. It flickers and goes dark, then the country around it. A voice cut off |
| 5 | 30-40 | S5_spread | From beside the satellite, out across the Earth to the horizon | Region after region goes out, the dark spreading to the horizon; the radio thins to static |
| 6 | 40-47 | S6_last | Long lens on the horizon, following the city | The last city, under the airglow, flickers and goes out. Static, then silence |
| 7 | 47-58 | S7_alone | Wide, slowly drawing back | The satellite alone over a black Earth, only the airglow and the stars. The telemetry beeps on |
| 8 | 58-64 | S8_search | Close on the dish and its gimbal | The dish turns slowly one way, then the other: searching |
| 9 | 64-74 | S9_sunset | Low and wide, the satellite against the airglow | The sunlight on the foil goes gold, orange, red, and out: the satellite becomes a silhouette |
| 10 | 74-80 | S10_light | Wide over the dark Earth, the satellite's silhouette above | Far below, one small light comes on, and stays |
| 11 | 80-86 | S11_title | White on black, JetBrains Mono | `satellite`, typed out; a Compilm film; made entirely in code by Claude Opus 5.5 |

## Sound

ElevenLabs, cached in `audio/cache/`: a low spacecraft hum under everything; a bed of radio voices and data that
thins with each region going out (busy, thinner, static); a voice cut off; the telemetry beep; the dish's servo; a
faint answering blip with the last light. Score: one Eleven Music composition, planned section by section: sparse,
cold, piano and low strings, the loss swelling in the blackout, near silence when the Earth is dark, one held note
for the sunset, a soft chord for the light and the title.
