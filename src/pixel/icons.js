// Pixel-Symbole für das Purge-Event: Nest, Ehrenmal, Bunker, Emblem. Gleiche Technik wie die Figuren
// (Raster mit Palette, Bitmap), damit alles aus einem Guss ist. Im Spiel trägt das Event einen eigenen Namen,
// "Purge" ist nur die interne Bezeichnung.
import { Bitmap } from './rig/bitmap.js';

const ICONS = {
  // Brutnest: violette Chitinkuppel mit leuchtenden Eiern und dunklem Schlund
  nest: {
    pal: { 1: '#6a2ea8', 2: '#36185e', 3: '#a874e8', a: '#b6ff3d', w: '#eaffb0', m: '#12061f' },
    rows: [
      '......3..3......',
      '.....313313.....',
      '....31133111....',
      '...3111aa1111...',
      '..311a1aw1a112..',
      '..31111aa11112..',
      '.3111a1111a1112.',
      '.31111mmmm11112.',
      '3111aammmmaa1112',
      '311111mmmmm11112',
      '3111a1mmmmm1a112',
      '211111mmmmm11112',
      '.22111mmmm11122.',
      '..22211111122...',
      '...222222222....',
      '................',
    ],
  },
  // Ehrenmal: Steinstele mit ewiger Flamme
  memorial: {
    pal: { 1: '#8a93a8', 2: '#4a5268', 3: '#c8d0e0', a: '#ff8a2a', w: '#ffe08a', c: '#2a3040' },
    rows: [
      '.......a........',
      '......aaa.......',
      '......awa.......',
      '......aaa.......',
      '.....333333.....',
      '....31111112....',
      '....31cccc12....',
      '....311cc112....',
      '....31cccc12....',
      '....311cc112....',
      '....31111112....',
      '...3111111112...',
      '..33333333332...',
      '..22222222222...',
      '................',
      '................',
    ],
  },
  // Bunker: Betonkuppel mit Panzertür und Warnstreifen
  bunker: {
    pal: { 1: '#7a8294', 2: '#4a5060', 3: '#aab2c4', k: '#1a1e28', y: '#ffcf3d', d: '#2a2e3a', a: '#3ee0ff' },
    rows: [
      '................',
      '......3333......',
      '....33111133....',
      '...3111111112...',
      '..311a1111a112..',
      '..31111111111...',
      '.3111dddddd1112.',
      '.311dyyddyydd12.',
      '.311dddkkddd112.',
      '.311ddkkkkdd112.',
      '.311ddkkkkdd112.',
      '.311ddkkkkdd112.',
      '3333333333333322',
      '2222222222222222',
      '................',
      '................',
    ],
  },
  // Emblem des Events: gespaltenes Auge des Schwarms
  emblem: {
    pal: { 1: '#8a3cff', 2: '#4a1a90', 3: '#d9a0ff', a: '#b6ff3d', k: '#12061f', w: '#eaffb0' },
    rows: [
      '......2222......',
      '....22333322....',
      '...2331111332...',
      '..231111111132..',
      '.23111kkkk1112..',
      '.2311kaaaak112..',
      '231.1kaakakk.12.',
      '231.1kaakakk.12.',
      '.2311kaaaak112..',
      '.23111kkkk1112..',
      '..231111111132..',
      '...2331111332...',
      '....22333322....',
      '......2222......',
      '................',
      '................',
    ],
  },
  // ---- Planetenbasis: Stufen Feldlager, Außenposten, Festung; Hauptquartier eigen/fremd ----
  base_camp: {
    pal: { t: '#c8b890', s: '#8a7a56', d: '#4a4030', k: '#1a1610', c: '#3ee0ff', w: '#e8ecff', b: '#6a5a3a' },
    rows: [
      '.......c........',
      '.......cc.......',
      '.......k........',
      '.......k........',
      '.......k........',
      '......ttt.......',
      '.....ttwtt......',
      '....tttkttt.....',
      '...ttttkktts....',
      '..ttttkkkttts...',
      '.bbbbbbbbbbbbb..',
      '.bdbdbdbdbdbdb..',
      '................',
      '................',
      '................',
      '................',
    ],
  },
  base_outpost: {
    pal: { 1: '#8a93a8', 2: '#4a5268', 3: '#c8d0e0', k: '#1a1e28', c: '#3ee0ff', y: '#ffcf3d', d: '#2a2e3a' },
    rows: [
      '..........c.....',
      '..........cc....',
      '..........k.....',
      '....33333.k.....',
      '....31111.33333.',
      '....3k1k1.31111.',
      '....31111.3k1k12',
      '....3111122211112',
      '..3333333333311.',
      '.31111111111112.',
      '.31dddyyddd1112.',
      '.311ddkkddd1112.',
      '.311ddkkddd1112.',
      '.22222222222222.',
      '................',
      '................',
    ].map((r) => r.slice(0, 16)),
  },
  base_fortress: {
    pal: { 1: '#8a93a8', 2: '#4a5268', 3: '#c8d0e0', k: '#1a1e28', c: '#3ee0ff', y: '#ffcf3d', d: '#2a2e3a', r: '#ff5a4a' },
    rows: [
      '.......c........',
      '.......cc.......',
      '..3.3..k..3.3...',
      '.3313..k.3313...',
      '.3113333331132..',
      '.3k132111k1132..',
      '.3113211111132..',
      '.31111111111132.',
      '.31rr11111rr112.',
      '.311ddyyyddd112.',
      '.311dddkkddd112.',
      '.311dddkkddd112.',
      '3333333333333332',
      '2222222222222222',
      '................',
      '................',
    ],
  },
  hq_own: {
    pal: { 1: '#8a93a8', 2: '#4a5268', 3: '#c8d0e0', k: '#1a1e28', c: '#3ee0ff', y: '#ffcf3d', d: '#2a2e3a', w: '#e8ecff' },
    rows: [
      '.......c........',
      '.......cccc.....',
      '.......k........',
      '.......k........',
      '....3333333.....',
      '...311111112....',
      '..3111www1112...',
      '..3111kkk1112...',
      '.333333333333.2.',
      '.31cc1cc1cc112..',
      '.31cc1cc1cc112..',
      '.31111ddd1111 2.'.replace(' ', ''),
      '.3111dkkkd1112..',
      '3333333333333332',
      '2222222222222222',
      '................',
    ],
  },
  hq_foe: {
    pal: { 1: '#8a6a70', 2: '#4a2a34', 3: '#d0a0a8', k: '#1a1018', c: '#ff5a4a', y: '#ffcf3d', d: '#2a1a20', w: '#ffe0e0' },
    rows: [
      '.......c........',
      '.......cccc.....',
      '.......k........',
      '.......k........',
      '....3333333.....',
      '...311111112....',
      '..3111www1112...',
      '..3111kkk1112...',
      '.333333333333.2.',
      '.31cc1cc1cc112..',
      '.31cc1cc1cc112..',
      '.311111ddd111 2.'.replace(' ', ''),
      '.3111dkkkd1112..',
      '3333333333333332',
      '2222222222222222',
      '................',
    ],
  },
};

export const ICON_IDS = Object.keys(ICONS);
const cache = new Map();

/** Canvas eines Symbols (mit dunklem Umriss, 1 Pixel pro Rasterpunkt). */
export function iconCanvas(name) {
  const d = ICONS[name];
  const w = Math.max(...d.rows.map((r) => r.length));
  const bm = new Bitmap(w + 2, d.rows.length + 2);
  bm.blit(d.rows, d.pal, 1, 1);
  bm.outline('#0a0412');
  return bm.toCanvas();
}

/** Data-URL eines Symbols (zwischengespeichert). Ohne Canvas (Tests) leer. */
export function iconUrl(name) {
  if (cache.has(name)) return cache.get(name);
  let url = '';
  try {
    url = iconCanvas(name).toDataURL();
  } catch {
    url = '';
  }
  cache.set(name, url);
  return url;
}

/** Icon-Name der Planetenbasis nach Stufe (0 Feldlager, 1 Außenposten, 2 Festung). */
export const baseIconName = (level) => ['base_camp', 'base_outpost', 'base_fortress'][level] ?? 'base_camp';
