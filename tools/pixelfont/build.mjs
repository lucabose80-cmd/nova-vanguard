// Erzeugt glyphs.json (Rechtecke je Farbe) für build.py. Aufruf: node tools/pixelfont/build.mjs
import { writeFileSync } from 'node:fs';
import { GLYPHS, PAL, PUA } from './glyphs.mjs';
const N = 12;
const out = { pal: PAL, glyphs: [], pua: PUA };
const seen = new Map();
for (const [key, rows] of Object.entries(GLYPHS)) {
  const rk = JSON.stringify(rows);
  const cps0 = [...key].map((c) => c.codePointAt(0)).filter((c) => c !== 0xfe0f);
  if (cps0.length === 1 && seen.has(rk)) { seen.get(rk).cpsAll.push(cps0[0]); continue; }
  const grid = Array.from({ length: N }, () => Array(N).fill(null));
  rows.forEach((r, y) => [...r].forEach((ch, x) => { if (ch !== '.') grid[y + 1][x + 1] = ch; }));
  // Kontur (8er-Nachbarschaft)
  const full = grid.map((r) => r.slice());
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (!grid[y][x]) {
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (grid[y + dy]?.[x + dx]) full[y][x] = 'k';
  }
  const layers = {};
  for (let y = 0; y < N; y++) {
    let x = 0;
    while (x < N) {
      const c = full[y][x];
      if (!c) { x++; continue; }
      let x2 = x; while (x2 + 1 < N && full[y][x2 + 1] === c) x2++;
      (layers[c] ??= []).push([x, y, x2 - x + 1]);
      x = x2 + 1;
    }
  }
  const cps = [...key].map((c) => c.codePointAt(0)).filter((c) => c !== 0xfe0f);
  const ent = { cps, cpsAll: [], layers };
  if (cps.length === 1) seen.set(rk, ent);
  out.glyphs.push(ent);
}
writeFileSync(new URL('./glyphs.json', import.meta.url), JSON.stringify(out));
console.log(out.glyphs.length, 'Symbole');
