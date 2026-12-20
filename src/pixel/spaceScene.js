// Raumschlacht als Pixel-Szene: spielt den festen Ablauf aus spaceBattle.simulateBattle ab.
// Schiffe sind Raster mit Palette (wie die übrigen Sprites), je Seite eigene Farben (Spieler / Fraktion).
// Gezeichnet wird in kleiner Auflösung (W x H) und per CSS hochskaliert (pixelated).
import { hash, mix } from './biomes.js';
import { TEAM_COLORS } from '../game/shipData.js';
import { surfaceTexture, renderSphere } from './planetSurface.js';
import { shipArt, drawArt } from './shipArt.js';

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

/** Farben: Spieler blau-grau mit Cyan, Fraktionen und Rivalen nach ihrer Kartenfarbe. */
export const SIDE_PALETTES = {
  player: { o: '#0c1220', a: '#8aa4c8', b: '#4d6485', c: '#d8e6f8', d: '#4fd2ff', w: '#9ff3ff', e: '#55c8ff', shot: '#7fe8ff' },
  rust: { o: '#1a0d08', a: '#a8744a', b: '#5e3b22', c: '#e0b080', d: '#ff8a2a', w: '#ffd27a', e: '#ff7a2a', shot: '#ffb04a' },
  swarm: { o: '#0a1408', a: '#6e9a3a', b: '#3a5a1e', c: '#b8e070', d: '#e0ff5a', w: '#f0ff9a', e: '#a8ff4a', shot: '#c8ff5a' },
  iron: { o: '#0a0e16', a: '#8a96a8', b: '#4a5466', c: '#d0d8e4', d: '#7fb0ff', w: '#bfe0ff', e: '#9fc8ff', shot: '#a8d0ff' },
  purge: { o: '#12061a', a: '#6a3a8a', b: '#3a1a4e', c: '#b080d8', d: '#e05aff', w: '#ff9aff', e: '#d040ff', shot: '#e080ff' },
  // Rivalen-Stationen (siege.js): eigene Farben, Bauweise von einer Fraktion geliehen
  falcon: { o: '#05070e', a: '#3a4a6a', b: '#1e2840', c: '#aab8d8', d: '#ffffff', w: '#ffe9a0', e: '#9ad0ff', shot: '#e8f4ff' },
  lance: { o: '#120808', a: '#8a8a94', b: '#4a4a56', c: '#d4d4dc', d: '#e0344a', w: '#ff9aa4', e: '#ff5a6a', shot: '#ff6a7a' },
  orion: { o: '#0e0a02', a: '#4a4030', b: '#2a2418', c: '#e8d090', d: '#ffc83a', w: '#fff0a0', e: '#ffd24a', shot: '#ffe27a' },
};
// Bauweise je Farbschema (Silhouette): welche Anbauten ein Schiff bekommt
const DESIGN = { player: 'player', rust: 'rust', swarm: 'swarm', iron: 'iron', purge: 'purge', falcon: 'player', lance: 'iron', orion: 'rust' };

const solid = (c) => Object.fromEntries('oabcdwe'.split('').map((k) => [k, c]));
const FLASH = solid('#ffffff');
const BURN = solid('#ff8a30');
const spriteCache = new Map();
const HULL = 'abc';

/**
 * Baut das Raster eines Schiffs: Grundrumpf der Klasse plus Anbauten der Fraktion (Silhouette) und der Stufe
 * (Geschütztürme, Seitenpods). v = Variante 0-2 aus der Schiffs-ID, damit gleiche Schiffe nicht gleich aussehen.
 */
