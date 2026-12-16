// Fahrzeuge als echte Sprites (Seitenansicht, nach rechts), prozedural gezeichnet:
// zweibeinige Läufer mit Gelenkbeinen (Laufzyklus) und schwebende Truppengleiter. Eigenes Design.
import { Bitmap } from './bitmap.js';
import { shadeLayer, selOutline, tint } from './shading.js';

// ---------- Fraktions-Skins ----------
// Lackierung pro Fraktion: überschreibt die Hauptfarben (Rumpf, Schatten, Licht, Akzent, Leuchten).
export const SKINS = {
  terran: { hull: '#3f5675', dark: '#2a3a52', light: '#7591b8', accent: '#d9a93a', glow: '#ffd27a' },
  android: { hull: '#8a93a3', dark: '#565e6e', light: '#c9d1de', accent: '#3ee0ff', glow: '#3ee0ff' },
  xeno: { hull: '#5b3f7a', dark: '#3c2856', light: '#8f6bb8', accent: '#9dff3d', glow: '#9dff3d' },
  pirate: { hull: '#8a4a2e', dark: '#5e3020', light: '#b87050', accent: '#e8c23a', glow: '#ffb13d' },
  order: { hull: '#6b6560', dark: '#45403c', light: '#9a948c', accent: '#ff7a2a', glow: '#ff9e3d' },
  helix: { hull: '#d8dee6', dark: '#9aa6b4', light: '#ffffff', accent: '#2fd6c4', glow: '#2fd6c4' },
  guild: { hull: '#2f6b4f', dark: '#1f4a37', light: '#e8dcc0', accent: '#e8b84a', glow: '#ffd27a' },
  militia: { hull: '#6b6a3a', dark: '#4a4928', light: '#9a9660', accent: '#d94a2a', glow: '#ffd98a' },
  syndicate: { hull: '#3a3a46', dark: '#24242c', light: '#62627a', accent: '#ff3d9a', glow: '#ff3d9a' },
};
let SKIN = null;
function skinned(pal) {
  if (!SKIN) return pal;
  return { ...pal, ...SKIN, leg: SKIN.dark, legDark: tint(SKIN.dark, -0.3), pad: SKIN.glow };
}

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
  const pal = skinned(S.pal);
  const k = S.k;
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
  bike: {
    w: 74, h: 38,
    pal: { hull: '#7a3f2f', dark: '#472219', light: '#c27a55', accent: '#3dffb0', glass: '#bfffe8', glow: '#3dffb0', pad: '#3dffb0', metal: '#7d7f86' },
    float: 4, muzzle: [72, 12],
  },
  artillery: {
    w: 108, h: 64,
    pal: { hull: '#5f6b4a', dark: '#38412b', light: '#98a67c', accent: '#ffcf3d', glass: '#ffe9a0', glow: '#ff7a1a', pad: '#ffb03d', metal: '#767a82' },
    float: 5, muzzle: [80, 3],
  },
  prism: {
    w: 100, h: 52,
    pal: { hull: '#5a4f78', dark: '#352e4d', light: '#9488bd', accent: '#ff4fd8', glass: '#d6c4ff', glow: '#ff4fd8', pad: '#c58bff', metal: '#7d7c93' },
    float: 5, muzzle: [98, 17],
  },
};

