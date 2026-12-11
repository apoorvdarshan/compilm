// The last card: white on black, the title, the studio, the credit, each fading up in turn.
import * as THREE from 'three';
import { inv, smooth } from './util.js';

export async function buildTitle(w, h) {
  try { const font = new FontFace('JetBrains Mono', 'url(../assets/JetBrainsMono-Regular.woff2)'); await font.load(); document.fonts.add(font); }
  catch (e) { console.warn(`[film] the title font did not load: ${e}`); }
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const ctx = cv.getContext('2d'), tex = new THREE.CanvasTexture(cv), k = h / 818;
  tex.colorSpace = THREE.SRGBColorSpace; tex.minFilter = THREE.LinearFilter; tex.generateMipmaps = false;
  const lines = [['seed', 150, 0.445, 0.16, '#ebf0ff'], ['a Compilm film', 27, 0.64, 0.08, '#c6cbd8'], ['made entirely in code by Claude Fable 5.2', 20, 0.705, 0.05, '#9499a6']];
  return {
    tex,
    draw(t) {
      ctx.globalAlpha = 1; ctx.fillStyle = '#000'; ctx.fillRect(0, 0, w, h);
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      lines.forEach(([txt, size, y, sp, colour], i) => {
        const tin = 84.6 + 0.9 * i, a = smooth(inv(tin, tin + 1.2, t)) * (1 - smooth(inv(89.2, 89.95, t)));
        if (a <= 0) return;
        const px = Math.round(size * k);
        ctx.globalAlpha = a; ctx.fillStyle = colour; ctx.font = `${px}px "JetBrains Mono", monospace`; ctx.letterSpacing = `${(sp * px).toFixed(1)}px`;
        ctx.fillText(txt, w / 2 + sp * px / 2, y * h);
      });
      tex.needsUpdate = true;
    },
  };
}