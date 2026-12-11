import { Film } from './film.js';
import { FPS, FRAMES } from './story.js';
import { forceLook } from './look.js';

const q = new URLSearchParams(location.search);
const canvas = document.getElementById('film');
const w = Number(q.get('w') ?? 1920), h = Number(q.get('h') ?? 818);
if (q.has('look')) forceLook(q.get('look'));
const film = new Film(canvas, w, h);
window.film = film;
try { await film.init(); } catch (e) { film.error = String(e.stack || e); console.error(film.error); }

if (!q.has('render') && film.ready) {
  // Watching it live: plays in real time with the sound; space pauses, the arrow keys step.
  canvas.style.width = '100vw'; canvas.style.height = `${100 * h / w}vw`;
  const hud = document.getElementById('hud');
  let t = Number(q.get('t') ?? 0), playing = !q.has('t'), last = performance.now();
  const audio = new Audio('../out/seed_mix.wav');
  addEventListener('keydown', (e) => {
    if (e.key === ' ') { playing = !playing; if (playing) { audio.currentTime = t; audio.play().catch(() => {}); } else audio.pause(); }
    if (e.key === 'ArrowRight') t += e.shiftKey ? 5 : 1 / FPS;
    if (e.key === 'ArrowLeft') t -= e.shiftKey ? 5 : 1 / FPS;
  });
  const loop = async (now) => {
    if (playing) t += (now - last) / 1000;
    last = now;
    if (t >= FRAMES / FPS) t = 0;
    t = Math.max(0, t);
    await film.renderFrame(Math.floor(t * FPS) + 1, 1);
    hud.textContent = `${t.toFixed(2)} s  frame ${Math.floor(t * FPS) + 1}  ${film.gpu}`;
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}