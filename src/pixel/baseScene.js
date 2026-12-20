// Planetenbasis in der Kampfszene: feste Gebäude je Stufe (Feldlager, Außenposten, Festung) hinter dem Trupp
// und die Überfall-Animation. Rein optisch: das Ergebnis liefert die Spiellogik (state.base.lastRaid).
import { Bitmap } from './rig/bitmap.js';

const C = {
  bag: '#8a7a5a', bagD: '#5e5238', bagL: '#b09c74',
  steel: '#6a7284', steelD: '#3e4454', steelL: '#98a2b8', dark: '#1a1e28',
  conc: '#7c8496', concD: '#4c5262', concL: '#a8b0c2',
  tent: '#6a7a58', tentD: '#45523a', tentL: '#8a9a74',
  lamp: '#3ee0ff', flag: '#3ee0ff', flagD: '#1f8aa0', warn: '#ffcf3d', wood: '#5a4632',
};
const rect = (bm, x, y, w, h, c) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) bm.set(x + i, y + j, c); };
const bags = (bm, x, y, w, rows = 2) => {
  for (let r = 0; r < rows; r++) {
    const off = r % 2 ? 3 : 0;
    for (let i = -off; i < w; i += 6) {
      const bx = Math.max(0, x + i);
      const bw = Math.min(6, x + w - bx, x + i + 6 - bx);
      if (bw <= 0) continue;
      rect(bm, bx, y + r * 3, bw, 3, C.bag);
      rect(bm, bx, y + r * 3, bw, 1, C.bagL);
      rect(bm, bx, y + r * 3 + 2, bw, 1, C.bagD);
    }
  }
};
const tent = (bm, cx, apexY, baseY, half, c, cd, cl) => {
  for (let y = apexY; y <= baseY; y++) {
    const k = (y - apexY) / Math.max(1, baseY - apexY);
    const hw = Math.round(1 + k * half);
    for (let x = -hw; x <= hw; x++) bm.set(cx + x, y, x > hw * 0.35 ? cd : x < -hw * 0.5 ? cl : c);
  }
  rect(bm, cx - 1, baseY - 4, 3, 5, C.dark);
};
const flag = (bm, x, y, len) => {
  rect(bm, x, y, 1, len, C.steelL);
  rect(bm, x + 1, y, 5, 3, C.flag);
  rect(bm, x + 1, y + 2, 5, 1, C.flagD);
};
const tower = (bm, x, top, ground, w, roofC = C.steelD) => {
  rect(bm, x, top + 5, 2, ground - top - 5, C.steelD);
  rect(bm, x + w - 2, top + 5, 2, ground - top - 5, C.steelD);
  for (let y = top + 8; y < ground - 2; y += 6) { rect(bm, x + 2, y, w - 4, 1, C.steelD); }
  rect(bm, x - 2, top + 2, w + 4, 5, C.steel);
  rect(bm, x - 2, top + 2, w + 4, 1, C.steelL);
  rect(bm, x - 2, top + 6, w + 4, 1, C.steelD);
  rect(bm, x + 1, top + 3, w - 2, 2, C.dark);
  rect(bm, x - 3, top, w + 6, 2, roofC);
  rect(bm, x + w - 2, top + 3, 1, 2, C.lamp);
};
const wall = (bm, x, y, w, h) => {
  rect(bm, x, y, w, h, C.conc);
  rect(bm, x, y, w, 1, C.concL);
  rect(bm, x, y + h - 2, w, 2, C.concD);
  for (let j = y + 4; j < y + h - 2; j += 4) { rect(bm, x, j, w, 1, C.concD); for (let i = x + ((j - y) % 8 ? 3 : 7); i < x + w; i += 8) bm.set(i, j + 1, C.concD); }
};
const crenel = (bm, x, y, w) => { for (let i = 0; i < w; i += 6) { rect(bm, x + i, y, 4, 3, C.conc); rect(bm, x + i, y, 4, 1, C.concL); } };
const turret = (bm, x, y) => {
  rect(bm, x, y, 7, 3, C.steel); rect(bm, x, y, 7, 1, C.steelL);
  rect(bm, x + 2, y - 2, 4, 2, C.steelD);
  rect(bm, x + 5, y - 2, 6, 1, C.dark);
};

