// Raumschlacht als Pixel-Szene: spielt den festen Ablauf aus spaceBattle.simulateBattle ab.
// Schiffe sind Raster mit Palette (wie die übrigen Sprites), je Seite eigene Farben (Spieler / Fraktion).
// Gezeichnet wird in kleiner Auflösung (W x H) und per CSS hochskaliert (pixelated).
import { hash, mix } from './biomes.js';

export const SPACE_W = 220;
export const SPACE_H = 124;

// Raster blicken nach rechts. o Umriss, a Rumpf, b Schatten, c Licht, d Akzent (Fraktionsfarbe), w Fenster, e Triebwerk
const GRIDS = {
  fighter: [
    '...oo.........',
    '..obbo........',
    '.oabbdoo......',
    'eoaaccaawoo...',
    'eoaaccaaaacoo.',
    'eoaaccaawoo...',
    '.oabbdoo......',
    '..obbo........',
    '...oo.........',
  ],
  bomber: [
    '..oooo..........',
    '.obbbbo.........',
    'eoabbbaoooo.....',
    'eoaacccaaaddoo..',
    'eoaacwwcaaaaaco.',
    'eoaacccaaaddoo..',
    'eoabbbaoooo.....',
    '.obbbbo.........',
    '..oooo..........',
  ],
  frigate: [
    '....oooo..........',
    '...obbbbooo.......',
    '..oabbbbbbdo......',
    'eoaaacccaaaaooo...',
    'eoaaacwwwcaaaacoo.',
    'eoaaacccaaaaooo...',
    '..oabbbbbbdo......',
    '...obbbbooo.......',
    '....oooo..........',
  ],
  destroyer: [
    '.....ooooo.............',
    '...oobbbbbooo..........',
    '.ooabbbbbbbbbooooo.....',
    'eoaaaacccaaaaaaaaadoo..',
    'eoaaacwwwwcaaaaaaaaacoo',
    'eoaaaacccaaaaaaaaadoo..',
    '.ooabbbbbbbbbooooo.....',
    '...oobbbbbooo..........',
    '.....ooooo.............',
  ],
  capital: [
    '........oooooooo..................',
    '......oobbbbbbbboooo..............',
    '....oobbbbddbbbbbbbbooooo.........',
    '..ooabbbbbbbbbbbbbbbbbbbbooooo....',
    'eeoaaaaacccaaaaaaaaaaaaaaaaaadoo..',
    'eeoaaaacwwwcaaaaaacccaaaaaaaaaaco.',
    'eeoaaaacwwwcaaaaaacwcaaaaaaaaaaaco',
    'eeoaaaacwwwcaaaaaacccaaaaaaaaaaco.',
    'eeoaaaaacccaaaaaaaaaaaaaaaaaadoo..',
    '..ooabbbbbbbbbbbbbbbbbbbbooooo....',
    '....oobbbbddbbbbbbbbooooo.........',
    '......oobbbbbbbboooo..............',
    '........oooooooo..................',
  ],
};

/** Farben: Spieler blau-grau mit Cyan, Fraktionen nach ihrer Kartenfarbe. */
export const SIDE_PALETTES = {
  player: { o: '#0c1220', a: '#8aa4c8', b: '#4d6485', c: '#d8e6f8', d: '#4fd2ff', w: '#9ff3ff', e: '#55c8ff', shot: '#7fe8ff' },
  rust: { o: '#1a0d08', a: '#a8744a', b: '#5e3b22', c: '#e0b080', d: '#ff8a2a', w: '#ffd27a', e: '#ff7a2a', shot: '#ffb04a' },
  swarm: { o: '#0a1408', a: '#6e9a3a', b: '#3a5a1e', c: '#b8e070', d: '#e0ff5a', w: '#f0ff9a', e: '#a8ff4a', shot: '#c8ff5a' },
  iron: { o: '#0a0e16', a: '#8a96a8', b: '#4a5466', c: '#d0d8e4', d: '#7fb0ff', w: '#bfe0ff', e: '#9fc8ff', shot: '#a8d0ff' },
  purge: { o: '#12061a', a: '#6a3a8a', b: '#3a1a4e', c: '#b080d8', d: '#e05aff', w: '#ff9aff', e: '#d040ff', shot: '#e080ff' },
};

const solid = (c) => Object.fromEntries('oabcdwe'.split('').map((k) => [k, c]));
const FLASH = solid('#ffffff');
const BURN = solid('#ff8a30');
const spriteCache = new Map();