function hoverFrame(style, flick, moving) {
  const S = HOVER_STYLES[style];
  const pal = skinned(S.pal);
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
  } else if (style === 'bike') {
    // Jagdbike: schlanker Pfeil, Fahrer ducken sich hinter der Verkleidung, Frontlanze
    rect(bm, 0, 12, 10, 8, pal.dark);
    rect(bm, 0, 13, 3, 6, pal.glow);
    poly(bm, [[8, bot - 2], [12, 12], [40, 9], [64, 15], [72, 20], [60, bot], [12, bot]], pal.hull);
    poly(bm, [[12, 12], [40, 9], [44, 12], [16, 15]], pal.light);
    poly(bm, [[10, bot - 2], [62, bot - 2], [60, bot], [12, bot]], pal.dark);
    poly(bm, [[38, 10], [48, 8], [58, 15], [38, 15]], pal.glass);
    bm.line(40, 10, 54, 14, 1, () => '#ffffff');
    // Fahrer
    disc(bm, 28, 8, 3, pal.dark);
    rect(bm, 24, 10, 8, 4, pal.metal);
    // Lanze
    rect(bm, 60, 18, 14, 3, pal.metal);
    rect(bm, 70, 17, 4, 5, pal.accent);
    rect(bm, 18, 18, 18, 2, pal.accent);
    bm.line(14, 11, 12, 3, 1, () => pal.metal);
    bm.set(12, 2, pal.glow);
  } else if (style === 'artillery') {
    // Schwebe-Artillerie: breite Plattform mit schräg stehendem Mörserrohr und Munitionsregal
    rect(bm, 2, 24, 14, 14, pal.dark);
    rect(bm, 0, 27, 4, 8, pal.glow);
    poly(bm, [[10, bot - 4], [16, 22], [84, 20], [98, 30], [96, bot - 2], [88, bot], [14, bot]], pal.hull);
    poly(bm, [[16, 22], [84, 20], [88, 25], [20, 27]], pal.light);
    poly(bm, [[14, bot - 3], [90, bot - 3], [88, bot], [14, bot]], pal.dark);
    // Munitionsregal
    for (let i = 0; i < 4; i++) { rect(bm, 20 + i * 9, 29, 7, 12, pal.dark); rect(bm, 22 + i * 9, 31, 3, 8, i === 3 && flick ? '#fff1c9' : pal.accent); }
    // Mörserrohr, schräg nach vorn-oben
    disc(bm, 52, 18, 9, pal.dark);
    poly(bm, [[44, 18], [48, 10], [74, 2], [80, 6], [58, 20]], pal.metal);
    poly(bm, [[48, 15], [51, 11], [72, 4], [74, 7], [54, 16]], pal.light);
    rect(bm, 74, 0, 9, 5, pal.dark);
    // Rückstoßdämpfer und Kanzel
    rect(bm, 40, 14, 16, 5, pal.hull);
    poly(bm, [[84, 22], [96, 28], [96, 34], [84, 34]], pal.glass);
    for (let i = 0; i < 4; i++) poly(bm, [[18 + i * 8, bot - 5], [22 + i * 8, bot - 5], [19 + i * 8, bot - 1], [15 + i * 8, bot - 1]], pal.accent);
    bm.line(18, 22, 16, 12, 1, () => pal.metal);
    bm.set(16, 11, pal.glow);
  } else if (style === 'prism') {
    // Prisma-Panzer: flacher Schwebekörper, Prismenkristall und lange Strahlkanone
    rect(bm, 2, 18, 14, 12, pal.dark);
    rect(bm, 0, 20, 4, 8, pal.glow);
    poly(bm, [[10, bot - 4], [16, 16], [60, 14], [84, 20], [90, 26], [80, bot], [14, bot]], pal.hull);
    poly(bm, [[16, 16], [60, 14], [64, 18], [20, 20]], pal.light);
    poly(bm, [[14, bot - 3], [80, bot - 3], [80, bot], [14, bot]], pal.dark);
    for (let i = 0; i < 4; i++) rect(bm, 22 + i * 12, 22, 8, 8, i % 2 ? pal.hull : pal.dark);
    // Kristallturm
    poly(bm, [[38, 14], [46, 2], [56, 2], [62, 14]], pal.dark);
    poly(bm, [[44, 13], [51, -1 + 2], [57, 13]], pal.glass);
    poly(bm, [[48, 12], [51, 3], [53, 12]], flick ? '#ffffff' : pal.glow);
    // Strahlkanone: Rohr mit Fokusringen und Linse
    rect(bm, 62, 15, 32, 5, pal.metal);
    rect(bm, 62, 17, 32, 1, pal.dark);
    for (let i = 0; i < 3; i++) rect(bm, 68 + i * 8, 13, 3, 9, pal.dark);
    rect(bm, 92, 13, 6, 9, pal.accent);
    rect(bm, 96, 15, 2, 5, flick ? '#ffffff' : pal.glow);
    // Kühlrippen hinten
    for (let i = 0; i < 4; i++) rect(bm, 16 + i * 4, 10, 2, 6, pal.metal);
    bm.line(20, 14, 18, 3, 1, () => pal.metal);
    bm.set(18, 2, pal.glow);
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
  const f = finish(bm, [14 + Math.round(S.w * 0.5), bm.h - 1]);
  if (S.muzzle) f.muzzle = [S.muzzle[0] + 14 - f.ax, S.muzzle[1] + 2 - f.ay];
  return f;
}