function buildGrid(cls, design, level, v, ctype = null) {
  const base = GRIDS[cls] ?? GRIDS.fighter;
  const PY = 5, PX = 5, w0 = base[0].length, h0 = base.length, W = w0 + PX, H = h0 + PY * 2, mid = PY + (h0 - 1) / 2;
  const g = Array.from({ length: H }, () => Array(W).fill('.'));
  base.forEach((row, y) => [...row].forEach((ch, x) => { if (ch !== '.') g[y + PY][x] = ch; }));
  const topOf = (x) => { for (let y = 0; y < H; y++) if (g[y][x] !== '.') return y; return PY; };
  const botOf = (x) => { for (let y = H - 1; y >= 0; y--) if (g[y][x] !== '.') return y; return PY + h0 - 1; };
  const set = (x, y, ch) => { if (x >= 0 && y >= 0 && x < W && y < H) g[y][x] = ch; };
  const paint = (x, y, ch) => { if (g[y]?.[x] && HULL.includes(g[y][x])) g[y][x] = ch; };
  const rnd = (i) => hash(v * 7.31 + i * 1.7 + w0);
  const big = cls === 'capital' || cls === 'destroyer';
  // Block mit Umriss oberhalb/unterhalb des Rumpfs
  const block = (x, w, h, fill, up = true) => {
    const edge = up ? Math.min(...Array.from({ length: w }, (_, i) => topOf(x + i))) : Math.max(...Array.from({ length: w }, (_, i) => botOf(x + i)));
    for (let k = 0; k < h + 1; k++) for (let i = -1; i <= w; i++) {
      const yy = up ? edge - k : edge + k;
      const border = i < 0 || i >= w || k === h;
      if (k === 0 && border) continue;
      set(x + i, yy, border ? 'o' : k === h - 1 ? 'c' : fill);
    }
  };
  const spike = (x, len, ch, up) => { const e = up ? topOf(x) : botOf(x); for (let k = 1; k <= len; k++) set(x, up ? e - k : e + k, k === len ? 'o' : ch); };
  const nose = (len, ch) => { for (let k = 0; k < len; k++) set(w0 + k, Math.round(mid), k === len - 1 ? 'o' : ch); };

  if (design === 'player') {
    for (let x = 3; x < w0 - 3; x++) { paint(x, Math.round(mid) - 2, 'd'); paint(x, Math.round(mid) + 2, 'd'); }
    spike(Math.floor(w0 * 0.4), 2 + (big ? 2 : 0), 'o', true);
    if (big) block(Math.floor(w0 * 0.55), 4, 2, 'b', false);
    nose(2, 'c');
  } else if (design === 'rust') {
    for (let i = 0; i < 3 + (big ? 2 : 0); i++) { const x = 3 + Math.floor(rnd(i) * (w0 - 8)), y = PY + 1 + Math.floor(rnd(i + 9) * (h0 - 3)); for (let dx = 0; dx < 2; dx++) for (let dy = 0; dy < 2; dy++) paint(x + dx, y + dy, i % 2 ? 'b' : 'd'); }
    block(Math.floor(w0 * 0.3), 2, 3 + (big ? 1 : 0), 'b', true);
    if (big) block(Math.floor(w0 * 0.55), 2, 3, 'b', true);
    nose(3, 'o'); set(w0 + 1, Math.round(mid), 'd');
  } else if (design === 'swarm') {
    for (let i = 0; i < 6; i++) paint(3 + Math.floor(rnd(i) * (w0 - 6)), PY + Math.floor(rnd(i + 5) * h0), 'd');
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (g[y][x] === 'w') g[y][x] = 'd';
    const m = Math.round(mid);
    set(w0, m - 1, 'o'); set(w0 + 1, m - 2, 'd'); set(w0 + 2, m - 3, 'o'); set(w0, m + 1, 'o'); set(w0 + 1, m + 2, 'd'); set(w0 + 2, m + 3, 'o');
    for (let x = 4; x < w0 - 3; x += 3) { spike(x, 2, 'b', true); spike(x + 1, 2, 'b', false); }
  } else if (design === 'iron') {
    for (let x = 5; x < w0 - 2; x += 4) for (let y = 0; y < H; y++) paint(x, y, 'b');
    block(Math.floor(w0 * 0.35), 4, 2, 'a', true);
    block(Math.floor(w0 * 0.35), 4, 2, 'a', false);
    if (big) { block(Math.floor(w0 * 0.62), 3, 2, 'a', true); block(Math.floor(w0 * 0.62), 3, 2, 'a', false); }
    paint(w0 - 3, Math.round(mid), 'w');
  } else if (design === 'purge') {
    for (let x = 3; x < w0 - 2; x += 3) { const len = 2 + Math.floor(rnd(x) * (big ? 4 : 2)); spike(x, len, x % 2 ? 'c' : 'd', true); spike(x, len, x % 2 ? 'c' : 'd', false); }
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (g[y][x] === 'w') g[y][x] = 'd';
    const m = Math.round(mid), cx = Math.floor(w0 * 0.45);
    set(cx, m, 'w'); set(cx + 1, m, 'w'); set(cx, m - 1, 'w'); set(cx + 1, m + 1, 'w');
    nose(2, 'd');
  }
  // Stufe: Geschütztürme und Seitenpods sieht man am Rumpf
  const turrets = Math.min(4, Math.max(0, level - 1));
  for (let i = 0; i < turrets; i++) { const x = Math.floor(w0 * (0.25 + i * 0.17)); (i % 2 ? (a) => block(a, 2, 1, 'd', false) : (a) => block(a, 2, 1, 'd', true))(x); }
  if (level >= 4 && big) { block(2, 4, 2, 'b', true); block(2, 4, 2, 'b', false); }
  if (level >= 7) for (let x = 4; x < w0 - 2; x += 2) paint(x, Math.round(mid), 'w');
  // Kreuzertyp: eigene Silhouette, auch bei gleicher Fraktion und Stufe sofort erkennbar
  if (cls === 'capital' && ctype && ctype !== 'line') {
    const m = Math.round(mid);
    if (ctype === 'carrier') {
      // breite Hangardecks oben und unten mit Startbahn-Lichtern
      block(Math.floor(w0 * 0.2), 12, 3, 'b', true);
      block(Math.floor(w0 * 0.2), 12, 3, 'b', false);
      for (let x = Math.floor(w0 * 0.2); x < Math.floor(w0 * 0.2) + 12; x += 3) { set(x, topOf(x) + 1, 'w'); set(x, botOf(x) - 1, 'w'); }
    } else if (ctype === 'battle') {
      // zwei lange Geschützrohre am Bug
      for (let k = 0; k < 5; k++) { set(w0 + k, m - 2, k === 4 ? 'o' : 'c'); set(w0 + k, m + 2, k === 4 ? 'o' : 'c'); }
      block(Math.floor(w0 * 0.55), 5, 2, 'd', true);
      block(Math.floor(w0 * 0.55), 5, 2, 'd', false);
    } else if (ctype === 'siege') {
      // schwere Rückenkanone und Rammbug
      block(Math.floor(w0 * 0.3), 9, 3, 'b', true);
      for (let k = 0; k < 6; k++) { set(Math.floor(w0 * 0.3) + 9 + k, topOf(Math.floor(w0 * 0.3) + 4) + 2, k === 5 ? 'o' : 'c'); }
      nose(5, 'c');
      for (let k = -1; k <= 1; k++) set(w0 + 1, m + k, 'd');
    } else if (ctype === 'guard') {
      // Panzerplatten und Schildprojektoren
      for (let x = 4; x < w0 - 3; x += 3) for (let y = 0; y < H; y++) paint(x, y, 'c');
      for (const x of [Math.floor(w0 * 0.3), Math.floor(w0 * 0.55)]) { block(x, 3, 2, 'w', true); block(x, 3, 2, 'w', false); }
    }
  }
  return g.map((r) => r.join(''));
}

