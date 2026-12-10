// Fahrzeuge als Pixel-Sprites (Seitenansicht, nach rechts). Zwei Bilder pro Fahrzeug
// für Fahrt- bzw. Schwebeanimation. Läufer und Gleiter kommen prozedural aus vehicleArt.js.
import { Bitmap } from './bitmap.js';
import { shadeLayer, selOutline } from './shading.js';
import { drawnVehicle } from './vehicleArt.js';

const STEEL = { 1: '#5d6650', 2: '#3d4436', 3: '#8a947a', 4: '#2a2e25', a: '#e8742a', w: '#fff1c9', g: '#ffb13d', k: '#1d1f24', t: '#2b2620', T: '#4a4236', s: '#6b7080', r: '#d63a3a', W: '#eef2f8' };

const SPRITES = {
  // Sanitätsgleiter: schwebt, rotes Kreuz
  medevac: {
    anchor: [12, 12],
    hover: true,
    frames: [
      [
        '..........WWWWWWWWW.....',
        '.......WWWWWWWWWWWWWW...',
        '.....WWWWWWWWWWWgggWWW..',
        '...WWWWWWrWWWWWWggggWWW.',
        '.WWWWWWWrrrWWWWWWWWWWWWW',
        'WWWWWWWWWrWWWWWWWWWWWWW2',
        'W222222222222222222222222',
        '.2222222222222222222222.',
        '...2ss2.........2ss2....',
        '...2gg2.........2gg2....',
        '....aa...........aa.....',
        '....a.............a.....',
      ],
      [
        '..........WWWWWWWWW.....',
        '.......WWWWWWWWWWWWWW...',
        '.....WWWWWWWWWWWgggWWW..',
        '...WWWWWWrWWWWWWggggWWW.',
        '.WWWWWWWrrrWWWWWWWWWWWWW',
        'WWWWWWWWWrWWWWWWWWWWWWW2',
        'W222222222222222222222222',
        '.2222222222222222222222.',
        '...2ss2.........2ss2....',
        '...2gg2.........2gg2....',
        '...gaag.........gaag....',
        '....aa...........aa.....',
        '....a.............a.....',
      ],
    ],
    pal: { W: '#56606e', 2: '#3b424d', s: '#2a2d33', g: '#ffb13d', a: '#ff7a3d', r: '#d63a3a' },
  },
  // Kanonenboot: schwer bewaffnetes Fluggerät
  gunship: {
    anchor: [15, 11],
    hover: true,
    muzzle: [16, -2],
    frames: [
      [
        '....................444........',
        '..44.............44113344......',
        '.4134...........4111ggg314.....',
        '.41334444444444411111gg3114....',
        '..4133333333333311111111111444.',
        '..41111111111111111aa11111111kk',
        '...41111a111a11111aa111111ss444',
        '....422222222222222222222sskkkk',
        '.....44442ss24444444442ss244...',
        '.........2gg2.........2gg2.....',
        '.........aaaa..........aa......',
        '..........aa...........a.......',
      ],
      [
        '....................444........',
        '..44.............44113344......',
        '.4134...........4111ggg314.....',
        '.41334444444444411111gg3114....',
        '..4133333333333311111111111444.',
        '..41111111111111111aa11111111kk',
        '...41111a111a11111aa111111ss444',
        '....422222222222222222222sskkkk',
        '.....44442ss24444444442ss244...',
        '.........2gg2.........2gg2.....',
        '..........aa..........aaaa.....',
        '..........a............aa......',
      ],
    ],
  },
};

const cache = {};

function build(rows, pal) {
  const w = Math.max(...rows.map((r) => r.length)) + 2;
  const bm = new Bitmap(w, rows.length + 2);
  bm.blit(rows, pal, 1, 1);
  shadeLayer(bm, 0.8);
  selOutline(bm);
  return { img: bm.toCanvas(), w: bm.w, h: bm.h };
}

/** Bilder eines Fahrzeugs: { idle[], move[], attack[], hover, float, scale, muzzle, walker }. */
export function getVehicle(id, skin = '') {
  const drawn = drawnVehicle(id, skin);
  if (drawn) return drawn;
  if (cache[id]) return cache[id];
  const def = SPRITES[id];
  if (!def) return null;
  const pal = { ...STEEL, ...def.pal };
  const frames = def.frames.map((rows) => {
    const f = build(rows, pal);
    return { ...f, ax: def.anchor[0] + 1, ay: def.anchor[1] + 1 };
  });
  return (cache[id] = { idle: frames, move: frames, attack: frames, hover: !!def.hover, scale: 2, muzzle: def.muzzle });
}
