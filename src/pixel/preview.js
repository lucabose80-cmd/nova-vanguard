// Entwickler-Vorschau aller Figuren und Animationen: /preview.html
import { getRig, CHARACTERS } from './rig/rig.js';

const out = document.getElementById('out');
const S = 5;
for (const id of Object.keys(CHARACTERS)) {
  const anims = getRig(id);
  const h = document.createElement('h3');
  h.textContent = id;
  out.appendChild(h);
  const row = document.createElement('div');
  row.className = 'row';
  for (const [name, frames] of Object.entries(anims)) {
    frames.forEach((f) => {
      const c = document.createElement('canvas');
      c.width = f.w * S;
      c.height = f.h * S;
      c.title = name;
      const ctx = c.getContext('2d');
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(f.img, 0, 0, f.w * S, f.h * S);
      ctx.fillStyle = '#ff0';
      ctx.fillRect(f.ax * S, f.ay * S, S, S);
      row.appendChild(c);
    });
  }
  out.appendChild(row);
}
