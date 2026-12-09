// Fahrzeuge als Pixel-Sprites (Seitenansicht, nach rechts). Zwei Bilder pro Fahrzeug
// für Fahrt- bzw. Schwebeanimation. Der Kampfläufer nutzt das Figuren-Rig.
import { Bitmap } from './bitmap.js';
import { shadeLayer, selOutline } from './shading.js';
import { registerCharacter, getRig } from './rig.js';
import { HEADS, TORSOS, WEAPONS } from './parts.js';

const STEEL = { 1: '#5d6650', 2: '#3d4436', 3: '#8a947a', 4: '#2a2e25', a: '#e8742a', w: '#fff1c9', g: '#ffb13d', k: '#1d1f24', t: '#2b2620', T: '#4a4236', s: '#6b7080', r: '#d63a3a', W: '#eef2f8' };

const SPRITES = {
  // Truppentransporter: Halbkettenfahrzeug mit Ladefläche
  transport: {
    anchor: [14, 15],
    muzzle: null,
    frames: [
      [
        '..........44444444..........',
        '.........4133331114.........',
        '........413gg31111144444....',
        '.......4133gg311111333314...',
        '44444444133333111111111114..',
        '41333333333333111aa1111114..',
        '41311111111111111aa11111114.',
        '41311a11a11a111111111111114.',
        '41111111111111111111111111142',
        '42222222222222222222222222242',
        '.4kkkkkkkkkkkkkkkkkkk4ssss4..',
        '4ktTtktTtktTtktTtkkk4ssssss4.',
        '4ktttktttktttktttkk4ss4444ss4',
        '.4kkkkkkkkkkkkkkkkk.4s4kk4s4.',
        '....................4ss44ss4.',
        '.....................4ssss4..',
      ],
      [
        '..........44444444..........',
        '.........4133331114.........',
        '........413gg31111144444....',
        '.......4133gg311111333314...',
        '44444444133333111111111114..',
        '41333333333333111aa1111114..',
        '41311111111111111aa11111114.',
        '41311a11a11a111111111111114.',
        '41111111111111111111111111142',
        '42222222222222222222222222242',
        '.4kkkkkkkkkkkkkkkkkkk4ssss4..',
        '4kTtktTtktTtktTtktkkk4s44ss4.',
        '4kttktttktttktttktkk4ss4kk4s4',
        '.4kkkkkkkkkkkkkkkkk.4ss44ss4.',
        '....................4ss4kkss4.',
        '.....................4ssss4..',
      ],
    ],
  },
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

// Kampfläufer: zweibeiniger Mech über das Figuren-Rig
HEADS.cockpit = {
  anchor: [5, 9],
  rows: [
    '..........',
    '..111111..',
    '.13333111.',
    '13gggg1111',
    '13gwgg1112',
    '1311111122',
    '1111111222',
    '.11122222.',
    '..2222....',
    '..2222....',
  ],
};
TORSOS.mech = {
  anchor: [6, 11],
  shoulder: [6, 2],
  neck: [6, 0],
  rows: [
    '...1111111...',
    '.11333311111.',
    '1333311111112',
    '1331aa1111122',
    '1311aa1111122',
    '1311111a11122',
    '1111111111222',
    '.11111112222.',
    '..1111222....',
    '..22222222...',
    '..2ssssss2...',
    '...222222....',
  ],
};
registerCharacter('walkerMech', {
  head: 'cockpit', torso: 'mech', weapon: 'cannon', stance: 'ranged', wear: true,
  pal: { ...STEEL, s: '#6b7080' },
  limbs: { arm: '#3d4436', armShade: '#2a2e25', hand: '#2a2e25', handShade: '#1d1f24', leg: '#5d6650', legShade: '#3d4436', boot: '#2a2e25', bootShade: '#1d1f24' },
  skeleton: { thigh: 9, shin: 9, legW: 5, armW: 3, upper: 5, fore: 5 },
});
void WEAPONS;

const cache = {};

function build(rows, pal) {
  const w = Math.max(...rows.map((r) => r.length)) + 2;
  const bm = new Bitmap(w, rows.length + 2);
  bm.blit(rows, pal, 1, 1);
  shadeLayer(bm, 0.8);
  selOutline(bm);
  return { img: bm.toCanvas(), w: bm.w, h: bm.h };
}

/** Bilder eines Fahrzeugs; der Kampfläufer liefert ein Figuren-Rig. */
export function getVehicle(id) {
  if (cache[id]) return cache[id];
  if (id === 'walker') return (cache[id] = { rig: getRig('walkerMech'), walker: true });
  const def = SPRITES[id];
  if (!def) return null;
  const pal = { ...STEEL, ...def.pal };
  const frames = def.frames.map((rows) => {
    const f = build(rows, pal);
    return { ...f, ax: def.anchor[0] + 1, ay: def.anchor[1] + 1 };
  });
  return (cache[id] = { frames, hover: !!def.hover, muzzle: def.muzzle });
}