// ---------- Vierbeiniger Kolossläufer (Stampfer) ----------
export const QUAD_STYLES = {
  stomper: {
    w: 128, h: 100, thigh: 23, shin: 25, legW: 7, shinW: 5, hipY: 44, stride: 13, lift: 8,
    pal: { hull: '#6e5b4a', dark: '#463a2f', light: '#a58f78', accent: '#ffb000', glow: '#ff4d2e', metal: '#7b7f88', leg: '#55483c', legDark: '#352c24' },
  },
};

function quadFrame(style, mode, phase) {
  const S = QUAD_STYLES[style];
  const pal = skinned(S.pal);
  const bm = new Bitmap(S.w, S.h);
  const cx = 58;
  const ground = S.h - 4;
  const walking = mode === 'walk';
  const bob = walking ? -Math.abs(Math.sin(phase * Math.PI * 4)) * 1.5 : mode === 'idle' ? (phase ? 1 : 0) : 0;
  const recoil = mode === 'attack' ? (phase ? 0 : 3) : 0;
  const hipY = S.hipY;
  // Diagonale Beinpaare: vorn-nah + hinten-fern, vorn-fern + hinten-nah
  const legs = [
    { hx: cx - 26, ph: 0.5, dark: true }, // hinten fern
    { hx: cx + 24, ph: 0, dark: true }, // vorn fern
    { hx: cx - 22, ph: 0, dark: false }, // hinten nah
    { hx: cx + 28, ph: 0.5, dark: false }, // vorn nah
  ];
  const drawLeg = (L) => {
    const ph = (phase + L.ph) % 1;
    let foot;
    if (!walking) foot = [L.hx + (L.hx > cx ? 6 : -6), ground];
    else {
      const a = ph * Math.PI * 2;
      const swing = Math.sin(a) < 0;
      foot = [L.hx + 4 + Math.cos(a) * S.stride, ground - (swing ? -Math.sin(a) * S.lift : 0)];
    }
    const H = [L.hx, hipY + bob];
    const { foot: f, knee } = kneeOf(H, foot, S.thigh, S.shin);
    const col = L.dark ? pal.legDark : pal.leg;
    const col2 = L.dark ? tint(pal.legDark, -0.2) : pal.metal;
    bm.line(H[0], H[1], knee[0], knee[1], S.legW, () => col);
    bm.line(knee[0], knee[1], f[0], f[1], S.shinW, () => col);
    disc(bm, Math.round(knee[0]), Math.round(knee[1]), 5, col2);
    bm.line(H[0], H[1] + 1, knee[0], knee[1] - 1, 1, () => (L.dark ? pal.legDark : pal.light));
    disc(bm, Math.round(H[0]), Math.round(H[1]), 6, col2);
    const fx = Math.round(f[0]);
    const fy = Math.round(f[1]);
    rect(bm, fx - 6, fy - 2, 15, 3, L.dark ? pal.legDark : pal.dark);
    rect(bm, fx - 7, fy + 1, 17, 3, col2);
    rect(bm, fx + 5, fy - 3, 4, 2, col);
  };
  drawLeg(legs[0]); drawLeg(legs[1]);
  const bx = cx - recoil;
  const by = hipY - 14 + bob;
  // Rumpf: breiter Panzerblock mit Rückenschild
  poly(bm, [[bx - 44, by - 4], [bx - 36, by - 18], [bx + 22, by - 20], [bx + 38, by - 10], [bx + 40, by + 6], [bx + 30, by + 14], [bx - 38, by + 14]], pal.hull);
  poly(bm, [[bx - 36, by - 18], [bx + 22, by - 20], [bx + 26, by - 16], [bx - 32, by - 14]], pal.light);
  poly(bm, [[bx - 38, by + 8], [bx + 30, by + 8], [bx + 30, by + 14], [bx - 38, by + 14]], pal.dark);
  // Warnstreifen und Seitenpanzer
  for (let i = 0; i < 4; i++) poly(bm, [[bx - 30 + i * 12, by + 2], [bx - 24 + i * 12, by + 2], [bx - 28 + i * 12, by + 8], [bx - 34 + i * 12, by + 8]], i % 2 ? pal.dark : pal.accent);
  rect(bm, bx - 30, by - 12, 40, 2, pal.dark);
  // Heck: Reaktorgitter
  rect(bm, bx - 48, by - 8, 6, 16, pal.dark);
  rect(bm, bx - 47, by - 6, 3, 12, pal.glow);
  // Kopf: keilförmiger Kommandostand mit Sichtband
  poly(bm, [[bx + 26, by - 16], [bx + 44, by - 14], [bx + 56, by - 2], [bx + 54, by + 6], [bx + 34, by + 6]], pal.hull);
  poly(bm, [[bx + 30, by - 12], [bx + 46, by - 11], [bx + 54, by - 3], [bx + 36, by - 4]], pal.glow);
  bm.line(bx + 34, by - 11, bx + 52, by - 4, 1, () => '#fff1c9');
  rect(bm, bx + 40, by + 3, 14, 3, pal.dark);
  // Rückengeschütz: Drehkranz und langes Rohr
  disc(bm, bx - 8, by - 20, 7, pal.dark);
  rect(bm, bx - 14, by - 26, 14, 6, pal.metal);
  const muzzleX = bx + 28;
  rect(bm, bx - 2, by - 25, 34, 3, pal.metal);
  rect(bm, bx + 28, by - 27, 6, 7, pal.dark);
  // Kinn-Zwillingsgeschütz
  rect(bm, bx + 48, by + 6, 16, 2, pal.metal);
  rect(bm, bx + 48, by + 9, 16, 2, pal.dark);
  // Antennen
  bm.line(bx - 20, by - 20, bx - 24, by - 32, 1, () => pal.metal);
  bm.set(bx - 24, by - 33, pal.glow);
  if (mode === 'attack' && !phase) {
    disc(bm, muzzleX + 8, by - 24, 4, '#fff1c9');
    disc(bm, muzzleX + 13, by - 24, 3, pal.glow);
  }
  drawLeg(legs[2]); drawLeg(legs[3]);
  const f = finish(bm, [cx, ground + 3]);
  f.muzzle = [muzzleX + 6 - cx, by - 24 - ground - 3];
  return f;
}

