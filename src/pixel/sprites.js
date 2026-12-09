// Pixelart-Sprites als Text-Raster. Jedes Zeichen ist ein Farbschlüssel der Palette, '.' ist transparent.
// Die Sprites werden einmal in Offscreen-Canvas gerendert und dann skaliert gezeichnet.

const OUTLINE = '#1a1028';

const BODY = [
  '...kkkkkk...',
  '..khhhhhhk..',
  '.khhhhhhhhk.',
  '.khsssssshk.',
  '.kssessessk.',
  '.kssessessk.',
  '.kpsssssspk.',
  '..kssmmssk..',
  '...kkkkkk...',
  '..kaaccaak..',
  '.ksaaccaask.',
  '..kAAAAAAk..',
];
const LEGS = [
  ['..kAk..kAk..', '..kbk..kbk..'],
  ['...kAkkAk...', '...kbkkbk...'],
];
const SIT = ['..kbbbbbbk..', '............'];

const SKIN = { s: '#ffd6b0', p: '#ff9aa8', e: OUTLINE, m: '#c25a6a', k: OUTLINE };

export const CLASS_LOOKS = {
  soldier: {
    pal: { ...SKIN, h: '#6f9447', a: '#5b7a3a', A: '#3e5528', c: '#ffcf5c', b: '#2d2a3a' },
    weapon: 'blaster',
  },
  guardian: {
    pal: { ...SKIN, h: '#5c86c9', a: '#7f9cc9', A: '#3f5d8f', c: '#e8f0ff', b: '#2b3550' },
    weapon: 'shield',
  },
  medic: {
    pal: { ...SKIN, h: '#f1f4fa', a: '#e8ecf5', A: '#a7b2c9', c: '#ff4d6d', b: '#5a6378', r: '#ff4d6d' },
    weapon: 'medkit',
    head: ['...kkkkkk...', '..khhrrhhk..', '.khhrrrrhhk.'],
  },
  sniper: {
    pal: { ...SKIN, h: '#7a55d1', a: '#4a3580', A: '#2e2156', c: '#3ee0ff', b: '#1f1838' },
    weapon: 'rifle',
  },
};

const WEAPONS = {
  blaster: { rows: ['kkkkkk', 'kgggyk', 'kgk...', 'kk....'], pal: { k: OUTLINE, g: '#8d96b5', y: '#ffcf5c' }, dx: 8, dy: 9 },
  rifle: { rows: ['...kk.....', 'kkkkkkkkkk', 'kpppppppcy', '.kk.......'], pal: { k: OUTLINE, p: '#6b5aa0', c: '#3ee0ff', y: '#3ee0ff' }, dx: 6, dy: 8 },
  shield: { rows: ['kkkkk', 'kBBwk', 'kBwBk', 'kBBBk', 'kBBBk', '.kkk.'], pal: { k: OUTLINE, B: '#3f7fe0', w: '#bfe3ff' }, dx: 8, dy: 7 },
  medkit: { rows: ['kkkkk', 'kwrwk', 'krrrk', 'kwrwk', 'kkkkk'], pal: { k: OUTLINE, w: '#ffffff', r: '#ff4d6d' }, dx: 8, dy: 9 },
};

const DRONE = [
  '.....kk.....',
  '.....kr.....',
  '...kkkkkk...',
  '..kmmmmmmk..',
  '.kmyyyyyymk.',
  '.kmyeyyeymk.',
  '.kmyyyyyymk.',
  '..kmmmmmmk..',
  '.kkMMMMMMkk.',
  'kMk.kMMk.kMk',
  '.....kk.....',
];
const DRONE_PAL = { k: OUTLINE, r: '#ff4d4d', m: '#a3a9bf', M: '#6b7290', y: '#ffd24d', e: '#3a1a00' };

const BOSS_HEAD = ['.o........o.', '.ok......ko.', '..kkkkkkkk..'];
const BOSS_PAL = { k: OUTLINE, o: '#efe3c2', h: '#8b1e2e', s: '#7fbf5a', p: '#5e9e3e', e: '#ff2d55', m: '#2b4a1a', a: '#7a4b2a', A: '#4e2f1a', c: '#ffcf5c', b: '#2d1d14' };

// ---------- Rendering ----------

