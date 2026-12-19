// The one clock. Picture and sound both read these times (seconds).
export const fps = 30, W = 1080, H = 1920, duration = 46;

// name: the shot. mod: the file in src/shots/ that draws it (one file may draw
// several shots). t0 inclusive, t1 exclusive. Every t0 is a cut.
export const shots = [
  {name:'palm',    mod:'palm',    t0:0,    t1:7.4},
  {name:'her',     mod:'face',    t0:7.4,  t1:10.0},
  {name:'first',   mod:'first',   t0:10.0, t1:13.0},
  {name:'room',    mod:'room',    t0:13.0, t1:19.0},
  {name:'door',    mod:'door',    t0:19.0, t1:20.8},
  {name:'street',  mod:'street',  t0:20.8, t1:26.8},
  {name:'inserts', mod:'inserts', t0:26.8, t1:29.2},
  {name:'sky',     mod:'sky',     t0:29.2, t1:36.2},
  {name:'shut',    mod:'face',    t0:36.2, t1:39.6},
  {name:'inside',  mod:'inside',  t0:39.6, t1:46.0},
];
export const overlays = ['fx','title'];

// Story beats, absolute seconds. Animate to these; the sound hits them too.
export const beats = {
  // palm 0–7.4: her own left palm, seen through her eyes
  scratch1:0.9, scratch2:1.5,      // a fingernail drags across the itch
  macroCut:3.4,                    // cut (or whip push) into the centre of the palm
  twitch:3.9,                      // the seam quivers
  opens:4.4,                       // the lids part, wet
  irisIn:4.9,                      // the iris rolls down into view
  dartL:5.3, dartR:5.7,            // it looks around the room
  lock:6.2,                        // it finds the lens (her). Sting.
  pin:6.4,                         // its pupil shrinks
  // her 7.4–10: extreme close-up of her eyes
  gasp:7.5, shrink:7.9,            // her pupils shrink, irises tremble
  glance:9.4,                      // a wet blink somewhere behind her; her eyes flick to it
  // first 10–13: the wall behind her
  wallEye:10.8, wallEye2:11.7, wallEye3:12.1, turn:12.5,
  // room 13–19
  waveStart:13.2, waveEnd:16.2,    // eyes open across walls, ceiling, floor
  roomLock:16.9,                   // every eye snaps to her at once. Hit.
  roomBlink:17.8,                  // they all blink together
  stepBack:18.2,
  // door 19–20.8
  doorBurst:19.0, peephole:19.9,
  // street 20.8–26.8
  streetWave:21.2, streetWaveEnd:24.5, streetLock:25.2,
  // inserts 26.8–29.2: four pictures, 0.6 s each
  insert1:26.8, insert2:27.4, insert3:28.0, insert4:28.6,
  // sky 29.2–36.2
  lookUp:29.2, tear:30.0, domeStart:30.6, domeEnd:33.2,
  moonOpens:33.4, moonFinds:34.4, moonPin:35.0, // the last one is the loudest moment in the film
  // shut 36.2–39.6
  squeeze:37.0, fadeOut:38.0, black:38.6, silence:39.0,
  // inside 39.6–46
  herEyeOpens:40.4, pullBack:41.4, reveal:43.0, // her eye is the eye in someone else's palm
  nail1:44.0, nail2:44.5,          // a finger scratches beside it
  title:44.4, end:45.8,            // cut to black; the film loops to 0
};

// Her heart: the time of every beat from the first gasp to the black. It
// speeds up to the moon and stops with the picture. Sound and picture share it.
export const heartbeats = (()=>{
  const out=[]; let t=beats.gasp;
  while(t<beats.black){ out.push(+t.toFixed(3)); const k=Math.min(1,(t-beats.gasp)/(beats.moonPin-beats.gasp)); t+=60/(72+88*k*k); }
  return out;
})();
// Moments the fx overlay hits with an impact frame. Shots must not flash or invert here themselves.
export const impacts = [beats.lock, beats.roomLock, beats.streetLock, beats.moonPin];