/** Fertiges Bild eines Schiffs (Offscreen-Canvas), gespiegelt für die rechte Seite. */
function shipImage(spec, palKey, flip, team = null) {
  const key = `${spec.cls}:${spec.design}:${spec.type ?? ''}:${Math.min(spec.level, 8)}:${spec.v}:${palKey}:${flip}:${team ?? ''}`;
  if (spriteCache.has(key)) return spriteCache.get(key);
  const grid = buildGrid(spec.cls, spec.design, spec.level, spec.v, spec.type);
  let pal = palKey === 'flash' ? FLASH : palKey === 'burn' ? BURN : SIDE_PALETTES[palKey] ?? SIDE_PALETTES.rust;
  // Teamfarbe: heller Rand um jedes Schiff (Du = blau, Gegner = rot), damit gleiche Typen und Fraktionen nie verwechselt werden
  if (team && TEAM_COLORS[team] && palKey !== 'flash' && palKey !== 'burn') pal = { ...pal, o: TEAM_COLORS[team].rim };
  const w = grid[0].length, h = grid.length;
  let img = null;
  if (typeof document !== 'undefined') {
    img = document.createElement('canvas');
    img.width = w; img.height = h;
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

/** Schiff als Bild für andere Szenen (Lager/Station): cls 'capital' = Kreuzer, sonst Begleitschiffklasse. Eigenes Team (blauer Rand). */
export function dockedShipImage(cls, { level = 1, type = null, flip = false, pal = 'player' } = {}) {
  return shipImage({ cls, design: DESIGN[pal] ?? 'rust', type, level, v: 0 }, pal, flip, 'me');
}

/** Rasterzeilen eines Schiffs (für Tests und Vorschau). */
export const shipGrid = (cls, palKey, level = 1, v = 0, ctype = null) => buildGrid(cls, DESIGN[palKey] ?? 'rust', level, v, ctype);
export const shipSize = (cls) => { const g = buildGrid(cls, 'player', 1, 0); return { w: g[0].length, h: g.length }; };
export const SPACE_LOOKS = Object.keys(SIDE_PALETTES);

/** Aufstellung: Kreuzer hinten, Begleitschiffe in zwei Reihen davor. */
function layout(list, side, shift = 0) {
  const out = {};
  const escorts = list.filter((u) => u.cls !== 'capital');
  const cap = list.find((u) => u.cls === 'capital');
  const left = side === 'a';
  const mx = (x) => (left ? x + shift : SPACE_W - x - shift);
  if (cap) out[cap.id] = { x: mx(40), y: SPACE_H / 2 };
  escorts.forEach((u, i) => {
    const col = Math.floor(i / 4);
    const row = i % 4;
    const ys = [-1.5, 1.5, -0.5, 0.5][row];
    out[u.id] = { x: mx(80 + col * 22 + (row % 2) * 6), y: SPACE_H / 2 + ys * 24 };
  });
  return out;
}

/**
 * Szene vorbereiten. result = simulateBattle(...), opts: { palA, palB, speed, station: 'a'|'b'|null, stationDown }.
 * station = auf welcher Seite eine Station als Kulisse steht (Stationsangriff / Belagerung).
 */
export function startSpace(result, { palA = 'player', palB = 'rust', speed = 1.6, station = null, stationFalls = false, focus = null } = {}) {
  const pos = { ...layout(result.a, 'a', station === 'a' ? 22 : 0), ...layout(result.b, 'b', station === 'b' ? 22 : 0) };
  const ships = [...result.a, ...result.b].map((u, n) => {
    const side = u.id[0], pal = side === 'a' ? palA : palB;
    return { ...u, x: pos[u.id].x, y: pos[u.id].y, hp: u.maxHp, dead: 0, hit: 0, fire: 0, pal, flip: side === 'b', team: side, spec: { cls: u.cls, type: u.type ?? null, design: DESIGN[pal] ?? 'rust', level: u.level, v: Math.floor(hash(n * 3.7) * 3) }, ph: hash(n * 5.1) * 6.28, trail: [] };
  });
  return {
    result, ships, byId: Object.fromEntries(ships.map((s) => [s.id, s])), t: -1.2, // kurzer Anflug
    shotIdx: 0, bolts: [], booms: [], puffs: [], chunks: [], rings: [], shake: 0, flash: 0, speed, palA, palB, station, stationFalls, focus, stationHp: 1, done: false, endT: result.time + 1.8,
  };
}

function spawnBoom(sc, x, y, big, pal) {
  const n = big ? 38 : 14;
  for (let i = 0; i < n; i++) {
    const a = hash(i * 1.7 + x) * Math.PI * 2;
    const v = (big ? 30 : 16) * (0.3 + hash(i * 3.3 + y));
    sc.booms.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.6 + hash(i) * 0.7, age: 0 });
  }
  sc.rings.push({ x, y, age: 0, life: big ? 0.9 : 0.5, r: big ? 34 : 14 });
  // Trümmer in Rumpffarben
  const P = SIDE_PALETTES[pal] ?? SIDE_PALETTES.rust;
  for (let i = 0; i < (big ? 14 : 6); i++) {
    const a = hash(i * 2.9 + y) * Math.PI * 2, v = 8 + hash(i * 4.1 + x) * (big ? 26 : 16);
    sc.chunks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, rot: hash(i) * 6, vr: (hash(i * 7) - 0.5) * 8, age: 0, life: 1.4 + hash(i * 6) * 0.8, c: i % 3 ? P.a : P.b, s: 1 + Math.floor(hash(i * 8) * (big ? 3 : 2)) });
  }
  if (big) { sc.shake = 0.6; sc.flash = 0.35; }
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
    from.fire = 0.12;
    sc.bolts.push({ from, to, kind, age: 0, life: kind === 'torpedo' ? 0.7 : kind === 'shell' ? 0.45 : 0.18, dmg: s.dmg, kill: s.kill, crit: s.crit });
  }
  for (const b of sc.bolts) {
    b.age += dt * sc.speed;
    if (b.age >= b.life && !b.landed) {
      b.landed = true;
      b.to.hp = Math.max(0, b.to.hp - b.dmg);
      b.to.hit = 0.15;
      // Funken und Schildflackern am Einschlag
      const side = b.to.flip ? -1 : 1;
      for (let i = 0; i < (b.crit ? 8 : 4); i++) sc.booms.push({ x: b.to.x - side * 3, y: b.to.y + (hash(i + b.to.x) - 0.5) * 8, vx: -side * (4 + hash(i * 2) * 10), vy: (hash(i * 3 + b.to.y) - 0.5) * 14, life: 0.25 + hash(i) * 0.2, age: 0 });
      if (b.to.cls === 'frigate' || b.to.cls === 'capital') b.to.shield = 0.2;
      if (b.kind === 'torpedo') sc.rings.push({ x: b.to.x, y: b.to.y, age: 0, life: 0.35, r: 9 });
      if (b.kill && !b.to.dead) {
        b.to.dead = 0.001;
        spawnBoom(sc, b.to.x, b.to.y, b.to.cls === 'capital', b.to.pal);
        if (sc.station && b.to.cls === 'capital' && ((sc.station === 'a') === !b.to.flip) && sc.stationFalls) sc.stationHp = 0.4;
      }
    }
  }
  sc.bolts = sc.bolts.filter((b) => !b.landed);
  for (const p of sc.booms) { p.age += dt; p.x += p.vx * dt; p.y += p.vy * dt; }
  sc.booms = sc.booms.filter((p) => p.age < p.life);
  for (const c of sc.chunks) { c.age += dt; c.x += c.vx * dt; c.y += c.vy * dt; c.rot += c.vr * dt; c.vx *= 0.99; }
  sc.chunks = sc.chunks.filter((c) => c.age < c.life);
  for (const r of sc.rings) r.age += dt;
  sc.rings = sc.rings.filter((r) => r.age < r.life);
  for (const p of sc.puffs) { p.age += dt; p.x += p.vx * dt; p.y += p.vy * dt; }
  sc.puffs = sc.puffs.filter((p) => p.age < p.life);
  sc.shake = Math.max(0, sc.shake - dt); sc.flash = Math.max(0, sc.flash - dt);
  for (const s of sc.ships) {
    if (s.hit > 0) s.hit -= dt;
    if (s.fire > 0) s.fire -= dt;
    if (s.shield > 0) s.shield -= dt;
    if (s.dead) s.dead += dt;
    // Beschädigte Schiffe qualmen, kurz vor dem Ende brennen sie
    if (!s.dead && s.hp < s.maxHp * 0.5 && hash(sc.t * 9 + s.ph) > 0.55) sc.puffs.push({ x: s.x + (s.flip ? 4 : -4), y: s.y + (hash(sc.t + s.ph) - 0.5) * 4, vx: (s.flip ? 1 : -1) * 6, vy: -3 - hash(sc.t * 3) * 3, age: 0, life: 0.9, fire: s.hp < s.maxHp * 0.25 });
  }
  if (sc.t >= sc.endT) sc.done = true;
}

