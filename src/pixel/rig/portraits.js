// Frontale Steckbrief-Porträts (Detailstufe 3). Gezeichnet wird nur die linke Hälfte,
// die rechte entsteht gespiegelt und etwas dunkler (Licht von links).
import { Bitmap } from './bitmap.js';
import { shadeLayer, selOutline } from './shading.js';

const MIRROR_MAP = { 3: '1', w: 'v', W: 'v' };

function mirrorRows(half, extra = {}) {
  return half.map((row, y) => {
    const right = [...row].reverse().map((c) => MIRROR_MAP[c] ?? c).join('');
    let full = row + right;
    for (const [x, ch] of extra[y] ?? []) full = full.slice(0, x) + ch + full.slice(x + 1);
    return full;
  });
}

export const PORTRAITS = {
  soldier: {
    pal: {
      1: '#4f8a4a', 2: '#33603a', 3: '#8fcf6a', 4: '#22402a', a: '#ffcf5c', A: '#c98f2a',
      v: '#3ee0ff', V: '#1d6f8a', w: '#e6fdff', k: '#16241a', g: '#5a6b5c', b: '#3a2f2a', s: '#59607a',
    },
    half: [
      '.............1111111',
      '..........1113333333',
      '........113333333333',
      '.......1333333311111',
      '......13333331111111',
      '.....133333111111111',
      '.....133331111111111',
      '....1333311111111111',
      '....133331VVVVVVVVVV',
      '....13331Vwwvvvvvvvv',
      '....1333Vwwvvvvvvvvv',
      '....133Vwwvvvvvvvvvv',
      '...a133Vwvvvvvvvvvvv',
      '..aa133Vvvvvvvvvvvvv',
      '..aa133Vvvvvvvvvvvvv',
      '...a133VVvvvvvvvvvvv',
      '....1331VVVVVVVVVVVV',
      '....13111111111111111'.slice(0, 20),
      '....1311122222222222',
      '.....1112kgkgkgkgkgk',
      '......112kkkkkkkkkkk',
      '.......1122222222222',
      '..........44kkkkkkkk',
      '.........11112222222',
      '...333..113333111111',
      '.33333313333331111a1',
      '3333333113333111aaa1',
      '333333311333111aaaaA',
      '33311111133111111aA1',
      '31111111131111111111',
      '11111111211bbbbbbbbb',
      '11111112211bsssssbbb',
      '21111122211bbbbbbbbb',
      '22222222211111111111',
      '42222222211111111111',
      '44222222221111111111',
    ],
  },
};

const cache = {};

/** Porträt als Canvas; null, wenn es für die Klasse noch keins gibt. */
export function getPortrait(id) {
  if (id in cache) return cache[id];
  const def = PORTRAITS[id];
  if (!def) return (cache[id] = null);
  const rows = mirrorRows(def.half, def.extra);
  const w = Math.max(...rows.map((r) => r.length)) + 2;
  const bm = new Bitmap(w, rows.length + 2);
  bm.blit(rows, def.pal, 1, 1);
  shadeLayer(bm, 0.6);
  selOutline(bm);
  return (cache[id] = bm.toCanvas());
}