/** Fertiges Bild eines Schiffs (Offscreen-Canvas), gespiegelt für die rechte Seite. */
function shipImage(cls, palKey, flip) {
  const key = `${cls}:${palKey}:${flip}`;
  if (spriteCache.has(key)) return spriteCache.get(key);
  const grid = GRIDS[cls] ?? GRIDS.fighter;
  const pal = palKey === 'flash' ? FLASH : palKey === 'burn' ? BURN : SIDE_PALETTES[palKey] ?? SIDE_PALETTES.rust;
  const w = grid[0].length;
  const h = grid.length;
  let img = null;
  if (typeof document !== 'undefined') {
    img = document.createElement('canvas');
    img.width = w;
    img.height = h;
    const g = img.getContext('2d');
    grid.forEach((row, y) => {
      for (let x = 0; x < row.length; x++) {
        const ch = row[x];
        if (ch === '.') continue;
        g.fillStyle = pal[ch] ?? pal.a;
        g.fillRect(flip ? w - 1 - x : x, y, 1, 1);
      }
    });
  }
  const out = { img, w, h };
  spriteCache.set(key, out);
  return out;
}

export const shipSize = (cls) => ({ w: (GRIDS[cls] ?? GRIDS.fighter)[0].length, h: (GRIDS[cls] ?? GRIDS.fighter).length });

/** Aufstellung: Kreuzer hinten, Begleitschiffe in zwei Reihen davor. */
function layout(list, side) {
  const out = {};
  const escorts = list.filter((u) => u.cls !== 'capital');
  const cap = list.find((u) => u.cls === 'capital');
  const left = side === 'a';
  const mx = (x) => (left ? x : SPACE_W - x);
  if (cap) {
    out[cap.id] = { x: mx(26), y: SPACE_H / 2 };
  }
  escorts.forEach((u, i) => {
    const col = Math.floor(i / 4);
    const row = i % 4;
    const ys = [-1.5, 1.5, -0.5, 0.5][row];
    out[u.id] = { x: mx(64 + col * 20 + (row % 2) * 6), y: SPACE_H / 2 + ys * 22 };
  });
  return out;
}

/**
 * Szene vorbereiten. result = simulateBattle(...), opts: { palA, palB, speed }.
 * Danach je Frame drawSpace(ctx, scene, dt).
 */
export function startSpace(result, { palA = 'player', palB = 'rust', speed = 1.6 } = {}) {
  const pos = { ...layout(result.a, 'a'), ...layout(result.b, 'b') };
  const ships = [...result.a, ...result.b].map((u) => ({ ...u, x: pos[u.id].x, y: pos[u.id].y, hp: u.maxHp, dead: 0, hit: 0, pal: u.id[0] === 'a' ? palA : palB, flip: u.id[0] === 'b' }));
  return {
    result, ships, byId: Object.fromEntries(ships.map((s) => [s.id, s])), t: -1.2, // kurzer Anflug
    shotIdx: 0, bolts: [], booms: [], speed, palA, palB, done: false, endT: result.time + 1.5,
  };
}

function spawnBoom(sc, x, y, big) {
  const n = big ? 26 : 12;
  for (let i = 0; i < n; i++) {
    const a = hash(i * 1.7 + x) * Math.PI * 2;
    const v = (big ? 22 : 14) * (0.3 + hash(i * 3.3 + y));
    sc.booms.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.6 + hash(i) * 0.6, age: 0 });
  }
}

function step(sc, dt) {
  sc.t += dt * sc.speed;
  const shots = sc.result.shots;
  while (sc.shotIdx < shots.length && shots[sc.shotIdx].t <= sc.t) {
    const s = shots[sc.shotIdx++];
    const from = sc.byId[s.from];
    const to = sc.byId[s.to];
    if (!from || !to) continue;
    const kind = from.cls === 'bomber' ? 'torpedo' : from.cls === 'destroyer' || from.cls === 'capital' ? 'shell' : 'laser';
    sc.bolts.push({ from, to, kind, age: 0, life: kind === 'torpedo' ? 0.7 : kind === 'shell' ? 0.45 : 0.18, dmg: s.dmg, kill: s.kill, crit: s.crit });
  }
  for (const b of sc.bolts) {
    b.age += dt * sc.speed;
    if (b.age >= b.life && !b.landed) {
      b.landed = true;
      b.to.hp = Math.max(0, b.to.hp - b.dmg);
      b.to.hit = 0.15;
      if (b.kill && !b.to.dead) {
        b.to.dead = 0.001;
        spawnBoom(sc, b.to.x, b.to.y, b.to.cls === 'capital');
      }
    }
  }
  sc.bolts = sc.bolts.filter((b) => !b.landed);
  for (const p of sc.booms) {
    p.age += dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
  }
  sc.booms = sc.booms.filter((p) => p.age < p.life);
  for (const s of sc.ships) {
    if (s.hit > 0) s.hit -= dt;
    if (s.dead) s.dead += dt;
  }
  if (sc.t >= sc.endT) sc.done = true;
}