let bgLayer = null;
/** Feste Ebene: weicher Himmelsverlauf, Nebel und der Planet unten mit echter Oberfläche (einmal gezeichnet). */
function staticBackdrop() {
  if (bgLayer) return bgLayer;
  const cv = document.createElement('canvas');
  cv.width = SPACE_W; cv.height = SPACE_H;
  const g = cv.getContext('2d');
  for (let y = 0; y < SPACE_H; y++) { g.fillStyle = mix('#02030a', '#0b1430', y / SPACE_H); g.fillRect(0, y, SPACE_W, 1); }
  // Nebel: weiche Farbwolken statt Kästchen
  for (const [x, y, r, c] of [[0.22, 0.3, 70, '120,60,170'], [0.72, 0.25, 60, '40,110,170'], [0.5, 0.6, 80, '150,50,110']]) {
    const gr = g.createRadialGradient(SPACE_W * x, SPACE_H * y, 0, SPACE_W * x, SPACE_H * y, r);
    gr.addColorStop(0, `rgba(${c},0.16)`); gr.addColorStop(1, `rgba(${c},0)`);
    g.fillStyle = gr; g.fillRect(0, 0, SPACE_W, SPACE_H);
  }
  // Planet: Kugelrand unten
  const R = 230, size = 2 * R + 4;
  const pc = document.createElement('canvas');
  pc.width = pc.height = size;
  const pg = pc.getContext('2d');
  const img = pg.createImageData(size, size);
  renderSphere(img, size, surfaceTexture('ocean', ['#9fe6ff', '#2a74b8', '#061428'], 'space-bg'), { yaw: 150, tilt: -18, R, rimAmt: 0.5 });
  pg.putImageData(img, 0, 0);
  g.drawImage(pc, Math.round(SPACE_W / 2 - size / 2), Math.round(SPACE_H - 15 - 2));
  bgLayer = cv;
  return cv;
}

