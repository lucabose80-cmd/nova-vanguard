// Fahrzeuge als echte Sprites (Seitenansicht, nach rechts), prozedural gezeichnet:
// zweibeinige Läufer mit Gelenkbeinen (Laufzyklus) und schwebende Truppengleiter. Eigenes Design.
import { Bitmap } from './bitmap.js';
import { shadeLayer, selOutline, tint } from './shading.js';

// ---------- Zeichenhilfen ----------
function rect(bm, x, y, w, h, c) {
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) bm.set(x + i, y + j, c);
}
function poly(bm, pts, c) {
  const ys = pts.map((p) => p[1]);
  const y0 = Math.floor(Math.min(...ys));
  const y1 = Math.ceil(Math.max(...ys));
  for (let y = y0; y <= y1; y++) {
    const xs = [];
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i];
      const b = pts[(i + 1) % pts.length];
      if ((a[1] <= y + 0.5 && b[1] > y + 0.5) || (b[1] <= y + 0.5 && a[1] > y + 0.5)) {
        xs.push(a[0] + ((y + 0.5 - a[1]) / (b[1] - a[1])) * (b[0] - a[0]));
      }
    }
    xs.sort((p, q) => p - q);
    for (let i = 0; i + 1 < xs.length; i += 2) {
      for (let x = Math.round(xs[i]); x < Math.round(xs[i + 1]); x++) bm.set(x, y, c);
    }
  }
}
function disc(bm, cx, cy, r, c) {
  for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) if (x * x + y * y <= r * r + 0.5) bm.set(cx + x, cy + y, c);
}
const move = (pts, dx, dy, k = 1) => pts.map(([x, y]) => [dx + x * k, dy + y * k]);

/** Zwei-Knochen-Bein: Knie zeigt nach vorn (rechts). */
function kneeOf(H, F, a, b) {
  let dx = F[0] - H[0];
  let dy = F[1] - H[1];
  let d = Math.hypot(dx, dy) || 0.001;
  const ux = dx / d;
  const uy = dy / d;
  d = Math.min(a + b - 0.5, Math.max(Math.abs(a - b) + 0.5, d));
  const x = (a * a - b * b + d * d) / (2 * d);
  const h = Math.sqrt(Math.max(0, a * a - x * x));
  return { foot: [H[0] + ux * d, H[1] + uy * d], knee: [H[0] + ux * x + uy * h, H[1] + uy * x - ux * h] };
}

function finish(bm, anchor, extra = {}) {
  shadeLayer(bm, 0.8);
  selOutline(bm);
  return { img: bm.toCanvas(), w: bm.w, h: bm.h, ax: anchor[0], ay: anchor[1], ...extra };
}

// ---------- Läufer ----------
export const WALKER_STYLES = {
  walker: {
    w: 66, h: 84, k: 1, thigh: 17, shin: 19, legW: 5, shinW: 4, hipY: 40, hipX: 4, stride: 11, lift: 7, footW: 11,
    pal: { hull: '#5d6650', dark: '#3d4436', light: '#8a947a', accent: '#e8742a', glow: '#ffb13d', metal: '#6b7080', leg: '#4d5642', legDark: '#2f3629' },
    guns: 2, pods: false, visor: 'wide',
  },
  striker: {
    w: 56, h: 70, k: 0.8, thigh: 14, shin: 16, legW: 3, shinW: 3, hipY: 33, hipX: 3, stride: 12, lift: 8, footW: 9,
    pal: { hull: '#8d7b58', dark: '#5e5039', light: '#c2b087', accent: '#d63a3a', glow: '#ff5c3d', metal: '#4a4e5a', leg: '#6e5f44', legDark: '#463b2a' },
    guns: 1, pods: false, visor: 'slit',
  },
  titan: {
    w: 80, h: 98, k: 1.25, thigh: 20, shin: 22, legW: 7, shinW: 5, hipY: 48, hipX: 6, stride: 10, lift: 6, footW: 15,
    pal: { hull: '#46566a', dark: '#2a3442', light: '#7d90a8', accent: '#e0b020', glow: '#ff3d3d', metal: '#79808f', leg: '#37445a', legDark: '#222a38' },
    guns: 2, pods: true, visor: 'wide',
  },
};