function backdrop(ctx, t) {
  const bands = 16;
  for (let i = 0; i < bands; i++) {
    ctx.fillStyle = mix('#02030a', '#0b1430', i / bands);
    ctx.fillRect(0, Math.floor((i * SPACE_H) / bands), SPACE_W, Math.ceil(SPACE_H / bands) + 1);
  }
  // Nebel
  for (let i = 0; i < 40; i++) {
    const x = hash(i * 5.1) * SPACE_W;
    const y = hash(i * 9.3) * SPACE_H;
    ctx.fillStyle = 'rgba(120,60,160,0.05)';
    ctx.fillRect(Math.round(x), Math.round(y), 14, 6);
  }
  // Sterne, langsam ziehend
  for (let i = 0; i < 90; i++) {
    const sp = 2 + hash(i * 2.3) * 6;
    const x = (hash(i * 3.1) * SPACE_W - t * sp + SPACE_W * 10) % SPACE_W;
    const y = hash(i * 7.7) * SPACE_H;
    ctx.fillStyle = mix('#303a5a', '#ffffff', hash(i * 1.3) * (0.6 + 0.4 * Math.sin(t * 2 + i)));
    ctx.fillRect(Math.round(x), Math.round(y), 1, 1);
  }
  // Planetenrand unten
  for (let x = 0; x < SPACE_W; x++) {
    const h = 6 + Math.sqrt(Math.max(0, 1 - ((x - SPACE_W / 2) / (SPACE_W * 0.8)) ** 2)) * 8;
    ctx.fillStyle = '#1a2a48';
    ctx.fillRect(x, SPACE_H - h, 1, h);
    ctx.fillStyle = '#3a6aa0';
    ctx.fillRect(x, SPACE_H - h, 1, 1);
  }
}

/** Ein Frame zeichnen. Gibt true zurück, solange die Schlacht läuft. */
export function drawSpace(ctx, sc, dt) {
  step(sc, Math.min(0.1, dt));
  const t = sc.t;
  backdrop(ctx, t + 10);
  const intro = Math.max(0, -t) / 1.2; // 1 → 0 beim Anflug
  for (const s of sc.ships) {
    if (s.dead > 0.5) continue;
    const { img, w, h } = shipImage(s.cls, s.pal, s.flip);
    const slide = intro * 60 * (s.flip ? 1 : -1);
    const bob = Math.sin(t * 2 + s.y) * 1.2;
    const x = Math.round(s.x + slide - w / 2);
    const y = Math.round(s.y + bob - h / 2);
    if (img) ctx.drawImage(img, x, y);
    // Triebwerksflackern
    const pal = SIDE_PALETTES[s.pal];
    ctx.fillStyle = Math.sin(t * 30 + s.x) > 0 ? pal.e : pal.w;
    ctx.fillRect(s.flip ? x + w : x - 2, y + Math.floor(h / 2), 2, 1);
    const over = s.dead ? shipImage(s.cls, 'burn', s.flip).img : s.hit > 0 ? shipImage(s.cls, 'flash', s.flip).img : null;
    if (over) {
      ctx.globalAlpha = s.dead ? Math.max(0, 1 - s.dead * 2) : 0.7;
      ctx.drawImage(over, x, y);
      ctx.globalAlpha = 1;
    }
    // Lebensbalken
    if (!s.dead && s.hp < s.maxHp) {
      const f = s.hp / s.maxHp;
      ctx.fillStyle = '#200a0a';
      ctx.fillRect(x, y - 3, w, 1);
      ctx.fillStyle = f > 0.5 ? '#6ee07a' : f > 0.25 ? '#f0c040' : '#ff5040';
      ctx.fillRect(x, y - 3, Math.max(1, Math.round(w * f)), 1);
    }
  }
  for (const b of sc.bolts) {
    const k = Math.min(1, b.age / b.life);
    const x = b.from.x + (b.to.x - b.from.x) * k;
    const y = b.from.y + (b.to.y - b.from.y) * k + (b.kind === 'torpedo' ? Math.sin(k * Math.PI) * -8 : 0);
    const col = SIDE_PALETTES[b.from.pal].shot;
    if (b.kind === 'laser') {
      ctx.fillStyle = col;
      const dx = Math.sign(b.to.x - b.from.x) * 4;
      for (let i = 0; i < 4; i++) ctx.fillRect(Math.round(x - (dx * i) / 4), Math.round(y), 1, 1);
    } else if (b.kind === 'torpedo') {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(Math.round(x), Math.round(y), 2, 2);
      ctx.fillStyle = col;
      ctx.fillRect(Math.round(x - Math.sign(b.to.x - b.from.x) * 2), Math.round(y), 2, 1);
    } else {
      ctx.fillStyle = col;
      ctx.fillRect(Math.round(x) - 1, Math.round(y) - 1, 3, 3);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(Math.round(x), Math.round(y), 1, 1);
    }
    if (b.crit && k > 0.9) {
      ctx.fillStyle = '#fff6a0';
      ctx.fillRect(Math.round(b.to.x) - 2, Math.round(b.to.y) - 2, 4, 4);
    }
  }
  for (const p of sc.booms) {
    const f = p.age / p.life;
    ctx.fillStyle = f < 0.3 ? '#fff4c0' : f < 0.6 ? '#ffa030' : '#803020';
    ctx.fillRect(Math.round(p.x), Math.round(p.y), f < 0.4 ? 2 : 1, f < 0.4 ? 2 : 1);
  }
  return !sc.done;
}