// ---------- Kettenfahrzeug (Minenraupe) ----------
export const TRACK_STYLES = {
  miner: {
    w: 100, h: 54,
    pal: { hull: '#7a6a3c', dark: '#4d4326', light: '#b8a566', accent: '#ff7a1a', glow: '#ffd24d', metal: '#6b6f78', rubber: '#25262b', steel: '#8a8f99' },
  },
};

function trackedFrame(style, phase, firing) {
  const S = TRACK_STYLES[style];
  const pal = skinned(S.pal);
  const bm = new Bitmap(S.w, S.h);
  const gy = S.h - 3;
  // Laufwerk: Kette mit Rollen und Gliedern, Phase verschiebt die Glieder
  const trackTop = gy - 16;
  poly(bm, [[6, gy - 6], [12, trackTop], [86, trackTop], [94, gy - 6], [88, gy], [12, gy]], pal.rubber);
  for (let x = 10 + ((phase * 8) % 8); x < 90; x += 8) rect(bm, Math.round(x), gy - 1, 3, 2, pal.metal);
  for (let x = 16 + ((phase * 8) % 8); x < 88; x += 8) rect(bm, Math.round(x), trackTop, 3, 2, pal.metal);
  for (const wx of [16, 34, 52, 70, 84]) {
    disc(bm, wx, gy - 7, 5, pal.steel);
    disc(bm, wx, gy - 7, 2, pal.dark);
    const a = phase * Math.PI * 2;
    bm.set(Math.round(wx + Math.cos(a) * 3), Math.round(gy - 7 + Math.sin(a) * 3), pal.glow);
  }
  // Rumpf
  poly(bm, [[10, trackTop + 2], [14, trackTop - 14], [64, trackTop - 16], [84, trackTop - 8], [90, trackTop + 2]], pal.hull);
  poly(bm, [[14, trackTop - 14], [64, trackTop - 16], [68, trackTop - 12], [18, trackTop - 10]], pal.light);
  rect(bm, 10, trackTop - 2, 80, 4, pal.dark);
  // Räumschild vorn
  poly(bm, [[86, trackTop - 8], [97, trackTop + 4], [92, gy - 2], [84, gy - 4]], pal.metal);
  for (let i = 0; i < 3; i++) rect(bm, 87 + i, trackTop - 4 + i * 4, 6, 2, pal.dark);
  // Kanzel
  poly(bm, [[52, trackTop - 15], [62, trackTop - 22], [74, trackTop - 20], [80, trackTop - 8], [52, trackTop - 8]], pal.hull);
  poly(bm, [[62, trackTop - 20], [72, trackTop - 18], [76, trackTop - 10], [58, trackTop - 10]], pal.glow);
  // Minenrampe hinten: Reihen runder Minen, vorn eine klappt auf
  rect(bm, 8, trackTop - 24, 36, 10, pal.dark);
  for (let i = 0; i < 4; i++) {
    const mx = 13 + i * 8;
    disc(bm, mx, trackTop - 20, 3, pal.metal);
    bm.set(mx, trackTop - 23, i === 3 && firing ? '#fff1c9' : pal.accent);
    bm.set(mx, trackTop - 20, pal.glow);
  }
  // Auswurfrohr
  rect(bm, 40, trackTop - 28, 18, 4, pal.metal);
  rect(bm, 54, trackTop - 30, 6, 8, pal.dark);
  // Warnstreifen
  for (let i = 0; i < 5; i++) poly(bm, [[22 + i * 9, trackTop + 2], [26 + i * 9, trackTop + 2], [23 + i * 9, trackTop + 6], [19 + i * 9, trackTop + 6]], pal.accent);
  bm.line(30, trackTop - 14, 26, trackTop - 30, 1, () => pal.metal);
  bm.set(26, trackTop - 31, pal.glow);
  if (firing) { disc(bm, 62, trackTop - 29, 3, '#fff1c9'); disc(bm, 66, trackTop - 31, 2, pal.glow); }
  const f = finish(bm, [Math.round(S.w * 0.5), bm.h - 1]);
  f.muzzle = [62 - Math.round(S.w * 0.5), trackTop - 29 - (bm.h - 1)];
  return f;
}