// posts: Standplätze der Verteidiger (x, y = Fußhöhe) im Bildraum des Gebäudes; right: vorderste Kante
const BUILD = {
  camp: {
    w: 38, h: 22, right: 37,
    posts: [[5, 18], [13, 18], [21, 18], [27, 18], [32, 18]],
    paint(bm) {
      const g = 21;
      tent(bm, 9, 7, 16, 8, C.tent, C.tentD, C.tentL);
      tent(bm, 24, 11, 16, 5, C.tent, C.tentD, C.tentL);
      rect(bm, 30, 12, 4, 4, C.wood); rect(bm, 30, 12, 4, 1, '#7a6244');
      bags(bm, 0, 17, 38, 2);
      flag(bm, 35, 5, 12);
      rect(bm, 0, g, 38, 1, C.bagD);
    },
  },
  outpost: {
    w: 62, h: 36, right: 61,
    posts: [[6, 28], [14, 28], [22, 28], [30, 28], [38, 28]],
    paint(bm) {
      // Bunkerkuppel
      for (let y = 10; y <= 28; y++) {
        const k = (y - 10) / 18;
        const hw = Math.round(16 * Math.sqrt(1 - Math.pow(1 - k, 2) * 0.96));
        for (let x = -hw; x <= hw; x++) bm.set(18 + x, y, x > hw * 0.5 ? C.concD : y < 13 ? C.concL : C.conc);
      }
      rect(bm, 8, 19, 20, 3, C.dark);
      rect(bm, 10, 20, 3, 1, C.warn); rect(bm, 23, 20, 3, 1, C.warn);
      rect(bm, 14, 24, 8, 5, C.steelD); rect(bm, 17, 24, 2, 5, C.dark);
      // Wachturm
      tower(bm, 44, 6, 32, 10);
      flag(bm, 49, 0, 7);
      bags(bm, 0, 29, 42, 2);
      bags(bm, 56, 29, 6, 2);
      rect(bm, 0, 35, 62, 1, C.bagD);
    },
  },
  fortress: {
    w: 94, h: 46, right: 93,
    posts: [[22, 24], [30, 24], [38, 24], [46, 24], [54, 24], [62, 24], [70, 24], [78, 24]],
    paint(bm) {
      wall(bm, 0, 26, 94, 19);
      crenel(bm, 16, 23, 62);
      // Tor
      rect(bm, 40, 31, 14, 14, C.dark);
      for (let i = 42; i < 54; i += 3) rect(bm, i, 31, 1, 14, C.steelD);
      rect(bm, 40, 29, 14, 2, C.steel);
      rect(bm, 41, 30, 2, 1, C.warn); rect(bm, 51, 30, 2, 1, C.warn);
      // Türme mit Geschützen
      for (const tx of [1, 78]) {
        rect(bm, tx, 8, 15, 37, C.conc);
        rect(bm, tx, 8, 15, 1, C.concL); rect(bm, tx + 12, 8, 3, 37, C.concD);
        crenel(bm, tx - 1, 5, 17);
        rect(bm, tx + 4, 14, 6, 3, C.dark); rect(bm, tx + 4, 24, 6, 3, C.dark);
        rect(bm, tx + 5, 15, 2, 1, C.lamp);
      }
      turret(bm, 14, 12);
      turret(bm, 67, 12);
      // Kommandoturm und Antenne
      rect(bm, 36, 12, 22, 12, C.steel); rect(bm, 36, 12, 22, 1, C.steelL); rect(bm, 36, 23, 22, 1, C.steelD);
      for (let i = 38; i < 56; i += 5) rect(bm, i, 16, 3, 2, C.lamp);
      rect(bm, 46, 2, 1, 10, C.steelL); rect(bm, 44, 5, 5, 1, C.steelL);
      flag(bm, 8, 0, 6); flag(bm, 85, 0, 6);
      rect(bm, 0, 45, 94, 1, C.concD);
    },
  },
};

export { C as BASE_COLORS, rect as bmRect, bags as bmBags, tent as bmTent, flag as bmFlag, tower as bmTower, wall as bmWall, crenel as bmCrenel, turret as bmTurret };

const cache = {};
/** Vorgerendertes Gebäude (Canvas) und Maße einer Stufe. */
export function baseSprite(tierId) {
  if (cache[tierId]) return cache[tierId];
  const b = BUILD[tierId] ?? BUILD.camp;
  const bm = new Bitmap(b.w, b.h);
  b.paint(bm);
  bm.outline('#0a0d14');
  const out = { canvas: bm.toCanvas(), w: b.w, h: b.h, posts: b.posts, right: b.right };
  cache[tierId] = out;
  return out;
}