function render(rows, pal, mode = 'color') {
  const w = Math.max(...rows.map((r) => r.length));
  const h = rows.length;
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  const ctx = cv.getContext('2d');
  rows.forEach((row, y) => {
    [...row].forEach((ch, x) => {
      if (ch === '.' || ch === ' ') return;
      const color = pal[ch];
      if (!color) return;
      ctx.fillStyle = mode === 'white' ? '#ffffff' : mode === 'shadow' ? '#000000' : color;
      ctx.fillRect(x, y, 1, 1);
    });
  });
  return cv;
}

function makeSprite(rows, pal) {
  return { w: Math.max(...rows.map((r) => r.length)), h: rows.length, img: render(rows, pal), white: render(rows, pal, 'white') };
}

function characterRows(look, legs) {
  const body = [...BODY];
  if (look.head) look.head.forEach((r, i) => (body[i] = r));
  return [...body, ...legs];
}

let cache = null;

export function getSprites() {
  if (cache) return cache;
  const chars = {};
  for (const [id, look] of Object.entries(CLASS_LOOKS)) {
    chars[id] = {
      frames: LEGS.map((legs) => makeSprite(characterRows(look, legs), look.pal)),
      sit: makeSprite(characterRows(look, SIT), look.pal),
      weapon: { ...WEAPONS[look.weapon], sprite: makeSprite(WEAPONS[look.weapon].rows, WEAPONS[look.weapon].pal) },
    };
  }
  const bossRows = (legs) => [...BOSS_HEAD, ...BODY.slice(1), ...legs];
  cache = {
    chars,
    drone: makeSprite(DRONE, DRONE_PAL),
    boss: { frames: LEGS.map((l) => makeSprite(bossRows(l), BOSS_PAL)), weapon: { ...WEAPONS.blaster, sprite: makeSprite(WEAPONS.blaster.rows, WEAPONS.blaster.pal) } },
  };
  return cache;
}

/** Zeichnet ein Sprite. flip = nach links schauen. */
export function drawSprite(ctx, sprite, x, y, { flip = false, scale = 1, white = false, alpha = 1 } = {}) {
  const img = white ? sprite.white : sprite.img;
  ctx.save();
  ctx.globalAlpha = alpha;
  if (flip) {
    ctx.translate(Math.round(x + sprite.w * scale), Math.round(y));
    ctx.scale(-1, 1);
    ctx.drawImage(img, 0, 0, sprite.w * scale, sprite.h * scale);
  } else {
    ctx.drawImage(img, Math.round(x), Math.round(y), sprite.w * scale, sprite.h * scale);
  }
  ctx.restore();
}

// ---------- Pixel-Schrift (3x5) für Schadenszahlen ----------

const GLYPHS = {
  0: ['111', '101', '101', '101', '111'],
  1: ['010', '110', '010', '010', '111'],
  2: ['111', '001', '111', '100', '111'],
  3: ['111', '001', '011', '001', '111'],
  4: ['101', '101', '111', '001', '001'],
  5: ['111', '100', '111', '001', '111'],
  6: ['111', '100', '111', '101', '111'],
  7: ['111', '001', '010', '010', '010'],
  8: ['111', '101', '111', '101', '111'],
  9: ['111', '101', '111', '001', '111'],
  '+': ['000', '010', '111', '010', '000'],
  '-': ['000', '000', '111', '000', '000'],
  K: ['101', '110', '100', '110', '101'],
  M: ['101', '111', '111', '101', '101'],
  ',': ['000', '000', '000', '010', '100'],
};

export function drawText(ctx, text, x, y, color, outline = OUTLINE) {
  const str = String(text);
  const width = str.length * 4 - 1;
  let cx = Math.round(x - width / 2);
  const cy = Math.round(y);
  for (const ch of str) {
    const g = GLYPHS[ch];
    if (g) {
      for (let pass = 0; pass < 2; pass++) {
        ctx.fillStyle = pass === 0 ? outline : color;
        g.forEach((row, gy) =>
          [...row].forEach((bit, gx) => {
            if (bit !== '1') return;
            if (pass === 0) ctx.fillRect(cx + gx - 1, cy + gy - 1, 3, 3);
            else ctx.fillRect(cx + gx, cy + gy, 1, 1);
          }),
        );
      }
    }
    cx += 4;
  }
}

export function shortNum(n) {
  const v = Math.round(n);
  if (v < 1000) return String(v);
  if (v < 1e6) return `${(v / 1000).toFixed(v < 1e4 ? 1 : 0).replace('.', ',')}K`;
  return `${(v / 1e6).toFixed(1).replace('.', ',')}M`;
}