// ---------- Landungsschiff (Truppen-Kanonenschiff) ----------
export const DROP_STYLES = {
  dropship: {
    w: 132, h: 66,
    pal: { hull: '#4f5a66', dark: '#2f363f', light: '#8795a6', accent: '#e8472a', glass: '#ffb347', glow: '#ff8a2a', metal: '#6f7683', pad: '#ff8a2a' },
  },
};

function dropFrame(style, flick, moving) {
  const S = DROP_STYLES[style];
  const pal = skinned(S.pal);
  let bm = new Bitmap(S.w, S.h);
  const cy = 28; // Rumpfmitte
  // Heckflossen
  poly(bm, [[10, cy - 4], [8, cy - 26], [20, cy - 26], [34, cy - 6]], pal.dark);
  poly(bm, [[12, cy - 6], [11, cy - 22], [16, cy - 22], [24, cy - 6]], pal.accent);
  // Rumpf: dicker Transportkörper mit Bugnase
  poly(bm, [[10, cy - 6], [30, cy - 14], [84, cy - 16], [112, cy - 6], [128, cy + 6], [116, cy + 14], [20, cy + 14], [8, cy + 6]], pal.hull);
  poly(bm, [[30, cy - 14], [84, cy - 16], [92, cy - 11], [36, cy - 9]], pal.light);
  poly(bm, [[20, cy + 8], [116, cy + 8], [116, cy + 14], [20, cy + 14]], pal.dark);
  // Cockpit
  poly(bm, [[96, cy - 12], [110, cy - 8], [124, cy + 4], [98, cy + 4]], pal.glass);
  bm.line(99, cy - 10, 120, cy + 2, 1, () => '#fff4d6');
  // Offene Truppenrampe mit Licht und Soldatenschatten
  rect(bm, 40, cy - 6, 40, 14, pal.dark);
  rect(bm, 42, cy - 4, 36, 10, flick ? '#c07a2a' : '#a8651f');
  for (let i = 0; i < 6; i++) { rect(bm, 46 + i * 6, cy - 2, 3, 6, pal.dark); disc(bm, 47 + i * 6, cy - 3, 2, pal.dark); }
  // Panzerplatten und Warnstreifen
  for (let i = 0; i < 4; i++) poly(bm, [[22 + i * 6, cy + 11], [26 + i * 6, cy + 11], [23 + i * 6, cy + 14], [19 + i * 6, cy + 14]], pal.accent);
  rect(bm, 84, cy - 2, 6, 10, pal.accent);
  // Flügelpylon mit Triebwerk und Raketenschacht
  poly(bm, [[44, cy + 12], [78, cy + 12], [74, cy + 20], [48, cy + 20]], pal.dark);
  rect(bm, 40, cy + 18, 42, 9, pal.metal);
  rect(bm, 40, cy + 20, 42, 2, pal.dark);
  rect(bm, 36, cy + 18, 5, 9, pal.glow);
  // Kanonen unter dem Bug: zwei Rohre
  rect(bm, 100, cy + 8, 26, 3, pal.metal);
  rect(bm, 104, cy + 12, 22, 3, pal.dark);
  rect(bm, 122, cy + 7, 4, 9, pal.dark);
  // Dachwaffe
  rect(bm, 58, cy - 21, 14, 5, pal.metal);
  rect(bm, 70, cy - 20, 14, 2, pal.dark);
  bm.line(28, cy - 13, 26, cy - 24, 1, () => pal.metal);
  bm.set(26, cy - 25, pal.glow);
  // Repulsor unten und Flamme
  const bot = cy + 27;
  const padCol = flick ? '#ffd27f' : '#ff8a2a';
  for (const px of [40, 88]) {
    rect(bm, px, bot, 14, 3, pal.metal);
    rect(bm, px + 1, bot + 3, 12, 2, padCol);
  }
  const flame = (moving ? 14 : 7) + (flick ? 3 : 0);
  for (let i = 0; i < flame; i++) {
    const w = Math.max(1, 6 - Math.floor(i / 3));
    rect(bm, 36 - i - 1, cy + 22 - Math.floor(w / 2), 1, w, i < 3 ? '#fff1c9' : pal.glow);
  }
  const out = new Bitmap(S.w + 14, S.h + 6);
  const shear = moving ? 2 : 0;
  for (let y = 0; y < bm.h; y++) for (let x = 0; x < bm.w; x++) { const c = bm.get(x, y); if (c) out.set(x + 14, y + 2 + Math.round(((x - S.w / 2) / (S.w / 2)) * shear), c); }
  bm = out;
  const f = finish(bm, [14 + Math.round(S.w * 0.5), Math.round(bm.h * 0.6)]);
  f.muzzle = [14 + 126 - f.ax, cy + 10 + 2 - f.ay];
  return f;
}

