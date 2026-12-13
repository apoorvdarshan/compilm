import { Film } from './film.js';
import { FPS, FRAMES } from './story.js';

const q = new URLSearchParams(location.search);
const canvas = document.getElementById('film');
const w = Number(q.get('w') ?? 1080), h = Number(q.get('h') ?? 1920);
const film = new Film(canvas, w, h, { test: q.get('test'), only: q.get('only'), with: q.get('with'), pick: q.get('pick') });
window.film = film;
try { await film.init(); } catch (e) { film.error = String(e.stack || e); console.error(film.error); }

if (!q.has('render') && film.ready) {
  // Watching it live: real time; space pauses, the arrow keys step (shift: 1 s).
  const fit = () => { const k = Math.min(innerWidth / w, innerHeight / h); canvas.style.width = `${w * k}px`; canvas.style.height = `${h * k}px`; };
  fit(); addEventListener('resize', fit);
  const hud = document.getElementById('hud');
  let t = Number(q.get('t') ?? 0), playing = !q.has('t'), last = performance.now();
  const audio = new Audio('./out/mix.wav');
  addEventListener('keydown', (e) => {
    if (e.key === ' ') { playing = !playing; if (playing) { audio.currentTime = t; audio.play().catch(() => {}); } else audio.pause(); }
    if (e.key === 'ArrowRight') t += e.shiftKey ? 1 : 1 / FPS;
    if (e.key === 'ArrowLeft') t -= e.shiftKey ? 1 : 1 / FPS;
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