// The Moon Is Late: the one clock. Picture, Blood sims and sound all read these times.
// 24 fps, 1080x1920, 52.5 s = frames 1..1260. Second t is frame Math.round(t*24)+1.
export const FPS = 24, W = 1080, H = 1920, SECONDS = 52.5, LAST = 1260;
export const fr = t => Math.round(t * FPS) + 1;
// id: [first frame, last frame, set, what we see]
export const SHOTS = {
  s01: [1, 96, 'paddy', 'Sunset. A huge moon snores face down in a flooded rice field. Slow push in.'],
  s02: [97, 168, 'paddy', 'Side track: girl rides past left to right, leaves frame, brakes, walks the scooter back in.'],
  s03: [169, 204, 'paddy', 'HERO. Behind her, low: small girl and scooter on the road, giant moon asleep in the mirror water.'],
  s04: [205, 240, 'paddy', 'Close on the frog on top of the moon. It stares. One slow blink. Croak.'],
  s05: [241, 312, 'paddy', 'She prods its cheek with a long bamboo pole; the cheek wobbles. She honks. Nothing.'],
  s06: [313, 408, 'paddy', 'The moon rolls over toward us, face up, grumbles and pulls the water up to its chin like a blanket.'],
  s07: [409, 480, 'village', 'Darker. Villagers seen from behind (and a cat) look up from the lane at an empty sky.'],
  s08: [481, 576, 'paddy', 'Rope from moon to scooter. Throttle, wheel spins, rope snaps tight, the moon pops out of the mud: plop.'],
  s09: [577, 672, 'village', 'Down the lane toward camera: she tows it, it bounces off roofs, lamps and walls light up as it passes.'],
  s10: [673, 744, 'village', 'Side on: it drags a washing line away, sheets and socks trailing; the cat is now riding on top.'],
  s11: [745, 792, 'village', 'Front close: girl leaning over the handlebars, determined; sleeping moon wearing laundry fills the sky behind.'],
  s12: [793, 888, 'hill', 'Up the hill road, rope tight, scooter straining, whole valley and last pink light below.'],
  s13: [889, 960, 'hill', 'The moon face, close: one eye, then both, a huge yawn; it notices the sky; starts to float.'],
  s14: [961, 1032, 'hill', 'From behind her: it rises and brightens; a wave of silver runs over the fields below.'],
  s15: [1033, 1104, 'hill', 'Straight up: moon climbing, stars switching on around it, fireflies rising past the lens.'],
  s16: [1105, 1164, 'hill', 'She waves, small. Tilt up the dangling rope: her scooter is still tied to it, swinging, headlight on.'],
  s17: [1165, 1260, 'hill', 'Wide: she trudges home along the silver road under the moon and the hanging scooter. Title. At 50.8 the scooter honks up there: she stops and looks up.'],
};
// Beats in seconds that more than one department must hit.
export const CUES = {
  snore_in: [0.4, 3.0], snore_out: [1.6, 4.2], ride_by: 4.9, brake: 5.7, back_in: 6.3,
  frog_blink: 9.2, croak: 9.6, prod: [10.6, 11.2, 11.8], honk: [12.3, 12.6], roll_start: 13.2, roll_end: 14.8,
  blanket: 15.4, lamp_flicker: 18.4, knot: 20.4, throttle: 21.2, rope_snap: 22.2, plop: 23.0,
  bounce: [24.8, 25.7, 26.6, 27.4], laundry_grab: 28.9, cat_lands: 30.0, climb: 33.0, rope_tight: 35.2,
  eye1: 37.4, eyes: 37.9, yawn: [38.3, 39.3], lift: 39.5, silver_wave: [40.4, 42.6], stars_on: [42.8, 45.0],
  wave: 46.2, scooter_seen: 47.6, title: 48.8, last_meep: 50.8,
};
// Shared scene properties, 0..1 (shots key them, materials read them): see kit.js globals.
export const LOOK = { dusk: 'sunset 0 -> moonlit night 1', glow: 'how brightly the moon shines 0..1' };