// ---------- Drohnenträger (fliegende Drohnenbasis) ----------
export const CARRIER_STYLES = {
  carrier: {
    w: 140, h: 62,
    pal: { hull: '#3f5a66', dark: '#26363e', light: '#7fa3b3', accent: '#3dd6e8', glass: '#b8f0ff', glow: '#3dd6e8', metal: '#6f7a83', pad: '#3dd6e8' },
  },
};

function carrierFrame(style, flick, moving) {
  const S = CARRIER_STYLES[style];
  const pal = skinned(S.pal);
  let bm = new Bitmap(S.w, S.h);
  const cy = 26;
  // Flacher Trägerrumpf mit Landedeck
  poly(bm, [[14, cy + 2], [30, cy - 8], [100, cy - 10], [128, cy], [134, cy + 8], [110, cy + 16], [24, cy + 16]], pal.hull);
  poly(bm, [[30, cy - 8], [100, cy - 10], [108, cy - 5], [38, cy - 3]], pal.light);
  poly(bm, [[24, cy + 11], [110, cy + 11], [110, cy + 16], [24, cy + 16]], pal.dark);
  // Landedeck mit Leitlinien
  rect(bm, 36, cy - 4, 64, 3, pal.dark);
  for (let i = 0; i < 8; i++) rect(bm, 40 + i * 8, cy - 3, 4, 1, flick ? '#ffffff' : pal.accent);
  // Brücke
  poly(bm, [[96, cy - 10], [104, cy - 18], [116, cy - 16], [122, cy - 4]], pal.dark);
  poly(bm, [[104, cy - 15], [114, cy - 14], [118, cy - 7], [102, cy - 7]], pal.glass);
  // Drohnenbuchten: vier Klappen, ausgeklappte Drohnen kreisen unterhalb
  for (let i = 0; i < 4; i++) { rect(bm, 40 + i * 14, cy + 4, 10, 6, pal.dark); rect(bm, 42 + i * 14, cy + 6, 6, 2, pal.accent); }
  const drones = [[34 + (flick ? 2 : 0), cy + 26], [64 + (flick ? -2 : 2), cy + 30], [92 + (flick ? 2 : -1), cy + 26]];
  for (const [dx, dy] of drones) {
    rect(bm, dx, dy, 8, 3, pal.metal);
    rect(bm, dx + 2, dy - 2, 4, 2, pal.accent);
    rect(bm, dx - 2, dy + 1, 2, 1, pal.glow);
    rect(bm, dx + 8, dy + 1, 2, 1, pal.glow);
    bm.line(dx + 4, cy + 16, dx + 4, dy - 2, 1, () => '#3dd6e855');
  }
  // Triebwerke und Heck
  rect(bm, 6, cy - 2, 10, 12, pal.dark);
  rect(bm, 4, cy, 3, 8, pal.glow);
  const flame = (moving ? 14 : 7) + (flick ? 3 : 0);
  for (let i = 0; i < flame; i++) { const w = Math.max(1, 6 - Math.floor(i / 3)); rect(bm, 4 - i, cy + 4 - Math.floor(w / 2), 1, w, i < 3 ? '#fff1c9' : pal.glow); }
  // Antennenmast und Radar
  bm.line(70, cy - 10, 70, cy - 24, 1, () => pal.metal);
  rect(bm, 64, cy - 26, 12, 2, pal.accent);
  rect(bm, 118, cy + 6, 14, 2, pal.metal);
  const out = new Bitmap(S.w + 14, S.h + 6);
  const shear = moving ? 2 : 0;
  for (let y = 0; y < bm.h; y++) for (let x = 0; x < bm.w; x++) { const c = bm.get(x, y); if (c) out.set(x + 14, y + 4 + Math.round(((x - S.w / 2) / (S.w / 2)) * shear), c); }
  bm = out;
  const f = finish(bm, [14 + Math.round(S.w * 0.5), Math.round(bm.h * 0.5)]);
  f.muzzle = [14 + 130 - f.ax, cy + 7 + 4 - f.ay];
  return f;
}