function backdrop(ctx, t) {
  ctx.drawImage(staticBackdrop(), 0, 0);
  // Sterne, langsam ziehend
  for (let i = 0; i < 90; i++) {
    const sp = 2 + hash(i * 2.3) * 6;
    const x = (hash(i * 3.1) * SPACE_W - t * sp + SPACE_W * 10) % SPACE_W;
    const y = hash(i * 7.7) * (SPACE_H - 16);
    ctx.fillStyle = mix('#303a5a', '#ffffff', hash(i * 1.3) * (0.6 + 0.4 * Math.sin(t * 2 + i)));
    ctx.fillRect(Math.round(x), Math.round(y), 1, 1);
  }
}

/** Kampfstation als Kulisse: Ring mit Docks, Geschütztürmen, die ins Feld feuern; bei Verlust brennt sie. */
function drawStation(ctx, sc, t) {
  const left = sc.station === 'a';
  const cx = left ? 20 : SPACE_W - 20, cy = SPACE_H / 2;
  const pal = SIDE_PALETTES[left ? sc.palA : sc.palB];
  const hurt = 1 - sc.stationHp;
  const f = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(Math.round(cx + (left ? x : -x - w + 1)), Math.round(cy + y), w, h); };
  f(-4, -34, 8, 68, pal.b); f(-3, -34, 2, 68, pal.a); f(2, -34, 1, 68, pal.o);
  for (const dy of [-26, -9, 9, 26]) { f(3, dy - 3, 9, 6, pal.a); f(3, dy - 3, 9, 1, pal.c); f(9, dy - 1, 6, 2, pal.b); f(12, dy, 4, 1, pal.o); }
  f(-9, -4, 6, 8, pal.o); f(-8, -3, 4, 6, pal.d);
  // Teamfarbe der Station: Randleiste und Flagge
  const tc = TEAM_COLORS[left ? 'a' : 'b'];
  f(-5, -35, 10, 1, tc.rim); f(-5, 34, 10, 1, tc.rim); f(-5, -34, 1, 68, tc.rim); f(4, -34, 1, 68, tc.rim);
  f(-1, -42, 1, 8, pal.o); f(0, -42, 6, 3, tc.tag);
  // Ausrichtung (Werft / Festung / Kommandoposten) sieht man an der Station
  if (sc.focus === 'yard') { f(5, -38, 14, 2, pal.b); f(17, -38, 2, 8, pal.c); f(5, 36, 14, 2, pal.b); f(17, 30, 2, 8, pal.c); for (let i = 0; i < 3; i++) f(8 + i * 4, -40, 2, 2, Math.sin(t * 6 + i) > 0 ? '#ffd24a' : pal.o); }
  else if (sc.focus === 'fort') { for (const dy of [-17, 0, 17]) { f(3, dy - 2, 11, 4, pal.a); f(3, dy - 2, 11, 1, pal.c); f(11, dy - 1, 8, 2, pal.b); f(17, dy, 3, 1, pal.o); } f(-6, -34, 3, 68, pal.a); }
  else if (sc.focus === 'command') { f(-1, -52, 2, 18, pal.c); f(-6, -52, 12, 2, pal.a); f(-5, -54, 10, 2, pal.c); f(-1, -56, 2, 3, Math.sin(t * 4) > 0 ? tc.glow : pal.o); f(-1, 34, 2, 14, pal.c); f(-6, 46, 12, 2, pal.a); }
  for (let i = 0; i < 6; i++) f(-3, -30 + i * 12, 2, 2, Math.sin(t * 3 + i * 2) > 0 ? pal.w : pal.o);
  // Stationsgeschütze feuern ab und zu ins Feld
  for (let i = 0; i < 4; i++) {
    const p = (t * 0.8 + i * 0.27) % 1;
    if (p < 0.5 && t > 0.2) { const dy = [-26, -9, 9, 26][i], x = cx + (left ? 15 : -15) + (left ? 1 : -1) * p * 110; ctx.fillStyle = pal.shot; ctx.fillRect(Math.round(x), Math.round(cy + dy + (hash(i + Math.floor(t * 0.8 + i * 0.27)) - 0.5) * 30 * p), 3, 1); }
  }
  if (hurt > 0) for (let i = 0; i < 6; i++) { const p = (t * 0.7 + i / 6) % 1; ctx.fillStyle = i % 2 ? '#ff8a2a' : '#3a2a28'; ctx.fillRect(Math.round(cx + (left ? 2 : -3) + (hash(i * 3) - 0.5) * 6), Math.round(cy - 30 + hash(i * 5) * 60 - p * 14), 3, 3); }
}