/** mode: walk (phase 0-1), idle (phase 0/1 = Atmen), attack (phase 0/1 = Rückstoß). */
function walkerFrame(style, mode, phase) {
  const S = WALKER_STYLES[style];
  const { pal, k } = S;
  const bm = new Bitmap(S.w, S.h);
  const cx = Math.round(S.w * 0.42);
  const ground = S.h - 4;
  const hipY = S.hipY;
  const walking = mode === 'walk';
  const bob = walking ? -Math.abs(Math.sin(phase * Math.PI * 2)) * 2 : mode === 'idle' ? (phase ? 1 : 0) : 0;
  const recoil = mode === 'attack' ? (phase ? 0 : 2) : 0;
  const legPhases = [phase, (phase + 0.5) % 1];
  const feet = legPhases.map((ph, i) => {
    if (!walking) return [cx + (i ? -S.stride * 0.45 : S.stride * 0.45), ground];
    const a = ph * Math.PI * 2;
    const swing = Math.sin(a) < 0; // Schwungphase: Fuß hebt ab
    return [cx + Math.cos(a) * S.stride, ground - (swing ? -Math.sin(a) * S.lift : 0)];
  });
  const drawLeg = (i, dark) => {
    const H = [cx + (i ? -S.hipX : S.hipX), hipY + bob];
    const { foot, knee } = kneeOf(H, feet[i], S.thigh, S.shin);
    const col = dark ? pal.legDark : pal.leg;
    const col2 = dark ? tint(pal.legDark, -0.2) : pal.metal;
    bm.line(H[0], H[1], knee[0], knee[1], S.legW, () => col);
    bm.line(knee[0], knee[1], foot[0], foot[1], S.shinW, () => col);
    disc(bm, Math.round(knee[0]), Math.round(knee[1]), Math.ceil(S.legW / 2) + 1, col2);
    // Panzerplatte am Oberschenkel, Hydraulik am Unterschenkel
    bm.line(H[0], H[1] + 1, knee[0], knee[1] - 1, 1, () => (dark ? pal.legDark : pal.light));
    // Fuß: Platte mit Zehe
    const fx = Math.round(foot[0]);
    const fy = Math.round(foot[1]);
    rect(bm, fx - 3, fy - 2, S.footW, 3, dark ? pal.legDark : pal.dark);
    rect(bm, fx - 3, fy + 1, S.footW + 1, 2, col2);
    rect(bm, fx - 5, fy - 3, 3, 2, col);
    return { foot, knee };
  };
  drawLeg(1, true);
  // Becken
  const px = cx - Math.round(7 * k);
  rect(bm, px, hipY - 5 + bob, Math.round(15 * k), Math.round(7 * k), pal.dark);
  rect(bm, px + 2, hipY - 4 + bob, Math.round(11 * k), 2, pal.metal);
  // Rumpf (nach vorn geneigt, Kanzel)
  const hx = cx - recoil;
  const hy = hipY - Math.round(14 * k) + bob;
  // Rückenmodul
  poly(bm, move([[-20, -6], [-12, -12], [-6, -12], [-6, 8], [-18, 8]], hx, hy, k), pal.dark);
  rect(bm, hx + Math.round(-18 * k), hy + Math.round(-2 * k), Math.round(5 * k), 2, pal.accent);
  rect(bm, hx + Math.round(-17 * k), hy + Math.round(2 * k), Math.round(3 * k), 1, pal.glow);
  // Hauptrumpf
  poly(bm, move([[-12, -2], [-8, -13], [6, -17], [17, -10], [20, 0], [14, 10], [-8, 11]], hx, hy, k), pal.hull);
  poly(bm, move([[-8, -13], [6, -17], [10, -14], [-6, -10]], hx, hy, k), pal.light);
  poly(bm, move([[-8, 6], [14, 6], [14, 10], [-8, 11]], hx, hy, k), pal.dark);
  // Streifen
  poly(bm, move([[-9, 0], [-4, 0], [-1, 6], [-6, 6]], hx, hy, k), pal.accent);
  // Sichtfenster
  const vis = S.visor === 'wide'
    ? [[4, -10], [17, -8], [18, -2], [6, -4]]
    : [[8, -9], [18, -7], [18, -4], [9, -5]];
  poly(bm, move(vis, hx, hy, k), pal.glow);
  bm.line(hx + 5 * k, hy - 9 * k, hx + 17 * k, hy - 7 * k, 1, () => '#fff1c9');
  // Antenne
  bm.line(hx - 6 * k, hy - 13 * k, hx - 9 * k, hy - 22 * k, 1, () => pal.metal);
  bm.set(hx - 9 * k, hy - 23 * k, pal.glow);
  // Raketenschächte (Titan)
  if (S.pods) {
    rect(bm, hx - Math.round(4 * k), hy - Math.round(19 * k), Math.round(13 * k), Math.round(5 * k), pal.dark);
    for (let i = 0; i < 4; i++) rect(bm, hx - Math.round(3 * k) + i * 3, hy - Math.round(18 * k), 2, 2, pal.accent);
  }
  // Waffen unter dem Kinn
  const gunY = hy + Math.round(6 * k);
  const muzzle = [0, 0];
  for (let g = 0; g < S.guns; g++) {
    const gy = gunY + g * 3;
    rect(bm, hx + Math.round(10 * k), gy - 1, Math.round(5 * k), 4, pal.metal);
    const len = Math.round((S.guns === 1 ? 20 : 15) * k);
    rect(bm, hx + Math.round(14 * k), gy, len, 2, g ? pal.dark : pal.metal);
    rect(bm, hx + Math.round(14 * k) + len - 2, gy - 1, 3, 4, pal.dark);
    if (g === 0) { muzzle[0] = hx + Math.round(14 * k) + len + 1; muzzle[1] = gy + 1; }
  }
  if (mode === 'attack' && !phase) {
    disc(bm, muzzle[0] + 1, muzzle[1], 3, '#fff1c9');
    disc(bm, muzzle[0] + 4, muzzle[1], 2, pal.glow);
  }
  drawLeg(0, false);
  const anchor = [cx, ground + 3];
  const f = finish(bm, anchor);
  f.muzzle = [muzzle[0] - cx, muzzle[1] - ground - 3];
  return f;
}