const cache = {};
/** Alle Bilder eines gezeichneten Fahrzeugs: { idle[], move[], attack[], walker, float, scale }. */
export function drawnVehicle(id, skin = '') {
  const key = skin ? `${id}|${skin}` : id;
  if (cache[key]) return cache[key];
  SKIN = SKINS[skin] ?? null;
  try {
    const v = buildVehicle(id);
    if (v) cache[key] = v;
    return v;
  } finally {
    SKIN = null;
  }
}
function buildVehicle(id) {
  const cache = {};
  if (WALKER_STYLES[id]) {
    const walk = Array.from({ length: 8 }, (_, i) => walkerFrame(id, 'walk', i / 8));
    const idle = [walkerFrame(id, 'idle', 0), walkerFrame(id, 'idle', 1)];
    const attack = [walkerFrame(id, 'attack', 0), walkerFrame(id, 'attack', 1)];
    return (cache[id] = { idle, move: walk, attack, walker: true, scale: 1, muzzle: attack[0].muzzle });
  }
  if (QUAD_STYLES[id]) {
    const walk = Array.from({ length: 8 }, (_, i) => quadFrame(id, 'walk', i / 8));
    const idle = [quadFrame(id, 'idle', 0), quadFrame(id, 'idle', 1)];
    const attack = [quadFrame(id, 'attack', 0), quadFrame(id, 'attack', 1)];
    return (cache[id] = { idle, move: walk, attack, walker: true, scale: 1, muzzle: attack[0].muzzle });
  }
  if (TRACK_STYLES[id]) {
    const move = Array.from({ length: 4 }, (_, i) => trackedFrame(id, i / 4, false));
    const idle = [trackedFrame(id, 0, false), trackedFrame(id, 0.1, false)];
    const attack = [trackedFrame(id, 0, true), trackedFrame(id, 0, false)];
    return (cache[id] = { idle, move, attack, tracked: true, hover: false, scale: 1, muzzle: move[0].muzzle });
  }
  if (CARRIER_STYLES[id]) {
    const idle = [carrierFrame(id, false, false), carrierFrame(id, true, false)];
    const move = [carrierFrame(id, false, true), carrierFrame(id, true, true)];
    return (cache[id] = { idle, move, attack: idle, hover: true, scale: 1, muzzle: idle[0].muzzle });
  }
  if (DROP_STYLES[id]) {
    const idle = [dropFrame(id, false, false), dropFrame(id, true, false)];
    const move = [dropFrame(id, false, true), dropFrame(id, true, true)];
    return (cache[id] = { idle, move, attack: idle, hover: true, scale: 1, muzzle: idle[0].muzzle });
  }
  if (HOVER_STYLES[id]) {
    const idle = [hoverFrame(id, false, false), hoverFrame(id, true, false)];
    const move = [hoverFrame(id, false, true), hoverFrame(id, true, true)];
    return (cache[id] = { idle, move, attack: idle, hover: false, float: HOVER_STYLES[id].float, scale: 1, muzzle: idle[0].muzzle ?? null });
  }
  return null;
}