/** Ein Frame zeichnen. Gibt true zurück, solange die Schlacht läuft. */
export function drawSpace(ctx, sc, dt) {
  step(sc, Math.min(0.1, dt));
  const t = sc.t;
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  if (sc.shake > 0) ctx.translate(Math.round((hash(t * 50) - 0.5) * 5 * sc.shake), Math.round((hash(t * 70) - 0.5) * 5 * sc.shake));
  backdrop(ctx, t + 10);
  if (sc.station) drawStation(ctx, sc, t);
  const intro = Math.max(0, -t) / 1.2; // 1 → 0 beim Anflug
  // Kleine Schiffe wirken beweglicher als große
  const sway = { fighter: [3.2, 2.4], bomber: [1.6, 1.4], frigate: [1.2, 1.2], destroyer: [0.9, 1], capital: [0.5, 0.8] };
  const order = [...sc.ships].sort((p, q) => (p.cls === 'capital' ? 0 : 1) - (q.cls === 'capital' ? 0 : 1));
  for (const s of order) {
    if (s.dead > 1.9) continue;
    // Echte Schiffsbilder, solange sie geladen sind; sonst das Raster-Schiff
    const art = shipArt(s.cls, { type: s.spec.type, pal: s.pal });
    const grid = art ? null : shipImage(s.spec, s.pal, s.flip, s.team);
    const img = grid?.img;
    const w = art ? Math.round(art.w) : grid.w, h = art ? Math.round(art.h) : grid.h;
    const slide = intro * 70 * (s.flip ? 1 : -1);
    const [ax, ay] = sway[s.cls] ?? [1, 1];
    const bob = Math.sin(t * 2 + s.ph) * ay;
    const sx = Math.cos(t * 0.9 + s.ph) * ax;
    const x = Math.round(s.x + slide + sx - w / 2);
    const y = Math.round(s.y + bob - h / 2);
    const pal = SIDE_PALETTES[s.pal];
    if (!s.dead) {
      // Triebwerksstrahl mit Schweif
      const len = s.cls === 'capital' ? 8 : s.cls === 'fighter' ? 4 : 5;
      for (let i = 0; i < len; i++) { ctx.globalAlpha = 0.9 - i / (len + 1); ctx.fillStyle = i < 2 ? pal.w : pal.e; ctx.fillRect(s.flip ? x + w + i : x - 1 - i, y + Math.floor(h / 2) + (s.cls === 'capital' ? (i % 2) - 1 : 0), 1, s.cls === 'capital' ? 3 : 1); }
      ctx.globalAlpha = 1;
      if (art) drawArt(ctx, art, x + w / 2, y + h / 2, { flip: s.flip });
      else if (img) ctx.drawImage(img, x, y);
      if (s.hit > 0) {
        if (art) { ctx.globalCompositeOperation = 'lighter'; drawArt(ctx, art, x + w / 2, y + h / 2, { flip: s.flip, alpha: 0.55 }); ctx.globalCompositeOperation = 'source-over'; }
        else { const over = shipImage(s.spec, 'flash', s.flip, s.team).img; if (over) { ctx.globalAlpha = 0.7; ctx.drawImage(over, x, y); ctx.globalAlpha = 1; } }
      }
      if (s.fire > 0) { ctx.fillStyle = pal.w; ctx.fillRect(s.flip ? x - 2 : x + w, y + Math.floor(h / 2) - 1, 2, 3); }
      if (s.shield > 0) { ctx.strokeStyle = pal.d; ctx.globalAlpha = Math.min(1, s.shield * 5) * 0.8; ctx.strokeRect(x - 2.5, y - 2.5, w + 5, h + 5); ctx.globalAlpha = 1; }
      // Teammarke: kleines Dreieck in Teamfarbe über jedem Schiff (Kreuzer größer)
      const tc = TEAM_COLORS[s.team];
      const tw = s.cls === 'capital' ? 3 : 2;
      const tx = Math.round(x + w / 2), ty = y - (s.cls === 'capital' ? 8 : 6);
      ctx.fillStyle = tc.tag;
      for (let r = 0; r <= tw; r++) ctx.fillRect(tx - (tw - r), ty + r, 1 + (tw - r) * 2, 1);
      // Lebensbalken
      if (s.hp < s.maxHp) {
        const f = s.hp / s.maxHp;
        ctx.fillStyle = '#200a0a';
        ctx.fillRect(x, y - 3, w, 1);
        ctx.fillStyle = f > 0.5 ? '#6ee07a' : f > 0.25 ? '#f0c040' : '#ff5040';
        ctx.fillRect(x, y - 3, Math.max(1, Math.round(w * f)), 1);
      }
    } else {
      // Zerbrechen: obere und untere Hälfte treiben auseinander und glühen aus
      const d = s.dead, half = Math.floor(h / 2);
      const fade = Math.max(0, 1 - d / 1.9);
      ctx.globalAlpha = fade;
      if (art) {
        const halves = [[0, -Math.round(d * 4 * (s.flip ? -1 : 1)), -d * 9], [half, Math.round(d * 3 * (s.flip ? -1 : 1)), d * 8]];
        halves.forEach(([, dx, dy], i) => {
          ctx.save();
          ctx.translate(dx, dy);
          ctx.beginPath(); ctx.rect(x - 40, i ? y + half : y - 60, w + 80, i ? h : half + 60); ctx.clip();
          drawArt(ctx, art, x + w / 2, y + h / 2, { flip: s.flip, alpha: fade });
          ctx.restore();
        });
      } else if (img) {
        ctx.drawImage(img, 0, 0, w, half, x - Math.round(d * 4 * (s.flip ? -1 : 1)), Math.round(y - d * 9), w, half);
        ctx.drawImage(img, 0, half, w, h - half, x + Math.round(d * 3 * (s.flip ? -1 : 1)), Math.round(y + half + d * 8), w, h - half);
        const burn = shipImage(s.spec, 'burn', s.flip, s.team).img;
        ctx.globalAlpha = fade * Math.max(0, 1 - d * 1.2);
        ctx.drawImage(burn, 0, 0, w, half, x - Math.round(d * 4 * (s.flip ? -1 : 1)), Math.round(y - d * 9), w, half);
        ctx.drawImage(burn, 0, half, w, h - half, x + Math.round(d * 3 * (s.flip ? -1 : 1)), Math.round(y + half + d * 8), w, h - half);
      }
      ctx.globalAlpha = 1;
    }
  }
  for (const r of sc.rings) { const k = r.age / r.life; ctx.strokeStyle = `rgba(255,${Math.round(220 - 120 * k)},120,${1 - k})`; ctx.beginPath(); ctx.arc(Math.round(r.x), Math.round(r.y), 2 + r.r * k, 0, 6.283); ctx.stroke(); }
  for (const p of sc.puffs) { const k = p.age / p.life; ctx.fillStyle = p.fire && k < 0.5 ? '#ff8a2a' : `rgba(60,60,70,${0.6 * (1 - k)})`; ctx.fillRect(Math.round(p.x), Math.round(p.y), 2, 2); }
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
      for (let i = 1; i < 5; i++) { ctx.globalAlpha = 1 - i / 5; ctx.fillRect(Math.round(x - Math.sign(b.to.x - b.from.x) * i * 2), Math.round(y), 2, 1); }
      ctx.globalAlpha = 1;
    } else {
      ctx.fillStyle = col;
      ctx.fillRect(Math.round(x) - 1, Math.round(y) - 1, 3, 3);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(Math.round(x), Math.round(y), 1, 1);
    }
    if (b.crit && k > 0.9) { ctx.fillStyle = '#fff6a0'; ctx.fillRect(Math.round(b.to.x) - 2, Math.round(b.to.y) - 2, 4, 4); }
  }
  for (const c of sc.chunks) { const k = c.age / c.life; ctx.globalAlpha = 1 - k * 0.7; ctx.fillStyle = c.c; ctx.fillRect(Math.round(c.x), Math.round(c.y), c.s, c.s); }
  ctx.globalAlpha = 1;
  for (const p of sc.booms) {
    const f = p.age / p.life;
    ctx.fillStyle = f < 0.3 ? '#fff4c0' : f < 0.6 ? '#ffa030' : '#803020';
    ctx.fillRect(Math.round(p.x), Math.round(p.y), f < 0.4 ? 2 : 1, f < 0.4 ? 2 : 1);
  }
  ctx.restore();
  if (sc.flash > 0) { ctx.fillStyle = `rgba(255,240,200,${sc.flash})`; ctx.fillRect(0, 0, SPACE_W, SPACE_H); }
  return !sc.done;
}