// ---------- Schwebende Truppengleiter ----------
export const HOVER_STYLES = {
  transport: {
    w: 92, h: 50,
    pal: { hull: '#5d6650', dark: '#3d4436', light: '#8a947a', accent: '#e8742a', glass: '#7fd4ff', glow: '#ffb13d', pad: '#6ad8ff', metal: '#6b7080' },
    float: 5,
  },
  bunker: {
    w: 92, h: 54,
    pal: { hull: '#6a5d48', dark: '#43392b', light: '#a09074', accent: '#e0b020', glass: '#ffd27f', glow: '#ff7a3d', pad: '#ffb03d', metal: '#7a766b' },
    float: 5,
  },
  scout: {
    w: 80, h: 42,
    pal: { hull: '#4a5f7a', dark: '#2c3a4d', light: '#86a2c4', accent: '#3dd6e8', glass: '#b8f0ff', glow: '#3dd6e8', pad: '#a6ffcf', metal: '#7a8392' },
    float: 6,
  },
};

function hoverFrame(style, flick, moving) {
  const S = HOVER_STYLES[style];
  const { pal } = S;
  let bm = new Bitmap(S.w, S.h);
  const ground = S.h - 12; // Unterkante Rumpf
  const bot = ground;
  if (style === 'transport') {
    // Heckgondeln mit Schubdüsen
    rect(bm, 2, 14, 16, 14, pal.dark);
    rect(bm, 0, 16, 4, 10, pal.glow);
    rect(bm, 4, 17, 12, 2, pal.metal);
    rect(bm, 4, 23, 12, 2, pal.metal);
    // Keilrumpf
    poly(bm, [[10, bot - 8], [18, 12], [54, 9], [78, 20], [88, 28], [78, bot], [14, bot]], pal.hull);
    poly(bm, [[18, 12], [54, 9], [58, 13], [22, 16]], pal.light);
    poly(bm, [[14, bot - 3], [78, bot - 3], [78, bot], [14, bot]], pal.dark);
    // Kanzel
    poly(bm, [[58, 11], [66, 14], [82, 24], [58, 24]], pal.glass);
    bm.line(60, 12, 80, 23, 1, () => '#e6fbff');
    // Truppenluke und Seitenpanzer
    rect(bm, 26, 17, 22, 10, pal.dark);
    for (let i = 0; i < 4; i++) rect(bm, 28 + i * 5, 19, 3, 6, pal.hull);
    // Warnstreifen
    for (let i = 0; i < 4; i++) poly(bm, [[22 + i * 7, bot - 6], [26 + i * 7, bot - 6], [23 + i * 7, bot - 2], [19 + i * 7, bot - 2]], pal.accent);
    // Dachgeschütz
    rect(bm, 40, 4, 10, 5, pal.metal);
    rect(bm, 48, 5, 12, 2, pal.dark);
    // Antenne
    bm.line(24, 12, 22, 3, 1, () => pal.metal);
    bm.set(22, 2, pal.glow);
  } else if (style === 'bunker') {
    // Schwerer Bunker-Transporter: breiter Block mit dicker Panzerung
    rect(bm, 0, 14, 14, 18, pal.dark);
    rect(bm, 0, 17, 4, 12, pal.glow);
    poly(bm, [[10, bot - 4], [14, 10], [60, 7], [84, 14], [90, 30], [82, bot], [14, bot]], pal.hull);
    poly(bm, [[14, 10], [60, 7], [64, 11], [18, 14]], pal.light);
    poly(bm, [[14, bot - 6], [82, bot - 6], [82, bot], [14, bot]], pal.dark);
    // Schiebepanzer-Segmente
    for (let i = 0; i < 5; i++) rect(bm, 20 + i * 11, 16, 9, 12, i % 2 ? pal.hull : pal.dark);
    for (let i = 0; i < 5; i++) rect(bm, 22 + i * 11, 18, 5, 1, pal.light);
    // Sichtschlitz
    poly(bm, [[66, 12], [82, 18], [84, 22], [66, 20]], pal.glass);
    // Zwei Dachwaffen
    rect(bm, 30, 1, 12, 6, pal.metal);
    rect(bm, 40, 2, 14, 2, pal.dark);
    rect(bm, 40, 5, 14, 2, pal.dark);
    rect(bm, 50, 1, 4, 6, pal.dark);
    for (let i = 0; i < 3; i++) poly(bm, [[18 + i * 9, bot - 5], [22 + i * 9, bot - 5], [19 + i * 9, bot - 1], [15 + i * 9, bot - 1]], pal.accent);
    bm.line(16, 10, 14, 1, 1, () => pal.metal);
    bm.set(14, 0, pal.glow);
  } else {
    // Späh-Gleiter: schlanker Keil mit großen Triebwerken
    rect(bm, 4, 10, 18, 11, pal.dark);
    rect(bm, 0, 12, 4, 7, pal.glow);
    poly(bm, [[14, bot - 3], [20, 12], [48, 9], [76, 22], [76, bot - 2], [18, bot]], pal.hull);
    poly(bm, [[20, 12], [48, 9], [52, 12], [24, 15]], pal.light);
    poly(bm, [[18, bot - 2], [76, bot - 3], [76, bot - 2], [18, bot]], pal.dark);
    poly(bm, [[44, 11], [52, 12], [68, 21], [44, 21]], pal.glass);
    bm.line(46, 12, 66, 21, 1, () => '#ffffff');
    // Flügel-Finne
    poly(bm, [[22, 11], [30, 1], [34, 1], [32, 11]], pal.accent);
    // Bugsensor
    rect(bm, 70, 20, 8, 2, pal.accent);
    bm.line(60, bot - 4, 70, bot - 4, 1, () => pal.accent);
  }
  // Repulsor-Pads unter dem Rumpf mit flackerndem Schein
  const padCol = flick ? pal.pad : tint(pal.pad, 0.35);
  for (const px of [26, S.w - 30]) {
    rect(bm, px, bot + 1, 12, 3, pal.metal);
    rect(bm, px + 1, bot + 4, 10, 2, padCol);
    if (flick) rect(bm, px + 3, bot + 6, 6, 2, tint(pal.pad, 0.2));
  }
  // Schubflamme am Heck
  const flame = (moving ? 12 : 5) + (flick ? 3 : 0);
  const fy = style === 'scout' ? 13 : style === 'bunker' ? 19 : 18;
  for (let i = 0; i < flame; i++) {
    const w = Math.max(1, 5 - Math.floor(i / 3));
    rect(bm, -i - 1, fy - Math.floor(w / 2), 1, w, i < 3 ? '#fff1c9' : pal.glow);
  }
  if (moving) {
    // Neigung: Bug senkt sich (Scherung der Spalten)
    const out = new Bitmap(S.w + 14, S.h + 4);
    for (let y = 0; y < bm.h; y++) {
      for (let x = 0; x < bm.w; x++) {
        const c = bm.get(x, y);
        if (c) out.set(x + 14, y + 1 + Math.round(((x - S.w / 2) / (S.w / 2)) * 2), c);
      }
    }
    bm = out;
  } else {
    const out = new Bitmap(S.w + 14, S.h + 4);
    for (let y = 0; y < bm.h; y++) for (let x = 0; x < bm.w; x++) { const c = bm.get(x, y); if (c) out.set(x + 14, y + 2, c); }
    bm = out;
  }
  return finish(bm, [14 + Math.round(S.w * 0.5), bm.h - 1]);
}

const cache = {};
/** Alle Bilder eines gezeichneten Fahrzeugs: { idle[], move[], attack[], walker, float, scale }. */
export function drawnVehicle(id) {
  if (cache[id]) return cache[id];
  if (WALKER_STYLES[id]) {
    const walk = Array.from({ length: 8 }, (_, i) => walkerFrame(id, 'walk', i / 8));
    const idle = [walkerFrame(id, 'idle', 0), walkerFrame(id, 'idle', 1)];
    const attack = [walkerFrame(id, 'attack', 0), walkerFrame(id, 'attack', 1)];
    return (cache[id] = { idle, move: walk, attack, walker: true, scale: 1, muzzle: attack[0].muzzle });
  }
  if (HOVER_STYLES[id]) {
    const idle = [hoverFrame(id, false, false), hoverFrame(id, true, false)];
    const move = [hoverFrame(id, false, true), hoverFrame(id, true, true)];
    return (cache[id] = { idle, move, attack: idle, hover: false, float: HOVER_STYLES[id].float, scale: 1, muzzle: null });
  }
  return null;
}
