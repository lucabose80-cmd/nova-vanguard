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

  guardian: {
    pal: { 1: '#6f7784', 2: '#4a515c', 3: '#a3abb8', 4: '#363b44', a: '#ff9e3d', w: '#ffe0b0', k: '#1d1f24', y: '#f2c230' },
    half: [
      '..........1111111111',
      '.......1113333333333',
      '.....113333333333333',
      '....1333333331111111',
      '...13333331111111111',
      '...13333111111111111',
      '..133331111111111111',
      '..133311111111111111',
      '..13331kkkkkkkkkkkkk',
      '..1331kaaaaaaaaaaaaa',
      '..1331kawwaaaaaaaaaa',
      '..1331kkkkkkkkkkkkkk',
      '..133111111111111111',
      '..133112222222222222',
      '..13311222k2k2k2k2k2',
      '..13311222k2k2k2k2k2',
      '...1311222222222222y',
      '...11111222222222222',
      '...333..112222222222',
      '.3333331111111111111',
      '33333333133331111111',
      '333333331333111yyy11',
      '333333331331111y1y11',
      '333311111331111yyy11',
      '331111111131111111111'.slice(0, 20),
      '31111111121111111111',
      '11111111221111111111',
      '21111112221111111112',
      '22222222221111111122',
      '42222222221111111122',
      '44222222222111111122',
    ],
  },
  medic: {
    pal: { 1: '#56606e', 2: '#3b424d', 3: '#7f8a99', 4: '#2c3139', a: '#d63a3a', h: '#e0a35a', H: '#b07a3a', s: '#ffd6b0', S: '#e8a987', e: '#2a1a3a', w: '#ffffff', p: '#ff9aa8', m: '#c25a6a' },
    half: [
      '...........111111111',
      '........111333333333',
      '......1133333333333a',
      '.....133333333333aaa',
      '....133333333333333a',
      '....1333333333333333',
      '....1111111111111111',
      '...hhh22222222222222',
      '...hhhhhhhHHhhhhhhhh',
      '...hhhhhHHssssssssss',
      '...hhhhHsssssssssss',
      '...hhhhssssssssssss',
      '...hhhsssseeeesssss',
      '...hhhssseweeeessss',
      '...hhhssseeeeeessss',
      '...hhhsssseeeesssss',
      '...hhhsppssssssssss',
      '...hhhsppsssssssss',
      '....hhSsssssssssmmm',
      '....hhSSsssssssssss',
      '.....hhSSSssssssss',
      '.......SSSSSssssss',
      '..........SSSSSSSS',
      '.........111122222',
      '....11113333111111',
      '..1133333331111111',
      '.133333333111111aaa',
      '1333333331111111a1a',
      '1333333311111111aaa',
      '1333333311111111111',
      '1333333311111111111',
      '1333333211111111111',
    ],
  },
  sniper: {
    pal: { 1: '#8f7a55', 2: '#665638', 3: '#b8a37a', 4: '#4a4236', v: '#ff5c3d', V: '#8a2a1a', w: '#ffd2c2', a: '#3a3f2f', A: '#2a2e22', s: '#ffd6b0', S: '#e8a987', k: '#1d1730' },
    half: [
      '...........111111111',
      '........113333333333',
      '......13333333333333',
      '.....133333331111111',
      '....1333331111111111',
      '...13333111111111111',
      '...1333111kkkkkkkkkk',
      '..1333111kssssssssss',
      '..133311kssssssssss',
      '..13331kVVVVVVVVVVVV',
      '..13331Vwwvvvvvvvvvv',
      '..13331Vwvvvvvvvvvvv',
      '..13331VvvvvvvvvvVVV',
      '..13331kVVVVVVVVVkss',
      '..133311ksssssssssss',
      '..133311aaaaaaaaaaaa',
      '..13331aaaaAaaaaaaaa',
      '..1333aaaaAAaaaaaaaa',
      '..1333aaaAAaaaaaaaaa',
      '..13331aaaaaaaaaaaaa',
      '..133311AAAAAAAAAAAA',
      '.13333111111122222kk',
      '.133333111111222222k',
      '1333333311111122222k',
      '13333333111111122222',
      '13333331111111112222',
      '13333311111111111222',
      '13333311111111111122',
      '13333111111111111122',
      '13331111111111111112',
    ],
  },
  soldier: {
    pal: {
      1: '#5d6650', 2: '#3d4436', 3: '#8a947a', 4: '#2a2e25', a: '#e8742a', A: '#a8521c',
      v: '#ffb13d', V: '#a8641c', w: '#fff1c9', k: '#1d1f24', g: '#5a5f52', b: '#2b2620', s: '#6b7080',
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

/** Porträt für ein Charakterobjekt (derzeit pro Klasse; null, wenn keins existiert). */
export function portraitFor(c) {
  return getPortrait(c.classId);
}
